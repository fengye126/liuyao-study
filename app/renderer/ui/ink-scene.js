(() => {
  'use strict';
  const root = document.documentElement;
  const painting = document.getElementById('v090InkPainting');
  const weather = document.getElementById('inkWeather');
  const context = weather.getContext('2d');
  const picker = document.querySelector('.scene-picker');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const choices = [...document.querySelectorAll('#themeCards [data-theme-opt]')];
  const caption = document.createElement('span');
  picker.append(caption);
  const buttons = choices.map(card => {
    const button = document.createElement('button');
    const name = card.querySelector('.theme-name').firstChild.textContent.trim();
    button.title = name;
    button.setAttribute('aria-label', name);
    button.dataset.scene = card.dataset.themeOpt;
    button.onclick = () => card.click();
    picker.append(button);
    return button;
  });

  // 先天方位，南上东左。每卦由外向内绘制上、中、初爻。
  const trigrams = [
    ['乾','111'], ['巽','110'], ['坎','010'], ['艮','100'],
    ['坤','000'], ['震','001'], ['离','101'], ['兑','011']
  ];
  const ring = painting.querySelector('.trigrams');
  trigrams.forEach(([name, lines], index) => {
    const group = document.createElement('span');
    group.dataset.gua = name;
    group.style.setProperty('--angle', index * 45 + 'deg');
    for (const line of lines) {
      const bar = document.createElement('i');
      if (line === '0') bar.className = 'yin';
      group.append(bar);
    }
    ring.append(group);
  });
  const thumbnail = document.querySelector('[data-theme-opt=mist] .theme-art');
  thumbnail.append(ring.cloneNode(true));

  function fadePrevious() {
    if (reduce.matches || root.classList.contains('still') || root.dataset.route !== 'home') return;
    document.querySelector('.previous-scene')?.remove();
    const previous = painting.cloneNode(true);
    previous.removeAttribute('id');
    previous.className = 'previous-scene';
    previous.dataset.scene = root.dataset.theme;
    previous.style.backgroundImage = getComputedStyle(painting).backgroundImage;
    painting.after(previous);
    const fade = previous.animate([{opacity: 1}, {opacity: 0}], {
      duration: 620, easing: 'cubic-bezier(.22,1,.36,1)'
    });
    fade.onfinish = () => previous.remove();
  }
  window.inkScene = {fadePrevious};

  // Canvas 只画前景的雨、雪、风叶与水纹。内页收至页边，窗口隐藏或减弱动效时暂停。
  const marks = Array.from({length: 96}, () => ({
    x: Math.random(), y: Math.random(), speed: .4 + Math.random() * .6, phase: Math.random() * 6.28
  }));
  let frame, last = 0;
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const interior = root.dataset.route !== 'home';
    if (now - last < (interior ? 80 : 40)) return;
    last = now;
    const {width, height} = weather;
    const theme = root.dataset.theme;
    const seconds = now / 1000;
    context.clearRect(0, 0, width, height);
    const water = theme === 'night' || theme === 'mist';
    const count = water ? 9 : theme === 'ink' ? 13 : marks.length;
    for (let index = 0; index < count; index++) {
      const mark = marks[index];
      const t = seconds * mark.speed;
      const x = width * (interior ? mark.x : .4 + .6 * mark.x);
      if (interior && x > width * .16 && x < width * .83) continue;
      context.beginPath();
      if (water) {
        const age = (mark.y + t / 5) % 1;
        context.strokeStyle = theme === 'night' ? 'white' : '#162124';
        context.globalAlpha = Math.sin(age * Math.PI) * .18;
        context.ellipse(x, height * (.79 + mark.phase * .03), 4 + age * 42, 1 + age * 4, 0, 0, 2 * Math.PI);
        context.stroke();
      } else if (theme === 'rain') {
        const y = height * ((mark.y + t * .65) % 1);
        context.strokeStyle = '#142b33';
        context.globalAlpha = .16 * mark.speed;
        context.moveTo(x - y * .14, y);
        context.lineTo(x - y * .14 - 2, y + 15);
        context.stroke();
      } else {
        const leaf = theme === 'ink';
        const y = height * ((mark.y + t * .065) % 1);
        context.fillStyle = leaf ? '#142f28' : '#fff';
        context.globalAlpha = leaf ? .42 : .8;
        context.ellipse(x + Math.sin(t + mark.phase) * 38, y, leaf ? 7 : 2, 1.5, t + mark.phase, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  // 保留挂历中的完整干支信息，首页仅展示日期与节气。
  const details = document.querySelector('.calendar-details');
  const pillars = document.querySelector('#v090HomePillars');
  const xun = document.querySelector('#v090HomeXun');
  function calendarDetails() {
    details.textContent = [pillars.textContent, xun.textContent].filter(Boolean).join(' · ');
  }
  const dateWatch = new MutationObserver(calendarDetails);
  for (const field of [pillars, xun]) dateWatch.observe(field, {childList:true,subtree:true,characterData:true});
  calendarDetails();
  const shortcuts = [...document.querySelectorAll('[data-setting-jump]')];
  function syncSection() {
    if (root.dataset.route !== 'settings') return;
    const tops = shortcuts.map(button => document.getElementById(button.dataset.settingJump)?.getBoundingClientRect().top);
    const active = tops.findIndex(top => top > 50 && top < 200);
    shortcuts.forEach((button,index) => {
      if (index === active) button.setAttribute('aria-current','location');
      else button.removeAttribute('aria-current');
    });
  }
  document.addEventListener('liuyao:view', syncSection);
  addEventListener('scroll', syncSection, {passive:true});
  function refresh() {
    const active = buttons.find(button => button.dataset.scene === root.dataset.theme);
    caption.textContent = active?.title || '';
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button === active)));
    cancelAnimationFrame(frame);
    weather.width = innerWidth;
    weather.height = innerHeight;
    if (!document.hidden && !reduce.matches &&
        !root.matches('.still,.bg-user,.bg-off,.bg-empty')) frame = requestAnimationFrame(draw);
  }
  new MutationObserver(refresh).observe(root, {attributes:true, attributeFilter:['data-theme','data-route','class']});
  addEventListener('resize', refresh);
  document.addEventListener('visibilitychange', refresh);
  reduce.addEventListener('change', refresh);
  refresh();
})();
