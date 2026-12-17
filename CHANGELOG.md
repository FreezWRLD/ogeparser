# Changelog — OGE Parser

Toutes les évolutions notables de **OGE Parser (Max)** sont documentées ici.

## [v12.0.0] — 2026-12-17

### Nouveautés & Améliorations (v12.0.0)

- **Statistiques officielles du jury sur les semestres passés (`#39`)** :
  - Ajout du panneau **Bilan officiel du jury** dans l'en-tête des semestres clôturés (`Vous`, `Promo`, `Min`, `Max`, `Rang`, indicateur d'ajustement jury `*`, meilleur rang) et d'une jauge horizontale 0–20 (étendue Min–Max, seuil 10/20, repère Promo et position Vous).
  - Affichage des classements par quartile sur les cartes UE et les cases Ressources/SAÉ, barre de comparaison sur l'en-tête de pôle déplié et bandeau 5 colonnes intégré sur chaque ressource/SAÉ.
- **Timeline d'évolution de la moyenne & statuts BUT (`#11`, `#36`)** :
  - Historique chronologique SVG des moyennes du semestre face aux seuils `10/20` et `8/20`, jalons récents datés et suivi du statut (`Valide`, `Passe`, `Invalide`, `Bloqué`) dans la fenêtre **Stats** et sur `detailsEtu.xhtml`.
- **Sélecteur de semestres unique (`#39`)** :
  - Masquage du sélecteur de semestres natif redondant en modes `Origin`, `Basic` et `Détail Natif` lorsque la barre supérieure unifiée (`OgeShell`) est active.
- **Style des tableaux de comparaison, ergonomie & accessibilité WCAG AA** :
  - Alignement des comparatifs promo/jury sur les couleurs de base de l'extension : suppression des halos lumineux (`box-shadow`/`text-shadow`) et des accents cyan style « Halo », et coloration des badges de rang selon l'échelle 4 tons (`Vert` / `Jaune` / `Orange` / `Rouge`).
  - Bandeau comparatif par ressource intégré pleine largeur, grilles mobiles réorganisées sans troncature ni collision (en `Max` et sur les tableaux `Origin` post-jury à 6 colonnes), suppression du double défilement sur `bilanEtu`/`detailsEtu`, légende de jauge synchronisée avec la couleur de la note et attributs `aria-label` explicites sur les classements et écarts.

### Corrections (v12.0.0)

- **Détection globale des nouvelles notes sur « Par matière » (`#38`)** :
  - Repérage automatique des nouvelles notes dès l'ouverture de `detailsEtu.xhtml` par comparaison des compteurs `(N notes)` avant même de cliquer sur une matière, et synchronisation de l'acquittement `Vu` avec le bilan.
- **Filtrage des dates courtes programmées (`#34`, `#35`)** :
  - Ignorance des dates courtes (`dd/mm`) et mentions programmées (`note programmée`, `à venir`) lors du parsing des notes, et correction de régressions mineures v11.

### Packs à déployer (v12.0.0)

- **Chrome Web Store** : `dist/oge-parser-max-chrome-v12.0.0.zip`
- **Firefox Add-ons (AMO)** : `dist/oge-parser-max-firefox-v12.0.0.zip` + archive source `dist/oge-parser-max-source-v12.0.0.zip`
- **Userscripts** : `dist/oge-parser-max.user.js` (`dist/oge-parser-origin.user.js`, `dist/oge-parser-basic.user.js`)
- **Firefox auto-hébergé** : `dist/oge-parser-max-firefox-selfhosted-unsigned-v12.0.0.zip` + `dist/updates.json`

---

## [v11.0.0] — 2026-12-16

### Nouveautés & Améliorations (v11.0.0)

- **Bouton flottant Labo & Réinitialisation (`#5`)** :
  - Remplacement du bouton flottant `+` par une icône **labo (fiole)** : recliquer dessus désactive et masque les contrôles d'édition/ajout sans supprimer la simulation en cours.
  - Apparition d'un bouton flottant de **réinitialisation** juste au-dessus du bouton labo dès qu'une action de simulation est active, permettant de réinitialiser et quitter complètement la simulation en un clic.
- **Sélecteur de semestres centré dans la barre supérieure (`#7`)** :
  - Déplacement et centrage des onglets semestres normalisés (`S1`..`S6`, désambiguïsés avec libellé complet au survol) dans la barre de contrôle en haut de l'écran sur `bilanEtu.xhtml` et `detailsEtu.xhtml`.
- **En-tête de synthèse & pôles UE épurés (`#6`)** :
  - Remplacement de `Compétences ≥ 10` dans l'en-tête principal par un sous-titre global `Ressources : X` et `SAÉ : X` avec infobulles explicatives, et passage de `Notes publiées` en ligne de paragraphe plus discrète.
  - Simplification des cases **Ressources** et **SAÉ** dans chaque UE (sans points colorés, pourcentages ni fonds/bordures colorés) avec alignement compact sur une seule ligne, même sur petit écran.
- **Schéma radar des compétences dans Stats (`#9`)** :
  - Déplacement exclusif du graphique polygonal/hexagonal **Profil de compétences** dans la fenêtre **Stats** (*Parcours & comparaisons*), retiré du tableau de bord principal.

### Corrections (v11.0.0)

- **Calcul et parsing des coefficients Ressources / SAÉ** : restriction stricte de l'extraction des coefficients au bloc titre (`td:first-child > div:first-child`) afin d'éviter toute lecture erronée d'une note de section (`x5.8`, `x18.5` au lieu de `x40`) et renouvellement du cache local (`oge_semesters_v3`) pour recalculer tous les semestres.

### Packs à déployer (v11.0.0)

- **Chrome Web Store** : `dist/oge-parser-max-chrome-v11.0.0.zip`
- **Firefox Add-ons (AMO)** : `dist/oge-parser-max-firefox-v11.0.0.zip` + archive source `dist/oge-parser-max-source-v11.0.0.zip`
- **Userscripts** : `dist/oge-parser-max.user.js` (`dist/oge-parser-origin.user.js`, `dist/oge-parser-basic.user.js`)
- **Firefox auto-hébergé** : `dist/oge-parser-max-firefox-selfhosted-unsigned-v11.0.0.zip` + `dist/updates.json`

---

## [v10.0.0] — 2026-12-16

### Nouveautés (v10.0.0)

- **Détection persistante et acquittement des nouvelles notes (`#8`)** :
  - Repérage automatique des nouvelles évaluations publiées entre deux visites sur `bilanEtu.xhtml` et `detailsEtu.xhtml`, avec sauvegarde par étudiant et par semestre.
  - Bandeau récapitulatif en haut du bilan avec raccourci vers l'UE concernée, pastilles de compteur sur les cartes UE, badge sur les notes concernées et boutons individuels **Vu** / **Tout marquer comme vu** (faisant aussi disparaître les badges natifs OGE après acquittement).
- **Schéma radar des compétences (`#9`)** :
  - Panneau **Profil de compétences** intégré dans la fenêtre **Stats** (*Parcours & comparaisons*), affichant un graphique polygonal/hexagonal SVG des moyennes de compétences du semestre face au seuil de validation (`10/20`) et au plancher (`8/20`), avec légende explicite et repli automatique en barres sous 3 compétences.
- **Séparation stricte mode Bilan / mode Simulation (`#5`)** :
  - Le tableau de bord affiche désormais par défaut les données officielles strictes (sans aucune simulation active).
  - Entrée et sortie explicites du **Mode édition / simulation** via le bouton flottant labo (fiole) : recliquer dessus masque les contrôles de modification et d'ajout sans supprimer les notes/moyennes simulées actives.
  - Bouton flottant de **réinitialisation** affiché au-dessus du bouton labo dès qu'une action de simulation est active, permettant de réinitialiser et quitter complètement la simulation en un clic, avec barre d'outils dédiée et compteur différencié entre notes officielles et simulées.
- **Alignement compact Ressources / SAÉ & en-tête de synthèse (`#6`)** :
  - Cases épurées et compactes des moyennes **Ressources** et **SAÉ** alignées sur une seule ligne dans chaque carte UE (y compris sur mobile), avec conservation des en-têtes colorés en vue dépliée.
  - Ajout d'un sous-titre global `Ressources : X` et `SAÉ : X` avec infobulles explicatives sous la moyenne générale (remplaçant `Compétences ≥ 10`), et affichage discret de `Notes publiées` en paragraphe normal.
- **Sélecteurs de semestres centrés dans la barre supérieure (`#7`)** :
  - Onglets compacts normalisés (`S1`..`S6`, désambiguïsés en cas de doublons avec libellé complet au survol) centrés dans la barre de contrôle en haut de l'écran sur `bilanEtu.xhtml` et `detailsEtu.xhtml`, et simplifiés sur `absencesEtu.xhtml`.
- **Architecture, règles métier BUT & tests (`#17`, `#18`, `#19`, `#21`)** :
  - Refonte SOLID (SRP, DIP, OCP, suppression des singletons), remplacement complet de `NaN` par `number | null`, règles métier BUT configurables (`EvaluateurValidationBUT`, `ReglesValidationBUT` : RCUE, dette BUT 1 → BUT 2, compétences terminales BUT 2, validation stricte ≥ 10 en BUT 3, ECTS configurables) et ajout d'une suite de **40 tests unitaires** (`node:test`).
- **Documentation & transparence (`#15`, `#16`)** :
  - Ajout des crédits explicites à **Helix (`helix7090`)**, auteur original d'OGE Parser v5.7, mention du statut de projet étudiant non officiel de l'IUT de Dijon et bouton **Chrome Web Store** dans le README.

### Corrections & Sécurité

- **Parsing SAÉ, coefficients et dates (`#12`, `#13`)** : extraction fiable des moyennes et coefficients ressources/SAÉ limitée au bloc titre (`td:first-child > div:first-child`) afin de ne jamais lire une note de section (`<span>5.80</span>`, `<span>18.50</span>`…) comme coefficient, préservation des coefficients `0` explicites, filtrage des dates et mentions programmées (`note programmée`, `à venir`) et renouvellement du cache local (`oge_semesters_v3`) pour recalculer proprement tous les semestres.
- **Boutons de mode en thème clair (`#14`)** : conservation des boutons **Max / Origin / Basic** lors du basculement vers le mode clair et adoption propre des nœuds DOM via `importNode`.
- **Barre supérieure sur mobile (`#4`)** : suppression des superpositions de boutons sur petits écrans.
- **Accessibilité WCAG AA (`#10`)** : amélioration des contrastes en modes Clair/Sombre, ajout d'attributs ARIA (`role`, `aria-expanded`, `aria-pressed`, `aria-label`) et visibilité du focus clavier.
- **Sécurité XSS (`#20`)** : échappement systématique des données OGE et saisies utilisateur (`escapeHtml`, `setHtmlContent`) et suppression du code mort.

### Packs à déployer (v10.0.0)

- **Chrome Web Store** : `dist/oge-parser-max-chrome-v10.0.0.zip`
- **Firefox Add-ons (AMO)** : `dist/oge-parser-max-firefox-v10.0.0.zip` + archive source `dist/oge-parser-max-source-v10.0.0.zip`
- **Userscripts** : `dist/oge-parser-max.user.js` (`dist/oge-parser-origin.user.js`, `dist/oge-parser-basic.user.js`)
- **Firefox auto-hébergé** : `dist/oge-parser-max-firefox-selfhosted-unsigned-v10.0.0.zip` + `dist/updates.json`

---

## [v9.0.0] — 2026-12-14

- **Page Assiduité (`absencesEtu.xhtml`)** : récapitulatif heures d'absences et retards (justifiés/injustifiés), bulle de statut **Bonus / Malus (Article 15)** et thèmes Clair/Sombre.
- **Page Résultats (`resultatEtu.xhtml`)** : cartes de décision du jury stylisées et boutons de téléchargement PDF pleine largeur.
- **Accueil & pages natives (`home.xhtml`, `dossierEtu.xhtml`, `planningEtu.xhtml`)** : thèmes Clair/Sombre unifiés (dont FullCalendar) et bordures des tuiles d'accueil harmonisées.
- **Injection `document_start`** : application immédiate du thème pour supprimer le flash blanc.
- **Origin au défilement** : fond radial fixe (`body.oge-show-raw-tables::before`) éliminant la séparation horizontale.

## [v8.0.0] — 2026-12-14

- **Simulateur** : coefficient configurable jusqu'à `40` et case à cocher pour répliquer ou non une note simulée sur les autres UE partageant la matière.

## [v7.3.0] — 2026-12-14

- **Enveloppe unifiée (`/oge/*`)** : menu latéral moderne, bascule rapide Clair/Sombre et liens de signalement de bugs.
- **Synchronisation silencieuse & Stats** : préchargement des semestres en arrière-plan, changement instantané en mémoire, panneau **Parcours & comparaisons** (timeline S1–S6, courbes, RCUE).
- **Compétences & BUT 2** : bandeaux couleur `C1`–`C6`, switch Tout / Ressources / SAÉ, coefficients inline `xCOEF`, statut violet **Bloqué** en BUT 2 (`C1`, `C2`, `C6`) et fiche `detailsEtu.xhtml` ancrée au défilement.

## [v7.2.0 / v7.2.1] — 2026-12-10

- Ajout de la vue dédiée **Par matière (`detailsEtu.xhtml`)**, packaging **Userscripts** (`.user.js`) et support **Safari macOS** via CI.

## [v7.1.0] — 2026-12-09

- Simulation par modification directe d'une note existante (crayon, barème au choix, bouton Rétablir) et corrections de contrastes/superpositions.

## [v7.0.0 / v7.0.1] — 2026-12-07

- Refonte modulaire **Basic (`v5.7.0`) / Origin (`v5.8.0`) / Max (`v7.0.0`)**, tableau de bord Max, thèmes Clair/Sombre, simulateur d'ajout/désactivation de notes et publication AMO.
