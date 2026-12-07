# Canvas Studio

Éditeur web **standalone** de fichiers HTML : ouvrir un fichier, corriger ou
adapter ses textes, exporter le résultat. Conçu pour les documents produits
par les Canvas Vibe (HTML, pages, slides), mais fonctionne avec n'importe
quel fichier HTML.

## Usage

Ouvrir <https://aplds.github.io/html-canvas-editor/>, puis :

1. **Ouvrir un document** (ou glisser-déposer le fichier n'importe où, y
   compris sur le document affiché, ou « Essayer avec l'exemple ») : fichier
   de travail `.xml` ou document `.html` autonome ; le
   document est rendu dans un cadre dimensionné selon le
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
5. **Exporter PDF** (`Ctrl+P`) : ouvre la boîte d'impression du navigateur ;
   choisir **« Enregistrer au format PDF »**. Le format détecté du document
   est imposé à la page (le PDF sort en A4, A4 paysage, 16:9… selon le
   fichier), et le navigateur **embarque les polices réellement utilisées**,
   y compris celles installées sur l'ordinateur : le PDF s'affiche à
   l'identique partout.
6. **Annuler** : revenir au contenu du dernier export (menu **Plus**).
7. **Réinitialiser** : vider le document chargé et revenir à l'écran
   d'accueil (menu **Plus**, confirmation si des retouches ne sont pas
   exportées).

La barre reste courte : les exports sont dans le menu **Exporter**, les
actions rares dans **Plus**, et les aides visuelles (règles graduées,
grille de cadrillage, repères de pages) dans **Affichage**.

## Mode avancé (optionnel)

Le bouton **Avancé** (mode optionnel) déverrouille la géométrie, pour réaligner une forme,
redimensionner un bloc ou retirer un élément :

- **clic** : sélectionner un élément (cadre orange) ; **Échap** :
  désélectionner ;
- **glisser** l'élément : le déplacer ; **poignée** en bas à droite du
  cadre : le redimensionner ;
- **flèches** : déplacer au pixel (`Maj` = pas de 10 px) ;
  **Alt+flèches** : redimensionner au pixel ;
- **Suppr** : retirer l'élément ; **Ctrl+D** : le dupliquer (copie
  décalée, sélectionnée, annulable) ;
- **Alt+clic** : attraper l'élément situé dessous (superpositions) ;
  chaque pression descend d'un cran puis reboucle ;
- **Tab / Maj+Tab** : parcourir les éléments dans l'ordre du panneau
  Structure ;
- **double-clic** sur un texte : l'éditer ponctuellement.

Les touches d'édition portent aussi quand le focus est dans la barre
ou le panneau Structure (la page les relaie au document affiché).

Les modifications sont des styles inline, conservés à l'export HTML et
dans le PDF. Par défaut l'outil reste en mode texte seul ; le mode avancé
est un choix explicite, la structure modifiée est sous votre
responsabilité.

### Sélection multiple, lasso et groupes

- **Maj+clic** : ajouter/retirer un élément de la sélection ;
- **lasso** : tracer un rectangle sur une zone vide pour sélectionner
  tous les éléments qu'il contient ;
- **Grouper** (panneau Structure, visible dès que plusieurs éléments sont
  sélectionnés) : les éléments du groupe se déplacent ensemble ;
  **double-clic** sur un membre pour n'éditer que lui, **Échap** pour
  revenir à la sélection du groupe, **Dégrouper** pour dissoudre.
  Les groupes sont des entités de session : aucune trace dans le fichier
  exporté (seuls les déplacements, en styles inline, restent).

### Panneau Éléments (gauche) et Structure (droite)

Visible uniquement en mode avancé.

- **Éléments** : bibliothèque personnelle, vide au départ. Sélectionnez
  un élément du document (mode avancé) puis « Stocker la sélection », ou
  **déposez une image SVG/PNG/JPG sur le panneau** (SVG inliné tel quel,
  bitmap embarqué en data URI) ;
  chaque élément stocké se réinsère par **glisser-déposer** à
  l'emplacement exact pointé dans le document. Survoler une ligne
  affiche un **aperçu flottant** du rendu. La bibliothèque reste dans
  le ``localStorage`` du navigateur.
- **Panneaux repliables et redimensionnables** : les deux panneaux
  latéraux se replient d'un clic (bande de réouverture en bord de
  scène) et se redimensionnent par leur poignée ; l'état est mémorisé
  entre les sessions.
- **Formes et calques** : une forme SVG déposée devient un objet posé :
  position absolue dans le conteneur positionné sous le curseur (sinon le
  corps du document), centrée sur le point de dépôt, posée **au-dessus**
  du contenu existant, sélectionnable d'un clic comme un tout (déplacer,
  redimensionner, guides d'alignement). Le document n'est jamais modifié
  pour l'accueillir. Un dépôt sur la zone grise de la scène est aussi
  converti et inséré. Les boutons **Devant / Derrière** (ou le clic droit)
  règlent l'ordre des calques en lisant le style calculé (classes CSS
  comprises), sans toucher au flux ; tout est exporté en HTML/CSS
  standard et s'imprime à l'identique.
- **Propriétés** (panneau droit, au-dessus de la structure, mode avancé) :
  pour l'élément sélectionné — opacité (curseur), couleur (palette de
  nuances, nuancier personnalisé, saisie libre ; pilote le remplissage
  explicite des SVG), fond, arrondi (rx/ry pour les rectangles SVG,
  border-radius sinon), contour (épaisseur et couleur ; stroke pour les
  SVG). Chaque retouche est annulable d'un Ctrl+Z. Un fichier `.xml`
  peut fournir sa palette (meta/palette) : elle remplace la sélection
  neutre par défaut dans les sélecteurs.
- **Fichier auto-documenté (meta/prompt)** : tout `.xml` enregistré par
  l'outil porte un champ `meta/prompt` qui renvoie au skill public du
  format (https://aplds.github.io/html-canvas-editor/SKILL.md) : un agent
  IA qui ouvre le fichier sait où charger les instructions du format,
  sans manipulation complémentaire. Un prompt personnalisé posé dans le
  fichier est conservé tel quel.
- **Barre de sélection** : sélectionner du texte dans une zone éditable
  (mode texte) fait apparaître une petite barre au-dessus de la sélection :
  gras, italique, souligné, barré, et surbrillance aux couleurs de la
  palette du document (meta/palette ; sélection neutre sinon). Sur un texte
  déjà surligné, la même couleur le retire, une autre le recolore ; un bouton
  dédié retire la surbrillance. La mise en forme persiste dans le fichier
  exporté, Ctrl+B/I/U suivent le même chemin, Échap masque la barre ; en
  mode avancé (géométrie), la barre n'apparaît pas.
- **Commentaires** (mode texte) : le bouton **Commenter** de la barre de
  sélection ancre le passage choisi (surlignage discret) et ouvre une
  boîte flottante posée à sa hauteur, dans une colonne dédiée
  à droite du canvas : la feuille se réduit d'autant et n'est jamais
  recouverte ; les
  réponses s'y empilent en sous-boîtes. Chaque fil peut être clos (avec
  réponse facultative), rouvert ou supprimé ; chaque réponse aussi. Le
  champ **Auteur** en haut de page signe les messages (un personnage de
  Tintin par défaut, mémorisé entre les sessions). Tout le fil part
  dans le fichier .xml (bloc « comments », cf. docs/format-xml.md) :
  les agents IA peuvent lire les commentaires, y répondre et clore
  ceux qu'ils traitent, comme des tickets ; un commentaire posé par un
  agent (role="llm") est affiché sans auteur, dans une teinte distincte.
  Cliquer un passage commenté ouvre son fil ; les commentaires ne sont
  pas visibles en mode avancé.

- **Calques** (panneau droit) : les éléments posés et les filigranes
  `svg.forme-agro` sont listés — masquer/afficher (un calque masqué
  n'imprime pas mais reste dans le fichier), sélectionner (clic),
  renommer (double-clic), monter/descendre (Devant/Derrière). L'état
  est persisté dans le document (attributs data-ed-layer/hidden/name).
- **Structure** : arbre du document ouvert. Les éléments portent des
  **noms amicaux** (Titre principal, Paragraphe, Image…), numérotés en
  cas de doublons, suivis d'un aperçu discret (extrait de texte ou
  nombre d'enfants). Les branches sont **pliables** et tout est
  **plié par défaut** : le chevron d'une ligne déplie ou replie ses
  enfants, et sélectionner un élément dans la page déplie
  automatiquement le chemin qui y mène. Cliquer une ligne sélectionne l'élément dans la page
  (et l'y fait défiler) ; l'élément sélectionné dans la page apparaît en
  surbrillance dans l'arbre ; **double-clic sur une ligne** (ou entrée
  **Renommer…** du menu contextuel) renomme l'élément ; le cadenas
  verrouille un élément (non sélectionnable, non éditable) ; la corbeille
  ou **Suppr** supprime l'élément sélectionné ; le badge **G** signale
  l'appartenance à un groupe.
- **Clic droit** (dans la page ou sur une ligne de l'arbre) : menu
  contextuel — **Renommer…** (arbre uniquement), **Réinitialiser
  l'élément** (retire la géométrie inline posée par l'éditeur :
  déplacement, taille), **Verrouiller / Déverrouiller**, **Supprimer**.
- Les noms, qu'ils soient amicaux ou personnalisés, sont des entités de
  session : rien n'est ajouté au fichier exporté.

## Caractéristiques

- **Aucun serveur** : la page n'envoie rien, tout se passe dans le
  navigateur ; le fichier ouvert ne quitte jamais la machine.
- **Document entier** : le cadre s'étire à la hauteur réelle du
  contenu, il n'y a qu'une seule zone de défilement (celle de la
  fenêtre) ; dans les documents à pages empilées, le fond du site
  apparaît autour des pages au lieu du fond du document, dès la
  première page (neutralisation de session uniquement, jamais
  exportée).
- **Repères A4** : pour les documents au fil continu (sans blocs de
  pages), des lignes de coupe indiquent en aperçu où l'impression
  coupera les pages ; pour les documents déjà empilés, des traits de
  coupe marquent les coins de chaque page. Désactivables (menu
  **Affichage**), jamais exportés.
- **Guides d'alignement** : pendant un déplacement en mode avancé, des
  guides magnétiques (bords, centres, limites de page) aident à
  aligner l'élément sur le reste du document ; aimantation à 6 px,
  aperçu uniquement.
- **Règles graduées et grille** : règles en pixels le long du document,
  grille de cadrillage facultative, alignées sur le contenu à n'importe
  quel zoom (menu **Affichage**) ; aperçu uniquement, jamais exportées.
- **Hyperliens** : un clic ne navigue jamais dans l'aperçu, il laisse
  le curseur éditer le texte visible du lien ; un double-clic ouvre un
  menu (modifier l'adresse, ouvrir dans un onglet, retirer le lien en
  conservant le texte), annulable comme toute action.
- **Rendu fidèle** : éditer ne change pas la mise en page. Les zones
  utilisent l'édition riche du navigateur (jamais "plaintext-only" :
  Chrome y force `white-space: pre-wrap`, ce qui rend visibles les
  retours à la ligne du code source et décale le texte) ; le texte
  seul reste garanti par interception (Entrée bloquée dans une zone,
  collage sans mise en forme, Ctrl+B/I/U sans effet).
- **Format adaptatif** : le cadre suit le format du document (détection
  `@page { size }`, formats nommés A3/A4/A5/letter/legal, mm/cm/in/pt,
  orientation portrait/paysage, conteneur page/slide/canvas/sheet).
- **Verrouillage de structure** : seuls les textes éditables portent un
  marqueur, retiré à l'export ; la mention de pied de page éventuelle reste
  verrouillée, de même que les sous-arbres marqués `data-ed-noedit`.
- **Exemple intégré** : bouton « Essayer avec l'exemple ».
- **Export PDF** : impression navigateur, format du fichier respecté,
  polices embarquées (visibles partout à l'identique).
- **Mode sombre** : bascule dans la barre d'outils, suit la préférence du
  système par défaut ; il n'habille jamais le document affiché.
- **Interface FR/EN** : bascule de langue, tous les textes de l'éditeur
  sont traduits.
- **Ergonomie** : cibles tactiles confortables (30 px minimum), navigation
  clavier visible (contour de focus), recherche instantanée dans le
  panneau Structure, boutons « Tout déplier / Tout replier », zoom par
  Ctrl+molette sur le document, recadrage automatique à l'ouverture des
  panneaux, surimpression des panneaux sur les écrans étroits.
- **Annulation globale** : Ctrl+Z / Ctrl+Y annulent et rétablissent les
  actions structurelles du mode avancé (suppression, insertion,
  déplacement, redimensionnement, groupe, verrou, renommage,
  réinitialisation) ; les frappes fléchées successives se fondent en une
  seule action. Dans une zone de texte, l'annulation reste mot à mot
  (navigateur).
- **Blocs intégrés** : la bibliothèque propose des blocs prêts à
  glisser (en-tête, paragraphe, carte, liste, citation, pied), toujours
  disponibles, à côté des éléments stockés depuis le document.
- **Brouillon local** : le document en cours d'édition (corps, formes et
  historique) est sauvegardé automatiquement dans le navigateur ; l'écran
  d'accueil propose de le reprendre. Le brouillon disparaît dès
  l'enregistrement du fichier de travail.
- **Fichier de travail .xml** : le format d'échange de l'outil est un
  document XML neutre contenant le corps HTML, les formes graphiques
  réutilisables (SVG) et l'historique des versions. L'import et l'export
  HTML restent disponibles (Legacy). Référence complète :
  [docs/format-xml.md](docs/format-xml.md) ; mode d'emploi pour agents :
  [SKILL.md](SKILL.md).
- **Historique et branches** : chaque enregistrement (.xml) engage une
  version (snapshot complet, 30 versions conservées au maximum). La
  fenêtre Historique permet de restaurer une version, de bifurquer
  (nouvelle branche depuis n'importe quelle version) et de basculer
  entre les branches ; l'API window.ED pilote le tout depuis un agent.
- Les préférences (thème, langue) restent dans le ``localStorage`` du
  navigateur : rien n'est envoyé nulle part.

## Développement

Dépôt : <https://github.com/aplds/html-canvas-editor>

- `index.html`, `style.css`, `app.js`, `xml.js` : l'éditeur et sa
  couche format .xml.
- `inject.js` : script injecté dans le document rendu (marquage des zones,
  mode avancé, détection du format, sérialisation).
- `demo/sample.html` : document d'exemple.
- `tests/` : tests jsdom (`npm test`).

## Neutralité

Cet outil est un éditeur de fichiers HTML générique. Le dépôt ne contient
aucune référence à une personne, une organisation ou un usage
particulier : pas de marque, pas de mention institutionnelle, pas de
données autres que l'exemple et le code. MIT.
