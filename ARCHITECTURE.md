# Alfrd Architecture

Deep dive into Alfrd's system design, data flow, and component interaction.

## System Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        USER LAYER                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Overlay   │  │    Voice    │  │  Hotkeys    │          │
│  │     UI      │  │   Input     │  │             │          │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘          │
└─────────┼─────────────────┼─────────────────┼────────────────┘
          │                 │                 │
┌─────────▼─────────────────▼─────────────────▼────────────────┐
│                    ORCHESTRATOR LAYER                         │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  Intent Router → Loop Controller → Mental Model      │    │
│  └──────────────────────────────────────────────────────┘    │
└─────────┬────────────────────────────────────┬────────────────┘
          │                                    │
          ▼                                    ▼
┌─────────────────────┐            ┌─────────────────────┐
│  PERCEPTION LAYER   │            │   EXECUTION LAYER   │
│                     │            │                     │
│  • Screen Capture   │            │  • Mouse Control    │
│  • DOM/CDP Harvest  │            │  • Keyboard Input   │
│  • UIA Sidecar      │            │  • Verification     │
│  • Grid Diff        │            │  • Persistence      │
│  • ROI Stability    │            │  • Persistence      │
└──────────┬──────────┘            └─────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────┐
│                      BACKEND SERVICES                         │
│  ┌────────────────────────┐      ┌─────────────────┐        │
│  │  Vision Parse (OCR)    │      │   LLM Broker    │        │
│  │  • pytesseract OCR     │      │  • Gemini       │        │
│  │  • OpenCV Heuristics   │      │  • GPT          │        │
│  │  • Candidate Ranking   │      │  • Claude       │        │
│  └────────────────────────┘      └─────────────────┘        │
│                                                                │
│  + Windows UIA Sidecar (C#)                                    │
│    • /hit-test /tree /focus                                    │
│    • Stable runtime IDs / focus control                        │
└──────────────────────────────────────────────────────────────┘
```

## Mode System

### Mode State Machine

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│  ┌─────────┐      ┌──────────┐      ┌────────┐        │
│  │ NORMAL  │◄────►│ PASSIVE  │◄────►│ ARMED  │        │
│  └─────────┘      └──────────┘      └────────┘        │
│      │                 │                 │             │
│      │                 │           ┌─────▼─────┐      │
│      │                 │           │  PAUSED   │      │
│      │                 │           │  (Armed)  │      │
│      │                 │           └─────┬─────┘      │
│      │                 │                 │             │
│      └────────┬────────┴─────────────────┘             │
│               │                                         │
│         User Control Only                              │
│    (Mode never changes automatically)                  │
└─────────────────────────────────────────────────────────┘
```

### Mode Behavior Matrix

| Feature | Normal | Passive | Armed |
|---------|--------|---------|-------|
| Screen Capture | ✓ (once) | ✓ (loop) | ✓ (loop) |
| Intent Classification | ✓ | ✓ | ✓ |
| Vision Parse (OCR) | ✗ | ✓ | ✓ |
| DOM/UIA Harvest | Light | Full | Full |
| Mental Model | ✗ | ✓ | ✓ |
| Planner LLM Call | ✗ | ✓ | ✓ |
| Pointer Display | ✗ | Persistent | Flash |
| Action Execution | ✗ | ✗ | ✓ |
| Verification | ✗ | Light | Full |
| User Interaction | Chat only | Next Step | Pause/Resume |

## Data Flow

### 1. Normal Mode Flow

```
User Input
    │
    ├─► Intent Router → QA
    │
    ├─► Capture Screen (once)
    │
    ├─► Build ScreenSummary
    │   └─► DOM snapshot (text only)
    │
    ├─► LLM (text + image)
    │   └─► "You are a grounded assistant..."
    │
    └─► Display Answer
```

### 2. Passive Mode Flow

```
User Input
    │
    ├─► Intent Router → ACTION
    │
    ├─► Initialize Mental Model
    │   └─► goal, task_plan: [], next_milestone: "INIT"
    │
    ├─► Loop Start ◄──────────────────┐
    │                                 │
    ├─► Capture Screen                │
    │                                 │
    ├─► Grid Diff → ROI Stability     │
    │                                 │
    ├─► Harvest Elements              │
    │   ├─► DOM/CDP (fast path)       │
    │   ├─► UIA Sidecar (runtime IDs) │
    │   └─► OCR heuristics (vision)   │
    │                                 │
    ├─► Fuse & Rank → Top-K (60)      │
    │                                 │
    ├─► LLM Planner                   │
    │   └─► Returns JSON:             │
    │       • atomic_step              │
    │       • spoken_hint              │
    │       • task_plan                │
    │                                 │
    ├─► Validate JSON (canary)        │
    │                                 │
    ├─► Show Pointer (persistent)     │
    │                                 │
    ├─► Display Step Card             │
    │   └─► [Next Step] [Explain]     │
    │                                 │
    ├─► Wait for User Action          │
    │                                 │
    ├─► Light Verify (optional)       │
    │                                 │
    ├─► Update Mental Model           │
    │                                 │
    └─► Loop Continue ────────────────┘
```

### 3. Armed Mode Flow

```
User Input
    │
    ├─► Intent Router → ACTION
    │
    ├─► Initialize Mental Model
    │
    ├─► Loop Start ◄──────────────────┐
    │                                 │
    ├─► Pause Gate                    │
    │   └─► If PAUSED → wait          │
    │                                 │
    ├─► Capture Screen                │
    │                                 │
    ├─► Grid Diff → ROI Stability     │
    │                                 │
    ├─► Harvest Elements              │
    │   ├─► DOM/CDP (fast path)       │
    │   ├─► UIA Sidecar (runtime IDs) │
    │   └─► OCR heuristics (vision)   │
    │                                 │
    ├─► Fuse & Rank → Top-K (60)      │
    │                                 │
    ├─► LLM Planner                   │
    │   └─► Returns JSON:             │
    │       • atomic_step              │
    │       • task_plan                │
    │                                 │
    ├─► Validate JSON (canary)        │
    │                                 │
    ├─► Pre-click Micro-OCR           │
    │   └─► Verify target text        │
    │                                 │
    ├─► Flash Pointer (100-200ms)     │
    │                                 │
    ├─► Execute Action                │
    │   ├─► Map parse → physical      │
    │   ├─► mouse.move(...)           │
    │   ├─► mouse.click(...)          │
    │   └─► Delays (150ms mouse)      │
    │                                 │
    ├─► Verify State Change           │
    │   ├─► URL/Title check           │
    │   └─► SSIM screen diff          │
    │                                 │
    ├─► Update Mental Model           │
    │   └─► completed++               │
    │                                 │
    ├─► Check if FINISH               │
    │   └─► Show "Task Finished?"     │
    │                                 │
    └─► Loop Continue ────────────────┘
```

## Component Details

### 1. Orchestrator

**Intent Router** (`orchestrator/intent.ts`)
- Regex-based classification
- Inputs: user text, screen summary
- Outputs: QA | ACTION | MIXED
- Deterministic, local (no LLM call)

**Mental Model** (`orchestrator/mentalModel.ts`)
```typescript
{
  goal: string;              // Immutable user request
  task_plan: string[];       // Plan steps
  completed: number;         // Progress counter
  next_milestone: string;    // Current target
  plan_version: number;      // Replan tracking
  allow_replan: boolean;     // Gate for replanning
  last_screen_hash: string;  // Change detection
  last_url: string;          // Navigation tracking
  history: Array<{           // Execution log
    ts, atomic_step, result, latency_ms
  }>;
}
```

**Main Loop** (`orchestrator/loop.ts`)
- Single orchestration function
- Handles all three modes
- Calls perception → planning → execution
- Returns control between steps

### 2. Perception Layer

**Screen Capture** (`main/capture.ts`)
- Uses Electron `desktopCapturer`
- DPI-aware (per-monitor v2)
- Sharp for resize/format conversion
- Grid diff for change detection (16×9 tiles)

**DOM Harvesting** (`main/cdp.ts`)
- Chrome DevTools Protocol
- Requires `--remote-debugging-port=9222`
- Queries accessibility tree
- Returns roles, names, bounding rects

**UIA Harvesting** (`main/uia.ts` + `UiaSidecar`)
- Lightweight .NET (Kestrel) microservice exposing `/hit-test`, `/tree`, `/focus`
- Returns stable runtime IDs + bounding boxes via Windows UI Automation
- Electron main process fetches JSON, validates with Zod, and flattens to fused elements
- Enables focus control and reduces brittleness from pixel drift

**Element Fusion**
```typescript
function fuseElements(
  domElements: DomElement[],
  uiaElements: UiaElement[],
  visionElements: VisionElement[]
): FusedElement[] {
  // 1. Spatial deduplication (IoU > 0.7)
  // 2. DOM/UIA runtime IDs win ties (more reliable)
  // 3. Vision heuristics fill gaps (pytesseract/OpenCV)
  // 4. Normalize coordinates
  // 5. Rank by relevance
}
```

**Top-K Ranking**
- Default: 60 elements
- Criteria:
  1. Clickable > non-clickable
  2. Visible area (bbox size)
  3. Text content quality
  4. Semantic type (button > text)
- Widen to 120 on target miss

### 3. Execution Layer

**Executor** (`main/executor.ts`)
- `@nut-tree/nut-js` for native input (with AutoGUI plugin)
- Action pacing:
  - Mouse: 150ms between moves
  - Keys: 10ms between presses
  - Focus settle: 350ms after action
- Pre-click verification with micro-OCR

**Verification** (`main/verification.ts`)
- **URL Method**: `currentURL !== lastURL`
- **Title Method**: `currentTitle !== lastTitle`
- **SSIM Method**: Delegates to FastAPI `/verify/ssim` (OpenCV + skimage SSIM)
  - Threshold: SSIM < 0.93 ⇒ change detected
  - Works on grayscale, optional ROI trimming

**Pointer Controller** (`overlay/pointerController.ts`)
- Fixed position `div` overlay
- Parse → physical coordinate mapping:
  ```typescript
  physicalX = parseX * (screenW / parseW) + originX
  physicalY = parseY * (screenH / parseH) + originY
  ```
- Persistent: pulsing animation (1.2s loop)
- Flash: 160ms display then hide

### 4. Backend Services

**FastAPI Structure** (`backend/main.py`)
```
POST /parse
  - Input: png_b64, intent (string)
  - Output: { latency_ms, candidates[] }

POST /llm
  - Input: prompt, image_base64, mode, provider
  - Output: response, latency_ms

POST /verify/ssim
  - Input: prev/next PNG (base64), optional ROI
  - Output: { ssim }

GET /health
  - Output: { status, llm_broker }
```

**Vision Heuristics** (`backend/omniparser.py`)
1. Decode PNG → BGR frame (OpenCV)
2. pytesseract `image_to_data` → candidate text boxes (confidence filtered)
3. Canny + contour heuristics → rectangular button candidates
4. Fuzzy match goal text ("search", "ok", etc.) to OCR tokens (score + boost)
5. Emit top-5 targets with `target_id`, bbox, center, confidence

**LLM Broker** (`backend/llm_broker.py`)
- Unified interface for 3 providers
- Multimodal support (text + image)
- JSON mode for Passive/Armed
- Provider fallback on failure

### 5. Persistence Layer

**SQLite Schema** (`persistence/db.ts`)
```sql
sessions (id, goal, mode, started_at, ended_at, status)
steps (id, session_id, step_index, action, target_id, args, result, latency_ms, timestamp)
mental_models (session_id, goal, task_plan, completed, ...)
messages (id, session_id, role, content, timestamp)
```

**Autosave Behavior**
- Every atomic step → `saveStep()`
- Mental model changes → `saveMentalModel()`
- On crash: `getLastActiveSession()` → restore

### 6. Voice Integration

**TTS** (`voice/tts.ts`)
- Azure Neural Voices (streaming)
- Low-latency synthesis (<500ms)
- Barge-in support via `stop()`
- Voice: `en-US-AriaNeural`

**STT** (`voice/stt.ts`)
- Azure Speech Recognition
- Continuous mode for natural flow
- Barge-in threshold: 200ms speech
- Real-time interim results

## Security & Safety

### 1. JSON Canary System

```typescript
function validatePlannerJSON(raw: string, allowedIds: Set<string>) {
  // 1. Parse JSON (catch syntax errors)
  // 2. Zod schema validation
  // 3. Check target_id ∈ allowedIds
  // 4. Count violations
  //    → 2 consecutive = lower temp + shorter prompt + switch provider
}
```

### 2. Action Guardrails

- **Coordinate Sanity**: Clamp to desktop bounds
- **Pre-click OCR**: Token match verification
- **Rate Limiting**: 150ms minimum between actions
- **Dead-man Hotkey**: `Ctrl+Alt+Backspace` global stop
- **Pause Gate**: Zero actions when `armedPause=PAUSED`

### 3. ROI Stability Gate

```typescript
// Ignore tiles with >5 fps change rate
// Require ≥180-300ms stability before parsing
// Whitelist known animation regions (ads, videos)
```

### 4. Barge-in Safety

```typescript
// While TTS playing:
// - Ignore VAD unless speech >200ms
// - Spectral gate (not just volume)
// - Optional push-to-talk override
```

## Performance Optimization

### 1. Grid-based Change Detection

```
Screen split into 16×9 = 144 tiles
Only re-parse changed tiles
Scroll detection → translate cache
ROI stability gate → skip noisy regions
```

### 2. Coordinate Caching

```typescript
// Keep element list across frames
// Update only when screen changes
// Reuse Top-K ranking
```

### 3. Parse Width Scaling

```
CPU Mode:  1440x810  → ~1.0-1.8s per loop
GPU Mode:  1920x1080 → ~0.4-0.8s per loop
Maintains aspect ratio for coordinate accuracy
```

### 4. Token Discipline

**Normal Mode**:
- 1 image + tiny DOM snapshot
- ~2K tokens/call

**Passive/Armed**:
- 1 image + Top-K 60 + mental model + instructions
- ~5-8K tokens/call
- JSON schema enforces brevity

## Extension Points

### 1. Adding New Actions

Edit `orchestrator/schema.ts`:
```typescript
export const ActionEnum = z.enum([
  "CLICK", "TYPE", ..., "YOUR_NEW_ACTION"
]);
```

Edit `main/executor.ts`:
```typescript
case "YOUR_NEW_ACTION":
  await performYourAction(params);
  break;
```

### 2. Custom Element Types

Edit `backend/omniparser.py`:
```python
def _detect_objects(self, img_array):
  # Add custom detection logic
  # Return new element types
```

### 3. New LLM Providers

Edit `backend/llm_broker.py`:
```python
async def _call_your_provider(self, ...):
  # Implement provider API call
  # Return text response
```

### 4. Platform Support

**Linux/macOS**:
- Replace UIA with AT-SPI (Linux) or Accessibility API (macOS)
- Update `main/uia.ts` with platform-specific bindings

## Testing Strategy

### Unit Tests
- `orchestrator/` modules (pure TypeScript)
- `backend/` services (FastAPI test client)
- Mock external dependencies (LLM, vision)

### Integration Tests
- Full loop with mock screen captures
- Action execution in sandboxed environment
- Verification system with known state changes

### E2E Tests
- Real browser automation tasks
- Notepad text entry
- Calculator operations
- Screenshot comparisons

## Deployment Considerations

### Packaging
```bash
npm run build
# Creates distributable in dist/
# Includes Electron app + bundled backend
```

### System Requirements
- **Minimum**: 4GB RAM, 2-core CPU
- **Recommended**: 8GB RAM, 4-core CPU, GPU
- **Storage**: 2GB for app + models

### Security Hardening
1. Encrypt API keys at rest
2. Sandbox action execution
3. Allowlist/blocklist for domains/apps
4. User confirmation gates for sensitive actions

---

**Questions?** Open an issue or discussion on GitHub.

