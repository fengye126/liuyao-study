/**
 * 安装包冒烟：检查 out/win-unpacked/resources/app.asar。
 * 用法：node tools/check/package_smoke.cjs [app.asar 路径]
 * 没有构建产物时返回失败。
 */
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const defaultAsar = path.join(repo, 'app', 'out', 'win-unpacked', 'resources', 'app.asar');
const asarPath = process.argv[2] ? path.resolve(process.argv[2]) : defaultAsar;

if (!fs.existsSync(asarPath)) {
  console.log('package smoke: 未找到 out asar，请先构建');
  process.exit(1);
}

const asar = require('../../app/node_modules/@electron/asar');
const read = (name) => {
  const variants = [name, name.replace(/\//g, '\\'), '\\' + name.replace(/\//g, '\\'), '/' + name];
  for (const v of variants) {
    try { return asar.extractFile(asarPath, v).toString('utf8'); } catch (e) {}
  }
  return '';
};
const pkg = read('package.json');
const html = read('renderer/index.html');
const bridge = read('renderer/方案预览/desktop-bridge.js');
const lan = read('lan.js');
const mediaIndex = read('renderer/data/media-index.js');
const inbox = read('mobile-inbox.js');
const pdfView = read('pdf-view.js');
const preload = read('preload.js');

const fails = [];
const version = (() => { try { return JSON.parse(pkg).version || ''; } catch (e) { return ''; } })();
if (!version) fails.push('asar package.json 缺失或版本为空');
if ((html.match(/\bdata-app-version\b/g) || []).length !== 3 ||
    !bridge.includes("querySelectorAll('[data-app-version]')") || !bridge.includes('desktop.info()')) {
  fails.push('页面版本显示未连接到桌面运行版本');
}
if (!bridge) fails.push('缺少 desktop-bridge.js');
if (!lan) fails.push('缺少 lan.js');
if (!mediaIndex) fails.push('缺少 data/media-index.js（媒体库索引）');
if (!inbox) fails.push('缺少 mobile-inbox.js（手机收件箱）');
if (!pdfView) fails.push('缺少 pdf-view.js（应用内 PDF）');
if (!preload || !preload.includes('openPdfInApp')) fails.push('preload 未暴露 openPdfInApp');
if (pdfView && !pdfView.includes('resolvePdf')) fails.push('pdf-view.js 未包含路径校验');
const core = read('renderer/core/app-core.js');
if (!html.includes('core/app-core.js') || !core) fails.push('核心逻辑未引入');
for (const key of ['setupPractice', 'CRuleSet', 'CMobileMerge', 'CComputeAstro', 'CCaseStore', 'CWriteDesktopBackup']) {
  if (!(core + bridge).includes(key)) fails.push('缺少功能实现 ' + key);
}
for (const key of ['其它起卦法','v100DrawToggle','v100SmBackground','ui/plate-draw.js','c-storage.js']) {
  if (!html.includes(key)) fails.push('缺少页面功能 ' + key);
}
for (const m of html.matchAll(/(?:src|href)="([^"#?]+\.(?:js|css))"/g)) {
  if (!read('renderer/'+m[1])) fails.push('资源缺失 '+m[1]);
}
if (lan && !lan.includes('pairUsed')) fails.push('lan.js 未包含配对码加固');
if (bridge && !bridge.includes('markAssetStatus')) fails.push('bridge 未包含学习资产状态');


// 确认打包的业务代码等于开发源码。单独比较两次构建的所有文件内容。
const app = path.join(repo,'app');
const sources = fs.readdirSync(app).filter(f=>f.endsWith('.js'))
  .concat(fs.readdirSync(path.join(app,'renderer'),{recursive:true})
  .map(f=>path.join('renderer',f)).filter(f=>fs.statSync(path.join(app,f)).isFile()));
for(const f of sources){
  if(!fs.readFileSync(path.join(app,f)).equals(asar.extractFile(asarPath,f))) fails.push('包内源码不一致 '+f);
}
console.log('源码逐文件一致性检查 '+sources.length+' 项');
if(process.argv[3]){
  const digest = file => asar.listPackage(file).map(x=>x.slice(1))
    .filter(f=>!asar.statFile(file,f).files).sort()
    .map(f=>[f,require('crypto').createHash('sha256').update(asar.extractFile(file,f)).digest('hex')]);
  const first=digest(asarPath);
  require('assert/strict').deepEqual(first,digest(path.resolve(process.argv[3])));
  console.log('两次构建内容一致 '+first.length+' 个文件');
}
if (fails.length) {
  console.log('PACKAGE FAIL');
  fails.forEach((f) => console.log(' - ' + f));
  process.exit(1);
}
const size = Math.round(fs.statSync(asarPath).size / 1024 / 1024 * 10) / 10;
console.log('PACKAGE PASS v' + version + ' · ' + size + ' MB · ' + asarPath);
