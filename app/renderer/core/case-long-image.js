
(function(){
  var W=1080, PAD=72, FOOT='六爻书房 · 本地排盘';
  function css(name,fallback){
    var v=getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v||fallback;
  }
  function wrap(ctx,text,max,font,size){
    ctx.font=font;
    var width=0;
    var out=[],line='';
    for(const ch of text){
      if(ch==='\n'){if(line.trim())out.push(line.trim());line='';width=0;continue;}
      const advance=ctx.measureText(ch).width;
      if(line && width+advance>max){out.push(line.trim());line='';width=0;}
      line+=ch;width+=advance;
    }
    if(line) out.push(line);
    return out;
  }
  function txt(el,sel){ var n=el&&el.querySelector(sel); return n?String(n.textContent||'').trim():''; }
  function drawYao(g,x,y,w,yin,move,color){
    var h=7;
    if(!yin){ g.fillRect(x,y-h/2,w,h); }
    else { var seg=(w-26)/2; g.fillRect(x,y-h/2,seg,h); g.fillRect(x+w-seg,y-h/2,seg,h); }
  }
  function drawPlate(g,src,y0){
    var rows=src.querySelectorAll('.plate6-row');
    if(!rows.length) return y0;
    var ink='#1F1E1B', ink2='#5B564B', seal='#A63A2E', line='rgba(90,70,40,.18)';
    g.textBaseline='middle';
    var y=y0+18, centers=[];
    for(var i=0;i<rows.length;i++){
      centers.push(y);
      var r=rows[i], ben=r.querySelector('.p6-ben'), bian=r.querySelector('.p6-bian');
      var beast=txt(r,'.p6-beast');
      var kin=txt(ben,'.p6-kin'), gz=txt(ben,'.p6-gz'), wx=txt(ben,'.p6-wx');
      var yao=ben?ben.querySelector('.p6-yao'):null;
      var moving=!!(yao&&yao.classList.contains('is-move'));
      var yin=!!(yao&&yao.classList.contains('is-yin'));
      var marks=[]; if(ben) ben.querySelectorAll('.p6-mark em:not(.p6-move-sym):not(.p6-move)').forEach(function(e){ marks.push(String(e.textContent||'').trim()); });
      var fu=txt(ben,'.p6-sub') || txt(r,'.p6-fu-col.is-missing .p6-fu-txt');
      var col=moving?seal:ink;
      g.fillStyle=ink2; g.font='400 20px "Songti SC",serif'; g.fillText(beast,72,y);
      g.fillStyle=ink; g.font='500 24px "Songti SC",serif';
      g.fillText(kin,146,y); g.fillText(gz,226,y); g.fillText(wx,306,y);
      g.fillStyle=col; drawYao(g,380,y,165,yin,moving,col);
      g.fillStyle=seal; g.font='400 18px sans-serif';
      if(marks.length) g.fillText(marks.join(' '),608,y,72);
      if(moving){ g.fillStyle=seal; g.fillText(yin?'×→':'○→',558,y); }
      if(fu){ g.fillStyle=ink2; g.font='400 17px "Songti SC",serif'; g.fillText(fu,146,y+26,270); }
      var bYao=bian?bian.querySelector('.p6-yao'):null;
      if(bYao){
        var bYin=bYao.classList.contains('is-yin');
        var bkin=txt(bian,'.p6-kin'), bgz=txt(bian,'.p6-gz'), bwx=txt(bian,'.p6-wx');
        g.fillStyle=ink2; g.font='400 18px "Songti SC",serif';
        g.fillText(bkin,690,y); g.fillText(bgz,740,y); g.fillText(bwx,790,y);
        g.fillStyle=ink; drawYao(g,830,y,120,bYin,false,ink);
        var bm=[]; bian.querySelectorAll('.p6-mark em').forEach(function(e){ bm.push(String(e.textContent||'').trim()); });
        if(bm.length){ g.fillStyle=ink2; g.font='400 18px sans-serif'; g.fillText(bm.join(' '),958,y); }
      } else if(i===0){
        g.fillStyle=ink2; g.font='400 18px "Songti SC",serif'; g.fillText('静卦 · 无变出',820,y);
      }
      y+=fu?84:62;
    }
    drawAnnotations(g,src,rows,centers);
    g.strokeStyle=line; g.lineWidth=1;
    g.beginPath(); g.moveTo(72,y-20); g.lineTo(1008,y-20); g.stroke();
    return y;
  }
  // 将详情页可见的标注按各爻的实际行中心映射到纸面，跳过工具栏和操作手柄。
  function drawAnnotations(g,src,rows,centers){
    const svg=src.querySelector('.mini-plate .pdraw-svg');
    if(!svg || !svg.getClientRects().length)return;
    const rect=svg.getBoundingClientRect(), view=svg.viewBox.baseVal;
    if(!rect.height || !view.width || centers.length<2)return;
    const sourceY=Array.from(rows,r=>{
      const b=r.getBoundingClientRect();
      return (b.top+b.height/2-rect.top)*view.height/rect.height;
    });
    const point=(x,y)=>{
      let k=1;
      while(k<sourceY.length-1 && y>sourceY[k])k++;
      const t=(y-sourceY[k-1])/Math.max(1,sourceY[k]-sourceY[k-1]);
      const outY=centers[k-1]+t*(centers[k]-centers[k-1]);
      return [PAD+x*(W-2*PAD)/view.width,Math.max(centers[0]-28,Math.min(centers.at(-1)+28,outY))];
    };
    g.save();g.lineWidth=3.5;g.lineJoin=g.lineCap='round';g.globalAlpha=.86;
    for(const el of svg.querySelectorAll('.pdraw-layer line,.pdraw-layer polyline')){
      const pts=el.points?Array.from(el.points,p=>point(p.x,p.y)):
        [point(el.x1.baseVal.value,el.y1.baseVal.value),point(el.x2.baseVal.value,el.y2.baseVal.value)];
      if(pts.length<2)continue;
      g.strokeStyle=g.fillStyle=el.getAttribute('stroke')||'#B23327';
      g.setLineDash(el.hasAttribute('stroke-dasharray')?[8,6]:[]);
      g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.stroke();
      if(el.hasAttribute('marker-end')){
        const [x,y]=pts[1],angle=Math.atan2(y-pts[0][1],x-pts[0][0]);
        g.beginPath();g.moveTo(x,y);
        for(const d of [-.45,.45])g.lineTo(x-17*Math.cos(angle+d),y-17*Math.sin(angle+d));
        g.closePath();g.fill();
      }
    }
    g.restore();
  }
  function draw(src){
    /* Export as a legible paper document in either screen theme. */
    var paper='#FFFDFA', ink='#2E2C2A', ink2='#5B564B', line='rgba(90,70,40,.18)';
    var hexEls=Array.prototype.slice.call(src.querySelectorAll('.c-hex-name')).map(function(el){return String(el.textContent||'').trim();}).filter(Boolean);
    var title=hexEls.length?(hexEls.length>1?hexEls[0]+' 之 '+hexEls[1]:hexEls[0]):((src.querySelector('.detail-title,h1,h2')||{}).textContent||'卦例');
    var BLOCK=/^(DIV|P|H1|H2|H3|H4|H5|H6|LI|UL|OL|SECTION|ARTICLE|HEADER|FOOTER|TABLE|TR|TD|TH|BLOCKQUOTE)$/;
    var SKIP=/^(BUTTON|SVG|SCRIPT|STYLE|INPUT|TEXTAREA|SELECT|LABEL)$/;
    function linearize(node){
      var out='';
      for(var i=0;i<node.childNodes.length;i++){
        var n=node.childNodes[i];
        if(n.nodeType===3){ out+=n.nodeValue; continue; }
        if(n.nodeType!==1) continue;
        if(n.hidden || n.getAttribute('aria-hidden')==='true') continue;
        try { var cs=getComputedStyle(n); if(cs.display==='none'||cs.visibility==='hidden') continue; } catch(e) {}
        if(SKIP.test(n.tagName) || n.matches('.case-pillars-row,.pdraw-toolbar,.pdraw-svg,.plate6-head')) continue;
        if(n.className && String(n.className).indexOf('fe-save-img')>=0) continue;
        if(n.classList && (n.classList.contains('plate6-row')||n.classList.contains('p6-ben')||n.classList.contains('p6-bian'))) continue;
        if(n.classList && n.classList.contains('ph6-pillars')) {
          out+='\n'+Array.prototype.slice.call(n.children).map(function(x){return String(x.textContent||'').trim().replace(/\s+/g,' ');}).join('    ')+'\n';
          continue;
        }
        if(n.classList && n.classList.contains('star-c')) { out+='  ·  '+linearize(n)+'  '; continue; }
        var block=BLOCK.test(n.tagName);
        out+=(block?'\n':'')+linearize(n)+(block?'\n':'');
      }
      return out;
    }
    var body=linearize(src).replace(/[\t\r\u00a0]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{2,}/g,'\n').trim();
    var probe=document.createElement('canvas').getContext('2d');
    var titleFont='600 46px "Songti SC",serif', bodyFont='400 24px "Songti SC",serif';
    var lines=wrap(probe,body,W-PAD*2,bodyFont,24);
    var nr=src.querySelectorAll('.plate6-row').length;
    var fuRows=Array.prototype.slice.call(src.querySelectorAll('.plate6-row')).filter(function(r){return !!(txt(r,'.p6-sub')||txt(r,'.p6-fu-col.is-missing .p6-fu-txt'));}).length;
    var plateH=nr? nr*62+fuRows*22+58 : 0;
    var H=PAD+70+28+plateH+lines.length*40+PAD+44;
    var c=document.createElement('canvas'); c.width=W; c.height=H;
    var g=c.getContext('2d');
    g.fillStyle=paper; g.fillRect(0,0,W,H);
    g.fillStyle=ink; g.font=titleFont; g.textBaseline='top';
    g.fillText(String(title).trim().slice(0,30), PAD, PAD,W-2*PAD);
    g.strokeStyle=line; g.lineWidth=2;
    g.beginPath(); g.moveTo(PAD,PAD+66); g.lineTo(W-PAD,PAD+66); g.stroke();
    var y=PAD+96;
    if(nr){ y=drawPlate(g,src,y)+18; }
    g.textBaseline='top'; g.fillStyle=ink2; g.font=bodyFont;
    lines.forEach(function(l){ g.fillText(l,PAD,y); y+=40; });
    g.fillStyle=ink2; g.font='400 20px sans-serif';
    g.fillText(FOOT, PAD, H-PAD+8);
    return c;
  }
  window.FELongImage=function(node){
    var src=node||document.querySelector('#caseDetail')||document.querySelector('.case-card');
    if(!src) return null;
    return draw(src);
  };
  /* 详情页出现「存长图」按钮 */
  function ensureBtn(){
    var host=document.getElementById('caseDetail');
    if(!host||host.hidden||host.querySelector('.fe-save-img')) return;
    var b=document.createElement('button');
    b.className='btn btn-sm fe-save-img'; b.type='button'; b.textContent='存长图';
    b.style.cssText='margin:12px 0 0 8px';
    b.addEventListener('click',function(){
      var c=window.FELongImage(host); if(!c) return;
      c.toBlob(function(blob){
        var a=document.createElement('a');
        a.href=URL.createObjectURL(blob);
        a.download='卦例-'+new Date().toISOString().slice(0,10)+'.png';
        a.click(); setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
      },'image/png');
    });
    host.appendChild(b);
  }
  function boot(){
    var host=document.getElementById('caseDetail');
    if(host&&window.MutationObserver){
      new MutationObserver(ensureBtn).observe(host,{attributes:true,childList:true,subtree:true});
    }
    ensureBtn();
  }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',boot); } else { boot(); }
})();
