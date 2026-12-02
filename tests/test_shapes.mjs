/* tests/test_shapes.mjs — formes SVG : objets posés au point de dépôt,
   sélection de la forme entière au clic, ordre des calques, export propre. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');

function charge(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}

const PAGES = '<!DOCTYPE html><html><head></head><body>' +
  '<div class="page" style="width:794px;height:1123px;background:#ffffff">' +
  '<h1>Titre</h1><p>Texte de la premiere page.</p></div>' +
  '<div class="page" style="width:794px;height:1123px;background:#ffffff">' +
  '<p>Texte de la seconde page.</p></div></body></html>';
const SHAPE = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" ' +
  'viewBox="0 0 120 120" data-x="forme"><circle cx="60" cy="60" r="58" fill="#a1daf8"/></svg>';

/* 1. dépôt d'une forme : objet absolu ancré à la page, centré, annulable */
{
  const dom = charge(PAGES), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const el = LD.advanced.insertAt(SHAPE, 120, 80);
  assert.ok(el && el.isConnected, 'forme insérée');
  assert.equal(el.namespaceURI, 'http://www.w3.org/2000/svg', 'racine SVG');
  assert.equal(el.style.position, 'absolute', 'position absolue');
  assert.equal(el.style.left, '120px', 'ancrée au point de dépôt (x)');
  assert.equal(el.style.top, '80px', 'ancrée au point de dépôt (y)');
  assert.equal(el.parentElement, doc.body,
    'posée au niveau du corps quand aucune page n\u2019est positionnée');
  assert.equal(el.style.zIndex, '1', 'posée au-dessus du contenu (calque le plus haut)');
  const page = doc.querySelector('.page');
  assert.equal(page.style.position, '', 'le document n\u2019est pas modifié pour l\u2019accueillir');
  assert.equal(page.style.zIndex, '', 'aucun z-index imposé à la page');
  assert.equal(LD.advanced.selected(), el, 'forme sélectionnée');
  LD.advanced.undo();
  assert.equal(el.isConnected, false, 'dépôt annulé');
  LD.advanced.redo();
  assert.equal(el.isConnected, true, 'dépôt rétabli');
}

/* 2. clic dans la forme : la forme entière est manipulable, pas le cercle */
{
  const dom = charge(PAGES), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const el = LD.advanced.insertAt(SHAPE, 100, 60);
  const circle = el.querySelector('circle');
  circle.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  doc.dispatchEvent(new w.MouseEvent('mouseup', { bubbles: true }));
  assert.equal(LD.advanced.selected(), el, 'la forme entière est sélectionnée');
  circle.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  assert.equal(LD.advanced.selected(), el, 'clic droit : la forme reste la cible');
  LD.advanced.moveBy(el, 25, 15);
  assert.ok(/translate\(25px,15px\)/.test(el.style.transform),
    'déplacement composé avec l\u2019ancrage absolu');
}

/* 3. ordre des calques : devant / derrière, sans toucher au flux */
{
  const dom = charge(PAGES), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const h1 = doc.querySelector('h1');
  LD.advanced.select(h1);
  LD.advanced.order(h1, true);
  assert.equal(h1.style.position, 'relative', 'élément de flux rendu graduable');
  assert.equal(h1.style.zIndex, '1', 'devant : premier calque');
  LD.advanced.order(h1, false);
  assert.equal(h1.style.zIndex, '-1', 'derrière : sous les calques gradués');
  LD.advanced.undo();
  assert.equal(h1.style.zIndex, '1', 'ordre annulé');
  LD.advanced.redo();
  assert.equal(h1.style.zIndex, '-1', 'ordre rétabli');
  const el = LD.advanced.insertAt(SHAPE, 50, 50);
  LD.advanced.order(el, false);
  assert.equal(el.style.zIndex, '-1', 'forme envoyée derrière le contenu');
  assert.equal(el.style.position, 'absolute', 'le placement absolu est préservé');
  assert.equal(doc.body.style.zIndex, '', 'corps statique : aucun contexte imposé');
  /* z-index des classes CSS (style calculé), pas seulement inline */
  const carte = doc.createElement('div');
  carte.style.zIndex = '7';
  doc.body.appendChild(carte);
  LD.advanced.order(el, true);
  assert.equal(el.style.zIndex, '8', 'devant : compte le z-index calculé des frères');
}

/* 4. sérialisation : l'objet et son calque voyagent dans le fichier */
{
  const dom = charge(PAGES), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const el = LD.advanced.insertAt(SHAPE, 120, 80);
  LD.advanced.order(el, true);
  const ser = LD.serialize();
  assert.ok(ser.indexOf('data-x="forme"') !== -1, 'forme exportée');
  assert.ok(/position:\s*absolute/.test(ser), 'ancrage exporté');
  assert.ok(/left:\s*120px/.test(ser), 'position exportée');
  assert.ok(/z-index:\s*1/.test(ser), 'calque exporté');
  assert.ok(ser.indexOf('ed-zone') === -1 || ser.indexOf('ed-transparent-bg') === -1,
    'rien de session dans la sérialisation');
}

console.log('OK — 4 groupes de tests formes passés.');
