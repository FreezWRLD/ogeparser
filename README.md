# OGE Parser (Branche ENHANCED)

Extension Web (Chrome & Firefox) permettant de calculer et d'afficher les moyennes sur le bilan des notes **OGE** de l'IUT de Dijon (Université de Bourgogne), avant la délibération du jury.

Cette branche propose une architecture modulaire **DRY** regroupant **3 extensions** complémentaires :

1. **Basic (`v5.7.0`)** : Tableau OGE natif avec uniquement les moyennes calculées au bout des lignes (UE, Pôles, Ressources, SAÉ).
2. **Origin (`v5.8.0`)** : Tableau OGE restylisé en **glassmorphisme** (cartes translucides, hiérarchie de pastilles, coefficients `xNombre` colorés de 1 à 10, support des anciens semestres post-jury).
3. **Max (`v7.0.1`)** : Tableau de bord complet regroupé par ressource avec bascule **Max / Origin / Basic**, thème **Clair / Sombre**, navigation entre semestres et simulateur de notes multi-UE.

---

## Téléchargement & Liens

- **Firefox Add-ons (Max — PC & Android)** : https://addons.mozilla.org/firefox/addon/oge-parser-max/
- **Releases GitHub (archives `.zip` Chrome & Firefox — Basic, Origin, Max)** : https://github.com/FreezWRLD/ogeparser/releases/latest
- **Dépôt GitHub & Support (Issues)** : https://github.com/FreezWRLD/ogeparser/issues

---

## Les 3 Extensions Disponibles

| Extension | Version | Description | Documentation dédiée |
| :--- | :--- | :--- | :--- |
| **Basic** | `5.7.0` | Tableau OGE natif + moyennes calculées en bout de ligne | [src/versions/basic/README.md](src/versions/basic/README.md) |
| **Origin** | `5.8.0` | Tableau OGE en glassmorphisme + coefficients `xNombre` + support anciens semestres | [src/versions/origin/README.md](src/versions/origin/README.md) |
| **Max** | `7.0.1` | Dashboard interactif + simulateur multi-UE + modes Max/Origin/Basic + Clair/Sombre | [src/versions/max/README.md](src/versions/max/README.md) |

---

## Architecture du Projet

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
│   └── pack.py                   # Packaging zip multi-versions
├── src/
│   ├── core/                     # Cœur partagé (modèle, parseurs, stratégies, vue)
│   └── versions/
│       ├── basic/                # Extension Basic (v5.7.0) + README.md
│       ├── origin/               # Extension Origin (v5.8.0) + README.md
│       └── max/                  # Extension Max (v7.0.1) + styles + README.md
├── package.json
├── tsconfig.json
└── webpack.config.js
```

---

## Compilation & Packaging

### Compiler toutes les extensions (Chrome & Firefox)
```bash
npm run build
```

### Compiler une extension spécifique
```bash
npm run build:basic
npm run build:origin
npm run build:max
```

### Générer les archives `.zip`
```bash
npm run dist          # Compile et génère tous les .zip dans dist/
npm run dist:basic
npm run dist:origin
npm run dist:max
```

Les fichiers générés se trouvent dans `dist/` :
- `dist/basic/chrome` & `dist/basic/firefox` (`dist/oge-parser-basic-*-v5.7.0.zip`)
- `dist/origin/chrome` & `dist/origin/firefox` (`dist/oge-parser-origin-*-v5.8.0.zip`)
- `dist/max/chrome` & `dist/max/firefox` (`dist/oge-parser-max-*-v7.0.1.zip`)

---

## Installation dans le Navigateur

### Google Chrome / Brave / Edge
1. Ouvrir `chrome://extensions/`.
2. Activer le **Mode développeur**.
3. Cliquer sur **Charger l'extension non empaquetée** et sélectionner `dist/basic/chrome`, `dist/origin/chrome` ou `dist/max/chrome`.

### Mozilla Firefox
1. Ouvrir `about:debugging#/runtime/this-firefox`.
2. Cliquer sur **Charger un module temporaire...**.
3. Sélectionner `manifest.json` dans `dist/<version>/firefox/` ou l'archive `.zip` correspondante.
