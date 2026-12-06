const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../renderer/index.html');
let html = fs.readFileSync(file, 'utf8');
if (!html.includes('data-v083="true"')) throw new Error('Split v0.83 source first');

function replaceOne(pattern, replacement, label) {
  const next = html.replace(pattern, replacement);
  if (next === html) throw new Error(`Could not replace ${label}`);
  html = next;
}

replaceOne(/<aside class="rail" id="rail"[\s\S]*?<\/aside>/, `
  <aside class="rail" id="rail" aria-label="应用导航">
    <nav class="rail-nav" aria-label="主导航">
      <button class="nav-btn" data-route="home" data-nav="home" aria-current="page" title="首页"><svg aria-hidden="true"><use href="#i-home"/></svg><span class="nav-text">首页</span></button>
      <button class="nav-btn" data-route="study" data-nav="study" title="学习空间"><svg aria-hidden="true"><use href="#i-library"/></svg><span class="nav-text">学习空间</span></button>
      <button class="nav-btn" data-route="cast" data-nav="cast" title="排盘"><svg aria-hidden="true"><use href="#i-cast"/></svg><span class="nav-text">排盘</span></button>
      <button class="nav-btn" data-route="case" data-nav="case" title="卦例"><svg aria-hidden="true"><use href="#i-case"/></svg><span class="nav-text">卦例</span></button>
      <button class="nav-btn" data-route="settings" data-nav="settings" title="设置"><svg aria-hidden="true"><use href="#i-settings"/></svg><span class="nav-text">设置</span></button>
    </nav>
  </aside>`, 'rail');

replaceOne(/<header class="topbar" id="topbar">[\s\S]*?<\/header>/, `
    <header class="topbar" id="topbar">
      <button type="button" class="ui-brand" data-route="home" aria-label="六爻书房，返回首页"><img src="v082-assets/bridge-book-logo.png" alt=""><b>六爻书房</b></button>
      <nav class="ui-top-nav" aria-label="平板导航">
        <button type="button" data-route="home" data-nav="home" aria-current="page">首页</button>
        <button type="button" data-route="study" data-nav="study">学习空间</button>
        <button type="button" data-route="cast" data-nav="cast">排盘</button>
        <button type="button" data-route="case" data-nav="case">卦例</button>
        <button type="button" data-route="settings" data-nav="settings">设置</button>
      </nav>
      <button class="tb-search" id="paletteBtn" aria-label="搜索与跳转" aria-keyshortcuts="Control+K Meta+K" title="搜索与跳转"><svg aria-hidden="true"><use href="#i-search"/></svg></button>
    </header>`, 'top bar');

replaceOne(/<!-- ================= 首页 ================= -->[\s\S]*?<!-- ================= 学习空间 ================= -->/, `<!-- ================= 首页 ================= -->
      <section class="view" data-view="home" id="view-home" aria-label="首页">
        <div class="home-body" id="homeBody">
          <div class="home-desk" id="homeDesk">
            <section class="ui-home-hero" aria-labelledby="homeMotto">
              <span class="ui-hero-symbol" aria-hidden="true"><svg viewBox="0 0 64 40"><path d="M4 27c15-13 41-13 56 0M10 34c12-8 32-8 44 0"/><circle cx="32" cy="16" r="3"/></svg></span>
              <h1 id="homeMotto">雨落窗前，卦从心起。</h1>
              <img class="ui-hero-art ui-hero-art-night" src="ui/assets/night-canal.png" alt="">
              <img class="ui-hero-art ui-hero-art-warm" src="ui/assets/warm-bridge.png" alt="">
              <button class="home-cast-cta" id="homeCastCta" data-route="cast" title="开始起卦">开始起卦<svg aria-hidden="true"><use href="#i-arrow"/></svg></button>
            </section>
            <div class="ui-home-next">
              <button class="home-reading ui-next-read" id="homeReading" title="继续阅读">
                <svg aria-hidden="true"><use href="#i-library"/></svg>
                <span class="hr-k">继续读</span>
                <span class="hr-book" id="homeReadingBook">最近阅读</span>
                <span class="hr-meta" id="homeReadingMeta">—</span>
                <span class="ui-next-action">掀开书页 <span aria-hidden="true">→</span></span>
                <span class="hr-pct num" id="homeReadingPct">0%</span>
              </button>
              <div class="ui-next-stack">
                <button type="button" class="ui-next-listen" id="homeListening" aria-label="继续听录音课程">
                  <svg aria-hidden="true"><use href="#i-audio"/></svg>
                  <span class="ui-next-title" id="homeListenTitle">继续听 · 录音课程</span>
                  <span class="ui-next-meta" id="homeListenMeta">打开课程</span>
                  <span class="ui-audio-progress" aria-hidden="true"><i id="homeListenFill"></i></span>
                </button>
                <button class="home-panel ui-next-revisit" id="homeRevisit" title="查看待回访卦例">
                  <svg aria-hidden="true"><use href="#i-case"/></svg>
                  <span class="hp-k">待回访</span>
                  <span class="hp-s" id="homeRevisitS">—</span>
                  <span class="hp-v"><span class="num" id="homeRevisitN">0</span> 条卦例</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= 学习空间 ================= -->`, 'home');

replaceOne(/<div class="filters" id="bookFilters" role="group" aria-label="书架筛选"><\/div>/,
  '<!-- 书架分类在学习空间页头 -->', 'old book filters');
replaceOne(/(<section class="view" data-view="study" id="view-study"[\s\S]*?<\/div>\s*<\/div>)(\s*<div class="hero reveal" id="hero">)/,
  `$1\n        <div class="ui-study-categories"><h2>书架分类</h2><div class="filters" id="bookFilters" role="group" aria-label="书架筛选"></div></div>$2`, 'study categories');

replaceOne(/<div class="theme-cards" id="themeCards">[\s\S]*?<\/div>\s*<\/section>/, `
            <div class="theme-cards" id="themeCards">
              <button type="button" class="theme-card" data-theme-opt="warm" aria-pressed="true">
                <span class="theme-art ui-warm-swatch" aria-hidden="true"><i></i></span>
                <span class="theme-name">纸墨一问 <span class="cur">当前</span></span>
                <span class="theme-desc">暖纸色 · 浓墨字 · 朱砂点睛</span>
              </button>
              <button type="button" class="theme-card" data-theme-opt="night" aria-pressed="false">
                <span class="theme-art ui-night-swatch" aria-hidden="true"><i></i></span>
                <span class="theme-name">夜墨灯影 <span class="cur">当前</span></span>
                <span class="theme-desc">夜墨底 · 纸色字 · 灯金点睛</span>
              </button>
            </div>
            </section>`, 'two themes');

html = html.replace('主题、背景、字体、同步与更新', '主题、背景、字体、同步与资料');
html = html.replace('v0.8.2', 'v0.8.3').replace('v0.8.2', 'v0.8.3');
html = html.replace('阅读页跟随主题：纸本与江南为纸面，墨玉为深色纸面。划线与批注只存本机，刷新后仍在。', '阅读页跟随纸墨一问或夜墨灯影。划线与批注保存在本机。');
html = html.replace('title="仅江南主题；移动端为静态雨纹"', 'title="水墨雨丝效果"');
fs.writeFileSync(file, html, 'utf8');
console.log(`Rebuilt static markup: ${Buffer.byteLength(html)} bytes`);
