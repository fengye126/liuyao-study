// 真机验收使用空白临时资料，仅在显式指定的本机私网地址监听。
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const lan=require('../../app/lan'),inbox=require('../../app/mobile-inbox'),qr=require('../../app/node_modules/qrcode');
const host=process.env.LY_PHONE_BIND,log=process.env.LY_PHONE_REPORT;
if(!lan.lanIPs().includes(host)||!lan.isPrivateIP(host)||!log)throw Error('请选择本机无线局域网地址');
const dir=fs.mkdtempSync(path.join(app.getPath('temp'),'ly-phone-'));
delete process.env.LIUYAO_MEDIA_ROOT;
app.setPath('userData',dir);app.setPath('sessionData',dir);
const renderer=path.resolve(process.env.LY_PHONE_ASAR,'renderer');
if(JSON.parse(fs.readFileSync(path.resolve(process.env.LY_PHONE_ASAR,'package.json'),'utf8')).candidateEdition!=='public')throw Error('仅支持公开验收版');
const stats={status:'准备',page:0,mobile:false,caseReads:0,received:0,merged:0,kinds:[],verified:0};
const save=()=>fs.writeFileSync(log,JSON.stringify(stats,null,2));
let server,windowQR,desk;
const wait=require('node:timers/promises').setTimeout;
async function boot(){
 desk=new BrowserWindow({show:false,webPreferences:{sandbox:true,backgroundThrottling:false}});
 const ev=js=>desk.webContents.executeJavaScript(js);
 await desk.loadFile(path.join(renderer,'index.html'));
 for(let i=0;i<80&&!await ev('window.CApp && !CCasesBusy()');i++)await wait(100);
 const state={...lan.makePairState(),audit:[],snapshot:await ev('CCaseSummaries()'),onInbox:item=>{
    const x=inbox.append(dir,item);stats.received++;stats.kinds.push(x.kind);save();return x;
 }};
 if(!state.snapshot.length)throw Error('missing examples');
 const token=crypto.randomBytes(16).toString('hex');
 const handle=lan.makeHandler({renderer,userData:dir,dataDir:dir,version:'qa',token,state});
 server=http.createServer((req,res)=>{
   const page=req.url.split('?')[0];
   res.on('finish',()=>{
     if(res.statusCode!==200||req.socket.remoteAddress===host)return;
     if(page==='/'){stats.page++;stats.mobile ||= /Android|iPhone|Mobile/i.test(req.headers['user-agent']||'');save()}
     if(page==='/api/cases'){stats.caseReads++;save()}
   });
   handle(req,res);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,host,resolve)});
 const addr='http://'+host+':'+server.address().port+'/';
 const code=await qr.toDataURL(addr+'?k='+token,{width:410,margin:3});
 windowQR=new BrowserWindow({title:'六爻书房 · 真机隔离测试',width:495,height:690,autoHideMenuBar:true,alwaysOnTop:true,webPreferences:{sandbox:true}});
 const html='<meta charset="utf-8"><title>六爻书房 · 真机隔离测试</title><style>body{background:#f3f5f0;color:#253b33;font:16px Microsoft YaHei;text-align:center;margin:25px auto}img{width:min(75vw,350px);border-radius:12px}h2{margin-bottom:8px}p{line-height:1.8}strong{color:#993717}</style><h2>六爻书房 · 手机测试</h2>使用同一 Wi-Fi，请扫码后在浏览器中打开<p><img src="'+code+'"></p><strong id="state">等待扫码</strong><p>轻点「手机提交」→ 选示例 → 填写测试反馈<br>请勿输入个人信息。关闭本窗口即可停止共享。</p><small>'+addr+' · 仅示例 · 15 分钟后自动关闭</small>';
 await windowQR.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
 windowQR.on('closed',()=>app.quit());
 stats.status='等待手机';save();
 setTimeout(()=>app.quit(),900000);
 while(!windowQR.isDestroyed()){
   const list=inbox.list(dir);
   if(list.length){
    const ids=await ev('(async()=>{await CMobileMerge('+JSON.stringify(list)+');return window.__lastMobileMergedIds})()');
    for(const item of list.filter(x=>ids.includes(x.id))){
      const ok=await ev('(async item=>{const c=(await CCaseStore.loadAll()).find(x=>x.id===item.caseId);return item.kind==="feedback"?!!c?.resultHistory?.some(h=>h.id===item.id):item.kind==="review"?!!c?.mobileReviewIds?.includes(item.id):JSON.parse(localStorage.getItem("liuyao-c-cast-drafts-v2")).pendingMobile?.id===item.id})('+JSON.stringify(item)+')');
      if(ok){inbox.ack(dir,item.id);stats.verified++}
    }
    stats.merged+=ids.length;stats.pending=inbox.count(dir);save();
   }
   const hint=stats.verified?'已收到并核验 '+stats.verified+' 条，感谢配合':stats.page?'手机已连接，请点击手机提交':'等待扫码';
   await windowQR.webContents.executeJavaScript('document.querySelector("#state").textContent='+JSON.stringify(hint));
   if(stats.verified)windowQR.setAlwaysOnTop(false);
   await wait(850);
 }
}
app.on('before-quit',()=>{server?.close();stats.status='已关闭';save()});
app.whenReady().then(boot).catch(err=>{stats.error=err.name;save();app.exit(1)});
