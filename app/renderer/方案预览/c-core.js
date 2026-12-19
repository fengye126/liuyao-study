/* C preview: calendar, five-ring interaction and faithful book chart layout. */
window.CCore = (() => {
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const terms=['立春','雨水','惊蛰','春分','清明','谷雨','立夏','小满','芒种','夏至','小暑','大暑','立秋','处暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至','小寒','大寒'];
  const branches='子丑寅卯辰巳午未申酉戌亥'.split('');
  let calKey='',calValue;
  function calendar(engine,date){
    engine=engine||window.LiuYaoNS||window.LiuYao;
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date);
    const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    const key=[v.year,v.month,v.day,v.hour,v.minute,v.second].join('-');
    if(key===calKey)return calValue;
    const s=engine.Solar.fromYmdHms(+v.year,+v.month,+v.day,+v.hour,+v.minute,+v.second),l=s.getLunar();
    const prev=l.getPrevJieQi(false),next=l.getNextJieQi(false),ns=next.getSolar();
    const nextStamp=Date.UTC(ns.getYear(),ns.getMonth()-1,ns.getDay(),ns.getHour()-8,ns.getMinute(),ns.getSecond());
    calKey=key;calValue={current:prev.getName(),next:next.getName(),nextTime:ns.toYmdHms(),nextStamp,
      solar:s.toYmd(),lunar:l.toString(),year:l.getYearInGanZhiExact(),month:l.getMonthInGanZhiExact(),day:l.getDayInGanZhiExact(),hour:l.getTimeInGanZhi(),second:+v.second,hourNumber:+v.hour,minute:+v.minute};
    return calValue;
  }
  function readout(engine,almanac){
    try{
      const c=calendar(engine,new Date()),star=almanac?.valueOf(c.month.slice(-1),c.day.slice(-1));
      const put=(id,text)=>{const e=document.getElementById(id);if(e&&e.textContent!==text)e.textContent=text};
      put('wrJieqi',c.current);put('wrDate',`${c.solar}\n${c.year}年 ${c.month}月\n${c.day}日`);
      put('wrShichen',`${c.hour}时`);put('wrStar',`建除 · ${star||'—'}`);
      const left=Math.max(0,Math.floor((c.nextStamp-Date.now())/1000));
      put('cNextTerm',`${c.next} · ${Math.floor(left/86400)}天 ${String(Math.floor(left%86400/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`);
      put('cWheelNext',`${c.next} · ${Math.floor(left/86400)}天 ${String(Math.floor(left%86400/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}`);
      put('cClock',`${String(c.hourNumber).padStart(2,'0')}:${String(c.minute).padStart(2,'0')}`);
      const ac=document.getElementById('acTitle');if(ac)ac.textContent=`今日值神 · ${star||'—'}`;
      if(star&&almanac?.star[star]){const info=almanac.star[star];put('acDao',info.tao);put('acMeaning',info.meaning);put('acYi',info.yi.join(' · '));put('acJi',info.ji.join(' · '));}
      window.CCalendarSnapshot=c;
    }catch(e){console.warn('calendar',e.message)}
  }
  function renderWheel(svg,almanac){
    if(!svg)return;
    let ticks='';for(let i=0;i<360;i++)ticks+=`<line x1="260" y1="${i%30===0?10:i%5===0?15:20}" x2="260" y2="25" transform="rotate(${i} 260 260)" class="w-tk${i%5===0?' w-tk5':''}"/>`;
    const gz=Array.from({length:60},(_,i)=>'甲乙丙丁戊己庚辛壬癸'[i%10]+branches[i%12]);
    const ring=(id,labels,r,period,reverse)=>`<g id="${id}" class="c-ring" style="--period:${period}s;--direction:${reverse?'reverse':'normal'};--sign:${reverse?-1:1}">${labels.map((s,i)=>`<g transform="rotate(${i*360/labels.length} 260 260)"><text x="260" y="${260-r}" text-anchor="middle" class="c-ring-text">${esc(s)}</text></g>`).join('')}</g>`;
    svg.innerHTML=`<circle cx="260" cy="260" r="252" class="c-wheel-disc"/><g id="ring-ticks" class="c-ring" style="--period:145s;--direction:normal">${ticks}</g>`+
      ring('ring-jz',gz,215,180,true)+ring('ring-jq',terms,177,150,false)+ring('ring-branch',branches,140,125,true)+ring('ring-zhi',almanac?.order||[],108,110,false)+
      [234,195,158,122,88].map(r=>`<circle cx="260" cy="260" r="${r}" class="w-ring-line"/>`).join('')+'<circle cx="260" cy="260" r="84" class="w-center"/>';
  }
  function moveWheel(angle){document.querySelector('#wheelSvg')?.style.setProperty('--drag',angle+'deg');const wrap=document.querySelector('#wheelWrap'),v=String(Math.round((angle%360+360)%360));wrap?.setAttribute('aria-valuenow',v);wrap?.setAttribute('aria-valuetext',v+'度；中心为实时历法');}
  function bindWheel(wrap,apply){
    if(!wrap)return;let active=false,start=0,base=0,last=0,lastTime=0,velocity=0,raf=0,angle=0;
    const position=e=>{const r=wrap.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI};
    const move=()=>{apply(angle);raf=0};
    wrap.addEventListener('pointerdown',e=>{if(e.button&&e.pointerType==='mouse')return;active=true;start=last=position(e);base=angle;lastTime=performance.now();velocity=0;cancelAnimationFrame(raf);wrap.setPointerCapture(e.pointerId);wrap.classList.add('is-drag');e.preventDefault()});
    wrap.addEventListener('pointermove',e=>{if(!active)return;const a=position(e),delta=((a-last+540)%360)-180,now=performance.now();angle+=delta;velocity=delta/Math.max(8,now-lastTime);last=a;lastTime=now;if(!raf)raf=requestAnimationFrame(move)});
    const release=()=>{if(!active)return;active=false;wrap.classList.remove('is-drag');cancelAnimationFrame(raf);let t=performance.now();const tick=now=>{const dt=Math.min(32,now-t);t=now;angle+=velocity*dt;velocity*=Math.pow(.92,dt/16.7);apply(angle);if(Math.abs(velocity)>.004)raf=requestAnimationFrame(tick);else raf=0};raf=requestAnimationFrame(tick)};
    wrap.addEventListener('pointerup',release);wrap.addEventListener('pointercancel',release);
    wrap.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-15:15;apply(angle)}});
    wrap.setAttribute('aria-label','五环历法罗盘，可拖动旋转；中心显示北京时间当前历法');
    wrap.setAttribute('aria-valuemin','0');wrap.setAttribute('aria-valuemax','359');
  }
  const beast=/^(螣蛇|腾蛇|白虎|勾陈|勾陳|朱雀|青龙|青龍|玄武)/;
  /* 64 卦八卦宫全图：PDF 文字层把四列卦表压成一行行，改用纳甲引擎重建 */
  const PALACE_ORDER=['乾','坎','艮','震','巽','离','坤','兑'];
  const PALACE_NAMES={
    乾:['乾为天','天风姤','天山遁','天地否','风地观','山地剥','火地晋','火天大有'],
    坎:['坎为水','水泽节','水雷屯','水火既济','泽火革','雷火丰','地火明夷','地水师'],
    艮:['艮为山','山火贲','山天大畜','山泽损','火泽睽','天泽履','风泽中孚','风山渐'],
    震:['震为雷','雷地豫','雷水解','雷风恒','地风升','水风井','泽风大过','泽雷随'],
    巽:['巽为风','风天小畜','风火家人','风雷益','天雷无妄','火雷噬嗑','山雷颐','山风蛊'],
    离:['离为火','火山旅','火风鼎','火水未济','山水蒙','风水涣','天水讼','天火同人'],
    坤:['坤为地','地雷复','地泽临','地天泰','雷天大壮','泽天夬','水天需','水地比'],
    兑:['兑为泽','泽水困','泽地萃','泽山咸','水山蹇','地山谦','雷山小过','雷泽归妹']
  };
  const PALACE_ELEMENT={乾:'金',坎:'水',艮:'土',震:'木',巽:'木',离:'火',坤:'土',兑:'金'};
  const TRI_BITS={'乾':'111','兑':'110','离':'101','震':'100','巽':'011','坎':'010','艮':'001','坤':'000'};
  const CHAR_TRI={'天':'乾','泽':'兑','火':'离','雷':'震','风':'巽','水':'坎','山':'艮','地':'坤'};
  const palaceCache={};
  function bitsOfName(name){
    let up,low;
    if(name.indexOf('为')>=0){up=low=name.charAt(0);}
    else{up=CHAR_TRI[name.charAt(0)];low=CHAR_TRI[name.charAt(1)];}
    const u=TRI_BITS[up],l=TRI_BITS[low];
    return u&&l?l+u:'';
  }
  function palaceHex(name,nameMap,engine){
    const bits=(nameMap&&nameMap[name])||bitsOfName(name);
    if(!bits||bits.length!==6)return null;
    if(palaceCache[name])return palaceCache[name];
    const lines=bits.split('').map(b=>b==='1'?'young_yang':'young_yin');
    let data;
    try{data=engine.getNaJiaData({lines},new Date(),'甲');}catch(e){return null;}
    if(!data||data.length!==6)return null;
    palaceCache[name]={name:name,rows:data.slice().reverse().map((r,i)=>({
      rel:String(r.liuQin||'')+(r.branch||'')+(r.fiveElement||''),
      mark:r.shiYing||'',
      yin:lines[5-i]==='young_yin'
    }))};
    return palaceCache[name];
  }
  function palaceBands(nameMap){
    const engine=typeof window!=='undefined'&&(window.LiuYaoNS||window.LiuYao);
    if(!engine||!engine.getNaJiaData)return [];
    const out=[];
    PALACE_ORDER.forEach(palace=>{
      const names=PALACE_NAMES[palace];
      for(let i=0;i<names.length;i+=4){
        const hexes=names.slice(i,i+4).map(n=>palaceHex(n,nameMap,engine)).filter(Boolean);
        if(hexes.length===4)out.push({palace:palace,element:PALACE_ELEMENT[palace],title:i===0,hexes:hexes});
      }
    });
    return out;
  }
  function palaceRange(lines){
    for(let i=0;i<lines.length;i++){
      if(lines[i].replace(/\s+/g,'')!=='八卦宫全图')continue;
      let j=i+1;while(j<lines.length&&!lines[j].trim())j++;
      if(j>=lines.length||!/^[乾坎艮震巽离坤兑]宫八卦/.test(lines[j].trim()))continue;
      let end=j;
      while(end<lines.length){
        const s=lines[end].trim();
        if(!s){end++;continue;}
        if(/^[乾坎艮震巽离坤兑]宫八卦/.test(s)){end++;continue;}
        if(s.length<=200&&!/[，。；：、？！,.;:?!]/.test(s)&&
          (/[▅━─—]/.test(s)||/^(父母|兄弟|子孙|子孫|妻财|妻財|官鬼)/.test(s)||/^[一-鿿\s]+$/.test(s))){end++;continue;}
        break;
      }
      const found=new Set();
      for(let k=i;k<end;k++){const t=lines[k].trim();if(/^[乾坎艮震巽离坤兑]宫八卦$/.test(t))found.add(t);}
      if(found.size>=8)return {start:i,end:end};
    }
    return null;
  }
  const yao=/[▅━─—]+(?:[ \u3000]+[▅━─—]+)?/g;
  const YAO_DATA=/(父母|兄弟|子孙|子孫|妻财|妻財|官鬼)[甲乙丙丁戊己庚辛壬癸]?[子丑寅卯辰巳午未申酉戌亥][金木水火土]/g;
  const MOVING=/[○〇×xX]/;
  /* 一行卦表：爻线、六亲纳甲、世应、动爻；六神可有可无（有的书 OCR 丢了六神列） */
  function splitRow(raw){
    const shapes=[...raw.matchAll(yao)];
    const clean=raw.replace(/\s+/g,'');
    const data=[...clean.matchAll(YAO_DATA)].map(m=>m[0]);
    if(!data.length)return null;
    const moving=MOVING.test(raw);
    /* 动爻行 OCR 常把爻线丢掉，只剩 ○ / ×：仍当卦表行，阴阳由 ○（老阳）/×（老阴）推 */
    if(!shapes.length&&!moving)return null;
    /* 一行里挤了 3 组以上卦画（4 宫并排的那种压平表）不按单行卦表处理，交给正文 */
    if(shapes.length>2)return null;
    const yang=i=>shapes[i]?!/\s/.test(shapes[i][0]):!/[×xX]/.test(raw);
    let ben=data[0]||'',bian='';
    if(shapes.length>1||(data.length>1&&moving))bian=data.at(-1)||'';
    let fu='';
    if(data.length>(shapes.length||1)){fu=data[0];ben=data[1]||ben;}
    const boundary=shapes[1]?.index??raw.length;
    return {ben,bian,fu,yin:!yang(0),byin:shapes[1]?/\s/.test(shapes[1][0]):false,
      moving,noShape:!shapes.length,
      mark:raw.slice(0,boundary).match(/[世应應]/)?.[0]||'',bmark:raw.slice(boundary).match(/[世应應]/)?.[0]||'',raw};
  }
  function parseRow(raw){
    const name=String(raw||'').trim().match(beast)?.[0];
    if(!name)return null;
    const r=splitRow(raw);
    return r?Object.assign({beast:name},r):null;
  }
  /* 无六神的卦表行：六亲纳甲打头（728 页实战书、增删卜易的部分表格） */
  function parseRowNoBeast(raw){
    const t=String(raw||'').trim();
    if(!t||t.length>44||beast.test(t))return null;
    const r=splitRow(t);
    return r?Object.assign({beast:''},r):null;
  }
  /* OCR 卦表归一化：728 页（\ 阳 / \\ 阴）与增删卜易（、 阳 / 、、 阴，塍蛇→腾蛇） */
  /* 记号式卦表行 → 统一写成「六神 ▅▅▅▅▅ 六亲干支 世应 [○→ ▅▅▅▅▅ 变六亲]」。
     只处理用 、 \\ ■ 工 二 这类非 ▅ 记号的行，已经规整的行不碰。 */
  const MARKER=/、{1,2}|\\{1,2}|■{1,2}|[工二]{1,2}/;
  function canonMarkerRow(line){
    const t=String(line||'').trim();
    if(!t||t.length>64)return '';
    if(!MARKER.test(t))return '';
    if(/[▅━─—]/.test(t))return '';
    const bm=t.match(beast);
    if(!bm)return '';
    const rest=t.slice(bm[0].length);
    const groups=[...rest.matchAll(YAO_DATA)].map(m=>m[0]);
    if(!groups.length)return '';
    const mk=rest.match(MARKER)[0];
    const yin=mk.length>=2||/^[工二]/.test(mk)||mk==='■';
    const moving=/[○〇×xX]/.test(rest);
    const mark=(rest.match(/[世应應]/)||[''])[0];
    const shape=yin?'▅▅ ▅▅':'▅▅▅▅▅';
    const flip=yin?'▅▅▅▅▅':'▅▅ ▅▅';
    let ben=groups[0], bian='';
    if(groups.length>1){
      if(moving){bian=groups[groups.length-1];}
      else{ben=groups[groups.length-1];} /* 两组又没有动爻：前一组是伏神 */
    }
    return bm[0]+' '+shape+(moving?' ○':'')+' '+ben+(mark?' '+mark:'')+(bian?' ○→ '+flip+' '+bian:'');
  }
  function normalizeOcrText(text){
    const raw=String(text||'').replace(/\r/g,'').split('\n').map(l=>l.replace(/塍蛇/g,'腾蛇').trim());
    const out=[];let pendingBeast='';
    const BEAST=/^(青龙|朱雀|勾陈|腾蛇|白虎|玄武)$/;
    const ROW=/^(父母|兄弟|子孙|子孫|妻财|妻財|官鬼)([甲乙丙丁戊己庚辛壬癸]?[子丑寅卯辰巳午未申酉戌亥][金木水火土])?(\\{1,2}|、{1,2})([^\n]{0,8})$/;
    const INLINE=/^(青龙|朱雀|勾陈|腾蛇|白虎|玄武)\s*(父母|兄弟|子孙|子孫|妻财|妻財|官鬼)\s*([甲乙丙丁戊己庚辛壬癸]?[子丑寅卯辰巳午未申酉戌亥][金木水火土])\s*(\\{1,2}|、{1,2})\s*([世应應])?/;
    for(let i=0;i<raw.length;i++){
      const line=raw[i];
      if(!line){out.push('');continue;}
      if(BEAST.test(line)){pendingBeast=line;continue;}
      const inl=line.match(INLINE);
      if(inl){
        const yin=inl[4].length>=2, shape=yin?'▅▅ ▅▅':'▅▅▅▅▅';
        const moving=/[○〇×xX]/.test(line)?' ○':'';
        out.push(inl[1]+' '+inl[2]+inl[3]+' '+shape+moving+(inl[5]?' '+inl[5]:''));
        pendingBeast='';
        continue;
      }
      /* 增删卜易这类 `、`/`、、`/`■` 记号的卦表行：六神打头、六亲纳甲、可能带伏神或变卦 */
      const canon=canonMarkerRow(line);
      if(canon){out.push(canon);pendingBeast='';continue;}
      const m=line.match(ROW);
      if(m){
        let mark='',moving='';
        const rest=(m[4]||'').trim();
        if(rest&&/^[世应應]/.test(rest))mark=rest[0];
        else if(!rest&&/^[世应應]$/.test(raw[i+1]||'')){mark=raw[i+1][0];i++;}
        const nxt=(raw[i+1]||'').trim();
        if(/[○〇×xX]\s*→?/.test(nxt)){moving=' ○';i++;}
        const yin=m[3].length>=2, shape=yin?'▅▅ ▅▅':'▅▅▅▅▅';
        out.push((pendingBeast?pendingBeast+' ':'')+m[1]+(m[2]||'')+' '+shape+(moving?moving:'')+(mark?' '+mark:''));
        pendingBeast='';
        continue;
      }
      if(pendingBeast){out.push(pendingBeast);pendingBeast='';}
      out.push(line);
    }
    if(pendingBeast)out.push(pendingBeast);
    return out.join('\n');
  }
  function blocks(text,nameMap={}){
    text=normalizeOcrText(text);
    const original=String(text||'').replace(/\r/g,'').split('\n'),lines=[];
    for(let i=0;i<original.length;i++){
      let line=original[i];
      if(beast.test(line.trim())&&line.trim().length<12){
        for(let j=0;j<5&&i+1<original.length;j++){
          const n=original[i+1].trim();
          if(beast.test(n)||n.length>60||(!n&&!original[i+2]?.match(yao)))break;
          if(n&& !/^[▅━─—○〇×→\s父母兄弟子孙孫妻财財官鬼甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥金木水火土世应應伏神]+$/.test(n))break;
          line+=' '+n;i++;
        }
      }
      lines.push(line);
    }
    const out=[],plain=[];
    const flush=()=>{if(plain.length){out.push({text:plain.join('\n')});plain.length=0}};
    /* 版面重排后「64 卦八卦宫全图」的标题与宫名可能被并掉：用「前文提到全图 + 后面一大段多列卦画」兜底识别 */
    function figureRange(ls){
      for(let i=0;i<ls.length;i++){
        if(ls[i].replace(/\s+/g,'').indexOf('八卦宫全图')<0)continue;
        let j=i+1,cnt=0;
        while(j<ls.length&&cnt<140){
          const s=ls[j].trim();
          if(!s){j++;continue;}
          const groups=(s.match(/(父母|兄弟|子孙|子孫|妻财|妻財|官鬼)[甲乙丙丁戊己庚辛壬癸]?[子丑寅卯辰巳午未申酉戌亥][金木水火土]/g)||[]).length;
          if(groups>=2&&/[▅━─—]/.test(s)){cnt++;j++;continue;}
          if(s.length<=30&&!/[。，；：！？]/.test(s)){j++;continue;}
          break;
        }
        if(cnt>=20)return {start:i+1,end:j};
      }
      return null;
    }
    const pRange=palaceRange(lines),pBands=palaceBands(nameMap);
    const fRange=(!pRange||!pBands.length)?figureRange(lines):null;
    for(let i=0;i<lines.length;i++){
      if(pRange&&pBands.length&&i===pRange.start){
        flush();
        pBands.forEach(b=>out.push({palace:b}));
        i=pRange.end-1;
        continue;
      }
      if(!pRange&&fRange&&pBands.length&&i===fRange.start){
        flush();
        pBands.forEach(b=>out.push({palace:b}));
        i=fRange.end-1;
        continue;
      }
      if(/主变卦|主變卦/.test(lines[i])&&Object.keys(nameMap).length){
        const title=lines[i],names=Object.keys(nameMap).sort((a,b)=>b.length-a.length).filter(n=>title.includes(n)).sort((a,b)=>title.indexOf(a)-title.indexOf(b));
        if(names.length){
          const data=[];let end=i;
          for(let j=i+1;j<Math.min(lines.length,i+32);j++){
            const s=lines[j].trim();if(s.length>40)break;
            if(s&& !/^(?:[○〇×■工二一三━─—▅\s]*)?(?:父母|兄弟|子孙|子孫|妻财|妻財|官鬼)/.test(s)&&!/^[○〇×■工二一三━─—▅\s]*$/.test(s))break;
            const m=s.match(/(父母|兄弟|子孙|子孫|妻财|妻財|官鬼)[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥已巴卵]{1,3}[金木水火土][世应應]?/g);
            if(m)data.push(...m);end=j;
            if(data.length===(names.length>1?12:6))break;
          }
          if(data.length===(names.length>1?12:6)){
            flush();const rows=Array.from({length:6},(_,r)=>{const ben=data[r*(names.length>1?2:1)],bian=names.length>1?data[r*2+1]:'';const a=nameMap[names[0]][5-r],b=names[1]?nameMap[names[1]][5-r]:a;return {beast:'',ben:ben.replace(/[世应應]/g,''),bian:bian.replace(/[世应應]/g,''),fu:'',yin:a==='0',byin:b==='0',mark:ben.match(/[世应應]/)?.[0]||'',bmark:bian.match(/[世应應]/)?.[0]||'',moving:a!==b,raw:ben+' '+bian}});
            out.push({chart:{title,meta:'',rows}});i=end;continue;
          }
        }
      }
      if(/^\s*六神/.test(lines[i])||beast.test(lines[i].trim())||parseRowNoBeast(lines[i])){
        const rows=[];let end=i;
        for(let j=i;j<Math.min(lines.length,i+19);j++){
          let row=parseRow(lines[j]);
          if(!row){row=parseRowNoBeast(lines[j]);if(row)row.loose=true;}
          if(row){rows.push(row);end=j;}
          else if(rows.length&&lines[j].trim()&&!/六神|本.*卦|变.*卦|變.*卦/.test(lines[j]))break;
          if(rows.length===6)break;
        }
        /* 至少一半行真的带卦画才认成卦表；靠「无六神」放宽路径认出来的，还要求六爻纳甲基本不重复，
           否则就是多列压平的表被串行拼错了，宁可回落到文字 */
        const distinct=new Set(rows.map(r=>r.ben)).size;
        const loose=rows.some(r=>r.loose);
        if(rows.length===6&&rows.filter(r=>!r.noShape).length>=4&&(!loose||distinct>=5)){
          let title='',meta='';
          const chartMetaLine = (s) => {
            const t = String(s || '').trim();
            if (!t) return true;
            /* 章节标题、长散文都不是卦表的标题/meta，不能再被弹走 */
            if (/^第[〇零一二三四五六七八九十百千\d]+[章回节卷篇]/.test(t)) return false;
            if (t.length > 40 || /[。！？；]/.test(t)) return false;
            return /宫[：:]|宮[：:]|干支[：:]|旬空/.test(t);
          };
          let popped = 0;
          while (plain.length && popped < 2 && chartMetaLine(plain.at(-1))) {
            const prev = plain.pop();
            if (!prev.trim()) continue;
            popped++;
            if (/宫|宮/.test(prev)) title = prev.trim();
            else if (prev.trim()) meta = prev.trim();
          }
          flush();out.push({chart:{title,meta,rows}});i=end;continue;
        }
      }
      plain.push(lines[i]);
    }
    flush();return out;
  }
  function metrics(font){
    const spread=document.querySelector('#bookSpread');if(spread&&innerWidth<=900)spread.classList.add('is-single');
    const wasChart=spread?.classList.contains('is-chart');if(wasChart)spread.classList.remove('is-chart');
    const page=document.querySelector('#pageLeft'),cs=page?getComputedStyle(page):null,fs=font.size||18,lh=fs*(font.leading||1.9);
    const contentW=Math.max(120,(page?.clientWidth||innerWidth/2)-(parseFloat(cs?.paddingLeft)||28)-(parseFloat(cs?.paddingRight)||28));
    const areaH=page?.clientHeight||spread?.clientHeight||Math.max(80,innerHeight-124);
    const contentH=Math.max(24,areaH-(parseFloat(cs?.paddingTop)||28)-(parseFloat(cs?.paddingBottom)||28)-26);
    const cpl=Math.max(8,Math.floor(contentW/fs*.97)),lines=Math.max(1,Math.floor(contentH/lh));
    if(wasChart)spread.classList.add('is-chart');
    return {cpl,lines,lineH:lh,contentH,cpp:cpl*lines};
  }
  /* 表格行判定：OCR 把卦画、卦名、纳甲表按行压平，若被并段逻辑拼成整段就成了一团乱码。
     只认三种稳妥特征——含卦画/黑块符号、含两个以上连续空格（书里用空格分栏）、纯符号行。 */
  const TBL_MARK=/[▅■▬]/;
  function tableLine(line){
    const s=String(line||'');
    if(!s)return '';
    if(TBL_MARK.test(s))return 'tbl';
    if(/[ \u3000]{2,}/.test(s))return 'line';
    if(/^[○●×→\s]+$/.test(s))return 'line';
    return '';
  }
  function paginate(text,m,isHead,nameMap){
    const pages=[],toc=[],tocSeen=new Set();let cur=[],curIndex=[],heads=[],used=0,cursor=0,start=0,flow=[];
    const flush=()=>{
      if(cur.length||flow.length){
        pages.push({paras:cur.slice(),flow:flow.slice(),heads:heads.slice(),start,end:cursor,
          indexOnly:curIndex.length>0&&curIndex.every(Boolean)});
      }
      cur=[];curIndex=[];heads=[];used=0;start=cursor;flow=[];
    };
    for(const block of blocks(text,nameMap)){
      if(block.palace){
        /* 卦宫表：4 列横排（窄窗 2 列），按真实像素折算行数绝不溢出 */
        const narrow=typeof window!=='undefined'&&window.innerWidth<=900;
        const pxNeed=block.palace.title?(narrow?360:218):(narrow?330:186);
        const needLines=Math.max(narrow?9:5.2,pxNeed/(m.lineH||34));
        if(used>0&&used+needLines>m.lines-0.3)flush();
        if(!start)start=cursor;
        flow.push({t:'palace',p:block.palace});
        used+=needLines;
        cursor+=block.palace.hexes.reduce((a,h)=>a+h.name.length+40,0);
        continue;
      }
      if(block.chart){
        validateChart(block.chart,nameMap);
        /* 卦表按行高估算：标题+干支+6 行（行高 62px，换算成正文行数）+ 段距 */
        const rowCost=Math.max(1.4,62/(m.lineH||34));
        const needLines=1.6+(block.chart.meta?1.2:0)+block.chart.rows.length*rowCost+1.2;
        if(used>0&&used+needLines>m.lines-1)flush();
        if(!start)start=cursor;
        flow.push({t:'chart',c:block.chart});
        used+=needLines;
        cursor+=block.chart.rows.map(r=>r.raw||r.ben+r.bian).join('').length+(block.chart.title||'').length+(block.chart.meta||'').length;
        continue;
      }
      const lines=block.text.split('\n').map(s=>s.trim()),indexSlots=new Set();let run=[];
      const finishRun=()=>{if(run.filter(i=>isHead(lines[i])).length>=4)run.forEach(i=>indexSlots.add(i));run=[];};
      lines.forEach((line,i)=>{if(!line)return;if(isHead(line)||/^第[一二三四五六七八九十\d]+[章回节卷篇讲]/.test(line)||/^\d{1,4}$/.test(line))run.push(i);else finishRun();});finishRun();
      const joined=[];const titleLike=s=>/(简介|小传|自序|序言|前言|后记|跋)$/.test(String(s||'').trim());lines.forEach((line,i)=>{const prev=joined.at(-1);const kind=tableLine(line);
        if(line&&prev&&!prev.kind&&!kind&&!titleLike(prev.text)&&prev.text.length>=18&&!/[。！？：；\?]$/.test(prev.text)&&!isHead(prev.text)&&!isHead(line))prev.text+=line;
        else if(line)joined.push({text:line,index:indexSlots.has(i),kind:kind})});
      for(const token of joined){
        let p2=token.text;const h=isHead(p2);
        if(h){if(m.lines-used<3)flush();if(!token.index){
          const cleanLabel=p2.replace(/^[·•\s]*\d+[·•\s]*/,'').replace(/\s+\d+$/,'').trim();
          if(cleanLabel&&!/^目\s*[录錄]$/.test(cleanLabel)&&!tocSeen.has(cleanLabel)){
            tocSeen.add(cleanLabel);toc.push({label:cleanLabel,page:pages.length,offset:cursor});
          }
        }
        heads.push(p2);}
        /* 表格行整行成段：不按列宽切断（否则分栏会断在半路），只按本页余量决定是否换页。
           表格字号是 .76em、行距 1.78，一行约占正文 0.85 行，换算过来才不会把页面留白一半。 */
        if(token.kind&&p2){
          const need=Math.max(1,Math.ceil(p2.length/m.cpl));
          if(m.lines-used-0.6<need*0.85)flush();
          if(!start)start=cursor;
          cur.push(p2);curIndex.push(token.index);flow.push({t:'text',s:p2,k:token.kind});
          cursor+=p2.length;used+=need*0.85+0.1;p2='';
        }
        while(p2.length){
          let available=Math.floor(m.lines-used-.5);if(available<1){flush();available=m.lines;}
          const chunk=p2.slice(0,available*m.cpl);
          if(!start)start=cursor;
          cur.push(chunk);curIndex.push(token.index);flow.push({t:'text',s:chunk,k:token.kind||''});
          cursor+=chunk.length;used+=Math.ceil(chunk.length/m.cpl)+.55;p2=p2.slice(chunk.length);
          if(p2.length)flush();
        }
      }
    }
    flush();
    return {pages,toc};
  }
  function chartHTML(c){
    const hasBian=c.rows.some(r=>!!r.bian);
    const line=yin=>`<span class="bc-yao${yin?' yin':''}" aria-label="${yin?'阴爻':'阳爻'}"></span>`;
    const data=s=>s?`<span class="bc-rel">${esc(s.slice(0,2))}</span><span class="bc-najia">${esc(s.slice(2))}</span>`:'';
    const review=c.issues?.length?`<details class="bc-review"><summary aria-label="查看本段卦例原文">原文</summary><p>${esc(c.issues.join('；'))}</p><pre>${esc([c.title,c.meta,...c.rows.map(r=>r.raw)].filter(Boolean).join('\n'))}</pre></details>`:'';
    const payload=c.rows.length===6?esc(JSON.stringify({title:c.title||'',meta:c.meta||'',rows:c.rows.map(r=>({yin:!!r.yin,moving:!!r.moving}))})):'';
    const importBtn=payload?`<button type="button" class="bc-to-plate" data-book-chart="${payload}" title="把书中这一卦直接带入全幅卦象核验神煞/伏神并可存入卦例">进排盘</button>`:'';
    return `<div class="bc-head-row"><div class="bc-title">${esc(c.title||'六爻卦例')}</div>${importBtn}</div>${c.meta?`<p class="bc-meta">${esc(c.meta)}</p>`:''}<div class="bc-rows${hasBian?'':' is-static'}">${c.rows.map(r=>`<div class="bc-row${r.beast?'':' no-beast'}${r.moving?' is-moving':''}"><span class="bc-beast">${esc(r.beast)}</span><span class="bc-yao-cell">${line(r.yin)}</span><span class="bc-data">${data(r.ben)}${r.fu?`<small class="bc-fu">伏${esc(r.fu)}</small>`:''}</span><span class="bc-mark">${esc(r.mark)}</span>${hasBian?`<span class="bc-move">${r.moving?(esc(r.moveSym||(r.yin?'×→':'○→'))):''}</span><span class="bc-yao-cell">${r.bian?line(r.byin):''}</span><span class="bc-data">${data(r.bian)}</span><span class="bc-mark">${esc(r.bmark)}</span>`:''}</div>`).join('')}</div>${review}`;
  }
  function palaceHTML(p){
    if(!p||!p.hexes||!p.hexes.length)return '';
    const title=p.title?`<h4 class="bp-title">${esc(p.palace)}宫八卦${p.element?`<small>属${esc(p.element)}</small>`:''}</h4>`:'';
    const hexes=p.hexes.map(h=>`<div class="bp-hex"><div class="bp-name">${esc(h.name)}</div>`+
      h.rows.map(r=>`<div class="bp-row"><span class="bp-rel">${esc(r.rel)}</span><span class="bp-yao"><i class="hx-line ${r.yin?'hx-yin':'hx-yang'}" aria-label="${r.yin?'阴爻':'阳爻'}"></i></span><span class="bp-mark">${esc(r.mark||'')}</span></div>`).join('')+
      `</div>`).join('');
    return `<section class="book-palace" aria-label="${esc(p.palace)}宫八卦">${title}<div class="bp-grid">${hexes}</div></section>`;
  }
  function chartPage(pages,index,spread){
    spread.dataset.page=String(index);
    spread.dataset.anchorStart=String(pages[index]?.start||0);
    spread.dataset.anchorEnd=String(pages[index]?.end||0);
    const hasChart=!!(pages[index]?.flow||[]).some(f=>f.t==='chart');
    spread.classList.toggle('has-inline-chart',hasChart);
    return hasChart;
  }
  function nextPage(pages,current,dir,single){let n=Math.max(0,Math.min(pages.length-(single?1:2),current+dir*(single?1:2)));if(single&&pages[n]?.continuation)n+=dir;return Math.max(0,Math.min(pages.length-1,n));}
  function anchorOf(pages,index){const p=pages[index];return {offset:p?.start||0,quote:(p?.chart?.rows.map(r=>r.raw).join('')||p?.paras?.join('')||'').slice(0,36),chart:!!p?.chart};}
  function findAnchorPage(pages,anchor,fallback=0){
    if(!anchor||!Number.isFinite(anchor.offset))return Math.max(0,Math.min(pages.length-1,fallback||0));
    let found=pages.findIndex(p=>!p.continuation&&p.end>p.start&&p.start<=anchor.offset&&anchor.offset<p.end);
    if(found<0)found=Math.max(0,pages.findLastIndex(p=>!p.continuation&&p.start<=anchor.offset));
    return found;
  }
  function validateChart(c,nameMap={}){
    const issues=[],names=Object.keys(nameMap).filter(n=>c.title?.includes(n)).sort((a,b)=>c.title.indexOf(a)-c.title.indexOf(b));
    if(c.rows.length!==6)issues.push('原文未形成完整六爻');
    const gods=c.rows.map(r=>r.beast.replace('腾','螣').replace('龍','龙').replace('陳','陈')).filter(Boolean);
    if(gods.length&&new Set(gods).size!==6)issues.push('六神行需对照原文');
    if(names[0]&&c.rows.some((r,i)=>r.yin!==(nameMap[names[0]][5-i]==='0')))issues.push('本卦爻形与卦名不一致');
    if(names[1]&&c.rows.some((r,i)=>r.bian&&r.byin!==(nameMap[names[1]][5-i]==='0')))issues.push('变卦爻形与卦名不一致');
    if(c.rows.some(r=>r.bian&&r.moving!==(r.yin!==r.byin)))issues.push('动爻标记与本变爻形需核对');
    c.issues=issues;return issues;
  }
  function paginateStructured(structBook,m,nameMap){
    const blocks=structBook&&Array.isArray(structBook.blocks)?structBook.blocks:[];
    const pages=[],toc=[],blockToPage={},plainParts=[];
    let cur=[],flow=[],heads=[],used=0,cursor=0,start=0,pdfMin=0,pdfMax=0;
    const markPdf=(p,pEnd)=>{
      const a=Number(p)||0,b=Number(pEnd)||a;
      if(!a)return;
      if(!pdfMin||a<pdfMin)pdfMin=a;
      if(b>pdfMax)pdfMax=b;
    };
    const flush=()=>{
      if(cur.length||flow.length){
        pages.push({paras:cur.slice(),flow:flow.slice(),heads:heads.slice(),start,end:cursor,
          pdfStart:pdfMin,pdfEnd:pdfMax,indexOnly:false});
      }
      cur=[];flow=[];heads=[];used=0;start=cursor;pdfMin=0;pdfMax=0;
    };
    const pBands=palaceBands(nameMap);
    const narrow=typeof window!=='undefined'&&window.innerWidth<=900;
    const lineH=m.lineH||34;
    let prevType='';
    for(let bi=0;bi<blocks.length;bi++){
      const blk=blocks[bi];
      if(!blk)continue;
      /* 目录页结束后进入正文自动另起新页，不把目录尾巴和第一宗实战混在同一页 */
      if(prevType==='tocline'&&blk.t!=='tocline'&&used>0)flush();
      prevType=blk.t;
      if(blk.t==='palaceAll'&&pBands.length){
        blockToPage[bi]=pages.length;
        for(const band of pBands){
          const pxNeed=band.title?(narrow?360:218):(narrow?330:186);
          const need=Math.max(narrow?9:5.2,pxNeed/lineH);
          if(used>0&&used+need>m.lines-0.3)flush();
          if(!flow.length)start=cursor;
          markPdf(blk.p);
          flow.push({t:'palace',p:band});
          used+=need;
          cursor+=band.hexes.reduce((a,h)=>a+h.name.length+20,0);
        }
        continue;
      }
      if(blk.t==='img'&&blk.src){
        const need=Math.min(Math.max(4,m.lines*0.42),Math.max(5,220/lineH));
        if(used>0&&used+need>m.lines-0.4)flush();
        if(!flow.length)start=cursor;
        blockToPage[bi]=pages.length;
        markPdf(blk.p);
        flow.push({t:'img',src:blk.src,p:blk.p});
        used+=need+0.4;
        cursor+=8;
        continue;
      }
      if(blk.t==='chart'&&blk.rows){
        const cObj={title:blk.title||'',meta:blk.meta||'',rows:blk.rows};
        validateChart(cObj,nameMap);
        const rowCost=Math.max(0.85,30/lineH);
        const need=1.25+(cObj.meta?0.9:0)+cObj.rows.length*rowCost+0.6;
        if(used>0&&used+need>m.lines-0.2)flush();
        if(!flow.length)start=cursor;
        blockToPage[bi]=pages.length;
        markPdf(blk.p,blk.pEnd);
        flow.push({t:'chart',c:cObj});
        const rawTxt=[cObj.title,cObj.meta,...cObj.rows.map(r=>r.raw||'')].filter(Boolean).join('\n');
        cur.push(rawTxt);plainParts.push(rawTxt);
        cursor+=rawTxt.length+1;used+=need;
        continue;
      }
      if(blk.t==='meta'&&blk.lines&&blk.lines.length){
        const estLines=blk.lines.reduce((a,l)=>a+Math.max(1,Math.ceil(l.length/Math.max(10,m.cpl*1.12))),0);
        const need=estLines*0.76+0.55;
        /* 若紧跟卦盘且本页放不下「干支头+整张卦盘」，一起带到下一页，绝不拆散 */
        const nextIsChart=blocks[bi+1]&&blocks[bi+1].t==='chart';
        const chartNeed=nextIsChart?(1.25+6*Math.max(0.85,30/lineH)+0.6):0;
        if(used>0&&used+need+chartNeed>m.lines-0.2)flush();
        if(!flow.length)start=cursor;
        blockToPage[bi]=pages.length;
        markPdf(blk.p);
        flow.push({t:'meta',lines:blk.lines});
        const joined=blk.lines.join('\n');
        cur.push(joined);plainParts.push(joined);
        cursor+=joined.length+1;used+=need;
        continue;
      }
      if(blk.t==='h1'||blk.t==='h2'){
        const s=String(blk.s||'').trim();
        if(!s)continue;
        const need=(blk.t==='h1'?2.4:1.9)+Math.max(0,Math.ceil(s.length/Math.max(8,m.cpl*0.85))-1);
        /* 若 h2 后紧跟「干支信息+卦盘」（如实战案例标题），一起判断是否留在本页，不让标题孤零零落单在页底 */
        let tailNeed=1.5;
        if(blk.t==='h2'&&blocks[bi+1]&&blocks[bi+1].t==='meta'&&blocks[bi+2]&&blocks[bi+2].t==='chart'){
          const ml=(blocks[bi+1].lines||[]).length;
          tailNeed=ml*0.76+0.55+(1.25+6*Math.max(0.85,30/lineH)+0.6);
        }
        if(used>0&&m.lines-used<Math.max(3.5,need+tailNeed))flush();
        if(!flow.length)start=cursor;
        blockToPage[bi]=pages.length;
        markPdf(blk.p);
        heads.push(s);cur.push(s);plainParts.push(s);
        flow.push({t:blk.t,s,sub:blk.sub||'',al:blk.al||''});
        cursor+=s.length+1;used+=need;
        continue;
      }
      if(blk.t==='tocline'){
        const s=String(blk.s||'').trim();
        if(!s)continue;
        const need=Math.max(1,Math.ceil(s.length/Math.max(10,m.cpl*1.15)))*0.78+0.15;
        if(used>0&&used+need>m.lines-0.3)flush();
        if(!flow.length)start=cursor;
        blockToPage[bi]=pages.length;
        markPdf(blk.p);
        cur.push(s);plainParts.push(s);
        flow.push({t:'tocline',s});
        cursor+=s.length+1;used+=need;
        continue;
      }
      /* 普通段落 / 原注 / 求测背景 / 居中题词 / 加粗段 */
      let rem=String(blk.s||'').trim();
      if(!rem)continue;
      const st=blk.st||'';
      const isNoteOrBg=(st==='note'||st==='bg');
      const effCpl=Math.max(8,Math.floor(m.cpl*(isNoteOrBg?0.94:1)));
      let firstSlice=true;
      while(rem.length){
        let avail=Math.floor(m.lines-used-0.75);
        if(avail<1){flush();avail=Math.max(1,Math.floor(m.lines-0.5));}
        if(!flow.length)start=cursor;
        if(firstSlice)blockToPage[bi]=pages.length;
        /* 首行缩进约占 2 字，按真实段首/续段区分；段距预留充足避免 20~30px 轻微溢出 */
        const cap=Math.max(effCpl,avail*effCpl-(firstSlice&&st!=='center'?2:0));
        const chunk=rem.slice(0,cap);
        markPdf(blk.p);
        cur.push(chunk);plainParts.push(chunk);
        flow.push({t:'p',s:chunk,st,cont:!firstSlice});
        cursor+=chunk.length+(rem.length===chunk.length?1:0);
        used+=Math.ceil((chunk.length+(firstSlice&&st!=='center'?2:0))/effCpl)+(rem.length>chunk.length?0.2:(isNoteOrBg?0.85:0.62));
        rem=rem.slice(chunk.length);
        firstSlice=false;
        if(rem.length)flush();
      }
    }
    flush();
    (structBook.toc||[]).forEach(item=>{
      const pg=blockToPage[item.b];
      if(pg!==undefined)toc.push({label:item.label,page:pg,offset:(pages[pg]&&pages[pg].start)||0,pdfPage:item.p||0});
    });
    return {pages,toc,plainText:plainParts.join('\n')};
  }
  return {calendar,readout,renderWheel,moveWheel,bindWheel,blocks,parseRow,metrics,paginate,paginateStructured,chartPage,nextPage,chartHTML,palaceHTML,anchorOf,findAnchorPage,validateChart};
})();
