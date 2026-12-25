import {runDesktop} from './desktop-harness.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
const out=process.argv[2];if(out)mkdirSync(out,{recursive:true});
await runDesktop(async ({ev,check,send,report})=>{
 const shot=async name=>{
   if(out)writeFileSync(join(out,name+'.jpg'),Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:86,captureBeyondViewport:false})).data,'base64'));
 };
 const resize=async(width,height)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:false,deviceScaleFactor:1});await sleep(240)};
 const route=async name=>{await ev('CApp.route('+JSON.stringify(name)+')');await sleep(270)};
 const themes=await ev("Array.from(document.querySelectorAll('#themeCards [data-theme-opt]'),b=>b.dataset.themeOpt)");
 await ev("CApp.route('home')");
 report.sceneFade = await ev(`(() => {
   document.querySelector('.scene-picker [data-scene=rain]').click();
   return document.querySelector('.previous-scene')?.getAnimations()[0]?.effect.getTiming().duration;
 })()`);
 const reduced = await ev("matchMedia('(prefers-reduced-motion: reduce)').matches");
 if (!reduced) assert.equal(report.sceneFade,620);
 await sleep(700);
 report.pageMotion = await ev(`(() => {
   document.querySelector('#homeCastCta').click();
   return [getComputedStyle(document.querySelector('#view-cast')).animationDuration,
           getComputedStyle(document.querySelector('#v090InkPainting')).transitionDuration];
 })()`);
 if (!reduced) assert.deepEqual(report.pageMotion,['0.52s','0.62s, 0.52s']);
 await sleep(700);
 report.themes=[];report.reloaded=[];report.windows=[];report.errors=[];
 assert.deepEqual(themes,['mist','rain','ink','night','maple']);
 assert(await ev("!document.querySelector('#filmCards,[data-film],[data-theme-opt^=film-]')"));
 await resize(1440,900);
 for(const theme of themes){
   await route('settings');
   await ev("document.querySelector('[data-theme-opt="+theme+"]').click()");
   await sleep(320);
   const selected=await ev("Array.from(document.querySelectorAll('#themeCards [aria-pressed=true]'),b=>b.dataset.themeOpt)");
   if(selected.join()!==theme)report.errors.push([theme,selected]);
   if(theme==='mist'){await ev("document.querySelector('#themeCards').scrollIntoView({block:'center',behavior:'instant'})");await sleep(350);await shot('settings')}
   await route('home');
   await sleep(1900);
   await shot(theme);
   assert(await ev("getComputedStyle(document.querySelector('#v090InkPainting')).backgroundImage.includes('/'+document.documentElement.dataset.theme+'.png')"));
   if (out) {
     for (const view of ['cast','case','study','settings']) {
       await route(view);
       await sleep(600);
       await shot(theme + '-' + view);
     }
     await route('home');
   }
   report.themes.push([theme,await ev("getComputedStyle(document.querySelector('#v090InkPainting')).backgroundImage.split('/').pop()")]);
   await ev("location.reload()");await sleep(2000);
   const restored=await ev("document.documentElement.dataset.theme");
   report.reloaded.push(restored);
   if(restored!==theme)report.errors.push(['reload',theme,restored]);
 }
 report.persisted=await ev('document.documentElement.dataset.theme');
 for(const [w,h] of [[900,600],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440]]){
   await resize(w,h);
   for(const name of ['home','cast','case','settings','study']){
    await route(name);
    const a=await ev(`(()=>{const v=document.querySelector('#view-${name}');return [innerWidth,document.documentElement.scrollWidth,!v.hidden,document.documentElement.dataset.jsError||'']})()`);
    if(a[0]!==w||a[1]>w+1||!a[2]||a[3])report.errors.push([w,name,a]);
    if (name === 'cast') {
      assert(await ev("document.querySelector('#tossBtn').getBoundingClientRect().bottom <= innerHeight"), '摇卦按钮首屏可见 ' + w);
    }
    if(w===900||w===1920){await sleep(420);await shot(w+'-'+name);}
   }
   report.windows.push([w,h]);
 }
 await resize(1440,900);
 await route('home');
 await ev("document.querySelector('#v090WheelToggle').click()");
 await sleep(400);
 await shot('wheel');
 assert(await ev("document.querySelector('#v090WheelDrawer').open"));
 await ev("document.querySelector('#closeWheel').click()");
 await ev("document.querySelector('#openMonth').click()");
 await sleep(400);
 await shot('calendar');
 assert(await ev(`(() => {
   const dialog = document.querySelector('#monthCalendar');
   const name = document.querySelector('#monthName');
   const original = name.textContent;
   dialog.querySelector('[data-step="1"]').click();
   const changed = name.textContent !== original;
   dialog.querySelector('#monthDays button').click();
   const detail = dialog.querySelector('#dayDetail').textContent;
   dialog.querySelector('#monthToday').click();
   dialog.querySelector('#closeMonth').click();
   return changed && detail.includes('旬空') && original === name.textContent && !dialog.open;
 })()`));
 for (const [id, destination] of [['homeRevisit','case'],['homeArchive','case'],['homeCastCta','cast'],['homeReading','reader']]) {
   await route('home');
   await ev("document.getElementById('" + id + "').click()");
   await sleep(550);
   assert(await ev("!document.getElementById('view-" + destination + "').hidden"), id);
   if (destination === 'reader') {
     await sleep(800);
     await shot('reader');
     assert(await ev("!document.querySelector('#v95MiniAudio')?.getClientRects().length"),'未播放时隐藏听课条');
     assert(await ev("document.querySelector('#rbPct').textContent.includes('%')"),'书页显示进度');
     await ev("document.querySelector('#readerBack').click()");
     await sleep(650);
     assert(await ev("!document.getElementById('view-home').hidden"),'续读返回首页');
   }
   if (destination === 'case') assert.equal(await ev("document.querySelector('#revisitOnly').ariaPressed"), String(id === 'homeRevisit'));
 }
 await route('cast');
 await ev("CCastMethods.apply(CCastMethods.numbers(1,2,3))");await sleep(600);
 report.draw=await check(`
   const stage=document.querySelector('#plateDrawStage'),svg=stage.querySelector('.pdraw-svg');
   document.querySelector('#v100DrawToggle').click();
   function pointer(type,x,y,to=svg){
    const r=svg.getBoundingClientRect();
    to.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:7,clientX:r.left+x*r.width,clientY:r.top+y*r.height}));
   }
   const get=()=>__plateDraw.exportData();
   pointer('down',.21,.25);pointer('move',.61,.47);pointer('up',.61,.47);
   const old=get()[0].x2;
   const handle=svg.querySelector('[data-role=p2]');
   if(handle){pointer('down',.61,.47,handle);pointer('move',.75,.65);pointer('up',.75,.65)}
   const moved=get()[0].x2>old;
   stage.querySelector('[data-pdraw-tool=pen]').click();
   stage.querySelector('[data-pdraw-dash]').click();
   pointer('down',.14,.64);pointer('move',.28,.69);pointer('move',.43,.55);pointer('up',.43,.55);
   const pen=get()[1]?.type==='pen' && get()[1]?.dashed;
   stage.querySelector('[data-pdraw-act=eye]').click();
   const hidden=svg.style.display==='none';stage.querySelector('[data-pdraw-act=eye]').click();
   stage.querySelector('[data-pdraw-act=undo]').click();
   return {moved,pen,hidden,undo:get().length===1,from:old,to:get()[0]?.x2}`);
 await shot('draw');
 await ev("document.querySelector('#v100DrawToggle').click();document.querySelector('#saveCase').click()");await sleep(350);
 await ev("document.querySelector('#castQuestion').value='长图导出回归';document.querySelector('#castCategory').value='学业';document.querySelector('#v100SmBackground').value='记录起卦背景，检查长图和画线';document.querySelector('#saveModalConfirm').click()");
 await sleep(500);await route('case');
 await ev("document.querySelector('#caseGroups [data-case]').click()");await sleep(540);await shot('detail');
 const png=await check(`
   const src=document.querySelector('#caseDetail');
   const old=HTMLAnchorElement.prototype.click;
   let url;
   try{
     HTMLAnchorElement.prototype.click=function(){url=this.href};
     src.querySelector('.fe-save-img').click();
     for(let i=0;i<60&&!url;i++)await new Promise(r=>setTimeout(r,30));
     const blob=await (await fetch(url)).blob(),bmp=await createImageBitmap(blob);
     const data=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(blob)});
     return {w:bmp.width,h:bmp.height,data,rows:src.querySelectorAll('.plate6-row').length,arrows:src.querySelectorAll('.pdraw-layer line').length}
   }finally{HTMLAnchorElement.prototype.click=old}`);
 if(out)writeFileSync(join(out,'long.png'),Buffer.from(png.data.split(',')[1],'base64'));
 delete png.data;report.png=png;
 assert(png.w===1080&&png.h>650&&png.rows===6&&png.arrows===1);
 assert(report.draw.moved&&report.draw.pen&&report.draw.hidden&&report.draw.undo);
 assert.equal(report.persisted,themes.at(-1));assert.deepEqual(report.errors,[]);
});
