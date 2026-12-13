// Работа с сервером Bron: те же /api/... что использует сайт.
// Вход в панель держится на cookie bron_admin — сохраняем его сами.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import 'i18n.dart';

class ApiException implements Exception {
  ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}

/// Вход истёк или его не было.
class UnauthorizedException extends ApiException {
  UnauthorizedException(super.message);
}

class Api {
  Api._();
  static final Api I = Api._();

  static const defaultServer = 'https://bronik.onrender.com';
  static const _kServer = 'server';
  static const _kCookie = 'cookie';
  static const _cookieName = 'bron_admin';

  late SharedPreferences _prefs;
  final _client = http.Client();
  String baseUrl = defaultServer;
  String? _cookie;

  bool get loggedIn => _cookie != null;

  Future<void> init() async {
    _prefs = await SharedPreferences.getInstance();
    final saved = _prefs.getString(_kServer) ?? '';
    baseUrl = saved.isNotEmpty ? saved : defaultServer;
    _cookie = _prefs.getString(_kCookie);
  }

  /// Приводит введённый адрес к виду http://host:port без слеша в конце.
  static String normalizeUrl(String raw) {
    var s = raw.trim();
    if (s.isEmpty) return s;
    if (!s.startsWith('http://') && !s.startsWith('https://')) s = 'http://$s';
    while (s.endsWith('/')) {
      s = s.substring(0, s.length - 1);
    }
    return s;
  }

  Future<void> setServer(String url) async {
    baseUrl = normalizeUrl(url);
    await _prefs.setString(_kServer, baseUrl);
  }

  Future<void> _setCookie(String? v) async {
    _cookie = v;
    if (v == null) {
      await _prefs.remove(_kCookie);
    } else {
      await _prefs.setString(_kCookie, v);
    }
  }

  Future<dynamic> get(String path, {String? server}) => request('GET', path, server: server);
  Future<dynamic> post(String path, [Object? body]) => request('POST', path, body: body);
  Future<dynamic> patch(String path, [Object? body]) => request('PATCH', path, body: body);

  Future<dynamic> request(String method, String path, {Object? body, String? server}) async {
    final base = server ?? baseUrl;
    if (base.isEmpty) throw ApiException(tr('app.noServer'));
    final req = http.Request(method, Uri.parse('$base$path'));
    req.headers['Content-Type'] = 'application/json';
    req.headers['X-Lang'] = I18n.lang.value;
    if (_cookie != null) req.headers['Cookie'] = _cookie!;
    if (body != null) req.body = jsonEncode(body);

    final http.Response res;
    try {
      res = await http.Response.fromStream(await _client.send(req).timeout(const Duration(seconds: 10)));
    } on TimeoutException {
      throw ApiException(tr('app.timeout'));
    } on SocketException {
      throw ApiException(tr('app.noConnect'));
    } on http.ClientException {
      throw ApiException(tr('app.noConnect'));
    } on FormatException {
      throw ApiException(tr('app.badUrl'));
    } on ArgumentError {
      throw ApiException(tr('app.badUrl'));
    }

    // Сервер выдал или стёр cookie входа
    final setCookie = res.headers['set-cookie'];
    if (setCookie != null) {
      final m = RegExp('$_cookieName=([^;]*)').firstMatch(setCookie);
      if (m != null) await _setCookie(m.group(1)!.isEmpty ? null : '$_cookieName=${m.group(1)}');
    }

    dynamic data;
    try {
      data = jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      data = <String, dynamic>{};
    }
    final err = data is Map && data['error'] is String ? data['error'] as String : null;
    if (res.statusCode == 401 && path != '/api/login') {
      await _setCookie(null);
      throw UnauthorizedException(err ?? tr('app.loginRequired'));
    }
    if (res.statusCode >= 400) throw ApiException(err ?? tr('app.requestFailed', {'code': res.statusCode}));
    return data;
  }

  Future<void> logout() async {
    try {
      await post('/api/logout');
    } catch (_) {}
    await _setCookie(null);
  }

  /// Живые обновления (Server-Sent Events). При обрыве переподключается сама.
  LiveUpdates live(void Function(String restaurantId) onUpdate) {
    final l = LiveUpdates._(this, onUpdate);
    l._run();
    return l;
  }
}

class LiveUpdates {
  LiveUpdates._(this._api, this._onUpdate);
  final Api _api;
  final void Function(String restaurantId) _onUpdate;
  http.Client? _c;
  bool _closed = false;

  Future<void> _run() async {
    var first = true;
    while (!_closed) {
      try {
        _c = http.Client();
        final res = await _c!.send(http.Request('GET', Uri.parse('${_api.baseUrl}/api/events')));
        // после переподключения данные могли устареть — обновим
        if (!first) _onUpdate('');
        first = false;
        await for (final line in res.stream.transform(utf8.decoder).transform(const LineSplitter())) {
          if (_closed) break;
          if (!line.startsWith('data:')) continue;
          try {
            final msg = jsonDecode(line.substring(5).trim());
            _onUpdate((msg is Map ? msg['restaurantId'] as String? : null) ?? '');
          } catch (_) {}
        }
      } catch (_) {
        // сеть пропала — попробуем позже
      }
      _c?.close();
      if (!_closed) await Future<void>.delayed(const Duration(seconds: 3));
    }
  }

  void close() {
    _closed = true;
    _c?.close();
  }
}
