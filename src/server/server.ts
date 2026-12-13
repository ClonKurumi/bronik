// Bron MVP — сервер бронирования столиков.
// Без внешних зависимостей в рантайме: только встроенные модули Node.js.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { restaurants } from './restaurants.js';
import {
  getBookingById, initLocalStorage, insertBooking, isSupabaseEnabled, listActiveBookings, listBookingsByDate, updateBookingStatus,
} from './db.js';
import { langOf, localizeBooking, localizeRestaurant, msg, WALKIN_NAME, type Lang } from './i18n.js';
import type { Booking, BookingStatus, TableStatus } from '../shared/types.js';

type Req = http.IncomingMessage;
type Res = http.ServerResponse;

// Скомпилированный файл лежит в dist/server, корень проекта — на два уровня выше.
const ROOT = path.resolve(__dirname, '..', '..');
// Настройки (пароль панели и т.п.) можно держать в файле .env в корне проекта.
try {
  process.loadEnvFile(path.join(ROOT, '.env'));
} catch {
  // файла нет — берём только переменные окружения
}
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DEFAULT_DATA_FILE = path.join(ROOT, 'data', 'bookings.json');
const BOOKING_HOURS = 2; // сколько длится одна бронь
const OPEN_HOUR = 10;
const CLOSE_HOUR = 23;

// ---------- время (Asia/Bishkek, UTC+6) ----------
const TZ_OFFSET_MS = 6 * 3600 * 1000;
function toMs(date: string, time: string): number {
  return new Date(`${date}T${time}:00+06:00`).getTime();
}
function pad(n: number): string {
  return String(n).padStart(2, '0');
}
function nowParts(): { date: string; time: string } {
  const d = new Date(Date.now() + TZ_OFFSET_MS);
  return {
    date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}
const newId = (): string => crypto.randomUUID().slice(0, 8);

// Демо-данные при первом запуске: несколько броней и занятых столов на сегодня,
// чтобы на схеме сразу были видны все три цвета.
function seedDemo(): Booking[] {
  const now = nowParts();
  const h = Number(now.time.slice(0, 2));
  const soon = `${pad(Math.min(Math.max(h + 1, OPEN_HOUR), CLOSE_HOUR - BOOKING_HOURS))}:00`;
  const mk = (restaurantId: string, tableId: string, time: string, name: string, guests: number, status: BookingStatus, seatedMinAgo?: number): Booking => {
    const nowMs = Date.now();
    const seatedIso = status === 'seated'
      ? new Date(nowMs - (seatedMinAgo || 35) * 60 * 1000).toISOString()
      : undefined;
    return {
      id: newId(),
      restaurantId, tableId, date: now.date, time, name,
      phone: status === 'seated' && name === 'Гости без брони' ? '' : '+7 900 123-45-67',
      guests, status, createdAt: seatedIso || new Date().toISOString(),
      seatedAt: seatedIso,
    };
  };
  return [
    mk('sakura', 'S3', now.time, 'Анна', 5, 'seated', 25),
    mk('sakura', 'T9', now.time, 'Гости без брони', 8, 'seated', 50),
    mk('sakura', 'K2', now.time, 'Гости без брони', 6, 'seated', 85),
    mk('sakura', 'S1', soon, 'Илья', 4, 'booked'),
    mk('sakura', 'K4', soon, 'Марина', 9, 'booked'),
    mk('sakura', 'B', soon, 'Корпоратив ООО «Ромашка»', 30, 'booked'),
  ];
}

initLocalStorage(DEFAULT_DATA_FILE, seedDemo);

function overlaps(b: Booking, startMs: number): boolean {
  const bStart = toMs(b.date, b.time);
  const len = BOOKING_HOURS * 3600 * 1000;
  return bStart < startMs + len && startMs < bStart + len;
}

// Статус каждого стола на выбранный слот: free | booked | seated
async function tableStates(restaurantId: string | null, date: string, time: string): Promise<TableStatus[] | null> {
  const r = restaurants.find((x) => x.id === restaurantId);
  if (!r || !restaurantId) return null;
  const activeBookings = await listActiveBookings(restaurantId);
  const startMs = toMs(date, time);
  const today = nowParts().date;
  return r.tables.map((t) => {
    const hits = activeBookings.filter((b) => {
      if (b.tableId !== t.id) return false;
      if (b.status === 'seated') {
        // Пока гости не освободили стол, на живой схеме (сегодня) он всегда синий — даже если бронь была вчера или дольше 2 часов.
        if (date === today && b.date <= today) return true;
        return (b.date === date && startMs >= toMs(b.date, b.time)) || overlaps(b, startMs);
      }
      return overlaps(b, startMs);
    });
    const seated = hits.find((b) => b.status === 'seated');
    const booked = hits.find((b) => b.status === 'booked');
    const current = seated || booked;
    return {
      id: t.id,
      state: seated ? 'seated' : booked ? 'booked' : 'free',
      bookingId: current ? current.id : null,
      bookedFrom: current ? current.time : null,
      seatedAt: seated ? (seated.seatedAt || seated.createdAt) : null,
    };
  });
}

// ---------- живые обновления (Server-Sent Events) ----------
const clients = new Set<Res>();
function broadcast(restaurantId: string): void {
  const msg = `data: ${JSON.stringify({ restaurantId })}\n\n`;
  for (const res of Array.from(clients)) {
    try {
      res.write(msg);
    } catch {
      clients.delete(res);
    }
  }
}

// ---------- HTTP-хелперы ----------
function sendJson(res: Res, code: number, obj: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
// Тело запроса — непроверенный JSON, поэтому все поля unknown.
function readBody(req: Req): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c: Buffer) => {
      raw += c;
      if (raw.length > 1e5) req.destroy();
    });
    req.on('end', () => {
      try {
        const v: unknown = raw ? JSON.parse(raw) : {};
        resolve(v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

// ---------- вход в панель заведения ----------
// Пароль задаётся в ADMIN_PASSWORD. После входа браузер получает cookie с подписью
// (HMAC от пароля): сервер ничего не хранит, а смена пароля разлогинивает всех.
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'LyuTebya';
const SESSION_COOKIE = 'bron_admin';
const SESSION_DAYS = 7;
const sessionKey = crypto.createHash('sha256').update(`bron-admin:${ADMIN_PASSWORD}`).digest();

function sign(value: string): string {
  return crypto.createHmac('sha256', sessionKey).update(value).digest('hex');
}
function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function getCookie(req: Req, name: string): string | null {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}
function isAdmin(req: Req): boolean {
  if (!ADMIN_PASSWORD) return false;
  const [exp, mac] = (getCookie(req, SESSION_COOKIE) || '').split('.');
  if (!exp || !mac || Number(exp) < Date.now()) return false;
  return safeEqual(mac, sign(exp));
}
function sessionCookie(req: Req, value: string, maxAgeSec: number): string {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure}`;
}

// Защита от подбора: после 5 неверных паролей с одного IP — пауза 5 минут.
const MAX_TRIES = 5;
const LOCK_MS = 5 * 60 * 1000;
const loginFails = new Map<string, { count: number; until: number }>();
function clientIp(req: Req): string {
  return req.socket.remoteAddress || '?';
}

function redirect(res: Res, location: string): void {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};
function serveStatic(req: Req, res: Res, pathname: string): void {
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/admin') pathname = '/admin.html';
  if (pathname === '/login') pathname = '/login.html';
  // панель — только после входа, страница входа — только до него
  if (pathname === '/admin.html' && !isAdmin(req)) return redirect(res, '/login');
  if (pathname === '/login.html' && isAdmin(req)) return redirect(res, '/admin');
  const file = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!file.startsWith(PUBLIC_DIR)) return sendJson(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Не найдено');
      return;
    }
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      // HTML не кешируем, чтобы после выхода панель не открывалась из кеша
      ...(ext === '.html' ? { 'Cache-Control': 'no-store' } : {}),
    });
    res.end(buf);
  });
}

// ---------- проверка входных данных ----------
function validSlot(lang: Lang, date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return msg(lang, 'badSlot');
  const h = Number(time.slice(0, 2));
  if (h < OPEN_HOUR || h > CLOSE_HOUR - BOOKING_HOURS) {
    return msg(lang, 'slotRange', { from: OPEN_HOUR, to: CLOSE_HOUR - BOOKING_HOURS });
  }
  return null;
}

// ---------- маршруты API ----------
async function api(req: Req, res: Res, url: URL): Promise<void> {
  const p = url.pathname;
  const q = url.searchParams;
  const lang = langOf(req, url);

  // Маршруты панели заведения — только после входа.
  const adminOnly =
    (req.method === 'GET' && p === '/api/bookings') ||
    (req.method === 'PATCH' && p.startsWith('/api/bookings/')) ||
    (req.method === 'POST' && p === '/api/walkin');
  if (adminOnly && !isAdmin(req)) return sendJson(res, 401, { error: msg(lang, 'loginRequired') });

  if (req.method === 'POST' && p === '/api/login') {
    if (!ADMIN_PASSWORD) return sendJson(res, 503, { error: msg(lang, 'noPassword') });
    const ip = clientIp(req);
    const fails = loginFails.get(ip);
    if (fails && fails.count >= MAX_TRIES && fails.until > Date.now()) {
      const min = Math.ceil((fails.until - Date.now()) / 60000);
      return sendJson(res, 429, { error: msg(lang, 'tooManyTries', { min }) });
    }
    const password = str((await readBody(req)).password);
    if (!safeEqual(password, ADMIN_PASSWORD)) {
      const count = fails && fails.until > Date.now() ? fails.count + 1 : 1;
      loginFails.set(ip, { count, until: Date.now() + LOCK_MS });
      return sendJson(res, 401, { error: msg(lang, 'wrongPassword') });
    }
    loginFails.delete(ip);
    const exp = String(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
    res.setHeader('Set-Cookie', sessionCookie(req, `${exp}.${sign(exp)}`, SESSION_DAYS * 24 * 3600));
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && p === '/api/logout') {
    res.setHeader('Set-Cookie', sessionCookie(req, '', 0));
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && p === '/api/health') {
    return sendJson(res, 200, { ok: true, db: isSupabaseEnabled() ? 'supabase' : 'json' });
  }

  if (req.method === 'GET' && p === '/api/restaurants') {
    return sendJson(res, 200, {
      restaurants: restaurants.map((r) => localizeRestaurant(r, lang)),
      config: { bookingHours: BOOKING_HOURS, openHour: OPEN_HOUR, closeHour: CLOSE_HOUR },
    });
  }

  if (req.method === 'GET' && p === '/api/tables') {
    const now = nowParts();
    const date = q.get('date') || now.date;
    const time = q.get('time') || now.time;
    const states = await tableStates(q.get('restaurant'), date, time);
    if (!states) return sendJson(res, 404, { error: msg(lang, 'venueNotFound') });
    return sendJson(res, 200, { date, time, tables: states });
  }

  if (req.method === 'GET' && p === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(': ok\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    res.on('error', () => clients.delete(res));
    return;
  }

  // Гость создаёт бронь
  if (req.method === 'POST' && p === '/api/bookings') {
    const body = await readBody(req);
    const restaurantId = str(body.restaurantId);
    const tableId = str(body.tableId);
    const date = str(body.date);
    const time = str(body.time);
    const name = str(body.name).trim();
    const phone = str(body.phone).trim();
    const r = restaurants.find((x) => x.id === restaurantId);
    const t = r && r.tables.find((x) => x.id === tableId);
    if (!t) return sendJson(res, 400, { error: msg(lang, 'tableNotFound') });
    // пирс и помещение — только по телефону администратора
    if (t.negotiable) return sendJson(res, 400, { error: msg(lang, 'byPhone') });
    const slotErr = validSlot(lang, date, time);
    if (slotErr) return sendJson(res, 400, { error: slotErr });
    if (toMs(date, time) < Date.now() - 15 * 60 * 1000) return sendJson(res, 400, { error: msg(lang, 'timePassed') });
    if (!name) return sendJson(res, 400, { error: msg(lang, 'nameRequired') });
    if (!/^[\d+\-\s()]{6,20}$/.test(phone)) return sendJson(res, 400, { error: msg(lang, 'phoneRequired') });
    const g = Number(body.guests) || 1;
    if (g > t.seats) return sendJson(res, 400, { error: msg(lang, 'maxSeats', { n: t.seats }) });
    if (t.minSeats && g < t.minSeats) return sendJson(res, 400, { error: msg(lang, 'minSeats', { n: t.minSeats }) });

    const state = (await tableStates(restaurantId, date, time))?.find((s) => s.id === tableId);
    if (state?.state !== 'free') return sendJson(res, 409, { error: msg(lang, 'tableTaken') });

    const booking: Booking = {
      id: newId(),
      restaurantId,
      tableId,
      date,
      time,
      name: name.slice(0, 60),
      phone,
      guests: g,
      status: 'booked',
      createdAt: new Date().toISOString(),
    };
    const saved = await insertBooking(booking);
    broadcast(restaurantId);
    return sendJson(res, 201, { booking: localizeBooking(saved, lang) });
  }

  // Панель хостес: список броней за выбранную дату (или ?date=all для всей истории)
  if (req.method === 'GET' && p === '/api/bookings') {
    const restaurantId = q.get('restaurant') || '';
    const dateParam = q.get('date') || nowParts().date;
    const list = await listBookingsByDate(restaurantId, dateParam === 'all' ? 'all' : dateParam);
    return sendJson(res, 200, { bookings: list.map((b) => localizeBooking(b, lang)) });
  }

  // Панель хостес: смена статуса брони (seated / done / cancelled)
  const m = p.match(/^\/api\/bookings\/([\w-]+)$/);
  if (req.method === 'PATCH' && m) {
    const b = await getBookingById(m[1]);
    if (!b) return sendJson(res, 404, { error: msg(lang, 'bookingNotFound') });
    const status = str((await readBody(req)).status);
    if (status !== 'seated' && status !== 'done' && status !== 'cancelled') {
      return sendJson(res, 400, { error: msg(lang, 'badStatus') });
    }
    if (status === 'seated') {
      const activeList = await listActiveBookings(b.restaurantId);
      const alreadySeated = activeList.find(
        (x) => x.id !== b.id && x.tableId === b.tableId && x.status === 'seated'
      );
      if (alreadySeated) return sendJson(res, 409, { error: msg(lang, 'tableNotFreeNow') });
    }
    const seatedAt = status === 'seated' && b.status !== 'seated' ? new Date().toISOString() : undefined;
    const updated = (await updateBookingStatus(b.id, status, seatedAt)) || { ...b, status, ...(seatedAt ? { seatedAt } : {}) };
    broadcast(b.restaurantId);
    return sendJson(res, 200, { booking: localizeBooking(updated, lang) });
  }

  // Панель хостес: посадить гостей без брони (walk-in)
  if (req.method === 'POST' && p === '/api/walkin') {
    const body = await readBody(req);
    const restaurantId = str(body.restaurantId);
    const tableId = str(body.tableId);
    const r = restaurants.find((x) => x.id === restaurantId);
    if (!r || !r.tables.find((x) => x.id === tableId)) return sendJson(res, 400, { error: msg(lang, 'tableNotFound') });
    const now = nowParts();
    const state = (await tableStates(restaurantId, now.date, now.time))?.find((s) => s.id === tableId);
    if (state?.state !== 'free') return sendJson(res, 409, { error: msg(lang, 'tableNotFreeNow') });
    const nowIso = new Date().toISOString();
    const booking: Booking = {
      id: newId(),
      restaurantId,
      tableId,
      date: now.date,
      time: now.time,
      name: WALKIN_NAME,
      phone: '',
      guests: Number(body.guests) || 1,
      status: 'seated',
      createdAt: nowIso,
      seatedAt: nowIso,
    };
    const saved = await insertBooking(booking);
    broadcast(restaurantId);
    return sendJson(res, 201, { booking: localizeBooking(saved, lang) });
  }

  return sendJson(res, 404, { error: msg(lang, 'notFound') });
}

process.on('uncaughtException', (err) => {
  console.error('Неперехваченная ошибка:', err);
});

http
  .createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      serveStatic(req, res, url.pathname);
    } catch (e) {
      console.error(e);
      sendJson(res, 500, { error: msg(langOf(req, url), 'serverError') });
    }
  })
  .listen(PORT, () => {
    console.log(`Bron запущен:  http://localhost:${PORT}`);
    console.log(`Панель хостес: http://localhost:${PORT}/admin`);
    console.log(`Хранилище:     ${isSupabaseEnabled() ? 'Supabase' : 'локальный JSON'}`);
    if (!ADMIN_PASSWORD) console.warn('⚠ ADMIN_PASSWORD не задан — вход в панель закрыт. Добавьте его в файл .env');
  });
