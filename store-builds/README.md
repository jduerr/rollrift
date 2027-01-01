# JD's RockRift Roller – Store-Builds

Diese Umgebung packt das unveränderte HTML5/JS/Canvas-Spiel aus dem Projekt-Root
als Electron-Anwendung. Sie unterstützt lokale Tests sowie **Windows**, **macOS**
und die Linux-Targets **Snap** und **Flatpak**. App-ID: `de.whilecoffee.rollrift`,
Lizenz: MIT.

## Voraussetzungen

- Node.js 24 und npm
- für Snap: `snapd` und `snapcraft` (auf Ubuntu/Debian beispielsweise
  `sudo apt install snapd snapcraft`)
- für Flatpak: `flatpak`, `flatpak-builder` und `appstream-compose` (auf
  Ubuntu/Debian beispielsweise `sudo apt install flatpak flatpak-builder appstream-compose`)
- für den Snap-Template-Build: `squashfs-tools`
- für Windows-Cross-Builds unter Linux: `wine`; native Windows-Builds laufen auf
  einem Windows-Host
- für macOS-DMG: ein macOS-Host, beispielsweise ein GitHub-Actions-Runner

Die Linux-Builds benötigen Linux. Für Flatpak müssen außerdem die konfigurierte
Runtime `org.freedesktop.Platform`/`org.freedesktop.Sdk` Version `25.08` sowie die
von `electron-builder` verwendeten Electron-BaseApp-Refs verfügbar sein. Der Build
kann diese Refs bei Bedarf von Flathub laden. macOS-ZIP kann ebenfalls unter Linux
cross-gebuilt werden.

## Lokale Installation und Test

```bash
cd store-builds
npm install
npm start
```

`npm start` synchronisiert zunächst den Spielbestand nach `app/` und startet
Electron. Das Fenster startet im Vollbild; **F11** schaltet den Vollbildmodus um.
Unter macOS funktioniert auch **Ctrl+Cmd+F** und **Cmd+Q** zum Beenden. Schließt
man unter macOS alle Fenster, bleibt die App aktiv und kann über das Dock neu
geöffnet werden. Es werden nur Tastatur, Maus, OpenGL/GPU und Audio verwendet.
`app/index.html` wird im Main-Prozess über ein abgefangenes HTTPS-Origin aus dem lokalen
App-Bestand geladen; dadurch funktionieren `fetch()` und `CacheStorage` ohne
Netzwerk-Server oder zusätzliche Sandbox-Rechte.

## Pakete bauen

```bash
npm run build:snap
npm run build:flatpak
npm run build:win
npm run build:mac
npm run build:mac:dmg
npm run build:all
```

`build:win` erzeugt den NSIS-Installer, eine portable EXE und das entpackte
`win-unpacked/`-Verzeichnis jeweils für x64. `build:mac` erzeugt ZIP-Archive für
x64 und arm64. `build:all` baut Linux (Snap und Flatpak), Windows und macOS-ZIP,
aber kein DMG. Alle Artefakte liegen in `dist/`.

### Cross-Build-Hinweise

Für Windows-Builds unter Linux ist `wine` erforderlich; NSIS wird von
`electron-builder` bereitgestellt. macOS-ZIP lässt sich unter Linux erstellen.
DMG benötigt einen macOS-Host, etwa einen GitHub-Actions-Runner mit `macos-latest`.
Für eine veröffentlichte macOS-App sind zusätzlich Apple-Code-Signing und
Notarisierung mit einem Apple-Developer-Zertifikat und den entsprechenden
Zugangsdaten nötig. `identity: null` deaktiviert das lokale Signing, damit
unsignierte Test-Builds ohne Zertifikat funktionieren.

Die erzeugten Linux-Dateien benötigen für Snap `snapcraft` beziehungsweise den
eingebetteten Snap-Template-Build und für Flatpak `flatpak`, `flatpak-builder`
sowie `appstream-compose`. Die YAML-Datei in `flatpak/` ist eine Sandbox-Referenz;
`electron-builder` erzeugt das vollständige Build-Manifest. Für eine Flathub-
Einreichung müssen echte Screenshots in der Metainfo-Datei ergänzt werden; die
lokale Datei enthält bewusst keine Platzhalter-URLs.

Für lokale Builds ist kein Upload erforderlich.

Alternativ baut `snapcraft pack` aus dem Projekt-Root den AMD64-Snap mit
[`snap/snapcraft.yaml`](../snap/snapcraft.yaml). Das Manifest übernimmt die
Version aus `store-builds/package.json` und nutzt dieselbe Electron-App wie
der Release-Build. Die [Gameplay-Medien](../docs/snapstore-artwork/) werden
separat im Snap Store unter **Listing** hochgeladen.

`appId` und `productName` stehen in der globalen `build`-Konfiguration und werden
von `electron-builder` auf alle Plattformen vererbt. Die targetspezifischen Blöcke
enthalten die jeweiligen Packaging- und Sandbox-Einstellungen.

## Automatische Builds (GitHub Actions)

Der Pages-/Release-Workflow (`.github/workflows/pages.yml`) erhöht Spiel-, Paket-
und Metainfo-Version gemeinsam und ruft die Paket-Builds für Linux, Windows und
macOS auf. Aus demselben Quellstand entstehen der Web-Build und sieben
Release-Dateien: Snap, Flatpak, Windows-Installer und portable EXE, macOS-DMG
für Apple Silicon sowie macOS-ZIPs für Intel und Apple Silicon. Der Workflow
veröffentlicht erst nach erfolgreicher Prüfung aller Dateien.

Für einen manuellen Release unter **GitHub → Actions** den Pages-/Release-
Workflow auf `main` starten und die Versionserhöhung auswählen. **„JD's RockRift Roller:
Build und Release“** kann separat als Paket-Build gestartet werden; dieser
Lauf liefert nur Workflow-Artefakte.

## Lokale Installation

Snap-Paket installieren (mit `sudo`, falls snapd dies verlangt):

```bash
sudo snap install dist/JDs-RockRift-Roller_*.snap --dangerous
```

Flatpak-Bundle für den aktuellen Benutzer installieren:

```bash
flatpak install --user dist/JDs-RockRift-Roller-*.flatpak
flatpak run de.whilecoffee.rollrift
```

Die genauen Dateinamen enthalten Version und Architektur. Nach der Installation
startet JD's RockRift Roller über das Anwendungsmenü oder mit den oben genannten Befehlen.

## Sync und Ausgangsdaten

```bash
npm run sync
```

Das Skript löscht nur `store-builds/app/` und kopiert `index.html`,
`manifest.webmanifest`, `LICENSE`, `css/`, `js/`, `levels/`, `assets/` und
`artwork/` aus dem Projekt-Root. Tests, Tools, Dokumentation, `.git/`,
`node_modules/`, `_site/`, `store-builds/` und Store-Designvorlagen werden nicht
kopiert. Das Icon ist `build/icon.png` (512×512 PNG aus
`assets/rollrift-icon-512.png`, abgeleitet von `artwork/snap-store-icon.png`).
`electron-builder` konvertiert es automatisch für Windows als ICO und für macOS als
ICNS; eine separate 1024×1024-Vorlage ist für diese Builds nicht erforderlich.
