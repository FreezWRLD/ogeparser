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
  <p>
    Basé sur le projet original <strong>OGE Parser (v5.7)</strong> créé par
    <strong>Helix (<code>helix7090</code>)</strong> — voir
    <a href="#credits-et-propriete-intellectuelle">Crédits &amp; propriété intellectuelle</a>.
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
    <a href="#credits-et-propriete-intellectuelle"><img src="https://img.shields.io/badge/Cr%C3%A9dits_%26_Origine-555?style=flat-square" alt="Crédits et origine" /></a>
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
- [Crédits, origine du projet & propriété intellectuelle](#credits-et-propriete-intellectuelle)
- [Architecture du projet](#developpement)
- [Compilation et empaquetage](#compilation-et-empaquetage)

---

## Fonctionnalités

<details open>
<summary><strong>Découvrir les fonctionnalités de OGE Parser Max</strong></summary>

- **Bilan étudiant (`bilanEtu.xhtml`)** :
  - Bandeaux des **6 compétences BUT Informatique** en couleur (`Réaliser`, `Optimiser`, `Administrer`, `Gérer`, `Conduire`, `Collaborer`) avec barre de progression intégrée et cadres **Ressources** / **SAÉ**.
  - Vue dépliée avec switch **Tout / Ressources / SAÉ**, affichage côte à côte sur grand écran et regroupement des notes de même type.
  - **Simulateur de notes** : ajout, modification ou désactivation temporaire de notes avec recalcul instantané des moyennes, du suivi par compétence (ou ECTS lorsque renseignés) et du statut (`Valide`, `Passe`, `Invalide`, `Bloqué` en BUT 2 sur C1/C2/C6 ou dette BUT 1 non validée, et validation stricte ≥ 10 en BUT 3).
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

<a id="credits-et-propriete-intellectuelle"></a>
## Crédits, origine du projet & propriété intellectuelle

### Projet original & auteur

Ce dépôt repose initialement sur la rétro-ingénierie de l'extension Chrome originale **OGE Parser (`v5.7`)**, conçue et développée par **Helix (`helix7090`)** :

- **Auteur original** : **Helix (`helix7090`)**
- **Extension originale** : **OGE Parser** (`v5.7`)
- **Identifiant Chrome Web Store** : [`pcojaianimgngpbckoecalcimfppkpcg`](https://chromewebstore.google.com/detail/pcojaianimgngpbckoecalcimfppkpcg)

### Inventaire des éléments issus directement de la rétro-ingénierie

Les modules suivants proviennent directement du package original d'Helix (`extracted_crx.zip` / `Model/ContentScript.bundle.js.map`) ou en dépendent directement :

| Élément du dépôt | Origine dans OGE Parser v5.7 (`helix7090`) / Dépendance directe |
| :--- | :--- |
| Modèle métier (`src/core/model/elements/` : `Element.ts`, `Note.ts`, `Ressource.ts`, `Section.ts`, `Semestre.ts`, `UE.ts`) | Reconstruit depuis `src/Model/Types/Grades/` d'Helix (`Element`, `Note`, `Ressource`, `Section`, `Semestre`, `UE`) |
| Types de données (`src/core/model/types/` : `GradeCoefficientPair.ts`, `UEDetails.ts`) | Reconstruits depuis `src/Model/Types/Grades/` d'Helix (`GradeCoefficientPair`, `UEDetails`) |
| Fabrique (`src/core/model/factories/SemesterFactory.ts`) | Reconstruite depuis `src/Model/LogicLayer/Factories/SemesterFactory.ts` d'Helix |
| Parseurs DOM & chaînes (`src/core/model/parsing/` : `Parser.ts`, `IGradeParser.ts`, `IViewParser.ts`, `GradeParser.ts`, `ViewParser.ts`, `StringParser.ts`) | Reconstruits depuis `src/Model/LogicLayer/Parsing/` d'Helix (sélecteurs OGE, extraction des notes/coefficients et fallback historique) |
| Stratégie historique (`src/core/model/strategies/StrategieCalculDirectRessources.ts`) | Reproduit directement la formule de calcul originelle v5.7 d'Helix (`Element.GetAverage`) |
| Interfaces/stratégies dépendantes (`src/core/model/strategies/IUECalculationStrategy.ts`, `StrategieCalculPolesBUT.ts`) | Étendent le modèle de calcul et les paramètres d'UE issus d'Helix |
| Orchestration (`src/core/orchestrator/Content.ts`) | Reconstruite depuis `src/Content.ts` d'Helix (remplace également `DependencyInjector.ts`) |
| Vue & styles natifs (`src/core/view/` : `GradeDisplay.ts`, `DOMElementBuilder.ts`, `MainPageGradeDisplay.ts`, `MainPageGradeView.ts`, `styles/gradesStyle.css`) | Reconstruits depuis `src/View/` d'Helix (`GradeDisplay`, `DOMElementBuilder`, `MainPageGradeDisplay`, `MainPageGradeView`, `gradesStyle.css`, classes `td.R`, `Green`/`Orange`/`Red`/`Black`) |
| Versions & modules dépendants (`src/versions/basic/index.ts`, `src/versions/origin/index.ts`, `src/versions/max/index.ts`, `MaxGradeDisplay.ts`, `MaxDashboard.ts`, `SemesterStore.ts`, `ParseurBilanHtml.ts`, `SimulateurNotes.ts`, `RenduDashboardMax.ts`, `JourneyRenderer.ts`, `DetailsPageView.ts`, `rawTableGlass.css`, `maxStyle.css`, `webpack.config.js`) | Consomment directement `Content`, les entités, parseurs, sélecteurs OGE, cellules `td.R`, classes de couleur `DOMElementBuilder.GetColor` et l'arborescence de bundle issus d'Helix |
| Ressources tierces et archives | `OGE-Parser-Logo.png`, `assets/OGE-Parser-Logo.png` et `extracted_crx.zip` proviennent directement du package original d'Helix (`helix7090`) ; `assets/IUT.png` provient de Wikimedia Commons (`File:Logo_Université_Bourgogne_Europe.svg`) |

### Contributions ajoutées dans ce dépôt (`FreezWRLD`)

Les ajouts développés par **Joachim (`FreezWRLD`)** au-dessus de ce socle comprennent :
- le portage Firefox Manifest V3, Userscripts, Safari macOS et le workflow CI/CD ;
- le calculateur de moyennes pondérées partagé (`MoyennePonderee.ts`) et la stratégie BUT par pôles (`StrategieCalculPolesBUT.ts`) ;
- l'évaluateur configurable des règles de validation BUT (`ReglesValidationBUT.ts`, `EvaluateurValidationBUT.ts` : RCUE, dette BUT 1 → BUT 2, compétences terminales, validation stricte BUT 3, ECTS configurables) ;
- l'observation des rechargements AJAX PrimeFaces et l'architecture modulaire par injection de dépendances ;
- le thème glassmorphisme `Origin` (`rawTableGlass.css`) ;
- le tableau de bord `Max` découpé selon SRP/DIP (`SimulateurNotes.ts`, `RenduDashboardMax.ts`, `PreferencesStockage.ts`, `ParseurBilanHtml.ts`, `ClientAjaxOge.ts`, `CalculateurParcours.ts`, `SemesterStore.ts`, `JourneyRenderer.ts`, `OgeShell.ts`, `OgeTheme.ts`, `DetailsPageView.ts`, `AbsencesPageView.ts`) ainsi que la suite de tests unitaires (`tests/`).

### Mention juridique — Code de la propriété intellectuelle (art. L121-1, L122-6 et L122-6-1 CPI)

- **Droit à la paternité (art. L121-1 CPI)** : conformément au droit moral de l'auteur, **Helix (`helix7090`)** est explicitement crédité en tant qu'auteur du logiciel original **OGE Parser (v5.7)** sur lequel repose le socle `src/core/` et ses composants dépendants.
- **Limites légales de la rétro-ingénierie (art. L122-6 et L122-6-1 IV CPI)** : en droit français, la décompilation et la rétro-ingénierie d'un programme d'ordinateur sans l'autorisation du titulaire des droits ne sont autorisées par l'article L122-6-1 IV du CPI que dans la stricte mesure où elles sont indispensables pour obtenir les informations nécessaires à l'**interopérabilité** d'un logiciel créé de façon indépendante. Elles ne permettent ni de reproduire, ni d'adapter, ni de redistribuer un programme dont l'expression est substantiellement similaire à l'original sans autorisation préalable.
- **Droits d'auteur & statut de licence** : l'ensemble des droits patrimoniaux et moraux sur le socle issu d'**OGE Parser v5.7** appartient exclusivement à **Helix (`helix7090`)**. Aucune licence libre (telle que la licence MIT) n'est revendiquée sur les éléments appartenant à Helix sans son accord exprès. La réutilisation ou la redistribution de cette base dérivée demeure soumise à l'autorisation de l'auteur original ; ce projet étudiant à but non lucratif sera mis en conformité ou retiré sans délai sur simple demande de **Helix (`helix7090`)**.

---

<a id="developpement"></a>
## Architecture du projet

<details>
<summary><strong>Voir l'arborescence des fichiers</strong></summary>

```text
ogeparser/
├── .github/
│   ├── ISSUE_TEMPLATE/           # Modèles d'issues GitHub (bug / idée)
│   └── workflows/release.yml     # Typecheck, tests unitaires, build & publication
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
│   ├── core/
│   │   ├── model/
│   │   │   ├── elements/         # Composite : Element, Note, Section, Ressource, UE, Semestre
│   │   │   ├── factories/        # Fabrique SemesterFactory
│   │   │   ├── math/             # Calcul partagé : MoyennePonderee
│   │   │   ├── parsing/          # Interfaces & parseurs DOM/chaînes OGE
│   │   │   ├── strategies/       # Stratégie UE : IUECalculationStrategy, pôles BUT, directe
│   │   │   ├── types/            # Types métier (GradeCoefficientPair, UEDetails)
│   │   │   └── validation/       # Règles BUT configurables & EvaluateurValidationBUT
│   │   ├── orchestrator/         # Content (orchestration sans singleton)
│   │   └── view/                 # Vues & styles d'injection sur le tableau OGE
│   └── versions/
│       ├── basic/                # Version minimaliste Basic
│       ├── origin/               # Version glassmorphisme Origin
│       └── max/                  # Composition root + vues & services Max
│           ├── services/         # ParseurBilanHtml, ClientAjaxOge, CalculateurParcours
│           ├── simulation/       # SimulateurNotes (calculs purs)
│           ├── storage/          # PreferencesStockage (abstraction localStorage/sessionStorage)
│           └── views/            # RenduDashboardMax (génération HTML sécurisée)
├── tests/
│   ├── core/                     # Tests unitaires du cœur métier et des règles BUT
│   └── max/                      # Tests du simulateur, du parcours, de la sécurité XSS et des utilitaires
├── package.json
├── tsconfig.json
├── tsconfig.test.json
└── webpack.config.js
```

</details>

---

## Compilation, tests et empaquetage

<details>
<summary><strong>Commandes de vérification, de build et fichiers générés dans <code>dist/</code></strong></summary>

```bash
npm run typecheck     # Vérification TypeScript stricte
npm test              # Exécution des tests unitaires (node:test)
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
