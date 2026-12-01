# AGENTS.md — html-canvas-editor

Canvas - Editeur HTML : éditeur standalone de fichiers HTML et de Canvas
Vibe (page GitHub Pages, aucun backend).

## Règles du dépôt

- **Neutralité stricte** : aucune référence à une personne, une
  organisation, une institution ou un client, dans le code, les textes de
  l'interface, les commits, le README ou l'exemple. L'outil se présente
  comme un éditeur de fichiers HTML générique.
- **Aucune donnée** : le site n'envoie rien et ne stocke rien ; le dépôt ne
  contient que du code, l'exemple intégré et les tests.
- **Mode texte seul par défaut** ; le mode « Avancé » (opt-in) se limite à
  la géométrie des éléments (déplacer, redimensionner, supprimer) via des
  styles inline. Ne pas étendre à une édition de structure ou de style
  générale.
- **Formats adaptatifs** : tout changement d'affichage doit respecter la
  détection de format (`inject.js` : `parsePageSize` / `pageFormat`).
- **Interface bilingue** : toute nouvelle chaîne de l'interface doit exister
  en FR et EN dans le dictionnaire `I18N` de `app.js` et porter un attribut
  `data-i18n` / `data-i18n-title` dans `index.html`. Le mode sombre
  n'habille que l'éditeur, jamais le document rendu.
- **Groupes, verrous et bibliothèque** : entités de session côté iframe
  (`inject.js`), aucune trace dans le fichier exporté ; seuls les
  déplacements (styles inline) et les copies insérées persistent.

## Conventions

- Identité git : aplds / aplds@users.noreply.github.com.
- Commits : messages en français, **sans accents** (écrire via un fichier
  message, p. ex. `git commit -F .git/MSG.txt`).
- Avant tout commit : `node --check` sur les fichiers JS modifiés et
  `npm test` au vert.
- Tests : jsdom (`npm test`) ; pas de dépendance à un service externe.

## Structure

- `index.html`, `style.css`, `app.js` : l'éditeur (ouvrir, rendre,
  exporter, zoom, toasts).
- `inject.js` : script injecté dans l'iframe (zones éditables, relais
  clavier vers le parent, détection de format, sérialisation propre).
- `demo/sample.html` : exemple intégré, volontairement neutre.
- `tests/` : tests jsdom, sans accès réseau.

## Publication

GitHub Pages, branche `main`, dossier racine. Après push, attendre ~2 min
(cache 10 min max), vérifier `https://aplds.github.io/html-canvas-editor/`.
