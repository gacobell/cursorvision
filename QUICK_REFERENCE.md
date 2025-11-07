# Alfrd Quick Reference

Fast reference for common commands, shortcuts, and troubleshooting.

## Quick Start Commands

```bash
# Start backend
cd backend && python main.py

# Start UIA sidecar (Windows)
dotnet run --project ../UiaSidecar/UiaSidecar.csproj --urls http://127.0.0.1:7091

# Start frontend (separate terminal)
npm run dev

# Windows smoke bundle
npm run smoke
npm run smoke:win

# Or use automated scripts
./start-alfrd.sh       # macOS/Linux
start-alfrd.bat        # Windows
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Alt+Backspace` | Emergency stop (global) |
| `Enter` | Send message/command |
| `Esc` | Cancel input |

## Mode Commands

### Normal Mode Examples

```
"What's visible on my screen?"
"What buttons can I see?"
"Read the title of this window"
"What time is it?"
"What's the weather in New York?"
```

### Passive Mode Examples

```
"Help me search for wireless headphones on Amazon"
"Guide me through sending an email"
"Show me how to open Calculator"
"Walk me through creating a new document"
```

### Armed Mode Examples

```
"Search for wireless headphones on Amazon"
"Open Notepad and type Hello World"
"Go to YouTube and search for cooking videos"
"Open Calculator and add 5 plus 3"
```

## Action Keywords

### Navigation
- `open` - Open application or website
- `navigate to` - Go to URL
- `go to` - Navigate
- `close` - Close window/tab

### Interaction
- `click` - Single click
- `double-click` - Double click
- `right-click` - Context menu
- `type` - Keyboard input
- `press` - Single key press
- `scroll` - Scroll page

### Search
- `search for` - Execute search
- `find` - Locate element
- `look for` - Search

## API Endpoints

### Backend (Port 8787)

```bash
# Health check
curl http://127.0.0.1:8787/health

# Parse screen
curl -X POST http://127.0.0.1:8787/parse \
  -H "Content-Type: application/json" \
  -d '{"png_b64": "...", "intent": "click Search"}'

# Call LLM
curl -X POST http://127.0.0.1:8787/llm \
  -H "Content-Type: application/json" \
  -d '{"prompt": {...}, "mode": "NORMAL", "provider": "gemini"}'
```

## Environment Variables

```env
# LLM Providers
GEMINI_API_KEY=AIza...
OPENAI_API_KEY=sk-proj-...
ANTHROPIC_API_KEY=sk-ant-...

# Azure Speech
AZURE_SPEECH_KEY=...
AZURE_SPEECH_REGION=eastus

# Configuration
ALFRD_BACKEND_URL=http://127.0.0.1:8787
UIA_URL=http://127.0.0.1:7091
BACKEND_PORT=8787
PARSE_WIDTH=1440
PARSE_HEIGHT=810
PERFORMANCE_PROFILE=cpu_safe  # or gpu_fast
```

## File Locations

```
Config:           .env
Database:         ~/.alfrd/alfrd.db (user data path)
Logs:             console output (dev mode)
Screenshots:      temp buffer (not saved)
Session History:  SQLite database
```

## Common Issues & Fixes

### "Backend not responding"

```bash
# Check if backend is running
curl http://127.0.0.1:8787/health

# Restart backend
cd backend && python main.py
```

### "API key invalid"

```bash
# Verify .env file
cat .env | grep API_KEY

# Test key manually
curl -X POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=YOUR_KEY
```

### "Screen capture failed"

```powershell
# Windows: Check display scaling
# Settings → Display → Scale = 100% recommended

# Restart Electron app
```

### "Actions not executing"

```bash
# Check nut-js installation
npm ls @nut-tree/nut-js

# Reinstall if needed
npm install @nut-tree/nut-js @nut-tree/plugin-autogui --force

# Windows: May need admin privileges
# macOS: Grant Accessibility permissions
# Linux: Install libxtst-dev, libpng-dev
```

### nut-js Installation Issues

- Install Tesseract OCR and ensure `tesseract` is on PATH
- Verify backend can load pytesseract: `python -c "import pytesseract; print(pytesseract.get_tesseract_version())"`

### "Pointer not showing"

```javascript
// Check overlay z-index
// Browser Dev Tools → Inspect pointer element
// z-index should be 2147483647

// Restart app if overlay window is hidden
```

## Development Commands

```bash
# Type checking
npm run typecheck

# Linting
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview

# Clean build artifacts
rm -rf dist dist-electron node_modules
npm install
```

## Database Queries

```sql
-- View active sessions
SELECT * FROM sessions WHERE status = 'active';

-- View session steps
SELECT * FROM steps WHERE session_id = 1 ORDER BY timestamp;

-- View mental model
SELECT * FROM mental_models WHERE session_id = 1;

-- View messages
SELECT role, content, timestamp FROM messages WHERE session_id = 1;

-- Clear old sessions (>7 days)
DELETE FROM sessions WHERE ended_at < strftime('%s', 'now', '-7 days') * 1000;
```

## Performance Tuning

### Increase Top-K Elements

`src/orchestrator/loop.ts`:
```typescript
const topKElements = parseResult.elements.slice(0, 120); // Default: 60
```

### Adjust Parse Resolution

`src/services/broker.ts`:
```typescript
export async function parseScreen(
  imageBase64: string,
  parseWidth: number = 1920,  // Increase from 1440
  parseHeight: number = 1080  // Increase from 810
): Promise<ParseResult> {
```

### Change LLM Provider

`src/renderer/App.tsx`:
```typescript
callLLM: async (prompt: any, image: Buffer, llmMode: string) => {
  const imageBase64 = image.toString("base64");
  return await callLLM(
    prompt, 
    imageBase64, 
    llmMode,
    "gpt",  // Change provider: gemini | gpt | claude
    "gpt-4o"  // Specify model
  );
}
```

### Reduce LLM Calls

```typescript
// Add caching for repeated screens
const screenCache = new Map<string, TPlannerOutput>();

// Cache key: hash of screen + mental model state
const cacheKey = hash(screenshot + JSON.stringify(mentalModel));
if (screenCache.has(cacheKey)) {
  return screenCache.get(cacheKey);
}
```

## Useful Scripts

### Clear Session History

```bash
# Backup database
cp ~/.alfrd/alfrd.db ~/.alfrd/alfrd.db.backup

# Clear all sessions
sqlite3 ~/.alfrd/alfrd.db "DELETE FROM sessions;"
```

### Export Session Transcript

```bash
sqlite3 ~/.alfrd/alfrd.db << EOF
.mode csv
.output session_1_transcript.csv
SELECT timestamp, role, content FROM messages WHERE session_id = 1;
.quit
EOF
```

### Monitor Backend Logs

```bash
cd backend
python main.py 2>&1 | tee alfrd-backend.log
```

## Testing Examples

### Test Normal Mode

```javascript
// In overlay input:
"What can you see on my screen?"
// Expected: Description of visible elements
```

### Test Passive Mode

```javascript
// Switch to Passive mode
"Help me open Notepad"
// Expected: Step card with pointer at Start menu
// Click [Next Step] after each action
```

### Test Armed Mode

```javascript
// Switch to Armed mode  
"Open Notepad"
// Expected: Automatic execution
// Watch pointer flash before clicks
```

## Monitoring & Debugging

### Enable Debug Logging

`src/main/index.ts`:
```typescript
const DEBUG = true;
if (DEBUG) {
  console.log('[Debug]', ...);
}
```

### View Browser Console

```javascript
// In dev mode, Dev Tools open automatically
// Check Console tab for errors/warnings
```

### Inspect Mental Model State

```javascript
// Add to src/renderer/App.tsx:
useEffect(() => {
  console.log('[Mental Model]', runStateRef.current.mentalModel);
}, [runStateRef.current.mentalModel]);
```

## API Key Management

### Rotate Keys

```bash
# Update .env with new key
nano .env

# Restart both services
pkill -f "python main.py"
pkill -f "npm run dev"

# Restart
./start-alfrd.sh
```

### Test Keys Separately

```bash
# Test Gemini
curl "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=$GEMINI_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"contents":[{"parts":[{"text":"Hello"}]}]}'

# Test OpenAI
curl https://api.openai.com/v1/chat/completions \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"Hello"}]}'

# Test Anthropic
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "content-type: application/json" \
  -d '{"model":"claude-3-5-sonnet-20241022","max_tokens":1024,"messages":[{"role":"user","content":"Hello"}]}'
```

## Support Resources

- **GitHub Issues**: Report bugs
- **Discussions**: Ask questions
- **Architecture**: See ARCHITECTURE.md
- **Setup Guide**: See SETUP.md
- **README**: See README.md

---

**Quick Tip**: Use `Ctrl+Alt+Backspace` to stop automation instantly if something goes wrong!

