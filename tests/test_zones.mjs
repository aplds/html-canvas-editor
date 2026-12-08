/* tests/test_zones.mjs -- Alt : poignee, infobulle, deplacement, taille, commentaire de zone. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');
const appSrc = readFileSync('app.js', 'utf8');
const idxSrc = readFileSync('index.html', 'utf8');
const pkgSrc = readFileSync('package.json', 'utf8');
const sample = readFileSync('demo/sample.html', 'utf8');

function charge() {
  const dom = new JSDOM(sample, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
function postMsg(w, kind, data) {
  const d = { source: 'ed-app', kind: kind };
  if (data) { for (const k in data) { d[k] = data[k]; } }
  w.dispatchEvent(new w.MessageEvent('message', { data: d }));
}
function key(w, k, opts) {
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',
    Object.assign({ key: k, bubbles: true, cancelable: true }, opts || {})));
}
function keyAltUp(w) {
  w.document.dispatchEvent(new w.KeyboardEvent('keyup',
    { key: 'Alt', bubbles: true, cancelable: true }));
}
function mouse(w, type, target, opts) {
  target.dispatchEvent(new w.MouseEvent(type,
    Object.assign({ bubbles: true, cancelable: true, clientX: 0, clientY: 0 }, opts || {})));
}

/* 1. Alt enfonce : corps marque, Alt relache : marque retiree */
{
  const w = charge().window, doc = w.document;
  assert.ok(!doc.body.classList.contains('ed-alt-zones'), 'inactif au depart');
  key(w, 'Alt');
  assert.ok(doc.body.classList.contains('ed-alt-zones'), 'Alt enfonce : corps marque');
  keyAltUp(w);
  assert.ok(!doc.body.classList.contains('ed-alt-zones'), 'Alt relache : marque retiree');
  /* frappe AltGr : une touche de texte rend la main */
  key(w, 'Alt');
  key(w, 'e', { altKey: true });
  assert.ok(!doc.body.classList.contains('ed-alt-zones'), 'touche de texte : mode quitte');
}

/* 2. survol avec Alt : poignee et infobulle apparaissent, disparaissent au relachement */
{
  const w = charge().window, doc = w.document;
  const p = doc.querySelector('.retenir p');
  key(w, 'Alt');
  mouse(w, 'mousemove', p, { clientX: 40, clientY: 60 });
  const h = doc.querySelector('.ed-zone-handle');
  const tip = doc.querySelector('.ed-zonetip');
  assert.ok(h && h.style.display === 'block', 'poignee visible au survol');
  assert.ok(tip && tip.style.display === 'flex', 'infobulle visible au survol');
  assert.ok(tip.querySelector('select.zt-size'), 'taille dans l infobulle');
  assert.ok(tip.querySelector('select.zt-font'), 'police dans l infobulle');
  assert.equal(tip.querySelectorAll('.zt-align').length, 4, 'quatre boutons d alignement');
  assert.ok(tip.querySelector('.zt-cmt-btn'), 'bouton commentaire de zone');
  keyAltUp(w);
  assert.ok(h.style.display === 'none', 'poignee masquee au relachement');
  assert.ok(tip.style.display === 'none', 'infobulle masquee au relachement');
}

/* 3. resize par la poignee, puis annulation et retablissement */
{
  const w = charge().window, doc = w.document;
  const p = doc.querySelector('.retenir p');
  key(w, 'Alt');
  mouse(w, 'mousemove', p, { clientX: 40, clientY: 60 });
  const h = doc.querySelector('.ed-zone-handle');
  mouse(w, 'mousedown', h, { clientX: 100, clientY: 100 });
  mouse(w, 'mousemove', doc, { clientX: 160, clientY: 130 });
  assert.equal(p.style.width, '60px', 'largeur appliquee au drag');
  assert.equal(p.style.height, '30px', 'hauteur appliquee au drag');
  mouse(w, 'mouseup', doc, { clientX: 160, clientY: 130 });
  assert.equal(p.style.width, '60px', 'taille conservee au relachement');
  keyAltUp(w);
  key(w, 'z', { ctrlKey: true });
  assert.equal(p.style.width, '', 'annulation : largeur restauree');
  assert.equal(p.style.height, '', 'annulation : hauteur restauree');
  key(w, 'y', { ctrlKey: true });
  assert.equal(p.style.width, '60px', 'retablissement : largeur reappliquee');
}

/* 4. deplacement d un bloc parmi ses freres, annulation, retablissement */
{
  const w = charge().window, doc = w.document;
  const box = doc.querySelector('.retenir');
  const h2 = box.querySelector('h2');
  const p = box.querySelector('p');
  assert.ok(box.children[0] === h2 && box.children[1] === p, 'ordre initial : titre puis texte');
  key(w, 'Alt');
  mouse(w, 'mousedown', h2, { clientX: 10, clientY: 10 });
  mouse(w, 'mousemove', doc, { clientX: 30, clientY: 90 });
  mouse(w, 'mouseup', doc, { clientX: 30, clientY: 90 });
  assert.ok(box.children[0] === p && box.children[1] === h2, 'bloc deplace apres son frere');
  assert.equal(p.textContent, doc.querySelector('.retenir p').textContent, 'contenu intact');
  keyAltUp(w);
  key(w, 'z', { ctrlKey: true });
  assert.ok(box.children[0] === h2 && box.children[1] === p, 'annulation : ordre restaure');
  key(w, 'y', { ctrlKey: true });
  assert.ok(box.children[0] === p && box.children[1] === h2, 'retablissement : deplacement rejoue');
}

/* 5. conversion de balise : p devient h2, contenu et attributs conserves */
{
  const w = charge().window, doc = w.document;
  const p = doc.querySelector('.retenir p');
  const text = p.textContent;
  key(w, 'Alt');
  mouse(w, 'mousemove', p, { clientX: 40, clientY: 60 });
  const tip = doc.querySelector('.ed-zonetip');
  const sel = tip.querySelector('select.zt-size');
  sel.value = 'h2';
  sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  const allH2 = doc.querySelectorAll('.retenir h2');
  assert.equal(allH2.length, 2, 'le paragraphe devient un titre');
  const nu = allH2[1];
  assert.equal(nu.textContent, text, 'contenu preserve');
  assert.ok(nu.classList.contains('ed-zone'), 'la nouvelle zone reste marquee');
  assert.ok(nu.hasAttribute('data-ed-idx'), 'index conserve');
  assert.equal(tip.querySelector('select.zt-size').value, 'h2', 'infobulle rafraichie');
  keyAltUp(w);
  key(w, 'z', { ctrlKey: true });
  assert.equal(doc.querySelectorAll('.retenir h2').length, 1, 'annulation : balise p restauree');
  assert.equal(doc.querySelector('.retenir p').textContent, text, 'contenu restaure');
}

/* 6. commentaire de zone : ancre sur le bloc, nettoyage sans perdre le bloc */
{
  const w = charge().window, doc = w.document;
  const p = doc.querySelector('.retenir p');
  key(w, 'Alt');
  mouse(w, 'mousemove', p, { clientX: 40, clientY: 60 });
  const tip = doc.querySelector('.ed-zonetip');
  tip.querySelector('.zt-cmt-btn')
    .dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  postMsg(w, 'comment-anchor', { id: 'kz1' });
  assert.equal(p.getAttribute('data-ed-c'), 'kz1', 'ancre posee sur la zone');
  assert.equal(p.getAttribute('data-ed-zone'), '1', 'marqueur de zone present');
  assert.equal(tip.querySelector('.zt-cmt-btn').textContent, 'Voir le fil', 'bouton rafraichi en ouverture de fil');
  /* contraste : une ancre mot orpheline est depliee, la zone garde son bloc */
  const span = doc.createElement('span');
  span.setAttribute('data-ed-c', 'kx');
  span.textContent = 'mot';
  doc.querySelector('.retenir h2').appendChild(span);
  postMsg(w, 'comments-sync', { ids: [], open: [] });
  assert.ok(!p.hasAttribute('data-ed-c') && !p.hasAttribute('data-ed-zone'),
    'zone orpheline : attributs retires, bloc conserve');
  assert.ok(p.isConnected && p.classList.contains('ed-zone'), 'le bloc reste une zone');
  assert.ok(doc.querySelector('.retenir h2').textContent.indexOf('mot') !== -1,
    'ancre mot depliee');
  assert.equal(doc.querySelectorAll('[data-ed-c]').length, 0, 'plus aucune ancre');
}

/* 7. alignement : bouton centre, annulation */
{
  const w = charge().window, doc = w.document;
  const p = doc.querySelector('.retenir p');
  key(w, 'Alt');
  mouse(w, 'mousemove', p, { clientX: 40, clientY: 60 });
  const tip = doc.querySelector('.ed-zonetip');
  const b = tip.querySelector('.zt-align[data-align="center"]');
  b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(p.style.textAlign, 'center', 'alignement centre applique');
  assert.ok(b.classList.contains('is-on'), 'bouton centre actif');
  keyAltUp(w);
  key(w, 'z', { ctrlKey: true });
  assert.equal(p.style.textAlign, '', 'annulation : alignement restaure');
}

/* 8. coherence des sources */
{
  assert.ok(appSrc.includes('ed-zone-handle'), 'poignee stylee');
  assert.ok(appSrc.includes('.ed-zonetip'), 'infobuille stylee');
  assert.ok(appSrc.includes('data-ed-zone'), 'style des ancres de zone');
  assert.ok(appSrc.includes('body.ed-alt-zones'), 'curseur de deplacement');
  assert.ok(injectSrc.includes('convertZoneTag'), 'conversion de balise');
  assert.ok(injectSrc.includes('cmtSavedZone'), 'commentaire de zone');
  assert.ok(injectSrc.includes('queryLocalFonts'), 'polices installees');
  assert.equal(idxSrc.split('?v=1.46').length - 1, 3, 'cache-busting 1.46 partout');
  assert.ok(pkgSrc.includes('tests/test_zones.mjs'), 'suite : test_zones branche');
}

console.log('test_zones : 8 groupes OK');
