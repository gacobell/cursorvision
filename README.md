# Alfrd

> A desktop AI assistant with vision and automation capabilities

Alfrd is an AI-powered desktop assistant that can see your screen and act on it — click, type, scroll, and complete tasks automatically. Think of it like ChatGPT, but with hands and eyes.

## 🌟 Features

### Three Operating Modes

- **Normal Mode**: Grounded Q&A using screen context. Alfrd reads your screen to answer questions intelligently without taking any actions.

- **Passive Mode**: Guided mode where Alfrd plans steps and shows you exactly what to do with a persistent white pointer and step-by-step instructions. You execute each action manually.

- **Armed Mode**: Full automation. Alfrd takes control, moving the mouse, clicking, typing, and completing entire tasks autonomously with verification at each step.

### Key Capabilities

- 🎯 **Vision-Based Perception**: Uses OmniParser v2 to detect all UI elements (buttons, inputs, text, icons)
- 🖱️ **Native Automation**: Mouse control, keyboard input, and scroll automation via @nut-tree/nut-js + AutoGUI plugin
- 🛰️ **UIA Sidecar**: Lightweight C# microservice for Windows UI Automation (runtime IDs, focus, hit-test)
- 👀 **OCR Heuristics**: pytesseract + OpenCV pipeline for minimum viable target detection while OmniParser v2 bakes
- 🧠 **Mental Model**: Maintains task progress and planning state across steps
- 🔄 **Smart Verification**: Validates each action using URL/title checks or SSIM screen comparison
- 💾 **Persistence**: SQLite-based session history with crash recovery
- 🗣️ **Voice Integration**: Azure Neural TTS and STT with barge-in detection
- 🎨 **Beautiful Overlay**: Always-on-top, resizable UI with dark glass aesthetic
- 🔒 **Safety Features**: Emergency stop hotkey, rate limiting, action verification

## 🏗️ Architecture

```
┌─────────────────┐
│  Electron UI    │  ← React + Tailwind overlay
│  (Renderer)     │
└────────┬────────┘
         │
┌────────▼────────┐
│  Orchestrator   │  ← Loop, intent router, mental model
│  (TypeScript)   │
└────────┬────────┘
         │
┌────────▼────────┐     ┌──────────────┐
│  Main Process   │────→│  FastAPI     │
│  (Electron)     │     │  Backend     │
│                 │     └──────────────┘
│  • Capture      │            │
│  • Executor     │     ┌──────▼──────┐
│  • UIA/CDP      │────→│ UIA Sidecar │
│  • Verification │     │ OmniParser* │
└─────────────────┘     │ LLM Broker  │
                        └─────┬───────┘
                              │
                 ┌────────────▼────────────┐
                 │  OCR / Heuristic Parse  │
                 │  (pytesseract + OpenCV) │
                 └─────────────────────────┘
*currently a lightweight OCR pipeline until OmniParser v2 lands
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm/pnpm
- Python 3.10+ (for backend)
- Windows 10/11 (for UI Automation support)
- .NET 8 SDK (for UIA sidecar on Windows)
- Tesseract OCR installed and on PATH (pytesseract backend)
- API keys for LLM providers (Gemini, OpenAI, or Anthropic)
- Azure Cognitive Services key (for TTS/STT)

### Installation

1. **Clone the repository**

```bash
cd CursorVision
```

2. **Install frontend dependencies**

```bash
npm install
# or
pnpm install
```

3. **Install backend dependencies**

```bash
cd backend
pip install -r requirements.txt
```

4. **Configure API keys**

Create a `.env` file in the root directory:

```env
# LLM Providers (at least one required)
GEMINI_API_KEY=your_gemini_key_here
OPENAI_API_KEY=your_openai_key_here
ANTHROPIC_API_KEY=your_anthropic_key_here

# Azure Speech Services (optional for voice)
AZURE_SPEECH_KEY=your_azure_key_here
AZURE_SPEECH_REGION=eastus

# UI Automation sidecar (Windows)
UIA_URL=http://127.0.0.1:7091
```

5. **Run the Windows UIA sidecar (Windows only)**

```bash
dotnet run --project UiaSidecar/UiaSidecar.csproj --urls http://127.0.0.1:7091
```

6. **Start the app (backend + Electron)**

```bash
npm run dev
```

The convenience script launches:
- FastAPI backend at `http://127.0.0.1:8787`
- Electron renderer with Vite dev server

## 🎮 Usage

### Basic Workflow

1. **Launch Alfrd**: The overlay window appears always-on-top
2. **Select Mode**: Choose Normal, Passive, or Armed from the mode pill
3. **Give Instructions**: Type or speak your request
4. **Monitor Progress**: Watch step cards and pointer indicators
5. **Emergency Stop**: Press `Ctrl+Alt+Backspace` to halt automation instantly

### Example Tasks

**Normal Mode**
```
"What's the title of the current page?"
"What buttons are visible on screen?"
```

**Passive Mode**
```
"Help me search for hummingbird feeders on Amazon"
→ Alfrd shows you each step with a pointer
```

**Armed Mode**
```
"Search for hummingbird feeders on Amazon and open the first result"
→ Alfrd completes the entire task automatically
```

## 📁 Project Structure

```
CursorVision/
├── src/
│   ├── main/              # Electron main process
│   │   ├── index.ts       # Entry point
│   │   ├── capture.ts     # Screen capture + grid diff
│   │   ├── executor.ts    # Mouse/keyboard automation
│   │   ├── uia.ts         # Windows UI Automation
│   │   ├── cdp.ts         # Chrome DevTools Protocol
│   │   └── verification.ts # State change verification
│   ├── preload/           # IPC bridge
│   │   └── index.ts
│   ├── renderer/          # React UI
│   │   ├── App.tsx        # Main application
│   │   ├── main.tsx       # React entry point
│   │   └── index.html
│   ├── orchestrator/      # Core logic
│   │   ├── schema.ts      # Zod schemas + validation
│   │   ├── intent.ts      # QA vs ACTION classifier
│   │   ├── handlers.ts    # Action handlers
│   │   ├── mentalModel.ts # State management
│   │   └── loop.ts        # Main orchestration loop
│   ├── overlay/           # UI components
│   │   ├── components/
│   │   │   ├── TopBar.tsx
│   │   │   ├── StepCard.tsx
│   │   │   └── Chat.tsx
│   │   └── pointerController.ts
│   ├── voice/             # TTS/STT
│   │   ├── tts.ts
│   │   └── stt.ts
│   ├── persistence/       # Database
│   │   └── db.ts
│   └── services/          # API clients
│       └── broker.ts
├── backend/               # Python FastAPI
│   ├── main.py           # API server
│   ├── omniparser.py     # UI element detection
│   ├── llm_broker.py     # LLM interface
│   └── requirements.txt
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── README.md
```

## 🔧 Configuration

### Performance Profiles

**CPU Safe Mode** (default)
- Parse width: 1440px
- Full OCR + captioning enabled
- Loop time: ~1.0–1.8s

**GPU Fast Mode**
- Parse width: 1920px
- Optimized for dedicated GPU
- Loop time: ~0.4–0.8s

### Customization

Edit `src/orchestrator/loop.ts` to adjust:
- Top-K element count (default: 60)
- Stability gate thresholds
- LLM temperature
- Action pacing delays

## 🛡️ Safety & Privacy

- **Local-First**: All screen processing happens locally (C# sidecar + Python OCR)
- **API Keys**: Encrypted at rest (when implemented)
- **Session History**: Stored in local SQLite database
- **Emergency Stop**: Global hotkey to halt all automation
- **Action Verification**: Pre-click OCR checks prevent misclicks
- **Rate Limiting**: Built-in delays between actions

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines before submitting PRs.

### Development

```bash
# Run backend + Electron (dev)
npm run dev

# Backend only
npm run dev:backend

# UIA sidecar (Windows)
dotnet run --project UiaSidecar/UiaSidecar.csproj --urls http://127.0.0.1:7091

# Electron only
npm run dev:electron

# Build for production
npm run build

# Type checking
npm run typecheck

# Linting
npm run lint

# Windows smoke test bundle
npm run smoke

# Windows PowerShell variant
npm run smoke:win
```

### Smoke Tests (Windows)

We ship a lightweight “Actions Test Pack” under `tools/tests/`.

1. Copy the config template and adjust if needed:
   ```bash
   cp tools/tests/config.example.json tools/tests/config.local.json
   ```
2. Capture three screenshots (`capture.png`, `before.png`, `after.png`) into `tools/tests/`.
3. With the UIA sidecar, backend, and Electron app running, execute:
   ```powershell
   npm run smoke:win
   ```
   The script probes `/hit-test`, `/parse`, and `/verify/ssim`, failing fast with clear messages when a layer is unhealthy.

## 📝 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

- OmniParser for vision-based UI element detection
- Electron for cross-platform desktop framework
- Azure Cognitive Services for TTS/STT
- Google Gemini, OpenAI GPT, Anthropic Claude for LLM capabilities

## 🐛 Known Issues & Limitations

- Windows-only UI Automation (UIA) support
- Chrome/Edge CDP requires remote debugging port
- OmniParser models need to be downloaded separately
- Voice features require Azure subscription
- RobotJS may require admin privileges on some systems

## 📚 Documentation

For detailed documentation, see:
- [Architecture Overview](docs/architecture.md) (TODO)
- [API Reference](docs/api.md) (TODO)
- [Troubleshooting](docs/troubleshooting.md) (TODO)

---

Built with ❤️ by the Alfrd team

