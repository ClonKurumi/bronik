// Модели данных — повторяют src/shared/types.ts.
import 'i18n.dart';

double _d(dynamic v) => v == null ? 0 : (v as num).toDouble();
String? _s(dynamic v) => v is String ? v : null;

enum TState { free, booked, seated }

TState parseState(String? s) =>
    s == 'seated' ? TState.seated : s == 'booked' ? TState.booked : TState.free;

String stateLabel(TState s) => tr('state.${s.name}');

class HallTable {
  HallTable.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        shape = j['shape'] as String,
        x = _d(j['x']),
        y = _d(j['y']),
        r = _d(j['r']),
        w = _d(j['w']),
        h = _d(j['h']),
        seats = (j['seats'] as num).toInt(),
        zone = j['zone'] as String? ?? '',
        name = _s(j['name']),
        minSeats = (j['minSeats'] as num?)?.toInt(),
        negotiable = j['negotiable'] == true,
        chairs = j['chairs'] != false,
        price = (j['price'] as num?)?.toInt(),
        priceUnit = _s(j['priceUnit']);

  final String id;
  final String shape; // round | rect
  final double x, y, r, w, h;
  final int seats;
  final String zone;
  final String? name;
  final int? minSeats;
  final bool negotiable, chairs;
  final int? price;
  final String? priceUnit;
  bool get round => shape == 'round';

  /// Стоимость места («500 сом/день», «200 сом/ч») или пустая строка.
  String get priceText => price != null ? '$price ${priceUnit ?? 'сом'}' : '';

  /// «Соруу 1», «Пирс» — или «Стол S1», если названия нет.
  String get displayName => name ?? tr('table', {'id': id});

  /// Вместимость коротко: «10 мест», «4–6 мест», «договорное».
  String get seatsText => negotiable
      ? tr('seats.negotiable')
      : minSeats != null
          ? trn('n.seatsRange', seats, {'min': minSeats!})
          : trn('n.seats', seats);

  /// Вместимость для брони: «до 10 гостей», «от 4 до 6 гостей», «по договорённости».
  String get guestsText => negotiable
      ? tr('guests.negotiable')
      : minSeats != null
          ? trn('n.guestsRange', seats, {'min': minSeats!})
          : trn('n.upToGuests', seats);

  int get minGuests => (minSeats ?? 1).clamp(1, seats);

  /// Сколько гостей ставить по умолчанию.
  int get defaultGuests => 2.clamp(minGuests, seats);
}

class Decor {
  Decor.fromJson(Map<String, dynamic> j)
      : type = j['type'] as String,
        x = _d(j['x']),
        y = _d(j['y']),
        w = _d(j['w']),
        h = _d(j['h']),
        label = _s(j['label']);

  final String type; // window | bar | entrance | zone
  final double x, y, w, h;
  final String? label;
}

/// Телефон администратора — для мест с договорным количеством гостей.
class Contact {
  Contact.fromJson(Map<String, dynamic> j)
      : name = j['name'] as String? ?? '',
        phone = j['phone'] as String? ?? '';
  final String name, phone;
}

/// Гостей в брони коротко; 0 — у договорных мест.
String guestsShort(int n) => n > 0 ? trn('n.guestsShort', n) : tr('guests.byArrangement');

class Restaurant {
  Restaurant.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        name = j['name'] as String,
        cuisine = j['cuisine'] as String? ?? '',
        address = j['address'] as String? ?? '',
        hours = j['hours'] as String? ?? '',
        tags = ((j['tags'] as List?) ?? []).cast<String>(),
        decor = ((j['decor'] as List?) ?? []).map((e) => Decor.fromJson(e as Map<String, dynamic>)).toList(),
        tables = (j['tables'] as List).map((e) => HallTable.fromJson(e as Map<String, dynamic>)).toList(),
        contacts = ((j['contacts'] as List?) ?? []).map((e) => Contact.fromJson(e as Map<String, dynamic>)).toList();

  final String id, name, cuisine, address, hours;
  final List<Contact> contacts;
  final List<String> tags;
  final List<Decor> decor;
  final List<HallTable> tables;
}

class Config {
  const Config({this.bookingHours = 2, this.openHour = 10, this.closeHour = 23});
  Config.fromJson(Map<String, dynamic> j)
      : bookingHours = (j['bookingHours'] as num).toInt(),
        openHour = (j['openHour'] as num).toInt(),
        closeHour = (j['closeHour'] as num).toInt();

  final int bookingHours, openHour, closeHour;
  int get lastHour => closeHour - bookingHours;
}

class TableStatus {
  TableStatus.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        state = parseState(j['state'] as String?),
        bookingId = _s(j['bookingId']),
        bookedFrom = _s(j['bookedFrom']),
        seatedAt = _s(j['seatedAt']);
  TableStatus.free(this.id)
      : state = TState.free,
        bookingId = null,
        bookedFrom = null,
        seatedAt = null;
  TableStatus.asBooked(TableStatus src)
      : id = src.id,
        state = TState.booked,
        bookingId = src.bookingId,
        bookedFrom = src.bookedFrom,
        seatedAt = null;

  final String id;
  final TState state;
  final String? bookingId, bookedFrom, seatedAt;
}

class Booking {
  Booking.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        restaurantId = j['restaurantId'] as String,
        tableId = j['tableId'] as String,
        date = j['date'] as String,
        time = j['time'] as String,
        name = j['name'] as String? ?? '',
        phone = j['phone'] as String? ?? '',
        guests = (j['guests'] as num?)?.toInt() ?? 1,
        status = j['status'] as String,
        createdAt = _s(j['createdAt']),
        seatedAt = _s(j['seatedAt']);

  final String id, restaurantId, tableId, date, time, name, phone, status;
  final int guests;
  final String? createdAt, seatedAt;
}
