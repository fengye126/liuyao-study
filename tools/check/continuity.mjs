import {runDesktop} from './desktop-harness.mjs';
import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const dir='../../../11_评测/水墨全景试用108/同景实机/';
fs.mkdirSync(dir,{recursive:true});
await runDesktop(async({ev,send,report})=>{
const shot=async name=>fs.writeFileSync(dir+name+'.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:90})).data,'base64'));
const size=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:process.env.FULL?1:.65,mobile:false});
await size(1280,800);
for(const theme of (process.env.FULL?['rain','night','ink','maple','mist']:['rain','night'])){
await ev("CApp.route('home');document.querySelector('.scene-picker [data-scene="+theme+"]').click()");
await wait(850);
for(const page of ['home','cast','study','case','settings','lesson','reader']){
if(page==='lesson')await ev('CApp.openLesson(window.LESSONS[0].n)');else if(page==='reader'){await ev("CApp.route('home');document.querySelector('#homeReading').click()")}
else if(page==='cast'){await ev("document.querySelector('#homeCastCta').click()");if(theme==='rain'){await wait(235);await shot('推进')}}
else if(page!=='home')await ev("CApp.route('"+page+"')");
await wait(800);
report[theme+page]=await ev('[document.documentElement.dataset.route,document.documentElement.dataset.theme,document.documentElement.scrollWidth,getComputedStyle(document.querySelector(".scene-picker")).display]');
const [route,actual,width]=report[theme+page];
if(route!==page || actual!==theme || width>1280)throw Error(theme+page);
if(page!=='reader' && await ev("document.querySelector('#view-"+page+"').offsetWidth")<640)throw Error('width '+page);
await shot(theme+'-'+page);
if(page==='home' && theme==='rain'){
await ev("document.querySelector('#openMonth').click()");await wait(400);await shot('挂历');
await ev("document.querySelector('#closeMonth').click()");await wait(300);
}
if(page==='cast' && theme==='rain'){
await ev("CApp.route('home')");await wait(250);await shot('回程');await wait(500);
}
}
}
await size(900,600);
for(const page of ['home','cast','study','case','settings']){
await ev("CApp.route('"+page+"')");await wait(790);await shot('900-'+page)}
});
