#!/usr/bin/env node
/**
 * Copies built installers (exe, msi) to releases/ folder for easy distribution.
 * Run after: npm run tauri:build
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const bundle = path.join(root, 'src-tauri', 'target', 'release', 'bundle');
const releases = path.join(root, 'releases');

fs.mkdirSync(releases, { recursive: true });

const msiDir = path.join(bundle, 'msi');
const nsisDir = path.join(bundle, 'nsis');

const msiFiles = fs.existsSync(msiDir) ? fs.readdirSync(msiDir).filter(f => f.endsWith('.msi')) : [];
const exeFiles = fs.existsSync(nsisDir) ? fs.readdirSync(nsisDir).filter(f => f.endsWith('.exe')) : [];

let copied = 0;
msiFiles.forEach(f => {
  fs.copyFileSync(path.join(msiDir, f), path.join(releases, f));
  console.log('Copied:', f);
  copied++;
});
exeFiles.forEach(f => {
  fs.copyFileSync(path.join(nsisDir, f), path.join(releases, f));
  console.log('Copied:', f);
  copied++;
});

if (copied === 0) {
  console.warn('No installers found. Run "npm run tauri:build" first.');
  process.exit(1);
}
console.log(`\n${copied} installer(s) copied to releases/`);
