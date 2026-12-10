# OGE Parser

Extension Web et Userscript pour calculer et afficher les moyennes sur le bilan des notes (`bilanEtu.xhtml`) et le détail des notes par matière (`detailsEtu.xhtml`) sur OGE à l'IUT de Dijon.

Liens directs :
- **Firefox Add-ons (Max, PC et Android)** : https://addons.mozilla.org/firefox/addon/oge-parser-max/
- **Releases GitHub (`.user.js`, `.zip` Chrome/Firefox, projet Safari Xcode)** : https://github.com/FreezWRLD/ogeparser/releases/latest
- **Signaler un bug (Issues)** : https://github.com/FreezWRLD/ogeparser/issues

---

## Option d'installation universelle recommandée : Userscript

La méthode par Userscript fonctionne sur Chrome, Edge, Brave, Firefox, Waterfox, Zen, Safari (macOS et iOS/iPadOS) et Android. Les mises à jour se font automatiquement via `@updateURL` et `@downloadURL` dès qu'une nouvelle version est publiée sur GitHub Releases.

1. Installez un gestionnaire de Userscripts adapté à votre navigateur :
   - **Chrome, Edge, Brave, Opera, Vivaldi** : [Tampermonkey](https://www.tampermonkey.net/) ou [Violentmonkey](https://violentmonkey.github.io/).
   - **Firefox, Waterfox, Zen, LibreWolf** : [Violentmonkey](https://addons.mozilla.org/firefox/addon/violentmonkey/) ou [Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/).
   - **Safari (macOS et iOS/iPadOS)** : application gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887).
2. Ouvrez directement le script **Max** :
   - [Installer OGE Parser Max (`oge-parser-max.user.js`)](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js)
   - Variantes plus légères : [Origin (`oge-parser-origin.user.js`)](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-origin.user.js) et [Basic (`oge-parser-basic.user.js`)](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-basic.user.js).
3. Cliquez sur **Installer** dans la fenêtre du gestionnaire de scripts.
4. Connectez-vous à OGE sur `bilanEtu.xhtml` ou `detailsEtu.xhtml`.

---

## Installation sur PC (Windows, macOS, Linux)

### Navigateurs Chromium (Chrome, Edge, Brave, Opera, Vivaldi, Arc)

- **Méthode recommandée (mises à jour automatiques)** : installez **Tampermonkey** ou **Violentmonkey**, puis ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js). Chrome et Edge bloquent les mises à jour automatiques des extensions `.zip` installées hors du Chrome Web Store.
- **Vidéo d'installation avec Violentmonkey** :

  [![Tutoriel d'installation avec Violentmonkey](https://img.youtube.com/vi/eehpsFqQo4U/maxresdefault.jpg)](https://youtu.be/eehpsFqQo4U)
- **Méthode manuelle (`.zip` non empaqueté, sans mise à jour automatique)** :
  1. Téléchargez et décompressez `oge-parser-max-chrome-v*.zip` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
  2. Ouvrez `chrome://extensions/` (ou `edge://extensions/`, `brave://extensions/`).
  3. Activez le **Mode développeur**.
  4. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier décompressé.

### Navigateurs basés sur Firefox (Firefox, Waterfox, Zen, LibreWolf, Floorp)

- **Méthode recommandée (mises à jour automatiques via AMO)** : installez directement l'extension depuis [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/).
- **Alternative Userscript (mises à jour automatiques hors-store)** : installez **Violentmonkey** ou **Tampermonkey**, puis ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).
- **Extension `.xpi` auto-hébergée (mises à jour automatiques hors-store)** : installez `oge-parser-max-firefox-selfhosted-v*.xpi` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest) (signée via Mozilla `web-ext sign` quand `AMO_JWT_ISSUER` et `AMO_JWT_SECRET` sont définis dans les secrets du dépôt). Firefox vérifie ensuite [updates.json](https://github.com/FreezWRLD/ogeparser/releases/latest/download/updates.json) automatiquement.
- **Méthode manuelle temporaire** : ouvrez `about:debugging#/runtime/this-firefox`, cliquez sur **Charger un module temporaire...**, puis sélectionnez `manifest.json` dans le dossier `oge-parser-max-firefox-v*.zip` décompressé.

### Safari (macOS uniquement)

- **Méthode recommandée (gratuite, mises à jour automatiques)** :
  1. Installez l'extension gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) depuis le Mac App Store et activez-la dans **Safari > Réglages > Extensions**.
  2. Téléchargez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et placez-le dans le dossier configuré par Userscripts (ou installez-le depuis son URL).
- **Alternative native via `.app` macOS ou projet Xcode** :
  1. Téléchargez `oge-parser-max-safari-macos-app.zip` (application macOS compilée avec `xcodebuild`) ou `oge-parser-max-safari-xcode.zip` (projet Xcode généré avec `xcrun safari-web-extension-converter`) depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
  2. Lancez l'application `OGE Parser Max.app` (ou compilez le projet dans Xcode), puis activez l'extension dans **Safari > Réglages > Extensions**. Sans compte Apple Developer payant, autorisez les extensions non signées dans le menu **Développement** de Safari.

---

## Installation sur mobile (Android et iOS / iPadOS)

### Android : navigateurs basés sur Firefox (Firefox Android, Waterfox, IceRaven)

- **Méthode recommandée (mises à jour automatiques)** : ouvrez [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/) directement dans le navigateur et appuyez sur **Ajouter à Firefox**.
- **Alternative Userscript** : installez **Violentmonkey** ou **Tampermonkey** depuis les modules du navigateur, puis ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).

### Android : navigateurs Chromium (Edge Canary, Kiwi, Lemur, Mises)

1. Installez **Tampermonkey** ou **Violentmonkey** dans le navigateur (ou via le menu Extensions sur Kiwi/Lemur/Edge Canary).
2. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et confirmez l'installation.
3. Les navigateurs permettant de charger un `.zip` (Kiwi, Lemur) acceptent aussi l'archive `oge-parser-max-chrome-v*.zip` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest), sans mise à jour automatique.

### iOS et iPadOS : Safari

1. Installez l'application gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) depuis l'App Store.
2. Activez-la dans **Réglages > Apps > Safari > Extensions** (autorisez l'accès à `iutdijon.u-bourgogne.fr`).
3. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) dans Safari ou importez-le dans le dossier choisi par l'app Userscripts. Les mises à jour automatiques se font depuis le script.

---

## Les 3 extensions disponibles

| Extension | Version | Périmètre | Documentation |
| :--- | :--- | :--- | :--- |
| **Max** | `7.2.1` | Tableau de bord `bilanEtu`, vue `detailsEtu`, bascule Max/Origin/Basic, Clair/Sombre, simulateur | [src/versions/max/README.md](src/versions/max/README.md) |
| **Origin** | `5.8.0` | Tableau `bilanEtu` en verre dépoli, coefficients `xNombre`, anciens semestres post-jury | [src/versions/origin/README.md](src/versions/origin/README.md) |
| **Basic** | `5.7.0` | Tableau OGE natif avec moyennes calculées en bout de ligne | [src/versions/basic/README.md](src/versions/basic/README.md) |

---

## Architecture du projet

```text
ogeparser/
├── assets/
│   ├── icons/                    # Icônes carrées IUT (16x16, 48x48, 128x128)
│   └── OGE-Parser-Logo.png
├── manifests/
│   ├── basic/  (manifest.chrome.json, manifest.firefox.json)
│   ├── origin/ (manifest.chrome.json, manifest.firefox.json)
│   └── max/    (manifest.chrome.json, manifest.firefox.json)
├── scripts/
│   ├── dev.js                    # Serveur hot-reload (webpack --watch + SSE)
│   └── pack.py                   # Packaging .zip et .user.js
├── src/
│   ├── core/                     # Modèle, parseurs, stratégies de calcul, vue commune
│   └── versions/
│       ├── basic/                # Extension Basic (v5.7.0)
│       ├── origin/               # Extension Origin (v5.8.0)
│       └── max/                  # Extension Max (v7.2.1) : bilanEtu + detailsEtu
├── package.json
├── tsconfig.json
└── webpack.config.js
```

---

## Compilation et empaquetage

### Compiler toutes les extensions (Chrome et Firefox)

```bash
npm run build
```

### Compiler une version spécifique

```bash
npm run build:basic
npm run build:origin
npm run build:max
```

### Générer les archives `.zip` et les Userscripts `.user.js`

```bash
npm run dist          # Compile tout et génère les .zip + .user.js dans dist/
npm run dist:basic
npm run dist:origin
npm run dist:max
```

Fichiers produits dans `dist/` :
- `dist/oge-parser-max.user.js`, `dist/oge-parser-origin.user.js`, `dist/oge-parser-basic.user.js`
- `dist/updates.json` et `dist/oge-parser-max-firefox-selfhosted-unsigned-v7.2.1.zip`
- `dist/oge-parser-max-*-v7.2.1.zip`, `dist/oge-parser-origin-*-v5.8.0.zip`, `dist/oge-parser-basic-*-v5.7.0.zip`
