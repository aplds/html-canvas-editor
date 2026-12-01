/* inject.js — script d'édition injecté dans le document rendu (iframe).
   Mode « texte seul » : seules les zones de texte deviennent éditables,
   la structure (blocs, styles, images, liens) est verrouillée.
   Tout élément ajouté porte data-ed-injected / data-ed-idx et est retiré à
   la sérialisation. Détecte aussi le format de page déclaré par le fichier. */
(function () {
  'use strict';

  var MENTION = 'Document à vocation informationnelle';
  var BLOCK = 'p,div,section,article,aside,header,footer,main,nav,ul,ol,li,dl,dt,dd,' +
    'table,thead,tbody,tfoot,tr,td,th,h1,h2,h3,h4,h5,h6,figure,figcaption,' +
    'blockquote,pre,form,fieldset,details,summary,address,button,label,select,input,textarea';
  var SKIP = 'script,style,noscript,svg,title,meta,link,head';

  var zones = [];
  var originals = [];
  var hadClass = [];      /* par zone : présence d'un attribut class à l'origine */
  var bodyHadClass = false;
  var skeleton = '';
  var fallback = false;

  function plaintextOnlySupported() {
    var t = document.createElement('div');
    t.contentEditable = 'plaintext-only';
    return t.contentEditable === 'plaintext-only';
  }

  function computeSkeleton() {
    var parts = [];
    document.body.querySelectorAll('*').forEach(function (el) {
      if (el.hasAttribute('data-ed-injected')) { return; }
      parts.push(el.tagName + '.' + (el.getAttribute('class') || '')
        .replace(/\bed-zone\b/g, '').trim());
    });
    return parts.join('|');
  }

  /* Repère les zones éditables et les marque. Réentrant : nettoie un
     marquage antérieur (remark) avant de recommencer. */
  function mark() {
    zones = [];
    originals = [];
    hadClass = [];
    fallback = !plaintextOnlySupported();
    document.querySelectorAll('[data-ed-idx]').forEach(function (el) {
      el.removeAttribute('data-ed-idx');
      el.removeAttribute('contenteditable');
      el.classList.remove('ed-zone');
      if ((el.getAttribute('class') || '') === '') { el.removeAttribute('class'); }
    });
    document.body.classList.remove('ed-editing');
    var all = document.body.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.matches(SKIP)) { continue; }
      if (el.closest(SKIP)) { continue; }
      if (el.closest('[data-ed-noedit]')) { continue; }
      if (el.closest('[data-ed-idx]')) { continue; }        /* déjà dans une zone */
      if (el.querySelector(BLOCK)) { continue; }             /* contient des blocs */
      if (!el.textContent || !el.textContent.trim()) { continue; }
      if (el.textContent.indexOf(MENTION) !== -1) { continue; } /* mention verrouillée */
      el.setAttribute('data-ed-idx', String(zones.length));
      el.setAttribute('contenteditable', fallback ? 'true' : 'plaintext-only');
      hadClass.push(el.hasAttribute('class'));
      el.classList.add('ed-zone');
      zones.push(el);
      originals.push(el.textContent);
    }
    bodyHadClass = document.body.hasAttribute('class');
    document.body.classList.add('ed-editing');
    skeleton = computeSkeleton();
    notify('marked', { count: zones.length });
  }

  /* ---------- format de page ---------- */

  function toPx(n, u) {
    var v = parseFloat(n);
    if (isNaN(v)) { return 0; }
    switch (u) {
      case 'px': return v;
      case 'mm': return v * 96 / 25.4;
      case 'cm': return v * 96 / 2.54;
      case 'in': return v * 96;
      case 'pt': return v * 96 / 72;
      default: return v;    /* %, em, rem... : interprétés en px bruts */
    }
  }

  /* Analyse une déclaration de taille : 'A4', 'A4 landscape', '210mm 297mm',
     '1123px 794px', 'letter portrait'... → { w, h } en px, ou null. */
  function parsePageSize(str) {
    if (!str) { return null; }
    var s = String(str).trim().toLowerCase();
    var land = /\blandscape\b|\bpaysage\b|\bhorizontal\b/.test(s);
    var port = /\bportrait\b|\bvertical\b/.test(s);
    var named = { a3: [1123, 1587], a4: [794, 1123], a5: [559, 794],
      letter: [816, 1056], legal: [816, 1344] };
    var dims = null;
    var nm = s.match(/\b(a[345]|letter|legal)\b/);
    if (nm && named[nm[1]]) {
      dims = named[nm[1]].slice();
    } else {
      var m = s.match(/([\d.]+)(px|mm|cm|in|pt|%)?\s+([\d.]+)(px|mm|cm|in|pt|%)?/);
      if (m) {
        var u1 = m[2] || 'px';
        var u2 = m[4] || u1;
        dims = [toPx(m[1], u1), toPx(m[3], u2)];
      }
    }
    if (!dims || !dims[0] || !dims[1]) { return null; }
    if (land || port) {
      /* orientation explicite : on normalise largeur/hauteur */
      dims = land
        ? [Math.max(dims[0], dims[1]), Math.min(dims[0], dims[1])]
        : [Math.min(dims[0], dims[1]), Math.max(dims[0], dims[1])];
    }
    return { w: dims[0], h: dims[1] };
  }

  /* Format du document : 1) règle @page { size: ... } ; 2) conteneur à
     taille fixe (classe/id évoquant page, slide, canvas, sheet) ; 3) taille
     du corps ; sinon null (repli A4 portrait côté éditeur). */
  function pageFormat() {
    var i, j;
    for (i = 0; i < document.styleSheets.length; i++) {
      var rules = null;
      try { rules = document.styleSheets[i].cssRules; } catch (e) { continue; }
      if (!rules) { continue; }
      for (j = 0; j < rules.length; j++) {
        var r = rules[j];
        var size = null;
        if (r.type === 6 && r.style && r.style.size) {           /* CSSPageRule */
          size = r.style.size;
        } else if (r.cssText && r.cssText.indexOf('@page') === 0 && /size\s*:/i.test(r.cssText)) {
          var mm = r.cssText.match(/size\s*:\s*([^;}]+)/i);
          if (mm) { size = mm[1]; }
        }
        if (size) {
          var f = parsePageSize(size);
          if (f) { return f; }
        }
      }
    }
    var cands = document.querySelectorAll(
      '[class*="page" i],[class*="slide" i],[class*="canvas" i],[class*="sheet" i],' +
      '[id*="page" i],[id*="slide" i],[id*="canvas" i]');
    for (i = 0; i < cands.length; i++) {
      var st;
      try { st = getComputedStyle(cands[i]); } catch (e) { continue; }
      var w = parseFloat(st.width), h = parseFloat(st.height);
      if (w > 200 && h > 200 && String(cands[i].className || '').indexOf('ed-') === -1) {
        return { w: w, h: h };
      }
    }
    var bw = document.documentElement.scrollWidth || document.body.scrollWidth;
    var bh = document.body.scrollHeight;
    if (bw > 200 && bh > 200) { return { w: bw, h: bh }; }
    return null;
  }

  /* ---------- communication parent ---------- */

  function notify(kind, data) {
    try { window.parent.postMessage({ source: 'ed-inject', kind: kind, data: data || {} }, '*'); }
    catch (e) { /* silencieux */ }
  }

  /* ---------- événements ---------- */

  function onKeydown(e) {
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (!zone) { return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      notify('enter-blocked');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      notify('ctrl-s');       /* l'éditeur exporte le fichier */
      return;
    }
    /* Ctrl+Z / Ctrl+Y / Ctrl+Maj+Z : annulation et rétablissement natifs,
       laissés au navigateur (mot à mot dans la zone). */
    if (fallback && (e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) {
      e.preventDefault(); /* mode repli : jamais de mise en forme maison */
    }
  }

  function onPaste(e) {
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (!zone) { return; }
    e.preventDefault();
    var dt = e.clipboardData || window.clipboardData;
    var text = (dt ? dt.getData('text/plain') : '') || '';
    text = text.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
    if (text) { document.execCommand('insertText', false, text); }
    notify('input');
  }

  function onDrop(e) { e.preventDefault(); } /* le dépôt de fichiers est géré par le parent */

  function onInput(e) {
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (zone) { notify('input'); }
  }

  /* ---------- sérialisation, état ---------- */

  /* Sérialise le document en retirant tout ce que l'éditeur a ajouté. */
  function serialize() {
    var clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('[data-ed-idx]').forEach(function (el) {
      var idx = parseInt(el.getAttribute('data-ed-idx'), 10);
      el.removeAttribute('contenteditable');
      el.removeAttribute('data-ed-idx');
      el.classList.remove('ed-zone');
      if (!hadClass[idx] && el.getAttribute('class') === '') { el.removeAttribute('class'); }
    });
    clone.querySelectorAll('[data-ed-injected]').forEach(function (el) { el.remove(); });
    var body = clone.querySelector('body');
    if (body) {
      body.classList.remove('ed-editing');
      if (!bodyHadClass && body.getAttribute('class') === '') { body.removeAttribute('class'); }
    }
    var dt = '<!DOCTYPE html>';
    try { if (document.doctype) { dt = new XMLSerializer().serializeToString(document.doctype); } } catch (e) { /* repli */ }
    return dt + '\n' + clone.outerHTML;
  }

  /* Vrai si la structure (tags/classes) a dérivé depuis le marquage. */
  function drift() { return computeSkeleton() !== skeleton; }

  function edited() {
    var n = 0;
    zones.forEach(function (z, i) { if (z.textContent !== originals[i]) { n++; } });
    return n;
  }
  function isDirty() { return edited() > 0; }

  document.addEventListener('keydown', onKeydown, true);
  document.addEventListener('paste', onPaste, true);
  document.addEventListener('drop', onDrop, true);
  document.addEventListener('dragover', function (e) { e.preventDefault(); }, true);
  document.addEventListener('input', onInput, true);

  window.LD = { mark: mark, remark: mark, serialize: serialize, drift: drift,
    isDirty: isDirty, edited: edited,
    pageFormat: pageFormat, parsePageSize: parsePageSize,
    zoneCount: function () { return zones.length; } };

  mark();
})();
