/* tests/test_undo.mjs — annulation globale des actions structurelles. */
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

/* 1. suppression clavier : Ctrl+Z restaure, Ctrl+Maj+Z rétablit */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  LD.advanced.select(h1);
  key(w, 'Delete');
  assert.equal(doc.querySelectorAll('h1').length, 0, 'h1 supprimé');
  assert.equal(LD.advanced.undoDepth(), 1, 'une entrée posée');
  key(w, 'z', { ctrlKey: true });
  assert.equal(doc.querySelectorAll('h1').length, 1, 'h1 restauré par Ctrl+Z');
  assert.equal(LD.advanced.undoDepth(), 0, 'pile undo vidée');
  assert.equal(LD.advanced.redoDepth(), 1, 'entrée passée côté redo');
  key(w, 'z', { ctrlKey: true, shiftKey: true });
  assert.equal(doc.querySelectorAll('h1').length, 0, 'suppression rétablie');
  key(w, 'z', { ctrlKey: true });
  assert.equal(doc.querySelectorAll('h1').length, 1, 'restauré à nouveau');
  assert.ok(h1.textContent.trim().length > 0, 'contenu textuel intact');
}

/* 2. insertion d'élément : annulable et rétablissable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const carte = doc.querySelector('.carte');
  LD.advanced.select(carte);
  const first = LD.advanced.insertElement('<p data-x="undo-ins">Nouveau</p>');
  assert.ok(first && first.isConnected, 'élément inséré');
  LD.advanced.undo();
  assert.equal(first.isConnected, false, 'insertion annulée');
  LD.advanced.redo();
  assert.equal(first.isConnected, true, 'insertion rétablie');
  assert.equal(doc.querySelectorAll('[data-x="undo-ins"]').length, 1, 'la copie est unique');
}

/* 3. flèches clavier : frappes successives fondues en une seule entrée */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const p = doc.querySelector('.carte p');
  LD.advanced.select(p);
  key(w, 'ArrowLeft'); key(w, 'ArrowLeft'); key(w, 'ArrowDown');
  assert.ok(/translate\(-2px,1px\)/.test(p.style.transform), 'déplacement cumulé');
  assert.equal(LD.advanced.undoDepth(), 1, 'trois frappes = une entrée');
  LD.advanced.undo();
  assert.ok(/translate\(0px,0px\)/.test(p.style.transform), 'position d\u2019origine restaurée');
  LD.advanced.redo();
  assert.ok(/translate\(-2px,1px\)/.test(p.style.transform), 'déplacement rétabli');
}

/* 4. groupe : dissolution annulable, recréation rétablissable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  const carte = doc.querySelector('.carte');
  LD.advanced.selectSet([h1, carte]);
  assert.equal(LD.advanced.group(), true, 'groupe créé');
  LD.advanced.select(carte);
  assert.equal(LD.advanced.ungroup(), true, 'groupe dissous');
  assert.equal(LD.advanced.inGroup(), false, 'plus de groupe');
  LD.advanced.undo();
  assert.equal(LD.advanced.inGroup(), true, 'dissolution annulée');
  LD.advanced.redo();
  assert.equal(LD.advanced.inGroup(), false, 'dissolution rétablie');
}

/* 5. verrou : le basculement est annulable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  LD.advanced.toggleLock(h1);
  assert.equal(LD.advanced.isLocked(h1), true, 'verrouillé');
  LD.advanced.undo();
  assert.equal(LD.advanced.isLocked(h1), false, 'verrouillage annulé');
  LD.advanced.redo();
  assert.equal(LD.advanced.isLocked(h1), true, 'verrouillage rétabli');
}

/* 6. renommage : le nom précédent revient */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  LD.advanced.expandAll();      /* tout déplier : l'arbre est plié par défaut */
  const carte = doc.querySelector('.carte');
  LD.advanced.rename(carte, 'Ma carte');
  assert.ok(LD.advanced.tree().some(n => n.name === 'Ma carte'), 'nom posé');
  LD.advanced.undo();
  assert.ok(!LD.advanced.tree().some(n => n.name === 'Ma carte'), 'nom antérieur restauré');
  LD.advanced.redo();
  assert.ok(LD.advanced.tree().some(n => n.name === 'Ma carte'), 'nom rétabli');
}

/* 7. réinitialisation d'élément : la géométrie d'avant revient */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const carte = doc.querySelector('.carte');
  LD.advanced.select(carte);
  LD.advanced.moveBy(carte, 12, 8);
  assert.ok(/translate\(12px,8px\)/.test(carte.style.transform), 'déplacé');
  assert.equal(LD.advanced.reset(carte), true, 'réinitialisé');
  assert.ok(!/translate\(12px,8px\)/.test(carte.style.transform), 'géométrie nettoyée');
  LD.advanced.undo();
  assert.ok(/translate\(12px,8px\)/.test(carte.style.transform), 'déplacement restauré');
  LD.advanced.redo();
  assert.ok(!/translate\(12px,8px\)/.test(carte.style.transform), 'nettoyage rétabli');
}

/* 8. une nouvelle action structurelle vide la pile redo */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  LD.advanced.select(h1);
  key(w, 'Delete');
  LD.advanced.undo();
  assert.equal(LD.advanced.redoDepth(), 1, 'redo disponible');
  LD.advanced.toggleLock(h1);
  assert.equal(LD.advanced.redoDepth(), 0, 'redo purgé par une nouvelle action');
}

console.log('OK — 8 groupes de tests d\u2019annulation passés.');
