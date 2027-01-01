# Android-Build für JD's RockRift Roller

Das Spiel wird unverändert als lokales HTML5-/Canvas-Angebot in einer Capacitor-
WebView ausgeliefert. Sämtliche Level, Musikdateien und Artworks liegen im APK;
eine Internetverbindung ist nach der Installation nicht erforderlich.

## Voraussetzungen

- Node.js 24 und npm
- JDK 21 (unter Linux beispielsweise `/usr/lib/jvm/java-21-openjdk-amd64`)
- Android SDK mit Platform 37 und Build-Tools; `ANDROID_HOME` muss gesetzt sein

## Debug-APK bauen

Vom Projekt-Root aus:

```bash
npm install
JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 npm run build:android
```

Der Befehl erstellt zunächst den Offline-Web-Build in `www/`, synchronisiert ihn
mit Capacitor und führt `./gradlew assembleDebug` aus. Das fertige APK liegt hier:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Installieren mit einem verbundenen Android-Gerät:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Das Debug-APK ist mit dem lokalen Android-Debug-Schlüssel signiert und eignet
sich für Tests und die manuelle Installation. Für eine Veröffentlichung oder ein
Update mit einem anderen Signatur-Schlüssel muss ein Release-Keystore konfiguriert
und `assembleRelease` verwendet werden.

## Projektdaten

- App-ID: `de.whilecoffee.rollrift`
- Android-Minimum: API 26
- Android-Ziel/Kompilierung: API 37
- Capacitor: 9.2.1

Die Web-Assets werden bei jedem Android-Build aus dem aktuellen Spielsource
kopiert. `www/`, `node_modules/` und Gradle-Build-Ausgaben sind nicht zur
Versionsablage vorgesehen.
