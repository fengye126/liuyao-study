/**
 * 单本按需书库读取器：
 * 把 34MB 的 books.js 在首次需要时拆成单本纯文本缓存 + 极小索引（~3KB），
 * 避免渲染进程冷启动时一次性解析和常驻 34MB+ 字符串导致 300MB+ 内存飙升。
 */
const fs = require('fs');
const path = require('path');

let buildingPromise = null;
let indexCache = null;
let indexMtime = 0;

function sourcePath(userData, renderer) {
  const userFile = path.join(userData, 'books.js');
  if (fs.existsSync(userFile)) return userFile;
  const bundled = path.join(renderer, 'data', 'books.js');
  if (fs.existsSync(bundled)) return bundled;
  return '';
}

function cacheDirOf(userData) {
  return path.join(userData, 'books-cache');
}

function indexPathOf(userData) {
  return path.join(cacheDirOf(userData), 'index.json');
}

function readCachedIndex(userData, srcStat) {
  const idxPath = indexPathOf(userData);
  if (!fs.existsSync(idxPath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
    if (!raw || raw.sourceSize !== srcStat.size || raw.sourceMtime !== srcStat.mtimeMs) {
      return null;
    }
    return raw;
  } catch (e) {
    return null;
  }
}

function parseBooksJs(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const start = src.indexOf('{');
  if (start < 0) return {};
  const jsonStr = src.slice(start).replace(/;\s*$/, '');
  return JSON.parse(jsonStr);
}

async function ensureIndex(userData, renderer) {
  const src = sourcePath(userData, renderer);
  if (!src) return { lengths: {}, files: {} };

  let st;
  try {
    st = fs.statSync(src);
  } catch (e) {
    return { lengths: {}, files: {} };
  }

  if (indexCache && indexMtime === st.mtimeMs) {
    return indexCache;
  }

  const cached = readCachedIndex(userData, st);
  if (cached) {
    indexCache = cached;
    indexMtime = st.mtimeMs;
    return cached;
  }

  if (buildingPromise) return buildingPromise;

  buildingPromise = new Promise((resolve) => {
    setImmediate(() => {
      try {
        const dir = cacheDirOf(userData);
        fs.mkdirSync(dir, { recursive: true });
        const obj = parseBooksJs(src);
        const keys = Object.keys(obj);
        const lengths = {};
        const files = {};
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const text = String(obj[k] || '');
          lengths[k] = text.length;
          if (text.length > 0) {
            const fname = 'b_' + String(i).padStart(3, '0') + '.txt';
            fs.writeFileSync(path.join(dir, fname), text, 'utf8');
            files[k] = fname;
          }
        }
        const meta = {
          version: 1,
          sourceSize: st.size,
          sourceMtime: st.mtimeMs,
          lengths,
          files
        };
        const idxPath = indexPathOf(userData);
        const tmp = idxPath + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(meta), 'utf8');
        fs.renameSync(tmp, idxPath);
        indexCache = meta;
        indexMtime = st.mtimeMs;
        resolve(meta);
      } catch (e) {
        console.error('books-store build failed:', e);
        resolve({ lengths: {}, files: {} });
      } finally {
        buildingPromise = null;
      }
    });
  });

  return buildingPromise;
}

async function getKeys(userData, renderer) {
  const meta = await ensureIndex(userData, renderer);
  return meta.lengths || {};
}

async function getBookText(userData, renderer, key) {
  if (!key) return '';
  const meta = await ensureIndex(userData, renderer);
  const aliases = {
    '六爻理法进阶-青岚': '六爻理法进阶',
    '六爻象法进阶上-青岚': '六爻象法进阶上',
    '六爻象法进阶下-青岚': '六爻象法进阶下'
  };
  const files = meta.files || {};
  let targetKey = key;
  if (aliases[key] && files[aliases[key]]) targetKey = aliases[key];
  else if (!files[key] && files['book:' + key]) targetKey = 'book:' + key;
  const fname = files[targetKey];
  if (!fname) return '';
  try {
    return fs.readFileSync(path.join(cacheDirOf(userData), fname), 'utf8');
  } catch (e) {
    return '';
  }
}

function invalidateCache() {
  indexCache = null;
  indexMtime = 0;
}

module.exports = { ensureIndex, getKeys, getBookText, invalidateCache };
