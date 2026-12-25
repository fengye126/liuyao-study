/* The active note and its exact cast travel together; snapshots never enter A/B. */
(() => {
  const key='liuyao-c-cast-drafts-v2',legacyKey='liuyao-c-cast-note';
  const $=s=>document.querySelector(s),input=$('#cCastNotes'),plateNote=$('#plateNoteDraft');
  const params=new URLSearchParams(location.search);let enabled=!params.has('capture')&&!params.has('demo');
  let store={active:'',drafts:{}},id='',snapshot=null,restoring=false,ready=false,timer=0,queued=false;
  try{const data=JSON.parse(localStorage.getItem(key)||'null');if(data?.drafts)store=data;}catch{}
  const signature=s=>JSON.stringify([s.when,s.lines,!!s.manualDate,s.manualMonth||'',s.manualDay||'']);
  const meaningful=(s,n)=>!!n.trim()||s.confirmed||(s.tossed||[]).length>0||s.mode!=='program';
  const persist=()=>{
    if(!enabled)return;
    try{localStorage.setItem(key,JSON.stringify(store));input.dataset.saved='true';$('#cDraftError')?.remove();return true;}
    catch{input.dataset.saved='false';if(!$('#cDraftError')){const p=document.createElement('p');p.id='cDraftError';p.setAttribute('role','status');p.textContent='本机空间不足，草稿尚未保存';input.after(p);}}
  };
  // 手机待占问早于第一次摇卦，不能只挂在会随爻序变化的草稿编号上。
  function showPending(){
    const q=$('#castQuestion'), pending=store.pendingMobile;
    let banner=$('#mobilePendingQuestion');
    if(!pending){banner?.remove();return;}
    if(!q.value.trim())q.value=pending.text;
    window.CSetMobileQuestion?.(q.value);
    if(!banner){
      banner=document.createElement('p');banner.id='mobilePendingQuestion';
      banner.style.cssText='overflow-wrap:anywhere;max-height:6em;overflow:auto';
      $('#castDayline').after(banner);
    }
    banner.textContent='手机待占问 · '+pending.text;
  }
  window.CAcceptPendingQuestion=item=>{
    if(!enabled||!ready||!item.id||window.CRestoringData)return false;
    if(store.pendingMobile)return store.pendingMobile.id===item.id;
    if($('#castQuestion').value.trim())return false;
    store.pendingMobile={id:item.id,text:item.text};
    if(!persist()){delete store.pendingMobile;return false;}
    showPending();
    return true;
  };
  window.CSavedPendingQuestion=()=>{
    if(!store.pendingMobile)return;
    delete store.pendingMobile;
    showPending();
  };
  function flush(){
    clearTimeout(timer);if(!enabled||!ready||restoring||!id||!snapshot)return;
    const n=input.value;
    if(meaningful(snapshot,n)){store.drafts[id]={snapshot,note:n,question:$('#castQuestion')?.value||'',category:$('#castCategory')?.value||'',gender:$('#cSaveGender input:checked')?.value||'',updatedAt:Date.now()};store.active=id;}
    else if(store.active===id)store.active='';
    persist();
  }
  window.CFlushDraft=flush;
  window.CSuspendDraft=()=>{enabled=false;clearTimeout(timer)};
  window.CResumeDraft=()=>{enabled=!params.has('capture')&&!params.has('demo')};
  function setNote(value){
    input.value=value;
    if(plateNote)plateNote.value=value;
  }
  function loadNote(record){
    setNote(record?.note||'');input.dataset.castId=id;
    const q=$('#castQuestion');if(q)q.value=record?.question||'';
    showPending();
    const category=$('#castCategory');if(category)category.value=record?.category||'';
    document.querySelectorAll('#cSaveGender input').forEach(e=>e.checked=e.value===(record?.gender||''));
  }
  function sync(){
    queued=false;if(!ready||restoring||!window.CGetCastSnapshot)return;
    const next=CGetCastSnapshot(),nextId=signature(next);
    if(nextId!==id){flush();id=nextId;snapshot=next;loadNote(store.drafts[id]);}
    else snapshot=next;
    flush();
  }
  window.CCastChanged=()=>{if(!queued){queued=true;queueMicrotask(sync)}};
  window.CDraftMatches=()=>{if(!ready)return true;sync();return id===signature(CGetCastSnapshot());};
  window.CClearDraft=()=>{
    clearTimeout(timer);if(id){delete store.drafts[id];if(store.active===id)store.active='';}
    id='';snapshot=null;setNote('');input.dataset.castId='';
    document.querySelectorAll('#cSaveGender input').forEach(e=>e.checked=e.value==='');persist();
  };
  for(const field of [input,plateNote].filter(Boolean)){
    field.addEventListener('input',()=>{setNote(field.value);clearTimeout(timer);timer=setTimeout(flush,180)});
    field.addEventListener('blur',flush);
  }
  window.addEventListener('pagehide',flush);
  window.addEventListener('pageshow',()=>{if(ready)showPending()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  for(const s of ['#castQuestion','#castCategory','#cSaveGender'])$(s)?.addEventListener('change',flush);
  new MutationObserver(()=>window.CCastChanged()).observe($('#plateTableRows'),{childList:true});
  new MutationObserver(()=>window.CCastChanged()).observe($('#plateTime'),{childList:true});
  // 仅在核心已完成初始化后恢复。页面被遮挡时可能没有动画帧。
  function restoreDraft(){
    if(!window.CGetCastSnapshot)return;
    const record=store.drafts[store.active];
    if(enabled&&record?.snapshot){
      restoring=true;const ok=window.CRestoreCastSnapshot?.(record.snapshot);restoring=false;
      if(ok){id=signature(CGetCastSnapshot());snapshot=CGetCastSnapshot();loadNote(record);}
    }
    ready=true;sync();showPending();
    let legacy='';try{legacy=localStorage.getItem(legacyKey)||''}catch{}
    if(enabled&&legacy.trim()&&!input.value.trim()){
      const b=document.createElement('button');b.type='button';b.className='btn c-legacy-note';b.textContent='恢复旧笔记';input.before(b);
      b.addEventListener('click',()=>{setNote(legacy);flush();try{localStorage.removeItem(legacyKey)}catch{}b.remove()});
    }
  }
  if(document.documentElement.dataset.ready==='1')restoreDraft();
  else document.addEventListener('liuyao:ready',restoreDraft,{once:true});
})();
