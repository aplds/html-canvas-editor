/* tests/test_snap.mjs — guides d'alignement, insertion au point de dépôt,
   transparence autour d'une page unique, repères sur pages empilées. */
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

/* 1. noyau d'aimantation : accroche le repère le plus proche dans la tolérance */
{
  const dom = charge(sample), w = dom.window, LD = w.LD;
  const near = LD.advanced.snapCore([100, 150, 200], [40, 300], { x: [106], y: [] });
  assert.equal(near.dx, 6, 'accroche à 6 px du bord gauche');
  assert.equal(near.lines.length, 1, 'une ligne verticale');
  assert.equal(near.lines[0].v, 106, 'ligne verticale au repère');
  const far = LD.advanced.snapCore([100, 150, 200], [40, 300], { x: [130], y: [] });
  assert.equal(far.dx, 0, 'aucune accroche au-delà de la tolérance');
  assert.equal(far.lines.length, 0, 'aucune ligne');
  const both = LD.advanced.snapCore([100], [50], { x: [104], y: [47] });
  assert.equal(both.dx, 4, 'accroche horizontale');
  assert.equal(both.dy, -3, 'accroche verticale');
  assert.equal(both.lines.length, 2, 'deux lignes tracées');
}

/* 2. insertion au point de dépôt : positionnée, sélectionnée, annulable */
{
  const dom = charge(sample), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const before = doc.querySelectorAll('.carte').length;
  const el = LD.advanced.insertAt('<p data-x="drop">Depose</p>', 120, 80);
  assert.ok(el && el.isConnected, 'élément inséré');
  assert.ok(/translate\(120px,80px\)/.test(el.style.transform), 'posé au point de dépôt');
  assert.equal(LD.advanced.selected(), el, 'sélectionné');
  assert.equal(doc.querySelectorAll('.carte').length, before, 'aucun impact ailleurs');
  LD.advanced.undo();
  assert.equal(el.isConnected, false, 'insertion annulée');
  LD.advanced.redo();
  assert.equal(el.isConnected, true, 'insertion rétablie');
}

/* 3. page unique : le tour de page redevient transparent en session */
{
  const html = '<!DOCTYPE html><html><head></head>' +
    '<body style="background-color:#dddddd"><div class="page" style="width:794px;height:1123px;background:#ffffff">Bonjour</div></body></html>';
  const dom = charge(html), w = dom.window, doc = w.document, LD = w.LD;
  const page = doc.querySelector('.page');
  assert.ok(doc.body.classList.contains('ed-transparent-bg'), 'fond de page neutralisé');
  assert.equal(page.classList.contains('ed-transparent-bg'), false, 'la page garde son fond');
  const ser = LD.serialize();
  assert.equal(ser.indexOf('ed-transparent-bg'), -1, 'rien de session dans la sérialisation');
}

/* 4. repères : traits de coupe sur pages empilées, lignes sur document continu */
{
  const html = '<!DOCTYPE html><html><head></head><body>' +
    '<div class="page" style="width:794px;height:1123px">Un</div>' +
    '<div class="page" style="width:794px;height:1123px">Deux</div></body></html>';
  const dom = charge(html), w = dom.window, doc = w.document, LD = w.LD;
  LD.guides(true);
  const g = doc.querySelector('[data-ed-guides]');
  assert.ok(g, 'calque de repères posé');
  assert.ok(g.querySelectorAll('div').length >= 16, 'traits de coupe aux coins des pages');
  LD.guides(false);
  assert.equal(doc.querySelector('[data-ed-guides]'), null, 'calque retiré');
  const dom2 = charge(sample), w2 = dom2.window, doc2 = w2.document, LD2 = w2.LD;
  LD2.guides(true);
  assert.ok(doc2.querySelector('[data-ed-guides]'), 'document continu : lignes de coupe');
}

/* 5. relais drag-in vers le parent : seulement pour les fichiers ; un
   glisser d'élément de bibliothèque ne doit pas allumer la zone du parent
   (elle recouvre le cadre et intercepterait le dépôt) */
{
  const dom = charge(sample), w = dom.window, doc = w.document;
  const sent = [];
  w.postMessage = function (m) { sent.push(m && m.kind); };
  const mk = function (types) {
    const ev = new w.Event('dragenter', { bubbles: true, cancelable: true });
    ev.dataTransfer = { types: types };
    doc.dispatchEvent(ev);
  };
  mk(['text/html']);
  assert.equal(sent.indexOf('drag-in'), -1, 'glisser d\u00e9l\u00e9ment : pas de relais drag-in');
  mk(['Files', 'text/html']);
  assert.ok(sent.indexOf('drag-in') !== -1, 'glisser de fichier : relais drag-in conserv\u00e9');
}

console.log('OK — 5 groupes de tests alignement/repères passés.');
