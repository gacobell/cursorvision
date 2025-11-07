// =============================================================
// FILE: renderer/App.tsx
// Purpose: Main Alfrd overlay application
// =============================================================

import React, { useState, useEffect, useRef } from "react";
import { TopBar } from "../overlay/components/TopBar";
import { StepCard, Step, StepCardAction } from "../overlay/components/StepCard";
import { Chat, Message } from "../overlay/components/Chat";
import { PointerController } from "../overlay/pointerController";
import type { Mode, ArmedPauseState } from "../overlay/components/StepCard";
import type { RunState } from "../orchestrator/handlers";
import { createInitialMentalModel, updateMentalModel } from "../orchestrator/mentalModel";
import { runLoop } from "../orchestrator/loop";
import { parseScreen, callLLM } from "../services/broker";
import type { TFusedElement, TPlannerOutput } from "../orchestrator/schema";
import { mapParseToPhysical } from "../overlay/pointerController";
import "./App.css";

export function App() {
  const [mode, setMode] = useState<Mode>("NORMAL");
  const [armedPauseState, setArmedPauseState] = useState<ArmedPauseState>("RUNNING");
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentStep, setCurrentStep] = useState<Step | null>(null);
  const [userInput, setUserInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const pointerRef = useRef<PointerController | null>(null);
  const runStateRef = useRef<RunState>({
    mode: "NORMAL",
    armedPause: "RUNNING",
    mentalModel: createInitialMentalModel(""),
  });

  useEffect(() => {
    // Initialize pointer controller
    pointerRef.current = new PointerController(document.body);

    // Emergency stop listener
    window.alfrd.onEmergencyStop(() => {
      console.log("[App] Emergency stop triggered");
      setArmedPauseState("PAUSED");
      if (pointerRef.current) {
        pointerRef.current.hide();
      }
    });

    return () => {
      window.alfrd.removeEmergencyStopListener(() => {});
    };
  }, []);

  const addMessage = (role: "user" | "assistant" | "system", content: string) => {
    const msg: Message = {
      id: `msg_${Date.now()}`,
      role,
      content,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, msg]);
  };

  const handleModeChange = (newMode: Mode) => {
    setMode(newMode);
    runStateRef.current.mode = newMode;
    addMessage("system", `Mode changed to ${newMode}`);
  };

  const handleStepCardAction = (action: StepCardAction) => {
    switch (action.type) {
      case "NEXT_STEP":
        // Passive mode - user completed the step manually
        runStateRef.current.mentalModel.completed += 1;
        addMessage("system", "Step completed. Processing next step...");
        continueLoop();
        break;

      case "PAUSE":
        setArmedPauseState("PAUSED");
        runStateRef.current.armedPause = "PAUSED";
        addMessage("system", "Automation paused");
        break;

      case "RESUME":
        setArmedPauseState("RUNNING");
        runStateRef.current.armedPause = "RUNNING";
        addMessage("system", "Automation resumed");
        continueLoop();
        break;

      case "CANCEL_TASK":
        setArmedPauseState("RUNNING");
        runStateRef.current.armedPause = "RUNNING";
        runStateRef.current.mentalModel.allow_replan = true;
        addMessage("system", "Task cancelled. Ready for new instructions.");
        setCurrentStep(null);
        if (pointerRef.current) {
          pointerRef.current.hide();
        }
        break;

      case "FINISH_YES":
        addMessage("system", "Task completed successfully!");
        setCurrentStep(null);
        if (pointerRef.current) {
          pointerRef.current.hide();
        }
        break;

      case "FINISH_NO":
        runStateRef.current.mentalModel.allow_replan = true;
        addMessage("system", "Task not complete. What would you like me to do next?");
        setCurrentStep(null);
        break;

      case "EXPLAIN_TOGGLE":
        // Toggle handled by StepCard internal state
        break;
    }
  };

  const handleSubmit = async () => {
    if (!userInput.trim() || isProcessing) return;

    const input = userInput.trim();
    setUserInput("");
    addMessage("user", input);
    setIsProcessing(true);

    try {
      // Update mental model goal
      runStateRef.current.mentalModel.goal = input;

      // Start the orchestration loop
      await continueLoop();
    } catch (error: any) {
      console.error("[App] Error:", error);
      addMessage("system", `Error: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const continueLoop = async () => {
    try {
      // Capture screen
      const captureResult = await window.alfrd.captureScreen();
      if (!captureResult.success) {
        throw new Error("Failed to capture screen");
      }

      const { screenshot, screenW, screenH, originX, originY, scaleFactor } = captureResult.data;

      // Parse elements (for Passive/Armed modes)
      let topKElements: TFusedElement[] = [];
      if (mode !== "NORMAL") {
        const intent = runStateRef.current.mentalModel.goal || userInput;
        const parseResult = await parseScreen(screenshot, intent);
        topKElements = parseResult.elements.slice(0, 60); // Top-K = 60
      }

      // Run orchestration loop
      await runLoop(
        runStateRef.current,
        {
          screenshot: Buffer.from(screenshot, "base64"),
          screenW,
          screenH,
          originX,
          originY,
          topKElements,
        },
        runStateRef.current.mentalModel.goal,
        {
          onNormalResponse: (answer: string) => {
            addMessage("assistant", answer);
          },

          onPassiveStep: (step: TPlannerOutput, elements: TFusedElement[]) => {
            // Show persistent pointer
            const targetElement = elements.find((e) => e.id === step.atomic_step.target_id);
            if (targetElement && pointerRef.current) {
              pointerRef.current.show("persistent", {
                bbox: targetElement.bbox,
                parseW: screenW,
                parseH: screenH,
                screenW,
                screenH,
                originX,
                originY,
              });
            }

            // Update step card
            setCurrentStep({
              id: `step_${Date.now()}`,
              title: `Step ${runStateRef.current.mentalModel.completed + 1}`,
              hint: step.atomic_step.spoken_hint,
              rationaleBrief: step.rationale_brief,
            });

            addMessage("assistant", step.atomic_step.spoken_hint || "Ready for next step");
          },

          onArmedExecute: async (step: TPlannerOutput, elements: TFusedElement[]) => {
            // Flash pointer
            const targetElement = elements.find((e) => e.id === step.atomic_step.target_id);
            if (targetElement && pointerRef.current) {
              pointerRef.current.show("flash", {
                bbox: targetElement.bbox,
                parseW: screenW,
                parseH: screenH,
                screenW,
                screenH,
                originX,
                originY,
              });

              // Map to physical coords and execute
              const center = {
                x: (targetElement.bbox[0] + targetElement.bbox[2]) / 2,
                y: (targetElement.bbox[1] + targetElement.bbox[3]) / 2,
              };
              const physicalCoords = mapParseToPhysical(center, {
                bbox: targetElement.bbox,
                parseW: screenW,
                parseH: screenH,
                screenW,
                screenH,
                originX,
                originY,
              });

              const execArgs = {
                ...(step.atomic_step.args || {}),
                __execution: {
                  logical: center,
                  origin: { x: originX, y: originY },
                  windowLogicalRect: {
                    x: originX,
                    y: originY,
                    width: screenW,
                    height: screenH,
                  },
                  windowPhysicalRect: {
                    x: originX,
                    y: originY,
                    width: screenW,
                    height: screenH,
                  },
                  scaleFactor,
                },
              };

              const execResult = await window.alfrd.executeAction({
                action: step.atomic_step.action,
                target: physicalCoords,
                args: execArgs,
              });

              updateMentalModel(runStateRef.current.mentalModel, step, execResult.success);

              // Check if finished
              if (step.atomic_step.action === "FINISH") {
                setCurrentStep({
                  id: `step_finish`,
                  title: "Task Complete",
                  hint: "Is the task finished?",
                  canFinish: true,
                });
                return execResult.success;
              }

              // Continue loop if success
              if (execResult.success && armedPauseState === "RUNNING") {
                setTimeout(() => continueLoop(), 500);
              }

              return execResult.success;
            }

            return false;
          },

          callLLM: async (prompt: any, image: Buffer, llmMode: string) => {
            const imageBase64 = image.toString("base64");
            return await callLLM(prompt, imageBase64, llmMode);
          },
        }
      );
    } catch (error: any) {
      console.error("[App] Loop error:", error);
      addMessage("system", `Error: ${error.message}`);
    }
  };

  return (
    <div className="app-container">
      <TopBar
        mode={mode}
        armedPauseState={armedPauseState}
        onModeChange={handleModeChange}
        onToggleTTS={() => setTtsEnabled(!ttsEnabled)}
        ttsEnabled={ttsEnabled}
      />

      <Chat messages={messages} />

      {currentStep && (
        <div className="p-3">
          <StepCard
            mode={mode}
            armedPauseState={armedPauseState}
            step={currentStep}
            onAction={handleStepCardAction}
          />
        </div>
      )}

      <div className="input-area">
        <input
          type="text"
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          placeholder="Type your request..."
          className="input-field"
          disabled={isProcessing}
        />
        <button onClick={handleSubmit} disabled={isProcessing} className="send-button">
          {isProcessing ? "Processing..." : "Send"}
        </button>
      </div>
    </div>
  );
}

