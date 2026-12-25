import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {runDesktop,desktopActions} from './desktop-harness.mjs';

await runDesktop(async({ev,report})=>{
  const {run,until,click,route,reload}=desktopActions(ev);
  report.stage='连续起卦、换日与重算';
  await route('cast');
  await click('#otherCastBtn');
  report.validation=await run(()=>{
    const el=id=>document.getElementById(id);
    el('ocMethod').value='number';el('ocMethod').dispatchEvent(new Event('change'));
    el('ocA').value='6';el('ocC').value='8';
    el('ocC').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    const ok=[document.activeElement.id,el('ocA').value,el('ocC').value,el('ocB').getAttribute('aria-invalid')];
    document.querySelector('dialog[open] footer [value=cancel]').click();
    return ok;
  });
  assert.deepEqual(report.validation,['ocB','6','8','true']);
  report.time=await run(()=>{
    const change=(id,v)=>{const el=document.getElementById(id);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    change('castWhen','2026-11-23T23:30');
    CCastMethods.apply(CCastMethods.numbers(1,2,3));
    const first=CGetCastSnapshot().lines;
    CCastMethods.apply(CCastMethods.numbers(3,4,1));
    const second=CGetCastSnapshot().lines;
    const before=document.querySelector('#plateDay').textContent;
    change('castZiMode','00');
    const after=document.querySelector('#plateDay').textContent;
    const old={castAt:'2026-11-23T23:30:00+08:00',lines:second,astro:{ziMode:'23'},castMethod:{type:'external'},yongShen:{pos:4}};
    const patch=CBoundaryProbe.rebuildCasePatch(old);
    const recomputed={...old,...patch};
    return {different:first.join()!==second.join(),before,after,recalculated:patch.dayPillar,hour:patch.ctxHour,method:recomputed.castMethod.type,pos:recomputed.yongShen.pos,
      leap:CCastMethods.time(new Date('2025-07-25T12:00:00+08:00')).detail.includes('闰6月')};
  });
  assert.deepEqual(report.time,{different:true,before:'壬寅',after:'辛丑',recalculated:'壬寅',hour:'庚子时',method:'external',pos:4,leap:true});
  report.stage='书内卦例带入';
  report.imported=await run(()=>{
    const rows=Array.from({length:6},(_,i)=>({yin:i%2===0,moving:i===5}));
    const invalid=CImportBookChartToPlate({rows,day:'甲丑'});
    const button=document.createElement('button');
    button.className='bc-to-plate';button.dataset.bookChart=JSON.stringify({meta:'寅月甲子日',rows,title:'回归'});
    document.body.append(button);button.click();button.remove();
    const snap=CGetCastSnapshot();
    return [invalid,snap.manualMonth,snap.manualDay,snap.lines[0],snap.confirmed,document.querySelector('#plateXun').textContent];
  });
  assert.deepEqual(report.imported,[false,'庚寅','甲子','old_yang',true,'戌亥']);
  await sleep(400);
  await click('#saveCase');await sleep(300);
  await run(()=>{
    document.querySelector('#castQuestion').value='专项回归';
    document.querySelector('#castCategory').value='学业';
    document.querySelector('#v100SmBackground').value='操作流程';
    const save=document.querySelector('#saveModalConfirm');save.click();save.click();
  });
  await until("CApp.cases().some(c=>c.q==='专项回归')");
  await route('case');
  report.saved=await run(()=>{
    const rows=CApp.cases().filter(c=>c.q==='专项回归'),c=rows[0];
    document.querySelector('[data-case="'+c.id+'"]').click();
    return [rows.length,c.bookInput.month,c.manualMonth,c.dayPillar,c.astro.day,c.astro.hour,c.xunkong,c.chartRows.length,c.stars.length];
  });
  assert.deepEqual(report.saved,[1,'寅','庚寅','甲子','甲子日','甲子时','戌亥',6,13]);
  report.stage='编辑与回访';
  await click('[data-case-edit]');
  await ev("document.getElementById('ecQ').value='  '");
  await click('dialog[open] [value=save]');
  assert(await ev("document.activeElement.id==='ecQ' && document.querySelector('#ecQ').ariaInvalid==='true'"));
  await ev("document.getElementById('ecQ').value='已修改回归'");
  await click('dialog[open] [value=save]');
  await until("CApp.cases().some(c=>c.q==='已修改回归')");
  for(const [msg,status] of [['首轮来信','pending'],['二次结果','observed']]){
    await click('[data-edit-result]');
    await ev("document.querySelector('#resultText').value='"+msg+"';document.querySelector('#cFeedbackStatus').value='"+status+"';document.querySelector('#cFollowUpDate').value='2027-01-09'");
    await click('[data-save-result]');
    await until("CApp.cases().some(c=>c.result==='"+msg+"')");
  }
  await click('[data-toggle-revisit]');
  await until("CApp.cases().some(c=>c.q==='已修改回归' && c.revisit)");
  await click('[data-c-review-toggle]');
  await ev("document.querySelector('#cReviewNote').value='回顾记录'");
  await click('[data-c-review-save]');
  await until("CApp.cases().some(c=>c.reviewNote==='回顾记录')");
  report.stage='文本和 JSON 对照';
  report.exported=await run(async()=>{
    const urls=[],orig=HTMLAnchorElement.prototype.click;
    try{
      HTMLAnchorElement.prototype.click=function(){urls.push(this.href)};
      for(const sel of ['[data-case-export]','[data-case-json]'])document.querySelector(sel).click();
      const [plain,json]=await Promise.all(urls.map(u=>fetch(u).then(r=>r.text())));
      const c=JSON.parse(json);
      return {complete:['首轮来信','二次结果','回顾记录','2027-01-09','操作流程'].every(t=>plain.includes(t)),history:c.resultHistory.length,
        restoredDate:c.followUpAt,review:c.reviewNote,astro:c.astro.day};
    }finally{HTMLAnchorElement.prototype.click=orig}
  });
  assert.deepEqual(report.exported,{complete:true,history:2,restoredDate:'2027-01-09',review:'回顾记录',astro:'甲子日'});
  report.stage='删除取消、失败与找回';
  const del='[data-delete-case]';
  await click(del);await click('dialog[open] footer [value=cancel]');
  await ev("window.__remember=CCaseTrash.remember;CCaseTrash.remember=async()=>{throw Error('模拟磁盘写入失败')}");
  await click(del);await click('dialog[open] [value=confirm]');
  assert(await ev("CApp.cases().some(c=>c.q==='已修改回归')"));
  await ev("CCaseTrash.remember=window.__remember");
  await click(del);await click('dialog[open] [value=confirm]');
  await until("!CApp.cases().some(c=>c.q==='已修改回归')");
  await reload();await route('settings');
  assert(await ev("document.querySelector('#caseTrash').getClientRects().length>0"));
  await click('#caseTrash');await click('dialog[open] [value=recover]');
  await until("CApp.cases().some(c=>c.q==='已修改回归')");
  await reload();await route('case');
  report.recovered=await run(async()=>{
    const matches=(await CCaseStore.loadAll()).filter(c=>c.q==='已修改回归'),c=matches[0];
    const query=document.querySelector('#caseQuery');
    query.value='首轮来信';query.dispatchEvent(new Event('input'));
    return [matches.length,c.resultHistory.length,c.reviewNote,c.revisit,c.bookInput.month,c.dayPillar,document.querySelectorAll('#caseGroups [data-case]').length];
  });
  assert.deepEqual(report.recovered,[1,2,'回顾记录',true,'寅','甲子',1]);
  report.stage='跨年回访日期';
  await run(()=>{
    const src=CApp.cases()[0];
    CReloadCaseState([{...src,id:'a',q:'首轮来信',date:'2000-01-01 12:00',followUpAt:'2099-01-02',revisit:true},
      {...src,id:'b',q:'首轮来信',date:'2000-01-01 12:00',followUpAt:'2001-01-02',revisit:true}]);
  });
  report.due=await run(()=>['a','b'].map(id=>document.querySelector('[data-case="'+id+'"] .fe-due')?.title||''));
  assert.deepEqual(report.due,['','计划回访 2001-01-02']);
  report.stage='大量记录分页';
  report.large=await run(()=>{
    const q=document.querySelector('#caseQuery'),src=CApp.cases()[0];
    q.value='';
    const rows=Array.from({length:2000},(_,i)=>({...src,id:'q'+i,q:'分页测试'+i}));
    const t=performance.now();
    CReloadCaseState(rows);
    q.dispatchEvent(new Event('input'));
    const count=()=>document.querySelectorAll('#caseGroups [data-case]').length;
    const first=count(),ms=Math.round(performance.now()-t);
    document.querySelector('#moreCases').click();const next=count();
    q.value='分页测试1999';q.dispatchEvent(new Event('input'));
    return {first,next,ms,found:count(),id:document.querySelector('#caseGroups [data-case]')?.dataset.case};
  });
  assert.equal(report.large.first,80);assert.equal(report.large.next,160);
  assert.equal(report.large.found,1);assert.equal(report.large.id,'q1999');
  report.stage='最近删除容量、同编号保护与永久移除';
  await reload();await route('settings');
  await run(async()=>{
    const row=CApp.cases().find(c=>c.q==='已修改回归');
    for(let n=0;n<20;n++){
      await CCaseTrash.remember({...row,id:'temp'+n,q:'临时记录'+n+'号'});
      await new Promise(done=>setTimeout(done,10));
    }
    await CCaseTrash.remember({...row,q:'旧版同编号'});
    await CCaseTrash.trim();
  });
  async function pick(){
    await click('#caseTrash');
    await until('!!document.querySelector("dialog[open] #trashPick")');
    return run(()=>Array.from(document.querySelectorAll('#trashPick option'),o=>o.textContent));
  }
  const options=await pick();
  assert.equal(options.length,20);assert(options[0].endsWith('旧版同编号'));
  assert(!options.some(x=>x.endsWith('临时记录0号')));
  await click('dialog[open] [value=recover]');
  assert((await pick())[0].endsWith('旧版同编号'));
  await click('dialog[open] [value=purge]');await click('dialog[open] [value=cancel]');
  assert.equal((await pick()).length,20);
  await click('dialog[open] [value=purge]');await click('dialog[open] [value=confirm]');
  const remaining=await pick();
  assert.equal(remaining.length,19);assert(!remaining.some(x=>x.endsWith('旧版同编号')));
  report.trash=await run(async()=>{
    const rows=await CCaseStore.loadAll();
    return [rows.filter(c=>c.q==='已修改回归').length,rows.filter(c=>c.q==='旧版同编号').length];
  });
  assert.deepEqual(report.trash,[1,0]);
  report.stage='通过';
});
