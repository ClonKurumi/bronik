// Bron — мобильное приложение. Работает с тем же сервером, что и сайт.
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'guest_screen.dart';
import 'i18n.dart';
import 'onboarding_screen.dart';
import 'settings_screen.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Api.I.init();
  final prefs = await SharedPreferences.getInstance();
  await I18n.init(prefs);
  Onboarding.init(prefs);
  runApp(const BronApp());
}

class BronApp extends StatelessWidget {
  const BronApp({super.key});

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<String>(
        valueListenable: I18n.lang,
        // при смене языка приложение собирается заново и заново грузит данные с сервера
        builder: (context, lang, _) => MaterialApp(
          key: ValueKey(lang),
          title: 'Bron',
          debugShowCheckedModeBanner: false,
          theme: buildTheme(),
          locale: Locale(lang),
          supportedLocales: const [Locale('ru'), Locale('en'), Locale('ky')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          // первый запуск: онбординг, затем адрес сервера
          home: !Onboarding.done
              ? const OnboardingScreen()
              : Api.I.baseUrl.isEmpty
                  ? const SettingsScreen(firstRun: true)
                  : const GuestScreen(),
        ),
      );
}
