// Панель хостес: зал «сейчас», брони на сегодня, посадка гостей (как public/admin.html).
import 'dart:async';

import 'package:flutter/material.dart';

import 'api.dart';
import 'guest_screen.dart' show Ui;
import 'hall.dart';
import 'i18n.dart';
import 'login_screen.dart';
import 'models.dart';
import 'theme.dart';
import 'utils.dart';

enum _Tab { all, booked, seated, closed }

String _tabLabel(_Tab k) => tr('tab.${k.name}');
String _statusLabel(String s) => const {'booked', 'seated', 'done', 'cancelled'}.contains(s) ? tr('status.$s') : s;
String _actMsg(String act) => tr('toast.$act');

class AdminScreen extends StatefulWidget {
  const AdminScreen({super.key});

  @override
  State<AdminScreen> createState() => _AdminScreenState();
}

class _AdminScreenState extends State<AdminScreen> {
  Restaurant? _r;
  List<TableStatus> _states = [];
  List<Booking> _bookings = [];
  String? _selectedId;
  _Tab _tab = _Tab.all;
  String? _error;
  DateTime _now = DateTime.now();
  LiveUpdates? _live;
  Timer? _minuteTimer;
  final _panelKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    _live?.close();
    _minuteTimer?.cancel();
    super.dispose();
  }

  Future<void> _init() async {
    setState(() => _error = null);
    try {
      final data = await Api.I.get('/api/restaurants') as Map<String, dynamic>;
      _r = Restaurant.fromJson((data['restaurants'] as List).first as Map<String, dynamic>);
      await _load();
      _live?.close();
      _live = Api.I.live((rid) {
        if (rid.isEmpty || rid == _r?.id) _load();
      });
      // раз в минуту обновляем часы и статусы (брони наступают по времени)
      _minuteTimer?.cancel();
      _minuteTimer = Timer.periodic(const Duration(minutes: 1), (_) {
        setState(() => _now = DateTime.now());
        _load();
      });
    } on UnauthorizedException catch (e) {
      _toLogin(e.message);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  Future<void> _load() async {
    final r = _r;
    if (r == null) return;
    try {
      final res = await Future.wait([
        Api.I.get('/api/tables?restaurant=${r.id}'), // без даты — значит «сейчас»
        Api.I.get('/api/bookings?restaurant=${r.id}&date=${todayStr()}'),
      ]);
      if (!mounted) return;
      setState(() {
        _states = ((res[0] as Map)['tables'] as List).map((e) => TableStatus.fromJson(e as Map<String, dynamic>)).toList();
        _bookings = ((res[1] as Map)['bookings'] as List).map((e) => Booking.fromJson(e as Map<String, dynamic>)).toList();
        _now = DateTime.now();
        _error = null;
      });
    } on UnauthorizedException catch (e) {
      _toLogin(e.message);
    } catch (e) {
      if (mounted) _snack(e.toString());
    }
  }

  void _toLogin(String msg) {
    if (!mounted) return;
    _live?.close();
    _minuteTimer?.cancel();
    Navigator.of(context).pushReplacement(MaterialPageRoute<void>(builder: (_) => LoginScreen(message: msg)));
  }

  void _snack(String msg) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _run(Future<dynamic> Function() fn, String msg) async {
    try {
      await fn();
      _snack(msg);
      await _load();
    } on UnauthorizedException catch (e) {
      _toLogin(e.message);
    } catch (e) {
      _snack(e.toString());
    }
  }

  Future<void> _logout() async {
    await Api.I.logout();
    if (mounted) Navigator.of(context).pop();
  }

  void _select(String tableId, {bool scroll = false}) {
    setState(() => _selectedId = tableId);
    if (scroll) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _panelKey.currentContext;
        if (ctx != null) Scrollable.ensureVisible(ctx, duration: const Duration(milliseconds: 300), alignment: 0.1);
      });
    }
  }

  bool _inTab(Booking b, _Tab k) => switch (k) {
        _Tab.all => true,
        _Tab.closed => b.status == 'done' || b.status == 'cancelled',
        _Tab.booked => b.status == 'booked',
        _Tab.seated => b.status == 'seated',
      };

  @override
  Widget build(BuildContext context) {
    final r = _r;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(r?.name ?? tr('admin.hall'), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18), overflow: TextOverflow.ellipsis),
          Text('${pad(_now.hour)}:${pad(_now.minute)} · ${formatLongToday(_now)}',
              style: const TextStyle(color: C.muted, fontSize: 12.5, fontWeight: FontWeight.w600)),
        ]),
        actions: [
          const LangButton(),
          IconButton(tooltip: tr('admin.logout'), icon: const Icon(Icons.logout_rounded), onPressed: _logout),
          const SizedBox(width: 4),
        ],
      ),
      body: _error != null && r == null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text(_error!, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 16),
                  FilledButton(onPressed: _init, child: Text(tr('app.retry'))),
                ]),
              ),
            )
          : r == null
              ? const Center(child: CircularProgressIndicator())
              : RefreshIndicator(onRefresh: _load, child: _content(r)),
    );
  }

  Widget _content(Restaurant r) {
    final c = {for (final s in TState.values) s: 0};
    for (final s in _states) {
      c[s.state] = c[s.state]! + 1;
    }
    final n = _states.isEmpty ? 1 : _states.length;
    final load = ((c[TState.booked]! + c[TState.seated]!) / n * 100).round();
    final list = _bookings.where((b) => _inTab(b, _tab)).toList();

    return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 32), children: [
      Ui.eyebrow(tr('admin.online')),
      const SizedBox(height: 12),
      Row(children: [
        Expanded(child: _Stat(tr('admin.statFree'), '${c[TState.free]}', [(C.free2, c[TState.free]! / n)])),
        const SizedBox(width: 8),
        Expanded(child: _Stat(tr('admin.statBooked'), '${c[TState.booked]}', [(C.booked, c[TState.booked]! / n)])),
      ]),
      const SizedBox(height: 8),
      Row(children: [
        Expanded(child: _Stat(tr('admin.statSeated'), '${c[TState.seated]}', [(C.seated, c[TState.seated]! / n)])),
        const SizedBox(width: 8),
        Expanded(
            child: _Stat(tr('admin.statLoad'), '$load%', [(C.seated, c[TState.seated]! / n), (C.booked, c[TState.booked]! / n)])),
      ]),
      const SizedBox(height: 16),
      BronCard(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(tr('admin.plan'), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          Text(tr('admin.planSub'), style: const TextStyle(color: C.muted, fontSize: 13.5)),
          const SizedBox(height: 10),
          const Legend(),
          const SizedBox(height: 12),
          HallView(restaurant: r, states: _states, selected: _selectedId, onSelect: (t) => _select(t.id, scroll: true)),
        ]),
      ),
      const SizedBox(height: 16),
      KeyedSubtree(key: _panelKey, child: _panel(r)),
      const SizedBox(height: 16),
      BronCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(tr('admin.today'), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          const SizedBox(height: 10),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              for (final k in _Tab.values)
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text('${_tabLabel(k)}  ${_bookings.where((b) => _inTab(b, k)).length}'),
                    selected: _tab == k,
                    showCheckmark: false,
                    selectedColor: C.ink,
                    labelStyle: TextStyle(fontWeight: FontWeight.w700, color: _tab == k ? Colors.white : C.ink2),
                    backgroundColor: C.surface2,
                    side: BorderSide(color: _tab == k ? C.ink : C.line),
                    shape: const StadiumBorder(),
                    onSelected: (_) => setState(() => _tab = k),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 8),
          if (list.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Center(child: Text(tr('admin.empty'), style: const TextStyle(color: C.muted))),
            )
          else
            for (final b in list)
              _BookingRow(b,
                  place: r.tables.where((t) => t.id == b.tableId).firstOrNull?.displayName ?? tr('table', {'id': b.tableId}),
                  onTap: () => _select(b.tableId, scroll: true)),
        ]),
      ),
    ]);
  }

  Widget _panel(Restaurant r) {
    final t = r.tables.where((x) => x.id == _selectedId).firstOrNull;
    final s = t == null ? null : _states.where((x) => x.id == t.id).firstOrNull;
    if (t == null || s == null) {
      return BronCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(tr('admin.noTable'), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Text(tr('admin.noTableText'), style: const TextStyle(color: C.muted, fontSize: 14)),
        ]),
      );
    }
    final b = _bookings.where((x) => x.id == s.bookingId).firstOrNull;
    return _TablePanel(
      key: ValueKey('${t.id}-${s.state}-${s.bookingId}'),
      restaurant: r,
      table: t,
      status: s,
      booking: b,
      onRun: _run,
    );
  }
}

class _TablePanel extends StatefulWidget {
  const _TablePanel({
    super.key,
    required this.restaurant,
    required this.table,
    required this.status,
    required this.booking,
    required this.onRun,
  });
  final Restaurant restaurant;
  final HallTable table;
  final TableStatus status;
  final Booking? booking;
  final Future<void> Function(Future<dynamic> Function() fn, String msg) onRun;

  @override
  State<_TablePanel> createState() => _TablePanelState();
}

class _TablePanelState extends State<_TablePanel> {
  late int _walkin = widget.table.defaultGuests;
  bool _busy = false;

  Future<void> _do(Future<dynamic> Function() fn, String msg) async {
    setState(() => _busy = true);
    await widget.onRun(fn, msg);
    if (mounted) setState(() => _busy = false);
  }

  void _patch(String act) => _do(() => Api.I.patch('/api/bookings/${widget.booking!.id}', {'status': act}), _actMsg(act));

  @override
  Widget build(BuildContext context) {
    final t = widget.table, s = widget.status, b = widget.booking;
    final children = <Widget>[
      Row(children: [
        Expanded(child: Text(t.displayName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
        _StateBadge(s.state),
      ]),
      const SizedBox(height: 2),
      Text('${t.zone} · ${t.seatsText}', style: const TextStyle(color: C.muted, fontSize: 14)),
      const SizedBox(height: 14),
    ];

    if (b != null) {
      children.add(Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: C.surface2, borderRadius: BorderRadius.circular(12), border: Border.all(color: C.line)),
        child: Row(children: [
          CircleAvatar(
            backgroundColor: C.goldSoft,
            foregroundColor: C.goldDark,
            child: Text(initials(b.name), style: const TextStyle(fontWeight: FontWeight.w800)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(b.name, style: const TextStyle(fontWeight: FontWeight.w800)),
              Text('${b.time} · ${guestsShort(b.guests)}${b.phone.isNotEmpty ? ' · ${b.phone}' : ''}',
                  style: const TextStyle(color: C.muted, fontSize: 13)),
            ]),
          ),
        ]),
      ));
      children.add(const SizedBox(height: 14));
    }

    if (s.state == TState.seated) {
      final iso = b?.seatedAt ?? s.seatedAt ?? b?.createdAt;
      final ms = parseSeatedMs(iso, b?.date, b?.time) ?? DateTime.now().millisecondsSinceEpoch;
      children.add(_SeatedTimer(seatedMs: ms));
      children.add(const SizedBox(height: 14));
    }

    if (s.state == TState.free) {
      children.add(Row(children: [
        Expanded(
          child: Ui.stepper(trn('n.guestsShort', _walkin),
              onMinus: _walkin > t.minGuests ? () => setState(() => _walkin--) : null,
              onPlus: _walkin < t.seats ? () => setState(() => _walkin++) : null),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: FilledButton(
            style: FilledButton.styleFrom(backgroundColor: C.seated),
            onPressed: _busy
                ? null
                : () => _do(
                    () => Api.I.post('/api/walkin', {'restaurantId': widget.restaurant.id, 'tableId': t.id, 'guests': _walkin}),
                    tr('toast.seatedWalkin')),
            child: Text(tr('admin.seat')),
          ),
        ),
      ]));
    } else if (b != null && s.state == TState.booked) {
      children.addAll([
        FilledButton(
          style: FilledButton.styleFrom(backgroundColor: C.seated),
          onPressed: _busy ? null : () => _patch('seated'),
          child: Text(tr('admin.arrived')),
        ),
        const SizedBox(height: 8),
        FilledButton(
          style: FilledButton.styleFrom(backgroundColor: C.bookedSoft, foregroundColor: C.booked2),
          onPressed: _busy ? null : () => _patch('cancelled'),
          child: Text(tr('admin.cancel')),
        ),
      ]);
    } else if (b != null) {
      children.add(FilledButton(onPressed: _busy ? null : () => _patch('done'), child: Text(tr('admin.free'))));
    }

    return BronCard(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children));
  }
}

/// Таймер «сколько гости сидят», тикает раз в секунду.
class _SeatedTimer extends StatefulWidget {
  const _SeatedTimer({required this.seatedMs});
  final int seatedMs;

  @override
  State<_SeatedTimer> createState() => _SeatedTimerState();
}

class _SeatedTimerState extends State<_SeatedTimer> {
  late final Timer _t;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _t.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final st = SeatingStats(widget.seatedMs);
    final color = st.isOverLimit ? C.booked2 : st.isWarning ? C.goldDark : C.seated2;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: C.seatedSoft, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Icon(Icons.schedule_rounded, color: C.seated2),
          const SizedBox(width: 8),
          Text(tr('admin.timer'), style: const TextStyle(fontWeight: FontWeight.w800)),
          const Spacer(),
          Text.rich(TextSpan(text: '${tr('admin.seatedAt')} ', children: [
            TextSpan(text: st.seatedTimeStr, style: const TextStyle(fontWeight: FontWeight.w800)),
          ]), style: const TextStyle(color: C.ink2, fontSize: 13.5)),
        ]),
        const SizedBox(height: 10),
        Center(
          child: Text(st.timerDigits,
              style: TextStyle(fontSize: 40, fontWeight: FontWeight.w800, color: color, fontFeatures: const [FontFeature.tabularFigures()])),
        ),
        Center(child: Text(tr('admin.atTable'), style: const TextStyle(color: C.muted, fontSize: 12.5))),
        const SizedBox(height: 12),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: LinearProgressIndicator(value: st.progress, minHeight: 8, color: color, backgroundColor: Colors.white),
        ),
        const SizedBox(height: 6),
        Row(children: [
          Text(tr('admin.limit'), style: const TextStyle(color: C.muted, fontSize: 12.5)),
          const Spacer(),
          Text(st.remainingText, style: TextStyle(color: color, fontWeight: FontWeight.w700, fontSize: 12.5)),
        ]),
      ]),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.label, this.value, this.bars);
  final String label, value;
  final List<(Color, double)> bars;

  @override
  Widget build(BuildContext context) => BronCard(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: const TextStyle(color: C.muted, fontSize: 12.5, fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(value, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(99),
            child: SizedBox(
              height: 6,
              child: LayoutBuilder(
                builder: (_, c) => Container(
                  color: C.line,
                  child: Row(children: [for (final (col, f) in bars) Container(width: c.maxWidth * f, color: col)]),
                ),
              ),
            ),
          ),
        ]),
      );
}

class _StateBadge extends StatelessWidget {
  const _StateBadge(this.state);
  final TState state;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (state) {
      TState.free => (C.line, C.freeText),
      TState.booked => (C.bookedSoft, C.booked2),
      TState.seated => (C.seatedSoft, C.seated2),
    };
    return _Badge(stateLabel(state), bg, fg);
  }
}

class _Badge extends StatelessWidget {
  const _Badge(this.text, this.bg, this.fg);
  final String text;
  final Color bg, fg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Text(text, style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: 12)),
      );
}

class _BookingRow extends StatelessWidget {
  const _BookingRow(this.b, {required this.place, required this.onTap});
  final Booking b;
  final String place;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (b.status) {
      'booked' => (C.bookedSoft, C.booked2),
      'seated' => (C.seatedSoft, C.seated2),
      _ => (C.line, C.muted),
    };
    String? seated;
    if (b.status == 'seated') {
      final ms = parseSeatedMs(b.seatedAt, b.date, b.time);
      if (ms != null) {
        final st = SeatingStats(ms);
        seated = tr('admin.chipSeated', {'time': st.seatedTimeStr, 'elapsed': st.elapsedFormatted});
      }
    }
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
        child: Row(children: [
          SizedBox(width: 52, child: Text(b.time, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(b.name, style: const TextStyle(fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis),
              Text('$place · ${guestsShort(b.guests)}', style: const TextStyle(color: C.muted, fontSize: 13)),
              if (seated != null)
                Padding(
                  padding: const EdgeInsets.only(top: 3),
                  child: Text('⏱ $seated', style: const TextStyle(color: C.seated2, fontSize: 12.5, fontWeight: FontWeight.w600)),
                ),
            ]),
          ),
          _Badge(_statusLabel(b.status), bg, fg),
        ]),
      ),
    );
  }
}
