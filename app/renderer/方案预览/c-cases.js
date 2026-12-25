window.CCases = (() => {
  const esc=s=>window.CUI.esc(s),when=t=>new Date(t).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'});
  const history=c=>Array.isArray(c.resultHistory)?c.resultHistory:(c.result?[{id:'legacy',at:c.resultAt||null,text:c.result}]:[]);
  let active=null,practice=false;
  const draftKey='liuyao.case-editor-drafts.v1';
  const drafts=new Map();
  let draftTimer=0, draftDirty=false, draftWriteFailed=false, initialized=false;
  const params=new URLSearchParams(location.search);
  const persistDrafts=!['capture','demo','selftest'].some(name=>params.has(name));
  if(persistDrafts){
    try{
      const rows=JSON.parse(localStorage.getItem(draftKey)||'[]');
      for(const [id,draft] of rows){
        if(typeof id==='string'&&draft&&typeof draft==='object')drafts.set(id,draft);
      }
    }catch{}
  }
  function flushDrafts(){
    clearTimeout(draftTimer);
    if(!persistDrafts||!draftDirty)return;
    try{
      if(drafts.size)localStorage.setItem(draftKey,JSON.stringify([...drafts]));
      else localStorage.removeItem(draftKey);
      draftDirty=false;
      draftWriteFailed=false;
    }catch{
      if(!draftWriteFailed)CApp.toast('本机草稿写入失败，请在关闭软件前手动保存反馈或复盘');
      draftWriteFailed=true;
    }
  }
  function draftRows(){
    if(!drafts.size)return [];
    return CApp.cases().filter(row=>drafts.has(row.id))
      .sort((a,b)=>drafts.get(b.id).updatedAt-drafts.get(a.id).updatedAt);
  }
  function refreshDrafts(){
    const button=document.querySelector('#resumeCaseDraft');
    if(!button)return;
    const count=draftRows().length;
    button.hidden=!count;
    const label='继续最近草稿 · '+count;
    if(button.textContent!==label)button.textContent=label;
  }
  function latestDraft(){return draftRows()[0]?.id;}
  function resumeDraft(){
    if(drafts.get(active?.id)?.feedback)openEditor();
    else document.querySelector('[data-c-review-toggle]')?.click();
  }
  function clearDrafts(id){
    if(!drafts.delete(id))return;
    draftDirty=true;
    flushDrafts();
    refreshDrafts();
  }
  function patchDraft(id,changes,flush=false){
    const existed=drafts.has(id);
    const next={...drafts.get(id),...changes,updatedAt:Date.now()};
    if(!next.feedback&&next.review==null){
      if(!existed)return;
      drafts.delete(id);
    }else drafts.set(id,next);
    if(existed!==drafts.has(id))refreshDrafts();
    draftDirty=true;
    clearTimeout(draftTimer);
    if(flush)flushDrafts();
    else draftTimer=setTimeout(flushDrafts,250);
  }
  const feedbackStatus=c=>c.outcomeStatus||(c.revisit?'pending':'observed');
  function feedbackValues(host,c){
    const status=host.querySelector('#cFeedbackStatus').value;
    const date=host.querySelector('#cFollowUpDate').value;
    return {
      text:host.querySelector('#resultText').value,
      status:status===feedbackStatus(c)?null:status,
      date:date===(c.followUpAt||'')?null:date
    };
  }
  function rememberFeedback(){
    const host=document.querySelector('#resultEditor');
    if(!active||!host||host.hidden)return;
    const feedback=feedbackValues(host,active);
    const changed=feedback.text.trim()||feedback.status!==null||feedback.date!==null;
    patchDraft(active.id,{feedback:changed?feedback:null});
  }
  function markDraft(){
    const draft=drafts.get(active.id);
    const toggle=document.querySelector('[data-c-review-toggle]');
    const feedback=document.querySelector('[data-edit-result]');
    const discard=document.querySelector('[data-c-review-discard]');
    if(discard)discard.hidden=draft?.review==null;
    if(toggle)toggle.textContent=draft?.review!=null?'继续复盘（未保存）':active.reviewNote?'查看复盘':'写复盘';
    if(feedback)feedback.textContent=draft?.feedback?'继续反馈（未保存）':history(active).length?'补充反馈':'补记结果';
  }
  const appStatus = c => window.CApp.caseStatus(c);
  function decorate(c){
    active=c;practice=false;const host=document.querySelector('#caseDetail'),record=host.querySelector('.case-record');if(!record)return;
    const category=host.querySelector('.detail-cat');if(category){category.textContent=(CApp.isSampleCase(c)?'示例 · ':'')+(c.cat||'卦例')+(c.gender?' · '+c.gender+'测':'');category.title=c.source||'书房记录';}
    /* 保留画线按钮的挂载位置，去掉重复卦名。 */
    host.querySelector('.mp-head')?.replaceChildren();host.querySelector('.reader-annot-note')?.remove();host.querySelectorAll('.detail-top-right .pill').forEach(e=>e.remove());
    const status=c.outcomeStatus||(c.revisit?'pending':'observed'),feedback=history(c);
    const source=c.note||c.jingguo||'';
    record.innerHTML=`<section class="c-original"><h3>${c.note?'原断':'当时记录'}</h3><p>${esc(source||'尚未记录判断')}</p><div class="c-case-references"></div></section><section class="c-feedback"><h3>反馈${feedback.length?' · '+feedback.length:''}</h3>${feedback.length?feedback.map(e=>`<article class="c-feedback-entry"><time>${Number.isFinite(e.at)?esc(when(e.at)):'既有反馈'}</time><p>${esc(e.text)}</p></article>`).join(''):'<p class="c-muted">尚无反馈</p>'}<div class="c-followup">${status==='unverifiable'?'无法核实':c.revisit&&c.followUpAt?esc(appStatus(c))+' · '+esc(c.followUpAt):esc(appStatus(c))}</div></section><section class="c-review"><button class="btn btn-sm" data-c-review-toggle>${c.reviewNote?'查看复盘':'写复盘'}</button><div class="c-review-edit" hidden><label for="cReviewNote">复盘</label><textarea id="cReviewNote" rows="5" placeholder="哪些判断得到验证，哪些依据需要修正">${esc(c.reviewNote||'')}</textarea><button class="btn btn-sm btn-primary" data-c-review-save>保存复盘</button> <button class="btn btn-sm" data-c-review-discard>放弃草稿</button></div></section>`;
    const attempts=window.CStudy?.attemptsFor('case:'+c.id)||[];if(attempts.length){const block=document.createElement('details');block.className='c-attempt-history';block.innerHTML=`<summary>练习记录 · ${attempts.length}</summary>${attempts.map(a=>`<article><time>${esc(when(a.at))}</time><p>${esc(a.text)}</p></article>`).join('')}`;record.append(block);}
    const editor=host.querySelector('#resultEditor'),row=editor?.querySelector('.result-editor-row');
    if(row){row.querySelector('.switch')?.remove();const fields=document.createElement('div');fields.className='c-feedback-fields';fields.innerHTML=`<label>状态<select id="cFeedbackStatus"><option value="pending">继续观察</option><option value="observed">已反馈</option><option value="unverifiable">无法核实</option></select></label><label>回访日期<input id="cFollowUpDate" type="date" value="${esc(c.followUpAt||'')}"></label>`;row.prepend(fields);fields.querySelector('select').value=status;}
    const review=host.querySelector('#cReviewNote');
    let draft=drafts.get(c.id);
    const saved=c.reviewNote||'';
    const pendingFeedback=draft?.feedback;
    if(pendingFeedback){
      const alreadySaved=pendingFeedback.entryId&&feedback.some(entry=>entry.id===pendingFeedback.entryId);
      const scheduleUnchanged=!pendingFeedback.text.trim()&&
        (pendingFeedback.status===null||pendingFeedback.status===status)&&
        (pendingFeedback.date===null||pendingFeedback.date===(c.followUpAt||''));
      if(alreadySaved||scheduleUnchanged)patchDraft(c.id,{feedback:null},true);
    }
    // 手机合并可能在桌面草稿未交时刷新详情。保留新增段落，让用户核对后再保存。
    if(draft?.review!=null&&draft.review.trim()===saved){
      patchDraft(c.id,{review:null,reviewBase:null,merged:false},true);
    }else if(draft?.review!=null&&draft.reviewBase!==saved){
      const delta=saved.startsWith(draft.reviewBase)?saved.slice(draft.reviewBase.length).trim():saved;
      patchDraft(c.id,{review:[draft.review,delta].filter(Boolean).join('\n'),reviewBase:saved,merged:true},true);
    }
    draft=drafts.get(c.id);
    review.value=draft?.review??saved;
    if(draft?.merged&&draft.review!=null){
      const hint=document.createElement('p');
      hint.setAttribute('role','status');
      hint.textContent='这条卦例有新的复盘内容，已放入草稿，请核对后保存。';
      review.before(hint);
    }
    markDraft();
    for(const button of host.querySelectorAll('[data-c-review-save],[data-save-result]')){
      button.title='Ctrl + Enter 保存';
      button.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');
    }
    const actions=host.querySelector('.detail-top-right'),b=document.createElement('button');b.className='btn btn-sm';b.dataset.cPractice='';b.textContent='独立分析';actions?.prepend(b);
    const practise=document.createElement('section');practise.className='c-practice-panel';practise.hidden=true;practise.innerHTML='<label for="cPracticeText">我的分析</label><textarea id="cPracticeText" rows="9" placeholder="先写取用、依据与判断，再对照原记录"></textarea><div class="c-practice-actions"><button class="btn btn-primary" data-c-practice-compare>对照原记录</button><button class="btn" data-c-practice-cancel>退出练习</button></div>';record.before(practise);
    const stored=window.CStudy?.practiceDraft('case:'+c.id);if(stored)practise.querySelector('textarea').value=stored;
    window.CStudy?.renderCaseReferences(c.id,record.querySelector('.c-case-references'));
    host.querySelectorAll('[data-toggle-revisit]').forEach(e=>e.textContent=c.revisit?'结束回访':'重新回访');
  }
  function openEditor(){
    const editor=document.querySelector('#resultEditor');
    if(!editor||!active)return;
    if(editor.hidden){
      const draft=drafts.get(active.id)?.feedback;
      const input=editor.querySelector('#resultText');
      input.value=draft?.text??'';
      input.placeholder='新增反馈，Ctrl + Enter 保存，Esc 暂收';
      editor.querySelector('#cFeedbackStatus').value=draft?.status??(active.outcomeStatus||(active.revisit?'pending':'observed'));
      editor.querySelector('#cFollowUpDate').value=draft?.date??active.followUpAt??'';
      editor.hidden=false;
    }
    editor.querySelector('#resultText').focus();
  }
  function cancelFeedback(discard=true){
    if(!active)return;
    if(discard)patchDraft(active.id,{feedback:null},true);
    else flushDrafts();
    document.querySelector('#resultEditor').hidden=true;
    markDraft();
    document.querySelector('[data-edit-result]')?.focus();
  }
  function handleKey(e){
    const el=e.target;
    if(!el?.closest?.('#caseDetail'))return false;
    const review=el.closest('.c-review-edit'),feedback=el.closest('#resultEditor');
    if(!review&&!feedback)return false;
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
      e.preventDefault();
      if(!e.repeat)(review||feedback).querySelector(review?'[data-c-review-save]':'[data-save-result]').click();
      return true;
    }
    if(e.key!=='Escape')return false;
    if(el.matches('select,input[type=date]'))return true;
    e.preventDefault();
    if(review){
      flushDrafts();
      review.hidden=true;
      document.querySelector('[data-c-review-toggle]').focus();
    }else cancelFeedback(false);
    return true;
  }
  async function saveDraft(id,kind,record){
    const host=document.querySelector('#caseDetail');
    const button=host.querySelector(kind==='review'?'[data-c-review-save]':'[data-save-result]');
    if(!button||button.disabled)return false;
    const form=button.closest('.c-review-edit,#resultEditor');
    const controls=Array.from(form.querySelectorAll('input,select,textarea,button'));
    controls.forEach(el=>el.disabled=true);
    button.setAttribute('aria-busy','true');
    try{
      if(!await CApp.updateCase(record))return false;
      patchDraft(id,kind==='review'?{review:null,reviewBase:null,merged:false}:{feedback:null},true);
      if(active?.id===id){
        markDraft();
        host.querySelector(kind==='review'?'[data-c-review-toggle]':'[data-edit-result]')?.focus({preventScroll:true});
      }
      return true;
    }finally{
      button.removeAttribute('aria-busy');
      controls.forEach(el=>el.disabled=false);
      if(form.isConnected&&!form.hidden)form.querySelector('textarea')?.focus();
    }
  }
  async function saveFeedback(id){
    const host=document.querySelector('#resultEditor');
    if(host.querySelector('[data-save-result]').disabled)return;
    if(!host.querySelector('#cFollowUpDate').reportValidity())return;
    const current=CApp.cases().find(c=>c.id===id);
    if(!current||active?.id!==id)return;
    const values=feedbackValues(host,active);
    const text=values.text.trim();
    if(!text&&values.status===null&&values.date===null){
      CApp.toast('请填写反馈，或更改回访状态和日期');
      host.querySelector('#resultText').focus();
      return;
    }
    const next={...current};
    if(values.status!==null){
      next.outcomeStatus=values.status;
      next.revisit=values.status==='pending';
    }
    if(values.date!==null)next.followUpAt=values.date;
    if(text){
      const entry={id:crypto.randomUUID(),at:Date.now(),text};
      next.resultHistory=history(current).concat(entry);
      next.result=text;
      next.resultAt=entry.at;
      patchDraft(id,{feedback:{...values,entryId:entry.id}},true);
    }else flushDrafts();
    if(await saveDraft(id,'feedback',next))CApp.toast(text?'本次反馈已保存':'回访安排已保存');
  }
  function setPractice(on){practice=on;const host=document.querySelector('#caseDetail');host.classList.toggle('c-practising',on);host.querySelector('.case-record').hidden=on;host.querySelector('.c-practice-panel').hidden=!on;host.querySelector('[data-edit-result]').hidden=on;if(on){host.querySelector('#resultEditor').hidden=true;host.querySelector('#cPracticeText').focus();}}
  function init(){
    if(initialized)return;
    initialized=true;
    window.addEventListener('pagehide',flushDrafts);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDrafts()});
    document.addEventListener('click',async e=>{
      const b=e.target.closest('[data-c-review-toggle],[data-c-review-save],[data-c-review-discard],[data-c-practice],[data-c-practice-compare],[data-c-practice-cancel]');if(!b||!active)return;
      if(b.hasAttribute('data-c-review-toggle')){const box=document.querySelector('.c-review-edit');box.hidden=!box.hidden;if(!box.hidden)box.querySelector('textarea').focus()}
      else if(b.hasAttribute('data-c-review-save')){const next={...CApp.cases().find(c=>c.id===active.id),reviewNote:document.querySelector('#cReviewNote').value.trim(),reviewAt:Date.now()};if(await saveDraft(active.id,'review',next))CApp.toast('复盘已保存');}
      else if(b.hasAttribute('data-c-review-discard')){
        patchDraft(active.id,{review:null,reviewBase:null,merged:false},true);
        const input=document.querySelector('#cReviewNote');
        input.value=active.reviewNote||'';
        input.parentNode.querySelector('[role="status"]')?.remove();
        markDraft();
        input.focus();
      }
      else if(b.hasAttribute('data-c-practice'))setPractice(true);
      else if(b.hasAttribute('data-c-practice-cancel'))setPractice(false);
      else{const text=document.querySelector('#cPracticeText').value.trim();if(!text){document.querySelector('#cPracticeText').focus();return}if(!window.CStudy?.savePractice('case:'+active.id,text)){document.querySelector('#cPracticeText').focus();return}setPractice(false);const own=document.createElement('section');own.className='c-my-comparison';own.innerHTML='<h3>我的分析</h3><p>'+esc(text)+'</p>';document.querySelector('.case-record').prepend(own);}
    });
    document.addEventListener('input',e=>{
      if(!active)return;
      if(e.target.id==='cPracticeText')window.CStudy?.setPracticeDraft('case:'+active.id,e.target.value);
      if(e.target.id==='cReviewNote'){
        const base=active.reviewNote||'';
        const dirty=e.target.value!==base;
        patchDraft(active.id,{review:dirty?e.target.value:null,reviewBase:dirty?base:null,
          merged:dirty&&drafts.get(active.id)?.merged});
        if(!dirty)e.target.parentNode.querySelector('[role="status"]')?.remove();
        markDraft();
      }
      if(e.target.closest('#resultEditor')){rememberFeedback();markDraft()}
    });
  }
  return {decorate,openEditor,cancelFeedback,saveFeedback,init,history,clearDrafts,handleKey,
    refreshDrafts,latestDraft,resumeDraft};
})();
