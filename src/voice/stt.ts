// =============================================================
// FILE: voice/stt.ts
// Purpose: Speech-to-Text with barge-in detection
// =============================================================

import * as sdk from "microsoft-cognitiveservices-speech-sdk";

let speechRecognizer: sdk.SpeechRecognizer | null = null;
let isListening = false;
let bargeInThresholdMs = 200; // Require 200ms of speech to trigger barge-in

export type STTConfig = {
  subscriptionKey: string;
  region: string;
  language?: string; // e.g., "en-US"
};

export type STTCallback = {
  onRecognizing?: (text: string) => void;
  onRecognized?: (text: string) => void;
  onError?: (error: string) => void;
  onBargeIn?: () => void;
};

export function initSTT(config: STTConfig): void {
  const speechConfig = sdk.SpeechConfig.fromSubscription(
    config.subscriptionKey,
    config.region
  );
  speechConfig.speechRecognitionLanguage = config.language || "en-US";

  const audioConfig = sdk.AudioConfig.fromDefaultMicrophoneInput();
  speechRecognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

  console.log("[STT] Initialized with language:", config.language);
}

export function startListening(callbacks: STTCallback): void {
  if (!speechRecognizer) {
    console.warn("[STT] Not initialized");
    return;
  }

  if (isListening) {
    console.log("[STT] Already listening");
    return;
  }

  isListening = true;
  let speechStartTime: number | null = null;

  speechRecognizer.recognizing = (s, e) => {
    if (e.result.reason === sdk.ResultReason.RecognizingSpeech) {
      if (callbacks.onRecognizing) {
        callbacks.onRecognizing(e.result.text);
      }

      // Barge-in detection
      if (!speechStartTime) {
        speechStartTime = Date.now();
      } else if (Date.now() - speechStartTime > bargeInThresholdMs) {
        if (callbacks.onBargeIn) {
          callbacks.onBargeIn();
        }
        speechStartTime = null; // Reset after triggering
      }
    }
  };

  speechRecognizer.recognized = (s, e) => {
    if (e.result.reason === sdk.ResultReason.RecognizedSpeech) {
      console.log("[STT] Recognized:", e.result.text);
      if (callbacks.onRecognized) {
        callbacks.onRecognized(e.result.text);
      }
      speechStartTime = null;
    } else if (e.result.reason === sdk.ResultReason.NoMatch) {
      console.log("[STT] No speech recognized");
    }
  };

  speechRecognizer.canceled = (s, e) => {
    console.error("[STT] Recognition canceled:", e.errorDetails);
    if (callbacks.onError) {
      callbacks.onError(e.errorDetails);
    }
    isListening = false;
  };

  speechRecognizer.sessionStopped = (s, e) => {
    console.log("[STT] Session stopped");
    isListening = false;
  };

  speechRecognizer.startContinuousRecognitionAsync(
    () => {
      console.log("[STT] Started continuous recognition");
    },
    (error) => {
      console.error("[STT] Failed to start:", error);
      if (callbacks.onError) {
        callbacks.onError(error);
      }
      isListening = false;
    }
  );
}

export function stopListening(): void {
  if (speechRecognizer && isListening) {
    speechRecognizer.stopContinuousRecognitionAsync(
      () => {
        console.log("[STT] Stopped listening");
        isListening = false;
      },
      (error) => {
        console.error("[STT] Failed to stop:", error);
        isListening = false;
      }
    );
  }
}

export function isCurrentlyListening(): boolean {
  return isListening;
}

export function setBargeInThreshold(ms: number): void {
  bargeInThresholdMs = ms;
}

export function dispose(): void {
  if (speechRecognizer) {
    speechRecognizer.close();
    speechRecognizer = null;
  }
}

