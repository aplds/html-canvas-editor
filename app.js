/* app.js — Canvas - Editeur HTML (autonome).
   Ouvre un fichier HTML autonome, permet d'en retoucher le texte dans le
   rendu (mode texte seul : structure verrouillée), propose un mode avancé
   optionnel (géométrie des éléments), respecte le format de page déclaré
   par le fichier, exporte le résultat en .html ou prépare l'impression/PDF
   (polices utilisées embarquées par le navigateur).
   Aucun serveur, aucune donnée ne quitte le navigateur. */
(function () {
  'use strict';

  var VERSION = '1.4';

  /* résolu relativement au script (pas à la page) : fiable quel que soit le dossier */
  var INJECT_URL = new URL('inject.js',
    (document.currentScript && document.currentScript.src) || location.href).href;
  var MENTION = 'Document à vocation informationnelle';

  var el = {};                    /* éléments UI */
  var state = {
    fileHtml: '',                 /* contenu du fichier à l'ouverture (référence) */
    savedHtml: '',                /* dernier état posé ou exporté (référence d'annulation) */
    nom: '',
    dirty: false,
    zoom: 1,
    autoFit: true,
    advanced: false,              /* mode avancé optionnel */
    formatKnown: false,          /* un format de page a été détecté dans le fichier */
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
    var t = document.createElement('div');
    t.className = 'ed-toast' + (kind ? ' ed-toast-' + kind : '');
    t.textContent = msg;
    $('ed-toasts').appendChild(t);
    var ttl = kind === 'err' ? 8000 : 3400;
    setTimeout(function () { t.classList.add('ed-toast-out'); }, ttl);
    setTimeout(function () { t.remove(); }, ttl + 500);
  }
  function confirmDialog(msg) { return window.confirm(msg); }

  /* ---------- rendu ---------- */

  function renderDoc(html) {
    state.renderedHtml = html;
    var frame = el.frame;
    frame.onload = function () {
      try {
        var doc = frame.contentDocument;
        /* feuille de style d'édition */
        var style = doc.createElement('style');
        style.setAttribute('data-ed-injected', '1');
        style.textContent =
          '.ed-zone{outline:1px dashed rgba(13,110,253,.35);outline-offset:2px;border-radius:1px}' +
          '.ed-zone:hover{outline-color:rgba(13,110,253,.65)}' +
          '.ed-zone:focus{outline:2px solid #0d6efd;outline-offset:2px}' +
          'body.ed-editing a{cursor:default}';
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
          adaptFormat();         /* le format du fichier s'applique ici */
          updateStatus();
        }).catch(function () { toast('Impossible de charger le module d\u2019édition.', 'err'); });
      } catch (e) {
        toast('Rendu impossible : ' + e.message, 'err');
      }
    };
    frame.srcdoc = html;
    el.empty.hidden = true;
    el.viewer.hidden = false;
  }

  function frameLD() {
    try { return el.frame.contentWindow.LD || null; } catch (e) { return null; }
  }
  function currentSerialized() {
    var ld = frameLD();
    return ld ? ld.serialize() : state.renderedHtml;
  }
  function postAdvanced(on) {
    try {
      el.frame.contentWindow.postMessage(
        { source: 'ed-app', kind: 'set-advanced', on: !!on }, '*');
    } catch (e) { /* silencieux */ }
  }

  /* ---------- format de page ---------- */

  /* Le support prend le format déclaré par le fichier : règle @page
     (A4, A4 landscape, dimensions en px/mm/in/pt), conteneur à taille
     fixe (.page/.slide/.canvas...), sinon repli A4 portrait. */
  function adaptFormat() {
    var ld = frameLD();
    var f = ld && ld.pageFormat ? ld.pageFormat() : null;
    if (f && f.w > 100 && f.h > 100) {
      state.pageW = Math.round(f.w);
      state.pageH = Math.round(f.h);
      state.formatKnown = true;
      el.frame.style.width = state.pageW + 'px';
      el.frame.style.minHeight = state.pageH + 'px';
      log('format : ' + state.pageW + '×' + state.pageH +
        (state.pageW > state.pageH ? ' (paysage)' : ' (portrait)'));
    } else {
      state.pageW = 794; state.pageH = 1123;
      state.formatKnown = false;
      el.frame.style.width = '';
      el.frame.style.minHeight = '';
    }
    fitZoom();
  }

  /* ---------- ouverture ---------- */

  function openText(text, fileName) {
    if (!looksLikeHtml(text)) {
      toast('Ce fichier n\u2019est pas un document HTML autonome.', 'err');
      return;
    }
    if (state.dirty && !confirmDialog('Des retouches non exportées seront perdues. Continuer ?')) {
      return;
    }
    state.fileHtml = text;
    state.savedHtml = text;
    state.nom = (fileName || 'document').replace(/\.html?$/i, '');
    updateHeader();
    renderDoc(text);
    toast('Document ouvert ✔');
  }

  function depositFile(file) {
    if (!file) { return; }
    if (file.size > 4 * 1024 * 1024) { toast('Fichier trop volumineux (max 4 Mo).', 'err'); return; }
    file.text().then(function (text) { openText(text, file.name); });
  }

  function loadDemo() {
    fetch('demo/sample.html').then(function (r) { return r.text(); })
      .then(function (t) { openText(t, 'exemple.html'); })
      .catch(function () { toast('Exemple introuvable.', 'err'); });
  }

  /* ---------- annulation / export ---------- */

  /* Annuler : revient au dernier état exporté (ou au fichier à l'ouverture).
     Pour annuler mot à mot : Ctrl+Z natif dans une zone, Ctrl+Y pour rejouer. */
  function revert() {
    if (!state.renderedHtml) { return; }
    var ld = frameLD();
    if ((ld && ld.isDirty() || state.dirty) && !confirmDialog('Abandonner vos retouches ?')) { return; }
    renderDoc(state.savedHtml || state.fileHtml);
    state.dirty = false;
    el.saveDot.hidden = true;
    toast('Retouches annulées.');
  }

  /* Réinitialiser : vide le document chargé et retourne à l'écran d'accueil. */
  function resetDoc() {
    var ld = frameLD();
    if ((ld && ld.isDirty() || state.dirty) &&
        !confirmDialog('Fermer le document ? Les retouches non exportées seront perdues.')) {
      return;
    }
    state.fileHtml = '';
    state.savedHtml = '';
    state.renderedHtml = '';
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
    el.saveDot.hidden = true;
    el.viewer.hidden = true;
    el.empty.hidden = false;
    el.docname.textContent = '\u2014';
    setZoom(1, false);
    setStatus('Prêt.');
    toast('Éditeur réinitialisé.');
  }

  function exportHtml(openTab) {
    var ld = frameLD();
    var out = ld ? ld.serialize() : (state.savedHtml || state.fileHtml);
    if (!out) { toast('Aucun document à exporter.', 'err'); return; }
    var blob = new Blob([out], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    if (openTab) {
      var w = window.open(url, '_blank');
      if (!w) { toast('Onglet bloqué — autorisez les popups ou utilisez « Exporter ».', 'err'); }
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      return;
    }
    var a = document.createElement('a');
    a.href = url;
    a.download = sanitizeFileName(state.nom) + '.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    state.savedHtml = out;       /* l'état exporté devient la référence d'annulation */
    state.dirty = false;
    el.saveDot.hidden = true;
    updateStatus();
    toast('Fichier exporté ✔');
  }

  /* Export PDF : ouvre une copie propre du document dans un onglet et
     déclenche l'impression. L'utilisateur choisit « Enregistrer au format
     PDF » : le navigateur respecte le format @page imposé ci-dessous et
     embarque les polices réellement utilisées (y compris les polices
     installées sur l'ordinateur) dans le PDF produit. */
  function exportPdf() {
    var ld = frameLD();
    var out = ld ? ld.serialize() : (state.savedHtml || state.fileHtml);
    if (!out) { toast('Aucun document à exporter.', 'err'); return; }
    if (state.formatKnown && !/@page/i.test(out)) {
      /* le fichier ne déclare pas son format : on impose le format détecté */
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
      toast('Onglet bloqué — autorisez les popups.', 'err');
      URL.revokeObjectURL(url);
      return;
    }
    toast('Dans la boîte d\u2019impression, choisissez « Enregistrer au format PDF ». Polices et format conservés.');
    setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
  }

  /* ---------- UI ---------- */

  function setStatus(s) { el.status.textContent = s; }
  function updateStatus() {
    var ld = frameLD();
    var n = ld ? ld.zoneCount() : 0;
    var parts = [n + (n > 1 ? ' zones éditables' : ' zone éditable')];
    if (ld && ld.isDirty()) {
      parts.push(ld.edited() + ' modifiée(s)');
      parts.push('● non exporté');
    }
    parts.push('format ' + state.pageW + '×' + state.pageH);
    if (state.advanced) { parts.push('mode avancé'); }
    setStatus(parts.join(' — '));
  }
  function updateHeader() {
    el.docname.textContent = state.nom || 'Sans titre';
  }
  function markDirty() {
    state.dirty = true;
    el.saveDot.hidden = false;
    updateStatus();
  }

  function setZoom(z, manual) {
    state.zoom = Math.min(1.5, Math.max(0.35, z));
    if (manual) { state.autoFit = false; }
    el.frame.style.zoom = state.zoom;
    el.zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
  }
  function fitZoom() {
    if (!state.autoFit) { return; }
    var w = el.viewer.clientWidth - 24;
    setZoom(w / state.pageW, false);
  }

  /* mode avancé : déverrouille la géométrie dans le rendu */
  function toggleAdvanced() {
    state.advanced = !state.advanced;
    el.btnAdv.setAttribute('aria-pressed', state.advanced ? 'true' : 'false');
    postAdvanced(state.advanced);
    if (state.advanced) {
      toast('Mode avancé : cliquez un élément pour le sélectionner, glissez pour le déplacer, poignée pour redimensionner, flèches pour ajuster, Suppr pour retirer.');
    }
    updateStatus();
  }

  function init() {
    log('v' + VERSION, 'demarrage');
    el.frame = $('ed-frame'); el.viewer = $('ed-viewer'); el.empty = $('ed-empty');
    el.docname = $('ed-docname'); el.status = $('ed-status');
    el.saveDot = $('ed-save-dot'); el.zoomLabel = $('ed-zoom-label');
    el.btnAdv = $('ed-btn-adv');

    $('ed-btn-revert').addEventListener('click', revert);
    $('ed-btn-reset').addEventListener('click', resetDoc);
    $('ed-btn-export').addEventListener('click', function () { exportHtml(false); });
    $('ed-btn-pdf').addEventListener('click', exportPdf);
    $('ed-btn-tab').addEventListener('click', function () { exportHtml(true); });
    $('ed-btn-demo').addEventListener('click', loadDemo);
    $('ed-file').addEventListener('change', function (e) { depositFile(e.target.files[0]); e.target.value = ''; });
    $('ed-zoom-in').addEventListener('click', function () { setZoom(state.zoom + 0.1, true); });
    $('ed-zoom-out').addEventListener('click', function () { setZoom(state.zoom - 0.1, true); });
    $('ed-zoom-fit').addEventListener('click', function () { state.autoFit = true; fitZoom(); });
    el.btnAdv.addEventListener('click', toggleAdvanced);
    window.addEventListener('resize', fitZoom);

    /* Ctrl+S : export HTML ; Ctrl+P : export PDF (depuis la page) */
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        exportHtml(false);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        exportPdf();
      }
    });

    /* dépôt glisser-déposer : compteur pour éviter le clignotement quand
       le curseur traverse les éléments, et relais depuis l'iframe */
    var dragDepth = 0;
    var dragShow = function () { $('ed-dropzone').classList.add('ed-on'); };
    var dragHide = function () { dragDepth = 0; $('ed-dropzone').classList.remove('ed-on'); };
    document.addEventListener('dragenter', function (e) {
      e.preventDefault();
      dragDepth++;
      dragShow();
    });
    document.addEventListener('dragover', function (e) {
      e.preventDefault();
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
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) { depositFile(f); }
    });

    /* messages du module d'édition (iframe) */
    window.addEventListener('message', function (e) {
      var m = e.data;
      if (!m || m.source !== 'ed-inject') { return; }
      if (m.kind === 'input') { markDirty(); }
      else if (m.kind === 'drag-in') { dragShow(); }
      else if (m.kind === 'drag-out') { dragHide(); }
      else if (m.kind === 'file-drop' && m.file) { dragHide(); depositFile(m.file); }
      else if (m.kind === 'enter-blocked') { toast('Retour à la ligne verrouillé — mode texte seul.'); }
      else if (m.kind === 'marked') { updateStatus(); }
      else if (m.kind === 'ctrl-s') { exportHtml(false); }
      else if (m.kind === 'ctrl-p') { exportPdf(); }
      else if (m.kind === 'advanced') { updateStatus(); }
    });

    setZoom(1, false);
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();
