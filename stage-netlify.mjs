// scripts/stage-netlify.mjs
// Builds a clean publish folder ("deploy/") for Netlify.
// Only the files the website actually needs are copied - dev-only folders
// (node_modules, .history, .tools, deepseek-harness, dist, ...) are left out.
import { existsSync, mkdirSync, rmSync, statSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'deploy');

const FILES = [
  'index.html',
  'manifest.json',
  'sw.js',
  'logo.png',
  'car.png',
  'engine.glb',
];

// source (relative to project root) -> destination inside publish dir
const DIR_MAP = {
  'css': 'css',          // extracted stylesheet (style.css)
  'js': 'js',            // extracted scripts (main.js, arena.js, ...)
  'PDF_BOOKS': 'pdfs',   // index.html requests pdfs/*.pdf
  'download': 'download', // "Download desktop app" button
};

function copyDir(src, dest) {
  if (!existsSync(src)) return 0;
  mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const s = join(src, entry.name);
    const d = join(dest, entry.name);
    if (entry.isDirectory()) n += copyDir(s, d);
    else { copyFileSync(s, d); n++; }
  }
  return n;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const copied = [];
for (const file of FILES) {
  const src = join(root, file);
  if (!existsSync(src)) { console.warn('[stage] missing, skipped:', file); continue; }
  copyFileSync(src, join(out, file));
  copied.push(file);
}
for (const [srcName, destName] of Object.entries(DIR_MAP)) {
  const n = copyDir(join(root, srcName), join(out, destName));
  if (n) copied.push(destName + '/ (' + n + ' files)');
}

// report
let total = 0, count = 0;
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else { count++; total += statSize(p); }
  }
})(out);
function statSize(p) {
  try { return statSync(p).size; } catch { return 0; }
}
console.log('[stage] publish dir :', relative(root, out));
console.log('[stage] entries     :', copied.join(', '));
console.log('[stage] files       :', count, '| total size:', (total / 1024 / 1024).toFixed(1), 'MB');
