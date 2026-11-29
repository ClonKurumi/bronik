// Схема зала — повторяет renderHall() из src/client/hall.ts.
// Координаты столов — в системе 800×520 (как SVG на сайте), поля по 14 с каждой стороны.
import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'i18n.dart';
import 'models.dart';
import 'theme.dart';

const _vbX = -14.0, _vbY = -14.0, _vbW = 828.0, _vbH = 548.0;

class HallView extends StatefulWidget {
  const HallView({
    super.key,
    required this.restaurant,
    required this.states,
    this.selected,
    this.onSelect,
  });

  final Restaurant restaurant;
  final List<TableStatus> states;
  final String? selected;
  final ValueChanged<HallTable>? onSelect;

  @override
  State<HallView> createState() => _HallViewState();
}

class _HallViewState extends State<HallView> {
  final _tc = TransformationController();
  bool _zoomed = false;

  @override
  void initState() {
    super.initState();
    _tc.addListener(() {
      final z = _tc.value.getMaxScaleOnAxis() > 1.01;
      if (z != _zoomed) setState(() => _zoomed = z);
    });
  }

  @override
  void dispose() {
    _tc.dispose();
    super.dispose();
  }

  HallTable? _hit(Offset p) {
    for (final t in widget.restaurant.tables.reversed) {
      if (t.round) {
        if ((p - Offset(t.x, t.y)).distance <= t.r + 12) return t;
      } else {
        if ((p.dx - t.x).abs() <= t.w / 2 + 12 && (p.dy - t.y).abs() <= t.h / 2 + 12) return t;
      }
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final byId = {for (final s in widget.states) s.id: s};
    return Stack(children: [
      AspectRatio(
        aspectRatio: _vbW / _vbH,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: InteractiveViewer(
            transformationController: _tc,
            minScale: 1,
            maxScale: 3,
            // пока зал не увеличен, свайп прокручивает страницу
            panEnabled: _zoomed,
            child: LayoutBuilder(builder: (context, c) {
              final k = c.maxWidth / _vbW;
              return GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTapUp: widget.onSelect == null
                    ? null
                    : (d) {
                        final t = _hit(d.localPosition / k + const Offset(_vbX, _vbY));
                        if (t != null) widget.onSelect!(t);
                      },
                child: CustomPaint(
                  size: Size(c.maxWidth, c.maxHeight),
                  painter: _HallPainter(widget.restaurant, byId, widget.selected),
                ),
              );
            }),
          ),
        ),
      ),
      if (_zoomed)
        Positioned(
          right: 6,
          top: 6,
          child: Material(
            color: C.surface,
            shape: const CircleBorder(side: BorderSide(color: C.line)),
            child: IconButton(
              visualDensity: VisualDensity.compact,
              tooltip: tr('app.zoomOut'),
              icon: const Icon(Icons.zoom_out_map, size: 20),
              onPressed: () => _tc.value = Matrix4.identity(),
            ),
          ),
        ),
    ]);
  }
}

class _HallPainter extends CustomPainter {
  _HallPainter(this.r, this.byId, this.selected);
  final Restaurant r;
  final Map<String, TableStatus> byId;
  final String? selected;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / _vbW;
    canvas.scale(k);
    canvas.translate(-_vbX, -_vbY);

    // пол, точки, стены
    final floor = RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 800, 520), const Radius.circular(16));
    canvas.drawRRect(floor, Paint()..color = C.floor);
    canvas.save();
    canvas.clipRRect(floor);
    final dot = Paint()..color = C.floorDot;
    for (double y = 2; y < 520; y += 22) {
      for (double x = 2; x < 800; x += 22) {
        canvas.drawCircle(Offset(x, y), 1.3, dot);
      }
    }
    canvas.restore();
    canvas.drawRRect(
        floor,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 6
          ..color = C.wall);

    for (final d in r.decor) {
      _decor(canvas, d);
    }
    for (final t in r.tables) {
      _table(canvas, t, byId[t.id] ?? TableStatus.free(t.id));
    }
  }

  void _decor(Canvas canvas, Decor d) {
    final rect = Rect.fromLTWH(d.x, d.y, d.w, d.h);
    final rr = RRect.fromRectAndRadius(rect, Radius.circular(d.type == 'zone' ? 18 : d.type == 'bar' ? 12 : 3));
    switch (d.type) {
      case 'zone':
        canvas.drawPath(
            _dashed(Path()..addRRect(rr), 2, 7),
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = 2.5
              ..strokeCap = StrokeCap.round
              ..color = C.decorText.withValues(alpha: 0.55));
      case 'bar':
        canvas.drawRRect(rr, Paint()..color = C.decor);
        canvas.drawRRect(
            rr,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.5
              ..color = C.line2);
      case 'window':
        canvas.drawRRect(rr, Paint()..color = C.window);
      case 'entrance':
        canvas.drawRRect(rr, Paint()..color = C.surface);
      default:
        canvas.drawRRect(rr, Paint()..color = C.decor);
    }
    final label = d.label;
    if (label == null) return;
    final style = const TextStyle(
        color: C.decorText, fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 1);
    final text = label.toUpperCase();
    final vertical = d.h > d.w * 2;
    if (d.type == 'zone') {
      _text(canvas, text, d.x + 16, d.y + d.h - 14, style, align: -1);
    } else if (d.type == 'bar') {
      _text(canvas, text, d.x + d.w / 2, d.y + d.h / 2 + 4, style);
    } else if (vertical) {
      final left = d.x < 400;
      _text(canvas, text, d.x + (left ? 22 : -10), d.y + d.h / 2, style, align: left ? -1 : 1);
    } else {
      _text(canvas, text, d.x + d.w / 2, d.y < 260 ? d.y + d.h + 18 : d.y - 10, style);
    }
  }

  void _table(Canvas canvas, HallTable t, TableStatus s) {
    final sel = selected == t.id;
    final (Color fill, Color stroke, Color chairFill, Color chairStroke) = switch (s.state) {
      TState.free => (C.free, C.free2, C.chair, C.line2),
      TState.booked => (C.booked, C.booked2, C.bookedSoft, C.booked.withValues(alpha: 0.4)),
      TState.seated => (C.seated, C.seated2, C.seatedSoft, C.seated.withValues(alpha: 0.4)),
    };

    // стулья
    final cf = Paint()..color = chairFill;
    final cs = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1
      ..color = chairStroke;
    final n = t.chairs ? t.seats : 0;
    if (t.round) {
      for (var i = 0; i < n; i++) {
        final a = math.pi * 2 * i / n - math.pi / 2;
        final dd = t.r + 11;
        canvas.save();
        canvas.translate(t.x + math.cos(a) * dd, t.y + math.sin(a) * dd);
        canvas.rotate(a + math.pi / 2);
        final rr = RRect.fromRectAndRadius(Rect.fromCenter(center: Offset.zero, width: 18, height: 12), const Radius.circular(5));
        canvas.drawRRect(rr, cf);
        canvas.drawRRect(rr, cs);
        canvas.restore();
      }
    } else {
      final perSide = (n / 2).ceil();
      for (var i = 0; i < n; i++) {
        final top = i < perSide;
        final count = top ? perSide : n - perSide;
        final idx = top ? i : i - perSide;
        final cx = t.x - t.w / 2 + (t.w / (count + 1)) * (idx + 1);
        final cy = top ? t.y - t.h / 2 - 11 : t.y + t.h / 2 + 11;
        final rr = RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(cx, cy), width: 20, height: 12), const Radius.circular(5));
        canvas.drawRRect(rr, cf);
        canvas.drawRRect(rr, cs);
      }
    }

    // кольцо выбора
    if (sel) {
      final ring = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5
        ..color = C.gold;
      if (t.round) {
        canvas.drawCircle(Offset(t.x, t.y), t.r + 6, ring);
      } else {
        canvas.drawRRect(
            RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(t.x, t.y), width: t.w + 12, height: t.h + 12), const Radius.circular(16)),
            ring);
      }
    }

    // сам стол с тенью
    final shadow = Paint()
      ..color = const Color(0xFF2A1D05).withValues(alpha: 0.18)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 3.5);
    final f = Paint()..color = sel ? C.gold : fill;
    final st = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2
      ..color = sel ? C.goldDark : stroke;
    if (t.round) {
      canvas.drawCircle(Offset(t.x, t.y + 3), t.r, shadow);
      canvas.drawCircle(Offset(t.x, t.y), t.r, f);
      canvas.drawCircle(Offset(t.x, t.y), t.r, st);
    } else {
      final rr = RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(t.x, t.y), width: t.w, height: t.h), const Radius.circular(12));
      canvas.drawRRect(rr.shift(const Offset(0, 3)), shadow);
      canvas.drawRRect(rr, f);
      canvas.drawRRect(rr, st);
    }

    // подписи
    final color = sel ? const Color(0xFF2A1D05) : s.state == TState.free ? C.freeText : Colors.white;
    final small = t.round && t.r < 30;
    _text(canvas, t.name ?? t.id, t.x, t.y + (small ? 5 : -1), TextStyle(color: color, fontSize: 14, fontWeight: FontWeight.w800));
    if (!small) {
      _text(canvas, t.seatsText, t.x, t.y + 15,
          TextStyle(color: color.withValues(alpha: 0.85), fontSize: 10.5, fontWeight: FontWeight.w600));
    }
  }

  /// Текст по базовой линии, как `<text>` в SVG. align: -1 слева, 0 по центру, 1 справа.
  void _text(Canvas c, String s, double x, double baseline, TextStyle style, {int align = 0}) {
    final tp = TextPainter(text: TextSpan(text: s, style: style), textDirection: TextDirection.ltr)..layout();
    final base = tp.computeDistanceToActualBaseline(TextBaseline.alphabetic);
    final dx = align < 0 ? x : align > 0 ? x - tp.width : x - tp.width / 2;
    tp.paint(c, Offset(dx, baseline - base));
  }

  Path _dashed(Path src, double dash, double gap) {
    final out = Path();
    for (final m in src.computeMetrics()) {
      for (double d = 0; d < m.length; d += dash + gap) {
        out.addPath(m.extractPath(d, math.min(d + dash, m.length)), Offset.zero);
      }
    }
    return out;
  }

  @override
  bool shouldRepaint(covariant _HallPainter old) => true;
}
