# OGE Parser — Max (`v12.0.0`)

Version complète d'OGE Parser avec tableau de bord interactif, bascule multi-vues, thèmes Clair/Sombre et simulateur de notes multi-UE.

## Liens & Téléchargement
- **Chrome Web Store** : https://chromewebstore.google.com/detail/oge-parser-max/hkfcnjcedlbdedgoeeadhbdllmkgipfb?hl=fr
- **Firefox Add-ons (AMO)** : https://addons.mozilla.org/firefox/addon/oge-parser-max/
- **Releases GitHub (`.zip` Chrome & Firefox)** : https://github.com/FreezWRLD/ogeparser/releases/latest

## Fonctionnalités
- **Sélecteur dans la barre supérieure** :
  - **Max** : tableau de bord moderne avec moyenne générale, statut (`Valide` / `Passe` / `Invalide` / `Bloqué`), suivi des compétences (et ECTS lorsqu'ils sont renseignés) et rectangles cliquables par UE.
  - **Origin** : vue tableau OGE restylisée en glassmorphisme.
  - **Basic** : vue tableau OGE native avec les moyennes en bout de ligne.
  - **Clair / Sombre** : thème persisté et appliqué aux 3 vues (`Max`, `Origin`, `Basic`).
- **Règles BUT** : prise en compte des moyennes annuelles par compétence (RCUE), blocage de dette BUT 1 → BUT 2, compétences terminales en BUT 2 (`C1`, `C2`, `C6`) et validation stricte `≥ 10/20` en BUT 3.
- **Regroupement par ressource** : en-têtes colorés par pôle (Ressources / SAÉ), grille compacte des notes et coefficients `xNombre` colorés (`1..10`).
- **Simulateur de notes** :
  - Activation/désactivation de chaque note au clic.
  - Bouton flottant **labo** (disponible sur toutes les vues) pour activer/désactiver le mode édition sans effacer la simulation en cours, avec bouton de réinitialisation au-dessus dès qu'une simulation est active, et boutons `+ Note` par ressource avec combobox, steppers `-`/`+` et barème personnalisable (ex. `/20`, `/10`).
  - Propagation automatique d'une note simulée sur toutes les UEs partageant la ressource.
- **Navigation entre semestres** directement depuis la barre supérieure (`S1`..`S6`), support complet des anciens semestres post-jury avec comparaison promotion (`Vous`, `Promo`, `Min`, `Max`, `Rang`, jauges 0–20) et timeline d'évolution de la moyenne et des statuts BUT.

## Compilation, tests & packaging
```bash
npm test              # Exécute les tests unitaires du socle et de la version Max
npm run build:max     # Génère dist/max/chrome et dist/max/firefox
npm run dist:max      # Génère aussi les archives .zip dans dist/
```

## Installation
- **Chrome Web Store (officiel)** : installer depuis le [Chrome Web Store](https://chromewebstore.google.com/detail/oge-parser-max/hkfcnjcedlbdedgoeeadhbdllmkgipfb?hl=fr).
- **Firefox (officiel)** : installer depuis [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/) ou depuis une [Release GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
- **Chrome / Edge / Brave** : charger le dossier `dist/max/chrome` (ou le `.zip` décompressé depuis les Releases GitHub) dans `chrome://extensions/` (Mode développeur).
- **Firefox (local / dev)** : charger `dist/max/firefox/manifest.json` depuis `about:debugging#/runtime/this-firefox`.

## Origine & Crédits
- **Auteur du projet original** : **Helix (`helix7090`)**, créateur de l'extension Chrome originale **OGE Parser (v5.7)** (`pcojaianimgngpbckoecalcimfppkpcg`).
- La version **Max** s'appuie directement sur le socle `src/core/` (modèle métier, parseurs DOM et chaînes, stratégie historique `StrategieCalculDirectRessources`, échelle de couleurs `Green`/`Orange`/`Red`/`Black` et affichage natif dans `MainPageGradeDisplay`/`MainPageGradeView`) issu de la rétro-ingénierie de l'extension d'Helix (`helix7090`), ainsi que sur les classes `td.R` et les sélecteurs OGE réutilisés dans `MaxDashboard`, `SemesterStore`, `ParseurBilanHtml`, `SimulateurNotes`, `RenduDashboardMax`, `JourneyRenderer`, `DetailsPageView`, `rawTableGlass.css` et `maxStyle.css`.
- Pour l'inventaire complet des éléments dérivés et la mention juridique relative au Code de la propriété intellectuelle (art. L121-1, L122-6 et L122-6-1 CPI), voir le [`README.md` racine](../../../README.md#credits-et-propriete-intellectuelle).

