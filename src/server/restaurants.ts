// Демо-заведения и схемы их залов.
// Координаты — в системе SVG 2100×540. x, y — центр места.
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
    address: 'с. Таш-Добо, ул. Центральная, 1а',
    cover: 'linear-gradient(135deg, #f0607a, #b8325a)',
    tags: ['Беседки', 'Озеро', 'Мангал'],
    hours: '10:00–23:00',
    decor: [
      { type: 'window', x: 4, y: 150, w: 14, h: 340 },
      { type: 'zone', x: 794, y: 20, w: 742, h: 192, label: 'Топчаны 1–8 и Беседки 11–15' },
      { type: 'zone', x: 800, y: 306, w: 572, h: 152, label: 'Кабинки 5–10' },
      { type: 'zone', x: 1380, y: 306, w: 524, h: 108, label: 'Беседки 2–7' },
      { type: 'zone', x: 1915, y: 150, w: 120, h: 180, label: 'Топчаны' },
      { type: 'zone', x: 1805, y: 417, w: 282, h: 106, label: 'Беседки 8–10' },
    ],
    // Телефоны администраторов: показываются у пирса и банкетного помещения,
    // где количество гостей договорное. ЗАМЕНИТЕ на настоящие номера.
    contacts: [
      { name: 'Админ 1', phone: '+996 707 603 007' },
      { name: 'Админ 2', phone: '+996 704 540 780' },
    ],
    tables: [
      // ---- Левая часть карты ----
      // верхний ряд
      { id: 'B', shape: 'rect', x: 300, y: 85, w: 240, h: 74, seats: NEGOTIABLE_MAX, negotiable: true, chairs: false,
        name: 'Банкетное помещение', zone: 'Помещение' },
      { id: 'T9', shape: 'rect', x: 640, y: 85, w: 100, h: 74, seats: 10, chairs: false,
        name: 'Топчан 9', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      // пирс слева
      { id: 'P', shape: 'rect', x: 85, y: 345, w: 110, h: 180, seats: NEGOTIABLE_MAX, negotiable: true, chairs: false,
        name: 'Пирс', zone: 'У воды' },
      // соруу в ряд
      { id: 'S1', shape: 'rect', x: 210, y: 262, w: 76, h: 58, seats: 6, chairs: false,
        name: 'Соруу 1', zone: 'Соруу', price: 100, priceUnit: 'сом/ч' },
      { id: 'S2', shape: 'rect', x: 298, y: 262, w: 76, h: 58, seats: 6, chairs: false,
        name: 'Соруу 2', zone: 'Соруу', price: 100, priceUnit: 'сом/ч' },
      { id: 'S3', shape: 'rect', x: 386, y: 262, w: 76, h: 58, seats: 6, chairs: false,
        name: 'Соруу 3', zone: 'Соруу', price: 100, priceUnit: 'сом/ч' },
      { id: 'S4', shape: 'rect', x: 474, y: 262, w: 76, h: 58, seats: 6, chairs: false,
        name: 'Соруу 4', zone: 'Соруу', price: 100, priceUnit: 'сом/ч' },
      { id: 'T12', shape: 'rect', x: 570, y: 262, w: 96, h: 96, seats: 10, chairs: false,
        name: 'Топчан 12', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      // кабинки столбиком
      { id: 'K1', shape: 'rect', x: 715, y: 230, w: 130, h: 58, seats: 10, chairs: false,
        name: 'Кабинка 1', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K2', shape: 'rect', x: 715, y: 292, w: 130, h: 58, seats: 10, chairs: false,
        name: 'Кабинка 2', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K3', shape: 'rect', x: 715, y: 354, w: 130, h: 58, seats: 10, chairs: false,
        name: 'Кабинка 3', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K4', shape: 'rect', x: 715, y: 416, w: 130, h: 58, seats: 10, chairs: false,
        name: 'Кабинка 4', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },

      // ---- Правая часть карты ----
      // верхний ряд: топчаны 1–8
      { id: 'T1', shape: 'rect', x: 850, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 1', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T2', shape: 'rect', x: 940, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 2', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T3', shape: 'rect', x: 1030, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 3', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T4', shape: 'rect', x: 1120, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 4', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T5', shape: 'rect', x: 1210, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 5', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T6', shape: 'rect', x: 1300, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 6', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T7', shape: 'rect', x: 1390, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 7', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T8', shape: 'rect', x: 1480, y: 65, w: 80, h: 58, seats: 10, chairs: false, name: 'Топчан 8', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },

      // второй ряд: беседки 11–15
      { id: 'B11', shape: 'rect', x: 860, y: 148, w: 92, h: 58, seats: 15, chairs: false, name: 'Беседка 11', zone: 'Беседки', price: 800, priceUnit: 'сом/день' },
      { id: 'B12', shape: 'rect', x: 964, y: 148, w: 92, h: 58, seats: 15, chairs: false, name: 'Беседка 12', zone: 'Беседки', price: 800, priceUnit: 'сом/день' },
      { id: 'B13', shape: 'rect', x: 1108, y: 148, w: 172, h: 58, seats: 20, chairs: false, name: 'Беседка 13', zone: 'Беседки', price: 1000, priceUnit: 'сом/день' },
      { id: 'B14', shape: 'rect', x: 1292, y: 148, w: 172, h: 58, seats: 20, chairs: false, name: 'Беседка 14', zone: 'Беседки', price: 1000, priceUnit: 'сом/день' },
      { id: 'B15', shape: 'rect', x: 1436, y: 148, w: 92, h: 58, seats: 15, chairs: false, name: 'Беседка 15', zone: 'Беседки', price: 800, priceUnit: 'сом/день' },

      // кабинки 5–10
      { id: 'K5', shape: 'rect', x: 855, y: 350, w: 82, h: 58, seats: 6, chairs: false, name: 'Кабинка 5', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K6', shape: 'rect', x: 947, y: 350, w: 82, h: 58, seats: 6, chairs: false, name: 'Кабинка 6', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K7', shape: 'rect', x: 1039, y: 350, w: 82, h: 58, seats: 6, chairs: false, name: 'Кабинка 7', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K8', shape: 'rect', x: 1131, y: 350, w: 82, h: 58, seats: 6, chairs: false, name: 'Кабинка 8', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K9', shape: 'rect', x: 1225, y: 375, w: 82, h: 108, seats: 15, chairs: false, name: 'Кабинка 9', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },
      { id: 'K10', shape: 'rect', x: 1317, y: 375, w: 82, h: 108, seats: 15, chairs: false, name: 'Кабинка 10', zone: 'Кабинки', price: 200, priceUnit: 'сом/ч' },

      // беседка 1 внизу слева
      { id: 'B1', shape: 'rect', x: 855, y: 495, w: 86, h: 58, seats: 10, chairs: false, name: 'Беседка 1', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },

      // беседки 2–7 в ряд
      { id: 'B2', shape: 'rect', x: 1432, y: 350, w: 80, h: 58, seats: 10, chairs: false, name: 'Беседка 2', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B3', shape: 'rect', x: 1516, y: 350, w: 80, h: 58, seats: 10, chairs: false, name: 'Беседка 3', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B4', shape: 'rect', x: 1600, y: 350, w: 80, h: 58, seats: 10, chairs: false, name: 'Беседка 4', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B5', shape: 'rect', x: 1684, y: 350, w: 80, h: 58, seats: 10, chairs: false, name: 'Беседка 5', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B6', shape: 'rect', x: 1768, y: 350, w: 80, h: 58, seats: 10, chairs: false, name: 'Беседка 6', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B7', shape: 'rect', x: 1852, y: 350, w: 80, h: 58, seats: 10, chairs: false, name: 'Беседка 7', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },

      // топчаны 10–11 справа
      { id: 'T10', shape: 'rect', x: 1975, y: 195, w: 92, h: 60, seats: 10, chairs: false, name: 'Топчан 10', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },
      { id: 'T11', shape: 'rect', x: 1975, y: 267, w: 92, h: 60, seats: 10, chairs: false, name: 'Топчан 11', zone: 'Топчаны', price: 200, priceUnit: 'сом/ч' },

      // беседки 8–10 внизу справа
      { id: 'B8', shape: 'rect', x: 1860, y: 460, w: 82, h: 58, seats: 10, chairs: false, name: 'Беседка 8', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B9', shape: 'rect', x: 1946, y: 460, w: 82, h: 58, seats: 10, chairs: false, name: 'Беседка 9', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
      { id: 'B10', shape: 'rect', x: 2032, y: 460, w: 82, h: 58, seats: 10, chairs: false, name: 'Беседка 10', zone: 'Беседки', price: 500, priceUnit: 'сом/день' },
    ],
  },
];
