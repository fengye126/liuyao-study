
(function(){
  var PERIOD={'事业':7,'健康':3,'感情':30,'情感':30,'财运':15,'学业':15,'出行':7,'合作':15,'诉讼':30,'失物':7,'天气':3,'求医':3,'择日':7,'其他':15};
  var DEF=15;
  // 按当地日历日期相减，跨年和夏令时不再依赖卡片上的月日缩写。
  const dayNumber=(year,month,day)=>Date.UTC(year,month-1,day)/86400000;
  function parseDay(text){
    const m=/^(\d{4})-(\d{2})-(\d{2})(?:[ T]|$)/.exec(text||'');
    if(!m)return null;
    const n=dayNumber(+m[1],+m[2],+m[3]);
    return new Date(n*86400000).toISOString().slice(0,10)===m[0].slice(0,10)?n:null;
  }
  function run(){
    var box=document.getElementById('caseGroups');
    if(!box) return;
    const now=new Date(),today=dayNumber(now.getFullYear(),now.getMonth()+1,now.getDate());
    var cards=box.querySelectorAll('.case-card');
    for(var i=0;i<cards.length;i++){
      var card=cards[i];
      if(card.querySelector('.fe-due')) continue;
      var dEl=card.querySelector('.case-card-date .d');
      var cEl=card.querySelector('.case-card-side .cat');
      var sEl=card.querySelector('.case-card-side');
      if(!dEl||!cEl||!sEl) continue;
      var vEl=card.querySelector('.case-card-side .visit');
      if(vEl && (vEl.classList.contains('done') || String(vEl.textContent||'').indexOf('已归档')>=0 || String(vEl.textContent||'').indexOf('无法核实')>=0)) continue;
      const planned=parseDay(card.dataset.followUp);
      const start=parseDay(card.dataset.castDate);
      if(planned===null&&start===null)continue;
      const cat=cEl.textContent.trim(),period=PERIOD[cat]||DEF;
      const due=planned??(start+period);
      if(today<due)continue;
      const b=document.createElement('span');
      b.className='fe-due';
      b.textContent=today===due?'今天回访':'逾期 '+(today-due)+' 天';
      b.title=planned!==null?'计划回访 '+card.dataset.followUp:'按「'+cat+'」默认回访周期 '+period+' 天推算';
      sEl.insertBefore(b, sEl.firstChild);
    }
  }
  function boot(){
    run();
    var box=document.getElementById('caseGroups');
    if(box && window.MutationObserver){
      new MutationObserver(function(){ run(); }).observe(box,{childList:true,subtree:false});
    }
  }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',boot); } else { boot(); }
})();
