(async () => {
  await Promise.resolve(window.__LIUYAO_DEPS);
  const $=s=>document.querySelector(s);
  CStorage.init(CApp);CStudy.init(CApp);CCases.init();CLessons.init(CApp);
  $('.almanac-card')?.setAttribute('aria-label','建除与宜忌');
  const lessonScene=()=>document.documentElement.classList.toggle('c-lesson-open',!$('#view-lesson').hidden);
  new MutationObserver(lessonScene).observe($('#view-lesson'),{attributes:true,attributeFilter:['hidden']});lessonScene();
  const lessonHeights=()=>{const view=$('#view-lesson');for(const [sel,name]of [['.lesson-bar','--c-lesson-title-h'],['.c-lesson-tools','--c-lesson-tools-h']]){const h=view.querySelector(sel)?.getBoundingClientRect().height;if(h)view.style.setProperty(name,h+'px')}};
  const lessonSize=new ResizeObserver(lessonHeights);lessonSize.observe($('#view-lesson'));
  new MutationObserver(()=>{const tools=$('.c-lesson-tools');if(tools)lessonSize.observe(tools);lessonHeights()}).observe($('#view-lesson'),{childList:true,subtree:true});
  // Every saved case and current plate shares the same optical alignment.
  let frame=0;
  function align(){
    for(const table of document.querySelectorAll('.plate6')){
      if(!table.getBoundingClientRect().width)continue;
      const titles=table.querySelectorAll('.plate6-head>.p6-col');
      for(const [i,selector] of [[0,'.p6-ben .p6-yao'],[1,'.p6-bian .p6-yao']]){
        const title=titles[i]?.querySelector('b'),line=table.querySelector(selector);if(!title||!line)continue;
        const cell=titles[i].getBoundingClientRect(),r=line.getBoundingClientRect();title.style.setProperty('--name-x',(r.left+r.width/2-cell.left)+'px');
      }
      for(const row of table.querySelectorAll('.plate6-row')){row.tabIndex=0;row.setAttribute('aria-label',row.textContent.trim().replace(/\s+/g,' '));}
    }
  }
  const soon=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(align)};
  new MutationObserver(soon).observe($('#caseDetail'),{childList:true,subtree:true});new MutationObserver(soon).observe($('#plateTableRows'),{childList:true});new ResizeObserver(soon).observe($('.main'));soon();
  function focusRow(row){
    const table=row.closest('.plate6'),on=!row.classList.contains('c-focused-row');table.querySelectorAll('.c-focused-row').forEach(e=>e.classList.remove('c-focused-row'));
    table.querySelector('.c-row-inspector')?.remove();if(!on)return;
    row.classList.add('c-focused-row');const inspector=document.createElement('div');inspector.className='c-row-inspector';inspector.setAttribute('role','status');
    for(const sel of ['.p6-beast','.p6-ben','.p6-movecol','.p6-bian']){const src=row.querySelector(sel);if(!src)continue;const s=document.createElement('span');s.textContent=src.innerText.replace(/\s+/g,' ').trim();inspector.append(s)}table.append(inspector);
  }
  function openImageDetail(){
    const source=$('#lessonImg'),title=$('#lessonTitle')?.textContent||'课程配图';
    if(!source?.src)return;
    const d=CUI.dialog('配图','<div class="c-image-controls" role="toolbar" aria-label="配图大小"><button type="button" data-zoom="out" aria-label="缩小">−</button><button type="button" data-zoom="reset">100%</button><button type="button" data-zoom="in" aria-label="放大">＋</button></div><div class="c-image-viewport" tabindex="0" aria-label="配图，可滚轮缩放或拖动查看"><img class="c-image-detail" src="'+CUI.esc(source.src)+'" alt="'+CUI.esc(title)+'"></div>');
    d.el.classList.add('c-image-dialog');
    const viewport=d.el.querySelector('.c-image-viewport'),img=d.el.querySelector('.c-image-detail'),readout=d.el.querySelector('[data-zoom="reset"]');
    let scale=1,base=0,drag=null,pinch=null;const pointers=new Map();
    function setScale(next){
      const old=scale;scale=Math.max(1,Math.min(5,Math.round(next*20)/20));
      if(!base)base=Math.min(img.naturalWidth||900,Math.max(240,viewport.clientWidth-10));
      const cx=viewport.scrollLeft+viewport.clientWidth/2,cy=viewport.scrollTop+viewport.clientHeight/2;
      img.style.width=(base*scale)+'px';img.style.maxWidth='none';
      readout.textContent=Math.round(scale*100)+'%';
      requestAnimationFrame(()=>{viewport.scrollLeft=cx*scale/old-viewport.clientWidth/2;viewport.scrollTop=cy*scale/old-viewport.clientHeight/2});
    }
    img.addEventListener('load',()=>setScale(1),{once:true});if(img.complete)setScale(1);
    d.el.querySelector('.c-image-controls').addEventListener('click',e=>{const b=e.target.closest('[data-zoom]');if(!b)return;setScale(b.dataset.zoom==='in'?scale+.5:b.dataset.zoom==='out'?scale-.5:1)});
    viewport.addEventListener('wheel',e=>{e.preventDefault();setScale(scale+(e.deltaY<0?.25:-.25))},{passive:false});
    viewport.addEventListener('pointerdown',e=>{viewport.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};if(pointers.size===2){const p=[...pointers.values()];pinch={distance:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),scale};}});
    viewport.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2&&pinch){const p=[...pointers.values()];setScale(pinch.scale*Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)/Math.max(1,pinch.distance));}else if(drag){viewport.scrollLeft=drag.left-(e.clientX-drag.x);viewport.scrollTop=drag.top-(e.clientY-drag.y)}});
    const end=e=>{pointers.delete(e.pointerId);drag=null;if(pointers.size<2)pinch=null};viewport.addEventListener('pointerup',end);viewport.addEventListener('pointercancel',end);
    viewport.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){e.preventDefault();setScale(scale+.25)}else if(e.key==='-'){e.preventDefault();setScale(scale-.25)}else if(e.key==='0'){e.preventDefault();setScale(1)}});
  }
  document.addEventListener('click',e=>{const row=e.target.closest('.plate6-row');if(row)focusRow(row);if(e.target.closest('#lessonImg'))openImageDetail();});
  document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.plate6-row')){e.preventDefault();focusRow(e.target)}});
  // The desktop updater is available in packaged builds; keep its settings card.
  document.documentElement.dataset.cProductReady='true';
})().catch(e=>{document.documentElement.dataset.jsError=e.message;console.error('C product',e)});
