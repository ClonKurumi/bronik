// Цвета и тема приложения — те же, что в public/style.css.
import 'package:flutter/material.dart';

import 'i18n.dart';

class C {
  static const bg = Color(0xFFF5F1EA);
  static const surface = Color(0xFFFFFFFF);
  static const surface2 = Color(0xFFFAF7F2);
  static const ink = Color(0xFF1A1712);
  static const ink2 = Color(0xFF3A352D);
  static const muted = Color(0xFF847C70);
  static const line = Color(0xFFE7E0D4);
  static const line2 = Color(0xFFD9D0C1);

  static const gold = Color(0xFFE8A33D);
  static const goldDark = Color(0xFFC98418);
  static const goldSoft = Color(0xFFFBEFD9);

  static const free = Color(0xFFC7CAD0);
  static const free2 = Color(0xFFAEB2B9);
  static const freeText = Color(0xFF3B3E44);
  static const booked = Color(0xFFEC4A4A);
  static const booked2 = Color(0xFFC93636);
  static const bookedSoft = Color(0xFFFDE6E6);
  static const seated = Color(0xFF3A7BF5);
  static const seated2 = Color(0xFF2A5FCC);
  static const seatedSoft = Color(0xFFE3ECFE);
  static const green = Color(0xFF2E9E5B);

  static const floor = Color(0xFFF4EFE7);
  static const floorDot = Color(0xFFE2D9CB);
  static const wall = Color(0xFFDDD4C5);
  static const chair = Color(0xFFE9E2D6);
  static const decor = Color(0xFFEBE4D8);
  static const decorText = Color(0xFF9A9184);
  static const window = Color(0xFFA9CDF2);
}

ThemeData buildTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: C.gold,
      primary: C.ink,
      onPrimary: Colors.white,
      secondary: C.gold,
      surface: C.surface,
    ),
    scaffoldBackgroundColor: C.bg,
  );
  return base.copyWith(
    appBarTheme: const AppBarTheme(
      backgroundColor: C.bg,
      foregroundColor: C.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
    ),
    cardTheme: CardThemeData(
      color: C.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: C.line),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: C.ink,
        foregroundColor: Colors.white,
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: C.ink,
        minimumSize: const Size.fromHeight(48),
        side: const BorderSide(color: C.line2),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: C.surface2,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: C.line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: C.line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: C.gold, width: 2),
      ),
    ),
    snackBarTheme: const SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: C.ink,
    ),
  );
}

/// Белая карточка с рамкой, как .card на сайте.
class BronCard extends StatelessWidget {
  const BronCard({super.key, required this.child, this.padding = const EdgeInsets.all(16)});
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Card(child: Padding(padding: padding, child: child));
}

/// Цветная точка + подпись (легенда схемы).
class LegendDot extends StatelessWidget {
  const LegendDot(this.color, this.label, {super.key});
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(width: 10, height: 10, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3))),
        const SizedBox(width: 6),
        Text(label, style: const TextStyle(fontSize: 12.5, color: C.ink2, fontWeight: FontWeight.w600)),
      ]);
}

class Legend extends StatelessWidget {
  const Legend({super.key, this.guestMode = false});
  final bool guestMode;

  @override
  Widget build(BuildContext context) => Wrap(spacing: 14, runSpacing: 6, children: [
        LegendDot(C.free2, tr('state.free')),
        LegendDot(C.booked, tr('state.booked')),
        if (!guestMode) LegendDot(C.seated, tr('state.seated')),
      ]);
}

/// Кнопка выбора языка в шапке.
class LangButton extends StatelessWidget {
  const LangButton({super.key});

  @override
  Widget build(BuildContext context) => PopupMenuButton<String>(
        tooltip: tr('nav.lang'),
        icon: const Icon(Icons.translate_rounded),
        initialValue: I18n.lang.value,
        onSelected: I18n.set,
        itemBuilder: (_) => [
          for (final e in langs.entries)
            CheckedPopupMenuItem(value: e.key, checked: e.key == I18n.lang.value, child: Text(e.value)),
        ],
      );
}
