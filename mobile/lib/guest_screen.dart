// Экран гостя: дата, время, схема зала и бронь стола (как public/index.html).
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'admin_screen.dart';
import 'api.dart';
import 'hall.dart';
import 'i18n.dart';
import 'login_screen.dart';
import 'models.dart';
import 'settings_screen.dart';
import 'theme.dart';
import 'utils.dart';

class GuestScreen extends StatefulWidget {
  const GuestScreen({super.key});

  @override
  State<GuestScreen> createState() => _GuestScreenState();
}

class _GuestScreenState extends State<GuestScreen> {
  Restaurant? _r;
  Config _config = const Config();
  String _date = todayStr();
  int _hour = 19, _minute = 0;
  List<TableStatus> _states = [];
  String? _error;
  int _reqId = 0;
  LiveUpdates? _live;

  String get _time => '${pad(_hour)}:${pad(_minute)}';

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    _live?.close();
    super.dispose();
  }

  Future<void> _init() async {
    setState(() => _error = null);
    try {
      final data = await Api.I.get('/api/restaurants') as Map<String, dynamic>;
      final list = (data['restaurants'] as List).map((e) => Restaurant.fromJson(e as Map<String, dynamic>)).toList();
      if (list.isEmpty) throw ApiException(tr('app.noVenues'));
      _r = list.first;
      _config = Config.fromJson(data['config'] as Map<String, dynamic>);
      // по умолчанию 19:00, а если сегодня уже позже — ближайший час
      final now = DateTime.now();
      if (now.hour >= 19) {
        _hour = (now.hour + 1).clamp(_config.openHour, _config.lastHour);
        if (now.hour + 1 > _config.lastHour) _date = tomorrowStr();
      }
      await _load();
      _live?.close();
      _live = Api.I.live((_) => _load());
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  Future<void> _load() async {
    final r = _r;
    if (r == null) return;
    final id = ++_reqId;
    try {
      final res = await Api.I.get('/api/tables?restaurant=${r.id}&date=$_date&time=$_time') as Map<String, dynamic>;
      if (!mounted || id != _reqId) return; // пришёл устаревший ответ
      setState(() {
        _states = (res['tables'] as List).map((e) => TableStatus.fromJson(e as Map<String, dynamic>)).toList();
        _error = null;
      });
    } catch (e) {
      if (mounted && id == _reqId) _snack(e.toString());
    }
  }

  void _snack(String msg) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(msg)));
  }

  int _minMinutesForDate(String dStr) {
    final openMin = _config.openHour * 60;
    if (dStr != todayStr()) return openMin;
    final now = DateTime.now();
    final nowMin = now.hour * 60 + now.minute;
    return nowMin > openMin ? nowMin : openMin;
  }

  int get _maxMinutes => _config.lastHour * 60 + 59;

  (int, int) _clampTime(int h, int m, [String? dStr]) {
    final targetDate = dStr ?? _date;
    final minMin = _minMinutesForDate(targetDate);
    final maxMin = _maxMinutes;
    var total = h.clamp(_config.openHour, _config.lastHour) * 60 + m.clamp(0, 59);
    if (minMin <= maxMin) total = total.clamp(minMin, maxMin);
    return (total ~/ 60, total % 60);
  }

  void _setTime(int h, int m) {
    final (ch, cm) = _clampTime(h, m);
    setState(() {
      _hour = ch;
      _minute = cm;
    });
    _load();
  }

  void _setDate(String d) {
    final (ch, cm) = _clampTime(_hour, _minute, d);
    setState(() {
      _date = d;
      _hour = ch;
      _minute = cm;
    });
    _load();
  }

  bool get _isPast {
    if (_date != todayStr()) return false;
    final now = DateTime.now();
    return _hour * 60 + _minute + 10 < now.hour * 60 + now.minute;
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final d = await showDatePicker(
      context: context,
      initialDate: parseDate(_date),
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: now.add(const Duration(days: 365)),
    );
    if (d != null) _setDate(todayStr(d));
  }

  Future<void> _pickTime() async {
    final t = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: _hour, minute: _minute),
      builder: (ctx, child) => MediaQuery(data: MediaQuery.of(ctx).copyWith(alwaysUse24HourFormat: true), child: child!),
    );
    if (t != null) _setTime(t.hour, t.minute);
  }

  void _hourStep(int dir) {
    var h = _hour + dir;
    if (h > _config.lastHour) h = _config.openHour;
    if (h < _config.openHour) h = _config.lastHour;
    _setTime(h, _minute);
  }

  void _minuteStep(int dir) {
    var h = _hour;
    int m;
    if (dir > 0) {
      m = (_minute ~/ 15) * 15 + 15;
      if (m >= 60) {
        m = 0;
        h++;
        if (h > _config.lastHour) h = _config.openHour;
      }
    } else {
      m = (_minute / 15).ceil() * 15 - 15;
      if (m < 0) {
        m = 45;
        h--;
        if (h < _config.openHour) h = _config.lastHour;
      }
    }
    _setTime(h, m);
  }

  Future<void> _openAdmin() async {
    await Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => Api.I.loggedIn ? const AdminScreen() : const LoginScreen(),
    ));
  }

  Future<void> _openSettings() async {
    final changed = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const SettingsScreen()));
    if (changed == true) _init();
  }

  Future<void> _onTable(HallTable t) async {
    final r = _r!;
    // пирс и помещение бронируются только по телефону — показываем номера администраторов
    if (t.negotiable) {
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        backgroundColor: C.surface,
        builder: (_) => _PhoneOnlySheet(table: t, contacts: r.contacts),
      );
      return;
    }
    final booking = await showModalBottomSheet<Booking>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: C.surface,
      builder: (_) => _BookingSheet(
        restaurant: r,
        table: t,
        date: _date,
        time: _time,
        isFree: (_states.where((s) => s.id == t.id).firstOrNull?.state ?? TState.free) == TState.free,
        isPast: _isPast,
      ),
    );
    if (booking == null || !mounted) return;
    _load();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: C.surface,
      builder: (_) => _Ticket(booking: booking, table: t, restaurant: r),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const _Logo(),
        actions: [
          const LangButton(),
          IconButton(tooltip: tr('app.server'), icon: const Icon(Icons.settings_outlined), onPressed: _openSettings),
          IconButton(tooltip: tr('nav.venues'), icon: const Icon(Icons.person_outline), onPressed: _openAdmin),
          const SizedBox(width: 4),
        ],
      ),
      body: _body(),
    );
  }

  Widget _body() {
    if (_error != null && _r == null) {
      return _ErrorView(message: _error!, onRetry: _init, onSettings: _openSettings);
    }
    final r = _r;
    if (r == null) return const Center(child: CircularProgressIndicator());

    // Для гостя и забронированные, и занятые места показываем одинаково красным
    final guestStates = _states.map((s) => s.state == TState.seated ? TableStatus.asBooked(s) : s).toList();
    final c = {for (final s in TState.values) s: 0};
    for (final s in guestStates) {
      c[s.state] = c[s.state]! + 1;
    }
    final total = guestStates.isEmpty ? 1 : guestStates.length;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          _Eyebrow(tr('hero.eyebrow')),
          const SizedBox(height: 10),
          Text.rich(
            TextSpan(children: [
              TextSpan(text: tr('app.heroA')),
              TextSpan(text: tr('app.heroB'), style: const TextStyle(color: C.gold, fontStyle: FontStyle.italic)),
            ]),
            style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, height: 1.1, color: C.ink),
          ),
          const SizedBox(height: 8),
          Text(tr('app.heroText'), style: const TextStyle(color: C.muted, fontSize: 15, height: 1.4)),
          const SizedBox(height: 16),
          Row(children: [
            Expanded(child: _StatTile(value: '${r.tables.length}', label: tr('hero.tables'))),
            const SizedBox(width: 10),
            Expanded(child: _StatTile(value: '${c[TState.free]}', label: tr('hero.free'))),
          ]),
          const SizedBox(height: 16),
          _whenCard(),
          const SizedBox(height: 16),
          BronCard(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(r.cuisine.isEmpty ? r.name : '${r.name} · ${r.cuisine.toLowerCase()}',
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
              const SizedBox(height: 2),
              Text(tr('hall.sub', {'date': formatDate(_date), 'time': _time, 'hours': trn('n.hours', _config.bookingHours)}),
                  style: const TextStyle(color: C.muted, fontSize: 13.5)),
              const SizedBox(height: 10),
              const Legend(guestMode: true),
              const SizedBox(height: 12),
              HallView(restaurant: r, states: guestStates, onSelect: _onTable),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: Text(tr('hall.freeOf', {'free': c[TState.free]!, 'total': guestStates.length}),
                      style: const TextStyle(color: C.ink2, fontWeight: FontWeight.w600, fontSize: 13.5)),
                ),
                _Meter(seated: 0, booked: c[TState.booked]! / total),
              ]),
              const SizedBox(height: 6),
              Text(tr('app.hallHint'), style: const TextStyle(color: C.muted, fontSize: 12.5)),
            ]),
          ),
          const SizedBox(height: 16),
          const _LocationCard(),
        ],
      ),
    );
  }

  Widget _whenCard() {
    const quick = [12, 14, 18, 19, 20];
    final minMin = _minMinutesForDate(_date);
    final visibleQuick = quick.where((h) => h * 60 >= minMin && h * 60 <= _maxMinutes).toList();
    final isToday = _date == todayStr(), isTomorrow = _date == tomorrowStr();
    final todayClosed = _minMinutesForDate(todayStr()) > _maxMinutes;
    return BronCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          _Lbl(tr('pick.date')),
          const Spacer(),
          if (!todayClosed) ...[
            _Chip(tr('date.today'), active: isToday, onTap: () => _setDate(todayStr())),
            const SizedBox(width: 6),
          ],
          _Chip(tr('date.tomorrow'), active: isTomorrow, onTap: () => _setDate(tomorrowStr())),
        ]),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: _pickDate,
          icon: const Icon(Icons.calendar_today_outlined, size: 18),
          label: Row(children: [
            Expanded(child: Text(formatFullDate(_date))),
            const Icon(Icons.expand_more, size: 20),
          ]),
          style: OutlinedButton.styleFrom(alignment: Alignment.centerLeft, padding: const EdgeInsets.symmetric(horizontal: 14)),
        ),
        const SizedBox(height: 16),
        Row(children: [
          _Lbl(tr('pick.time')),
          const Spacer(),
          Text(tr('pick.range', {'from': '${pad(minMin > _maxMinutes ? _config.lastHour : minMin ~/ 60)}:${pad(minMin > _maxMinutes ? 0 : minMin % 60)}', 'to': '${pad(_config.lastHour)}:00'}),
              style: const TextStyle(color: C.muted, fontSize: 12.5, fontWeight: FontWeight.w600)),
        ]),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 6),
          decoration: BoxDecoration(color: C.surface2, borderRadius: BorderRadius.circular(14), border: Border.all(color: C.line)),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            _AlarmUnit(value: pad(_hour), label: tr('pick.hours'), onUp: () => _hourStep(1), onDown: () => _hourStep(-1), onTap: _pickTime),
            const Padding(
              padding: EdgeInsets.only(bottom: 18),
              child: Text(':', style: TextStyle(fontSize: 34, fontWeight: FontWeight.w800, color: C.muted)),
            ),
            _AlarmUnit(value: pad(_minute), label: tr('pick.minutes'), onUp: () => _minuteStep(1), onDown: () => _minuteStep(-1), onTap: _pickTime),
          ]),
        ),
        if (visibleQuick.isNotEmpty) ...[
          const SizedBox(height: 10),
          Wrap(spacing: 6, runSpacing: 6, children: [
            for (final h in visibleQuick) _Chip('$h:00', active: _hour == h && _minute == 0, onTap: () => _setTime(h, 0)),
          ]),
        ],
        if (_isPast) ...[
          const SizedBox(height: 12),
          _Alert(tr('alert.past', {'time': _time})),
        ],
      ]),
    );
  }
}

// ---------- шторка брони ----------

class _BookingSheet extends StatefulWidget {
  const _BookingSheet({
    required this.restaurant,
    required this.table,
    required this.date,
    required this.time,
    required this.isFree,
    required this.isPast,
  });
  final Restaurant restaurant;
  final HallTable table;
  final String date, time;
  final bool isFree, isPast;

  @override
  State<_BookingSheet> createState() => _BookingSheetState();
}

class _BookingSheetState extends State<_BookingSheet> {
  late int _guests = widget.table.defaultGuests;
  final _name = TextEditingController();
  final _phone = TextEditingController();
  bool _busy = false;
  String? _err;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final name = _name.text.trim(), phone = _phone.text.trim();
    if (name.isEmpty) return setState(() => _err = tr('app.nameRequired'));
    if (!RegExp(r'^[\d+\-\s()]{6,20}$').hasMatch(phone)) return setState(() => _err = tr('app.phoneRequired'));
    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      final res = await Api.I.post('/api/bookings', {
        'restaurantId': widget.restaurant.id,
        'tableId': widget.table.id,
        'date': widget.date,
        'time': widget.time,
        'guests': _guests,
        'name': name,
        'phone': phone,
      }) as Map<String, dynamic>;
      if (mounted) Navigator.of(context).pop(Booking.fromJson(res['booking'] as Map<String, dynamic>));
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _err = e.toString();
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.table;
    final blocked = !widget.isFree || widget.isPast;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
          Row(children: [
            Container(
              width: 52,
              height: 52,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: C.gold, borderRadius: BorderRadius.circular(14)),
              child: Text(t.id, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: Color(0xFF2A1D05))),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t.displayName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                Text('${t.zone} · ${t.guestsText}${t.priceText.isNotEmpty ? ' · ${t.priceText}' : ''}',
                    style: const TextStyle(color: C.muted, fontSize: 14)),
              ]),
            ),
          ]),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: C.surface2, borderRadius: BorderRadius.circular(12), border: Border.all(color: C.line)),
            child: Row(children: [
              const Icon(Icons.event, size: 20, color: C.muted),
              const SizedBox(width: 8),
              Expanded(
                child: Text('${formatFullDate(widget.date)}, ${widget.time}',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
              TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(tr('app.change'))),
            ]),
          ),
          if (blocked) ...[
            const SizedBox(height: 12),
            _Alert(widget.isPast
                ? tr('alert.past', {'time': widget.time})
                : tr('app.busy', {'time': widget.time})),
          ],
          const SizedBox(height: 16),
          _Lbl(tr('pick.guests')),
          const SizedBox(height: 8),
          _Stepper(
            text: trn('n.guests', _guests),
            onMinus: _guests > t.minGuests ? () => setState(() => _guests--) : null,
            onPlus: _guests < t.seats ? () => setState(() => _guests++) : null,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _name,
            maxLength: 60,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: tr('form.name'), hintText: tr('form.namePh'), counterText: ''),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => blocked || _busy ? null : _submit(),
            decoration: InputDecoration(labelText: tr('form.phone'), hintText: '+996 700 000 000'),
          ),
          if (_err != null) ...[
            const SizedBox(height: 10),
            Text(_err!, style: const TextStyle(color: C.booked2, fontWeight: FontWeight.w600)),
          ],
          const SizedBox(height: 16),
          FilledButton(
            onPressed: blocked || _busy ? null : _submit,
            child: Text(_busy
                ? tr('btn.booking')
                : widget.isPast
                    ? tr('btn.past')
                    : !widget.isFree
                        ? tr('btn.busy')
                        : tr('btn.book')),
          ),
          const SizedBox(height: 8),
          Text(tr('form.fine'), textAlign: TextAlign.center, style: const TextStyle(color: C.muted, fontSize: 12.5)),
        ]),
      ),
    );
  }
}

class _Ticket extends StatelessWidget {
  const _Ticket({required this.booking, required this.table, required this.restaurant});
  final Booking booking;
  final HallTable table;
  final Restaurant restaurant;

  @override
  Widget build(BuildContext context) {
    final b = booking;
    Widget cell(String k, String v) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(k, style: const TextStyle(color: C.muted, fontSize: 12, fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(v, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
        ]);
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Center(
            child: Container(
              width: 52,
              height: 52,
              decoration: const BoxDecoration(color: C.green, shape: BoxShape.circle),
              child: const Icon(Icons.check_rounded, color: Colors.white, size: 30),
            ),
          ),
          const SizedBox(height: 12),
          Text(tr('ticket.title'), textAlign: TextAlign.center, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
          Text(tr('ticket.wait', {'name': restaurant.name}), textAlign: TextAlign.center, style: const TextStyle(color: C.muted)),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: C.surface2, borderRadius: BorderRadius.circular(16), border: Border.all(color: C.line)),
            child: Column(children: [
              Row(children: [Expanded(child: cell(tr('ticket.date'), formatDate(b.date))), Expanded(child: cell(tr('ticket.time'), b.time))]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(child: cell(tr('ticket.table'), table.displayName)),
                Expanded(child: cell(tr('ticket.guests'), guestsShort(b.guests))),
              ]),
              const SizedBox(height: 12),
              Align(alignment: Alignment.centerLeft, child: cell(tr('ticket.name'), b.name)),
              const Divider(height: 28, color: C.line2),
              Align(alignment: Alignment.centerLeft, child: cell(tr('ticket.code'), b.id.toUpperCase())),
            ]),
          ),
          const SizedBox(height: 16),
          OutlinedButton(onPressed: () => Navigator.of(context).pop(), child: Text(tr('app.done'))),
        ]),
      ),
    );
  }
}

// ---------- мелкие виджеты ----------

class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Image.asset('assets/brand/icon.png', width: 34, height: 34, filterQuality: FilterQuality.medium),
        const SizedBox(width: 10),
        const Text('Bron', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21)),
      ]);
}

class _Eyebrow extends StatelessWidget {
  const _Eyebrow(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(99), border: Border.all(color: C.line)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Container(width: 8, height: 8, decoration: const BoxDecoration(color: C.green, shape: BoxShape.circle)),
            const SizedBox(width: 7),
            Text(text, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: C.ink2)),
          ]),
        ),
      );
}

class _StatTile extends StatelessWidget {
  const _StatTile({required this.value, required this.label});
  final String value, label;

  @override
  Widget build(BuildContext context) => BronCard(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(value, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
          Text(label, style: const TextStyle(color: C.muted, fontSize: 12.5, height: 1.25)),
        ]),
      );
}

class _Lbl extends StatelessWidget {
  const _Lbl(this.text);
  final String text;

  @override
  Widget build(BuildContext context) =>
      Text(text.toUpperCase(), style: const TextStyle(color: C.muted, fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 0.8));
}

class _Chip extends StatelessWidget {
  const _Chip(this.label, {required this.active, required this.onTap});
  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: active ? C.ink : C.surface2,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(99), side: BorderSide(color: active ? C.ink : C.line)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 7),
            child: Text(label,
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: active ? Colors.white : C.ink2)),
          ),
        ),
      );
}

class _AlarmUnit extends StatelessWidget {
  const _AlarmUnit({required this.value, required this.label, required this.onUp, required this.onDown, required this.onTap});
  final String value, label;
  final VoidCallback onUp, onDown, onTap;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 96,
        child: Column(children: [
          IconButton(onPressed: onUp, icon: const Icon(Icons.keyboard_arrow_up_rounded, size: 30)),
          InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Text(value, style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w800, height: 1.1)),
            ),
          ),
          IconButton(onPressed: onDown, icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 30)),
          Text(label, style: const TextStyle(color: C.muted, fontSize: 11.5, fontWeight: FontWeight.w600)),
        ]),
      );
}

class _Stepper extends StatelessWidget {
  const _Stepper({required this.text, this.onMinus, this.onPlus});
  final String text;
  final VoidCallback? onMinus, onPlus;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(color: C.surface2, borderRadius: BorderRadius.circular(12), border: Border.all(color: C.line)),
        child: Row(children: [
          IconButton(onPressed: onMinus, icon: const Icon(Icons.remove)),
          Expanded(child: Text(text, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
          IconButton(onPressed: onPlus, icon: const Icon(Icons.add)),
        ]),
      );
}

/// Шторка места, которое бронируется только по телефону.
class _PhoneOnlySheet extends StatelessWidget {
  const _PhoneOnlySheet({required this.table, required this.contacts});
  final HallTable table;
  final List<Contact> contacts;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
            Row(children: [
              Container(
                width: 52,
                height: 52,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: C.gold, borderRadius: BorderRadius.circular(14)),
                child: Text(table.id, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: Color(0xFF2A1D05))),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(table.displayName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                  Text('${table.zone} · ${table.guestsText}', style: const TextStyle(color: C.muted, fontSize: 14)),
                ]),
              ),
            ]),
            const SizedBox(height: 16),
            _Contacts(contacts),
            const SizedBox(height: 12),
            TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(tr('app.otherPlace'))),
          ]),
        ),
      );
}

class _Contacts extends StatelessWidget {
  const _Contacts(this.contacts);
  final List<Contact> contacts;

  Future<void> _openWhatsApp(BuildContext context, String phone) async {
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    var ok = false;
    try {
      ok = await launchUrl(Uri.parse('https://wa.me/$digits'), mode: LaunchMode.externalApplication);
    } catch (_) {
      // не удалось открыть WhatsApp — покажем номер
    }
    if (!ok && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(phone)));
    }
  }

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: C.surface2, borderRadius: BorderRadius.circular(12), border: Border.all(color: C.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(tr('neg.text'), style: const TextStyle(color: C.muted, fontSize: 13.5, height: 1.4)),
          for (final c in contacts) ...[
            const SizedBox(height: 8),
            Material(
              color: C.surface,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10), side: const BorderSide(color: C.line)),
              child: InkWell(
                borderRadius: BorderRadius.circular(10),
                onTap: () => _openWhatsApp(context, c.phone),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  child: Row(children: [
                    const CircleAvatar(
                      radius: 17,
                      backgroundColor: Color(0x2625D366),
                      child: Icon(Icons.chat_rounded, size: 18, color: Color(0xFF25D366)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(c.phone, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                        Text('${c.name} · WhatsApp', style: const TextStyle(color: C.muted, fontSize: 12.5, fontWeight: FontWeight.w600)),
                      ]),
                    ),
                  ]),
                ),
              ),
            ),
          ],
        ]),
      );
}

class _LocationCard extends StatelessWidget {
  const _LocationCard();

  Future<void> _openMap(BuildContext context) async {
    final uri = Uri.parse(
      'https://www.google.com/maps/search/?api=1&query=%D0%91%D0%B0%D0%B7%D0%B0+%D0%BE%D1%82%D0%B4%D1%8B%D1%85%D0%B0+%D0%A4%D0%BE%D1%80%D0%B5%D0%BB%D1%8C+%D0%A2%D0%B0%D1%88-%D0%94%D0%BE%D0%B1%D0%BE',
    );
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Село Таш-Добо, улица Центральная, 1а')));
      }
    }
  }

  @override
  Widget build(BuildContext context) => BronCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            const Icon(Icons.location_on_outlined, color: C.gold),
            const SizedBox(width: 8),
            const Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Как добраться', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                Text('Село Таш-Добо, улица Центральная, 1а', style: TextStyle(color: C.muted, fontSize: 13)),
              ]),
            ),
          ]),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () => _openMap(context),
            icon: const Icon(Icons.map_outlined, size: 18),
            label: const Text('Открыть в Google Картах'),
          ),
        ]),
      );
}

class _Alert extends StatelessWidget {
  const _Alert(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: C.bookedSoft, borderRadius: BorderRadius.circular(12)),
        child: Text(text, style: const TextStyle(color: C.booked2, fontWeight: FontWeight.w600, fontSize: 13.5)),
      );
}

class _Meter extends StatelessWidget {
  const _Meter({required this.seated, required this.booked});
  final double seated, booked;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(99),
        child: Container(
          width: 90,
          height: 8,
          color: C.line,
          child: Row(children: [
            Container(width: 90 * seated, color: C.seated),
            Container(width: 90 * booked, color: C.booked),
          ]),
        ),
      );
}

class _ErrorView extends StatelessWidget {
  const _ErrorView({required this.message, required this.onRetry, required this.onSettings});
  final String message;
  final VoidCallback onRetry, onSettings;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off_rounded, size: 56, color: C.muted),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Text(tr('app.serverIs', {'url': Api.I.baseUrl}), textAlign: TextAlign.center, style: const TextStyle(color: C.muted)),
            const SizedBox(height: 20),
            FilledButton(onPressed: onRetry, child: Text(tr('app.retry'))),
            const SizedBox(height: 8),
            OutlinedButton(onPressed: onSettings, child: Text(tr('app.changeServer'))),
          ]),
        ),
      );
}

/// Общие мелочи для других экранов.
class Ui {
  static Widget alert(String text) => _Alert(text);
  static Widget stepper(String text, {VoidCallback? onMinus, VoidCallback? onPlus}) =>
      _Stepper(text: text, onMinus: onMinus, onPlus: onPlus);
  static Widget logo() => const _Logo();
  static Widget eyebrow(String text) => _Eyebrow(text);
}
