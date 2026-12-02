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
  const g = doc.querySelector(GUIDE);
  assert.ok(g, 'calque de traits de coupe posé pour un document empilé');
  assert.ok(g.querySelectorAll('div').length >= 16,
    'quatre coins marqués par page (2 pages x 8 traits minimum)');
  assert.ok(g.hasAttribute('data-ed-injected'), 'calque marqué comme injecté');
  w.LD.guides(false);
  assert.equal(doc.querySelector(GUIDE), null, 'calque retiré sur demande');
  assert.equal(w.LD.paged(), true, 'document détecté comme empilé');
}

/* 3. sans format déclaré : repli A4 (m\u00eame hypoth\u00e8se que le cadre) */
{
  const dom = charge('<!doctype html><html><body><p>Sans @page</p></body></html>');
  const w = dom.window;
  w.LD.guides(true);
  const g = w.document.querySelector(GUIDE);
  assert.ok(g, 'calque pos\u00e9 malgr\u00e9 l absence de format d\u00e9clar\u00e9');
  assert.ok(g.style.background.indexOf('1121px') > -1, 'repli A4 : coupe \u00e0 1123 px');
}

/* 4. conteneur intermédiaire peint : neutralisé en session, jamais exporté */
{
  const dom = charge('<!doctype html><html><head><style>@page{size:A4;margin:0}</style></head>' +
    '<body><div class="feuilles" style="background:#fff">' +
    '<div class="page" style="width:794px;height:1123px">Un</div>' +
    '<div class="page" style="width:794px;height:1123px">Deux</div>' +
    '</div></body></html>');
  const w = dom.window, doc = w.document, LD = w.LD;
  assert.equal(LD.paged(), true, 'document empilé détecté');
  const wrap = doc.querySelector('.feuilles');
  assert.ok(wrap.classList.contains('ed-transparent-bg'), 'conteneur neutralisé');
  const s = LD.serialize();
  assert.ok(s.indexOf('ed-transparent-bg') === -1, 'classe de session absente de l export');
  assert.ok(s.indexOf('class="feuilles"') > -1, 'classe d origine conservée');
}

console.log('test_guides : 4 groupes OK');
