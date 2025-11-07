# Alfrd Setup Guide

Complete step-by-step guide to get Alfrd up and running.

## Prerequisites Checklist

Before starting, ensure you have:

- [ ] **Node.js 18+** - [Download](https://nodejs.org/)
- [ ] **Python 3.10+** - [Download](https://www.python.org/)
- [ ] **Git** - [Download](https://git-scm.com/)
- [ ] **.NET 8 SDK (Windows)** - [Download](https://dotnet.microsoft.com/en-us/download)
- [ ] **Tesseract OCR** (for pytesseract) - [Download](https://github.com/tesseract-ocr/tesseract)
- [ ] **LLM API Key** - At least one of:
  - [Google Gemini API Key](https://ai.google.dev/)
  - [OpenAI API Key](https://platform.openai.com/)
  - [Anthropic API Key](https://www.anthropic.com/)
- [ ] **Azure Speech Key** (Optional) - [Get Free Trial](https://azure.microsoft.com/en-us/services/cognitive-services/speech-services/)

## Step 1: Clone and Install

### 1.1 Clone Repository

```bash
git clone <your-repo-url>
cd CursorVision
```

### 1.2 Install Node Dependencies

```bash
npm install
```

Or if using pnpm:

```bash
pnpm install
```

### 1.3 Install Python Dependencies

```bash
cd backend
pip install -r requirements.txt
cd ..
```

**Note**: Consider using a virtual environment:

```bash
cd backend
python -m venv venv
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate
pip install -r requirements.txt
```

## Step 2: Configure API Keys

### 2.1 Copy Environment Template

Copy `.env.example` to `.env` (if it exists), or create a new `.env` file in the root directory:

```bash
# Windows
copy .env.example .env

# macOS/Linux
cp .env.example .env
```

### 2.2 Add Your API Keys

Edit `.env` and add your keys:

```env
# Required: At least one LLM provider
GEMINI_API_KEY=AIza...your_key_here
OPENAI_API_KEY=sk-proj-...your_key_here
ANTHROPIC_API_KEY=sk-ant-...your_key_here

# Optional: For voice features
AZURE_SPEECH_KEY=your_azure_key_here
AZURE_SPEECH_REGION=eastus
```

### 2.3 Getting API Keys

**Google Gemini (Recommended)**
1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Sign in with Google account
3. Click "Get API Key"
4. Copy key to `GEMINI_API_KEY`

**OpenAI GPT**
1. Visit [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign in or create account
3. Create new secret key
4. Copy key to `OPENAI_API_KEY`

**Anthropic Claude**
1. Visit [Anthropic Console](https://console.anthropic.com/)
2. Sign in or create account
3. Generate API key
4. Copy key to `ANTHROPIC_API_KEY`

**Azure Speech Services (Optional)**
1. Visit [Azure Portal](https://portal.azure.com/)
2. Create "Speech Services" resource
3. Copy Key 1 and Region
4. Add to `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`

## Step 3: Start Services

### Option A: Automated Start (Windows)

Double-click `start-alfrd.bat` or run:

```bash
start-alfrd.bat
```

### Option B: Automated Start (macOS/Linux)

Make script executable and run:

```bash
chmod +x start-alfrd.sh
./start-alfrd.sh
```

### Option C: Manual Start

**Terminal 1 - Backend (Python):**
```bash
cd backend
python main.py
```

**Terminal 2 - UIA Sidecar (Windows):**
```bash
dotnet run --project ../UiaSidecar/UiaSidecar.csproj --urls http://127.0.0.1:7091
```

**Terminal 3 - Frontend:**
```bash
npm run dev
```

## Step 4: Verify Installation

1. **Backend Health Check**
   - Open browser to `http://127.0.0.1:8787/health`
   - Should see: `{"status": "healthy", ...}`

2. **Alfrd Overlay**
   - Overlay window should appear always-on-top
   - Default mode: Normal
   - Try typing: "What can you see on my screen?"
3. **UIA Sidecar (Windows)**
   - Visit `http://127.0.0.1:7091/` → expect `{ "ok": true, ... }`

## Step 5: First Tasks

### Test Normal Mode

1. Select "Normal" mode from dropdown
2. Type: "What's on my screen right now?"
3. Alfrd will describe visible elements

### Test Passive Mode

1. Select "Passive" mode
2. Type: "Help me search for something on Google"
3. Follow the step-by-step instructions
4. Click "Next Step" after each action

### Test Armed Mode

1. Select "Armed" mode
2. Type: "Open Notepad"
3. Expected: Automatic execution
4. Watch pointer flash before clicks

### Optional: Automated Smoke Test (Windows)

We include a small verification bundle in `tools/tests/`:

```powershell
cp tools/tests/config.example.json tools/tests/config.local.json
# place capture.png/before.png/after.png into tools/tests/
npm run smoke        # cross-platform (Node script)
npm run smoke:win    # PowerShell helper (Windows only)
```

It probes the UIA sidecar, `/parse`, and `/verify/ssim` endpoints, exiting non-zero if any layer misbehaves.

## Troubleshooting

### Backend won't start

**Error: Module not found**
```bash
cd backend
pip install -r requirements.txt --upgrade
```

**Error: Port 8787 already in use**
```bash
# Change port in backend/main.py (line 156)
# and src/services/broker.ts (line 6)
```

### Frontend won't start

**Error: Cannot find module**
```bash
rm -rf node_modules package-lock.json
npm install
```

**Error: TypeScript errors**
```bash
npm run typecheck
# Fix any reported errors
```

### Tesseract OCR (backend)

- Install [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) for your platform
- Ensure `tesseract` is available on PATH so `pytesseract` can find it

### nut-js Installation Issues

**Windows:**
```bash
npm install --global windows-build-tools
npm install @nut-tree/nut-js @nut-tree/plugin-autogui
```

**Linux:**
```bash
sudo apt-get install libxtst-dev libpng-dev
npm install @nut-tree/nut-js @nut-tree/plugin-autogui
```

**macOS:**
```bash
brew install pkg-config cairo pango libpng jpeg giflib librsvg
npm install @nut-tree/nut-js @nut-tree/plugin-autogui
```

### Permission Errors (Automation)

- **Windows**: Run as Administrator
- **macOS**: System Preferences → Security & Privacy → Privacy → Accessibility → Add Alfrd
- **Linux**: May need xdotool permissions

### LLM API Errors

**"API key not found"**
- Check `.env` file exists in root directory
- Verify key is correctly formatted
- Restart both backend and frontend

**"Rate limit exceeded"**
- Wait a few minutes
- Check your API usage quota
- Switch to different provider temporarily

## Advanced Configuration

### Performance Tuning

Edit `src/orchestrator/loop.ts`:

```typescript
// Increase Top-K for more elements
const topKElements = parseResult.elements.slice(0, 120); // Default: 60

// Adjust parse resolution
const parseResult = await parseScreen(screenshot, 1920, 1080); // Default: 1440x810
```

### Change LLM Provider

In `src/renderer/App.tsx`, modify the `callLLM` function:

```typescript
return await callLLM(
  prompt, 
  imageBase64, 
  llmMode, 
  "gpt", // Options: "gemini" | "gpt" | "claude"
  "gpt-4o" // Optional: specific model
);
```

### Custom Hotkeys

Edit `src/main/index.ts`:

```typescript
// Change emergency stop hotkey
globalShortcut.register("CommandOrControl+Q", () => {
  // Your custom hotkey
});
```

## Next Steps

- Read [Architecture Overview](docs/architecture.md) to understand how Alfrd works
- Explore [API Reference](docs/api.md) for customization
- Join our community for support and updates

## Getting Help

- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-repo/discussions)
- **Email**: support@alfrd.ai

---

**Congratulations!** 🎉 Alfrd is now ready to assist you.

Emergency Stop: `Ctrl+Alt+Backspace`

