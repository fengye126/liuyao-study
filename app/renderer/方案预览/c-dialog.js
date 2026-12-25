window.CUI = (() => {
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function dialog(title,html,actions=[]){
    const el=document.createElement('dialog');el.className='c-dialog';el.innerHTML=`<form method="dialog"><header><h2>${esc(title)}</h2><button class="icon-btn" value="cancel" formnovalidate aria-label="关闭">×</button></header><div class="c-dialog-body">${html}</div><footer>${actions.map(a=>`<button type="submit" class="btn${a.primary?' btn-primary':''}" value="${esc(a.value)}" ${a.value==='cancel'?'formnovalidate':''}>${esc(a.label)}</button>`).join('')}</footer></form>`;
    el.setAttribute('aria-label',title);
    const origin=document.activeElement;
    document.body.append(el);
    const form=el.querySelector('form');
    const first=form.querySelector('input:not([type=hidden]):not(:disabled),textarea:not(:disabled),select:not(:disabled)');
    if(first)first.autofocus=true;
    el.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.key!=='Enter'||e.isComposing||e.keyCode===229)return;
      const field=e.target;
      const multiline=field.matches('textarea');
      if(multiline&&!(e.ctrlKey||e.metaKey))return;
      if(!multiline&&!field.matches('input:not([type=checkbox]):not([type=radio]):not([type=date])'))return;
      // 浏览器默认提交页头的关闭按钮。搜索框只选择已有匹配，确认框仍需明确点击。
      e.preventDefault();
      if(e.repeat)return;
      if(field.type==='search'){
        if(field.id==='cBookQuery')form.querySelector('#cBookResults [data-hit]')?.click();
        return;
      }
      const primary=form.querySelector('footer [type=submit].btn-primary');
      if(primary&&!primary.disabled)form.requestSubmit(primary);
    });
    el.addEventListener('click',e=>{if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close('cancel')}});
    const result=new Promise(resolve=>el.addEventListener('close',()=>{
      resolve({value:el.returnValue,form});
      setTimeout(()=>el.remove(),0);
      if(origin?.isConnected&&origin.getClientRects().length&&!document.querySelector('dialog[open]')){
        origin.focus({preventScroll:true});
      }
    },{once:true}));
    el.showModal();return {el,result};
  }
  async function confirm(title,text,label='确定'){const d=dialog(title,'<p>'+esc(text)+'</p>',[{value:'cancel',label:'取消'},{value:'confirm',label,primary:true}]);return (await d.result).value==='confirm'}
  return {esc,dialog,confirm};
})();
