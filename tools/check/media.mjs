import {runDesktop} from './desktop-harness.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
await runDesktop(async ({ev,check,report,info,port})=>{
await ev("window.__ensureStudyData()");
report.media=await check(`
const assets = MEDIA.audio.flatMap(g=>g.items), failures=[], reviewed=[];
async function load(it,kind,play) {
 const el=document.createElement(kind); el.muted=true; el.preload=play?'auto':'metadata';
 if(play){el.hidden=true;document.body.append(el)}
 const src=CMediaPath(it.path);
 return new Promise(resolve=>{
   let ended=false;
   function done(ok,reason){if(ended)return;ended=true;clearTimeout(timer);el.onloadedmetadata=el.onerror=el.ontimeupdate=null;
     if(!ok) failures.push([it.title,reason,el.currentTime,el.readyState,el.error?.code]);el.pause();el.remove();el.removeAttribute("src");el.load();resolve(ok)}
   const timer=setTimeout(()=>done(false,'timeout'),6000);
   el.onerror=()=>done(false,'load');el.onloadedmetadata=()=>{if(!Number.isFinite(el.duration)||el.duration<=0)return done(false);
    if(!play)return done(true);if(kind==="audio" && it.path.includes("增删课程") && /第(65|76|99)(课)?[.]mp3$/.test(it.path))reviewed.push([it.title,Number(el.duration.toFixed(2))]);el.ontimeupdate=()=>{if(el.currentTime>.05)done(true)};el.play().catch(e=>done(false,e.name))};
   el.src=src;
 });
}
for(let i=0;i<assets.length;i+=5)await Promise.all(assets.slice(i,i+5).map(x=>load(x,"audio",false)));
const bad=failures.length, plays=[];
for (const g of MEDIA.audio)plays.push(await load(g.items[0],"audio",true));
for(const it of assets.filter(it=>it.path.includes("增删课程") && /第(65|76|99)(课)?[.]mp3$/.test(it.path))){
  if(!reviewed.some(row=>row[0]===it.title))await load(it,"audio",true);
}
const video=await load(MEDIA.video[0],"video",true);
return {audio:assets.length,metadataFailures:bad,plays,video,reviewed,failed:failures.slice(0,6)}
`);
report.switching=await check(`
 const player=document.querySelector('#mediaAudio'),lesson=document.querySelector('#lessonAudio');
 player.muted=lesson.muted=true;
 const a=MEDIA.audio[0].items[0],course=LESSONS.find(x=>x.audio);
 const b={path:course.audio,title:course.title};
 const wait=async check=>{
   for(let n=0;n<100;n++){if(check())return;await new Promise(r=>setTimeout(r,70))}
   throw Error('播放器未就绪')
 };
 const play=async it=>{
   CApp.playAudio({dataset:{audioSrc:it.path,audioTitle:it.title}},{forcePlay:true});
   await wait(()=>!player.paused&&player.readyState>=3&&player.currentTime>0&&!player.seeking);
 };
 await play(a);player.playbackRate=1.5;player.currentTime=12;
 await wait(()=>!player.seeking&&player.currentTime>=12);
 await play(b);player.currentTime=6;await wait(()=>!player.seeking&&player.currentTime>=6);
 await play(a);await wait(()=>player.currentTime>=12);
 const seek=player.currentTime,rate=player.playbackRate;
 const recorded=CAudioResume(b.path);
 CApp.openLesson(course.n);await wait(()=>lesson.readyState>=1&&!lesson.seeking);
 await lesson.play();
 await wait(()=>!lesson.paused&&player.paused);
 await play(a);await wait(()=>lesson.paused);
 player.pause();
 return {seek,rate,recorded,mutualPause:lesson.paused&&player.paused,otherTime:CAudioResume(b.path)};
`);
assert(report.switching.seek>=12&&report.switching.seek<16&&report.switching.rate===1.5&&report.switching.mutualPause&&report.switching.recorded>=6&&report.switching.otherTime>=6);
report.videoResume=await check(`
 CApp.route('study');CApp.showMedia('video');
 const v=document.querySelector('#videoList video');v.muted=true;
 await v.play();
 const target=Math.min(5,v.duration/2);v.currentTime=target;
 for(let i=0;i<100&&v.seeking;i++)await new Promise(ok=>setTimeout(ok,50));
 CApp.showMedia('books');
 CApp.showMedia('video');
 const next=document.querySelector('#videoList video');next.muted=true;
 await next.play();
 for(let i=0;i<100&&(next.seeking||next.currentTime<target-.1);i++)await new Promise(ok=>setTimeout(ok,50));
 const restored=next.currentTime;
 CApp.route('home');
 return {paused:v.paused&&next.paused,target,restored};
`);
assert(report.videoResume.paused&&Math.abs(report.videoResume.restored-report.videoResume.target)<1);
report.mediaInfo=await ev("desktop.mediaInfo().then(r=>[r.present,r.total,r.missingCount])");
report.pdf=await ev("desktop.openPdfInApp('../05_书房/'+LIUYAO_LIBRARY.books[0].file).then(r=>r?.ok)");
await sleep(1600);
const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
report.pdfWindow=tabs.some(t=>t.url.includes('.pdf'));
for (const t of tabs.filter(t=>t.type==='page'&&t.url.includes('.pdf')))await fetch('http://127.0.0.1:'+port+'/json/close/'+t.id);
assert(report.media.audio>0 && !report.media.metadataFailures && report.media.plays.every(Boolean) && report.media.video && !report.media.failed.length && report.media.reviewed.length===6);
assert(report.mediaInfo[0]>0 && report.mediaInfo[2]===0 && report.pdf && report.pdfWindow);
});
