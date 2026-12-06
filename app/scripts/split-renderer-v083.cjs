// One-time source migration for v0.83. The v0.82 source is preserved in 07_备份.
const fs = require('fs');
const path = require('path');

const renderer = path.resolve(__dirname, '../renderer');
const target = path.join(renderer, 'index.html');
let html = fs.readFileSync(target, 'utf8');
if (!html.includes('data-v082="true"')) throw new Error('Expected the unmodified v0.82 page');

fs.mkdirSync(path.join(renderer, 'ui'), { recursive: true });
fs.mkdirSync(path.join(renderer, 'core'), { recursive: true });

let styleCount = 0;
html = html.replace(/<style(?:\s+id="[^"]+")?>([\s\S]*?)<\/style>/g, (_, css) => {
  const name = styleCount++ ? `refinements-${styleCount}.css` : 'components.css';
  fs.writeFileSync(path.join(renderer, 'ui', name), css, 'utf8');
  return `<link rel="stylesheet" href="ui/${name}">`;
});

const names = [
  'bootstrap.js', 'desktop-services.js', 'dependency-loader.js',
  'notes-text.js', 'app-core.js', 'case-review.js',
  'case-long-image.js', 'plate-transition.js', 'form-accessibility.js'
];
let scriptCount = 0;
html = html.replace(/<script(?:\s+id="[^"]+")?>([\s\S]*?)<\/script>/g, (tag, source) => {
  const name = names[scriptCount++] || `inline-${scriptCount}.js`;
  fs.writeFileSync(path.join(renderer, 'core', name), source, 'utf8');
  return `<script src="core/${name}"></script>`;
});

html = html.replace('data-proposal="C" data-v082="true"', 'data-v083="true"');
html = html.replace('data-theme="paper"', 'data-theme="warm"');
html = html.replace('<meta name="color-scheme" content="light">', '<meta name="color-scheme" content="light dark">');
html = html.replace('<title>静读书院 · 六爻书房设计预览</title>', '<title>六爻书房</title>');
html = html.replace('<link rel="stylesheet" href="v082.css">', '<link rel="stylesheet" href="ui/v083.css">');
html = html.replace('<script src="v082.js"></script>', '<script src="ui/v083.js"></script>');
fs.writeFileSync(target, html, 'utf8');
console.log({ styleCount, scriptCount, bytes: Buffer.byteLength(html) });
