import {runDesktop} from './desktop-harness.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
await runDesktop(async ({ev,check,report,info,port})=>{
report.astro=await check(`
return ['23','00'].map(ziMode=>{
 const a=CComputeAstro(new Date('2026-11-23T23:00:00+08:00'),{ziMode});
 return [a.day,a.hour,a.xunkong];
})`);
assert.deepEqual(report.astro.map(a=>a.slice(0,2)),[['壬寅日','庚子时'],['辛丑日','戊子时']]);
report.before=await check(`
 const c=CApp.cases()[0];
 if(!await CApp.updateCase({...c,q:'隔离测试',isSample:false,background:'备份测试',drawings:[{id:'arrow1',type:'arrow',x1:.1,x2:.5,y1:.2,y2:.6}]}))throw Error('edit');
 const n=await CMobileMerge([{id:'mobile-id',kind:'feedback',caseId:c.id,text:'回访测试'}]);
 localStorage.setItem('liuyao-c-learning-v1',JSON.stringify({notes:[{id:'note1',text:'备份笔记'}]}));
 localStorage.setItem('liuyao-c-practice-v1',JSON.stringify({stats:{ok:2},wrong:{},recites:[]}));
 document.querySelector('#deskBackup').click();
 for(let i=0;i<50&&document.querySelector('#deskBackup').disabled;i++)await new Promise(r=>setTimeout(r,40));
 const first=await desktop.load('data.json');
 document.querySelector('#syncNow').click();
 let disk=first;
 for(let i=0;i<50&&disk.modifiedAt===first.modifiedAt;i++){await new Promise(r=>setTimeout(r,40));disk=await desktop.load('data.json')}
 const data=(await CStorage.list())[0];
 if(first.cases.length!==disk.cases.length||disk.modifiedAt===first.modifiedAt||disk.notes.length<1)throw Error('两处手动备份或笔记未同步');
 const rows=await CCaseStore.loadAll();
 const sealed=await CStorage.encryptBackup(data,'fixture-only');
 const equal=JSON.stringify(await CStorage.decryptBackup(sealed,'fixture-only'))===JSON.stringify(data);
 return {count:CApp.cases().length,n,equal,db:rows.length,disk:disk.cases.length,
 same:disk.snapshot.data['liuyao.cases.v1']===data.data['liuyao.cases.v1'],
 ui:['caseTotal','deskDataCounts','cStorageText','backupList'].map(id=>document.getElementById(id)?.textContent.slice(0,60))}`);
const b=report.before;
assert(b.n===1 && b.count>0 && b.equal && b.same && b.db===b.count && b.disk===b.count);
assert(b.ui.every(s=>s.includes(String(b.count))));
assert.match(b.ui[1],/个人 1，示例 3/);
report.protection=await check(`
 const snap=CStorage.snapshot(),caseKey='liuyao.cases.v1',noteKey='liuyao-c-learning-v1';
 snap.data[caseKey]=JSON.stringify(CApp.cases().filter(x=>x.isSample));
 snap.data[noteKey]=null;
 const before=await CStorage.list(),initial=window.CCaseJSON();
 const canceled=CStorage.restore(snap,{reload:false});
 for(let i=0;i<30&&!document.querySelector('dialog[open] .c-dialog-body');i++)await new Promise(r=>setTimeout(r,50));
 const d=document.querySelector('dialog[open]');
 const summary=d.querySelector('.c-dialog-body').textContent;
 const overlapping=await CStorage.create().then(()=>false,()=>true);
 d.querySelector('footer [value=cancel]').click();
 const cancel=!(await canceled);
 const untouched=window.CCaseJSON()===initial && (await CStorage.list()).length===before.length;
 const real=window.CUI.confirm,notes=localStorage.getItem(noteKey);
 let stopped=false,kept=false;
 try{
   window.CUI.confirm=async()=>{localStorage.setItem(noteKey,JSON.stringify({notes:[{text:'确认期间新写入'}]}));return true};
   try{await CStorage.restore(snap,{reload:false})}catch(e){stopped=e.message.includes('数据已变化')}
   kept=localStorage.getItem(noteKey)?.includes('确认期间新写入') && window.CCaseJSON()===initial;
 }finally{window.CUI.confirm=real;localStorage.setItem(noteKey,notes)}
 return {summary,overlapping,cancel,untouched,stopped,kept};
`);
assert.match(report.protection.summary,/仅含示例卦例/);
assert.match(report.protection.summary,/1 条个人卦例将移出/);
assert.match(report.protection.summary,/笔记 1 条.*笔记 0 条/);
for(const key of ['overlapping','cancel','untouched','stopped','kept'])assert.equal(report.protection[key],true,key);
report.failedWrite=await check(`
 const save=CCaseStore.saveAll,c=CApp.cases()[0];
 CCaseStore.saveAll=()=>Promise.reject(new Error('隔离写入失败模拟'));
 try{
  return [await CApp.updateCase({...c,q:'模拟失败'}),CApp.cases()[0].q===c.q,
   await CMobileMerge([{id:'failed',kind:'feedback',caseId:c.id,text:'未提交'}]),window.__lastMobileMergedIds.length];
 }finally{CCaseStore.saveAll=save}
`);
assert.deepEqual(report.failedWrite,[false,true,0,0]);
report.rejections=await check(`
 const snap=CStorage.snapshot(), key='liuyao.cases.v1', c=CApp.cases()[0];
 let count=0;
 for(const x of [null,JSON.stringify([c,c]),'{']){
  snap.data[key]=x;
  try{await CStorage.restore(snap,{confirm:false,reload:false})}catch{count++}
 }
 return [count,(await CCaseStore.loadAll()).length]`);
assert.deepEqual(report.rejections,[3,b.count]);
async function reload(){
 await ev("location.reload()");await sleep(2500);
 assert(await ev('desktop.testMode'));
}
await check(`
 const snap=CStorage.snapshot();snap.data['liuyao.cases.v1']='[]';snap.data['liuyao-c-learning-v1']=null;snap.data['liuyao-c-practice-v1']=null;
 return await CStorage.restore(snap,{confirm:false,reload:false})`);
await reload();
report.empty=await check('return [CApp.cases().length,(await CCaseStore.loadAll()).length]');
assert.deepEqual(report.empty,[0,0]);
await check("return await CStorage.restore((await desktop.load('data.json')).snapshot,{confirm:false,reload:false})");
await reload();
report.restored=await check(`
 const rows=await CCaseStore.loadAll();
 const c=rows.find(c=>c.q==='隔离测试');
 return [CApp.cases().length,rows.length,c?.background,c?.drawings?.[0].id,c?.resultHistory.at(-1).id,(await CStorage.list()).length]`);
assert.deepEqual(report.restored,[b.count,b.count,'备份测试','arrow1','mobile-id',3]);

report.learning=await check(`
return [JSON.parse(localStorage.getItem('liuyao-c-learning-v1')).notes[0].text,JSON.parse(localStorage.getItem('liuyao-c-practice-v1')).stats.ok]`);
assert.deepEqual(report.learning,['备份笔记',2]);
});
