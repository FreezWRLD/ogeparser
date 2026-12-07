---
description: Règles de test et de prévisualisation en direct pour OGE Parser
---

# OGE Parser — Règles de test navigateur

- **Toujours tester sur le vrai site OGE** (`https://iutdijon.u-bourgogne.fr/oge/stylesheets/etu/bilanEtu.xhtml`, via `https://casiut21.u-bourgogne.fr/login?service=https%3A%2F%2Fiutdijon.u-bourgogne.fr%2Foge%2Fstylesheets%2Fetu%2FbilanEtu.xhtml`) plutôt que sur `test/mock-oge.html` ou `http://localhost:3000/test/mock-oge.html`, sauf demande explicite de l'utilisateur.
- **Utiliser `ego-browser`** pour ouvrir le site réel, se connecter (ou reprendre la session déjà connectée) et injecter directement les fichiers compilés depuis `dist/max/chrome/` (`View/gradesStyle.css`, `View/maxStyle.css`, `View/rawTableGlass.css`, `Model/ContentScript.bundle.js`).
- **Vérifier systématiquement** les modes `Max` et `Origin`, ainsi que le changement d'onglet entre le semestre courant et les anciens semestres post-jury.
