/**
 * 手机提交收件箱：追加写入 JSON 文件，桌面端合并后移出。
 * 文件：<dataDir>/mobile-inbox.json，结构 {items:[{id,at,kind,caseId,text,ip}]}
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const NAME = 'mobile-inbox.json';
const MAX_ITEMS = 200;
const MAX_TEXT = 8000;

function fileOf(dataDir) { return path.join(dataDir, NAME); }

function load(dataDir) {
  try {
    const raw = JSON.parse(fs.readFileSync(fileOf(dataDir), 'utf8'));
    if(!Array.isArray(raw?.items))throw new Error('收件箱结构无效');
    return raw;
  } catch (error) {
    if(error.code==='ENOENT')return {items:[]};
    throw new Error('手机收件箱无法读取，已保留原文件');
  }
}

function save(dataDir, data) {
  const target = fileOf(dataDir);
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, target);
}

function append(dataDir, item) {
  const data = load(dataDir);
  if(data.items.length>=MAX_ITEMS)throw Object.assign(new Error('请先合并收件箱'),{code:'INBOX_FULL'});
  if(typeof item.text!=='string'||!item.text.trim()||item.text.length>MAX_TEXT)throw new Error('提交内容无效');
  const id = crypto.randomUUID();
  const rec = {
    id,
    at: Date.now(),
    kind: item.kind,
    caseId: item.caseId || '',
    text: item.text,
    ip: item.ip || ''
  };
  data.items.push(rec);
  save(dataDir, data);
  return rec;
}

function list(dataDir) { return load(dataDir).items; }
function ack(dataDir, id) {
  const data = load(dataDir);
  data.items = data.items.filter((x) => x.id !== id);
  save(dataDir, data);
  return true;
}
function count(dataDir) { return load(dataDir).items.length; }

module.exports = { fileOf, load, save, append, list, ack, count, MAX_TEXT, MAX_ITEMS };
