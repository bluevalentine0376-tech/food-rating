'use strict';
/* ================= 기록 작성/수정 ================= */
function openForm(id, preset = {}, opts = {}) {
  const orig = id ? state.entries.find(e => e.id === id) : null;
  const d = new Date();
  const f = orig ? JSON.parse(JSON.stringify(orig)) : {
    name: '', category: 'restaurant', rating: 4, date: todayStr(d), time: nowTime(d), meal: guessMeal(d),
    place: '', price: '', again: '', tags: [], mood: '', with: '', memo: '', recipe: '', barcode: '',
    lat: null, lng: null, photoIds: [], ...preset
  };
  if (!orig) { f.date = todayStr(d); f.time = nowTime(d); f.meal = preset.meal || guessMeal(d); f.photoIds = []; }
  const newPhotos = [];          // {id, full, thumb} 저장 전
  const removedPhotos = [];      // 기존 사진 중 지운 것
  const names = [...new Set(state.entries.map(e => e.name))];
  const placeList = () => [...new Set([...(f.category === 'store' ? STORE_BRANDS : []), ...state.entries.filter(e => e.category === f.category).map(e => e.place).filter(Boolean)])];
  const allTags = () => [...new Set([...PRESET_TAGS, ...state.entries.flatMap(e => e.tags || []), ...f.tags])];

  const el = openLayer(`
    ${lhead(orig ? '기록 수정' : '새 기록', `<button class="act" id="fSave">저장</button>`)}
    <div class="form">
      <div class="field"><label class="lbl">사진</label><div class="photos" id="fPhotos"></div></div>
      <div class="field"><label class="lbl">무엇을 먹었나요? *</label>
        <input class="inp" id="fName" list="dlNames" placeholder="예: 김치찌개, 삼각김밥 참치마요" value="${esc(f.name)}" autocomplete="off">
        <datalist id="dlNames">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <div id="fPrev" style="margin-top:6px"></div>
      </div>
      <div class="field"><label class="lbl">구분</label><div class="seg" id="fCat">
        ${CATS.map(c => `<button data-v="${c.id}" class="${f.category === c.id ? 'on' : ''}">${c.emoji} ${c.label}</button>`).join('')}</div></div>
      <div class="field card" style="padding:10px 14px"><label class="lbl" style="margin:0">별점 <span class="muted" style="font-weight:500">· 별을 밀어서 0.1점 단위로</span></label>
        <div class="rate-input">
          <div class="rate-stars" id="fStars">${stars(f.rating, 'xl')}</div>
          <div class="rate-num" id="fRateNum">${Number(f.rating).toFixed(1)} <small>/ 5</small></div>
          <input type="range" id="fRate" min="0" max="5" step="0.1" value="${f.rating}">
          <div class="rate-steps"><button class="pill-btn" data-step="-0.1">−0.1</button><button class="pill-btn" data-step="0.1">+0.1</button></div>
        </div>
      </div>
      <div class="field"><label class="lbl">또 먹을 건가요?</label><div class="seg" id="fAgain">
        ${Object.entries(AGAIN).map(([k, v]) => `<button data-v="${k}" class="${f.again === k ? 'on' : ''}">${v.emoji} ${v.label}</button>`).join('')}</div></div>
      <div class="row2">
        <div class="field"><label class="lbl">날짜</label><input class="inp" type="date" id="fDate" value="${f.date}"></div>
        <div class="field"><label class="lbl">시간</label><input class="inp" type="time" id="fTime" value="${f.time || ''}"></div>
      </div>
      <div class="field"><label class="lbl">끼니</label><div class="seg" id="fMeal">
        ${MEALS.map(m => `<button data-v="${m.id}" class="${f.meal === m.id ? 'on' : ''}">${m.label}</button>`).join('')}</div></div>
      <div class="row2">
        <div class="field"><label class="lbl" id="fPlaceLbl">장소</label>
          <input class="inp" id="fPlace" list="dlPlaces" value="${esc(f.place)}" autocomplete="off"><datalist id="dlPlaces"></datalist></div>
        <div class="field"><label class="lbl">가격 (원)</label><input class="inp" id="fPrice" type="number" inputmode="numeric" placeholder="0" value="${esc(f.price)}"></div>
      </div>
      <div class="field" id="fLocWrap"><label class="lbl">위치 (지도에 표시)</label>
        <div class="btns"><button class="btn" id="fLocNow">📍 현재 위치</button><button class="btn" id="fLocPick">🗺️ 지도에서 선택</button></div>
        <div id="fLocInfo" class="small muted" style="margin-top:6px"></div></div>
      <div class="field" id="fBarWrap"><label class="lbl">바코드 (편의점·마트 제품)</label>
        <div class="btns"><input class="inp" id="fBarcode" inputmode="numeric" placeholder="스캔하거나 직접 입력" value="${esc(f.barcode)}" style="flex:2"><button class="btn" id="fScan" style="flex:1">▥ 스캔</button></div>
        <div id="fBarInfo" style="margin-top:6px"></div></div>
      <div class="field"><label class="lbl">맛 태그</label><div class="tagbox" id="fTags"></div>
        <div class="btns" style="margin-top:8px"><input class="inp" id="fNewTag" placeholder="태그 직접 추가" style="flex:2"><button class="btn" id="fAddTag" style="flex:1">추가</button></div></div>
      <div class="field"><label class="lbl">먹을 때 기분</label><div class="seg" id="fMood">
        ${MOODS.map(m => `<button data-v="${m}" class="${f.mood === m ? 'on' : ''}" style="font-size:20px;padding:6px 10px">${m}</button>`).join('')}</div></div>
      <div class="field"><label class="lbl">같이 먹은 사람</label><input class="inp" id="fWith" placeholder="예: 혼자, 친구들" value="${esc(f.with)}"></div>
      <div class="field"><label class="lbl">메모 · 한줄평</label><textarea class="inp" id="fMemo" placeholder="맛, 양, 분위기, 다음엔 이렇게…">${esc(f.memo)}</textarea></div>
      <div class="field" id="fRecipeWrap"><label class="lbl">레시피 · 만드는 법</label><textarea class="inp" id="fRecipe" placeholder="재료, 순서, 다음에 고칠 점">${esc(f.recipe)}</textarea></div>
      <button class="btn primary block" id="fSave2">저장하기</button>
    </div>`, {
    onClose: () => newPhotos.forEach(p => { if (p._url) URL.revokeObjectURL(p._url); })
  });

  /* --- 사진 --- */
  const drawPhotos = async () => {
    const box = $('#fPhotos', el);
    const ex = await Promise.all(f.photoIds.map(async pid => ({ pid, url: await photoURL(pid) })));
    box.innerHTML = `<button class="add" id="fAddPhoto">＋<br>사진</button>` +
      ex.map(p => `<div class="ph"><img src="${p.url || ''}"><button class="x" data-rm="${p.pid}">✕</button></div>`).join('') +
      newPhotos.map(p => `<div class="ph"><img src="${p._url}"><button class="x" data-rmnew="${p.id}">✕</button></div>`).join('');
  };
  drawPhotos();
  $('#fPhotos', el).addEventListener('click', e => {
    if (e.target.closest('#fAddPhoto')) {
      const inp = $('#photoInput');
      inp.value = '';
      inp.onchange = async () => {
        const files = [...inp.files];
        if (!files.length) return;
        toast('사진 정리하는 중…');
        for (const file of files) {
          try { const p = await processPhoto(file); p._url = URL.createObjectURL(p.thumb); newPhotos.push(p); }
          catch (err) { toast('사진 하나를 읽지 못했어요'); }
        }
        drawPhotos();
      };
      inp.click();
      return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) { f.photoIds = f.photoIds.filter(x => x !== rm.dataset.rm); removedPhotos.push(rm.dataset.rm); drawPhotos(); }
    const rn = e.target.closest('[data-rmnew]');
    if (rn) { const i = newPhotos.findIndex(p => p.id === rn.dataset.rmnew); if (i >= 0) newPhotos.splice(i, 1); drawPhotos(); }
  });

  /* --- 이전 기록 안내 --- */
  const showPrev = () => {
    const prev = sameMenu(f.name, id);
    const box = $('#fPrev', el);
    if (!f.name.trim() || !prev.length) { box.innerHTML = ''; return; }
    const avg = prev.reduce((s, e) => s + e.rating, 0) / prev.length;
    const last = prev.sort((a, b) => b.date.localeCompare(a.date))[0];
    box.innerHTML = `<div class="hint">전에 ${prev.length}번 먹었어요 · 평균 ★${avg.toFixed(1)} · 마지막 ${fmtDate(last.date)}${last.place ? ' · ' + esc(last.place) : ''}</div>`;
  };
  showPrev();
  $('#fName', el).addEventListener('input', e => { f.name = e.target.value; showPrev(); });
  $('#fName', el).addEventListener('change', () => {
    // 이전 기록에서 구분·장소·가격 자동 채우기 (새 기록일 때, 비어 있는 칸만)
    if (orig) return;
    const prev = sameMenu(f.name, id).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!prev) return;
    if (!preset.category) { f.category = prev.category; setSeg('#fCat', f.category); }
    if (!f.place && prev.place) { f.place = prev.place; $('#fPlace', el).value = f.place; if (prev.lat != null && f.lat == null) { f.lat = prev.lat; f.lng = prev.lng; } }
    if (!f.price && prev.price) { f.price = prev.price; $('#fPrice', el).value = f.price; }
    if (!f.barcode && prev.barcode) { f.barcode = prev.barcode; $('#fBarcode', el).value = f.barcode; }
    updateByCat(); showLoc();
  });

  /* --- 세그먼트 버튼 --- */
  const setSeg = (sel, v) => $$(sel + ' button', el).forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const seg = (sel, key, toggle = false, after) => $(sel, el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    f[key] = toggle && f[key] === b.dataset.v ? '' : b.dataset.v;
    setSeg(sel, f[key]); after && after();
  });
  const updateByCat = () => {
    const c = f.category;
    $('#fPlaceLbl', el).textContent = { home: '어디서 (선택)', store: '편의점', restaurant: '식당 이름', delivery: '가게 이름', cafe: '카페 이름', etc: '장소' }[c];
    $('#fPlace', el).placeholder = { home: '예: 우리 집', store: '예: CU', restaurant: '예: OO식당 강남점', delivery: '예: OO치킨', cafe: '예: OO카페', etc: '' }[c];
    $('#fRecipeWrap', el).classList.toggle('hidden', c !== 'home' && !f.recipe);
    $('#fBarWrap', el).classList.toggle('hidden', !['store', 'etc', 'home'].includes(c) && !f.barcode);
    $('#dlPlaces', el).innerHTML = placeList().map(p => `<option value="${esc(p)}">`).join('');
  };
  seg('#fCat', 'category', false, updateByCat);
  seg('#fAgain', 'again', true);
  seg('#fMeal', 'meal');
  seg('#fMood', 'mood', true);
  updateByCat();

  /* --- 별점 --- */
  const setRating = v => {
    f.rating = r1(clamp(v, 0, 5));
    $('#fStars', el).innerHTML = stars(f.rating, 'xl');
    $('#fRateNum', el).innerHTML = `${f.rating.toFixed(1)} <small>/ 5</small>`;
    $('#fRate', el).value = f.rating;
  };
  $('#fRate', el).addEventListener('input', e => setRating(Number(e.target.value)));
  $('.rate-steps', el).addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) setRating(f.rating + Number(b.dataset.step)); });
  const starsEl = $('#fStars', el);
  const fromX = ev => {
    const r = starsEl.querySelector('.stars').getBoundingClientRect();
    const v = (ev.clientX - r.left) / r.width * 5;
    setRating(Math.ceil(clamp(v, 0, 5) * 10) / 10);
  };
  let dragging = false;
  starsEl.addEventListener('pointerdown', ev => { dragging = true; starsEl.setPointerCapture(ev.pointerId); fromX(ev); });
  starsEl.addEventListener('pointermove', ev => dragging && fromX(ev));
  starsEl.addEventListener('pointerup', () => dragging = false);
  starsEl.addEventListener('pointercancel', () => dragging = false);

  /* --- 위치 --- */
  const showLoc = () => {
    $('#fLocInfo', el).innerHTML = f.lat != null
      ? `📍 ${f.lat.toFixed(5)}, ${f.lng.toFixed(5)} <button class="pill-btn" id="fLocClear" style="margin-left:6px">지우기</button>`
      : '위치를 넣으면 맛 지도에 표시돼요.';
    const c = $('#fLocClear', el); if (c) c.onclick = () => { f.lat = f.lng = null; showLoc(); };
  };
  showLoc();
  $('#fLocNow', el).onclick = async () => {
    toast('현재 위치 찾는 중…');
    try { const p = await getPosition(); f.lat = p.lat; f.lng = p.lng; showLoc(); toast('위치를 넣었어요'); }
    catch (e) { toast('위치를 가져오지 못했어요. 위치 권한을 확인해 주세요'); }
  };
  $('#fLocPick', el).onclick = () => openMapPicker(f.lat != null ? [f.lat, f.lng] : null, (lat, lng) => { f.lat = lat; f.lng = lng; showLoc(); });

  /* --- 바코드 --- */
  const showBar = () => {
    const code = f.barcode.trim(), box = $('#fBarInfo', el);
    if (!code) { box.innerHTML = ''; return; }
    const hits = state.entries.filter(e => e.barcode === code && e.id !== id);
    if (!hits.length) { box.innerHTML = `<div class="hint warn">처음 기록하는 제품이에요.</div>`; return; }
    const avg = hits.reduce((s, e) => s + e.rating, 0) / hits.length;
    box.innerHTML = `<div class="hint">이 제품, 전에 '${esc(hits[0].name)}'(으)로 ${hits.length}번 기록했어요 · 평균 ★${avg.toFixed(1)}</div>`;
    if (!f.name.trim()) {
      f.name = hits[0].name; $('#fName', el).value = f.name;
      if (!f.price && hits[0].price) { f.price = hits[0].price; $('#fPrice', el).value = f.price; }
      showPrev();
    }
  };
  showBar();
  $('#fBarcode', el).addEventListener('change', e => { f.barcode = e.target.value.trim(); showBar(); });
  $('#fScan', el).onclick = () => openScanner(code => { f.barcode = code; $('#fBarcode', el).value = code; showBar(); });

  /* --- 태그 --- */
  const drawTags = () => {
    $('#fTags', el).innerHTML = allTags().map(t => `<button data-t="${esc(t)}" class="${f.tags.includes(t) ? 'on' : ''}">#${esc(t)}</button>`).join('');
  };
  drawTags();
  $('#fTags', el).addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t;
    f.tags = f.tags.includes(t) ? f.tags.filter(x => x !== t) : [...f.tags, t];
    b.classList.toggle('on');
  });
  const addTag = () => {
    const v = $('#fNewTag', el).value.trim().replace(/^#/, '');
    if (!v) return;
    if (!f.tags.includes(v)) f.tags.push(v);
    $('#fNewTag', el).value = ''; drawTags();
  };
  $('#fAddTag', el).onclick = addTag;
  $('#fNewTag', el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } });

  /* --- 저장 --- */
  const save = async () => {
    f.name = $('#fName', el).value.trim();
    if (!f.name) { toast('음식 이름을 적어 주세요'); $('#fName', el).focus(); return; }
    f.date = $('#fDate', el).value || todayStr();
    f.time = $('#fTime', el).value || '';
    f.place = $('#fPlace', el).value.trim();
    f.price = $('#fPrice', el).value === '' ? '' : Math.max(0, Math.round(Number($('#fPrice', el).value)));
    f.barcode = $('#fBarcode', el).value.trim();
    f.with = $('#fWith', el).value.trim();
    f.memo = $('#fMemo', el).value.trim();
    f.recipe = $('#fRecipe', el).value.trim();
    for (const p of newPhotos) {
      await DB.put('photos', { id: p.id, full: p.full, thumb: p.thumb });
      f.photoIds.push(p.id);
    }
    for (const pid of removedPhotos) await DB.del('photos', pid);
    const now = Date.now();
    const entry = { ...f, id: orig ? orig.id : uid(), createdAt: orig ? orig.createdAt : now, updatedAt: now };
    await DB.put('entries', entry);
    const i = state.entries.findIndex(e => e.id === entry.id);
    if (i >= 0) state.entries[i] = entry; else state.entries.push(entry);
    newPhotos.length = 0;
    if (opts.onSaved) opts.onSaved(entry);
    closeLayer();
    toast(orig ? '수정했어요' : `${entry.name} ★${entry.rating.toFixed(1)} 기록 완료!`);
    render();
  };
  $('#fSave', el).onclick = save;
  $('#fSave2', el).onclick = save;
}

async function deleteEntry(id) {
  const e = state.entries.find(x => x.id === id);
  if (!e) return;
  for (const pid of e.photoIds || []) await DB.del('photos', pid);
  await DB.del('entries', id);
  state.entries = state.entries.filter(x => x.id !== id);
}
