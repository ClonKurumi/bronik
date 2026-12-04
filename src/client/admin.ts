// Панель хостес: зал «сейчас», брони на сегодня, посадка гостей.
import type {
  Booking, BookingsResponse, BookingStatus, Restaurant, RestaurantsResponse, TablesResponse, TableStatus,
} from '../shared/types.js';
import {
  $, STATE_LABEL, api, escapeHtml, formatDate, getSeatingStats, guestsShort, minGuests, onLiveUpdate, pad, parseSeatedMs, priceText, renderHall, seatsText, tableName,
  toast, todayStr,
} from './hall.js';
import { applyI18n, dayMonth, t as tr, tl, tn } from './i18n.js';

applyI18n();

type Tab = 'all' | 'booked' | 'seated' | 'closed';

const STATUS: Record<BookingStatus, string> = {
  booked: tr('status.booked'), seated: tr('status.seated'), done: tr('status.done'), cancelled: tr('status.cancelled'),
};
const TABS: [Tab, string][] = [
  ['all', tr('tab.all')],
  ['booked', tr('tab.booked')],
  ['seated', tr('tab.seated')],
  ['closed', tr('tab.closed')],
];
let current!: Restaurant; // задаётся в init
let states: TableStatus[] = [];
let todayBookings: Booking[] = [];
let bookings: Booking[] = [];
let selectedId: string | null = null;
let selectedBookingId: string | null = null;
let tab: Tab = 'all';
let histDate: string = todayStr();
let liveTimerInterval: ReturnType<typeof setInterval> | null = null;

function shiftDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return todayStr(d);
}

$('logout').onclick = async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  location.href = '/login';
};

function tick(): void {
  const d = new Date();
  const weekday = tl('weekdays')[(d.getDay() + 6) % 7];
  $('clock').innerHTML = `${pad(d.getHours())}:${pad(d.getMinutes())}` +
    `<small>${weekday}, ${dayMonth(d.getDate(), d.getMonth())}</small>`;
}

async function load(): Promise<void> {
  const today = todayStr();
  const [t, bToday, bHist] = await Promise.all([
    api<TablesResponse>(`/api/tables?restaurant=${current.id}`), // без даты — значит «сейчас»
    api<BookingsResponse>(`/api/bookings?restaurant=${current.id}&date=${today}`),
    histDate === today
      ? Promise.resolve(null)
      : api<BookingsResponse>(`/api/bookings?restaurant=${current.id}&date=${histDate}`),
  ]);
  states = t.tables;
  todayBookings = bToday.bookings;
  bookings = bHist ? bHist.bookings : todayBookings;
  draw();
}

function draw(): void {
  $('title').textContent = current.name;
  renderHall($('hall'), current, {
    states,
    selected: selectedId,
    tipExtra: (_t, s) => {
      const b = todayBookings.find((x) => x.id === s.bookingId);
      if (s.state === 'seated') {
        const ms = parseSeatedMs((b && b.seatedAt) || s.seatedAt, b ? b.date : undefined, b ? b.time : undefined);
        const stats = ms ? getSeatingStats(ms) : null;
        const timeInfo = stats ? tr('admin.tipSeated', { time: stats.seatedTimeStr, elapsed: stats.elapsedFormatted }) : '';
        const guestInfo = b ? `${escapeHtml(b.name)} · ${guestsShort(b.guests)}` : '';
        return [guestInfo, timeInfo].filter(Boolean).join('<br>');
      }
      return b ? `${escapeHtml(b.name)} · ${guestsShort(b.guests)}` : '';
    },
    onSelect: (t) => { selectedId = t.id; selectedBookingId = null; draw(); },
  });
  const c = { free: 0, booked: 0, seated: 0 };
  states.forEach((s) => c[s.state]++);
  const n = states.length || 1;
  const pct = (x: number) => (x / n) * 100 + '%';
  $('stFree').textContent = String(c.free);
  $('stBooked').textContent = String(c.booked);
  $('stSeated').textContent = String(c.seated);
  $('stLoad').textContent = Math.round(((c.booked + c.seated) / n) * 100) + '%';
  $('bFree').style.width = pct(c.free);
  $('bBooked').style.width = pct(c.booked);
  $('bSeated').style.width = pct(c.seated);
  $('bLoadS').style.width = pct(c.seated);
  $('bLoadB').style.width = pct(c.booked);
  renderPanel();
  renderList();
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
}

function renderPanel(): void {
  if (liveTimerInterval) {
    clearInterval(liveTimerInterval);
    liveTimerInterval = null;
  }

  const p = $('panel');
  const t = current.tables.find((x) => x.id === selectedId);
  const s = t && states.find((x) => x.id === t.id);
  if (!t || !s) {
    p.innerHTML = `<h3>${tr('admin.noTable')}</h3>
      <p class="muted" style="margin:6px 0 0;font-size:14px">${tr('admin.noTableText')}</p>`;
    return;
  }
  const pickedBooking = selectedBookingId ? bookings.find((x) => x.id === selectedBookingId) : undefined;
  const b = pickedBooking || todayBookings.find((x) => x.id === s.bookingId);
  const effectiveState: TableStatus['state'] = pickedBooking && (pickedBooking.status === 'booked' || pickedBooking.status === 'seated')
    ? pickedBooking.status
    : s.state;
  const pStr = priceText(t);
  let html = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <h3>${escapeHtml(tableName(t))}</h3>
      <span class="st-badge ${effectiveState}">${STATE_LABEL[effectiveState]}</span>
    </div>
    <div class="muted" style="font-size:14px;margin-top:2px">${escapeHtml(t.zone)} · ${seatsText(t)}${pStr ? ` · <b style="color:var(--ink)">${escapeHtml(pStr)}</b>` : ''}</div>`;

  // Карточка гостя
  if (b) {
    html += `<div class="guest">
      <div class="av">${escapeHtml(initials(b.name))}</div>
      <div><b>${escapeHtml(b.name)}</b>
      <small>${formatDate(b.date)} · ${b.time} · ${guestsShort(b.guests)}${b.phone ? ' · ' + escapeHtml(b.phone) : ''}</small></div></div>`;
  } else {
    html += '<div style="height:14px"></div>';
  }

  // Если гости сидят — выводим таймер посадки с отсчётом времени
  if (effectiveState === 'seated') {
    const seatedIso = (b && b.seatedAt) || s.seatedAt || (b && b.createdAt);
    const seatedMs = parseSeatedMs(seatedIso, b ? b.date : undefined, b ? b.time : undefined) || Date.now();
    const stats = getSeatingStats(seatedMs);

    html += `
      <div class="seated-timer-card">
        <div class="st-timer-head">
          <div class="st-timer-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
          </div>
          <div>
            <div class="st-timer-title">${tr('admin.timer')}</div>
            <div class="st-timer-seated-at">${tr('admin.seatedAt')} <b>${stats.seatedTimeStr}</b></div>
          </div>
        </div>

        <div class="st-timer-body">
          <span class="st-timer-val ${stats.isOverLimit ? 'danger' : stats.isWarning ? 'warn' : ''}" id="liveTimerVal">${stats.timerDigits}</span>
          <span class="st-timer-label">${tr('admin.atTable')}</span>
        </div>

        <div class="st-progress">
          <div class="st-progress-bar">
            <div class="st-progress-fill ${stats.isOverLimit ? 'danger' : stats.isWarning ? 'warn' : ''}" id="liveProgressFill" style="width: ${stats.progressPct}%"></div>
          </div>
          <div class="st-progress-info">
            <span>${tr('admin.limit')}</span>
            <b id="liveRemaining" class="${stats.isOverLimit ? 'text-danger' : stats.isWarning ? 'text-warn' : ''}">${stats.remainingText}</b>
          </div>
        </div>
      </div>`;

    // Запускаем тикающий таймер каждую секунду
    liveTimerInterval = setInterval(() => {
      const curStats = getSeatingStats(seatedMs);
      const valEl = document.getElementById('liveTimerVal');
      const barEl = document.getElementById('liveProgressFill');
      const remEl = document.getElementById('liveRemaining');
      if (valEl) {
        valEl.textContent = curStats.timerDigits;
        valEl.className = `st-timer-val ${curStats.isOverLimit ? 'danger' : curStats.isWarning ? 'warn' : ''}`;
      }
      if (barEl) {
        barEl.style.width = `${curStats.progressPct}%`;
        barEl.className = `st-progress-fill ${curStats.isOverLimit ? 'danger' : curStats.isWarning ? 'warn' : ''}`;
      }
      if (remEl) {
        remEl.textContent = curStats.remainingText;
        remEl.className = curStats.isOverLimit ? 'text-danger' : curStats.isWarning ? 'text-warn' : '';
      }
    }, 1000);
  }

  html += '<div class="actions">';
  if (effectiveState === 'free') {
    html += `
      <div class="actions-row">
        <div class="stepper" style="flex:0 0 auto">
          <button type="button" id="wMinus">−</button><output id="wCount" style="min-width:64px"></output><button type="button" id="wPlus">+</button>
        </div>
        <button class="btn blue" id="walkin">${tr('admin.seat')}</button>
      </div>`;
  } else if (b && effectiveState === 'booked') {
    html += `<button class="btn blue" data-act="seated" data-id="${b.id}">${tr('admin.arrived')}</button>
             <button class="btn soft-red" data-act="cancelled" data-id="${b.id}">${tr('admin.cancel')}</button>`;
  } else if (b) {
    html += `<button class="btn" data-act="done" data-id="${b.id}">${tr('admin.free')}</button>`;
  }
  html += '</div><p class="error" id="err" style="margin-top:10px"></p>';
  p.innerHTML = html;

  if (effectiveState === 'free') {
    let w = Math.max(minGuests(t), Math.min(2, t.seats));
    const upd = () => {
      $('wCount').textContent = tn('n.guestsShort', w);
      $<HTMLButtonElement>('wMinus').disabled = w <= minGuests(t);
      $<HTMLButtonElement>('wPlus').disabled = w >= t.seats;
    };
    upd();
    $('wMinus').onclick = () => { w--; upd(); };
    $('wPlus').onclick = () => { w++; upd(); };
    $('walkin').onclick = () => run(() => api('/api/walkin', {
      method: 'POST', body: { restaurantId: current.id, tableId: t.id, guests: w },
    }), tr('toast.seatedWalkin'));
  }
  p.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(bindAction);
}

/** Название места по id; для броней на удалённые столы — «Стол {id}». */
function placeName(id: string): string {
  const t = current.tables.find((x) => x.id === id);
  return t ? tableName(t) : tr('table', { id });
}

function inTab(b: Booking, k: Tab): boolean {
  if (k === 'all') return true;
  if (k === 'closed') return b.status === 'done' || b.status === 'cancelled';
  return b.status === k;
}

function renderHistoryControls(): void {
  const titleEl = $('bookingsTitle');
  const today = todayStr();
  const yest = shiftDate(-1);
  const tom = shiftDate(1);
  if (histDate === 'all') titleEl.textContent = 'История броней';
  else if (histDate === today) titleEl.textContent = tr('admin.today');
  else titleEl.textContent = `Брони · ${formatDate(histDate)}`;

  const dateInput = $<HTMLInputElement>('histDate');
  dateInput.value = histDate === 'all' ? '' : histDate;

  const activeKey = histDate === 'all' ? 'all'
    : histDate === today ? 'today'
    : histDate === yest ? 'yesterday'
    : histDate === tom ? 'tomorrow'
    : '';
  $('histPills').querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.hist === activeKey);
  });
}

function renderList(): void {
  renderHistoryControls();
  $('tabs').innerHTML = TABS.map(([k, label]) =>
    `<button class="${k === tab ? 'active' : ''}" data-tab="${k}">${label}<em>${bookings.filter((b) => inTab(b, k)).length}</em></button>`).join('');
  $('tabs').querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
    btn.onclick = () => { tab = btn.dataset.tab as Tab; renderList(); };
  });

  const list = bookings.filter((b) => inTab(b, tab));
  const ul = $('list');
  if (!list.length) { ul.innerHTML = `<li class="empty">${tr('admin.empty')}</li>`; return; }
  const showDate = histDate === 'all';
  ul.innerHTML = list.map((b) => {
    let seatedBadge = '';
    if (b.status === 'seated') {
      const ms = parseSeatedMs(b.seatedAt, b.date, b.time);
      if (ms) {
        const stats = getSeatingStats(ms);
        seatedBadge = `<div class="seated-chip">${tr('admin.chipSeated', { time: stats.seatedTimeStr, elapsed: stats.elapsedFormatted })}</div>`;
      }
    }
    const datePrefix = showDate ? `${escapeHtml(formatDate(b.date))} · ` : '';
    const phonePart = b.phone ? ` · ${escapeHtml(b.phone)}` : '';
    const rowBtns = b.status === 'booked'
      ? `<div class="blist-actions">
           <button type="button" class="mini-btn blue" data-act="seated" data-id="${b.id}">${tr('admin.seat')}</button>
           <button type="button" class="mini-btn soft-red" data-act="cancelled" data-id="${b.id}">${tr('admin.cancel')}</button>
         </div>`
      : b.status === 'seated'
      ? `<div class="blist-actions">
           <button type="button" class="mini-btn" data-act="done" data-id="${b.id}">${tr('admin.free')}</button>
         </div>`
      : '';
    return `
    <li data-table="${b.tableId}" data-bid="${b.id}">
      <span class="time">${b.time}</span>
      <span class="who">
        <b>${escapeHtml(b.name)}</b>
        <small>${datePrefix}${escapeHtml(placeName(b.tableId))} · ${guestsShort(b.guests)}${phonePart}</small>
        ${seatedBadge}
        ${rowBtns}
      </span>
      <span class="st-badge ${b.status}">${STATUS[b.status]}</span>
    </li>`;
  }).join('');
  ul.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(bindAction);
  ul.querySelectorAll<HTMLElement>('li[data-table]').forEach((li) => {
    li.onclick = () => {
      selectedId = li.dataset.table ?? null;
      selectedBookingId = li.dataset.bid ?? null;
      draw();
    };
  });
}

const ACT_MSG: Record<string, string> = { seated: tr('toast.seated'), done: tr('toast.done'), cancelled: tr('toast.cancelled') };
function bindAction(btn: HTMLButtonElement): void {
  const act = btn.dataset.act ?? '';
  btn.onclick = (e) => {
    e.stopPropagation();
    run(
      () => api(`/api/bookings/${btn.dataset.id}`, { method: 'PATCH', body: { status: act } }),
      ACT_MSG[act]
    );
  };
}

async function run(fn: () => Promise<unknown>, msg: string): Promise<void> {
  try {
    await fn();
    toast(msg);
    await load();
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    const err = document.getElementById('err');
    if (err) err.textContent = text;
    else toast(text);
  }
}

async function init(): Promise<void> {
  const data = await api<RestaurantsResponse>('/api/restaurants');
  current = data.restaurants[0];

  const dateInput = $<HTMLInputElement>('histDate');
  dateInput.onchange = () => {
    histDate = dateInput.value || todayStr();
    load();
  };
  $('histPills').querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.hist;
      if (k === 'yesterday') histDate = shiftDate(-1);
      else if (k === 'today') histDate = todayStr();
      else if (k === 'tomorrow') histDate = shiftDate(1);
      else if (k === 'all') histDate = 'all';
      load();
    };
  });

  tick();
  await load();
  onLiveUpdate((msg) => { if (msg.restaurantId === current.id) load(); });
  // раз в минуту обновляем часы и статусы (брони наступают по времени)
  setInterval(() => { tick(); load(); }, 60000);
}
init();
