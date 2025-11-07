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
    console.error('❌ Missing config.local.json. Copy config.example.json and adjust as needed.');
    process.exit(10);
  }

  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const [, , imgPath] = process.argv;

  if (!imgPath) {
    console.error('usage: node tools/tests/test-parse.js <capture.png>');
    process.exit(1);
  }

  const resolvedImg = path.resolve(imgPath);
  if (!fs.existsSync(resolvedImg)) {
    console.error(`❌ capture not found: ${resolvedImg}`);
    process.exit(2);
  }

  const png_b64 = fs.readFileSync(resolvedImg, 'base64');

  const res = await fetch(`${cfg.backendUrl}/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ png_b64, intent: cfg.intent }),
  });

  if (!res.ok) {
    console.error(`❌ parse failed: ${res.status}`);
    process.exit(3);
  }

  const json = await res.json();
  console.log(JSON.stringify(json, null, 2));

  if (!json.candidates || json.candidates.length === 0) {
    console.error('❌ No candidates returned from /parse');
    process.exit(4);
  }

  const top = json.candidates[0];
  console.log(
    `✅ Top candidate: ${(top.label || top.target_id)} @ (${top.center.x},${top.center.y}) score=${top.score}`
  );
}

main().catch((err) => {
  console.error('❌ test-parse error:', err);
  process.exit(100);
});

