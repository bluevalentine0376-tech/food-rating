'use strict';
/* ================= 지도에서 위치 고르기 ================= */
function openMapPicker(start, onPick) {
  let map;
  const el = openLayer(`<div class="pick-map">
      <div id="pickmap"></div><div class="cross">📍</div>
      <div class="topb"><button class="icon-btn" data-close style="font-size:22px">‹</button></div>
      <div class="bar"><button class="btn" id="pkMe" style="flex:1">내 위치로</button><button class="btn primary" id="pkOk" style="flex:2">이 위치로 할게요</button></div>
    </div>`, { onClose: () => map && map.remove() });
  setTimeout(async () => {
    map = L.map($('#pickmap', el), { zoomControl: false });
    addTiles(map);
    if (start) map.setView(start, 17);
    else {
      const last = state.entries.filter(e => e.lat != null).sort((a, b) => b.updatedAt - a.updatedAt)[0];
      map.setView(last ? [last.lat, last.lng] : DEFAULT_CENTER, last ? 15 : 12);
      try { const p = await getPosition(); map.setView([p.lat, p.lng], 17); } catch (e) { }
    }
  }, 30);
  $('#pkMe', el).onclick = async () => { try { const p = await getPosition(); map.setView([p.lat, p.lng], 17); } catch (e) { toast('현재 위치를 가져오지 못했어요'); } };
  $('#pkOk', el).onclick = () => { const c = map.getCenter(); onPick(c.lat, c.lng); closeLayer(); };
}

/* ================= 바코드 스캐너 ================= */
function openScanner(onCode) {
  let controls = null, done = false;
  const el = openLayer(`<div class="scanner">
      <video id="scVideo" playsinline muted></video><div class="frame"></div>
      <div class="msg" id="scMsg">바코드를 네모 안에 맞춰 주세요</div>
      <div class="bar"><button class="btn" data-close style="flex:1">닫기</button><button class="btn" id="scManual" style="flex:1">직접 입력</button></div>
    </div>`, { onClose: () => { try { controls && controls.stop(); } catch (e) { } } });
  $('#scManual', el).onclick = () => {
    const bar = $('.bar', el);
    bar.innerHTML = `<input class="inp" id="scInp" inputmode="numeric" placeholder="바코드 숫자" style="flex:2"><button class="btn primary" id="scOk" style="flex:1">확인</button>`;
    $('#scInp', el).focus();
    $('#scOk', el).onclick = () => {
      const code = $('#scInp', el).value.trim();
      if (code) { done = true; closeLayer(); setTimeout(() => onCode(code), 80); }
    };
  };
  if (!window.ZXingBrowser) { $('#scMsg', el).textContent = '스캐너를 불러오지 못했어요. 직접 입력해 주세요.'; return; }
  const reader = new ZXingBrowser.BrowserMultiFormatReader();
  reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, $('#scVideo', el), (result) => {
    if (result && !done) {
      done = true;
      if (navigator.vibrate) navigator.vibrate(60);
      closeLayer();
      setTimeout(() => onCode(result.getText()), 80);
    }
  }).then(c => { controls = c; if (done) c.stop(); })
    .catch(() => { $('#scMsg', el).textContent = '카메라를 열 수 없어요. 카메라 권한을 확인하거나 직접 입력해 주세요.'; });
}

/* ================= 오늘 뭐 먹지 ================= */
function openRecommend() {
  const rs = state.reco;
  const el = openLayer(`
    ${lhead('오늘 뭐 먹지?')}
    <div class="chips" id="rSrc">${[['mine', '내 기록에서'], ['wish', '먹고 싶은 목록'], ['mix', '섞어서']].map(([v, l]) => `<button class="chip ${rs.src === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="chips" id="rCat"><button class="chip ${rs.cat === 'all' ? 'on' : ''}" data-v="all">아무거나</button>${CATS.map(c => `<button class="chip ${rs.cat === c.id ? 'on' : ''}" data-v="${c.id}">${c.emoji} ${c.label}</button>`).join('')}</div>
    <div id="rCard"></div>
    <div class="section btns"><button class="btn primary" id="rRoll">🎲 다시 뽑기</button></div>
    <div class="section small muted" style="margin-top:12px;line-height:1.6">별점이 높고 오래 안 먹은 메뉴일수록 잘 뽑혀요. '다신 안 먹어'로 표시한 메뉴와 평균 3점 미만 메뉴는 빠져요.</div>`);
  const pool = () => {
    const out = [];
    if (rs.src !== 'wish') {
      groupByName(state.entries).forEach(g => {
        if (rs.cat !== 'all' && g.last.category !== rs.cat) return;
        if (g.avg < 3 || g.last.again === 'no') return;
        const ds = daysSince(g.last.date);
        const w = Math.pow(g.avg, 2) * (1 + Math.min(ds, 60) / 15);
        out.push({ kind: 'mine', g, w, ds });
      });
    }
    if (rs.src !== 'mine') {
      state.wishes.filter(w => !w.done && (rs.cat === 'all' || w.category === rs.cat)).forEach(w => out.push({ kind: 'wish', wish: w, w: rs.src === 'mix' ? 30 : 1 }));
    }
    return out;
  };
  let last = null;
  const roll = () => {
    const p = pool();
    const box = $('#rCard', el);
    if (!p.length) {
      box.innerHTML = `<div class="empty"><div class="big">🤷</div>${rs.src === 'wish' ? '먹고 싶은 목록이 비어 있어요.' : '추천할 만한 기록이 아직 없어요.<br>3점 이상 기록이 쌓이면 추천해 드릴게요.'}</div>`;
      return;
    }
    const cand = p.length > 1 && last ? p.filter(x => x !== last && !(x.g && last.g && x.g.key === last.g.key) && !(x.wish && last.wish && x.wish.id === last.wish.id)) : p;
    const total = cand.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total, pick = cand[0];
    for (const x of cand) { r -= x.w; if (r <= 0) { pick = x; break; } }
    last = pick;
    if (pick.kind === 'mine') {
      const g = pick.g, c = CAT[g.last.category] || CAT.etc;
      const withPhoto = g.items.find(i => i.photoIds && i.photoIds.length);
      box.innerHTML = `<div class="card reco">
        <div class="thumb" ${withPhoto ? `data-photo="${withPhoto.photoIds[0]}"` : ''} style="background:${c.color}22">${c.emoji}</div>
        <h2>${esc(g.name)}</h2>${stars(g.avg, 'lg')}
        <div class="why" style="margin-top:6px">평균 ${g.avg.toFixed(1)}점 · ${g.count}번 먹음 · ${pick.ds <= 0 ? '오늘 먹었어요' : pick.ds + '일 동안 안 먹었어요'}</div>
        ${g.last.place ? `<div class="why">📍 ${esc(g.last.place)}</div>` : ''}
        <div class="btns" style="margin-top:14px"><button class="btn" id="rSee">기록 보기</button><button class="btn primary" id="rEat">이거 먹을래!</button></div>
      </div>`;
      hydratePhotos(box);
      $('#rSee', box).onclick = () => openMenuGroup(g.key);
      $('#rEat', box).onclick = () => { const { id, photoIds, date, time, createdAt, updatedAt, memo, mood, ...rest } = g.last; openForm(null, rest); };
    } else {
      const w = pick.wish, c = CAT[w.category] || CAT.etc;
      box.innerHTML = `<div class="card reco"><div class="em">${c.emoji}</div><h2>${esc(w.name)}</h2>
        <div class="why">먹고 싶은 목록에서 뽑았어요${w.place ? ' · 📍 ' + esc(w.place) : ''}</div>
        ${w.memo ? `<div class="why">${esc(w.memo)}</div>` : ''}
        <div class="btns" style="margin-top:14px"><button class="btn primary" id="rEat">먹고 기록하기</button></div></div>`;
      $('#rEat', box).onclick = () => eatWish(w);
    }
  };
  const chip = (sel, key) => $(sel, el).addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    rs[key] = b.dataset.v; $$(sel + ' .chip', el).forEach(x => x.classList.toggle('on', x === b)); last = null; roll();
  });
  chip('#rSrc', 'src'); chip('#rCat', 'cat');
  $('#rRoll', el).onclick = roll;
  roll();
}

/* ================= 먹고 싶은 목록 ================= */
function eatWish(w) {
  openForm(null, { name: w.name, category: w.category, place: w.place || '', lat: w.lat ?? null, lng: w.lng ?? null }, {
    onSaved: async () => { w.done = true; w.doneAt = Date.now(); await DB.put('wishes', w); }
  });
}
function openWishlist() {
  let showDone = false;
  const el = openLayer(`
    ${lhead('먹고 싶은 목록', `<button class="act" id="wAdd">+ 추가</button>`)}
    <div class="chips" id="wTab"><button class="chip on" data-v="0">먹고 싶은</button><button class="chip" data-v="1">먹어봤어요</button></div>
    <div class="list" id="wList"></div>`, { onClose: render });
  const draw = () => {
    const items = state.wishes.filter(w => !!w.done === showDone).sort((a, b) => (b.doneAt || b.createdAt) - (a.doneAt || a.createdAt));
    $('#wList', el).innerHTML = items.length ? items.map(w => {
      const c = CAT[w.category] || CAT.etc;
      const tried = sameMenu(w.name);
      const avg = tried.length ? tried.reduce((s, e) => s + e.rating, 0) / tried.length : null;
      return `<div class="card wish ${w.done ? 'done' : ''}" data-w="${w.id}">
        <button class="chk" data-act="toggle">${w.done ? '✓' : ''}</button>
        <div style="flex:1;min-width:0" data-act="edit"><div class="nm">${c.emoji} ${esc(w.name)}</div>
          <div class="small muted">${esc([c.label, w.place, w.memo].filter(Boolean).join(' · '))}${avg != null ? ` · 내 평균 ★${avg.toFixed(1)}` : ''}</div></div>
        ${w.done ? '' : `<button class="pill-btn" data-act="eat">먹었어요</button>`}
      </div>`;
    }).join('') : `<div class="empty"><div class="big">${showDone ? '✅' : '📝'}</div>${showDone ? '아직 먹어본 게 없어요.' : '먹어보고 싶은 음식을 적어 두세요.<br>편의점 신상, 가보고 싶은 맛집, 해보고 싶은 요리 무엇이든!'}</div>`;
  };
  draw();
  $('#wTab', el).addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    showDone = b.dataset.v === '1'; $$('#wTab .chip', el).forEach(x => x.classList.toggle('on', x === b)); draw();
  });
  $('#wList', el).addEventListener('click', async e => {
    const card = e.target.closest('[data-w]'); if (!card) return;
    const w = state.wishes.find(x => x.id === card.dataset.w);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'toggle') { w.done = !w.done; w.doneAt = w.done ? Date.now() : null; await DB.put('wishes', w); draw(); }
    else if (act === 'eat') { eatWish(w); }
    else if (act === 'edit') { wishSheet(w, draw); }
  });
  $('#wAdd', el).onclick = () => wishSheet(null, draw);
}
function wishSheet(w, after) {
  const v = w ? { ...w } : { name: '', category: 'restaurant', place: '', memo: '' };
  const el = openLayer(`
    <h3 style="margin:4px 0 12px">${w ? '수정' : '먹고 싶은 음식 추가'}</h3>
    <div class="form" style="padding:0">
      <input class="inp" id="wsName" placeholder="예: 두바이 쫀득쿠키, OO 마라탕" value="${esc(v.name)}">
      <div class="seg" id="wsCat">${CATS.map(c => `<button data-v="${c.id}" class="${v.category === c.id ? 'on' : ''}">${c.emoji} ${c.label}</button>`).join('')}</div>
      <input class="inp" id="wsPlace" placeholder="어디서? (선택)" value="${esc(v.place)}">
      <input class="inp" id="wsMemo" placeholder="메모 (선택)" value="${esc(v.memo)}">
      <div class="btns">${w ? `<button class="btn danger" id="wsDel">삭제</button>` : ''}<button class="btn primary" id="wsSave">저장</button></div>
    </div>`, { sheet: true });
  $('#wsCat', el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    v.category = b.dataset.v; $$('#wsCat button', el).forEach(x => x.classList.toggle('on', x === b));
  });
  $('#wsSave', el).onclick = async () => {
    v.name = $('#wsName', el).value.trim(); v.place = $('#wsPlace', el).value.trim(); v.memo = $('#wsMemo', el).value.trim();
    if (!v.name) return toast('이름을 적어 주세요');
    const item = { ...v, id: v.id || uid(), createdAt: v.createdAt || Date.now(), done: v.done || false };
    await DB.put('wishes', item);
    const i = state.wishes.findIndex(x => x.id === item.id);
    if (i >= 0) state.wishes[i] = item; else state.wishes.push(item);
    closeLayer(); after && after();
  };
  if (w) $('#wsDel', el).onclick = async () => {
    await DB.del('wishes', w.id); state.wishes = state.wishes.filter(x => x.id !== w.id); closeLayer(); after && after();
  };
}

/* ================= 백업 / 복원 ================= */
async function exportBackup() {
  toast('백업 파일 만드는 중…');
  const photos = await DB.all('photos');
  const data = {
    app: 'nyambyeol', version: 1, exportedAt: new Date().toISOString(),
    entries: state.entries, wishes: state.wishes,
    photos: await Promise.all(photos.map(async p => ({ id: p.id, full: await blobToDataURL(p.full), thumb: await blobToDataURL(p.thumb) })))
  };
  const json = JSON.stringify(data);
  const name = `nyambyeol-backup-${todayStr().replace(/-/g, '')}.json`;
  const FS = plugin('Filesystem'), SH = plugin('Share');
  if (FS && SH) {
    try {
      const r = await FS.writeFile({ path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
      await SH.share({ title: '냠별 백업', text: '냠별 백업 파일', files: [r.uri], dialogTitle: '백업 파일 저장할 곳 선택' });
    } catch (e) { if (!String(e && e.message).match(/cancel/i)) toast('백업을 저장하지 못했어요'); }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { return toast('백업 파일을 읽지 못했어요'); }
  if (!data || data.app !== 'nyambyeol' || !Array.isArray(data.entries)) return toast('냠별 백업 파일이 아니에요');
  const replace = await confirmBox(`기록 ${data.entries.length}개, 먹고 싶은 음식 ${(data.wishes || []).length}개가 있어요.\n\n'덮어쓰기'를 누르면 지금 데이터를 지우고 백업으로 바꿔요.\n'취소'를 누르면 다음 단계에서 합치기를 고를 수 있어요.`, '덮어쓰기', true);
  if (!replace && !(await confirmBox('지금 데이터에 백업을 합칠까요?\n(같은 기록은 백업 쪽으로 바뀌어요)', '합치기'))) return;
  toast('복원하는 중…');
  if (replace) { await DB.clear('entries'); await DB.clear('wishes'); await DB.clear('photos'); }
  for (const p of data.photos || []) {
    await DB.put('photos', { id: p.id, full: await dataURLToBlob(p.full), thumb: await dataURLToBlob(p.thumb) });
  }
  await DB.putMany('entries', data.entries);
  await DB.putMany('wishes', data.wishes || []);
  urlCache.clear();
  state.entries = await DB.all('entries');
  state.wishes = await DB.all('wishes');
  toast('복원했어요!');
  render();
}
