/* tests/test_advanced.mjs — mode avancé (géométrie des éléments). */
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

/* 1. état initial : mode avancé inactif, zones éditables */
const dom = charge(sample);
const w = dom.window, doc = w.document;
const LD = w.LD;
assert.equal(LD.advanced.enabled(), false, 'inactif au départ');
const h1 = doc.querySelector('h1');
assert.notEqual(h1.getAttribute('contenteditable'), 'false', 'zone éditable au départ');

/* 2. activation : zones verrouillées, corps marqué */
LD.advanced.setEnabled(true);
assert.equal(LD.advanced.enabled(), true);
assert.equal(h1.getAttribute('contenteditable'), 'false', 'zone verrouillée en avancé');
assert.ok(doc.body.classList.contains('ed-advanced'), 'classe ed-advanced posée');

/* 3. sélection + déplacement (cumulatif) */
LD.advanced.select(h1);
assert.equal(LD.advanced.selected(), h1, 'élément sélectionné');
LD.advanced.moveBy(h1, 10, 20);
assert.ok(/translate\(10px,20px\)/.test(h1.style.transform), 'translation posée');
LD.advanced.moveBy(h1, -3, 5);
assert.ok(/translate\(7px,25px\)/.test(h1.style.transform), 'translation cumulée');
assert.equal(LD.advanced.dirty(), true, 'mutation avancée = sale');
assert.equal(LD.isDirty(), true, 'isDirty inclut le mode avancé');

/* 4. redimensionnement */
const carte = doc.querySelector('.carte');
LD.advanced.select(carte);
LD.advanced.resize(carte, 300, 200);
assert.equal(carte.style.width, '300px');
assert.equal(carte.style.height, '200px');

/* 5. suppression autorisée en mode avancé */
const ps = doc.querySelectorAll('.carte p');
const avant = ps.length;
LD.advanced.remove(ps[ps.length - 1]);
assert.equal(doc.querySelectorAll('.carte p').length, avant - 1, 'élément retiré');
assert.equal(LD.advanced.selected() === ps[ps.length - 1], false, 'sélection libérée');

/* 6. sérialisation : marqueurs retirés, styles avancés conservés */
const ser = LD.serialize();
assert.ok(!ser.includes('data-ed-idx'), 'pas de data-ed-idx en sortie');
assert.ok(!ser.includes('ed-adv-box') && !ser.includes('ed-adv-handle'), 'cadre de sélection retiré');
assert.ok(!ser.includes('ed-advanced'), 'classe de corps retirée');
assert.ok(ser.includes('translate(7px,25px)'), 'déplacement conservé');
assert.ok(ser.includes('width: 300px'), 'redimensionnement conservé');

/* 7. désactivation : retour au mode texte seul */
LD.advanced.setEnabled(false);
assert.equal(LD.advanced.enabled(), false);
assert.notEqual(h1.getAttribute('contenteditable'), 'false', 'zone de nouveau éditable');
assert.equal(doc.body.classList.contains('ed-advanced'), false, 'classe retirée');
assert.equal(LD.advanced.selected(), null, 'plus de sélection');

/* 8. en mode texte seul, la sélection ne fait rien */
const domTxt = charge(sample);
const LDt = domTxt.window.LD;
LDt.advanced.select(domTxt.window.document.querySelector('h1'));
assert.equal(LDt.advanced.selected(), null, 'sélection refusée hors mode avancé');

console.log('OK — 8 groupes de tests avancés passés.');
