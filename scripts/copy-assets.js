#!/usr/bin/env node
/**
 * Copies web assets to dist/ for Tauri build.
 * Keeps frontendDist isolated from target, node_modules, etc.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

fs.mkdirSync(dist, { recursive: true });

['index.html', 'app.js', 'styles.css'].forEach((file) => {
  fs.copyFileSync(path.join(root, file), path.join(dist, file));
});

console.log('Copied web assets to dist/');
