/* tests/test_inject.mjs — logique d'édition inject.js (jsdom). */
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
function outer(html) {
  const dom = new JSDOM(html);
  return dom.window.document.documentElement.outerHTML;
}

/* 1. marquage */
const dom = charge(sample);
const w = dom.window, doc = w.document;
const zones = [...doc.querySelectorAll('[data-ed-idx]')];
assert.ok(zones.length >= 10, 'au moins 10 zones attendues, got ' + zones.length);
assert.ok(doc.querySelector('h1').hasAttribute('data-ed-idx'), 'le titre doit être une zone');
assert.ok(doc.querySelector('.carte p').hasAttribute('data-ed-idx'), 'le texte des cartes doit être éditable');
assert.ok(!doc.querySelector('.carte').hasAttribute('data-ed-idx'), "un conteneur de blocs n'est pas une zone");
assert.ok(!doc.querySelector('footer').hasAttribute('data-ed-idx'), 'la mention de pied de page est verrouillée');
assert.ok(doc.querySelectorAll('source, script').length === 0, 'rien injecté dans le HTML de base');

/* 2. état initial */
assert.equal(w.LD.isDirty(), false, 'pas sale au départ');
assert.equal(w.LD.drift(), false, 'pas de dérive au départ');

/* 3. édition simulée */
const h1 = doc.querySelector('h1');
h1.textContent = h1.textContent.replace('trois', 'quatre');
assert.equal(w.LD.isDirty(), true, 'sale après édition');
assert.equal(w.LD.edited(), 1, 'une zone modifiée');
assert.equal(w.LD.drift(), false, 'une édition de texte ne crée pas de dérive');

/* 4. sérialisation propre */
const ser = w.LD.serialize();
assert.ok(!ser.includes('data-ed-idx'), 'pas de data-ed-idx dans la sortie');
assert.ok(!ser.includes('ed-zone'), 'pas de ed-zone dans la sortie');
assert.ok(!ser.includes('contenteditable'), 'pas de contenteditable dans la sortie');
assert.ok(!ser.includes('ed-inject'), 'pas de marqueur injecté dans la sortie');
assert.ok(ser.includes('quatre'), 'la modification est conservée');

/* sans édition, la sérialisation reconstitue le document */
const domVierge = charge(sample);
const serVierge = domVierge.window.LD.serialize();
assert.equal(outer(serVierge), outer(sample), 'sans édition, la sérialisation reconstitue le document');

/* 5. dérive structurelle détectée */
const p = doc.querySelector('.carte p');
p.appendChild(doc.createElement('br'));
assert.equal(w.LD.drift(), true, 'un élément ajouté doit être détecté');

/* 6. verrouillage manuel data-ed-noedit */
const avecLock = sample.replace('class="retenir"', 'class="retenir" data-ed-noedit');
const dom2 = charge(avecLock);
assert.ok(!dom2.window.document.querySelector('.retenir h2').hasAttribute('data-ed-idx'),
  'data-ed-noedit verrouille le sous-arbre');

/* 7. relais du dépôt glisser-déposer vers le parent */
{
  const domD = charge(sample);
  const wd = domD.window;
  const got = [];
  wd.addEventListener('message', function (m) { got.push(m.data); });
  const evF = new wd.Event('dragenter', { bubbles: true, cancelable: true });
  evF.dataTransfer = { types: ['Files', 'text/html'] };
  wd.document.dispatchEvent(evF);
  const evE = new wd.Event('dragenter', { bubbles: true, cancelable: true });
  evE.dataTransfer = { types: ['text/html'] };
  wd.document.dispatchEvent(evE);
  wd.document.dispatchEvent(new wd.Event('drop', { bubbles: true, cancelable: true }));
  await new Promise(function (r) { setTimeout(r, 20); });
  const nbIn = got.filter(function (d) { return d && d.source === 'ed-inject' && d.kind === 'drag-in'; }).length;
  assert.equal(nbIn, 1, 'seul le glisser de fichier est relayé au parent');
  assert.ok(got.some(function (d) { return d && d.source === 'ed-inject' && d.kind === 'drag-out'; }),
    'drop doit être relayé au parent');
}

/* 8. fidélité du rendu : white-space naturel gelé, jamais exporté */
{
  const dom2 = charge('<!DOCTYPE html><html><head><style>@page { size: A4 }</style></head><body>'
    + '<div class="page"><p id="a">Texte simple sur une ligne</p>'
    + '<p id="b" style="white-space: pre-wrap; color: #333">Texte preformate</p></div></body></html>');
  const d2 = dom2.window, dd = d2.document;
  const za = dd.getElementById('a'), zb = dd.getElementById('b');
  assert.ok(za && za.hasAttribute('data-ed-idx'), 'zone simple marquee');
  assert.ok(zb && zb.hasAttribute('data-ed-idx'), 'zone pre-wrap marquee');
  const ser = d2.LD.serialize();
  assert.ok(ser.indexOf('pre-wrap') !== -1, 'le white-space propre du document est conserve');
  assert.ok(ser.indexOf('#333') !== -1, 'les styles inline du document sont conserves');
  const sa = /<p id="a"[^>]*>/.exec(ser);
  assert.ok(sa && sa[0].indexOf('white-space') === -1,
    'rien de pose sur une zone simple : ' + JSON.stringify(sa && sa[0]));
}

console.log('OK — 8 groupes de tests passés (' + zones.length + ' zones détectées).');
