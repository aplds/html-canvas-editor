/* tests/test_selbar.mjs — barre de sélection : apparition, toggles, surbrillance. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');
const sample = readFileSync('demo/sample.html', 'utf8');

function charge() {
  const dom = new JSDOM(sample, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
function select(w, node, start, end) {
  const r = w.document.createRange();
  r.setStart(node, start);
  r.setEnd(node, end);
  const s = w.getSelection();
  s.removeAllRanges();
  s.addRange(r);
  return s;
}

/* 1. apparition : visible sur sélection dans une zone éditable, cachée sinon */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const h1 = doc.querySelector('h1');
  select(w, h1.firstChild, 0, 5);
  w.LD.selbar.tick();
  assert.ok(w.LD.selbar.visible(), 'barre visible sur sélection dans une zone');
  const bar = doc.querySelector('.ed-selbar');
  assert.ok(bar, 'barre présente dans le document');
  assert.equal(bar.getAttribute('data-ed-injected'), '1', 'barre marquée injectée (jamais exportée)');
  select(w, h1.firstChild, 2, 2);
  w.LD.selbar.tick();
  assert.equal(w.LD.selbar.visible(), false, 'sélection effondrée : barre cachée');
  h1.setAttribute('contenteditable', 'false');
  select(w, h1.firstChild, 0, 5);
  w.LD.selbar.tick();
  assert.equal(w.LD.selbar.visible(), false, 'zone verrouillée : barre cachée');
}

/* 2. boutons b/i/u/s : execCommand + notify input */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const cmds = [];
  doc.execCommand = (cmd) => { cmds.push(cmd); return true; };
  const posted = [];
  try { w.postMessage = (m) => posted.push(m); } catch (e) { /* postMessage non remplaçable */ }
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  const btns = [...doc.querySelectorAll('.ed-selbar button.ed-fmt')];
  assert.equal(btns.length, 4, 'quatre boutons de mise en forme');
  btns[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.deepEqual(cmds, ['bold'], 'gras appliqué via execCommand');
  assert.ok(posted.some(m => m && m.kind === 'input'), 'notify input envoyé');
}

/* 3. états actifs : queryCommandState reflété en classe is-on */
{
  const dom = charge(), w = dom.window, doc = w.document;
  doc.queryCommandState = (cmd) => cmd === 'italic';
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  const btns = [...doc.querySelectorAll('.ed-selbar button.ed-fmt')];
  assert.equal(btns[1].classList.contains('is-on'), true, 'italique actif reflété');
  assert.equal(btns[0].classList.contains('is-on'), false, 'gras inactif');
}

/* 4. surbrillance : pose, texte inchangé, document sale, export propre */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const p = doc.querySelector('.carte p');
  const before = p.textContent;
  assert.equal(w.LD.isDirty(), false, 'propre au départ');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.highlight('#f8ac00');
  const mark = p.querySelector('mark');
  assert.ok(mark, 'mark posé');
  const bg = mark.style.backgroundColor.toLowerCase().replace(/\s+/g, '');
  assert.ok(bg === '#f8ac00' || bg === 'rgb(248,172,0)', 'couleur appliquée : ' + bg);
  assert.equal(p.textContent, before, 'texte inchangé');
  assert.equal(w.LD.isDirty(), true, 'surbrillance seule rend le document sale');
  const out = w.LD.serialize();
  assert.ok(/background-color/i.test(out), "le mark part dans lexport");
  assert.ok(!out.includes("ed-selbar"), "la barre ne part jamais dans lexport");
}

/* 5. surbrillance : même couleur = retrait, autre couleur = recoloration, off */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const p = doc.querySelector('.carte p');
  const before = p.textContent;
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.highlight('#f8ac00');
  w.LD.selbar.highlight('#f8ac00');
  assert.equal(p.querySelector('mark'), null, 'même couleur : mark retiré');
  assert.equal(p.textContent, before, 'texte préservé');
  w.LD.selbar.highlight('#3fb498');
  w.LD.selbar.highlight('#f8ac00');
  const mk = p.querySelector('mark');
  const bg2 = mk ? mk.style.backgroundColor.toLowerCase().replace(/\s+/g, '') : '';
  assert.ok(mk && (bg2 === '#f8ac00' || bg2 === 'rgb(248,172,0)'), 'recoloré : ' + bg2);
  w.LD.selbar.highlight(null);
  assert.equal(p.querySelector('mark'), null, 'retrait : mark retiré');
  assert.equal(p.textContent, before, 'texte toujours préservé');
}

/* 6. palette : set-palette remplace les pastilles, entrées invalides filtrées */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  assert.equal(doc.querySelectorAll('.ed-selbar .ed-hl').length, 8, 'palette neutre par défaut : 8 pastilles');
  w.dispatchEvent(new w.MessageEvent('message', { data: {
    source: 'ed-app', kind: 'set-palette',
    colors: ['#f8ac00', '#282929', 'pasunecouleur', '#3fb498']
  } }));
  assert.deepEqual(w.LD.selbar.colors(), ['#f8ac00', '#282929', '#3fb498'], 'palette du document, entrée invalide filtrée');
  assert.equal(doc.querySelectorAll('.ed-selbar .ed-hl').length, 3, 'pastilles reconstruites : 3');
}

/* 7. clavier : Ctrl+B dans une zone applique le gras et intercepte le défaut */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const cmds = [];
  doc.execCommand = (cmd) => { cmds.push(cmd); return true; };
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  const ev = new w.KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true });
  p.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true, 'Ctrl+B intercepté');
  assert.deepEqual(cmds, ['bold'], 'gras appliqué par le clavier');
}

/* 8. Échap masque la barre, le mode avancé la cache */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  assert.ok(w.LD.selbar.visible(), 'barre visible');
  p.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(w.LD.selbar.visible(), false, 'Échap masque la barre');
  w.LD.selbar.tick();
  assert.ok(w.LD.selbar.visible(), 'barre de retour sur tick');
  w.LD.advanced.setEnabled(true);
  assert.equal(w.LD.selbar.visible(), false, 'mode avancé : barre cachée');
  w.LD.advanced.setEnabled(false);
}

console.log('OK — 8 groupes de tests barre de sélection passés.');
