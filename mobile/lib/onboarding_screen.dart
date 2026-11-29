// Онбординг: 3 экрана о том, что умеет приложение. Показывается только при первом запуске.
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'guest_screen.dart';
import 'i18n.dart';
import 'settings_screen.dart';
import 'theme.dart';

class Onboarding {
  Onboarding._();
  static const _key = 'onboarded';
  static late SharedPreferences _prefs;

  /// Онбординг уже пройден (или пропущен).
  static bool done = false;

  static void init(SharedPreferences prefs) {
    _prefs = prefs;
    done = prefs.getBool(_key) ?? false;
  }

  static Future<void> finish() async {
    done = true;
    await _prefs.setBool(_key, true);
  }
}

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _pc = PageController();
  int _page = 0;

  static const _pages = [
    (_HallArt(), 'onb.1.title', 'onb.1.text'),
    (_BookArt(), 'onb.2.title', 'onb.2.text'),
    (_HostArt(), 'onb.3.title', 'onb.3.text'),
  ];

  bool get _last => _page == _pages.length - 1;

  @override
  void dispose() {
    _pc.dispose();
    super.dispose();
  }

  Future<void> _finish() async {
    await Onboarding.finish();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(MaterialPageRoute<void>(
      builder: (_) => Api.I.baseUrl.isEmpty ? const SettingsScreen(firstRun: true) : const GuestScreen(),
    ));
  }

  void _next() => _pc.nextPage(duration: const Duration(milliseconds: 320), curve: Curves.easeOutCubic);

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: Column(children: [
            // верх: логотип, язык, «Пропустить»
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 8, 0),
              child: Row(children: [
                Ui.logo(),
                const Spacer(),
                const LangButton(),
                AnimatedOpacity(
                  opacity: _last ? 0 : 1,
                  duration: const Duration(milliseconds: 200),
                  child: TextButton(
                    onPressed: _last ? null : _finish,
                    style: TextButton.styleFrom(foregroundColor: C.muted),
                    child: Text(tr('onb.skip'), style: const TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ),
              ]),
            ),
            Expanded(
              child: PageView(
                controller: _pc,
                onPageChanged: (i) => setState(() => _page = i),
                children: [
                  for (final (art, title, text) in _pages)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(24, 16, 24, 0),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Expanded(child: Center(child: art)),
                        const SizedBox(height: 28),
                        Text(tr(title),
                            style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, height: 1.15, color: C.ink)),
                        const SizedBox(height: 12),
                        Text(tr(text), style: const TextStyle(fontSize: 16, height: 1.45, color: C.muted)),
                      ]),
                    ),
                ],
              ),
            ),
            // низ: точки и кнопка
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 20),
              child: Row(children: [
                for (var i = 0; i < _pages.length; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 250),
                    margin: const EdgeInsets.only(right: 6),
                    width: i == _page ? 24 : 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: i == _page ? C.gold : C.line2,
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                const Spacer(),
                SizedBox(
                  height: 52,
                  child: FilledButton(
                    style: FilledButton.styleFrom(
                      minimumSize: const Size(0, 52),
                      padding: const EdgeInsets.symmetric(horizontal: 28),
                      backgroundColor: _last ? C.gold : C.ink,
                      foregroundColor: _last ? const Color(0xFF2A1D05) : Colors.white,
                    ),
                    onPressed: _last ? _finish : _next,
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      Text(_last ? tr('onb.start') : tr('onb.next')),
                      const SizedBox(width: 8),
                      const Icon(Icons.arrow_forward_rounded, size: 20),
                    ]),
                  ),
                ),
              ]),
            ),
          ]),
        ),
      );
}

// ---------- иллюстрации (рисуются виджетами, без картинок) ----------

class _ArtCard extends StatelessWidget {
  const _ArtCard({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => AspectRatio(
        aspectRatio: 1,
        child: Container(
          decoration: BoxDecoration(
            color: C.ink,
            borderRadius: BorderRadius.circular(32),
            boxShadow: [BoxShadow(color: C.ink.withValues(alpha: 0.18), blurRadius: 30, offset: const Offset(0, 14))],
          ),
          padding: const EdgeInsets.all(26),
          child: child,
        ),
      );
}

Widget _spot(Color c, {double w = 1, double h = 1, Widget? child}) => Expanded(
      flex: (w * 10).round(),
      child: AspectRatio(
        aspectRatio: w / h,
        child: Container(
          margin: const EdgeInsets.all(5),
          decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(10)),
          child: child,
        ),
      ),
    );

/// Схема зала: свободные, забронированные и занятые места; одно выбрано.
class _HallArt extends StatelessWidget {
  const _HallArt();

  @override
  Widget build(BuildContext context) {
    const free = Color(0xFF4B4E56);
    return _ArtCard(
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Row(children: [_spot(free, w: 2.2), _spot(C.booked), _spot(free)]),
        Row(children: [
          _spot(free),
          _spot(C.gold, child: const Icon(Icons.touch_app_rounded, color: Color(0xFF2A1D05))),
          _spot(C.seated),
          _spot(free),
        ]),
        Row(children: [_spot(C.seated, w: 1.6), _spot(free), _spot(C.booked, w: 1.6)]),
        const SizedBox(height: 14),
        const Wrap(spacing: 12, runSpacing: 6, alignment: WrapAlignment.center, children: [
          _Dot(free), _Dot(C.booked), _Dot(C.seated),
        ]),
      ]),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot(this.color);
  final Color color;

  @override
  Widget build(BuildContext context) =>
      Container(width: 28, height: 8, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(99)));
}

/// Бронь: билет с галочкой, датой и временем.
class _BookArt extends StatelessWidget {
  const _BookArt();

  @override
  Widget build(BuildContext context) => _ArtCard(
        child: Center(
          child: Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: const Color(0xFF26231D), borderRadius: BorderRadius.circular(22)),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Container(
                width: 64,
                height: 64,
                decoration: const BoxDecoration(color: C.green, shape: BoxShape.circle),
                child: const Icon(Icons.check_rounded, color: Colors.white, size: 40),
              ),
              const SizedBox(height: 16),
              Row(mainAxisSize: MainAxisSize.min, children: [
                _Pill(Icons.event_rounded, tr('date.today')),
                const SizedBox(width: 8),
                const _Pill(Icons.schedule_rounded, '19:00'),
              ]),
              const SizedBox(height: 14),
              const Text('A3F9C2', style: TextStyle(color: C.gold, fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: 4)),
            ]),
          ),
        ),
      );
}

class _Pill extends StatelessWidget {
  const _Pill(this.icon, this.text);
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(color: const Color(0xFF34302A), borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 16, color: C.gold),
          const SizedBox(width: 6),
          Text(text, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
        ]),
      );
}

/// Панель хостес: таймер посадки и кнопка «Гости пришли».
class _HostArt extends StatelessWidget {
  const _HostArt();

  @override
  Widget build(BuildContext context) => _ArtCard(
        child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            const Icon(Icons.schedule_rounded, color: C.seated),
            const SizedBox(width: 8),
            Expanded(
              child: Text(tr('admin.timer'),
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800), overflow: TextOverflow.ellipsis),
            ),
          ]),
          const SizedBox(height: 14),
          const Center(
            child: Text('01:24:05',
                style: TextStyle(
                    color: Colors.white, fontSize: 42, fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(99),
            child: const LinearProgressIndicator(value: 0.7, minHeight: 8, color: C.seated, backgroundColor: Color(0xFF34302A)),
          ),
          const SizedBox(height: 18),
          Container(
            height: 48,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: C.seated, borderRadius: BorderRadius.circular(14)),
            child: Text(tr('admin.arrived'), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 16)),
          ),
        ]),
      );
}
