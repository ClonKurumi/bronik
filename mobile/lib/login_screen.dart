// Вход в панель заведения по паролю (как public/login.html).
import 'package:flutter/material.dart';

import 'admin_screen.dart';
import 'api.dart';
import 'i18n.dart';
import 'theme.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, this.message});
  final String? message;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _pass = TextEditingController();
  bool _busy = false, _hidden = true;
  late String? _err = widget.message;

  @override
  void dispose() {
    _pass.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    if (_pass.text.isEmpty) return setState(() => _err = tr('login.empty'));
    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      await Api.I.post('/api/login', {'password': _pass.text});
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute<void>(builder: (_) => const AdminScreen()));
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
        appBar: AppBar(title: Text(tr('login.title'), style: const TextStyle(fontWeight: FontWeight.w800)), actions: const [LangButton()]),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          BronCard(
            padding: const EdgeInsets.all(20),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              const Icon(Icons.lock_outline_rounded, size: 40, color: C.gold),
              const SizedBox(height: 12),
              Text(tr('app.hostPanel'), textAlign: TextAlign.center, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text(tr('app.enterVenuePassword'), textAlign: TextAlign.center, style: const TextStyle(color: C.muted)),
              const SizedBox(height: 20),
              TextField(
                controller: _pass,
                obscureText: _hidden,
                autofocus: true,
                onSubmitted: (_) => _busy ? null : _login(),
                decoration: InputDecoration(
                  labelText: tr('login.password'),
                  suffixIcon: IconButton(
                    icon: Icon(_hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                    onPressed: () => setState(() => _hidden = !_hidden),
                  ),
                ),
              ),
              if (_err != null) ...[
                const SizedBox(height: 10),
                Text(_err!, style: const TextStyle(color: C.booked2, fontWeight: FontWeight.w600)),
              ],
              const SizedBox(height: 16),
              FilledButton(onPressed: _busy ? null : _login, child: Text(_busy ? tr('login.busy') : tr('login.submit'))),
            ]),
          ),
        ]),
      );
}
