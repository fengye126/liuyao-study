/* ==========================================================================
   六爻书房 · 卦象画线标注工具（箭头 / 水平横线 / 直线 / 自由曲线 · 随机编辑展示）
   - 基于相对比例坐标（0~1），窗口缩放或跨小盘展示不偏移、不变形
   - 编辑态下支持绘制、点选、拖动整体或两端端点、实/虚线、多色切换、撤销、清空
   - 退出编辑态后自动穿透（pointer-events: none），不影响点击星煞与爻行
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var NS = 'http://www.w3.org/2000/svg';

  var COLORS = [
    { id: 'cinnabar', name: '朱砂', hex: '#B23327' },
    { id: 'ink', name: '松烟', hex: '#1F2522' },
    { id: 'pine', name: '青黛', hex: '#23584A' },
    { id: 'amber', name: '琥珀', hex: '#B58020' }
  ];

  var TOOLS = [
    { id: 'arrow', label: '箭头' },
    { id: 'hline', label: '横线' },
    { id: 'line', label: '直线' },
    { id: 'pen', label: '曲线' },
    { id: 'select', label: '调整' }
  ];

  function uid() {
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function cloneList(arr) {
    try { return JSON.parse(JSON.stringify(arr || [])); } catch (e) { return []; }
  }

  function clamp01(v) {
    return Math.max(0.005, Math.min(0.995, v));
  }

  function distToSeg(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
    var t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function createBoard(opts) {
    var stage = opts.stage;
    var toggleBtn = opts.toggleBtn;
    var onSave = opts.onSave || null;
    if (!stage) return null;

    var state = {
      items: cloneList(opts.initialItems),
      active: false,
      hidden: false,
      tool: 'arrow',
      color: '#B23327',
      dashed: false,
      selectedId: null,
      width: 800,
      height: 400
    };

    stage.classList.add('pdraw-host');

    /* 清理同一 stage 上旧挂接实例 */
    var oldBar = stage.querySelector(':scope > .pdraw-toolbar');
    if (oldBar) oldBar.remove();
    var oldSvg = stage.querySelector(':scope > .pdraw-svg');
    if (oldSvg) oldSvg.remove();

    var toolbar = document.createElement('div');
    toolbar.className = 'pdraw-toolbar';
    toolbar.hidden = true;
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', '画线标注工具栏');

    var toolsHTML = TOOLS.map(function (t) {
      return '<button type="button" class="pdraw-btn' + (t.id === state.tool ? ' is-on' : '') + '" data-pdraw-tool="' + t.id + '">' + t.label + '</button>';
    }).join('');
    var colorsHTML = COLORS.map(function (c) {
      return '<button type="button" class="pdraw-color' + (c.hex === state.color ? ' is-on' : '') + '" data-pdraw-color="' + c.hex + '" title="' + c.name + '" aria-label="' + c.name + '"><i style="background:' + c.hex + '"></i></button>';
    }).join('');

    toolbar.innerHTML =
      '<div class="pdraw-group">' + toolsHTML + '</div>' +
      '<span class="pdraw-sep" aria-hidden="true"></span>' +
      '<div class="pdraw-group">' +
        '<button type="button" class="pdraw-btn" data-pdraw-dash="toggle" aria-pressed="false" title="切换实线/虚线">虚线</button>' +
      '</div>' +
      '<span class="pdraw-sep" aria-hidden="true"></span>' +
      '<div class="pdraw-colors">' + colorsHTML + '</div>' +
      '<span class="pdraw-sep" aria-hidden="true"></span>' +
      '<div class="pdraw-group">' +
        '<button type="button" class="pdraw-btn" data-pdraw-act="del" disabled title="删除选中线条">删选</button>' +
        '<button type="button" class="pdraw-btn" data-pdraw-act="undo" title="撤销上一笔">撤销</button>' +
        '<button type="button" class="pdraw-btn" data-pdraw-act="eye" aria-pressed="false" title="临时隐藏或显示线条">隐藏</button>' +
        '<button type="button" class="pdraw-btn is-danger" data-pdraw-act="clear" title="清空全部画线">清空</button>' +
        '<button type="button" class="pdraw-btn is-done" data-pdraw-act="done">完成</button>' +
      '</div>';

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'pdraw-svg');
    svg.setAttribute('aria-hidden', 'true');

    var defs = document.createElementNS(NS, 'defs');
    COLORS.forEach(function (c) {
      var m = document.createElementNS(NS, 'marker');
      m.setAttribute('id', 'pdraw-arr-' + c.id + '-' + (opts.scopeId || 'main'));
      m.setAttribute('viewBox', '0 0 10 10');
      m.setAttribute('refX', '8.2');
      m.setAttribute('refY', '5');
      m.setAttribute('markerWidth', '6.5');
      m.setAttribute('markerHeight', '6.5');
      m.setAttribute('orient', 'auto-start-reverse');
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M 1 1.5 L 9 5 L 1 8.5 z');
      path.setAttribute('fill', c.hex);
      m.appendChild(path);
      defs.appendChild(m);
    });
    svg.appendChild(defs);

    var layer = document.createElementNS(NS, 'g');
    layer.setAttribute('class', 'pdraw-layer');
    svg.appendChild(layer);

    var handlesLayer = document.createElementNS(NS, 'g');
    handlesLayer.setAttribute('class', 'pdraw-handles');
    svg.appendChild(handlesLayer);

    stage.insertBefore(toolbar, stage.firstChild);
    stage.appendChild(svg);

    function markerFor(hex) {
      var found = COLORS.find(function (c) { return c.hex === hex; }) || COLORS[0];
      return 'url(#pdraw-arr-' + found.id + '-' + (opts.scopeId || 'main') + ')';
    }

    function syncSize() {
      var rect = stage.getBoundingClientRect();
      var w = Math.max(100, Math.round(rect.width || stage.clientWidth || 800));
      var h = Math.max(100, Math.round(rect.height || stage.clientHeight || 400));
      state.width = w;
      state.height = h;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    }

    function notifySave() {
      if (typeof onSave === 'function') {
        try { onSave(cloneList(state.items)); } catch (e) {}
      }
    }

    function render() {
      syncSize();
      svg.style.display = state.hidden ? 'none' : '';
      svg.classList.toggle('is-editing', state.active);
      svg.classList.toggle('is-select', state.active && state.tool === 'select');
      toolbar.hidden = !state.active;
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', state.active ? 'true' : 'false');
        if (!opts.keepToggleLabel) {
          toggleBtn.textContent = state.active ? '退出画线' : (state.items.length ? '画线标注(' + state.items.length + ')' : '画线标注');
        }
      }

      var delBtn = toolbar.querySelector('[data-pdraw-act="del"]');
      if (delBtn) delBtn.disabled = !state.selectedId;
      var undoBtn = toolbar.querySelector('[data-pdraw-act="undo"]');
      if (undoBtn) undoBtn.disabled = !state.items.length;
      var eyeBtn = toolbar.querySelector('[data-pdraw-act="eye"]');
      if (eyeBtn) {
        eyeBtn.setAttribute('aria-pressed', state.hidden ? 'true' : 'false');
        eyeBtn.textContent = state.hidden ? '显示' : '隐藏';
      }

      layer.innerHTML = '';
      handlesLayer.innerHTML = '';
      var W = state.width, H = state.height;

      state.items.forEach(function (it) {
        var isSel = state.active && state.selectedId === it.id;
        var el;
        if (it.type === 'pen') {
          var pts = (it.points || []).map(function (p) {
            return (p[0] * W).toFixed(1) + ',' + (p[1] * H).toFixed(1);
          }).join(' ');
          el = document.createElementNS(NS, 'polyline');
          el.setAttribute('points', pts);
          el.setAttribute('fill', 'none');
        } else {
          el = document.createElementNS(NS, 'line');
          el.setAttribute('x1', (it.x1 * W).toFixed(1));
          el.setAttribute('y1', (it.y1 * H).toFixed(1));
          el.setAttribute('x2', (it.x2 * W).toFixed(1));
          el.setAttribute('y2', (it.y2 * H).toFixed(1));
          if (it.type === 'arrow') {
            el.setAttribute('marker-end', markerFor(it.color));
          }
        }
        el.setAttribute('stroke', it.color || '#B23327');
        el.setAttribute('stroke-width', isSel ? '3.2' : '2.4');
        el.setAttribute('stroke-linecap', 'round');
        el.setAttribute('stroke-linejoin', 'round');
        if (it.dashed) el.setAttribute('stroke-dasharray', '7 5');
        if (isSel) el.setAttribute('class', 'is-selected');
        el.dataset.id = it.id;
        layer.appendChild(el);

        if (isSel && it.type !== 'pen') {
          [
            { role: 'p1', x: it.x1 * W, y: it.y1 * H },
            { role: 'p2', x: it.x2 * W, y: it.y2 * H }
          ].forEach(function (hd) {
            var c = document.createElementNS(NS, 'circle');
            c.setAttribute('cx', hd.x.toFixed(1));
            c.setAttribute('cy', hd.y.toFixed(1));
            c.setAttribute('r', '6');
            c.setAttribute('class', 'pdraw-handle');
            c.dataset.id = it.id;
            c.dataset.role = hd.role;
            handlesLayer.appendChild(c);
          });
        }
      });
    }

    function toNorm(ev) {
      var rect = svg.getBoundingClientRect();
      var w = Math.max(1, rect.width);
      var h = Math.max(1, rect.height);
      return {
        x: clamp01((ev.clientX - rect.left) / w),
        y: clamp01((ev.clientY - rect.top) / h),
        px: ev.clientX - rect.left,
        py: ev.clientY - rect.top
      };
    }

    function hitTest(px, py) {
      var W = state.width, H = state.height;
      for (var i = state.items.length - 1; i >= 0; i--) {
        var it = state.items[i];
        if (it.type === 'pen') {
          var pts = it.points || [];
          for (var j = 1; j < pts.length; j++) {
            if (distToSeg(px, py, pts[j - 1][0] * W, pts[j - 1][1] * H, pts[j][0] * W, pts[j][1] * H) <= 9) {
              return it;
            }
          }
        } else {
          if (distToSeg(px, py, it.x1 * W, it.y1 * H, it.x2 * W, it.y2 * H) <= 9) {
            return it;
          }
        }
      }
      return null;
    }

    var drag = null;

    svg.addEventListener('pointerdown', function (e) {
      if (!state.active || state.hidden) return;
      e.preventDefault();
      syncSize();
      var pt = toNorm(e);

      /* 若点到选中线条的端点手柄，直接调整端点 */
      var handleEl = e.target.closest ? e.target.closest('.pdraw-handle') : null;
      if (handleEl) {
        var hitItem = state.items.find(function (x) { return x.id === handleEl.dataset.id; });
        if (hitItem) {
          drag = { mode: handleEl.dataset.role, item: hitItem, startX: pt.x, startY: pt.y };
          try { svg.setPointerCapture(e.pointerId); } catch (err) {}
          return;
        }
      }

      if (state.tool === 'select') {
        var hit = hitTest(pt.px, pt.py);
        state.selectedId = hit ? hit.id : null;
        if (hit) {
          drag = {
            mode: 'move',
            item: hit,
            startX: pt.x,
            startY: pt.y,
            orig: cloneList(hit)
          };
          try { svg.setPointerCapture(e.pointerId); } catch (err) {}
        }
        render();
        return;
      }

      /* 绘制模式：创建新线条 */
      var item;
      if (state.tool === 'pen') {
        item = {
          id: uid(),
          type: 'pen',
          color: state.color,
          dashed: state.dashed,
          points: [[pt.x, pt.y]]
        };
      } else {
        item = {
          id: uid(),
          type: state.tool,
          color: state.color,
          dashed: state.dashed,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y
        };
      }
      state.items.push(item);
      state.selectedId = item.id;
      drag = { mode: 'draw', item: item };
      try { svg.setPointerCapture(e.pointerId); } catch (err) {}
      render();
    });

    svg.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var pt = toNorm(e);
      var it = drag.item;
      if (drag.mode === 'draw') {
        if (it.type === 'pen') {
          var last = it.points[it.points.length - 1];
          if (!last || Math.hypot((pt.x - last[0]) * state.width, (pt.y - last[1]) * state.height) > 4) {
            it.points.push([pt.x, pt.y]);
          }
        } else if (it.type === 'hline') {
          it.x2 = pt.x;
          it.y2 = it.y1;
        } else {
          if (e.shiftKey) {
            var dx = (pt.x - it.x1) * state.width;
            var dy = (pt.y - it.y1) * state.height;
            if (Math.abs(dx) > Math.abs(dy) * 1.8) {
              it.x2 = pt.x; it.y2 = it.y1;
            } else if (Math.abs(dy) > Math.abs(dx) * 1.8) {
              it.x2 = it.x1; it.y2 = pt.y;
            } else {
              it.x2 = pt.x; it.y2 = pt.y;
            }
          } else {
            it.x2 = pt.x;
            it.y2 = pt.y;
          }
        }
      } else if (drag.mode === 'p1') {
        it.x1 = pt.x;
        it.y1 = it.type === 'hline' ? it.y2 : pt.y;
      } else if (drag.mode === 'p2') {
        it.x2 = pt.x;
        it.y2 = it.type === 'hline' ? it.y1 : pt.y;
      } else if (drag.mode === 'move') {
        var ddx = pt.x - drag.startX;
        var ddy = pt.y - drag.startY;
        var o = drag.orig;
        if (it.type === 'pen') {
          it.points = (o.points || []).map(function (p) {
            return [clamp01(p[0] + ddx), clamp01(p[1] + ddy)];
          });
        } else {
          it.x1 = clamp01(o.x1 + ddx);
          it.y1 = clamp01(o.y1 + ddy);
          it.x2 = clamp01(o.x2 + ddx);
          it.y2 = clamp01(o.y2 + ddy);
        }
      }
      render();
    });

    function endDrag() {
      if (!drag) return;
      var it = drag.item;
      if (drag.mode === 'draw') {
        if (it.type === 'pen') {
          if (!it.points || it.points.length < 2) {
            state.items = state.items.filter(function (x) { return x.id !== it.id; });
            state.selectedId = null;
          }
        } else {
          var pxLen = Math.hypot((it.x2 - it.x1) * state.width, (it.y2 - it.y1) * state.height);
          if (pxLen < 8) {
            state.items = state.items.filter(function (x) { return x.id !== it.id; });
            state.selectedId = null;
          }
        }
      }
      drag = null;
      render();
      notifySave();
    }
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    toolbar.addEventListener('click', function (e) {
      var tBtn = e.target.closest('[data-pdraw-tool]');
      if (tBtn) {
        state.tool = tBtn.getAttribute('data-pdraw-tool');
        toolbar.querySelectorAll('[data-pdraw-tool]').forEach(function (b) {
          b.classList.toggle('is-on', b === tBtn);
        });
        render();
        return;
      }
      var cBtn = e.target.closest('[data-pdraw-color]');
      if (cBtn) {
        state.color = cBtn.getAttribute('data-pdraw-color');
        toolbar.querySelectorAll('[data-pdraw-color]').forEach(function (b) {
          b.classList.toggle('is-on', b === cBtn);
        });
        if (state.selectedId) {
          var sel = state.items.find(function (x) { return x.id === state.selectedId; });
          if (sel) { sel.color = state.color; render(); notifySave(); }
        }
        return;
      }
      var dashBtn = e.target.closest('[data-pdraw-dash]');
      if (dashBtn) {
        state.dashed = !state.dashed;
        dashBtn.setAttribute('aria-pressed', state.dashed ? 'true' : 'false');
        dashBtn.classList.toggle('is-on', state.dashed);
        if (state.selectedId) {
          var sel2 = state.items.find(function (x) { return x.id === state.selectedId; });
          if (sel2) { sel2.dashed = state.dashed; render(); notifySave(); }
        }
        return;
      }
      var actBtn = e.target.closest('[data-pdraw-act]');
      if (!actBtn) return;
      var act = actBtn.getAttribute('data-pdraw-act');
      if (act === 'del' && state.selectedId) {
        state.items = state.items.filter(function (x) { return x.id !== state.selectedId; });
        state.selectedId = null;
        render(); notifySave();
      } else if (act === 'undo') {
        state.items.pop();
        state.selectedId = null;
        render(); notifySave();
      } else if (act === 'eye') {
        state.hidden = !state.hidden;
        render();
      } else if (act === 'clear') {
        state.items = [];
        state.selectedId = null;
        render(); notifySave();
      } else if (act === 'done') {
        state.active = false;
        state.selectedId = null;
        render();
      }
    });

    if (toggleBtn && !toggleBtn.dataset.pdrawBound) {
      toggleBtn.dataset.pdrawBound = '1';
      toggleBtn.addEventListener('click', function () {
        state.active = !state.active;
        if (state.active && state.hidden) state.hidden = false;
        if (!state.active) state.selectedId = null;
        render();
      });
    }

    if (window.ResizeObserver) {
      try {
        new ResizeObserver(function () {
          if (state.items.length || state.active) render();
        }).observe(stage);
      } catch (e) {}
    }

    render();

    return {
      render: render,
      setActive: function (v) { state.active = !!v; render(); },
      exportData: function () { return cloneList(state.items); },
      loadData: function (arr) {
        state.items = cloneList(arr);
        state.selectedId = null;
        render();
      },
      clear: function () {
        state.items = [];
        state.selectedId = null;
        state.active = false;
        render();
      },
      removeSelected: function () {
        if (!state.selectedId || !state.active) return false;
        state.items = state.items.filter(function (x) { return x.id !== state.selectedId; });
        state.selectedId = null;
        render();
        notifySave();
        return true;
      }
    };
  }

  var mainBoard = null;
  var caseBoard = null;

  function bootMainBoard() {
    var stage = $('#plateDrawStage');
    var btn = $('#v100DrawToggle');
    if (!stage || !btn) return;
    mainBoard = createBoard({
      stage: stage,
      toggleBtn: btn,
      scopeId: 'main'
    });
  }

  function mountCaseBoard(caseObj) {
    var detail = $('#caseDetail');
    if (!detail || detail.hidden || !caseObj) return;
    var mp = detail.querySelector('.mini-plate');
    var scroll = mp ? mp.querySelector('.plate6-scroll') : null;
    if (!mp || !scroll) return;

    var head = mp.querySelector('.mp-head');
    var btn = mp.querySelector('.pdraw-case-btn');
    if (head && !btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost btn-sm pdraw-case-btn';
      btn.textContent = (caseObj.drawings && caseObj.drawings.length) ? ('标注(' + caseObj.drawings.length + ')') : '画线标注';
      head.appendChild(btn);
    }

    caseBoard = createBoard({
      stage: scroll,
      toggleBtn: btn,
      scopeId: 'case',
      initialItems: caseObj.drawings || [],
      onSave: function (items) {
        caseObj.drawings = items;
        if (window.CApp && typeof window.CApp.cases === 'function' && window.CSaveCasesNow) {
          var list = window.CApp.cases();
          for (var i = 0; i < list.length; i++) {
            if (list[i].id === caseObj.id) {
              list[i].drawings = items;
              break;
            }
          }
          window.CSaveCasesNow(list);
        }
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Delete' || e.key === 'Backspace') && document.activeElement && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      if (mainBoard && mainBoard.removeSelected()) e.preventDefault();
      else if (caseBoard && caseBoard.removeSelected()) e.preventDefault();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      var activeBar = $('.pdraw-toolbar:not([hidden])');
      if (activeBar) {
        var u = activeBar.querySelector('[data-pdraw-act="undo"]');
        if (u && !u.disabled) { e.preventDefault(); u.click(); }
      }
    }
  });

  function init() {
    bootMainBoard();
    /* 新排盘确认成卦时清空上一卦遗留的画线 */
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#castConfirm')) {
        if (mainBoard) mainBoard.clear();
      }
    }, true);

    /* 当卦例详情渲染完成后自动挂接该卦例保存的画线 */
    var cd = $('#caseDetail');
    if (cd) {
      new MutationObserver(function () {
        if (cd.hidden) return;
        var favBtn = cd.querySelector('[data-case-fav]');
        var id = favBtn ? favBtn.getAttribute('data-id') : '';
        if (!id || !window.CApp || typeof window.CApp.cases !== 'function') return;
        var cur = window.CApp.cases().find(function (x) { return String(x.id) === String(id); });
        if (cur) setTimeout(function () { mountCaseBoard(cur); }, 20);
      }).observe(cd, { childList: true });
    }
  }

  window.__plateDraw = {
    exportData: function () { return mainBoard ? mainBoard.exportData() : []; },
    clear: function () { if (mainBoard) mainBoard.clear(); },
    mountCase: mountCaseBoard
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
