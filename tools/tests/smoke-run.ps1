param(
  [string]$Capture = "tools/tests/capture.png",
  [string]$Before = "tools/tests/before.png",
  [string]$After = "tools/tests/after.png"
)

Write-Host "== UIA probe ==" -ForegroundColor Cyan
node tools/tests/test-uia.js 500 300
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "== Parse probe ==" -ForegroundColor Cyan
if (!(Test-Path $Capture)) { Write-Error "Provide a capture.png"; exit 10 }
node tools/tests/test-parse.js $Capture
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "== SSIM probe ==" -ForegroundColor Cyan
if (!(Test-Path $Before) -or !(Test-Path $After)) { Write-Error "Provide before/after images"; exit 11 }
node tools/tests/test-ssim.js $Before $After
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "✅ Smoke passed." -ForegroundColor Green

