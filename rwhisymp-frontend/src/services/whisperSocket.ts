import { io, Socket } from 'socket.io-client';

export interface TranscriptionEvent {
  transcription: string;
}

export interface ConnectionStatus {
  connected: boolean;
  error?: string;
}

class WhisperSocketService {
  private socket: Socket | null = null;
  private readonly serverUrl: string;
  
  constructor(serverUrl?: string) {
    // For vast.ai single container deployment, use relative URL
    // This allows the frontend to connect to the backend on the same host
    this.serverUrl = serverUrl || 
                     import.meta.env.VITE_BACKEND_URL || 
                     (typeof window !== 'undefined' 
                       ? `${window.location.protocol}//${window.location.hostname}:5000`
                       : 'http://localhost:5000');
    console.log('Socket.IO connecting to:', this.serverUrl);
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.socket = io(this.serverUrl, {
          transports: ['websocket', 'polling'],
          timeout: 20000,
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 1000,
        });

        this.socket.on('connect', () => {
          console.log('Connected to Whisper backend');
          resolve();
        });

        this.socket.on('connect_error', (error) => {
          console.error('Connection error:', error);
          reject(error);
        });

        this.socket.on('disconnect', (reason) => {
          console.log('Disconnected from server:', reason);
        });

      } catch (error) {
        console.error('Failed to initialize socket connection:', error);
        reject(error);
      }
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  startTranscription(): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('start_transcription');
      console.log('Started transcription session');
    } else {
      console.error('Socket not connected');
    }
  }

  sendAudioChunk(audioBlob: Blob): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit('audio_chunk', audioBlob);
    } else {
      console.error('Socket not connected, cannot send audio chunk');
    }
  }

  onTranscriptionUpdate(callback: (data: TranscriptionEvent) => void): void {
    if (this.socket) {
      this.socket.on('transcription_update', callback);
    }
  }

  onConnectionChange(callback: (status: ConnectionStatus) => void): void {
    if (this.socket) {
      this.socket.on('connect', () => {
        callback({ connected: true });
      });

      this.socket.on('disconnect', (reason) => {
        callback({ connected: false, error: reason });
      });

      this.socket.on('connect_error', (error) => {
        callback({ connected: false, error: error.message });
      });
    }
  }

  removeAllListeners(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
    }
  }

  get isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

// Create a singleton instance
export const whisperSocket = new WhisperSocketService();
export default whisperSocket;