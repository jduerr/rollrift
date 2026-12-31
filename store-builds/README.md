# Rollrift – Store-Builds

Diese Umgebung packt das unveränderte HTML5/JS/Canvas-Spiel aus dem Projekt-Root
als Electron-Anwendung. Sie unterstützt lokale Tests sowie die Linux-Targets
**Snap** und **Flatpak**. App-ID: `de.whilecoffee.rollrift`, Lizenz: MIT.

## Voraussetzungen

- Node.js 24 und npm
- für Snap: `snapd` und `snapcraft` (auf Ubuntu/Debian beispielsweise
  `sudo apt install snapd snapcraft`)
- für Flatpak: `flatpak`, `flatpak-builder` und `appstream-compose` (auf
  Ubuntu/Debian beispielsweise `sudo apt install flatpak flatpak-builder appstream-compose`)
- für den Snap-Template-Build: `squashfs-tools`

Die Builds benötigen Linux. Für Flatpak müssen außerdem die konfigurierte Runtime
`org.freedesktop.Platform`/`org.freedesktop.Sdk` Version `25.08` sowie die von
`electron-builder` verwendeten Electron-BaseApp-Refs verfügbar sein. Der Build
kann diese Refs bei Bedarf von Flathub laden.

## Lokale Installation und Test

```bash
cd store-builds
npm install
npm start
```

`npm start` synchronisiert zunächst den Spielbestand nach `app/` und startet
Electron. Das Fenster startet im Vollbild; **F11** schaltet den Vollbildmodus um.
Es werden nur Tastatur, Maus, OpenGL/GPU und Audio verwendet. `app/index.html`
wird im Main-Prozess über ein abgefangenes HTTPS-Origin aus dem lokalen
App-Bestand geladen; dadurch funktionieren `fetch()` und `CacheStorage` ohne
Netzwerk-Server oder zusätzliche Sandbox-Rechte.

## Pakete bauen

```bash
npm run build:snap
npm run build:flatpak
```

Die erzeugten Dateien liegen in `dist/`. `electron-builder` benötigt für Snap
`snapcraft` beziehungsweise den eingebetteten Snap-Template-Build und für Flatpak
`flatpak`, `flatpak-builder` sowie `appstream-compose`. Die YAML-Datei in `flatpak/`
ist eine Sandbox-Referenz; `electron-builder` erzeugt das vollständige Build-Manifest.
Für eine Flathub-Einreichung müssen echte Screenshots in der Metainfo-Datei ergänzt
werden; die lokale Datei enthält bewusst keine Platzhalter-URLs.

Der GitHub-Actions-Workflow `.github/workflows/pages.yml` erhöht bei einem Release
Spiel-, Paket- und Metainfo-Version gemeinsam, baut beide Pakete und legt ein
GitHub-Release `vX.Y.Z` mit den Dateien `Rollrift_X.Y.Z_amd64.snap` und
`Rollrift-X.Y.Z-x86_64.flatpak` als Release-Assets an. Für lokale Builds ist kein
Upload erforderlich.

`appId` und `productName` stehen in der globalen `build`-Konfiguration und werden
von `electron-builder` auf Snap und Flatpak vererbt. Die targetspezifischen
Blöcke enthalten die jeweiligen Packaging- und Sandbox-Einstellungen.

## Lokale Installation

Snap-Paket installieren (mit `sudo`, falls snapd dies verlangt):

```bash
sudo snap install dist/Rollrift_*.snap --dangerous
```

Flatpak-Bundle für den aktuellen Benutzer installieren:

```bash
flatpak install --user dist/Rollrift-*.flatpak
flatpak run de.whilecoffee.rollrift
```

Die genauen Dateinamen enthalten Version und Architektur. Nach der Installation
startet Rollrift über das Anwendungsmenü oder mit den oben genannten Befehlen.

## Sync und Ausgangsdaten

```bash
npm run sync
```

Das Skript löscht nur `store-builds/app/` und kopiert `index.html`,
`manifest.webmanifest`, `LICENSE`, `css/`, `js/`, `levels/`, `assets/` und
`artwork/` aus dem Projekt-Root. Tests, Tools, Dokumentation, `.git/`,
`node_modules/`, `_site/` und `store-builds/` werden nicht kopiert. Das Icon ist
`build/icon.png` (512×512 PNG aus `assets/rollrift-icon-512.png`).
