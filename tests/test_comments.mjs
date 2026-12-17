/* tests/test_comments.mjs — commentaires : ancres dans le texte, fil dans le xml, cohérence. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');
const xmlSrc = readFileSync('xml.js', 'utf8');
const sample = readFileSync('demo/sample.html', 'utf8');
const appSrc = readFileSync('app.js', 'utf8');
const idxSrc = readFileSync('index.html', 'utf8');
const cssSrc = readFileSync('style.css', 'utf8');
const pkgSrc = readFileSync('package.json', 'utf8');

function charge() {
  const dom = new JSDOM(sample, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
function chargeXml() {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { runScripts: 'outside-only' });
  dom.window.eval(xmlSrc);
  return dom.window;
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
function postMsg(w, kind, data) {
  const d = { source: 'ed-app', kind: kind };
  if (data) { for (const k in data) { d[k] = data[k]; } }
  w.dispatchEvent(new w.MessageEvent('message', { data: d }));
}
/* parcours complet : sélection, clic Commenter, pose de l'ancre */
function poseAncre(w, id) {
  const doc = w.document;
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  doc.querySelector('.ed-selbar button.ed-comment')
    .dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  postMsg(w, 'comment-anchor', { id: id });
}

/* 1. xml : aller-retour du fil complet (humain, llm, réponse, clôture, CDATA) */
{
  const w = chargeXml(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<!DOCTYPE html><html><body><p>Bonjour <span data-ed-c="k1">le monde</span></p></body></html>');
  m.comments.push({
    id: 'k1', author: 'Tintin', role: 'human', created: '2026-12-07T10:00:00.000Z',
    closed: false, text: 'Ce passage ]]> est délicat',
    replies: [{ id: 'k2', author: 'Milou', role: 'human', created: '2026-12-07T10:05:00.000Z', closing: false, text: 'Bien vu' }]
  });
  m.comments.push({
    id: 'k3', role: 'llm', created: '2026-12-07T11:00:00.000Z', closed: true,
    text: 'Ticket traité', replies: [{ id: 'k4', role: 'llm', created: '2026-12-07T12:00:00.000Z', closing: true, text: 'Corrigé dans la version 2' }]
  });
  const xml = X.serialize(m);
  assert.ok(xml.includes('<comments>'), 'bloc comments dans le fichier');
  assert.ok(!xml.includes('id="k3" author'), 'commentaire llm : attribut author absent');
  const m2 = X.parse(xml, w);
  assert.equal(m2.comments.length, 2, 'deux commentaires relus');
  const c1 = m2.comments[0];
  assert.deepEqual([c1.id, c1.author, c1.role, c1.closed], ['k1', 'Tintin', 'human', false], 'champs conservés');
  assert.equal(c1.text, 'Ce passage ]]> est délicat', 'CDATA interne préservé');
  assert.equal(c1.replies.length, 1, 'réponse conservée');
  assert.equal(c1.replies[0].author, 'Milou', 'auteur de la réponse');
  const c3 = m2.comments[1];
  assert.equal(c3.author, '', 'commentaire llm relu sans auteur');
  assert.equal(c3.role, 'llm', 'role llm conservé');
  assert.equal(c3.closed, true, 'clôture relue');
  assert.equal(c3.replies[0].closing, true, 'réponse de clôture relue');
  assert.equal(c3.replies[0].author, '', 'réponse llm sans auteur');
  assert.ok(m2.body.includes('data-ed-c="k1"'), 'ancre conservée dans le corps');
}

/* 2. xml : document sans commentaire, modèle neuf */
{
  const w = chargeXml(), X = w.CanvasXML;
  const m = X.makeModel('Vierge', '<html><body>Texte seul</body></html>');
  assert.equal(m.comments.length, 0, 'modèle neuf : comments vide');
  const xml = X.serialize(m);
  assert.ok(!xml.includes('<comments>'), 'pas de bloc comments inutile');
  const m2 = X.parse(xml, w);
  assert.equal(m2.comments.length, 0, 'relecture sans commentaire');
}

/* 3. barre : bouton Commenter présent, message comment-request, barre masquée */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const posted = [];
  try { w.postMessage = (m) => posted.push(m); } catch (e) { /* non remplaçable */ }
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  const btn = doc.querySelector('.ed-selbar button.ed-comment');
  assert.ok(btn, 'bouton Commenter dans la barre');
  assert.equal(btn.title, 'Commenter', 'libellé par défaut');
  btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.ok(posted.some(m => m && m.kind === 'comment-request'), 'comment-request envoyé au parent');
  assert.ok(posted.some(m => m && m.data && ('top' in m.data)), 'hauteur de la sélection transmise');
  assert.equal(w.LD.selbar.visible(), false, 'barre masquée après le clic');
}

/* 4. pose de l'ancre : span dans le corps, texte intact, export propre, API */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const posted = [];
  try { w.postMessage = (m) => posted.push(m); } catch (e) { /* non remplaçable */ }
  const p = doc.querySelector('.carte p');
  const before = p.textContent;
  poseAncre(w, 'k1');
  const done = posted.filter(m => m && m.kind === 'comment-anchored').pop();
  assert.ok(done && done.data.ok === true, 'pose confirmée au parent');
  const sp = doc.querySelector('[data-ed-c="k1"]');
  assert.ok(sp && p.contains(sp), 'ancre posée dans la zone éditée');
  assert.equal(p.textContent, before, 'texte inchangé');
  assert.equal(w.LD.isDirty(), true, 'document sale après la pose');
  const idsApi = w.LD.comments.ids();
  assert.equal(idsApi.length, 1, 'API ids');
  assert.equal(idsApi[0], 'k1', 'API ids [0]');
  assert.equal(w.LD.comments.count(), 1, 'API count');
  const out = w.LD.serialize();
  assert.ok(out.includes('data-ed-c="k1"'), 'ancre exportée');
  assert.ok(!out.includes('ed-selbar'), 'barre jamais exportée');
  /* demande sans sélection vivante : échec propre */
  postMsg(w, 'comment-anchor', { id: 'kX' });
  const last = posted.filter(m => m && m.kind === 'comment-anchored').pop();
  assert.ok(last && last.data.ok === false, 'sans sélection : échec signalé, pas de crash');
}

/* 5. la sélection peut être perdue entre le clic et la pose (focus au panneau) */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const p = doc.querySelector('.carte p');
  select(w, p.firstChild, 0, 6);
  w.LD.selbar.tick();
  doc.querySelector('.ed-selbar button.ed-comment')
    .dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  w.getSelection().removeAllRanges();          /* le champ du panneau prend le focus */
  postMsg(w, 'comment-anchor', { id: 'k1' });
  assert.ok(doc.querySelector('[data-ed-c="k1"]'), 'ancre posée malgré la sélection perdue');
  assert.equal(p.textContent !== '', true, 'paragraphe intact');
}

/* 6. synchronisation : ancre orpheline retirée, pas de faux document sale */
{
  const dom = charge(), w = dom.window, doc = w.document;
  poseAncre(w, 'k9');
  assert.equal(w.LD.isDirty(), true, 'sale juste après la pose');
  postMsg(w, 'comments-sync', { ids: ['k1'], open: ['k1'] });
  assert.equal(doc.querySelectorAll('[data-ed-c]').length, 0, 'ancre orpheline retirée');
  assert.equal(w.LD.comments.count(), 0, 'compteur à zéro');
  assert.equal(w.LD.isDirty(), false, 'pas de faux document sale après nettoyage');
}

/* 7. état close : classe de stylage posée mais jamais exportée */
{
  const dom = charge(), w = dom.window, doc = w.document;
  poseAncre(w, 'k1');
  postMsg(w, 'comments-sync', { ids: ['k1'], open: [] });
  const sp = doc.querySelector('[data-ed-c="k1"]');
  assert.ok(sp.classList.contains('ed-c-closed'), 'ancre close marquée pour le stylage');
  sp.classList.add('ed-c-flash');
  const out = w.LD.serialize();
  assert.ok(!out.includes('ed-c-closed'), 'état close jamais exporté');
  assert.ok(!out.includes('ed-c-flash'), 'flash jamais exporté');
  assert.ok(out.includes('data-ed-c="k1"'), 'ancre toujours dans l export');
}

/* 8. clic sur une ancre : comment-click au parent, muet en mode avancé */
{
  const dom = charge(), w = dom.window, doc = w.document;
  const posted = [];
  try { w.postMessage = (m) => posted.push(m); } catch (e) { /* non remplaçable */ }
  poseAncre(w, 'k1');
  const sp = doc.querySelector('[data-ed-c="k1"]');
  sp.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  const clic = posted.filter(m => m && m.kind === 'comment-click');
  assert.equal(clic.length, 1, 'comment-click envoyé');
  assert.equal(clic[0].data.id, 'k1', 'identifiant du fil');
  w.LD.advanced.setEnabled(true);
  sp.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(posted.filter(m => m && m.kind === 'comment-click').length, 1, 'mode avancé : silencieux');
  w.LD.advanced.setEnabled(false);
}

/* 9. reponses imbriquees : round-trip xml */
{
  const w = chargeXml(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<!DOCTYPE html><html><body><p>Bonjour <span data-ed-c="k1">le monde</span></p></body></html>');
  m.comments.push({
    id: 'k1', author: 'Tintin', role: 'human', created: '2026-12-17', closed: false,
    text: 'racine', replies: [
      { id: 'k2', author: 'Haddock', role: 'human', created: '2026-12-17', text: 'niveau 1', replies: [
        { id: 'k3', author: 'Milou', role: 'human', created: '2026-12-17', text: 'niveau 2', replies: [] }
      ] }
    ]
  });
  const xml = X.serialize(m);
  assert.ok(xml.indexOf('<reply id="k2"') >= 0, 'reply niveau 1 ecrit');
  assert.ok(xml.indexOf('<reply id="k3"') > xml.indexOf('<reply id="k2"'), 'k3 imbrique sous k2');
  assert.ok(xml.includes('        <reply id="k3"'), 'sous-reply indente plus profond');
  const m2 = X.parse(xml, w);
  const r1 = m2.comments[0].replies[0];
  assert.equal(r1.id, 'k2', 'reponse niveau 1 relue');
  assert.equal(r1.replies.length, 1, 'reponse imbriquee conservee');
  assert.equal(r1.replies[0].id, 'k3', 'reponse niveau 2 relue');
  assert.equal(r1.replies[0].author, 'Milou', 'auteur de la reponse profonde conserve');
}

/* 10. cohérence des sources : version, auteur, panneau, suite de tests */
{
  assert.ok(appSrc.includes("var VERSION = '1.54';"), 'version 1.54 dans app.js');
  assert.ok(appSrc.includes('Capitaine Haddock'), 'personnages de Tintin présents');
  assert.ok(!appSrc.includes('commentsMargin'), 'la colonne remplace la marge');
  assert.ok(appSrc.includes("selComment: t('sel-comment')"), 'i18n du bouton Commenter');
  assert.ok(idxSrc.includes('id="ed-author"'), 'champ auteur dans le header');
  assert.ok(idxSrc.includes('id="ed-comments"'), 'panneau commentaires dans la scène');
  assert.ok(idxSrc.includes('style.css?v=1.54'), 'cache-busting 1.54');
  assert.ok(cssSrc.includes('.ed-cmt-llm'), 'teinte des commentaires llm');
  assert.ok(cssSrc.includes('#ed-author-wrap'), 'style du champ auteur');
  assert.ok(pkgSrc.includes('tests/test_comments.mjs'), 'suite : test_comments branché');
assert.ok(appSrc.includes('cmt-reopen'), 'libellé rouvrir présent');
assert.ok(appSrc.includes("c.mode !== 'close'"), 'clôture sans réponse permise');
assert.ok(appSrc.includes('reopenComment'), 'rouverture dun fil');
assert.ok(appSrc.includes('deleteComment'), 'suppression dun fil');
assert.ok(appSrc.includes('function replyNode('), 'reponses rendues recursivement');
assert.ok(appSrc.includes('function findReply('), 'recherche recursive des reponses');
assert.ok(appSrc.includes('comp.target === r.id'), 'composer imbrique sous la reponse ciblee');
assert.ok(xmlSrc.includes('function readReply('), 'lecture recursive des replies dans xml.js');
assert.ok(xmlSrc.includes('pushReplies'), 'ecriture recursive des replies dans xml.js');
assert.ok(cssSrc.includes('.ed-cmt-rsp'), 'bouton repondre sur chaque reponse');
assert.ok(cssSrc.includes('.ed-cmt-card'), 'boîte flottante stylée');
assert.ok(cssSrc.includes('.ed-cmt-sub'), 'sous-boîtes empilées stylées');
assert.ok(cssSrc.includes('width: 320px'), 'colonne dediee de 320 px a droite');
assert.ok(idxSrc.includes('id="ed-btn-comments"'), 'bouton bascule commentaires dans la barre du haut');
assert.ok(!idxSrc.includes('ed-comments-fold'), 'plus de bandeau dans la colonne commentaires');
assert.ok(!appSrc.includes('commentsCount'), 'references au compteur purgees');
assert.ok(!appSrc.includes('Math.max(44'), 'les boites ne sont plus rabattues en haut de colonne');
}

console.log('OK — 10 groupes de tests commentaires passés.');
