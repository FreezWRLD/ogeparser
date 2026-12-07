# OGE Parser Suite (Branche ENHANCED)

Extension Web (Chrome & Firefox) permettant de calculer et d'afficher les moyennes et estimations sur le bilan des notes de la plateforme **OGE** de l'IUT de Dijon (Université de Bourgogne), avant la délibération du jury.

Cette branche **ENHANCED** propose une architecture modulaire et factorisée (respectant le principe **DRY - Don't Repeat Yourself**) regroupant 4 versions de l'extension :

1. **Version Origin (`v5.7.0`)** : Comportement et calcul historique brut direct (reconstitution fidèle de l'extension originale).
2. **Version Fixed (`v5.7.1`)** : Intègre le calcul officiel par Pôles BUT (Pôle Ressources + Pôle SAÉ pondérés selon leurs coefficients, ex: 60/40), la gestion des séparateurs décimaux (virgule/point) et l'affichage de la Moyenne Générale du Semestre.
3. **Version Mixed (`v5.8.0`)** : Embarque les deux moteurs de calcul directement dans l'extension avec un sélecteur en temps réel (Origine vs Corrigé BUT) et persistance du choix.
4. **Version Max (`v6.0.0`)** : Tout le contenu de Mixed avec une interface graphique moderne supplémentaire (calque Dashboard pleine page avec sélecteur Tableau Max / Tableau Brut, statut de validation du semestre, jauges par UE, activation/désactivation granulaire des notes et simulateur interactif d'ajout de notes futures).

---

## 🌟 Les 4 Versions Disponibles

| Version | Description | Moteur de Calcul | Interface |
| :--- | :--- | :--- | :--- |
| **Origin** (`5.7.0`) | Version historique | Calcul direct brut par ressource | Cellules de tableau intégrées |
| **Fixed** (`5.7.1`) | Version corrigée | Pondération par Pôles BUT (60/40) + Moyenne Générale | Cellules + Bandeau récapitulatif semestre |
| **Mixed** (`5.8.0`) | Version commutable | Double moteur (Origine / Corrigé) commutable en 1 clic | Sélecteur de mode intégré + rafraîchissement temps réel |
| **Max** (`6.0.0`) | Version enrichie | Double moteur commutable + simulateur de notes | Tout Mixed + Dashboard pleine page interactif (Tableau Max / Brut) |

---

## 📁 Architecture Modulaire & DRY

```text
ogeparser/
├── assets/
│   └── OGE-Parser-Logo.png
├── manifests/
│   ├── origin/ (manifest.chrome.json, manifest.firefox.json)
│   ├── fixed/  (manifest.chrome.json, manifest.firefox.json)
│   ├── mixed/  (manifest.chrome.json, manifest.firefox.json)
│   └── max/    (manifest.chrome.json, manifest.firefox.json)
├── scripts/
│   └── pack.py                   # Script de packaging zip universel multi-versions
├── src/
│   ├── core/                     # CŒUR PARTAGÉ (DRY - Unique source de vérité)
│   │   ├── model/
│   │   │   ├── elements/         # Entités métier (Semestre, UE, Ressource, Section, Note, Element)
│   │   │   ├── factories/        # SemesterFactory
│   │   │   ├── parsing/          # GradeParser, ViewParser, StringParser, Parser
│   │   │   ├── strategies/       # Pattern Strategy pour le calcul des notes
│   │   │   │   ├── IGradeCalculationStrategy.ts
│   │   │   │   ├── OriginCalculationStrategy.ts
│   │   │   │   └── FixedCalculationStrategy.ts
│   │   │   └── types/            # GradeCoefficientPair, UEDetails
│   │   ├── orchestrator/         # Content.ts (orchestration et bascule dynamique)
│   │   └── view/                 # DOMElementBuilder, GradeDisplay, MainPageGradeView, gradesStyle.css
│   └── versions/                 # Points d'entrée spécifiques et IHM enrichies
│       ├── origin/index.ts       # Point d'entrée version Origin
│       ├── fixed/                # Point d'entrée + FixedGradeDisplay (bandeau moyenne générale)
│       ├── mixed/                # Point d'entrée + MixedGradeDisplay (sélecteur temps réel)
│       └── max/                  # Point d'entrée + MaxDashboard + styles/maxStyle.css
├── test/                         # Page HTML mockée pour les tests locaux (mock-oge.html)
├── package.json
├── tsconfig.json
└── webpack.config.js             # Compilation multi-cibles factorisée
```

---

## 🚀 Compilation & Packaging

### Compiler toutes les versions pour Chrome & Firefox
```bash
npm run build
```

### Compiler une version spécifique
```bash
npm run build:origin    # Version Origin (Chrome + Firefox)
npm run build:fixed     # Version Fixed (Chrome + Firefox)
npm run build:mixed     # Version Mixed (Chrome + Firefox)
npm run build:max       # Version Max (Chrome + Firefox)
```

### Générer les archives de distribution `.zip`
```bash
# Générer tous les packages zip
npm run pack

# Ou compiler + packager en une seule commande
npm run dist
npm run dist:origin
npm run dist:fixed
npm run dist:mixed
npm run dist:max
```

Les fichiers générés se trouvent dans `dist/` :
- `dist/origin/chrome` & `dist/origin/firefox` (`oge-parser-origin-*-v5.7.0.zip`)
- `dist/fixed/chrome` & `dist/fixed/firefox` (`oge-parser-fixed-*-v5.7.1.zip`)
- `dist/mixed/chrome` & `dist/mixed/firefox` (`oge-parser-mixed-*-v5.8.0.zip`)
- `dist/max/chrome` & `dist/max/firefox` (`oge-parser-max-*-v6.0.0.zip`)

---

## 🌐 Installer et tester une version dans le navigateur

### Google Chrome / Brave / Edge
1. Rendez-vous sur `chrome://extensions/`.
2. Activez le **Mode développeur** (en haut à droite).
3. Cliquez sur **Charger l'extension non empaquetée**.
4. Sélectionnez le dossier de votre choix :
   - `dist/origin/chrome`
   - `dist/fixed/chrome`
   - `dist/mixed/chrome`
   - `dist/max/chrome`

### Mozilla Firefox
1. Rendez-vous sur `about:debugging#/runtime/this-firefox`.
2. Cliquez sur **Charger un module temporaire...**.
3. Sélectionnez le fichier `manifest.json` ou l'archive `.zip` correspondante dans `dist/<version>/firefox/`.

---

## 🌿 Gestion des Branches Git

- **`master`** : Branche principale alignée sur la version d'origine (`ORIGIN`).
- **`ORIGIN`** : Contient strictement le code source originel tel quel (`v5.7.0`).
- **`ENHANCED`** : Contient l'architecture modulaire et les 4 versions (`Origin`, `Fixed`, `Mixed`, `Max`).
