// Адрес сервера Bron. Без него приложение не знает, куда ходить за данными.
import 'package:flutter/material.dart';

import 'api.dart';
import 'guest_screen.dart';
import 'i18n.dart';
import 'theme.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, this.firstRun = false});
  final bool firstRun;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late final _url = TextEditingController(text: Api.I.baseUrl);
  bool _busy = false;
  String? _err;

  @override
  void dispose() {
    _url.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final url = Api.normalizeUrl(_url.text);
    if (url.isEmpty) return setState(() => _err = tr('app.enterAddress'));
    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      // проверяем, что по адресу действительно сервер Bron
      final data = await Api.I.get('/api/restaurants', server: url);
      if (data is! Map || data['restaurants'] is! List) throw ApiException(tr('app.notBron'));
      await Api.I.setServer(url);
      if (!mounted) return;
      if (widget.firstRun) {
        Navigator.of(context).pushReplacement(MaterialPageRoute<void>(builder: (_) => const GuestScreen()));
      } else {
        Navigator.of(context).pop(true);
      }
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
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(tr('app.server'), style: const TextStyle(fontWeight: FontWeight.w800)), actions: const [LangButton()]),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          BronCard(
            padding: const EdgeInsets.all(20),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(widget.firstRun ? tr('app.connectTitle') : tr('app.serverTitle'),
                  style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              Text(tr('app.serverHelp'), style: const TextStyle(color: C.muted, height: 1.4)),
              const SizedBox(height: 18),
              TextField(
                controller: _url,
                keyboardType: TextInputType.url,
                autocorrect: false,
                onSubmitted: (_) => _busy ? null : _save(),
                decoration: InputDecoration(labelText: tr('app.address'), hintText: 'http://192.168.1.10:3000'),
              ),
              if (_err != null) ...[
                const SizedBox(height: 10),
                Text(_err!, style: const TextStyle(color: C.booked2, fontWeight: FontWeight.w600)),
              ],
              const SizedBox(height: 16),
              FilledButton(onPressed: _busy ? null : _save, child: Text(_busy ? tr('app.checking') : tr('app.connect'))),
            ]),
          ),
        ]),
      );
}
