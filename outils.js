/* Outils d'affichage communs à toutes les machines de la page.
   Les calculs sont dans moteur.js, les machines dans labos.js. */
'use strict';
const M = window.Moteur;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Typographie française d'un texte affiché : apostrophes courbes, espaces insécables devant ; : ? ! */
const typo = h => h.replace(/([a-zà-ÿ])(?:'|&#39;)(?=[a-zà-ÿ])/gi, '$1’').replace(/ (?=[;?!»]|:(?!=))/g, '\u00a0').replace(/« /g, '«\u00a0');

/* Garder une préférence sur l'appareil, sans jamais planter si c'est interdit */
const memoire = {
  lire(cle, defaut) { try { const v = localStorage.getItem('compilation-' + cle); return v === null ? defaut : JSON.parse(v); } catch (e) { return defaut; } },
  ecrire(cle, v) { try { localStorage.setItem('compilation-' + cle, JSON.stringify(v)); } catch (e) { /* tant pis */ } }
};

/* ---------- Couleurs des symboles ---------- */
const symbole = (s, nt) => s === 'ε' ? '<i class="eps">ε</i>' : nt && nt.includes(s) ? '<var>' + esc(s) + '</var>' : '<samp>' + esc(s) + '</samp>';
/* Les textes du moteur entourent les symboles de `accents graves` */
const colorer = (texte, nt) => String(texte).split('`').map((x, i) => i % 2 ? symbole(x, nt) : esc(x)).join('');
const suite = (d, nt) => d.length ? d.map(s => symbole(s, nt)).join(' ') : symbole('ε');
const regleHtml = (r, nt) => '<var>' + esc(r.g) + '</var> → ' + suite(r.d, nt);
/* Une grammaire groupée : A → x | y */
function grammaireHtml(g, marque) {
  const noms = [...new Set(g.regles.map(r => r.g))], l = Math.max(...noms.map(n => n.length));
  return noms.map(a => {
    const html = '<var>' + esc(a) + '</var>' + ' '.repeat(l - a.length) + ' → ' + g.regles.filter(r => r.g === a).map(r => suite(r.d, g.nt)).join(' | ');
    return marque && marque.includes(a) ? '<mark>' + html + '</mark>' : html;
  }).join('\n');
}
/* Colorer une grammaire écrite dans la page : les non-terminaux sont à gauche des flèches */
function colorerGrammaire(texte, enPlus) {
  const base = s => s.replace(/([^\d])\d+$/, '$1'), nt = new Set(enPlus || []);
  for (const l of texte.split('\n')) { const m = l.match(/^\s*([^\s→{|]+)\s*→/); if (m) nt.add(base(m[1])); }
  return texte.replace(/(\{(?:[^{}]|\{[^{}]*\})*\})|(→|\|)|(ε)|([αβ]\d*)|([A-Za-zÀ-ÿ_][\wÀ-ÿ]*'*)|(\s+)|(\S)/g, (t, act, fl, eps, grec, mot, blanc) =>
    act ? '<span class="act">' + esc(t) + '</span>' : fl || blanc ? t : eps ? symbole('ε') : grec ? '<b>' + t + '</b>' : mot && nt.has(base(t)) ? '<var>' + esc(t) + '</var>' : '<samp>' + esc(t) + '</samp>');
}
/* Une ligne trop longue passe à la ligne sous son propre retrait */
const retrait = t => ' style="--r:' + Math.max(0, t.search(/\S/)) + '"';
/* Listing en C : commentaires en gris, ce que le programme écrit en vert */
const lignesC = texte => texte.replace(/\n$/, '').split('\n').map(l => '<span class="l' + (/printf\(/.test(l) ? ' dit-code' : '') + '"' + retrait(l) + '>' + esc(l).replace(/\/\*.*?\*\//g, c => '<span class="com">' + c + '</span>') + '</span>').join('');
/* Un programme, avec un passage surligné [deb, fin[ et des notes en bout de ligne */
function programmeHtml(texte, deb, fin, notes, faute) {
  let p = 0;
  return texte.split('\n').map((l, i) => {
    const a = p, b = p + l.length;
    p = b + 1;
    const x = Math.max(a, deb), y = Math.min(b, fin);
    const corps = deb >= 0 && y > x ? esc(l.slice(0, x - a)) + '<mark' + (faute ? ' style="background:var(--orange)"' : '') + '>' + esc(l.slice(x - a, y - a)) + '</mark>' + esc(l.slice(y - a)) : esc(l);
    return '<span class="l"' + retrait(l) + '>' + corps + (notes && notes[i] ? '  <span class="' + (notes[i] === 'vide' ? 'act' : 'nonvide') + '">' + notes[i] + '</span>' : '') + '</span>';
  }).join('');
}

/* ---------- Mouvement ---------- */
const mouvement = () => !document.body.classList.contains('fixe');

/* ---------- Le lecteur : les mêmes commandes sous chaque machine ---------- */
let enLecture = null;
class Lecteur {
  constructor(labo, montrer, texte) {
    this.montrer = montrer; this.texte = texte || (e => esc(e.texte)); this.etapes = []; this.i = 0; this.minuterie = 0;
    const h = this.hote = $('[data-lecteur]', labo);
    /* la scène et ses commandes dans une même boîte : les commandes y restent collées en bas de l'écran, sans couvrir le titre */
    const boite = document.createElement('div');
    for (let e = h.previousElementSibling; e && !e.matches('header, .reglages'); e = h.previousElementSibling) { if (boite.firstChild) boite.insertBefore(e, boite.firstChild); else boite.append(e); }
    h.before(boite); boite.append(h);
    h.innerHTML = '<p class="dit" aria-live="polite"></p><div class="cmd" role="group" aria-label="Commandes de la machine">' +
      '<button type="button" data-a="debut">Début</button><button type="button" data-a="moins">Précédent</button><button type="button" data-a="jouer" class="fort">Lire</button><button type="button" data-a="plus">Suivant</button>' +
      '<input type="range" min="0" value="0" aria-label="Étape"><output></output>' +
      '<select aria-label="Vitesse"><option value="1.7">Lent</option><option value="1" selected>Normal</option><option value=".45">Rapide</option></select></div>';
    this.dit = $('.dit', h); this.curseur = $('input', h); this.compte = $('output', h); this.vitesse = $('select', h); this.bouton = $('[data-a=jouer]', h);
    this.vitesse.value = memoire.lire('vitesse', '1'); if (!this.vitesse.value) this.vitesse.value = '1';
    this.vitesse.addEventListener('change', () => memoire.ecrire('vitesse', this.vitesse.value));
    h.addEventListener('click', e => {
      const a = e.target.dataset && e.target.dataset.a;
      if (a === 'jouer') { if (this.minuterie) this.pause(); else { this.jouer(); this.cadrer(1); } }
      else if (a) { this.pause(); this.aller(a === 'debut' ? 0 : this.i + (a === 'plus' ? 1 : -1)); this.cadrer(.5); }
    });
    this.curseur.addEventListener('input', () => { this.pause(); this.aller(+this.curseur.value); });
    labo.addEventListener('keydown', e => {
      if (!/^Arrow(Left|Right)$/.test(e.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault(); this.pause(); this.aller(this.i + (e.key === 'ArrowRight' ? 1 : -1)); this.cadrer(.5);
    });
  }
  /* amène le dessin dans la partie libre de l'écran, entre le menu et les commandes, s'il en manque trop ; les commandes ne bougent pas sous le doigt */
  cadrer(part) {
    const n = $('nav.sections'), barre = this.hote.offsetHeight, b = this.hote.parentElement.getBoundingClientRect(), fin = b.bottom - barre;
    const haut = 8 + (getComputedStyle(n).position === 'sticky' ? n.offsetHeight : 0), bas = innerHeight - barre;
    const vu = Math.min(fin, bas) - Math.max(b.top, haut), y = Math.min(b.top - haut, fin - bas);
    if (y > 4 && vu < part * Math.min(fin - b.top, bas - haut)) scrollBy({ top: y, behavior: mouvement() ? 'smooth' : 'instant' });
  }
  charger(etapes, i) { this.pause(); this.etapes = etapes; this.curseur.max = etapes.length - 1; this.i = -1; this.aller(i || 0, true); }
  aller(i, sec) {
    const n = this.etapes.length, avant = this.i;
    i = Math.max(0, Math.min(n - 1, i));
    if (i === avant) return;
    this.i = i;
    const e = this.etapes[i];
    this.curseur.value = i;
    this.compte.textContent = (i + 1) + ' sur ' + n;
    this.dit.innerHTML = typo(this.texte(e, i));
    this.dit.classList.toggle('err', !!e.erreur);
    this.montrer(e, i, { avant, doux: !sec && mouvement() && Math.abs(i - avant) === 1, sec: !!sec });
    $('[data-a=debut]', this.hote).disabled = $('[data-a=moins]', this.hote).disabled = i === 0;
    $('[data-a=plus]', this.hote).disabled = i === n - 1;
    this.libelle();
  }
  libelle() { this.bouton.textContent = this.minuterie ? 'Pause' : this.i === this.etapes.length - 1 ? 'Rejouer' : 'Lire'; }
  jouer() {
    if (enLecture && enLecture !== this) enLecture.pause();
    enLecture = this;
    this.dit.setAttribute('aria-live', 'off');
    if (this.i >= this.etapes.length - 1) this.aller(0);
    let vite = this.i > 0; // l'étape affichée a déjà été lue : on enchaîne presque tout de suite
    const suivre = () => {
      this.minuterie = setTimeout(() => {
        this.aller(this.i + 1);
        if (this.i >= this.etapes.length - 1) this.pause(); else suivre();
      }, vite ? 600 : (800 + 30 * this.dit.textContent.length) * this.vitesse.value);
      vite = false; this.libelle();
    };
    suivre();
  }
  pause() { clearTimeout(this.minuterie); this.minuterie = 0; this.dit.setAttribute('aria-live', 'polite'); if (this.etapes.length) this.libelle(); }
}

/* Sur un petit écran, un dessin trop large suit l'élément actif */
function centrer(hote, e) {
  if (!e || hote.scrollWidth <= hote.clientWidth + 1) return;
  const a = hote.getBoundingClientRect(), b = e.getBoundingClientRect();
  hote.scrollLeft += b.left + b.width / 2 - a.left - a.width / 2;
}

/* ---------- Ruban d'entrée ---------- */
function ruban(hote, cases, pos, faute) {
  const cle = cases.join('\u0001');
  if (hote._cle !== cle) { hote._cle = cle; hote.innerHTML = cases.map(c => '<span>' + esc(c) + '</span>').join(''); }
  [...hote.children].forEach((s, i) => { s.className = i < pos ? 'lu' : i === pos ? 'ici' + (faute ? ' err' : '') : ''; });
  const s = hote.children[pos];
  if (s && hote.scrollWidth > hote.clientWidth) hote.scrollLeft = s.offsetLeft - hote.offsetLeft - hote.clientWidth / 2;
}

/* ---------- Pile dessinée : les éléments gardent leur clé k, seuls les nouveaux bougent ---------- */
function dessinerPile(hote, elements, doux, nt) {
  hote.style.position = 'relative';
  const la = new Map([...hote.children].filter(e => !e.dataset.part).map(e => [e.dataset.k, e])), garder = new Set(elements.map(x => String(x.k)));
  for (const [k, e] of la) if (!garder.has(k)) {
    if (doux && e.animate) {
      const { offsetTop: t, offsetLeft: l, offsetWidth: w } = e;
      e.dataset.part = 1;
      Object.assign(e.style, { position: 'absolute', top: t + 'px', left: l + 'px', width: w + 'px', animation: 'none' });
      e.animate([{ opacity: 1 }, { transform: 'translateX(70%)', opacity: 0 }], { duration: 300, easing: 'ease-in' }).onfinish = () => e.remove();
    } else e.remove();
  }
  let rang = 0;
  for (const x of elements) if (!la.has(String(x.k))) {
    const s = document.createElement('span');
    s.dataset.k = x.k;
    s.innerHTML = nt ? symbole(x.s, nt) : esc(x.s);
    if (doux) { s.className = 'neuf-pile'; s.style.animationDelay = 110 * rang++ + 'ms'; }
    hote.append(s);
  }
}

/* ---------- Arbres ---------- */
class Arbre {
  /* o : nt, texte(n), note(n), classe(n), haut */
  constructor(hote, racine, o) {
    o = o || {};
    const nom = n => o.texte ? o.texte(n) : n.s, car = 9, haut = o.haut || 50, ecart = 10, N = [];
    let prof = 0, k = 0;
    const mesurer = n => {
      if (n.k === undefined) n.k = 'n' + k++;
      N.push(n);
      n.w = Math.max(22, nom(n).length * car + 8, o.note && o.note(n) ? o.note(n).length * 8.6 + 8 : 0);
      const l = n.e.map(mesurer);
      n.somme = l.reduce((a, b) => a + b, 0) + ecart * Math.max(0, l.length - 1);
      return n.W = Math.max(n.w, n.somme);
    };
    const placer = (n, x0, p) => {
      prof = Math.max(prof, p);
      n.p = p;
      let x = x0 + (n.W - n.somme) / 2;
      for (const c of n.e) { placer(c, x, p + 1); x += c.W + ecart; }
      n.x = n.e.length ? (n.e[0].x + n.e[n.e.length - 1].x) / 2 : x0 + n.W / 2;
      n.x = Math.max(x0 + n.w / 2, Math.min(x0 + n.W - n.w / 2, n.x));
      n.y = 20 + p * haut;
    };
    mesurer(racine); placer(racine, 6, 0);
    const L = racine.W + 12, H = 40 + prof * haut + (o.note ? 14 : 0);
    let liens = '', noeuds = '';
    for (const n of N) {
      for (const c of n.e) liens += '<line data-k="' + c.k + '"' + (c.action ? ' class="action"' : '') + ' x1="' + n.x + '" y1="' + (n.y + 4) + '" x2="' + c.x + '" y2="' + (c.y - 4) + '"/>';
      const cl = [o.nt && o.nt.includes(n.s) ? 'n' : '', n.s === 'ε' ? 'vide' : '', n.action ? 'action' : ''].join(' ');
      noeuds += '<g data-k="' + n.k + '" class="' + cl + '"><rect x="' + (n.x - nom(n).length * 4.5 - 5) + '" y="' + (n.y - 13) + '" width="' + (nom(n).length * 9 + 10) + '" height="25"/><text x="' + n.x + '" y="' + (n.y + 5) + '">' + esc(nom(n)) + '</text>' +
        (o.note && o.note(n) ? '<g class="n-note cache"><rect x="' + (n.x - o.note(n).length * 4.3 - 3) + '" y="' + (n.y + 11) + '" width="' + (o.note(n).length * 8.6 + 6) + '" height="19"/><text class="note" x="' + n.x + '" y="' + (n.y + 25) + '">' + esc(o.note(n)) + '</text></g>' : '') + '</g>';
    }
    hote.innerHTML = '<svg class="arbre" role="img" aria-label="' + esc(o.titre || 'Arbre syntaxique') + '" viewBox="0 0 ' + L + ' ' + H + '" style="width:100%;max-width:' + Math.round(L * (o.zoom || 1)) + 'px;min-width:' + Math.round(L * .82) + 'px"><g>' + liens + '</g>' + noeuds + '</svg>';
    this.svg = $('svg', hote); this.noeuds = N;
  }
  /* visibles : ensemble de clés, ou null pour tout montrer */
  montrer(visibles, ici, notes) {
    for (const e of $$('[data-k]', this.svg)) {
      const k = isNaN(e.dataset.k) ? e.dataset.k : +e.dataset.k;
      e.classList.toggle('cache', !!visibles && !visibles.has(k));
      if (e.tagName === 'g') {
        e.classList.toggle('ici', !!ici && ici.has(k));
        const n = $('.n-note', e);
        if (n) n.classList.toggle('cache', !(notes && notes.has(k)));
      }
    }
  }
}

/* ---------- Tableau d'analyse ---------- */
function tableHtml(g, T, o) {
  o = o || {};
  const cellule = (a, x) => {
    const c = T.M[a][x], cle = a + ' ' + x;
    if (!c || (o.remplies && !o.remplies.has(cle))) return '<td data-c="' + esc(cle) + '"></td>';
    if (c === 'sync') return '<td data-c="' + esc(cle) + '" class="sync">Sync</td>';
    const l = o.nombre ? c.filter(r => o.nombre.has(r)) : c;
    return '<td data-c="' + esc(cle) + '">' + l.map(r => regleHtml(r, g.nt)).join('<br>') + '</td>';
  };
  return '<table class="ta"><thead><tr><th></th>' + T.cols.map(x => '<th data-col="' + esc(x) + '">' + symbole(x, g.nt) + '</th>').join('') + '</tr></thead><tbody>' +
    g.nt.map(a => '<tr><th data-lig="' + esc(a) + '">' + symbole(a, g.nt) + '</th>' + T.cols.map(x => cellule(a, x)).join('') + '</tr>').join('') + '</tbody></table>';
}

/* ---------- La trace à écrire sur la copie : pile, entrée, action ---------- */
function ligneTrace(e, entree, nt) {
  const action = e.type === 'regle' ? regleHtml(e.regle, nt) : e.erreur ? colorer(e.message, nt) : e.type === 'avance' ? '<span class="petit">' + esc(e.t) + ' reconnu</span>' : '';
  return '<td>' + e.pile.map(x => symbole(x.s, nt)).join(' ') + '</td><td>' + entree.slice(e.pos).map(s => symbole(s, nt)).join(' ') + '</td><td>' + action + (e.verdict === 'accepte' ? ' <b>accepté</b>' : e.verdict === 'refuse' ? ' <b>refusé</b>' : '') + '</td>';
}
function traceHtml(g, T, mot) {
  const a = M.analyser(g, T, mot);
  return '<table class="trace"><thead><tr><th>Pile</th><th>Entrée</th><th>Action</th></tr></thead><tbody>' + a.etapes.map(e => '<tr' + (e.erreur ? ' class="err"' : '') + '>' + ligneTrace(e, a.entree, g.nt) + '</tr>').join('') + '</tbody></table>';
}

/* ---------- Automate dessiné ---------- */
function automateSvg(A) {
  const X = [58, 200, 336], pas = 58, haut = 52, r = 17, fl = 'fl' + (automateSvg.n = (automateSvg.n || 0) + 1);
  const pos = n => ({ x: X[A.etats[n][0]], y: haut + A.etats[n][1] * pas });
  const bas = Math.max(...Object.values(A.etats).map(e => e[1])), H = haut + bas * pas + 34;
  const groupes = {};
  A.arcs.forEach(([a, b, t], i) => { const c = a + '>' + b; (groupes[c] = groupes[c] || { a, b, t: [], i: [] }); groupes[c].t.push(t); groupes[c].i.push(i); });
  const noms = [];
  const arcs = Object.values(groupes).map(({ a, b, t, i }) => {
    const p = pos(a), q = pos(b), nom = t.map(x => x === 'fin' ? 'EOF' : x).join(', ');
    let d, lx, ly, ancre = 'middle';
    if (a === b) {
      d = 'M' + (p.x - 8) + ' ' + (p.y - 15) + 'C' + (p.x - 27) + ' ' + (p.y - 43) + ' ' + (p.x + 27) + ' ' + (p.y - 43) + ' ' + (p.x + 8) + ' ' + (p.y - 15);
      lx = p.x + (a ? 20 : -2); ly = p.y - (a ? 25 : 42); ancre = a ? 'start' : 'middle';
    } else {
      const n = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / n, uy = (q.y - p.y) / n, f = a === 0 && q.x > p.x ? .64 : .5;
      d = 'M' + (p.x + ux * r) + ' ' + (p.y + uy * r) + 'L' + (q.x - ux * (r + 2)) + ' ' + (q.y - uy * (r + 2));
      lx = p.x + (q.x - p.x) * f; ly = p.y + (q.y - p.y) * f + (Math.abs(uy) < .12 ? -7 : 5);
      if (q.x === p.x) ly = p.y + (q.y - p.y) * .6;
      if (a === 0 && uy < -.7) lx += t[0] === 'lettre' ? -11 : 15; // deux flèches presque parallèles : une étiquette de chaque côté
    }
    noms.push('<g class="arc" data-a="' + i.join(' ') + '"><rect class="fond" x="' + (ancre === 'start' ? lx - 3 : lx - nom.length * 4.25 - 3) + '" y="' + (ly - 13) + '" width="' + (nom.length * 8.5 + 6) + '" height="17"/><text class="lab" x="' + lx + '" y="' + ly + '" style="text-anchor:' + ancre + '">' + esc(nom) + '</text></g>');
    return '<g class="arc" data-a="' + i.join(' ') + '"><path d="' + d + '" marker-end="url(#' + fl + ')"/></g>';
  }).join('');
  const etats = Object.keys(A.etats).map(n => {
    const p = pos(n), o = A.etats[n][2] || {};
    const rend = o.erreur ? 'Erreur()' : o.unite ? (o.unite === 'id' ? (A.mots.length ? 'id ou mot-clé' : 'id') : o.unite === 'nombre' ? 'nb, 0 ou 1' : o.unite + (o.att && o.unite === 'oprel' ? ', ' + o.att : '')) : '';
    return '<g class="etat' + (o.erreur ? ' erreur' : '') + '" data-e="' + n + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="' + r + '"/>' + (o.unite ? '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (r - 4) + '" style="fill:none;stroke-width:1.2"/>' : '') +
      '<text class="num" x="' + p.x + '" y="' + (p.y + 5) + '">' + n + '</text>' + (o.etoile ? '<text class="etoile" x="' + (p.x + r) + '" y="' + (p.y - 6) + '">*</text>' : '') +
      (rend ? '<text class="rend" x="' + (p.x + r + (o.etoile ? 17 : 11)) + '" y="' + (p.y + 5) + '">' + esc(rend) + '</text>' : '') + '</g>';
  }).join('');
  const d = pos(0);
  return '<svg class="auto" role="img" aria-label="Automate lexical : ' + esc(A.nom) + '" viewBox="0 0 492 ' + H + '"><defs><marker id="' + fl + '" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>' +
    '<path d="M4 ' + d.y + 'H' + (d.x - r - 2) + '" marker-end="url(#' + fl + ')"/><text x="2" y="' + (d.y + 22) + '" style="font-size:13px">Début</text>' + arcs + noms.join('') + etats + '</svg>';
}
