// Страница гостя: выбор заведения, времени и стола, оформление брони.
import type {
  Booking, BookingResponse, Config, Restaurant, RestaurantsResponse, Table, TablesResponse, TableStatus,
} from '../shared/types.js';
import {
  $, api, escapeHtml, formatDate, guestsShort, guestsText, minGuests, onLiveUpdate, pad, priceText, renderHall, tableName, todayStr,
} from './hall.js';
import { applyI18n, dayMonth, t as tr, tl, tn } from './i18n.js';

applyI18n();

let config: Config = { bookingHours: 2, openHour: 10, closeHour: 23 };
let current!: Restaurant;       // заведение (задаётся в init)
let date = todayStr();
let time: string | null = null;
let hour = 19;
let minute = 0;
let guests = 2;
let tableStates: TableStatus[] = []; // статусы столов на выбранное время
let selectedId: string | null = null;
let lastBooking: { b: Booking; t: Table; r: Restaurant } | null = null; // экран подтверждения

// Месяц, открытый в календаре
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth(); // 0-11
let calOpen = false;

const MONTH_TITLES = tl('months.nom');

// ---------- дата и слоты времени ----------
function formatFullDate(dStr: string): string {
  const [y, m, d] = dStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const tail = dayMonth(d, m - 1);
  if (dStr === todayStr()) return `${tr('date.today')}, ${tail}`;
  const tm = new Date(); tm.setDate(tm.getDate() + 1);
  if (dStr === todayStr(tm)) return `${tr('date.tomorrow')}, ${tail}`;
  const weekday = tl('weekdays')[(dt.getDay() + 6) % 7];
  const cap = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${cap}, ${tail}`;
}

function minAllowedMinutes(dStr = date): number {
  const openMin = config.openHour * 60;
  if (dStr !== todayStr()) return openMin;
  const now = new Date();
  return Math.max(openMin, now.getHours() * 60 + now.getMinutes());
}

function maxAllowedMinutes(): number {
  return (config.closeHour - config.bookingHours) * 60 + 59;
}

function clampTimeToBounds(h: number, m: number, dStr = date): { h: number; m: number } {
  const minMin = minAllowedMinutes(dStr);
  const maxMin = maxAllowedMinutes();
  let total = Math.max(config.openHour, Math.min(config.closeHour - config.bookingHours, h)) * 60 +
    Math.max(0, Math.min(59, m));
  if (minMin <= maxMin) {
    total = Math.max(minMin, Math.min(maxMin, total));
  }
  return { h: Math.floor(total / 60), m: total % 60 };
}

// ---------- данные ----------
async function load(): Promise<void> {
  if (!time) { tableStates = []; drawHall(); return; }
  const res = await api<TablesResponse>(`/api/tables?restaurant=${current.id}&date=${date}&time=${time}`);
  tableStates = res.tables;
  drawHall();
}

// ---------- схема зала ----------
function drawHall(): void {
  // Для гостя занятые и забронированные столы показываются одинаково (красным)
  const st = tableStates.map((s) => (s.state === 'seated' ? { ...s, state: 'booked' as const, seatedAt: null } : s));
  renderHall($('hall'), current, {
    states: st,
    selected: selectedId,
    isDisabled: () => false,
    isLocked: () => false,
    tipExtra: (_t, s) =>
      s.state === 'free'
        ? tr('tip.pick')
        : tr('tip.busy'),
    onSelect: (t) => {
      selectedId = t.id;
      guests = Math.max(minGuests(t), Math.min(guests, t.seats));
      lastBooking = null;
      drawHall();
      renderPanel();
      if (window.innerWidth < 960) $('panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  });

  const c = { free: 0, booked: 0, seated: 0 };
  st.forEach((s) => c[s.state]++);
  const total = st.length || 1;
  $('hallTitle').textContent = current.cuisine
    ? `${current.name} · ${current.cuisine.toLowerCase()}`
    : current.name;
  $('hallSub').textContent = time
    ? tr('hall.sub', { date: formatDate(date), time, hours: tn('n.hours', config.bookingHours) })
    : tr('hall.noTime');
  $('hallHint').textContent = time ? tr('hall.freeOf', { free: c.free, total: st.length }) : tr('hall.otherDate');
  $('mSeated').style.width = (c.seated / total) * 100 + '%';
  $('mBooked').style.width = (c.booked / total) * 100 + '%';

  $('hsTables').textContent = String(current.tables.length);
  $('hsFree').textContent = time ? String(c.free) : '—';
}

// ---------- проверка доступности выбранного столика ----------
function checkAvailability(): void {
  const t = current.tables.find((x) => x.id === selectedId);
  if (!t) return;
  const curState = tableStates.find((s) => s.id === t.id);
  const isFree = curState ? curState.state === 'free' : true;
  const alertEl = document.getElementById('pAlert');
  const btn = document.querySelector<HTMLButtonElement>('#bookForm button[type=submit]');

  // Проверка, не прошло ли время на сегодня
  let isPast = false;
  if (date === todayStr()) {
    const now = new Date();
    const curMinutes = now.getHours() * 60 + now.getMinutes();
    if (hour * 60 + minute + 10 < curMinutes) {
      isPast = true;
    }
  }

  if (alertEl) {
    if (isPast) {
      alertEl.textContent = tr('alert.past', { time: time ?? '' });
      alertEl.style.display = 'block';
    } else if (!isFree) {
      alertEl.textContent = tr('alert.busy', { time: time ?? '' });
      alertEl.style.display = 'block';
    } else {
      alertEl.style.display = 'none';
    }
  }

  if (btn) {
    const disabled = !isFree || !time || isPast;
    btn.disabled = disabled;
    btn.textContent = isPast
      ? tr('btn.past')
      : !isFree
      ? tr('btn.busy')
      : tr('btn.book');
  }
}

// ---------- календарь на месяц ----------
function renderCalendar(): void {
  const titleEl = document.getElementById('calMonthTitle');
  const gridEl = document.getElementById('calDaysGrid');
  const prevBtn = document.getElementById('calPrev') as HTMLButtonElement | null;
  if (!titleEl || !gridEl) return;

  titleEl.textContent = `${MONTH_TITLES[calMonth]} ${calYear}`;

  const now = new Date();
  const isCurrentMonth = calYear === now.getFullYear() && calMonth === now.getMonth();
  if (prevBtn) prevBtn.disabled = isCurrentMonth;

  gridEl.innerHTML = '';

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const startOffset = (firstDay + 6) % 7; // Понедельник = 0

  for (let i = 0; i < startOffset; i++) {
    const empty = document.createElement('span');
    empty.className = 'cal-empty';
    gridEl.appendChild(empty);
  }

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const today = todayStr();

  for (let day = 1; day <= daysInMonth; day++) {
    const dStr = `${calYear}-${pad(calMonth + 1)}-${pad(day)}`;
    const isPast = dStr < today;
    const isToday = dStr === today;
    const isSelected = dStr === date;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-day' +
      (isToday ? ' today' : '') +
      (isSelected ? ' selected' : '');
    btn.textContent = String(day);
    btn.disabled = isPast || (isToday && minAllowedMinutes(today) > maxAllowedMinutes());

    btn.onclick = async () => {
      date = dStr;
      const clamped = clampTimeToBounds(hour, minute, date);
      hour = clamped.h;
      minute = clamped.m;
      time = `${pad(hour)}:${pad(minute)}`;
      setCalOpen(false);
      updateDateDisplay();
      syncAlarmInputs();
      await load();
      checkAvailability();
    };
    gridEl.appendChild(btn);
  }
}

function setCalOpen(open: boolean): void {
  calOpen = open;
  const drop = document.getElementById('calDropdown');
  const trig = document.getElementById('dateTrigger');
  if (drop) drop.style.display = open ? 'grid' : 'none';
  if (trig) trig.classList.toggle('open', open);
  if (open) renderCalendar();
}

function syncAlarmInputs(): void {
  const hrInput = document.getElementById('hrInput') as HTMLInputElement | null;
  const minInput = document.getElementById('minInput') as HTMLInputElement | null;
  if (hrInput) hrInput.value = pad(hour);
  if (minInput) minInput.value = pad(minute);

  const minMin = minAllowedMinutes();
  const maxMin = maxAllowedMinutes();
  const curMin = hour * 60 + minute;

  const hrDown = document.getElementById('hrDown') as HTMLButtonElement | null;
  const hrUp = document.getElementById('hrUp') as HTMLButtonElement | null;
  const minDown = document.getElementById('minDown') as HTMLButtonElement | null;
  const minUp = document.getElementById('minUp') as HTMLButtonElement | null;
  if (hrDown) hrDown.disabled = hour <= Math.floor(minMin / 60);
  if (hrUp) hrUp.disabled = hour >= config.closeHour - config.bookingHours;
  if (minDown) minDown.disabled = curMin <= minMin;
  if (minUp) minUp.disabled = curMin >= maxMin;

  let visibleQuick = 0;
  document.querySelectorAll<HTMLButtonElement>('.qtime-btn').forEach((btn) => {
    const bh = Number(btn.dataset.h);
    const bm = Number(btn.dataset.m);
    const bTotal = bh * 60 + bm;
    const hide = bTotal < minMin || bTotal > maxMin;
    btn.style.display = hide ? 'none' : '';
    btn.disabled = hide;
    btn.classList.toggle('active', bh === hour && bm === minute);
    if (!hide) visibleQuick++;
  });
  const qWrap = document.querySelector<HTMLElement>('.alarm-quick');
  if (qWrap) qWrap.style.display = visibleQuick ? 'flex' : 'none';

  const hint = document.querySelector('.time-range-hint');
  if (hint) {
    const maxH = config.closeHour - config.bookingHours;
    const fromStr = date === todayStr() && minMin > config.openHour * 60
      ? `${pad(Math.min(maxH, Math.floor(minMin / 60)))}:${pad(minMin > maxMin ? 0 : minMin % 60)}`
      : `${pad(config.openHour)}:00`;
    hint.textContent = tr('pick.range', { from: fromStr, to: `${pad(maxH)}:00` });
  }
}

function updateDateDisplay(): void {
  const trigText = document.getElementById('dateTriggerText');
  if (trigText) trigText.textContent = formatFullDate(date);

  const qT = document.getElementById('qToday') as HTMLButtonElement | null;
  const qTm = document.getElementById('qTomorrow');
  const tm = new Date(); tm.setDate(tm.getDate() + 1);
  if (qT) {
    qT.classList.toggle('active', date === todayStr());
    qT.disabled = minAllowedMinutes(todayStr()) > maxAllowedMinutes();
  }
  if (qTm) qTm.classList.toggle('active', date === todayStr(tm));
}

// ---------- боковая панель ----------
function renderPanel(): void {
  const p = $('panel');
  const t = current.tables.find((x) => x.id === selectedId);
  if (!t && lastBooking) return renderTicket(lastBooking);
  if (!t) {
    p.innerHTML = `
      <div class="empty-state">
        <svg class="empty-ill" viewBox="0 0 120 90" fill="none">
          <rect x="20" y="10" width="80" height="70" rx="14" fill="var(--surface-2)" stroke="var(--line)"/>
          <circle cx="60" cy="45" r="16" fill="var(--gold)"/>
          <rect x="52" y="17" width="16" height="9" rx="4" fill="var(--chair)" stroke="var(--line-2)"/>
          <rect x="52" y="64" width="16" height="9" rx="4" fill="var(--chair)" stroke="var(--line-2)"/>
          <rect x="27" y="40" width="9" height="16" rx="4" fill="var(--chair)" stroke="var(--line-2)"/>
          <rect x="84" y="40" width="9" height="16" rx="4" fill="var(--chair)" stroke="var(--line-2)"/>
          <path d="M74 56l10 22 4-8 8-3z" fill="var(--ink)" stroke="var(--surface)" stroke-width="2" stroke-linejoin="round"/>
        </svg>
        <h3>${tr('empty.title')}</h3>
        <p>${tr('empty.text')}</p>
        <ul class="howto">
          <li><i style="background:var(--free-2)"></i>${tr('legend.free')}</li>
          <li><i style="background:var(--booked)"></i>${tr('legend.booked')}</li>
        </ul>
      </div>`;
    return;
  }

  // Пирс и помещение бронируются только по телефону — показываем номера администраторов
  if (t.negotiable) {
    p.innerHTML = `
      <div class="sel-head">
        <div class="sel-badge">${t.id}</div>
        <div>
          <h3>${escapeHtml(tableName(t))}</h3>
          <div class="muted" style="font-size:14px">${escapeHtml(t.zone)} · ${guestsText(t)}</div>
        </div>
      </div>
      ${contactsHtml()}
      <button class="link-btn" type="button" id="cancelSel" style="margin-top:14px">${tr('form.other')}</button>`;
    $('cancelSel').onclick = () => {
      selectedId = null;
      drawHall();
      renderPanel();
    };
    return;
  }

  // Привязываем месяц календаря к текущей дате
  const clampedOnOpen = clampTimeToBounds(hour, minute, date);
  hour = clampedOnOpen.h;
  minute = clampedOnOpen.m;
  time = `${pad(hour)}:${pad(minute)}`;
  const [dYear, dMonth] = date.split('-').map(Number);
  calYear = dYear;
  calMonth = dMonth - 1;
  calOpen = false;

  const pStr = priceText(t);
  p.innerHTML = `
    <div class="sel-head">
      <div class="sel-badge">${t.id}</div>
      <div>
        <h3>${escapeHtml(tableName(t))}</h3>
        <div class="muted" style="font-size:14px">${escapeHtml(t.zone)} · ${guestsText(t)}${pStr ? ` · <b style="color:var(--ink)">${escapeHtml(pStr)}</b>` : ''}</div>
      </div>
    </div>

    <div class="picker-block">
      <!-- Дата и календарь -->
      <div class="picker-group">
        <div class="group-head">
          <span class="lbl">${tr('pick.date')}</span>
          <div class="quick-dates">
            <button type="button" class="quick-btn" id="qToday">${tr('date.today')}</button>
            <button type="button" class="quick-btn" id="qTomorrow">${tr('date.tomorrow')}</button>
          </div>
        </div>

        <button type="button" class="date-trigger" id="dateTrigger" aria-label="${tr('pick.openCal')}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span id="dateTriggerText">${escapeHtml(formatFullDate(date))}</span>
          <svg class="chevron" id="dateChevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
        </button>

        <div class="cal-dropdown" id="calDropdown" style="display:none">
          <div class="cal-head">
            <button type="button" class="cal-nav" id="calPrev" aria-label="${tr('pick.prevMonth')}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 18l-6-6 6-6"/></svg>
            </button>
            <b class="cal-month-title" id="calMonthTitle"></b>
            <button type="button" class="cal-nav" id="calNext" aria-label="${tr('pick.nextMonth')}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>
            </button>
          </div>
          <div class="cal-weekdays">
            ${tl('weekdays.short').map((d) => `<span>${d}</span>`).join('')}
          </div>
          <div class="cal-days" id="calDaysGrid"></div>
        </div>
      </div>

      <!-- Будильник для выбора времени -->
      <div class="picker-group">
        <div class="group-head">
          <span class="lbl">${tr('pick.time')}</span>
          <span class="time-range-hint">${tr('pick.range', { from: `${pad(config.openHour)}:00`, to: `${pad(config.closeHour - config.bookingHours)}:00` })}</span>
        </div>

        <div class="alarm-clock">
          <div class="alarm-unit">
            <button type="button" class="alarm-arr" id="hrUp" aria-label="${tr('pick.hourUp')}">
              <svg viewBox="0 0 24 24"><path d="M18 15l-6-6-6 6"/></svg>
            </button>
            <input type="text" inputmode="numeric" maxlength="2" id="hrInput" class="alarm-val" value="${pad(hour)}" aria-label="${tr('pick.hours')}">
            <button type="button" class="alarm-arr" id="hrDown" aria-label="${tr('pick.hourDown')}">
              <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <span class="alarm-lbl">${tr('pick.hours')}</span>
          </div>

          <div class="alarm-colon">:</div>

          <div class="alarm-unit">
            <button type="button" class="alarm-arr" id="minUp" aria-label="${tr('pick.minUp')}">
              <svg viewBox="0 0 24 24"><path d="M18 15l-6-6-6 6"/></svg>
            </button>
            <input type="text" inputmode="numeric" maxlength="2" id="minInput" class="alarm-val" value="${pad(minute)}" aria-label="${tr('pick.minutes')}">
            <button type="button" class="alarm-arr" id="minDown" aria-label="${tr('pick.minDown')}">
              <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <span class="alarm-lbl">${tr('pick.minutes')}</span>
          </div>

          <div class="alarm-quick">
            <button type="button" class="qtime-btn" data-h="12" data-m="0">12:00</button>
            <button type="button" class="qtime-btn" data-h="14" data-m="0">14:00</button>
            <button type="button" class="qtime-btn" data-h="18" data-m="0">18:00</button>
            <button type="button" class="qtime-btn" data-h="19" data-m="0">19:00</button>
            <button type="button" class="qtime-btn" data-h="20" data-m="0">20:00</button>
          </div>
        </div>
      </div>

      <!-- Гостей -->
      <div class="picker-group">
        <span class="lbl">${tr('pick.guests')}</span>
        <div class="stepper-full">
          <button type="button" id="pMinus" aria-label="${tr('pick.fewer')}">−</button>
          <output id="pGuests"></output>
          <button type="button" id="pPlus" aria-label="${tr('pick.more')}">+</button>
        </div>
      </div>
    </div>

    <div class="panel-alert" id="pAlert" style="display:none"></div>

    <form class="form" id="bookForm" novalidate>
      <label class="field"><span>${tr('form.name')}</span>
        <input class="input" name="name" required maxlength="60" autocomplete="name" placeholder="${tr('form.namePh')}"></label>
      <label class="field"><span>${tr('form.phone')}</span>
        <input class="input" name="phone" type="tel" required autocomplete="tel" placeholder="+7 900 000-00-00"></label>
      <p class="error" id="err"></p>
      <button class="btn block" type="submit">${tr('btn.book')}</button>
      <button class="link-btn" type="button" id="cancelSel">${tr('form.other')}</button>
      <p class="fine">${tr('form.fine')}</p>
    </form>`;

  // Обработчики открытия календаря
  const trigBtn = $('dateTrigger');
  trigBtn.onclick = () => setCalOpen(!calOpen);

  $('calPrev').onclick = () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar();
  };

  $('calNext').onclick = () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
  };

  // Быстрые кнопки дат
  $('qToday').onclick = async () => {
    date = todayStr();
    const clamped = clampTimeToBounds(hour, minute, date);
    hour = clamped.h;
    minute = clamped.m;
    time = `${pad(hour)}:${pad(minute)}`;
    const [y, m] = date.split('-').map(Number);
    calYear = y; calMonth = m - 1;
    setCalOpen(false);
    updateDateDisplay();
    syncAlarmInputs();
    await load();
    checkAvailability();
  };

  $('qTomorrow').onclick = async () => {
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    date = todayStr(tm);
    const [y, m] = date.split('-').map(Number);
    calYear = y; calMonth = m - 1;
    setCalOpen(false);
    updateDateDisplay();
    syncAlarmInputs();
    await load();
    checkAvailability();
  };

  updateDateDisplay();

  // Логика будильника (часы и минуты)
  const hrInput = $<HTMLInputElement>('hrInput');
  const minInput = $<HTMLInputElement>('minInput');
  const qBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.qtime-btn'));

  const commitTime = async (h: number, m: number, syncInputs = true) => {
    const clamped = clampTimeToBounds(h, m, date);
    hour = clamped.h;
    minute = clamped.m;
    time = `${pad(hour)}:${pad(minute)}`;
    if (syncInputs) {
      hrInput.value = pad(hour);
      minInput.value = pad(minute);
    }
    syncAlarmInputs();
    await load();
    checkAvailability();
  };

  syncAlarmInputs();

  // Стрелки часов
  $('hrUp').onclick = () => {
    const next = Math.min(config.closeHour - config.bookingHours, hour + 1);
    commitTime(next, minute);
  };
  $('hrDown').onclick = () => {
    const next = Math.max(config.openHour, hour - 1);
    commitTime(next, minute);
  };

  // Стрелки минут
  $('minUp').onclick = () => {
    let next = Math.floor(minute / 15) * 15 + 15;
    let h = hour;
    if (next >= 60) {
      next = 0;
      h = Math.min(config.closeHour - config.bookingHours, h + 1);
    }
    commitTime(h, next);
  };
  $('minDown').onclick = () => {
    let next = Math.ceil(minute / 15) * 15 - 15;
    let h = hour;
    if (next < 0) {
      next = 45;
      h = Math.max(config.openHour, h - 1);
    }
    commitTime(h, next);
  };

  // Прокрутка колесом мыши
  hrInput.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.deltaY < 0) $('hrUp').click(); else $('hrDown').click();
  }, { passive: false });

  minInput.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.deltaY < 0) $('minUp').click(); else $('minDown').click();
  }, { passive: false });

  // Ввод с клавиатуры в часы
  hrInput.oninput = () => {
    hrInput.value = hrInput.value.replace(/\D/g, '').slice(0, 2);
    if (hrInput.value.length === 2) {
      commitTime(Number(hrInput.value), minute, false);
      minInput.focus();
      minInput.select();
    }
  };
  hrInput.onblur = () => {
    commitTime(Number(hrInput.value || hour), minute, true);
  };
  hrInput.onkeydown = (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); $('hrUp').click(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); $('hrDown').click(); }
    else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      if (e.key === 'ArrowRight') { e.preventDefault(); minInput.focus(); minInput.select(); }
    }
    else if (e.key === 'Enter') { hrInput.blur(); }
  };

  // Ввод с клавиатуры в минуты
  minInput.oninput = () => {
    minInput.value = minInput.value.replace(/\D/g, '').slice(0, 2);
    if (minInput.value.length === 2) {
      commitTime(hour, Number(minInput.value), false);
    }
  };
  minInput.onblur = () => {
    commitTime(hour, Number(minInput.value || minute), true);
  };
  minInput.onkeydown = (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); $('minUp').click(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); $('minDown').click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); hrInput.focus(); hrInput.select(); }
    else if (e.key === 'Enter') { minInput.blur(); }
  };

  // Быстрые кнопки времени
  qBtns.forEach((btn) => {
    btn.onclick = () => {
      commitTime(Number(btn.dataset.h), Number(btn.dataset.m));
    };
  });

  bindGuests(t);

  checkAvailability();

  $('cancelSel').onclick = () => {
    selectedId = null;
    drawHall();
    renderPanel();
  };

  bindForm(t);
}

function contactsHtml(): string {
  const list = current.contacts || [];
  return `<div class="contacts">
    <p>${tr('neg.text')}</p>
    ${list.map((c) => `
      <a class="contact" href="https://wa.me/${escapeHtml(c.phone.replace(/\D/g, ''))}" target="_blank" rel="noopener noreferrer">
        <span class="contact-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></span>
        <span><b>${escapeHtml(c.phone)}</b><small>${escapeHtml(c.name)} · WhatsApp</small></span>
      </a>`).join('')}
  </div>`;
}

function bindGuests(t: Table): void {
  const btnMinus = $<HTMLButtonElement>('pMinus');
  const btnPlus = $<HTMLButtonElement>('pPlus');
  const outGuests = $('pGuests');

  const updateGuests = () => {
    outGuests.textContent = tn('n.guests', guests);
    btnMinus.disabled = guests <= minGuests(t);
    btnPlus.disabled = guests >= t.seats;
  };
  updateGuests();

  btnMinus.onclick = () => {
    if (guests > minGuests(t)) {
      guests--;
      updateGuests();
    }
  };

  btnPlus.onclick = () => {
    if (guests < t.seats) {
      guests++;
      updateGuests();
    }
  };
}

function bindForm(t: Table): void {
  const form = $<HTMLFormElement>('bookForm');
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!time) return;
    const curState = tableStates.find((s) => s.id === t.id);
    if (curState && curState.state !== 'free') return;

    const f = new FormData(form);
    const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    btn.disabled = true;
    btn.textContent = tr('btn.booking');
    $('err').textContent = '';
    try {
      const { booking } = await api<BookingResponse>('/api/bookings', {
        method: 'POST',
        body: {
          restaurantId: current.id, tableId: t.id, date, time, guests,
          name: f.get('name'), phone: f.get('phone'),
        },
      });
      lastBooking = { b: booking, t, r: current };
      selectedId = null;
      await load();
      renderPanel();
    } catch (err) {
      $('err').textContent = err instanceof Error ? err.message : String(err);
      btn.disabled = false;
      btn.textContent = tr('btn.book');
    }
  };
}

function renderTicket({ b, t, r }: { b: Booking; t: Table; r: Restaurant }): void {
  $('panel').innerHTML = `
    <div class="ticket">
      <div class="ticket-top">
        <div class="ok"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></div>
        <h3>${tr('ticket.title')}</h3>
        <p>${escapeHtml(tr('ticket.wait', { name: r.name }))}</p>
      </div>
      <div class="ticket-cut"></div>
      <div class="ticket-body">
        <div><small>${tr('ticket.date')}</small><b>${formatDate(b.date)}</b></div>
        <div><small>${tr('ticket.time')}</small><b>${b.time}</b></div>
        <div><small>${tr('ticket.table')}</small><b>${escapeHtml(tableName(t))}</b></div>
        <div><small>${tr('ticket.guests')}</small><b>${guestsShort(b.guests)}</b></div>
        <div style="grid-column:1/-1"><small>${tr('ticket.name')}</small><b>${escapeHtml(b.name)}</b></div>
        <div class="ticket-code"><small>${tr('ticket.code')}</small><b>${b.id.toUpperCase()}</b></div>
      </div>
    </div>
    <button class="btn ghost block" id="again" style="margin-top:14px">${tr('ticket.again')}</button>`;
  $('again').onclick = () => { lastBooking = null; renderPanel(); };
}

// ---------- старт ----------
async function init(): Promise<void> {
  const data = await api<RestaurantsResponse>('/api/restaurants');
  current = data.restaurants[0];
  config = data.config;
  const q = new URLSearchParams(location.search);
  const qDate = q.get('date') || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(qDate) && qDate >= todayStr()) {
    date = qDate;
  } else if (minAllowedMinutes(todayStr()) > maxAllowedMinutes()) {
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    date = todayStr(tm);
  }

  // Инициализация времени
  const qTime = q.get('time');
  if (qTime && /^\d{2}:\d{2}$/.test(qTime)) {
    hour = Number(qTime.slice(0, 2));
    minute = Number(qTime.slice(3, 5));
  } else {
    // По умолчанию 19:00, либо ближайший будущий час если сегодня уже позже
    const now = new Date();
    if (date === todayStr() && now.getHours() >= 19) {
      hour = Math.min(config.closeHour - config.bookingHours, now.getHours() + 1);
      minute = 0;
    } else {
      hour = 19;
      minute = 0;
    }
  }
  const initClamped = clampTimeToBounds(hour, minute, date);
  hour = initClamped.h;
  minute = initClamped.m;
  time = `${pad(hour)}:${pad(minute)}`;

  await load();
  renderPanel();
  // живое обновление: кто-то забронировал или хостес посадила гостей
  onLiveUpdate(() => load());

  // Закрытие календаря при клике вне него
  document.addEventListener('click', (e) => {
    if (!calOpen) return;
    const drop = document.getElementById('calDropdown');
    const trig = document.getElementById('dateTrigger');
    const target = e.target as Node | null;
    if (drop && trig && target && !drop.contains(target) && !trig.contains(target)) {
      setCalOpen(false);
    }
  });
}
init();
