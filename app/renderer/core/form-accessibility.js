
(function(){
  function run(){
    document.querySelectorAll('input,select,textarea').forEach(function(el){
      if(el.type==='hidden') return;
      if(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')) return;
      var label=el.placeholder||el.getAttribute('title')||el.name||'输入';
      el.setAttribute('aria-label',label);
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',run); else run();
})();
