/* tests/test_props.mjs — panneau Propriétés, calques, palette du format .xml. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const injectSrc = readFileSync('inject.js', 'utf8');
const xmlSrc = readFileSync('xml.js', 'utf8');

function charge(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  dom.window.eval(injectSrc);
  return dom;
}
function chargeXml() {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { runScripts: 'outside-only' });
  dom.window.eval(xmlSrc);
  return dom.window;
}

const page = '<!DOCTYPE html><html><head></head><body>' +
  '<div class="page" style="width:794px;height:1123px">' +
  '<svg class="forme-agro" viewBox="0 0 100 100" style="width:120px;height:120px">' +
  '<rect fill="#a1daf8" width="100" height="100"></rect></svg>' +
  '<p>Texte</p></div></body></html>';

/* 1. palette : aller-retour dans le format .xml */
{
  const w = chargeXml(), X = w.CanvasXML;
  const m = X.makeModel('Doc', '<html><body>v0</body></html>');
  m.meta.palette = ['#f8ac00', '#282929', '#feec2f'];
  const xml = X.serialize(m);
  assert.ok(xml.includes('<palette>'), 'palette serialisee');
  const m2 = X.parse(xml, w);
  assert.equal(m2.meta.palette.length, 3, 'palette relue : trois couleurs');
  assert.equal(m2.meta.palette[0], '#f8ac00', 'palette relue : orange');
  assert.equal(m2.meta.palette[1], '#282929', 'palette relue : gris');
  assert.equal(m2.meta.palette[2], '#feec2f', 'palette relue : jaune');
  const m3 = X.makeModel('Doc2', '<html><body>x</body></html>');
  assert.ok(!X.serialize(m3).includes('<palette>'), 'pas de palette vide serialisee');
  assert.equal(m3.meta.palette, undefined, 'modele sans palette par defaut');
}

/* 2. applyProp sur un element HTML : couleur, fond, arrondi, contour, opacite */
{
  const dom = charge(page), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const p = doc.querySelector('p');
  LD.advanced.applyProp(p, 'color', '#b03a2e');
  assert.equal(p.style.color, 'rgb(176, 58, 46)', 'couleur posee');
  LD.advanced.applyProp(p, 'bg', '#feec2f');
  assert.equal(p.style.backgroundColor, 'rgb(254, 236, 47)', 'fond pose');
  LD.advanced.applyProp(p, 'radius', '8');
  assert.equal(p.style.borderRadius, '8px', 'arrondi pose en px');
  LD.advanced.applyProp(p, 'bw', '2');
  assert.equal(p.style.borderWidth, '2px', 'epaisseur posee');
  assert.equal(p.style.borderStyle, 'solid', 'style solide implique');
  LD.advanced.applyProp(p, 'bc', '#123456');
  assert.equal(p.style.borderColor, 'rgb(18, 52, 86)', 'couleur de contour posee');
  LD.advanced.applyProp(p, 'opacity', '0.5');
  assert.equal(p.style.opacity, '0.5', 'opacite posee');
  LD.advanced.applyProp(p, 'bw', '0');
  assert.equal(p.style.borderWidth, '', 'contour retire a epaisseur nulle');
}

/* 3. svg : couleur suivie par le remplissage explicite, rx/ry, contour */
{
  const dom = charge(page), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const svg = doc.querySelector('svg.forme-agro');
  const rect = svg.querySelector('rect');
  LD.advanced.applyProp(svg, 'color', '#f8ac00');
  assert.equal(svg.style.color, 'rgb(248, 172, 0)', 'couleur currentColor posee');
  assert.equal(rect.getAttribute('fill'), '#f8ac00', 'remplissage explicite suivi');
  LD.advanced.applyProp(svg, 'radius', '12');
  assert.equal(rect.getAttribute('rx'), '12', 'rx pose');
  assert.equal(rect.getAttribute('ry'), '12', 'ry pose');
  LD.advanced.applyProp(svg, 'bw', '3');
  assert.equal(svg.style.strokeWidth, '3px', 'epaisseur de contour posee');
  assert.equal(svg.style.stroke, 'currentColor', 'contant suivi par la couleur');
  const snap = LD.advanced.propsOf(svg);
  assert.equal(snap.svg, true, 'reconnu comme svg');
  assert.equal(snap.radius, '12', 'rx lu dans l instantanne');
  assert.equal(snap.bw, '3', 'epaisseur lue dans l instantanne');
}

/* 4. retouche de propriete annulable en un geste */
{
  const dom = charge(page), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  const p = doc.querySelector('p');
  LD.advanced.select(p);
  LD.advanced.propSession(p);
  LD.advanced.applyProp(p, 'color', '#ff0000');
  LD.advanced.applyProp(p, 'opacity', '0.3');
  LD.advanced.propCommit();
  assert.equal(p.style.color, 'rgb(255, 0, 0)', 'retouche appliquee');
  LD.advanced.undo();
  assert.equal(p.style.color, '', 'annulation : couleur restauree');
  assert.equal(p.style.opacity, '', 'annulation : opacite restauree');
  LD.advanced.redo();
  assert.equal(p.style.color, 'rgb(255, 0, 0)', 'retablissement');
  LD.advanced.applyProp(p, 'color', '#ff0000');
  LD.advanced.propCommit();
  assert.equal(doc.querySelectorAll('p').length, 1, 'aucune mutation structurelle');
}

/* 5. calques : marquage a l insertion, visibilite, renommage, persistance */
{
  const dom = charge(page), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  let layers = LD.advanced.collectLayers();
  assert.equal(layers.length, 1, 'filigrane charte repere comme calque');
  assert.equal(layers[0].tag, 'svg', 'etiquette svg');
  assert.equal(layers[0].hidden, false, 'visible par defaut');
  const el = LD.advanced.insertAt('<p data-x="l1">Calque</p>', 50, 50);
  layers = LD.advanced.collectLayers();
  assert.equal(layers.length, 2, 'element insere devient un calque');
  assert.equal(el.getAttribute('data-ed-layer'), '1', 'marque data-ed-layer');
  LD.advanced.toggleLayer(1);
  assert.equal(el.style.display, 'none', 'calque masque');
  assert.equal(el.getAttribute('data-ed-hidden'), '1', 'marque data-ed-hidden');
  LD.advanced.renameLayer(1, 'Encadre test');
  assert.equal(el.getAttribute('data-ed-name'), 'Encadre test', 'renomme');
  LD.advanced.toggleLayer(1);
  assert.notEqual(el.style.display, 'none', 'calque remontre');
  LD.advanced.toggleLayer(1);
  const ser = LD.serialize();
  assert.ok(ser.includes('data-ed-hidden="1"'), 'etat masque serialize');
  assert.ok(ser.includes('data-ed-layer="1"'), 'marque de calque serialisee');
  assert.ok(ser.includes('Encadre test'), 'nom serialize');
  const dom2 = charge(ser), el2 = dom2.window.document.querySelector('[data-x="l1"]');
  assert.ok(el2, 'element conserve apres rechargement');
  assert.equal(el2.style.display, 'none', 'calque masque au rechargement');
  const l2 = dom2.window.LD.advanced.collectLayers();
  assert.equal(l2.length, 2, 'calques relus apres rechargement');
  assert.equal(l2[1].hidden, true, 'etat masque relu');
  assert.equal(l2[1].name, 'Encadre test', 'nom relu');
}

/* 6. ordre des calques : reutilisation de Devant/Derriere, liste stable */
{
  const dom = charge(page), w = dom.window, doc = w.document, LD = w.LD;
  LD.advanced.setEnabled(true);
  LD.advanced.insertAt('<p data-x="a">A</p>', 10, 10);
  LD.advanced.insertAt('<p data-x="b">B</p>', 30, 30);
  assert.equal(LD.advanced.collectLayers().length, 3, 'trois calques');
  LD.advanced.orderLayer(1, true);
  LD.advanced.orderLayer(2, false);
  assert.equal(LD.advanced.collectLayers().length, 3, 'liste intacte apres reordre');
}

console.log('OK — 6 groupes de tests proprietes/calques passes.');
