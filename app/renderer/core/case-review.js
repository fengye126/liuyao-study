
(function(){
  var PERIOD={'事业':7,'健康':3,'感情':30,'情感':30,'财运':15,'学业':15,'出行':7,'合作':15,'诉讼':30,'失物':7,'天气':3,'求医':3,'择日':7,'其他':15};
  var DEF=15;
  function parseMD(s){
    var m=String(s||'').match(/(\d{1,2})\D+(\d{1,2})/);
    if(!m) return null;
    var now=new Date(), y=now.getFullYear();
    var d=new Date(y, (+m[1])-1, +m[2]);
    if(d-now > 86400000*30) d=new Date(y-1,(+m[1])-1,+m[2]);
    return d;
  }
  function run(){
    var box=document.getElementById('caseGroups');
    if(!box) return;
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
      var start=parseMD(dEl.textContent);
      if(!start) continue;
      var cat=String(cEl.textContent||'').trim();
      var period=PERIOD[cat]||DEF;
      var days=Math.floor((new Date()-start)/86400000);
      if(days < period) continue;
      var b=document.createElement('span');
      b.className='fe-due';
      b.textContent='已过 '+days+' 天';
      b.title='按「'+cat+'」默认回访周期 '+period+' 天推算';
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
