// 业务层提供条目与动作。按键移动只更新选中项，不再执行检索或替换列表。
window.createCommandPalette=function({getItems,setShellInert,esc,toast,onClose}){
  const box=document.getElementById('cmdk'),input=document.getElementById('cmdkInput');
  const list=document.getElementById('cmdkList'),count=document.getElementById('cmdkCount');
  let items=[],index=-1,active=false,origin,rendered=null,composing=false;
  function select(next){
    if(!items.length||next===index)return;
    list.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false');
    index=(next+items.length)%items.length;
    const current=document.getElementById('cmdk-item-'+index);
    current.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',current.id);
    current.scrollIntoView({block:'nearest'});
  }
  function render(){
    const query=input.value.trim();
    if(!active||composing||rendered===query)return;
    rendered=query;
    items=getItems(query);
    index=-1;
    let group='',html='';
    items.forEach((item,i)=>{
      if(item.group!==group){
        group=item.group;
        html+='<div class="cmdk-group" role="presentation"><div class="cmdk-group-title">'+esc(group)+'</div></div>';
      }
      html+='<button type="button" tabindex="-1" class="cmdk-item" id="cmdk-item-'+i+'" role="option" data-idx="'+i+'" aria-selected="false">'+
        (item.icon?'<svg aria-hidden="true"><use href="#'+esc(item.icon)+'"/></svg>':'')+
        '<span class="ci-label"><b>'+esc(item.label)+'</b>'+(item.hint?' <span class="ci-hint">'+esc(item.hint)+'</span>':'')+'</span>'+
        (item.key?'<span class="ci-key">'+esc(item.key)+'</span>':'')+'</button>';
    });
    list.innerHTML=html||'<div class="cmdk-empty"><b>没有匹配项</b>试试卦例中的关键词、书名或页面名称。</div>';
    count.textContent=items.length+' 项';
    list.scrollTop=0;
    input.removeAttribute('aria-activedescendant');
    select(0);
  }
  function open(prefill=''){
    if(active||document.querySelector('dialog[open]'))return;
    origin=document.activeElement;
    active=true;
    setShellInert(true);
    box.classList.add('is-on');
    box.setAttribute('aria-hidden','false');
    document.documentElement.classList.add('cmdk-open');
    input.setAttribute('aria-expanded','true');
    input.value=prefill;
    render();
    input.focus({preventScroll:true});
    if(prefill)input.select();
  }
  function close(silent=false){
    if(!active)return;
    active=false;
    composing=false;
    rendered=null;
    input.blur();
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    document.documentElement.classList.remove('cmdk-open');
    box.classList.remove('is-on');
    setShellInert(false);
    if(!silent){
      const back=[origin,document.getElementById('paletteBtn'),document.getElementById('paletteBtn2')]
        .find(el=>el&&el!==document.body&&el.isConnected&&el.getClientRects().length);
      back?.focus({preventScroll:true});
    }
    box.setAttribute('aria-hidden','true');
    origin=null;
    items=[];
    input.value='';
    list.replaceChildren();
    onClose();
  }
  function run(i){
    const item=items[i];
    if(!item||composing)return;
    close();
    try{item.run()}catch(err){toast('命令执行失败：'+(err?.message||'未知错误'))}
  }
  function keydown(e){
    if(composing)return;
    switch(e.key){
      case 'ArrowDown':select(index+1);break;
      case 'ArrowUp':select(index-1);break;
      case 'Home':if(input.value&&!e.ctrlKey)return;select(0);break;
      case 'End':if(input.value&&!e.ctrlKey)return;select(items.length-1);break;
      case 'Escape':close();break;
      case 'Enter':if(!e.repeat)run(index);break;
      case 'Tab':input.focus();break;
      default:return;
    }
    e.preventDefault();
  }
  input.addEventListener('compositionstart',()=>{composing=true});
  input.addEventListener('compositionend',()=>{composing=false;render()});
  input.addEventListener('input',e=>{if(!e.isComposing)render()});
  list.addEventListener('mousedown',e=>e.preventDefault());
  list.addEventListener('click',e=>{
    const row=e.target.closest('[data-idx]');
    if(row)run(Number(row.dataset.idx));
  });
  document.getElementById('cmdkScrim').addEventListener('click',()=>close());
  return {open,close,keydown,isOpen:()=>active,toggle:()=>active?close():open()};
};
