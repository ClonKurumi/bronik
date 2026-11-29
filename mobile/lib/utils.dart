// Даты, склонения и таймер посадки — порт функций из src/client/hall.ts.
import 'i18n.dart';

String pad(int n) => n.toString().padLeft(2, '0');

String todayStr([DateTime? d]) {
  d ??= DateTime.now();
  return '${d.year}-${pad(d.month)}-${pad(d.day)}';
}

String tomorrowStr() => todayStr(DateTime.now().add(const Duration(days: 1)));

DateTime parseDate(String s) {
  final p = s.split('-').map(int.parse).toList();
  return DateTime(p[0], p[1], p[2]);
}

String plural(int n, String one, String few, String many) {
  final m10 = n % 10, m100 = n % 100;
  if (m10 == 1 && m100 != 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}


/// «Сегодня», «Завтра» или «5 ноября».
String formatDate(String s) {
  if (s == todayStr()) return tr('date.today');
  if (s == tomorrowStr()) return tr('date.tomorrow');
  final d = parseDate(s);
  return dayMonth(d.day, d.month);
}

/// «Сегодня, 30 октября» или «Пятница, 6 ноября».
String formatFullDate(String s) {
  final d = parseDate(s);
  final tail = dayMonth(d.day, d.month);
  if (s == todayStr()) return '${tr('date.today')}, $tail';
  if (s == tomorrowStr()) return '${tr('date.tomorrow')}, $tail';
  final wd = trl('weekdays')[d.weekday - 1];
  return '${wd[0].toUpperCase()}${wd.substring(1)}, $tail';
}

/// Длинная дата для часов в панели: «пятница, 30 октября».
String formatLongToday(DateTime d) => '${trl('weekdays')[d.weekday - 1]}, ${dayMonth(d.day, d.month)}';

/// Когда гости сели — в миллисекундах.
int? parseSeatedMs(String? seatedAt, [String? bookingDate, String? bookingTime]) {
  if (seatedAt == null && bookingTime == null) return null;
  if (seatedAt != null && seatedAt.contains('T')) {
    final dt = DateTime.tryParse(seatedAt);
    if (dt != null) return dt.millisecondsSinceEpoch;
  }
  final isHm = seatedAt != null && RegExp(r'^\d{2}:\d{2}$').hasMatch(seatedAt);
  final timePart = isHm ? seatedAt : bookingTime;
  if (timePart == null) return null;
  final dt = DateTime.tryParse('${bookingDate ?? todayStr()}T$timePart:00');
  return dt?.millisecondsSinceEpoch;
}

class SeatingStats {
  SeatingStats(int seatedMs) {
    final diff = DateTime.now().millisecondsSinceEpoch - seatedMs;
    final totalSec = (diff < 0 ? 0 : diff) ~/ 1000;
    final totalMin = totalSec ~/ 60;
    final hours = totalMin ~/ 60;
    final mins = totalMin % 60;
    final secs = totalSec % 60;
    final sd = DateTime.fromMillisecondsSinceEpoch(seatedMs);
    seatedTimeStr = '${pad(sd.hour)}:${pad(sd.minute)}';
    String fmt(int m) => m >= 60 ? tr('dur.hm', {'h': m ~/ 60, 'm': m % 60}) : tr('dur.m', {'m': m});
    elapsedFormatted = fmt(totalMin);
    timerDigits = hours > 0 ? '${pad(hours)}:${pad(mins)}:${pad(secs)}' : '${pad(mins)}:${pad(secs)}';
    progress = (totalMin / limitMinutes).clamp(0.0, 1.0);
    isOverLimit = totalMin >= limitMinutes;
    isWarning = totalMin >= 90 && !isOverLimit;
    remainingText = isOverLimit
        ? tr('timer.over', {'d': fmt(totalMin - limitMinutes)})
        : tr('timer.left', {'d': fmt(limitMinutes - totalMin)});
  }

  static const limitMinutes = 120;
  late final String seatedTimeStr, elapsedFormatted, timerDigits, remainingText;
  late final double progress;
  late final bool isOverLimit, isWarning;
}

String initials(String name) {
  final s = name.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
  return s.isEmpty ? '?' : s;
}
