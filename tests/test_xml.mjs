/* tests/test_xml.mjs — format .xml : analyse, sérialisation, historique. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const xmlSrc = readFileSync('xml.js', 'utf8');
const appSrc = readFileSync('app.js', 'utf8');
const idxSrc = readFileSync('index.html', 'utf8');
const injectSrc = readFileSync('inject.js', 'utf8');

function charge() {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { runScripts: 'outside-only' });
  dom.window.eval(xmlSrc);
  return dom.window;
}

/* 1. aller-retour complet : métadonnées, assets, corps, échappement CDATA */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Rapport activité', '<!DOCTYPE html><html><body><p>Salut</p></body></html>');
  m.meta.page = { format: 'A4', width: 794, height: 1123 };
  m.assets.push({ id: 'forme-01', label: 'Forme', type: 'svg', html: '<svg><![CDATA[ pas ]]> ici</svg>' });
  const xml = X.serialize(m);
  assert.ok(xml.startsWith('<?xml'), 'prologue xml');
  const m2 = X.parse(xml, w);
  assert.equal(m2.meta.name, 'Rapport activité', 'nom conservé');
  assert.equal(m2.meta.page.format, 'A4', 'format de page conservé');
  assert.equal(m2.assets.length, 1, 'asset conservée');
  assert.equal(m2.assets[0].html, '<svg><![CDATA[ pas ]]> ici</svg>', 'CDATA interne ]]> préservé');
  assert.ok(m2.body.includes('<p>Salut</p>'), 'corps conservé');
}

/* 2. commits : création, déduplication, enchaînement */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<html><body>v0</body></html>');
  const c1 = X.commit(m, '<html><body>v1</body></html>', 'Sauvegarde', 'user');
  assert.ok(c1 && c1.id === 'c1', 'premier commit c1');
  assert.equal(m.branches[0].head, 'c1', 'branche main pointée sur c1');
  assert.equal(X.commit(m, '<html><body>v1</body></html>', 'encore', 'user'), null,
    'corps inchangé : pas de nouveau commit');
  const c2 = X.commit(m, '<html><body>v2</body></html>', 'Retouche', 'agent:test');
  assert.equal(c2.id, 'c2', 'deuxième commit c2');
  assert.equal(c2.parent, 'c1', 'c2 enfant de c1');
  assert.equal(m.body, '<html><body>v2</body></html>', 'corps de travail suivi');
  const lg = X.lineage(m, 'main');
  assert.equal(lg.map(c => c.id).join(','), 'c2,c1', 'lignée main = c2, c1');
}

/* 3. branches et fork : bifurquer depuis un commit ancien */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<html><body>v0</body></html>');
  X.commit(m, '<html><body>v1</body></html>', 'un', 'user');
  X.commit(m, '<html><body>v2</body></html>', 'deux', 'user');
  const nb = X.addBranch(m, 'Maquette', 'c1');
  assert.ok(nb && nb.name === 'maquette', 'branche maquette créée (nom normalisé)');
  assert.equal(nb.head, 'c1', 'maquette partie de c1');
  assert.equal(m.current, 'maquette', 'maquette devient courante');
  assert.equal(m.body, '<html><body>v1</body></html>', 'corps = commit de départ du fork');
  const c3 = X.commit(m, '<html><body>essai</body></html>', 'essai', 'user');
  assert.equal(c3.parent, 'c1', 'le commit du fork repart de c1');
  assert.equal(X.lineage(m, 'main').map(c => c.id).join(','), 'c2,c1', 'main intacte');
  assert.equal(X.lineage(m, 'maquette').map(c => c.id).join(','), 'c3,c1', 'lignée maquette');
  assert.equal(X.addBranch(m, 'main', null), null, 'nom déjà pris refusé');
  assert.equal(X.addBranch(m, '???', null), null, 'nom invalide refusé');
}

/* 4. élagage : plafond respecté, têtes de branches épargnées */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<html><body>v0</body></html>');
  for (let i = 1; i <= 35; i++) { X.commit(m, '<html><body>v' + i + '</body></html>', 'n' + i, 'user'); }
  assert.equal(m.commits.length, 30, 'plafond de 30 appliqué');
  const head = m.branches[0].head;
  assert.ok(head, 'la tête de main survit à l élagage');
  assert.ok(X.lineage(m, 'main').length <= 30, 'lignée cohérente après élagage');
  /* une branche ancienne garde sa tête même après élagage */
  const m2 = X.makeModel('Doc', '<html><body>v0</body></html>');
  X.commit(m2, '<html><body>v1</body></html>', 'un', 'user');
  X.addBranch(m2, ' vieille branche ', null);
  X.commit(m2, '<html><body>b1</body></html>', 'b', 'user');
  for (let i = 0; i < 40; i++) { m2.current = 'main'; X.commit(m2, '<html><body>m' + i + '</body></html>', 'm', 'user'); }
  const vb = m2.branches.find(b => b.name === 'vieille-branche');
  assert.ok(vb && vb.head === 'c2', 'tête de la vieille branche intacte (c2)');
  assert.ok(m2.commits.some(c => c.id === 'c2'), 'le commit c2 survit à l élagage (tête de branche)');
  assert.ok(!m2.commits.some(c => c.id === 'c1'), 'le c1 ancêtre orphelin est élagué');
}

/* 5. analyse : documents externes, erreurs et replis */
{
  const w = charge(), X = w.CanvasXML;
  const hand = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<document version="1" tool="canvas-editor">',
    '  <meta><name>Manuel</name></meta>',
    '  <assets>',
    '    <asset id="f1" label="Feuille"><![CDATA[<svg width="10"></svg>]]></asset>',
    '  </assets>',
    '  <history current="maquette">',
    '    <branch name="main" head="c1"/>',
    '    <branch name="maquette" head="c2"/>',
    '    <commit id="c1" parent="" time="2026-12-02T10:00:00.000Z" by="agent:alice" note="Première version"><![CDATA[<html><body>A</body></html>]]></commit>',
    '    <commit id="c2" parent="c1" time="2026-12-02T11:00:00.000Z" by="user" note="Essai"><![CDATA[<html><body>B</body></html>]]></commit>',
    '  </history>',
    '  <body><![CDATA[<html><body>B+</body></html>]]></body>',
    '</document>'
  ].join('\n');
  const m = X.parse(hand, w);
  assert.equal(m.current, 'maquette', 'branche courante lue');
  assert.equal(m.commits.length, 2, 'deux commits lus');
  assert.equal(m.assets[0].id, 'f1', 'asset lue');
  assert.equal(m.assets[0].type, 'svg', 'type par défaut svg');
  assert.ok(m.body.includes('B+'), 'corps de travail lu');
  assert.equal(X.lineage(m, 'maquette').map(c => c.id).join(','), 'c2,c1', 'lignée maquette');
  assert.equal(X.headBody({ current: 'maquette', branches: m.branches, commits: m.commits }), '<html><body>B</body></html>',
    'headBody relit la tête');
  /* corps absent : repli sur la tête */
  const noBody = hand.replace('  <body><![CDATA[<html><body>B+</body></html>]]></body>', '');
  const m2 = X.parse(noBody, w);
  assert.equal(m2.body, '<html><body>B</body></html>', 'corps manquant : repli sur la tête');
  /* erreurs */
  assert.throws(() => X.parse('<a>pas le bon format</a>', w), 'format inattendu refusé');
  assert.throws(() => X.parse('<?xml version="1.0"?><doc><<</doc>', w), 'xml cassé refusé');
  assert.equal(X.looksLikeCanvasXml(hand), true, 'détection positive');
  assert.equal(X.looksLikeCanvasXml('<!DOCTYPE html><html><body>x</body></html>'), false,
    'un HTML n est pas un canvas xml');
}

/* 6. l'exemple du dépôt se relit : versions, branches, formes */
{
  const w = charge(), X = w.CanvasXML;
  const sample = readFileSync('demo/sample.xml', 'utf8');
  const m = X.parse(sample, w);
  assert.equal(m.meta.name, 'exemple', 'nom de l exemple');
  assert.equal(m.commits.length, 3, 'trois versions dans l exemple');
  assert.equal(m.branches.length, 2, 'deux branches dans l exemple');
  assert.ok(m.branches.some(b => b.name === 'main' && b.head === 'c2'), 'main sur c2');
  assert.ok(m.branches.some(b => b.name === 'maquette' && b.head === 'c3'), 'maquette sur c3');
  assert.equal(m.assets.length, 2, 'deux formes svg dans l exemple');
  assert.ok(m.assets.every(a => a.html.includes('<svg')), 'les formes sont du svg');
  assert.equal(m.current, 'main', 'branche courante main');
  assert.ok(m.body.includes('retouché') || m.body.length > 100, 'corps de travail présent');
  /* réexport identique en structure */
  const re = X.serialize(m);
  const m2 = X.parse(re, w);
  assert.equal(m2.commits.length, m.commits.length, 'aller-retour : versions stables');
}

/* 7. prompt : champ d'auto-chargement du skill, injecté à l'export */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<html><body>v0</body></html>');
  const xml = X.serialize(m);
  assert.ok(xml.includes('<prompt>'), 'prompt présent à la sérialisation');
  assert.ok(xml.includes('html-canvas-editor/SKILL.md'), 'prompt par défaut : URL du skill neutre');
  const m2 = X.parse(xml, w);
  assert.ok(m2.meta.prompt.includes('SKILL.md'), 'prompt relu après aller-retour');
  /* prompt personnalisé : conservé tel quel à l'aller-retour */
  m2.meta.prompt = 'Skill interne : https://exemple.intra/skill.md';
  const xml2 = X.serialize(m2);
  assert.ok(xml2.includes('exemple.intra'), 'prompt personnalisé conservé');
  assert.ok(!xml2.includes('html-canvas-editor/SKILL.md'), 'défaut non dupliqué');
  const m3 = X.parse(xml2, w);
  assert.equal(m3.meta.prompt, 'Skill interne : https://exemple.intra/skill.md', 'aller-retour du prompt personnalisé');
  /* prompt vide : valeur par défaut réinjectée */
  m3.meta.prompt = '';
  assert.ok(X.serialize(m3).includes('html-canvas-editor/SKILL.md'), 'prompt vide : défaut réinjecté');
}

/* 8. numérotation des versions : attribut v, versionOf, monotonicité après élagage */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<!DOCTYPE html><html><body><p>Un</p></body></html>');
  const c1 = X.commit(m, m.body, 'première', 'user');
  assert.equal(c1.v, 1, 'premier commit : v1');
  const c2 = X.commit(m, '<!DOCTYPE html><html><body><p>Deux</p></body></html>', 'deuxième', 'user');
  assert.equal(c2.v, 2, 'deuxième commit : v2');
  assert.equal(X.versionOf(m), 2, 'version courante : tête de branche');
  assert.equal(X.commitNum(c2), 2, 'commitNum explicite');
  const xml = X.serialize(m);
  assert.ok(xml.includes('<commit id="c1" v="1"'), 'attribut v sérialisé');
  const back = X.parse(xml, w);
  assert.equal(X.versionOf(back), 2, 'aller-retour : version conservée');
  /* ancien fichier sans v : numéro déduit de l id */
  const old = X.parse(xml.replace(/ v="\d+"/g, ''), w);
  assert.equal(X.versionOf(old), 2, 'ancien format : numéro déduit de l id');
  /* élagage : la numérotation reste monotone, pas de réutilisation */
  for (let i = 3; i <= 12; i++) {
    X.commit(m, '<!DOCTYPE html><html><body><p>' + i + '</p></body></html>', 'v' + i, 'user', 10);
  }
  const c13 = X.commit(m, '<!DOCTYPE html><html><body><p>13</p></body></html>', 'v13', 'user', 10);
  assert.equal(c13.v, 13, 'numérotation monotone après élagage');
  assert.equal(X.versionOf(m), 13, 'version courante après élagage');
}

/* 9. le numéro de version figure dans les noms de fichiers et l interface */
{
  assert.ok(appSrc.includes("var VERSION = '1.54';"), 'version 1.54 dans app.js');
  assert.ok(appSrc.includes("t('commit-note'), authorName()"), 'commit signe par le champ auteur');
  assert.ok(appSrc.includes('ed-cmp-pair'), 'comparaison par paires de pages');
  assert.ok(appSrc.includes('walkWords'), 'surlignage des mots dans les pages');
  assert.ok(appSrc.includes('xOf(fo.trunk) + R + 16'), 'fourche laterale : depart du bord droit de la carte fourche');
  assert.ok(appSrc.includes('ed-g-merge'), 'fleches de fusion dans le gitree');
  assert.ok(xmlSrc.includes('mergeFrom'), 'origine de fusion passee a commitOn');
  assert.ok(xmlSrc.includes("getAttribute('merge')"), 'attribut merge relu');
  assert.ok(appSrc.includes('refreshBranchSel'), 'menu de branches dans la barre principale');
  assert.ok(idxSrc.includes('ed-cmp-summary'), 'resume de comparaison dans index.html');
  assert.ok(appSrc.includes("-v' + CanvasXML.versionOf(state.hist)"), 'suffixe -vN dans les noms de fichiers');
  assert.ok(appSrc.includes('CanvasXML.commitNum(c)'), 'numéro affiché dans l historique');
  assert.ok(injectSrc.includes('function baseline()'), 'api baseline de l iframe');
  assert.ok(appSrc.includes('ld.baseline()'), 'etat modifie reinitialise au save');
  assert.ok(appSrc.includes('function applyMerge('), 'fusion : applyMerge');
  assert.ok(appSrc.includes('function mergedBody('), 'fusion : mergedBody');
  assert.ok(xmlSrc.includes('function commitOn('), 'commitOn dans xml.js');
  assert.ok(idxSrc.includes('id=\"ed-btn-merge\"'), 'bouton Fusionner dans index.html');
  assert.ok(idxSrc.includes('id=\"ed-cmp-merge\"'), 'barre de fusion dans index.html');
  assert.equal(idxSrc.split('?v=1.54').length - 1, 3, 'cache-busting 1.54 partout');
}

/* 10. delta binaire : primitives diff/apply */
{
  const w = charge();
  const X = w.CanvasXML;
  const doc = '<!DOCTYPE html>\n<html>\n<body>\n<p>Bonjour tout le monde</p>\n</body>\n</html>\n';
  const doc2 = doc.replace('Bonjour', 'Bonsoir');
  const ops = X.diff(doc, doc2);
  assert.ok(Array.isArray(ops), 'diff calcule');
  assert.equal(X.applyDelta(doc, ops), doc2, 'applyDelta reconstruit exactement');
  assert.equal(X.applyDelta(doc, X.diff(doc, doc)), doc, 'textes identiques : copie integrale');
  assert.equal(X.applyDelta('abc', X.diff('abc', 'xyz')), 'xyz', 'remplacement total');
  assert.equal(X.applyDelta('abcdefghijkl', X.diff('abcdefghijkl', 'aXYZbcdefghijkl')), 'aXYZbcdefghijkl', 'insertion au milieu');
  const gros = Array.from({ length: 400 }, (_, i) => '<p>ligne ' + i + ' du document de test</p>').join('\n');
  const gros2 = gros.replace('ligne 200', 'LIGNE 200 modifiee');
  assert.equal(X.applyDelta(gros, X.diff(gros, gros2)), gros2, 'grand document reconstruit');
  assert.equal(X.applyDelta(gros2, X.diff(gros2, gros)), gros, 'diff inversé (retour arriere)');
}

/* 11. historique compact : commits en delta, taille maitrisee, round-trip */
{
  const w = charge();
  const X = w.CanvasXML;
  const m = X.makeModel('gros', '<!DOCTYPE html>\n<html>\n' +
    Array.from({ length: 500 }, (_, i) => '<p>ligne ' + i + ' du document de test</p>').join('\n') + '\n</html>');
  const base = m.body;
  for (let i = 1; i <= 8; i++) {
    X.commit(m, m.body.replace('ligne ' + (i * 7) + ' ', 'ligne ' + (i * 7) + ' v' + i + ' '), 'note ' + i, 'user');
  }
  const xml = X.serialize(m);
  assert.ok(xml.indexOf('base="c') >= 0, 'commits enfants encodes en delta');
  assert.ok((xml.split('<!DOCTYPE html>').length - 1) <= 2, 'un seul corps complet (racine) plus le body');
  assert.ok(xml.length < base.length * 2.6, 'taille maitrisee : ' + xml.length + ' pour un corps de ' + base.length);
  const m2 = X.parse(xml, w);
  assert.equal(m2.commits.length, m.commits.length, 'round-trip : commits conserves');
  m.commits.forEach((c, i) => {
    assert.equal(m2.commits[i].body, c.body, 'corps du commit ' + c.id + ' reconstruit a l identique');
  });
  assert.equal(m2.body, m.body, 'round-trip : body');
  assert.equal(X.versionOf(m2), X.versionOf(m), 'round-trip : version');
}

/* 12. compatibilite : anciens fichiers inline acceptes, cas limites */
{
  const w = charge();
  const X = w.CanvasXML;
  const old = '<?xml version="1.0" encoding="UTF-8"?>\n<document version="1" tool="canvas-editor">\n<meta><name>ancien</name></meta>\n<history current="main">\n<branch name="main" head="c2"/>\n<commit id="c1" v="1" parent="" time="t1" by="user" note="un"><![CDATA[<html><body>un</body></html>]]></commit>\n<commit id="c2" v="2" parent="c1" time="t2" by="user" note="deux"><![CDATA[<html><body>un deux</body></html>]]></commit>\n</history>\n<body><![CDATA[<html><body>un deux</body></html>]]></body>\n</document>';
  const m = X.parse(old, w);
  assert.equal(m.commits.length, 2, 'ancien format (corps inline) lu tel quel');
  assert.equal(m.commits[1].body, '<html><body>un deux</body></html>', 'corps inline repris');
  const xml = X.serialize(m);
  assert.ok(xml.indexOf('base="c1"') >= 0, 'reserialisation : le commit enfant passe en delta');
  const m2 = X.parse(xml, w);
  assert.equal(m2.commits[1].body, m.commits[1].body, 'round-trip du delta');
  const mm = X.makeModel('tout', 'aaaa');
  X.commit(mm, 'aaaa', 'r', 'user');
  X.commit(mm, 'zzzzzzzzzzzz', 'r', 'user');
  const x2 = X.serialize(mm);
  assert.ok(x2.indexOf('base="') < 0, 'delta trop bavard : corps complet retenu');
  const broken = '<?xml version="1.0" encoding="UTF-8"?>\n<document version="1" tool="canvas-editor">\n<meta><name>bx</name></meta>\n<history current="main">\n<branch name="main" head="c2"/>\n<commit id="c1" v="1" parent="" note="un"><![CDATA[<html><body>un</body></html>]]></commit>\n<commit id="c2" v="2" parent="c1" base="c9" note="deux"><![CDATA[AAAA]]></commit>\n</history>\n<body><![CDATA[<html><body>un deux</body></html>]]></body>\n</document>';
  const mb = X.parse(broken, w);
  assert.equal(mb.body, '<html><body>un deux</body></html>', 'delta orphelin : le body reste intact');
  assert.equal(mb.commits[1].body, '', 'delta orphelin : commit vide, pas de crash');
}

/* 13. vue historique : arbre git */
{
  const cssSrc = readFileSync('style.css', 'utf8');
  assert.ok(appSrc.includes('createElementNS'), 'graphe svg dans renderHist');
  assert.ok(appSrc.includes('ed-g-node'), 'noeuds du graphe');
  assert.ok(appSrc.includes('ed-hist-graph'), 'conteneur du graphe');
  assert.ok(cssSrc.includes('.ed-hist-svg'), 'css du svg rails');
  assert.ok(cssSrc.includes('.ed-g-line'), 'css des liaisons');
  assert.ok(appSrc.includes('owner[c.id] = { trunk: trunks.length'), 'index des troncs rempli');
  assert.ok(appSrc.includes('Math.abs(yT - yP) < 2'), 'fourche laterale horizontale, coude seulement si les rangees different');
  assert.ok(appSrc.includes('@media screen{.page{margin:0 auto 14px'), 'espacement ecran entre les pages (apercu seul)');
  assert.ok(appSrc.includes('if (maxW > state.pageW)'), 'cadre qui epouse la page la plus large (documents mixtes)');
  assert.ok(appSrc.includes('ed-node-card'), 'cartes flottantes du plan');
  assert.ok(appSrc.includes('if (!cap && Math.abs(dx) + Math.abs(dy) > 2) {'), 'capture du pointeur retarde au vrai glissement');
  assert.ok(appSrc.includes('Math.max(96, maxCardH + 18)'), 'pas vertical adaptatif a la hauteur des cartes');
  assert.ok(appSrc.includes("el.hist.classList.add('ed-full')"), 'comparaison en plein ecran');
  assert.ok(appSrc.includes('srcdoc'), 'rendus srcdoc de la comparaison');
  assert.ok(appSrc.includes('DOMParser'), 'extraction du texte pour le diff');
  assert.ok(idxSrc.includes('ed-btn-compare'), 'bouton comparer');
  assert.ok(idxSrc.includes('ed-hist-compare'), 'section comparaison');
}

/* 14. fusion : l'origine du commit fusion survit au round-trip */
{
  const w = charge(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<html><body><p>A</p></body></html>');
  const c1 = X.commit(m, '<html><body><p>A2</p></body></html>', 'base', 'Tintin');
  X.addBranch(m, 'b1', c1.id);
  const c2 = X.commit(m, '<html><body><p>B</p></body></html>', 'branche', 'Tintin');
  m.current = 'main';
  const c3 = X.commitOn(m, 'main', '<html><body><p>AB</p></body></html>', 'Fusion', 'Tintin', undefined, c2.id);
  assert.ok(c3 && c3.merge === c2.id, 'origine de fusion enregistree');
  const m2 = X.parse(X.serialize(m), w);
  const f = m2.commits.filter(function (x) { return x.id === c3.id; })[0];
  assert.ok(f && f.merge === c2.id, 'attribut merge relu apres round-trip');
}

console.log('OK — 14 groupes de tests du format XML passés.');
