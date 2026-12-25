const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {app,BrowserWindow,session}=require('electron');
const sleep=require('node:timers/promises').setTimeout;
const dir=process.env.LY_HISTORY_COPY;
assert(path.basename(dir).startsWith('ly-history-') && fs.existsSync(path.join(dir,'probe.html')));
const profile=path.join(dir,'profile');
app.setPath('userData',profile);
app.setPath('sessionData',profile);
const report={stage:'读取隔离副本'};
let win;
const ordered=rows=>rows.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
const same=(a,b)=>JSON.stringify(ordered(a))===JSON.stringify(ordered(b));
function readArchive(){
    // 仅通过匿名管道把已解密的副本交给隔离窗口，不在磁盘导出明文。
    report.stage='加密副本恢复';
    const r=require('node:child_process').spawnSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command',
      "$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;"+
      "$b=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($env:LY_VERIFY_ARCHIVE),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);"+
      "[Console]::OpenStandardOutput().Write($b,0,$b.Length)"],
      {windowsHide:true,maxBuffer:64*1024*1024});
    assert.equal(r.status,0);
    return JSON.parse(r.stdout.toString('utf8'));
}
async function test(){
  session.defaultSession.webRequest.onBeforeRequest((details,done)=>done({cancel:! /^(file|data|blob|devtools|about):/.test(details.url)}));
  win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}});
  const ev=s=>win.webContents.executeJavaScript(s);
  const load=async()=>{
    await win.loadFile(path.resolve(__dirname,'../../app/renderer/index.html'));
    for(let i=0;i<80;i++){
      if(await ev("document.documentElement.dataset.ready==='1' && window.CStorage && !CCasesBusy()"))break;
      await sleep(100);
    }
    await sleep(1700);
    return ev('CCaseStore.loadAll()');
  };
  const restore=async snap=>{
    await ev('CStorage.restore('+JSON.stringify(snap)+',{confirm:false,reload:false})');
    return load();
  };
  if(process.env.LY_ARCHIVE_ONLY==='1'){
    report.stage='空白资料中恢复受保护副本';
    report.source='archive-only';
    const decoded=readArchive();
    const expected=JSON.parse(decoded.data['liuyao.cases.v1']);
    await load();
    const restored=await restore(decoded);
    report.count=restored.length;
    report.archiveVerified=same(expected,restored);
    report.notesRestored=(decoded.data['liuyao-c-learning-v1']??null)===await ev("localStorage.getItem('liuyao-c-learning-v1')");
    assert(report.archiveVerified && report.notesRestored);
    report.pass=true;
    return;
  }
  await win.loadFile(path.join(dir,'probe.html'));
  const original=await ev("(async()=>{const dbs=await indexedDB.databases();if(!dbs.some(d=>d.name==='liuyao-cases'))throw Error('no cases database'); return new Promise((ok,fail)=>{const open=indexedDB.open('liuyao-cases');open.onsuccess=()=>{const db=open.result;const r=db.transaction('cases').objectStore('cases').getAll();r.onsuccess=()=>{db.close();ok(r.result)};r.onerror=fail};open.onerror=fail})})()");
  const beforeLearn=await ev("localStorage.getItem('liuyao-c-learning-v1')");
  report.baseCount=original.length;
  report.samples=original.filter(c=>c.isSample).length;
  report.noteCount=JSON.parse(beforeLearn||'{}')?.notes?.length||0;
  report.stage='主线首次加载';
  const migrated=await load();
  report.loaded=migrated.length;
  report.unchanged=same(original,migrated);
  report.notesUnchanged=beforeLearn===await ev("localStorage.getItem('liuyao-c-learning-v1')");
  report.idsAndText=original.every(c=>migrated.some(x=>x.id===c.id && x.q===c.q && x.result===c.result && x.reviewNote===c.reviewNote));
  assert(report.idsAndText && report.notesUnchanged && migrated.length===original.length);
  assert(report.unchanged);
  report.stage='副本快照与旧文件恢复';
  const current=await ev('CStorage.validate(CStorage.snapshot())');
  report.backups=[];
  for(const name of fs.readdirSync(dir).filter(n=>n.startsWith('snapshot-'))){
    const raw=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8').replace(/^\uFEFF/,''));
    const snap=raw.snapshot||raw;
    const valid=await ev('(()=>{try{CStorage.validate('+JSON.stringify(snap)+');return true}catch{return false}})()');
    if(!valid){report.backups.push({name,complete:false});continue}
    const rows=JSON.parse(snap.data['liuyao.cases.v1']);
    const restored=await restore(snap);
    const equal=same(rows,restored);
    const overlap=rows.filter(r=>original.some(c=>c.id===r.id)).length;
    report.backups.push({name,complete:true,count:rows.length,equal,overlap,
       flaggedSamples:rows.filter(r=>r.isSample).length,exampleIds:rows.filter(r=>/^c[1-4]$/.test(r.id)).length});
    assert(equal);
  }
  report.stage='恢复当前快照';
  const empty=structuredClone(current);
  empty.data['liuyao.cases.v1']='[]';
  assert.equal((await restore(empty)).length,0);
  const back=await restore(current);
  report.roundTrip=same(migrated,back);
  report.notesRestored=beforeLearn===await ev("localStorage.getItem('liuyao-c-learning-v1')");
  assert(report.roundTrip && report.notesRestored);
  if(process.env.LY_VERIFY_ARCHIVE){
    report.stage='加密副本恢复';
    const decoded=readArchive();
    const recovered=await restore(decoded);
    report.archiveVerified=same(original,recovered) && beforeLearn===await ev("localStorage.getItem('liuyao-c-learning-v1')");
    assert(report.archiveVerified);
  }
  if(process.env.LY_SEAL_TO){
    const r=require('node:child_process').spawnSync('pwsh.exe',['-NoProfile','-NonInteractive','-File',
      path.resolve(__dirname,'local-snapshot.ps1'),'-Archive',process.env.LY_SEAL_TO,'-Seal'],
      {input:JSON.stringify(current),windowsHide:true});
    assert.equal(r.status,0);
    report.protectedCopyVerified=true;
  }
  report.stage='完成';report.pass=true;
}
app.whenReady().then(test).catch(e=>{report.error=e.name;report.pass=false}).finally(()=>{
  fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(report));
  app.exit(report.pass?0:1);
});
