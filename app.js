/* =========================================================
   런던순복음교회 유아부 아카이브 — app.js
   - data/archive-data.json 을 읽어 6개 메뉴(월별 주일 예배 · 성경학교 · 성회 ·
     연극 · 스킷 · 율동 · 찬양 · 공과 · 만들기 · PPT 게임 · 놀이)로 렌더링
   - 카테고리별 필터(월별 · 시즌/연도 · 암송 종류 · 구분), 키워드 검색
   - 연극 · 스킷: 유튜브 영상 아래에 연결된 대본 · 배경 PPT · 음원 바로 펼침
   - 오디오(mp3 · m4a · wav): 1drv.ms 보기 링크 + ?download=1 로 바로 듣는 <audio> 플레이어
   - 관리자(비밀번호, SHA-256 해시 검증) : 추가 · 수정 · 삭제 · 링크 연결
     → 브라우저 localStorage 저장 + data/archive-data.json 내보내기/가져오기

   참고(디자인 메모): YouTube 썸네일이 없는 파일 카드는 파일 형식(PDF · PPTX · JPG · PNG)별
   라인 일러스트를 공통으로 씁니다. 같은 형식의 카드가 한 섹션에 몰리면 같은 그림이 반복되어
   중복처럼 보일 수 있어, 카드마다 아이디 해시로 일러스트를 좌우 반전(.cover-art.flip)해
   미세한 변화를 줍니다. (2026-12-20: 2026 졸업장 이미지 10건은 개인별 졸업장이라 목록에서 제외)
   ========================================================= */
(function () {
  'use strict';

  var DATA_URL = 'data/archive-data.json';
  var LS_DATA = 'lfgc_archive_data_v2';
  var LS_PW = 'lfgc_archive_pw_hash_v1';
  var SS_ADMIN = 'lfgc_archive_admin_v1';
  // 기본 관리자 비밀번호의 SHA-256 해시 (평문 저장 안 함)
  var DEFAULT_PW_HASH = '7bd909c8c050c3de74fe419633a8f08a10eb6ef1da9029979129c90b3d9dda63';

  var TYPE_LABELS = {
    pptx: 'PPT', pdf: 'PDF', md: '대본 MD', docx: 'DOCX', hwp: 'HWP', hwpx: 'HWPX',
    xlsx: 'XLSX', png: 'PNG', jpg: 'JPG', jpeg: 'JPG', mp4: 'MP4', mov: 'MOV',
    mp3: 'MP3', m4a: 'M4A', wav: 'WAV', zip: 'ZIP', youtube: 'YouTube', etc: '기타'
  };
  var AUDIO_TYPES = { mp3: true, m4a: true, wav: true };
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  // 성경학교 · 성회 4시즌
  var VBS_SEASONS = [
    { id: 'winter', label: '겨울 · 신년성회', short: '신년성회' },
    { id: 'spring', label: '봄 · 부활성회', short: '부활성회' },
    { id: 'summer', label: '여름 · 여름성경학교', short: '여름성경학교' },
    { id: 'autumn', label: '가을 · 가을성회', short: '가을성회' }
  ];
  // 성경학교 · 성회 역할 순서
  var VBS_ROLES = [
    { id: 'plan', title: '계획표 · 시간표', note: '시간표 · 계획서 · 일정표 · 안내' },
    { id: 'sermon', title: '설교 PPT · 원고', note: '성회 · 성경학교 설교 PPT와 설교 원고' },
    { id: 'craft', title: '공과 · 만들기', note: '공과 · 만들기 도안과 활동 자료' },
    { id: 'game', title: '게임 · 활동', note: '게임 · 미니올림픽 · 활동' },
    { id: 'drama', title: '연극 · 대본', note: '성경학교 · 성회 연극 대본' },
    { id: 'media', title: '영상 · 음향 · 이미지', note: '찬양 · 음향 · 영상 · 이미지' }
  ];
  // 율동 · 찬양 안의 구분
  var DANCE_VIEWS = [
    { id: 'video', title: '율동 · 찬양 영상', note: '런던순복음교회 유튜브 @lfgcmmt 에 공개된 교사 율동 · 찬양 영상' },
    { id: 'praise', title: '찬양 음원', note: '주기도문 · 축복송 · 헌금송 · 예배 진행 음원' },
    { id: 'recitation', title: '성경 암송', note: 'AR · MR 반주 · 월별 암송 · 졸업암송' }
  ];
  var RECIT_TYPES = [
    { id: '졸업암송', label: '졸업암송' },
    { id: 'AR', label: 'AR' },
    { id: 'MR', label: 'MR' }
  ];
  // 공과 · 만들기 구분
  var CRAFT_VIEWS = [
    { id: 'craft', title: '공과 · 만들기', note: '공과 활동과 만들기 도안' },
    { id: 'event', title: '행사 · 졸업', note: '졸업 · 어버이날 등 행사 자료' },
    { id: 'hangul', title: '한글 연습', note: '한글 글자 연습 자료' },
    { id: 'etc', title: '운영 · 기타', note: '운영에 필요한 기타 자료' }
  ];
  // PPT 게임 · 놀이 구분
  var GAME_VIEWS = [
    { id: 'ppt', title: 'PPT 게임 · 퀴즈', note: 'PPT로 바로 진행하는 게임 · 퀴즈' },
    { id: 'sheet', title: '활동지 · 놀이', note: '인쇄해서 쓰는 게임 활동지' },
    { id: 'retreat', title: '성경학교 · 성회 게임', note: 'OX 게임 · 카드 짝꿍 찾기 — 성경학교 · 성회에서 사용' }
  ];

  // 카테고리별 커버 라인 일러스트 (정적 내부 상수)
  var COVER_STROKE = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  var COVER_ART = {
    worship: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="24" y="16" width="112" height="70" rx="8"/><path d="M80 86v12M60 106l20-8 20 8"/><path d="M66 40l26 13-26 13V40Z"/><path d="M42 28h10M42 36h5" opacity=".45"/><path d="M112 30h10M112 38h5" opacity=".45"/></svg>',
    vbs: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><path d="M80 16 30 34h100L80 16Z"/><path d="M44 44v40M64 44v40M96 44v40M116 44v40"/><path d="M28 94h104"/><path d="M80 36v8" opacity=".5"/></svg>',
    craft: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="58" y="14" width="68" height="82" rx="8"/><path d="M58 34h28M58 44h18" opacity=".45"/><path d="M40 30l42 42M40 72l42-42"/><circle cx="32" cy="88" r="8"/><circle cx="32" cy="18" r="8"/></svg>',
    game: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><circle cx="52" cy="60" r="26"/><circle cx="108" cy="60" r="26"/><path d="M42 52l20 16M42 68l20-16" opacity=".8"/><path d="M98 60h20M108 50v20" opacity=".8"/></svg>',
    dance: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><path d="M68 86V32l44-10v50"/><circle cx="56" cy="90" r="11"/><circle cx="100" cy="78" r="11"/><path d="M68 46l44-10" opacity=".5"/><path d="M22 100c8-6 16-6 24 0s16 6 24 0" opacity=".4"/></svg>',
    drama: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><path d="M74 18l12 24 26 4-19 18 5 26-24-13-24 13 5-26-19-18 26-4 12-24Z"/><path d="M124 24l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" opacity=".5"/><path d="M130 78l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" opacity=".4"/></svg>'
  };

  // 파일 형식별 커버 라인 일러스트 (카테고리 그림보다 먼저 적용)
  var COVER_ART_BY_TYPE = {
    md: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="36" y="14" width="88" height="96" rx="9"/><path d="M54 36h52M54 50h52M54 64h40M54 78h46M54 92h26" opacity=".75"/><path d="M110 14v18h14" opacity=".5"/></svg>',
    pdf: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="30" y="24" width="66" height="82" rx="8" opacity=".45"/><rect x="46" y="16" width="66" height="82" rx="8"/><path d="M62 42h34M62 56h34M62 70h22" opacity=".6"/><path d="M112 58l16 28h-32l16-28Z" opacity=".55"/></svg>',
    png: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="28" y="20" width="104" height="82" rx="10"/><circle cx="56" cy="46" r="9"/><path d="M32 96l30-30 22 22 18-16 26 24" opacity=".8"/></svg>',
    jpg: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="28" y="20" width="104" height="82" rx="10"/><circle cx="56" cy="46" r="9"/><path d="M32 96l30-30 22 22 18-16 26 24" opacity=".8"/></svg>',
    xlsx: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="30" y="18" width="100" height="86" rx="9"/><path d="M30 42h100M30 64h100M30 84h100M64 42v62M98 42v62" opacity=".65"/></svg>',
    docx: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="38" y="14" width="84" height="96" rx="9"/><path d="M56 40h48M56 54h48M56 68h48M56 82h30" opacity=".7"/></svg>',
    hwp: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="38" y="14" width="84" height="96" rx="9"/><path d="M56 40h48M56 54h48M56 68h48M56 82h30" opacity=".7"/></svg>',
    hwpx: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="38" y="14" width="84" height="96" rx="9"/><path d="M56 40h48M56 54h48M56 68h48M56 82h30" opacity=".7"/></svg>',
    mp4: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="26" y="22" width="108" height="78" rx="10"/><path d="M68 42l28 19-28 19V42Z"/><path d="M26 40h12M26 54h12M26 68h12M122 40h12M122 54h12M122 68h12" opacity=".45"/></svg>',
    zip: '<svg viewBox="0 0 160 120" ' + COVER_STROKE + ' aria-hidden="true"><rect x="34" y="32" width="92" height="72" rx="9"/><path d="M58 32V22h44v10M80 44v10M80 62v10M80 80h.01"/></svg>'
  };
  function coverArtFor(it) {
    return COVER_ART_BY_TYPE[it.type] || COVER_ART[it.category] || COVER_ART.worship;
  }
  function hashFlip(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return (h % 2) === 1;
  }

  var originalData = null;   // data/archive-data.json 원본
  var data = null;           // 현재 화면에 쓰는 자료
  var itemById = {};
  var adminUnlocked = false;
  var pendingAfterLogin = null;
  var lastFocus = null;
  var state = { category: 'all', q: '', month: 'all', year: 'all', vbsSeason: 'all', danceView: 'all', recitationType: 'all', recMonth: 'all', craftView: 'all', gameView: 'all' };
  var confirmAction = null;
  var detailId = null;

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
  function vbsSeason(id) {
    for (var i = 0; i < VBS_SEASONS.length; i++) if (VBS_SEASONS[i].id === id) return VBS_SEASONS[i];
    return null;
  }
  function vbsSeasonLabel(id) { var s = vbsSeason(id); return s ? s.label : ''; }
  function vbsSeasonShort(id) { var s = vbsSeason(id); return s ? s.short : ''; }
  function coverYear(it) {
    if (it.date && /^\d{4}/.test(it.date)) return it.date.slice(0, 4);
    var m = String(it.title || '').match(/20\d{2}/);
    if (m) return m[0];
    // 날짜 · 제목에 연도가 없으면 폴더 경로의 연도(예: LFGC 유아부 여름성경학교/2024/…)에서 찾는다
    m = String(it.folderPath || '').match(/(?:^|\/)(20\d{2})(?:년|\b)/);
    return m ? m[1] : '';
  }
  function itemCategories(it) {
    var arr = [it.category];
    (it.secondaryCategories || []).forEach(function (c) { if (arr.indexOf(c) === -1) arr.push(c); });
    return arr;
  }
  function inCategory(it, cat) { return itemCategories(it).indexOf(cat) !== -1; }
  function itemsInCategory(cat) { return data.items.filter(function (it) { return inCategory(it, cat); }); }
  function isAudio(it) { return !!it && !!AUDIO_TYPES[it.type] && !!it.url; }
  function audioSrc(it) { return it.url + (it.url.indexOf('?') === -1 ? '?download=1' : '&download=1'); }
  function isYoutube(it) { return it.linkType === 'youtube' && !!it.youtubeId; }
  function assetsForVideo(videoId) {
    return data.items.filter(function (i) { return i.relatedVideoId === videoId; }).sort(compareAsset);
  }
  function gameSubgroup(it) {
    if (it.category === 'game') return it.subgroup;
    if (it.subgroup === 'game' || it.vbsRole === 'game') return 'retreat';
    return it.subgroup;
  }
  function compareAsset(a, b) {
    var rank = { docx: 0, hwp: 0, hwpx: 0, pdf: 0, pptx: 1, mp3: 2, m4a: 2, wav: 2, mp4: 3, png: 4, jpg: 4, jpeg: 4 };
    var ra = rank[a.type] !== undefined ? rank[a.type] : 5, rb = rank[b.type] !== undefined ? rank[b.type] : 5;
    if (ra !== rb) return ra - rb;
    return String(a.title).localeCompare(String(b.title), 'ko');
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3000);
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
  function youtubeIdFromUrl(url) {
    var m = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url || '');
    return m ? m[1] : '';
  }
  function defaultSubgroup(cat) {
    if (cat === 'worship') return 'sermon';
    if (cat === 'vbs') return 'sermon';
    if (cat === 'drama') return 'other';
    if (cat === 'dance') return 'praise';
    if (cat === 'craft') return 'craft';
    if (cat === 'game') return 'ppt';
    return '';
  }
  function normalizeItem(it) {
    it = it || {};
    var url = typeof it.url === 'string' ? it.url.trim() : '';
    var ytId = youtubeIdFromUrl(url) || String(it.youtubeId || '').trim();
    var isYt = it.linkType === 'youtube' || (!!ytId && it.linkType !== 'folder');
    if (isYt && !url && ytId) url = 'https://www.youtube.com/watch?v=' + ytId;
    if (isYt && !ytId && url) ytId = youtubeIdFromUrl(url);
    if (isYt && !ytId) isYt = false;
    var months = Array.isArray(it.month) ? it.month : (it.month ? [it.month] : []);
    var seasons = Array.isArray(it.season) ? it.season : (it.season ? [it.season] : []);
    var category = String(it.category || 'worship');
    var secondary = Array.isArray(it.secondaryCategories) ? it.secondaryCategories.map(String).filter(function (c) { return c && c !== category; }) : [];
    return {
      id: String(it.id || ('custom-' + Math.random().toString(36).slice(2, 10))),
      title: String(it.title || '제목 없음'),
      category: category,
      subgroup: String(it.subgroup || defaultSubgroup(category)),
      vbsSeason: String(it.vbsSeason || ''),
      vbsRole: String(it.vbsRole || ''),
      secondaryCategories: secondary,
      relatedVideoId: String(it.relatedVideoId || ''),
      recitationType: String(it.recitationType || ''),
      type: String(it.type || 'etc').toLowerCase(),
      fileName: String(it.fileName || ''),
      date: it.date ? String(it.date) : '',
      month: months.map(Number).filter(function (n) { return n >= 1 && n <= 12; }),
      season: seasons.map(String),
      tags: Array.isArray(it.tags) ? it.tags.map(String) : [],
      description: String(it.description || ''),
      onedrivePath: String(it.onedrivePath || ''),
      folderPath: String(it.folderPath || ''),
      fileSize: Number(it.fileSize) || 0,
      modifiedAt: String(it.modifiedAt || ''),
      url: url,
      linkType: isYt ? 'youtube' : (url ? (it.linkType === 'folder' ? 'folder' : 'file') : 'none'),
      youtubeId: isYt ? ytId : '',
      thumbnail: isYt ? String(it.thumbnail || ('https://i.ytimg.com/vi/' + ytId + '/hqdefault.jpg')) : '',
      duration: isYt ? String(it.duration || '') : '',
      format: isYt ? String(it.format || 'YouTube') : String(it.format || ''),
      publishedAt: String(it.publishedAt || ''),
      sourceChannel: String(it.sourceChannel || ''),
      shareStatus: (url || isYt) ? 'shared' : 'pending'
    };
  }
  function normalizeData(raw, fallback) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) throw new Error('자료 형식이 올바르지 않아요 (items 배열이 없습니다).');
    var base = fallback || raw;
    var cats = Array.isArray(raw.categories) && raw.categories.length ? raw.categories : (base.categories || []);
    var seasons = Array.isArray(raw.seasons) && raw.seasons.length ? raw.seasons : (base.seasons || []);
    var site = Object.assign({}, base.site || {}, raw.site || {});
    return {
      schemaVersion: raw.schemaVersion || 2,
      site: site,
      categories: cats,
      seasons: seasons,
      items: raw.items.map(normalizeItem),
      referenceItems: Array.isArray(raw.referenceItems) ? raw.referenceItems : (Array.isArray(base.referenceItems) ? base.referenceItems : [])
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
  function cloneData(d) {
    return normalizeData(JSON.parse(JSON.stringify(d)));
  }
  function rebuildIndex() {
    itemById = {};
    (data.items || []).forEach(function (i) { itemById[i.id] = i; });
  }

  async function loadData() {
    var res = await fetch(DATA_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var raw = await res.json();
    originalData = normalizeData(raw);
    var saved = readSaved();
    if (saved) {
      try { data = normalizeData(saved, originalData); }
      catch (e) { data = cloneData(originalData); }
    } else {
      data = cloneData(originalData);
    }
    rebuildIndex();
  }

  // ---------------------------------------------------------------- rendering · common
  function renderAll() {
    renderCategories();
    renderFilters();
    renderStats();
    renderSections();
    renderFooter();
  }

  function catCount(id) {
    if (id === 'all') return data.items.length;
    return itemsInCategory(id).length;
  }

  function renderCategories() {
    var wrap = $('categoryTabs');
    wrap.textContent = '';
    var total = data.items.length;
    wrap.append(el('button', {
      type: 'button', class: 'cat-tab' + (state.category === 'all' ? ' is-active' : ''),
      role: 'tab', 'aria-selected': state.category === 'all' ? 'true' : 'false',
      onclick: function () { state.category = 'all'; renderAllTabsAndContent(); }
    },
      el('span', { class: 'cat-dot', style: 'background:#17191E' }),
      el('span', { text: '전체' }),
      el('span', { class: 'cat-count', text: total })
    ));
    data.categories.forEach(function (c) {
      var count = catCount(c.id);
      var color = CAT_DOT[c.color] || '#8A8F99';
      wrap.append(el('button', {
        type: 'button', class: 'cat-tab' + (state.category === c.id ? ' is-active' : ''),
        role: 'tab', 'aria-selected': state.category === c.id ? 'true' : 'false',
        title: c.desc || c.name,
        onclick: function () { state.category = c.id; renderAllTabsAndContent(); }
      },
        el('span', { class: 'cat-dot', style: 'background:' + color }),
        el('span', { text: c.short || c.name }),
        el('span', { class: 'cat-count', text: count })
      ));
    });
  }
  var CAT_DOT = { coral: '#C25A42', mint: '#4F7D6B', sky: '#4A6FA5', sun: '#A97C3F', rose: '#A85568', indigo: '#3F4B8C', slate: '#56607C' };

  function renderAllTabsAndContent() {
    renderCategories();
    renderFilters();
    renderSections();
  }

  function renderStats() {
    var wrap = $('heroStats');
    wrap.textContent = '';
    var total = data.items.length;
    var ytCount = data.items.filter(function (i) { return i.type === 'youtube'; }).length;
    var updated = (data.site && data.site.updatedAt) || '';
    var fu = $('footerUpdated');
    if (fu) fu.textContent = updated ? ('최근 갱신 ' + updated.replace(/-/g, '.')) : '';
    wrap.hidden = total === 0;
    var heroActions = document.querySelector('.hero-actions');
    if (heroActions) heroActions.hidden = total === 0;
    var searchJump = $('searchJumpBtn');
    if (searchJump) searchJump.hidden = total === 0;
    if (total === 0) return;
    var items = [
      { label: '수록 자료', value: total, unit: '개' },
      { label: '카테고리', value: data.categories.length, unit: '개' },
      { label: '유튜브 영상', value: ytCount, unit: '편' }
    ];
    items.forEach(function (s) {
      wrap.append(el('div', { class: 'stat' },
        el('dt', { text: s.label }),
        el('dd', {}, String(s.value), s.unit ? el('span', { class: 'unit', text: s.unit }) : null)
      ));
    });
  }

  // ---------------------------------------------------------------- search & filtering
  function searchTokens() {
    return state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  }
  function haystack(it) {
    var parts = [it.title, it.description, it.fileName, it.type, it.subgroup, it.recitationType, it.vbsSeason ? vbsSeasonLabel(it.vbsSeason) : '', (it.tags || []).join(' '), (it.season || []).map(seasonLabel).join(' ')];
    (it.secondaryCategories || []).forEach(function (c) { var cat = categoryById(c); if (cat) parts.push(cat.name); });
    var cat = categoryById(it.category); if (cat) parts.push(cat.name);
    (it.month || []).forEach(function (m) { parts.push(m + '월'); });
    return parts.join(' ').toLowerCase();
  }
  function matchQuery(it, tokens) {
    if (!tokens.length) return true;
    var hay = haystack(it);
    for (var i = 0; i < tokens.length; i++) if (hay.indexOf(tokens[i]) === -1) return false;
    return true;
  }
  function sortByDateDesc(list) {
    return list.slice().sort(function (a, b) {
      var da = a.date || '', db = b.date || '';
      if (da !== db) return da < db ? 1 : -1;
      var ma = a.modifiedAt || '', mb = b.modifiedAt || '';
      if (ma !== mb) return ma < mb ? 1 : -1;
      return a.title.localeCompare(b.title, 'ko');
    });
  }
  function sortByModifiedTitle(list) {
    return list.slice().sort(function (a, b) {
      var da = a.date || '', db = b.date || '';
      if (da !== db) return da < db ? 1 : -1;
      var ma = a.modifiedAt || '', mb = b.modifiedAt || '';
      if (ma !== mb) return ma < mb ? 1 : -1;
      return a.title.localeCompare(b.title, 'ko');
    });
  }
  function sortRecitation(list) {
    return list.slice().sort(function (a, b) {
      var ma = (a.month && a.month.length) ? a.month[0] : 99, mb = (b.month && b.month.length) ? b.month[0] : 99;
      if (ma !== mb) return ma - mb;
      var ta = a.recitationType || '', tb = b.recitationType || '';
      if (ta !== tb) return ta.localeCompare(tb, 'ko');
      return a.title.localeCompare(b.title, 'ko');
    });
  }
  // 연극 · 스킷 영상: 1월 → 12월 월별 오름차순, 같은 달은 연도 · 제목 순, 월 정보 없으면 맨 뒤
  function sortDramaByMonth(list) {
    return list.slice().sort(function (a, b) {
      var ma = (a.month && a.month.length) ? a.month[0] : 99, mb = (b.month && b.month.length) ? b.month[0] : 99;
      if (ma !== mb) return ma - mb;
      var ya = String(a.date || '').slice(0, 4), yb = String(b.date || '').slice(0, 4);
      if (ya !== yb) return ya < yb ? -1 : 1;
      return String(a.title).localeCompare(String(b.title), 'ko');
    });
  }

  // ---------------------------------------------------------------- contextual filters
  function chipRow(label, options, current, onPick) {
    var row = el('div', { class: 'chip-row' });
    row.append(el('span', { class: 'chip-row-label', text: label }));
    var chips = el('div', { class: 'chips', role: 'group', 'aria-label': label });
    options.forEach(function (o) {
      var btn = el('button', {
        type: 'button', class: 'filter-chip' + (current === o.value ? ' is-active' : ''),
        'aria-pressed': current === o.value ? 'true' : 'false',
        onclick: function () { onPick(o.value); renderFilters(); renderSections(); }
      },
        el('span', { text: o.label }),
        o.count !== undefined ? el('span', { class: 'filter-chip-count', text: o.count }) : null
      );
      chips.append(btn);
    });
    row.append(chips);
    return row;
  }

  function renderFilters() {
    var box = $('contextFilters');
    box.textContent = '';
    var tokens = searchTokens();
    var cat = state.category;
    var rows = [];

    if (cat === 'worship') {
      var baseAll = itemsInCategory('worship');
      var mainAll = baseAll.filter(function (i) { return i.subgroup === 'sermon' || i.subgroup === 'home'; });
      var base = mainAll.filter(function (i) { return matchQuery(i, tokens); });
      var yearBase = state.year === 'all' ? base : base.filter(function (i) { return coverYear(i) === state.year; });
      var monthOpts = [{ value: 'all', label: '전체', count: yearBase.length }];
      for (var m = 1; m <= 12; m++) {
        monthOpts.push({ value: String(m), label: m + '월', count: yearBase.filter(function (i) { return (i.month || []).indexOf(m) !== -1; }).length });
      }
      monthOpts.push({ value: 'none', label: '날짜 없음', count: yearBase.filter(function (i) { return !(i.month || []).length; }).length });
      rows.push(chipRow('월별', monthOpts, state.month, function (v) { state.month = v; }));

      var mBase = base.filter(function (i) { return state.month === 'all' ? true : (state.month === 'none' ? !(i.month || []).length : (i.month || []).indexOf(Number(state.month)) !== -1); });
      var years = [];
      baseAll.forEach(function (i) { var y = coverYear(i); if (y && years.indexOf(y) === -1) years.push(y); });
      years.sort();
      var yearOpts = [{ value: 'all', label: '전체 연도', count: mBase.length }];
      years.forEach(function (y) {
        var yc = mBase.filter(function (i) { return coverYear(i) === y; }).length;
        if (yc > 0 || state.year === y) yearOpts.push({ value: y, label: y + '년', count: yc });
      });
      rows.push(chipRow('연도', yearOpts, state.year, function (v) { state.year = v; }));
    } else if (cat === 'vbs') {
      var vAll = itemsInCategory('vbs').filter(function (i) { return matchQuery(i, tokens); });
      var yFiltered = state.year === 'all' ? vAll : vAll.filter(function (i) { return coverYear(i) === state.year; });
      var seasonOpts = [{ value: 'all', label: '전체 시즌', count: yFiltered.length }];
      VBS_SEASONS.forEach(function (s) {
        seasonOpts.push({ value: s.id, label: s.label, count: yFiltered.filter(function (i) { return i.vbsSeason === s.id; }).length });
      });
      rows.push(chipRow('시즌', seasonOpts, state.vbsSeason, function (v) { state.vbsSeason = v; }));

      var sFiltered = state.vbsSeason === 'all' ? vAll : vAll.filter(function (i) { return i.vbsSeason === state.vbsSeason; });
      var vyears = [];
      vAll.forEach(function (i) { var y = coverYear(i); if (y && vyears.indexOf(y) === -1) vyears.push(y); });
      vyears.sort();
      var vyOpts = [{ value: 'all', label: '전체 연도', count: sFiltered.length }];
      vyears.forEach(function (y) {
        var yc = sFiltered.filter(function (i) { return coverYear(i) === y; }).length;
        if (yc > 0 || state.year === y) vyOpts.push({ value: y, label: y + '년', count: yc });
      });
      rows.push(chipRow('연도', vyOpts, state.year, function (v) { state.year = v; }));
    } else if (cat === 'dance') {
      var dAll = itemsInCategory('dance').filter(function (i) { return matchQuery(i, tokens); });
      var dOpts = [{ value: 'all', label: '전체', count: dAll.length }];
      DANCE_VIEWS.forEach(function (v) {
        dOpts.push({ value: v.id, label: v.title, count: dAll.filter(function (i) { return i.subgroup === v.id; }).length });
      });
      rows.push(chipRow('구분', dOpts, state.danceView, function (v) { state.danceView = v; if (v !== 'recitation') { state.recitationType = 'all'; state.recMonth = 'all'; } }));
      if (state.danceView === 'recitation') {
        var rAll = dAll.filter(function (i) { return i.subgroup === 'recitation'; });
        var typeBase = state.recMonth === 'all' ? rAll : rAll.filter(function (i) { return (i.month || []).indexOf(Number(state.recMonth)) !== -1; });
        var tOpts = [{ value: 'all', label: '전체', count: typeBase.length }];
        RECIT_TYPES.forEach(function (t) {
          tOpts.push({ value: t.id, label: t.label, count: typeBase.filter(function (i) { return i.recitationType === t.id; }).length });
        });
        rows.push(chipRow('암송 종류', tOpts, state.recitationType, function (v) { state.recitationType = v; }));

        var typeFiltered = state.recitationType === 'all' ? rAll : rAll.filter(function (i) { return i.recitationType === state.recitationType; });
        var rmOpts = [{ value: 'all', label: '전체 월', count: typeFiltered.length }];
        for (var rm = 1; rm <= 12; rm++) {
          rmOpts.push({ value: String(rm), label: rm + '월', count: typeFiltered.filter(function (i) { return (i.month || []).indexOf(rm) !== -1; }).length });
        }
        rows.push(chipRow('암송 월', rmOpts, state.recMonth, function (v) { state.recMonth = v; }));
      }
    } else if (cat === 'craft') {
      var cAll = itemsInCategory('craft').filter(function (i) { return matchQuery(i, tokens); });
      var cOpts = [{ value: 'all', label: '전체', count: cAll.length }];
      CRAFT_VIEWS.forEach(function (v) {
        cOpts.push({ value: v.id, label: v.title, count: cAll.filter(function (i) { return i.subgroup === v.id; }).length });
      });
      rows.push(chipRow('구분', cOpts, state.craftView, function (v) { state.craftView = v; }));
    } else if (cat === 'game') {
      var gAll = itemsInCategory('game').filter(function (i) { return matchQuery(i, tokens); });
      var gOpts = [{ value: 'all', label: '전체', count: gAll.length }];
      GAME_VIEWS.forEach(function (v) {
        gOpts.push({ value: v.id, label: v.title, count: gAll.filter(function (i) { return gameSubgroup(i) === v.id; }).length });
      });
      rows.push(chipRow('구분', gOpts, state.gameView, function (v) { state.gameView = v; }));
    }

    if (!rows.length) { box.hidden = true; return; }
    box.hidden = false;
    rows.forEach(function (r) { box.append(r); });
  }

  // ---------------------------------------------------------------- sections
  function sectionHead(title, count, note) {
    return el('div', { class: 'section-head' },
      el('div', { class: 'section-head-main' },
        el('h2', { class: 'section-title', text: title }),
        el('span', { class: 'section-count', text: count + '건' })
      ),
      note ? el('p', { class: 'section-note', text: note }) : null
    );
  }
  function newGrid() { return el('div', { class: 'archive-grid' }); }
  function appendCards(grid, list) {
    var frag = document.createDocumentFragment();
    list.forEach(function (it, idx) {
      var card = createCard(it);
      if (idx < 12) card.style.animationDelay = (idx * 28) + 'ms';
      else card.style.animationDelay = '0ms';
      frag.append(card);
    });
    grid.append(frag);
  }
  function sectionBlock(key, title, count, note, list) {
    var grid = newGrid();
    appendCards(grid, list);
    return el('section', { class: 'archive-section', dataset: { section: key } }, sectionHead(title, count, note), grid);
  }

  function setResultInfo(extraText) {
    var rc = $('resultCount');
    rc.textContent = '';
    if (extraText) { rc.append(extraText); return; }
    rc.append(el('b', { text: '' }));
  }

  function hasActiveFilter() {
    if (state.q.trim() !== '') return true;
    if (state.category === 'worship') return state.month !== 'all' || state.year !== 'all';
    if (state.category === 'vbs') return state.vbsSeason !== 'all' || state.year !== 'all';
    if (state.category === 'dance') return state.danceView !== 'all';
    if (state.category === 'craft') return state.craftView !== 'all';
    if (state.category === 'game') return state.gameView !== 'all';
    return false;
  }

  function updateResultRow(shown, parts) {
    var rc = $('resultCount');
    rc.textContent = '';
    if (state.category === 'all') {
      if (state.q.trim() !== '') rc.append('전체 ', el('b', { text: data.items.length }), '개 중 ', el('b', { text: shown }), '개 자료');
      else rc.append(el('b', { text: shown }), '개 자료');
    } else if (parts && parts.length) {
      rc.append(parts.join(' · '), ' — ', el('b', { text: shown }), '개 자료');
    } else {
      rc.append(el('b', { text: shown }), '개 자료');
    }
    $('resetFilters').hidden = !hasActiveFilter();
  }

  function renderSections() {
    var wrap = $('archiveSections');
    var empty = $('emptyState');
    wrap.textContent = '';
    var total = data.items.length;
    var toolbar = document.querySelector('.browse .toolbar');
    if (toolbar) toolbar.hidden = total === 0;
    var tokens = searchTokens();

    if (total === 0) {
      wrap.hidden = true;
      empty.hidden = false;
      $('emptyTitle').textContent = '자료를 정리하고 있어요';
      $('emptyDesc').textContent = 'LFGC 유아부 예배자료 폴더를 정리 중입니다. 곧 유아부 예배에 필요한 자료로 다시 채워집니다.';
      $('emptyAddBtn').hidden = true;
      updateResultRow(0);
      return;
    }

    var shown = 0;
    var frag = document.createDocumentFragment();

    if (state.category === 'all') {
      var all = data.items.filter(function (i) { return matchQuery(i, tokens); });
      all = sortByDateDesc(all);
      shown = all.length;
      if (all.length) {
        var g = newGrid();
        appendCards(g, all);
        frag.append(g);
      }
    } else if (state.category === 'worship') {
      shown = renderWorship(frag, tokens);
    } else if (state.category === 'vbs') {
      shown = renderVbs(frag, tokens);
    } else if (state.category === 'drama') {
      shown = renderDrama(frag, tokens);
    } else if (state.category === 'dance') {
      shown = renderDance(frag, tokens);
    } else if (state.category === 'craft') {
      shown = renderCraft(frag, tokens);
    } else if (state.category === 'game') {
      shown = renderGame(frag, tokens);
    }

    if (!shown) {
      wrap.hidden = true;
      empty.hidden = false;
      $('emptyTitle').textContent = hasActiveFilter() ? '조건에 맞는 자료가 없어요' : '아직 등록된 자료가 없어요';
      $('emptyDesc').textContent = hasActiveFilter() ? '다른 카테고리 · 필터를 골라 보거나 검색어를 지워 보세요.' : '관리자 모드에서 직접 자료를 추가할 수 있어요.';
      $('emptyAddBtn').hidden = hasActiveFilter();
      updateResultRow(0);
      return;
    }
    wrap.hidden = false;
    empty.hidden = true;
    wrap.append(frag);
    updateResultRow(shown, resultParts());
  }

  function resultParts() {
    if (state.category === 'worship') {
      var p = [];
      if (state.month === 'none') p.push('날짜 없음');
      else if (state.month !== 'all') p.push(state.month + '월');
      if (state.year !== 'all') p.push(state.year + '년');
      p.push(state.month === 'none' ? '주일 예배 자료' : (state.month === 'all' ? '월별 주일 예배' : '주일 예배 자료'));
      return p;
    }
    if (state.category === 'vbs') {
      var p2 = ['성경학교 · 성회'];
      if (state.vbsSeason !== 'all') p2.push(vbsSeasonLabel(state.vbsSeason));
      if (state.year !== 'all') p2.push(state.year + '년');
      return p2;
    }
    if (state.category === 'dance') {
      var p3 = ['율동 · 찬양'];
      if (state.danceView === 'video') p3.push('율동 · 찬양 영상');
      else if (state.danceView === 'praise') p3.push('찬양 음원');
      else if (state.danceView === 'recitation') {
        p3.push('성경 암송');
        if (state.recitationType !== 'all') p3.push(state.recitationType);
        if (state.recMonth !== 'all') p3.push(state.recMonth + '월');
      }
      return p3;
    }
    if (state.category === 'craft') {
      var p4 = ['공과 · 만들기'];
      if (state.craftView !== 'all') { var v = CRAFT_VIEWS.filter(function (x) { return x.id === state.craftView; })[0]; if (v) p4.push(v.title); }
      return p4;
    }
    if (state.category === 'game') {
      var p5 = ['PPT 게임 · 놀이'];
      if (state.gameView !== 'all') { var gv = GAME_VIEWS.filter(function (x) { return x.id === state.gameView; })[0]; if (gv) p5.push(gv.title); }
      return p5;
    }
    if (state.category === 'drama') return ['연극 · 스킷'];
    return [];
  }

  // ---------------------------------------------------------------- category renderers
  function renderWorship(frag, tokens) {
    var base = itemsInCategory('worship');
    var main = base.filter(function (i) { return (i.subgroup === 'sermon' || i.subgroup === 'home') && matchQuery(i, tokens); });
    var ref = base.filter(function (i) { return i.subgroup === 'reference' && matchQuery(i, tokens); });
    if (state.year !== 'all') {
      main = main.filter(function (i) { return coverYear(i) === state.year; });
      ref = ref.filter(function (i) { return coverYear(i) === state.year; });
    }
    if (state.month !== 'all') {
      main = main.filter(function (i) {
        if (state.month === 'none') return !(i.month || []).length;
        return (i.month || []).indexOf(Number(state.month)) !== -1;
      });
    }
    var sermons = sortByDateDesc(main.filter(function (i) { return i.subgroup === 'sermon'; }));
    var homes = sortByDateDesc(main.filter(function (i) { return i.subgroup === 'home'; }));
    var shown = sermons.length + homes.length;
    var ctx = state.month === 'none' ? '날짜 없음' : (state.month !== 'all' ? state.month + '월' : '전체 월');
    if (sermons.length) frag.append(sectionBlock('worship-sermon', '설교 PPT · 원고', sermons.length, ctx + ' 주일 예배 설교 PPT와 설교 원고', sermons));
    if (homes.length) frag.append(sectionBlock('worship-home', '가정학습지 · 액티비티북', homes.length, ctx + ' 가정에서 다시 나누는 월간 활동지 · 액티비티북', homes));

    // 2023~2027 학년도 운영 계획 파일 — 접힌 참고 자료 (연간계획표 탭 없음)
    if (state.month === 'all' && ref.length) {
      var shownRef = sortByDateDesc(ref).sort(function (a, b) { return coverYear(a).localeCompare(coverYear(b)) || a.title.localeCompare(b.title, 'ko'); });
      var grid = newGrid();
      appendCards(grid, shownRef);
      var det = el('details', { class: 'ref-collapse' },
        el('summary', {},
          el('span', { class: 'ref-summary-title', text: '참고 · 학년도 운영 계획 파일 (2023~2027)' }),
          el('span', { class: 'ref-summary-count', text: shownRef.length + '건' }),
          el('span', { class: 'ref-summary-hint', text: '펼쳐 보기' })
        ),
        el('p', { class: 'ref-note', text: '학년도별 운영 계획 파일입니다. 주일 예배 자료와 함께 필요할 때만 펼쳐 볼 수 있도록 아래에 접어 두었습니다.' }),
        grid
      );
      frag.append(el('section', { class: 'archive-section ref-section', dataset: { section: 'worship-reference' } }, det));
    }
    return shown; // 참고 자료는 접힌 상태이므로 결과 개수에서 제외
  }

  function renderVbs(frag, tokens) {
    var base = itemsInCategory('vbs').filter(function (i) { return matchQuery(i, tokens); });
    if (state.vbsSeason !== 'all') base = base.filter(function (i) { return i.vbsSeason === state.vbsSeason; });
    if (state.year !== 'all') base = base.filter(function (i) { return coverYear(i) === state.year; });
    var shown = base.length;
    VBS_ROLES.forEach(function (role) {
      var list = base.filter(function (i) { return (i.vbsRole || (i.category === 'vbs' ? i.subgroup : '')) === role.id; });
      list = sortByDateDesc(list);
      if (list.length) frag.append(sectionBlock('vbs-' + role.id, role.title, list.length, role.note, list));
    });
    return shown;
  }

  function renderDrama(frag, tokens) {
    var base = itemsInCategory('drama').filter(function (i) { return matchQuery(i, tokens); });
    var videos = base.filter(function (i) { return i.subgroup === 'video'; });
    var others = base.filter(function (i) { return i.subgroup !== 'video' && !i.relatedVideoId; });
    videos = sortDramaByMonth(videos);
    others = sortByAssetGroup(others);
    var linked = data.items.filter(function (i) { return i.relatedVideoId; }).length;
    if (videos.length) {
      frag.append(sectionBlock('drama-video', '연극 · 스킷 영상', videos.length,
        '영상 카드의 「대본 · 자료 보기」를 누르면 그 영상의 대본 · 배경 PPT · 음원이 바로 아래에 펼쳐집니다. (영상에 연결된 자료 ' + linked + '건)', videos));
    }
    if (others.length) {
      frag.append(sectionBlock('drama-other', '기타 대본 · 배경 PPT · 음원', others.length,
        '특정 영상에 연결되지 않은 대본 · 배경 PPT · 음원과 연극 관련 자료입니다.', others));
    }
    return videos.length + others.length;
  }
  function sortByAssetGroup(list) {
    return list.slice().sort(function (a, b) {
      var ma = (a.month && a.month.length) ? a.month[0] : 99, mb = (b.month && b.month.length) ? b.month[0] : 99;
      if (ma !== mb) return ma - mb;
      if (a.type !== b.type) {
        var rank = { docx: 0, hwp: 0, hwpx: 0, pdf: 0 };
        var ra = rank[a.type] !== undefined ? rank[a.type] : 5, rb = rank[b.type] !== undefined ? rank[b.type] : 5;
        if (ra !== rb) return ra - rb;
      }
      return String(a.title).localeCompare(String(b.title), 'ko');
    });
  }

  function renderDance(frag, tokens) {
    var base = itemsInCategory('dance').filter(function (i) { return matchQuery(i, tokens); });
    var views = state.danceView === 'all' ? ['video', 'praise', 'recitation'] : [state.danceView];
    var shown = 0;
    views.forEach(function (v) {
      var meta = DANCE_VIEWS.filter(function (x) { return x.id === v; })[0] || { title: v, note: '' };
      if (v === 'video') {
        var list = sortByDateDesc(base.filter(function (i) { return i.subgroup === 'video'; }));
        if (list.length) { frag.append(sectionBlock('dance-video', meta.title, list.length, meta.note, list)); shown += list.length; }
      } else if (v === 'praise') {
        var list2 = sortByModifiedTitle(base.filter(function (i) { return i.subgroup === 'praise'; }));
        if (list2.length) { frag.append(sectionBlock('dance-praise', meta.title, list2.length, meta.note, list2)); shown += list2.length; }
      } else if (v === 'recitation') {
        var rAll = base.filter(function (i) { return i.subgroup === 'recitation'; });
        if (state.recMonth !== 'all') rAll = rAll.filter(function (i) { return (i.month || []).indexOf(Number(state.recMonth)) !== -1; });
        if (state.recitationType !== 'all') rAll = rAll.filter(function (i) { return i.recitationType === state.recitationType; });
        var types = state.recitationType === 'all' ? ['졸업암송', 'AR', 'MR'] : [state.recitationType];
        types.forEach(function (t) {
          var list3 = sortRecitation(rAll.filter(function (i) { return i.recitationType === t; }));
          if (list3.length) {
            frag.append(sectionBlock('dance-recitation-' + t, '성경 암송 · ' + t, list3.length, meta.note, list3));
            shown += list3.length;
          }
        });
      }
    });
    return shown;
  }

  function renderCraft(frag, tokens) {
    var base = itemsInCategory('craft').filter(function (i) { return matchQuery(i, tokens); });
    var views = state.craftView === 'all' ? CRAFT_VIEWS : CRAFT_VIEWS.filter(function (x) { return x.id === state.craftView; });
    var shown = 0;
    views.forEach(function (v) {
      var list = sortByModifiedTitle(base.filter(function (i) { return i.subgroup === v.id; }));
      if (list.length) { frag.append(sectionBlock('craft-' + v.id, v.title, list.length, v.note, list)); shown += list.length; }
    });
    return shown;
  }

  function renderGame(frag, tokens) {
    var base = itemsInCategory('game').filter(function (i) { return matchQuery(i, tokens); });
    var views = state.gameView === 'all' ? GAME_VIEWS : GAME_VIEWS.filter(function (x) { return x.id === state.gameView; });
    var shown = 0;
    views.forEach(function (v) {
      var list = sortByModifiedTitle(base.filter(function (i) { return gameSubgroup(i) === v.id; }));
      if (list.length) { frag.append(sectionBlock('game-' + v.id, v.title, list.length, v.note, list)); shown += list.length; }
    });
    return shown;
  }

  // ---------------------------------------------------------------- card
  function coverChips(it) {
    var out = [];
    if (it.vbsSeason) out.push(vbsSeasonShort(it.vbsSeason));
    else (it.season || []).filter(function (s) { return s !== 'other'; }).slice(0, 2).forEach(function (s) { out.push(seasonLabel(s)); });
    if (it.subgroup === 'recitation' && it.recitationType) out.push(it.recitationType);
    (it.month || []).slice(0, 1).forEach(function (m) { out.push(m + '월'); });
    return out;
  }

  function coverEl(it, cls) {
    var cat = categoryById(it.category) || { color: 'slate' };
    if (isYoutube(it)) {
      var yt = el('div', { class: (cls || 'card-cover') + ' yt-cover ' + (cat.color || 'slate') });
      yt.append(el('img', {
        class: 'yt-thumb', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer',
        src: it.thumbnail || ('https://i.ytimg.com/vi/' + it.youtubeId + '/hqdefault.jpg')
      }));
      yt.append(el('span', { class: 'yt-play', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor"/></svg>' }));
      if (it.duration) yt.append(el('span', { class: 'yt-duration', text: it.duration }));
      var ytRight = el('div', { class: 'chips-right' });
      coverChips(it).slice(0, 2).forEach(function (c) { ytRight.append(el('span', { class: 'chip', text: c })); });
      yt.append(el('div', { class: 'cover-tags' }, el('span', { class: 'chip type', text: 'YouTube' }), ytRight));
      return yt;
    }
    var cover = el('div', { class: (cls || 'card-cover') + ' ' + (cat.color || 'slate') });
    cover.append(el('div', { class: 'cover-art' + (hashFlip(it.id) ? ' flip' : ''), html: coverArtFor(it) }));
    var yr = coverYear(it);
    if (yr) cover.append(el('span', { class: 'cover-year', text: yr }));
    var chipsRight = el('div', { class: 'chips-right' });
    coverChips(it).slice(0, 3).forEach(function (c) { chipsRight.append(el('span', { class: 'chip', text: c })); });
    cover.append(el('div', { class: 'cover-tags' },
      el('span', { class: 'chip type', text: TYPE_LABELS[it.type] || (it.type || 'FILE').toUpperCase() }),
      chipsRight
    ));
    return cover;
  }

  function audioEl(it, cls) {
    return el('audio', { class: cls || 'card-audio', controls: true, preload: 'none', src: audioSrc(it) });
  }

  function buildAssetList(assets) {
    var ul = el('ul', { class: 'asset-list' });
    assets.forEach(function (a) {
      var li = el('li', { class: 'asset-row', dataset: { id: a.id } });
      var main = el('div', { class: 'asset-main' });
      var top = el('div', { class: 'asset-top' });
      top.append(el('span', { class: 'asset-type', text: TYPE_LABELS[a.type] || (a.type || 'FILE').toUpperCase() }));
      top.append(el('span', { class: 'asset-name', text: a.title }));
      main.append(top);
      if (isAudio(a)) main.append(audioEl(a, 'asset-audio'));
      li.append(main);
      var links = el('div', { class: 'asset-links' });
      if (isAudio(a)) {
        links.append(el('a', { class: 'asset-open', href: a.url, target: '_blank', rel: 'noopener noreferrer', title: 'OneDrive에서 듣기 · 받기', text: '듣기 · 받기 ↗' }));
      } else {
        links.append(el('a', { class: 'asset-open', href: a.url, target: '_blank', rel: 'noopener noreferrer', title: '자료 열기', text: '열기 ↗' }));
      }
      li.append(links);
      li.addEventListener('click', function (ev) {
        if (ev.target.closest('a,audio,button')) return;
        openDetail(a.id);
      });
      ul.append(li);
    });
    return ul;
  }

  function createCard(it) {
    var cat = categoryById(it.category) || { name: it.category, color: 'slate' };
    var card = el('article', { class: 'card card-' + it.category, dataset: { id: it.id } });
    card.addEventListener('click', function (ev) {
      if (ev.target.closest('a,button,audio,video,summary')) return;
      openDetail(it.id);
    });

    card.append(coverEl(it, 'card-cover'));

    var body = el('div', { class: 'card-body' });
    body.append(el('h3', { class: 'card-title', text: it.title }));
    if (it.description) body.append(el('p', { class: 'card-desc', text: it.description }));

    var meta = el('div', { class: 'card-meta' });
    if (it.date) meta.append(el('span', { text: (isYoutube(it) ? '' : '') + formatDate(it.date) }));
    if (it.fileSize) {
      if (meta.childNodes.length) meta.append(el('span', { class: 'dot-sep' }));
      meta.append(el('span', { text: formatBytes(it.fileSize) }));
    }
    if (meta.childNodes.length) body.append(meta);

    var tags = el('div', { class: 'card-tags' });
    (it.tags || []).filter(function (t) { return t.indexOf('월별 주일 예배') === -1; }).slice(0, 3).forEach(function (t) { tags.append(el('span', { class: 'tag', text: '#' + t })); });
    if (tags.childNodes.length) body.append(tags);

    if (isAudio(it)) body.append(audioEl(it, 'card-audio'));
    card.append(body);

    var foot = el('div', { class: 'card-foot' + (isAudio(it) ? ' is-audio' : '') });
    if (isYoutube(it)) {
      foot.append(el('a', {
        class: 'card-link ready yt-link', href: it.url, target: '_blank', rel: 'noopener noreferrer',
        'aria-label': it.title + ' 유튜브에서 영상 보기 (새 창)', title: '유튜브에서 보기'
      },
        el('span', { class: 'yt-link-play', html: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor"/></svg>' }),
        '영상 보기',
        el('span', { html: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
      ));
    } else if (isAudio(it)) {
      foot.append(el('a', {
        class: 'card-link ready audio-link', href: it.url, target: '_blank', rel: 'noopener noreferrer',
        'aria-label': it.title + ' OneDrive에서 듣기 · 받기 (새 창)', title: 'OneDrive에서 듣기 · 받기'
      }, '듣기 · 받기', el('span', { html: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })));
      foot.append(el('a', {
        class: 'card-link download-link', href: audioSrc(it), target: '_blank', rel: 'noopener noreferrer',
        'aria-label': it.title + ' 오디오 파일 다운로드', title: '오디오 파일 다운로드 (오디오 파일로 열림)'
      }, '다운로드 ↓'));
    } else if (it.url) {
      var folderLink = it.linkType === 'folder';
      foot.append(el('a', {
        class: 'card-link ready', href: it.url, target: '_blank', rel: 'noopener noreferrer',
        'aria-label': it.title + (folderLink ? ' 공유 폴더에서 보기 (새 창)' : ' 자료 열기 (새 창)'),
        title: folderLink && it.folderPath ? ('공유 폴더 안 「' + it.folderPath + '」') : null
      },
        folderLink ? '공유 폴더 열기' : '자료 열기',
        el('span', { html: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
      ));
    } else {
      foot.append(el('button', {
        type: 'button', class: 'card-link pending', title: 'OneDrive 공유 링크가 아직 연결되지 않았습니다',
        onclick: function (ev) { ev.stopPropagation(); openDetail(it.id); }
      }, '공유 링크 연결 예정'));
    }
    card.append(foot);

    // 드라마 영상 아래에 연결된 대본 · 배경 PPT · 음원 펼침
    if (isYoutube(it) && it.category === 'drama' && it.subgroup === 'video') {
      var assets = assetsForVideo(it.id);
      if (assets.length) {
        var box = el('div', { class: 'video-assets', hidden: true });
        box.append(el('p', { class: 'video-assets-title', text: '이 영상의 대본 · 배경 PPT · 음원' }));
        box.append(buildAssetList(assets));
        var toggle = el('button', {
          type: 'button', class: 'asset-toggle', 'aria-expanded': 'false',
          onclick: function (ev) {
            ev.stopPropagation();
            var open = box.hidden;
            box.hidden = !open;
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.classList.toggle('is-open', open);
            var lab = toggle.querySelector('.asset-toggle-label');
            if (lab) lab.textContent = open ? '연결 자료 접기' : ('이 영상의 대본 · 자료 ' + assets.length + '건');
          }
        },
          el('span', { class: 'asset-toggle-ico', html: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm6 1v5h5M9 13h6M9 17h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' }),
          el('span', { class: 'asset-toggle-label', text: '이 영상의 대본 · 자료 ' + assets.length + '건' }),
          el('span', { class: 'asset-toggle-caret', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
        );
        card.append(toggle);
        card.append(box);
      }
    }

    if (adminUnlocked) {
      var adm = el('div', { class: 'card-admin' },
        el('button', { type: 'button', class: 'admin-mini link', text: it.url ? '링크 수정' : '링크 연결', onclick: function (ev) { ev.stopPropagation(); openEditor(it, true); } }),
        el('button', { type: 'button', class: 'admin-mini', text: '수정', onclick: function (ev) { ev.stopPropagation(); openEditor(it, false); } }),
        el('button', { type: 'button', class: 'admin-mini danger', text: '삭제', onclick: function (ev) { ev.stopPropagation(); askDelete(it); } })
      );
      if (it.onedrivePath) adm.append(el('span', { class: 'card-path', title: it.onedrivePath }, 'OneDrive · ' + it.onedrivePath));
      card.append(adm);
    }
    return card;
  }

  function renderFooter() {
    var fu = $('footerUpdated');
    if (fu) {
      var updated = (data.site && data.site.updatedAt) || '';
      fu.textContent = updated ? ('최근 갱신 ' + updated.replace(/-/g, '.')) : '';
    }
  }

  // ---------------------------------------------------------------- 상세 드로어
  function badgeForCategory(id) {
    var c = categoryById(id);
    if (!c) return null;
    return el('span', { class: 'badge ' + (c.color || 'neutral'), text: c.name });
  }

  function openDetail(id) {
    var it = itemById[id];
    if (!it) return;
    detailId = id;
    var cat = categoryById(it.category) || { name: it.category, color: 'slate' };
    var body = $('detailBody');
    body.textContent = '';

    // cover · YouTube 영상은 임베드 플레이어
    var yt = isYoutube(it);
    if (yt) {
      var embedWrap = el('div', { class: 'yt-embed-wrap' });
      embedWrap.append(el('div', { class: 'yt-embed' },
        el('iframe', {
          src: 'https://www.youtube-nocookie.com/embed/' + it.youtubeId + '?rel=0&modestbranding=1',
          title: it.title + ' — 유튜브 영상',
          loading: 'lazy',
          allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
          allowfullscreen: true,
          referrerpolicy: 'strict-origin-when-cross-origin'
        })
      ));
      embedWrap.append(el('div', { class: 'yt-embed-bar' },
        el('a', { class: 'yt-open', href: it.url, target: '_blank', rel: 'noopener noreferrer' },
          '유튜브에서 열기',
          el('span', { html: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
        )
      ));
      body.append(embedWrap);

      // 영상 바로 아래 — 연결된 대본 · 배경 PPT · 음원
      if (it.category === 'drama' && it.subgroup === 'video') {
        var assets = assetsForVideo(it.id);
        if (assets.length) {
          var assetsWrap = el('section', { class: 'detail-assets', 'aria-label': '이 영상의 대본 · 배경 PPT · 음원' });
          assetsWrap.append(el('div', { class: 'detail-assets-head' },
            el('h3', { class: 'detail-assets-title', text: '이 영상의 대본 · 배경 PPT · 음원' }),
            el('span', { class: 'detail-assets-count', text: assets.length + '건' })
          ));
          assetsWrap.append(buildAssetList(assets));
          body.append(assetsWrap);
        }
      }
    } else {
      var dCover = coverEl(it, 'detail-cover');
      body.append(dCover);
    }

    var content = el('div', { class: 'detail-content' });
    var isFolderLink = it.linkType === 'folder';
    var badges = el('div', { class: 'detail-badges' });
    badges.append(badgeForCategory(it.category));
    if (it.vbsSeason && it.category !== 'vbs') badges.append(el('span', { class: 'badge indigo', text: '성경학교 · 성회 · ' + vbsSeasonLabel(it.vbsSeason) }));
    else if (it.category === 'vbs' && it.vbsSeason) badges.append(el('span', { class: 'badge indigo', text: vbsSeasonLabel(it.vbsSeason) }));
    (it.secondaryCategories || []).forEach(function (c) {
      if (c === 'vbs') badges.append(el('span', { class: 'badge indigo', text: '성경학교 · 성회' }));
      else if (c === 'drama') badges.append(el('span', { class: 'badge rose', text: '연극 · 스킷' }));
      else if (c === 'game') badges.append(el('span', { class: 'badge sky', text: 'PPT 게임 · 놀이' }));
      else if (c === 'craft') badges.append(el('span', { class: 'badge mint', text: '공과 · 만들기' }));
    });
    if (it.subgroup === 'recitation' && it.recitationType) badges.append(el('span', { class: 'badge sun', text: '성경 암송 · ' + it.recitationType }));
    badges.append(el('span', { class: 'badge neutral', text: TYPE_LABELS[it.type] || (it.type || '파일').toUpperCase() }));
    badges.append(yt
      ? el('span', { class: 'badge mint', text: '홈페이지에서 바로 재생' })
      : (it.url ? el('span', { class: 'badge mint', text: isFolderLink ? '공유 폴더에서 보기' : (isAudio(it) ? '바로 듣기 가능' : '바로 받기 가능') }) : el('span', { class: 'badge neutral', text: '공유 링크 연결 예정' })));
    content.append(badges);
    content.append(el('h2', { class: 'detail-title', id: 'detailTitle', text: it.title }));
    if (it.description) content.append(el('p', { class: 'detail-desc', text: it.description }));

    // 오디오 — 상세 화면 안에서 바로 재생
    if (isAudio(it)) {
      content.append(el('div', { class: 'detail-audio-wrap' },
        audioEl(it, 'detail-audio'),
        el('p', { class: 'detail-audio-hint', text: '위 플레이어에서 바로 들을 수 있습니다. 「듣기 · 받기」는 OneDrive 보기 화면, 「다운로드」는 오디오 파일로 엽니다.' })
      ));
    }

    // 이 자료가 연결된 연극 영상
    if (it.relatedVideoId && itemById[it.relatedVideoId]) {
      var v = itemById[it.relatedVideoId];
      content.append(el('div', { class: 'related-video' },
        el('span', { class: 'related-label', text: '이 자료가 연결된 연극 영상' }),
        el('strong', { class: 'related-title', text: v.title }),
        el('button', { type: 'button', class: 'btn btn-ink btn-sm', onclick: function () { openDetail(v.id); }, text: '영상과 대본 함께 보기' })
      ));
    }

    var dl = el('dl', { class: 'detail-meta' });
    function addRow(label, value) {
      if (!value) return;
      dl.append(el('div', { class: 'row' }, el('dt', { text: label }), el('dd', { text: value })));
    }
    addRow(yt ? '업로드' : '날짜', it.date ? formatDate(it.date) : '');
    addRow('월', (it.month || []).length ? it.month.map(function (m) { return m + '월'; }).join(', ') : '');
    if (it.vbsSeason) addRow('시즌', vbsSeasonLabel(it.vbsSeason));
    addRow('절기', (it.season || []).length ? it.season.map(seasonLabel).join(', ') : '');
    if (yt) {
      addRow('영상 길이', it.duration);
      addRow('채널', it.sourceChannel ? ('유튜브 ' + it.sourceChannel) : '런던순복음교회 유튜브');
    }
    addRow('파일 형식', TYPE_LABELS[it.type] || (it.type || '').toUpperCase());
    addRow('파일 크기', it.fileSize ? formatBytes(it.fileSize) : '');
    addRow('파일 이름', it.fileName || '');
    if (it.folderPath) addRow('공유 폴더 안 경로', it.folderPath);
    if (adminUnlocked) addRow('OneDrive 경로', it.onedrivePath || '');
    content.append(dl);

    if ((it.tags || []).length) {
      var t = el('div', { class: 'detail-tags' });
      it.tags.forEach(function (x) { t.append(el('span', { class: 'tag', text: '#' + x })); });
      content.append(t);
    }

    var actions = el('div', { class: 'detail-actions' });
    if (yt) {
      // 유튜브 영상은 임베드 아래 「유튜브에서 열기」 보조 링크로 안내한다
    } else if (isAudio(it)) {
      actions.append(el('a', { class: 'btn btn-ink', href: it.url, target: '_blank', rel: 'noopener noreferrer' },
        '듣기 · 받기',
        el('span', { html: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
      ));
      actions.append(el('a', { class: 'btn btn-hairline', href: audioSrc(it), target: '_blank', rel: 'noopener noreferrer' },
        '다운로드 ↓',
        el('span', { html: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
      ));
    } else if (it.url) {
      actions.append(el('a', { class: 'btn btn-ink', href: it.url, target: '_blank', rel: 'noopener noreferrer' },
        isFolderLink ? '공유 폴더 열기' : '자료 열기',
        el('span', { html: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })
      ));
    } else {
      actions.append(el('button', { type: 'button', class: 'btn btn-hairline', disabled: true, style: 'opacity:.7;cursor:default', text: '공유 링크 연결 예정' }));
    }
    if (actions.childNodes.length) content.append(actions);

    content.append(el('p', { class: 'detail-note', text: yt
      ? '이 영상은 런던순복음교회 유튜브 채널(@lfgcmmt)에 공개된 유아부 영상입니다. 교회학교 사역을 위해 자유롭게 보시고 나눌 수 있으며, 비영리 목적 외 재판매는 금합니다.'
      : (it.url
        ? (isAudio(it)
          ? '이 음원은 런던순복음교회 유아부 OneDrive에 보관된 오디오 파일입니다. 플레이어에서 바로 듣거나 「다운로드」로 저장할 수 있어요. 교회학교 사역을 위해 자유롭게 사용할 수 있으며, 비영리 목적 외 재판매는 금합니다.'
          : (isFolderLink
            ? '이 자료는 런던순복음교회 유아부 OneDrive 공유 폴더 「LFGC 유아부 예배자료」 안에 있습니다. 「공유 폴더 열기」를 누른 뒤 위의 «공유 폴더 안 경로»를 따라가면 바로 보거나 내려받을 수 있어요. 자료는 교회학교 사역을 위해 자유롭게 사용할 수 있으며, 비영리 목적 외 재판매는 금합니다.'
            : '자료는 교회학교 사역을 위해 자유롭게 사용할 수 있습니다. 비영리 목적 외 재판매는 금합니다.'))
        : '아직 OneDrive 공유 링크가 연결되지 않아 바로 내려받을 수 없어요. 공유 링크가 연결되면 이 화면에서 바로 열 수 있습니다. 원본은 런던순복음교회 유아부 OneDrive에 보관되어 있습니다.') }));

    if (adminUnlocked) {
      content.append(el('div', { class: 'detail-admin' },
        el('button', { type: 'button', class: 'admin-mini link', text: it.url ? '링크 수정' : '링크 연결', onclick: function () { closeModal('detailModal'); openEditor(it, true); } }),
        el('button', { type: 'button', class: 'admin-mini', text: '수정', onclick: function () { closeModal('detailModal'); openEditor(it, false); } }),
        el('button', { type: 'button', class: 'admin-mini danger', text: '삭제', onclick: function () { closeModal('detailModal'); askDelete(it); } })
      ));
    }

    body.append(content);
    openModal('detailModal');
    var drawer = $('detailModal').querySelector('.drawer');
    if (drawer) drawer.scrollTop = 0;
    setTimeout(function () { $('detailClose').focus(); }, 40);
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
    if (id === 'detailModal') {
      detailId = null;
      var db = $('detailBody');
      if (db) db.textContent = ''; // 임베드 플레이어 · 오디오가 남아 소리가 이어지지 않도록 비운다
    }
    if (!$$('.modal-backdrop, .drawer-backdrop').some(function (x) { return !x.hidden; })) document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
  }
  function closeTopModal() {
    var order = ['confirmModal', 'editorModal', 'pwModal', 'loginModal', 'detailModal'];
    for (var i = 0; i < order.length; i++) {
      var m = $(order[i]);
      if (m && !m.hidden) { closeModal(order[i]); return; }
    }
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
    renderSections();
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
    var defaultCategory = state.category !== 'all' ? state.category : ((data.categories[0] && data.categories[0].id) || 'worship');
    $('edCategory').value = editing ? (item.category || defaultCategory) : defaultCategory;
    var typeSel = $('edType');
    var t = editing ? (item.type || 'etc') : 'pptx';
    if (!$$('option', typeSel).some(function (o) { return o.value === t; })) typeSel.value = 'etc';
    else typeSel.value = t;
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
      : (state.month !== 'all' && state.month !== 'none' ? [state.month] : []);
    buildCheckChips('edMonths', monthOpts, selMonths);

    var seasonOpts = (data.seasons || []).map(function (s) { return { value: s.id, label: s.label }; });
    var selSeasons = editing ? (item.season || []) : [];
    buildCheckChips('edSeasons', seasonOpts, selSeasons);

    openModal('editorModal');
    setTimeout(function () {
      if (focusUrl && editing) { $('edUrl').focus(); if ($('edUrl').select) $('edUrl').select(); }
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
    var prev = id ? itemById[id] : null;
    var newItem = normalizeItem({
      id: id || ('custom-' + Date.now().toString(36)),
      title: title,
      category: category,
      subgroup: prev ? prev.subgroup : defaultSubgroup(category),
      vbsSeason: prev ? prev.vbsSeason : '',
      vbsRole: prev ? prev.vbsRole : '',
      secondaryCategories: prev ? prev.secondaryCategories : [],
      relatedVideoId: prev ? prev.relatedVideoId : '',
      recitationType: prev ? prev.recitationType : '',
      type: $('edType').value,
      fileName: prev ? prev.fileName : '',
      date: $('edDate').value || '',
      month: getChecked('edMonths').map(Number),
      season: getChecked('edSeasons'),
      tags: $('edTags').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      description: $('edDesc').value.trim(),
      onedrivePath: $('edPath').value.trim(),
      folderPath: prev ? prev.folderPath : '',
      fileSize: Number($('edSize').value) || 0,
      modifiedAt: prev ? prev.modifiedAt : '',
      url: url,
      linkType: prev ? prev.linkType : (url ? 'file' : 'none'),
      youtubeId: prev ? prev.youtubeId : '',
      thumbnail: prev ? prev.thumbnail : '',
      duration: prev ? prev.duration : '',
      format: prev ? prev.format : '',
      publishedAt: prev ? prev.publishedAt : '',
      sourceChannel: prev ? prev.sourceChannel : '',
      shareStatus: url ? 'shared' : 'pending'
    });
    if (prev) {
      data.items = data.items.map(function (i) { return i.id === id ? newItem : i; });
    } else {
      data.items.push(newItem);
    }
    rebuildIndex();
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
        rebuildIndex();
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
          rebuildIndex();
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
        data = cloneData(originalData);
        rebuildIndex();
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
      if (sha256Hex(n1) === DEFAULT_PW_HASH) localStorage.removeItem(LS_PW);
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

  // ---------------------------------------------------------------- quick actions
  function resetFilterState() {
    state.month = 'all'; state.year = 'all'; state.vbsSeason = 'all'; state.danceView = 'all';
    state.recitationType = 'all'; state.recMonth = 'all'; state.craftView = 'all'; state.gameView = 'all';
    state.q = '';
    var si = $('searchInput');
    if (si) si.value = '';
  }
  function applyPreset(preset) {
    resetFilterState();
    state.category = preset.category || 'all';
    if (preset.month !== undefined) state.month = preset.month;
    if (preset.vbsSeason !== undefined) state.vbsSeason = preset.vbsSeason;
    renderAllTabsAndContent();
    var b = $('browse');
    if (b && b.scrollIntoView) b.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    $('searchJumpBtn').addEventListener('click', function () {
      var input = $('searchInput');
      if (input.scrollIntoView) input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(function () { input.focus(); }, 250);
    });
    $('heroSermonBtn').addEventListener('click', function () { applyPreset({ category: 'worship', month: '12' }); });
    var heroVbsBtn = $('heroVbsBtn');
    if (heroVbsBtn) heroVbsBtn.addEventListener('click', function () { applyPreset({ category: 'vbs' }); });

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

    $('detailClose').addEventListener('click', function () { closeModal('detailModal'); });

    $('confirmOk').addEventListener('click', function () {
      var fn = confirmAction;
      confirmAction = null;
      closeModal('confirmModal');
      if (typeof fn === 'function') fn();
    });
    $('confirmCancel').addEventListener('click', function () { confirmAction = null; closeModal('confirmModal'); });

    // 배경 클릭으로 닫기
    $$('.modal-backdrop, .drawer-backdrop').forEach(function (backdrop) {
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
      searchTimer = setTimeout(function () { state.q = v; renderFilters(); renderSections(); }, 120);
    });
    $('resetFilters').addEventListener('click', function () {
      resetFilterState();
      renderCategories(); renderFilters(); renderSections();
    });
  }

  // ---------------------------------------------------------------- init
  async function init() {
    bindEvents();
    try {
      await loadData();
    } catch (e) {
      var empty = $('emptyState');
      $('archiveSections').hidden = true;
      empty.hidden = false;
      $('emptyTitle').textContent = '자료를 불러오지 못했어요';
      $('emptyDesc').textContent = 'data/archive-data.json 파일을 읽지 못했습니다. 잠시 후 새로고침해 주세요. (' + (e && e.message ? e.message : e) + ')';
      $('emptyAddBtn').hidden = true;
      $('resultCount').textContent = '';
      var toolbar = document.querySelector('.browse .toolbar');
      if (toolbar) toolbar.hidden = true;
      var heroActions = document.querySelector('.hero-actions');
      if (heroActions) heroActions.hidden = true;
      $('heroStats').hidden = true;
      $('searchJumpBtn').hidden = true;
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
    getState: function () { return state; },
    itemsInCategory: itemsInCategory,
    audioSrc: audioSrc
  };
})();
