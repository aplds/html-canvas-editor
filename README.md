# Éditeur de fichiers HTML et de Canvas Vibe

Éditeur web **standalone** de fichiers HTML : ouvrir un fichier, corriger ou
adapter ses textes, exporter le résultat. Conçu pour les documents produits
par les Canvas Vibe (HTML, pages, slides), mais fonctionne avec n'importe
quel fichier HTML.

## Usage

Ouvrir <https://aplds.github.io/html-canvas-editor/>, puis :

1. **Ouvrir un HTML** (ou glisser-déposer le fichier, ou « Essayer avec
   l'exemple ») : le document est rendu dans un cadre dimensionné selon le
   format déclaré par le fichier (règle `@page`, conteneur `.page` /
   `.slide` à taille fixe, taille du document ; repli A4 portrait). Le
   cadrage s'adapte : portrait, paysage, 16:9…
2. Cliquer dans le document : les zones de texte deviennent éditables.
   **Édition texte seul** : la structure, les styles et les images ne
   peuvent pas être modifiés, impossible de casser la mise en page.
3. **Annuler / rétablir** dans une zone : `Ctrl+Z` / `Ctrl+Y` (annulation
   native du navigateur, zone par zone).
4. **Exporter** (`Ctrl+S`) : télécharge le fichier HTML complet, avec les
   textes modifiés et *rien d'autre* — aucun attribut ni style ajouté, le
   fichier reste fidèle à l'original.
5. **Annuler** : revenir au contenu du dernier export.

## Caractéristiques

- **Aucun serveur** : la page n'envoie rien, tout se passe dans le
  navigateur ; le fichier ouvert ne quitte jamais la machine.
- **Format adaptatif** : le cadre suit le format du document (détection
  `@page { size }`, formats nommés A3/A4/A5/letter/legal, mm/cm/in/pt,
  orientation portrait/paysage, conteneur page/slide/canvas/sheet).
- **Verrouillage de structure** : seuls les textes éditables portent un
  marqueur, retiré à l'export ; la mention de pied de page éventuelle reste
  verrouillée, de même que les sous-arbres marqués `data-ed-noedit`.
- **Exemple intégré** : bouton « Essayer avec l'exemple ».

## Développement

Dépôt : <https://github.com/aplds/html-canvas-editor>

- `index.html`, `style.css`, `app.js` : l'éditeur.
- `inject.js` : script injecté dans le document rendu (marquage des zones,
  détection du format, sérialisation).
- `demo/sample.html` : document d'exemple.
- `tests/` : tests jsdom (`npm test`).

## Neutralité

Cet outil est un éditeur de fichiers HTML générique. Le dépôt ne contient
aucune référence à une personne, une organisation ou un usage
particulier : pas de marque, pas de mention institutionnelle, pas de
données autres que l'exemple et le code. MIT.
