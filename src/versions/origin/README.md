# OGE Parser — Origin (`v5.8.0`)

Version restylisée du tableau OGE en **glassmorphisme** : réorganise visuellement le tableau natif sans tableau de bord séparé.

## Fonctionnalités
- Cartes en verre dépoli par UE avec fond dégradé.
- Hiérarchie claire des pastilles de moyennes : **UE** > **Pôle** > **Matière**.
- Lignes de notes compactes avec coefficients au format `xNombre` colorés sur une échelle de `1` à `10` (du gris neutre au rouge).
- Support complet des **anciens semestres post-jury** à 6 colonnes (`Vous`, `Promo`, `Mini`, `Maxi`, `Rang`) sur bureau et mobile.
- Mise à jour automatique lors du changement de semestre (AJAX PrimeFaces).

## Compilation & Packaging
```bash
npm run build:origin  # Génère dist/origin/chrome et dist/origin/firefox
npm run dist:origin   # Génère aussi les archives .zip dans dist/
```

## Installation
- **Releases GitHub** : télécharger `oge-parser-origin-chrome-v5.8.0.zip` ou `oge-parser-origin-firefox-v5.8.0.zip` sur https://github.com/FreezWRLD/ogeparser/releases/latest.
- **Chrome / Edge / Brave** : charger le dossier `dist/origin/chrome` depuis `chrome://extensions/` (Mode développeur).
- **Firefox** : charger `dist/origin/firefox/manifest.json` depuis `about:debugging#/runtime/this-firefox`.
