// 运行在独立临时资料中。耗时随机器和负载变化，只对功能和重复工作的次数设置断言。
import assert from 'node:assert/strict';
import {runDesktop,desktopActions} from './desktop-harness.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
const baseline=process.argv.includes('--baseline');
const caseCount=process.argv.includes('--large')?10000:2000;
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
await runDesktop(async({ev,send,report})=>{
  const {run,route,until}=desktopActions(ev);
  const heap=async()=>{
    await send('HeapProfiler.collectGarbage');
    return Math.round((await send('Runtime.getHeapUsage')).usedSize/1048576*10)/10;
  };
  const start=()=>run(()=>{
    const n=performance.getEntriesByType('navigation')[0];
    return {dom:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),
      paint:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),
      hiddenBooks:document.querySelectorAll('#shelfOpen .bv6-cover').length,
      hiddenCards:document.querySelectorAll('#caseGroups [data-case]').length};
  });
  report.start=[await start()];
  for(let i=0;i<2;i++){
    await send('Page.reload');await sleep(850);
    await until('window.CApp && !CCasesBusy() && document.documentElement.dataset.ready==="1"');
    await sleep(400);report.start.push(await start());
  }
  report.homeHeapMB=await heap();
  await ev('window.__ensureStudyData()');
  report.caseCount=caseCount;
  await ev('window.__caseCount='+caseCount);
  await run(()=>{
    const src=CApp.cases()[0];
    CReloadCaseState(Array.from({length:window.__caseCount},(_,i)=>({...src,id:'q'+i,q:'分页测试'+i,
      resultHistory:[{text:'回访第'+i+'条'}]})));
    window.__counts=0;
    document.addEventListener('liuyao:counts',()=>window.__counts++);
    window.__key=(key,ctrlKey=false)=>document.dispatchEvent(new KeyboardEvent('keydown',{key,ctrlKey,bubbles:true,cancelable:true}));
    window.__query=(id,value)=>{const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))};
    window.__benchRoute=name=>{
      const t=performance.now();CApp.route(name);void document.body.offsetHeight;
      return +(performance.now()-t).toFixed(2);
    };
  });
  report.routes={};
  for(let i=0;i<5;i++)for(const name of ['case','study','cast','settings','home']){
    const ms=await ev('__benchRoute('+JSON.stringify(name)+')');
    (report.routes[name]??=[]).push(ms);await sleep(170);
  }
  report.routeMedianMs=Object.fromEntries(Object.entries(report.routes).map(([k,v])=>[k,median(v)]));
  await route('case');
  report.filter=await run(()=>{
    window.__counts=0;
    const times=[];
    for(let i=0;i<12;i++){
      const t=performance.now();
      __query('caseQuery','回访第'+(window.__caseCount-100+i)+'条');
      void document.body.offsetHeight;
      times.push(+(performance.now()-t).toFixed(2));
    }
    const found=document.querySelector('#caseGroups [data-case]')?.dataset.case;
    __query('caseQuery','');
    return {times,found,counts:__counts};
  });
  report.filter.medianMs=median(report.filter.times);
  assert.equal(report.filter.found,'q'+(caseCount-89));
  await ev("__key('k',true)");await sleep(110);
  report.arrows=await run(()=>{
    const first=document.querySelector('#cmdkList [data-idx]');
    const t=performance.now();
    for(let n=0;n<20;n++)__key('ArrowDown');
    const ms=+(performance.now()-t).toFixed(2);
    const selected=document.querySelector('#cmdkList [aria-selected=true]')?.dataset.idx;
    const retained=first?.isConnected;
    __key('Escape');
    return {ms,selected,retained};
  });
  report.endHeapMB=await heap();
  assert.equal(report.arrows.selected,'20');
  if(!baseline){
    assert.equal(report.filter.counts,0);
    assert(report.arrows.retained);
    assert(report.start.every(v=>v.hiddenCards===0&&v.hiddenBooks===0));
  }
  assert.equal(await ev("document.documentElement.dataset.jsError||null"),null);
});
