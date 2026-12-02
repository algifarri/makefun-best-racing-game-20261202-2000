// Screenshot runner for EMBERLINE GP: serves game/ on a local port, then
// takes each shot in shots.json with the Playwright headless shell's
// Chromium (there is no system Chrome on this machine) and writes PNGs into
// screenshots/ — one real render of the game's own code per scene, which a
// later step converts to JPEG. Usage: node shots.mjs [--port 8094]
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const portFlag = process.argv.indexOf('--port');
const port = portFlag === -1 ? 8094 : Number(process.argv[portFlag + 1]);
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const shell = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;

const server = spawn(process.execPath, [join(here, 'serve.ts'), '--port', String(port)], { stdio: 'pipe' });
await new Promise((resolve) => setTimeout(resolve, 2500));

function takeShot(shot) {
  return new Promise((resolve, reject) => {
    const out = join(here, 'screenshots', shot.name.replace(/\.jpg$/, '.png'));
    const args = [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--window-size=1280,720',
      '--hide-scrollbars',
      '--virtual-time-budget=9000',
      `--screenshot=${out}`,
      `http://127.0.0.1:${port}/${shot.query}`,
    ];
    const child = spawn(shell, args, { stdio: 'pipe' });
    let errors = '';
    child.stderr.on('data', (chunk) => {
      errors += chunk;
    });
    child.on('close', (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(`shot ${shot.name} exited ${code}: ${errors.slice(0, 500)}`));
    });
  });
}

try {
  for (const shot of shots) {
    console.log('took', await takeShot(shot));
  }
} finally {
  server.kill();
}
console.log('done');
