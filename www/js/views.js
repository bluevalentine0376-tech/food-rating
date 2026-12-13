'use strict';
/* ================= 공통 카드 ================= */
function thumbHTML(e, cls = 'thumb') {
  const c = CAT[e.category] || CAT.etc;
  const pid = e.photoIds && e.photoIds[0];
  return `<div class="${cls}" ${pid ? `data-photo="${pid}"` : ''} style="background:${c.color}22">${c.emoji}</div>`;
}
function entryCard(e) {
  const c = CAT[e.category] || CAT.etc;
  const meta = [fmtShort(e.date), e.place, won(e.price)].filter(Boolean).map(esc).join(' · ');
  const again = e.again ? AGAIN[e.again].emoji : '';
  return `<button class="card entry" data-entry="${e.id}" style="text-align:left;width:100%">
    ${thumbHTML(e)}
    <div class="body">
      <div class="name">${esc(e.name)}</div>
      <div class="meta"><span class="badge">${c.label}</span> ${meta}</div>
      <div class="meta">${(e.tags || []).slice(0, 4).map(t => '#' + esc(t)).join(' ')}</div>
    </div>
    <div class="score"><div class="score-num">${(e.rating ?? 0).toFixed(1)}</div>${stars(e.rating)}<div class="small">${again} ${e.mood || ''}</div></div>
  </button>`;
}
function groupCard(g) {
  const c = CAT[g.last.category] || CAT.etc;
  return `<button class="card entry" data-group="${esc(g.key)}" style="text-align:left;width:100%">
    ${thumbHTML(g.items.find(i => i.photoIds && i.photoIds.length) || g.last)}
    <div class="body">
      <div class="name">${esc(g.name)}</div>
      <div class="meta"><span class="badge">${c.label}</span> ${g.count}번 먹음 · 마지막 ${fmtShort(g.last.date)}</div>
      <div class="meta">${esc([...new Set(g.items.map(i => i.place).filter(Boolean))].slice(0, 3).join(', '))}</div>
    </div>
    <div class="score"><div class="score-num">${g.avg.toFixed(1)}</div>${stars(g.avg)}<div class="small muted">평균</div></div>
  </button>`;
}
function bindCards(root) {
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-entry]');
    if (a) return openDetail(a.dataset.entry);
    const g = e.target.closest('[data-group]');
    if (g) return openMenuGroup(g.dataset.group);
  });
  hydratePhotos(root);
}

/* ================= 기록(홈) ================= */
function filteredEntries() {
  const u = state.ui;
  const q = u.q.trim().toLowerCase();
  let list = state.entries.filter(e => {
    if (u.cat !== 'all' && e.category !== u.cat) return false;
    if (e.rating < u.minRating) return false;
    if (u.again !== 'all' && e.again !== u.again) return false;
    if (u.tag && !(e.tags || []).includes(u.tag)) return false;
    if (u.meal !== 'all' && e.meal !== u.meal) return false;
    if (q) {
      const hay = [e.name, e.place, e.memo, e.recipe, e.barcode, ...(e.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const by = {
    recent: (a, b) => (b.date + b.time).localeCompare(a.date + a.time),
    old: (a, b) => (a.date + a.time).localeCompare(b.date + b.time),
    high: (a, b) => b.rating - a.rating || (b.date).localeCompare(a.date),
    low: (a, b) => a.rating - b.rating || (b.date).localeCompare(a.date),
    name: (a, b) => a.name.localeCompare(b.name, 'ko'),
    price: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0),
    count: (a, b) => (b.date + b.time).localeCompare(a.date + a.time)
  };
  return list.sort(by[u.sort] || by.recent);
}
function renderHome(app) {
  const u = state.ui;
  const filterOn = u.minRating > 0 || u.again !== 'all' || u.tag || u.meal !== 'all';
  app.innerHTML = `
    <div class="topbar"><h1><span class="logo">냠</span>별</h1>
      <button class="icon-btn" id="btnReco" aria-label="오늘 뭐 먹지">🎲</button>
      <button class="icon-btn" id="btnScanFind" aria-label="바코드로 찾기">▥</button>
    </div>
    <div class="search"><input id="q" type="search" placeholder="음식, 장소, 메모, 태그 검색" value="${esc(u.q)}"></div>
    <div class="chips" id="catChips">
      <button class="chip ${u.cat === 'all' ? 'on' : ''}" data-cat="all">전체</button>
      ${CATS.map(c => `<button class="chip ${u.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.emoji} ${c.label}</button>`).join('')}
    </div>
    <div class="toolrow">
      <button class="pill-btn ${u.group ? 'on' : ''}" id="btnGroup">${u.group ? '메뉴별 ✓' : '메뉴별 보기'}</button>
      <button class="pill-btn ${filterOn ? 'on' : ''}" id="btnFilter">필터${filterOn ? ' ✓' : ''}</button>
      <div class="grow"></div>
      <select class="sel" id="sort">
        ${[['recent', '최신순'], ['old', '오래된순'], ['high', '별점 높은순'], ['low', '별점 낮은순'], ['name', '이름순'], ['price', '가격순'], ['count', '많이 먹은순']]
      .map(([v, l]) => `<option value="${v}" ${u.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
    </div>
    <div id="list"></div>`;
  const list = $('#list', app);
  const draw = () => {
    const items = filteredEntries();
    if (!state.entries.length) {
      list.innerHTML = `<div class="empty"><div class="big">🍽️</div>아직 기록이 없어요.<br>오른쪽 아래 <b>+</b> 버튼으로 첫 음식을 기록해 보세요!</div>`;
      return;
    }
    if (!items.length) { list.innerHTML = `<div class="empty"><div class="big">🔍</div>조건에 맞는 기록이 없어요.</div>`; return; }
    if (u.group) {
      let groups = groupByName(items);
      const s = u.sort;
      groups.sort(s === 'high' ? (a, b) => b.avg - a.avg : s === 'low' ? (a, b) => a.avg - b.avg :
        s === 'name' ? (a, b) => a.name.localeCompare(b.name, 'ko') : s === 'count' ? (a, b) => b.count - a.count || b.avg - a.avg :
          s === 'old' ? (a, b) => a.last.date.localeCompare(b.last.date) : (a, b) => (b.last.date + b.last.time).localeCompare(a.last.date + a.last.time));
      list.innerHTML = `<div class="section small muted" style="padding-bottom:8px">메뉴 ${groups.length}개 · 기록 ${items.length}개</div><div class="list">${groups.map(groupCard).join('')}</div>`;
    } else {
      list.innerHTML = `<div class="section small muted" style="padding-bottom:8px">기록 ${items.length}개</div><div class="list">${items.map(entryCard).join('')}</div>`;
    }
    hydratePhotos(list);
  };
  list.addEventListener('click', e => {
    const a = e.target.closest('[data-entry]'); if (a) return openDetail(a.dataset.entry);
    const g = e.target.closest('[data-group]'); if (g) return openMenuGroup(g.dataset.group);
  });
  draw();
  $('#q', app).addEventListener('input', e => { u.q = e.target.value; draw(); });
  $('#catChips', app).addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    u.cat = b.dataset.cat; $$('#catChips .chip').forEach(x => x.classList.toggle('on', x === b)); draw();
  });
  $('#sort', app).addEventListener('change', e => { u.sort = e.target.value; if (u.sort === 'count') u.group = true; render(); });
  $('#btnGroup', app).onclick = () => { u.group = !u.group; render(); };
  $('#btnFilter', app).onclick = openFilterSheet;
  $('#btnReco', app).onclick = openRecommend;
  $('#btnScanFind', app).onclick = () => openScanner(code => findByBarcode(code));
}
function findByBarcode(code) {
  const hits = state.entries.filter(e => e.barcode === code);
  if (!hits.length) {
    confirmBox(`바코드 ${code}\n아직 기록한 적 없는 제품이에요. 지금 기록할까요?`, '기록하기').then(ok => ok && openForm(null, { barcode: code, category: 'store' }));
    return;
  }
  openMenuGroup(normName(hits[0].name));
}
function openFilterSheet() {
  const u = state.ui;
  const tags = [...new Set(state.entries.flatMap(e => e.tags || []))];
  const el = openLayer(`
    <h3 style="margin:4px 0 12px">필터</h3>
    <div class="form" style="padding:0">
      <div class="field"><label class="lbl">최소 별점: <b id="mrv">${u.minRating.toFixed(1)}</b>점 이상</label>
        <input type="range" id="mr" min="0" max="5" step="0.5" value="${u.minRating}" style="width:100%;accent-color:var(--brand)"></div>
      <div class="field"><label class="lbl">재구매 의사</label><div class="seg" id="fa">
        <button data-v="all" class="${u.again === 'all' ? 'on' : ''}">전체</button>
        ${Object.entries(AGAIN).map(([k, v]) => `<button data-v="${k}" class="${u.again === k ? 'on' : ''}">${v.emoji} ${v.label}</button>`).join('')}</div></div>
      <div class="field"><label class="lbl">끼니</label><div class="seg" id="fm">
        <button data-v="all" class="${u.meal === 'all' ? 'on' : ''}">전체</button>
        ${MEALS.map(m => `<button data-v="${m.id}" class="${u.meal === m.id ? 'on' : ''}">${m.label}</button>`).join('')}</div></div>
      <div class="field"><label class="lbl">태그</label><div class="tagbox" id="ft">
        ${tags.length ? tags.map(t => `<button data-v="${esc(t)}" class="${u.tag === t ? 'on' : ''}">#${esc(t)}</button>`).join('') : '<span class="muted small">아직 태그가 없어요</span>'}</div></div>
      <div class="btns"><button class="btn" id="freset">초기화</button><button class="btn primary" data-close>적용</button></div>
    </div>`, { sheet: true, onClose: render });
  $('#mr', el).oninput = e => { u.minRating = Number(e.target.value); $('#mrv', el).textContent = u.minRating.toFixed(1); };
  const seg = (id, key) => $(id, el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    u[key] = b.dataset.v; $$(id + ' button', el).forEach(x => x.classList.toggle('on', x === b));
  });
  seg('#fa', 'again'); seg('#fm', 'meal');
  $('#ft', el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    u.tag = u.tag === b.dataset.v ? null : b.dataset.v;
    $$('#ft button', el).forEach(x => x.classList.toggle('on', x.dataset.v === u.tag));
  });
  $('#freset', el).onclick = () => { Object.assign(u, { minRating: 0, again: 'all', tag: null, meal: 'all' }); closeLayer(); };
}

/* ================= 상세 ================= */
function openDetail(id) {
  const e = state.entries.find(x => x.id === id);
  if (!e) return;
  const c = CAT[e.category] || CAT.etc;
  const others = sameMenu(e.name, e.id);
  const all = [e, ...others];
  const avg = all.reduce((s, x) => s + x.rating, 0) / all.length;
  const rows = [
    ['날짜', `${fmtDate(e.date)} ${e.time || ''}`],
    ['끼니', MEAL[e.meal]?.label],
    ['장소', e.place],
    ['가격', won(e.price)],
    ['재구매', e.again && `${AGAIN[e.again].emoji} ${AGAIN[e.again].label}`],
    ['기분', e.mood],
    ['같이 먹은', e.with],
    ['바코드', e.barcode],
  ].filter(r => r[1]);
  const el = openLayer(`
    ${lhead('', `<button class="act ghost" id="dEdit">수정</button>`)}
    ${e.photoIds && e.photoIds.length ? `<div class="gallery">${e.photoIds.map(p => `<div data-photo="${p}" data-kind="full" style="flex:none"></div>`).join('')}</div>` : ''}
    <div class="dhead">
      <span class="badge" style="background:${c.color}22;color:${c.color}">${c.emoji} ${c.label}</span>
      <h2>${esc(e.name)}</h2>
      <div style="display:flex;align-items:center;gap:10px">${stars(e.rating, 'lg')}<span class="score-num">${e.rating.toFixed(1)}</span></div>
      ${(e.tags || []).length ? `<div class="tagbox" style="margin-top:10px">${e.tags.map(t => `<span class="badge">#${esc(t)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="card" style="margin:10px 16px"><div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div>${esc(v)}</div>`).join('')}</div></div>
    ${e.memo ? `<div class="section small muted" style="font-weight:700;margin-top:6px">메모</div><div class="card memo">${esc(e.memo)}</div>` : ''}
    ${e.recipe ? `<div class="section small muted" style="font-weight:700">레시피 · 만드는 법</div><div class="card memo">${esc(e.recipe)}</div>` : ''}
    ${e.lat != null ? `<div id="dmap" style="height:170px;margin:0 16px 12px;border-radius:16px;overflow:hidden"></div>` : ''}
    ${others.length ? `<div class="section" style="margin:8px 0"><b>이 메뉴 기록 ${all.length}번</b> <span class="muted">· 평균 ${avg.toFixed(1)}점</span></div><div class="list" id="dOthers">${others.map(entryCard).join('')}</div>` : ''}
    <div class="section btns" style="margin-top:16px">
      <button class="btn" id="dAgain">🔁 또 먹었어요</button>
      <button class="btn danger" id="dDel">삭제</button>
    </div>`, {
    onMount: el => {
      $$('.gallery [data-photo]', el).forEach(async d => {
        const u = await photoURL(d.dataset.photo, 'full'); if (u) d.outerHTML = `<img src="${u}" alt="">`;
      });
      hydratePhotos($('#dOthers', el) || document.createElement('div'));
    }
  });
  const others$ = $('#dOthers', el);
  if (others$) others$.addEventListener('click', ev => { const a = ev.target.closest('[data-entry]'); if (a) { closeLayer(); setTimeout(() => openDetail(a.dataset.entry), 60); } });
  if (e.lat != null) setTimeout(() => {
    const m = L.map($('#dmap', el), { zoomControl: false, attributionControl: false, dragging: false }).setView([e.lat, e.lng], 16);
    addTiles(m); L.marker([e.lat, e.lng], { icon: markerIcon(e.rating, c.color) }).addTo(m);
  }, 50);
  $('#dEdit', el).onclick = () => { closeLayer(); setTimeout(() => openForm(e.id), 60); };
  $('#dAgain', el).onclick = () => {
    closeLayer();
    const { id, photoIds, date, time, createdAt, updatedAt, memo, mood, ...rest } = e;
    setTimeout(() => openForm(null, rest), 60);
  };
  $('#dDel', el).onclick = async () => {
    if (!(await confirmBox(`'${e.name}' 기록을 삭제할까요?\n사진도 함께 지워져요.`, '삭제', true))) return;
    await deleteEntry(e.id);
    closeLayer(); toast('삭제했어요'); render();
  };
}
function openMenuGroup(key) {
  const items = state.entries.filter(e => normName(e.name) === key)
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  if (!items.length) return;
  const avg = items.reduce((s, e) => s + e.rating, 0) / items.length;
  const best = items.reduce((a, b) => (b.rating > a.rating ? b : a));
  const worst = items.reduce((a, b) => (b.rating < a.rating ? b : a));
  const places = [...new Set(items.map(i => i.place).filter(Boolean))];
  const prices = items.map(i => Number(i.price)).filter(Boolean);
  const el = openLayer(`
    ${lhead(items[0].name, `<button class="act" id="gAdd">+ 기록</button>`)}
    <div class="card reco" style="padding:18px">
      ${stars(avg, 'xl')}
      <h2 style="margin:6px 0 2px">${avg.toFixed(2)}점</h2>
      <div class="why">${items.length}번 먹음 · 처음 ${fmtDate(items[items.length - 1].date)}</div>
      <div class="why">최고 ${best.rating.toFixed(1)} · 최저 ${worst.rating.toFixed(1)}${prices.length ? ` · 평균 ${won(Math.round(prices.reduce((a, b) => a + b, 0) / prices.length))}` : ''}</div>
      ${places.length ? `<div class="why">📍 ${esc(places.join(', '))}</div>` : ''}
    </div>
    ${items.length > 1 ? `<div class="card panel"><h3>별점 변화</h3>${trendSVG(items.slice().reverse())}</div>` : ''}
    <div class="list" id="gList">${items.map(entryCard).join('')}</div>`);
  const gl = $('#gList', el);
  hydratePhotos(gl);
  gl.addEventListener('click', ev => { const a = ev.target.closest('[data-entry]'); if (a) openDetail(a.dataset.entry); });
  $('#gAdd', el).onclick = () => {
    const { id, photoIds, date, time, createdAt, updatedAt, memo, mood, ...rest } = items[0];
    openForm(null, rest);
  };
}
function trendSVG(items) {
  const W = 320, H = 110, p = 18;
  const n = items.length;
  const x = i => p + (n === 1 ? (W - 2 * p) / 2 : i * (W - 2 * p) / (n - 1));
  const y = v => H - p - v / 5 * (H - 2 * p);
  const pts = items.map((e, i) => `${x(i)},${y(e.rating)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
    ${[1, 2, 3, 4, 5].map(v => `<line x1="${p}" x2="${W - p}" y1="${y(v)}" y2="${y(v)}" stroke="#F0E6DE"/><text x="2" y="${y(v) + 4}" font-size="9" fill="#8A7F78">${v}</text>`).join('')}
    <polyline points="${pts}" fill="none" stroke="#FF7A59" stroke-width="2.5" stroke-linejoin="round"/>
    ${items.map((e, i) => `<circle cx="${x(i)}" cy="${y(e.rating)}" r="4" fill="#fff" stroke="#FF7A59" stroke-width="2"/>`).join('')}
  </svg>`;
}

/* ================= 달력 ================= */
function renderCalendar(app) {
  const { y, m } = state.cal;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  const prefix = `${y}-${pad(m + 1)}`;
  const monthItems = state.entries.filter(e => e.date && e.date.startsWith(prefix));
  const byDay = {};
  monthItems.forEach(e => (byDay[e.date] = byDay[e.date] || []).push(e));
  const spent = monthItems.reduce((s, e) => s + (Number(e.price) || 0), 0);
  const avg = monthItems.length ? monthItems.reduce((s, e) => s + e.rating, 0) / monthItems.length : 0;
  const today = todayStr();
  if (!state.cal.sel || !state.cal.sel.startsWith(prefix)) state.cal.sel = today.startsWith(prefix) ? today : `${prefix}-01`;
  let cells = '';
  for (let i = 0; i < first.getDay(); i++) cells += `<div class="day out"></div>`;
  for (let d = 1; d <= days; d++) {
    const ds = `${prefix}-${pad(d)}`, its = byDay[ds] || [];
    const withPhoto = its.find(e => e.photoIds && e.photoIds.length);
    const a = its.length ? its.reduce((s, e) => s + e.rating, 0) / its.length : 0;
    cells += `<button class="day ${ds === today ? 'today' : ''} ${ds === state.cal.sel ? 'sel' : ''}" data-day="${ds}">
      <span class="dn">${d}</span>
      ${withPhoto ? `<span data-photo="${withPhoto.photoIds[0]}" style="position:absolute;inset:0"></span>` : its.length ? `<span class="em">${(CAT[its[0].category] || CAT.etc).emoji}</span>` : ''}
      ${its.length ? `<span class="avg">★${a.toFixed(1)}</span>` : ''}
      ${its.length > 1 ? `<span class="cnt">${its.length}</span>` : ''}
    </button>`;
  }
  app.innerHTML = `
    <div class="topbar"><h1>달력</h1><button class="pill-btn" id="calToday">오늘</button></div>
    <div class="cal-head"><button class="icon-btn" id="calPrev">‹</button><div class="ym">${y}년 ${m + 1}월</div><button class="icon-btn" id="calNext">›</button></div>
    <div class="cal-sum">
      <div class="card"><b>${monthItems.length}</b><span class="small muted">기록</span></div>
      <div class="card"><b>${avg ? avg.toFixed(1) : '-'}</b><span class="small muted">평균 별점</span></div>
      <div class="card"><b style="font-size:15px;line-height:27px">${spent ? spent.toLocaleString('ko-KR') : '-'}</b><span class="small muted">지출(원)</span></div>
    </div>
    <div class="cal-grid">${'일월화수목금토'.split('').map(w => `<div class="dow">${w}</div>`).join('')}${cells}</div>
    <div class="section" style="margin:16px 0 8px;font-weight:800" id="selTitle"></div>
    <div class="list" id="dayList"></div>`;
  const drawDay = () => {
    const its = (byDay[state.cal.sel] || []).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    $('#selTitle', app).textContent = fmtDate(state.cal.sel);
    $('#dayList', app).innerHTML = its.length ? its.map(entryCard).join('') : `<div class="muted small" style="padding:6px 2px">이 날은 기록이 없어요.</div>`;
    hydratePhotos($('#dayList', app));
  };
  drawDay();
  hydratePhotos($('.cal-grid', app));
  $('.cal-grid', app).addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    state.cal.sel = b.dataset.day; $$('.day', app).forEach(x => x.classList.toggle('sel', x === b)); drawDay();
  });
  $('#dayList', app).addEventListener('click', e => { const a = e.target.closest('[data-entry]'); if (a) openDetail(a.dataset.entry); });
  $('#calPrev', app).onclick = () => { state.cal.m--; if (state.cal.m < 0) { state.cal.m = 11; state.cal.y--; } render(); };
  $('#calNext', app).onclick = () => { state.cal.m++; if (state.cal.m > 11) { state.cal.m = 0; state.cal.y++; } render(); };
  $('#calToday', app).onclick = () => { const d = new Date(); state.cal = { y: d.getFullYear(), m: d.getMonth(), sel: todayStr() }; render(); };
}

/* ================= 지도 ================= */
function markerIcon(rating, color) {
  return L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30],
    html: `<div class="mk" style="background:${color}"><span>${Number(rating).toFixed(1)}</span></div>` });
}
let mainMap = null;
function renderMap(app) {
  const pts = state.entries.filter(e => e.lat != null && e.lng != null);
  app.innerHTML = `<div class="topbar"><h1>맛 지도</h1><span class="small muted">${pts.length ? `장소 기록 ${pts.length}개` : ''}</span><button class="icon-btn" id="mapMe">📍</button></div><div id="map"></div>
    ${pts.length ? '' : `<div class="hint" style="margin:10px 16px">기록할 때 <b>위치 추가</b>를 하면 여기 지도에 표시돼요.</div>`}`;
  // 같은 장소(좌표+장소명) 묶기
  const places = new Map();
  pts.forEach(e => {
    const k = (e.place || '') + '@' + e.lat.toFixed(4) + ',' + e.lng.toFixed(4);
    if (!places.has(k)) places.set(k, { place: e.place, lat: e.lat, lng: e.lng, items: [] });
    places.get(k).items.push(e);
  });
  setTimeout(() => {
    if (mainMap) { mainMap.remove(); mainMap = null; }
    mainMap = L.map('map', { zoomControl: false });
    addTiles(mainMap);
    const bounds = [];
    places.forEach(p => {
      const avg = p.items.reduce((s, e) => s + e.rating, 0) / p.items.length;
      const c = CAT[p.items[0].category] || CAT.etc;
      const mk = L.marker([p.lat, p.lng], { icon: markerIcon(avg, c.color) }).addTo(mainMap);
      mk.bindPopup(`<div class="pop"><h4>${esc(p.place || '이름 없는 장소')}</h4>
        <div class="small muted">${p.items.length}번 · 평균 ★${avg.toFixed(1)}</div>
        ${p.items.slice(0, 8).map(e => `<div class="it" data-entry="${e.id}">${(CAT[e.category] || CAT.etc).emoji} ${esc(e.name)} <b>★${e.rating.toFixed(1)}</b> <span class="muted">${fmtShort(e.date)}</span></div>`).join('')}</div>`);
      bounds.push([p.lat, p.lng]);
    });
    if (bounds.length) mainMap.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    else mainMap.setView(DEFAULT_CENTER, 12);
    $('#map').addEventListener('click', e => { const a = e.target.closest('[data-entry]'); if (a) openDetail(a.dataset.entry); });
  }, 30);
  $('#mapMe', app).onclick = async () => {
    try { const p = await getPosition(); mainMap.setView([p.lat, p.lng], 16); L.circleMarker([p.lat, p.lng], { radius: 7, color: '#fff', fillColor: '#3A86FF', fillOpacity: 1, weight: 3 }).addTo(mainMap); }
    catch (e) { toast('현재 위치를 가져오지 못했어요'); }
  };
}

/* ================= 통계 ================= */
function renderStats(app) {
  const per = state.statPeriod;
  const now = new Date();
  const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const items = state.entries.filter(e => per === 'all' ? true : per === 'year' ? e.date.startsWith(String(now.getFullYear())) : e.date.startsWith(ym));
  const n = items.length;
  const avg = n ? items.reduce((s, e) => s + e.rating, 0) / n : 0;
  const spent = items.reduce((s, e) => s + (Number(e.price) || 0), 0);
  const againYes = items.filter(e => e.again === 'yes').length, againAny = items.filter(e => e.again).length;
  const catCount = CATS.map(c => ({ ...c, n: items.filter(e => e.category === c.id).length })).filter(c => c.n);
  const catAvg = catCount.map(c => ({ ...c, avg: items.filter(e => e.category === c.id).reduce((s, e) => s + e.rating, 0) / c.n }));
  const groups = groupByName(items);
  const top = groups.slice().sort((a, b) => b.count - a.count || b.avg - a.avg).slice(0, 5);
  const best = groups.slice().sort((a, b) => b.avg - a.avg || b.count - a.count).slice(0, 5);
  const worst = groups.slice().sort((a, b) => a.avg - b.avg).slice(0, 3);
  const dist = [0, 0, 0, 0, 0];
  items.forEach(e => dist[Math.min(4, Math.floor(e.rating === 5 ? 4 : e.rating))]++);
  const tagCnt = {}; items.forEach(e => (e.tags || []).forEach(t => tagCnt[t] = (tagCnt[t] || 0) + 1));
  const tags = Object.entries(tagCnt).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const mealCnt = MEALS.map(m => ({ ...m, n: items.filter(e => e.meal === m.id).length }));
  const places = {}; items.filter(e => e.place).forEach(e => { (places[e.place] = places[e.place] || []).push(e); });
  const topPlaces = Object.entries(places).map(([p, a]) => ({ p, n: a.length, avg: a.reduce((s, e) => s + e.rating, 0) / a.length })).sort((a, b) => b.n - a.n).slice(0, 5);
  // 최근 6개월
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const its = state.entries.filter(e => e.date.startsWith(k));
    months.push({ label: `${d.getMonth() + 1}월`, n: its.length, spent: its.reduce((s, e) => s + (Number(e.price) || 0), 0) });
  }
  const maxM = Math.max(1, ...months.map(m => m.n)), maxD = Math.max(1, ...dist), maxMeal = Math.max(1, ...mealCnt.map(m => m.n));
  const rankRow = (i, name, right, sub = '') => `<div class="r"><span class="no">${i + 1}</span><span class="nm">${esc(name)} <span class="muted small">${sub}</span></span>${right}</div>`;

  app.innerHTML = `
    <div class="topbar"><h1>통계</h1></div>
    <div class="chips" id="per">
      ${[['month', '이번 달'], ['year', '올해'], ['all', '전체']].map(([v, l]) => `<button class="chip ${per === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}
    </div>
    ${!n ? `<div class="empty"><div class="big">📊</div>이 기간에는 기록이 없어요.</div>` : `
    <div class="stat-grid">
      <div class="card"><span class="small muted">기록</span><b>${n}개</b><span class="small muted">메뉴 ${groups.length}종</span></div>
      <div class="card"><span class="small muted">평균 별점</span><b>${avg.toFixed(2)}</b>${stars(avg)}</div>
      <div class="card"><span class="small muted">총 지출</span><b style="font-size:20px">${spent.toLocaleString('ko-KR')}원</b><span class="small muted">${n ? '한 번에 ' + Math.round(spent / Math.max(1, items.filter(e => Number(e.price)).length)).toLocaleString('ko-KR') + '원' : ''}</span></div>
      <div class="card"><span class="small muted">또 먹을래 비율</span><b>${againAny ? Math.round(againYes / againAny * 100) : 0}%</b><span class="small muted">${againYes}/${againAny}</span></div>
    </div>
    <div class="card panel"><h3>어디서 먹었나</h3>
      <div class="stack">${catCount.map(c => `<div style="width:${c.n / n * 100}%;background:${c.color}"></div>`).join('')}</div>
      <div class="legend">${catAvg.map(c => `<span><i style="background:${c.color}"></i>${c.label} ${Math.round(c.n / n * 100)}% <span class="muted">(★${c.avg.toFixed(1)})</span></span>`).join('')}</div>
    </div>
    <div class="card panel"><h3>최근 6개월 기록</h3>
      <div class="bars">${months.map(m => `<div class="b"><span class="n">${m.n || ''}</span><div class="v" style="height:${m.n / maxM * 90}%"></div>${m.label}</div>`).join('')}</div>
      <div class="small muted" style="margin-top:8px">지출: ${months.map(m => `${m.label} ${m.spent ? Math.round(m.spent / 1000) + '천' : '-'}`).join(' · ')}</div>
    </div>
    <div class="card panel"><h3>🍽️ 자주 먹은 메뉴</h3><div class="rank">${top.map((g, i) => rankRow(i, g.name, `<b>${g.count}번</b>`, `★${g.avg.toFixed(1)}`)).join('')}</div></div>
    <div class="card panel"><h3>🏆 별점 높은 메뉴</h3><div class="rank">${best.map((g, i) => rankRow(i, g.name, `<b>★${g.avg.toFixed(1)}</b>`, g.count > 1 ? g.count + '번' : '')).join('')}</div></div>
    <div class="card panel"><h3>😖 아쉬웠던 메뉴</h3><div class="rank">${worst.map((g, i) => rankRow(i, g.name, `<b>★${g.avg.toFixed(1)}</b>`)).join('')}</div></div>
    ${topPlaces.length ? `<div class="card panel"><h3>📍 자주 간 곳</h3><div class="rank">${topPlaces.map((p, i) => rankRow(i, p.p, `<b>${p.n}번</b>`, `★${p.avg.toFixed(1)}`)).join('')}</div></div>` : ''}
    <div class="card panel"><h3>별점 분포</h3><div class="rank">
      ${dist.map((c, i) => ({ c, i })).reverse().map(({ c, i }) => `<div class="r"><span style="width:58px" class="small">${i}~${i + 1}점</span><div class="hbar"><i style="width:${c / maxD * 100}%"></i></div><span class="small" style="width:26px;text-align:right">${c}</span></div>`).join('')}
    </div></div>
    <div class="card panel"><h3>끼니별</h3><div class="rank">
      ${mealCnt.map(m => `<div class="r"><span style="width:58px" class="small">${m.label}</span><div class="hbar"><i style="width:${m.n / maxMeal * 100}%;background:var(--brand)"></i></div><span class="small" style="width:26px;text-align:right">${m.n}</span></div>`).join('')}
    </div></div>
    ${tags.length ? `<div class="card panel"><h3>내 입맛 태그</h3><div class="tagbox">${tags.map(([t, c]) => `<span class="badge" style="font-size:${12 + Math.min(6, c)}px">#${esc(t)} ${c}</span>`).join('')}</div></div>` : ''}
    `}`;
  $('#per', app).addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { state.statPeriod = b.dataset.v; render(); } });
}

/* ================= 더보기 ================= */
function renderMore(app) {
  const wishLeft = state.wishes.filter(w => !w.done).length;
  app.innerHTML = `
    <div class="topbar"><h1>더보기</h1></div>
    <div class="card menu">
      <button id="mReco"><span class="mi">🎲</span>오늘 뭐 먹지?<span class="chev">›</span></button>
      <button id="mWish"><span class="mi">📝</span>먹고 싶은 목록 <span class="badge">${wishLeft}</span><span class="chev">›</span></button>
      <button id="mDex"><span class="mi">📖</span>메뉴 도감 (메뉴별 평균)<span class="chev">›</span></button>
    </div>
    <div class="card menu">
      <button id="mExport"><span class="mi">💾</span>백업 파일 만들기<span class="chev">›</span></button>
      <button id="mImport"><span class="mi">📂</span>백업에서 복원<span class="chev">›</span></button>
      <button id="mWipe" style="color:var(--bad)"><span class="mi">🗑️</span>모든 데이터 삭제<span class="chev">›</span></button>
    </div>
    <div class="section small muted" style="line-height:1.7">
      기록 ${state.entries.length}개 · 먹고 싶은 음식 ${state.wishes.length}개<br>
      모든 데이터는 이 휴대폰 안에만 저장돼요. 폰을 바꾸거나 앱을 지우기 전에 꼭 백업해 두세요.<br>
      지도 © OpenStreetMap 기여자, © CARTO
    </div>`;
  $('#mReco', app).onclick = openRecommend;
  $('#mWish', app).onclick = openWishlist;
  $('#mDex', app).onclick = () => { state.tab = 'home'; state.ui.group = true; state.ui.sort = 'count'; render(); };
  $('#mExport', app).onclick = exportBackup;
  $('#mImport', app).onclick = () => $('#importInput').click();
  $('#mWipe', app).onclick = async () => {
    if (!(await confirmBox('기록, 사진, 먹고 싶은 목록을 모두 지울까요?\n되돌릴 수 없어요.', '모두 삭제', true))) return;
    if (!(await confirmBox('정말로 지울까요? 백업은 해 두셨나요?', '네, 지울게요', true))) return;
    await DB.clear('entries'); await DB.clear('wishes'); await DB.clear('photos');
    state.entries = []; state.wishes = []; toast('모두 삭제했어요'); render();
  };
}
