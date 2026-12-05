/* v0.82 · 只搭新界面；原按钮、数据节点与事件处理继续使用。 */
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const html = document.documentElement;
  const icon = (name, className = '') => `<svg class="${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const brandAsset = 'v082-assets/bridge-book-logo.png';
  const houseAsset = 'v082-assets/jiangnan-houses.png';

  function boot() {
    if (html.dataset.v082Ready === 'true') return;
    const topLeft = $('.topbar-left');
    const topRight = $('.topbar-right');
    const homeDesk = $('#homeDesk');
    const study = $('#view-study');
    if (!topLeft || !topRight || !homeDesk || !study) return;
    if (window.desktop?.setWindowTheme) {
      html.classList.add('v82-electron');
      const syncWindowTheme = () => window.desktop.setWindowTheme(html.dataset.theme || 'paper').catch(() => {});
      new MutationObserver(syncWindowTheme).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
      syncWindowTheme();
    }
    const defs = $('svg.sr-only defs');
    if (defs && !$('#v82-coins')) defs.insertAdjacentHTML('beforeend', `
      <symbol id="v82-coins" viewBox="0 0 24 24"><circle cx="6" cy="8" r="3.1"/><circle cx="16.9" cy="6.3" r="3.1"/><circle cx="13" cy="17" r="3.1"/><path d="M8.7 9.8l2.7 4.2M9 7.5l4.6-.7"/></symbol>
      <symbol id="v82-bookmark" viewBox="0 0 24 24"><path d="M6 3.5h12v17l-6-3.8-6 3.8z"/><path d="M9 8h6M9 11h6"/></symbol>
      <symbol id="v82-wave" viewBox="0 0 24 24"><path d="M3 10v4M6.5 7v10M10 4v16M13.5 8v8M17 5v14M20.5 10v4"/></symbol>`);
    for (const node of document.querySelectorAll('[data-nav="study"] use')) node.setAttribute('href', '#i-library');
    for (const node of document.querySelectorAll('[data-nav="cast"] use')) node.setAttribute('href', '#v82-coins');
    for (const node of document.querySelectorAll('[data-nav="case"] use')) node.setAttribute('href', '#v82-bookmark');

    const brand = document.createElement('button');
    brand.type = 'button';
    brand.className = 'v82-brand';
    brand.dataset.route = 'home';
    brand.setAttribute('aria-label', '六爻书房，返回首页');
    brand.innerHTML = `<img src="${brandAsset}" alt=""><b>六爻书房</b>`;
    topLeft.prepend(brand);

    const tabletNav = document.createElement('nav');
    tabletNav.className = 'v82-top-nav';
    tabletNav.setAttribute('aria-label', '平板导航');
    tabletNav.innerHTML = [
      ['home', '首页'], ['study', '学习空间'], ['cast', '排盘'],
      ['case', '卦例'], ['settings', '设置']
    ].map(([route, label]) => `<button type="button" data-route="${route}" data-nav="${route}">${label}</button>`).join('');
    topLeft.after(tabletNav);
    const syncNav = () => {
      const route = html.dataset.route;
      tabletNav.querySelectorAll('[data-nav]').forEach(button => {
        if (button.dataset.nav === route) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
    };
    new MutationObserver(syncNav).observe(html, { attributes: true, attributeFilter: ['data-route'] });
    syncNav();

    const hero = document.createElement('section');
    hero.className = 'v82-home-hero';
    hero.setAttribute('aria-label', '开始起卦');
    hero.innerHTML = `<h1 class="v82-desktop-motto">书房有页，心里有序。</h1><h1 class="v82-mobile-motto">把书打开，<br>从今天开始。</h1><img class="v82-house" src="${houseAsset}" alt="江南白墙黛瓦与水中倒影">`;
    homeDesk.prepend(hero);
    const cast = $('#homeCastCta');
    cast.innerHTML = `开始起卦 ${icon('arrow', 'v82-cta-arrow')}`;
    cast.title = '开始起卦';
    hero.append(cast);

    const side = document.createElement('div');
    side.className = 'v82-home-side';
    const reading = $('#homeReading');
    const revisit = $('#homeRevisit');
    const readingCard = document.createElement('button');
    readingCard.type = 'button';
    readingCard.id = 'v82HomeReading';
    readingCard.innerHTML = `<span class="v82-card-icon">${icon('library')}</span><span class="v82-card-k">继续读</span><span class="v82-card-title" id="v82HomeReadingTitle">《古筮真诠》</span><span class="v82-card-meta" id="v82HomeReadingMeta">接着上次的书页</span>`;
    readingCard.addEventListener('click', () => reading.click());
    const syncReadingCard = () => {
      const name = $('#homeReadingBook')?.textContent?.trim() || '继续阅读';
      const pct = $('#homeReadingPct')?.textContent?.trim() || '';
      const chapter = $('#homeReading .c-home-chapter')?.textContent?.trim() || '';
      $('#v82HomeReadingTitle', readingCard).textContent = name.startsWith('《') ? name : `《${name}》`;
      $('#v82HomeReadingMeta', readingCard).textContent = [chapter, pct !== '0%' ? pct : ''].filter(Boolean).join(' · ') || '上次阅读';
      readingCard.setAttribute('aria-label', `继续阅读${name}`);
    };
    new MutationObserver(syncReadingCard).observe(reading, { childList: true, characterData: true, subtree: true });
    syncReadingCard();
    const revisitCard = document.createElement('button');
    revisitCard.type = 'button';
    revisitCard.id = 'v82HomeRevisit';
    revisitCard.innerHTML = `<span class="v82-card-icon">${icon('case')}</span><span class="v82-card-k">卦例回访</span><span class="v82-card-title" id="v82HomeRevisitTitle">看看最近一卦</span><span class="v82-card-meta" id="v82HomeRevisitMeta">打开卦例</span>`;
    revisitCard.addEventListener('click', () => revisit.click());
    const syncRevisitCard = () => {
      const q = $('#homeRevisitS')?.textContent?.trim() || '';
      const count = $('#homeRevisitN')?.textContent?.trim() || '0';
      $('#v82HomeRevisitTitle', revisitCard).textContent = q.replace(/\s*·\s*\d{2}-\d{2}\s*$/, '') || '看看最近一卦';
      $('#v82HomeRevisitMeta', revisitCard).textContent = `待回访 ${count} 条`;
    };
    new MutationObserver(syncRevisitCard).observe(revisit, { childList: true, characterData: true, subtree: true });
    syncRevisitCard();
    const listening = document.createElement('button');
    listening.type = 'button';
    listening.id = 'v82HomeListening';
    listening.setAttribute('aria-label', '继续听录音课程');
    listening.innerHTML = `<span class="v82-card-icon"><svg aria-hidden="true"><use href="#v82-wave"></use></svg></span><span><span class="v82-card-k">继续听</span><span class="v82-card-title" id="v82HomeListenTitle">增删卜易 · 录音课程</span><span class="v82-card-meta" id="v82HomeListenMeta">打开课程目录</span></span>`;
    side.append(readingCard, listening, revisitCard);
    homeDesk.append(side);
    const almanac = document.createElement('details');
    almanac.className = 'v82-home-almanac';
    almanac.innerHTML = `<summary>${icon('clock')}今日历法</summary>`;
    almanac.append($('#wheelZone'));
    homeDesk.append(almanac);

    const mobileShelf = document.createElement('section');
    mobileShelf.className = 'v82-mobile-shelf';
    mobileShelf.innerHTML = `<h2>四门书架</h2><div class="v82-shelf-grid">
      <button type="button" data-v82-shelf="朱辰彬">${icon('library')}<span>朱辰彬</span></button>
      <button type="button" data-v82-shelf="青岚"><svg aria-hidden="true"><use href="#v82-coins"></use></svg><span>青岚</span></button>
      <button type="button" data-v82-shelf="古籍">${icon('reader')}<span>六爻古籍</span></button>
      <button type="button" data-v82-shelf="参考"><svg aria-hidden="true"><use href="#v82-bookmark"></use></svg><span>其他书籍</span></button>
    </div>`;
    hero.after(mobileShelf);

    const oldHero = $('#hero');
    const layout = document.createElement('div');
    layout.className = 'v82-study-layout';
    const aside = document.createElement('aside');
    aside.className = 'v82-study-aside';
    aside.innerHTML = '<h2>书架分类</h2>';
    aside.append($('#bookFilters'), $('#mediaTabs'));
    const practiceHost = $('#view-study>.view-head .view-head-side');
    if (practiceHost) {
      const movePractice = () => {
        const practice = $('#practiceOpen', practiceHost);
        if (practice) { practice.classList.add('v82-practice'); aside.append(practice); }
      };
      new MutationObserver(movePractice).observe(practiceHost, { childList: true });
      movePractice();
    }
    const panel = document.createElement('div');
    panel.className = 'v82-study-panel';
    const featured = document.createElement('button');
    featured.type = 'button';
    featured.className = 'v82-feature';
    featured.setAttribute('aria-label', '继续阅读最近一本书');
    featured.innerHTML = `<span class="v82-feature-spine" aria-hidden="true"></span><span class="v82-feature-cover" aria-hidden="true">古</span><span class="v82-feature-copy"><span class="v82-feature-title" id="v82FeaturedTitle">《古筮真诠》</span><span class="v82-feature-meta" id="v82FeaturedMeta">朱辰彬 · 选读经典</span><span class="v82-feature-open">继续阅读 <span aria-hidden="true">→</span></span></span>`;
    const teaser = document.createElement('section');
    teaser.className = 'v82-audio-teaser';
    teaser.innerHTML = `<h2>${icon('audio')}录音课程 <span class="v82-course-title">增删卜易 · 66课</span></h2>`;
    const teaserRanges = [
      { key: '1', label: '01—10课 · 入门', first: 1 },
      { key: '2', label: '11—20课 · 基础', first: 11 },
      { key: '3', label: '21—30课 · 实例', first: 29 },
      { key: '7', label: '61—66课 · 进阶', first: 66 }
    ];
    teaserRanges.forEach((range, index) => {
      const block = document.createElement('div');
      block.className = 'v82-range-preview';
      block.dataset.range = range.key;
      block.innerHTML = `<button type="button" aria-expanded="${index === 2}">${range.label}</button><button type="button" class="v82-preview-lesson" data-v82-lesson="${range.first}">第${range.first}课</button>`;
      const lessonButton = $('.v82-preview-lesson', block);
      lessonButton.hidden = index !== 2;
      $('button:first-child', block).addEventListener('click', () => {
        const open = lessonButton.hidden;
        teaser.querySelectorAll('.v82-preview-lesson').forEach(node => { node.hidden = true; });
        teaser.querySelectorAll('.v82-range-preview>button:first-child').forEach(node => node.setAttribute('aria-expanded', 'false'));
        lessonButton.hidden = !open;
        $('button:first-child', block).setAttribute('aria-expanded', String(open));
      });
      teaser.append(block);
    });
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'v82-catalog-back';
    back.innerHTML = '← 返回学习空间';
    back.addEventListener('click', () => {
      study.classList.remove('v82-catalog-open');
      $('#mediaTabBooks')?.click();
    });
    panel.append(featured, teaser, back, $('#paneBooks'), $('#sharedPlayer'), $('#paneAudio'), $('#paneImages'), $('#paneVideo'));
    layout.append(aside, panel);
    oldHero.after(layout);
    const notes = $('.study-notes', $('#paneBooks'));
    const shelf = $('.shelf-block', $('#paneBooks'));
    if (notes && shelf) notes.before(shelf);

    const syncStudy = () => {
      const books = !$('#paneBooks')?.hidden;
      study.classList.toggle('v82-books-tab', books);
      if (!books) study.classList.remove('v82-catalog-open');
      $('#bookFilters')?.querySelectorAll('[data-filter]').forEach(button => {
        const label = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
        if (button.dataset.filter === '古籍' && label) label.textContent = '六爻古籍';
        if (button.dataset.filter === '参考' && label) label.textContent = '其他书籍';
        if (!button.querySelector('svg')) {
          const iconName = { '朱辰彬': 'i-library', '青岚': 'v82-coins', '古籍': 'i-reader', '参考': 'v82-bookmark' }[button.dataset.filter];
          if (iconName) button.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true"><use href="#${iconName}"></use></svg>`);
        }
      });
    };
    new MutationObserver(syncStudy).observe($('#paneBooks'), { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(syncStudy).observe($('#bookFilters'), { childList: true });
    syncStudy();
    $('#bookFilters').addEventListener('click', event => {
      if (event.target.closest('[data-filter]')) {
        $('#mediaTabBooks')?.click();
        study.classList.add('v82-catalog-open');
      }
    });
    $('#mediaTabs').addEventListener('click', event => {
      if (event.target.closest('[data-media-tab="books"]')) study.classList.remove('v82-catalog-open');
    });

    const syncFeatured = () => {
      const eye = $('#heroEyebrow')?.textContent?.trim() || '';
      const isBook = eye.startsWith('《');
      const title = isBook ? eye : '《古筮真诠》';
      $('#v82FeaturedTitle').textContent = title;
      $('.v82-feature-cover', featured).textContent = title.includes('青岚') ? '青' : '古';
      $('#v82FeaturedMeta').textContent = isBook
        ? (($('#heroQuote')?.textContent || '').split(' · ')[0] || '上次阅读') + ' · 上次阅读'
        : '朱辰彬 · 选读经典';
      featured.setAttribute('aria-label', '继续阅读' + title);
    };
    new MutationObserver(syncFeatured).observe($('#heroEyebrow'), { childList: true, characterData: true, subtree: true });
    syncFeatured();
    featured.addEventListener('click', () => {
      const eye = $('#heroEyebrow')?.textContent?.trim() || '';
      if (eye.startsWith('《')) $('#continueReading')?.click();
      else {
        study.classList.add('v82-catalog-open');
        const book = [...document.querySelectorAll('#shelfOpen [data-book-open]')].find(button => button.dataset.bookOpen === '古筮真诠-朱辰彬')
          || [...document.querySelectorAll('#shelfOpen [data-book-open]')].find(button => button.dataset.bookOpen?.includes('古筮真诠'));
        if (book) book.click();
        else $('#continueReading')?.click();
      }
    });

    function updateTeaserLessons() {
      const lessons = window.CApp?.lessons?.() || [];
      teaser.querySelectorAll('[data-v82-lesson]').forEach(button => {
        const n = Number(button.dataset.v82Lesson);
        const lesson = lessons.find(item => Number(item.n) === n);
        button.textContent = lesson ? `第${n}课 · ${lesson.title || '讲解课'}` : `第${n}课 · 进入课程目录`;
      });
    }
    Promise.resolve(window.__LIUYAO_DEPS).then(updateTeaserLessons);
    teaser.addEventListener('click', event => {
      const button = event.target.closest('[data-v82-lesson]');
      if (!button) return;
      const n = Number(button.dataset.v82Lesson);
      if (window.CApp?.lessons?.().some(item => Number(item.n) === n)) window.CApp.openLesson(n);
      else $('#mediaTabAudio')?.click();
    });

    function lastAudio() {
      try { return JSON.parse(localStorage.getItem('liuyao.v082.lastAudio') || 'null'); } catch { return null; }
    }
    function syncListening() {
      const last = lastAudio();
      $('#v82HomeListenTitle').textContent = last?.title || '增删卜易 · 录音课程';
      $('#v82HomeListenMeta').textContent = last ? '接着听' : '打开课程目录';
      listening.setAttribute('aria-label', last ? `接着听：${last.title}` : '打开录音课程目录');
    }
    syncListening();
    listening.addEventListener('click', () => {
      $('.nav-btn[data-route="study"]')?.click();
      $('#mediaTabAudio')?.click();
      const last = lastAudio();
      if (last?.src) {
        const button = [...document.querySelectorAll('#audioList [data-audio-src]')].find(node => node.dataset.audioSrc === last.src);
        if (button) button.click();
      }
    });
    document.addEventListener('click', event => {
      const button = event.target.closest('#audioList [data-audio-src]');
      if (!button) return;
      const item = { title: button.dataset.audioTitle || '录音课程', src: button.dataset.audioSrc || '' };
      try { localStorage.setItem('liuyao.v082.lastAudio', JSON.stringify(item)); } catch {}
      syncListening();
    });

    document.addEventListener('click', event => {
      const shelfButton = event.target.closest('[data-v82-shelf]');
      if (!shelfButton) return;
      $('.nav-btn[data-route="study"]')?.click();
      $(`#bookFilters [data-filter="${shelfButton.dataset.v82Shelf}"]`)?.click();
    });

    const audioList = $('#audioList');
    let scheduled = false;
    const scheduleAudio = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; decorateAudioRanges(); });
    };
    function decorateAudioRanges() {
      const groups = [...audioList.querySelectorAll('.audio-group')];
      for (const [groupIndex, group] of groups.entries()) {
        if (group.dataset.v82Ranges === '1') continue;
        const rows = [...group.querySelectorAll('.c-audio-row')];
        if (!rows.length) continue;
        group.dataset.v82Ranges = '1';
        const header = $('.audio-group-head', group);
        if (!header) continue;
        const title = header.querySelector('span');
        if (title && title.textContent === '增删课程') title.textContent = `增删卜易 · ${rows.length}课`;
        header.setAttribute('role', 'button');
        header.setAttribute('tabindex', '0');
        header.setAttribute('aria-expanded', String(groupIndex === 0));
        group.classList.toggle('v82-group-closed', groupIndex !== 0);
        const ranges = document.createElement('div');
        ranges.className = 'v82-audio-ranges';
        const keys = new Map();
        rows.forEach((row, index) => {
          const button = $('.audio-item', row);
          const n = Number(button?.dataset.lessonN) || Number((button?.dataset.audioTitle || '').match(/第\s*(\d{1,3})\s*课/)?.[1]) || index + 1;
          const start = Math.floor((n - 1) / 10) * 10 + 1;
          const key = String(start);
          row.dataset.v82Range = key;
          if (!keys.has(key)) keys.set(key, []);
          keys.get(key).push(n);
        });
        const sorted = [...keys.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
        const initial = sorted[0]?.[0];
        group.dataset.v82OpenRange = initial || '';
        sorted.forEach(([key, nums]) => {
          const from = Number(key), to = Math.max(...nums);
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.v82RangeButton = key;
          button.textContent = `${String(from).padStart(2, '0')}—${String(to).padStart(2, '0')}课`;
          button.setAttribute('aria-pressed', String(key === initial));
          ranges.append(button);
        });
        header.after(ranges);
        const applyRange = () => {
          const active = group.dataset.v82OpenRange;
          rows.forEach(row => row.classList.toggle('v82-range-hidden', row.dataset.v82Range !== active));
          ranges.querySelectorAll('[data-v82-range-button]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.v82RangeButton === active)));
        };
        applyRange();
        const toggleGroup = () => {
          const closed = group.classList.toggle('v82-group-closed');
          header.setAttribute('aria-expanded', String(!closed));
        };
        header.addEventListener('click', toggleGroup);
        header.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleGroup(); }
        });
        ranges.addEventListener('click', event => {
          const button = event.target.closest('[data-v82-range-button]');
          if (!button) return;
          group.dataset.v82OpenRange = button.dataset.v82RangeButton;
          group.classList.remove('v82-group-closed');
          header.setAttribute('aria-expanded', 'true');
          applyRange();
        });
      }
    }
    new MutationObserver(scheduleAudio).observe(audioList, { childList: true, subtree: true });
    scheduleAudio();
    audioList.addEventListener('input', event => {
      if (event.target.id !== 'cAudioQuery') return;
      requestAnimationFrame(() => {
        const searching = !!event.target.value.trim();
        audioList.classList.toggle('v82-searching', searching);
        audioList.querySelectorAll('.audio-group').forEach(group => {
          if (searching) { group.classList.remove('v82-group-closed'); $('.audio-group-head', group)?.setAttribute('aria-expanded', 'true'); }
          group.querySelectorAll('.c-audio-row').forEach(row => row.classList.toggle('v82-search-match', searching && !row.hidden));
        });
      });
    });
    const castStage = $('#castStage');
    const castTime = $('#castTime');
    const castFoot = $('#castFoot');
    if (castStage && castTime) {
      castStage.append(castTime);
      if (castFoot) castStage.append(castFoot);
    }
    html.dataset.v082Ready = 'true';
  }

  const start = () => {
    try { boot(); }
    catch (error) {
      html.dataset.v082Error = String(error?.message || error);
      console.error('v0.82 界面初始化失败', error);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
