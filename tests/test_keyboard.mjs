/* tests/test_keyboard.mjs — édition au clavier : redimensionnement Alt+flèches,
   duplication Ctrl+D, parcours Tab, sélection Alt+clic à travers les piles. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');
const sample = readFileSync('demo/sample.html', 'utf8');

function charge(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
function key(w, k, opts) {
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',
    Object.assign({ key: k, bubbles: true, cancelable: true }, opts || {})));
}
function altClick(w, target) {
  target.dispatchEvent(new w.MouseEvent('mousedown',
    { bubbles: true, cancelable: true, altKey: true, clientX: 10, clientY: 10 }));
}

/* 1. Alt+flèches : redimensionnement, frappes fondues, annulable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const carte = doc.querySelector('.carte');
  LD.advanced.select(carte);
  key(w, 'ArrowRight', { altKey: true, shiftKey: true });
  key(w, 'ArrowRight', { altKey: true, shiftKey: true });
  assert.equal(carte.style.width, '20px', 'largeur cumulée par frappes');
  assert.ok(parseInt(carte.style.height, 10) >= 8, 'hauteur minimale posée');
  assert.equal(LD.advanced.undoDepth(), 1, 'deux frappes = une entrée');
  LD.advanced.undo();
  assert.equal(carte.style.width, '', 'largeur d\u2019origine restaurée');
  LD.advanced.redo();
  assert.equal(carte.style.width, '20px', 'redimensionnement rétabli');
}

/* 2. Ctrl+D : duplication, décalage de la copie, annulable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  LD.advanced.select(h1);
  key(w, 'd', { ctrlKey: true });
  const clones = [...doc.querySelectorAll('h1')].filter(function (x) { return x !== h1; });
  assert.equal(clones.length, 1, 'un clone posé');
  assert.ok(/translate\(10px,10px\)/.test(clones[0].style.transform), 'copie décalée');
  assert.equal(LD.advanced.selected(), clones[0], 'sélection passée sur la copie');
  key(w, 'z', { ctrlKey: true });
  assert.equal(doc.querySelectorAll('h1').length, 1, 'duplication annulée');
  key(w, 'z', { ctrlKey: true, shiftKey: true });
  assert.equal(doc.querySelectorAll('h1').length, 2, 'duplication rétablie');
}

/* 3. Tab / Maj+Tab : parcours dans l'ordre du panneau Structure */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  LD.advanced.tree();               /* peuple l'ordre de parcours */
  const h1 = doc.querySelector('h1');
  LD.advanced.select(h1);
  key(w, 'Tab');
  const s1 = LD.advanced.selected();
  assert.ok(s1 && s1 !== h1, 'Tab avance la sélection');
  assert.ok(s1.isConnected, 'élément connecté');
  key(w, 'Tab', { shiftKey: true });
  assert.equal(LD.advanced.selected(), h1, 'Maj+Tab revient en arrière');
}

/* 4. Alt+clic : attraper l'élément situé dessous, puis reboucler */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  const p = doc.querySelector('.carte p');
  doc.elementsFromPoint = function () { return [h1, p]; };   /* hors moteur de rendu */
  altClick(w, h1);
  assert.equal(LD.advanced.selected(), h1, 'premier Alt+clic : dessus');
  altClick(w, h1);
  assert.equal(LD.advanced.selected(), p, 'second Alt+clic : dessous');
  altClick(w, h1);
  assert.equal(LD.advanced.selected(), h1, 'troisième Alt+clic : reboucle');
}

/* 5. hasSelection : le parent sait si une sélection existe (relais clavier) */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  assert.equal(LD.advanced.hasSelection(), false, 'rien au départ');
  LD.advanced.select(doc.querySelector('h1'));
  assert.equal(LD.advanced.hasSelection(), true, 'sélection détectée');
  key(w, 'Escape');
  assert.equal(LD.advanced.hasSelection(), false, 'désélectionnée par Échap');
}

/* 6. Entrée : retour à la ligne dans une zone de texte */
{
  const dom = charge(sample), w = dom.window, doc = w.document;
  const zone = doc.querySelector('.logo');
  assert.ok(zone, "zone .logo dans l'exemple");
  let tn = null;
  const find = (n) => {
    if (tn) { return; }
    if (n.nodeType === 3 && n.length > 3) { tn = n; return; }
    Array.prototype.forEach.call(n.childNodes || [], find);
  };
  find(zone);
  assert.ok(tn, 'texte trouvé dans la zone');
  const sel = w.getSelection();
  const r = doc.createRange();
  r.setStart(tn, 3); r.collapse(true);
  sel.removeAllRanges(); sel.addRange(r);
  zone.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(zone.querySelectorAll('br').length, 1, 'un <br> posé par Entrée');
  zone.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(zone.querySelectorAll('br').length, 2, 'Entrée encore : deuxième <br>');
  zone.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
  assert.equal(zone.querySelectorAll('br').length, 2, 'Ctrl+Entrée silencieux');
  const appSrc = readFileSync('app.js', 'utf8');
  assert.ok(injectSrc.includes('function insertLineBreak'), 'fonction insertLineBreak dans inject.js');
  assert.ok(injectSrc.includes('function isBlockEndBr'), 'détection de fin de bloc');
  assert.ok(injectSrc.includes('data-ed-ph'), '<br> fictif balisé en fin de bloc');
  assert.ok(!injectSrc.includes('enter-blocked'), 'plus de blocage Entrée dans inject.js');
  assert.ok(!appSrc.includes('enter-blocked'), 'plus de toast verrouillé dans app.js');
}

/* 7. Entrée en fin de zone : <br> réel + <br> fictif retiré à la sortie */
{
  const dom = charge(sample), w = dom.window, doc = w.document;
  const zone = doc.querySelector('.carte p') || doc.querySelector('.carte');
  let last = null;
  const walk = (x) => {
    if (x.nodeType === 3 && x.length > 0) { last = x; }
    Array.prototype.forEach.call(x.childNodes || [], walk);
  };
  walk(zone);
  const sel = w.getSelection();
  const r = doc.createRange();
  r.setStart(last, last.length); r.collapse(true);
  sel.removeAllRanges(); sel.addRange(r);
  zone.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(zone.querySelectorAll('br').length, 2, 'br réel + br fictif en fin de bloc');
  assert.equal(zone.querySelectorAll('br[data-ed-ph]').length, 1, 'le br fictif est balisé');
  zone.dispatchEvent(new w.Event('focusout', { bubbles: true }));
  assert.equal(zone.querySelectorAll('br').length, 1, 'br fictif retiré à la sortie');
  assert.equal(zone.querySelectorAll('br[data-ed-ph]').length, 0, 'plus aucun br balisé');
}

console.log('OK — 7 groupes de tests clavier passés.');
