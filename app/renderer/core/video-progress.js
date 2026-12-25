// 仅跟踪学习区本地视频，不干预用户的背景文件。
window.CVideoProgress=(()=>{
  const key='liuyao.videoProgress.v1';
  function read(){
    try{
      const rows=JSON.parse(localStorage.getItem(key)||'[]');
      return Array.isArray(rows)?rows:[];
    }catch{return []}
  }
  function remember(el){
    if(!el.dataset.videoId||!el.readyState||el.error||el.seeking||!el.dataset.started)return;
    const rows=read().filter(x=>x?.id!==el.dataset.videoId);
    if(!el.ended&&el.currentTime>0)rows.unshift({id:el.dataset.videoId,time:el.currentTime});
    try{localStorage.setItem(key,JSON.stringify(rows.slice(0,50)))}catch{
      if(!el.dataset.warned){el.dataset.warned='1';window.CApp?.toast('本机空间不足，视频进度未保存')}
    }
  }
  function pause(){
    document.querySelectorAll('#videoList video').forEach(el=>{
      if(!el.paused){remember(el);el.pause()}
    });
  }
  function bind(el){
    const saved=read().find(x=>x?.id===el.dataset.videoId)?.time;
    if(Number.isFinite(saved)&&saved>0){
      const resume=()=>{
        if(Number.isFinite(el.duration)&&saved<el.duration-1)el.currentTime=saved;
      };
      if(el.readyState)resume();else el.addEventListener('loadedmetadata',resume,{once:true});
    }
    let last=0;
    el.addEventListener('play',()=>{
      el.dataset.started='1';
      document.querySelectorAll('#mediaAudio,#lessonAudio,#videoList video').forEach(other=>{
        if(other!==el&&!other.paused)other.pause();
      });
    });
    for(const name of ['pause','ended','seeked'])el.addEventListener(name,()=>remember(el));
    el.addEventListener('timeupdate',()=>{
      if(Date.now()-last>3000){last=Date.now();remember(el)}
    });
    el.addEventListener('error',()=>window.CApp?.toast('视频无法播放，请核对媒体目录和文件'));
  }
  window.addEventListener('pagehide',pause);
  return {pause,bind};
})();
