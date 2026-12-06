/* v0.83 interactions for the static page layout. No DOM cloning or re-parenting. */
(() => {
  const doc = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  if (window.desktop?.setWindowTheme) {
    doc.classList.add('ui-electron');
    const syncWindow = () => window.desktop.setWindowTheme(doc.dataset.theme || 'warm').catch(() => {});
    new MutationObserver(syncWindow).observe(doc, { attributes: true, attributeFilter: ['data-theme'] });
    syncWindow();
  }
  const syncNav = () => {
    all('.ui-top-nav [data-nav]').forEach((button) => {
      if (button.dataset.nav === doc.dataset.route) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  };
  new MutationObserver(syncNav).observe(doc, { attributes: true, attributeFilter: ['data-route'] });
  syncNav();

  const audio = $('#mediaAudio');
  const lessonAudio = $('#lessonAudio');
  const lastKey = 'liuyao.v083.lastAudio';
  function loadLast() {
    try { return JSON.parse(localStorage.getItem(lastKey) || localStorage.getItem('liuyao.v082.lastAudio') || 'null'); }
    catch { return null; }
  }
  let last = loadLast();
  const stamp = (s) => `${String(Math.floor((s || 0) / 60)).padStart(2, '0')}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`;
  function paintAudio() {
    const title = $('#homeListenTitle');
    const meta = $('#homeListenMeta');
    const fill = $('#homeListenFill');
    if (!title || !meta || !fill) return;
    title.textContent = last?.title || '继续听 · 录音课程';
    meta.textContent = last?.position ? `${stamp(last.position)}${last.duration ? ' / ' + stamp(last.duration) : ''}` : '打开课程';
    fill.style.width = last?.duration > 0 ? `${Math.min(100, last.position / last.duration * 100)}%` : '0%';
    $('#homeListening')?.classList.toggle('is-playing', !audio?.paused || !lessonAudio?.paused);
  }
  function saveAudio(el, fromLesson) {
    if (!el?.src) return;
    const title = fromLesson
      ? ($('#lessonTitle')?.textContent || '讲解课录音')
      : ($('#apTitle')?.textContent || '录音课程');
    last = {
      src: el.currentSrc || el.src, title: String(title).trim(),
      position: Number.isFinite(el.currentTime) ? el.currentTime : 0,
      duration: Number.isFinite(el.duration) ? el.duration : 0,
      lesson: fromLesson ? Number(document.querySelector('#view-lesson')?.dataset.lessonN || 0) : 0
    };
    try { localStorage.setItem(lastKey, JSON.stringify(last)); } catch {}
    paintAudio();
  }
  for (const [el, lesson] of [[audio, false], [lessonAudio, true]]) {
    if (!el) continue;
    for (const event of ['timeupdate', 'loadedmetadata', 'pause', 'play', 'ended']) {
      el.addEventListener(event, () => saveAudio(el, lesson));
    }
  }
  paintAudio();
  $('#homeListening')?.addEventListener('click', () => {
    document.querySelector('[data-route="study"]')?.click();
    if (last?.lesson && window.CApp?.openLesson) {
      window.CApp.openLesson(last.lesson);
      if (last.position && lessonAudio) lessonAudio.addEventListener('loadedmetadata', () => {
        lessonAudio.currentTime = Math.min(last.position, Math.max(0, lessonAudio.duration - 1));
      }, { once: true });
      return;
    }
    $('#mediaTabAudio')?.click();
    if (last?.src) {
      const name = decodeURIComponent(last.src).replace(/^file:\/\/\//, '').replace(/\\/g, '/').toLowerCase();
      const match = all('#audioList [data-audio-src]').find((item) => {
        const path = decodeURIComponent(item.dataset.audioSrc || '').replace(/^file:\/\/\//, '').replace(/\\/g, '/').toLowerCase();
        return path && (name.endsWith(path) || path.endsWith(name));
      });
      if (match) {
        const group=match.closest('.audio-group');
        const body=group?.querySelector('.c-audio-batches');
        if(body){body.hidden=false;group.querySelector('.audio-group-head')?.setAttribute('aria-expanded','true')}
        const batch=match.closest('.c-audio-batch');if(batch)batch.open=true;
        match.closest('.audio-group')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        match.click();
        audio?.addEventListener('loadedmetadata', () => {
          audio.currentTime = Math.min(last.position || 0, Math.max(0, audio.duration - 1));
        }, { once: true });
      }
    }
  });

  function paintStudyAudio() {
    const host=$('#studyAudioGroups');
    const groups=(window.MEDIA?.audio||[]).filter(g=>g.group&&!/^_/.test(g.group));
    if(!host||!groups.length)return;
    host.innerHTML=groups.map(g=>'<button type="button" class="ui-study-audio-group" data-open-audio-group="'+String(g.group).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')+'"><span>'+String(g.group).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</span><small>'+(g.items?.length||0)+' 课</small><b aria-hidden="true">⌄</b></button>').join('');
  }
  Promise.resolve(window.__LIUYAO_DEPS).then(paintStudyAudio).catch(()=>{});
  document.addEventListener('click',(event)=>{
    const groupButton=event.target.closest('[data-open-audio-group]');
    if(groupButton){
      $('#mediaTabAudio')?.click();
      const group=all('#audioList .audio-group').find(g=>g.querySelector('.audio-group-head')?.textContent.includes(groupButton.dataset.openAudioGroup));
      const body=group?.querySelector('.c-audio-batches');
      if(body?.hidden)group.querySelector('.audio-group-head')?.click();
      group?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
      return;
    }
    if(event.target.closest('#studyAudioAll')){$('#mediaTabAudio')?.click();return;}
    if(event.target.closest('#studyOpenPdf')){
      const book=window.CApp?.catalog()?.find(x=>x.kind==='book'&&x.name===$('#heroTitle')?.textContent.trim())||window.CApp?.catalog()?.find(x=>x.kind==='book'&&x.name.includes('古筮真诠'));
      if(!book)return;
      window.CApp.openReader('book',book.id);
      if(window.desktop)$('#readerOriginalPdf')?.click();
      else window.CApp.toast('原 PDF 请在 Windows 应用中打开');
    }
  });

  // The setting card and the native title bar use the same two-theme state.
  const syncThemeControls = () => {
    all('#themeCards [data-theme-opt]').forEach((card) => card.setAttribute('aria-pressed', String(card.dataset.themeOpt === doc.dataset.theme)));
  };
  new MutationObserver(syncThemeControls).observe(doc, { attributes: true, attributeFilter: ['data-theme'] });
  syncThemeControls();
})();
