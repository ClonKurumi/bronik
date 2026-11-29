// Переводы сайта: русский, английский, кыргызский.
// Язык берётся из ?lang=, затем из сохранённого выбора, затем из языка браузера.

export type Lang = 'ru' | 'en' | 'ky';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
  { code: 'ky', label: 'Кыргызча' },
];
const STORE_KEY = 'bron_lang';

function detect(): Lang {
  const ok = (v: unknown): v is Lang => v === 'ru' || v === 'en' || v === 'ky';
  const q = new URLSearchParams(location.search).get('lang');
  if (ok(q)) {
    try { localStorage.setItem(STORE_KEY, q); } catch { /* приватный режим */ }
    return q;
  }
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (ok(saved)) return saved;
  } catch { /* приватный режим */ }
  for (const l of navigator.languages || [navigator.language]) {
    const code = l.slice(0, 2).toLowerCase();
    if (ok(code)) return code;
  }
  return 'ru';
}

export const lang: Lang = detect();

export function setLang(l: Lang): void {
  try { localStorage.setItem(STORE_KEY, l); } catch { /* приватный режим */ }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.href = u.toString();
}

// Формы множественного числа: ru — [1, 2–4, 5+], en — [1, другое], ky — одна форма.
type Plural = [string, string?, string?];
type Entry = string | Plural;

const ru: Record<string, Entry> = {
  // страницы
  'title.index': 'Bron — бронь столика в 2 клика',
  'title.admin': 'Bron — панель заведения',
  'title.login': 'Bron — вход для заведений',
  'nav.venues': 'Вход для заведений',
  'nav.lang': 'Язык',
  'hero.eyebrow': 'Свободные места в реальном времени',
  'hero.title': 'Ваш столик&nbsp;—<br>в <em>два клика</em>',
  'hero.text': 'Без звонков и визитов наугад. Смотрите схему зала, выбирайте стол у окна или в тихом углу и получайте подтверждение мгновенно.',
  'hero.tables': 'столов в зале',
  'hero.free': 'свободно на выбранное время',
  'step.pick': 'Выберите стол на схеме',
  'hall.title': 'Зал',
  'hall.aria': 'Схема зала {name}',
  'hall.sub': '{date}, {time} — на {hours}',
  'hall.noTime': 'Нет доступного времени',
  'hall.freeOf': 'Свободно {free} из {total} столов',
  'hall.otherDate': 'Выберите другую дату',
  'hall.load': 'Загрузка зала',
  'state.free': 'Свободен',
  'state.booked': 'Забронирован',
  'state.seated': 'Гости за столом',
  'legend.free': 'Серый — свободен',
  'legend.booked': 'Красный — забронирован',
  'legend.seated': 'Синий — гости за столом',
  // столы и подсказки
  'table': 'Стол {id}',
  'table.aria': 'Стол {id}, {seats}, {state}',
  'tip.seatedAt': ' · сели в {time} ({elapsed})',
  'tip.from': ' с {time}',
  'tip.pick': 'Нажмите, чтобы выбрать',
  'tip.busy': 'Занят на это время · Нажмите, чтобы выбрать другое',
  'n.seats': ['{n} место', '{n} места', '{n} мест'],
  'n.guests': ['{n} гость', '{n} гостя', '{n} гостей'],
  'n.guestsShort': '{n} гост.',
  'n.upToGuests': ['до {n} гостя', 'до {n} гостей', 'до {n} гостей'],
  'n.seatsRange': ['{min}–{n} место', '{min}–{n} места', '{min}–{n} мест'],
  'n.guestsRange': ['от {min} до {n} гостя', 'от {min} до {n} гостей', 'от {min} до {n} гостей'],
  'seats.negotiable': 'договорное',
  'guests.negotiable': 'количество гостей — по договорённости',
  'guests.byArrangement': 'по договорённости',
  'neg.text': 'Это место бронируется по телефону. Количество гостей, дату и условия обсудите с администратором:',
  'n.hours': ['{n} час', '{n} часа', '{n} часов'],
  'dur.hm': '{h} ч {m} мин',
  'dur.m': '{m} мин',
  'timer.over': 'Превышение на {d}',
  'timer.left': 'Осталось ~{d}',
  // даты
  'date.today': 'Сегодня',
  'date.tomorrow': 'Завтра',
  'months.gen': 'января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря',
  'months.nom': 'Январь|Февраль|Март|Апрель|Май|Июнь|Июль|Август|Сентябрь|Октябрь|Ноябрь|Декабрь',
  'weekdays': 'понедельник|вторник|среда|четверг|пятница|суббота|воскресенье',
  'weekdays.short': 'Пн|Вт|Ср|Чт|Пт|Сб|Вс',
  // панель брони
  'empty.title': 'Выберите стол',
  'empty.text': 'Нажмите на любой стол на схеме зала',
  'pick.date': 'Дата',
  'pick.openCal': 'Открыть календарь',
  'pick.prevMonth': 'Предыдущий месяц',
  'pick.nextMonth': 'Следующий месяц',
  'pick.time': 'Время',
  'pick.range': 'с {from} до {to}',
  'pick.hourUp': 'Час вперёд',
  'pick.hourDown': 'Час назад',
  'pick.minUp': 'Минуты вперёд',
  'pick.minDown': 'Минуты назад',
  'pick.hours': 'часы',
  'pick.minutes': 'минуты',
  'pick.guests': 'Гостей',
  'pick.fewer': 'Меньше гостей',
  'pick.more': 'Больше гостей',
  'alert.past': 'Это время ({time}) на сегодня уже прошло. Выберите время позже или другую дату.',
  'alert.busy': 'Стол занят на {time}. Выберите другое время.',
  'btn.past': 'Это время уже прошло',
  'btn.busy': 'Стол занят на это время',
  'btn.book': 'Забронировать стол',
  'btn.booking': 'Бронируем…',
  'form.name': 'Ваше имя',
  'form.namePh': 'Как к вам обращаться',
  'form.phone': 'Телефон',
  'form.other': 'Выбрать другой стол',
  'form.fine': 'Подтверждение придёт сразу — без звонков',
  'ticket.title': 'Стол забронирован',
  'ticket.wait': 'Ждём вас в {name}',
  'ticket.date': 'Дата',
  'ticket.time': 'Время',
  'ticket.table': 'Стол',
  'ticket.guests': 'Гостей',
  'ticket.name': 'На имя',
  'ticket.code': 'Номер брони',
  'ticket.again': 'Забронировать ещё',
  // панель хостес
  'admin.menu': 'Меню',
  'admin.hall': 'Зал',
  'admin.bookings': 'Брони',
  'admin.guestSite': 'Сайт для гостей',
  'admin.host': 'Хостес',
  'admin.shift': 'Смена открыта',
  'admin.online': 'Онлайн',
  'admin.logout': 'Выйти',
  'admin.statFree': 'Свободно',
  'admin.statBooked': 'Забронировано',
  'admin.statSeated': 'Гости за столом',
  'admin.statLoad': 'Загрузка зала',
  'admin.plan': 'Схема зала',
  'admin.planSub': 'Красным — брони на ближайшие 2 часа',
  'admin.today': 'Брони на сегодня',
  'admin.noTable': 'Стол не выбран',
  'admin.noTableText': 'Нажмите на стол на схеме, чтобы посадить гостей, отметить приход или освободить стол.',
  'admin.timer': 'Отсчёт времени',
  'admin.seatedAt': 'Сели в',
  'admin.atTable': 'время за столом',
  'admin.limit': 'Лимит: 2 часа',
  'admin.seat': 'Посадить',
  'admin.arrived': 'Гости пришли',
  'admin.cancel': 'Отменить бронь',
  'admin.free': 'Освободить стол',
  'admin.empty': 'Здесь пока пусто',
  'admin.tipSeated': '⏱️ Сели в {time} (сидят {elapsed})',
  'admin.chipSeated': '⏱️ Сели в {time} · {elapsed}',
  'toast.seatedWalkin': 'Гости посажены',
  'toast.seated': 'Гости за столом',
  'toast.done': 'Стол свободен',
  'toast.cancelled': 'Бронь отменена',
  'status.booked': 'Ожидается',
  'status.seated': 'За столом',
  'status.done': 'Ушли',
  'status.cancelled': 'Отменена',
  'tab.all': 'Все',
  'tab.booked': 'Ждём',
  'tab.seated': 'Сидят',
  'tab.closed': 'Закрыты',
  // вход
  'login.title': 'Вход для заведений',
  'login.text': 'Введите пароль, чтобы открыть панель хостес',
  'login.password': 'Пароль',
  'login.submit': 'Войти',
  'login.busy': 'Входим…',
  'login.empty': 'Введите пароль',
  'login.back': '← На сайт для гостей',
  'err.request': 'Ошибка запроса',
};

const en: Record<string, Entry> = {
  'title.index': 'Bron — book a table in 2 clicks',
  'title.admin': 'Bron — venue panel',
  'title.login': 'Bron — venue login',
  'nav.venues': 'For venues',
  'nav.lang': 'Language',
  'hero.eyebrow': 'Live table availability',
  'hero.title': 'Your table&nbsp;—<br>in <em>two clicks</em>',
  'hero.text': 'No calls, no guesswork. See the floor plan, pick a table by the window or in a quiet corner, and get confirmed instantly.',
  'hero.tables': 'tables in the hall',
  'hero.free': 'free at the selected time',
  'step.pick': 'Pick a table on the plan',
  'hall.title': 'Hall',
  'hall.aria': 'Floor plan of {name}',
  'hall.sub': '{date}, {time} — for {hours}',
  'hall.noTime': 'No time available',
  'hall.freeOf': '{free} of {total} tables free',
  'hall.otherDate': 'Pick another date',
  'hall.load': 'Hall occupancy',
  'state.free': 'Free',
  'state.booked': 'Booked',
  'state.seated': 'Guests seated',
  'legend.free': 'Grey — free',
  'legend.booked': 'Red — booked',
  'legend.seated': 'Blue — guests seated',
  'table': 'Table {id}',
  'table.aria': 'Table {id}, {seats}, {state}',
  'tip.seatedAt': ' · seated at {time} ({elapsed})',
  'tip.from': ' from {time}',
  'tip.pick': 'Tap to select',
  'tip.busy': 'Taken at this time · Tap to pick another',
  'n.seats': ['{n} seat', '{n} seats'],
  'n.guests': ['{n} guest', '{n} guests'],
  'n.guestsShort': ['{n} guest', '{n} guests'],
  'n.upToGuests': ['up to {n} guest', 'up to {n} guests'],
  'n.seatsRange': ['{min}–{n} seats', '{min}–{n} seats'],
  'n.guestsRange': ['{min} to {n} guests', '{min} to {n} guests'],
  'seats.negotiable': 'on request',
  'guests.negotiable': 'group size by arrangement',
  'guests.byArrangement': 'by arrangement',
  'neg.text': 'This spot is booked by phone. Arrange the date, group size and terms with the administrator:',
  'n.hours': ['{n} hour', '{n} hours'],
  'dur.hm': '{h} h {m} min',
  'dur.m': '{m} min',
  'timer.over': 'Over by {d}',
  'timer.left': '~{d} left',
  'date.today': 'Today',
  'date.tomorrow': 'Tomorrow',
  'months.gen': 'January|February|March|April|May|June|July|August|September|October|November|December',
  'months.nom': 'January|February|March|April|May|June|July|August|September|October|November|December',
  'weekdays': 'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday',
  'weekdays.short': 'Mo|Tu|We|Th|Fr|Sa|Su',
  'empty.title': 'Pick a table',
  'empty.text': 'Tap any table on the floor plan',
  'pick.date': 'Date',
  'pick.openCal': 'Open calendar',
  'pick.prevMonth': 'Previous month',
  'pick.nextMonth': 'Next month',
  'pick.time': 'Time',
  'pick.range': 'from {from} to {to}',
  'pick.hourUp': 'Next hour',
  'pick.hourDown': 'Previous hour',
  'pick.minUp': 'Later',
  'pick.minDown': 'Earlier',
  'pick.hours': 'hours',
  'pick.minutes': 'minutes',
  'pick.guests': 'Guests',
  'pick.fewer': 'Fewer guests',
  'pick.more': 'More guests',
  'alert.past': 'This time ({time}) has already passed today. Pick a later time or another date.',
  'alert.busy': 'The table is taken at {time}. Pick another time.',
  'btn.past': 'This time has passed',
  'btn.busy': 'Table taken at this time',
  'btn.book': 'Book table',
  'btn.booking': 'Booking…',
  'form.name': 'Your name',
  'form.namePh': 'How should we call you',
  'form.phone': 'Phone',
  'form.other': 'Choose another table',
  'form.fine': 'Instant confirmation — no calls',
  'ticket.title': 'Table booked',
  'ticket.wait': 'See you at {name}',
  'ticket.date': 'Date',
  'ticket.time': 'Time',
  'ticket.table': 'Table',
  'ticket.guests': 'Guests',
  'ticket.name': 'Name',
  'ticket.code': 'Booking number',
  'ticket.again': 'Book another',
  'admin.menu': 'Menu',
  'admin.hall': 'Hall',
  'admin.bookings': 'Bookings',
  'admin.guestSite': 'Guest site',
  'admin.host': 'Host',
  'admin.shift': 'Shift open',
  'admin.online': 'Online',
  'admin.logout': 'Log out',
  'admin.statFree': 'Free',
  'admin.statBooked': 'Booked',
  'admin.statSeated': 'Guests seated',
  'admin.statLoad': 'Occupancy',
  'admin.plan': 'Floor plan',
  'admin.planSub': 'Red — bookings in the next 2 hours',
  'admin.today': "Today's bookings",
  'admin.noTable': 'No table selected',
  'admin.noTableText': 'Tap a table on the plan to seat guests, mark arrival or free the table.',
  'admin.timer': 'Time at table',
  'admin.seatedAt': 'Seated at',
  'admin.atTable': 'time at the table',
  'admin.limit': 'Limit: 2 hours',
  'admin.seat': 'Seat',
  'admin.arrived': 'Guests arrived',
  'admin.cancel': 'Cancel booking',
  'admin.free': 'Free the table',
  'admin.empty': 'Nothing here yet',
  'admin.tipSeated': '⏱️ Seated at {time} (for {elapsed})',
  'admin.chipSeated': '⏱️ Seated at {time} · {elapsed}',
  'toast.seatedWalkin': 'Guests seated',
  'toast.seated': 'Guests at the table',
  'toast.done': 'Table is free',
  'toast.cancelled': 'Booking cancelled',
  'status.booked': 'Expected',
  'status.seated': 'Seated',
  'status.done': 'Left',
  'status.cancelled': 'Cancelled',
  'tab.all': 'All',
  'tab.booked': 'Waiting',
  'tab.seated': 'Seated',
  'tab.closed': 'Closed',
  'login.title': 'Venue login',
  'login.text': 'Enter the password to open the host panel',
  'login.password': 'Password',
  'login.submit': 'Log in',
  'login.busy': 'Logging in…',
  'login.empty': 'Enter the password',
  'login.back': '← Back to the guest site',
  'err.request': 'Request failed',
};

const ky: Record<string, Entry> = {
  'title.index': 'Bron — 2 басууда үстөл брондоо',
  'title.admin': 'Bron — мекеменин панели',
  'title.login': 'Bron — мекемелер үчүн кирүү',
  'nav.venues': 'Мекемелер үчүн кирүү',
  'nav.lang': 'Тил',
  'hero.eyebrow': 'Бош орундар реалдуу убакытта',
  'hero.title': 'Сиздин үстөлүңүз&nbsp;—<br><em>эки басууда</em>',
  'hero.text': 'Чалуусуз жана кокустан барбастан. Залдын схемасын карап, терезенин жанындагы же тынч бурчтагы үстөлдү тандаңыз жана ырастоону ошол замат алыңыз.',
  'hero.tables': 'залдагы үстөлдөр',
  'hero.free': 'тандалган убакытта бош',
  'step.pick': 'Схемадан үстөл тандаңыз',
  'hall.title': 'Зал',
  'hall.aria': '{name} залынын схемасы',
  'hall.sub': '{date}, {time} — {hours}',
  'hall.noTime': 'Бош убакыт жок',
  'hall.freeOf': '{total} үстөлдүн {free} бош',
  'hall.otherDate': 'Башка күндү тандаңыз',
  'hall.load': 'Залдын жүктөлүшү',
  'state.free': 'Бош',
  'state.booked': 'Брондолгон',
  'state.seated': 'Коноктор отурат',
  'legend.free': 'Боз — бош',
  'legend.booked': 'Кызыл — брондолгон',
  'legend.seated': 'Көк — коноктор отурат',
  'table': '{id} үстөлү',
  'table.aria': '{id} үстөлү, {seats}, {state}',
  'tip.seatedAt': ' · {time} отурушкан ({elapsed})',
  'tip.from': ' {time} баштап',
  'tip.pick': 'Тандоо үчүн басыңыз',
  'tip.busy': 'Бул убакытта бош эмес · Башкасын тандоо үчүн басыңыз',
  'n.seats': ['{n} орун'],
  'n.guests': ['{n} конок'],
  'n.guestsShort': ['{n} конок'],
  'n.upToGuests': ['{n} конокко чейин'],
  'n.seatsRange': ['{min}–{n} орун'],
  'n.guestsRange': ['{min}–{n} конок'],
  'seats.negotiable': 'келишим боюнча',
  'guests.negotiable': 'коноктордун саны келишим боюнча',
  'guests.byArrangement': 'келишим боюнча',
  'neg.text': 'Бул жер телефон аркылуу брондолот. Күнүн, коноктордун санын жана шарттарын администратор менен макулдашыңыз:',
  'n.hours': ['{n} саатка'],
  'dur.hm': '{h} с {m} мүн',
  'dur.m': '{m} мүн',
  'timer.over': '{d} ашып кетти',
  'timer.left': '~{d} калды',
  'date.today': 'Бүгүн',
  'date.tomorrow': 'Эртең',
  'months.gen': 'январь|февраль|март|апрель|май|июнь|июль|август|сентябрь|октябрь|ноябрь|декабрь',
  'months.nom': 'Январь|Февраль|Март|Апрель|Май|Июнь|Июль|Август|Сентябрь|Октябрь|Ноябрь|Декабрь',
  'weekdays': 'дүйшөмбү|шейшемби|шаршемби|бейшемби|жума|ишемби|жекшемби',
  'weekdays.short': 'Дш|Шш|Шр|Бш|Жм|Иш|Жк',
  'empty.title': 'Үстөл тандаңыз',
  'empty.text': 'Залдын схемасындагы каалаган үстөлдү басыңыз',
  'pick.date': 'Күнү',
  'pick.openCal': 'Календарды ачуу',
  'pick.prevMonth': 'Мурунку ай',
  'pick.nextMonth': 'Кийинки ай',
  'pick.time': 'Убакыт',
  'pick.range': '{from} – {to}',
  'pick.hourUp': 'Бир саат кийин',
  'pick.hourDown': 'Бир саат мурун',
  'pick.minUp': 'Кечирээк',
  'pick.minDown': 'Эртерээк',
  'pick.hours': 'саат',
  'pick.minutes': 'мүнөт',
  'pick.guests': 'Коноктор',
  'pick.fewer': 'Азыраак конок',
  'pick.more': 'Көбүрөөк конок',
  'alert.past': 'Бүгүн бул убакыт ({time}) өтүп кетти. Кечирээк убакытты же башка күндү тандаңыз.',
  'alert.busy': 'Үстөл {time} убакытта бош эмес. Башка убакытты тандаңыз.',
  'btn.past': 'Бул убакыт өтүп кетти',
  'btn.busy': 'Бул убакытта үстөл бош эмес',
  'btn.book': 'Үстөлдү брондоо',
  'btn.booking': 'Брондолууда…',
  'form.name': 'Атыңыз',
  'form.namePh': 'Сизге кантип кайрылалы',
  'form.phone': 'Телефон',
  'form.other': 'Башка үстөл тандоо',
  'form.fine': 'Ырастоо дароо келет — чалуусуз',
  'ticket.title': 'Үстөл брондолду',
  'ticket.wait': '{name} сизди күтөт',
  'ticket.date': 'Күнү',
  'ticket.time': 'Убакыт',
  'ticket.table': 'Үстөл',
  'ticket.guests': 'Коноктор',
  'ticket.name': 'Кимдин атына',
  'ticket.code': 'Брондун номери',
  'ticket.again': 'Дагы брондоо',
  'admin.menu': 'Меню',
  'admin.hall': 'Зал',
  'admin.bookings': 'Брондор',
  'admin.guestSite': 'Коноктор үчүн сайт',
  'admin.host': 'Хостес',
  'admin.shift': 'Смена ачык',
  'admin.online': 'Онлайн',
  'admin.logout': 'Чыгуу',
  'admin.statFree': 'Бош',
  'admin.statBooked': 'Брондолгон',
  'admin.statSeated': 'Коноктор отурат',
  'admin.statLoad': 'Залдын жүктөлүшү',
  'admin.plan': 'Залдын схемасы',
  'admin.planSub': 'Кызыл — кийинки 2 сааттагы брондор',
  'admin.today': 'Бүгүнкү брондор',
  'admin.noTable': 'Үстөл тандалган жок',
  'admin.noTableText': 'Конокторду отургузуу, келгенин белгилөө же үстөлдү бошотуу үчүн схемадагы үстөлдү басыңыз.',
  'admin.timer': 'Убакыт эсеби',
  'admin.seatedAt': 'Отурган убакыт',
  'admin.atTable': 'үстөлдөгү убакыт',
  'admin.limit': 'Чек: 2 саат',
  'admin.seat': 'Отургузуу',
  'admin.arrived': 'Коноктор келди',
  'admin.cancel': 'Брондоону жокко чыгаруу',
  'admin.free': 'Үстөлдү бошотуу',
  'admin.empty': 'Азырынча бош',
  'admin.tipSeated': '⏱️ {time} отурушкан ({elapsed})',
  'admin.chipSeated': '⏱️ {time} отурушкан · {elapsed}',
  'toast.seatedWalkin': 'Коноктор отургузулду',
  'toast.seated': 'Коноктор үстөлдө',
  'toast.done': 'Үстөл бош',
  'toast.cancelled': 'Брондоо жокко чыгарылды',
  'status.booked': 'Күтүлүүдө',
  'status.seated': 'Үстөлдө',
  'status.done': 'Кетишти',
  'status.cancelled': 'Жокко чыгарылды',
  'tab.all': 'Баары',
  'tab.booked': 'Күтүүдө',
  'tab.seated': 'Отурушат',
  'tab.closed': 'Жабык',
  'login.title': 'Мекемелер үчүн кирүү',
  'login.text': 'Хостес панелин ачуу үчүн сырсөздү киргизиңиз',
  'login.password': 'Сырсөз',
  'login.submit': 'Кирүү',
  'login.busy': 'Кирүүдө…',
  'login.empty': 'Сырсөздү киргизиңиз',
  'login.back': '← Коноктор үчүн сайтка',
  'err.request': 'Сурам аткарылган жок',
};

const DICTS: Record<Lang, Record<string, Entry>> = { ru, en, ky };

function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

function entry(key: string): Entry {
  return DICTS[lang][key] ?? ru[key] ?? key;
}

/** Перевод по ключу с подстановкой {переменных}. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const e = entry(key);
  return fill(Array.isArray(e) ? e[0] : e, vars);
}

/** Перевод с числом: выбирает форму множественного числа и подставляет {n}. */
export function tn(key: string, n: number, vars: Record<string, string | number> = {}): string {
  const e = entry(key);
  if (!Array.isArray(e)) return fill(e, { n, ...vars });
  let i = 0;
  if (lang === 'ru') {
    const m10 = n % 10, m100 = n % 100;
    i = m10 === 1 && m100 !== 11 ? 0 : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? 1 : 2;
  } else if (lang === 'en') {
    i = n === 1 ? 0 : 1;
  }
  return fill(e[i] ?? e[e.length - 1] ?? e[0], { n, ...vars });
}

/** Список, хранящийся строкой через «|» (месяцы, дни недели). */
export function tl(key: string): string[] {
  return t(key).split('|');
}

/** «26 ноября» / «November 26» / «26-ноябрь». */
export function dayMonth(d: number, month0: number): string {
  const m = tl('months.gen')[month0];
  if (lang === 'en') return `${m} ${d}`;
  if (lang === 'ky') return `${d}-${m}`;
  return `${d} ${m}`;
}

/** Переводит разметку: data-i18n (текст), data-i18n-html, data-i18n-title, data-i18n-aria, data-i18n-ph. */
export function applyI18n(root: ParentNode = document): void {
  document.documentElement.lang = lang;
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n!); });
  // HTML берётся только из своего словаря выше
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml!); });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle!); });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria!)); });
  root.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh!); });
  root.querySelectorAll<HTMLSelectElement>('select[data-lang-switch]').forEach((sel) => {
    sel.innerHTML = LANGS.map((l) => `<option value="${l.code}">${l.label}</option>`).join('');
    sel.value = lang;
    sel.setAttribute('aria-label', t('nav.lang'));
    sel.onchange = () => setLang(sel.value as Lang);
  });
}
