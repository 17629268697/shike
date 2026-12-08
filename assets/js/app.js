/* 食刻 · 应用逻辑 */
(function () {
  'use strict';

  var RECIPES = window.RECIPES || [];
  var BY_ID = {};
  RECIPES.forEach(function (r) { BY_ID[r.id] = r; });

  var STORE_HISTORY = 'shike.history.v1';
  var STORE_PLAN = 'shike.plan.v1';
  var STORE_FAV = 'shike.favorites.v1';

  var CUISINES = ['全部', '川菜', '粤菜', '鲁菜', '苏菜', '浙菜', '闽菜', '湘菜', '徽菜', '东北菜', '家常菜'];
  var CUISINE_STYLE = {
    '川菜': ['#C2472F', '#8B2D1C'],
    '粤菜': ['#3E6A4F', '#284835'],
    '鲁菜': ['#B57A3C', '#86501F'],
    '苏菜': ['#5B7C8D', '#3A5361'],
    '浙菜': ['#4E7C78', '#31534F'],
    '闽菜': ['#C07A3E', '#8C5024'],
    '湘菜': ['#B53A2E', '#79231A'],
    '徽菜': ['#7A5B45', '#523C2C'],
    '东北菜': ['#6B7245', '#484E2D'],
    '家常菜': ['#A9673F', '#78462A']
  };
  var DIFFICULTY = { 1: '简单', 2: '适中', 3: '进阶' };
  var SPICY = { 0: '清淡', 1: '微辣', 2: '中辣' };
  var ROLE_LABEL = { meat: '荤菜', mixed: '半荤', veg: '素菜', soup: '汤羹', staple: '主食', breakfast: '早餐' };
  var MEAL_META = {
    breakfast: { name: '早餐', time: '07:00 — 09:00' },
    lunch: { name: '午餐', time: '11:30 — 13:00' },
    dinner: { name: '晚餐', time: '17:30 — 19:00' }
  };
  var HOT_SEARCH = ['宫保鸡丁', '番茄炒蛋', '红烧肉', '清蒸鲈鱼', '麻婆豆腐', '酸辣土豆丝', '可乐鸡翅', '番茄牛腩'];
  var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  var ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    pot: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M2 12h2M20 12h2M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2l-1.2-1.1C6 14.8 3 12.1 3 8.8 3 6.1 5.1 4 7.7 4c1.5 0 3 .7 4.3 2.1C13.3 4.7 14.8 4 16.3 4 18.9 4 21 6.1 21 8.8c0 3.3-3 6-7.8 10.3z"/></svg>'
  };

  var viewEl = document.getElementById('view');
  var state = { query: '', cuisine: '全部', plan: null, backTo: '#/home', servings: 2, pointer: null, favorites: loadFavorites() };
  var toastTimer = null;
  var sectionObserver = null;

  /* ---------------- 工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function dateLabel() {
    var d = new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEK[d.getDay()];
  }
  function formatAmount(qty, unit, factor) {
    if (qty == null) return '适量';
    var v = qty * factor;
    if (unit === '克' || unit === '毫升') {
      v = v >= 100 ? Math.round(v / 5) * 5 : (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
    } else {
      v = Math.round(v * 100) / 100;
    }
    return (Math.round(v * 10) / 10) + (unit ? ' ' + unit : '');
  }
  function cuisineColors(name) {
    return CUISINE_STYLE[name] || ['#8A7C6A', '#5F5549'];
  }
  function thumbStyle(name) {
    var c = cuisineColors(name);
    return 'background:linear-gradient(145deg,' + c[0] + ',' + c[1] + ')';
  }
  function normalize(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '');
  }
  function hashCode(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function timeAgo(ts) {
    var now = Date.now();
    var diff = Math.max(0, now - ts);
    var d = new Date(ts);
    var today = new Date();
    var sameDay = d.toDateString() === today.toDateString();
    var yest = new Date(today.getTime() - 86400000);
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    if (sameDay) return pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === yest.toDateString()) return '昨天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function hl(text, q) {
    if (!q) return esc(text);
    var idx = normalize(text).indexOf(normalize(q));
    if (idx < 0) return esc(text);
    return esc(text.slice(0, idx)) + '<em>' + esc(text.slice(idx, idx + q.replace(/\s/g, '').length)) + '</em>' + esc(text.slice(idx + q.replace(/\s/g, '').length));
  }
  function scrollTop() { window.scrollTo(0, 0); }

  function toast(msg, actionLabel, actionFn) {
    var el = document.getElementById('toast');
    clearTimeout(toastTimer);
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button type="button" id="toast-action">' + esc(actionLabel) + '</button>' : '');
    el.classList.add('show');
    if (actionLabel) {
      var btn = document.getElementById('toast-action');
      btn.addEventListener('click', function () {
        hideToast();
        if (actionFn) actionFn();
      });
    }
    toastTimer = setTimeout(hideToast, actionLabel ? 5000 : 2200);
  }
  function hideToast() {
    var el = document.getElementById('toast');
    if (el) el.classList.remove('show');
  }
  function askConfirm(opts) {
    return new Promise(function (resolve) {
      var root = document.getElementById('dialog-root');
      root.innerHTML =
        '<div class="dialog-mask"><div class="dialog" role="dialog" aria-modal="true">' +
        '<h3>' + esc(opts.title) + '</h3><p>' + esc(opts.text || '') + '</p>' +
        '<div class="dialog-actions"><button type="button" class="cancel">取消</button>' +
        '<button type="button" class="confirm ' + (opts.danger === false ? 'green' : '') + '">' + esc(opts.confirmText || '确定') + '</button></div>' +
        '</div></div>';
      var mask = root.firstChild;
      function close(val) { root.innerHTML = ''; resolve(val); }
      mask.addEventListener('click', function (e) { if (e.target === mask) close(false); });
      mask.querySelector('.cancel').addEventListener('click', function () { close(false); });
      mask.querySelector('.confirm').addEventListener('click', function () { close(true); });
    });
  }

  /* ---------------- 本地存储 ---------------- */
  function loadHistory() {
    try {
      var arr = JSON.parse(localStorage.getItem(STORE_HISTORY) || '[]');
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (x) { return x && BY_ID[x.id]; })
        .map(function (x) { return { id: x.id, count: x.count || 1, firstAt: x.firstAt || x.lastAt || Date.now(), lastAt: x.lastAt || Date.now() }; })
        .sort(function (a, b) { return b.lastAt - a.lastAt; });
    } catch (e) { return []; }
  }
  function saveHistory(arr) {
    try { localStorage.setItem(STORE_HISTORY, JSON.stringify(arr.slice(0, 100))); } catch (e) {}
  }
  function recordView(id) {
    var r = BY_ID[id];
    if (!r) return;
    var arr = loadHistory();
    var now = Date.now();
    var found = null;
    for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) { found = arr[i]; break; } }
    if (found) { found.count += 1; found.lastAt = now; }
    else { arr.push({ id: id, count: 1, firstAt: now, lastAt: now }); }
    arr.sort(function (a, b) { return b.lastAt - a.lastAt; });
    saveHistory(arr);
  }
  function savePlan(plan) {
    try { localStorage.setItem(STORE_PLAN, JSON.stringify(plan)); } catch (e) {}
  }
  function loadPlan() {
    try {
      var p = JSON.parse(localStorage.getItem(STORE_PLAN) || 'null');
      if (!p || p.date !== todayKey() || !p.meals) return null;
      var keys = ['breakfast', 'lunch', 'dinner'];
      for (var i = 0; i < keys.length; i++) {
        var ids = p.meals[keys[i]];
        if (!Array.isArray(ids) || !ids.length) return null;
        for (var j = 0; j < ids.length; j++) { if (!BY_ID[ids[j]]) return null; }
      }
      return p;
    } catch (e) { return null; }
  }
  function loadFavorites() {
    try {
      var obj = JSON.parse(localStorage.getItem(STORE_FAV) || '{}');
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
      var out = {};
      Object.keys(obj).forEach(function (k) {
        if (BY_ID[k]) out[k] = obj[k] || Date.now();
      });
      return out;
    } catch (e) { return {}; }
  }
  function saveFavorites(obj) {
    try { localStorage.setItem(STORE_FAV, JSON.stringify(obj)); } catch (e) {}
  }
  function isFavorite(id) {
    return !!(state.favorites && state.favorites[id]);
  }
  function toggleFavorite(id) {
    if (!BY_ID[id]) return false;
    if (state.favorites[id]) {
      delete state.favorites[id];
      saveFavorites(state.favorites);
      return false;
    }
    state.favorites[id] = Date.now();
    saveFavorites(state.favorites);
    return true;
  }
  function favButton(id, mode) {
    var on = isFavorite(id);
    var cls = (mode === 'detail' ? 'icon-btn ' : '') + 'fav-btn' + (on ? ' on' : '');
    return '<button type="button" class="' + cls + '" data-action="favorite" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + (on ? '取消收藏' : '收藏') + '" title="' + (on ? '取消收藏' : '收藏') + '">' + ICON.heart + '</button>';
  }

  /* ---------------- 搜索 ---------------- */
  function isSubsequence(q, text) {
    var i = 0;
    for (var j = 0; j < text.length && i < q.length; j++) { if (text[j] === q[i]) i++; }
    return i === q.length;
  }
  function levenshtein(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur.slice();
    }
    return prev[b.length];
  }
  function scoreRecipe(r, q) {
    var nq = normalize(q);
    if (!nq) return 1;
    var name = normalize(r.name);
    var aliases = (r.alias || []).map(normalize);
    if (name === nq) return 100;
    if (aliases.indexOf(nq) > -1) return 96;
    if (name.indexOf(nq) === 0) return 90;
    var aliasPrefix = aliases.some(function (a) { return a.indexOf(nq) === 0; });
    if (aliasPrefix) return 86;
    if (name.indexOf(nq) > -1) return 80;
    var aliasHit = aliases.some(function (a) { return a.indexOf(nq) > -1; });
    if (aliasHit) return 76;
    if (normalize(r.cuisine).indexOf(nq) > -1) return 58;
    if (normalize(r.category).indexOf(nq) > -1) return 54;
    if (r.tags.some(function (t) { return normalize(t).indexOf(nq) > -1; })) return 48;
    if (r.ing.concat(r.sea).some(function (i) { return normalize(i[0]).indexOf(nq) > -1; })) return 44;
    if (nq.length >= 2) {
      if (isSubsequence(nq, name)) return 32;
      if (levenshtein(nq, name) <= 1) return 24;
    }
    return 0;
  }
  function searchRecipes(q) {
    return RECIPES.map(function (r) { return { r: r, s: scoreRecipe(r, q) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.r.name.localeCompare(b.r.name, 'zh'); })
      .map(function (x) { return x.r; });
  }
  function matchNote(r, q) {
    if (!q) return '';
    var nq = normalize(q);
    var name = normalize(r.name);
    if (name.indexOf(nq) > -1 || (r.alias || []).some(function (a) { return normalize(a).indexOf(nq) > -1; })) return '';
    var ing = r.ing.concat(r.sea).filter(function (i) { return normalize(i[0]).indexOf(nq) > -1; });
    if (ing.length) return '食材含「' + ing[0][0] + '」';
    if (r.tags.some(function (t) { return normalize(t).indexOf(nq) > -1; })) return '标签匹配 · ' + r.tags.filter(function (t) { return normalize(t).indexOf(nq) > -1; })[0];
    if (normalize(r.cuisine).indexOf(nq) > -1) return r.cuisine + '菜谱';
    if (normalize(r.category).indexOf(nq) > -1) return r.category + '分类';
    return '';
  }
  function similarRecipes(r, q, limit) {
    var nq = normalize(q);
    return RECIPES.filter(function (x) { return x.id !== r.id; })
      .map(function (x) {
        var s = 0;
        var nx = normalize(x.name);
        for (var i = 0; i < nq.length; i++) { if (nx.indexOf(nq[i]) > -1) s += 2; }
        if (x.cuisine === r.cuisine) s += 3;
        if (x.main === r.main) s += 2;
        return { x: x, s: s };
      })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, limit || 4)
      .map(function (o) { return o.x; });
  }

  /* ---------------- 三餐推荐 ---------------- */
  function pickFrom(pool, rand, ctx, filter) {
    var cands = pool.filter(function (r) {
      return !ctx.usedIds.has(r.id) && !ctx.usedMains.has(r.main) && (!filter || filter(r));
    });
    if (!cands.length) {
      cands = pool.filter(function (r) { return !ctx.usedIds.has(r.id); });
    }
    if (!cands.length) return null;
    var r = cands[Math.floor(rand() * cands.length)];
    ctx.usedIds.add(r.id);
    ctx.usedMains.add(r.main);
    return r;
  }
  function buildMeal(key, rand, ctx) {
    var inMeal = function (r) { return r.meals.indexOf(key) > -1; };
    if (key === 'breakfast') {
      var b = pickFrom(RECIPES.filter(function (r) { return inMeal(r) && r.role === 'breakfast'; }), rand, ctx);
      return b ? [b] : [];
    }
    if (key === 'lunch') {
      var lm = pickFrom(RECIPES.filter(function (r) { return inMeal(r) && (r.role === 'meat' || r.role === 'mixed') && r.time <= 70; }), rand, ctx);
      var lv = pickFrom(RECIPES.filter(function (r) { return inMeal(r) && r.role === 'veg'; }), rand, ctx);
      var ls = pickFrom(RECIPES.filter(function (r) { return inMeal(r) && r.role === 'soup'; }), rand, ctx);
      return [lm, lv, ls].filter(Boolean);
    }
    var dm = pickFrom(
      RECIPES.filter(function (r) { return inMeal(r) && (r.role === 'meat' || r.role === 'mixed') && r.time <= 50 && r.spicy <= 1 && r.difficulty <= 2; }),
      rand, ctx,
      function (r) { return !ctx.lunchCuisine || r.cuisine !== ctx.lunchCuisine; }
    );
    var dv = pickFrom(RECIPES.filter(function (r) { return inMeal(r) && r.role === 'veg'; }), rand, ctx);
    var ds = rand() < 0.65 ? pickFrom(RECIPES.filter(function (r) { return inMeal(r) && r.role === 'soup'; }), rand, ctx) : null;
    return [dm, dv, ds].filter(Boolean);
  }
  function buildPlan(seed) {
    var rand = mulberry32(hashCode(todayKey() + '|' + seed));
    var ctx = { usedIds: new Set(), usedMains: new Set(), lunchCuisine: null };
    var b = buildMeal('breakfast', rand, ctx);
    var l = buildMeal('lunch', rand, ctx);
    var lm = BY_ID[l[0] && l[0].id];
    ctx.lunchCuisine = lm ? lm.cuisine : null;
    var d = buildMeal('dinner', rand, ctx);
    return {
      date: todayKey(),
      seed: seed,
      meals: {
        breakfast: b.map(function (r) { return r.id; }),
        lunch: l.map(function (r) { return r.id; }),
        dinner: d.map(function (r) { return r.id; })
      }
    };
  }
  function getPlan() {
    if (state.plan && state.plan.date === todayKey()) return state.plan;
    var stored = loadPlan();
    if (!stored) {
      stored = buildPlan(Math.floor(Math.random() * 5));
      savePlan(stored);
    }
    state.plan = stored;
    return stored;
  }
  function planDishes(plan) {
    var out = {};
    ['breakfast', 'lunch', 'dinner'].forEach(function (k) {
      out[k] = (plan.meals[k] || []).map(function (id) { return BY_ID[id]; }).filter(Boolean);
    });
    return out;
  }
  function rerollMeal(key) {
    var plan = getPlan();
    var dishes = planDishes(plan);
    var otherIds = new Set();
    var otherMains = new Set();
    Object.keys(dishes).forEach(function (k) {
      if (k === key) return;
      dishes[k].forEach(function (r) { otherIds.add(r.id); otherMains.add(r.main); });
    });
    var oldIds = (plan.meals[key] || []).slice();
    var seed = plan.seed + 1;
    for (var attempt = 0; attempt < 24; attempt++) {
      var rand = mulberry32(hashCode(todayKey() + '|' + seed));
      var ctx = {
        usedIds: new Set(otherIds),
        usedMains: new Set(otherMains),
        lunchCuisine: key === 'lunch' ? null : (BY_ID[(plan.meals.lunch || [])[0]] || {}).cuisine || null
      };
      var result = buildMeal(key, rand, ctx).map(function (r) { return r.id; });
      var same = result.length === oldIds.length && result.every(function (id, i) { return id === oldIds[i]; });
      var enough = key === 'breakfast' ? result.length === 1 : result.length >= 2;
      if (!same && enough) {
        plan.meals[key] = result;
        plan.seed = seed;
        state.plan = plan;
        savePlan(plan);
        if (currentRoute().name === 'plan') renderPlan();
        toast('已更换' + MEAL_META[key].name + '搭配');
        return;
      }
      seed++;
    }
    toast('暂时没有合适的替换，请稍后再试');
  }
  function rerollAll() {
    var plan = getPlan();
    var seed = plan.seed + 3;
    var next = buildPlan(seed);
    var tries = 0;
    while (tries < 6) {
      var changed = ['breakfast', 'lunch', 'dinner'].some(function (k) {
        return next.meals[k].join(',') !== plan.meals[k].join(',');
      });
      if (changed) break;
      seed += 2; next = buildPlan(seed); tries++;
    }
    state.plan = next;
    savePlan(next);
    renderPlan();
    toast('已为你重新搭配今日三餐');
  }

  /* ---------------- 路由 ---------------- */
  function currentRoute() {
    var hash = location.hash || '#/home';
    var raw = hash.replace(/^#/, '');
    var qIdx = raw.indexOf('?');
    var path = qIdx > -1 ? raw.slice(0, qIdx) : raw;
    var qs = qIdx > -1 ? raw.slice(qIdx + 1) : '';
    var parts = path.split('/').filter(Boolean);
    return { name: parts[0] || 'home', arg: parts[1] ? decodeURIComponent(parts[1]) : '', params: new URLSearchParams(qs) };
  }
  function navigate(hash) {
    if (location.hash === hash) { renderRoute(); }
    else { location.hash = hash; }
  }
  function setTab(name) {
    $$('.tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === name); });
  }
  function renderRoute() {
    var route = currentRoute();
    var tab = 'home';
    if (route.name === 'plan') tab = 'plan';
    if (route.name === 'history') tab = 'history';
    setTab(tab);
    if (sectionObserver) { sectionObserver.disconnect(); sectionObserver = null; }

    if (route.name === 'home') renderHome();
    else if (route.name === 'search') {
      state.query = route.params.get('q') || '';
      state.cuisine = route.params.get('cuisine') || '全部';
      if (CUISINES.indexOf(state.cuisine) < 0) state.cuisine = '全部';
      renderSearch();
    } else if (route.name === 'dish') {
      if (!BY_ID[route.arg]) { navigate('#/home'); return; }
      renderDish(route.arg);
    } else if (route.name === 'plan') renderPlan();
    else if (route.name === 'history') renderHistory();
    else { navigate('#/home'); return; }
    scrollTop();
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var plan = getPlan();
    var pd = planDishes(plan);
    var allRecent = loadHistory();
    var recent = allRecent.slice(0, 3);
    var cuisineCount = RECIPES.reduce(function (set, r) { set[r.cuisine] = 1; return set; }, {});
    var cuisineTotal = Object.keys(cuisineCount).length;

    var previewRows = ['breakfast', 'lunch', 'dinner'].map(function (k) {
      var names = pd[k].map(function (r) { return r.name; }).join('、');
      return '<a class="pv-row" href="#/plan">' +
        '<div class="pv-meal">' + MEAL_META[k].name.slice(0, 1) + '<small>' + MEAL_META[k].name + '</small></div>' +
        '<div class="pv-dishes">' + esc(names) + '</div>' + ICON.chevron + '</a>';
    }).join('');

    var hotChips = HOT_SEARCH.map(function (q) {
      return '<button class="chip" type="button" data-action="hot" data-q="' + esc(q) + '">' + esc(q) + '</button>';
    }).join('');

    var cuisineTiles = CUISINES.filter(function (c) { return c !== '全部'; }).map(function (c) {
      var count = RECIPES.filter(function (r) { return r.cuisine === c; }).length;
      var col = cuisineColors(c)[0];
      return '<a class="cuisine-tile" href="#/search?cuisine=' + encodeURIComponent(c) + '">' +
        '<i style="background:' + col + '"></i><b>' + esc(c) + '</b><span>' + count + ' 道</span></a>';
    }).join('');

    var recentRows = recent.map(function (h) {
      var r = BY_ID[h.id];
      return '<a class="recent-row" data-action="open-dish" data-id="' + r.id + '">' +
        '<span class="recent-thumb" style="' + thumbStyle(r.cuisine) + '">' + esc(r.name.slice(0, 1)) + '</span>' +
        '<span class="recent-main"><b>' + esc(r.name) + '</b><span>' + esc(r.cuisine) + ' · ' + timeAgo(h.lastAt) + ' · 打开 ' + h.count + ' 次</span></span>' +
        ICON.chevron + '</a>';
    }).join('');

    viewEl.innerHTML =
      '<div class="view">' +
        '<header class="home-hero">' +
          '<div class="brand-row"><span class="brand-mark">食</span><div>' +
            '<p class="eyebrow">SHI KE · 食刻</p><h1>今天，想吃点什么？</h1>' +
          '</div></div>' +
          '<p class="head-date">' + dateLabel() + ' · 已收录 <b>' + RECIPES.length + '</b> 道家常菜</p>' +
          '<form class="searchbar" id="home-search-form" autocomplete="off">' +
            ICON.search.replace('<svg', '<svg class="ic"') +
            '<input id="home-search" type="search" placeholder="输入菜名，如 宫保鸡丁" aria-label="搜索菜品" enterkeyhint="search">' +
            '<button type="submit">查菜谱</button>' +
          '</form>' +
          '<div id="suggest" class="suggest-panel" hidden></div>' +
          '<div class="quick-stats">' +
            '<div class="quick-stat"><b>' + RECIPES.length + '</b><span>本地菜谱</span></div>' +
            '<div class="quick-stat"><b>' + cuisineTotal + '</b><span>菜系分类</span></div>' +
            '<div class="quick-stat"><b>' + allRecent.length + '</b><span>最近查看</span></div>' +
          '</div>' +
        '</header>' +

        '<section class="section">' +
          '<div class="section-head"><h2 class="section-title">热门搜索</h2><span class="section-link">大家都在做</span></div>' +
          '<div class="chip-row" style="padding-left:0;padding-right:0">' + hotChips + '</div>' +
        '</section>' +

        '<section class="section">' +
          '<div class="section-head"><h2 class="section-title">今日三餐<small>已按日期保存</small></h2>' +
            '<a class="section-link" href="#/plan">查看搭配 ' + ICON.chevron + '</a></div>' +
          '<div class="card plan-preview">' + previewRows + '</div>' +
        '</section>' +

        '<section class="section">' +
          '<div class="section-head"><h2 class="section-title">按菜系找菜</h2><span class="section-link">共 ' + cuisineTotal + ' 类</span></div>' +
          '<div class="cuisine-grid">' + cuisineTiles + '</div>' +
        '</section>' +

        (recent.length ?
        '<section class="section">' +
          '<div class="section-head"><h2 class="section-title">最近打开</h2>' +
            '<a class="section-link" href="#/history">全部记录 ' + ICON.chevron + '</a></div>' +
          '<div class="card recent-list">' + recentRows + '</div>' +
        '</section>' : '') +

        '<p class="hero-footnote">菜谱均为家常做法整理，用量可按口味调整<br>所有记录保存在本机浏览器，不会上传</p>' +
      '</div>';
  }

  function renderSuggestions(q) {
    var box = document.getElementById('suggest');
    if (!box) return;
    if (!q.trim()) { box.hidden = true; box.innerHTML = ''; return; }
    var list = searchRecipes(q);
    if (!list.length) {
      box.innerHTML = '<div class="suggest-empty">未收录「' + esc(q) + '」，换个菜名试试</div>';
      box.hidden = false;
      return;
    }
    var top = list.slice(0, 6);
    box.innerHTML = top.map(function (r) {
      return '<button type="button" class="suggest-item" data-action="suggest" data-id="' + r.id + '">' +
        '<span class="s-char" style="' + thumbStyle(r.cuisine) + '">' + esc(r.name.slice(0, 1)) + '</span>' +
        '<span>' + hl(r.name, q) + '</span>' +
        '<span class="s-meta">' + esc(r.cuisine) + '</span></button>';
    }).join('') + (list.length > 6 ?
      '<button type="button" class="suggest-more" data-action="see-all" data-q="' + esc(q) + '">查看全部 ' + list.length + ' 条结果</button>' : '');
    box.hidden = false;
  }

  /* ---------------- 搜索页 ---------------- */
  function renderSearch() {
    var filters = CUISINES.map(function (c) {
      return '<button type="button" class="filter-chip ' + (state.cuisine === c ? 'active' : '') + '" data-action="filter" data-cuisine="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');

    viewEl.innerHTML =
      '<div class="view">' +
        '<div class="page-head">' +
          '<button type="button" class="icon-btn" data-action="back" aria-label="返回">' + ICON.back + '</button>' +
          '<div class="page-head-main"><h1 class="page-title">搜索菜谱</h1><p class="page-sub">支持菜名、别名、食材和菜系</p></div>' +
        '</div>' +
        '<div class="search-page">' +
          '<form class="searchbar" id="search-form" autocomplete="off">' +
            ICON.search.replace('<svg', '<svg class="ic"') +
            '<input id="search-input" type="search" value="' + esc(state.query) + '" placeholder="输入菜名或食材" aria-label="搜索菜品" enterkeyhint="search">' +
            '<button type="submit">搜索</button>' +
          '</form>' +
          '<div class="filter-row">' + filters + '</div>' +
          '<p class="result-count" id="result-count"></p>' +
          '<div class="result-list" id="search-results"></div>' +
        '</div>' +
      '</div>';
    updateSearchResults();
  }

  function updateSearchResults() {
    var box = document.getElementById('search-results');
    var countEl = document.getElementById('result-count');
    if (!box) return;
    var q = state.query.trim();
    var list = searchRecipes(q);
    if (state.cuisine !== '全部') {
      list = list.filter(function (r) { return r.cuisine === state.cuisine; });
    }
    if (countEl) {
      countEl.textContent = q ?
        '「' + q + '」找到 ' + list.length + ' 道菜' + (state.cuisine !== '全部' ? ' · ' + state.cuisine : '') :
        state.cuisine + ' · 共 ' + list.length + ' 道';
    }
    if (!list.length) {
      var similar = [];
      if (q) {
        var base = RECIPES.map(function (r) { return { r: r, s: scoreRecipe(r, q) }; }).sort(function (a, b) { return b.s - a.s; })[0];
        similar = base && base.s > 0 ? similarRecipes(base.r, q, 4) : ['宫保鸡丁', '番茄炒蛋', '红烧肉', '麻婆豆腐'].map(function (name) {
          return RECIPES.filter(function (r) { return r.name === name; })[0];
        }).filter(Boolean);
      }
      box.innerHTML = '<div class="empty">' +
        '<div class="empty-art">寻</div>' +
        '<b>没有找到' + (q ? '「' + esc(q) + '」' : '相关菜品') + '</b>' +
        '<p>试试别的菜名，或从相近的菜开始看看</p>' +
        '<div class="chip-row" style="justify-content:center;flex-wrap:wrap;padding:0">' +
          similar.map(function (r) {
            return '<button type="button" class="chip" data-action="open-dish" data-id="' + r.id + '">' + esc(r.name) + '</button>';
          }).join('') +
        '</div></div>';
      return;
    }
    box.innerHTML = list.map(function (r) {
      var note = matchNote(r, q);
      return '<div class="dish-card" data-action="open-dish" data-id="' + r.id + '" role="button" tabindex="0">' +
        '<div class="thumb" style="' + thumbStyle(r.cuisine) + '">' + esc(r.name.slice(0, 1)) + '</div>' +
        '<div class="dish-main">' +
          '<div class="dish-name">' + hl(r.name, q) + (r.time <= 20 ? '<span class="badge">快手</span>' : '') + '</div>' +
          '<div class="dish-meta"><span>' + esc(r.cuisine) + '</span><i>·</i><span>' + esc(r.category) + '</span><i>·</i><span>' + r.time + ' 分钟</span><i>·</i><span>' + DIFFICULTY[r.difficulty] + '</span></div>' +
          (note ? '<div class="dish-tags"><span class="tag">' + esc(note) + '</span></div>' :
            '<div class="dish-tags">' + r.tags.slice(0, 2).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>') +
        '</div>' + favButton(r.id, 'card') + ICON.chevron + '</div>';
    }).join('');
  }

  /* ---------------- 菜品详情 ---------------- */
  function renderDish(id) {
    var r = BY_ID[id];
    recordView(id);
    state.servings = r.servings;
    var colors = cuisineColors(r.cuisine);
    var alias = (r.alias || []).filter(function (a) { return a !== r.name; });
    var ingRows = r.ing.map(function (i) { return ingRow(i); }).join('');
    var seaRows = r.sea.map(function (i) { return ingRow(i); }).join('');
    var steps = r.steps.map(function (s, i) {
      return '<div class="step" data-action="step" data-idx="' + i + '">' +
        '<span class="step-num">' + (i + 1) + '</span>' +
        '<div class="step-body"><div class="step-title">' + esc(s[0]) +
          '<span class="step-check">已完成 ' + ICON.check + '</span></div>' +
          '<p class="step-text">' + esc(s[1]) + '</p></div></div>';
    }).join('');
    var tips = r.tips.map(function (t, i) {
      return '<div class="tip-row"><b>' + pad(i + 1) + '</b><span>' + esc(t) + '</span></div>';
    }).join('');

    viewEl.innerHTML =
      '<div class="view">' +
        '<header class="detail-hero" data-char="' + esc(r.name.slice(0, 1)) + '" style="background:linear-gradient(150deg,' + colors[0] + ',' + colors[1] + ')">' +
          '<div class="detail-nav">' +
            '<button type="button" class="icon-btn" data-action="back" aria-label="返回">' + ICON.back + '</button>' +
            '<span class="detail-cuisine">' + esc(r.cuisine) + ' · ' + esc(r.category) + '</span>' +
            favButton(r.id, 'detail') +
          '</div>' +
          '<h1 class="detail-title">' + esc(r.name) + '</h1>' +
          (alias.length ? '<p class="detail-alias">又名 ' + esc(alias.join(' / ')) + '</p>' : '') +
          '<p class="detail-intro">' + esc(r.intro) + '</p>' +
          '<div class="detail-meta">' +
            '<div><b>' + DIFFICULTY[r.difficulty] + '</b><span>难度</span></div>' +
            '<div><b>' + r.time + ' 分钟</b><span>用时</span></div>' +
            '<div><b>' + SPICY[r.spicy] + '</b><span>口味</span></div>' +
          '</div>' +
        '</header>' +
        '<div class="detail-body">' +
          '<div class="tech-strip"><span class="label">核心技法</span>' +
            r.techniques.map(function (t) { return '<span class="tech-tag">' + esc(t) + '</span>'; }).join('') +
          '</div>' +
          '<div class="serve-box">' +
            '<div class="label">食材用量<small>按人数自动换算</small></div>' +
            '<div class="stepper">' +
              '<button type="button" data-action="serve" data-delta="-1" aria-label="减少份量">−</button>' +
              '<b id="serve-count">' + state.servings + ' 人份</b>' +
              '<button type="button" data-action="serve" data-delta="1" aria-label="增加份量">+</button>' +
            '</div>' +
          '</div>' +
          '<nav class="detail-tabs" aria-label="内容导航">' +
            '<a href="javascript:void(0)" data-action="section" data-target="sec-ing" class="active">食材调料</a>' +
            '<a href="javascript:void(0)" data-action="section" data-target="sec-steps">步骤</a>' +
            '<a href="javascript:void(0)" data-action="section" data-target="sec-tips">注意</a>' +
          '</nav>' +
          '<section class="detail-section" id="sec-ing">' +
            '<div class="sec-head"><i></i><h2>所需食材</h2><span>' + r.ing.length + ' 种</span></div>' +
            '<div class="ing-card"><div class="ing-group-title">主辅料</div>' + ingRows + '</div>' +
            '<div class="ing-card"><div class="ing-group-title">调料</div>' + seaRows + '</div>' +
          '</section>' +
          '<section class="detail-section" id="sec-steps">' +
            '<div class="sec-head"><i></i><h2>分步做法</h2><span>' + r.steps.length + ' 步</span></div>' +
            '<div class="progress-line"><span id="step-progress">完成 0 / ' + r.steps.length + '</span><div class="progress-bar"><i id="step-bar"></i></div></div>' +
            '<div class="steps">' + steps + '</div>' +
          '</section>' +
          '<section class="detail-section" id="sec-tips">' +
            '<div class="sec-head"><i></i><h2>关键注意</h2><span>少走弯路</span></div>' +
            '<div class="tips-card">' + tips + '</div>' +
          '</section>' +
          '<div class="detail-end"><div class="seal">好<br>味</div><p>按自己的口味微调，才是家的味道</p></div>' +
        '</div>' +
      '</div>';

    setupSectionSpy();
  }

  function ingRow(i) {
    var qty = i[1], unit = i[2], note = i[3];
    return '<div class="ing-row">' +
      '<div class="ing-name">' + esc(i[0]) + (note ? '<small>' + esc(note) + '</small>' : '') + '</div>' +
      '<div class="ing-dots"></div>' +
      '<div class="ing-amount"><span class="amt" data-qty="' + (qty == null ? '' : qty) + '" data-unit="' + esc(unit || '') + '">' + formatAmount(qty, unit, 1) + '</span></div>' +
      '</div>';
  }

  function updateServings(delta) {
    var r = BY_ID[currentRoute().arg];
    if (!r) return;
    var next = state.servings + delta;
    if (next < 1 || next > 8) return;
    state.servings = next;
    var factor = next / r.servings;
    $$('.amt').forEach(function (el) {
      var q = el.getAttribute('data-qty');
      var u = el.getAttribute('data-unit');
      el.textContent = formatAmount(q === '' ? null : parseFloat(q), u, factor);
    });
    var count = document.getElementById('serve-count');
    if (count) count.textContent = next + ' 人份';
  }

  function setupSectionSpy() {
    if (!('IntersectionObserver' in window)) return;
    var sections = ['sec-ing', 'sec-steps', 'sec-tips'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!sections.length) return;
    sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        $$('.detail-tabs a').forEach(function (a) {
          a.classList.toggle('active', a.getAttribute('data-target') === entry.target.id);
        });
      });
    }, { rootMargin: '-80px 0px -65% 0px', threshold: 0 });
    sections.forEach(function (s) { sectionObserver.observe(s); });
  }

  function jumpSection(target) {
    var el = document.getElementById(target);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $$('.detail-tabs a').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-target') === target); });
  }

  function toggleStep(el) {
    el.classList.toggle('done');
    var all = $$('.step');
    var done = all.filter(function (s) { return s.classList.contains('done'); }).length;
    var total = all.length;
    var txt = document.getElementById('step-progress');
    var bar = document.getElementById('step-bar');
    if (txt) txt.textContent = '完成 ' + done + ' / ' + total;
    if (bar) bar.style.width = (total ? (done / total * 100) : 0) + '%';
  }

  /* ---------------- 三餐页 ---------------- */
  function renderPlan() {
    var plan = getPlan();
    var pd = planDishes(plan);
    var all = [].concat(pd.breakfast, pd.lunch, pd.dinner);
    var meatCount = all.filter(function (r) { return r.role === 'meat' || r.role === 'mixed'; }).length;
    var vegCount = all.filter(function (r) { return r.role === 'veg'; }).length;
    var soupCount = all.filter(function (r) { return r.role === 'soup'; }).length;
    var proteinSources = [];
    all.forEach(function (r) {
      if (r.role === 'meat' || r.role === 'mixed') {
        if (proteinSources.indexOf(r.main) < 0) proteinSources.push(r.main);
      }
    });
    var cuisines = [];
    all.forEach(function (r) { if (cuisines.indexOf(r.cuisine) < 0) cuisines.push(r.cuisine); });
    var maxSpicy = Math.max.apply(null, all.map(function (r) { return r.spicy; }));
    var tasteText = maxSpicy >= 2 ? '有一道重口味菜，其余偏清爽' : (maxSpicy === 1 ? '以清淡为主、带一点微辣' : '整体清淡少辣');
    var sourcesText = proteinSources.length ? proteinSources.slice(0, 4).join('、') : '豆制品与蛋类';

    var balanceNote = '今日共 ' + all.length + ' 道菜，荤素比例约 ' + meatCount + ':' + vegCount +
      '；蛋白质来自' + sourcesText + '，搭配' + cuisines.slice(0, 4).join('、') + '风味，' + tasteText + '。';

    var mealHtml = ['breakfast', 'lunch', 'dinner'].map(function (key) {
      var list = pd[key];
      var totalTime = list.reduce(function (sum, r) { return sum + r.time; }, 0);
      var dishes = list.map(function (r) {
        var roleClass = r.role === 'veg' ? 'veg' : (r.role === 'soup' ? 'soup' : (r.role === 'meat' || r.role === 'mixed' ? 'meat' : ''));
        return '<div class="meal-dish" data-action="open-dish" data-id="' + r.id + '" role="button" tabindex="0">' +
          '<span class="meal-role ' + roleClass + '">' + ROLE_LABEL[r.role] + '</span>' +
          '<div class="meal-dish-main"><div class="meal-dish-name">' + esc(r.name) +
            (r.spicy > 0 ? '<span class="spicy">' + SPICY[r.spicy] + '</span>' : '') +
          '</div><div class="meal-dish-meta">' + esc(r.cuisine) + ' · ' + r.time + ' 分钟 · ' + DIFFICULTY[r.difficulty] + '</div></div>' +
          ICON.chevron + '</div>';
      }).join('');
      var extra = '';
      if (key === 'breakfast') {
        extra = '<b>搭配建议</b><span>再加一杯牛奶或豆浆、一份时令水果，蛋白质和维生素更完整。</span>';
      } else if (key === 'lunch') {
        extra = '<b>主食建议</b><span>杂粮饭一碗（约150克），本餐预计用时 ' + totalTime + ' 分钟。</span>';
      } else {
        extra = '<b>晚餐提醒</b><span>米饭半碗或蒸南瓜一份，七八分饱即可；本餐预计用时 ' + totalTime + ' 分钟。</span>';
      }
      return '<section class="meal-block">' +
        '<div class="meal-head"><h2>' + MEAL_META[key].name + '</h2><span class="meal-time">' + MEAL_META[key].time + '</span>' +
          '<button type="button" class="change-btn" data-action="reroll-meal" data-meal="' + key + '">' + ICON.refresh + '换一换</button>' +
        '</div>' +
        '<div class="meal-card">' + dishes +
          '<div class="meal-extra">' + ICON.sparkle + extra + '</div>' +
        '</div></section>';
    }).join('');

    viewEl.innerHTML =
      '<div class="plan-page">' +
        '<header class="plan-head">' +
          '<div><h1>每日三餐</h1><p>' + dateLabel() + ' · 按营养均衡自动搭配</p></div>' +
          '<button type="button" class="icon-btn" data-action="reroll-all" aria-label="重新搭配">' + ICON.refresh + '</button>' +
        '</header>' +

        '<div class="balance-card">' +
          '<div class="b-title">今日搭配概览<span>已保存本机</span></div>' +
          '<div class="balance-stats">' +
            '<div><b>' + all.length + ' 道</b><span>菜品总数</span></div>' +
            '<div><b>' + (vegCount + soupCount) + ' 道</b><span>蔬菜与汤</span></div>' +
            '<div><b>' + proteinSources.length + ' 种</b><span>蛋白质来源</span></div>' +
          '</div>' +
          '<p class="balance-note">' + esc(balanceNote) + '</p>' +
        '</div>' +

        mealHtml +

        '<div class="plan-actions">' +
          '<button type="button" class="btn primary" data-action="reroll-all">' + ICON.refresh + '换一套方案</button>' +
          '<a class="btn ghost" href="#/home">' + ICON.search + '去搜菜谱</a>' +
        '</div>' +
        '<p class="plan-notice"><b>搭配原则：</b>每餐有荤有素，全天覆盖畜禽、水产或豆制品等优质蛋白；蔬菜不少于 3 道，烹饪方式兼顾炒、蒸、炖，口味以清淡为主。<br>如有过敏、忌口或特殊饮食需求，请以医生或营养师建议为准。</p>' +
      '</div>';
  }

  /* ---------------- 记录页 ---------------- */
  function renderHistory() {
    var history = loadHistory();
    var today = new Date();
    var yesterday = new Date(today.getTime() - 86400000);
    var groups = [
      { name: '今天', items: [] },
      { name: '昨天', items: [] },
      { name: '更早', items: [] }
    ];
    history.forEach(function (h) {
      var d = new Date(h.lastAt);
      if (d.toDateString() === today.toDateString()) groups[0].items.push(h);
      else if (d.toDateString() === yesterday.toDateString()) groups[1].items.push(h);
      else groups[2].items.push(h);
    });

    var listHtml = groups.filter(function (g) { return g.items.length; }).map(function (g) {
      return '<div class="history-group"><div class="history-group-title">' + g.name + ' · ' + g.items.length + ' 道</div>' +
        g.items.map(function (h) {
          var r = BY_ID[h.id];
          return '<div class="history-item">' +
            '<div class="thumb" style="' + thumbStyle(r.cuisine) + '" data-action="open-dish" data-id="' + r.id + '">' + esc(r.name.slice(0, 1)) + '</div>' +
            '<div class="history-main" data-action="open-dish" data-id="' + r.id + '">' +
              '<div class="history-name">' + esc(r.name) + '<span class="history-count">打开 ' + h.count + ' 次</span></div>' +
              '<div class="history-meta">' + esc(r.cuisine) + ' · ' + esc(r.techniques.slice(0, 2).join('、')) + ' · ' + timeAgo(h.lastAt) + '</div>' +
            '</div>' +
            '<button type="button" class="history-del" data-action="delete-history" data-id="' + r.id + '" aria-label="删除 ${name} 的记录">'.replace('${name}', esc(r.name)) + ICON.trash + '</button>' +
            '</div>';
        }).join('') + '</div>';
    }).join('');

    viewEl.innerHTML =
      '<div class="history-page">' +
        '<header class="history-head">' +
          '<div><h1>我的记录</h1><p>搜过的菜会自动保存在这里</p></div>' +
          (history.length ? '<button type="button" class="text-btn danger" data-action="clear-history">清空记录</button>' : '') +
        '</header>' +

        (history.length ?
          '<div class="history-summary">' + ICON.clock +
            '<span>共 <b>' + history.length + '</b> 道菜，累计查看 <b>' + history.reduce(function (s, h) { return s + h.count; }, 0) + '</b> 次 · 点击即可直接查看</span>' +
          '</div>' + listHtml +
          '<p class="history-foot">记录保存在本机浏览器，清理浏览器数据会一并删除<br>单条记录右侧可删除，无需重复搜索</p>'
        :
          '<div class="empty" style="padding-top:64px">' +
            '<div class="empty-art">记</div>' +
            '<b>还没有搜索记录</b>' +
            '<p>搜索并查看过的菜品会自动保存在这里<br>下次点击即可直接打开，无需重复搜索</p>' +
            '<button type="button" class="btn primary" style="max-width:180px;margin:0 auto" data-action="go-home">去搜第一道菜</button>' +
          '</div>') +
      '</div>';
  }

  function deleteHistory(id) {
    var arr = loadHistory();
    var idx = -1;
    for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) { idx = i; break; } }
    if (idx < 0) return;
    var removed = arr[idx];
    arr.splice(idx, 1);
    saveHistory(arr);
    renderHistory();
    toast('已删除「' + BY_ID[id].name + '」的记录', '撤销', function () {
      var cur = loadHistory();
      cur.splice(Math.min(idx, cur.length), 0, removed);
      saveHistory(cur);
      renderRoute();
      toast('已恢复记录');
    });
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'back') {
      if (currentRoute().name === 'search') navigate('#/home');
      else navigate(state.backTo || '#/home');
    } else if (action === 'go-home') {
      navigate('#/home');
    } else if (action === 'open-dish') {
      if (currentRoute().name !== 'dish') state.backTo = location.hash || '#/home';
      navigate('#/dish/' + id);
    } else if (action === 'suggest') {
      state.backTo = location.hash || '#/home';
      navigate('#/dish/' + id);
    } else if (action === 'see-all') {
      var q = el.getAttribute('data-q') || '';
      navigate('#/search?q=' + encodeURIComponent(q));
    } else if (action === 'hot') {
      var hq = el.getAttribute('data-q') || '';
      navigate('#/search?q=' + encodeURIComponent(hq));
    } else if (action === 'filter') {
      state.cuisine = el.getAttribute('data-cuisine') || '全部';
      $$('.filter-chip').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-cuisine') === state.cuisine); });
      updateSearchResults();
    } else if (action === 'serve') {
      updateServings(parseInt(el.getAttribute('data-delta'), 10) || 0);
    } else if (action === 'section') {
      jumpSection(el.getAttribute('data-target'));
    } else if (action === 'step') {
      toggleStep(el);
    } else if (action === 'reroll-meal') {
      rerollMeal(el.getAttribute('data-meal'));
    } else if (action === 'reroll-all') {
      rerollAll();
    } else if (action === 'favorite') {
      var faved = toggleFavorite(id);
      $$('[data-action="favorite"][data-id="' + id + '"]').forEach(function (btn) {
        btn.classList.toggle('on', faved);
        btn.setAttribute('aria-pressed', String(faved));
        btn.setAttribute('aria-label', faved ? '取消收藏' : '收藏');
        btn.setAttribute('title', faved ? '取消收藏' : '收藏');
      });
      toast(faved ? '已收藏' : '已取消收藏');
    } else if (action === 'delete-history') {
      deleteHistory(id);
    } else if (action === 'clear-history') {
      askConfirm({
        title: '清空全部记录？',
        text: '所有搜索记录将被删除，本地菜谱库不受影响。此操作无法撤销。',
        confirmText: '清空'
      }).then(function (ok) {
        if (!ok) return;
        saveHistory([]);
        renderHistory();
        toast('记录已清空');
      });
    }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (form.id !== 'home-search-form' && form.id !== 'search-form') return;
    e.preventDefault();
    var input = form.querySelector('input');
    var q = (input && input.value || '').trim();
    if (!q) { toast('请输入菜品名称'); return; }
    var exact = RECIPES.filter(function (r) {
      return normalize(r.name) === normalize(q) || (r.alias || []).some(function (a) { return normalize(a) === normalize(q); });
    })[0];
    if (form.id === 'home-search-form') {
      var box = document.getElementById('suggest');
      if (box) { box.hidden = true; box.innerHTML = ''; }
      if (exact) {
        state.backTo = '#/home';
        navigate('#/dish/' + exact.id);
      } else {
        navigate('#/search?q=' + encodeURIComponent(q));
      }
    } else {
      if (exact) {
        state.backTo = '#/search?q=' + encodeURIComponent(q);
        navigate('#/dish/' + exact.id);
      } else {
        state.query = q;
        state.cuisine = '全部';
        if (location.hash.indexOf('#/search') === 0) {
          try { history.replaceState(null, '', '#/search?q=' + encodeURIComponent(q)); } catch (err) {}
          $$('.filter-chip').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-cuisine') === '全部'); });
          updateSearchResults();
        } else {
          navigate('#/search?q=' + encodeURIComponent(q));
        }
      }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var t = e.target;
    if (!t || (t.id !== 'home-search' && t.id !== 'search-input')) return;
    var form = t.form;
    if (!form) return;
    e.preventDefault();
    if (typeof form.requestSubmit === 'function') form.requestSubmit();
    else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'home-search') {
      renderSuggestions(e.target.value);
    } else if (e.target.id === 'search-input') {
      state.query = e.target.value;
      updateSearchResults();
    }
  });

  window.addEventListener('hashchange', renderRoute);

  // 启动
  if (!location.hash) {
    try { history.replaceState(null, '', '#/home'); } catch (e) { location.hash = '#/home'; }
  }
  renderRoute();

  // 注册 Service Worker，支持离线使用与主屏幕启动
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();