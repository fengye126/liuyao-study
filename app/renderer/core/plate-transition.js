
/* 排盘「全幅卦象 / 返回修改」修复（2026-11-29）
   症状：①起卦后落点在中途要往上滚 ②返回修改后旧卦残留很长 ③返回修改按钮消失
   原因：common.js 里「返回修改」只摘 proposal-plate-active，盘面仍在文档流里，
        同时又盖上 proposal-plate-editing，导致再次进入全幅失效、按钮不可见。 */
(function(){
  var doc=document.documentElement;
  var plate=document.getElementById('plate');
  if(!plate) return;
  /* ① 进入全幅时立即回到顶部（原来是平滑滚动，落点会飘） */
  new MutationObserver(function(){
    if(doc.classList.contains('proposal-plate-active')) window.scrollTo(0,0);
  }).observe(doc,{attributes:true,attributeFilter:['class']});
  /* ② 返回修改 = 真正退回编辑态：隐藏盘面、清干净状态，不留残影 */
  document.addEventListener('click',function(e){
    var b=e.target && e.target.closest && e.target.closest('.proposal-edit');
    if(!b) return;
    setTimeout(function(){
      plate.hidden=true;
      doc.classList.remove('proposal-plate-active','proposal-plate-editing');
      window.scrollTo(0,0);
    },0);
  },true);
})();
