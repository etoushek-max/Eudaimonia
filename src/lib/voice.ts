// Phone: record a voice note in a format OpenAI (and Gemini) can transcribe, then read it as base64.
import { AudioQuality, IOSOutputFormat, type RecordingOptions } from 'expo-audio';
import { File } from 'expo-file-system';

// Speech only needs 16 kHz mono. iOS records WAV; Android records AAC in an .m4a (MPEG-4) file.
export const RECORDING_OPTIONS: RecordingOptions = {
  extension: '.wav',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 64000,
  // Live mic level, so the mic button can show it's picking up sound.
  isMeteringEnabled: true,
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: {
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm' },
};

export async function readRecording(uri: string): Promise<{ audio: string; mimeType: string }> {
  const audio = await new File(uri).base64();
  const name = uri.toLowerCase();
  const mimeType = name.endsWith('.m4a') ? 'audio/mp4' : name.endsWith('.aac') ? 'audio/aac' : 'audio/wav';
  return { audio, mimeType };
}
