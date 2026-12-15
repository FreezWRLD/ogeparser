<a id="readme-top"></a>

<div align="center">
  <!-- Logo IUT Dijon / style UBE (bordeaux) — source Wikimedia Commons : https://commons.wikimedia.org/wiki/File:Logo_Université_Bourgogne_Europe.svg -->
  <img src="assets/IUT.png" alt="Logo IUT Dijon — UBE" width="400" />
  <h1>OGE Parser</h1>
  <p>
    Extension Web et Userscript pour calculer et afficher les moyennes sur le bilan des notes
    (<code>bilanEtu.xhtml</code>) et le détail des notes par matière (<code>detailsEtu.xhtml</code>)
    sur OGE à l'IUT de Dijon.
  </p>
  <p>
    <strong>Projet non officiel réalisé par des étudiants de l'IUT de Dijon.</strong>
  </p>

  <!-- Boutons principaux (liens externes) -->
  <p>
    <a href="#installation-universelle">
      <img src="https://img.shields.io/badge/Installer_l'extension-2ea44f?style=for-the-badge&logo=javascript&logoColor=white" alt="Installer l'extension" />
    </a>
    <a href="https://addons.mozilla.org/firefox/addon/oge-parser-max/">
      <img src="https://img.shields.io/badge/Firefox-FF7139?style=for-the-badge&logo=firefox-browser&logoColor=white" alt="Firefox" />
    </a>
    <a href="https://github.com/FreezWRLD/ogeparser/releases/latest">
      <img src="https://img.shields.io/badge/Releases-181717?style=for-the-badge&logo=github&logoColor=white" alt="Releases" />
    </a>
    <a href="https://github.com/FreezWRLD/ogeparser/issues/new/choose">
      <img src="https://img.shields.io/badge/Bug-d73a4a?style=for-the-badge&logo=github&logoColor=white" alt="Bug" />
    </a>
  </p>

  <!-- Badges dynamiques -->
  <p>
    <a href="https://github.com/FreezWRLD/ogeparser/releases/latest">
      <img src="https://img.shields.io/github/v/release/FreezWRLD/ogeparser?style=flat-square&label=Derni%C3%A8re%20version&color=0969da" alt="Dernière version" />
    </a>
    <a href="https://addons.mozilla.org/firefox/addon/oge-parser-max/">
      <img src="https://img.shields.io/amo/users/oge-parser-max?style=flat-square&label=Utilisateurs%20Firefox&logo=firefox&color=FF7139" alt="Utilisateurs Firefox" />
    </a>
  </p>

  <!-- Navigation interne (ancres) -->
  <p>
    <a href="#installation-universelle"><img src="https://img.shields.io/badge/Installer_l'extension-555?style=flat-square" alt="Installer l'extension" /></a>
    <a href="#les-3-extensions"><img src="https://img.shields.io/badge/Les_3_extensions-555?style=flat-square" alt="Les 3 extensions" /></a>
    <a href="#developpement"><img src="https://img.shields.io/badge/Architecture_%26_Build-555?style=flat-square" alt="Architecture et compilation" /></a>
  </p>
</div>

---

## Aperçus
### Thème Basic
<img width="900" alt="image" src="https://github.com/user-attachments/assets/741d87a4-3401-41f9-a301-f9df7b4f08e4" /> 

### Thème Origin
<img width="900" alt="image" src="https://github.com/user-attachments/assets/5fd5d7b3-dd42-4518-a5e0-0abefe1a70e3" /> 

### Thème Max
<img width="900" alt="image" src="https://github.com/user-attachments/assets/5c44f2e5-7415-478c-b352-fcc705e23fe9" /> 

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Installer l'extension](#installation-universelle)
  - [Userscript (recommandé, toutes plateformes)](#userscript-recommandé-toutes-plateformes)
  - [PC : Chrome / Edge / Brave (Chromium)](#pc--chrome--edge--brave-chromium)
  - [PC & Android : Firefox / Zen / Waterfox](#pc--android--firefox--zen--waterfox)
  - [Apple : Safari (macOS, iOS, iPadOS)](#apple--safari-macos-ios-ipados)
- [Les 3 versions disponibles](#les-3-extensions)
- [Architecture du projet](#developpement)
- [Compilation et empaquetage](#compilation-et-empaquetage)

---

## Fonctionnalités

<details open>
<summary><strong>Découvrir les fonctionnalités de OGE Parser Max</strong></summary>

- **Bilan étudiant (`bilanEtu.xhtml`)** :
  - Bandeaux des **6 compétences BUT Informatique** en couleur (`Réaliser`, `Optimiser`, `Administrer`, `Gérer`, `Conduire`, `Collaborer`) avec barre de progression intégrée et cadres **Ressources** / **SAÉ**.
  - Vue dépliée avec switch **Tout / Ressources / SAÉ**, affichage côte à côte sur grand écran et regroupement des notes de même type.
  - **Simulateur de notes** : ajout, modification ou désactivation temporaire de notes avec recalcul instantané des moyennes, ECTS et statut (`Valide`, `Passe`, `Invalide`, `Bloqué` en BUT2 sur C1/C2/C6).
  - Bascule instantanée entre les vues **Max**, **Origin** et **Basic** + mémorisation du dernier semestre sélectionné.
- **Synchronisation silencieuse & Statistiques** :
  - Synchronisation automatique en arrière-plan dès l'ouverture d'OGE (sans logo de chargement) et changement de semestre sans latence.
  - Bouton **Stats** en haut à gauche ouvrant le panneau **Parcours & comparaisons** (timeline S1–S6, graphique d'évolution, courbes par compétence, bilans annuels RCUE).
- **Détail par matière (`detailsEtu.xhtml`)** :
  - Navigation latérale par UE/pôle, repérage des nouvelles notes et fiche de détail ancrée au défilement.
- **Interface unifiée sur tout OGE** :
  - Menu latéral moderne accessible sur toutes les pages, bascule rapide **Clair / Sombre** en haut à droite et liens directs vers les signalements de bugs.

</details>

---

<a id="installation-universelle"></a>
## Installer l'extension

### Userscript (recommandé, toutes plateformes)

Fonctionne sur **Chrome, Edge, Brave, Firefox, Safari (macOS/iOS)** et **Android** avec mises à jour automatiques :

1. Installe un gestionnaire de Userscripts :
   - **Chrome / Edge / Brave / Opera / Vivaldi** : [Violentmonkey](https://violentmonkey.github.io/) ou [Tampermonkey](https://www.tampermonkey.net/)
   - **Firefox / Zen / Waterfox / LibreWolf** : [Violentmonkey](https://addons.mozilla.org/firefox/addon/violentmonkey/) ou [Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/)
   - **Safari (macOS / iOS / iPadOS)** : [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) (gratuit)
2. Clique sur la version à installer :
   - [**Max**](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) *(recommandée)*
   - Variantes allégées : [**Origin**](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-origin.user.js) · [**Basic**](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-basic.user.js)
3. Confirme l'installation dans le gestionnaire puis connecte-toi à [OGE](https://iutdijon.u-bourgogne.fr/oge/).

> **Tutoriel d'installation (Violentmonkey)** :
>
> [![Tutoriel d'installation avec Violentmonkey](assets/violentmonkey_tuto.gif)](https://youtu.be/eehpsFqQo4U)

### PC : Chrome / Edge / Brave (Chromium)

- **Via Userscript** *(recommandé, mises à jour automatiques)* : installe [Violentmonkey](https://violentmonkey.github.io/) puis ouvre [**Max**](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).
- **Via archive `.zip` manuelle** *(sans mise à jour automatique)* :
  1. Télécharge et décompresse l'archive Chrome depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
  2. Ouvre `chrome://extensions/` (ou `edge://extensions/`, `brave://extensions/`) et active le **Mode développeur**.
  3. Clique sur **Charger l'extension non empaquetée** et sélectionne le dossier décompressé.
- *(Sur Android Chromium comme Kiwi ou Lemur, utilise Violentmonkey/Tampermonkey ou charge le `.zip` Chrome.)*

### PC & Android : Firefox / Zen / Waterfox

- **Via Firefox Add-ons** *(recommandé, PC & Android)* : installe directement [**Max** sur AMO](https://addons.mozilla.org/firefox/addon/oge-parser-max/).
- **Via `.xpi` auto-hébergé** : installe le fichier `.xpi` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest) (mises à jour automatiques via [updates.json](https://github.com/FreezWRLD/ogeparser/releases/latest/download/updates.json)).
- **Via chargement temporaire** : ouvre `about:debugging#/runtime/this-firefox` → **Charger un module temporaire…** → sélectionne `manifest.json` dans le `.zip` Firefox décompressé.

### Apple : Safari (macOS, iOS, iPadOS)

- **Via Userscripts** *(recommandé, gratuit)* : installe [Userscripts](https://apps.apple.com/app/userscripts/id1463298887), active-le dans **Réglages > Safari > Extensions** (autorise `iutdijon.u-bourgogne.fr`), puis ajoute [**Max**](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).
- **macOS natif** : télécharge l'application `.app` ou le projet Xcode depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).

---

<a id="les-3-extensions"></a>
## Les 3 versions disponibles

<details>
<summary><strong>Comparer Max, Origin et Basic</strong></summary>

| Version | Rôle | Documentation |
| :--- | :--- | :--- |
| **Max** | Tableau de bord complet (`bilanEtu`), vue `detailsEtu`, bascule Max/Origin/Basic, Clair/Sombre, stats & simulateur | [Documentation Max](src/versions/max/README.md) |
| **Origin** | Tableau `bilanEtu` en verre dépoli, coefficients `xNombre`, anciens semestres post-jury | [Documentation Origin](src/versions/origin/README.md) |
| **Basic** | Tableau OGE natif avec moyennes calculées en bout de ligne | [Documentation Basic](src/versions/basic/README.md) |

</details>

---

<a id="developpement"></a>
## Architecture du projet

<details>
<summary><strong>Voir l'arborescence des fichiers</strong></summary>

```text
ogeparser/
├── .github/
│   ├── ISSUE_TEMPLATE/           # Modèles d'issues GitHub (bug / idée)
│   └── workflows/release.yml     # Build & publication automatique des releases
├── assets/
│   └── icons/                    # Icônes (16x16, 48x48, 128x128)
├── manifests/
│   ├── basic/                    # Manifests Chrome & Firefox (Basic)
│   ├── origin/                   # Manifests Chrome & Firefox (Origin)
│   └── max/                      # Manifests Chrome & Firefox (Max)
├── scripts/
│   ├── dev.js                    # Serveur hot-reload (webpack --watch + SSE)
│   └── pack.py                   # Packaging .zip, .user.js et updates.json
├── src/
│   ├── core/                     # Modèle, parseurs, stratégies de calcul
│   └── versions/
│       ├── basic/
│       ├── origin/
│       └── max/                  # Dashboard, Shell, Store, Stats, Details
├── package.json
├── tsconfig.json
└── webpack.config.js
```

</details>

---

## Compilation et empaquetage

<details>
<summary><strong>Commandes de build et fichiers générés dans <code>dist/</code></strong></summary>

```bash
npm run typecheck     # Vérification TypeScript
npm run build         # Compile toutes les versions (Chrome & Firefox)
npm run dist          # Compile tout et génère les .zip + .user.js dans dist/
```

Variantes ciblées : `npm run dist:max`, `npm run dist:origin`, `npm run dist:basic`.

Fichiers produits dans `dist/` :
- **Userscripts** : `dist/oge-parser-max.user.js`, `dist/oge-parser-origin.user.js`, `dist/oge-parser-basic.user.js`
- **Chrome Web Store / non-empaqueté** : `dist/oge-parser-max-chrome-v9.0.0.zip` (et `origin`, `basic`)
- **Firefox Add-ons (AMO)** : `dist/oge-parser-max-firefox-v9.0.0.zip` (et `origin`, `basic`)
- **Firefox auto-hébergé** : `dist/oge-parser-max-firefox-selfhosted-unsigned-v9.0.0.zip` + `dist/updates.json`

</details>
