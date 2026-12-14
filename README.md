<a id="readme-top"></a>

<div align="center">
  <!-- Logo IUT Dijon / style UBE (bordeaux) — source Wikimedia Commons : https://commons.wikimedia.org/wiki/File:Logo_Université_Bourgogne_Europe.svg -->
  <!-- 💡 Recommandé : téléchargez le logo et remplacez le src par assets/OGE-Parser-Logo.png -->
  <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/Logo_Universit%C3%A9_Bourgogne_Europe.svg/512px-Logo_Universit%C3%A9_Bourgogne_Europe.svg.png" alt="Logo IUT Dijon — UBE" width="120" />
  <h1>OGE Parser</h1>
  <p>
    Extension Web et Userscript pour calculer et afficher les moyennes sur le bilan des notes
    (<code>bilanEtu.xhtml</code>) et le détail des notes par matière (<code>detailsEtu.xhtml</code>)
    sur OGE à l'IUT de Dijon.
  </p>

  <!-- Boutons principaux (liens externes) -->
  <p>
    <a href="#installation-universelle">
      <img src="https://img.shields.io/badge/Installer_l'extension-2ea44f?style=for-the-badge&logo=javascript&logoColor=white" alt="Installer l'extension" />
    </a>
    <a href="https://addons.mozilla.org/firefox/addon/oge-parser-max/">
      <img src="https://img.shields.io/badge/Firefox-FF7139?style=for-the-badge&logo=firefox-browser&logoColor=white" alt="Firefox" />
    </a>
    <a href="https://github.com/FreezWRLD/ogeparser/releases/latest">
      <img src="https://img.shields.io/badge/Releases-181717?style=for-the-badge&logo=github&logoColor=white" alt="Releases" />
    </a>
    <a href="https://github.com/FreezWRLD/ogeparser/issues">
      <img src="https://img.shields.io/badge/Bug-d73a4a?style=for-the-badge&logo=github&logoColor=white" alt="Bug" />
    </a>
  </p>

  <!-- Badges dynamiques -->
  <p>
    <a href="https://github.com/FreezWRLD/ogeparser/releases/latest">
      <img src="https://img.shields.io/github/v/release/FreezWRLD/ogeparser?style=flat-square&label=Derni%C3%A8re%20version&color=0969da" alt="Dernière version" />
    </a>
    <a href="https://addons.mozilla.org/firefox/addon/oge-parser-max/">
      <img src="https://img.shields.io/amo/users/oge-parser-max?style=flat-square&label=Utilisateurs%20Firefox&logo=firefox&color=FF7139" alt="Utilisateurs Firefox" />
    </a>
  </p>

  <!-- Navigation interne (ancres) -->
  <p>
    <a href="#installation-universelle"><img src="https://img.shields.io/badge/Installer_l'extension-555?style=flat-square" alt="Installer l'extension" /></a>
    <a href="#les-3-extensions"><img src="https://img.shields.io/badge/Les_3_extensions-555?style=flat-square" alt="Les 3 extensions" /></a>
    <a href="#developpement"><img src="https://img.shields.io/badge/Architecture_%26_Build-555?style=flat-square" alt="Architecture et compilation" /></a>
  </p>
</div>

---

## 🖼️ Aperçus

> 📸 Placeholders : remplacez chaque cellule par une capture d'écran de la page / du thème correspondant.

| Page / Thème | Capture |
| :--- | :---: |
| **Bilan** (`bilanEtu.xhtml`) | ![Aperçu du bilan](assets/screens/bilan.png) |
| **Détail par matière** (`detailsEtu.xhtml`) | ![Aperçu du détail par matière](assets/screens/details.png) |
| **Thème Basic** | ![Aperçu du thème Basic](assets/screens/basic.png) |
| **Thème Origin** | ![Aperçu du thème Origin](assets/screens/origin.png) |
| **Thème Max** | ![Aperçu du thème Max](assets/screens/max.png) |
| **Thème Halo** | ![Aperçu du thème Halo](assets/screens/halo.png) |
| *Libre (à compléter)* | *<!-- PLACEHOLDER -->* |
| *Libre (à compléter)* | *<!-- PLACEHOLDER -->* |

---

<a id="fonctionnalites"></a>
## Fonctionnalités

- **Calcul complet des moyennes (modèle BUT)** :
   - **Moyenne générale** (*Indicateur de performance non représentatif du statut de validation du semestre*)
   - **Moyenne** par **UE** (avec pondération Ressources / SAÉ),
   - **Moyenne** par **matière** et par section, suivi des
   - **Indicateur des ECTS validés** (`x / 30`)
   - **Statut du semestre** (*Valide*, *Passe*, *Invalide*).
- **Simulateur de notes interactif** : mesurer l'impact d'une note (écart affiché et réinitialisation en un clic).
  - **Ajouter une note projetée** appliquée automatiquement à toutes les UEs partageant la même ressource.
  - **Modifier une note existante**
  - **Désactiver une note existante** 
- **Page détail des notes (`detailsEtu.xhtml`) repensée** :
   - Bandeau **Nouvelles notes** pour repérer et ouvrir directement les derniers ajouts,
   - Moyennes par matière/section,
   - Rangs colorés et
   - Navigation adaptée au mobile.
- **3 modes d'affichage & thèmes Clair/Sombre** :
   - **Max** (tableau de bord complet),
   - **Origin** (tableaux OGE en verre dépoli)
   - **Basic** (tableau natif avec moyennes),
   - Préférences sauvegardées.
- **Navigation et export rapides** :
   - Changement de semestre intégré sans rechargement complet,
   - Saut rapide vers une UE et
   - Bouton **Copier la synthèse** pour partager son bilan en un clic.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

---

<a id="installation-universelle"></a>
## 🧩 Installer l'extension

<details>
  <summary><strong>💡 Comment fonctionne un userscript ?</strong></summary>
  <br />

  Un **userscript** est un simple fichier JavaScript (`.user.js`) qu'un **gestionnaire de scripts** (l'extension **Violentmonkey**, ou [Tampermonkey](https://www.tampermonkey.net/)) installe dans votre navigateur. Ce script est ensuite exécuté automatiquement par le gestionnaire, uniquement sur les pages OGE (`bilanEtu.xhtml` et `detailsEtu.xhtml`), pour y injecter l'interface d'OGE Parser.

  Concrètement :
  1. Vous installez d'abord le gestionnaire de scripts (une seule fois),
  2. puis vous ouvrez le fichier `.user.js` : le gestionnaire affiche une fenêtre d'installation,
  3. cliquez sur **Installer**, et le script s'active automatiquement à chaque visite d'OGE.

</details>

<details>
  <summary><strong>💡 Pourquoi choisir le userscript ?</strong></summary>
  <br />

  - **Mises à jour automatiques** : grâce aux métadonnées `@updateURL` et `@downloadURL`, le script se met à jour tout seul dès qu'une nouvelle version est publiée sur GitHub Releases.
  - **Un seul fichier** : tout tient dans un unique `.user.js`, compatible avec toutes les variantes (Max, Origin, Basic).
  - **100 % gratuit et open source** : aucun compte, aucune boutique d'extensions requise.
  - **Universel** : fonctionne sur Chrome, Edge, Brave, Firefox, Waterfox, Zen, Safari (macOS et iOS/iPadOS) et Android avec le même fichier.

</details>

> [!TIP]
> Le userscript fonctionne sur **Chrome, Edge, Brave, Firefox, Waterfox, Zen, Safari (macOS et iOS/iPadOS) et Android**. C'est la méthode la plus simple et la seule qui garantit des **mises à jour automatiques** partout. **Violentmonkey** est recommandé car il est open source et fiable.

1. Installez un gestionnaire de Userscripts adapté à votre navigateur :
   - **Chrome, Edge, Brave, Opera, Vivaldi** : [Violentmonkey](https://violentmonkey.github.io/).
   - **Firefox, Waterfox, Zen, LibreWolf** : [Violentmonkey](https://addons.mozilla.org/firefox/addon/violentmonkey/).
   - **Safari (macOS et iOS/iPadOS)** : application gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887).
2. Ouvrez directement le script **Max** :
   - **[Installer OGE Parser Max](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js)**
   - Variantes plus légères : [Origin](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-origin.user.js) et [Basic](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-basic.user.js).
3. Cliquez sur **Installer** dans la fenêtre du gestionnaire de scripts.
4. Connectez-vous à OGE sur `bilanEtu.xhtml` ou `detailsEtu.xhtml`.

> 🎬 **Tutoriel visuel** : GIF de démonstration à gauche, tutoriel vidéo YouTube à droite (cliquez sur la cover pour lancer la vidéo).

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel d'installation](assets/tuto-gif-placeholder.gif) | [![Tutoriel d'installation](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER : remplacez par votre GIF animé -->* | *<!-- PLACEHOLDER : remplacez l'ID de la vidéo YouTube si besoin -->* |

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

---

## 💻 PC (Windows, macOS, Linux)

### Chromium (Chrome, Edge, Brave, Opera, Vivaldi, Arc)

> 🎬 **Tutoriels** : GIF animé à gauche, vidéo YouTube à droite.

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel Chromium PC](assets/tuto-chromium-pc.gif) | [![Tutoriel Chromium PC](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER GIF -->* | *<!-- PLACEHOLDER vidéo YouTube -->* |

**1. Userscript (recommandé, mises à jour automatiques)**

1. Installez l'extension **[Violentmonkey](https://violentmonkey.github.io/)** depuis le Chrome Web Store.
2. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) : la fenêtre d'installation de Violentmonkey s'affiche.
3. Cliquez sur **Installer**.
4. Connectez-vous à OGE : les moyennes apparaissent automatiquement.

👉 Besoin de plus de détails ? Consultez la [section Installation PC détaillée](#installation-pc).

**2. Boutique d'extensions officielle**

> [!NOTE]
> Il n'existe pas de version Chrome Web Store : Chrome et Edge bloquent les mises à jour automatiques des extensions installées hors boutique. Privilégiez le userscript, ou passez par l'installation manuelle ci-dessous.

**3. Installation manuelle (⚠️ pas de mise à jour automatique)**

1. Téléchargez et décompressez `oge-parser-max-chrome-v*.zip` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
2. Ouvrez `chrome://extensions/` (ou `edge://extensions/`, `brave://extensions/`).
3. Activez le **Mode développeur**.
4. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier décompressé.
5. Pensez à re-télécharger chaque nouvelle version manuellement.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

### Firefox, Waterfox, Zen, LibreWolf, Floorp

> 🎬 **Tutoriels** : GIF animé à gauche, vidéo YouTube à droite.

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel Firefox PC](assets/tuto-firefox-pc.gif) | [![Tutoriel Firefox PC](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER GIF -->* | *<!-- PLACEHOLDER vidéo YouTube -->* |

**1. Userscript (recommandé, mises à jour automatiques)**

1. Installez **[Violentmonkey](https://addons.mozilla.org/firefox/addon/violentmonkey/)** depuis Firefox Add-ons.
2. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).
3. Cliquez sur **Installer** dans la fenêtre de Violentmonkey.

👉 Besoin de plus de détails ? Consultez la [section Installation PC détaillée](#installation-pc).

**2. Boutique d'extensions officielle (mises à jour automatiques via AMO)**

1. Ouvrez [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/).
2. Cliquez sur **Ajouter à Firefox**, puis **Ajouter** dans la fenêtre de confirmation.

**3. Installation manuelle (⚠️ pas de mise à jour automatique, extension supprimée automatiquement à la fermeture de Firefox)**

- **`.xpi` auto-hébergée** : installez `oge-parser-max-firefox-selfhosted-v*.xpi` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest) (signée via Mozilla `web-ext sign` quand `AMO_JWT_ISSUER` et `AMO_JWT_SECRET` sont définis dans les secrets du dépôt). Firefox vérifie ensuite [updates.json](https://github.com/FreezWRLD/ogeparser/releases/latest/download/updates.json) automatiquement.
- **Module temporaire** : ouvrez `about:debugging#/runtime/this-firefox`, cliquez sur **Charger un module temporaire...**, puis sélectionnez `manifest.json` dans le dossier `oge-parser-max-firefox-v*.zip` décompressé. L'extension disparaît dès que Firefox est fermé.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

### Safari (macOS)

> 🎬 **Tutoriels** : GIF animé à gauche, vidéo YouTube à droite.

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel Safari macOS](assets/tuto-safari-macos.gif) | [![Tutoriel Safari macOS](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER GIF -->* | *<!-- PLACEHOLDER vidéo YouTube -->* |

**1. Userscript (recommandé, gratuit, mises à jour automatiques)**

1. Installez l'application gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) depuis le Mac App Store.
2. Activez-la dans **Safari > Réglages > Extensions**.
3. Téléchargez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et placez-le dans le dossier configuré par Userscripts (ou installez-le depuis son URL).

👉 Besoin de plus de détails ? Consultez la [section Installation PC détaillée](#installation-pc).

**2. Boutique d'extensions officielle**

> [!NOTE]
> OGE Parser n'est pas distribué sur l'App Store : le userscript ci-dessus est la méthode officielle sur Safari.

**3. Installation manuelle (⚠️ pas de mise à jour automatique)**

1. Téléchargez `oge-parser-max-safari-macos-app.zip` (application macOS compilée avec `xcodebuild`) ou `oge-parser-max-safari-xcode.zip` (projet Xcode généré avec `xcrun safari-web-extension-converter`) depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
2. Lancez l'application `OGE Parser Max.app` (ou compilez le projet dans Xcode), puis activez l'extension dans **Safari > Réglages > Extensions**.
3. Sans compte Apple Developer payant, autorisez les extensions non signées dans le menu **Développement** de Safari.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

---

## 📱 Mobile

### Android : Firefox, Waterfox, IceRaven

> 🎬 **Tutoriels** : GIF animé à gauche, vidéo YouTube à droite.

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel Firefox Android](assets/tuto-firefox-android.gif) | [![Tutoriel Firefox Android](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER GIF -->* | *<!-- PLACEHOLDER vidéo YouTube -->* |

**1. Userscript (recommandé, mises à jour automatiques)**

1. Ouvrez le menu de Firefox Android > **Modules complémentaires**, puis installez **Violentmonkey**.
2. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et confirmez l'installation.

👉 Besoin de plus de détails ? Consultez la [section Installation mobile détaillée](#installation-mobile).

**2. Boutique d'extensions officielle (mises à jour automatiques)**

1. Ouvrez [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/) directement dans le navigateur.
2. Appuyez sur **Ajouter à Firefox**.

**3. Installation manuelle**

> [!NOTE]
> Firefox Android ne permet pas de charger une extension hors boutique de façon persistante : privilégiez le userscript ou la boutique AMO.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

### Android : Chromium (Edge Canary, Kiwi, Lemur, Mises)

> 🎬 **Tutoriels** : GIF animé à gauche, vidéo YouTube à droite.

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel Chromium Android](assets/tuto-chromium-android.gif) | [![Tutoriel Chromium Android](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER GIF -->* | *<!-- PLACEHOLDER vidéo YouTube -->* |

**1. Userscript (recommandé, mises à jour automatiques)**

1. Installez **Violentmonkey** dans le navigateur (ou via le menu Extensions sur Kiwi/Lemur/Edge Canary).
2. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et confirmez l'installation.

👉 Besoin de plus de détails ? Consultez la [section Installation mobile détaillée](#installation-mobile).

**2. Boutique d'extensions officielle**

> [!NOTE]
> Les navigateurs Chromium Android n'ont pas de boutique d'extensions : le userscript est la méthode officielle.

**3. Installation manuelle (⚠️ pas de mise à jour automatique)**

Les navigateurs permettant de charger un `.zip` (Kiwi, Lemur) acceptent aussi l'archive `oge-parser-max-chrome-v*.zip` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest), sans mise à jour automatique.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

### iOS / iPadOS : Safari

> 🎬 **Tutoriels** : GIF animé à gauche, vidéo YouTube à droite.

| GIF tutoriel (animé) | Tutoriel vidéo YouTube |
| :---: | :---: |
| ![GIF tutoriel Safari iOS](assets/tuto-safari-ios.gif) | [![Tutoriel Safari iOS](https://img.youtube.com/vi/eehpsFqQo4U/mqdefault.jpg)](https://youtu.be/eehpsFqQo4U) |
| *<!-- PLACEHOLDER GIF -->* | *<!-- PLACEHOLDER vidéo YouTube -->* |

**1. Userscript (recommandé, gratuit, mises à jour automatiques)**

1. Installez l'application gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) depuis l'App Store.
2. Activez-la dans **Réglages > Apps > Safari > Extensions** (autorisez l'accès à `iutdijon.u-bourgogne.fr`).
3. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) dans Safari.
4. Importez-le dans l'app **Userscripts** : ouvrez l'application, puis à l'étape **« Choisir un dossier »**, sélectionnez le **dossier** qui contient le fichier (par exemple **Téléchargements**), et non le fichier lui-même.
   - 💡 Astuce : vous pouvez aussi créer un dossier `userscripts` dans Fichiers, y déplacer le fichier `.user.js`, puis **déplacer ce dossier dans le dossier de l'application Userscripts** visible dans l'app iOS.
5. Les mises à jour automatiques se font depuis le script.

> [!WARNING]
> Ne confondez pas **« choisir un dossier »** et **« choisir un fichier »** : l'app Userscripts attend un **dossier** (le répertoire où elle lit vos scripts), pas le fichier que vous venez de télécharger.

👉 Besoin de plus de détails ? Consultez la [section Installation mobile détaillée](#installation-mobile).

**2. Boutique d'extensions officielle**

> [!NOTE]
> OGE Parser n'est pas distribué sur l'App Store : le userscript ci-dessus est la méthode officielle sur iOS/iPadOS.

**3. Installation manuelle (⚠️ pas de mise à jour automatique)**

> [!NOTE]
> iOS ne permet pas de charger une extension Safari hors App Store. Utilisez le userscript, ou l'app macOS pour les versions compilées.

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

---

<a id="installation-pc"></a>
<details open>
  <summary><strong>📖 Installation sur PC (Windows, macOS, Linux) : guide détaillé</strong></summary>
  <br />

<details>
  <summary><strong>Navigateurs Chromium (Chrome, Edge, Brave, Opera, Vivaldi, Arc)</strong></summary>
  <br />

- **Méthode recommandée (mises à jour automatiques)** : installez **Violentmonkey**, puis ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).

  <div align="center">
    <a href="https://youtu.be/eehpsFqQo4U">
      <img src="https://img.youtube.com/vi/eehpsFqQo4U/maxresdefault.jpg" alt="Tutoriel d'installation avec Violentmonkey" width="560" />
    </a>
    <br />
    <sub>▶️ Tutoriel vidéo d'installation avec Violentmonkey</sub>
  </div>

- **Méthode manuelle (`.zip` non empaqueté, sans mise à jour automatique)** :
  1. Téléchargez et décompressez `oge-parser-max-chrome-v*.zip` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
  2. Ouvrez `chrome://extensions/` (ou `edge://extensions/`, `brave://extensions/`).
  3. Activez le **Mode développeur**.
  4. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier décompressé.

</details>

<details>
  <summary><strong>Navigateurs basés sur Firefox (Firefox, Waterfox, Zen, LibreWolf, Floorp)</strong></summary>
  <br />

- **Méthode recommandée (mises à jour automatiques via AMO)** : installez directement l'extension depuis [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/).
- **Alternative Userscript (mises à jour automatiques hors-store)** : installez **Violentmonkey**, puis ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).
- **Extension `.xpi` auto-hébergée** : installez `oge-parser-max-firefox-selfhosted-v*.xpi` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest) (signée via Mozilla `web-ext sign` quand `AMO_JWT_ISSUER` et `AMO_JWT_SECRET` sont définis dans les secrets du dépôt). Firefox vérifie ensuite [updates.json](https://github.com/FreezWRLD/ogeparser/releases/latest/download/updates.json) automatiquement.
- **Méthode manuelle temporaire** : ouvrez `about:debugging#/runtime/this-firefox`, cliquez sur **Charger un module temporaire...**, puis sélectionnez `manifest.json` dans le dossier `oge-parser-max-firefox-v*.zip` décompressé. L'extension est supprimée automatiquement à la fermeture de Firefox.

</details>

<details>
  <summary><strong>Safari (macOS uniquement)</strong></summary>
  <br />

- **Méthode recommandée (gratuite, mises à jour automatiques)** :
  1. Installez l'extension gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) depuis le Mac App Store et activez-la dans **Safari > Réglages > Extensions**.
  2. Téléchargez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et placez-le dans le dossier configuré par Userscripts (ou installez-le depuis son URL).
- **Alternative native via `.app` macOS ou projet Xcode** :
  1. Téléchargez `oge-parser-max-safari-macos-app.zip` (application macOS compilée avec `xcodebuild`) ou `oge-parser-max-safari-xcode.zip` (projet Xcode généré avec `xcrun safari-web-extension-converter`) depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest).
  2. Lancez l'application `OGE Parser Max.app` (ou compilez le projet dans Xcode), puis activez l'extension dans **Safari > Réglages > Extensions**. Sans compte Apple Developer payant, autorisez les extensions non signées dans le menu **Développement** de Safari.

</details>

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

</details>

---

<a id="installation-mobile"></a>
<details open>
  <summary><strong>📖 Installation sur mobile (Android et iOS / iPadOS) : guide détaillé</strong></summary>
  <br />

<details>
  <summary><strong>Android : navigateurs basés sur Firefox (Firefox Android, Waterfox, IceRaven)</strong></summary>
  <br />

- **Méthode recommandée (mises à jour automatiques)** : ouvrez [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/oge-parser-max/) directement dans le navigateur et appuyez sur **Ajouter à Firefox**.
- **Alternative Userscript** : installez **Violentmonkey** depuis les modules du navigateur, puis ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js).

</details>

<details>
  <summary><strong>Android : navigateurs Chromium (Edge Canary, Kiwi, Lemur, Mises)</strong></summary>
  <br />

1. Installez **Violentmonkey** dans le navigateur (ou via le menu Extensions sur Kiwi/Lemur/Edge Canary).
2. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) et confirmez l'installation.
3. Les navigateurs permettant de charger un `.zip` (Kiwi, Lemur) acceptent aussi l'archive `oge-parser-max-chrome-v*.zip` depuis les [Releases GitHub](https://github.com/FreezWRLD/ogeparser/releases/latest), sans mise à jour automatique.

</details>

<details>
  <summary><strong>iOS et iPadOS : Safari</strong></summary>
  <br />

1. Installez l'application gratuite [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) depuis l'App Store.
2. Activez-la dans **Réglages > Apps > Safari > Extensions** (autorisez l'accès à `iutdijon.u-bourgogne.fr`).
3. Ouvrez [oge-parser-max.user.js](https://github.com/FreezWRLD/ogeparser/releases/latest/download/oge-parser-max.user.js) dans Safari.
4. À l'étape **« Choisir un dossier »** de l'app Userscripts : sélectionnez le **dossier** contenant le fichier (ex. **Téléchargements**), pas le fichier lui-même. Vous pouvez aussi créer un dossier `userscripts`, y déplacer le `.user.js`, puis déplacer ce dossier dans le dossier de l'application Userscripts.
5. Les mises à jour automatiques se font depuis le script.

</details>

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

</details>

---

<a id="les-3-extensions"></a>
## 🧪 Les 3 extensions disponibles

| Extension | Version | Périmètre | Documentation |
| :--- | :---: | :--- | :--- |
| **Max** | `7.2.1` | Tableau de bord `bilanEtu`, vue `detailsEtu`, bascule Max/Origin/Basic, Clair/Sombre, simulateur | [src/versions/max/README.md](src/versions/max/README.md) |
| **Origin** | `5.8.0` | Tableau `bilanEtu` en verre dépoli, coefficients `xNombre`, anciens semestres post-jury | [src/versions/origin/README.md](src/versions/origin/README.md) |
| **Basic** | `5.7.0` | Tableau OGE natif avec moyennes calculées en bout de ligne | [src/versions/basic/README.md](src/versions/basic/README.md) |

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>

---

<a id="developpement"></a>
## 🛠️ Architecture & Compilation

<details>
  <summary><strong>Voir l'arborescence du projet</strong></summary>
  <br />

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
│   └── pack.py                   # Packaging .zip et .user.js
├── src/
│   ├── core/                     # Modèle, parseurs, stratégies de calcul, vue commune
│   └── versions/
│       ├── basic/                # Extension Basic (v5.7.0)
│       ├── origin/               # Extension Origin (v5.8.0)
│       └── max/                  # Extension Max (v7.2.1) : bilanEtu + detailsEtu
├── package.json
├── tsconfig.json
└── webpack.config.js
```

</details>

### Compiler toutes les extensions (Chrome et Firefox)

```bash
npm run build
```

### Compiler une version spécifique

```bash
npm run build:basic
npm run build:origin
npm run build:max
```

### Générer les archives `.zip` et les Userscripts `.user.js`

```bash
npm run dist          # Compile tout et génère les .zip + .user.js dans dist/
npm run dist:basic
npm run dist:origin
npm run dist:max
```

**Fichiers produits dans `dist/` :**

* `dist/oge-parser-max.user.js`, `dist/oge-parser-origin.user.js`, `dist/oge-parser-basic.user.js`
* `dist/updates.json` et `dist/oge-parser-max-firefox-selfhosted-unsigned-v7.2.1.zip`
* `dist/oge-parser-max-*-v7.2.1.zip`, `dist/oge-parser-origin-*-v5.8.0.zip`, `dist/oge-parser-basic-*-v5.7.0.zip`

<p align="right">(<a href="#readme-top">↑ retour en haut</a>)</p>