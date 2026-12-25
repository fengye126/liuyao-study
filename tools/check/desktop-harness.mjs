import {spawn} from 'node:child_process';
import {join,resolve} from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {randomBytes} from 'node:crypto';
const testId=process.env.LY_QA_TEST_ID||randomBytes(8).toString('hex'),port=31000+Math.floor(Math.random()*12000);
const app=resolve(import.meta.dirname,'../../app');
const procs=[];
async function launch(loopback){
  const local=join(process.env.LOCALAPPDATA,'LiuyaoStudyDev','electron-38.8.6/electron.exe');
  const packaged=process.env.LY_QA_BIN;
  if (packaged) assert(/六爻书房(公开|个人)验收版\.exe$/u.test(packaged));
  const bin=packaged || (fs.existsSync(local)?local:join(app,'node_modules/electron/dist/electron.exe'));
  assert(fs.existsSync(bin),'需要 Electron 38.8.6');
  const env={...process.env,LIUYAO_DEV_LAN:loopback?'1':'0',LIUYAO_TEST_ID:testId}; delete env.ELECTRON_RUN_AS_NODE;
  const p=spawn(bin,[...(packaged?[]:['.']),'--remote-debugging-port='+port,'--disable-gpu','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],{cwd:app,env,windowsHide:true,stdio:['ignore','ignore','pipe']});
  procs.push(p);
  let err='';p.stderr.on('data',buf=>err+=buf);
  let t;
  for(let i=0;i<90&&!t;i++){
    if(p.exitCode!==null)throw Error(err.slice(-550)+' exit '+p.exitCode);
    await sleep(200);
    try{t=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page'&&t.url.includes('renderer/index.html'));}catch{}
  }
  assert(t,err.slice(-300));
  const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
  let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}};
  async function send(method,params){
    const m=await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('timeout')),75000);pending.set(++id,x=>{clearTimeout(timer);res(x)});ws.send(JSON.stringify({id,method,params}))})
    if(m.error||m.result.exceptionDetails)throw Error(JSON.stringify(m.error||m.result.exceptionDetails).slice(0,450));
    return m.result;
  }
  async function ev(expression){
    const response=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
    return response.result.value
  }
  for(let i=0;i<30&&!await ev('document.documentElement?.dataset.ready==="1"');i++)await sleep(200);
  await sleep(1600);
  const info=await ev('window.desktop.info()');

  assert(info.isDev && info.dataDir.includes(testId));
  return {ev,send,info,p,close:async()=>{ws.send(JSON.stringify({id:++id,method:'Page.close'}));await sleep(800);ws.close()}};
}

export async function runDesktop(test,{loopback=false}={}){
  let o;
  const report={};
  try{
    o=await launch(loopback);
    const check=code=>o.ev('(async()=>{'+code+'})()');
    await test({...o,check,report,port});
  } finally {
    console.log(JSON.stringify(report,null,2));
    try {if(o)await o.close()} finally {for(const p of procs)if(p.exitCode===null)p.kill()}
  }
}

// 等到控件创建并可用后再点击，避免较慢的对话框切换丢失操作。
export function desktopActions(ev){
  async function run(fn){return ev('('+fn.toString()+')()')}
  async function until(code){
    for(let n=0;n<70;n++){if(await ev(code))return;await sleep(75)}
    throw Error('等待超时 '+code);
  }
  async function click(selector){
    const target='document.querySelector('+JSON.stringify(selector)+')';
    await until('(()=>{const el='+target+';if(!el||el.disabled)return false;el.click();return true})()');
    await sleep(130);
  }
  async function route(name){await ev("CApp.route('"+name+"')");await sleep(360)}
  async function reload(){
    await ev('location.reload()');await sleep(2100);
    await until('window.CApp && !CCasesBusy() && document.documentElement.dataset.ready==="1"');
  }
  return {run,until,click,route,reload};
}
