/* tests/test_guides.mjs — repères A4 en aperçu (documents continus). */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');

function charge(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
const GUIDE = '[data-ed-guides]';

/* 1. document continu A4 : les repères posent un calque, jamais exporté */
{
  const dom = charge('<!doctype html><html><head><style>@page{size:A4;margin:0}</style></head>' +
    '<body><div class="page" style="width:794px;height:2500px">Long texte au fil continu</div></body></html>');
  const w = dom.window, doc = w.document, LD = w.LD;
  assert.equal(doc.querySelector(GUIDE), null, 'aucun calque avant activation');
  LD.guides(true);
  const g = doc.querySelector(GUIDE);
  assert.ok(g, 'calque de repères posé');
  assert.ok(g.getAttribute('data-ed-injected') === '1', 'marqué session');
  assert.ok(g.style.background.indexOf('1121px') > -1, 'ligne à hauteur A4 - 2px');
  assert.ok(g.style.pointerEvents === 'none', 'le calque ne capte pas les clics');
  assert.ok(LD.serialize().indexOf('data-ed-guides') === -1, 'jamais sérialisé');
  LD.guides(false);
  assert.equal(doc.querySelector(GUIDE), null, 'calque retiré');
}

/* 2. pages empilées : les repères sont sans objet (l'espacement suffit) */
{
  const dom = charge('<!doctype html><html><head><style>@page{size:A4;margin:0}</style></head>' +
    '<body><div class="page" style="width:794px;height:1123px">Un</div>' +
    '<div class="page" style="width:794px;height:1123px">Deux</div></body></html>');
  const w = dom.window, doc = w.document;
  w.LD.guides(true);
  assert.equal(doc.querySelector(GUIDE), null, 'pas de calque pour un document empilé');
  assert.equal(w.LD.paged(), true, 'document détecté comme empilé');
}

/* 3. sans format déclaré : rien à tracer */
{
  const dom = charge('<!doctype html><html><body><p>Sans @page</p></body></html>');
  const w = dom.window;
  w.LD.guides(true);
  assert.equal(w.document.querySelector(GUIDE), null, 'pas de calque sans format de page');
}

console.log('test_guides : 3 groupes OK');
