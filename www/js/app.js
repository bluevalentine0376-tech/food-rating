'use strict';
const state = {
  tab: 'home',
  entries: [],
  wishes: [],
  ui: { q: '', cat: 'all', sort: 'recent', group: false, minRating: 0, again: 'all', tag: null, meal: 'all' },
  cal: { y: new Date().getFullYear(), m: new Date().getMonth(), sel: null },
  statPeriod: 'month',
  reco: { src: 'mine', cat: 'all' }
};

function render() {
  const app = $('#app');
  if (state.tab !== 'map' && mainMap) { mainMap.remove(); mainMap = null; }
  ({ home: renderHome, calendar: renderCalendar, map: renderMap, stats: renderStats, more: renderMore }[state.tab])(app);
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === state.tab));
}

async function boot() {
  try { await DB.open(); }
  catch (e) { $('#app').innerHTML = '<div class="empty">저장소를 열 수 없어요. 앱을 다시 켜 주세요.</div>'; return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  state.entries = await DB.all('entries');
  state.wishes = await DB.all('wishes');
  $('#tabbar').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    if (state.tab === b.dataset.tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    state.tab = b.dataset.tab; window.scrollTo(0, 0); render();
  });
  $('#fab').onclick = () => {
    openForm(null, {});
    // 달력에서 다른 날을 골라 둔 상태면 그 날짜로 기록
    if (state.tab === 'calendar' && state.cal.sel && state.cal.sel !== todayStr()) {
      const d = $('#fDate'); if (d) d.value = state.cal.sel;
    }
  };
  $('#importInput').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importBackup(f); });
  render();
}
document.addEventListener('DOMContentLoaded', boot);
