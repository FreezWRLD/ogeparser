# OGE Parser — Basic (`v5.7.0`)

Version minimaliste de l'extension OGE Parser : conserve le tableau OGE natif tel quel et ajoute uniquement les moyennes calculées au bout de chaque ligne (UE, Pôle Ressources, Pôle SAÉ, Ressources et SAÉ).

## Fonctionnalités
- Calcul des moyennes selon la pondération officielle BUT (Pôles Ressources / SAÉ).
- Cellules de résultats colorées au bout de chaque ligne (`Vert` ≥ 10, `Orange` 8–10, `Rouge` < 8, `Noir` N/A).
- Mise à jour automatique lors du changement d'onglet de semestre (AJAX PrimeFaces).
- Aucune modification visuelle du tableau OGE d'origine.

## Compilation & Packaging
```bash
npm run build:basic   # Génère dist/basic/chrome et dist/basic/firefox
npm run dist:basic    # Génère aussi les archives .zip dans dist/
```

## Installation
- **Releases GitHub** : télécharger `oge-parser-basic-chrome-v5.7.0.zip` ou `oge-parser-basic-firefox-v5.7.0.zip` sur https://github.com/FreezWRLD/ogeparser/releases/latest.
- **Chrome / Edge / Brave** : charger le dossier `dist/basic/chrome` depuis `chrome://extensions/` (Mode développeur).
- **Firefox** : charger `dist/basic/firefox/manifest.json` depuis `about:debugging#/runtime/this-firefox`.
