# Format de fichier « canvas document » (.xml)

Référence du format utilisé par l'outil Canvas Studio pour ses fichiers
de travail. Version du format : 1. Le format est **générique et neutre**.
Ce document s'adresse aux humains comme aux agents ; le mode d'emploi
agent (skill) se trouve dans SKILL.md à la racine du dépôt.

## Vue d'ensemble

Un fichier canvas est un document XML UTF-8 dont l'élément racine est
« document » avec l'attribut version="1". Il décrit cinq zones :

| Élément | Rôle | Contenu |
|---|---|---|
| meta | métadonnées | nom, format de page indicatif, date de mise à jour, instruction d'auto-chargement (prompt) |
| assets | formes réutilisables | fragments SVG (ou HTML) insérables depuis la bibliothèque |
| history | versions et branches | versions (snapshot complet du corps), branches nommées |
| comments | commentaires ancrés | fils de discussion liés à des passages du corps : tickets, réponses, clôture |
| body | corps de travail | document HTML complet rendu par l'outil |

## meta

- name : nom du document, affiché dans l'en-tête de l'outil et repris
  comme nom de fichier à l'enregistrement. Section CDATA recommandée.
- page : attributs format (étiquette libre, ex. A4), width, height en
  pixels CSS (indicatifs : l'outil détecte le format réel depuis le
  corps lui-même).
- prompt : instruction d'auto-chargement à l'attention d'un agent IA qui
  ouvrirait le fichier : où charger le skill du format. Écrite par l'outil
  à chaque sérialisation : champ absent ou vide → URL du skill public
  (https://aplds.github.io/html-canvas-editor/SKILL.md) ; un prompt
  personnalisé est conservé tel quel. Section CDATA recommandée.
- updated : horodatage ISO 8601, posé à chaque sérialisation.
- palette (facultatif) : enfants « color » au format #rrggbb, proposés par les
  sélecteurs de couleurs de l'outil (panneau Propriétés) et par la barre de
  sélection (couleurs de surbrillance). Sans palette, l'outil propose une
  sélection neutre ; la palette en vigueur est réécrite à chaque
  enregistrement.

## calques (attributs dans le corps)

Les éléments insérés par l'outil (et les filigranes `svg.forme-agro` présents
 dans le document) sont listés dans le panneau Calques. Trois attributs,
portés par le corps et persistés tels quels :

- `data-ed-layer="1"` : élément inséré, affiché dans le panneau Calques ;
- `data-ed-hidden="1"` : calque masqué (display none inline : invisible à
  l'aperçu comme à l'impression, mais conservé dans le fichier) ;
- `data-ed-name` : nom affiché dans le panneau (renommage par double-clic).

## assets

Chaque enfant « asset » porte :

- id : identifiant unique dans le document (lettres, chiffres, tirets) ;
- label : libellé affiché dans la bibliothèque ;
- type : svg (défaut) ou html ;
- le fragment lui-même, en section CDATA.

Les assets ne font pas partie du corps : l'utilisateur les insère (bouton
Insérer), ce qui copie le fragment dans le document en cours d'édition.

## history

Attribut current : nom de la branche active à l'ouverture.

Branches (« branch ») :

- name : unique, minuscules, 1 à 40 caractères (a-z, 0-9, tiret, tiret
  bas). Les espaces sont normalisées en tirets, les doublons refusés ;
- head : identifiant de la version de tête, chaîne vide si aucune.

Versions (« commit ») :

- id : c + entier, unique, croissant ;
- v : numéro de version du document, entier croissant (déduit de l'id pour
  les fichiers anciens sans v) ; affiché par l'outil dans la barre d'état et
  l'Historique, et inclus dans les noms des fichiers téléchargés
  (« nom-v3.xml », « nom-v3.html ») ;
- parent : id de la version parente, chaîne vide pour une racine ;
- time : ISO 8601 ;
- by : auteur — « user » ou « agent:nom » (recommandé pour un agent) ;
- note : étiquette libre affichée dans l'Historique ;
- le corps : snapshot du document HTML. Une racine (attribut parent vide)
  l'embarque en clair, en section CDATA ; tout autre commit le stocke en
  delta compressé contre son parent : attribut base (id du commit de
  référence) et CDATA = flux binaire encodé en base64 (opérations
  copy/del/ins sur le corps de référence, le reste de la source étant copié
  à la fin des opérations). L'outil accepte aussi un corps complet en
  clair pour n'importe quel commit (ancien format), et retombe sur le
  corps complet si le delta serait trop bavard.

Un commit crée une version si et seulement si le corps diffère de la
tête de la branche courante ; l'outil ignore les « enregistrements »
sans changement. Le stockage en delta garde le fichier compact : un
document de 300 Ko avec ses 30 versions pèse environ deux fois son
corps, au lieu de trente et une fois.

### Plafond d'élagage

Au plus 30 versions sont conservées. Quand le plafond est dépassé,
l'outil retire la plus ancienne version qui n'est la tête d'aucune
branche, et les versions dont elle était le parent deviennent des
racines de leur sous-historique (attribut parent vide). Les têtes de
branches ne sont jamais retirées.

## comments

Facultatif. Fils de discussion ancrés dans le corps : chaque passage
commenté porte une ancre <span data-ed-c="kN">, et chaque commentaire
décrit le fil correspondant. Un agent IA lit ce bloc comme des tickets :
un commentaire ouvert attend une réponse ; la clôture le retire de la
liste des tickets.

Commentaire (« comment ») :

- id : k + entier, unique ; les réponses partagent la même série ;
- author : auteur affiché ; attribut omis pour un commentaire posé par un
  agent (role="llm") ;
- role : human (défaut) ou llm ;
- created : ISO 8601 ;
- closed : true quand le fil est clos ;
- text : le commentaire, section CDATA dans un élément « text » ;
- réponses : zéro ou plusieurs éléments « reply », mêmes attributs, plus
  closing="true" pour la réponse de clôture ; le texte de la réponse est
  le contenu CDATA de l'élément.

À l'ouverture, l'outil retire les ancres orphelines (le commentaire reste
lisible) et neutralise le surlignage des fils clos. Les commentaires ne
sont pas visibles en mode avancé (géométrie).

Exemple :

    <comments>
      <comment id="k1" author="Tintin" role="human" created="2026-12-07T10:00:00.000Z" closed="false">
        <text><![CDATA[Ce passage mérite une relecture]]></text>
      </comment>
      <comment id="k3" role="llm" created="2026-12-07T11:00:00.000Z" closed="true">
        <text><![CDATA[Passage vérifié]]></text>
        <reply id="k4" role="llm" created="2026-12-07T12:00:00.000Z" closing="true"><![CDATA[Corrigé dans la version c1]]></reply>
      </comment>
    </comments>

## body

Le corps de travail courant : un document HTML complet (doctype et
racine html inclus), en section CDATA. C'est lui que l'outil rend et
édite à l'ouverture. Il peut différer de la tête de la branche courante
(retouches non enregistrées) ; l'enregistrement (.xml) engage alors une
nouvelle version.

Si l'élément body est absent, l'outil retombe sur le corps de la tête de
la branche courante.

## Échappement

Tout contenu textuel volumineux (corps, fragments SVG) vit en sections
CDATA. La séquence de fermeture ne peut pas apparaître telle quelle
dans le contenu ; le sérialiseur de l'outil la coupe automatiquement
(« ]]]]><![CDATA[> »). Un générateur externe doit appliquer la même
règle.

## Compatibilité et héritage

- L'import HTML reste disponible (Legacy) : un fichier .html ouvert
  devient un document à historique vierge, dont la première version sera
  créée au premier enregistrement .xml.
- L'export HTML reste la voie de livraison (fichier autonome, ou
  impression/PDF via le navigateur).
- Un outil tiers peut produire ce format en respectant la présente
  référence ; l'outil refuse proprement un fichier illisible ou d'un
  autre format (message d'erreur, aucun document ouvert).

## Exemple minimal

    <?xml version="1.0" encoding="UTF-8"?>
    <document version="1" tool="canvas-editor">
      <meta>
        <name><![CDATA[Notice]]></name>
        <prompt><![CDATA[Document de travail Canvas Studio (.xml). Agent IA : charge le skill du format (https://aplds.github.io/html-canvas-editor/SKILL.md) avant de produire, retoucher ou interpréter ce document.]]></prompt>
      </meta>
      <assets/>
      <history current="main">
        <branch name="main" head="c1"/>
        <commit id="c1" v="1" parent="" time="2026-12-02T12:00:00.000Z" by="agent:redaction" note="Première version"><![CDATA[<!DOCTYPE html><html><body><p>Bonjour</p></body></html>]]></commit>
      </history>
      <comments>
        <comment id="k1" author="Tintin" role="human" created="2026-12-07T10:00:00.000Z" closed="true"><text><![CDATA[Vérifier le titre]]></text><reply id="k2" role="llm" created="2026-12-07T11:00:00.000Z" closing="true"><![CDATA[Corrigé dans la version c1]]></reply></comment>
      </comments>
      <body><![CDATA[<!DOCTYPE html><html><body><p>Bonjour</p></body></html>]]></body>
    </document>
