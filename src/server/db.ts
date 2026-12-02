// Хранилище броней: Supabase REST API (если заданы SUPABASE_URL и ключ)
// с резервным сохранением в локальный JSON-файл.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Booking, BookingStatus } from '../shared/types.js';

interface SbRow {
  id: string;
  restaurant_id: string;
  table_id: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  guests: number;
  status: BookingStatus;
  created_at: string;
  seated_at: string | null;
}

function fromRow(r: SbRow): Booking {
  return {
    id: r.id,
    restaurantId: r.restaurant_id,
    tableId: r.table_id,
    date: r.date,
    time: r.time,
    name: r.name,
    phone: r.phone || '',
    guests: Number(r.guests) || 1,
    status: r.status,
    createdAt: r.created_at,
    ...(r.seated_at ? { seatedAt: r.seated_at } : {}),
  };
}

function toRow(b: Booking): SbRow {
  return {
    id: b.id,
    restaurant_id: b.restaurantId,
    table_id: b.tableId,
    date: b.date,
    time: b.time,
    name: b.name,
    phone: b.phone || '',
    guests: b.guests,
    status: b.status,
    created_at: b.createdAt,
    seated_at: b.seatedAt ?? null,
  };
}

function getSbConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return url && key ? { url, key } : null;
}

export function isSupabaseEnabled(): boolean {
  return getSbConfig() !== null;
}

async function sbFetch<T>(pathAndQuery: string, init: RequestInit = {}): Promise<T> {
  const cfg = getSbConfig();
  if (!cfg) throw new Error('Supabase не настроен');
  const res = await fetch(`${cfg.url}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Supabase ${res.status}: ${txt}`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

// ---------- Локальный JSON-фолбэк ----------
let localFile = '';
let localSeeded: Booking[] | null = null;

export function initLocalStorage(defaultFile: string, seedFn: () => Booking[]): void {
  localFile = process.env.BRON_DATA || (process.env.VERCEL ? path.join(os.tmpdir(), 'bron-bookings.json') : defaultFile);
  if (isSupabaseEnabled()) return;
  for (const f of [localFile, defaultFile]) {
    try {
      const parsed = JSON.parse(fs.readFileSync(f, 'utf8')) as Booking[];
      for (const b of parsed) {
        if (b.status === 'seated' && !b.seatedAt) b.seatedAt = b.createdAt || new Date().toISOString();
      }
      localSeeded = parsed;
      return;
    } catch {
      // пробуем следующий
    }
  }
  localSeeded = seedFn();
  saveLocal();
}

function saveLocal(): void {
  if (!localSeeded) return;
  try {
    fs.mkdirSync(path.dirname(localFile), { recursive: true });
    fs.writeFileSync(localFile, JSON.stringify(localSeeded, null, 2));
  } catch (err) {
    const fallback = path.join(os.tmpdir(), 'bron-bookings.json');
    if (localFile !== fallback) {
      localFile = fallback;
      try {
        fs.writeFileSync(localFile, JSON.stringify(localSeeded, null, 2));
        return;
      } catch {
        // игнорируем
      }
    }
    console.error('Ошибка сохранения локальных броней:', err);
  }
}

// ---------- Публичный API хранилища ----------
export async function listActiveBookings(restaurantId: string): Promise<Booking[]> {
  if (isSupabaseEnabled()) {
    const rows = await sbFetch<SbRow[]>(
      `bookings?restaurant_id=eq.${encodeURIComponent(restaurantId)}&status=in.(booked,seated)&select=*`
    );
    return rows.map(fromRow);
  }
  return (localSeeded || []).filter(
    (b) => b.restaurantId === restaurantId && (b.status === 'booked' || b.status === 'seated')
  );
}

export async function listBookingsByDate(restaurantId: string, date: string | 'all'): Promise<Booking[]> {
  if (isSupabaseEnabled()) {
    const dateFilter = date === 'all' ? '' : `&date=eq.${encodeURIComponent(date)}`;
    const order = date === 'all' ? 'order=date.desc,time.asc' : 'order=time.asc';
    const rows = await sbFetch<SbRow[]>(
      `bookings?restaurant_id=eq.${encodeURIComponent(restaurantId)}${dateFilter}&${order}&select=*`
    );
    return rows.map(fromRow);
  }
  const all = (localSeeded || []).filter((b) => b.restaurantId === restaurantId);
  if (date === 'all') {
    return all.sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));
  }
  return all.filter((b) => b.date === date).sort((a, b) => a.time.localeCompare(b.time));
}

export async function getBookingById(id: string): Promise<Booking | null> {
  if (isSupabaseEnabled()) {
    const rows = await sbFetch<SbRow[]>(`bookings?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
    return rows[0] ? fromRow(rows[0]) : null;
  }
  return (localSeeded || []).find((x) => x.id === id) || null;
}

export async function insertBooking(booking: Booking): Promise<Booking> {
  if (isSupabaseEnabled()) {
    const rows = await sbFetch<SbRow[]>('bookings', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(toRow(booking)),
    });
    return rows[0] ? fromRow(rows[0]) : booking;
  }
  if (!localSeeded) localSeeded = [];
  localSeeded.push(booking);
  saveLocal();
  return booking;
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus,
  seatedAt?: string
): Promise<Booking | null> {
  if (isSupabaseEnabled()) {
    const patch: Partial<SbRow> = { status };
    if (seatedAt !== undefined) patch.seated_at = seatedAt;
    const rows = await sbFetch<SbRow[]>(`bookings?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(patch),
    });
    return rows[0] ? fromRow(rows[0]) : null;
  }
  const b = (localSeeded || []).find((x) => x.id === id);
  if (!b) return null;
  b.status = status;
  if (seatedAt !== undefined) b.seatedAt = seatedAt;
  saveLocal();
  return b;
}
