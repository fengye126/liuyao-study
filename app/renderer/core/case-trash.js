// 已删除记录与三份整库快照分开，避免连续删除挤掉升级或重算前的备份。
window.CCaseTrash = (() => {
  const LIMIT = 20, STORE = 'deleted';
  let connection;
  function open(){
    if(!connection)connection=new Promise((resolve,reject)=>{
      const req=indexedDB.open('liuyao-deleted-cases',1);
      req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>{connection=null;reject(req.error)};
    });
    return connection;
  }
  async function transaction(mode,run){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,mode);
      let request;
      tx.oncomplete=()=>resolve(request?.result);
      tx.onabort=()=>reject(tx.error||new Error('最近删除写入失败'));
      try{request=run(tx.objectStore(STORE))}catch(e){tx.abort();reject(e)}
    });
  }
  const remove=id=>transaction('readwrite',store=>store.delete(id));
  async function remember(row){
    const entry={id:crypto.randomUUID(),at:Date.now(),row};
    await transaction('readwrite',store=>store.add(entry));
    return entry.id;
  }
  async function list(){
    const rows=await transaction('readonly',store=>store.getAll());
    return rows.sort((a,b)=>b.at-a.at);
  }
  // 只有主库删除成功后才进行容量清理。
  async function trim(){
    const old=(await list()).slice(LIMIT);
    if(old.length)await transaction('readwrite',store=>old.forEach(x=>store.delete(x.id)));
  }
  async function show(recover){
    const rows=await list();
    if(!rows.length){CApp.toast('最近删除中没有卦例');return}
    const esc=CUI.esc;
    const dialog=CUI.dialog('最近删除',
      '<p>本机保留最近 '+LIMIT+' 条，找回只会添加所选卦例。已有相同编号时不会覆盖。</p>'+
      '<label for="trashPick">选择要找回的卦例</label><select id="trashPick">'+
      rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(new Date(x.at).toLocaleString('zh-CN')+' · '+x.row.q)+'</option>').join('')+'</select>',
      [{value:'cancel',label:'取消'},{value:'purge',label:'永久删除所选记录'},{value:'recover',label:'找回所选卦例',primary:true}]);
    const result=await dialog.result;
    if(!['purge','recover'].includes(result.value))return;
    const entry=rows.find(x=>x.id===result.form.querySelector('#trashPick').value);
    if(!entry)return;
    if(result.value==='purge'){
      if(!await CUI.confirm('永久删除这份记录？','仅移除最近删除中的「'+entry.row.q+'」，不会删除当前卦例或备份。','永久删除'))return;
      await remove(entry.id);CApp.toast('已移除这份删除记录');return;
    }
    if(!await recover(entry.row))return;
    try{await remove(entry.id)}catch{CApp.toast('卦例已找回，删除记录清理失败');return}
    CApp.toast('已找回卦例及反馈');
  }
  return {remember,remove,trim,show};
})();
