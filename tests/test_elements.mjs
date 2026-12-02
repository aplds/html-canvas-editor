/* tests/test_elements.mjs — bibliothèque, arbre, groupes, verrous. */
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

const dom = charge(sample);
const w = dom.window, doc = w.document;
const LD = w.LD;

/* 1. arbre : nœuds, profondeur, sélection visible */
LD.advanced.setEnabled(true);
const h1 = doc.querySelector('h1');
const carte = doc.querySelector('.carte');
const p = doc.querySelector('.carte p');
let tr = LD.advanced.tree();
assert.ok(tr.length >= 1, 'racine présente (' + tr.length + ' ligne)');
assert.ok(tr.every(n => n.depth === 0), 'tout est plié par défaut (racines seules)');
assert.ok(tr.some(n => n.kids && !n.open), 'des racines ont des enfants à déplier');
/* la sélection déplie automatiquement le chemin vers l élément */
LD.advanced.select(p);
tr = LD.advanced.tree();
assert.ok(tr.some(n => n.depth >= 1 && n.sel), 'sélection visible : le chemin se déplie');
LD.advanced.select(h1);
const h1n = LD.advanced.tree().find(n => n.tag === 'h1');
assert.ok(h1n && h1n.sel, 'sélection visible dans l arbre');
/* pliage explicite d un conteneur */
const nOpen = LD.advanced.tree().filter(n => n.tag === 'p').length;
LD.advanced.fold(carte, false);
const nClosed = LD.advanced.tree().filter(n => n.tag === 'p').length;
assert.ok(nOpen > nClosed, 'replier masque les descendants');
LD.advanced.fold(carte, true);
assert.equal(LD.advanced.tree().filter(n => n.tag === 'p').length, nOpen,
  'déplier restaure les descendants');

/* 1b. noms amicaux : i18n envoyée par la page, libellés traduits, renommage */
w.postMessage({ source: 'ed-app', kind: 'set-i18n',
  labels: { reset: 'Réinitialiser', lock: 'Verrouiller', unlock: 'Déverrouiller', del: 'Supprimer' },
  names: { _default: 'Bloc', _children: 'éléments',
    h1: 'Titre principal', p: 'Paragraphe', div: 'Bloc', img: 'Image' } }, '*');
await new Promise(r => setTimeout(r, 20));     /* postMessage vers soi-même est asynchrone */
LD.advanced.expandAll();                       /* tout déplier pour les assertions globales */
tr = LD.advanced.tree();
assert.equal(tr.find(n => n.tag === 'h1').name, 'Titre principal', 'nom amical du h1');
const paras = tr.filter(n => n.tag === 'p');
assert.ok(paras.length >= 1 && paras.every(n => /^Paragraphe( \d+)?$/.test(n.name)),
  'libellés de paragraphes : ' + paras.map(n => n.name).join(', '));
if (paras.length > 1) {
  assert.ok(paras.some(n => n.name === 'Paragraphe 1'), 'doublons numérotés');
}
assert.ok(tr.some(n => /^\d+ éléments$/.test(n.hint)),
  'conteneurs : nombre d enfants en aperçu');
LD.advanced.rename(carte, 'Ma carte');
tr = LD.advanced.tree();
assert.ok(tr.some(n => n.name === 'Ma carte' && n.custom === true),
  'nom personnalisé visible dans l arbre');
LD.advanced.rename(carte, '');
tr = LD.advanced.tree();
assert.ok(!tr.some(n => n.name === 'Ma carte'), 'nom retiré, retour au libellé amical');

/* 2. sélection multiple + déplacement ensemble */
LD.advanced.selectSet([h1, carte]);
assert.equal(LD.advanced.count(), 2, 'deux éléments sélectionnés');
LD.advanced.moveAll(5, 7);
assert.ok(/translate\(5px,7px\)/.test(h1.style.transform), 'h1 déplacé');
assert.ok(/translate\(5px,7px\)/.test(carte.style.transform), 'carte déplacée');

/* 3. groupe : création, appartenance, dissolution */
assert.equal(LD.advanced.group(), true, 'groupe créé');
assert.equal(LD.advanced.isGroup(), true, 'la sélection forme le groupe');
tr = LD.advanced.tree();
assert.ok(tr.filter(n => n.group).length >= 2, 'membres marqués G dans l arbre');
/* édition précise d'un membre (double-clic simulé par l'API) */
LD.advanced.select(carte);
assert.equal(LD.advanced.inGroup(), true, 'le membre appartient au groupe');
assert.equal(LD.advanced.ungroup(), true, 'groupe dissous');
assert.equal(LD.advanced.inGroup(), false, 'plus de groupe');

/* 4. verrou : verrouillé = non sélectionnable, zone non éditable */
LD.advanced.select(h1);
LD.advanced.toggleLock(h1);
assert.equal(LD.advanced.isLocked(h1), true, 'verrouillé');
assert.equal(h1.getAttribute('contenteditable'), 'false', 'zone verrouillée non éditable');
LD.advanced.select(h1);
assert.equal(LD.advanced.count(), 0, 'un élément verrouillé n est pas sélectionnable');
LD.advanced.toggleLock(h1);
assert.equal(LD.advanced.isLocked(h1), false, 'déverrouillé');

/* 5. bibliothèque : snapshot propre, insertion d'une copie, re-marquage */
const html = LD.advanced.snapshot(h1);
assert.ok(html.indexOf('<h1') !== -1, 'le snapshot contient l élément');
assert.ok(html.indexOf('data-ed-idx') === -1, 'le snapshot est propre');
LD.advanced.select(h1);
const newEl = LD.advanced.insertElement('<div class="copie">Un texte ajouté</div>');
assert.ok(newEl, 'copie insérée');
assert.ok(doc.querySelector('.copie'), 'copie présente dans le document');
assert.equal(doc.querySelector('.copie').getAttribute('data-ed-idx') !== null, true,
  'les textes de la copie sont re-marqués éditables');
tr = LD.advanced.tree();
assert.ok(tr.some(n => n.hint === 'Un texte ajouté'),
  'copie visible dans l arbre (aperçu du texte)');

/* 6. sérialisation : copie conservée, marqueurs retirés */
const ser = LD.serialize();
assert.ok(ser.indexOf('Un texte ajouté') !== -1, 'copie conservée à l export');
assert.ok(ser.indexOf('data-ed-idx') === -1, 'sortie propre');
assert.ok(ser.indexOf('ed-adv-box') === -1, 'cadres retirés');
assert.ok(ser.indexOf('translate(5px,7px)') !== -1, 'déplacements conservés');

/* 7. réinitialisation d'élément : géométrie inline retirée */
LD.advanced.select(carte);
LD.advanced.reset(carte);        /* part d'une géométrie propre (déplacements du groupe 2) */
LD.advanced.moveBy(carte, 30, 0);
LD.advanced.resize(carte, 500, 300);
assert.ok(/translate\(30px,0px\)/.test(carte.style.transform), 'déplacement posé');
assert.equal(carte.style.width, '500px', 'taille posée');
assert.equal(LD.advanced.reset(carte), true, 'réinitialisation faite');
assert.equal(carte.style.transform, '', 'transform réinitialisé');
assert.ok(!carte.style.width, 'taille réinitialisée');

/* 8. menu contextuel au clic droit : trois entrées, fermeture au clic */
LD.advanced.select(h1);
h1.dispatchEvent(new w.Event('contextmenu', { bubbles: true, cancelable: true }));
assert.ok(doc.querySelector('.ed-ctx'), 'menu affiché');
assert.equal(doc.querySelectorAll('.ed-ctx-item').length, 5, 'cinq entrées (réinitialiser, devant, derrière, verrouiller, supprimer)');
assert.ok(doc.querySelector('.ed-ctx').textContent.includes('devant'), 'entrée mettre devant');
assert.ok(doc.querySelector('.ed-ctx').textContent.includes('derrière'), 'entrée mettre derrière');
doc.body.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
assert.ok(!doc.querySelector('.ed-ctx'), 'menu fermé au clic ailleurs');

/* 9. suppression dirigée via l'API du menu */
const avant = doc.querySelectorAll('.carte').length;
LD.advanced.remove(doc.querySelector('.copie'));
assert.ok(!doc.querySelector('.copie'), 'copie supprimée');

console.log('OK — 10 groupes de tests éléments passés (arbre pliable inclus).');
