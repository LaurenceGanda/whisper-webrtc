import { useState, useRef, useCallback, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Mic, MicOff, Download, Settings, Volume2, Wifi, WifiOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import AudioVisualizer from './AudioVisualizer';
import TranscriptionDisplay from './TranscriptionDisplay';
import SettingsPanel from './SettingsPanel';
import { ThemeToggle } from './ThemeToggle';
import whisperSocket from '@/services/whisperSocket';

interface RecordingState {
  isRecording: boolean;
  isProcessing: boolean;
  duration: number;
  isConnected: boolean;
}

interface ProcessingOptions {
  noiseSuppressionEnabled: boolean;
  spellingCorrectionEnabled: boolean;
  confidenceThreshold: number;
}

const SpeechRecognitionApp = () => {
  const [recordingState, setRecordingState] = useState<RecordingState>({
    isRecording: false,
    isProcessing: false,
    duration: 0,
    isConnected: false
  });
  
  const [transcription, setTranscription] = useState<string>('');
  const [options, setOptions] = useState<ProcessingOptions>({
    noiseSuppressionEnabled: true,
    spellingCorrectionEnabled: true,
    confidenceThreshold: 0.7
  });
  
  const [showSettings, setShowSettings] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startRecording = useCallback(async () => {
    try {
      // Check browser compatibility
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast({
          title: "Browser not supported",
          description: "Your browser doesn't support audio recording. Please use Chrome, Firefox, or Edge.",
          variant: "destructive"
        });
        return;
      }

      if (!window.MediaRecorder) {
        toast({
          title: "MediaRecorder not supported",
          description: "Your browser doesn't support MediaRecorder API. Please update your browser.",
          variant: "destructive"
        });
        return;
      }

      // Check if connected to backend
      if (!recordingState.isConnected) {
        toast({
          title: "Backend not connected",
          description: "Please wait for connection to Whisper backend",
          variant: "destructive"
        });
        return;
      }

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: options.noiseSuppressionEnabled,
          noiseSuppression: options.noiseSuppressionEnabled,
          autoGainControl: true,
          sampleRate: 16000
        } 
      });
      
      streamRef.current = stream;
      
      // Check supported MIME types and use fallback
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/mp4';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = ''; // Use default
            toast({
              title: "Limited audio support",
              description: "Using fallback audio format. Quality may be reduced.",
              variant: "default"
            });
          }
        }
      }
      
      // Create MediaRecorder with supported format
      const mediaRecorder = new MediaRecorder(stream, 
        mimeType ? { mimeType } : undefined
      );
      
      mediaRecorderRef.current = mediaRecorder;
      
      // Start transcription session
      whisperSocket.startTranscription();
      
      // Handle audio data chunks
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0 && recordingState.isConnected) {
          whisperSocket.sendAudioChunk(event.data);
        }
      };
      
      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        toast({
          title: "Recording error",
          description: "There was an error with audio recording",
          variant: "destructive"
        });
        stopRecording();
      };
      
      // Start recording with 1 second chunks
      mediaRecorder.start(1000);
      
      setRecordingState(prev => ({ ...prev, isRecording: true, duration: 0 }));
      
      // Start duration timer
      intervalRef.current = setInterval(() => {
        setRecordingState(prev => ({ ...prev, duration: prev.duration + 1 }));
      }, 1000);
      
      toast({
        title: "Recording started",
        description: "Speak clearly into your microphone. Audio is being processed by Whisper AI."
      });
      
    } catch (error) {
      console.error('Error starting recording:', error);
      toast({
        title: "Recording failed",
        description: "Please check your microphone permissions", 
        variant: "destructive"
      });
    }
  }, [toast, recordingState.isConnected, recordingState.isRecording, options.noiseSuppressionEnabled]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && recordingState.isRecording) {
      mediaRecorderRef.current.stop();
      setRecordingState(prev => ({ ...prev, isRecording: false }));
      
      // Stop and clean up media stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      
      toast({
        title: "Recording stopped",
        description: "Processing final audio with Whisper AI..."
      });
    }
  }, [recordingState.isRecording, toast]);

  const exportTranscription = useCallback(() => {
    if (!transcription.trim()) {
      toast({
        title: "Nothing to export",
        description: "Please record some audio first",
        variant: "destructive"
      });
      return;
    }
    
    const blob = new Blob([transcription], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcription-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Export successful",
      description: "Transcription has been downloaded"
    });
  }, [transcription, toast]);

  const clearTranscription = useCallback(() => {
    setTranscription('');
    toast({
      title: "Transcription cleared",
      description: "Ready for new recording"
    });
  }, [toast]);

  // Initialize Socket.IO connection
  useEffect(() => {
    const connectToBackend = async () => {
      try {
        await whisperSocket.connect();
        setRecordingState(prev => ({ ...prev, isConnected: true }));
        
        toast({
          title: "Connected to Whisper AI",
          description: "Backend is ready for speech recognition"
        });
      } catch (error) {
        console.error('Failed to connect to backend:', error);
        setRecordingState(prev => ({ ...prev, isConnected: false }));
        
        toast({
          title: "Connection failed",
          description: "Could not connect to Whisper backend. Please ensure the backend is running on port 5000.",
          variant: "destructive"
        });
      }
    };

    connectToBackend();

    return () => {
      whisperSocket.disconnect();
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [toast]);

  // Setup Socket.IO event listeners
  useEffect(() => {
    // Handle transcription updates
    whisperSocket.onTranscriptionUpdate((data) => {
      setTranscription(data.transcription);
      setRecordingState(prev => ({ ...prev, isProcessing: false }));
    });

    // Handle connection changes
    whisperSocket.onConnectionChange((status) => {
      setRecordingState(prev => ({ ...prev, isConnected: status.connected }));
      
      if (!status.connected && status.error) {
        toast({
          title: "Connection lost",
          description: `Disconnected from backend: ${status.error}`,
          variant: "destructive"
        });
        
        // Stop recording if connection is lost
        if (recordingState.isRecording) {
          stopRecording();
        }
      }
    });

    return () => {
      whisperSocket.removeAllListeners();
    };
  }, [toast, recordingState.isRecording, stopRecording]);

  return (
    <div className="min-h-screen bg-background p-3 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6">
        {/* Header */}
        <Card className="bg-card/95 backdrop-blur-sm border-border/50 shadow-card-custom">
          <div className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-gradient-accent">
                  <Volume2 className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-foreground">AI Speech Recognition</h1>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Advanced speech-to-text with OpenAI Whisper, noise suppression and spelling correction
                  </p>
                </div>
              </div>
              
              <div className="flex items-center justify-center sm:justify-end gap-2 flex-wrap">
                <Badge 
                  variant={recordingState.isConnected ? "default" : "destructive"} 
                  className={cn(
                    "text-xs flex items-center gap-1",
                    recordingState.isConnected && "bg-green-600 hover:bg-green-700"
                  )}
                >
                  {recordingState.isConnected ? (
                    <><Wifi className="h-3 w-3" /> Connected</>
                  ) : (
                    <><WifiOff className="h-3 w-3" /> Disconnected</>
                  )}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  Whisper AI
                </Badge>
                <ThemeToggle />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSettings(!showSettings)}
                  className="border-border/50"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </Card>

        {/* Settings Panel */}
        {showSettings && (
          <SettingsPanel 
            options={options} 
            onOptionsChange={setOptions}
            onClose={() => setShowSettings(false)}
          />
        )}

        <div className="grid gap-4 sm:gap-6 xl:grid-cols-2">
          {/* Recording Controls */}
          <Card className="bg-card/95 backdrop-blur-sm border-border/50 shadow-card-custom">
            <div className="p-4 sm:p-6">
              <div className="space-y-4 sm:space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base sm:text-lg font-semibold text-foreground">Recording</h2>
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant={recordingState.isRecording ? "destructive" : "secondary"}
                      className={cn(
                        "transition-all duration-300 text-xs",
                        recordingState.isRecording && "animate-pulse shadow-glow"
                      )}
                    >
                      {recordingState.isRecording ? "LIVE" : "READY"}
                    </Badge>
                  </div>
                </div>

                {/* Audio Visualizer */}
                <AudioVisualizer 
                  isRecording={recordingState.isRecording}
                  isProcessing={recordingState.isProcessing}
                />

                {/* Recording Duration */}
                <div className="text-center">
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-foreground">
                    {formatDuration(recordingState.duration)}
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground">Recording time</p>
                </div>

                {/* Controls */}
                <div className="flex justify-center gap-4">
                  <Button
                    onClick={recordingState.isRecording ? stopRecording : startRecording}
                    disabled={recordingState.isProcessing || !recordingState.isConnected}
                    size="lg"
                    className={cn(
                      "h-14 w-14 sm:h-16 sm:w-16 rounded-full transition-all duration-300",
                      !recordingState.isConnected && "opacity-50 cursor-not-allowed",
                      recordingState.isRecording 
                        ? "bg-destructive hover:bg-destructive/90 shadow-glow animate-pulse" 
                        : "bg-gradient-primary hover:shadow-glow"
                    )}
                  >
                    {recordingState.isRecording ? (
                      <MicOff className="h-5 w-5 sm:h-6 sm:w-6" />
                    ) : (
                      <Mic className="h-5 w-5 sm:h-6 sm:w-6" />
                    )}
                  </Button>
                </div>

                {/* Processing Options */}
                <div className="space-y-3">
                  <Separator className="bg-border/50" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="noise-suppression"
                        checked={options.noiseSuppressionEnabled}
                        onCheckedChange={(checked) => 
                          setOptions(prev => ({ ...prev, noiseSuppressionEnabled: checked }))
                        }
                      />
                      <Label htmlFor="noise-suppression" className="text-xs sm:text-sm">
                        Noise Suppression
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="spelling-correction"
                        checked={options.spellingCorrectionEnabled}
                        onCheckedChange={(checked) => 
                          setOptions(prev => ({ ...prev, spellingCorrectionEnabled: checked }))
                        }
                      />
                      <Label htmlFor="spelling-correction" className="text-xs sm:text-sm">
                        Spell Check
                      </Label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Transcription Display */}
          <TranscriptionDisplay
            transcription={transcription}
            isProcessing={recordingState.isProcessing}
            onExport={exportTranscription}
            onClear={clearTranscription}
          />
        </div>
      </div>
    </div>
  );
};

export default SpeechRecognitionApp;