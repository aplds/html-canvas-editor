/* tests/test_hidden.mjs - l attribut hidden doit gagner sur les regles display.
   Un element paraît masquable via el.X.hidden = ... mais une regle CSS auteur
   display:flex ou inline-flex l emporte sur le [hidden] du navigateur : la
   barre reste visible alors que le JavaScript la croit cachee (vu en prod :
   bouton x de la barre de brouillon, ligne Fond, boutons Grouper/Degrouper).
   Ce test recoupe app.js, index.html et style.css. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const appSrc = readFileSync('app.js', 'utf8');
const cssSrc = readFileSync('style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const htmlSrc = readFileSync('index.html', 'utf8');

/* 1. id -> classes (index.html + createElement dynamiques) */
const classes = {};
function declare(id, cls) { classes[id] = cls.trim().split(' ').filter(Boolean); }
{
  const tags = htmlSrc.match(/<[a-zA-Z][^>]*>/g) || [];
  for (const tg of tags) {
    const idm = / id="([^"]+)"/.exec(tg);
    if (!idm) { continue; }
    const clm = / class="([^"]*)"/.exec(tg);
    declare(idm[1], clm ? clm[1] : '');
  }
  for (const m of appSrc.matchAll(/el\.[A-Za-z]+\.id = '([a-z0-9-]+)';.*?className = '([^']*)'/g)) {
    declare(m[1], m[2]);
  }
}

/* 2. variable el.X -> id (une ligne porte plusieurs affectations) */
const varId = {};
for (const m of appSrc.matchAll(/el\.([A-Za-z]+) = \$\('([a-z0-9-]+)/g)) { varId[m[1]] = m[2]; }
for (const m of appSrc.matchAll(/el\.([A-Za-z]+)\.id = '([a-z0-9-]+)'/g)) { varId[m[1]] = m[2]; }

/* 3. ids reels masques par hidden = ... */
const toggled = new Set();
for (const m of appSrc.matchAll(/([A-Za-z]+)\.hidden = /g)) {
  if (varId[m[1]]) { toggled.add(varId[m[1]]); }
}

/* 4. regles CSS portant un display */
const rules = [];
for (const bloc of cssSrc.match(/[^{}]+\{[^{}]*\}/g) || []) {
  const b = bloc.indexOf('{');
  const sel = bloc.slice(0, b).trim();
  const body = bloc.slice(b + 1, bloc.length - 1);
  let disp = null;
  let important = body.indexOf('!important') !== -1;
  for (const dec of body.split(';')) {
    const d = dec.trim();
    if (d.indexOf('display:') === 0) { disp = d.slice(8).replace('!important', '').trim(); }
  }
  if (disp) { rules.push({ sel: sel, display: disp, important: important }); }
}

/* le selecteur vise-t-il #id ou une classe de l id, a une frontiere pres ? */
function suffixeOk(s, tok) {
  let i = s.indexOf(tok);
  while (i !== -1) {
    const ap = s.slice(i + tok.length);
    if (ap === '' || ' .:[]>,~+()'.indexOf(ap[0]) !== -1) { return true; }
    i = s.indexOf(tok, i + 1);
  }
  return false;
}
function concerne(id, rule) {
  if (rule.sel.indexOf('[') !== -1) { return false; }
  const cls = classes[id] || [];
  return rule.sel.split(',').some(function (s) {
    return suffixeOk(s, '#' + id) || cls.some(function (c) { return suffixeOk(s, '.' + c); });
  });
}
/* contre-regle : globale [hidden] !important ou specifique #id[hidden] */
const regleGlobale = rules.some(function (r) {
  return r.display === 'none' && r.important &&
    r.sel.split(',').some(function (s) { return s.trim() === '[hidden]'; });
});
function contreRegle(id) {
  if (regleGlobale) { return true; }
  return rules.some(function (r) {
    return r.display === 'none' &&
      r.sel.split(',').some(function (s) { return s.indexOf('#' + id + '[hidden]') !== -1; });
  });
}

/* groupe 1 : tout id masquable dont le display vient du CSS doit etre couvert */
{
  const coupables = [];
  for (const id of toggled) {
    const affichees = rules.filter(function (r) { return r.display !== 'none' && concerne(id, r); });
    if (affichees.length && !contreRegle(id)) { coupables.push(id); }
  }
  assert.deepEqual(coupables, [],
    'ids masquables sans contre-regle [hidden] : ' + coupables.join(', '));
  assert.ok(toggled.size >= 10, 'elements masquables detectes : ' + toggled.size);
}

/* groupe 2 : les regressions historiques sont couvertes */
{
  for (const id of ['ed-resume', 'ed-prop-bg-row', 'ed-btn-group', 'ed-btn-ungroup', 'ed-empty']) {
    assert.ok(contreRegle(id), 'contre-regle [hidden] pour ' + id);
  }
  assert.ok(regleGlobale, 'style.css : contre-regle globale [hidden] en place');
}

/* groupe 3 : le parseur voit bien le piege (le test ne reste pas muet) */
{
  const flexResume = rules.filter(function (r) {
    return r.display === 'flex' && r.sel.indexOf('#ed-resume') !== -1 && r.sel.indexOf('[') === -1;
  });
  assert.ok(flexResume.length === 1, '#ed-resume a une regle display:flex');
  const btnInline = rules.filter(function (r) {
    return r.display === 'inline-flex' && r.sel.trim() === '.ed-btn';
  });
  assert.ok(btnInline.length === 1, '.ed-btn a une regle display:inline-flex');
  assert.ok(!concerne('ed-layers', { sel: '#ed-layers-list', display: 'flex' }),
    'ed-layers-list est un autre element : pas de faux positif');
}

console.log('OK - 3 groupes de tests hidden/display passes (' + toggled.size + ' ids masquables).');
