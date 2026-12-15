# OGE Parser — Origin (`v5.8.0`)

Version restylisée du tableau OGE en **glassmorphisme** : réorganise visuellement le tableau natif sans tableau de bord séparé, tout en appliquant la pondération officielle par pôles BUT (`StrategieCalculPolesBUT`, plus fiable en cas de ressource neutralisée ou sans note que l'ancienne formule directe par ressources `StrategieCalculDirectRessources`).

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

## Origine & Crédits
- **Auteur du projet original** : **Helix (`helix7090`)**, créateur de l'extension Chrome originale **OGE Parser (v5.7)** (`pcojaianimgngpbckoecalcimfppkpcg`).
- La version **Origin** repose directement sur le moteur de parsing (`Parser`, `GradeParser`, `ViewParser`, `StringParser`), la hiérarchie de modèle (`Semestre`, `UE`, `Ressource`, `Section`, `Note`) et les cellules injectées (`td.R` avec classes `Green`/`Orange`/`Red`/`Black` dans `MainPageGradeView` / `DOMElementBuilder` / `gradesStyle.css`) issus de la rétro-ingénierie d'OGE Parser v5.7 d'Helix, enrichis par une surcouche CSS glassmorphisme (`rawTableGlass.css`).
- Pour l'inventaire complet des éléments dérivés et la mention relative au Code de la propriété intellectuelle (art. L121-1, L122-6 et L122-6-1 CPI), voir la section [Crédits, origine du projet & propriété intellectuelle](../../../README.md#credits-et-propriete-intellectuelle) du `README.md` racine.

