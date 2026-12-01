/* inject.js — script d'édition injecté dans le document rendu (iframe).
   Mode « texte seul » par défaut : seules les zones de texte deviennent
   éditables, la structure (blocs, styles, images, liens) est verrouillée.
   Mode « avancé » optionnel : sélection, déplacement, redimensionnement,
   suppression d'éléments (styles inline, conservés à l'export).
   Tout élément ajouté porte data-ed-injected / data-ed-idx et est retiré à
   la sérialisation. Détecte aussi le format de page déclaré par le fichier. */
(function () {
  'use strict';

  var MENTION = 'Document à vocation informationnelle';
  var BLOCK = 'p,div,section,article,aside,header,footer,main,nav,ul,ol,li,dl,dt,dd,' +
    'table,thead,tbody,tfoot,tr,td,th,h1,h2,h3,h4,h5,h6,figure,figcaption,' +
    'blockquote,pre,form,fieldset,details,summary,address,button,label,select,input,textarea';
  var SKIP = 'script,style,noscript,svg,title,meta,link,head';
  var NOS = 'script,style,noscript,meta,title,link,head';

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
      el.setAttribute('contenteditable', zoneMode());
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

  /* mode d'édition d'une zone selon l'état courant */
  function zoneMode() {
    if (advOn) { return 'false'; }
    return fallback ? 'true' : 'plaintext-only';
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

  /* ---------- mode avancé (optionnel) ---------- */

  var advOn = false;        /* activé depuis le parent */
  var advDirty = false;    /* au moins une mutation avancée */
  var advSel = null;       /* élément sélectionné */
  var advBox = null;       /* cadre de sélection (data-ed-injected) */
  var advHandle = null;    /* poignée de redimensionnement */
  var advStyle = null;    /* feuille de style du mode (data-ed-injected) */
  var advMap = new WeakMap(); /* el -> { tx, ty, orig } : translation ajoutée */
  var dragging = null;     /* glissement en cours { mode, el, sx, sy, st, w, h, moved } */

  function advEnsureStyle() {
    if (advStyle && advStyle.isConnected) { return; }
    advStyle = document.createElement('style');
    advStyle.setAttribute('data-ed-injected', '1');
    advStyle.textContent =
      '.ed-advanced .ed-zone{cursor:default}' +
      '.ed-adv-box{position:absolute;border:1.5px dashed #e8590c;pointer-events:none;z-index:2147483646}' +
      '.ed-adv-handle{position:absolute;width:12px;height:12px;right:-7px;bottom:-7px;' +
        'background:#fff;border:1.5px solid #e8590c;border-radius:2px;' +
        'pointer-events:auto;cursor:nwse-resize}' +
      '.ed-adv-dragging{user-select:none;-webkit-user-select:none;cursor:grabbing}';
    document.head.appendChild(advStyle);
  }

  /* état de translation d'un élément (créé au premier déplacement) */
  function advStateOf(el) {
    var st = advMap.get(el);
    if (!st) {
      var inline = (el.style && el.style.transform) || '';
      var comp = '';
      try { comp = getComputedStyle(el).transform || ''; } catch (e) { /* jsdom */ }
      st = { tx: 0, ty: 0, orig: inline || (comp && comp !== 'none' ? comp : '') };
      advMap.set(el, st);
    }
    return st;
  }
  function advApply(el) {
    var st = advMap.get(el);
    el.style.transform = (st.orig ? st.orig + ' ' : '') +
      'translate(' + st.tx + 'px,' + st.ty + 'px)';
    advDirty = true;
    advPlace();
  }
  function advMoveBy(el, dx, dy) {
    if (!el) { return; }
    var st = advStateOf(el);
    st.tx += dx; st.ty += dy;
    advApply(el);
  }
  function advResize(el, w, h) {
    if (!el) { return; }
    el.style.width = Math.max(8, Math.round(w)) + 'px';
    el.style.height = Math.max(8, Math.round(h)) + 'px';
    advDirty = true;
    advPlace();
  }
  function advRemove(el) {
    if (!el || !el.parentNode) { return; }
    el.parentNode.removeChild(el);
    if (advSel === el) { advSelect(null); }
    advDirty = true;
  }

  /* cadre de sélection + poignée, ajoutés au document (nettoyés à l'export) */
  function advOverlay() {
    if (!advBox || !advBox.isConnected) {
      advBox = document.createElement('div');
      advBox.setAttribute('data-ed-injected', '1');
      advBox.className = 'ed-adv-box';
      advHandle = document.createElement('div');
      advHandle.setAttribute('data-ed-injected', '1');
      advHandle.className = 'ed-adv-handle';
      advBox.appendChild(advHandle);
      document.body.appendChild(advBox);
    }
    return advBox;
  }
  /* repositionne le cadre sur l'élément sélectionné */
  function advPlace() {
    if (!advSel || !advOn) {
      if (advBox) { advBox.style.display = 'none'; }
      return;
    }
    var b = advOverlay();
    var r = advSel.getBoundingClientRect();
    var sx = window.scrollX || window.pageXOffset || 0;
    var sy = window.scrollY || window.pageYOffset || 0;
    b.style.display = 'block';
    b.style.left = (r.left + sx) + 'px';
    b.style.top = (r.top + sy) + 'px';
    b.style.width = r.width + 'px';
    b.style.height = r.height + 'px';
  }

  function advSelect(el) {
    if (!advOn) { advSel = null; advPlace(); return; }
    if (el && (el === document.body || el === document.documentElement ||
        (el.matches && el.matches(NOS)))) { el = null; }
    if (el && el.closest && el.closest('[data-ed-injected]')) { return; }
    advSel = el || null;
    advPlace();
  }

  /* double-clic : édition ponctuelle d'une zone en mode avancé */
  function advEditZone(z) {
    var mode = fallback ? 'true' : 'plaintext-only';
    z.setAttribute('contenteditable', mode);
    z.focus();
    try {
      var rg = document.createRange();
      rg.selectNodeContents(z);
      rg.collapse(false);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(rg);
    } catch (e) { /* jsdom */ }
    z.addEventListener('blur', function onbl() {
      z.setAttribute('contenteditable', 'false');
      z.removeEventListener('blur', onbl);
    });
  }
  function advEditing() {
    var a = document.activeElement;
    return !!(a && a.isContentEditable);
  }

  function setAdvanced(on) {
    advOn = !!on;
    if (advOn) { advEnsureStyle(); }
    document.body.classList.toggle('ed-advanced', advOn);
    zones.forEach(function (z) { z.setAttribute('contenteditable', zoneMode()); });
    if (!advOn) { advSelect(null); }
    notify('advanced', { on: advOn });
  }

  /* souris : sélection + glissement (capture) */
  document.addEventListener('mousedown', function (e) {
    if (!advOn) { return; }
    /* poignée : redimensionnement, géré ici avant la sélection */
    if (e.target && e.target.closest && e.target.closest('.ed-adv-handle')) {
      e.preventDefault();
      if (!advSel) { return; }
      var r0 = advSel.getBoundingClientRect();
      dragging = { mode: 'resize', el: advSel, sx: e.clientX, sy: e.clientY,
        w: r0.width, h: r0.height, moved: false };
      document.body.classList.add('ed-adv-dragging');
      return;
    }
    if (e.target && e.target.closest && e.target.closest('[data-ed-injected]')) { return; }
    var t = e.target;
    if (!t || t === document.body || t === document.documentElement) {
      advSelect(null);
      return;
    }
    e.preventDefault();               /* ni focus, ni curseur texte */
    advSelect(t);
    dragging = { mode: 'move', el: t, sx: e.clientX, sy: e.clientY,
      st: { tx: advStateOf(t).tx, ty: advStateOf(t).ty }, moved: false };
    document.body.classList.add('ed-adv-dragging');
  }, true);

  document.addEventListener('mousemove', function (e) {
    if (!dragging) { return; }
    var dx = e.clientX - dragging.sx;
    var dy = e.clientY - dragging.sy;
    if (dragging.mode === 'resize') {
      dragging.moved = true;
      advResize(dragging.el, dragging.w + dx, dragging.h + dy);
    } else {
      var st = advMap.get(dragging.el);
      if (st) {
        if (dx || dy) { dragging.moved = true; }
        st.tx = dragging.st.tx + dx;
        st.ty = dragging.st.ty + dy;
        advApply(dragging.el);
      }
    }
  });
  document.addEventListener('mouseup', function () {
    if (!dragging) { return; }
    document.body.classList.remove('ed-adv-dragging');
    if (dragging.moved) { notify('input'); }   /* une mutation avance l'état */
    dragging = null;
  });

  document.addEventListener('dblclick', function (e) {
    if (!advOn) { return; }
    var z = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (z) { e.preventDefault(); advEditZone(z); }
  }, true);

  window.addEventListener('resize', advPlace);
  window.addEventListener('scroll', advPlace, true);

  /* consignes du parent */
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.source !== 'ed-app') { return; }
    if (m.kind === 'set-advanced') { setAdvanced(!!m.on); }
  });

  /* ---------- événements ---------- */

  function onKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      notify('ctrl-s');       /* l'éditeur exporte le fichier */
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      notify('ctrl-p');        /* l'éditeur prépare l'export PDF */
      return;
    }
    /* mode avancé : géométrie au clavier (hors édition de texte) */
    if (advOn && advSel && !advEditing()) {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        advRemove(advSel);
        notify('input');
        return;
      }
      if (e.key === 'Escape') { advSelect(null); return; }
      var step = e.shiftKey ? 10 : 1;
      var moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0],
        ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) {
        e.preventDefault();
        advMoveBy(advSel, moves[e.key][0], moves[e.key][1]);
        notify('input');
        return;
      }
    }
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (!zone) { return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      notify('enter-blocked');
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

  /* dépôt glisser-déposer : les événements au-dessus de l'iframe ne
     remontent pas au parent ; on relaie et on transfère le fichier. */
  function onDrop(e) {
    e.preventDefault();
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) {
      try { window.parent.postMessage({ source: 'ed-inject', kind: 'file-drop', file: f }, '*'); }
      catch (err) { /* silencieux */ }
    }
    notify('drag-out');
  }
  document.addEventListener('dragenter', function (e) {
    e.preventDefault();
    notify('drag-in');           /* le parent affiche sa zone de dépôt */
  }, true);
  document.addEventListener('dragover', function (e) { e.preventDefault(); }, true);
  document.addEventListener('dragleave', function (e) {
    if (!e.relatedTarget) { notify('drag-out'); }   /* sortie réelle du document */
  }, true);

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
      body.classList.remove('ed-advanced');
      if (!bodyHadClass && body.getAttribute('class') === '') { body.removeAttribute('class'); }
    }
    var dt = '<!DOCTYPE html>';
    try { if (document.doctype) { dt = new XMLSerializer().serializeToString(document.doctype); } } catch (e) { /* repli */ }
    return dt + '\n' + clone.outerHTML;
  }

  /* Vrai si la structure (tags/classes) a dérivé depuis le marquage.
     En mode avancé, l'utilisateur peut délibérément modifier la structure. */
  function drift() { return computeSkeleton() !== skeleton; }

  function edited() {
    var n = 0;
    zones.forEach(function (z, i) { if (z.textContent !== originals[i]) { n++; } });
    return n;
  }
  function isDirty() { return edited() > 0 || advDirty; }

  document.addEventListener('keydown', onKeydown, true);
  document.addEventListener('paste', onPaste, true);
  document.addEventListener('drop', onDrop, true);
  document.addEventListener('dragover', function (e) { e.preventDefault(); }, true);
  document.addEventListener('input', onInput, true);

  window.LD = { mark: mark, remark: mark, serialize: serialize, drift: drift,
    isDirty: isDirty, edited: edited,
    pageFormat: pageFormat, parsePageSize: parsePageSize,
    zoneCount: function () { return zones.length; },
    advanced: {
      setEnabled: setAdvanced,
      enabled: function () { return advOn; },
      select: advSelect,
      selected: function () { return advSel; },
      moveBy: advMoveBy,
      resize: advResize,
      remove: advRemove,
      dirty: function () { return advDirty; }
    } };

  mark();
})();
