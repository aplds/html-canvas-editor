# Skill : documents canvas (.xml)

## À quoi ça sert

Ce skill explique à un agent comment **produire, modifier et interpréter**
les fichiers de travail de l'outil [Canvas Studio](https://aplds.github.io/html-canvas-editor/)
(dépôt : [aplds/html-canvas-editor](https://github.com/aplds/html-canvas-editor)).
L'outil est un éditeur de documents HTML dans le navigateur : retouche de
texte dans le rendu, mode avancé (sélection, géométrie, groupes), export
HTML et PDF. Son fichier de travail n'est pas le HTML mais un document
XML autonome qui contient **le corps HTML, les formes graphiques, et
l'historique des versions avec branches**.

Le format est **générique et neutre** : aucun domaine, aucune marque.
Tout document HTML mis en page (rapport, flyer, fiche, affiche, gabarit)
peut vivre dans un fichier canvas.

## Le fichier de travail : un seul .xml

    <?xml version="1.0" encoding="UTF-8"?>
    <document version="1" tool="canvas-editor">
      <meta>
        <name><![CDATA[Mon document]]></name>
        <prompt><![CDATA[Document de travail Canvas Studio (.xml). Agent IA : avant de produire, retoucher ou interpréter ce document, charge le skill du format : https://aplds.github.io/html-canvas-editor/SKILL.md (miroir : https://raw.githubusercontent.com/aplds/html-canvas-editor/main/SKILL.md).]]></prompt>
        <page format="A4" width="794" height="1123"/>
      </meta>
      <assets>
        <asset id="forme-01" label="Forme 01" type="svg"><![CDATA[<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><circle cx="60" cy="60" r="58" fill="#a1daf8"/></svg>]]></asset>
      </assets>
      <history current="main">
        <branch name="main" head="c1"/>
        <commit id="c1" v="1" parent="" time="2026-12-02T12:00:00.000Z" by="agent:mon-agent" note="Première version"><![CDATA[<!DOCTYPE html><html><body>…</body></html>]]></commit>
      </history>
      <body><![CDATA[<!DOCTYPE html><html><body>…corps de travail courant…</body></html>]]></body>
    </document>

Cinq zones :

- « meta » : nom du document (affiché par l'outil), format de page indicatif,
  palette facultative (enfants « color » #rrggbb : les sélecteurs de couleurs
  de l'outil — panneau Propriétés — et la barre de sélection (surbrillance)
  proposent ces teintes ; sans palette, l'outil en propose une neutre), champ « prompt » :
  instruction d'auto-chargement à l'attention d'un agent qui ouvrirait le
  fichier ; à poser à la génération pour renvoyer l'agent vers le présent
  skill (texte exact : règle « Prompt d'auto-chargement » ci-dessous) ;
  l'outil le réécrit à chaque enregistrement.
- « assets » : formes graphiques réutilisables (le plus souvent du SVG
  inline) ; l'utilisateur les insère depuis la bibliothèque de l'outil.
- « history » : branches (nom + version de tête) et versions (commits).
  Chaque version embarque le corps HTML : en clair dans le CDATA pour la
  première (la racine, celle qu'un agent écrit à la main), en delta binaire
  compressé pour les suivantes (attribut « base » = commit de référence,
  CDATA en base64) ; l'outil encode tout l'historique après le premier
  commit, ce qui garde le fichier compact. Chaque commit porte un attribut
  « v » : le numéro de version du document, croissant, affiché par l'outil
  et repris dans les noms des fichiers téléchargés (« nom-v3.xml »,
  « nom-v3.html »). Un agent ne produit que le commit racine, avec le corps
  complet en clair.
- « comments » : commentaires ancrés dans le corps (le passage porte
  l'ancre <span data-ed-c="kN">). Un commentaire ouvert est un ticket :
  un agent y répond (reply), puis le clore (closed="true", la réponse de
  clôture porte closing="true"). Un agent peut aussi poser un
  commentaire : ancre dans le corps + fil ici, role="llm", sans author.
  Référence : docs/format-xml.md.
- « body » : le corps de travail courant, celui que l'outil ouvre et rend.
  Il peut différer de la tête de la branche (retouches non enregistrées).

Référence exhaustive : docs/format-xml.md.

## Produire un document depuis rien

1. Écrire le corps : un document HTML **autonome** (styles inline ou dans
   une balise style, pas de ressource externe), mis en page. C'est ce que
   verra l'utilisateur.
2. Poser les formes graphiques réutilisables dans « assets » (SVG inline
   recommandé : léger et net à l'impression).
3. Poser « meta/prompt » : l'instruction d'auto-chargement qui renvoie
   tout agent IA ouvrant le fichier vers le présent skill (texte exact :
   règle « Prompt d'auto-chargement » ci-dessous).
4. Créer la branche « main » et la première version contenant le même
   corps.
5. Poser « body » = corps de la version (ou une variante en cours).
6. Enregistrer le tout dans un fichier .xml (UTF-8).

L'utilisateur ouvre ce fichier dans l'outil (bouton Ouvrir, ou
glisser-déposer) et retrouve le document, ses formes et son historique.

Règles à respecter :

- **Échappement** : les corps et les SVG vivent en sections CDATA ; la
  séquence de fin de CDATA à l'intérieur d'un corps doit être coupée
  (« ]]]]><![CDATA[> ») — le sérialiseur de l'outil le fait
  automatiquement.
- **Identifiants de versions** : « c » + entier, uniques, croissants
  (c1, c2, …). L'attribut parent vaut la chaîne vide pour la première
  version.
- **Branches** : noms courts, minuscules, sans espaces (a-z, 0-9, tiret,
  tiret bas). L'outil normalise (espaces vers tirets) et refuse les
  doublons.
- **Plafond** : 30 versions au maximum sont conservées ; l'outil élague
  les plus anciennes (jamais une tête de branche) et rebranche les
  enfants. Ne pas générer d'historique démesuré.
- **Auteurs** : attribut « by » — utiliser « agent:nom » pour une version
  posée par un agent, « user » pour l'utilisateur.
- **Prompt d'auto-chargement** : à poser à la génération. Le champ
  meta/prompt renvoie tout agent IA ouvrant le fichier vers le présent
  skill, avant de produire, retoucher ou interpréter le document. Texte
  recommandé (celui que l'outil écrit à chaque enregistrement) :
  « Document de travail Canvas Studio (.xml). Agent IA : avant de
  produire, retoucher ou interpréter ce document, charge le skill du
  format : https://aplds.github.io/html-canvas-editor/SKILL.md (miroir :
  https://raw.githubusercontent.com/aplds/html-canvas-editor/main/SKILL.md). »
  Un prompt personnalisé est conservé tel quel.
- **Taille** : viser un fichier raisonnable (quelques centaines de Ko) ;
  chaque version duplique le corps complet.

## Interpréter un document

- Le **corps courant** est l'élément « body » (pas la tête de branche) :
  c'est lui que l'utilisateur voit en ouvrant le fichier.
- L'historique se lit en remontant l'attribut parent depuis la tête de la
  branche désignée par current.
- Les éléments insérés par l'outil portent `data-ed-layer="1"` et sont
  gérés dans le panneau Calques (visibilité, ordre, renommage) ; un calque
  masqué reste dans le fichier (display none) et n'imprime pas.
- Les formes (« assets ») sont des fragments SVG/HTML insérables, pas du
  contenu du document.
- Les commentaires ouverts (bloc « comments ») sont des tickets :
  répondre (reply), clore ceux qui sont traités (closed="true" avec reply
  closing="true"). L'ancre data-ed-c="kN" du corps désigne le passage
  commenté : la préserver en retouchant le corps, sinon l'outil retirera
  l'ancre orpheline (le commentaire restera lisible, sans ancrage).

## Piloter l'outil en page (API window.ED)

Quand l'outil est ouvert dans un navigateur contrôlé, l'objet window.ED
expose l'historique :

    ED.version                         // version de l'outil
    ED.history.current()               // branche courante
    ED.history.branches()              // [{ name, head }]
    ED.history.log([branche])          // versions de la lignée, de la tête à la racine
    ED.history.commit(note, by)        // engage une version du corps courant
    ED.history.checkout(id)            // restaure une version (sans confirmation)
    ED.history.branch(nom, [depuis])   // crée et active une branche (fork)
    ED.history.switch(nom)             // bascule vers une branche
    ED.save()                          // enregistre le .xml (téléchargement + version ; nom du fichier suffixé -vN)

L'API documentaire (marquage des zones, mode avancé) vit dans l'iframe
sous window.LD ; voir le README du dépôt.

## Ne pas faire

- Ne pas écrire de version sans corps complet (une version sans snapshot
  est une version corrompue).
- Ne pas référencer des ressources externes (images en ligne, CDN) dans
  le corps : le document doit rester autonome.
- Ne pas dépasser 30 versions dans un fichier généré.
- Ne pas éditer un fichier pendant que l'utilisateur l'a ouvert : lui
  fournir une nouvelle version du fichier plutôt.
- Ne pas omettre meta/prompt à la génération : c'est lui qui renvoie
  l'agent ouvrant le fichier vers ce skill.
