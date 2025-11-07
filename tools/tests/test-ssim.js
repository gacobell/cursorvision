'use strict';

const fs = require('fs');
const path = require('path');

const fetch = globalThis.fetch;

async function main() {
  if (typeof fetch !== 'function') {
    console.error('❌ fetch API unavailable. Use Node.js 18+ or enable experimental fetch.');
    process.exit(99);
  }

  const cfgPath = path.resolve('tools/tests/config.local.json');
  if (!fs.existsSync(cfgPath)) {
    console.error('❌ Missing config.local.json. Copy config.example.json first.');
    process.exit(10);
  }

  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const [, , beforePath, afterPath] = process.argv;

  if (!beforePath || !afterPath) {
    console.error('usage: node tools/tests/test-ssim.js <before.png> <after.png>');
    process.exit(1);
  }

  const beforeResolved = path.resolve(beforePath);
  const afterResolved = path.resolve(afterPath);

  if (!fs.existsSync(beforeResolved) || !fs.existsSync(afterResolved)) {
    console.error('❌ Provide valid before/after PNG paths.');
    process.exit(2);
  }

  const prev_png_b64 = fs.readFileSync(beforeResolved, 'base64');
  const next_png_b64 = fs.readFileSync(afterResolved, 'base64');

  const res = await fetch(`${cfg.backendUrl}/verify/ssim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prev_png_b64, next_png_b64, roi: cfg.roi }),
  });

  if (!res.ok) {
    console.error(`❌ /verify/ssim failed: ${res.status}`);
    process.exit(3);
  }

  const json = await res.json();
  console.log(json);

  const ssim = Number(json.ssim ?? 1);
  const pass = ssim < cfg.ssimThresholdRoi;
  console.log(pass ? '✅ ROI changed (good)' : '⚠️ ROI unchanged (maybe re-click or widen ROI)');
  process.exit(pass ? 0 : 4);
}

main().catch((err) => {
  console.error('❌ test-ssim error:', err);
  process.exit(100);
});

