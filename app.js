/* =========================================================
   런던순복음교회 유아부 아카이브 — app.js
   - data/archive-data.json 을 읽어 카탈로그 렌더링
   - 카테고리 · 월별 · 절기별 필터 · 키워드 검색
   - 관리자(비밀번호, SHA-256 해시 검증) : 추가 · 수정 · 삭제 · 링크 연결
     → 브라우저 localStorage 저장 + data/archive-data.json 내보내기/가져오기
   ========================================================= */
(function () {
  'use strict';

  var DATA_URL = 'data/archive-data.json';
  var LS_DATA = 'lfgc_archive_data_v1';
  var LS_PW = 'lfgc_archive_pw_hash_v1';
  var SS_ADMIN = 'lfgc_archive_admin_v1';
  // SHA-256('1004') — 기본 관리자 비밀번호의 해시 (평문 저장 안 함)
  var DEFAULT_PW_HASH = '75992a5ac67ff644d3063976c2effd10bdd93fcc109798e3d5c1acf2e530d01a';

  var TYPE_LABELS = {
    pptx: 'PPT', pdf: 'PDF', md: '대본 MD', docx: 'DOCX', hwp: 'HWP', hwpx: 'HWPX',
    xlsx: 'XLSX', png: 'PNG', jpg: 'JPG', jpeg: 'JPG', mp4: 'MP4', zip: 'ZIP', etc: '기타'
  };
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  var CAT_ICONS = {
    all: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z" fill="currentColor"/></svg>',
    sermon: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 4h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-7v2h3a1 1 0 1 1 0 2H7a1 1 0 1 1 0-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm5 4a1 1 0 0 0-.7 1.7l1.3 1.3-1.3 1.3A1 1 0 0 0 8.7 14l2-2a1 1 0 0 0 0-1.4l-2-2A1 1 0 0 0 8 8Zm5 5a1 1 0 0 0 0 2h4a1 1 0 1 0 0-2h-4Z" fill="currentColor"/></svg>',
    craft: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 3a3 3 0 0 1 2.8 4.06L12 10.2l3.2-3.14A3 3 0 1 1 19 9a3 3 0 0 1-3 .98L12.8 13.1l2 2a1 1 0 0 1-1.4 1.4l-2-2-5.3 5.3a1 1 0 0 1-1.4-1.4L9.2 13.1l-2-2a1 1 0 0 1 1.4-1.4l1.6 1.6L11.2 10 9.2 7.06A3 3 0 0 1 6 3Zm0 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm12 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" fill="currentColor"/></svg>',
    home: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.2 3 10.5a1 1 0 0 0 .6 1.8H5v7a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-7h1.4a1 1 0 0 0 .6-1.8L12 3.2Z" fill="currentColor"/></svg>',
    dance: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm10 1a1 1 0 0 1 1 1v9a1 1 0 0 1-.8 1l-3.2.8V18a3 3 0 1 1-2-2.83V8.9l-4 .9V19a3 3 0 1 1-2-2.83V8a1 1 0 0 1 .76-.97l9-2A1 1 0 0 1 19 4Z" fill="currentColor"/></svg>',
    drama: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2.5 14.7 8l6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6L3.2 8.9 9.3 8 12 2.5Z" fill="currentColor"/></svg>',
    plan: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1ZM6 9v9h12V9H6Zm2 2h3v3H8v-3Zm5 0h3v3h-3v-3Z" fill="currentColor"/></svg>'
  };
  var CAT_COLORS = { coral: '#FF7A59', mint: '#22C59B', sky: '#3E9BFF', sun: '#FFB020', rose: '#FF6B8A', indigo: '#6C7CF5' };

  var originalData = null;   // data/archive-data.json 원본
  var data = null;           // 현재 화면에 쓰는 자료
  var adminUnlocked = false;
  var pendingAfterLogin = null;
  var lastFocus = null;
  var state = { category: 'all', month: 'all', season: 'all', q: '' };
  var confirmAction = null;

  // ---------------------------------------------------------------- utils
  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'html') node.innerHTML = v; // 정적 내부 SVG 상수에만 사용
        else if (k.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; });
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) appendChildren(node, arguments[i]);
    return node;
  }
  function appendChildren(node, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { appendChildren(node, x); }); return; }
    node.append(c && c.nodeType ? c : document.createTextNode(String(c)));
  }

  function formatBytes(n) {
    n = Number(n) || 0;
    if (!n) return '';
    if (n >= 1048576) return (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return n + ' B';
  }
  function formatDate(iso) {
    if (!iso) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (!m) return iso;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return m[1] + '.' + m[2] + '.' + m[3] + ' (' + WEEKDAYS[d.getDay()] + ')';
  }
  function todayISO() {
    var d = new Date();
    var p = function (x) { return String(x).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function categoryById(id) {
    if (!data) return null;
    for (var i = 0; i < data.categories.length; i++) if (data.categories[i].id === id) return data.categories[i];
    return null;
  }
  function seasonLabel(id) {
    if (!data) return id;
    for (var i = 0; i < data.seasons.length; i++) if (data.seasons[i].id === id) return data.seasons[i].label;
    return id;
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  // ---------------------------------------------------------------- SHA-256 (외부 라이브러리 없이)
  var SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256Hex(str) {
    var msg = new TextEncoder().encode(String(str));
    var l = msg.length;
    var total = Math.ceil((l + 9) / 64) * 64;
    var buf = new Uint8Array(total);
    buf.set(msg);
    buf[l] = 0x80;
    var dv = new DataView(buf.buffer);
    var bitLen = l * 8;
    dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
    dv.setUint32(total - 4, bitLen >>> 0);

    var h = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    var w = new Uint32Array(64);
    for (var off = 0; off < total; off += 64) {
      for (var i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    var out = '';
    for (i = 0; i < 8; i++) out += h[i].toString(16).padStart(8, '0');
    return out;
  }
  function currentPwHash() {
    try { return localStorage.getItem(LS_PW) || DEFAULT_PW_HASH; } catch (e) { return DEFAULT_PW_HASH; }
  }

  // ---------------------------------------------------------------- data
  function normalizeItem(it) {
    it = it || {};
    var url = typeof it.url === 'string' ? it.url.trim() : '';
    var months = Array.isArray(it.month) ? it.month : (it.month ? [it.month] : []);
    var seasons = Array.isArray(it.season) ? it.season : (it.season ? [it.season] : []);
    return {
      id: String(it.id || ('custom-' + Math.random().toString(36).slice(2, 10))),
      title: String(it.title || '제목 없음'),
      category: String(it.category || 'sermon'),
      type: String(it.type || 'etc').toLowerCase(),
      fileName: String(it.fileName || ''),
      date: it.date ? String(it.date) : '',
      month: months.map(Number).filter(function (n) { return n >= 1 && n <= 12; }),
      season: seasons.map(String),
      tags: Array.isArray(it.tags) ? it.tags.map(String) : [],
      description: String(it.description || ''),
      onedrivePath: String(it.onedrivePath || ''),
      fileSize: Number(it.fileSize) || 0,
      modifiedAt: String(it.modifiedAt || ''),
      url: url,
      shareStatus: url ? 'shared' : 'pending'
    };
  }
  function normalizeData(raw, fallback) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) throw new Error('자료 형식이 올바르지 않아요 (items 배열이 없습니다).');
    var base = fallback || raw;
    var cats = Array.isArray(raw.categories) && raw.categories.length ? raw.categories : (base.categories || []);
    var seasons = Array.isArray(raw.seasons) && raw.seasons.length ? raw.seasons : (base.seasons || []);
    var site = Object.assign({}, base.site || {}, raw.site || {});
    return {
      schemaVersion: raw.schemaVersion || 1,
      site: site,
      categories: cats,
      seasons: seasons,
      items: raw.items.map(normalizeItem)
    };
  }
  function readSaved() {
    try {
      var s = localStorage.getItem(LS_DATA);
      if (!s) return null;
      var parsed = JSON.parse(s);
      if (!parsed || !Array.isArray(parsed.items)) return null;
      return parsed;
    } catch (e) { return null; }
  }
  function saveLocal() {
    try {
      data.site = data.site || {};
      data.site.updatedAt = todayISO();
      localStorage.setItem(LS_DATA, JSON.stringify(data));
    } catch (e) {
      toast('이 브라우저에 저장하지 못했어요 (저장 공간 부족). JSON 내보내기를 이용해 주세요.');
    }
  }

  async function loadData() {
    var res = await fetch(DATA_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var raw = await res.json();
    originalData = normalizeData(raw);
    var saved = readSaved();
    if (saved) {
      try { data = normalizeData(saved, originalData); }
      catch (e) { data = originalData; }
    } else {
      data = originalData;
    }
  }

  // ---------------------------------------------------------------- rendering
  function renderAll() {
    renderCategories();
    renderFilters();
    renderStats();
    renderCards();
    renderFooter();
  }

  function renderCategories() {
    var wrap = $('categoryTabs');
    wrap.textContent = '';
    var total = data.items.length;
    var allTab = el('button', {
      type: 'button', class: 'cat-tab' + (state.category === 'all' ? ' is-active' : ''),
      role: 'tab', 'aria-selected': state.category === 'all' ? 'true' : 'false',
      onclick: function () { state.category = 'all'; renderCategories(); renderCards(); }
    },
      el('span', { class: 'cat-ico', html: CAT_ICONS.all, style: 'color:#FF7A59' }),
      el('span', { text: '전체 자료' }),
      el('span', { class: 'cat-count', text: total })
    );
    wrap.append(allTab);
    data.categories.forEach(function (c) {
      var count = data.items.filter(function (i) { return i.category === c.id; }).length;
      var color = CAT_COLORS[c.color] || '#8A91B4';
      var tab = el('button', {
        type: 'button', class: 'cat-tab' + (state.category === c.id ? ' is-active' : ''),
        role: 'tab', 'aria-selected': state.category === c.id ? 'true' : 'false',
        title: c.desc || c.name,
        onclick: function () { state.category = c.id; renderCategories(); renderCards(); }
      },
        el('span', { class: 'cat-ico', html: CAT_ICONS[c.id] || CAT_ICONS.all, style: 'color:' + color }),
        el('span', { text: c.short || c.name }),
        el('span', { class: 'cat-count', text: count })
      );
      wrap.append(tab);
    });
  }

  function renderFilters() {
    // 월별
    var sel = $('monthSelect');
    var prev = state.month;
    sel.textContent = '';
    sel.append(el('option', { value: 'all', text: '전체 월' }));
    var monthCounts = {};
    data.items.forEach(function (it) { (it.month || []).forEach(function (m) { monthCounts[m] = (monthCounts[m] || 0) + 1; }); });
    for (var m = 1; m <= 12; m++) {
      sel.append(el('option', { value: String(m), text: m + '월' + (monthCounts[m] ? ' (' + monthCounts[m] + ')' : '') }));
    }
    sel.value = prev;

    // 절기별
    var chips = $('seasonChips');
    chips.textContent = '';
    var options = [{ id: 'all', label: '전체 절기' }].concat(data.seasons || []);
    options.forEach(function (s) {
      var btn = el('button', {
        type: 'button', class: 'season-chip' + (state.season === s.id ? ' is-active' : ''),
        'aria-pressed': state.season === s.id ? 'true' : 'false',
        text: s.label,
        onclick: function () { state.season = s.id; renderFilters(); renderCards(); }
      });
      chips.append(btn);
    });
  }

  function renderStats() {
    var wrap = $('heroStats');
    wrap.textContent = '';
    var total = data.items.length;
    var ready = data.items.filter(function (i) { return !!i.url; }).length;
    var pending = total - ready;
    var catCount = data.categories.length;
    var updated = (data.site && data.site.updatedAt) || '';
    wrap.append(
      el('span', { class: 'stat-pill coral' }, el('b', { text: total }), '개 자료'),
      el('span', { class: 'stat-pill mint' }, el('b', { text: ready }), '개 바로 받기'),
      el('span', { class: 'stat-pill indigo' }, el('b', { text: pending }), '개 공유 링크 연결 예정'),
      el('span', { class: 'stat-pill' }, el('b', { text: catCount }), '개 카테고리')
    );
    var fu = $('footerUpdated');
    if (fu) fu.textContent = updated ? ('최근 갱신 ' + updated) : '';
  }

  function getFiltered() {
    var q = state.q.trim().toLowerCase();
    var tokens = q.split(/\s+/).filter(Boolean);
    var list = data.items.filter(function (it) {
      if (state.category !== 'all' && it.category !== state.category) return false;
      if (state.month !== 'all' && (it.month || []).indexOf(Number(state.month)) === -1) return false;
      if (state.season !== 'all' && (it.season || []).indexOf(state.season) === -1) return false;
      if (tokens.length) {
        var hay = [it.title, it.description, it.fileName, it.type, (it.tags || []).join(' '), (it.season || []).map(seasonLabel).join(' ')].join(' ').toLowerCase();
        for (var t = 0; t < tokens.length; t++) if (hay.indexOf(tokens[t]) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      var da = a.date || '', db = b.date || '';
      if (da !== db) return da < db ? 1 : -1;
      var ma = a.modifiedAt || '', mb = b.modifiedAt || '';
      if (ma !== mb) return ma < mb ? 1 : -1;
      return a.title.localeCompare(b.title, 'ko');
    });
    return list;
  }

  function renderCards() {
    var grid = $('archiveGrid');
    var empty = $('emptyState');
    grid.textContent = '';
    var list = getFiltered();
    var isFiltered = state.category !== 'all' || state.month !== 'all' || state.season !== 'all' || state.q.trim() !== '';
    $('resultCount').textContent = '';
    if (isFiltered) {
      $('resultCount').append('전체 ', el('b', { text: data.items.length }), '개 중 ', el('b', { text: list.length }), '개 자료');
    } else {
      $('resultCount').append('전체 ', el('b', { text: list.length }), '개 자료');
    }
    $('resetFilters').hidden = !isFiltered;

    if (!list.length) {
      grid.hidden = true;
      empty.hidden = false;
      var cat = categoryById(state.category);
      var hasQuery = state.month !== 'all' || state.season !== 'all' || state.q.trim() !== '';
      $('emptyTitle').textContent = hasQuery ? '조건에 맞는 자료가 없어요' : '아직 등록된 자료가 없어요';
      $('emptyDesc').textContent = hasQuery
        ? '다른 카테고리·월·절기를 골라 보거나 검색어를 지워 보세요.'
        : (cat ? '"' + cat.name + '" 자료는 아직 준비 중이에요. ' : '') + '관리자 모드에서 직접 자료를 추가할 수 있어요.';
      $('emptyAddBtn').hidden = hasQuery;
      return;
    }
    grid.hidden = false;
    empty.hidden = true;

    var frag = document.createDocumentFragment();
    list.forEach(function (it) { frag.append(createCard(it)); });
    grid.append(frag);
  }

  function createCard(it) {
    var cat = categoryById(it.category) || { name: it.category, color: 'indigo' };
    var card = el('article', { class: 'card', dataset: { id: it.id } });

    // 상단 배지
    var top = el('div', { class: 'card-top' },
      el('span', { class: 'badge ' + (cat.color || 'indigo'), text: cat.name }),
      el('span', { class: 'badge type', text: TYPE_LABELS[it.type] || (it.type || '파일').toUpperCase() })
    );
    card.append(top);

    // 제목 · 설명
    card.append(el('h3', { class: 'card-title', text: it.title }));
    if (it.description) card.append(el('p', { class: 'card-desc', text: it.description }));

    // 태그 (월 · 절기 · 태그)
    var tags = el('div', { class: 'card-tags' });
    (it.month || []).forEach(function (m) { tags.append(el('span', { class: 'tag', text: m + '월' })); });
    (it.season || []).forEach(function (s) { tags.append(el('span', { class: 'tag', text: '절기 · ' + seasonLabel(s) })); });
    (it.tags || []).slice(0, 5).forEach(function (t) { tags.append(el('span', { class: 'tag', text: '#' + t })); });
    if (tags.childNodes.length) card.append(tags);

    // 메타
    var meta = el('div', { class: 'card-meta' });
    if (it.date) meta.append(el('span', {}, '📅', formatDate(it.date)));
    if (it.fileSize) meta.append(el('span', {}, '💾', formatBytes(it.fileSize)));
    if (it.fileName) meta.append(el('span', { class: 'card-path', title: it.fileName }, it.fileName));
    card.append(meta);

    // 하단 링크
    var foot = el('div', { class: 'card-foot' });
    if (it.url) {
      foot.append(el('a', {
        class: 'card-link', href: it.url, target: '_blank', rel: 'noopener noreferrer',
        text: '자료 열기 ↗', 'aria-label': it.title + ' 자료 열기 (새 창)'
      }));
    } else {
      foot.append(el('span', { class: 'card-link pending', title: 'OneDrive 공유 링크가 아직 연결되지 않았습니다' },
        el('span', { html: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 3a9 9 0 1 1-8.5 6 1 1 0 0 1 1.9.6A7 7 0 1 0 12 5a1 1 0 0 1 0-2Zm0 4a1 1 0 0 1 1 1v3.6l2.3 1.3a1 1 0 1 1-1 1.7l-2.8-1.6A1 1 0 0 1 11 12V8a1 1 0 0 1 1-1Z" fill="currentColor"/></svg>' }),
        '공유 링크 연결 예정'
      ));
    }
    card.append(foot);

    // 관리자 버튼
    if (adminUnlocked) {
      var adm = el('div', { class: 'card-admin' },
        el('button', { type: 'button', class: 'admin-mini link', text: it.url ? '링크 수정' : '링크 연결', onclick: function () { openEditor(it, true); } }),
        el('button', { type: 'button', class: 'admin-mini', text: '수정', onclick: function () { openEditor(it, false); } }),
        el('button', { type: 'button', class: 'admin-mini danger', text: '삭제', onclick: function () { askDelete(it); } })
      );
      if (it.onedrivePath) {
        adm.append(el('span', { class: 'card-path', title: it.onedrivePath }, 'OneDrive: ' + it.onedrivePath));
      }
      card.append(adm);
    }
    return card;
  }

  function renderFooter() {
    var fu = $('footerUpdated');
    if (fu) {
      var updated = (data.site && data.site.updatedAt) || '';
      fu.textContent = updated ? ('최근 갱신 ' + updated) : '';
    }
  }

  // ---------------------------------------------------------------- modal helpers
  function openModal(id) {
    lastFocus = document.activeElement;
    var m = $(id);
    m.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeModal(id) {
    var m = $(id);
    if (!m || m.hidden) return;
    m.hidden = true;
    if (!$$('.modal-backdrop').some(function (x) { return !x.hidden; })) document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
  }
  function closeTopModal() {
    var open = $$('.modal-backdrop').filter(function (x) { return !x.hidden; });
    if (!open.length) return;
    // 확인 모달이 열려 있으면 확인 모달을 먼저 닫음
    var confirmEl = $('confirmModal');
    var target = !confirmEl.hidden ? confirmEl : open[open.length - 1];
    closeModal(target.id);
  }
  function showConfirm(opts) {
    $('confirmTitle').textContent = opts.title || '확인';
    $('confirmMessage').textContent = opts.message || '';
    $('confirmOk').textContent = opts.okLabel || '확인';
    confirmAction = opts.onOk || null;
    openModal('confirmModal');
    setTimeout(function () { $('confirmOk').focus(); }, 30);
  }

  // ---------------------------------------------------------------- admin
  function updateAdminUI() {
    $('adminBar').hidden = !adminUnlocked;
    $('adminStateChip').hidden = !adminUnlocked;
    var btn = $('adminBtn');
    btn.classList.toggle('is-unlocked', adminUnlocked);
    $('adminBtnLabel').textContent = adminUnlocked ? '관리자 ✓' : '관리자';
    var saved = readSaved();
    $('adminDataNote').textContent = saved
      ? '이 브라우저 편집본 사용 중 · JSON 내보내기로 반영'
      : '편집 내용은 이 브라우저에 저장 · JSON 내보내기로 반영';
    renderCards();
  }

  function openLogin() {
    $('loginError').hidden = true;
    $('loginPassword').value = '';
    openModal('loginModal');
    setTimeout(function () { $('loginPassword').focus(); }, 40);
  }
  function tryUnlock(pw) {
    if (!pw) { showLoginError('비밀번호를 입력해 주세요.'); return; }
    if (sha256Hex(pw) === currentPwHash()) {
      adminUnlocked = true;
      try { sessionStorage.setItem(SS_ADMIN, '1'); } catch (e) { /* ignore */ }
      closeModal('loginModal');
      updateAdminUI();
      toast('관리자 모드가 열렸어요');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      var pending = pendingAfterLogin;
      pendingAfterLogin = null;
      if (pending === 'add') openEditor(null, false);
    } else {
      showLoginError('비밀번호가 올바르지 않아요.');
      $('loginPassword').select();
    }
  }
  function showLoginError(msg) {
    var e = $('loginError');
    e.textContent = msg;
    e.hidden = false;
  }
  function lockAdmin() {
    adminUnlocked = false;
    try { sessionStorage.removeItem(SS_ADMIN); } catch (e) { /* ignore */ }
    updateAdminUI();
    toast('관리자 모드를 잠갔어요');
  }

  function buildCheckChips(containerId, options, selected) {
    var wrap = $(containerId);
    wrap.textContent = '';
    options.forEach(function (o) {
      var input = el('input', { type: 'checkbox', value: o.value, 'aria-label': o.label });
      input.checked = selected.indexOf(o.value) !== -1;
      wrap.append(el('label', { class: 'check-chip' }, input, el('span', { text: o.label })));
    });
  }
  function getChecked(containerId) {
    return $$('#' + containerId + ' input:checked').map(function (i) { return i.value; });
  }

  function openEditor(item, focusUrl) {
    var editing = !!item;
    $('edHeading').textContent = editing ? '자료 수정' : '새 자료 추가';
    $('edError').hidden = true;
    $('edId').value = editing ? item.id : '';
    $('edTitle').value = editing ? item.title : '';
    $('edCategory').textContent = '';
    (data.categories || []).forEach(function (c) {
      $('edCategory').append(el('option', { value: c.id, text: c.name }));
    });
    var defaultCategory = state.category !== 'all' ? state.category : ((data.categories[0] && data.categories[0].id) || 'sermon');
    $('edCategory').value = editing ? (item.category || defaultCategory) : defaultCategory;
    var typeSel = $('edType');
    var t = editing ? (item.type || 'etc') : 'pptx';
    if (!TYPE_LABELS[t] || !$$('option', typeSel).some(function (o) { return o.value === t; })) {
      typeSel.value = 'etc';
    } else {
      typeSel.value = t;
    }
    $('edDate').value = editing ? (item.date || '') : '';
    $('edSize').value = editing && item.fileSize ? String(item.fileSize) : '';
    $('edTags').value = editing ? (item.tags || []).join(', ') : '';
    $('edDesc').value = editing ? (item.description || '') : '';
    $('edPath').value = editing ? (item.onedrivePath || '') : '';
    $('edUrl').value = editing ? (item.url || '') : '';

    var monthOpts = [];
    for (var m = 1; m <= 12; m++) monthOpts.push({ value: String(m), label: m + '월' });
    var selMonths = editing
      ? (item.month || []).map(String)
      : (state.month !== 'all' ? [state.month] : []);
    buildCheckChips('edMonths', monthOpts, selMonths);

    var seasonOpts = (data.seasons || []).map(function (s) { return { value: s.id, label: s.label }; });
    var selSeasons = editing ? (item.season || []) : (state.season !== 'all' ? [state.season] : []);
    buildCheckChips('edSeasons', seasonOpts, selSeasons);

    openModal('editorModal');
    setTimeout(function () {
      if (focusUrl && editing) { $('edUrl').focus(); $('edUrl').select && $('edUrl').select(); }
      else $('edTitle').focus();
    }, 40);
  }

  function submitEditor(ev) {
    ev.preventDefault();
    var err = $('edError');
    err.hidden = true;
    var title = $('edTitle').value.trim();
    var category = $('edCategory').value;
    var url = $('edUrl').value.trim();
    var catIds = (data.categories || []).map(function (c) { return c.id; });
    if (!title) { showEdError('제목을 입력해 주세요.'); $('edTitle').focus(); return; }
    if (catIds.indexOf(category) === -1) { showEdError('카테고리를 골라 주세요.'); return; }
    if (url && !/^https?:\/\/\S+$/i.test(url)) { showEdError('공유 링크는 http:// 또는 https://로 시작하는 주소를 넣어 주세요.'); $('edUrl').focus(); return; }

    var id = $('edId').value;
    var prev = id ? data.items.filter(function (i) { return i.id === id; })[0] : null;
    var newItem = normalizeItem({
      id: id || ('custom-' + Date.now().toString(36)),
      title: title,
      category: category,
      type: $('edType').value,
      fileName: prev ? prev.fileName : '',
      date: $('edDate').value || '',
      month: getChecked('edMonths').map(Number),
      season: getChecked('edSeasons'),
      tags: $('edTags').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      description: $('edDesc').value.trim(),
      onedrivePath: $('edPath').value.trim(),
      fileSize: Number($('edSize').value) || 0,
      modifiedAt: prev ? prev.modifiedAt : '',
      url: url,
      shareStatus: url ? 'shared' : 'pending'
    });
    if (prev) {
      data.items = data.items.map(function (i) { return i.id === id ? newItem : i; });
    } else {
      data.items.push(newItem);
    }
    saveLocal();
    closeModal('editorModal');
    renderAll();
    updateAdminUI();
    toast(prev ? '자료를 수정했어요' : '새 자료를 추가했어요');
  }
  function showEdError(msg) {
    var e = $('edError');
    e.textContent = msg;
    e.hidden = false;
  }

  function askDelete(it) {
    showConfirm({
      title: '자료 삭제',
      message: '"' + it.title + '" 자료를 목록에서 삭제할까요? (원본 OneDrive 파일은 지워지지 않습니다)',
      okLabel: '삭제',
      onOk: function () {
        data.items = data.items.filter(function (i) { return i.id !== it.id; });
        saveLocal();
        renderAll();
        updateAdminUI();
        toast('자료를 삭제했어요');
      }
    });
  }

  function exportJSON() {
    data.site = data.site || {};
    data.site.updatedAt = todayISO();
    var blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'archive-data.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('archive-data.json 파일을 내려받았어요 — data/ 폴더에 올리면 반영됩니다');
  }

  function importJSONFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try { parsed = JSON.parse(String(reader.result)); }
      catch (e) { toast('JSON 파일을 읽지 못했어요 — 형식을 확인해 주세요'); return; }
      var incoming;
      try { incoming = normalizeData(parsed, originalData); }
      catch (e) { toast('가져올 수 없는 JSON이에요 — items 배열을 확인해 주세요'); return; }
      showConfirm({
        title: 'JSON 가져오기',
        message: '가져온 JSON의 자료 ' + incoming.items.length + '개로 현재 목록(' + data.items.length + '개)을 바꿀까요?',
        okLabel: '가져오기',
        onOk: function () {
          data = incoming;
          saveLocal();
          renderAll();
          updateAdminUI();
          toast('JSON을 가져왔어요 (' + data.items.length + '개 자료)');
        }
      });
    };
    reader.readAsText(file, 'utf-8');
  }

  function resetToOriginal() {
    showConfirm({
      title: '원본으로 되돌리기',
      message: '이 브라우저에 저장된 편집 내용을 버리고 data/archive-data.json 원본으로 되돌릴까요? (비밀번호는 그대로입니다)',
      okLabel: '되돌리기',
      onOk: function () {
        try { localStorage.removeItem(LS_DATA); } catch (e) { /* ignore */ }
        data = normalizeData(JSON.parse(JSON.stringify(originalData)));
        renderAll();
        updateAdminUI();
        toast('data/archive-data.json 원본으로 되돌렸어요');
      }
    });
  }

  function submitPassword(ev) {
    ev.preventDefault();
    var err = $('pwError');
    err.hidden = true;
    var cur = $('pwCurrent').value, n1 = $('pwNew').value, n2 = $('pwNew2').value;
    if (sha256Hex(cur) !== currentPwHash()) { pwError('현재 비밀번호가 올바르지 않아요.'); return; }
    if (n1.length < 4) { pwError('새 비밀번호는 4자 이상으로 정해 주세요.'); return; }
    if (n1 !== n2) { pwError('새 비밀번호 확인이 일치하지 않아요.'); return; }
    try {
      if (n1 === '1004') localStorage.removeItem(LS_PW);
      else localStorage.setItem(LS_PW, sha256Hex(n1));
    } catch (e) { pwError('이 브라우저에 저장하지 못했어요.'); return; }
    closeModal('pwModal');
    toast('비밀번호를 바꿨어요 (이 브라우저에만 적용)');
  }
  function pwError(msg) {
    var e = $('pwError');
    e.textContent = msg;
    e.hidden = false;
  }

  // ---------------------------------------------------------------- events
  function bindEvents() {
    $('adminBtn').addEventListener('click', function () {
      if (adminUnlocked) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast('관리자 모드가 열려 있어요 — 상단 도구 막대를 사용하세요');
      } else {
        openLogin();
      }
    });
    $('loginForm').addEventListener('submit', function (ev) { ev.preventDefault(); tryUnlock($('loginPassword').value); });
    $('loginCancel').addEventListener('click', function () { pendingAfterLogin = null; closeModal('loginModal'); });

    $('btnAdd').addEventListener('click', function () { openEditor(null, false); });
    $('emptyAddBtn').addEventListener('click', function () {
      if (adminUnlocked) openEditor(null, false);
      else { pendingAfterLogin = 'add'; openLogin(); }
    });
    $('btnExport').addEventListener('click', exportJSON);
    $('btnImport').addEventListener('click', function () { $('importFile').value = ''; $('importFile').click(); });
    $('importFile').addEventListener('change', function (ev) { importJSONFile(ev.target.files && ev.target.files[0]); });
    $('btnPw').addEventListener('click', function () {
      $('pwError').hidden = true;
      $('pwCurrent').value = ''; $('pwNew').value = ''; $('pwNew2').value = '';
      openModal('pwModal');
      setTimeout(function () { $('pwCurrent').focus(); }, 40);
    });
    $('pwForm').addEventListener('submit', submitPassword);
    $('pwCancel').addEventListener('click', function () { closeModal('pwModal'); });
    $('btnReset').addEventListener('click', resetToOriginal);
    $('btnLock').addEventListener('click', lockAdmin);

    $('editorForm').addEventListener('submit', submitEditor);
    $('edCancel').addEventListener('click', function () { closeModal('editorModal'); });
    $('edClose').addEventListener('click', function () { closeModal('editorModal'); });

    $('confirmOk').addEventListener('click', function () {
      var fn = confirmAction;
      confirmAction = null;
      closeModal('confirmModal');
      if (typeof fn === 'function') fn();
    });
    $('confirmCancel').addEventListener('click', function () { confirmAction = null; closeModal('confirmModal'); });

    // 배경 클릭으로 닫기
    $$('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('mousedown', function (ev) {
        if (ev.target === backdrop) {
          if (backdrop.id === 'confirmModal') confirmAction = null;
          if (backdrop.id === 'loginModal') pendingAfterLogin = null;
          closeModal(backdrop.id);
        }
      });
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeTopModal();
    });

    // 검색
    var searchTimer = null;
    $('searchInput').addEventListener('input', function (ev) {
      var v = ev.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { state.q = v; renderCards(); }, 120);
    });
    $('monthSelect').addEventListener('change', function (ev) { state.month = ev.target.value; renderCards(); });
    $('resetFilters').addEventListener('click', function () {
      state = { category: 'all', month: 'all', season: 'all', q: '' };
      $('searchInput').value = '';
      $('monthSelect').value = 'all';
      renderCategories(); renderFilters(); renderCards();
    });
  }

  // ---------------------------------------------------------------- init
  async function init() {
    bindEvents();
    try {
      await loadData();
    } catch (e) {
      var empty = $('emptyState');
      $('archiveGrid').hidden = true;
      empty.hidden = false;
      $('emptyTitle').textContent = '자료를 불러오지 못했어요';
      $('emptyDesc').textContent = 'data/archive-data.json 파일을 읽지 못했습니다. 잠시 후 새로고침해 주세요. (' + (e && e.message ? e.message : e) + ')';
      $('emptyAddBtn').hidden = true;
      $('resultCount').textContent = '';
      return;
    }
    try {
      if (sessionStorage.getItem(SS_ADMIN) === '1') adminUnlocked = true;
    } catch (e) { /* ignore */ }
    renderAll();
    updateAdminUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 테스트용 최소 노출 (DOMContentLoaded 이후 사용)
  window.__lfgcArchive = {
    sha256Hex: sha256Hex,
    getData: function () { return data; },
    getState: function () { return state; }
  };
})();
