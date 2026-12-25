(function () {
  try {
    var params = new URLSearchParams(location.search);
    if (window.desktop?.testMode === true && params.get('selftest') === '1') {
      try {
        localStorage.removeItem('liuyaoshu.proto.v1');
        localStorage.removeItem('liuyao.cases.v1');
        localStorage.removeItem('liuyao.cats.v1');
      } catch (e2) { /* noop */ }
    }
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('liuyaoshu.proto.v1') || '{}') || {}; } catch (err) { saved = {}; }
    var rawTheme = params.get('theme') || saved.theme || 'mist';
    var legacyMap = { warm: 'mist', paper: 'mist', jiangnan: 'rain', jade: 'night' };
    var theme = legacyMap[rawTheme] || rawTheme;
    if (!/^(mist|rain|ink|night|maple)$/.test(theme)) theme = 'mist';

    var route = params.get('s') || 'home';
    if (/^(library|reader)$/.test(route)) route = 'study';
    if (!/^(home|study|cast|case|settings)$/.test(route)) route = 'home';

    document.documentElement.setAttribute('data-v090', 'true');
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.route = route;
    if (params.get('still') === '1') document.documentElement.classList.add('still');

    try {
      var ce = console.error;
      console.error = function () {
        try {
          document.documentElement.setAttribute('data-console-error',
            Array.prototype.slice.call(arguments).map(function (a) {
              return (a && a.message) ? a.message : String(a);
            }).join(' | ').slice(0, 240));
        } catch (e2) { /* noop */ }
        try { ce.apply(console, arguments); } catch (e3) { /* noop */ }
      };
    } catch (e) { /* noop */ }
  } catch (err) { /* noop */ }
})();
