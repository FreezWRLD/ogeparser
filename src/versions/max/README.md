# OGE Parser — Max (`v6.0.0`)

Version complète d'OGE Parser avec tableau de bord interactif, bascule multi-vues, thèmes Clair/Sombre et simulateur de notes multi-UE.

## Fonctionnalités
- **Sélecteur dans la barre supérieure** :
  - **Max** : tableau de bord moderne avec moyenne générale, statut (`Valide` / `Passe` / `Invalide`), ECTS et rectangles cliquables par UE.
  - **Origin** : vue tableau OGE restylisée en glassmorphisme.
  - **Basic** : vue tableau OGE native avec les moyennes en bout de ligne.
  - **Clair / Sombre** : thème persisté et appliqué aux 3 vues (`Max`, `Origin`, `Basic`).
- **Regroupement par ressource** : en-têtes colorés par pôle (Ressources / SAÉ), grille compacte des notes et coefficients `xNombre` colorés (`1..10`).
- **Simulateur de notes** :
  - Activation/désactivation de chaque note au clic.
  - Bouton flottant `+` (disponible sur toutes les vues) et boutons `+ Note` par ressource avec combobox, steppers `-`/`+` et barème personnalisable (ex. `/20`, `/10`).
  - Propagation automatique d'une note simulée sur toutes les UEs partageant la ressource.
- **Navigation entre semestres** directement depuis le dashboard et support des anciens semestres post-jury.

## Compilation & Packaging
```bash
npm run build:max     # Génère dist/max/chrome et dist/max/firefox
npm run dist:max      # Génère aussi les archives .zip dans dist/
```

## Installation
- **Chrome / Edge / Brave** : charger le dossier `dist/max/chrome` depuis `chrome://extensions/` (Mode développeur).
- **Firefox** : charger `dist/max/firefox/manifest.json` depuis `about:debugging#/runtime/this-firefox`.
