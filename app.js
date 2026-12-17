/* app.js — Canvas Studio (autonome).
   Ouvre un fichier HTML autonome (y compris les exports Canvas Vibe),
   permet d'en retoucher le texte dans le rendu (mode texte seul), propose
   un mode avancé optionnel (sélection, groupes, géométrie), une
   bibliothèque d'éléments (panneau gauche) et un arbre structurel avec
   verrouillage (panneau droit). Respecte le format de page déclaré par le
   fichier, exporte en .html ou prépare l'impression / PDF. Interface
   FR/EN, mode sombre. Aucun serveur, aucune donnée ne quitte le
   navigateur. */
(function () {
  'use strict';

  var VERSION = '1.54';

  /* résolu relativement au script (pas à la page) : fiable quel que soit le dossier */
  var INJECT_URL = new URL('inject.js',
    (document.currentScript && document.currentScript.src) || location.href).href +
    '?v=' + VERSION;   /* même cache-busting que index.html : jamais d'inject.js périmé */
  var MENTION = 'Document à vocation informationnelle';

  /* ---------- interface bilingue ---------- */

  var I18N = {
    fr: {
      'btn-open': 'Ouvrir un document',
      'btn-revert': 'Annuler',
      'btn-revert-t': 'Abandonner toutes les retouches. Ctrl+Z annule aussi la dernière action structurelle (suppression, insertion, déplacement, groupe) ; dans une zone de texte, Ctrl+Z annule mot à mot.',
      'btn-reset': 'Réinitialiser',
      'btn-reset-t': 'Vider le document chargé et revenir à l\u2019écran d\u2019accueil',
      'btn-export': 'Exporter',
      'btn-export-t': 'Exporter le document : fichier .html (Ctrl+S), PDF (Ctrl+P) ou ouverture dans un onglet',
      'mi-export-html': 'Télécharger le fichier .html',
      'btn-view': 'Affichage',
      'btn-view-t': 'Règles graduées, grille de cadrillage et repères de pages en aperçu',
      'btn-rules': 'Règles graduées',
      'btn-grid': 'Grille de cadrillage',
      'btn-more': 'Plus',
      'btn-more-t': 'Actions moins fréquentes : abandon des retouches, réinitialisation, documentation pour les agents',
      'ctx-link-edit': 'Modifier l\u2019adresse du lien',
      'ctx-link-open': 'Ouvrir le lien dans un onglet',
      'ctx-link-unwrap': 'Retirer le lien (conserver le texte)',
      'ctx-link-prompt': 'Adresse du lien (laisser vide pour la retirer)',
      'sel-bold': 'Gras',
      'sel-italic': 'Italique',
      'sel-underline': 'Soulign\u00e9',
      'sel-strike': 'Barr\u00e9',
      'sel-highlight': 'Surbrillance',
      'sel-hl-off': 'Retirer la surbrillance',
      'author-t': 'Auteur des commentaires',
      'branch-sel-t': 'Branche de travail',
      'comments-title': 'Commentaires',
      'comments-fold-t': 'Masquer les commentaires',
      'comments-empty': 'Aucun commentaire pour le moment.',
      'sel-comment': 'Commenter',
      'cmt-new-ph': 'Votre commentaire…',
      'cmt-reply-ph': 'Votre réponse…',
      'cmt-close-ph': 'Réponse de clôture (facultative)…',
      'cmt-send': 'Commenter',
      'cmt-reply': 'Répondre',
      'cmt-close': 'Clore',
      'cmt-reopen': 'Rouvrir',
      'cmt-del': 'Supprimer',
      'cmt-del-reply-t': 'Supprimer la réponse',
      'cmt-reply-t': 'Répondre à ce message',
      'comments-show-t': 'Afficher les commentaires',
      'cmt-cancel': 'Annuler',
      'cmt-closed': 'Clos',
      'cmt-ai': 'IA',
      'cmt-open': 'ouvert(s)',
      'cmt-no-anchor': 'ancre introuvable dans le document',
      'cmt-lost': 'La sélection a été perdue : sélectionnez le texte puis commentez à nouveau.',
      'zt-size': 'Taille', 'zt-normal': 'Normal', 'zt-custom': 'Personnalisée',
      'zt-font': 'Police', 'zt-align': 'Alignement',
      'zt-align-l': 'Gauche', 'zt-align-c': 'Centre', 'zt-align-r': 'Droite', 'zt-align-j': 'Justifié',
      'zt-cmt': 'Commentaire', 'zt-cmt-new': 'Commenter', 'zt-cmt-view': 'Voir le fil',
      'zt-fonts-doc': 'Polices du document', 'zt-fonts-local': 'Polices installées',
      'lib-hint': 'Glissez un \u00e9l\u00e9ment vers le document pour l\u2019ins\u00e9rer.',
      'panel-fold-t': 'Replier ce panneau',
      'panel-resize-t': 'Redimensionner ce panneau',
      'lib-open-t': 'Afficher les \u00e9l\u00e9ments',
      'tree-open-t': 'Afficher la structure',
      'btn-pdf': 'Exporter PDF',
      'btn-pdf-t': 'Exporter en PDF (Ctrl+P) : ouvre la boîte d\u2019impression, choisir « Enregistrer au format PDF ». Le format du fichier est respecté et les polices utilisées (même installées sur l\u2019ordinateur) sont embarquées dans le PDF.',
      'btn-tab': 'Ouvrir dans un onglet',
      'btn-skill': 'Skill agents',
      'btn-skill-t': 'Documentation pour les agents : produire et lire les fichiers de travail .xml (skill embarqu\u00e9 dans le d\u00e9p\u00f4t, ouvert sur GitHub)',
      'btn-tab-t': 'Ouvrir le rendu dans un onglet (impression : Ctrl+P, marges aucune, arrière-plans activés)',
      'btn-zoom-in-t': 'Agrandir (aussi Ctrl+molette sur le document)',
      'btn-zoom-out-t': 'Réduire (aussi Ctrl+molette sur le document)',
      'btn-zoom-fit-t': 'Ajuster le zoom à la largeur de la fenêtre',
      'btn-adv': 'Avancé',
      'btn-adv-t': 'Mode avancé : clic pour sélectionner, Maj+clic pour cumuler, Alt+clic pour attraper l’élément situé dessous, lasso dans le vide. Flèches : déplacer (Maj : 10 px, Alt+flèches : redimensionner), Suppr : supprimer, Ctrl+D : dupliquer, Tab : parcourir les éléments, double-clic pour éditer un texte ou entrer dans un groupe, Échap pour désélectionner. Le mode texte seul reste le mode par défaut.',
      'btn-dark-t': 'Basculer le mode sombre',
      'btn-lang-t': 'Changer la langue de l\u2019interface (FR/EN)',
      'save-dot-t': 'Retouches non exportées',
      'btn-guides': 'Repères A4',
      'btn-guides-t': 'Repères de pages en aperçu : utiles aux documents au fil continu, sans objet quand les pages sont déjà séparées',
      'empty-1': 'Ouvrez (ou glissez-déposez) un fichier de travail .xml ou un document .html autonome : mise en page, gabarit ou fichier issu d\u2019un Canvas Vibe.',
      'empty-2': 'Vous retouchez les mots directement dans le rendu ; la structure, la mise en page et la charte restent verrouillées.',
      'btn-demo': 'Essayer avec l\u2019exemple',
      'empty-muted': 'Le format du fichier est respecté : A4 portrait ou paysage, 16:9, dimensions libres. Rien ne quitte votre navigateur.',
      'dropzone': 'Déposer le document ici',
      'props-title': 'Propriétés',
      'props-opacity': 'Opacité',
      'props-color': 'Couleur',
      'props-bg': 'Fond',
      'props-radius': 'Arrondi',
      'props-bw': 'Contour',
      'props-clear-t': 'Retirer cette couleur',
      'layers-title': 'Calques',
      'layer-hide-t': 'Masquer ce calque',
      'layer-show-t': 'Afficher ce calque',
      'layer-rename-t': 'Nouveau nom du calque :',
      'img-too-big': 'Image trop volumineuse (1,5 Mo maximum).',
      'img-invalid': 'Fichier SVG illisible.',
      'img-added': 'Image ajoutée à la bibliothèque.',
      'ready': 'Prêt.',
      'zone-s': ' zone éditable',
      'zones-p': ' zones éditables',
      'modified': ' modifiée(s)',
      'not-exported': '● non exporté',
      'advanced': 'mode avancé',
      'untitled': 'Sans titre',
      'doc-opened': 'Document ouvert ✔',
      'not-html': 'Fichier non reconnu : fichier de travail .xml ou document .html autonome attendu.',
      'too-big': 'Fichier trop volumineux (max 4 Mo).',
      'demo-missing': 'Exemple introuvable.',
      'reverted': 'Retouches annulées.',
      'exported': 'Fichier exporté ✔',
      'nothing': 'Aucun document à exporter.',
      'popup-blocked': 'Onglet bloqué — autorisez les popups ou utilisez « Exporter ».',
      'popup-blocked-short': 'Onglet bloqué — autorisez les popups.',
      'pdf-hint': 'Dans la boîte d\u2019impression, choisissez « Enregistrer au format PDF ». Polices et format conservés.',
      'inject-missing': 'Impossible de charger le module d\u2019édition.',
      'render-fail': 'Rendu impossible : ',
      'adv-hint': 'Mode avancé : cliquez un élément (Maj+clic pour ajouter, lasso sur le vide pour une sélection multiple), glissez pour déplacer, poignée pour redimensionner, flèches pour ajuster, Suppr pour retirer.',
      'reset-done': 'Éditeur réinitialisé.',
      'resume': 'Reprendre',
      'resume-t': 'Brouillon non exporté du ',
      'resume-x-t': 'Oublier ce brouillon local',
      'btn-save': 'Enregistrer',
      'btn-save-t': 'T\u00E9l\u00E9charger le fichier de travail .xml et cr\u00E9er une version : chaque enregistrement ajoute une version \u00E0 l\u2019historique du document ; le num\u00E9ro de version figure dans le nom du fichier (nom-vN.xml)',
      'saved-new': 'Document enregistr\u00E9 \u2714 \u2014 nouvelle version',
      'saved-same': 'Document enregistr\u00E9 \u2714 \u2014 version',
      'btn-hist': 'Historique',
      'btn-hist-t': 'Versions et branches du document : restaurer, bifurquer, basculer',
      'hist-title': 'Historique',
      'hist-close-t': 'Fermer',
      'hist-branch': 'Branche',
      'hist-none': 'Aucune version pour l\u2019instant : \u00AB Enregistrer \u00BB cr\u00E9e une version \u00E0 chaque enregistrement du fichier .xml.',
      'hist-trunc': 'Versions plus anciennes tronqu\u00E9es (30 versions conserv\u00E9es au maximum).',
      'act-restore': 'Restaurer',
      'act-fork': 'Bifurquer',
      'act-switch': 'Basculer',
      'compare': 'Comparer',
      'compare-pick': 'Comparaison : cliquez deux versions dans l\u2019arbre',
      'compare-back': 'Retour \u00E0 l\u2019arbre',
      'diff-none': 'Contenus identiques.',
      'diff-big': 'Trop de diff\u00E9rences pour \u00EAtre affich\u00E9es.',
      'cmp-modif': 'pages modifi\u00E9es sur',
      'cmp-modif1': 'page modifi\u00E9e sur',
      'cmp-same': 'Pages inchang\u00E9es',
      'cmp-none': 'Aucune diff\u00E9rence entre ces versions.',
      'cmp-before': 'avant',
      'cmp-after': 'apr\u00E8s',
      'cmp-page': 'Page',
      'cmp-add': 'page ajout\u00E9e',
      'cmp-del': 'page supprim\u00E9e',
      'cmp-absent': '(absente de cette version)',
      'merge': 'Fusionner',
      'merge-pick': 'Fusion : cliquez la version de base puis la version dont reprendre les pages',
      'merge-to': 'Fusionner vers :',
      'merge-new': '+ nouvelle branche',
      'merge-new-ph': 'nom de la nouvelle branche',
      'merge-go': 'Fusionner',
      'merge-take': 'Reprendre cette page',
      'merge-add': 'Ajouter cette page',
      'merge-del': 'Supprimer cette page',
      'merge-done': 'Fusion enregistrée sur',
      'merge-err': 'Fusion impossible (document sans pages structurées ?).',
      'fork-prompt': 'Nom de la nouvelle branche ?',
      'branch-invalid': 'Nom de branche invalide ou d\u00E9j\u00E0 pris.',
      'confirm-restore': 'Restaurer cette version ? Les retouches non enregistr\u00E9es seront perdues.',
      'confirm-switch': 'Basculer vers cette branche ? Les retouches non enregistr\u00E9es seront perdues.',
      'restored': 'Version restaur\u00E9e \u2714',
      'switched': 'Branche active :',
      'lib-assets': 'Formes du document',
      'commit-note': 'Enregistrement',
      'xml-invalid': 'Fichier .xml illisible ou incompatible.',
      'confirm-open': 'Des retouches non exportées seront perdues. Continuer ?',
      'confirm-revert': 'Abandonner vos retouches ?',
      'confirm-reset': 'Fermer le document ? Les retouches non exportées seront perdues.',
      'lib-title': 'Éléments',
      'btn-store': 'Stocker la sélection',
      'btn-insert': 'Insérer',
      'btn-lib-del': 'Retirer de la bibliothèque',
      'lib-empty': 'Bibliothèque vide : sélectionnez un élément du document (mode avancé), puis « Stocker la sélection ».',
      'lib-builtin': 'Intégrés',
      'lib-stored': 'Vos éléments',
      'stored': 'Élément stocké ✔',
      'inserted': 'Copie insérée ✔',
      'store-empty': 'Sélectionnez d\u2019abord un élément (mode avancé).',
      'lib-full': 'Bibliothèque trop volumineuse (max 100 éléments).',
      'tree-title': 'Structure',
      'btn-group': 'Grouper',
      'btn-ungroup': 'Dégrouper',
      'grouped': 'Groupe créé ✔ (Échap pour en sortir, double-clic pour éditer un élément)',
      'ungrouped': 'Groupe dissous ✔',
      'lock-t': 'Verrouiller / déverrouiller',
      'group-t': 'Appartient à un groupe',
      'btn-del-t': 'Supprimer l\u2019élément',
      'btn-front': 'Devant',
      'btn-front-t': 'Mettre la sélection devant tout (calque supérieur)',
      'btn-back': 'Derrière',
      'btn-back-t': 'Mettre la sélection derrière tout (calque inférieur)',
      'ctx-front': 'Mettre devant',
      'ctx-back': 'Mettre derrière',
      'ctx-reset': 'Réinitialiser l\u2019élément',
      'ctx-lock': 'Verrouiller',
      'ctx-unlock': 'Déverrouiller',
      'ctx-del': 'Supprimer',
      'ctx-rename': 'Renommer\u2026',
      'tree-rename-t': 'Double-cliquez pour renommer l\u2019élément',
      'tree-fold-t': 'Déplier / replier la branche',
      'tree-search-ph': 'Filtrer la structure…',
      'btn-xpand': 'Tout déplier',
      'btn-foldall': 'Tout replier',
      'xpand-t': 'Déplier toutes les branches de l\u2019arbre',
      'foldall-t': 'Replier toutes les branches de l\u2019arbre',
      'tree-nomatch': 'Aucun élément ne correspond au filtre.'
    },
    en: {
      'btn-open': 'Open a document',
      'btn-revert': 'Revert',
      'btn-revert-t': 'Discard all edits. Ctrl+Z also undoes the last structural action (delete, insert, move, group); inside a text zone, Ctrl+Z undoes word by word.',
      'btn-reset': 'Reset',
      'btn-reset-t': 'Clear the loaded document and return to the welcome screen',
      'btn-export': 'Export',
      'btn-export-t': 'Export the document: .html file (Ctrl+S), PDF (Ctrl+P), or open in a tab',
      'mi-export-html': 'Download the .html file',
      'btn-view': 'View',
      'btn-view-t': 'Graduated rulers, layout grid and page guides in preview',
      'btn-rules': 'Graduated rulers',
      'btn-grid': 'Layout grid',
      'btn-more': 'More',
      'btn-more-t': 'Less frequent actions: discard edits, reset, agent documentation',
      'ctx-link-edit': 'Edit link address',
      'ctx-link-open': 'Open link in a tab',
      'ctx-link-unwrap': 'Remove link (keep text)',
      'ctx-link-prompt': 'Link address (leave empty to remove)',
      'sel-bold': 'Bold',
      'sel-italic': 'Italic',
      'sel-underline': 'Underline',
      'sel-strike': 'Strikethrough',
      'sel-highlight': 'Highlight',
      'sel-hl-off': 'Remove highlight',
      'author-t': 'Comment author',
      'branch-sel-t': 'Working branch',
      'comments-title': 'Comments',
      'comments-fold-t': 'Hide comments',
      'comments-empty': 'No comments yet.',
      'sel-comment': 'Comment',
      'cmt-new-ph': 'Your comment…',
      'cmt-reply-ph': 'Your reply…',
      'cmt-close-ph': 'Closing reply (optional)…',
      'cmt-send': 'Comment',
      'cmt-reply': 'Reply',
      'cmt-close': 'Resolve',
      'cmt-reopen': 'Reopen',
      'cmt-del': 'Delete',
      'cmt-del-reply-t': 'Delete reply',
      'cmt-reply-t': 'Reply to this message',
      'comments-show-t': 'Show comments',
      'cmt-cancel': 'Cancel',
      'cmt-closed': 'Resolved',
      'cmt-ai': 'AI',
      'cmt-open': 'open',
      'cmt-no-anchor': 'anchor not found in the document',
      'cmt-lost': 'The selection was lost: select the text and comment again.',
      'zt-size': 'Size', 'zt-normal': 'Normal', 'zt-custom': 'Custom',
      'zt-font': 'Font', 'zt-align': 'Alignment',
      'zt-align-l': 'Left', 'zt-align-c': 'Center', 'zt-align-r': 'Right', 'zt-align-j': 'Justify',
      'zt-cmt': 'Comment', 'zt-cmt-new': 'Comment', 'zt-cmt-view': 'Open thread',
      'zt-fonts-doc': 'Document fonts', 'zt-fonts-local': 'Installed fonts',
      'lib-hint': 'Drag an element onto the document to insert it.',
      'panel-fold-t': 'Collapse this panel',
      'panel-resize-t': 'Resize this panel',
      'lib-open-t': 'Show elements',
      'tree-open-t': 'Show structure',
      'btn-pdf': 'Export PDF',
      'btn-pdf-t': 'Export to PDF (Ctrl+P): opens the print dialog, choose "Save as PDF". The file format is respected and the fonts used (even those installed on the computer) are embedded in the PDF.',
      'btn-tab': 'Open in a tab',
      'btn-skill': 'Agent skill',
      'btn-skill-t': 'Documentation for agents: produce and read .xml working files (skill embedded in the repository, opened on GitHub)',
      'btn-tab-t': 'Open the rendering in a tab (printing: Ctrl+P, no margins, background graphics enabled)',
      'btn-zoom-in-t': 'Zoom in (or Ctrl+wheel over the document)',
      'btn-zoom-out-t': 'Zoom out (or Ctrl+wheel over the document)',
      'btn-zoom-fit-t': 'Fit zoom to the window width',
      'btn-adv': 'Advanced',
      'btn-adv-t': 'Advanced mode: click to select, Shift+click to accumulate, Alt+click to grab an element underneath, lasso on empty space. Arrows: move (Shift: 10 px, Alt+arrows: resize), Delete: remove, Ctrl+D: duplicate, Tab: cycle through elements, double-click to edit a text or enter a group, Esc to deselect. Text-only mode remains the default.',
      'btn-dark-t': 'Toggle dark mode',
      'btn-lang-t': 'Change the interface language (FR/EN)',
      'save-dot-t': 'Unexported edits',
      'btn-guides': 'A4 guides',
      'btn-guides-t': 'Page guides in preview: useful for continuous documents, not applicable when pages are already separated',
      'empty-1': 'Open (or drag & drop) a .xml working file or a standalone .html document: a laid-out document, a template, or an HTML file from a Vibe Canvas.',
      'empty-2': 'You edit words directly in the rendering; the structure, layout and design stay locked.',
      'btn-demo': 'Try the sample',
      'empty-muted': 'The file format is respected: A4 portrait or landscape, 16:9, custom sizes. Nothing leaves your browser.',
      'dropzone': 'Drop the document here',
      'props-title': 'Properties',
      'props-opacity': 'Opacity',
      'props-color': 'Color',
      'props-bg': 'Background',
      'props-radius': 'Corner radius',
      'props-bw': 'Outline',
      'props-clear-t': 'Clear this color',
      'layers-title': 'Layers',
      'layer-hide-t': 'Hide this layer',
      'layer-show-t': 'Show this layer',
      'layer-rename-t': 'New layer name:',
      'img-too-big': 'Image too large (1.5 MB max).',
      'img-invalid': 'Unreadable SVG file.',
      'img-added': 'Image added to the library.',
      'ready': 'Ready.',
      'zone-s': ' editable zone',
      'zones-p': ' editable zones',
      'modified': ' edited',
      'not-exported': '● not exported',
      'advanced': 'advanced mode',
      'untitled': 'Untitled',
      'doc-opened': 'Document opened ✔',
      'not-html': 'Unrecognized file: a .xml working file or a standalone .html document is expected.',
      'too-big': 'File too large (max 4 MB).',
      'demo-missing': 'Sample not found.',
      'reverted': 'Edits reverted.',
      'exported': 'File exported ✔',
      'nothing': 'No document to export.',
      'popup-blocked': 'Tab blocked — allow popups or use "Export".',
      'popup-blocked-short': 'Tab blocked — allow popups.',
      'pdf-hint': 'In the print dialog, choose "Save as PDF". Fonts and format preserved.',
      'inject-missing': 'Cannot load the editing module.',
      'render-fail': 'Cannot render: ',
      'adv-hint': 'Advanced mode: click an element (Shift+click to add, lasso on empty space for multiple selection), drag to move, handle to resize, arrow keys to adjust, Delete to remove.',
      'reset-done': 'Editor reset.',
      'resume': 'Resume',
      'resume-t': 'Unexported draft from ',
      'resume-x-t': 'Discard this local draft',
      'btn-save': 'Save',
      'btn-save-t': 'Download the .xml working file and create a version: each save adds a version to the document history; the version number appears in the file name (name-vN.xml)',
      'saved-new': 'Document saved \u2714 \u2014 new version',
      'saved-same': 'Document saved \u2714 \u2014 version',
      'btn-hist': 'History',
      'btn-hist-t': 'Document versions and branches: restore, fork, switch',
      'hist-title': 'History',
      'hist-close-t': 'Close',
      'hist-branch': 'Branch',
      'hist-none': 'No version yet: "Save" records a version each time the .xml file is saved.',
      'hist-trunc': 'Older versions truncated (at most 30 versions kept).',
      'act-restore': 'Restore',
      'act-fork': 'Fork',
      'act-switch': 'Switch',
      'compare': 'Compare',
      'compare-pick': 'Compare: click two versions in the tree',
      'compare-back': 'Back to the tree',
      'diff-none': 'No differences.',
      'diff-big': 'Too many differences to display.',
      'cmp-modif': 'pages changed out of',
      'cmp-modif1': 'page changed out of',
      'cmp-same': 'Unchanged pages',
      'cmp-none': 'No differences between these versions.',
      'cmp-before': 'before',
      'cmp-after': 'after',
      'cmp-page': 'Page',
      'cmp-add': 'page added',
      'cmp-del': 'page removed',
      'cmp-absent': '(not in this version)',
      'merge': 'Merge',
      'merge-pick': 'Merge: click the base version, then the version to take pages from',
      'merge-to': 'Merge into:',
      'merge-new': '+ new branch',
      'merge-new-ph': 'new branch name',
      'merge-go': 'Merge',
      'merge-take': 'Take this page',
      'merge-add': 'Add this page',
      'merge-del': 'Remove this page',
      'merge-done': 'Merge saved on',
      'merge-err': 'Merge failed (document without structured pages?).',
      'fork-prompt': 'Name of the new branch?',
      'branch-invalid': 'Invalid or already taken branch name.',
      'confirm-restore': 'Restore this version? Unsaved edits will be lost.',
      'confirm-switch': 'Switch to this branch? Unsaved edits will be lost.',
      'restored': 'Version restored \u2714',
      'switched': 'Active branch:',
      'lib-assets': 'Document shapes',
      'commit-note': 'Save',
      'xml-invalid': 'Unreadable or unsupported .xml file.',
      'confirm-open': 'Unexported edits will be lost. Continue?',
      'confirm-revert': 'Discard your edits?',
      'confirm-reset': 'Close the document? Unexported edits will be lost.',
      'lib-title': 'Elements',
      'btn-store': 'Store selection',
      'btn-insert': 'Insert',
      'btn-lib-del': 'Remove from library',
      'lib-builtin': 'Built-in',
      'lib-stored': 'Your elements',
      'lib-empty': 'Empty library: select an element of the document (advanced mode), then "Store selection".',
      'stored': 'Element stored ✔',
      'inserted': 'Copy inserted ✔',
      'store-empty': 'Select an element first (advanced mode).',
      'lib-full': 'Library too large (max 100 elements).',
      'tree-title': 'Structure',
      'btn-group': 'Group',
      'btn-ungroup': 'Ungroup',
      'grouped': 'Group created ✔ (Esc to leave, double-click to edit one element)',
      'ungrouped': 'Group dissolved ✔',
      'lock-t': 'Lock / unlock',
      'group-t': 'Belongs to a group',
      'btn-del-t': 'Delete element',
      'btn-front': 'Front',
      'btn-front-t': 'Bring selection to the front (top layer)',
      'btn-back': 'Back',
      'btn-back-t': 'Send selection to the back (bottom layer)',
      'ctx-front': 'Bring to front',
      'ctx-back': 'Send to back',
      'ctx-reset': 'Reset element',
      'ctx-lock': 'Lock',
      'ctx-unlock': 'Unlock',
      'ctx-del': 'Delete',
      'ctx-rename': 'Rename\u2026',
      'tree-rename-t': 'Double-click to rename the element',
      'tree-fold-t': 'Expand / collapse the branch',
      'tree-search-ph': 'Filter the structure…',
      'btn-xpand': 'Expand all',
      'btn-foldall': 'Collapse all',
      'xpand-t': 'Expand every branch of the tree',
      'foldall-t': 'Collapse every branch of the tree',
      'tree-nomatch': 'No element matches this filter.'
    }
  };

  /* noms amicaux de l'arbre et de la bibliothèque, envoyés au document */
  var NAMES = {
    fr: { def: 'Bloc', children: 'éléments', tags: {
      div: 'Bloc', span: 'Texte', p: 'Paragraphe',
      h1: 'Titre principal', h2: 'Sous-titre',
      h3: 'Titre', h4: 'Titre', h5: 'Titre', h6: 'Titre',
      strong: 'Mise en valeur', em: 'Emphase', b: 'Mise en valeur', i: 'Emphase',
      a: 'Lien', img: 'Image', figure: 'Illustration', figcaption: 'Légende',
      ul: 'Liste', ol: 'Liste numérotée', li: 'Élément de liste',
      table: 'Tableau', thead: 'En-tête du tableau', tbody: 'Corps du tableau',
      tr: 'Ligne', td: 'Cellule', th: 'Cellule d\u2019en-tête',
      header: 'Bandeau', footer: 'Pied de page', nav: 'Menu',
      main: 'Contenu principal', section: 'Section', article: 'Article',
      aside: 'Encart',
      button: 'Bouton', label: 'Étiquette', input: 'Champ de saisie',
      select: 'Liste déroulante', textarea: 'Zone de texte', form: 'Formulaire',
      video: 'Vidéo', audio: 'Audio', iframe: 'Cadre intégré',
      blockquote: 'Citation', pre: 'Texte préformaté', code: 'Code',
      hr: 'Séparateur', br: 'Saut de ligne',
      dl: 'Liste de définitions', dt: 'Terme', dd: 'Définition'
    } },
    en: { def: 'Block', children: 'elements', tags: {
      div: 'Block', span: 'Text', p: 'Paragraph',
      h1: 'Main title', h2: 'Subtitle',
      h3: 'Title', h4: 'Title', h5: 'Title', h6: 'Title',
      strong: 'Emphasis', em: 'Emphasis', b: 'Emphasis', i: 'Emphasis',
      a: 'Link', img: 'Image', figure: 'Illustration', figcaption: 'Caption',
      ul: 'List', ol: 'Numbered list', li: 'List item',
      table: 'Table', thead: 'Table header', tbody: 'Table body',
      tr: 'Row', td: 'Cell', th: 'Header cell',
      header: 'Header', footer: 'Footer', nav: 'Menu',
      main: 'Main content', section: 'Section', article: 'Article',
      aside: 'Sidebar',
      button: 'Button', label: 'Label', input: 'Input field',
      select: 'Dropdown', textarea: 'Text area', form: 'Form',
      video: 'Video', audio: 'Audio', iframe: 'Embedded frame',
      blockquote: 'Quote', pre: 'Preformatted text', code: 'Code',
      hr: 'Separator', br: 'Line break',
      dl: 'Definitions', dt: 'Term', dd: 'Definition'
    } }
  };

  var STR = I18N.fr;
  function t(key) { return STR[key] || I18N.fr[key] || key; }

  var el = {};                    /* éléments UI */
  /* palette par défaut : neutre (l'outil n'embarque aucune charte) ;
     un fichier .xml peut fournir la sienne dans meta/palette */
  var DEFAULT_PALETTE = ['#282929', '#595959', '#a6a6a6', '#d9d9d9', '#ffffff', '#1a5c8a', '#3fb498', '#b03a2e'];

  var state = {
    palette: DEFAULT_PALETTE.slice(),   /* couleurs proposées dans les sélecteurs */
    fileHtml: '',                 /* contenu du fichier à l'ouverture (référence) */
    savedHtml: '',                /* dernier état posé ou exporté (référence d'annulation) */
    nom: '',
    dirty: false,
    zoom: 1,
    autoFit: true,
    advanced: false,              /* mode avancé optionnel */
    formatKnown: false,           /* un format de page a été détecté dans le fichier */
    frameH: 0,                   /* hauteur imposée au cadre (document entier) */
    lang: 'fr',
    dark: false,
    elements: [],                 /* bibliothèque : [{ id, label, html }] */
    treeFilter: '',              /* filtre texte du panneau Structure */
    guides: true,                /* repères A4 en aperçu (documents continus) */
    rules: true,                 /* règles graduées autour du document */
    grid: false,                 /* grille de cadrillage en aperçu */
    libOpen: true, treeOpen: true,   /* panneaux latéraux dépliés */
    hist: null,                  /* mod\u00E8le CanvasXML : versions, branches, assets */
    histView: '',                /* branche affich\u00E9e dans la modale Historique */
    fusionChecks: {},         /* fusion : pages cochees pour reprise (index -> booleen) */
    fusionBase: '', fusionSrc: '',  /* fusion : commits de base et source */
    author: '',                  /* auteur affiché sur les nouveaux commentaires */
    commentsOpen: false,         /* panneau des commentaires déplié */
    composer: null,              /* saisie en cours : { mode: new|reply|close, id, text } */
    pendingComment: null,        /* commentaire en attente d'ancre dans le corps */
    renderedHtml: '',
    pageW: 794, pageH: 1123       /* format courant, adapté au fichier ouvert */
  };

  /* ---------- utilitaires ---------- */

  function $(id) { return document.getElementById(id); }
  function log() {
    try { console.info.apply(console, ['[editeur]'].concat([].slice.call(arguments))); } catch (e) {}
  }
  function looksLikeHtml(v) {
    return typeof v === 'string' &&
      (/<html[\s>]/i.test(v) || /^\s*<!DOCTYPE/i.test(v));
  }
  function sanitizeFileName(s) {
    return (s || 'document').normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'document';
  }
  function toast(msg, kind) {
    var tn = document.createElement('div');
    tn.className = 'ed-toast' + (kind ? ' ed-toast-' + kind : '');
    tn.textContent = msg;
    $('ed-toasts').appendChild(tn);
    var ttl = kind === 'err' ? 8000 : 3400;
    setTimeout(function () { tn.classList.add('ed-toast-out'); }, ttl);
    setTimeout(function () { tn.remove(); }, ttl + 500);
  }
  function confirmDialog(msg) { return window.confirm(msg); }
  function store(key, val) {
    try { localStorage.setItem(key, val); } catch (e) { /* silencieux */ }
  }
  function readStore(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  /* ---------- auteur des commentaires ---------- */

  /* personnage de l'univers de Tintin tiré au hasard : signature par
     défaut du champ auteur (modifiable, mémorisé localement) */
  var TINTIN = ['Tintin', 'Milou', 'Capitaine Haddock', 'Professeur Tournesol',
    'Dupont', 'Dupond', 'Bianca Castafiore', 'Nestor', 'Séraphin Lampion',
    'Jolyon Wagg', 'Rastapopoulos', 'Général Alcazar', 'Chang Chong-Chen',
    'Oliveira da Figueira'];
  function randomTintin() { return TINTIN[Math.floor(Math.random() * TINTIN.length)]; }
  function authorName() { return (state.author || '').trim() || randomTintin(); }

  /* ---------- commentaires : fil ancré dans le document ---------- */

  /* Le texte commenté est enveloppé d'une ancre <span data-ed-c="kN"> dans
     le corps ; le fil vit dans le modèle (state.hist.comments) et part
     dans le fichier .xml à chaque enregistrement : un agent qui ouvre le
     document voit les commentaires ouverts comme des tickets, peut y
     répondre (reply) et les clore (closed). Les commentaires role="llm"
     sont affichés sans auteur et dans une teinte distincte. */
  function docComments() { return (state.hist && state.hist.comments) || []; }
  function nextCommentId() {
    var max = 0;
    var collectIds = function (list, out) {
      (list || []).forEach(function (r) {
        out.push(r.id);
        collectIds(r.replies, out);
      });
    };
    docComments().forEach(function (c) {
      var ids = [c.id];
      collectIds(c.replies, ids);
      ids.forEach(function (i) {
        var m = /^k(\d+)$/.exec(i || '');
        if (m) { max = Math.max(max, parseInt(m[1], 10)); }
      });
    });
    return 'k' + (max + 1);
  }
  /* recherche recursive : une reponse peut vivre a n'importe quelle profondeur */
  function findReply(list, id) {
    var found = null;
    (list || []).forEach(function (r) {
      if (!found && r.id === id) { found = r; }
      if (!found) { found = findReply(r.replies, id); }
    });
    return found;
  }
  function findCommentNode(id) {
    var out = null;
    docComments().forEach(function (c) {
      if (out) { return; }
      if (c.id === id) { out = { root: c, node: c }; return; }
      var n = findReply(c.replies, id);
      if (n) { out = { root: c, node: n }; }
    });
    return out;
  }
  function anchorExists(id) {
    try {
      return !!el.frame.contentDocument.querySelector('[data-ed-c="' + id + '"]');
    } catch (err) { return false; }
  }
  /* prévient le document : ancres vivantes, ancres ouvertes (stylage) */
  function sendCommentsSync() {
    var ids = [], open = [];
    docComments().forEach(function (c) {
      ids.push(c.id);
      if (!c.closed) { open.push(c.id); }
    });
    postToDoc({ kind: 'comments-sync', ids: ids, open: open });
  }
  function stageTopFromDoc(y) {
    if (typeof y !== 'number' || isNaN(y)) { return null; }
    try {
      var fr = el.frame.getBoundingClientRect();
      var st = el.stage.getBoundingClientRect();
      return (fr.top - st.top) + y * (state.zoom || 1);
    } catch (err) { return null; }
  }
  function anchorStageTop(id) {
    try {
      var sp = el.frame.contentDocument.querySelector('[data-ed-c="' + id + '"]');
      if (!sp) { return null; }
      return stageTopFromDoc(sp.getBoundingClientRect().top);
    } catch (err) { return null; }
  }
  /* boîtes flottantes : chaque fil se colle à la hauteur de son ancre,
     dans la colonne dédiée à droite du canvas ; les collisions
     se résolvent en cascade */
  function layoutComments() {
    if (!el.comments || el.comments.hidden) { return; }
    if (!el.commentsBody || el.commentsBody.hidden) { return; }
    var cards = el.commentsBody.querySelectorAll('.ed-cmt-card, .ed-cmt-empty');
    var items = [];
    Array.prototype.forEach.call(cards, function (card) {
      var id = card.getAttribute('data-cmt') || '';
      var want = id ? anchorStageTop(id) : state.composerTop;
      if (want == null) { want = 8; }
      items.push({ card: card, want: want });
    });
    items.sort(function (p, q) { return p.want - q.want; });
    var y = -Infinity;             /* une carte dont l'ancre a defile hors vue monte avec elle, */
                                    /* clippee par la colonne : jamais rabattue en haut */
    items.forEach(function (it) {
      var h = it.card.offsetHeight || 60;
      var top = Math.max(it.want - 2, y);
      it.card.style.top = top + 'px';
      y = top + h + 10;
    });
  }
  var layoutPending = false;
  function layoutSoon() {
    if (layoutPending) { return; }
    layoutPending = true;
    (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(function () {
      layoutPending = false;
      layoutComments();
    });
  }
  function scrollCardIntoView(n) {
    try {
      var vr = el.viewer.getBoundingClientRect();
      var cr = n.getBoundingClientRect();
      if (cr.top < vr.top + 8) { el.viewer.scrollTop -= (vr.top - cr.top) + 24; }
      else if (cr.bottom > vr.bottom - 8) { el.viewer.scrollTop += (cr.bottom - vr.bottom) + 24; }
    } catch (err) { /* silencieux */ }
  }
  function updateCommentsPanel() {
    if (!el.comments) { return; }
    var show = !!state.renderedHtml && !state.advanced &&
      (state.commentsOpen || !!state.composer);
    if (el.comments.hidden === show) {
      el.comments.hidden = !show;
      if (show) { renderComments(); }
    }
    if (el.btnComments) {
      el.btnComments.hidden = !state.renderedHtml || state.advanced;
      el.btnComments.title = t(show ? 'comments-fold-t' : 'comments-show-t');
      el.btnComments.setAttribute('aria-pressed', show ? 'true' : 'false');
    }
    fitZoom();                  /* la largeur utile change avec la colonne */
    if (show) { layoutSoon(); }
  }
  function focusThread(id) {
    setTimeout(function () {
      layoutComments();
      var n = el.commentsBody.querySelector('[data-cmt="' + id + '"]');
      if (!n) { return; }
      scrollCardIntoView(n);
      n.classList.add('ed-cmt-flash');
      setTimeout(function () { n.classList.remove('ed-cmt-flash'); }, 1600);
    }, 80);
  }
  function openComposer(mode, id, target) {
    state.composer = { mode: mode, id: id || '', target: target || id || '', text: '' };
    state.commentsOpen = true;
    if (mode !== 'new') { state.composerTop = null; }
    renderComments();
    updateCommentsPanel();
    var ta = el.commentsBody.querySelector('.ed-cmt-composer textarea');
    if (ta) { try { ta.focus(); } catch (err) { /* silencieux */ } }
  }
  function cancelComposer() {
    state.composer = null;
    state.composerTop = null;
    renderComments();
    updateCommentsPanel();
  }
  function submitComposer() {
    var c = state.composer;
    if (!c) { return; }
    var val = (c.text || '').trim();
    if (!val && c.mode !== 'close') { cancelComposer(); return; }
    if (c.mode === 'new') {
      /* l'ancre est posée par le module du document ; la suite arrive
         par le message comment-anchored (asynchrone) */
      state.pendingComment = { id: nextCommentId(), text: val };
      postToDoc({ kind: 'comment-anchor', id: state.pendingComment.id });
      return;
    }
    var cm = docComments().filter(function (x) { return x.id === c.id; })[0];
    if (cm) {
      if (c.mode === 'close') {
        cm.closed = true;         /* clôturer sans laisser de réponse est permis */
        if (val) {
          cm.replies = cm.replies || [];
          cm.replies.push({
            id: nextCommentId(), author: authorName(), role: 'human',
            created: new Date().toISOString(), text: val, closing: true
          });
        }
      } else {
        /* la reponse s'attache au noeud vise : racine ou reponse profonde */
        var host = cm;
        if (c.target && c.target !== c.id) {
          var fn = findCommentNode(c.target);
          if (fn && fn.root === cm) { host = fn.node; }
        }
        host.replies = host.replies || [];
        host.replies.push({
          id: nextCommentId(), author: authorName(), role: 'human',
          created: new Date().toISOString(), text: val
        });
      }
    }
    state.composer = null;
    state.composerTop = null;
    afterCommentsChange();
  }
  function afterCommentsChange() {
    if (docComments().length) { state.commentsOpen = true; }
    renderComments();
    sendCommentsSync();
    markDirty();
    autoSaveSoon();
    updateCommentsPanel();
  }
  function reopenComment(id) {
    var cm = docComments().filter(function (x) { return x.id === id; })[0];
    if (cm) { cm.closed = false; }
    afterCommentsChange();
  }
  function deleteComment(id) {
    state.hist.comments = docComments().filter(function (x) { return x.id !== id; });
    afterCommentsChange();       /* comments-sync retire l'ancre orpheline */
  }
  function deleteReply(id, rid) {
    var cm = docComments().filter(function (x) { return x.id === id; })[0];
    if (cm) {
      var strip = function (list) {
        if (!list) { return false; }
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === rid) { list.splice(i, 1); return true; }
          if (strip(list[i].replies)) { return true; }
        }
        return false;
      };
      strip(cm.replies);
    }
    afterCommentsChange();
  }

  function onAnchored(d) {
    var p = state.pendingComment;
    state.pendingComment = null;
    if (!p) { return; }
    if (!d || !d.ok) {
      toast(t('cmt-lost'), 'err');
      return;                     /* la sélection n'est plus là : on recommence */
    }
    state.hist.comments = state.hist.comments || [];
    state.hist.comments.push({
      id: p.id, author: authorName(), role: 'human',
      created: new Date().toISOString(), closed: false,
      text: p.text, replies: []
    });
    state.composer = null;
    state.composerTop = null;
    afterCommentsChange();
    focusThread(p.id);
  }
  function fmtDate(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) { return ''; }
      return d.toLocaleDateString() + ' ' +
        d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (err) { return ''; }
  }
  function headNode(c, isReply) {
    var h = document.createElement('div');
    h.className = 'ed-cmt-head';
    if ((c.role || 'human') === 'llm') {
      var ai = document.createElement('span');
      ai.className = 'ed-cmt-ai';
      ai.textContent = t('cmt-ai');
      h.appendChild(ai);
    } else {
      /* l'auteur est affiche sur chaque message du fil, reponses comprises */
      var au = document.createElement('span');
      au.className = 'ed-cmt-author';
      au.textContent = c.author || '';
      h.appendChild(au);
    }
    var dt = document.createElement('span');
    dt.className = 'ed-cmt-date';
    dt.textContent = fmtDate(c.created);
    h.appendChild(dt);
    if (!isReply && c.closed) {
      var st = document.createElement('span');
      st.className = 'ed-cmt-state';
      st.textContent = t('cmt-closed');
      h.appendChild(st);
    }
    return h;
  }
  function composerNode(comp) {
    var box = document.createElement('div');
    box.className = 'ed-cmt-composer';
    var ta = document.createElement('textarea');
    ta.placeholder = t(comp.mode === 'new' ? 'cmt-new-ph'
      : (comp.mode === 'close' ? 'cmt-close-ph' : 'cmt-reply-ph'));
    ta.value = comp.text || '';
    ta.addEventListener('input', function () { comp.text = ta.value; });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); cancelComposer(); }
      else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); submitComposer(); }
    });
    box.appendChild(ta);
    var acts = document.createElement('div');
    acts.className = 'ed-cmt-actions';
    var ok = document.createElement('button');
    ok.className = 'ed-btn ed-primary';
    ok.textContent = t(comp.mode === 'close' ? 'cmt-close' : 'cmt-send');
    ok.addEventListener('click', submitComposer);
    var no = document.createElement('button');
    no.className = 'ed-btn';
    no.textContent = t('cmt-cancel');
    no.addEventListener('click', cancelComposer);
    acts.appendChild(ok);
    acts.appendChild(no);
    box.appendChild(acts);
    return box;
  }
  /* une reponse : auteur affiche, repondable en cascade, suppression
     qui emmene ses descendantes ; le retrait s'accumule avec la profondeur */
  function replyNode(rootId, r, depth) {
    var sub = document.createElement('div');
    sub.className = 'ed-cmt-sub' + ((r.role || 'human') === 'llm' ? ' ed-cmt-llm' : '');
    sub.setAttribute('data-reply', r.id);
    sub.style.marginLeft = (18 + Math.min(depth - 1, 4) * 14) + 'px';
    var head = headNode(r, true);
    var rb = document.createElement('button');
    rb.type = 'button';
    rb.className = 'ed-cmt-rsp';
    rb.textContent = t('cmt-reply');
    rb.title = t('cmt-reply-t');
    rb.addEventListener('click', function () { openComposer('reply', rootId, r.id); });
    head.appendChild(rb);
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'ed-cmt-del';
    del.title = t('cmt-del-reply-t');
    del.textContent = String.fromCharCode(215);     /* x */
    del.addEventListener('click', function () { deleteReply(rootId, r.id); });
    head.appendChild(del);
    sub.appendChild(head);
    var rt = document.createElement('div');
    rt.className = 'ed-cmt-text';
    rt.textContent = r.text || '';
    sub.appendChild(rt);
    var comp = state.composer;
    if (comp && comp.mode === 'reply' && comp.target === r.id) {
      sub.appendChild(composerNode(comp));
    }
    (r.replies || []).forEach(function (rr) {
      sub.appendChild(replyNode(rootId, rr, depth + 1));
    });
    return sub;
  }


  /* un fil = une boîte flottante : boîte principale ancrée au passage,
     sous-boîtes empilées dessous pour chaque réponse */
  function threadNode(c) {
    var card = document.createElement('div');
    card.className = 'ed-cmt-card' + (c.closed ? ' ed-cmt-closed' : '');
    card.setAttribute('data-cmt', c.id);
    var main = document.createElement('div');
    main.className = 'ed-cmt-main' + ((c.role || 'human') === 'llm' ? ' ed-cmt-llm' : '');
    var head = headNode(c, false);
    head.addEventListener('click', function () {
      postToDoc({ kind: 'comment-focus', id: c.id });
      focusThread(c.id);
    });
    main.appendChild(head);
    var tx = document.createElement('div');
    tx.className = 'ed-cmt-text';
    tx.textContent = c.text || '';
    main.appendChild(tx);
    card.appendChild(main);
    (c.replies || []).forEach(function (r) {
      card.appendChild(replyNode(c.id, r, 1));
    });
    if (!anchorExists(c.id)) {
      var note = document.createElement('div');
      note.className = 'ed-cmt-note';
      note.textContent = t('cmt-no-anchor');
      card.appendChild(note);
    }
    var comp = state.composer;
    if (comp && (comp.mode === 'reply' || comp.mode === 'close') && comp.id === c.id && comp.target === c.id) {
      card.appendChild(composerNode(comp));
    } else {
      var acts = document.createElement('div');
      acts.className = 'ed-cmt-actions';
      var mkBtn = function (label, fn, primary) {
        var b = document.createElement('button');
        b.className = 'ed-btn' + (primary ? ' ed-primary' : '');
        b.textContent = label;
        b.addEventListener('click', fn);
        return b;
      };
      if (c.closed) {
        acts.appendChild(mkBtn(t('cmt-reopen'), function () { reopenComment(c.id); }));
      } else {
        acts.appendChild(mkBtn(t('cmt-reply'), function () { openComposer('reply', c.id); }));
        acts.appendChild(mkBtn(t('cmt-close'), function () { openComposer('close', c.id); }));
      }
      acts.appendChild(mkBtn(t('cmt-del'), function () { deleteComment(c.id); }));
      card.appendChild(acts);
    }
    return card;
  }
  function renderComments() {
    if (!el.commentsBody) { return; }
    var list = docComments();
    el.commentsBody.textContent = '';
    var comp = state.composer;
    if (comp && comp.mode === 'new') {
      var cc = document.createElement('div');
      cc.className = 'ed-cmt-card';
      cc.appendChild(composerNode(comp));
      el.commentsBody.appendChild(cc);
    }
    if (!list.length && !comp) {
      var e = document.createElement('p');
      e.className = 'ed-cmt-empty';
      e.textContent = t('comments-empty');
      el.commentsBody.appendChild(e);
      layoutSoon();
      return;
    }
    list.forEach(function (c) { el.commentsBody.appendChild(threadNode(c)); });
    layoutSoon();
  }

  /* ---------- rendu ---------- */

  function renderDoc(html) {
    state.renderedHtml = html;
    applyOverlays();
    var frame = el.frame;
    state.frameH = 0;
    frame.style.height = '';
    frame.style.background = '';
    frame.onload = function () {
      try {
        var doc = frame.contentDocument;
        /* feuille de style d'édition */
        var style = doc.createElement('style');
        style.setAttribute('data-ed-injected', '1');
        style.textContent =
          /* apercu seulement (media screen) : les pages se detachent les
             unes des autres ; l'impression et l'export gardent les marges
             reelles du document */
          '@media screen{.page{margin:0 auto 14px auto!important;box-shadow:0 2px 12px rgba(0,0,0,.18)!important}}' +
          '.ed-zone{outline:1px dashed rgba(13,110,253,.35);outline-offset:2px;border-radius:1px}' +
          '.ed-zone:hover{outline-color:rgba(13,110,253,.65)}' +
          '.ed-zone:focus{outline:2px solid #0d6efd;outline-offset:2px}' +
          'body.ed-editing a{cursor:default}' +
          '.ed-selbar{position:fixed;z-index:2147483647;display:none;align-items:center;gap:2px;background:#fff;color:#282929;border:1px solid #c8ccd4;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:4px;font:13px/1 system-ui,"Segoe UI",sans-serif}' +
          '.ed-selbar button{border:0;background:transparent;border-radius:5px;cursor:pointer;padding:5px 9px;color:#282929}' +
          '.ed-selbar button:hover{background:#eef1f5}' +
          '.ed-selbar button.is-on{background:#e7f1ff;color:#000091}' +
          '.ed-selbar .ed-selbar-sep{width:1px;background:#c8ccd4;margin:3px;align-self:stretch}' +
          '.ed-selbar .ed-hl{width:16px;height:16px;padding:0;border-radius:50%;border:1px solid rgba(0,0,0,.25);box-sizing:border-box}' +
          '.ed-selbar .ed-hl.is-on{outline:2px solid #0d6efd;outline-offset:1px}' +
          '.ed-selbar .ed-hl-off{width:20px;height:16px;padding:0;border-radius:50%;background:linear-gradient(135deg,transparent 44%,#c92a2a 44%,#c92a2a 56%,transparent 56%)}' +
          '.ed-selbar button:disabled{opacity:.4;cursor:default}' +
          '[data-ed-c]{background:rgba(255,213,79,.38);border-bottom:2px solid #b8860b;cursor:pointer}' +
          '[data-ed-c].ed-c-closed{background:rgba(122,122,122,.14);border-bottom:2px dotted #8a8a8a}' +
          '[data-ed-c].ed-c-flash{outline:2px solid #0d6efd;outline-offset:1px}' +
          'body.ed-advanced [data-ed-c]{background:transparent;border-bottom:0;cursor:default}' +
          '[data-ed-c][data-ed-zone]{background:transparent;border-bottom:0;cursor:pointer;box-shadow:inset 3px 0 0 #b8860b}' +
          '[data-ed-c][data-ed-zone].ed-c-closed{background:transparent;border-bottom:0;box-shadow:inset 3px 0 0 #8a8a8a}' +
          '.ed-zone-handle{position:fixed;z-index:2147483647;display:none;width:14px;height:14px;background:#fff;border:2px solid #0d6efd;border-radius:3px;cursor:nwse-resize;box-sizing:border-box}' +
          '.ed-zone-handle:hover{background:#e7f1ff}' +
          '.ed-drop-line{position:fixed;z-index:2147483646;display:none;background:#0d6efd;border-radius:2px;pointer-events:none}' +
          '.ed-zone.ed-zone-src{opacity:.55}' +
          'body.ed-alt-zones .ed-zone{cursor:move}' +
          '.ed-zonetip{position:fixed;z-index:2147483647;display:none;flex-direction:column;gap:7px;background:#fff;color:#282929;border:1px solid #c8ccd4;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:9px;font:13px/1.2 system-ui,"Segoe UI",sans-serif;min-width:250px}' +
          '.ed-zonetip .zt-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
          '.ed-zonetip .zt-l{font-size:11px;color:#6b6b6b;min-width:78px}' +
          '.ed-zonetip select,.ed-zonetip input[type=number]{border:1px solid #c8ccd4;border-radius:6px;padding:3px 6px;font:inherit;background:#fff;color:#282929;max-width:100%}' +
          '.ed-zonetip input[type=number]{width:70px}' +
          '.ed-zonetip .zt-btn{border:1px solid #c8ccd4;background:#fff;border-radius:6px;cursor:pointer;padding:4px 8px;font:inherit;color:#282929}' +
          '.ed-zonetip .zt-btn:hover{background:#eef1f5}' +
          '.ed-zonetip .zt-btn.is-on{background:#e7f1ff;border-color:#0d6efd;color:#000091}' +
          '.ed-zonetip .zt-cmt{border-top:1px solid #e6e8ec;padding-top:7px}';
        doc.head.appendChild(style);
        /* script d'édition */
        fetch(INJECT_URL).then(function (r) { return r.text(); }).then(function (src) {
          var s = doc.createElement('script');
          s.setAttribute('data-ed-injected', '1');
          s.textContent = src;
          doc.body.appendChild(s);
          state.dirty = false;
          el.saveDot.hidden = true;
          if (state.advanced) { postAdvanced(true); }   /* réactive après rechargement */
          sendInjectI18n();       /* menu contextuel et noms amicaux suivent la langue */
          sendDocPalette();      /* palette de surbrillance de la barre de s\u00e9lection */
          postToDoc({ kind: 'guides', on: state.guides });   /* repères A4 en aperçu */
          if (docComments().length) { state.commentsOpen = true; }
          sendCommentsSync();    /* ancres des commentaires : les orphelines sont retirees */
          updateCommentsPanel();   /* bouton et colonne suivent le document rendu */
          postToDoc({ kind: 'layers-request' });   /* calques du document dès l'ouverture */
          adaptFormat();         /* le format du fichier s'applique ici */
          updateStatus();
        }).catch(function () { toast(t('inject-missing'), 'err'); });
      } catch (e) {
        toast(t('render-fail') + e.message, 'err');
      }
    };
    frame.srcdoc = html;
    el.empty.hidden = true;
    el.viewer.hidden = false;
    updatePanels();               /* panneaux réservés au mode avancé */
    el.btnStore.disabled = true;
    el.btnGroup.hidden = true;
    el.btnUngroup.hidden = true;
    el.treeList.textContent = '';
  }

  function frameLD() {
    try { return el.frame.contentWindow.LD || null; } catch (e) { return null; }
  }
  function currentSerialized() {
    var ld = frameLD();
    return ld ? ld.serialize() : state.renderedHtml;
  }
  function postToDoc(msg) {
    msg.source = 'ed-app';
    try { el.frame.contentWindow.postMessage(msg, '*'); } catch (e) { /* silencieux */ }
  }
  function postAdvanced(on) { postToDoc({ kind: 'set-advanced', on: !!on }); }
  /* ---------- règles graduées et grille de cadrillage ---------- */

  var RULE = 18;
  function buildRuler(rl, len, axis) {
    var inner = rl.firstChild;
    if (!inner || inner.className !== 'ed-ruler-inner') {
      inner = document.createElement('div');
      inner.className = 'ed-ruler-inner' + (axis === 'y' ? ' ed-ruler-inner-y' : '');
      rl.appendChild(inner);
    }
    inner.style.transform = 'scale(' + state.zoom + ')';
    if (axis === 'x') {
      inner.style.width = len + 'px'; inner.style.height = RULE + 'px';
    } else {
      inner.style.width = RULE + 'px'; inner.style.height = len + 'px';
    }
    var key = axis + ':' + len;
    if (rl.__key === key) { return; }
    rl.__key = key;
    while (inner.firstChild) { inner.removeChild(inner.firstChild); }
    var ticks = document.createElement('div');
    ticks.className = 'ed-ruler-ticks';
    inner.appendChild(ticks);
    for (var n = 100; n <= len; n += 100) {
      var s = document.createElement('span');
      s.className = 'ed-ruler-lab';
      s.textContent = String(n);
      if (axis === 'x') { s.style.left = (n + 3) + 'px'; }
      else { s.style.top = (n + 3) + 'px'; }
      inner.appendChild(s);
    }
  }
  function applyOverlays() {
    if (!el.rulerX) { return; }                 /* surcouches non posées */
    var on = !!state.renderedHtml;
    var off = state.rules ? RULE : 0;
    el.frame.style.marginLeft = off ? off + 'px' : '';
    el.frame.style.marginTop = off ? off + 'px' : '';
    el.rulerX.hidden = !(on && state.rules);
    el.rulerY.hidden = !(on && state.rules);
    el.rulerC.hidden = !(on && state.rules);
    el.grid.hidden = !(on && state.grid);
    if (!on) { return; }
    var w = el.frame.offsetWidth || state.pageW;
    var h = el.frame.offsetHeight || state.pageH;
    var z = state.zoom;
    if (state.rules) {
      el.rulerX.style.width = Math.round(w * z) + 'px';
      el.rulerY.style.height = Math.round(h * z) + 'px';
      buildRuler(el.rulerX, w, 'x');
      buildRuler(el.rulerY, h, 'y');
    }
    if (state.grid) {
      el.grid.style.left = off + 'px';
      el.grid.style.top = off + 'px';
      el.grid.style.width = Math.round(w * z) + 'px';
      el.grid.style.height = Math.round(h * z) + 'px';
      var g1 = Math.round(20 * z), g2 = Math.round(100 * z);
      el.grid.style.backgroundSize = g1 + 'px ' + g1 + 'px, ' + g1 + 'px ' + g1 + 'px, ' +
        g2 + 'px ' + g2 + 'px, ' + g2 + 'px ' + g2 + 'px';
    }
  }

  /* les panneaux d'outils (éléments, structure) sont réservés au mode avancé ;
     chacun se replie et se redimensionne, préférence mémorisée */
  function updatePanels() {
    var show = state.advanced && !!state.renderedHtml;
    el.lib.hidden = !(show && state.libOpen);
    el.tree.hidden = !(show && state.treeOpen);
    if (el.libOpenStrip) { el.libOpenStrip.hidden = !(show && !state.libOpen); }
    if (el.treeOpenStrip) { el.treeOpenStrip.hidden = !(show && !state.treeOpen); }
  }
  function setPanel(which, open) {
    if (which === 'lib') { state.libOpen = open; store('ed-lib-open', open ? '1' : '0'); }
    else { state.treeOpen = open; store('ed-tree-open', open ? '1' : '0'); }
    hideLibPreview();
    updatePanels();
    fitZoom();                    /* la largeur utile change */
  }
  /* poignée de redimensionnement d'un panneau (bord interne) */
  function addPanelResize(panel, side, key) {
    var h = document.createElement('div');
    h.className = 'ed-panel-resize';
    h.title = t('panel-resize-t');
    panel.appendChild(h);
    h.addEventListener('mousedown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var move = function (ev) {
        var r = panel.getBoundingClientRect();
        var w = side === 'left' ? (ev.clientX - r.left) : (r.right - ev.clientX);
        w = Math.max(180, Math.min(520, w));
        panel.style.width = Math.round(w) + 'px';
        store(key, String(Math.round(w)));
        fitZoom();
      };
      var up = function () {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        document.body.classList.remove('ed-panel-resizing');
      };
      document.body.classList.add('ed-panel-resizing');
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    });
  }
  /* palette du document pour la barre de sélection (couleurs de surbrillance) */
  function sendDocPalette() {
    postToDoc({ kind: 'set-palette', colors: state.palette.slice() });
  }

  /* i18n du document rendu : libellés du menu contextuel + noms amicaux */
  function sendInjectI18n() {
    var nd = NAMES[state.lang];
    var names = { _default: nd.def, _children: nd.children };
    Object.keys(nd.tags).forEach(function (k) { names[k] = nd.tags[k]; });
    postToDoc({ kind: 'set-i18n',
      labels: {
        reset: t('ctx-reset'), front: t('ctx-front'), back: t('ctx-back'),
        lock: t('ctx-lock'),
        unlock: t('ctx-unlock'), del: t('ctx-del'),
        linkEdit: t('ctx-link-edit'), linkOpen: t('ctx-link-open'),
        linkUnwrap: t('ctx-link-unwrap'), linkPrompt: t('ctx-link-prompt'),
        selBold: t('sel-bold'), selItalic: t('sel-italic'),
        selUnderline: t('sel-underline'), selStrike: t('sel-strike'),
        selHighlight: t('sel-highlight'), selHlOff: t('sel-hl-off'),
        selComment: t('sel-comment'),
        ztSize: t('zt-size'), ztNormal: t('zt-normal'), ztCustom: t('zt-custom'),
        ztFont: t('zt-font'), ztAlign: t('zt-align'),
        ztAlignL: t('zt-align-l'), ztAlignC: t('zt-align-c'),
        ztAlignR: t('zt-align-r'), ztAlignJ: t('zt-align-j'),
        ztCmt: t('zt-cmt'), ztCmtNew: t('zt-cmt-new'), ztCmtView: t('zt-cmt-view'),
        ztFontsDoc: t('zt-fonts-doc'), ztFontsLocal: t('zt-fonts-local')
      },
      names: names
    });
  }

  /* ---------- format de page ---------- */

  function adaptFormat() {
    var ld = frameLD();
    var f = ld && ld.pageFormat ? ld.pageFormat() : null;
    if (f && f.w > 100 && f.h > 100) {
      state.pageW = Math.round(f.w);
      state.pageH = Math.round(f.h);
      state.formatKnown = true;
      el.frame.style.width = state.pageW + 'px';
      el.frame.style.minHeight = state.pageH + 'px';
      /* documents mixtes : une page paysage deborde du cadre portrait,
         le cadre epouse la page la plus large rendue */
      var maxW = 0;
      try {
        var cands = el.frame.contentDocument.querySelectorAll(
          '[class*="page" i],[class*="slide" i],[class*="canvas" i],[class*="sheet" i]');
        var ci;
        for (ci = 0; ci < cands.length; ci++) {
          if (cands[ci].hasAttribute('data-ed-injected')) { continue; }
          var cw = cands[ci].getBoundingClientRect().width;
          if (cw > 200 && cw > maxW) { maxW = cw; }
        }
      } catch (e) { /* mesurage indisponible : largeur declaree */ }
      if (maxW > state.pageW) { el.frame.style.width = Math.ceil(maxW) + 'px'; }
      /* pages empilées : cadre transparent, le fond du site apparaît
         entre les pages au lieu du fond du document */
      el.frame.style.background = (ld.paged && ld.paged()) ? 'transparent' : '';
      log('format : ' + state.pageW + '×' + state.pageH +
        (state.pageW > state.pageH ? ' (paysage)' : ' (portrait)'));
    } else {
      state.pageW = 794; state.pageH = 1123;
      state.formatKnown = false;
      el.frame.style.width = '';
      el.frame.style.minHeight = '';
      el.frame.style.background = '';
    }
    fitZoom();
  }

  /* le cadre épouse la hauteur réelle du document : plus de barre de
     défilement interne, une seule zone de défilement (celle du site) */
  function applyDocHeight(h) {
    if (!state.renderedHtml || !(h > 0)) { return; }
    var target = Math.max(state.pageH, Math.ceil(h));
    if (Math.abs(target - state.frameH) < 2) { return; }   /* ignore les micro-variations */
    state.frameH = target;
    el.frame.style.height = target + 'px';
    setZoom(state.zoom, false);    /* redimensionne le conteneur de zoom */
  }

  /* ---------- ouverture ---------- */

  function openText(text, fileName) {
    if (!looksLikeHtml(text)) {
      toast(t('not-html'), 'err');
      return;
    }
    if (state.dirty && !confirmDialog(t('confirm-open'))) { return; }
    state.fileHtml = text;
    state.savedHtml = text;
    state.nom = (fileName || 'document').replace(/\.html?$/i, '');
    state.hist = CanvasXML.makeModel(state.nom, text);
    state.commentsOpen = false;
    state.palette = DEFAULT_PALETTE.slice();
    updateHeader();
    renderDoc(text);
    renderLib();                  /* historique vierge : bibliothèque actualisée */
    toast(t('doc-opened'));
  }

  /* ouverture d'un fichier de travail .xml : document + historique + formes */
  function openXml(text, fileName) {
    if (state.dirty && !confirmDialog(t('confirm-open'))) { return; }
    var model;
    try { model = CanvasXML.parse(text, window); }
    catch (err) { toast(t('xml-invalid'), 'err'); return; }
    state.hist = model;
    state.palette = (model.meta && model.meta.palette && model.meta.palette.length)
      ? model.meta.palette.slice() : DEFAULT_PALETTE.slice();
    state.fileHtml = model.body;
    state.savedHtml = CanvasXML.headBody(model) || model.body;
    state.nom = model.meta.name ||
      (fileName || 'document').replace(/\.xml$/i, '').replace(/\.html?$/i, '');
    state.histView = model.current;
    refreshBranchSel();
    state.commentsOpen = (model.comments || []).length > 0;
    updateHeader();
    renderDoc(model.body);
    renderLib();                  /* les formes du fichier rejoignent la bibliothèque */
    toast(t('doc-opened'));
  }

  function depositFile(file) {
    if (!file) { return; }
    if (file.size > 4 * 1024 * 1024) { toast(t('too-big'), 'err'); return; }
    file.text().then(function (text) {
      if (/\.xml$/i.test(file.name) || CanvasXML.looksLikeCanvasXml(text)) {
        openXml(text, file.name);
      } else {
        openText(text, file.name);
      }
    });
  }

  function loadDemo() {
    fetch('demo/sample.xml').then(function (r) { return r.text(); })
      .then(function (tt) { openXml(tt, 'exemple.xml'); })
      .catch(function () {
        fetch('demo/sample.html').then(function (r) { return r.text(); })
          .then(function (tt) { openText(tt, 'exemple.html'); })
          .catch(function () { toast(t('demo-missing'), 'err'); });
      });
  }

  /* ---------- annulation / réinitialisation / export ---------- */

  function revert() {
    if (!state.renderedHtml) { return; }
    var ld = frameLD();
    if ((ld && ld.isDirty() || state.dirty) && !confirmDialog(t('confirm-revert'))) { return; }
    renderDoc(state.savedHtml || state.fileHtml);
    state.dirty = false;
    el.saveDot.hidden = true;
    toast(t('reverted'));
  }

  /* Réinitialiser : vide le document chargé et retourne à l'écran d'accueil. */
  function resetDoc() {
    var ld = frameLD();
    if ((ld && ld.isDirty() || state.dirty) && !confirmDialog(t('confirm-reset'))) { return; }
    state.fileHtml = '';
    state.savedHtml = '';
    state.hist = CanvasXML.makeModel('', '');
    state.renderedHtml = '';
    applyOverlays();
    state.nom = '';
    state.dirty = false;
    state.pageW = 794; state.pageH = 1123;
    state.formatKnown = false;
    state.autoFit = true;
    if (state.advanced) {
      state.advanced = false;
      el.btnAdv.setAttribute('aria-pressed', 'false');
    }
    el.frame.onload = null;
    el.frame.removeAttribute('srcdoc');
    el.frame.style.width = '';
    el.frame.style.minHeight = '';
    el.frame.style.height = '';
    el.frame.style.background = '';
    state.frameH = 0;
    el.saveDot.hidden = true;
    el.viewer.hidden = true;
    el.empty.hidden = false;
    state.commentsOpen = false;
    state.composer = null;
    state.pendingComment = null;
    state.composerTop = null;
    updateCommentsPanel();
    updatePanels();               /* plus de document : panneaux cachés */
    updateResumeBar();           /* le brouillon local reste rouvrable */
    el.docname.textContent = '\u2014';
    setZoom(1, false);
    setStatus(t('ready'));
    toast(t('reset-done'));
  }

  function downloadBlob(content, fileName, mime) {
    var blob = new Blob([content], { type: mime || 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function exportHtml(openTab) {
    var ld = frameLD();
    var out = ld ? ld.serialize() : (state.savedHtml || state.fileHtml);
    if (!out) { toast(t('nothing'), 'err'); return; }
    if (openTab) {
      var url = URL.createObjectURL(new Blob([out], { type: 'text/html;charset=utf-8' }));
      var w = window.open(url, '_blank');
      if (!w) { toast(t('popup-blocked'), 'err'); }
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      return;
    }
    var vexp = CanvasXML.versionOf(state.hist);
    downloadBlob(out, sanitizeFileName(state.nom) + (vexp > 0 ? '-v' + vexp : '') + '.html');
    state.savedHtml = out;       /* l'état exporté devient la référence d'annulation */
    state.dirty = false;
    el.saveDot.hidden = true;
    updateStatus();
    toast(t('exported'));
  }

  /* Enregistrer : t\u00E9l\u00E9charge le fichier de travail .xml ; chaque
     enregistrement engage une version dans l'historique du document. */
  function saveXml() {
    if (!state.renderedHtml || !state.hist) { toast(t('nothing'), 'err'); return; }
    var ld = frameLD();
    var out = ld ? ld.serialize() : (state.savedHtml || state.fileHtml);
    if (!out) { toast(t('nothing'), 'err'); return; }
    state.hist.meta.name = state.nom || state.hist.meta.name;
    var c = CanvasXML.commit(state.hist, out, t('commit-note'), authorName());
    state.savedHtml = out;
    state.dirty = false;
    el.saveDot.hidden = true;
    state.hist.meta.palette = state.palette && state.palette.length ? state.palette.slice() : null;
    downloadBlob(CanvasXML.serialize(state.hist),
      sanitizeFileName(state.nom || 'document') + '-v' + CanvasXML.versionOf(state.hist) + '.xml',
      'application/xml;charset=utf-8');
    if (ld && ld.baseline) { ld.baseline(); } /* l'etat enregistre devient la reference */
    updateStatus();
    autoSaveClear();             /* le fichier de travail est sorti */
    toast((c ? t('saved-new') : t('saved-same')) + ' v' + CanvasXML.versionOf(state.hist));
  }

  /* Export PDF : copie propre + impression ; le navigateur embarque les
     polices utilisées (y compris installées sur l'ordinateur). */
  function exportPdf() {
    var ld = frameLD();
    var out = ld ? ld.serialize() : (state.savedHtml || state.fileHtml);
    if (!out) { toast(t('nothing'), 'err'); return; }
    if (state.formatKnown && !/@page/i.test(out)) {
      out = out.replace(/<\/head>/i,
        '<style data-ed-injected="1">@page { size: ' + state.pageW + 'px ' +
        state.pageH + 'px; margin: 0; }</style></head>');
    }
    out = out.replace(/<\/body>/i,
      '<script data-ed-injected="1">window.addEventListener("load",function(){' +
      'setTimeout(function(){window.print();},450);});</script></body>');
    var blob = new Blob([out], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var w = window.open(url, '_blank');
    if (!w) {
      toast(t('popup-blocked-short'), 'err');
      URL.revokeObjectURL(url);
      return;
    }
    toast(t('pdf-hint'));
    setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
  }

  /* ---------- UI ---------- */

  function setStatus(s) { el.status.textContent = s; }
  function updateStatus() {
    if (!state.renderedHtml) { return; }
    var ld = frameLD();
    var n = ld ? ld.zoneCount() : 0;
    var parts = [n + (n > 1 ? t('zones-p') : t('zone-s'))];
    var vst = state.hist ? CanvasXML.versionOf(state.hist) : 0;
    if (vst > 0) { parts.unshift('v' + vst); }
    if (ld && ld.isDirty()) {
      parts.push(ld.edited() + t('modified'));
      parts.push(t('not-exported'));
    }
    parts.push('format ' + state.pageW + '×' + state.pageH);
    if (state.advanced) { parts.push(t('advanced')); }
    setStatus(parts.join(' — '));
  }
  function updateHeader() {
    el.docname.textContent = state.nom || t('untitled');
  }
  function markDirty() {
    state.dirty = true;
    el.saveDot.hidden = false;
    updateStatus();
  }

  function setZoom(z, manual) {
    state.zoom = Math.min(1.5, Math.max(0.35, z));
    if (manual) { state.autoFit = false; }
    /* transform (et non zoom) : le conteneur dimensionne la zone
       defilable, le bas de la page n'est plus coupe apres chargement */
    el.frame.style.transform = 'scale(' + state.zoom + ')';
    var rOff = state.rules ? RULE : 0;
    el.wrap.style.width = Math.round(el.frame.offsetWidth * state.zoom + rOff) + 'px';
    el.wrap.style.height = Math.round(el.frame.offsetHeight * state.zoom + rOff) + 'px';
    el.zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
    applyOverlays();
    if (el.comments && !el.comments.hidden) { layoutSoon(); }
  }
  function fitZoom() {
    if (!state.autoFit) { return; }
    var w = el.viewer.clientWidth - 24;   /* la colonne reduit deja le viewer */
    setZoom(w / state.pageW, false);
  }

  /* mode avancé : déverrouille la géométrie et affiche les panneaux d'outils */
  function toggleAdvanced() {
    state.advanced = !state.advanced;
    el.btnAdv.setAttribute('aria-pressed', state.advanced ? 'true' : 'false');
    postAdvanced(state.advanced);
    updatePanels();
    updateCommentsPanel();
    fitZoom();                   /* la largeur utile change avec les panneaux */
    if (state.advanced) {
      toast(t('adv-hint'));
      postToDoc({ kind: 'tree-request' });
      sendInjectI18n();
    }
    updateStatus();
  }

  /* ---------- bibliothèque d'éléments (panneau gauche) ---------- */

  function loadElements() {
    var raw = readStore('ed-elements');
    state.elements = [];
    if (!raw) { return; }
    try {
      var arr = JSON.parse(raw);
      if (Object.prototype.toString.call(arr) === '[object Array]') {
        state.elements = arr.filter(function (it) { return it && it.html; });
      }
    } catch (e) { state.elements = []; }
  }
  function saveElements() {
    var json = JSON.stringify(state.elements.slice(0, 100));
    if (json.length > 2000000) {
      state.elements.pop();
      toast(t('lib-full'), 'err');
      return;
    }
    store('ed-elements', json);
  }
  function updateLibCount() {
    el.libCount.textContent = state.elements.length ? String(state.elements.length) : '';
  }
  /* blocs intégrés : disponibles même si la bibliothèque est vide.
     HTML neutre et autonome (styles inline, aucune classe du document). */
  var DEFAULT_ELEMENTS = [
    { label: 'En-tête', html: '<div style="margin:0 0 18px"><h1 style="margin:0 0 6px;font-size:26px;line-height:1.2">Titre du document</h1><p style="margin:0;color:#555555;line-height:1.4">Sous-titre ou accroche</p></div>' },
    { label: 'Paragraphe', html: '<p style="margin:0 0 12px;line-height:1.5">Nouveau paragraphe : double-cliquez pour éditer ce texte.</p>' },
    { label: 'Carte', html: '<div style="border:1px solid #d0d4da;border-radius:10px;padding:16px;margin:0 0 14px;background:#ffffff"><h3 style="margin:0 0 8px;font-size:17px">Titre de la carte</h3><p style="margin:0;line-height:1.5">Texte de la carte.</p></div>' },
    { label: 'Liste', html: '<ul style="margin:0 0 12px;padding-left:22px;line-height:1.6"><li>Premier point</li><li>Deuxième point</li><li>Troisième point</li></ul>' },
    { label: 'Citation', html: '<blockquote style="margin:0 0 14px;padding:8px 16px;border-left:4px solid #8a929e;color:#444444;font-style:italic;line-height:1.5">Une citation marquante.</blockquote>' },
    { label: 'Pied', html: '<footer style="margin-top:24px;padding-top:10px;border-top:1px solid #d0d4da;color:#666666;font-size:12px">Pied de document</footer>' }
  ];
  /* aperçu au survol d'un \u00e9l\u00e9ment de la biblioth\u00e8que : petite bo\u00eete
     HTML flottante rendue dans une iframe isol\u00e9e */
  var libPreview = null;
  function hideLibPreview() {
    if (libPreview && libPreview.isConnected) { libPreview.remove(); }
    libPreview = null;
  }
  function showLibPreview(html, row) {
    hideLibPreview();
    var d = document.createElement('div');
    d.id = 'ed-lib-preview';
    var ifr = document.createElement('iframe');
    ifr.setAttribute('title', t('lib-hint'));
    var doc = looksLikeHtml(html) ? html :
      '<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:6px;' +
      'font:13px/1.45 system-ui,-apple-system,sans-serif;background:#ffffff}</style></head><body>' +
      html + '</body></html>';
    ifr.srcdoc = doc;
    d.appendChild(ifr);
    document.body.appendChild(d);
    var r = row.getBoundingClientRect();
    var w = 250, h = 180;
    d.style.left = Math.min(window.innerWidth - w - 8, r.right + 10) + 'px';
    d.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, r.top)) + 'px';
    libPreview = d;
  }

  function libRow(it, removable) {
    var row = document.createElement('div');
    row.className = 'ed-lib-item';
    row.draggable = true;
    var nm = document.createElement('span');
    nm.className = 'ed-lib-name';
    nm.textContent = it.label || it.html.slice(0, 40);
    nm.title = it.label || '';
    row.appendChild(nm);
    row.addEventListener('dragstart', function (ev) {
      hideLibPreview();
      if (!state.renderedHtml) { ev.preventDefault(); return; }
      try {
        ev.dataTransfer.setData('text/html', it.html);
        ev.dataTransfer.setData('text/plain', it.label || '');
        ev.dataTransfer.effectAllowed = 'copy';
      } catch (err) { /* silencieux */ }
    });
    row.addEventListener('mouseenter', function () { showLibPreview(it.html, row); });
    row.addEventListener('mouseleave', hideLibPreview);
    if (removable) {
      var bDel = document.createElement('button');
      bDel.className = 'ed-btn ed-lib-del';
      bDel.textContent = '\u00D7';
      bDel.title = t('btn-lib-del');
      bDel.addEventListener('click', function () {
        state.elements = state.elements.filter(function (x) { return x !== it; });
        saveElements();
        renderLib();
        updateLibCount();
      });
      row.appendChild(bDel);
    }
    return row;
  }
  function renderLib() {
    var list = el.libList;
    list.textContent = '';
    var secB = document.createElement('div');
    secB.className = 'ed-lib-sec';
    secB.textContent = t('lib-builtin');
    list.appendChild(secB);
    DEFAULT_ELEMENTS.forEach(function (it) { list.appendChild(libRow(it, false)); });
    if (state.hist && state.hist.assets && state.hist.assets.length) {
      var secA = document.createElement('div');
      secA.className = 'ed-lib-sec';
      secA.textContent = t('lib-assets');
      list.appendChild(secA);
      state.hist.assets.forEach(function (a) {
        list.appendChild(libRow({ label: a.label || a.id, html: a.html }, false));
      });
    }
    if (state.elements.length) {
      var secS = document.createElement('div');
      secS.className = 'ed-lib-sec';
      secS.textContent = t('lib-stored');
      list.appendChild(secS);
      state.elements.forEach(function (it) { list.appendChild(libRow(it, true)); });
    } else {
      var p = document.createElement('p');
      p.className = 'ed-muted';
      p.textContent = t('lib-empty');
      list.appendChild(p);
    }
  }

  /* ---------- propriétés de la sélection (panneau droit) ---------- */

  var propGuard = false;   /* remplissage en cours : ne pas renvoyer au cadre */
  function renderSwatches(holder, onPick) {
    if (!holder) { return; }
    holder.textContent = '';
    state.palette.forEach(function (col) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-sw';
      b.style.background = col;
      b.title = col;
      b.addEventListener('click', function () { onPick(col); });
      holder.appendChild(b);
    });
  }
  function refreshSwatchSel(holder, val) {
    if (!holder) { return; }
    [].slice.call(holder.children).forEach(function (b) {
      b.classList.toggle('on', String(b.title).toLowerCase() === String(val || '').toLowerCase());
    });
  }
  function renderProps(d) {
    if (!el.props) { return; }
    if (!d) { el.props.hidden = true; return; }
    el.props.hidden = false;
    propGuard = true;
    try {
      var opv = parseFloat(d.opacity);
      if (isNaN(opv)) { opv = 1; }
      el.propOp.value = String(Math.max(0, Math.min(100, Math.round(opv * 100))));
      el.propOpv.textContent = el.propOp.value + '%';
      el.propColor.value = d.color || '#282929';
      el.propBgRow.hidden = !!d.svg;
      el.propBg.value = d.bg || '#ffffff';
      el.propRadius.value = String(Math.round(parseFloat(d.radius) || 0));
      el.propBw.value = String(Math.round(parseFloat(d.bw) || 0));
      el.propBc.value = d.bc || '#282929';
      refreshSwatchSel(el.swColor, d.color);
      refreshSwatchSel(el.swBg, d.bg);
    } finally { propGuard = false; }
  }
  function sendProp(prop, value) {
    postToDoc({ kind: 'set-prop', prop: prop, value: value });
  }
  function endProp() { postToDoc({ kind: 'set-prop-end' }); }
  function wireProps() {
    if (!el.props) { return; }
    renderSwatches(el.swColor, function (col) {
      sendProp('color', col); el.propColor.value = col; refreshSwatchSel(el.swColor, col);
    });
    renderSwatches(el.swBg, function (col) {
      sendProp('bg', col); el.propBg.value = col; refreshSwatchSel(el.swBg, col);
    });
    el.propOp.addEventListener('input', function () {
      if (propGuard) { return; }
      el.propOpv.textContent = el.propOp.value + '%';
      sendProp('opacity', String(parseInt(el.propOp.value, 10) / 100));
    });
    el.propOp.addEventListener('change', endProp);
    el.propColor.addEventListener('input', function () {
      if (!propGuard) { sendProp('color', el.propColor.value); refreshSwatchSel(el.swColor, el.propColor.value); }
    });
    el.propColor.addEventListener('change', endProp);
    $('ed-prop-color-x').addEventListener('click', function () {
      sendProp('color', ''); el.propColor.value = '#282929'; refreshSwatchSel(el.swColor, '');
    });
    el.propBg.addEventListener('input', function () {
      if (!propGuard) { sendProp('bg', el.propBg.value); refreshSwatchSel(el.swBg, el.propBg.value); }
    });
    el.propBg.addEventListener('change', endProp);
    $('ed-prop-bg-x').addEventListener('click', function () {
      sendProp('bg', ''); el.propBg.value = '#ffffff'; refreshSwatchSel(el.swBg, '');
    });
    el.propRadius.addEventListener('input', function () {
      if (!propGuard) { sendProp('radius', el.propRadius.value); }
    });
    el.propRadius.addEventListener('change', endProp);
    el.propBw.addEventListener('input', function () {
      if (!propGuard) { sendProp('bw', el.propBw.value); }
    });
    el.propBw.addEventListener('change', endProp);
    el.propBc.addEventListener('input', function () {
      if (!propGuard) { sendProp('bc', el.propBc.value); }
    });
    el.propBc.addEventListener('change', endProp);
  }

  /* ---------- panneau Calques ---------- */

  function renderLayers(layers) {
    if (!el.layers) { return; }
    var any = layers && layers.length;
    el.layers.hidden = !any;
    if (!any) { el.layersList.textContent = ''; return; }
    el.layersList.textContent = '';
    layers.forEach(function (L) {
      var row = document.createElement('div');
      row.className = 'ed-layer' + (L.selected ? ' on' : '');
      var eye = document.createElement('button');
      eye.type = 'button';
      eye.className = 'ed-layer-eye';
      eye.textContent = L.hidden ? '◌' : '◉';
      eye.title = L.hidden ? t('layer-show-t') : t('layer-hide-t');
      eye.addEventListener('click', function () { postToDoc({ kind: 'layer-toggle', i: L.i }); });
      var nm = document.createElement('span');
      nm.className = 'ed-layer-name' + (L.hidden ? ' off' : '');
      nm.textContent = L.name;
      nm.title = L.name + ' · ' + L.tag;
      nm.addEventListener('click', function () { postToDoc({ kind: 'layer-select', i: L.i }); });
      nm.addEventListener('dblclick', function () {
        var v = window.prompt(t('layer-rename-t'), L.name);
        if (v) { postToDoc({ kind: 'layer-rename', i: L.i, name: v }); }
      });
      var tag = document.createElement('span');
      tag.className = 'ed-layer-tag';
      tag.textContent = L.tag;
      var up = document.createElement('button');
      up.type = 'button'; up.className = 'ed-layer-z'; up.textContent = '↑';
      up.title = t('btn-front-t');
      up.addEventListener('click', function () { postToDoc({ kind: 'layer-order', i: L.i, front: true }); });
      var dn = document.createElement('button');
      dn.type = 'button'; dn.className = 'ed-layer-z'; dn.textContent = '↓';
      dn.title = t('btn-back-t');
      dn.addEventListener('click', function () { postToDoc({ kind: 'layer-order', i: L.i, front: false }); });
      row.appendChild(eye); row.appendChild(nm); row.appendChild(tag);
      row.appendChild(up); row.appendChild(dn);
      el.layersList.appendChild(row);
    });
  }

  /* ---------- dépôt d'images dans la bibliothèque (SVG, PNG, JPG…) ---------- */

  function acceptImageFile(file) {
    if (!file) { return false; }
    var n = String(file.name || '').toLowerCase();
    var isSvg = file.type === 'image/svg+xml' || /\.svg$/.test(n);
    var isImg = /^image\/(png|jpeg|jpg|gif|webp)$/.test(file.type) || /\.(png|jpe?g|gif|webp)$/.test(n);
    if (!isSvg && !isImg) { return false; }
    if (file.size > 1.5 * 1024 * 1024) { toast(t('img-too-big'), 'err'); return true; }
    var label = String(file.name || 'image').replace(/\.[a-z0-9]+$/i, '').trim() || 'image';
    if (isSvg) {
      file.text().then(function (tx) {
        var probe = document.createElement('div');
        probe.innerHTML = tx;
        var sv = probe.querySelector('svg');
        if (!sv) { toast(t('img-invalid'), 'err'); return; }
        state.elements.unshift({ id: Date.now(), label: label, html: sv.outerHTML });
        saveElements(); renderLib(); updateLibCount();
        toast(t('img-added'));
      });
    } else {
      var rd = new FileReader();
      rd.onload = function () {
        state.elements.unshift({ id: Date.now(), label: label,
          html: '<img src="' + rd.result + '" alt="' + label.replace(/"/g, '') + '" style="max-width:100%">' });
        saveElements(); renderLib(); updateLibCount();
        toast(t('img-added'));
      };
      rd.readAsDataURL(file);
    }
    return true;
  }

  /* ---------- arbre structurel (panneau droit) ---------- */

  var lastTreeNodes = [];
  function renderTree(nodes) {
    lastTreeNodes = nodes || [];
    var list = el.treeList;
    list.textContent = '';
    var visible = 0;
    lastTreeNodes.forEach(function (n, i) {
      var row = document.createElement('div');
      row.className = 'ed-tree-row' + (n.sel ? ' ed-tree-on' : '') +
        (n.locked ? ' ed-tree-lock' : '');
      row.style.paddingLeft = (8 + n.depth * 14) + 'px';
      /* filtre texte : la ligne est masquée, jamais retirée, ainsi les
         index envoyés au document restent valides */
      if (state.treeFilter) {
        var hay = (n.name + ' ' + (n.hint || '')).toLowerCase();
        if (hay.indexOf(state.treeFilter) === -1) { row.style.display = 'none'; }
        else { visible++; }
      } else { visible++; }
      var fo = document.createElement('button');
      fo.className = 'ed-tree-fold' + (n.kids ? '' : ' ed-tree-leaf');
      fo.type = 'button';
      fo.textContent = n.kids ? (n.open ? '\u25BE' : '\u25B8') : '\u00A0';
      if (n.kids) {
        fo.title = t('tree-fold-t');
        fo.addEventListener('click', function (ev) {
          ev.stopPropagation();
          postToDoc({ kind: 'toggle-fold', index: i });
        });
        fo.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
      }
      var gl = document.createElement('span');
      gl.className = 'ed-tree-badge' + (n.group ? '' : ' ed-hide');
      gl.textContent = 'G';
      gl.title = t('group-t');
      var lab = document.createElement('span');
      lab.className = 'ed-tree-name';
      lab.textContent = n.name;
      lab.title = t('tree-rename-t');
      var hint = document.createElement('span');
      hint.className = 'ed-tree-hint' + (n.hint ? '' : ' ed-hide');
      hint.textContent = n.hint || '';
      var lk = document.createElement('button');
      lk.className = 'ed-tree-lock';
      lk.textContent = n.locked ? '\uD83D\uDD12' : '\uD83D\uDD13';
      lk.title = t('lock-t');
      lk.addEventListener('click', function (ev) {
        ev.stopPropagation();
        postToDoc({ kind: 'toggle-lock', index: i });
      });
      var dl = document.createElement('button');
      dl.className = 'ed-tree-lock';
      dl.textContent = '\uD83D\uDDD1';
      dl.title = t('btn-del-t');
      dl.addEventListener('click', function (ev) {
        ev.stopPropagation();
        postToDoc({ kind: 'delete-node', index: i });
      });
      row.addEventListener('click', function () {
        postToDoc({ kind: 'select-node', index: i });
      });
      row.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        postToDoc({ kind: 'select-node', index: i });
        showTreeCtx(i, ev.clientX, ev.clientY);
      });
      row.addEventListener('dblclick', function (ev) {
        ev.preventDefault();
        startRename(i);
      });
      row.appendChild(fo); row.appendChild(gl); row.appendChild(lab);
      row.appendChild(hint); row.appendChild(lk); row.appendChild(dl);
      list.appendChild(row);
    });
    if (state.treeFilter && !visible) {
      var nm = document.createElement('p');
      nm.className = 'ed-muted';
      nm.textContent = t('tree-nomatch');
      list.appendChild(nm);
    }
    /* suivre la sélection : la ligne active reste visible */
    var on = list.querySelector('.ed-tree-on');
    if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest' }); } catch (e) { /* repli */ } }
  }

  /* menu contextuel du panneau Structure (clic droit sur une ligne) */
  var ctxEl = null;
  var ctxBtn = null;
  function closeTreeCtx() {
    if (ctxEl && ctxEl.isConnected) { ctxEl.remove(); }
    ctxEl = null;
    if (ctxBtn) { ctxBtn.setAttribute('aria-expanded', 'false'); ctxBtn = null; }
  }
  /* menu ancré sous un bouton de la barre (Exporter, Affichage, Plus) :
     même mécanisme que le menu contextuel du panneau Structure */
  function showBtnMenu(btn, items) {
    closeTreeCtx();
    var m = document.createElement('div');
    m.id = 'ed-ctxmenu';
    m.setAttribute('role', 'menu');
    items.forEach(function (it) {
      var b = document.createElement('div');
      b.className = 'ed-ctx-item' + (it.danger ? ' ed-ctx-danger' : '');
      b.setAttribute('role', 'menuitem');
      if (it.checked !== undefined) {
        b.setAttribute('aria-checked', it.checked ? 'true' : 'false');
      }
      b.title = it.title || '';
      var chk = document.createElement('span');
      chk.className = 'ed-ctx-check';
      chk.textContent = it.checked ? '\u2713' : '';
      b.appendChild(chk);
      b.appendChild(document.createTextNode(it.label));
      b.addEventListener('click', function () { closeTreeCtx(); it.fn(); });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var r = btn.getBoundingClientRect(), mr = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - mr.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - mr.height - 8)) + 'px';
    ctxBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    ctxEl = m;
  }
  function showTreeCtx(index, x, y) {
    closeTreeCtx();
    var n = lastTreeNodes[index];
    if (!n) { return; }
    var m = document.createElement('div');
    m.id = 'ed-ctxmenu';
    var items = [
      { label: t('ctx-rename'), fn: function () { startRename(index); } },
      { label: t('ctx-reset'), fn: function () { postToDoc({ kind: 'reset-node', index: index }); } },
      { label: n.locked ? t('ctx-unlock') : t('ctx-lock'),
        fn: function () { postToDoc({ kind: 'toggle-lock', index: index }); } },
      { label: t('ctx-del'), fn: function () { postToDoc({ kind: 'delete-node', index: index }); }, danger: true }
    ];
    items.forEach(function (it) {
      var b = document.createElement('div');
      b.className = 'ed-ctx-item' + (it.danger ? ' ed-ctx-danger' : '');
      b.textContent = it.label;
      b.addEventListener('click', function () { closeTreeCtx(); it.fn(); });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    /* rester dans la fenêtre */
    var r = m.getBoundingClientRect();
    m.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
    m.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
    ctxEl = m;
  }

  /* renommage inline d'une ligne de l'arbre (double-clic ou menu contextuel) */
  function startRename(index) {
    var row = el.treeList.children[index];
    var node = lastTreeNodes[index];
    if (!row || !node) { return; }
    var span = row.querySelector('.ed-tree-name');
    if (!span) { return; }
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'ed-tree-edit';
    input.value = node.custom ? node.name : '';
    input.placeholder = node.custom ? '' : node.name;
    input.maxLength = 60;
    span.replaceWith(input);
    input.focus();
    if (input.select) { input.select(); }
    var done = false;
    function commit() {
      if (done) { return; }
      done = true;
      var v = (input.value || '').trim();
      postToDoc({ kind: 'rename-node', index: index, name: v });
      postToDoc({ kind: 'tree-request' });   /* rafraîchit même si le nom ne change pas */
    }
    function cancel() {
      if (done) { return; }
      done = true;
      postToDoc({ kind: 'tree-request' });   /* re-render sans renommer */
    }
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
      else if (ev.key === 'Escape') { ev.preventDefault(); cancel(); }
      ev.stopPropagation();
    });
    input.addEventListener('blur', commit);
  }

  /* ---------- brouillon local (reprise après fermeture) ---------- */

  /* sauvegarde automatique du document en cours d'édition : jamais envoyée,
     juste posée dans le localStorage pour rouvrir l'écran d'accueil.
     Effacée dès l'export (le fichier est sorti) ou sur demande explicite. */
  var autoSaveTimer = 0;
  function autoSaveClear() {
    try { localStorage.removeItem('ed-autosave'); } catch (e) { /* silencieux */ }
  }
  function autoSaveNow() {
    autoSaveTimer = 0;
    var ld = frameLD();
    if (!ld || !state.renderedHtml || !state.hist) { return; }
    var out = ld.serialize();
    if (!out) { return; }
    state.hist.body = out;       /* corps de travail \u00E0 jour, sans version */
      state.hist.meta.palette = state.palette && state.palette.length ? state.palette.slice() : null;
    try {
      store('ed-autosave', JSON.stringify({
        v: 2, x: CanvasXML.serialize(state.hist), t: Date.now()
      }));
    } catch (e) { /* silencieux */ }
  }
  function autoSaveSoon() {
    if (autoSaveTimer) { clearTimeout(autoSaveTimer); }
    autoSaveTimer = setTimeout(autoSaveNow, 1200);
  }
  function readAutosave() {
    var raw = readStore('ed-autosave');
    if (!raw) { return null; }
    try {
      var o = JSON.parse(raw);
      if (o && o.v === 2 && typeof o.x === 'string' && CanvasXML.looksLikeCanvasXml(o.x)) {
        return o;
      }
      if (o && looksLikeHtml(o.h)) { return o; }   /* brouillon v1 (html seul) */
      autoSaveClear();
    } catch (e) { /* silencieux */ }
    return null;
  }
  function autosaveName(xml) {
    var m = /<name><!\[CDATA\[([\s\S]*?)\]\]>/.exec(xml || '');
    return m ? m[1] : '';
  }
  function updateResumeBar() {
    var o = readAutosave();
    el.resumeWrap.hidden = !o;
    if (!o) { return; }
    var d = '';
    try {
      d = new Date(o.t || Date.now())
        .toLocaleString(state.lang === 'en' ? 'en-US' : 'fr-FR');
    } catch (e) { /* formatage indisponible */ }
    var nm = o.v === 2 ? autosaveName(o.x) : o.n;
    el.btnResume.textContent = t('resume') + ' \u00AB ' + (nm || t('untitled')) + ' \u00BB';
    el.btnResume.title = t('resume-t') + d;
  }

  /* ---------- historique : versions et branches ---------- */

  function dirtyNow() {
    var ld = frameLD();
    return !!(state.dirty || (ld && ld.isDirty()));
  }
  function openHist() {
    if (!state.renderedHtml || !state.hist) { return; }
    state.histView = state.hist.current;
    el.hist.hidden = false;
    renderHist();
  }
  function closeHist() {
    el.hist.hidden = true;
    el.cmp.hidden = true;
    el.histCard.classList.remove('ed-comparing');
    el.hist.classList.remove('ed-full');
    state.cmpMode = false;
    state.cmpA = null;
  }
  function renderHist() {
    var m = state.hist;
    var vs = el.histVersions;
    vs.textContent = '';
    vs.classList.toggle('ed-picking', !!state.cmpMode);
    var all = (m.commits || []).slice().sort(function (a, b2) {
      return String(a.time || '') === String(b2.time || '') ? 0 : (String(a.time || '') < String(b2.time || '') ? -1 : 1);
    });
    if (!all.length) {
      var p = document.createElement('p');
      p.className = 'ed-muted';
      p.textContent = t('hist-none');
      vs.appendChild(p);
      return;
    }
    if (all[0] && all[0].parent) {
      var tr0 = document.createElement('div');
      tr0.className = 'ed-hist-trunc';
      tr0.textContent = t('hist-trunc');
      vs.appendChild(tr0);
    }
    var wrap = document.createElement('div');
    wrap.className = 'ed-hist-graph';
    vs.appendChild(wrap);
    /* cartes flottantes : construites et mesurees avant le dessin,
       le pas vertical s'adapte a la hauteur reelle des cartes */
    var cards = {};
    all.forEach(function (c) {
      var card = document.createElement('div');
      card.className = 'ed-node-card' + (c.id === state.cmpA ? ' ed-picked' : '');
      var note = document.createElement('div');
      note.className = 'ed-hist-note';
      note.textContent = c.note || c.id;
      var sub = document.createElement('div');
      sub.className = 'ed-hist-sub';
      var when = '';
      try { when = new Date(c.time).toLocaleString(state.lang === 'en' ? 'en-US' : 'fr-FR'); } catch (e) { /* repli */ }
      sub.textContent = 'v' + CanvasXML.commitNum(c) + ' \u00B7 ' + when + ' \u00B7 ' + c.by;
      var acts = document.createElement('div');
      acts.className = 'ed-hist-acts';
      var bR = document.createElement('button');
      bR.type = 'button'; bR.className = 'ed-btn'; bR.textContent = t('act-restore');
      bR.addEventListener('click', function (ev) { ev.stopPropagation(); restoreCommit(c.id, true); });
      var bF = document.createElement('button');
      bF.type = 'button'; bF.className = 'ed-btn'; bF.textContent = t('act-fork');
      bF.addEventListener('click', function (ev) { ev.stopPropagation(); forkCommit(c.id); });
      acts.appendChild(bR); acts.appendChild(bF);
      card.appendChild(note); card.appendChild(sub); card.appendChild(acts);
      card.addEventListener('click', function () { pickCommit(c, card); });
      wrap.appendChild(card);
      cards[c.id] = card;
    });
    var maxCardH = 0;
    all.forEach(function (c) { maxCardH = Math.max(maxCardH, cards[c.id].offsetHeight); });
    var ROWH = Math.max(96, maxCardH + 18), TRUNKW = 370, PADX = 60, R = 17, TOPPAD = 46;
    /* troncs : une colonne par branche ; chaque branche possede les commits
       de sa tete jusqu'au premier commit deja pris par un tronc precedent
       (le point de fourche) ; une branche sans commit propre reste un
       tronc vide, accroche au tronc d'origine par une fleche */
    var byId = {};
    all.forEach(function (c) { byId[c.id] = c; });
    var owner = {};
    var trunks = [];
    (m.branches || []).forEach(function (b) {
      var chain = [];
      var cur = b.head;
      while (cur && byId[cur] && !owner[cur]) {
        chain.push(byId[cur]);
        cur = byId[cur].parent;
      }
      chain.reverse();
      var fk = chain.length ? chain[0].parent : (b.head && byId[b.head] ? b.head : null);
      var known = !!(fk && owner[fk]);
      var fr = known ? owner[fk].row : 0;
      var tk = { name: b.name, cur: b.name === m.current, items: chain, forkFrom: known ? fk : null, row0: fr };
      chain.forEach(function (c, j) { owner[c.id] = { trunk: trunks.length, row: fr + j }; });
      trunks.push(tk);
    });
    if (!trunks.length) {
      trunks.push({ name: m.current, cur: true, items: all, forkFrom: null, row0: 0 });
      all.forEach(function (c, j) { owner[c.id] = { trunk: 0, row: j }; });
    }
    var curHead = '';
    (m.branches || []).forEach(function (b) { if (b.name === m.current && b.head) { curHead = b.head; } });
    var maxRow = 0;
    trunks.forEach(function (tk) {
      maxRow = Math.max(maxRow, tk.row0 + Math.max(0, tk.items.length - 1));
    });
    var xOf = function (k) { return PADX + k * TRUNKW; };
    var yOf = function (row) { return row * ROWH + ROWH / 2 + TOPPAD; };
    var graphW = PADX + trunks.length * TRUNKW + 320;
    var totalH = (maxRow + 1) * ROWH + TOPPAD + 28;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ed-hist-svg');
    svg.setAttribute('width', graphW);
    svg.setAttribute('height', totalH);
    svg.setAttribute('aria-hidden', 'true');
    /* rails verticaux (une timeline par tronc) et fleches de fourche
       qui sautent par-dessus la carte du commit fourche */
    trunks.forEach(function (tk, k) {
      var x = xOf(k);
      var yTop = yOf(tk.row0) - 22;
      var yBot = yOf(tk.row0 + Math.max(0, tk.items.length - 1)) + 26;
      var rail = document.createElementNS(NS, 'path');
      rail.setAttribute('d', 'M ' + x + ' ' + yTop + ' L ' + x + ' ' + yBot);
      rail.setAttribute('class', 'ed-g-line');
      svg.appendChild(rail);
      var ch = document.createElementNS(NS, 'path');
      ch.setAttribute('d', 'M ' + (x - 4) + ' ' + (yBot + 5) + ' L ' + x + ' ' + (yBot + 12) + ' L ' + (x + 4) + ' ' + (yBot + 5));
      ch.setAttribute('class', 'ed-g-line');
      svg.appendChild(ch);
      if (tk.forkFrom) {
        var fo = owner[tk.forkFrom];
        if (fo) {
          /* ligne laterale : elle part du milieu du bord droit de la carte
             fourche et file horizontalement jusqu'au tronc vide, pose a la
             meme rangee que le commit fourche : aucune descente le long
             du tronc d'origine */
          var xP = xOf(fo.trunk) + R + 16 + (cards[tk.forkFrom].offsetWidth || 0);
          var yP = yOf(fo.row);
          var xT = x - 12, yT = yOf(tk.row0);
          var fp = document.createElementNS(NS, 'path');
          if (Math.abs(yT - yP) < 2) {
            fp.setAttribute('d', 'M ' + xP + ' ' + yP + ' L ' + xT + ' ' + yP);
          } else {
            var xm = Math.round((xP + xT) / 2);
            fp.setAttribute('d', 'M ' + xP + ' ' + yP + ' L ' + xm + ' ' + yP + ' L ' + xm + ' ' + yT + ' L ' + xT + ' ' + yT);
          }
          fp.setAttribute('class', 'ed-g-fork');
          svg.appendChild(fp);
          var hd = document.createElementNS(NS, 'path');
          hd.setAttribute('d', 'M ' + (xT + 10) + ' ' + yT + ' L ' + (xT - 2) + ' ' + (yT - 4.5) + ' L ' + (xT - 2) + ' ' + (yT + 4.5) + ' Z');
          hd.setAttribute('class', 'ed-g-forkhead');
          svg.appendChild(hd);
        }
      }
    });
    /* noeuds et numeros : la tete de la branche courante est remplie */
    trunks.forEach(function (tk, k) {
      tk.items.forEach(function (c, j) {
        var row = tk.row0 + j;
        var x = xOf(k), y = yOf(row);
        var on = c.id === curHead;
        var circle = document.createElementNS(NS, 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', R);
        circle.setAttribute('class', 'ed-g-node' + (on ? ' ed-on' : ''));
        svg.appendChild(circle);
        var num = document.createElementNS(NS, 'text');
        num.setAttribute('x', x);
        num.setAttribute('y', y + 5);
        num.setAttribute('class', 'ed-g-num' + (on ? ' ed-on' : ''));
        num.textContent = String(CanvasXML.commitNum(c));
        svg.appendChild(num);
      });
    });
    /* fleches de fusion : du bord droit de la carte source au bord
       gauche de la carte fusion, en pointilles */
    trunks.forEach(function (tk, k) {
      tk.items.forEach(function (c, j) {
        if (!c.merge || !owner[c.merge] || !owner[c.id] || !cards[c.merge]) { return; }
        var o = owner[c.merge], d2 = owner[c.id];
        var x1 = xOf(o.trunk) + R + 16 + (cards[c.merge].offsetWidth || 0);
        var y1 = yOf(o.row);
        var x2 = xOf(d2.trunk) + R + 16 - 10;
        var y2 = yOf(d2.row);
        var mg = document.createElementNS(NS, 'path');
        if (Math.abs(y2 - y1) < 2) {
          mg.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y1);
        } else {
          var xm = Math.round((x1 + x2) / 2);
          mg.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' L ' + xm + ' ' + y1 + ' L ' + xm + ' ' + y2 + ' L ' + x2 + ' ' + y2);
        }
        mg.setAttribute('class', 'ed-g-merge');
        svg.appendChild(mg);
        var dir = (x2 >= x1) ? 1 : -1;
        var mh = document.createElementNS(NS, 'path');
        mh.setAttribute('d', 'M ' + (x2 - dir * 10) + ' ' + y2 + ' L ' + (x2 + dir * 2) + ' ' + (y2 - 4.5) + ' L ' + (x2 + dir * 2) + ' ' + (y2 + 4.5) + ' Z');
        mh.setAttribute('class', 'ed-g-mergehead');
        svg.appendChild(mh);
      });
    });
    wrap.insertBefore(svg, wrap.firstChild);
    /* etiquettes de troncs : un clic bascule la branche courante */
    trunks.forEach(function (tk, k) {
      var tag = document.createElement('button');
      tag.type = 'button';
      tag.className = 'ed-trunk-tag' + (tk.cur ? ' ed-on' : '');
      tag.textContent = tk.name;
      tag.title = tk.cur ? tk.name : t('act-switch') + ' \u00AB ' + tk.name + ' \u00BB';
      tag.style.left = xOf(k) + 'px';
      tag.style.top = (yOf(tk.row0) - 52) + 'px';
      tag.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (!tk.cur) { switchBranch(tk.name, true); }
      });
      wrap.appendChild(tag);
    });
    /* un tronc de plus : le bouton d'accroche, a cote des troncs existants,
       aligne sur la tete de la branche courante */
    var curTk = trunks.filter(function (tk) { return tk.cur; })[0] || trunks[0];
    var plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'ed-trunk-plus';
    plus.textContent = '+';
    plus.title = t('hist-branch');
    plus.style.left = (PADX + trunks.length * TRUNKW) + 'px';
    plus.style.top = yOf(curTk.row0 + Math.max(0, curTk.items.length - 1)) + 'px';
    plus.addEventListener('click', function (ev) { ev.stopPropagation(); forkCommit(null); });
    wrap.appendChild(plus);
    /* accrochage des cartes mesurees aux noeuds de leur tronc */
    all.forEach(function (c) {
      var o = owner[c.id];
      cards[c.id].style.left = (xOf(o.trunk) + R + 16) + 'px';
      cards[c.id].style.top = yOf(o.row) + 'px';
    });
    wrap.style.width = graphW + 'px';
    wrap.style.height = totalH + 'px';
    /* la vue suit la tete courante */
    if (curHead && owner[curHead]) {
      var o2 = owner[curHead];
      vs.scrollTop = Math.max(0, o2.row * ROWH - vs.clientHeight / 2 + ROWH / 2);
      vs.scrollLeft = Math.max(0, xOf(o2.trunk) - 40);
    }
  }

  /* ---------- comparaison de deux versions ---------- */

  function pickCommit(c, card) {
    if (!state.cmpMode) { return; }
    if (vsDragged()) { return; }
    if (!state.cmpA) {
      state.cmpA = c.id;
      card.classList.add('ed-picked');
      return;
    }
    if (state.cmpA === c.id) {
      state.cmpA = null;
      card.classList.remove('ed-picked');
      return;
    }
    buildCompare(state.cmpA, c.id);
  }

  function vsDragged() {
    var vs = el.histVersions;
    return !!(vs && vs.__panned);
  }

  function buildCompare(aId, bId) {
    var ca = null, cb = null;
    (state.hist.commits || []).forEach(function (x) {
      if (x.id === aId) { ca = x; }
      if (x.id === bId) { cb = x; }
    });
    if (!ca || !cb) { return; }
    var ta = String(ca.time || ''), tb = String(cb.time || '');
    if (ta > tb) { var tmp = ca; ca = cb; cb = tmp; }
    el.cmpA.textContent = 'v' + CanvasXML.commitNum(ca) + ' \u00B7 ' + (ca.note || ca.id);
    el.cmpB.textContent = 'v' + CanvasXML.commitNum(cb) + ' \u00B7 ' + (cb.note || cb.id);
    if (state.cmpMode === 'merge') {
      state.fusionBase = ca.id; state.fusionSrc = cb.id; state.fusionChecks = {};
    }
    var pA = pagesOf(ca.body), pB = pagesOf(cb.body);
    el.cmpViews.textContent = '';
    el.cmpSummary.textContent = '';
    el.cmp.hidden = false;
    el.cmpMerge.hidden = (state.cmpMode !== 'merge');
    el.histCard.classList.add('ed-comparing');
    el.hist.classList.add('ed-full');
    var paneW = Math.max(260, Math.floor(((el.cmpViews.clientWidth || 940) - 30) / 2));
    var changed = 0, same = [], pairs = [];
    var n = Math.max(pA.list.length, pB.list.length);
    for (var i = 0; i < n; i++) {
      var ea = pA.list[i] || null, eb = pB.list[i] || null;
      if (ea && eb && ea.outerHTML === eb.outerHTML) { same.push(i + 1); continue; }
      changed++;
      pairs.push({ i: i, ea: ea, eb: eb });
    }
    var sumParts = [];
    if (!pairs.length) {
      sumParts.push(t('cmp-none'));
    } else {
      sumParts.push(String(changed) + ' ' + t(changed > 1 ? 'cmp-modif' : 'cmp-modif1') + ' ' + String(n));
      if (same.length) {
        var nums = same.slice(0, 24).join(', ');
        if (same.length > 24) { nums += ', \u2026'; }
        sumParts.push(t('cmp-same') + ' : ' + nums);
      }
    }
    el.cmpSummary.textContent = sumParts.join(' \u00B7 ');
    if (state.cmpMode === 'merge') { fillMergeBranches(); }
    var fixes = [];
    pairs.forEach(function (pr) {
      var marks = diffMarks(pA, pB, pr);
      var card = document.createElement('div');
      card.className = 'ed-cmp-pair';
      var head = document.createElement('div');
      head.className = 'ed-cmp-pt';
      head.textContent = t('cmp-page') + ' ' + (pr.i + 1) +
        (pr.ea ? '' : ' \u00B7 ' + t('cmp-add')) +
        (pr.eb ? '' : ' \u00B7 ' + t('cmp-del'));
      if (state.cmpMode === 'merge') {
        state.fusionChecks[pr.i] = true;
        var cbx = document.createElement('input');
        cbx.type = 'checkbox';
        cbx.checked = true;
        cbx.addEventListener('change', function () { state.fusionChecks[pr.i] = cbx.checked; });
        var lb = document.createElement('label');
        lb.appendChild(cbx);
        lb.appendChild(document.createTextNode(' ' + t(pr.ea && pr.eb ? 'merge-take' : (pr.eb ? 'merge-add' : 'merge-del'))));
        head.classList.add('ed-merge-head');
        head.appendChild(lb);
      }
      card.appendChild(head);
      var panes = document.createElement('div');
      panes.className = 'ed-cmp-panes';
      var pnA = null, pnB = null;
      if (pr.ea) {
        pnA = makePane(t('cmp-before'), 'del', pA, pr.ea, paneW, marks.dels);
        panes.appendChild(pnA);
      } else {
        panes.appendChild(emptyPane(t('cmp-absent')));
      }
      if (pr.eb) {
        pnB = makePane(t('cmp-after'), 'ins', pB, pr.eb, paneW, marks.ins);
        panes.appendChild(pnB);
      } else {
        panes.appendChild(emptyPane(t('cmp-absent')));
      }
      card.appendChild(panes);
      el.cmpViews.appendChild(card);
      if (pnA && pnA.__cmpFix) { fixes.push(pnA.__cmpFix); }
      if (pnB && pnB.__cmpFix) { fixes.push(pnB.__cmpFix); }
    });
    /* la largeur des panneaux n'est fiable qu'une fois la modale affichee :
       on reajuste le zoom des iframes au prochain frame */
    requestAnimationFrame(function () {
      var w2 = Math.max(260, Math.floor(((el.cmpViews.clientWidth || 940) - 30) / 2));
      if (Math.abs(w2 - paneW) > 2) {
        fixes.forEach(function (fx) { fx(w2); });
      }
    });
    el.cmpViews.scrollTop = 0;
  }
  function exitCompare() {
    el.cmp.hidden = true;
    el.cmpMerge.hidden = true;
    state.fusionChecks = {}; state.fusionBase = ''; state.fusionSrc = '';
    el.histCard.classList.remove('ed-comparing');
    el.hist.classList.remove('ed-full');
    state.cmpMode = false;
    state.cmpA = null;
    renderHist();
  }

  /* ---------- fusion : reprise selective de pages vers une branche ---------- */

  /* menu des branches cibles : branches existantes + creation */
  function fillMergeBranches() {
    var sel = el.mergeBranch;
    sel.textContent = '';
    (state.hist.branches || []).forEach(function (b) {
      var o = document.createElement('option');
      o.value = b.name;
      o.textContent = b.name;
      sel.appendChild(o);
    });
    var on = document.createElement('option');
    on.value = '__new__';
    on.textContent = t('merge-new');
    sel.appendChild(on);
    sel.value = state.hist.current;
    el.mergeNew.hidden = true;
    el.mergeNew.value = '';
  }

  function hasBranch(m, nm) {
    var r = null;
    (m.branches || []).forEach(function (b) { if (b.name === nm) { r = b; } });
    return r;
  }

  /* corps fusionne : le document de base, avec les pages cochees
     remplacees, ajoutees ou retirees depuis le document source */
  function mergedBody(baseBody, srcBody) {
    var pA = pagesOf(baseBody), pB = pagesOf(srcBody);
    if (!pA.list.length || !pB.list.length) { return null; }
    if (pA.list[0] === pA.doc.body || pB.list[0] === pB.doc.body) { return null; }
    var doc = pA.doc;
    var n = Math.max(pA.list.length, pB.list.length);
    var seq = [];
    for (var i = 0; i < n; i++) {
      var ea = pA.list[i] || null, eb = pB.list[i] || null;
      var same = !!(ea && eb && ea.outerHTML === eb.outerHTML);
      var take = !!state.fusionChecks[i];
      if (ea && (same || !take)) { ea.__keep = 1; seq.push(ea); continue; }
      if (eb && take) { seq.push(doc.importNode(eb, true)); }
    }
    var first = pA.list[0];
    var parent = first.parentNode;
    if (!parent) { return null; }
    seq.forEach(function (nd) { parent.insertBefore(nd, first); });
    pA.list.forEach(function (old) {
      if (old.parentNode && !old.__keep) { old.parentNode.removeChild(old); }
    });
    return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
  }

  /* applique la fusion : le corps resultat est commite sur la branche cible */
  function applyMerge() {
    var m = state.hist;
    if (!m || !state.fusionBase || !state.fusionSrc) { return; }
    var ca = null, cb = null;
    (m.commits || []).forEach(function (x) {
      if (x.id === state.fusionBase) { ca = x; }
      if (x.id === state.fusionSrc) { cb = x; }
    });
    if (!ca || !cb) { toast(t('merge-err'), 'err'); return; }
    var nTake = 0;
    Object.keys(state.fusionChecks).forEach(function (k) {
      if (state.fusionChecks[k]) { nTake++; }
    });
    if (!nTake) { toast(t('merge-err'), 'err'); return; }
    var body = mergedBody(ca.body, cb.body);
    if (!body) { toast(t('merge-err'), 'err'); return; }
    var target = el.mergeBranch.value;
    var nm = target;
    if (target === '__new__') {
      nm = String(el.mergeNew.value || '').trim().toLowerCase().replace(/\s+/g, '-');
      if (!nm || !/^[\w\-]{1,40}$/.test(nm) || hasBranch(m, nm)) { toast(t('branch-invalid'), 'err'); return; }
      m.branches.push({ name: nm, head: '' });
    } else if (!hasBranch(m, nm)) {
      toast(t('merge-err'), 'err'); return;
    }
    var note = 'Fusion : ' + nTake + ' page(s) de v' + CanvasXML.commitNum(cb) +
      ' vers ' + nm + ' (base v' + CanvasXML.commitNum(ca) + ')';
    var c = CanvasXML.commitOn(m, nm, body, note, authorName(), undefined, cb.id);
    if (!c) { toast(t('merge-err'), 'err'); return; }
    if (nm === m.current) {
      m.body = body;
      state.fileHtml = body;
      state.savedHtml = body;
      state.dirty = false;
      el.saveDot.hidden = true;
      renderDoc(body);
    }
    refreshBranchSel();
    exitCompare();
    toast(t('merge-done') + ' « ' + nm + ' »');
  }


  /* ---------- comparaison par pages : decoupe, surlignage, rendu ---------- */

  /* decoupe un corps html en pages, avec les styles communs du document */
  function pagesOf(body) {
    var doc = new DOMParser().parseFromString(String(body || ''), 'text/html');
    var nodes = doc.querySelectorAll('.page, .slide, .sheet');
    var css = '';
    Array.prototype.forEach.call(doc.querySelectorAll('style'), function (s) { css += s.outerHTML; });
    var bAttrs = '';
    if (doc.body) {
      if (doc.body.getAttribute('class')) { bAttrs += ' class="' + doc.body.getAttribute('class').replace(/"/g, '&quot;') + '"'; }
      if (doc.body.getAttribute('style')) { bAttrs += ' style="' + doc.body.getAttribute('style').replace(/"/g, '&quot;') + '"'; }
    }
    var list = [];
    if (nodes.length) { Array.prototype.forEach.call(nodes, function (nd) { list.push(nd); }); }
    else if (doc.body) { list.push(doc.body); }
    return { doc: doc, list: list, css: css, bAttrs: bAttrs };
  }

  /* taille estimee d'une page (mm CSS convertis en px a 96 dpi) */
  function pageSizeOf(nd) {
    var cls = ' ' + String(nd.className || '') + ' ';
    var w = 794, h = 1123;
    if (/ paysage | landscape | wide /.test(cls)) { w = 1123; h = 794; }
    var st = nd.getAttribute('style') || '';
    var mw = /(?:^|;)\s*width\s*:\s*([\d.]+)(mm|px)/i.exec(st);
    if (mw) { w = mw[2].toLowerCase() === 'mm' ? Math.round(parseFloat(mw[1]) * 96 / 25.4) : Math.round(parseFloat(mw[1])); }
    var mh = /(?:^|;)\s*height\s*:\s*([\d.]+)(mm|px)/i.exec(st);
    if (mh) { h = mh[2].toLowerCase() === 'mm' ? Math.round(parseFloat(mh[1]) * 96 / 25.4) : Math.round(parseFloat(mh[1])); }
    return { w: w, h: h };
  }

  function zoomOf(nd, paneW) {
    var p = pageSizeOf(nd);
    var z = (paneW - 12) / p.w;
    return Math.min(1, Math.max(0.22, Math.round(z * 1000) / 1000));
  }

  /* document mono-page rendable : styles du document + page seule, zoom ecran */
  function pageSrc(p, nd, zoom) {
    var hl = '<style>mark.ed-hl{border-radius:3px;padding:0 1px;color:inherit}' +
      'mark.ed-hl-del{background:rgba(214,69,56,.30)}mark.ed-hl-ins{background:rgba(38,158,82,.42)}</style>';
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<style>html{zoom:' + zoom + '}body{margin:0;padding:7px}</style>' + hl + '</head>' +
      '<body' + p.bAttrs + '>' + p.css + nd.outerHTML + '</body></html>';
  }

  /* mots visibles d'un sous-arbre, text node par text node, dans l'ordre du document */
  function walkWords(node, fn) {
    var kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 3) {
        var ws = (k.nodeValue || '').replace(/\s+/g, ' ');
        var parts = ws.split(' ');
        var arr = [];
        for (var j = 0; j < parts.length; j++) { if (parts[j]) { arr.push(parts[j]); } }
        if (arr.length) { fn(k, arr); }
      } else if (k.nodeType === 1 && k.tagName !== 'SCRIPT' && k.tagName !== 'STYLE' && k.tagName !== 'MARK') {
        walkWords(k, fn);
      }
    }
  }

  function docWords(rootEl) {
    var out = [];
    walkWords(rootEl, function (node, arr) { out = out.concat(arr); });
    return out;
  }

  /* indices des mots supprimes (cote avant) et ajoutes (cote apres) :
     le diff travaille en caracteres sur les mots jointifs, on convertit */
  function diffMarks(pA, pB, pr) {
    var dels = {}, ins = {};
    if (pr.ea && pr.eb) {
      var wa = docWords(pr.ea), wb = docWords(pr.eb);
      var A = wa.join('\n'), B = wb.join('\n');
      var ops = CanvasXML.diff(A, B);
      if (ops) {
        var offsA = [], offsB = [], p = 0, q = 0, i;
        for (i = 0; i < wa.length; i++) { offsA[i] = p; p += wa[i].length + 1; }
        for (i = 0; i < wb.length; i++) { offsB[i] = q; q += wb[i].length + 1; }
        var ca = 0, cb = 0, pa = 0, pb = 0;
        ops.forEach(function (op) {
          if (op.k === 'copy') {
            while (pa < wa.length && offsA[pa] < ca + op.n) { pa++; }
            while (pb < wb.length && offsB[pb] < cb + op.n) { pb++; }
            ca += op.n; cb += op.n;
          } else if (op.k === 'del') {
            while (pa < wa.length && offsA[pa] < ca + op.n) {
              if (offsA[pa] >= ca) { dels[pa] = 1; }
              pa++;
            }
            ca += op.n;
          } else {
            var insWords = String(op.t || '').split('\n').filter(function (w) { return w.length; });
            for (var u = 0; u < insWords.length; u++) { ins[pb + u] = 1; }
            pb += insWords.length;
            cb += String(op.t || '').length;
          }
        });
      }
    }
    return { dels: dels, ins: ins };
  }

  /* surligne dans l'iframe rendue les mots dont l'indice est dans marks */
  function hlWords(frame, marks, side) {
    var d = frame.contentDocument;
    if (!d || !d.body) { return; }
    var idx = 0;
    walkWords(d.body, function (node, arr) {
      var hit = false;
      for (var j = 0; j < arr.length; j++) { if (marks[idx + j]) { hit = true; break; } }
      if (!hit) { idx += arr.length; return; }
      var frag = d.createDocumentFragment();
      for (var k = 0; k < arr.length; k++) {
        if (marks[idx]) {
          var m = d.createElement('mark');
          m.className = 'ed-hl ed-hl-' + side;
          m.textContent = arr[k];
          frag.appendChild(m);
        } else {
          frag.appendChild(d.createTextNode(arr[k]));
        }
        idx++;
        if (k < arr.length - 1) { frag.appendChild(d.createTextNode(' ')); }
      }
      if (node.parentNode) { node.parentNode.replaceChild(frag, node); }
    });
  }

  function makePane(caption, side, p, nd, paneW, marks) {
    var pane = document.createElement('div');
    pane.className = 'ed-cmp-pane';
    var cap = document.createElement('div');
    cap.className = 'ed-cmp-cap';
    cap.textContent = caption;
    pane.appendChild(cap);
    var fr = document.createElement('iframe');
    fr.className = 'ed-cmp-frame';
    fr.setAttribute('title', caption);
    fr.addEventListener('load', function () { hlWords(fr, marks, side); });
    var apply = function (w) {
      var z = zoomOf(nd, w);
      fr.style.height = (Math.round(pageSizeOf(nd).h * z) + 16) + 'px';
      fr.setAttribute('srcdoc', pageSrc(p, nd, z));
    };
    apply(paneW);
    pane.appendChild(fr);
    pane.__cmpFix = apply;
    return pane;
  }

  function emptyPane(label) {
    var pane = document.createElement('div');
    pane.className = 'ed-cmp-pane';
    var box = document.createElement('div');
    box.className = 'ed-cmp-empty';
    box.textContent = label;
    pane.appendChild(box);
    return pane;
  }

  /* deplacement libre du plan : glisser pour naviguer dans toutes les
     directions, molette pour le defilement vertical */
  function attachPlanPan(node) {
    var px = 0, py = 0, on = false, cap = false;
    node.__panned = false;
    node.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button')) { return; }
      on = true; node.__panned = false; cap = false;
      px = e.clientX; py = e.clientY;
    });
    node.addEventListener('pointermove', function (e) {
      if (!on) { return; }
      var dx = px - e.clientX, dy = py - e.clientY;
      /* la capture ne demarre qu'avec le vrai glissement : un simple clic
         sur une carte doit rester un clic sur la carte */
      if (!cap && Math.abs(dx) + Math.abs(dy) > 2) {
        cap = true; node.__panned = true;
        node.classList.add('ed-panning');
        try { node.setPointerCapture(e.pointerId); } catch (err) { /* repli */ }
      }
      node.scrollLeft += dx;
      node.scrollTop += dy;
      px = e.clientX; py = e.clientY;
    });
    var end = function () { on = false; cap = false; node.classList.remove('ed-panning'); };
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
  }

  /* restaurer une version : le corps redevient celui de la version choisie,
     la branche courante ne change pas (l'enregistrement suivant engage la
     fusion manuelle dans la branche courante) */
  function restoreCommit(id, ask) {
    var c = null;
    state.hist.commits.forEach(function (x) { if (x.id === id) { c = x; } });
    if (!c) { return false; }
    if (ask && dirtyNow() && !confirmDialog(t('confirm-restore'))) { return false; }
    renderDoc(c.body);
    state.savedHtml = c.body;
    state.dirty = false;
    el.saveDot.hidden = true;
    if (!el.hist.hidden) { renderHist(); }
    toast(t('restored'));
    return true;
  }
  /* menu de branches de la barre principale : bascule rapide */
  function refreshBranchSel() {
    var m = state.hist;
    var sel = el.branchSel;
    if (!sel || !m || !m.branches) { return; }
    sel.textContent = '';
    (m.branches || []).forEach(function (b) {
      var o = document.createElement('option');
      o.value = b.name;
      o.textContent = b.name;
      sel.appendChild(o);
    });
    sel.value = m.current;
    sel.hidden = (m.branches || []).length < 2;
  }
  function switchBranch(name, ask) {
    var m = state.hist;
    if (!name || name === m.current) { return false; }
    if (ask && dirtyNow() && !confirmDialog(t('confirm-switch'))) { return false; }
    m.current = name;
    var body = CanvasXML.headBody(m) || m.body;
    m.body = body;
    state.fileHtml = body;
    state.savedHtml = body;
    state.dirty = false;
    el.saveDot.hidden = true;
    state.histView = name;
    renderDoc(body);
    if (!el.hist.hidden) { renderHist(); }
    refreshBranchSel();
    toast(t('switched') + ' \u00AB ' + name + ' \u00BB');
    return true;
  }
  /* appliquer une branche nouvellement cr\u00E9\u00E9e : le corps suit sa t\u00EAte */
  function applyBranch(nb) {
    var body = CanvasXML.headBody(state.hist) || state.hist.body;
    state.hist.body = body;
    state.fileHtml = body;
    state.savedHtml = body;
    state.dirty = false;
    el.saveDot.hidden = true;
    state.histView = nb.name;
    renderDoc(body);
    if (!el.hist.hidden) { renderHist(); }
    refreshBranchSel();
    toast(t('switched') + ' \u00AB ' + nb.name + ' \u00BB');
    return nb;
  }
  /* bifurquer : nouvelle branche depuis une version (ou la t\u00EAte courante) */
  function forkCommit(fromId) {
    if (dirtyNow() && !confirmDialog(t('confirm-switch'))) { return; }
    var nm = window.prompt(t('fork-prompt'));
    if (nm === null) { return; }
    var nb = CanvasXML.addBranch(state.hist, nm, fromId);
    if (!nb) { toast(t('branch-invalid'), 'err'); return; }
    applyBranch(nb);
  }

  /* ---------- langue / thème ---------- */

  function applyStatic() {
    document.querySelectorAll('[data-i18n]').forEach(function (n) {
      n.textContent = t(n.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (n) {
      var v = t(n.getAttribute('data-i18n-title'));
      n.setAttribute('title', v);
      if (!n.hasAttribute('aria-label')) { n.setAttribute('aria-label', v); }
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (n) {
      n.setAttribute('placeholder', t(n.getAttribute('data-i18n-ph')));
    });
  }
  function setLang(lang) {
    state.lang = (lang === 'en') ? 'en' : 'fr';
    STR = I18N[state.lang];
    document.documentElement.lang = state.lang;
    el.btnLang.textContent = state.lang.toUpperCase();
    applyStatic();
    renderLib();                  /* boutons dynamiques de la bibliothèque */
    if (state.renderedHtml) {
      sendInjectI18n();           /* le menu contextuel suit la langue */
      updateStatus();
    } else { setStatus(t('ready')); }
    store('ed-lang', state.lang);
  }
  function setTheme(dark) {
    state.dark = !!dark;
    document.body.classList.toggle('ed-dark', state.dark);
    el.btnDark.textContent = state.dark ? '\u2600' : '\uD83C\uDF19';
    store('ed-dark', state.dark ? '1' : '0');
  }

  function init() {
    log('v' + VERSION, 'demarrage');
    el.frame = $('ed-frame'); el.wrap = $('ed-frame-wrap');
    el.stage = $('ed-stage');
    /* surcouches d'aperçu : règles graduées et grille de cadrillage */
    el.rulerX = document.createElement('div'); el.rulerX.id = 'ed-ruler-x'; el.rulerX.className = 'ed-ruler';
    el.rulerY = document.createElement('div'); el.rulerY.id = 'ed-ruler-y'; el.rulerY.className = 'ed-ruler';
    el.rulerC = document.createElement('div'); el.rulerC.id = 'ed-ruler-corner';
    el.grid = document.createElement('div'); el.grid.id = 'ed-grid';
    [el.rulerX, el.rulerY, el.rulerC, el.grid].forEach(function (d) {
      d.hidden = true;
      el.wrap.appendChild(d);
    });
    el.viewer = $('ed-viewer'); el.empty = $('ed-empty');
    el.viewer.addEventListener('scroll', layoutSoon);
    el.docname = $('ed-docname'); el.status = $('ed-status');
    el.saveDot = $('ed-save-dot'); el.zoomLabel = $('ed-zoom-label');
    el.btnAdv = $('ed-btn-adv'); el.btnDark = $('ed-btn-dark'); el.btnLang = $('ed-btn-lang');
    el.btnGuides = null; el.btnSkill = null;   /* boutons déplacés dans le menu Plus */
    el.lib = $('ed-lib'); el.tree = $('ed-tree');
    el.libList = $('ed-lib-list'); el.libCount = $('ed-lib-count');
    el.props = $('ed-props'); el.layers = $('ed-layers'); el.layersList = $('ed-layers-list');
    el.propOp = $('ed-prop-op'); el.propOpv = $('ed-prop-opv');
    el.propColor = $('ed-prop-color'); el.swColor = $('ed-sw-color');
    el.propBg = $('ed-prop-bg'); el.swBg = $('ed-sw-bg'); el.propBgRow = $('ed-prop-bg-row');
    el.propRadius = $('ed-prop-radius'); el.propBw = $('ed-prop-bw'); el.propBc = $('ed-prop-bc');
    el.btnStore = $('ed-btn-store');
    el.btnFront = $('ed-btn-front'); el.btnBack = $('ed-btn-back');
    el.treeList = $('ed-tree-list');
    el.btnGroup = $('ed-btn-group'); el.btnUngroup = $('ed-btn-ungroup');
    el.resumeWrap = $('ed-resume'); el.btnResume = $('ed-btn-resume');
    el.btnResumeX = $('ed-btn-resume-x');
    el.btnSave = $('ed-btn-save'); el.btnHist = $('ed-btn-hist');
    el.hist = $('ed-hist');
    el.histVersions = $('ed-hist-versions'); el.histCard = $('ed-hist-card');
    el.btnCompare = $('ed-btn-compare'); el.cmp = $('ed-hist-compare');
    el.cmpA = $('ed-cmp-a'); el.cmpB = $('ed-cmp-b');
    el.cmpViews = $('ed-cmp-views'); el.cmpSummary = $('ed-cmp-summary');
    el.cmpBack = $('ed-btn-cmp-back');
    el.btnMerge = $('ed-btn-merge'); el.cmpMerge = $('ed-cmp-merge');
    el.mergeBranch = $('ed-merge-branch'); el.mergeNew = $('ed-merge-new');
    el.btnMergeGo = $('ed-btn-merge-go');
    el.author = $('ed-author');
    el.comments = $('ed-comments'); el.commentsBody = $('ed-comments-body');
    el.btnComments = $('ed-btn-comments');
    /* auteur : personnage de Tintin au premier lancement, mémorisé ensuite */
    state.author = readStore('ed-author') || '';
    if (!state.author) {
      state.author = randomTintin();
      store('ed-author', state.author);
    }
    el.author.value = state.author;
    el.author.addEventListener('change', function () {
      var v = el.author.value.trim() || randomTintin();
      el.author.value = v;
      state.author = v;
      store('ed-author', v);
    });
    el.btnComments.addEventListener('click', function () {
      state.commentsOpen = !(state.commentsOpen || !!state.composer);
      if (!state.commentsOpen) { state.composer = null; }
      updateCommentsPanel();
    });

    $('ed-btn-export').addEventListener('click', function () {
      showBtnMenu($('ed-btn-export'), [
        { label: t('mi-export-html'), title: t('btn-export-t'), fn: function () { exportHtml(false); } },
        { label: t('btn-pdf'), title: t('btn-pdf-t'), fn: exportPdf },
        { label: t('btn-tab'), title: t('btn-tab-t'), fn: function () { exportHtml(true); } }
      ]);
    });
    $('ed-btn-view').addEventListener('click', function () {
      showBtnMenu($('ed-btn-view'), [
        { label: t('btn-rules'), checked: state.rules, fn: function () {
            state.rules = !state.rules; store('ed-rules', state.rules ? '1' : '0');
            applyOverlays(); setZoom(state.zoom, false);
          } },
        { label: t('btn-grid'), checked: state.grid, fn: function () {
            state.grid = !state.grid; store('ed-grid', state.grid ? '1' : '0');
            applyOverlays();
          } },
        { label: t('btn-guides'), checked: state.guides, fn: function () {
            state.guides = !state.guides; store('ed-guides', state.guides ? '1' : '0');
            postToDoc({ kind: 'guides', on: state.guides });
          } }
      ]);
    });
    $('ed-btn-more').addEventListener('click', function () {
      showBtnMenu($('ed-btn-more'), [
        { label: t('btn-revert'), title: t('btn-revert-t'), fn: revert },
        { label: t('btn-reset'), title: t('btn-reset-t'), fn: resetDoc },
        { label: t('btn-skill'), title: t('btn-skill-t'), fn: function () {
            window.open('https://github.com/aplds/html-canvas-editor/blob/main/SKILL.md', '_blank');
          } }
      ]);
    });
    $('ed-btn-demo').addEventListener('click', loadDemo);
    el.branchSel = $('ed-branch-sel');
    el.branchSel.addEventListener('change', function () {
      var nm = el.branchSel.value;
      if (nm && state.hist && nm !== state.hist.current) { switchBranch(nm, true); }
      el.branchSel.blur();
    });
    $('ed-file').addEventListener('change', function (e) { depositFile(e.target.files[0]); e.target.value = ''; });
    $('ed-zoom-in').addEventListener('click', function () { setZoom(state.zoom + 0.1, true); });
    $('ed-zoom-out').addEventListener('click', function () { setZoom(state.zoom - 0.1, true); });
    $('ed-zoom-fit').addEventListener('click', function () { state.autoFit = true; fitZoom(); });
    el.btnAdv.addEventListener('click', toggleAdvanced);
    el.btnDark.addEventListener('click', function () { setTheme(!state.dark); });
    el.btnLang.addEventListener('click', function () { setLang(state.lang === 'fr' ? 'en' : 'fr'); });
    el.btnStore.addEventListener('click', function () {
      postToDoc({ kind: 'store-selection' });
    });
    if (el.btnFront) {
      el.btnFront.addEventListener('click', function () {
        postToDoc({ kind: 'order', front: true });
      });
    }
    if (el.btnBack) {
      el.btnBack.addEventListener('click', function () {
        postToDoc({ kind: 'order', front: false });
      });
    }

    /* panneaux lat\u00e9raux : repliage, bandes de r\u00e9ouverture, redimensionnement */
    el.libFold = $('ed-lib-fold'); el.treeFold = $('ed-tree-fold');
    el.libOpenStrip = $('ed-lib-open'); el.treeOpenStrip = $('ed-tree-open');
    if (el.libFold) { el.libFold.addEventListener('click', function () { setPanel('lib', false); }); }
    if (el.treeFold) { el.treeFold.addEventListener('click', function () { setPanel('tree', false); }); }
    if (el.libOpenStrip) { el.libOpenStrip.addEventListener('click', function () { setPanel('lib', true); }); }
    if (el.treeOpenStrip) { el.treeOpenStrip.addEventListener('click', function () { setPanel('tree', true); }); }
    wireProps();
    el.libList.addEventListener('scroll', hideLibPreview);
    /* dépôt d'images dans la bibliothèque : SVG inliné, bitmap en data URI */
    ['dragenter', 'dragover'].forEach(function (k) {
      el.lib.addEventListener(k, function (e) {
        var hasF = e.dataTransfer && e.dataTransfer.types &&
          Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') !== -1;
        if (hasF) {
          e.preventDefault(); e.stopPropagation();
          el.lib.classList.add('ed-drop-target');
        }
      }, true);
    });
    el.lib.addEventListener('dragleave', function () {
      el.lib.classList.remove('ed-drop-target');
    }, true);
    el.lib.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) { return; }
      e.preventDefault(); e.stopPropagation();
      el.lib.classList.remove('ed-drop-target');
      if (!acceptImageFile(f)) { depositFile(f); }
    }, true);
    state.libOpen = readStore('ed-lib-open') !== '0';
    state.treeOpen = readStore('ed-tree-open') !== '0';
    var lw0 = parseInt(readStore('ed-lib-w'), 10);
    if (lw0 >= 180 && lw0 <= 520) { el.lib.style.width = lw0 + 'px'; }
    var tw0 = parseInt(readStore('ed-tree-w'), 10);
    if (tw0 >= 180 && tw0 <= 520) { el.tree.style.width = tw0 + 'px'; }
    addPanelResize(el.lib, 'left', 'ed-lib-w');
    addPanelResize(el.tree, 'right', 'ed-tree-w');
    updatePanels();
    el.btnResume.addEventListener('click', function () {
      var o = readAutosave();
      if (!o) { updateResumeBar(); return; }
      if (o.v === 2) { openXml(o.x, null); }
      else { openText(o.h, (o.n || 'document') + '.html'); }
    });
    el.btnResumeX.addEventListener('click', function () {
      autoSaveClear();
      updateResumeBar();
    });
    el.btnSave.addEventListener('click', saveXml);
    el.btnHist.addEventListener('click', openHist);
    attachPlanPan(el.histVersions);
    el.btnCompare.addEventListener('click', function () {
      state.cmpMode = (state.cmpMode === true) ? false : true;
      state.cmpA = null;
      renderHist();
      if (state.cmpMode) { toast(t('compare-pick')); }
    });
    el.cmpBack.addEventListener('click', exitCompare);
    el.btnMerge.addEventListener('click', function () {
      state.cmpMode = (state.cmpMode === 'merge') ? false : 'merge';
      state.cmpA = null;
      renderHist();
      if (state.cmpMode === 'merge') { toast(t('merge-pick')); }
    });
    el.btnMergeGo.addEventListener('click', applyMerge);
    el.mergeBranch.addEventListener('change', function () {
      el.mergeNew.hidden = (el.mergeBranch.value !== '__new__');
    });
    $('ed-btn-hist-close').addEventListener('click', closeHist);
    el.hist.addEventListener('click', function (e) {
      if (e.target === el.hist) { closeHist(); }
    });
    el.btnGroup.addEventListener('click', function () { postToDoc({ kind: 'group' }); });
    el.btnUngroup.addEventListener('click', function () { postToDoc({ kind: 'ungroup' }); });
    el.treeSearch = $('ed-tree-search');
    el.treeSearch.addEventListener('input', function () {
      state.treeFilter = (el.treeSearch.value || '').trim().toLowerCase();
      renderTree(lastTreeNodes);
    });
    el.treeSearch.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        el.treeSearch.value = '';
        state.treeFilter = '';
        renderTree(lastTreeNodes);
      }
    });
    $('ed-btn-xpand').addEventListener('click', function () { postToDoc({ kind: 'expand-all' }); });
    $('ed-btn-foldall').addEventListener('click', function () { postToDoc({ kind: 'fold-all' }); });
    /* Ctrl+molette sur le document : zoom direct, sans les boutons */
    el.viewer.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey)) { return; }
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY < 0 ? 0.1 : -0.1), true);
    }, { passive: false });
    /* fermer le menu contextuel dès qu'on clique ailleurs */
    document.addEventListener('mousedown', function (e) {
      if (ctxEl && !(e.target && e.target.closest && e.target.closest('#ed-ctxmenu'))) { closeTreeCtx(); }
    });
    window.addEventListener('resize', fitZoom);

    /* Ctrl+S : export HTML ; Ctrl+P : export PDF (depuis la page) */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ctxEl) { closeTreeCtx(); return; }
      if (e.key === 'Escape' && !el.hist.hidden) { closeHist(); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        exportHtml(false);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        exportPdf();
      }
      /* relais clavier vers le document : les touches d'édition (Suppr,
         flèches, Tab...) ne portent que si le focus est dans l'iframe.
         Après un clic dans la barre d'outils ou le panneau Structure, le
         focus reste dans la page : on transmet au document affiché. */
      if (e.defaultPrevented) { return; }
      if (!el.hist.hidden) { return; }   /* modale Historique ouverte : priorité */
      var t = e.target;
      if (t && t.closest && (t.closest('input, textarea, select, a, [contenteditable], [tabindex]') ||
        t.isContentEditable)) { return; }
      if (!state.advanced || !state.renderedHtml) { return; }
      var ld = frameLD();
      if (!ld || !ld.advanced) { return; }
      var k = e.key;
      var onButton = !!(t && t.closest && t.closest('button'));
      /* Ctrl+Z / Ctrl+Y portent toujours (annuler même sans sélection) ;
         les touches d'édition exigent une sélection existante. */
      var isUndo = (e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(k);
      var needsSel = k === 'Delete' || k === 'Backspace' || k === 'Escape' ||
        k === 'Tab' || k.indexOf('Arrow') === 0 ||
        ((e.ctrlKey || e.metaKey) && !e.altKey && k.toLowerCase() === 'd');
      if (onButton && k === 'Tab') { needsSel = false; }  /* navigation clavier préservée */
      if (!isUndo && !needsSel) { return; }
      if (needsSel && !ld.advanced.hasSelection()) { return; }
      e.preventDefault();
      try {
        var w = el.frame.contentWindow, d = el.frame.contentDocument;
        d.dispatchEvent(new w.KeyboardEvent('keydown', {
          key: k, ctrlKey: e.ctrlKey, metaKey: e.metaKey,
          shiftKey: e.shiftKey, altKey: e.altKey,
          bubbles: true, cancelable: true
        }));
      } catch (err) { /* silencieux */ }
    });

    /* dépôt glisser-déposer : compteur pour éviter le clignotement quand
       le curseur traverse les éléments, et relais depuis l'iframe */
    var dragDepth = 0;
    var dragShow = function () { $('ed-dropzone').classList.add('ed-on'); };
    var dragHide = function () { dragDepth = 0; $('ed-dropzone').classList.remove('ed-on'); };
    /* la zone de d\u00e9p\u00f4t ne s'allume que pour les fichiers : les \u00e9l\u00e9ments
       de la biblioth\u00e8que se d\u00e9posent dans le document, pas dans la page */
    var hasFiles = function (ev) {
      return !!(ev.dataTransfer && ev.dataTransfer.types &&
        Array.prototype.indexOf.call(ev.dataTransfer.types, 'Files') !== -1);
    };
    document.addEventListener('dragenter', function (e) {
      e.preventDefault();
      if (!hasFiles(e)) { return; }
      dragDepth++;
      dragShow();
    });
    document.addEventListener('dragover', function (e) {
      e.preventDefault();
      if (!hasFiles(e)) { return; }
      if (!dragDepth) { dragDepth = 1; }
      dragShow();
    });
    document.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) { dragHide(); }
    });
    document.addEventListener('drop', function (e) {
      e.preventDefault();
      dragHide();
      if (!hasFiles(e)) {
        /* dépôt d'un élément de la bibliothèque hors du cadre du document
           (zone grise de la scène) : converti en coordonnées du document
           et inséré au point visé, comme si le cadre l'avait reçu */
        var dh = '';
        try { dh = String(e.dataTransfer.getData('text/html') || ''); } catch (err) { dh = ''; }
        if (dh && el.viewer && !el.viewer.hidden &&
            e.target && e.target.closest && e.target.closest('#ed-viewer')) {
          var fr = el.frame.getBoundingClientRect();
          var dz = state.zoom || 1;
          /* borné au document : un dépôt dans la marge grise atterrit
             au bord le plus proche, jamais hors page (invisible) */
          var bx = Math.max(0, Math.min(el.frame.offsetWidth, (e.clientX - fr.left) / dz));
          var by = Math.max(0, Math.min(el.frame.offsetHeight, (e.clientY - fr.top) / dz));
          postToDoc({ kind: 'drop-at', html: dh, x: bx, y: by });
        }
        return;
      }
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) { depositFile(f); }
    });

    /* messages du module d'édition (iframe) */
    window.addEventListener('message', function (e) {
      var m = e.data;
      if (!m || m.source !== 'ed-inject') { return; }
      var d = m.data || {};
      if (m.kind === 'input') { markDirty(); autoSaveSoon(); }
      else if (m.kind === 'drag-in') { dragShow(); }
      else if (m.kind === 'drag-out') { dragHide(); }
      else if (m.kind === 'file-drop' && m.file) { dragHide(); depositFile(m.file); }
      else if (m.kind === 'marked') { updateStatus(); }
      else if (m.kind === 'ctrl-s') { exportHtml(false); }
      else if (m.kind === 'ctrl-p') { exportPdf(); }
      else if (m.kind === 'tree-changed') { renderTree(d.nodes); }
      else if (m.kind === 'doc-height') { applyDocHeight(d.h); }
      else if (m.kind === 'adv-sel') {
        el.btnStore.disabled = !d.n;
        el.btnGroup.hidden = !d.groupable;
        el.btnUngroup.hidden = !d.inGroup;
      }
      else if (m.kind === 'adv-props') { renderProps(d); }
      else if (m.kind === 'adv-layers') { renderLayers(d.layers || []); }
      else if (m.kind === 'element-snapshot') {
        if (d.html) {
          state.elements.unshift({ id: Date.now(), label: d.label, html: d.html });
          saveElements();
          renderLib();
          updateLibCount();
          toast(t('stored'));
        } else {
          toast(t('store-empty'), 'err');
        }
      }
      else if (m.kind === 'grouped') { toast(t('grouped')); }
      else if (m.kind === 'ungrouped') { toast(t('ungrouped')); }
      else if (m.kind === 'comment-request') { state.composerTop = stageTopFromDoc(d && d.top); openComposer('new', ''); }
      else if (m.kind === 'comment-anchored') { onAnchored(d); }
      else if (m.kind === 'comment-click') {
        state.commentsOpen = true;
        updateCommentsPanel();
        postToDoc({ kind: 'comment-focus', id: d.id });
        focusThread(d.id);
      }
    });

    /* préférences locales : langue, puis thème (système par défaut) */
    state.guides = readStore('ed-guides') !== '0';
    state.rules = readStore('ed-rules') !== '0';
    state.grid = readStore('ed-grid') === '1';
    setLang(readStore('ed-lang') || 'fr');
    var dk = readStore('ed-dark');
    var sysDark = window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(dk === null ? sysDark : dk === '1');

    loadElements();
    renderLib();
    updateLibCount();
    updateResumeBar();

    /* API agent : piloter l'historique depuis la page (voir SKILL.md) */
    window.ED = {
      version: VERSION,
      history: {
        branches: function () { return state.hist ? state.hist.branches.slice() : []; },
        current: function () { return state.hist ? state.hist.current : null; },
        log: function (branch) {
          if (!state.hist) { return []; }
          return CanvasXML.lineage(state.hist, branch || state.hist.current)
            .map(function (c) {
              return { id: c.id, parent: c.parent, time: c.time, by: c.by, note: c.note };
            });
        },
        commit: function (note, by) {
          if (!state.renderedHtml || !state.hist) { return null; }
          var ld = frameLD();
          var out = ld ? ld.serialize() : (state.savedHtml || state.fileHtml);
          if (!out) { return null; }
          state.hist.meta.name = state.nom || state.hist.meta.name;
          var c = CanvasXML.commit(state.hist, out, note || t('commit-note'), by || 'agent');
          state.savedHtml = out;
          state.dirty = false;
          el.saveDot.hidden = true;
          if (!el.hist.hidden) { renderHist(); }
          return c ? { id: c.id, time: c.time } : null;
        },
        checkout: function (id) { return restoreCommit(id, false); },
        branch: function (name, fromId) {
          if (!state.hist) { return null; }
          var nb = CanvasXML.addBranch(state.hist, name, fromId);
          return nb ? applyBranch(nb) : null;
        },
        switch: function (name) { return switchBranch(name, false); }
      },
      save: function () { saveXml(); },
      comments: function () { return docComments().slice(); }
    };

    setZoom(1, false);
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();
