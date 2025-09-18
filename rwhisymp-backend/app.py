import os
import subprocess
import whisper
import torch
from flask import Flask, render_template_string
from flask_socketio import SocketIO, emit

# --- App and Model Setup ---
app = Flask(__name__)
app.config['SECRET_KEY'] = 'secret!'
socketio = SocketIO(app, async_mode='threading', cors_allowed_origins="*")

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
MODEL_NAME = "medium.en"
print(f"Loading Whisper model '{MODEL_NAME}' on device '{DEVICE}'...")
model = whisper.load_model(MODEL_NAME, device=DEVICE)
print("Model loaded successfully.")

# We need a buffer to accumulate audio chunks
audio_buffer = []

# --- Server-Side Logic ---
@app.route('/health')
def health_check():
    """Health check endpoint for Docker containers"""
    return {"status": "healthy", "model": MODEL_NAME, "device": DEVICE}, 200

@socketio.on('start_transcription')
def clear_buffer():
    """Clears the audio buffer when the client starts a new recording."""
    global audio_buffer
    audio_buffer = []
    print("Audio buffer cleared.")

@socketio.on('audio_chunk')
def handle_audio_chunk(chunk):
    """Accumulates audio chunks and transcribes them."""
    global audio_buffer
    audio_buffer.append(chunk)
    print(f"Received audio chunk, buffer size is now {len(audio_buffer)} chunks.")
    
    # Write the entire accumulated buffer to a file
    full_audio_data = b''.join(audio_buffer)
    
    temp_webm_path = "/tmp/temp_audio.webm"
    temp_wav_path = "/tmp/temp_audio.wav"

    try:
        with open(temp_webm_path, 'wb') as f:
            f.write(full_audio_data)

        # Use ffmpeg to convert the accumulated WebM to WAV
        command = [
            "ffmpeg", "-i", temp_webm_path, "-ar", "16000", "-ac", "1",
            "-c:a", "pcm_s16le", "-y", temp_wav_path
        ]
        subprocess.run(command, check=True, capture_output=True)
        print("Successfully converted accumulated WebM to WAV.")

        # Transcribe the converted WAV file
        result = model.transcribe(temp_wav_path, fp16=torch.cuda.is_available())
        text = result['text'].strip()

        print(f"Transcription result: '{text}'")

        if text:
            emit('transcription_update', {'transcription': text})

    except subprocess.CalledProcessError as e:
        # This can happen if the initial chunks are too small to be valid
        print(f"ffmpeg error (likely ignorable on first chunks): {e.stderr.decode()}")
    except Exception as e:
        print(f"An error occurred: {e}")
    finally:
        # Clean up temporary files
        if os.path.exists(temp_webm_path):
            os.remove(temp_webm_path)
        if os.path.exists(temp_wav_path):
            os.remove(temp_wav_path)

if __name__ == '__main__':
    socketio.run(app, host='0.0.0.0', port=5000, debug=False)
