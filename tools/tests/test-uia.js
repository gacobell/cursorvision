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
  const [, , xs, ys] = process.argv;
  const x = Number.parseInt(xs, 10);
  const y = Number.parseInt(ys, 10);

  if (Number.isNaN(x) || Number.isNaN(y)) {
    console.error('usage: node tools/tests/test-uia.js <x> <y>');
    process.exit(1);
  }

  try {
    const root = await fetch(`${cfg.uiaUrl}/`).then((r) => r.json());
    if (!root?.ok) {
      console.error('❌ UIA sidecar not responding');
      process.exit(2);
    }
  } catch (error) {
    console.error('❌ Failed to reach UIA sidecar:', error);
    process.exit(2);
  }

  const res = await fetch(`${cfg.uiaUrl}/hit-test?x=${x}&y=${y}`);
  if (!res.ok) {
    console.error(`❌ hit-test failed: ${res.status}`);
    process.exit(3);
  }

  const hit = await res.json();
  console.log(hit);

  if (!hit?.runtimeId?.length) {
    console.error('❌ No runtimeId from hit-test');
    process.exit(4);
  }

  console.log('✅ hit-test returned runtimeId', hit.runtimeId.join(','));
}

main().catch((err) => {
  console.error('❌ test-uia error:', err);
  process.exit(100);
});

