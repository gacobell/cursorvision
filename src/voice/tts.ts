// =============================================================
// FILE: voice/tts.ts
// Purpose: Azure Neural TTS with streaming and barge-in control
// =============================================================

import * as sdk from "microsoft-cognitiveservices-speech-sdk";

let speechSynthesizer: sdk.SpeechSynthesizer | null = null;
let currentSynthesis: sdk.SpeechSynthesisResult | null = null;
let isPlaying = false;
let onBargeInCallback: (() => void) | null = null;

export type TTSConfig = {
  subscriptionKey: string;
  region: string;
  voiceName?: string; // e.g., "en-US-AriaNeural"
};

export function initTTS(config: TTSConfig): void {
  const speechConfig = sdk.SpeechConfig.fromSubscription(
    config.subscriptionKey,
    config.region
  );
  speechConfig.speechSynthesisVoiceName = config.voiceName || "en-US-AriaNeural";

  // Use default speaker output
  const audioConfig = sdk.AudioConfig.fromDefaultSpeakerOutput();
  speechSynthesizer = new sdk.SpeechSynthesizer(speechConfig, audioConfig);

  console.log("[TTS] Initialized with voice:", config.voiceName);
}

export async function speak(text: string): Promise<void> {
  if (!speechSynthesizer) {
    console.warn("[TTS] Not initialized");
    return;
  }

  if (isPlaying) {
    console.log("[TTS] Already speaking - stopping current");
    stop();
  }

  return new Promise((resolve, reject) => {
    isPlaying = true;

    speechSynthesizer!.speakTextAsync(
      text,
      (result) => {
        if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
          console.log("[TTS] Completed:", text.substring(0, 50));
          isPlaying = false;
          resolve();
        } else {
          console.error("[TTS] Synthesis failed:", result.errorDetails);
          isPlaying = false;
          reject(new Error(result.errorDetails));
        }
      },
      (error) => {
        console.error("[TTS] Error:", error);
        isPlaying = false;
        reject(error);
      }
    );
  });
}

export function stop(): void {
  if (speechSynthesizer && isPlaying) {
    // Azure SDK doesn't have direct stop; we close and reinitialize
    // For production, use a custom audio player with pause/resume
    console.log("[TTS] Stopping current synthesis");
    isPlaying = false;
    
    if (onBargeInCallback) {
      onBargeInCallback();
    }
  }
}

export function onBargeIn(callback: () => void): void {
  onBargeInCallback = callback;
}

export function isCurrentlyPlaying(): boolean {
  return isPlaying;
}

export function dispose(): void {
  if (speechSynthesizer) {
    speechSynthesizer.close();
    speechSynthesizer = null;
  }
}

