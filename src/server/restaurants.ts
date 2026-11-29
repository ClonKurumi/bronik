// Демо-заведения и схемы их залов.
// Координаты — в системе SVG 800×520. x, y — центр места.
// shape: 'round' (r = радиус) или 'rect' (w × h).
// decor — элементы территории, только для отображения.

import type { Restaurant } from '../shared/types.js';

// Предел для мест с договорным количеством гостей.
const NEGOTIABLE_MAX = 100;

export const restaurants: Restaurant[] = [
  {
    id: 'sakura',
    name: 'База отдыха "Форель"',
    cuisine: '',
    address: 'ул. Пушкина, 12',
    cover: 'linear-gradient(135deg, #f0607a, #b8325a)',
    tags: ['Беседки', 'Озеро', 'Мангал'],
    hours: '10:00–23:00',
    decor: [],
    // Телефоны администраторов: показываются у пирса и банкетного помещения,
    // где количество гостей договорное. ЗАМЕНИТЕ на настоящие номера.
    contacts: [
      { name: 'Администратор', phone: '+996 700 000 001' },
      { name: 'Администратор', phone: '+996 700 000 002' },
    ],
    tables: [
      // верхний ряд
      { id: 'B', shape: 'rect', x: 300, y: 85, w: 240, h: 74, seats: NEGOTIABLE_MAX, negotiable: true, chairs: false,
        name: 'Банкетное помещение', zone: 'Помещение' },
      { id: 'T9', shape: 'rect', x: 640, y: 85, w: 100, h: 74, seats: 10, chairs: false, name: 'Топчан 9', zone: 'Топчаны' },
      // пирс слева
      { id: 'P', shape: 'rect', x: 85, y: 345, w: 110, h: 180, seats: NEGOTIABLE_MAX, negotiable: true, chairs: false,
        name: 'Пирс', zone: 'У воды' },
      // соруу в ряд
      { id: 'S1', shape: 'rect', x: 210, y: 262, w: 76, h: 58, seats: 6, minSeats: 4, chairs: false, name: 'Соруу 1', zone: 'Соруу' },
      { id: 'S2', shape: 'rect', x: 298, y: 262, w: 76, h: 58, seats: 6, minSeats: 4, chairs: false, name: 'Соруу 2', zone: 'Соруу' },
      { id: 'S3', shape: 'rect', x: 386, y: 262, w: 76, h: 58, seats: 6, minSeats: 4, chairs: false, name: 'Соруу 3', zone: 'Соруу' },
      { id: 'S4', shape: 'rect', x: 474, y: 262, w: 76, h: 58, seats: 6, minSeats: 4, chairs: false, name: 'Соруу 4', zone: 'Соруу' },
      { id: 'T12', shape: 'rect', x: 570, y: 262, w: 96, h: 96, seats: 10, chairs: false, name: 'Топчан 12', zone: 'Топчаны' },
      // кабинки столбиком справа
      { id: 'K1', shape: 'rect', x: 715, y: 230, w: 130, h: 58, seats: 10, chairs: false, name: 'Кабинка 1', zone: 'Кабинки' },
      { id: 'K2', shape: 'rect', x: 715, y: 292, w: 130, h: 58, seats: 10, chairs: false, name: 'Кабинка 2', zone: 'Кабинки' },
      { id: 'K3', shape: 'rect', x: 715, y: 354, w: 130, h: 58, seats: 10, chairs: false, name: 'Кабинка 3', zone: 'Кабинки' },
      { id: 'K4', shape: 'rect', x: 715, y: 416, w: 130, h: 58, seats: 10, chairs: false, name: 'Кабинка 4', zone: 'Кабинки' },
    ],
  },
];
