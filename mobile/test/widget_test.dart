import 'package:bron_app/i18n.dart';
import 'package:bron_app/utils.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('plural ru', () {
    I18n.lang.value = 'ru';
    expect(trn('n.seats', 1), '1 место');
    expect(trn('n.seats', 3), '3 места');
    expect(trn('n.seats', 11), '11 мест');
  });
  test('plural en / ky', () {
    I18n.lang.value = 'en';
    expect(trn('n.guests', 1), '1 guest');
    expect(trn('n.guests', 4), '4 guests');
    I18n.lang.value = 'ky';
    expect(trn('n.guests', 4), '4 конок');
    expect(dayMonth(26, 11), '26-ноябрь');
  });
  test('all languages have the same keys', () {
    for (final l in ['en', 'ky']) {
      I18n.lang.value = l;
      for (final k in ['app.heroA', 'admin.chipSeated', 'tab.closed', 'status.cancelled', 'app.serverHelp']) {
        I18n.lang.value = 'ru';
        final ru = tr(k);
        I18n.lang.value = l;
        expect(tr(k), isNot(ru), reason: '$l: $k');
      }
    }
  });
  test('parseSeatedMs', () {
    expect(parseSeatedMs('2026-10-30T10:00:00.000Z'), DateTime.utc(2026, 10, 30, 10).millisecondsSinceEpoch);
  });
}
