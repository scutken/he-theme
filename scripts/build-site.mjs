import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const siteDir = path.join(rootDir, 'site');

fs.rmSync(siteDir, { recursive: true, force: true });
fs.mkdirSync(siteDir, { recursive: true });

fs.copyFileSync(path.join(rootDir, 'demo', 'index.html'), path.join(siteDir, 'index.html'));
fs.cpSync(path.join(rootDir, 'dist'), path.join(siteDir, 'dist'), { recursive: true });
fs.cpSync(path.join(rootDir, 'src'), path.join(siteDir, 'src'), { recursive: true });

const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(path.relative(siteDir, full));
  }
}
walk(siteDir);
console.log(`[he-theme] Built static showcase in site/ (${files.length} files)`);
