// Переводы ответов сервера: ошибки и данные заведения (ru / en / ky).
// Язык клиент передаёт заголовком X-Lang или параметром ?lang=.
import type http from 'node:http';
import type { Booking, Restaurant } from '../shared/types.js';

export type Lang = 'ru' | 'en' | 'ky';
export const LANGS: Lang[] = ['ru', 'en', 'ky'];

export function langOf(req: http.IncomingMessage, url: URL): Lang {
  const raw = String(url.searchParams.get('lang') || req.headers['x-lang'] || req.headers['accept-language'] || '')
    .slice(0, 2)
    .toLowerCase();
  return (LANGS as string[]).includes(raw) ? (raw as Lang) : 'ru';
}

const MESSAGES = {
  tableNotFound: { ru: 'Стол не найден', en: 'Table not found', ky: 'Үстөл табылган жок' },
  timePassed: { ru: 'Это время уже прошло', en: 'This time has already passed', ky: 'Бул убакыт өтүп кетти' },
  nameRequired: { ru: 'Укажите имя', en: 'Enter your name', ky: 'Атыңызды жазыңыз' },
  phoneRequired: { ru: 'Укажите телефон', en: 'Enter your phone number', ky: 'Телефонуңузду жазыңыз' },
  maxSeats: {
    ru: 'Этот стол рассчитан максимум на {n} чел.',
    en: 'This table seats at most {n}',
    ky: 'Бул үстөл эң көп {n} кишиге арналган',
  },
  byPhone: {
    ru: 'Это место бронируется только по телефону администратора',
    en: 'This spot can only be booked by phone with the administrator',
    ky: 'Бул жер администратордун телефону аркылуу гана брондолот',
  },
  minSeats: {
    ru: 'Это место бронируется от {n} человек',
    en: 'This spot is for {n} guests or more',
    ky: 'Бул жер эң аз {n} кишиге брондолот',
  },
  tableTaken: {
    ru: 'Этот стол уже занят на выбранное время',
    en: 'This table is already taken at the selected time',
    ky: 'Бул үстөл тандалган убакытта бош эмес',
  },
  bookingNotFound: { ru: 'Бронь не найдена', en: 'Booking not found', ky: 'Брондоо табылган жок' },
  badStatus: { ru: 'Неверный статус', en: 'Invalid status', ky: 'Статус туура эмес' },
  tableNotFreeNow: { ru: 'Стол сейчас не свободен', en: 'The table is not free right now', ky: 'Үстөл азыр бош эмес' },
  loginRequired: {
    ru: 'Нужно войти в панель заведения',
    en: 'Please log in to the venue panel',
    ky: 'Мекеменин панелине кириш керек',
  },
  noPassword: {
    ru: 'Пароль панели не задан на сервере (ADMIN_PASSWORD)',
    en: 'The panel password is not set on the server (ADMIN_PASSWORD)',
    ky: 'Серверде панелдин сырсөзү коюлган эмес (ADMIN_PASSWORD)',
  },
  tooManyTries: {
    ru: 'Слишком много попыток. Попробуйте через {min} мин.',
    en: 'Too many attempts. Try again in {min} min.',
    ky: 'Аракет өтө көп болду. {min} мүнөттөн кийин кайталаңыз.',
  },
  wrongPassword: { ru: 'Неверный пароль', en: 'Wrong password', ky: 'Сырсөз туура эмес' },
  venueNotFound: { ru: 'Заведение не найдено', en: 'Venue not found', ky: 'Мекеме табылган жок' },
  notFound: { ru: 'Не найдено', en: 'Not found', ky: 'Табылган жок' },
  serverError: { ru: 'Ошибка сервера', en: 'Server error', ky: 'Сервердин катасы' },
  badSlot: { ru: 'Неверная дата или время', en: 'Invalid date or time', ky: 'Күнү же убактысы туура эмес' },
  slotRange: {
    ru: 'Бронь доступна с {from}:00 до {to}:00',
    en: 'Booking is available from {from}:00 to {to}:00',
    ky: 'Брондоо {from}:00 – {to}:00 аралыгында жеткиликтүү',
  },
} satisfies Record<string, Record<Lang, string>>;

export type MsgKey = keyof typeof MESSAGES;

export function msg(lang: Lang, key: MsgKey, vars: Record<string, string | number> = {}): string {
  return MESSAGES[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

// ---------- данные заведения ----------
// Ключ — русский текст из restaurants.ts, значение — перевод.
const DATA: Record<Exclude<Lang, 'ru'>, Record<string, string>> = {
  en: {
    'База отдыха "Форель"': 'Forel Resort',
    'ул. Пушкина, 12': '12 Pushkin St.',
    'Беседки': 'Gazebos',
    'Озеро': 'Lake',
    'Мангал': 'BBQ grill',
    'Окна': 'Windows',
    'Бар': 'Bar',
    'Вход': 'Entrance',
    'Тихий угол': 'Quiet corner',
    'У окна': 'By the window',
    'Центр зала': 'Hall center',
    'Барная стойка': 'Bar counter',
    'Банкетное помещение': 'Banquet hall',
    'Администратор': 'Administrator',
    'Помещение': 'Indoors',
    'Пирс': 'Pier',
    'У воды': 'By the water',
    'Соруу': 'Soruu',
    'Соруу 1': 'Soruu 1',
    'Соруу 2': 'Soruu 2',
    'Соруу 3': 'Soruu 3',
    'Соруу 4': 'Soruu 4',
    'Топчаны': 'Topchans',
    'Топчан 9': 'Topchan 9',
    'Топчан 12': 'Topchan 12',
    'Кабинки': 'Cabins',
    'Кабинка 1': 'Cabin 1',
    'Кабинка 2': 'Cabin 2',
    'Кабинка 3': 'Cabin 3',
    'Кабинка 4': 'Cabin 4',
  },
  ky: {
    'База отдыха "Форель"': '«Форель» эс алуу базасы',
    'ул. Пушкина, 12': 'Пушкин көчөсү, 12',
    'Беседки': 'Беседкалар',
    'Озеро': 'Көл',
    'Мангал': 'Мангал',
    'Окна': 'Терезелер',
    'Бар': 'Бар',
    'Вход': 'Кире бериш',
    'Тихий угол': 'Тынч бурч',
    'У окна': 'Терезенин жанында',
    'Центр зала': 'Залдын ортосу',
    'Барная стойка': 'Бар стойкасы',
    'Банкетное помещение': 'Банкет залы',
    'Администратор': 'Администратор',
    'Помещение': 'Жабык жай',
    'Пирс': 'Пирс',
    'У воды': 'Суунун жээгинде',
    'Соруу': 'Соруу',
    'Соруу 1': 'Соруу 1',
    'Соруу 2': 'Соруу 2',
    'Соруу 3': 'Соруу 3',
    'Соруу 4': 'Соруу 4',
    'Топчаны': 'Топчандар',
    'Топчан 9': 'Топчан 9',
    'Топчан 12': 'Топчан 12',
    'Кабинки': 'Кабиналар',
    'Кабинка 1': 'Кабина 1',
    'Кабинка 2': 'Кабина 2',
    'Кабинка 3': 'Кабина 3',
    'Кабинка 4': 'Кабина 4',
  },
};

function tr(lang: Lang, s: string): string;
function tr(lang: Lang, s: string | undefined): string | undefined;
function tr(lang: Lang, s: string | undefined): string | undefined {
  if (s === undefined || lang === 'ru') return s;
  return DATA[lang][s] ?? s;
}

export function localizeRestaurant(r: Restaurant, lang: Lang): Restaurant {
  if (lang === 'ru') return r;
  return {
    ...r,
    name: tr(lang, r.name),
    cuisine: tr(lang, r.cuisine),
    address: tr(lang, r.address),
    tags: r.tags?.map((t) => tr(lang, t)),
    decor: r.decor.map((d) => ({ ...d, label: tr(lang, d.label) })),
    contacts: r.contacts?.map((c) => ({ ...c, name: tr(lang, c.name) })),
    tables: r.tables.map((t) => ({ ...t, zone: tr(lang, t.zone), name: tr(lang, t.name) })),
  };
}

// Имя для посадки без брони хранится по-русски, а показывается на языке клиента.
export const WALKIN_NAME = 'Гости без брони';
const WALKIN: Record<Lang, string> = { ru: WALKIN_NAME, en: 'Walk-in guests', ky: 'Брондоосуз коноктор' };

export function localizeBooking(b: Booking, lang: Lang): Booking {
  return b.name === WALKIN_NAME && lang !== 'ru' ? { ...b, name: WALKIN[lang] } : b;
}
