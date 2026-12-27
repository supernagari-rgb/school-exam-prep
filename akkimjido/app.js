/*!
 * 아낌지도 — 실시간 카카오맵 주변 혜택 지도 (PWA)
 * - 지도·매장 검색: Kakao Maps JS SDK (services.Places)
 * - 카드 혜택: cards.js 의 공개 약관 요약 규칙
 * - 개인정보: 카드번호를 받지 않으며, 선택한 카드·기준 결제금액만 기기 localStorage에 저장
 */
(function () {
  'use strict';

  var AC = window.AKKIM_CARDS;

  var keyMeta = document.querySelector('meta[name="akkimjido-kakao-key"]');
  var BUILD_KEY = keyMeta ? (keyMeta.getAttribute('content') || '').trim() : '';
  var HAS_BUILD_KEY = BUILD_KEY.length >= 16 && BUILD_KEY.indexOf('__KAKAO') !== 0;
  var DOMAIN_HINT = location.protocol === 'https:' ? location.origin : 'https://supernagari-rgb.github.io';

  var PRESETS = [
    { id: 'pangyo',   label: '판교역', lat: 37.394776, lng: 127.111160 },
    { id: 'sunae',    label: '수내역', lat: 37.378400, lng: 127.114400 },
    { id: 'jeongja',  label: '정자역', lat: 37.366500, lng: 127.108200 },
    { id: 'seohyeon', label: '서현역', lat: 37.385000, lng: 127.123600 },
    { id: 'ori',      label: '오리역', lat: 37.339900, lng: 127.108800 },
    { id: 'gangnam',  label: '강남역', lat: 37.497900, lng: 127.027600 }
  ];
  var RADII = [
    { m: 300, label: '300m' },
    { m: 500, label: '500m' },
    { m: 1000, label: '1km' },
    { m: 2000, label: '2km' }
  ];
  var SORTS = [
    { id: 'saving',   label: '혜택 큰 순' },
    { id: 'rate',     label: '할인율 높은 순' },
    { id: 'distance', label: '거리순' }
  ];
  var ASSUME = [
    { w: 5000,  label: '5천원' },
    { w: 10000, label: '1만원' },
    { w: 30000, label: '3만원' },
    { w: 50000, label: '5만원' }
  ];
  var MAX_PINS = 40;
  var CATEGORY_CODES_FOR_ALL = ['conv', 'cafe', 'food', 'mart', 'gas', 'pharmacy', 'hospital'];

  var LS = {
    key: 'akkimjido.kakaoJsKey.v1',
    owned: 'akkimjido.selectedCards.v1',
    assume: 'akkimjido.assumeWon.v1',
    scope: 'akkimjido.scope.v1',
    sort: 'akkimjido.sort.v1',
    radius: 'akkimjido.radius.v1',
    center: 'akkimjido.center.v1',
    notice: 'akkimjido.noticeDismissed.v1',
    sheet: 'akkimjido.sheet.v1'
  };

  /* ---------- 유틸 ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function storeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function readJson(k, fallback) {
    try {
      var raw = localStorage.getItem(k);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function rawGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function rawSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function rawDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function isFin(v) { return typeof v === 'number' && isFinite(v); }
  function toNum(v) { var n = Number(v); return isFinite(n) ? n : null; }

  function fmtRate(p) {
    if (p == null || !isFinite(p)) return '–';
    var r = Math.round(p * 10) / 10;
    return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + '%';
  }
  function fmtWon(w) {
    if (w == null || !isFinite(w)) return '–';
    return Math.round(w).toLocaleString('ko-KR') + '원';
  }
  function fmtDist(d) {
    if (d == null || !isFinite(d)) return '';
    return d < 1000 ? Math.round(d) + 'm' : (d / 1000).toFixed(1) + 'km';
  }
  function radiusLabel(m) {
    for (var i = 0; i < RADII.length; i++) if (RADII[i].m === m) return RADII[i].label;
    return (m / 1000) + 'km';
  }
  function haversineM(lat1, lng1, lat2, lng2) {
    var R = 6371000;
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function directionsUrl(p) {
    return 'https://map.kakao.com/link/to/' + encodeURIComponent(p.name) + ',' + p.lat + ',' + p.lng;
  }

  /* ---------- 상태 ---------- */
  function loadOwned() {
    var saved = readJson(LS.owned, null);
    if (Array.isArray(saved)) {
      var valid = saved.filter(function (id) { return AC.CARDS.some(function (c) { return c.id === id; }); });
      return valid;
    }
    return AC.DEFAULT_SELECTED.slice();
  }
  function loadCenter() {
    var c = readJson(LS.center, null);
    if (c && isFin(c.lat) && isFin(c.lng)) {
      return { lat: c.lat, lng: c.lng, label: c.label || '지도 위치', source: c.source || 'preset', id: c.id || null, accuracy: c.accuracy || 0 };
    }
    var p = PRESETS[0];
    return { lat: p.lat, lng: p.lng, label: p.label, source: 'preset', id: p.id, accuracy: 0 };
  }
  function loadRadius() {
    var r = readJson(LS.radius, 1000);
    return RADII.some(function (x) { return x.m === r; }) ? r : 1000;
  }
  function loadAssume() {
    var a = readJson(LS.assume, 10000);
    return ASSUME.some(function (x) { return x.w === a; }) ? a : 10000;
  }

  var state = {
    center: loadCenter(),
    radius: loadRadius(),
    category: 'all',
    query: '',
    sort: readJson(LS.sort, 'saving'),
    scope: readJson(LS.scope, 'mine'),
    owned: loadOwned(),
    assumeWon: loadAssume(),
    selectedId: null,
    openDetailId: null,
    places: [],
    evaluated: [],
    loading: true,
    pagination: null,
    searchSeq: 0,
    sheetState: readJson(LS.sheet, 'half'),
    mapReady: false,
    noticeDismissed: readJson(LS.notice, false)
  };
  if (!SORTS.some(function (s) { return s.id === state.sort; })) state.sort = 'saving';
  if (state.scope !== 'mine' && state.scope !== 'all') state.scope = 'mine';
  if (state.sheetState !== 'peek' && state.sheetState !== 'half' && state.sheetState !== 'full') state.sheetState = 'half';
  if (!Array.isArray(state.owned)) state.owned = AC.DEFAULT_SELECTED.slice();

  var map = null, circle = null, ps = null, myDotOverlay = null;
  var pinOverlays = {};

  /* ---------- 칩 렌더 ---------- */
  function renderChips() {
    $('categoryRow').innerHTML = AC.CATEGORY_CHIPS.map(function (k) {
      var c = AC.CATEGORY[k];
      return '<button type="button" class="chip cat-chip" data-cat="' + k + '" role="tab">' + c.emoji + ' ' + esc(c.label) + '</button>';
    }).join('');

    $('placeRow').innerHTML = PRESETS.map(function (p) {
      return '<button type="button" class="chip preset-chip" data-preset="' + p.id + '">' + esc(p.label) + '</button>';
    }).join('') +
      '<span class="chip-sep" aria-hidden="true"></span>' +
      '<span class="chip-label">반경</span>' +
      RADII.map(function (r) {
        return '<button type="button" class="chip radius-chip" data-radius="' + r.m + '">' + r.label + '</button>';
      }).join('');

    $('sortRow').innerHTML = SORTS.map(function (s) {
      return '<button type="button" class="chip sort-chip" data-sort="' + s.id + '">' + esc(s.label) + '</button>';
    }).join('');
  }

  function updateChips() {
    var i, els;
    els = document.querySelectorAll('#categoryRow .chip');
    for (i = 0; i < els.length; i++) els[i].classList.toggle('on', els[i].getAttribute('data-cat') === state.category);
    els = document.querySelectorAll('#placeRow .preset-chip');
    for (i = 0; i < els.length; i++) {
      els[i].classList.toggle('on', state.center.source === 'preset' && els[i].getAttribute('data-preset') === state.center.id);
    }
    els = document.querySelectorAll('#placeRow .radius-chip');
    for (i = 0; i < els.length; i++) els[i].classList.toggle('on', Number(els[i].getAttribute('data-radius')) === state.radius);
    els = document.querySelectorAll('#sortRow .chip');
    for (i = 0; i < els.length; i++) els[i].classList.toggle('on', els[i].getAttribute('data-sort') === state.sort);
  }

  /* ---------- 시트 ---------- */
  var sheetEl = null;
  function sheetPx(stateName) {
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    if (stateName === 'peek') return Math.min(160, Math.round(vh * 0.28));
    if (stateName === 'full') return Math.round(vh * 0.88);
    return Math.round(vh * 0.5);
  }
  function setSheet(stateName, silent) {
    state.sheetState = stateName;
    sheetEl.dataset.state = stateName;
    sheetEl.style.height = '';
    document.body.dataset.sheet = stateName;
    if (!silent) storeJson(LS.sheet, stateName);
    document.documentElement.style.setProperty('--sheet-offset', sheetPx(stateName) + 'px');
  }

  function initSheetDrag() {
    var handle = $('sheetHandle');
    var startY = 0, startH = 0, dragging = false, moved = false;
    handle.addEventListener('pointerdown', function (e) {
      dragging = true; moved = false; startY = e.clientY; startH = sheetEl.getBoundingClientRect().height;
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      sheetEl.classList.add('dragging');
    });
    handle.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dy = startY - e.clientY;
      if (Math.abs(dy) > 6) moved = true;
      if (!moved) return;
      var maxH = (window.innerHeight || 800) - 40;
      var h = Math.max(96, Math.min(maxH, startH + dy));
      sheetEl.style.height = h + 'px';
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      sheetEl.classList.remove('dragging');
      if (!moved) {
        var next = state.sheetState === 'peek' ? 'half' : (state.sheetState === 'half' ? 'full' : 'half');
        setSheet(next);
        return;
      }
      var h = sheetEl.getBoundingClientRect().height;
      var cands = ['peek', 'half', 'full'].map(function (s) { return { s: s, d: Math.abs(sheetPx(s) - h) }; });
      cands.sort(function (a, b) { return a.d - b.d; });
      setSheet(cands[0].s);
    }
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', function () {
      document.documentElement.style.setProperty('--sheet-offset', sheetPx(state.sheetState) + 'px');
    });
  }

  /* ---------- 렌더 ---------- */
  function badgeClass(kind) {
    return kind === 'owned' ? 'owned' : kind === 'unowned' ? 'unowned' : kind === 'guide' ? 'guide' : 'none';
  }

  function renderMatchRow(m) {
    var cls, who, val;
    if (m.type === 'calc') {
      cls = m.owned ? 'owned' : 'unowned';
      who = (m.owned ? '내 카드 · ' : '미보유 · ') + m.cardShort;
      val = fmtRate(m.ratePct) + ' · ' + fmtWon(m.estWon);
    } else if (m.type === 'conditional') {
      cls = m.owned ? 'cond' : 'unowned';
      who = (m.owned ? '조건부 · ' : '미보유 · ') + m.cardShort;
      val = (m.ratePct != null ? '최대 ' + fmtRate(m.ratePct) + ' · ' : '') + '21~09시만';
    } else {
      cls = m.owned ? 'guide' : 'unowned';
      who = (m.owned ? '참고 · ' : '미보유 참고 · ') + m.cardShort;
      val = m.hintPct != null ? '최대 ' + fmtRate(m.hintPct) + ' (참고)' : '참고';
    }
    return '<div class="match ' + cls + '"><span class="who">' + esc(who) + '</span><span class="m-label">' + esc(m.label) + '</span><span class="val">' + esc(val) + '</span></div>';
  }

  function renderDetails(ev) {
    var rows = '';
    ev.matches.forEach(function (m) {
      var conds = '';
      if (m.parts && m.parts.length) {
        m.parts.forEach(function (pt) {
          conds += '<li><b>' + esc(pt.label) + '</b> ' + fmtWon(pt.won) + ' — ' + esc(pt.cond) + '</li>';
        });
      } else {
        conds += '<li>' + esc(m.cond || m.label) + '</li>';
      }
      rows += '<div class="detail-block">' +
        '<div class="detail-who">' + esc((m.owned ? '내 카드' : '미보유') + ' · ' + m.cardName) +
        ' <em class="tier ' + (m.tier === 'calc' ? 'calc' : 'guide') + '">' + esc(m.tier === 'calc' ? '공개 약관 기반 계산' : '참고 · 조건 확인 필요') + '</em></div>' +
        '<ul>' + conds + '</ul></div>';
    });
    var contact = ev.place.phone ? '<div class="detail-contact">☎ ' + esc(ev.place.phone) + '</div>' : '';
    return '<div class="store-details">' + rows + contact +
      '<p class="detail-note">예상 금액은 ' + esc(fmtWon(state.assumeWon)) + ' 결제 · 전월 실적·결제수단 조건 충족 가정 기준이에요. 실제 청구 전 카드사 앱에서 확인하세요.</p></div>';
  }

  function renderStoreCard(ev, index) {
    var p = ev.place, b = ev.badge;
    var isSel = state.selectedId === p.id;
    var isOpen = state.openDetailId === p.id;
    var catMeta = AC.CATEGORY[ev.cat] || AC.CATEGORY.other;
    var catText = (p.categoryGroupName || catMeta.label);
    var badgeMain, badgeSub;
    if (b.kind === 'owned' || b.kind === 'unowned') {
      badgeMain = fmtRate(b.ratePct);
      badgeSub = (b.kind === 'unowned' ? '미보유 · ' : '') + fmtWon(b.estWon);
    } else if (b.kind === 'guide') {
      badgeMain = b.ratePct != null ? '참고 ' + fmtRate(b.ratePct) : '참고';
      badgeSub = b.cardShort || '조건 확인';
    } else {
      badgeMain = '–';
      badgeSub = '해당 없음';
    }

    // 접힌 상태: 내 카드 매치는 모두 보여주고, 미보유 매치는 첫 1개만 + 더 보기
    var shown = ev.matches;
    var hiddenCount = 0;
    if (!isOpen) {
      var ownedRows = ev.matches.filter(function (m) { return m.owned; });
      if (ownedRows.length) {
        shown = ownedRows;
        hiddenCount = ev.matches.length - ownedRows.length;
        // 내 카드 중 참고 행이 3개를 넘으면 접힘 상태에선 앞의 2개만
        if (shown.length > 3) {
          hiddenCount += shown.length - 3;
          shown = shown.slice(0, 3);
        }
      } else {
        shown = ev.matches.slice(0, 1);
        hiddenCount = ev.matches.length - shown.length;
      }
    }
    var matchesHtml = '';
    shown.forEach(function (m) { matchesHtml += renderMatchRow(m); });
    var more = hiddenCount > 0 ? '<div class="more-line">+ 카드 정보 ' + hiddenCount + '개 더 보기</div>' : '';

    return '<article class="store ' + (isSel ? 'selected ' : '') + (isOpen ? 'open' : '') + '" data-id="' + esc(p.id) + '">' +
      '<div class="store-head">' +
        '<div class="store-rank">' + (index + 1) + '</div>' +
        '<div class="store-info">' +
          '<h3 class="store-name">' + esc(p.name) + '</h3>' +
          '<div class="store-meta"><span class="cat-tag">' + esc(catMeta.emoji + ' ' + catText) + '</span>' + fmtDist(p.distanceM) + (p.address ? ' · ' + esc(p.address) : '') + '</div>' +
        '</div>' +
        '<div class="store-badge ' + badgeClass(b.kind) + '"><b>' + esc(badgeMain) + '</b><span>' + esc(badgeSub) + '</span></div>' +
      '</div>' +
      (matchesHtml ? '<div class="matches">' + matchesHtml + '</div>' : '') +
      more +
      (isOpen ? renderDetails(ev) : '') +
      '<div class="store-actions">' +
        '<a class="act" href="' + esc(p.placeUrl) + '" target="_blank" rel="noopener noreferrer">카카오맵 상세</a>' +
        '<a class="act primary" href="' + esc(directionsUrl(p)) + '" target="_blank" rel="noopener noreferrer">길찾기</a>' +
      '</div>' +
    '</article>';
  }

  function skeletonHtml() {
    var s = '<div class="skeleton-wrap">';
    for (var i = 0; i < 3; i++) s += '<div class="skeleton"></div>';
    s += '<p class="loading-text">주변 매장을 찾고 있어요…</p></div>';
    return s;
  }

  function renderList() {
    var list = $('storeList');
    var html = '';
    if (state.loading && state.evaluated.length === 0) {
      list.innerHTML = skeletonHtml();
      return;
    }
    if (state.owned.length === 0) {
      html += '<button type="button" class="onboard" id="openCard">' +
        '<span class="onboard-ico">💳</span>' +
        '<span class="onboard-txt"><b>내 카드·간편결제를 선택해 주세요</b>' +
        '<small>고른 항목 기준으로 “내 카드 예상 혜택”을 계산해요. 지금은 모든 카드 참고 기준이에요.</small></span>' +
        '<span class="onboard-arrow">›</span></button>';
    }
    if (state.evaluated.length === 0) {
      html += '<div class="empty"><div class="empty-ico">🔍</div>' +
        '<p><b>반경 ' + esc(radiusLabel(state.radius)) + ' 안에 매장이 없어요</b></p>' +
        '<p class="empty-sub">' + (state.query ? '“' + esc(state.query) + '” 검색 결과가 없어요. ' : '') + '반경을 넓히거나 다른 지역을 골라보세요.</p>' +
        '<button type="button" class="btn-primary" id="widenBtn">반경 2km로 넓히기</button></div>';
      list.innerHTML = html;
      return;
    }
    html += state.evaluated.map(renderStoreCard).join('');
    if (state.pagination && !state.pagination.isEnd) {
      html += '<button type="button" class="more-btn" id="moreBtn">결과 더 보기</button>';
    }
    if (state.evaluated.length > MAX_PINS) {
      html += '<p class="list-foot">지도에는 상위 ' + MAX_PINS + '곳까지 표시돼요. 반경을 좁히면 더 보기 쉬워요.</p>';
    }
    html += '<p class="list-foot">카드 혜택은 공개 약관·공시 요약(' + esc(AC.CHECKED_AT) + ' 확인)이며 실제 청구액과 다를 수 있어요.</p>';
    list.innerHTML = html;
  }

  function renderSheetMeta() {
    $('resultCount').textContent = state.loading ? '찾는 중…' : state.evaluated.length + '곳';
    var parts = [state.center.label, '반경 ' + radiusLabel(state.radius)];
    if (state.owned.length) {
      parts.push(state.scope === 'all'
        ? ('내 카드 ' + state.owned.length + '종 + 모든 카드')
        : ('내 카드 ' + state.owned.length + '종 기준'));
    } else {
      parts.push('내 카드 미선택 → 모든 카드 참고 기준');
    }
    parts.push(fmtWon(state.assumeWon) + ' 결제 가정');
    $('sheetSub').textContent = parts.join(' · ');
    var scopeBtns = document.querySelectorAll('#scopeToggle button');
    for (var i = 0; i < scopeBtns.length; i++) {
      scopeBtns[i].classList.toggle('on', scopeBtns[i].getAttribute('data-scope') === state.scope);
    }
    $('cardBtnLabel').textContent = state.owned.length ? ('내 카드 ' + state.owned.length) : '내 카드';
    $('cardBtn').classList.toggle('has-cards', state.owned.length > 0);
  }

  function pinHtml(ev) {
    var b = ev.badge, p = ev.place;
    var kind = badgeClass(b.kind);
    var badge;
    if (b.kind === 'owned' || b.kind === 'unowned') {
      badge = '<span class="pin-rate">' + esc(fmtRate(b.ratePct)) + '</span>' +
        (b.kind === 'unowned' ? '<span class="pin-tag">미보유</span>' : '') +
        '<span class="pin-won">' + esc(fmtWon(b.estWon)) + '</span>';
    } else if (b.kind === 'guide') {
      badge = '<span class="pin-tag">참고</span>' + (b.ratePct != null ? '<span class="pin-rate">' + esc(fmtRate(b.ratePct)) + '</span>' : '');
    } else {
      badge = '<span class="pin-none">해당 없음</span>';
    }
    return '<button type="button" class="pin ' + kind + (state.selectedId === p.id ? ' active' : '') + '" data-id="' + esc(p.id) + '" aria-label="' + esc(p.name) + ' 상세 보기">' +
      '<span class="pin-body"><span class="pin-name">' + esc(p.name) + '</span><span class="pin-badge">' + badge + '</span></span>' +
      '<span class="pin-tail"></span></button>';
  }

  function clearPins() {
    Object.keys(pinOverlays).forEach(function (id) {
      try { pinOverlays[id].setMap(null); } catch (e) {}
    });
    pinOverlays = {};
  }

  function renderPins() {
    if (!map) return;
    clearPins();
    var list = state.evaluated.slice(0, MAX_PINS);
    list.forEach(function (ev) {
      var p = ev.place;
      if (!p || !isFin(p.lat) || !isFin(p.lng)) return;
      var overlay = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(p.lat, p.lng),
        content: pinHtml(ev),
        xAnchor: 0.5,
        yAnchor: 1,
        zIndex: state.selectedId === p.id ? 30 : 10,
        clickable: true
      });
      overlay.setMap(map);
      pinOverlays[p.id] = overlay;
    });
  }

  /* ---------- 평가/정렬 ---------- */
  function evaluateAndRender() {
    var hour = new Date().getHours();
    var nowMs = Date.now();
    var evaluated = state.places.map(function (p) {
      var ev = AC.evaluatePlace(
        { name: p.name, categoryName: p.categoryName, categoryGroupCode: p.categoryGroupCode },
        { owned: state.owned, scope: state.scope, assumeWon: state.assumeWon, hour: hour, nowMs: nowMs }
      );
      ev.place = p;
      ev.distanceM = p.distanceM;
      return ev;
    });
    state.evaluated = AC.sortEvaluated(evaluated, state.sort);
    renderPins();
    renderList();
    renderSheetMeta();
  }

  function applySortAndRender() {
    state.evaluated = AC.sortEvaluated(state.evaluated, state.sort);
    renderPins();
    renderList();
    renderSheetMeta();
  }

  function findEval(id) {
    for (var i = 0; i < state.evaluated.length; i++) if (state.evaluated[i].place.id === id) return state.evaluated[i];
    return null;
  }

  function selectStore(id, source) {
    var ev = findEval(id);
    if (!ev) return;
    state.selectedId = id;
    if (map && ev.place) map.panTo(new kakao.maps.LatLng(ev.place.lat, ev.place.lng));
    var pins = document.querySelectorAll('.pin');
    for (var i = 0; i < pins.length; i++) pins[i].classList.toggle('active', pins[i].getAttribute('data-id') === id);
    if (source === 'pin') {
      state.openDetailId = id;
      if (state.sheetState === 'peek') setSheet('half');
    } else if (source === 'list') {
      state.openDetailId = (state.openDetailId === id) ? null : id;
    }
    renderList();
    var el = document.querySelector('.store[data-id="' + id + '"]');
    if (el && el.scrollIntoView && source === 'pin') {
      setTimeout(function () { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 80);
    }
  }

  /* ---------- 지도 ---------- */
  function initMap() {
    var center = new kakao.maps.LatLng(state.center.lat, state.center.lng);
    map = new kakao.maps.Map($('map'), { center: center, level: 5 });
    if (map.setMinLevel) map.setMinLevel(1);
    if (map.setMaxLevel) map.setMaxLevel(12);
    ps = new kakao.maps.services.Places();
    circle = new kakao.maps.Circle({
      map: map, center: center, radius: state.radius,
      strokeWeight: 2, strokeColor: '#00B2A9', strokeOpacity: 0.85, strokeStyle: 'solid',
      fillColor: '#00B2A9', fillOpacity: 0.05
    });
    kakao.maps.event.addListener(map, 'idle', onMapIdle);
    state.mapReady = true;
  }

  function applyCenterToMap(fit) {
    if (!map || !circle) return;
    var pos = new kakao.maps.LatLng(state.center.lat, state.center.lng);
    circle.setPosition(pos);
    circle.setRadius(state.radius);
    if (fit) {
      try { map.setBounds(circle.getBounds()); } catch (e) { map.setCenter(pos); }
    } else {
      map.panTo(pos);
    }
    $('researchBtn').hidden = true;
  }

  function onMapIdle() {
    if (!map) return;
    var c = map.getCenter();
    var d = haversineM(c.getLat(), c.getLng(), state.center.lat, state.center.lng);
    $('researchBtn').hidden = !(d > Math.max(180, state.radius * 0.2));
  }

  function showMyDot(lat, lng) {
    if (!map) return;
    if (myDotOverlay) { try { myDotOverlay.setMap(null); } catch (e) {} }
    myDotOverlay = new kakao.maps.CustomOverlay({
      position: new kakao.maps.LatLng(lat, lng),
      content: '<div class="mydot" aria-hidden="true"><span></span></div>',
      xAnchor: 0.5, yAnchor: 0.5, zIndex: 20
    });
    myDotOverlay.setMap(map);
  }

  /* ---------- 검색 ---------- */
  function normalizePlace(item) {
    var lat = toNum(item.y), lng = toNum(item.x);
    var dist = (item.distance != null && item.distance !== '') ? Number(item.distance) : null;
    if (dist == null || !isFinite(dist)) dist = (lat != null && lng != null) ? haversineM(state.center.lat, state.center.lng, lat, lng) : 9e9;
    var url = item.place_url && /^https?:\/\//.test(item.place_url) ? item.place_url : ('https://place.map.kakao.com/' + encodeURIComponent(item.id || ''));
    return {
      id: String(item.id || (item.place_name + '_' + lat + '_' + lng)),
      name: item.place_name || '이름 없는 매장',
      categoryName: item.category_name || '',
      categoryGroupCode: item.category_group_code || '',
      categoryGroupName: item.category_group_name || '',
      phone: item.phone || '',
      address: item.road_address_name || item.address_name || '',
      lat: lat, lng: lng,
      placeUrl: url,
      distanceM: dist
    };
  }

  var activeFinish = null;

  function runSearch() {
    if (!state.mapReady || !ps) return;
    var seq = ++state.searchSeq;
    state.loading = true;
    state.pagination = null;
    state.selectedId = null;
    state.openDetailId = null;
    $('researchBtn').hidden = true;
    renderSheetMeta();
    if (state.evaluated.length) $('storeList').classList.add('dimming'); else renderList();

    var options = {
      location: new kakao.maps.LatLng(state.center.lat, state.center.lng),
      radius: state.radius,
      sort: kakao.maps.services.SortBy.DISTANCE,
      size: 15
    };
    var query = state.query.trim();
    var cat = state.category;
    var requests = [];
    if (query) {
      requests.push({ type: 'keyword', query: query });
    } else if (cat !== 'all') {
      requests.push({ type: 'category', code: AC.CATEGORY[cat].code });
    } else {
      // 전체: 7개 업종을 동시에 조회해 합친다
      CATEGORY_CODES_FOR_ALL.forEach(function (k) {
        if (AC.CATEGORY[k] && AC.CATEGORY[k].code) requests.push({ type: 'category', code: AC.CATEGORY[k].code });
      });
    }

    var byId = {};
    var remaining = requests.length;
    var paginationRef = { value: null };
    var errored = false;

    function collect(data) {
      (data || []).forEach(function (item) {
        if (!item || !item.id) return;
        byId[item.id] = item;
      });
    }
    function finish() {
      if (seq !== state.searchSeq) return;
      var items = Object.keys(byId).map(function (k) { return byId[k]; });
      if (query && cat !== 'all') {
        var code = AC.CATEGORY[cat].code;
        items = items.filter(function (it) { return it.category_group_code === code; });
      }
      var places = items.map(normalizePlace).filter(function (p) { return p.distanceM <= state.radius + 80; });
      state.places = places;
      state.loading = false;
      state.pagination = requests.length === 1 ? paginationRef.value : null;
      $('storeList').classList.remove('dimming');
      evaluateAndRender();
      if (errored && places.length === 0) {
        toast('장소 검색 오류 — 카카오디벨로퍼스에서 [제품 설정] → [카카오맵] 사용 설정(ON)을 확인해 주세요.', 5000);
      }
    }
    activeFinish = finish;

    requests.forEach(function (req) {
      var cb = function (data, status, pagination) {
        if (seq !== state.searchSeq) return;
        if (status === kakao.maps.services.Status.OK) {
          collect(data);
          if (requests.length === 1) paginationRef.value = pagination || null;
        } else if (status === kakao.maps.services.Status.ERROR) {
          errored = true;
        }
        remaining -= 1;
        if (remaining <= 0) finish();
      };
      try {
        if (req.type === 'keyword') ps.keywordSearch(req.query, cb, options);
        else ps.categorySearch(req.code, cb, options);
      } catch (err) {
        errored = true;
        remaining -= 1;
        if (remaining <= 0) finish();
      }
    });
  }

  function loadMore() {
    var pg = state.pagination;
    if (!pg || pg.isEnd) return;
    var btn = $('moreBtn');
    if (btn) { btn.disabled = true; btn.textContent = '불러오는 중…'; }
    try {
      pg.nextPage();
    } catch (e) {
      toast('더 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      if (btn) { btn.disabled = false; btn.textContent = '결과 더 보기'; }
    }
  }

  /* ---------- 위치/반경 ---------- */
  function persistCenter() { storeJson(LS.center, state.center); }

  function setRadius(m) {
    if (state.radius === m) return;
    state.radius = m;
    storeJson(LS.radius, m);
    updateChips();
    if (map) applyCenterToMap(true);
    runSearch();
  }

  function locateMe() {
    if (!navigator.geolocation) { toast('이 브라우저에서는 현재 위치를 지원하지 않아요.'); return; }
    var btn = $('gpsBtn');
    btn.classList.add('busy');
    navigator.geolocation.getCurrentPosition(function (pos) {
      btn.classList.remove('busy');
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      state.center = { lat: lat, lng: lng, label: '현재 위치', source: 'gps', id: null, accuracy: pos.coords.accuracy || 0 };
      persistCenter();
      updateChips();
      if (map) {
        showMyDot(lat, lng);
        applyCenterToMap(true);
        runSearch();
      }
      if (pos.coords.accuracy && pos.coords.accuracy > 500) {
        toast('GPS 정확도가 낮아요(±' + Math.round(pos.coords.accuracy) + 'm). 잠시 후 다시 시도해 보세요.', 3500);
      }
    }, function (err) {
      btn.classList.remove('busy');
      if (err && err.code === 1) toast('위치 권한이 꺼져 있어요. 주소창의 자물쇠/사이트 설정에서 위치를 허용해 주세요.', 4500);
      else if (err && err.code === 3) toast('위치를 찾는 데 시간이 걸려요. 잠시 후 다시 시도해 주세요.', 3500);
      else toast('현재 위치를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.', 3500);
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 20000 });
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }

  /* ---------- 카드 선택 모달 ---------- */
  function openCardModal() {
    renderCardModal();
    $('cardModal').hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeCardModal() {
    $('cardModal').hidden = true;
    document.body.classList.remove('modal-open');
  }
  function renderCardModal() {
    var body = $('cardModalBody');
    var html = '';
    html += '<div class="modal-intro">카드번호는 받지 않아요. 고른 항목은 <b>이 기기에만</b> 저장되고, 보유 기준으로 예상 혜택을 계산해요.</div>';
    html += '<div class="assume-row"><span class="assume-label">예상 기준 결제금액</span><div class="assume-chips">' +
      ASSUME.map(function (a) {
        return '<button type="button" class="chip ' + (state.assumeWon === a.w ? 'on' : '') + '" data-assume="' + a.w + '">' + a.label + '</button>';
      }).join('') + '</div></div>';

    var byIssuer = {};
    AC.CARDS.forEach(function (c) { (byIssuer[c.issuer] = byIssuer[c.issuer] || []).push(c); });
    AC.ISSUERS.forEach(function (issuer) {
      var cards = byIssuer[issuer];
      if (!cards || !cards.length) return;
      html += '<h3 class="issuer-title">' + esc(issuer) + '</h3>';
      cards.forEach(function (c) {
        var on = state.owned.indexOf(c.id) >= 0;
        html += '<div class="card-item">' +
          '<button type="button" class="card-opt ' + (on ? 'on' : '') + '" data-card="' + esc(c.id) + '" aria-pressed="' + on + '">' +
            '<span class="card-tick">✓</span>' +
            '<span class="card-info">' +
              '<span class="card-name">' + esc(c.name) + '</span>' +
              '<span class="tier ' + (c.tier === 'calc' ? 'calc' : 'guide') + '">' + esc(c.tierLabel) + '</span>' +
              '<span class="card-sum">' + esc(c.summary) + '</span>' +
            '</span>' +
          '</button>' +
          '<details class="card-cond"><summary>적용 조건 보기</summary><ul>' +
            c.conditions.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') +
          '</ul></details>' +
        '</div>';
      });
    });
    html += '<p class="modal-note">혜택 규칙은 카드사 공개 약관·공시를 요약한 참고 자료예요. 실제 결제 전 카드사 앱에서 전월 실적·할인 한도·제외 가맹점을 확인하세요. (' + esc(AC.CHECKED_AT) + ' 확인)</p>';
    body.innerHTML = html;
  }

  /* ---------- 오버레이(키 입력 / SDK 안내) ---------- */
  function showOverlay(html) {
    var o = $('overlay');
    o.innerHTML = html;
    o.hidden = false;
  }
  function hideOverlay() {
    var o = $('overlay');
    o.hidden = true;
    o.innerHTML = '';
  }

  function keyEntryHtml() {
    return '<div class="overlay-card">' +
      '<div class="overlay-emoji">🗺️</div>' +
      '<h1>카카오 지도를 연결해 주세요</h1>' +
      '<p>지도를 띄우려면 <b>카카오 JavaScript 키</b>가 필요해요. 입력한 키는 <b>이 기기에만</b> 저장되고 다른 곳으로 전송되지 않아요.</p>' +
      '<input id="keyInput" class="key-input" type="password" placeholder="JavaScript 키 붙여넣기" autocomplete="off" spellcheck="false" autocapitalize="off">' +
      '<button type="button" id="keySave" class="btn-primary wide">이 기기에 저장하고 시작</button>' +
      '<details class="overlay-details"><summary>키는 어디서 찾나요?</summary><ol>' +
        '<li>카카오디벨로퍼스 → <b>[앱]</b> → <b>[플랫폼 키]</b> → <b>[JavaScript 키]</b> 복사 (REST API 키 아님!)</li>' +
        '<li>같은 화면 <b>[JavaScript SDK 도메인]</b>에 <code>' + esc(DOMAIN_HINT) + '</code> 추가</li>' +
        '<li><b>[제품 설정] → [카카오맵] → [사용 설정]</b> ON 확인</li>' +
      '</ol></details>' +
      '<p class="overlay-note">키는 공개 저장소에 직접 넣지 않고, 이 브라우저(기기)에만 저장해요.</p>' +
    '</div>';
  }

  function sdkErrorHtml() {
    var changeBtn = HAS_BUILD_KEY ? '' : '<button type="button" id="changeKey" class="btn-ghost">입력한 키 바꾸기</button>';
    return '<div class="overlay-card">' +
      '<div class="overlay-emoji">⚠️</div>' +
      '<h1>카카오맵을 불러오지 못했어요</h1>' +
      '<p>가장 흔한 원인은 <b>JavaScript SDK 도메인 미등록(401)</b>이에요.</p>' +
      '<ol class="overlay-steps">' +
        '<li>카카오디벨로퍼스 → <b>[앱]</b> → <b>[플랫폼 키]</b> → <b>[JavaScript 키]</b></li>' +
        '<li><b>[JavaScript SDK 도메인]</b>에 <code>' + esc(DOMAIN_HINT) + '</code>를 추가</li>' +
        '<li><b>[제품 설정] → [카카오맵] → [사용 설정]</b>이 <b>ON</b>인지 확인</li>' +
        '<li>저장 후 1~2분 기다렸다가 <b>다시 시도</b>를 눌러 주세요</li>' +
      '</ol>' +
      '<button type="button" id="retrySdk" class="btn-primary wide">다시 시도</button>' +
      '<div class="overlay-actions">' + changeBtn +
        '<a class="btn-ghost" href="https://developers.kakao.com/console/app" target="_blank" rel="noopener noreferrer">카카오디벨로퍼스 열기</a>' +
      '</div>' +
      '<p class="overlay-note">키가 JavaScript 키가 맞는지(REST API 키가 아닌지)와 도메인이 <code>https://</code>까지 정확히 일치하는지 확인해 주세요.</p>' +
    '</div>';
  }

  function showKeyEntry() {
    showOverlay(keyEntryHtml());
    var input = $('keyInput');
    if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 80);
  }

  function getCurrentKey() {
    if (HAS_BUILD_KEY) return BUILD_KEY;
    return rawGet(LS.key) || '';
  }

  function saveKeyFromInput() {
    var input = $('keyInput');
    if (!input) return;
    var v = input.value.trim();
    if (v.length < 16) { toast('키를 다시 확인해 주세요 (JavaScript 키는 보통 32자리예요).', 3000); try { input.focus(); } catch (e) {} return; }
    if (v.indexOf('__KAKAO') === 0) { toast('아직 키가 아닌 자리표시자예요.'); return; }
    rawSet(LS.key, v);
    startWithKey(v);
  }

  function loadKakao(key) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = null;
      function done(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) reject(err); else resolve();
      }
      timer = setTimeout(function () { done(new Error('timeout')); }, 9000);

      if (window.kakao && window.kakao.maps && typeof window.kakao.maps.load === 'function') {
        try { window.kakao.maps.load(function () { done(); }); } catch (e) { done(e); }
        return;
      }
      var old = document.getElementById('kakao-sdk');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var s = document.createElement('script');
      s.id = 'kakao-sdk';
      s.async = true;
      s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(key) + '&libraries=services,clusterer&autoload=false&_=' + Date.now();
      s.onload = function () {
        if (!window.kakao || !window.kakao.maps) { done(new Error('sdk-missing')); return; }
        try { window.kakao.maps.load(function () { done(); }); } catch (e) { done(e); }
      };
      s.onerror = function () { done(new Error('sdk-http')); };
      document.head.appendChild(s);
    });
  }

  function startWithKey(key) {
    if (!key) { showKeyEntry(); return; }
    state.mapReady = false;
    showOverlay('<div class="overlay-card center"><div class="spinner" aria-hidden="true"></div><h1>카카오 지도를 불러오고 있어요…</h1><p class="overlay-note">잠시만 기다려 주세요</p></div>');
    loadKakao(key).then(function () {
      try {
        initMap();
      } catch (err) {
        showOverlay(sdkErrorHtml());
        return;
      }
      hideOverlay();
      applyCenterToMap(true);
      runSearch();
    }).catch(function () {
      showOverlay(sdkErrorHtml());
    });
  }

  /* ---------- 이벤트 바인딩 ---------- */
  function bindEvents() {
    // 검색
    $('searchForm').addEventListener('submit', function (e) {
      e.preventDefault();
      state.query = $('searchInput').value.trim();
      $('searchClear').hidden = !state.query;
      try { $('searchInput').blur(); } catch (err) {}
      runSearch();
    });
    $('searchInput').addEventListener('input', function () {
      $('searchClear').hidden = !$('searchInput').value;
    });
    $('searchClear').addEventListener('click', function () {
      $('searchInput').value = '';
      state.query = '';
      $('searchClear').hidden = true;
      runSearch();
      try { $('searchInput').focus(); } catch (err) {}
    });

    // 업종 칩
    $('categoryRow').addEventListener('click', function (e) {
      var btn = e.target.closest('.cat-chip');
      if (!btn) return;
      var cat = btn.getAttribute('data-cat');
      if (state.category === cat) return;
      state.category = cat;
      updateChips();
      runSearch();
    });

    // 지역·반경 칩
    $('placeRow').addEventListener('click', function (e) {
      var presetBtn = e.target.closest('.preset-chip');
      if (presetBtn) {
        var id = presetBtn.getAttribute('data-preset');
        var pr = null;
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) pr = PRESETS[i];
        if (!pr) return;
        state.center = { lat: pr.lat, lng: pr.lng, label: pr.label, source: 'preset', id: pr.id, accuracy: 0 };
        persistCenter();
        updateChips();
        applyCenterToMap(true);
        runSearch();
        return;
      }
      var radBtn = e.target.closest('.radius-chip');
      if (radBtn) setRadius(Number(radBtn.getAttribute('data-radius')));
    });

    // 정렬
    $('sortRow').addEventListener('click', function (e) {
      var btn = e.target.closest('.sort-chip');
      if (!btn) return;
      state.sort = btn.getAttribute('data-sort');
      storeJson(LS.sort, state.sort);
      updateChips();
      applySortAndRender();
    });

    // 내 카드 / 모든 카드
    $('scopeToggle').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-scope]');
      if (!btn) return;
      var s = btn.getAttribute('data-scope');
      if (state.scope === s) return;
      state.scope = s;
      storeJson(LS.scope, s);
      evaluateAndRender();
    });

    // 안내 배너
    $('noticeClose').addEventListener('click', function () {
      state.noticeDismissed = true; storeJson(LS.notice, true); applyNotice();
    });
    $('noticeOpen').addEventListener('click', function () {
      state.noticeDismissed = false; storeJson(LS.notice, false); applyNotice();
    });

    // 지도 컨트롤
    $('gpsBtn').addEventListener('click', locateMe);
    $('zoomInBtn').addEventListener('click', function () {
      if (!map) return;
      var minLv = map.getMinLevel ? map.getMinLevel() : 1;
      map.setLevel(Math.max(minLv, map.getLevel() - 1));
    });
    $('zoomOutBtn').addEventListener('click', function () {
      if (!map) return;
      var maxLv = map.getMaxLevel ? map.getMaxLevel() : 12;
      map.setLevel(Math.min(maxLv, map.getLevel() + 1));
    });
    $('refreshBtn').addEventListener('click', function () {
      var b = $('refreshBtn');
      b.classList.add('spin');
      setTimeout(function () { b.classList.remove('spin'); }, 650);
      runSearch();
    });
    $('researchBtn').addEventListener('click', function () {
      if (!map) return;
      var c = map.getCenter();
      state.center = { lat: c.getLat(), lng: c.getLng(), label: '지도 위치', source: 'map', id: null, accuracy: 0 };
      persistCenter();
      updateChips();
      if (circle) {
        circle.setPosition(new kakao.maps.LatLng(state.center.lat, state.center.lng));
        circle.setRadius(state.radius);
      }
      runSearch();
    });

    // 핀 클릭 (CustomOverlay 내용은 위임으로 처리)
    document.addEventListener('click', function (e) {
      var pin = e.target.closest ? e.target.closest('.pin') : null;
      if (pin) {
        e.preventDefault();
        selectStore(pin.getAttribute('data-id'), 'pin');
      }
    });

    // 매장 목록 클릭
    $('storeList').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      if (e.target.closest('#openCard')) { openCardModal(); return; }
      if (e.target.closest('#moreBtn')) { loadMore(); return; }
      if (e.target.closest('#widenBtn')) { setRadius(2000); return; }
      var card = e.target.closest('.store');
      if (card) selectStore(card.getAttribute('data-id'), 'list');
    });

    // 카드 모달
    $('cardBtn').addEventListener('click', openCardModal);
    $('cardModal').addEventListener('click', function (e) {
      if (e.target.closest('[data-close="cardModal"]')) { closeCardModal(); return; }
      var cardBtn = e.target.closest('.card-opt');
      if (cardBtn) {
        var id = cardBtn.getAttribute('data-card');
        var i = state.owned.indexOf(id);
        if (i >= 0) state.owned.splice(i, 1); else state.owned.push(id);
        storeJson(LS.owned, state.owned);
        renderCardModal();
        evaluateAndRender();
        return;
      }
      var assumeBtn = e.target.closest('[data-assume]');
      if (assumeBtn) {
        state.assumeWon = Number(assumeBtn.getAttribute('data-assume'));
        storeJson(LS.assume, state.assumeWon);
        renderCardModal();
        evaluateAndRender();
      }
    });
    $('cardReset').addEventListener('click', function () {
      state.owned = [];
      storeJson(LS.owned, []);
      renderCardModal();
      evaluateAndRender();
    });
    $('cardDone').addEventListener('click', closeCardModal);

    // 오버레이
    $('overlay').addEventListener('click', function (e) {
      if (e.target.closest('#keySave')) { saveKeyFromInput(); return; }
      if (e.target.closest('#retrySdk')) { startWithKey(getCurrentKey()); return; }
      if (e.target.closest('#changeKey')) { rawDel(LS.key); showKeyEntry(); }
    });
    $('overlay').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'keyInput') { e.preventDefault(); saveKeyFromInput(); }
    });
  }

  function applyNotice() { $('notice').hidden = !!state.noticeDismissed; }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
    });
  }

  /* ---------- 시작 ---------- */
  function boot() {
    sheetEl = $('sheet');
    renderChips();
    updateChips();
    setSheet(state.sheetState, true);
    applyNotice();
    renderSheetMeta();
    renderList();
    initSheetDrag();
    bindEvents();
    registerSW();

    var key = getCurrentKey();
    if (!key) { showKeyEntry(); return; }
    startWithKey(key);
  }

  // QA·디버그용 최소 노출 (개인정보 없음)
  window.AkkimApp = {
    start: startWithKey,
    state: state,
    runSearch: runSearch,
    evaluateAndRender: evaluateAndRender,
    setSheet: setSheet,
    selectStore: selectStore
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
