# OGE Parser

Extension Web (Chrome & Firefox) permettant de calculer et d'afficher les moyennes et estimations sur le bilan des notes de la plateforme **OGE** de l'IUT de Dijon (Université de Bourgogne), avant la délibération du jury.

---

## 🌟 Fonctionnalités

- **Calcul en temps réel des moyennes :**
  - Moyenne globale par Unité d'Enseignement (UE).
  - Moyenne du Pôle Ressources et détail par Ressource.
  - Moyenne du Pôle SAÉ et détail par SAÉ.
  - Prise en compte rigoureuse des coefficients des sections, des ressources et des UEs.
  - Normalisation des notes sur base 20.
- **Indication visuelle par code couleur :**
  - 🟢 **Vert** : Note $\ge$ 10/20
  - 🟠 **Orange** : Note entre 8/20 et 10/20
  - 🔴 **Rouge** : Note $<$ 8/20
  - ⚫ **Noir** : Note N/A ou non calculable
- **Message d'avertissement actualisé :**
  - Détecte automatiquement la date de fin du semestre / jury et insère un avertissement rappelant que les moyennes affichées sont des estimations non officielles.
- **Compatibilité multi-navigateurs :**
  - **Google Chrome** (Manifest V3)
  - **Mozilla Firefox** (Manifest V3 avec `browser_specific_settings.gecko`)

---

## 📁 Architecture du projet

```text
ogeparser/
├── assets/
│   └── OGE-Parser-Logo.png
├── manifests/
│   ├── manifest.chrome.json      # Manifest V3 pour Chrome
│   └── manifest.firefox.json     # Manifest V3 pour Firefox
├── scripts/
│   └── pack.py                   # Script de packaging zip multiplateforme
├── src/
│   ├── ContentScript.ts          # Point d'entrée du content script
│   ├── Content.ts                # Orchestration du parsing et de l'affichage
│   ├── DependencyInjector.ts     # Injection des dépendances d'affichage
│   ├── Model/
│   │   ├── LogicLayer/
│   │   │   ├── Factories/        # Construction de l'arborescence du semestre
│   │   │   └── Parsing/          # Analyseurs DOM & chaînes (GradeParser, ViewParser, StringParser)
│   │   └── Types/
│   │       └── Grades/           # Entités métier (Semestre, UE, Ressource, Section, Note)
│   └── View/
│       ├── DOMElementBuilder.ts  # Génération des cellules HTML avec styles
│       ├── GradeDisplay.ts       # Interface d'affichage
│       ├── gradesStyle.css       # Styles CSS injectés
│       └── GradeDisplay/MainPage/ # Composants d'injection dans la page principale
├── package.json
├── tsconfig.json
└── webpack.config.js
```

---

## 🚀 Installation & Développement

### 1. Prérequis

- [Node.js](https://nodejs.org/) (v18+)
- Python 3 (pour le packaging `.zip`)

### 2. Installation des dépendances

```bash
npm install
```

### 3. Compilation

- **Compiler pour tous les navigateurs (Chrome & Firefox) :**
  ```bash
  npm run build
  ```
- **Compiler uniquement pour Chrome :**
  ```bash
  npm run build:chrome
  ```
- **Compiler uniquement pour Firefox :**
  ```bash
  npm run build:firefox
  ```

### 4. Génération des archives `.zip` pour publication

```bash
npm run dist
```
Les fichiers générés se trouveront dans le dossier `dist/` :
- `dist/chrome/` et `dist/oge-parser-chrome-v5.7.0.zip`
- `dist/firefox/` et `dist/oge-parser-firefox-v5.7.0.zip`

---

## 🌐 Charger l'extension dans son navigateur

### Google Chrome / Brave / Edge / Chromium

1. Rendez-vous sur `chrome://extensions/`
2. Activez le **Mode développeur** (en haut à droite).
3. Cliquez sur **Charger l'extension non empaquetée**.
4. Sélectionnez le dossier `dist/chrome`.

### Mozilla Firefox

1. Rendez-vous sur `about:debugging#/runtime/this-firefox`
2. Cliquez sur **Charger un module temporaire...**
3. Sélectionnez le fichier `dist/firefox/manifest.json` ou l'archive `dist/oge-parser-firefox-v5.7.0.zip`.

---

## 🧪 Test

L'extension s'active automatiquement sur l'URL :
`https://iutdijon.u-bourgogne.fr/oge/stylesheets/etu/bilanEtu.xhtml`
