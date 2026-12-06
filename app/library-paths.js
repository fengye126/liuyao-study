const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

let cachedSourceRoot = '', cachedFiles = null;

function indexFiles(root) {
  if (cachedSourceRoot === root && cachedFiles) return cachedFiles;
  const found = new Map();
  function scan(dir, depth) {
    if (depth > 5) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scan(full, depth + 1);
      else if (entry.isFile()) {
        const key = entry.name.toLowerCase();
        if (!found.has(key)) found.set(key, full);
      }
    }
  }
  scan(root, 0);
  cachedSourceRoot = root;
  cachedFiles = found;
  return found;
}

// The catalogue stores paths relative to 05_书房; the installer lives elsewhere.
function resolveLocalBookHref(href, appDir = __dirname, sourceRoot = '') {
  let decoded;
  try { decoded = decodeURIComponent(String(href || '')); }
  catch { return href; }
  if (/^file:\/\//i.test(decoded)) {
    const direct = decoded.replace(/^file:\/\/\//i, '');
    if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return pathToFileURL(direct).href;
  }
  const match = decoded.replace(/\\/g, '/').match(/(?:^|\/)05_书房\/(.+)$/);
  if (!match) return href;
  const rel = path.normalize(match[1]);
  if (path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep)) return href;
  const roots = [
    path.resolve(appDir, '../../05_书房'),
    path.resolve(process.cwd(), '../../05_书房'),
    ...'CDEFG'.split('').map(drive => `${drive}:\\六爻工具\\05_书房`)
  ];
  for (const root of roots) {
    const candidate = path.resolve(root, rel);
    if (!candidate.startsWith(path.resolve(root) + path.sep)) continue;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return pathToFileURL(candidate).href;
  }
  const searchRoot = sourceRoot || 'D:\\BaiduNetdiskDownload';
  const basename = path.basename(rel).toLowerCase();
  if (fs.existsSync(searchRoot)) {
    const found = indexFiles(searchRoot).get(basename);
    if (found) return pathToFileURL(found).href;
  }
  return href;
}

module.exports = { resolveLocalBookHref };
