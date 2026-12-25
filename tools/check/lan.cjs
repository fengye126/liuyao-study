const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const sleep=require('node:timers/promises').setTimeout;
if(!process.versions.electron){
  const local=path.join(process.env.LOCALAPPDATA,'LiuyaoStudyDev/electron-38.8.6/electron.exe');
  const bin=fs.existsSync(local)?local:require('../../app/node_modules/electron');
  // 仅用临时资料目录内的分段传输样本。
  delete process.env.LIUYAO_MEDIA_ROOT;
  import('./desktop-harness.mjs').then(({runDesktop})=>runDesktop(async ({ev,check,info,report})=>{
    const dir=info.dataDir;
    assert(await ev('desktop.testMode'));
    const media=path.join(dir,'media');fs.mkdirSync(media,{recursive:true});
    fs.writeFileSync(path.join(media,'测试.mp3'),'12345678');
    const opts=await ev('desktop.lanInfo()');
    assert.deepEqual(opts.ips,['127.0.0.1']);
    assert(opts.qr.startsWith('data:image/png'));
    const id=await check('await desktop.lanPushCases(CCaseSummaries());return CCaseSummaries()[0].id');
    const env={...process.env,PAIR_CODE:opts.pairCode,LOCAL_PORT:String(opts.port),CASE_ID:id};
    delete env.ELECTRON_RUN_AS_NODE;
    const child=require('node:child_process').spawnSync(bin,[__filename,'--disable-gpu'],{env,windowsHide:true,stdio:'inherit',timeout:45000});
    if(child.error)throw child.error;
    assert.equal(child.status,0);
    const items=await ev('desktop.mobileList()');
    assert.deepEqual(items.map(x=>[x.kind,x.caseId]),[['feedback',id],['review',id],['newPending','']]);
    const merge=async()=>{
      await ev("document.querySelector('#deskMobileMerge').click()");
      for(let i=0;i<50;i++){
        await sleep(100);
        if(!await ev('desktop.mobileList().then(a=>a.length)'))return;
      }
      throw Error('收件箱仍有未处理记录');
    };
    report.failedDraft=await check(`
      const save=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key==='liuyao-c-cast-drafts-v2')throw Error('测试写入失败');
        return save.call(this,key,value);
      };
      try{
        const b=document.querySelector('#deskMobileMerge');
        b.click();
        while(b.disabled)await new Promise(r=>setTimeout(r,25));
        return (await desktop.mobileList()).map(item=>item.kind);
      }finally{Storage.prototype.setItem=save}
    `);
    assert.deepEqual(report.failedDraft,['newPending']);
    await merge();
    const status = async()=>check(`
      const r=(await CCaseStore.loadAll()).find(c=>c.id===${JSON.stringify(id)});
      return {feedback:r.resultHistory.filter(x=>x.id===${JSON.stringify(items[0].id)}).length,
        review:r.reviewNote.split('手机测试').length-1,question:document.querySelector('#castQuestion').value,
        inbox:(await desktop.mobileList()).length}`);
    report.merged=await status();
    const expected={feedback:1,review:1,question:'手机测试',inbox:0};
    assert.deepEqual(report.merged,expected);
    await ev('location.reload()');await sleep(1000);
    for(let i=0;i<80&&!await ev("document.querySelector('#mobilePendingQuestion') && !window.CCasesBusy?.()");i++)await sleep(100);
    report.draftState=await ev("[JSON.parse(localStorage.getItem('liuyao-c-cast-drafts-v2'))?.pendingMobile?.text,document.querySelector('#mobilePendingQuestion')?.textContent,document.documentElement.dataset.jsError,document.querySelector('#cCastNotes').dataset.saved,document.querySelector('#v100PlateQuestion')?.textContent]");
    report.reloaded=await status();
    assert.deepEqual(report.reloaded,expected);
    assert.equal(report.draftState.at(-1),'手机测试');
    await ev('CMobileMerge('+JSON.stringify(items)+')');
    assert.deepEqual(await status(),expected);
    report.pendingSaved=await check(`
      CApp.route('cast');
      CCastMethods.apply(CCastMethods.numbers(1,2,3));
      await new Promise(r=>setTimeout(r,350));
      document.querySelector('#saveCase').click();
      await new Promise(r=>setTimeout(r,100));
      if(document.querySelector('#v100SmQuestionText').textContent!=='手机测试')throw Error('存卦预览未显示手机问题');
      document.querySelector('#castCategory').value='学业';
      document.querySelector('#saveModalConfirm').click();
      await CWaitForCases();await new Promise(r=>setTimeout(r,250));
      const rows=await CCaseStore.loadAll();
      return [rows.filter(c=>c.q==='手机测试').length,!!document.querySelector('#mobilePendingQuestion'),
        !!JSON.parse(localStorage.getItem('liuyao-c-cast-drafts-v2')).pendingMobile]`);
    assert.deepEqual(report.pendingSaved,[1,false,false]);
    // 两个独立会话同时给同一条示例写入，断开后原会话重新读取。
    const base='http://127.0.0.1:'+opts.port;
    async function client(){
      const home=await fetch(opts.url);
      const cookie=home.headers.get('set-cookie')?.split(';')[0];
      assert(cookie);await home.arrayBuffer();
      return async (path,data)=>fetch(base+path,{method:data?'POST':'GET',
        headers:{cookie,'content-type':'application/json','x-lan-write':'1',connection:'close'},
        body:data?JSON.stringify(data):undefined});
    }
    const sessions=await Promise.all([client(),client()]);
    const replies=await Promise.all(sessions.map(async (request,i)=>{
      const res=await request('/api/inbox',{kind:'feedback',caseId:id,text:'并行测试'+i});
      assert.equal(res.status,200);return (await res.json()).id;
    }));
    assert.equal(new Set(replies).size,2);
    for(const request of sessions)assert.equal((await request('/api/cases')).status,200);
    const parallel=await ev('desktop.mobileList()');
    assert.equal(parallel.length,2);await merge();
    await ev('CMobileMerge('+JSON.stringify(parallel)+')');
    report.parallel=await check('const c=(await CCaseStore.loadAll()).find(x=>x.id==='+JSON.stringify(id)+');return ['+
      JSON.stringify(replies)+'.map(id=>c.resultHistory.filter(h=>h.id===id).length),(await desktop.mobileList()).length]');
    assert.deepEqual(report.parallel,[[1,1],0]);
    console.log('PASS 两个独立回环会话同时提交、重新连接、重复合并去重');
    console.log('PASS 桌面按钮、收件箱确认、反馈时间线、复盘、待占问与重载去重');
  },{loopback:true})).catch(err=>{console.error(err);process.exitCode=1});
}else{
const {app,BrowserWindow}=require('electron');
const dir=fs.mkdtempSync(path.join(app.getPath('temp'),'liuyao-lan-'));
app.setPath('userData',dir);
async function test(){
  const url='http://127.0.0.1:'+process.env.LOCAL_PORT;
  assert.equal((await fetch(url+'/api/cases')).status,403);
  const pair=url+'/pair?code='+process.env.PAIR_CODE, r=await fetch(pair);
  assert.equal(r.status,200);
  assert.equal((await fetch(pair)).status,403);
  const win=new BrowserWindow({show:false,width:390,height:844,useContentSize:true,autoHideMenuBar:true,
    webPreferences:{sandbox:true,backgroundThrottling:false}});
  const wc=win.webContents, ev=code=>wc.executeJavaScript(code,true);
  const errors=[];
  wc.on('console-message',details=>{if(details?.level==='error')errors.push(details.message.split('?')[0].slice(0,100))});
  await win.loadURL((await r.json()).url);
  await sleep(1800);
  const view=await ev("[innerWidth,document.documentElement.scrollWidth,window.__LAN_MODE,document.documentElement.dataset.ready,!!window.CApp]");
  console.log('手机视口 / 页面宽度 / LAN / 就绪 / 应用',view,errors);
  assert.equal(errors.length,0);
  assert(view[1]<=view[0] && view[1]>0);assert.deepEqual(view.slice(2),[1,'1',true]);assert.equal(view[0],390);
  const capture=async name=>{
    const out=process.env.LY_QA_SCREENSHOTS;
    if(!out)return;
    if(name.endsWith('-submit')){
      assert(await ev("['mwCase','mwKind','mwText','mwSend'].every(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id===id})"));
    }
    fs.mkdirSync(out,{recursive:true});
    await wc.capturePage();await sleep(500);
    await wc.capturePage();await sleep(300);
    fs.writeFileSync(path.join(out,name+'.png'),(await wc.capturePage()).toPNG());
  };
  if(process.env.LY_QA_SCREENSHOTS){
    await capture('390-home');
    await ev("document.querySelector('#mobileSubmit').click()");
    for(let i=0;i<30&&!await ev("document.querySelector('#mwCase')?.value");i++)await sleep(100);
    await sleep(350);await capture('390-submit');
    await ev("document.querySelector('#mwCancel').click()");
  }
  wc.enableDeviceEmulation({screenPosition:'mobile',screenSize:{width:375,height:812},viewSize:{width:375,height:812},deviceScaleFactor:1,scale:1});
  await sleep(500);
  const small=await ev('[innerWidth,document.documentElement.scrollWidth]');
  console.log('窄屏',small);assert(small[0]===375 && small[1]<=375);
  await capture('375-home');
  const range=await ev("fetch(CMediaPath('media://测试.mp3'),{headers:{Range:'bytes=0-3'}}).then(async r=>[r.status,await r.text()])");
  assert.deepEqual(range,[206,'1234']);
  await ev("document.querySelector('#mobileSubmit').click()");
  for(let i=0;i<30&&!await ev("document.querySelector('#mwCase')?.value");i++)await sleep(100);
  assert.equal(await ev("document.querySelector('#mwCase').value"),process.env.CASE_ID);
  await capture('375-submit');
  const retry=await ev(`(async()=>{
    const original=window.fetch,input=document.querySelector('#mwText'),btn=document.querySelector('#mwSend');
    const state=document.querySelector('#mwState');
    let calls=0;
    const checks=[];
    try{
      for(const code of [507,403,429,0]){
        window.fetch=async()=>{calls++;if(!code)throw Error('offline');return new Response('',{status:code})};
        input.value='保留输入';
        btn.click();btn.click();
        await new Promise(r=>setTimeout(r,40));
        checks.push([input.value,!btn.disabled&&!input.readOnly,state.textContent]);
      }
      input.value='x'.repeat(8001);btn.click();
      return {checks,calls,tooLong:state.textContent.includes('分段')};
    }finally{window.fetch=original}
  })()`);
  assert.equal(retry.calls,4);
  assert(retry.tooLong);
  for(const [i,[text,ready,notice]] of retry.checks.entries()){
    assert.equal(text,'保留输入');assert(ready);assert(notice.includes(['已满','扫码','频繁','未收到确认'][i]));
  }
  console.log('PASS 手机连点保护、超长校验、收件箱已满、连接失效、限流、断网保留输入');
  for(const kind of ['feedback','review','newPending']){
    await ev(`(()=>{
      const wrap=document.querySelector('#mobileWriteWrap'), el=wrap.querySelector('#mwKind');
      el.value='${kind}';el.dispatchEvent(new Event('change'));
      wrap.querySelector('#mwText').value='手机测试';
      wrap.querySelector('#mwSend').click();wrap.querySelector('#mwSend').click();
    })()`);
    for(let i=0;i<30&&!await ev("document.querySelector('#mwState').textContent.includes('已提交')");i++)await sleep(100);
    assert(await ev("document.querySelector('#mwState').textContent.includes('已提交')"),kind);
  }
  assert.equal(errors.length,0);
  console.log('PASS 本机回环配对、会话、分段读取、手机页面三类提交');
  win.destroy();
}
app.whenReady().then(test).then(()=>app.exit(0),err=>{console.error(err);app.exit(1)});
}
