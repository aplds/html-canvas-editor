/* tests/test_links.mjs — hyperliens : pas de navigation, menu au double-clic,
   adresse annulable, retrait conservant le texte. */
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
/* pose un lien dans un paragraphe et le renvoie */
function poseLien(doc) {
  const p = doc.querySelector('.carte p');
  p.innerHTML = 'Voir <a href="https://example.com/">le guide</a> maintenant.';
  return p.querySelector('a');
}

/* 1. clic : jamais de navigation, le clic reste éditable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  const a = poseLien(doc);
  const ev = new w.MouseEvent('click', { bubbles: true, cancelable: true });
  a.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true, 'clic neutralisé (pas de navigation)');
  assert.equal(a.isConnected, true, 'le lien reste en place');
  assert.ok(LD && LD.advanced, 'module intact');
}

/* 2. double-clic : menu du lien, Échap le referme */
{
  const dom = charge(sample), w = dom.window, doc = w.document;
  const a = poseLien(doc);
  a.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  const m = doc.querySelector('.ed-ctx');
  assert.ok(m, 'menu du lien ouvert');
  assert.equal(m.querySelectorAll('.ed-ctx-item').length, 3, 'trois entrées');
  assert.ok(m.textContent.includes('adresse'), 'entrée modifier l\u2019adresse');
  assert.ok(m.textContent.includes('Retirer'), 'entrée retirer le lien');
  key(w, 'Escape');
  assert.equal(doc.querySelector('.ed-ctx'), null, 'Échap referme le menu');
}

/* 3. adresse : modification annulable et rétablissable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  const a = poseLien(doc);
  LD.advanced.links.setHref(a, 'https://exemple.fr/');
  assert.equal(a.getAttribute('href'), 'https://exemple.fr/', 'adresse posée');
  LD.advanced.links.setHref(a, null);
  assert.equal(a.hasAttribute('href'), false, 'adresse retirée');
  LD.advanced.undo();
  assert.equal(a.getAttribute('href'), 'https://exemple.fr/', 'retrait annulé');
  LD.advanced.redo();
  assert.equal(a.hasAttribute('href'), false, 'retrait rétabli');
}

/* 4. retrait du lien : le texte visible est conservé, aller-retour complet */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  const p = doc.querySelector('.carte p');
  const a = poseLien(doc);
  const avant = p.textContent;
  LD.advanced.links.unwrap(a);
  assert.equal(a.isConnected, false, 'lien retiré');
  assert.equal(doc.querySelectorAll('a').length, 0, 'plus aucun lien');
  assert.equal(p.textContent, avant, 'texte visible conservé');
  LD.advanced.undo();
  const a2 = doc.querySelector('.carte p a');
  assert.ok(a2, 'lien restauré');
  assert.equal(a2.textContent, 'le guide', 'contenu du lien restauré');
  LD.advanced.redo();
  assert.equal(doc.querySelector('.carte p a'), null, 'retrait rétabli');
  assert.equal(p.textContent, avant, 'texte toujours intact');
}

/* 5. mode avancé : le double-clic ouvre le menu, pas l'édition de zone */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const a = poseLien(doc);
  a.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  assert.ok(doc.querySelector('.ed-ctx'), 'menu ouvert en mode avancé');
  key(w, 'Escape');
  assert.equal(doc.querySelector('.ed-ctx'), null, 'menu refermé');
  LD.advanced.select(a);
  key(w, 'Delete');
  assert.equal(a.isConnected, false, 'Suppr retire un lien sélectionné');
  LD.advanced.undo();
  assert.equal(a.isConnected, true, 'suppression annulée');
}

console.log('OK — 5 groupes de tests liens passés.');
