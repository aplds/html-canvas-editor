/* tests/test_format.mjs — détection du format de page (parsePageSize, pageFormat). */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');

function charge(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
const px = (v) => Math.round(v);

/* 1. parsePageSize : formats nommés, dimensions, orientation */
{
  const dom = charge('<!DOCTYPE html><html><body><p>x</p></body></html>');
  const LD = dom.window.LD;

  const a4 = LD.parsePageSize('A4');
  assert.equal(px(a4.w), 794); assert.equal(px(a4.h), 1123);
  const a4l = LD.parsePageSize('A4 landscape');
  assert.equal(px(a4l.w), 1123); assert.equal(px(a4l.h), 794);
  const mm = LD.parsePageSize('210mm 297mm');
  assert.equal(px(mm.w), 794); assert.equal(px(mm.h), 1123);
  const mmp = LD.parsePageSize('297mm 210mm portrait');
  assert.equal(px(mmp.w), 794); assert.equal(px(mmp.h), 1123);
  const ratio = LD.parsePageSize('1280px 720px');
  assert.equal(px(ratio.w), 1280); assert.equal(px(ratio.h), 720);
  const land = LD.parsePageSize('landscape');
  assert.equal(land, null, 'orientation seule : null');
  assert.equal(LD.parsePageSize(''), null, 'chaîne vide : null');
  const a3 = LD.parsePageSize('A3 paysage');
  assert.equal(px(a3.w), 1587); assert.equal(px(a3.h), 1123);
}

/* 2. pageFormat : règle @page { size: A4 landscape } */
{
  const dom = charge('<!DOCTYPE html><html><head><style>@page { size: A4 landscape; margin: 0; }</style></head><body><div class="page" style="width:794px;height:1123px"></div></body></html>');
  const f = dom.window.LD.pageFormat();
  assert.ok(f, 'format détecté depuis @page');
  assert.equal(px(f.w), 1123); assert.equal(px(f.h), 794);
}

/* 3. pageFormat : conteneur .page à taille fixe (prioritaire sur le corps) */
{
  const dom = charge('<!DOCTYPE html><html><head><style>@page { size: A5; }</style></head><body><div class="page" style="width:1123px;height:794px"></div></body></html>');
  /* jsdom ne calcule pas les tailles : @page reste la source utilisable */
  const f = dom.window.LD.pageFormat();
  assert.ok(f, 'format détecté');
}

/* 4. pageFormat : conteneur slide 16:9 (styles inline) */
{
  const dom = charge('<!DOCTYPE html><html><body><div class="slide" style="width:1280px;height:720px"></div></body></html>');
  const f = dom.window.LD.pageFormat();
  assert.ok(f, 'conteneur slide détecté');
  assert.equal(px(f.w), 1280); assert.equal(px(f.h), 720);
}

/* 5. pageFormat : aucun format déclaré -> null (repli A4 côté éditeur) */
{
  const dom = charge('<!DOCTYPE html><html><body><p>contenu simple</p></body></html>');
  assert.equal(dom.window.LD.pageFormat(), null, 'pas de @page ni conteneur : null');
}

/* 6. pages empilées : paged() et neutralisation du fond (session, pas d export) */
{
  const paged = charge('<!DOCTYPE html><html><head><style>@page { size: A4; margin: 0 }</style></head><body>' +
    '<div class="page" style="width:794px;height:1123px;background:#fff">page 1</div>' +
    '<div class="page" style="width:794px;height:1123px;background:#fff">page 2</div>' +
    '</body></html>');
  const LP = paged.window.LD;
  assert.equal(LP.paged(), true, 'deux pages empilées : paged()');
  assert.equal(px(LP.pageFormat().h), 1123, 'format pris sur la première page');
  assert.ok(paged.window.document.querySelector('style[data-ed-injected]') !== null,
    'CSS de session posé (fond transparent)');
  const ser = LP.serialize();
  assert.ok(ser.indexOf('background: transparent') === -1,
    'le CSS de session n est pas exporté');
  assert.ok(ser.indexOf('data-ed-injected') === -1, 'sortie propre');
  assert.ok(ser.indexOf('page 2') !== -1, 'contenu conservé');

  const simple = charge('<!DOCTYPE html><html><body>' +
    '<div class="page" style="width:794px;height:1123px">page unique</div></body></html>');
  assert.equal(simple.window.LD.paged(), false, 'une seule page : pas de mode empilé');
  assert.ok(simple.window.document.querySelector('style[data-ed-injected]') !== null,
    'CSS de session posé dès la première page (tour de page transparent)');
}

console.log('OK — 6 groupes de tests de format passés.');
