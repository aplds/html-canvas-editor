/* inject.js — script d'édition injecté dans le document rendu (iframe).
   Mode « texte seul » par défaut : seules les zones de texte deviennent
   éditables. Mode « avancé » optionnel : sélection (simple, multiple au
   Maj+clic, lasso à la souris), groupes virtuels, déplacement,
   redimensionnement, suppression, verrouillage ; bibliothèque d'éléments
   (snapshot / insertion de copie) et arbre structurel pour le parent.
   Les groupes et verrous sont des entités de session : aucun trace dans
   le fichier exporté, seuls les styles inline des déplacements restent.
   Tout élément ajouté porte data-ed-injected / data-ed-idx et est retiré
   à la sérialisation. Détecte le format de page déclaré par le fichier. */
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
  var originalsHtml = [];   /* une retouche de mise en forme seule (gras, surbrillance...) doit rendre le document sale, meme sans changement de texte */
  var hadClass = [];      /* par zone : présence d'un attribut class à l'origine */
  var bodyHadClass = false;
  var skeleton = '';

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
    originalsHtml = [];
    hadClass = [];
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
      originalsHtml.push(el.innerHTML);
    }
    /* les zones verrouillées restent non éditables après un re-marquage */
    zones.forEach(function (z) { if (lockedSet.has(z)) { z.setAttribute('contenteditable', 'false'); } });
    bodyHadClass = document.body.hasAttribute('class');
    document.body.classList.add('ed-editing');
    skeleton = computeSkeleton();
    notify('marked', { count: zones.length });
    treeChanged();
  }

  /* mode d'édition d'une zone selon l'état courant */
  function zoneMode() {
    if (advOn) { return 'false'; }
    /* mode riche ("true") partout : Chrome force white-space:pre-wrap sur
       les hôtes "plaintext-only", ce qui rendait visibles les sauts de
       ligne du code source et déplaçait le texte (rendu différent selon
       que le mode avancé était actif). Le mode riche ne force rien ; le
       texte seul est garanti par interception : Entrée bloquée dans une
       zone, collage sans mise en forme, Ctrl+B/I/U sans effet. */
    return 'true';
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
      dims = land
        ? [Math.max(dims[0], dims[1]), Math.min(dims[0], dims[1])]
        : [Math.min(dims[0], dims[1]), Math.max(dims[0], dims[1])];
    }
    return { w: dims[0], h: dims[1] };
  }

  function pageFormat(noFallback) {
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
      /* le filtre porte sur l'attribut (éléments de l'éditeur), pas sur la
         classe : le contenu réel porte ed-zone une fois marqué éditable */
      if (w > 200 && h > 200 && !cands[i].hasAttribute('data-ed-injected')) {
        return { w: w, h: h };
      }
    }
    if (noFallback) { return null; }
    var bw = document.documentElement.scrollWidth || document.body.scrollWidth;
    var bh = document.body.scrollHeight;
    if (bw > 200 && bh > 200) { return { w: bw, h: bh }; }
    return null;
  }

  /* documents à pages empilées : compte les blocs "page-like" de taille
     fixe ; à partir de deux, le fond du document est neutralisé (CSS de
     session, jamais exporté) pour laisser voir le fond du site entre
     les pages, comme sur les côtés */
  function pageBlockEls() {
    var cands = document.querySelectorAll(
      '[class*="page" i],[class*="slide" i],[class*="canvas" i],[class*="sheet" i],' +
      '[id*="page" i],[id*="slide" i],[id*="canvas" i]');
    var out = [];
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (c.hasAttribute && c.hasAttribute('data-ed-injected')) { continue; }
      var st;
      try { st = getComputedStyle(c); } catch (e) { continue; }
      var w = parseFloat(st.width), h = parseFloat(st.height);
      if (w > 200 && h > 200) { out.push(c); }
    }
    return out;
  }
  function pageBlocks() { return pageBlockEls().length; }

  /* hauteur réelle du document : le cadre parent l'épouse, la barre de
     défilement interne disparaît (une seule zone de défilement, celle du site) */
  function docHeight() {
    return Math.max(
      document.documentElement.scrollHeight || 0,
      document.body ? document.body.scrollHeight : 0);
  }
  function notifyHeight() {
    if (guidesEl) { guidesEl.style.height = Math.round(docHeight()) + 'px'; }
    notify('doc-height', { h: docHeight() });
  }

  /* repères A4 (documents au fil continu) : lignes de coupe en session,
     jamais exportées. Sans objet pour les documents à pages empilées,
     dont l'espacement montre déjà la division entre les pages. */
  var guidesEl = null;
  function applyGuides(on) {
    if (guidesEl && guidesEl.parentNode) { guidesEl.parentNode.removeChild(guidesEl); }
    guidesEl = null;
    var f = pageFormat(true) || { w: 794, h: 1123 };
    if (!on || !(f.h > 200 && f.w > 200)) { return; }
    var el = document.createElement('div');
    el.setAttribute('data-ed-injected', '1');
    el.setAttribute('data-ed-guides', '1');
    if (pageBlocks() >= 2) {
      /* pages empilées : traits de coupe aux coins de chaque page */
      el.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:2147483646;';
      var cands = document.querySelectorAll(
        '[class*="page" i],[class*="slide" i],[class*="canvas" i],[class*="sheet" i],' +
        '[id*="page" i],[id*="slide" i],[id*="canvas" i]');
      var px = window.scrollX || 0, py = window.scrollY || 0, LN = 14, TH = 1;
      for (var gi = 0; gi < cands.length; gi++) {
        var gc = cands[gi];
        if (gc.hasAttribute('data-ed-injected')) { continue; }
        var gs;
        try { gs = getComputedStyle(gc); } catch (gerr) { continue; }
        if (!(parseFloat(gs.width) > 200 && parseFloat(gs.height) > 200)) { continue; }
        var gr = gc.getBoundingClientRect();
        var corners = [
          [gr.left, gr.top, 1, 1], [gr.right, gr.top, 0, 1],
          [gr.left, gr.bottom, 1, 0], [gr.right, gr.bottom, 0, 0]
        ];
        corners.forEach(function (cn) {
          [[cn[2] ? 0 : -LN, cn[3] ? 0 : -TH, LN, TH],
           [cn[2] ? 0 : -TH, cn[3] ? 0 : -LN, TH, LN]].forEach(function (dim) {
            var mk = document.createElement('div');
            mk.setAttribute('data-ed-injected', '1');
            mk.style.cssText = 'position:absolute;left:' + (cn[0] + px + dim[0]) + 'px;top:' +
              (cn[1] + py + dim[1]) + 'px;width:' + dim[2] + 'px;height:' + dim[3] +
              'px;background:rgba(22,22,22,.45);';
            el.appendChild(mk);
          });
        });
      }
      if (!el.firstChild) { el.style.display = 'none'; }
    } else {
      /* document continu : lignes de coupe tous les feuillets */
      el.style.cssText =
        'position:absolute;top:0;left:0;right:0;pointer-events:none;z-index:2147483646;' +
        'height:' + Math.round(docHeight()) + 'px;' +
        'background:repeating-linear-gradient(to bottom,transparent 0,transparent ' +
        (f.h - 2) + 'px,rgba(22,22,22,.38) ' + (f.h - 2) + 'px,rgba(22,22,22,.38) ' + f.h + 'px)';
    }
    (document.documentElement || document.body).appendChild(el);
    guidesEl = el;
  }

  /* ---------- communication parent ---------- */

  function notify(kind, data) {
    try { window.parent.postMessage({ source: 'ed-inject', kind: kind, data: data || {} }, '*'); }
    catch (e) { /* silencieux */ }
  }

  /* ---------- mode avancé ---------- */

  var advOn = false;
  var advDirty = false;
  var advSelArr = [];        /* sélection multiple ; primaire = dernier */
  var escGroup = null;       /* sélection à rétablir par Échap (groupe) */
  var advMap = new WeakMap(); /* el -> { tx, ty, orig } : translation ajoutée */
  var dragging = null;
  var band = null;           /* sélection au lasso en cours */
  var boxPool = [];
  var advStyle = null;

  /* groupes virtuels (aucun changement de structure du document) */
  var groups = [];
  var groupSeq = 0;
  var memberGroup = new WeakMap();

  /* verrous : entités de session, jamais exportées */
  var lockedSet = new Set();

  /* arbre structurel partagé avec le parent */
  var treeEls = [];

  /* noms amicaux : dictionnaire tag -> libellé envoyé par la page (i18n),
     noms personnalisés par élément (session, jamais exportés) */
  var NAMES = {};
  var NAME_DEFAULT = 'Bloc';
  var NAME_CHILDREN = '';
  var nameMap = new WeakMap();
  function renameEl(el, name) {
    if (!el) { return; }
    var v = (name || '').trim().slice(0, 60);
    var before = nameMap.has(el) ? nameMap.get(el) : null;
    if (v) { nameMap.set(el, v); } else { nameMap.delete(el); }
    if (v !== before) {
      pushUndo({
        undo: function () { if (before !== null) { nameMap.set(el, before); } else { nameMap.delete(el); } },
        redo: function () { if (v) { nameMap.set(el, v); } else { nameMap.delete(el); } }
      });
    }
    treeChanged();
  }
  function hintOf(el) {
    if (el.children.length) {
      return el.children.length + (NAME_CHILDREN ? ' ' + NAME_CHILDREN : '');
    }
    var txt = (el.textContent || '').trim().replace(/\s+/g, ' ');
    return txt.length > 34 ? txt.slice(0, 33) + '\u2026' : txt;
  }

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
      '.ed-adv-dragging{user-select:none;-webkit-user-select:none;cursor:grabbing}' +
      '.ed-band{position:absolute;border:1px solid #0d6efd;background:rgba(13,110,253,.10);' +
        'pointer-events:none;z-index:2147483645}' +
      '.ed-ctx{position:absolute;z-index:2147483647;background:#fff;color:#282929;' +
        'border:1px solid #c8ccd4;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.25);' +
        'min-width:180px;padding:4px;font:12px/1.4 system-ui,\u0022Segoe UI\u0022,sans-serif}' +
      '.ed-ctx-item{padding:7px 10px;border-radius:5px;cursor:pointer;white-space:nowrap}' +
      '.ed-ctx-item:hover{background:#eef1f5}' +
      '.ed-ctx-danger{color:#c92a2a}';
    document.head.appendChild(advStyle);
  }

  function isLocked(el) {
    var e = el;
    while (e && e !== document.body) {
      if (lockedSet.has(e)) { return true; }
      e = e.parentElement;
    }
    return false;
  }
  function setLockState(el, locked) {
    if (locked) {
      lockedSet.add(el);
      advSelArr = advSelArr.filter(function (x) { return x !== el && !el.contains(x); });
      if (el.matches && el.matches('.ed-zone')) { el.setAttribute('contenteditable', 'false'); }
    } else {
      lockedSet.delete(el);
      if (el.matches && el.matches('.ed-zone')) { el.setAttribute('contenteditable', zoneMode()); }
    }
    updateBoxes();
  }
  function toggleLockEl(el) {
    if (!el) { return; }
    var before = lockedSet.has(el);
    setLockState(el, !before);
    pushUndo({
      undo: function () { if (el.isConnected) { setLockState(el, before); } },
      redo: function () { if (el.isConnected) { setLockState(el, !before); } }
    });
  }

  /* translation ajoutée à un élément (compose avec la transformation d'origine) */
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
  }
  function advPlace() { updateBoxes(); }
  function advMoveBy(el, dx, dy) {
    if (!el) { return; }
    var st = advStateOf(el);
    st.tx += dx; st.ty += dy;
    advApply(el);
    updateBoxes();
  }
  function advMoveAll(dx, dy) {
    advSelArr.forEach(function (el) {
      var st = advStateOf(el);
      st.tx += dx; st.ty += dy;
      advApply(el);
    });
    updateBoxes();
  }
  function advResize(el, w, h) {
    if (!el) { return; }
    var st = advStateOf(el);
    if (!st.resized) { st.resized = true; st.ow = el.style.width || ''; st.oh = el.style.height || ''; }
    el.style.width = Math.max(8, Math.round(w)) + 'px';
    el.style.height = Math.max(8, Math.round(h)) + 'px';
    advDirty = true;
    updateBoxes();
  }
  /* calques : mettre devant / derrière, sans toucher au flux.
     Un élément statique reçoit position: relative (l'empilement ne
     déplace rien), puis un z-index au-dessus ou au-dessous de ses
     frères déjà gradués. Annulable comme toute action. */
  function advOrder(el, front) {
    if (!el || !el.isConnected) { return; }
    var par = el.parentElement;
    function snap() {
      return { position: el.style.position || '', z: el.style.zIndex || '',
        pz: (par && par.style) ? (par.style.zIndex || '') : '' };
    }
    var before = snap();
    var cs = '';
    try { cs = getComputedStyle(el).position; } catch (e) { cs = 'static'; }
    if (cs === 'static' || cs === '') { el.style.position = 'relative'; }
    /* z-index lus sur le style CALCULÉ : les classes CSS du document
       (couches de textes, filigranes) comptent autant que les styles inline */
    var mx = 0, mn = 0, seen = false;
    if (par) {
      [].slice.call(par.children).forEach(function (c) {
        if (c === el) { return; }
        var zz = NaN;
        try { zz = parseFloat(getComputedStyle(c).zIndex); } catch (e) { zz = NaN; }
        if (!isNaN(zz) && zz < 100000) {
          if (!seen) { mx = zz; mn = zz; seen = true; }
          else { mx = Math.max(mx, zz); mn = Math.min(mn, zz); }
        }
      });
    }
    var nz = Math.round(front ? mx + 1 : (seen ? mn - 1 : -1));
    el.style.zIndex = String(nz);
    /* un z-index négatif ne reste visible que dans un contexte d'empilement :
       si le parent positionné n'en crée pas, en poser un sans déplacer le flux */
    if (nz < 0 && par && par.style) {
      var pps = '';
      try { pps = getComputedStyle(par).position; } catch (e) { pps = ''; }
      var ppz = '';
      try { ppz = getComputedStyle(par).zIndex; } catch (e) { ppz = 'auto'; }
      if (pps && pps !== 'static' && (ppz === 'auto' || ppz === '')) {
        par.style.zIndex = '0';
      }
    }
    var after = snap();
    function restore(s) {
      return function () {
        if (!el.isConnected) { return; }
        el.style.position = s.position;
        el.style.zIndex = s.z;
        if (par && par.style) { par.style.zIndex = s.pz; }
        advDirty = true;
        notify('input');
      };
    }
    pushUndo({ undo: restore(before), redo: restore(after) });
    advDirty = true;
    updateBoxes();
    notify('input');
  }
  function advRemove(el) {
    if (!el || !el.parentNode) { return; }
    var g = memberGroup.get(el);
    if (g) {
      g.members.delete(el);
      memberGroup.delete(el);
      if (!g.members.size) { var gi = groups.indexOf(g); if (gi !== -1) { groups.splice(gi, 1); } }
    }
    el.parentNode.removeChild(el);
    advDirty = true;
  }

  /* Réinitialiser un élément : retire la géométrie inline posée par
     l'éditeur (déplacement, taille) et rend les valeurs d'origine. */
  function resetElGeom(el) {
    var st = advMap.get(el);
    if (!st) { return false; }
    if (st.orig) { el.style.transform = st.orig; } else { el.style.removeProperty('transform'); }
    st.tx = 0; st.ty = 0;
    if (st.resized) {
      if (st.ow) { el.style.width = st.ow; } else { el.style.removeProperty('width'); }
      if (st.oh) { el.style.height = st.oh; } else { el.style.removeProperty('height'); }
    }
    advDirty = true;
    updateBoxes();
    return true;
  }
  function resetElement(el) {
    if (!el) { return false; }
    var st = advMap.get(el);
    if (!st) { return false; }
    var b = { tx: st.tx, ty: st.ty, ow: st.ow, oh: st.oh, resized: !!st.resized,
      w: el.style.width || '', h: el.style.height || '' };
    resetElGeom(el);
    notify('input');
    pushUndo({
      undo: function () {
        if (!el.isConnected) { return; }
        var s2 = advStateOf(el);
        s2.tx = b.tx; s2.ty = b.ty; s2.resized = b.resized; s2.ow = b.ow; s2.oh = b.oh;
        if (b.w) { el.style.width = b.w; } else { el.style.removeProperty('width'); }
        if (b.h) { el.style.height = b.h; } else { el.style.removeProperty('height'); }
        advApply(el);
        advDirty = true; updateBoxes();
      },
      redo: function () { if (el.isConnected) { resetElGeom(el); } }
    });
    return true;
  }
  /* suppression dirigée (menu contextuel, arbre) */
  function deleteEl(el) {
    if (!el || isLocked(el)) { return; }
    advSelArr = advSelArr.filter(function (x) { return x !== el && !el.contains(x); });
    var captured = captureRemoval([el]);
    advRemove(el);
    pushUndo({ undo: makeReinsert(captured), redo: makeRemove(captured) });
    updateBoxes();
    notify('input');
  }

  /* cadres de sélection : un par élément, poignée sur le primaire seul */
  function ensureBoxes(n) {
    while (boxPool.length < Math.max(n, 1)) {
      var b = document.createElement('div');
      b.setAttribute('data-ed-injected', '1');
      b.className = 'ed-adv-box';
      var h = document.createElement('div');
      h.setAttribute('data-ed-injected', '1');
      h.className = 'ed-adv-handle';
      b.appendChild(h);
      document.body.appendChild(b);
      boxPool.push(b);
    }
  }
  function updateBoxes() {
    var n = advOn ? advSelArr.length : 0;
    ensureBoxes(n);
    var sx = window.scrollX || window.pageXOffset || 0;
    var sy = window.scrollY || window.pageYOffset || 0;
    boxPool.forEach(function (b, i) {
      var h = b.firstChild;
      if (i < n) {
        var r = advSelArr[i].getBoundingClientRect();
        b.style.display = 'block';
        b.style.left = (r.left + sx) + 'px';
        b.style.top = (r.top + sy) + 'px';
        b.style.width = r.width + 'px';
        b.style.height = r.height + 'px';
        h.style.display = (n === 1) ? 'block' : 'none';
      } else {
        b.style.display = 'none';
        h.style.display = 'none';
      }
    });
    notifySel();
  }

  function primarySel() { return advSelArr.length ? advSelArr[advSelArr.length - 1] : null; }
  function friendlyLabel(el) {
    if (!el) { return ''; }
    if (nameMap.has(el)) { return nameMap.get(el); }
    return NAMES[el.tagName.toLowerCase()] || NAME_DEFAULT;
  }
  function advSelect(el) {
    if (!advOn) { advSelArr = []; escGroup = null; updateBoxes(); return; }
    if (!el || el === document.body || el === document.documentElement ||
        (el.matches && el.matches(NOS)) || isLocked(el)) {
      advSelArr = []; escGroup = null; updateBoxes(); return;
    }
    advSelArr = [el];
    escGroup = null;
    updateBoxes();
  }
  function advSelectSet(arr) {
    if (!advOn) { advSelArr = []; escGroup = null; updateBoxes(); return; }
    advSelArr = (arr || []).filter(function (e) {
      return e && e !== document.body && e !== document.documentElement &&
        !(e.matches && e.matches(NOS)) && !isLocked(e);
    });
    escGroup = null;
    updateBoxes();
  }
  function advToggleInSel(el) {
    var i = advSelArr.indexOf(el);
    if (i !== -1) { advSelArr.splice(i, 1); } else { advSelArr.push(el); }
    escGroup = null;
    updateBoxes();
  }
  /* restreint la sélection à un élément (édition précise au sein d'un groupe) */
  function narrowTo(el) {
    escGroup = advSelArr.slice();
    advSelArr = [el];
    updateBoxes();
  }

  /* groupes : ensembles nommés d'éléments, déplacés ensemble */
  function makeGroup() {
    if (advSelArr.length < 2) { return false; }
    var g = { id: ++groupSeq, members: new Set(advSelArr.slice()) };
    groups.push(g);
    advSelArr.forEach(function (e) { memberGroup.set(e, g); });
    escGroup = null;
    updateBoxes();
    pushUndo({
      undo: function () { if (groups.indexOf(g) !== -1) { dissolveGroup(g); updateBoxes(); } },
      redo: function () {
        if (groups.indexOf(g) === -1) {
          groups.push(g);
          g.members.forEach(function (e) { if (e.isConnected) { memberGroup.set(e, g); } });
          updateBoxes();
        }
      }
    });
    notify('grouped', { id: g.id });
    return true;
  }
  function dissolveGroup(g) {
    g.members.forEach(function (e) { memberGroup.delete(e); });
    var i = groups.indexOf(g);
    if (i !== -1) { groups.splice(i, 1); }
  }
  function ungroup() {
    var g = memberGroup.get(primarySel());
    if (!g) { return false; }
    dissolveGroup(g);
    escGroup = null;
    updateBoxes();
    pushUndo({
      undo: function () {
        if (groups.indexOf(g) === -1) {
          groups.push(g);
          g.members.forEach(function (e) { if (e.isConnected) { memberGroup.set(e, g); } });
          updateBoxes();
        }
      },
      redo: function () { if (groups.indexOf(g) !== -1) { dissolveGroup(g); updateBoxes(); } }
    });
    notify('ungrouped', {});
    return true;
  }
  function selectionIsGroup() {
    if (!advSelArr.length) { return false; }
    var g = memberGroup.get(primarySel());
    if (!g || g.members.size !== advSelArr.length) { return false; }
    for (var i = 0; i < advSelArr.length; i++) {
      if (memberGroup.get(advSelArr[i]) !== g) { return false; }
    }
    return true;
  }

  function notifySel() {
    var g = advSelArr.length ? memberGroup.get(primarySel()) : null;
    notify('adv-sel', {
      n: advSelArr.length,
      groupable: advSelArr.length > 1,
      inGroup: !!g,
      isGroup: selectionIsGroup(),
      label: advSelArr.length ? friendlyLabel(primarySel()) : ''
    });
    treeChanged();
    notifyProps();
    notifyLayers();
  }

  /* ---------- undo / redo global (actions structurelles) ----------

     Pile d'entrées { undo: fn, redo: fn }. Les retouches de texte dans une
     zone restent à l'annulation native du navigateur (mot à mot) :
     Ctrl+Z n'est intercepté que hors d'une zone en cours d'édition, et
     seulement tant qu'il reste une action structurelle à annuler. */
  var UNDO_MAX = 100;
  var undoStack = [];
  var redoStack = [];
  var keyMoveAt = 0;
  var keyResizeAt = 0;
  function pushUndo(entry) {
    if (!entry) { return; }
    undoStack.push(entry);
    if (undoStack.length > UNDO_MAX) { undoStack.shift(); }
    redoStack = [];
  }
  function afterStructural() {
    advSelArr = advSelArr.filter(function (x) { return x && x.isConnected && !isLocked(x); });
    escGroup = null;
    advDirty = true;
    mark();
    updateBoxes();
    treeChanged();
    notify('input');
    notify('marked');
  }
  function applyUndo() {
    var u = undoStack.pop();
    if (!u) { return false; }
    u.undo();
    redoStack.push(u);
    afterStructural();
    return true;
  }
  function applyRedo() {
    var u = redoStack.pop();
    if (!u) { return false; }
    u.redo();
    undoStack.push(u);
    afterStructural();
    return true;
  }
  /* positions { el, tx, ty } : rétablir un déplacement (annulable) */
  function applyPositions(list) {
    return function () {
      list.forEach(function (it) {
        if (!it.el || !it.el.isConnected) { return; }
        var st = advStateOf(it.el);
        st.tx = it.tx; st.ty = it.ty;
        advApply(it.el);
      });
      advDirty = true;
      updateBoxes();
    };
  }
  function snapshotPositions(list) {
    return list.map(function (el) {
      var st = advStateOf(el);
      return { el: el, tx: st.tx, ty: st.ty };
    });
  }
  /* tailles { el, w, h } : rétablir un redimensionnement (annulable) */
  function applySizes(list) {
    return function () {
      list.forEach(function (it) {
        if (!it.el || !it.el.isConnected) { return; }
        if (it.w) { it.el.style.width = it.w; } else { it.el.style.removeProperty('width'); }
        if (it.h) { it.el.style.height = it.h; } else { it.el.style.removeProperty('height'); }
      });
      advDirty = true;
      updateBoxes();
    };
  }
  function snapshotSizes(list) {
    return list.map(function (el) {
      return { el: el, w: el.style.width || '', h: el.style.height || '' };
    });
  }
  /* taille courante : rendu réel, sinon la valeur inline (tests sans moteur) */
  function boxSize(el) {
    return { w: el.offsetWidth || parseFloat(el.style.width) || 0,
      h: el.offsetHeight || parseFloat(el.style.height) || 0 };
  }
  /* réinsertion d'éléments retirés (parent, voisin et groupe capturés) */
  function captureRemoval(list) {
    return list.filter(function (el) { return el && el.parentNode; }).map(function (el) {
      return { el: el, parent: el.parentNode, next: el.nextSibling, g: memberGroup.get(el) };
    });
  }
  function makeReinsert(captured) {
    return function () {
      captured.forEach(function (c) {
        if (!c.el.isConnected && c.parent && c.parent.isConnected) {
          c.parent.insertBefore(c.el, (c.next && c.next.isConnected) ? c.next : null);
        }
        if (c.g && groups.indexOf(c.g) !== -1) { c.g.members.add(c.el); memberGroup.set(c.el, c.g); }
      });
    };
  }
  function makeRemove(captured) {
    return function () {
      captured.forEach(function (c) { if (c.el.isConnected) { advRemove(c.el); } });
    };
  }

  /* ---------- arbre structurel ---------- */

  /* arbre pliable : tout est plié par défaut ; ne se déplient que les
     branches ouvertes explicitement (ou révélées par la sélection).
     État de session, jamais exporté. */
  var openSet = new WeakSet();
  function treeKids(el) {
    var out = [];
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i];
      if (c.hasAttribute('data-ed-injected')) { continue; }
      if (c.matches && c.matches(NOS)) { continue; }
      out.push(c);
    }
    return out;
  }
  /* déplier / replier tout (boutons du panneau Structure) */
  function expandAllTree() {
    document.body.querySelectorAll('*').forEach(function (el) {
      if (!el.hasAttribute('data-ed-injected') && !(el.matches && el.matches(NOS))) {
        openSet.add(el);
      }
    });
    treeChanged();
  }
  function foldAllTree() {
    openSet = new WeakSet();   /* tout se replie ; la sélection révèle son chemin */
    treeChanged();
  }

  /* sélectionner un élément dans la page déplie le chemin qui y mène */
  function revealSel() {
    advSelArr.forEach(function (el) {
      var p = el && el.parentElement;
      while (p && p !== document.body) {
        if (!p.hasAttribute('data-ed-injected') && !(p.matches && p.matches(NOS))) {
          openSet.add(p);
        }
        p = p.parentElement;
      }
    });
  }

  /* nœuds de l'arbre : noms amicaux (traduits), numérotés si doublons
     (numérotation stable sur tout le document, indépendante du pliage),
     nom personnalisé prioritaire, aperçu du contenu en second */
  function buildTreeNodes() {
    var counts = {}, seen = {}, number = new WeakMap();
    var all = document.body.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.hasAttribute('data-ed-injected') || el.matches(NOS) || nameMap.has(el)) { continue; }
      var b = NAMES[el.tagName.toLowerCase()] || NAME_DEFAULT;
      counts[b] = (counts[b] || 0) + 1;
    }
    for (var j = 0; j < all.length; j++) {
      var e1 = all[j];
      if (e1.hasAttribute('data-ed-injected') || e1.matches(NOS) || nameMap.has(e1)) { continue; }
      var b1 = NAMES[e1.tagName.toLowerCase()] || NAME_DEFAULT;
      seen[b1] = (seen[b1] || 0) + 1;
      number.set(e1, counts[b1] > 1 ? b1 + ' ' + seen[b1] : b1);
    }
    revealSel();
    var rows = [];
    (function walk(parent, depth) {
      treeKids(parent).forEach(function (c) {
        rows.push({ e: c, d: depth });
        if (openSet.has(c)) { walk(c, depth + 1); }
      });
    })(document.body, 0);
    treeEls = rows.map(function (r) { return r.e; });
    return rows.map(function (r) {
      var e = r.e;
      var g = memberGroup.get(e);
      var custom = nameMap.has(e);
      return {
        tag: e.tagName.toLowerCase(),
        name: custom ? nameMap.get(e)
          : (number.get(e) || NAMES[e.tagName.toLowerCase()] || NAME_DEFAULT),
        custom: custom,
        hint: hintOf(e),
        depth: r.d,
        kids: treeKids(e).length > 0,
        open: openSet.has(e),
        locked: lockedSet.has(e),
        sel: advSelArr.indexOf(e) !== -1,
        group: g ? g.id : 0
      };
    });
  }
  function treeChanged() {
    notify('tree-changed', { nodes: buildTreeNodes(), selCount: advSelArr.length });
  }

  /* ---------- propriétés de la sélection (panneau latéral) ---------- */

  var ED_SVGNS = 'http://www.w3.org/2000/svg';
  function svgRootOf(el) {
    if (!el) { return null; }
    if (el.namespaceURI === ED_SVGNS && el.tagName && el.tagName.toLowerCase() === 'svg') { return el; }
    return el.closest ? el.closest('svg') : null;
  }
  function isSvgish(el) { return !!svgRootOf(el); }
  function rgbToHexStr(v) {
    if (!v) { return ''; }
    var s = String(v).trim();
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s);
    if (m) {
      function h(x) { var t = parseInt(x, 10).toString(16); return t.length < 2 ? '0' + t : t; }
      return '#' + h(m[1]) + h(m[2]) + h(m[3]);
    }
    return /^#[0-9a-f]{3,8}$/i.test(s) ? s : '';
  }
  /* instantané des propriétés éditables, pour le panneau du parent */
  function propsOf(el) {
    if (!el || !el.isConnected) { return null; }
    var svg = isSvgish(el);
    var cs = null;
    try { cs = getComputedStyle(el); } catch (e) { cs = null; }
    var p = {
      svg: svg,
      opacity: cs ? String(cs.opacity) : '1',
      color: rgbToHexStr(cs ? cs.color : ''),
      bg: '', radius: '0', bw: '0', bc: ''
    };
    if (svg) {
      var host = svgRootOf(el);
      var r = host ? host.querySelector('rect') : null;
      p.radius = r ? String(parseFloat(r.getAttribute('rx')) || 0) : '0';
      p.bw = cs ? String(parseFloat(cs.strokeWidth) || 0) : '0';
      p.bc = rgbToHexStr(cs ? cs.stroke : '');
      if (p.bc === '#000000' && !el.style.stroke) { p.bc = ''; }
    } else {
      var bgSet = cs && cs.backgroundColor &&
        !/rgba?\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/i.test(cs.backgroundColor);
      p.bg = bgSet ? rgbToHexStr(cs.backgroundColor) : '';
      var bnone = !cs || cs.borderTopStyle === 'none';
      p.radius = cs ? String(parseFloat(cs.borderTopLeftRadius) || 0) : '0';
      p.bw = bnone ? '0' : String(parseFloat(cs.borderTopWidth) || 0);
      p.bc = bnone ? '' : rgbToHexStr(cs.borderTopColor);
    }
    return p;
  }
  /* application d'une propriété : le style reste inline (visible dans l'export) */
  function applyProp(el, prop, value) {
    if (!el) { return; }
    var host = svgRootOf(el);
    var w;
    if (prop === 'opacity') {
      el.style.opacity = (value === '' || value === '1') ? '' : String(value);
    } else if (prop === 'color') {
      el.style.color = String(value || '');
      if (host) {
        host.querySelectorAll('[fill]').forEach(function (n) {
          var f = n.getAttribute('fill') || '';
          if (f && f !== 'none' && f !== 'currentColor' && !/^url/i.test(f)) {
            n.setAttribute('fill', String(value || ''));
          }
        });
      }
    } else if (prop === 'bg') {
      el.style.backgroundColor = String(value || '');
    } else if (prop === 'radius') {
      var r = host ? host.querySelector('rect') : null;
      if (r) {
        if (value === '' || value == null || parseFloat(value) === 0) {
          r.removeAttribute('rx'); r.removeAttribute('ry');
        } else { r.setAttribute('rx', String(value)); r.setAttribute('ry', String(value)); }
      } else {
        el.style.borderRadius = (parseFloat(value) || 0) > 0 ? (parseFloat(value) + 'px') : '';
      }
    } else if (prop === 'bw') {
      w = parseFloat(value) || 0;
      if (host) {
        el.style.strokeWidth = w > 0 ? w + 'px' : '';
        if (w <= 0) { el.style.stroke = ''; }
        else if (!el.style.stroke) { el.style.stroke = 'currentColor'; }
      } else {
        if (w > 0) {
          el.style.borderWidth = w + 'px';
          if (!el.style.borderStyle || el.style.borderStyle === 'none') { el.style.borderStyle = 'solid'; }
          if (!el.style.borderColor) { el.style.borderColor = 'currentColor'; }
        } else { el.style.borderWidth = ''; el.style.borderStyle = ''; }
      }
    } else if (prop === 'bc') {
      if (host) {
        el.style.stroke = String(value || '');
        if (value && !el.style.strokeWidth) { el.style.strokeWidth = '2px'; }
      } else if (value) {
        el.style.borderColor = String(value);
        if (!el.style.borderStyle || el.style.borderStyle === 'none') { el.style.borderStyle = 'solid'; }
        if (!parseFloat(el.style.borderWidth)) { el.style.borderWidth = '1px'; }
      } else { el.style.borderColor = ''; }
    }
  }
  /* édition réversible : la session capture l'état avant retouche, le
     relâchement du contrôle (change) pousse l'annulation globale */
  var propEdit = null;
  function propSnapshot(el) {
    var host = svgRootOf(el);
    var r = host ? host.querySelector('rect') : null;
    var fills = [];
    if (host) {
      host.querySelectorAll('[fill]').forEach(function (n) {
        var f = n.getAttribute('fill') || '';
        if (f && f !== 'none' && f !== 'currentColor' && !/^url/i.test(f)) { fills.push([n, f]); }
      });
    }
    return { el: el, css: el.style.cssText, rx: r ? (r.getAttribute('rx') || null) : null,
      ry: r ? (r.getAttribute('ry') || null) : null, fills: fills };
  }
  function propRestore(s) {
    s.el.style.cssText = s.css;
    var host = svgRootOf(s.el);
    var r = host ? host.querySelector('rect') : null;
    if (r) {
      if (s.rx == null) { r.removeAttribute('rx'); } else { r.setAttribute('rx', s.rx); }
      if (s.ry == null) { r.removeAttribute('ry'); } else { r.setAttribute('ry', s.ry); }
    }
    (s.fills || []).forEach(function (pa) { pa[0].setAttribute('fill', pa[1]); });
    updateBoxes();
  }
  function propSig(s) {
    return s.css + '|' + (s.rx == null ? '' : s.rx) + '|' +
      s.fills.map(function (p) { return p[1]; }).join(',');
  }
  function propSession(el) {
    if (propEdit && propEdit.el === el) { return; }
    propEdit = propSnapshot(el);
  }
  function propCommit() {
    if (!propEdit) { return; }
    var before = propEdit;
    var after = propSnapshot(before.el);
    propEdit = null;
    if (propSig(before) === propSig(after)) { return; }
    pushUndo({
      undo: function () { propRestore(before); advDirty = true; },
      redo: function () { propRestore(after); advDirty = true; }
    });
    advDirty = true;
    notify('input');
  }
  function notifyProps() {
    notify('adv-props', advSelArr.length === 1 ? propsOf(advSelArr[0]) : null);
  }

  /* ---------- calques : éléments posés et filigranes, visibilité et ordre ---------- */

  var layerEls = [];
  function collectLayers() {
    var list = [];
    try {
      document.querySelectorAll('svg.forme-agro, [data-ed-layer="1"]').forEach(function (elm) {
        if (elm.closest('[data-ed-injected]')) { return; }
        if (list.indexOf(elm) === -1) { list.push(elm); }
      });
    } catch (e) { /* repli : liste vide */ }
    layerEls = list;
    var selSet = new Set(advSelArr);
    return list.map(function (elm, i) {
      return {
        i: i,
        name: elm.getAttribute('data-ed-name') || friendlyLabel(elm) || String(elm.tagName || '').toLowerCase(),
        tag: elm.namespaceURI === ED_SVGNS ? 'svg' : String(elm.tagName || '').toLowerCase(),
        hidden: elm.style.display === 'none',
        selected: selSet.has(elm)
      };
    });
  }
  function notifyLayers() {
    notify('adv-layers', { layers: collectLayers() });
  }
  function toggleLayer(i) {
    var elm = layerEls[i];
    if (!elm) { return; }
    if (elm.style.display === 'none') {
      elm.style.display = '';
      elm.removeAttribute('data-ed-hidden');
    } else {
      elm.style.display = 'none';
      elm.setAttribute('data-ed-hidden', '1');
    }
    advDirty = true;
    updateBoxes();
    notify('input');
    notifyLayers();
    treeChanged();
  }
  function selectLayer(i) {
    var elm = layerEls[i];
    if (!elm || elm.style.display === 'none') { return; }
    advSelect(elm);
    try { elm.scrollIntoView({ block: 'center' }); } catch (e) { /* silencieux */ }
  }
  function orderLayer(i, front) {
    var elm = layerEls[i];
    if (!elm) { return; }
    advOrder(elm, !!front);
    notifyLayers();
  }
  function renameLayer(i, name) {
    var elm = layerEls[i];
    var nm = String(name || '').trim();
    if (!elm || !nm) { return; }
    elm.setAttribute('data-ed-name', nm);
    try { nameMap.set(elm, nm); } catch (e) { /* silencieux */ }
    advDirty = true;
    notify('input');
    notifyLayers();
    treeChanged();
  }

  /* ---------- bibliothèque d'éléments ---------- */

  function snapshotEl(el) {
    if (!el) { return null; }
    var c = el.cloneNode(true);
    c.removeAttribute('data-ed-idx');
    c.removeAttribute('contenteditable');
    if (c.classList) {
      c.classList.remove('ed-zone');
      if ((c.getAttribute('class') || '') === '') { c.removeAttribute('class'); }
    }
    return c.outerHTML;
  }
  function insertElementHtml(html) {
    if (!html) { return null; }
    var frag;
    try { frag = document.createRange().createContextualFragment(html); }
    catch (err) {
      var d = document.createElement('div');
      d.innerHTML = html;
      frag = document.createDocumentFragment();
      while (d.firstChild) { frag.appendChild(d.firstChild); }
    }
    var first = frag.firstElementChild || null;
    var tops = [].slice.call(frag.children);   /* annulation : nœuds racine insérés */
    var anchor = primarySel();
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(frag, anchor.nextSibling);
    } else {
      document.body.appendChild(frag);
    }
    var placed = tops.map(function (n) {
      return { el: n, parent: n.parentNode, next: n.nextSibling, g: null };
    });
    if (placed.length) {
      pushUndo({ undo: makeRemove(placed), redo: makeReinsert(placed) });
    }
    advDirty = true;
    mark();                          /* les textes de la copie deviennent éditables */
    if (first && advOn) { advSelArr = [first]; escGroup = null; }
    updateBoxes();
    notify('input');
    return first;
  }

  /* l'ancêtre positionné le plus proche du point de dépôt : c'est lui
     qui sert d'origine aux coordonnées absolues d'une forme posée.
     Aucun n'existe : la forme rejoint le corps du document, repère (0, 0).
     Le document n'est JAMAIS modifié pour l'accueillir. */
  function shapeAnchor(x, y) {
    var el = null;
    try {
      el = (typeof document.elementFromPoint === 'function') ?
        document.elementFromPoint(x, y) : null;
    } catch (e) { el = null; }
    var p = el;
    while (p && p !== document.body && p !== document.documentElement) {
      var ps = '';
      try { ps = getComputedStyle(p).position; } catch (e) { ps = ''; }
      if (ps && ps !== 'static') { return p; }
      p = p.parentElement;
    }
    return null;
  }
  /* une forme (SVG) déposée devient un objet posé : position absolue
     dans son conteneur positionné le plus proche (sinon le corps),
     centrée sur le point de dépôt, AU-DESSUS du contenu existant.
     Le reste rejoint le flux et est seulement translaté. */
  function placeShape(el, x, y) {
    el.setAttribute('data-ed-layer', '1');   /* devient un calque */
    var anchor = shapeAnchor(x, y);
    var host = anchor || document.body;
    el.style.position = 'absolute';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.margin = '0';
    host.appendChild(el);
    var r = el.getBoundingClientRect();
    var ref = anchor ? host.getBoundingClientRect() : { left: 0, top: 0 };
    el.style.left = Math.round((x || 0) - ref.left - r.width / 2) + 'px';
    el.style.top = Math.round((y || 0) - ref.top - r.height / 2) + 'px';
    /* calque le plus haut du conteneur : la forme est visible dès le dépôt
     (z-index lus sur le style calculé, classes CSS comprises) */
    var mz = 0;
    try {
      [].slice.call(host.children).forEach(function (c) {
        if (c === el || !c.style) { return; }
        var zz = parseFloat(getComputedStyle(c).zIndex);
        /* valeurs plausibles uniquement : les moteurs renvoient parfois
           un sentinelle (auto, max entier) pour un z-index non posé */
        if (!isNaN(zz) && zz > mz && zz < 100000) { mz = zz; }
      });
    } catch (e) { /* repli */ }
    el.style.zIndex = String(Math.round(mz) + 1);
    var placed = [{ el: el, parent: el.parentNode, next: el.nextSibling, g: null }];
    pushUndo({ undo: makeRemove(placed), redo: makeReinsert(placed) });
    advSelect(el);
    advDirty = true;
    updateBoxes();
    notify('input');
    return el;
  }
  /* dépôt d'un élément de la bibliothèque : insertion au point visé,
     repositionné par translation (annulable par l'insertion elle-même) */
  function insertAtHtml(html, x, y) {
    if (!advOn) { return null; }
    var probe = document.createElement('div');
    probe.innerHTML = html;
    var first = probe.firstElementChild || null;
    if (!first) { return null; }
    if (first.namespaceURI === 'http://www.w3.org/2000/svg') {
      probe.removeChild(first);
      return placeShape(first, x, y);
    }
    first = insertElementHtml(html);
    if (!first) { return null; }
    first.setAttribute('data-ed-layer', '1');   /* devient un calque */
    var r = first.getBoundingClientRect();
    var st = advStateOf(first);
    st.tx += (x || 0) - r.left;
    st.ty += (y || 0) - r.top;
    advApply(first);
    advDirty = true;
    updateBoxes();
    notify('input');
    return first;
  }

  /* double-clic : édition ponctuelle d'une zone, ou entrée dans un groupe */
  function advEditZone(z) {
    var mode = 'true';   /* cf. zoneMode : jamais plaintext-only (pre-wrap forcé) */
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
    if (advOn) { hideSelBar(); advEnsureStyle(); }
    document.body.classList.toggle('ed-advanced', advOn);
    zones.forEach(function (z) { z.setAttribute('contenteditable', zoneMode()); });
    lockedSet.forEach(function (lz) {
      if (lz.isConnected && lz.matches && lz.matches('.ed-zone')) { lz.setAttribute('contenteditable', 'false'); }
    });
    if (!advOn) { advSelArr = []; escGroup = null; }
    updateBoxes();
    notify('advanced', { on: advOn });
  }

  /* ---------- souris : sélection, lasso, glissement ---------- */

  var bandEl = null;
  function ensureBand() {
    if (!bandEl || !bandEl.isConnected) {
      bandEl = document.createElement('div');
      bandEl.setAttribute('data-ed-injected', '1');
      bandEl.className = 'ed-band';
      document.body.appendChild(bandEl);
    }
    bandEl.style.display = 'block';
  }
  function placeBand(sx, sy, dx, dy) {
    var px = window.scrollX || 0, py = window.scrollY || 0;
    bandEl.style.left = (Math.min(sx, sx + dx) + px) + 'px';
    bandEl.style.top = (Math.min(sy, sy + dy) + py) + 'px';
    bandEl.style.width = Math.abs(dx) + 'px';
    bandEl.style.height = Math.abs(dy) + 'px';
  }
  function bandRect(sx, sy, dx, dy) {
    return { x: Math.min(sx, sx + dx), y: Math.min(sy, sy + dy), w: Math.abs(dx), h: Math.abs(dy) };
  }

  /* ---------- menu contextuel (clic droit) ---------- */

  var ctxLabels = { reset: 'Réinitialiser l\u2019élément', lock: 'Verrouiller', unlock: 'Déverrouiller', del: 'Supprimer',
    front: 'Mettre devant', back: 'Mettre derrière',
    linkEdit: 'Modifier l\u2019adresse du lien', linkOpen: 'Ouvrir le lien dans un onglet',
    linkUnwrap: 'Retirer le lien (conserver le texte)',
    linkPrompt: 'Adresse du lien (laisser vide pour la retirer)' };
  /* barre de selection : libelles + palette de surbrillance (remplacee par la
     palette du document des que le parent l'envoie) */
  var selLabels = { bold: 'Gras', italic: 'Italique', underline: 'Soulign\u00e9',
    strike: 'Barr\u00e9', highlight: 'Surbrillance', hlOff: 'Retirer la surbrillance',
    comment: 'Commenter' };
  var selPalette = ['#282929', '#595959', '#a6a6a6', '#d9d9d9', '#ffffff', '#1a5c8a', '#3fb498', '#b03a2e'];
  var ctxMenu = null;
  function closeCtx() {
    if (ctxMenu && ctxMenu.isConnected) { ctxMenu.remove(); }
    ctxMenu = null;
  }
  function showCtx(x, y, target) {
    closeCtx();
    var m = document.createElement('div');
    m.setAttribute('data-ed-injected', '1');
    m.className = 'ed-ctx';
    var items = [
      { label: ctxLabels.reset, fn: function () { resetElement(target); } },
      { label: ctxLabels.front, fn: function () { advOrder(target, true); } },
      { label: ctxLabels.back, fn: function () { advOrder(target, false); } },
      { label: lockedSet.has(target) ? ctxLabels.unlock : ctxLabels.lock, fn: function () { toggleLockEl(target); } },
      { label: ctxLabels.del, fn: function () { deleteEl(target); }, danger: true }
    ];
    items.forEach(function (it) {
      var b = document.createElement('div');
      b.setAttribute('data-ed-injected', '1');
      b.className = 'ed-ctx-item' + (it.danger ? ' ed-ctx-danger' : '');
      b.textContent = it.label;
      b.addEventListener('mousedown', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        closeCtx();
        it.fn();
      });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var px = window.scrollX || 0, py = window.scrollY || 0;
    m.style.left = (x + px) + 'px';
    m.style.top = (y + py) + 'px';
    ctxMenu = m;
  }

  /* ---------- hyperliens : jamais de navigation, édition sur place ---------- */

  /* modifier l\u2019adresse d\u2019un lien (annulable) ; url null = retirer l\u2019adresse */
  function setLinkHref(a, url) {
    var old = a.getAttribute('href');
    if (old === url) { return; }
    function set(v) {
      return function () {
        if (!a || !a.isConnected) { return; }
        if (v === null || v === '') { a.removeAttribute('href'); }
        else { a.setAttribute('href', v); }
        advDirty = true;
        notify('input');
      };
    }
    pushUndo({ undo: set(old), redo: set(url) });
    set(url)();
  }

  /* retirer le lien en conservant son contenu visible (annulable) */
  function unwrapLink(a) {
    if (!a || !a.parentNode) { return; }
    var captured = captureRemoval([a])[0];
    if (!captured) { return; }
    var kids = [];
    while (a.firstChild) { kids.push(a.firstChild); a.parentNode.insertBefore(a.firstChild, a); }
    advRemove(a);
    pushUndo({
      undo: function () {
        if (!captured.parent.isConnected || !captured.el) { return; }
        captured.parent.insertBefore(captured.el, captured.next);
        kids.forEach(function (k) {
          if (k.isConnected && k.parentNode) { captured.el.appendChild(k); }
        });
        advDirty = true;
        updateBoxes();
      },
      redo: function () {
        if (!captured.el || !captured.el.parentNode) { return; }
        var lka = captured.el;
        kids.forEach(function (k) {
          if (k.isConnected && k.parentNode) { lka.parentNode.insertBefore(k, lka); }
        });
        advRemove(lka);
        updateBoxes();
      }
    });
    afterStructural();
  }

  function editLinkHref(a) {
    var cur = a.getAttribute('href') || '';
    var v = null;
    try { v = window.prompt(ctxLabels.linkPrompt, cur); } catch (err) { v = null; }
    if (v === null) { return; }
    v = v.trim();
    setLinkHref(a, v === '' ? null : v);
  }

  /* menu contextuel du lien (double-clic, tous modes) */
  function showLinkMenu(a, x, y) {
    advEnsureStyle();
    closeCtx();
    var m = document.createElement('div');
    m.setAttribute('data-ed-injected', '1');
    m.className = 'ed-ctx';
    var items = [
      { label: ctxLabels.linkEdit, fn: function () { editLinkHref(a); } },
      { label: ctxLabels.linkOpen, fn: function () {
          var href = a.getAttribute('href') || '';
          if (href) { try { window.open(href, '_blank', 'noopener'); } catch (err) { /* silencieux */ } }
        } },
      { label: ctxLabels.linkUnwrap, fn: function () { unwrapLink(a); }, danger: true }
    ];
    items.forEach(function (it) {
      var b = document.createElement('div');
      b.setAttribute('data-ed-injected', '1');
      b.className = 'ed-ctx-item' + (it.danger ? ' ed-ctx-danger' : '');
      b.textContent = it.label;
      b.addEventListener('mousedown', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        closeCtx();
        it.fn();
      });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var px = window.scrollX || 0, py = window.scrollY || 0;
    m.style.left = (x + px) + 'px';
    m.style.top = (y + py) + 'px';
    ctxMenu = m;
  }

  /* un clic sur un lien ne navigue jamais : il laisse le curseur d\u2019édition
     là où le mousedown l'a posé, le texte visible reste éditable. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) { return; }
    if (t.closest('[data-ed-injected]')) { return; }
    var a = t.closest('a');
    if (a) { e.preventDefault(); }
  }, true);

  /* ---------- guides d'alignement magnétiques (déplacement à la souris) ---------- */

  var SNAP_PX = 6;                /* tolérance d'aimantation */
  var alignGuideEl = null;

  /* noyau pur : ancres de la sélection contre repères du document.
     Renvoie { dx, dy, lines } : ajustement à appliquer au déplacement et
     lignes à tracer (v = verticale à x, h = horizontale à y). */
  function snapCore(ax, ay, edges) {
    var res = { dx: 0, dy: 0, lines: [] };
    var pick = function (anchors, edgeList) {
      var best = null;
      for (var i = 0; i < anchors.length; i++) {
        for (var j = 0; j < edgeList.length; j++) {
          var d = edgeList[j] - anchors[i];
          if (Math.abs(d) <= SNAP_PX && (!best || Math.abs(d) < Math.abs(best.d))) {
            best = { d: d, at: edgeList[j] };
          }
        }
      }
      return best;
    };
    var bx = pick(ax, edges.x), by = pick(ay, edges.y);
    if (bx) { res.dx = bx.d; res.lines.push({ v: bx.at }); }
    if (by) { res.dy = by.d; res.lines.push({ h: by.at }); }
    return res;
  }

  /* repères possibles au départ du glissement : bords, centres et
     milieux de tous les éléments visibles, plus les bords de page. */
  function snapEdges(sel) {
    var edges = { x: [], y: [] };
    var all = document.querySelectorAll('body *');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.hasAttribute && el.hasAttribute('data-ed-injected')) { continue; }
      var skip = false;
      for (var j = 0; j < sel.length; j++) {
        var s = sel[j];
        if (el === s || s.contains(el) || el.contains(s)) { skip = true; break; }
      }
      if (skip) { continue; }
      var cs;
      try { cs = getComputedStyle(el); } catch (err) { continue; }
      if (cs.display === 'none' || cs.visibility === 'hidden') { continue; }
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) { continue; }
      edges.x.push(r.left, r.left + r.width / 2, r.right);
      edges.y.push(r.top, r.top + r.height / 2, r.bottom);
    }
    var W = (document.documentElement && document.documentElement.clientWidth) || 794;
    edges.x.push(0, W / 2, W);
    return edges;
  }

  /* aimantation de la sélection en cours de glissement */
  function snapSelection(sel, edges) {
    if (!sel.length || !edges) { return { dx: 0, dy: 0, lines: [] }; }
    var l = Infinity, tp = Infinity, rt = -Infinity, bt = -Infinity;
    sel.forEach(function (el) {
      var r = el.getBoundingClientRect();
      l = Math.min(l, r.left); tp = Math.min(tp, r.top);
      rt = Math.max(rt, r.right); bt = Math.max(bt, r.bottom);
    });
    return snapCore([l, (l + rt) / 2, rt], [tp, (tp + bt) / 2, bt], edges);
  }

  /* tracé des lignes d'alignement (session uniquement) */
  function drawAlignGuides(lines) {
    if (alignGuideEl && alignGuideEl.isConnected) { alignGuideEl.remove(); }
    alignGuideEl = null;
    if (!lines || !lines.length) { return; }
    var g = document.createElement('div');
    g.setAttribute('data-ed-injected', '1');
    g.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:2147483645;';
    lines.forEach(function (ln) {
      var d = document.createElement('div');
      d.setAttribute('data-ed-injected', '1');
      d.style.cssText = (ln.v !== undefined) ?
        ('position:absolute;left:' + ln.v + 'px;top:0;bottom:0;width:1px;background:#ff2d78;') :
        ('position:absolute;top:' + ln.h + 'px;left:0;right:0;height:1px;background:#ff2d78;');
      g.appendChild(d);
    });
    (document.documentElement || document.body).appendChild(g);
    alignGuideEl = g;
  }

  document.addEventListener('contextmenu', function (e) {
    if (!advOn) { return; }              /* menu navigateur en mode texte seul */
    if (e.target && e.target.closest && e.target.closest('[data-ed-injected]')) {
      e.preventDefault();
      closeCtx();
      return;
    }
    var t = e.target;
    /* clic droit dans une forme SVG : viser la forme entière */
    if (t && t.closest) {
      var svCtx = t.closest('svg');
      if (svCtx) { t = svCtx; }
    }
    if (!t || t === document.body || t === document.documentElement) { closeCtx(); return; }
    e.preventDefault();
    if (isLocked(t)) { advSelArr = []; escGroup = null; updateBoxes(); return; }
    advSelArr = [t];
    escGroup = null;
    updateBoxes();
    showCtx(e.clientX, e.clientY, t);
  }, true);
  document.addEventListener('mousedown', function (e) {
    if (ctxMenu && !(e.target && e.target.closest && e.target.closest('.ed-ctx'))) { closeCtx(); }
  }, true);

  document.addEventListener('mousedown', function (e) {
    if (!advOn) { return; }
    if (e.button !== 0) { return; }     /* clic droit : réservé au menu */
    /* poignée : redimensionnement (sélection simple uniquement) */
    if (e.target && e.target.closest && e.target.closest('.ed-adv-handle') && advSelArr.length === 1) {
      e.preventDefault();
      var r0 = primarySel().getBoundingClientRect();
      var ps = primarySel();
      dragging = { mode: 'resize', el: ps, sx: e.clientX, sy: e.clientY,
        w: r0.width, h: r0.height, moved: false,
        sw: ps.style.width || '', sh: ps.style.height || '' };
      document.body.classList.add('ed-adv-dragging');
      return;
    }
    if (e.target && e.target.closest && e.target.closest('[data-ed-injected]')) { return; }
    /* Alt+clic : attraper l'élément situé dessous (superpositions),
       chaque pression supplémentaire descend d'un cran puis reboucle. */
    if (e.altKey) {
      e.preventDefault();
      var stack = (typeof document.elementsFromPoint === 'function') ?
        document.elementsFromPoint(e.clientX, e.clientY) : [];
      var pickables = stack.filter(function (x) {
        return x && x !== document.body && x !== document.documentElement &&
          x !== document.head && !(x.closest && x.closest('[data-ed-injected]')) &&
          !isLocked(x);
      });
      if (!pickables.length) { return; }
      var cur = primarySel();
      var pi = pickables.indexOf(cur);
      advSelect(pickables[(pi + 1) % pickables.length]);
      return;
    }
    var t = e.target;
    /* clic dans une forme SVG : la forme entière est l'objet manipulable
       (Alt+clic descend toujours vers les éléments situés dessous) */
    if (t && t.closest) {
      var svRoot = t.closest('svg');
      if (svRoot) { t = svRoot; }
    }
    /* zone vide : départ d'un lasso de sélection */
    if (!t || t === document.body || t === document.documentElement) {
      band = { sx: e.clientX, sy: e.clientY, active: false };
      return;
    }
    if (isLocked(t)) { e.preventDefault(); return; }
    e.preventDefault();               /* ni focus, ni curseur texte */
    if (e.shiftKey) { advToggleInSel(t); return; }
    var g = memberGroup.get(t);
    if (g && !(advSelArr.indexOf(t) !== -1 && selectionIsGroup())) {
      /* clic sur un membre : sélection du groupe entier */
      advSelArr = [];
      g.members.forEach(function (mm) {
        if (mm.isConnected && !isLocked(mm)) { advSelArr.push(mm); }
      });
      escGroup = null;
      updateBoxes();
    } else if (advSelArr.length === 1 && advSelArr[0] === t) {
      /* déjà sélectionné : on garde pour le glissement */
    } else {
      advSelArr = [t];
      escGroup = null;
      updateBoxes();
    }
    /* glissement de toute la sélection */
    var items = advSelArr.map(function (el) {
      var st = advStateOf(el);
      return { el: el, tx: st.tx, ty: st.ty };
    });
    dragging = { mode: 'move', items: items, sx: e.clientX, sy: e.clientY, moved: false,
      edges: snapEdges(advSelArr) };   /* repères d'alignement figés au départ */
    document.body.classList.add('ed-adv-dragging');
  }, true);

  document.addEventListener('mousemove', function (e) {
    if (dragging) {
      var dx = e.clientX - dragging.sx, dy = e.clientY - dragging.sy;
      if (dragging.mode === 'resize') {
        dragging.moved = true;
        advResize(dragging.el, dragging.w + dx, dragging.h + dy);
      } else {
        if (dx || dy) { dragging.moved = true; }
        var adj = { dx: 0, dy: 0, lines: [] };
        if (dragging.edges && (dx || dy)) {
          adj = snapSelection(advSelArr, dragging.edges);
          dx += adj.dx; dy += adj.dy;
        }
        dragging.items.forEach(function (it) {
          var st = advStateOf(it.el);
          st.tx = it.tx + dx; st.ty = it.ty + dy;
          advApply(it.el);
        });
        updateBoxes();
        drawAlignGuides(adj.lines);
      }
      return;
    }
    if (band) {
      var bdx = e.clientX - band.sx, bdy = e.clientY - band.sy;
      if (!band.active && (Math.abs(bdx) > 4 || Math.abs(bdy) > 4)) {
        band.active = true;
        ensureBand();
      }
      if (band.active) { placeBand(band.sx, band.sy, bdx, bdy); }
    }
  });

  document.addEventListener('mouseup', function (e) {
    if (dragging) {
      document.body.classList.remove('ed-adv-dragging');
      drawAlignGuides(null);
      if (dragging.moved) {
        if (dragging.mode === 'move' && dragging.items) {
          pushUndo({
            undo: applyPositions(dragging.items),
            redo: applyPositions(snapshotPositions(dragging.items.map(function (it) { return it.el; })))
          });
        } else if (dragging.mode === 'resize' && dragging.el) {
          var rz = dragging.el;
          var after = { w: rz.style.width || '', h: rz.style.height || '' };
          pushUndo({
            undo: function () {
              if (!rz.isConnected) { return; }
              if (dragging.sw) { rz.style.width = dragging.sw; } else { rz.style.removeProperty('width'); }
              if (dragging.sh) { rz.style.height = dragging.sh; } else { rz.style.removeProperty('height'); }
              advDirty = true; updateBoxes();
            },
            redo: function () {
              if (!rz.isConnected) { return; }
              if (after.w) { rz.style.width = after.w; } else { rz.style.removeProperty('width'); }
              if (after.h) { rz.style.height = after.h; } else { rz.style.removeProperty('height'); }
              advDirty = true; updateBoxes();
            }
          });
        }
        notify('input');
      }
      dragging = null;
      return;
    }
    if (band) {
      var wasActive = band.active;
      var r = wasActive ? bandRect(band.sx, band.sy, e.clientX - band.sx, e.clientY - band.sy) : null;
      if (bandEl) { bandEl.style.display = 'none'; }
      band = null;
      if (wasActive && r) {
        /* éléments dont le centre est dans le lasso ; on retient les plus externes */
        var sel = [];
        var all = document.body.querySelectorAll('*');
        for (var i = 0; i < all.length; i++) {
          var el = all[i];
          if (el.hasAttribute('data-ed-injected')) { continue; }
          if (el === document.body || el === document.documentElement) { continue; }
          if (el.matches(NOS)) { continue; }
          if (isLocked(el)) { continue; }
          var rc = el.getBoundingClientRect();
          if (rc.width < 1 || rc.height < 1) { continue; }
          var cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
          if (cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h) {
            if (!sel.some(function (s) { return s.contains(el); })) {
              sel = sel.filter(function (s) { return !el.contains(s); });
              sel.push(el);
            }
          }
        }
        if (sel.length) { advSelArr = sel; escGroup = null; updateBoxes(); }
      } else if (!wasActive) {
        /* clic simple sur le vide : tout désélectionner */
        advSelArr = []; escGroup = null; updateBoxes();
      }
    }
  });

  document.addEventListener('dblclick', function (e) {
    /* double-clic sur un lien : menu du lien (tous modes), avant l'édition */
    var la = e.target && e.target.closest && e.target.closest('a');
    if (la && !(e.target.closest && e.target.closest('[data-ed-injected]'))) {
      e.preventDefault();
      showLinkMenu(la, e.clientX, e.clientY);
      return;
    }
    if (!advOn) { return; }
    var t = e.target;
    if (t && t.closest && t.closest('[data-ed-injected]')) { return; }
    var z = t && t.closest && t.closest('.ed-zone');
    var g = memberGroup.get(t);
    if (z && !isLocked(z)) {
      e.preventDefault();
      if (advSelArr.length > 1) { narrowTo(z); }
      advEditZone(z);
      return;
    }
    if (g && !isLocked(t)) {
      /* entrer dans le groupe : édition de cet élément précis */
      e.preventDefault();
      narrowTo(t);
    }
  }, true);

  window.addEventListener('resize', function () { updateBoxes(); });

  /* consignes du parent (page) */
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.source !== 'ed-app') { return; }
    if (m.kind === 'set-advanced') { setAdvanced(!!m.on); }
    else if (m.kind === 'group') { makeGroup(); }
    else if (m.kind === 'ungroup') { ungroup(); }
    else if (m.kind === 'toggle-lock') { toggleLockEl(treeEls[m.index]); }
    else if (m.kind === 'select-node') {
      var el = treeEls[m.index];
      if (el) {
        if (!advOn) { setAdvanced(true); }  /* sélection via l'arbre : mode avancé */
        advSelArr = [el];
        escGroup = null;
        updateBoxes();
        try { el.scrollIntoView({ block: 'center' }); }
        catch (err) { try { el.scrollIntoView(); } catch (e2) { /* jsdom */ } }
      }
    }
    else if (m.kind === 'delete-node') { deleteEl(treeEls[m.index]); }
    else if (m.kind === 'reset-node') { resetElement(treeEls[m.index]); }
    else if (m.kind === 'rename-node') { renameEl(treeEls[m.index], m.name); }
    else if (m.kind === 'toggle-fold') {
      var fe = treeEls[m.index];
      if (fe) {
        if (openSet.has(fe)) { openSet.delete(fe); }
        else { openSet.add(fe); }
        treeChanged();
      }
    }
    else if (m.kind === 'set-i18n') {
      if (m.labels) {
        ['reset', 'front', 'back', 'lock', 'unlock', 'del',
         'linkEdit', 'linkOpen', 'linkUnwrap', 'linkPrompt'].forEach(function (k) {
          if (m.labels[k]) { ctxLabels[k] = m.labels[k]; }
        });
        ['selBold', 'selItalic', 'selUnderline', 'selStrike', 'selHighlight', 'selHlOff', 'selComment']
          .forEach(function (k) {
            var kk = { selBold: 'bold', selItalic: 'italic', selUnderline: 'underline',
              selStrike: 'strike', selHighlight: 'highlight', selHlOff: 'hlOff',
              selComment: 'comment' }[k];
            if (m.labels[k]) { selLabels[kk] = m.labels[k]; }
          });
        ['ztSize', 'ztNormal', 'ztCustom', 'ztFont', 'ztAlign', 'ztAlignL',
         'ztAlignC', 'ztAlignR', 'ztAlignJ', 'ztCmt', 'ztCmtNew', 'ztCmtView',
         'ztFontsDoc', 'ztFontsLocal'].forEach(function (k) {
          var zm = { ztSize: 'size', ztNormal: 'normal', ztCustom: 'custom',
            ztFont: 'font', ztAlign: 'align', ztAlignL: 'alignL', ztAlignC: 'alignC',
            ztAlignR: 'alignR', ztAlignJ: 'alignJ', ztCmt: 'cmt', ztCmtNew: 'cmtNew',
            ztCmtView: 'cmtView', ztFontsDoc: 'fontsDoc', ztFontsLocal: 'fontsLocal' }[k];
          if (m.labels[k]) { ztLabels[zm] = m.labels[k]; }
        });
        if (zoneTip && zoneTip.zone) { buildZoneTip(zoneTip.zone); positionZoneTip(zoneTip.zone); }
        applySelBarLabels();
      }
      if (m.names) {
        NAMES = {};
        Object.keys(m.names).forEach(function (k) {
          if (k === '_default') { NAME_DEFAULT = m.names[k]; }
          else if (k === '_children') { NAME_CHILDREN = m.names[k]; }
          else { NAMES[k] = m.names[k]; }
        });
        treeChanged();          /* les noms amicaux changent */
      }
    }
    else if (m.kind === 'store-selection') {
      var p = primarySel();
      notify('element-snapshot', { html: p ? snapshotEl(p) : null, label: p ? friendlyLabel(p) : '' });
    }
    else if (m.kind === 'set-palette') {
      /* palette de surbrillance de la barre de s\u00e9lection : celle du
         document si le fichier en fournit une, sinon la s\u00e9lection neutre */
      if (m.colors && m.colors.length) {
        selPalette = m.colors.filter(function (c) {
          return typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c);
        });
        rebuildSelBarColors();
      }
    }
    else if (m.kind === 'insert-element') { insertElementHtml(m.html); }
    else if (m.kind === 'order') { advOrder(primarySel(), !!m.front); }
    else if (m.kind === 'drop-at') { insertAtHtml(String(m.html || ''), m.x, m.y); }
    else if (m.kind === 'tree-request') { treeChanged(); }
    else if (m.kind === 'expand-all') { expandAllTree(); }
    else if (m.kind === 'fold-all') { foldAllTree(); }
    else if (m.kind === 'guides') { applyGuides(!!m.on); }
    else if (m.kind === 'set-prop') {
      var pe = primarySel();
      if (pe) { propSession(pe); applyProp(pe, m.prop, m.value); updateBoxes(); notifyProps(); }
    }
    else if (m.kind === 'set-prop-end') { propCommit(); notifyProps(); }
    else if (m.kind === 'layer-toggle') { toggleLayer(m.i | 0); }
    else if (m.kind === 'layer-select') { selectLayer(m.i | 0); }
    else if (m.kind === 'layer-order') { orderLayer(m.i | 0, !!m.front); }
    else if (m.kind === 'layer-rename') { renameLayer(m.i | 0, String(m.name || '')); }
    else if (m.kind === 'layers-request') { notifyLayers(); }
    else if (m.kind === 'comment-anchor') {
      notify('comment-anchored', { id: m.id, ok: wrapCommentAnchor(String(m.id || '')) });
    }
    else if (m.kind === 'comments-sync') { syncComments(m.ids, m.open); }
    else if (m.kind === 'comment-focus') { focusComment(String(m.id || '')); }
  });

  /* ---------- événements ---------- */

  /* calques masqués persistés dans le document : appliqués dès l'ouverture */
  document.querySelectorAll('[data-ed-hidden="1"]').forEach(function (elm) {
    elm.style.display = 'none';
  });

  /* retour à la ligne dans une zone de texte : un simple <br>, conservé à
     l'export ; execCommand d'abord pour rester dans l'annulation native
     (Ctrl+Z), repli manuel au cas où la commande manque */
  function insertLineBreak() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) { return; }
    var next0 = nodeAfterCaret(sel);
    var br = null;
    var ok = false;
    try { ok = document.execCommand('insertHTML', false, '<br>'); }
    catch (err) { ok = false; }
    if (ok) {
      /* le <br> fraîchement posé est collé au curseur : devant au milieu du
         texte, derrière quand Chromium l'a glissé en fin de bloc ; si un <br>
         suivait déjà le curseur, le frais est celui de devant */
      var before = nodeBeforeCaret(sel);
      var after = nodeAfterCaret(sel);
      br = isBr(next0) ? before : (isBr(after) ? after : (isBr(before) ? before : null));
      if (!br) { return; }
    } else {
      var r = sel.getRangeAt(0);
      if (!r.collapsed) { r.deleteContents(); }
      br = document.createElement('br');
      r.insertNode(br);
      if (br.nextSibling && br.nextSibling.nodeType === 3 && !br.nextSibling.length) {
        br.parentNode.removeChild(br.nextSibling);   /* scision vide laissee par insertNode */
      }
    }
    if (!isBlockEndBr(br)) {
      setCaretAfter(br);
      return;
    }
    /* fin de bloc : Blink rendrait ce <br> invisible (il devient son marqueur
       de fin) et la frappe suivante remonterait sur la ligne précédente ; on
       pose un second <br> balisé data-ed-ph et on glisse le curseur entre les
       deux, comme le fait le Shift+Entrée natif du navigateur */
    var ph = document.createElement('br');
    ph.setAttribute('data-ed-ph', '1');
    br.parentNode.insertBefore(ph, br.nextSibling);
    setCaretAfter(br);
  }
  function isBr(n) {
    return !!(n && n.nodeType === 1 && n.tagName === 'BR');
  }
  function nodeAfterCaret(sel) {
    var n = sel.anchorNode;
    if (!n) { return null; }
    return n.nodeType === 3
      ? (sel.anchorOffset === n.length ? n.nextSibling : null)
      : (n.childNodes[sel.anchorOffset] || null);
  }
  function nodeBeforeCaret(sel) {
    var n = sel.anchorNode;
    if (!n) { return null; }
    return n.nodeType === 3
      ? (sel.anchorOffset === 0 ? n.previousSibling : null)
      : (n.childNodes[sel.anchorOffset - 1] || null);
  }
  /* le <br> est-il le dernier contenu d'un bloc (paragraphe, zone) ? on
     remonte les parents en ligne jusqu'au premier vrai bloc */
  function isBlockEndBr(br) {
    var e = br;
    while (e && e.nodeType === 1) {
      if (isBlockish(e)) {
        var last = e;
        while (last.lastChild) { last = last.lastChild; }
        return last === br;
      }
      e = e.parentNode;
    }
    return false;
  }
  /* un vrai bloc ? le style calculé dit ; sinon (moteur sans feuille de
     style par défaut, jsdom) on se fie à la balise */
  function isBlockish(e) {
    var disp = '';
    try { disp = window.getComputedStyle(e).display; } catch (err) { disp = ''; }
    if (disp) {
      return disp !== 'inline' && disp !== 'inline-block' &&
        disp !== 'inline-flex' && disp !== 'contents';
    }
    return /^(p|div|h[1-6]|ul|ol|li|blockquote|section|article|header|footer|main|aside|figure|figcaption|pre|table|thead|tbody|tr|td|th|dl|dt|dd|form|fieldset|address|details|summary)$/i.test(e.tagName || '');
  }  function setCaretAfter(br) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) { return; }
    var r = sel.getRangeAt(0);
    r.setStartAfter(br);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  /* à la sortie d'une zone, le <br> fictif balisé posé en fin de bloc est
     retiré : le document n'exporte que de vrais retours à la ligne */
  document.addEventListener('focusout', function (e) {
    var z = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (!z) { return; }
    var phs = z.querySelectorAll('br[data-ed-ph]');
    var removed = false;
    Array.prototype.forEach.call(phs, function (ph) {
      if (isBlockEndBr(ph) && ph.parentNode) {
        ph.parentNode.removeChild(ph);
        removed = true;
      }
    });
    if (removed) { notify('input'); }
  });
  function onKeydown(e) {
    /* Échap ferme d'abord le menu contextuel (tous modes) */
    if (ctxMenu && e.key === 'Escape') {
      e.preventDefault();
      closeCtx();
      return;
    }
    if (e.key === 'Escape') { hideSelBar(); }
    /* Alt maintenu (mode simple) : prise en main des zones */
    if (e.key === 'Alt' && !e.ctrlKey && !e.metaKey && !advOn) {
      if (!altZones) {
        altZones = true;
        document.body.classList.add('ed-alt-zones');
        hideSelBar();
      }
      e.preventDefault();
      return;
    }
    /* une touche de texte pendant Alt : frappe AltGr, on rend la main */
    if (altZones && e.key && e.key.length === 1) {
      var ael = document.activeElement;
      if (!zoneTip || !ael || !zoneTip.contains || !zoneTip.contains(ael)) {
        endAltZones(true);
      }
    }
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
    /* Ctrl+Z / Ctrl+Y / Ctrl+Maj+Z : annulation et rétablissement globaux
       des actions structurelles. Dans une zone en cours d'édition, ou quand
       la pile est vide, l'annulation native du navigateur garde la main. */
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      var zk = (e.key || '').toLowerCase();
      if (zk === 'z' && !e.shiftKey) {
        if (advEditing() || !undoStack.length) { return; }
        e.preventDefault();
        applyUndo();
        return;
      }
      if (zk === 'y' || (zk === 'z' && e.shiftKey)) {
        if (advEditing() || !redoStack.length) { return; }
        e.preventDefault();
        applyRedo();
        return;
      }
    }
    /* mode avancé : géométrie au clavier (hors édition de texte) */
    if (advOn && advSelArr.length && !advEditing()) {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        var toRemove = advSelArr.slice();
        advSelArr = [];
        escGroup = null;
        var captured = captureRemoval(toRemove);
        toRemove.forEach(advRemove);
        pushUndo({ undo: makeReinsert(captured), redo: makeRemove(captured) });
        updateBoxes();
        notify('input');
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCtx();
        if (escGroup && escGroup.length) {
          advSelArr = escGroup.filter(function (x) { return x.isConnected && !isLocked(x); });
        } else {
          advSelArr = [];
        }
        escGroup = null;
        updateBoxes();
        return;
      }
      /* duplication : Ctrl+D clone la sélection et décale la copie */
      if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D') && !e.altKey) {
        e.preventDefault();
        var toClone = advSelArr.filter(function (x) { return x.isConnected && !isLocked(x); });
        if (!toClone.length) { return; }
        var clones = toClone.map(function (x) {
          var cl = x.cloneNode(true);
          cl.removeAttribute('data-ed-idx');
          cl.classList.remove('ed-zone');
          x.parentNode.insertBefore(cl, x.nextSibling);
          return cl;
        });
        escGroup = null;
        advSelArr = clones.slice();
        advMoveAll(10, 10);
        var clCaptured = captureRemoval(clones);
        pushUndo({ undo: makeRemove(clCaptured), redo: makeReinsert(clCaptured) });
        afterStructural();
        return;
      }
      /* Tab / Maj+Tab : parcourir les éléments dans l'ordre du panneau Structure */
      if (e.key === 'Tab' && !e.altKey && !(e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        var cyc = treeEls.filter(function (x) { return x.isConnected; });
        if (!cyc.length) { return; }
        var ci = cyc.indexOf(primarySel());
        var ni = e.shiftKey ? (ci < 1 ? cyc.length - 1 : ci - 1) : (ci === cyc.length - 1 ? 0 : ci + 1);
        advSelect(cyc[ni]);
        return;
      }
      var step = e.shiftKey ? 10 : 1;
      var moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0],
        ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) {
        e.preventDefault();
        var sel = advSelArr.filter(function (x) { return x.isConnected && !isLocked(x); });
        if (!sel.length) { return; }
        var now = Date.now();
        var top = undoStack[undoStack.length - 1];
        if (e.altKey) {
          /* Alt+flèches : redimensionner (fusion d'annulation séparée) */
          var dw = moves[e.key][0] ? (moves[e.key][0] > 0 ? step : -step) : 0;
          var dh = moves[e.key][1] ? (moves[e.key][1] > 0 ? step : -step) : 0;
          var sizes0 = snapshotSizes(sel);
          sel.forEach(function (x) {
            var b = boxSize(x);
            advResize(x, Math.max(8, b.w + dw), Math.max(8, b.h + dh));
          });
          var coR = top && top.keyEls && top.keyKind === 'resize' && (now - keyResizeAt) < 1000 &&
            sel.length === top.keyEls.length &&
            sel.every(function (x) { return top.keyEls.indexOf(x) !== -1; });
          if (coR) {
            top.redo = applySizes(snapshotSizes(sel));
          } else {
            pushUndo({ undo: applySizes(sizes0),
              redo: applySizes(snapshotSizes(sel)), keyEls: sel.slice(), keyKind: 'resize' });
          }
          keyResizeAt = now;
        } else {
          /* flèches : déplacer ; les frappes successives se fondent (~1 s) */
          var co = top && top.keyEls && top.keyKind === 'move' && (now - keyMoveAt) < 1000 &&
            sel.length === top.keyEls.length &&
            sel.every(function (x) { return top.keyEls.indexOf(x) !== -1; });
          if (co) {
            advMoveAll(moves[e.key][0], moves[e.key][1]);
            top.redo = applyPositions(snapshotPositions(sel));
          } else {
            var starts = snapshotPositions(sel);
            advMoveAll(moves[e.key][0], moves[e.key][1]);
            pushUndo({ undo: applyPositions(starts),
              redo: applyPositions(snapshotPositions(sel)), keyEls: sel.slice(), keyKind: 'move' });
          }
          keyMoveAt = now;
        }
        notify('input');
        return;
      }
    }
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (!zone) { return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        insertLineBreak();
        notify('input');
      }
      return;
    }
    /* Ctrl+Z / Ctrl+Y / Ctrl+Maj+Z : annulation et rétablissement natifs,
       laissés au navigateur (mot à mot dans la zone). */
    if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) {
      /* la mise en forme passe par le même chemin que la barre de sélection
         (notify input inclus), jamais le comportement brut du navigateur */
      e.preventDefault();
      applySelCmd({ b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()]);
    }
  }

  function onPaste(e) {
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (!zone) { return; }
    e.preventDefault();
    var dt = e.clipboardData || window.clipboardData;
    var text = (dt ? dt.getData('text/plain') : '') || '';
    /* les retours a la ligne du presse-papiers sont conserves : chaque
       ligne est inseree telle quelle, les sauts reprennent la mecanique
       de la touche Entree (br reel + br fictif) */
    text = text.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/^\n+|\n+$/g, '');
    if (!text) { return; }
    text.split('\n').forEach(function (ln, i) {
      if (i) { insertLineBreak(); }
      if (ln) { document.execCommand('insertText', false, ln); }
    });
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
      notify('drag-out');
      return;
    }
    /* dépôt d'un élément de la bibliothèque (glisser-déposer) */
    var dh = '';
    try { dh = e.dataTransfer ? String(e.dataTransfer.getData('text/html') || '') : ''; }
    catch (err) { dh = ''; }
    if (dh) { insertAtHtml(dh, e.clientX, e.clientY); }
    notify('drag-out');
  }
  document.addEventListener('dragenter', function (e) {
    e.preventDefault();
    /* la zone de dépôt du parent ne s'allume que pour les fichiers : sinon
       elle recouvrirait le cadre pendant le glisser d'un élément de la
       bibliothèque et intercepterait le dépôt (rien ne s'insérait) */
    var t = e.dataTransfer && e.dataTransfer.types;
    var files = !!(t && Array.prototype.indexOf.call(t, 'Files') !== -1);
    if (files) { notify('drag-in'); }
  }, true);
  document.addEventListener('dragover', function (e) { e.preventDefault(); }, true);
  document.addEventListener('dragleave', function (e) {
    if (!e.relatedTarget) { notify('drag-out'); }   /* sortie réelle du document */
  }, true);

  function onInput(e) {
    var zone = e.target && e.target.closest && e.target.closest('.ed-zone');
    if (zone) { notify('input'); }
  }

  /* ---------- barre de sélection : mise en forme du texte ---------- */

  /* Apparaît au-dessus d'une sélection dans une zone éditable (mode texte) :
     gras, italique, souligné, barré, surbrillance (palette du document en
     priorité, sinon sélection neutre). Élément d'interface data-ed-injected :
     jamais exporté ; seule la mise en forme posée part dans le fichier. */
  var selBar = null;
  var selBtns = [];
  var selBarTickTimer = 0;

  var SEL_CMDS = { bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strikeThrough' };

  function zoneOfSelection(sel) {
    if (advOn) { return null; }          /* le mode avancé garde la main sur le pointeur */
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) { return null; }
    var a = sel.anchorNode, f = sel.focusNode;
    if (!a || !f) { return null; }
    var ae = a.nodeType === 1 ? a : a.parentElement;
    var fe = f.nodeType === 1 ? f : f.parentElement;
    if (!ae || !fe || !ae.closest || !fe.closest) { return null; }
    var za = ae.closest('.ed-zone');
    if (!za || za !== fe.closest('.ed-zone')) { return null; }
    if (za.getAttribute('contenteditable') !== 'true') { return null; }
    return za;
  }

  function ensureSelBar() {
    if (selBar && selBar.isConnected) { return selBar; }
    selBar = document.createElement('div');
    selBar.setAttribute('data-ed-injected', '1');
    selBar.className = 'ed-selbar';
    selBar.setAttribute('role', 'toolbar');
    selBar.style.display = 'none';
    document.body.appendChild(selBar);
    rebuildSelBarColors();
    return selBar;
  }

  /* les boutons sont reconstruits à la création et quand la palette change */
  function rebuildSelBarColors() {
    if (!selBar) { return; }
    selBtns = [];
    selBar.textContent = '';
    [['bold', 'B'], ['italic', 'I'], ['underline', 'U'], ['strike', 'S']].forEach(function (b) {
      addSelBtn(b[0], b[1]);
    });
    var sep = document.createElement('span');
    sep.className = 'ed-selbar-sep';
    selBar.appendChild(sep);
    selPalette.forEach(function (c) { addSelBtn('hl', '', c); });
    addSelBtn('hl-off', '');
    var sep2 = document.createElement('span');
    sep2.className = 'ed-selbar-sep';
    selBar.appendChild(sep2);
    addSelBtn('comment', String.fromCharCode(0xD83D, 0xDCAC));
    applySelBarLabels();
  }

  function addSelBtn(kind, glyph, value) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = kind === 'hl' ? 'ed-hl' :
      (kind === 'hl-off' ? 'ed-hl-off' : (kind === 'comment' ? 'ed-comment' : 'ed-fmt'));
    if (glyph) { b.textContent = glyph; }
    if (kind === 'bold') { b.style.fontWeight = 'bold'; }
    if (kind === 'italic') { b.style.fontStyle = 'italic'; }
    if (kind === 'underline') { b.style.textDecoration = 'underline'; }
    if (kind === 'strike') { b.style.textDecoration = 'line-through'; }
    if (kind === 'hl') {
      b.style.background = value;
      b.setAttribute('data-hl', value);
    }
    /* mousedown neutralisé : la sélection sous la barre reste intacte */
    b.addEventListener('mousedown', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (kind === 'hl') { applyHighlight(value); }
      else if (kind === 'hl-off') { applyHighlight(null); }
      else if (kind === 'comment') { commentFromSelection(); }
      else { applySelCmd(SEL_CMDS[kind]); }
    });
    selBar.appendChild(b);
    selBtns.push({ el: b, kind: kind, value: value });
  }

  function applySelBarLabels() {
    if (!selBar) { return; }
    selBtns.forEach(function (x) {
      var lbl = ({ bold: selLabels.bold, italic: selLabels.italic,
        underline: selLabels.underline, strike: selLabels.strike,
        hl: selLabels.highlight, 'hl-off': selLabels.hlOff,
        comment: selLabels.comment })[x.kind];
      if (lbl) { x.el.setAttribute('title', lbl); x.el.setAttribute('aria-label', lbl); }
    });
  }

  function hideSelBar() {
    if (selBar && selBar.isConnected) { selBar.style.display = 'none'; }
  }

  function selTick() {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!zoneOfSelection(sel)) { hideSelBar(); return; }
    ensureSelBar();
    refreshSelBar(sel);
    positionSelBar(sel);
  }

  function refreshSelBar(sel) {
    var st = {};
    if (typeof document.queryCommandState === 'function') {
      Object.keys(SEL_CMDS).forEach(function (k) {
        try { st[k] = !!document.queryCommandState(SEL_CMDS[k]); } catch (err) { st[k] = false; }
      });
    }
    var mark = hlAncestorOf(sel.anchorNode);
    var cur = mark ? normalizeColor(mark.style.backgroundColor) : '';
    selBtns.forEach(function (x) {
      if (x.kind === 'hl') { x.el.classList.toggle('is-on', !!cur && normalizeColor(x.value) === cur); }
      else if (x.kind === 'hl-off') { x.el.disabled = !mark; }
      else { x.el.classList.toggle('is-on', !!st[x.kind]); }
    });
  }

  function positionSelBar(sel) {
    var rect = null;
    try {
      var r0 = sel.getRangeAt(0);
      if (r0 && typeof r0.getBoundingClientRect === 'function') { rect = r0.getBoundingClientRect(); }
    } catch (err) { rect = null; }
    var r = rect || { left: 0, top: 0, bottom: 0, width: 0 };
    var vw = window.innerWidth || document.documentElement.clientWidth || 800;
    var bw = selBar.offsetWidth || 280, bh = selBar.offsetHeight || 34;
    var x = r.left + (r.width || 0) / 2 - bw / 2;
    x = Math.max(8, Math.min(x, Math.max(8, vw - bw - 8)));
    var y = r.top - bh - 8;
    if (y < 8) { y = (r.bottom || 0) + 8; }
    selBar.style.left = Math.round(x) + 'px';
    selBar.style.top = Math.round(Math.max(8, y)) + 'px';
    selBar.style.display = 'flex';
  }

  /* commandes b/i/u/s : execCommand dans la zone éditable (déprécié mais le
     seul chemin multi-navigateurs cohérent pour des toggles inline) */
  function applySelCmd(cmd) {
    var sel = window.getSelection ? window.getSelection() : null;
    var zone = zoneOfSelection(sel);
    if (!zone) { return; }
    /* execCommand exige une zone \u00e9ditable ayant le focus : une s\u00e9lection
       pos\u00e9e par script ne le donne pas, un vrai clic oui ; on l'assure */
    try { zone.focus(); } catch (err) { /* silencieux */ }
    if (typeof document.execCommand === 'function') {
      try { document.execCommand(cmd, false, null); } catch (err) { /* silencieux */ }
    }
    notify('input');
    selTick();
  }

  /* surbrillance : <mark> à fond coloré, posé/retiré à la main (execCommand
     hiliteColor est inégal selon les navigateurs) ; même couleur sur un texte
     déjà surligné = retrait, autre couleur = recoloration */
  function hlAncestorOf(node) {
    var el = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
    var m = el && el.closest ? el.closest('mark') : null;
    return (m && m.style && m.style.backgroundColor) ? m : null;
  }

  function normalizeColor(c) {
    if (!c) { return ''; }
    c = String(c).trim();
    var m = c.match(/^#([0-9a-f]{3})$/i);
    if (m) { return '#' + m[1].split('').map(function (h) { return h + h; }).join('').toLowerCase(); }
    m = c.match(/^#([0-9a-f]{6})/i);
    if (m) { return ('#' + m[1]).toLowerCase(); }
    m = c.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
    if (m) {
      return '#' + [1, 2, 3].map(function (i) {
        return ('0' + parseInt(m[i], 10).toString(16)).slice(-2);
      }).join('');
    }
    return c.toLowerCase();
  }

  function unwrapHl(mark) {
    var parent = mark.parentNode;
    if (!parent) { return; }
    var first = mark.firstChild, last = mark.lastChild;
    while (mark.firstChild) { parent.insertBefore(mark.firstChild, mark); }
    parent.removeChild(mark);
    if (first && last && window.getSelection) {
      try {
        var r = document.createRange();
        r.setStartBefore(first);
        r.setEndAfter(last);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
      } catch (err) { /* silencieux */ }
    }
  }

  function applyHighlight(color) {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!zoneOfSelection(sel)) { return; }
    var mark = hlAncestorOf(sel.anchorNode);
    if (!color) {
      if (mark) { unwrapHl(mark); notify('input'); selTick(); }
      return;
    }
    if (mark) {
      if (normalizeColor(mark.style.backgroundColor) === normalizeColor(color)) { unwrapHl(mark); }
      else { mark.style.backgroundColor = color; }
    } else {
      var range = sel.getRangeAt(0);
      var mk = document.createElement('mark');
      mk.style.backgroundColor = color;
      try {
        mk.appendChild(range.extractContents());
        range.insertNode(mk);
      } catch (err) { return; }
      var r2 = document.createRange();
      r2.selectNodeContents(mk);
      sel.removeAllRanges();
      sel.addRange(r2);
    }
    notify('input');
    selTick();
  }

  document.addEventListener('selectionchange', function () {
    clearTimeout(selBarTickTimer);
    selBarTickTimer = setTimeout(selTick, 150);
  });
  document.addEventListener('mouseup', function () {
    clearTimeout(selBarTickTimer);
    selBarTickTimer = setTimeout(selTick, 20);
  });

  /* ---------- commentaires : ancres dans le texte ---------- */

  /* Le texte commenté est enveloppé dans <span data-ed-c="kN"> ; le fil
     (texte, auteur, réponses, clôture) vit côté application et part dans
     le fichier .xml. L'ancre reste dans le corps : un agent qui rouvre le
     document voit le lien entre chaque commentaire et son passage. */
  var cmtSavedRange = null;      /* sélection préservée pendant la saisie */

  var cmtSavedZone = null;        /* zone visee par un commentaire de zone */
  function commentFromSelection() {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!zoneOfSelection(sel)) { return; }
    try { cmtSavedRange = sel.getRangeAt(0).cloneRange(); }
    catch (err) { cmtSavedRange = null; }
    hideSelBar();
    var cTop = null;
    try { cTop = sel.getRangeAt(0).getBoundingClientRect().top; } catch (err) { cTop = null; }
    if (isNaN(cTop)) { cTop = null; }
    notify('comment-request', { top: cTop });
  }

  function wrapCommentAnchor(id) {
    if (cmtSavedZone) {
      var zz = cmtSavedZone;
      cmtSavedZone = null;
      if (!zz || !zz.isConnected) { return false; }
      zz.setAttribute('data-ed-c', id);
      zz.setAttribute('data-ed-zone', '1');
      notify('input');
      if (zoneTip && zoneTip.zone === zz) {
        buildZoneTip(zz);
        positionZoneTip(zz);
      }
      return true;
    }
    var r = cmtSavedRange;
    cmtSavedRange = null;
    if (!r || !r.startContainer || !r.startContainer.isConnected ||
        !r.endContainer || !r.endContainer.isConnected) { return false; }
    var span = document.createElement('span');
    span.setAttribute('data-ed-c', id);
    try {
      span.appendChild(r.extractContents());
      r.insertNode(span);
    } catch (err) { return false; }
    notify('input');             /* le corps change : le document est sale */
    return true;
  }

  function unwrapAnchor(span) {
    var parent = span.parentNode;
    if (!parent) { return; }
    while (span.firstChild) { parent.insertBefore(span.firstChild, span); }
    parent.removeChild(span);
  }

  /* le parent décrit les commentaires vivants : une ancre sans commentaire
     (après restauration d'une version) est retirée ; une ancre close perd
     son surlignage. Le re-marquage qui suit le nettoyage repart d'un
     instantané propre : le document n'est pas faussement signalé sale. */
  function syncComments(ids, openIds) {
    var known = {}, open = {};
    (ids || []).forEach(function (i) { known[i] = 1; });
    (openIds || []).forEach(function (i) { open[i] = 1; });
    var cleaned = false;
    document.querySelectorAll('[data-ed-c]').forEach(function (sp) {
      var id = sp.getAttribute('data-ed-c');
      if (!known[id]) {
        if (sp.hasAttribute && sp.hasAttribute('data-ed-zone')) {
          sp.removeAttribute('data-ed-c');
          sp.removeAttribute('data-ed-zone');
        } else { unwrapAnchor(sp); }
        cleaned = true;
      }
      else {
        sp.classList.toggle('ed-c-closed', !open[id]);
        if (sp.getAttribute('class') === '') { sp.removeAttribute('class'); }
      }
    });
    if (cleaned) { mark(); }
  }

  function focusComment(id) {
    var sp = document.querySelector('[data-ed-c="' + id + '"]');
    if (!sp) { return false; }
    try { sp.scrollIntoView({ block: 'center' }); } catch (err) { /* jsdom */ }
    sp.classList.add('ed-c-flash');
    setTimeout(function () { sp.classList.remove('ed-c-flash'); }, 1800);
    return true;
  }

  /* clic sur une ancre : le parent ouvre le fil correspondant */
  document.addEventListener('click', function (e) {
    if (advOn) { return; }
    var a = e.target && e.target.closest ? e.target.closest('[data-ed-c]') : null;
    if (a) { notify('comment-click', { id: a.getAttribute('data-ed-c') }); }
  });

  /* ---------- sérialisation, état ---------- */

  /* ---------- Alt : prise en main des zones (mode simple) ---------- */

  /* Alt maintenu (mode simple) : les zones deviennent manipulables.
     Une poignee coin bas-droit redimensionne, un glisser deplace le bloc
     parmi ses freres, une infobulle reunit taille (H1 a H6 ou libre en px),
     police, alignement et commentaire de zone. Tout disparait au
     relachement de Alt, sauf une infobulle dont un champ a le focus (on
     peut y laisser la main pour taper une taille en px). */
  var altZones = false;
  var zoneHover = null;
  var zoneHandle = null;
  var zoneTip = null;
  var dropLine = null;
  var zoneDrag = null;
  var zoneHideTimer = 0;
  var zoneFonts = null;
  var zoneFontsAsked = false;
  var ztLabels = { size: 'Taille', normal: 'Normal', custom: 'Personnalisee',
    font: 'Police', align: 'Alignement', alignL: 'Gauche', alignC: 'Centre',
    alignR: 'Droite', alignJ: 'Justifie', cmt: 'Commentaire', cmtNew: 'Commenter',
    cmtView: 'Voir le fil', fontsDoc: 'Polices du document',
    fontsLocal: 'Polices installees' };
  var FONTS_BASE = ['Arial', 'Helvetica', 'Georgia', 'Times New Roman',
    'Courier New', 'Verdana', 'Trebuchet MS', 'Impact', 'Comic Sans MS', 'system-ui'];

  function hideZoneHandle() { if (zoneHandle) { zoneHandle.style.display = 'none'; } }
  function hideZoneTip() { if (zoneTip) { zoneTip.style.display = 'none'; } }
  function hideDropLine() { if (dropLine) { dropLine.style.display = 'none'; } }
  function cancelZoneHide() { clearTimeout(zoneHideTimer); }

  function scheduleZoneHide() {
    clearTimeout(zoneHideTimer);
    zoneHideTimer = setTimeout(function () {
      if (!altZones || zoneDrag) { return; }
      zoneHover = null;
      hideZoneHandle();
      hideZoneTip();
    }, 200);
  }

  function endAltZones(force) {
    altZones = false;
    document.body.classList.remove('ed-alt-zones');
    cancelZoneHide();
    if (zoneDrag) { return; }   /* le geste en cours finit au relachement */
    zoneHover = null;
    hideZoneHandle();
    hideDropLine();
    var ael = document.activeElement;
    if (force || !zoneTip || !ael || !zoneTip.contains || !zoneTip.contains(ael)) {
      hideZoneTip();
    }
  }

  function afterZoneStructural() {
    advDirty = true;
    mark();
    notify('input');
  }

  function finishZoneStyle(undo, redo) {
    pushUndo({ undo: undo, redo: redo });
    advDirty = true;
    notify('input');
  }

  function ensureZoneHandle() {
    if (zoneHandle && zoneHandle.isConnected) { return zoneHandle; }
    zoneHandle = document.createElement('div');
    zoneHandle.className = 'ed-zone-handle';
    zoneHandle.setAttribute('data-ed-injected', '1');
    zoneHandle.addEventListener('mousedown', function (e) {
      if (!altZones || advOn || e.button !== 0 || !zoneHover) { return; }
      e.preventDefault();
      e.stopPropagation();
      var r = zoneHover.getBoundingClientRect();
      zoneDrag = { mode: 'resize', zone: zoneHover, sx: e.clientX, sy: e.clientY,
        w: r.width, h: r.height, moved: false,
        sw: zoneHover.style.width || '', sh: zoneHover.style.height || '' };
    });
    document.body.appendChild(zoneHandle);
    return zoneHandle;
  }

  function placeZoneHandle(zone) {
    var h = ensureZoneHandle();
    var r = zone.getBoundingClientRect();
    h.style.display = 'block';
    h.style.left = Math.max(0, Math.round(r.right - 7)) + 'px';
    h.style.top = Math.max(0, Math.round(r.bottom - 7)) + 'px';
  }

  function ensureDropLine() {
    if (dropLine && dropLine.isConnected) { return dropLine; }
    dropLine = document.createElement('div');
    dropLine.className = 'ed-drop-line';
    dropLine.setAttribute('data-ed-injected', '1');
    document.body.appendChild(dropLine);
    return dropLine;
  }

  /* la balise de la zone change : attributs et contenu suivent */
  function convertZoneTag(zone, tagUpper) {
    var nu = document.createElement(tagUpper);
    Array.prototype.slice.call(zone.attributes).forEach(function (a) {
      nu.setAttribute(a.name, a.value);
    });
    while (zone.firstChild) { nu.appendChild(zone.firstChild); }
    if (zone.parentNode) { zone.parentNode.replaceChild(nu, zone); }
    var i = zones.indexOf(zone);
    if (i !== -1) { zones[i] = nu; }
    if (lockedSet.has(zone)) { lockedSet.delete(zone); lockedSet.add(nu); }
    return nu;
  }

  function applyZoneTag(zone, newTagUpper) {
    var oldTag = zone.tagName;
    if (oldTag === newTagUpper) { return zone; }
    var holder = { el: convertZoneTag(zone, newTagUpper) };
    pushUndo({
      undo: function () { holder.el = convertZoneTag(holder.el, oldTag); },
      redo: function () { holder.el = convertZoneTag(holder.el, newTagUpper); }
    });
    afterZoneStructural();
    return holder.el;
  }

  /* familles utilisables : celles du document, plus une liste de base */
  function collectZoneFonts() {
    var fam = {}, out = [];
    function add(name) {
      name = String(name || '').replace(/["']/g, '').trim();
      if (name && !fam[name]) { fam[name] = 1; out.push(name); }
    }
    try {
      if (document.fonts && document.fonts.forEach) {
        document.fonts.forEach(function (f) { add(f.family); });
      }
    } catch (err) { /* jsdom : pas de police chargee */ }
    FONTS_BASE.forEach(add);
    return out;
  }

  /* Local Font Access (Chromium) : complete la liste a la demande */
  function askLocalFonts() {
    if (zoneFontsAsked) { return; }
    zoneFontsAsked = true;
    try {
      if (!window.queryLocalFonts) { return; }
      window.queryLocalFonts().then(function (list) {
        var fam = {};
        (list || []).forEach(function (f) { fam[f.family] = 1; });
        zoneFonts = Object.keys(fam).sort(function (a, b) { return a.localeCompare(b); });
        if (altZones && zoneTip && zoneTip.zone) {
          buildZoneTip(zoneTip.zone);
          positionZoneTip(zoneTip.zone);
        }
      }).catch(function () { /* permission refusee : liste courante conservee */ });
    } catch (err) { /* environnement sans API */ }
  }

  function ensureZoneTip() {
    if (zoneTip && zoneTip.isConnected) { return zoneTip; }
    zoneTip = document.createElement('div');
    zoneTip.className = 'ed-zonetip';
    zoneTip.setAttribute('data-ed-injected', '1');
    zoneTip.addEventListener('mousedown', function (ev) { ev.stopPropagation(); });
    zoneTip.addEventListener('click', function (ev) { ev.stopPropagation(); });
    zoneTip.addEventListener('focusout', function (ev) {
      if (altZones) { return; }
      if (ev.relatedTarget && zoneTip.contains(ev.relatedTarget)) { return; }
      hideZoneTip();
    });
    document.body.appendChild(zoneTip);
    return zoneTip;
  }

  function buildZoneTip(zone) {
    var tip = ensureZoneTip();
    tip.zone = zone;
    tip.textContent = '';
    var comp = {};
    try { comp = window.getComputedStyle(zone) || {}; } catch (err) { /* jsdom */ }

    /* taille : H1 a H6, ou libre en px */
    var rowSize = document.createElement('div');
    rowSize.className = 'zt-row';
    var lSize = document.createElement('span');
    lSize.className = 'zt-l';
    lSize.textContent = ztLabels.size + ' :';
    var selSize = document.createElement('select');
    selSize.className = 'zt-size';
    [['normal', ztLabels.normal], ['h1', 'H1'], ['h2', 'H2'], ['h3', 'H3'],
     ['h4', 'H4'], ['h5', 'H5'], ['h6', 'H6'], ['custom', ztLabels.custom]]
      .forEach(function (o) {
        var op = document.createElement('option');
        op.value = o[0];
        op.textContent = o[1];
        selSize.appendChild(op);
      });
    var tag = (zone.tagName || '').toLowerCase();
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' ||
        tag === 'h5' || tag === 'h6') { selSize.value = tag; }
    else if (zone.style.fontSize) { selSize.value = 'custom'; }
    else { selSize.value = 'normal'; }
    var inPx = document.createElement('input');
    inPx.type = 'number';
    inPx.min = '1';
    inPx.step = '1';
    inPx.className = 'zt-px';
    if (zone.style.fontSize) { inPx.value = parseFloat(zone.style.fontSize) || ''; }
    inPx.placeholder = String(parseInt(comp.fontSize, 10) || 16);
    selSize.addEventListener('change', function () {
      var z = tip.zone;
      if (!z) { return; }
      if (selSize.value === 'custom') {
        inPx.focus();
        try { inPx.select(); } catch (err) { /* jsdom */ }
        return;
      }
      var target = selSize.value === 'normal' ? 'P' : selSize.value.toUpperCase();
      var nu = applyZoneTag(z, target);
      tip.zone = nu;
      zoneHover = nu;
      buildZoneTip(nu);
      positionZoneTip(nu);
      placeZoneHandle(nu);
    });
    function applyPx() {
      var z = tip.zone;
      if (!z) { return; }
      var n = Math.round(parseFloat(inPx.value));
      if (!(n >= 1 && n <= 400)) { return; }
      var before = z.style.fontSize;
      var val = n + 'px';
      if (before === val) { return; }
      z.style.fontSize = val;
      finishZoneStyle(function () { z.style.fontSize = before; },
                       function () { z.style.fontSize = val; });
      selSize.value = 'custom';
    }
    inPx.addEventListener('change', applyPx);
    inPx.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); applyPx(); }
    });
    rowSize.appendChild(lSize);
    rowSize.appendChild(selSize);
    rowSize.appendChild(inPx);
    tip.appendChild(rowSize);

    /* police : familles du document, puis installees si l API est la */
    var rowFont = document.createElement('div');
    rowFont.className = 'zt-row';
    var lFont = document.createElement('span');
    lFont.className = 'zt-l';
    lFont.textContent = ztLabels.font + ' :';
    var selFont = document.createElement('select');
    selFont.className = 'zt-font';
    var curFam = String(comp.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
    var docFams = collectZoneFonts();
    if (curFam && docFams.indexOf(curFam) === -1) { docFams.unshift(curFam); }
    function fillFonts() {
      selFont.textContent = '';
      var seen = {};
      function grp(label, list) {
        var g = document.createElement('optgroup');
        g.label = label;
        (list || []).forEach(function (f) {
          if (!f || seen[f]) { return; }
          seen[f] = 1;
          var o = document.createElement('option');
          o.value = f;
          o.textContent = f;
          g.appendChild(o);
        });
        if (g.firstChild) { selFont.appendChild(g); }
      }
      grp(ztLabels.fontsDoc, docFams);
      grp(ztLabels.fontsLocal, zoneFonts);
      if (curFam && seen[curFam]) { selFont.value = curFam; }
    }
    fillFonts();
    selFont.addEventListener('mousedown', function () { askLocalFonts(); });
    selFont.addEventListener('change', function () {
      var z = tip.zone;
      if (!z || !selFont.value) { return; }
      var before = z.style.fontFamily;
      var val = '"' + selFont.value + '"';
      z.style.fontFamily = val;
      finishZoneStyle(function () { z.style.fontFamily = before; },
                       function () { z.style.fontFamily = val; });
    });
    rowFont.appendChild(lFont);
    rowFont.appendChild(selFont);
    tip.appendChild(rowFont);

    /* alignement : quatre etats */
    var rowAl = document.createElement('div');
    rowAl.className = 'zt-row';
    var lAl = document.createElement('span');
    lAl.className = 'zt-l';
    lAl.textContent = ztLabels.align + ' :';
    [['left', ztLabels.alignL], ['center', ztLabels.alignC],
     ['right', ztLabels.alignR], ['justify', ztLabels.alignJ]].forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'zt-btn zt-align';
      b.textContent = a[1].charAt(0);
      b.title = a[1];
      b.setAttribute('data-align', a[0]);
      if (String(comp.textAlign || '').indexOf(a[0]) === 0) { b.classList.add('is-on'); }
      b.addEventListener('mousedown', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var z = tip.zone;
        if (!z) { return; }
        if (z.style.textAlign === a[0]) { return; }
        var before = z.style.textAlign;
        z.style.textAlign = a[0];
        finishZoneStyle(function () { z.style.textAlign = before; },
                         function () { z.style.textAlign = a[0]; });
        tip.querySelectorAll('.zt-align').forEach(function (btn) {
          btn.classList.toggle('is-on', btn === b);
        });
      });
      rowAl.appendChild(b);
    });
    rowAl.insertBefore(lAl, rowAl.firstChild);
    tip.appendChild(rowAl);

    /* commentaire de zone : ancre sur le bloc entier, pas sur un mot */
    var rowCmt = document.createElement('div');
    rowCmt.className = 'zt-row zt-cmt';
    var lCmt = document.createElement('span');
    lCmt.className = 'zt-l';
    lCmt.textContent = ztLabels.cmt + ' :';
    var btnCmt = document.createElement('button');
    btnCmt.type = 'button';
    btnCmt.className = 'zt-btn zt-cmt-btn';
    var cid = zone.getAttribute('data-ed-c');
    if (cid) {
      btnCmt.textContent = ztLabels.cmtView;
      btnCmt.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        notify('comment-click', { id: cid });
      });
    } else {
      btnCmt.textContent = ztLabels.cmtNew;
      btnCmt.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var z = tip.zone;
        if (!z) { return; }
        if (z.hasAttribute('data-ed-c')) {
          notify('comment-click', { id: z.getAttribute('data-ed-c') });
          return;
        }
        cmtSavedRange = null;
        cmtSavedZone = z;
        hideSelBar();
        var top = null;
        try { top = z.getBoundingClientRect().top; } catch (err) { top = null; }
        notify('comment-request', { top: top });
      });
    }
    rowCmt.appendChild(lCmt);
    rowCmt.appendChild(btnCmt);
    tip.appendChild(rowCmt);
    return tip;
  }

  function positionZoneTip(zone) {
    if (!zoneTip) { return; }
    var r = zone.getBoundingClientRect();
    var vw = window.innerWidth || 1200, vh = window.innerHeight || 800;
    var tw = zoneTip.offsetWidth || 260, th = zoneTip.offsetHeight || 170;
    var left = Math.min(Math.max(8, r.left), Math.max(8, vw - tw - 8));
    var top = r.bottom + 8;
    if (top + th > vh - 8 && r.top - th - 8 >= 8) { top = r.top - th - 8; }
    zoneTip.style.left = Math.round(left) + 'px';
    zoneTip.style.top = Math.round(top) + 'px';
  }

  function showZoneTip(zone) {
    if (!zoneTip || zoneTip.zone !== zone) { buildZoneTip(zone); }
    zoneTip.style.display = 'flex';
    positionZoneTip(zone);
  }

  /* survol : poignee et infobulle suivent la zone sous le pointeur */
  document.addEventListener('mousemove', function (e) {
    if (!altZones || advOn) { return; }
    if (zoneDrag) { zoneDragMove(e); return; }
    if (e.target && e.target.closest && e.target.closest('[data-ed-injected]')) {
      cancelZoneHide();
      return;
    }
    var z = e.target && e.target.closest ? e.target.closest('.ed-zone') : null;
    if (z) {
      cancelZoneHide();
      zoneHover = z;
      placeZoneHandle(z);
      showZoneTip(z);
      return;
    }
    scheduleZoneHide();
  });

  /* Alt + clic sur une zone : deplacement du bloc */
  document.addEventListener('mousedown', function (e) {
    if (!altZones || advOn || e.button !== 0) { return; }
    if (e.target && e.target.closest && e.target.closest('[data-ed-injected]')) { return; }
    var z = e.target && e.target.closest ? e.target.closest('.ed-zone') : null;
    if (!z) { return; }
    e.preventDefault();          /* pas de caret : Alt pilote le bloc */
    zoneDrag = { mode: 'move', zone: z, sx: e.clientX, sy: e.clientY,
      origParent: z.parentNode, origNext: z.nextSibling, moved: false, ref: null };
    zoneHover = z;
  });

  function zoneDragMove(e) {
    var d = zoneDrag;
    if (!d) { return; }
    var dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.abs(dx) < 4 && Math.abs(dy) < 4) { return; }
      d.moved = true;
      d.zone.classList.add('ed-zone-src');
    }
    if (d.mode === 'resize') {
      d.zone.style.width = Math.max(8, Math.round(d.w + dx)) + 'px';
      d.zone.style.height = Math.max(8, Math.round(d.h + dy)) + 'px';
      placeZoneHandle(d.zone);
      positionZoneTip(d.zone);
      return;
    }
    var cont = d.origParent;
    if (!cont) { return; }
    var disp = '';
    try { disp = (window.getComputedStyle(cont) || {}).display || ''; } catch (err) { disp = ''; }
    var horiz = disp.indexOf('flex') !== -1 || disp.indexOf('grid') !== -1;
    var kids = Array.prototype.filter.call(cont.children, function (k) {
      return k !== d.zone && !k.hasAttribute('data-ed-injected');
    });
    var ref = null;
    for (var i = 0; i < kids.length; i++) {
      var r = kids[i].getBoundingClientRect();
      if (r.height <= 0 && r.width <= 0) { continue; }
      var before = horiz ? (e.clientX < r.left + r.width / 2)
                         : (e.clientY < r.top + r.height / 2);
      if (before) { ref = kids[i]; break; }
    }
    d.ref = ref;
    var cr = cont.getBoundingClientRect();
    var dl = ensureDropLine();
    dl.style.display = 'block';
    if (horiz) {
      var lx = ref ? ref.getBoundingClientRect().left - 2
        : (kids.length ? kids[kids.length - 1].getBoundingClientRect().right + 2 : cr.left);
      dl.style.left = Math.round(lx) + 'px';
      dl.style.top = Math.round(cr.top) + 'px';
      dl.style.width = '3px';
      dl.style.height = Math.max(12, Math.round(cr.height)) + 'px';
    } else {
      var ly = ref ? ref.getBoundingClientRect().top - 2
        : (kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom + 2 : cr.top);
      dl.style.left = Math.round(cr.left) + 'px';
      dl.style.top = Math.round(ly) + 'px';
      dl.style.width = Math.max(12, Math.round(cr.width)) + 'px';
      dl.style.height = '3px';
    }
  }

  document.addEventListener('mouseup', function (e) {
    if (!zoneDrag) { return; }
    var d = zoneDrag;
    zoneDrag = null;
    d.zone.classList.remove('ed-zone-src');
    hideDropLine();
    if (!d.moved) { return; }
    if (d.mode === 'resize') {
      var zone = d.zone;
      var nw = zone.style.width, nh = zone.style.height;
      if (nw === d.sw && nh === d.sh) { return; }
      finishZoneStyle(function () { zone.style.width = d.sw; zone.style.height = d.sh; },
                      function () { zone.style.width = nw; zone.style.height = nh; });
    } else {
      var cont = d.origParent;
      var mz = d.zone;
      if (!cont || !mz.parentNode) { return; }
      if ((d.ref === null && mz === cont.lastElementChild) ||
          (d.ref && mz.nextSibling === d.ref)) { return; }
      var origParent = d.origParent, origNext = d.origNext, newRef = d.ref;
      cont.insertBefore(mz, d.ref || null);
      pushUndo({
        undo: function () {
          if (origNext && origNext.parentNode === origParent) { origParent.insertBefore(mz, origNext); }
          else { origParent.appendChild(mz); }
        },
        redo: function () {
          if (newRef && newRef.parentNode === cont) { cont.insertBefore(mz, newRef); }
          else { cont.appendChild(mz); }
        }
      });
      afterZoneStructural();
    }
    if (!altZones) {
      zoneHover = null;
      hideZoneHandle();
      hideZoneTip();
    } else {
      zoneHover = d.zone;
      placeZoneHandle(d.zone);
      showZoneTip(d.zone);
    }
  });

  /* Alt relache, perte de focus : la prise en main s arrete */
  document.addEventListener('keyup', function (e) {
    if (e.key === 'Alt' && altZones) { e.preventDefault(); endAltZones(false); }
  }, true);
  window.addEventListener('blur', function () {
    if (altZones) { endAltZones(true); }
  });
  document.addEventListener('scroll', function () {
    if (altZones && !zoneDrag && zoneHover) {
      placeZoneHandle(zoneHover);
      positionZoneTip(zoneHover);
    }
  }, true);
  window.addEventListener('resize', function () {
    if (altZones && !zoneDrag && zoneHover) {
      placeZoneHandle(zoneHover);
      positionZoneTip(zoneHover);
    }
  });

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
    clone.querySelectorAll('.ed-transparent-bg').forEach(function (el) {
      el.classList.remove('ed-transparent-bg');
      if (el.getAttribute('class') === '') { el.removeAttribute('class'); }
    });
    clone.querySelectorAll('[data-ed-c]').forEach(function (el) {
      el.classList.remove('ed-c-closed');
      el.classList.remove('ed-c-flash');
      if (el.getAttribute('class') === '') { el.removeAttribute('class'); }
    });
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
     En mode avancé et via la bibliothèque, l'utilisateur peut délibérément
     modifier la structure. */
  function drift() { return computeSkeleton() !== skeleton; }

  function edited() {
    var n = 0;
    zones.forEach(function (z, i) {
      if (z.textContent !== originals[i] || z.innerHTML !== originalsHtml[i]) { n++; }
    });
    return n;
  }
  function isDirty() { return edited() > 0 || advDirty; }
  /* apres un enregistrement : l'etat courant des zones devient la reference
     de modification ; plus rien n'est signale comme modifie */
  function baseline() {
    zones.forEach(function (z, k) {
      originals[k] = z.textContent;
      originalsHtml[k] = z.innerHTML;
    });
    advDirty = false;
  }

  document.addEventListener('keydown', onKeydown, true);
  document.addEventListener('paste', onPaste, true);
  document.addEventListener('drop', onDrop, true);
  document.addEventListener('dragover', function (e) { e.preventDefault(); }, true);
  document.addEventListener('input', onInput, true);

  window.LD = { mark: mark, remark: mark, serialize: serialize, drift: drift,
    isDirty: isDirty, edited: edited, baseline: baseline,
    selbar: {
      tick: selTick, hide: hideSelBar,
      visible: function () { return !!(selBar && selBar.isConnected && selBar.style.display !== 'none'); },
      apply: applySelCmd, highlight: applyHighlight,
      colors: function () { return selPalette.slice(); }
    },
    comments: {
      count: function () { return document.querySelectorAll('[data-ed-c]').length; },
      ids: function () {
        return [].map.call(document.querySelectorAll('[data-ed-c]'), function (sp) {
          return sp.getAttribute('data-ed-c');
        });
      },
      request: commentFromSelection,
      focus: focusComment,
      sync: function (ids, open) { syncComments(ids, open); }
    },
    pageFormat: pageFormat, parsePageSize: parsePageSize,
    paged: function () { return pageBlocks() >= 2; },
    guides: applyGuides,
    zoneCount: function () { return zones.length; },
    advanced: {
      setEnabled: setAdvanced,
      enabled: function () { return advOn; },
      select: advSelect,
      selectSet: advSelectSet,
      selected: function () { return advOn ? primarySel() : null; },
      propsOf: propsOf,
      applyProp: applyProp,
      propSession: propSession,
      propCommit: propCommit,
      collectLayers: collectLayers,
      toggleLayer: toggleLayer,
      orderLayer: orderLayer,
      renameLayer: renameLayer,
      count: function () { return advOn ? advSelArr.length : 0; },
      hasSelection: function () { return advOn && advSelArr.length > 0; },
      links: {
        setHref: function (a, url) { setLinkHref(a, url); },
        unwrap: function (a) { unwrapLink(a); },
        menu: function (a, x, y) { showLinkMenu(a, x, y); }
      },
      moveBy: advMoveBy,
      moveAll: advMoveAll,
      order: advOrder,
      resize: advResize,
      remove: advRemove,
      reset: resetElement,
      dirty: function () { return advDirty; },
      group: makeGroup,
      ungroup: ungroup,
      isGroup: function () { return selectionIsGroup(); },
      inGroup: function () { return advSelArr.length ? !!memberGroup.get(primarySel()) : false; },
      toggleLock: toggleLockEl,
      isLocked: isLocked,
      tree: buildTreeNodes,
      rename: renameEl,
      /* pliage : fold(el, true|false) force l'état, expandAll() déplie tout */
      fold: function (el, open) {
        if (!el || el === document.body) { return false; }
        if (open) { openSet.add(el); } else { openSet.delete(el); }
        treeChanged();
        return true;
      },
      expandAll: function () {
        document.body.querySelectorAll('*').forEach(function (el) {
          openSet.add(el);
        });
        treeChanged();
      },
      insertElement: insertElementHtml,
      insertAt: insertAtHtml,
      snapCore: snapCore,
      snapshot: snapshotEl,
      undo: applyUndo,
      redo: applyRedo,
      undoDepth: function () { return undoStack.length; },
      redoDepth: function () { return redoStack.length; },
      /* re-marquage public (après insertion, le parent peut rafraîchir) */
      remark: mark
    } };

  /* documents à pages empilées : fonds transparents en session, pour
     laisser voir le fond du site entre les pages, comme sur les côtés.
     html et body d'abord, mais aussi les conteneurs intermédiaires qui
     peignent un fond : sinon l'espace entre les pages reste blanc. */
  if (pageBlocks() >= 1) {          /* dès la première page détectée : le tour
                                     de page redevient transparent, comme entre les pages */
    var trStyle = document.createElement('style');
    trStyle.setAttribute('data-ed-injected', '1');
    trStyle.textContent =
      'html, body { background: transparent !important; }' +
      '.ed-transparent-bg { background: transparent !important; background-image: none !important; }';
    (document.head || document.documentElement).appendChild(trStyle);
    var plc = document.querySelectorAll(
      '[class*="page" i],[class*="slide" i],[class*="canvas" i],[class*="sheet" i],' +
      '[id*="page" i],[id*="slide" i],[id*="canvas" i]');
    for (var pi = 0; pi < plc.length; pi++) {
      var pst;
      try { pst = getComputedStyle(plc[pi]); } catch (e) { continue; }
      if (!(parseFloat(pst.width) > 200 && parseFloat(pst.height) > 200)) { continue; }
      var anc = plc[pi].parentElement;
      while (anc && anc !== document.documentElement) {
        var ast;
        try { ast = getComputedStyle(anc); } catch (e) { break; }
        if ((ast.backgroundColor && ast.backgroundColor !== 'rgba(0, 0, 0, 0)' && ast.backgroundColor !== 'transparent') ||
            (ast.backgroundImage && ast.backgroundImage !== 'none')) {
          anc.classList.add('ed-transparent-bg');
        }
        anc = anc.parentElement;
      }
    }
  }

  mark();
  /* hauteur du contenu : suivie en continu (images, éditions, etc.) */
  notifyHeight();
  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(function () { notifyHeight(); });
    ro.observe(document.documentElement);
    if (document.body) { ro.observe(document.body); }
  }
})();
