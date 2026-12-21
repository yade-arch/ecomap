// Builds assets/images/world/* from the four My World mockups, in headless Chrome/Edge.
// Usage: node design/myworld/build-assets.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const browser = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
if (!browser) throw new Error('Chrome or Edge not found');

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = join(here, '../../assets/images/world');
mkdirSync(outDir, { recursive: true });

const dom = execFileSync(
  browser,
  ['--headless=new', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'world-art-'))}`, '--allow-file-access-from-files', '--virtual-time-budget=90000', '--dump-dom', pathToFileURL(join(here, 'build-assets.html')).href],
  { maxBuffer: 128 * 1024 * 1024, timeout: 400000, stdio: ['ignore', 'pipe', 'ignore'] },
).toString();

const body = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/)?.[1] ?? '';
if (!body.startsWith('{')) throw new Error(body.slice(0, 600) || 'no output');
for (const [name, url] of Object.entries(JSON.parse(body))) {
  const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  writeFileSync(join(outDir, name), bytes);
  console.log(name, Math.round(bytes.length / 1024), 'KB');
}
