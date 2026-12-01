/* app.js — Éditeur de fichiers HTML et de Canvas Vibe (autonome).
   Ouvre un fichier HTML autonome, permet d'en retoucher le texte dans le
   rendu (mode texte seul : structure verrouillée), respecte le format de
   page déclaré par le fichier, et exporte le résultat en .html.
   Aucun serveur, aucune donnée ne quitte le navigateur. */
(function () {
  'use strict';

  var VERSION = '1.0';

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
      el.frame.style.width = state.pageW + 'px';
      el.frame.style.minHeight = state.pageH + 'px';
      log('format : ' + state.pageW + '×' + state.pageH +
        (state.pageW > state.pageH ? ' (paysage)' : ' (portrait)'));
    } else {
      state.pageW = 794; state.pageH = 1123;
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

  function init() {
    log('v' + VERSION, 'demarrage');
    el.frame = $('ed-frame'); el.viewer = $('ed-viewer'); el.empty = $('ed-empty');
    el.docname = $('ed-docname'); el.status = $('ed-status');
    el.saveDot = $('ed-save-dot'); el.zoomLabel = $('ed-zoom-label');

    $('ed-btn-revert').addEventListener('click', revert);
    $('ed-btn-export').addEventListener('click', function () { exportHtml(false); });
    $('ed-btn-tab').addEventListener('click', function () { exportHtml(true); });
    $('ed-btn-demo').addEventListener('click', loadDemo);
    $('ed-file').addEventListener('change', function (e) { depositFile(e.target.files[0]); e.target.value = ''; });
    $('ed-zoom-in').addEventListener('click', function () { setZoom(state.zoom + 0.1, true); });
    $('ed-zoom-out').addEventListener('click', function () { setZoom(state.zoom - 0.1, true); });
    $('ed-zoom-fit').addEventListener('click', function () { state.autoFit = true; fitZoom(); });
    window.addEventListener('resize', fitZoom);

    /* Ctrl+S depuis la page : export (depuis le document, inject.js relaie) */
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        exportHtml(false);
      }
    });

    /* dépôt glisser-déposer */
    ['dragenter', 'dragover'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        e.preventDefault();
        $('ed-dropzone').classList.add('ed-on');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (ev === 'drop') {
          e.preventDefault();
          var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (f) { depositFile(f); }
        }
        $('ed-dropzone').classList.remove('ed-on');
      });
    });

    /* messages du module d'édition (iframe) */
    window.addEventListener('message', function (e) {
      var m = e.data;
      if (!m || m.source !== 'ed-inject') { return; }
      if (m.kind === 'input') { markDirty(); }
      else if (m.kind === 'enter-blocked') { toast('Retour à la ligne verrouillé — mode texte seul.'); }
      else if (m.kind === 'marked') { updateStatus(); }
      else if (m.kind === 'ctrl-s') { exportHtml(false); }
    });

    setZoom(1, false);
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();
