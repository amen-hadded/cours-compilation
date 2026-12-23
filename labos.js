/* Les machines de la page. Chacune prépare une liste d'étapes (moteur.js) et la donne à un Lecteur (outils.js). */
'use strict';
{
  const boutons = (hote, liste, actif, choisir, classe) => {
    hote.innerHTML = liste.map(([v, t]) => '<button type="button" class="' + (classe || '') + '" data-v="' + esc(v) + '"' + (actif === null ? '' : ' aria-pressed="' + (v === actif) + '"') + '>' + esc(t) + '</button>').join('');
    hote.onclick = e => { const b = e.target.closest('button'); if (b) choisir(b.dataset.v); };
  };
  const enfoncer = (hote, v) => $$('button', hote).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  const espace = d => d.join(' ');
  const aller = {}; // ce que les liens « data-va » savent régler

  /* ================= Une ligne traverse le compilateur ================= */
  {
    const labo = $('#labo-phases'), plateau = $('.plateau', labo), svg = $('svg', plateau), sorties = $('.sorties', labo), corps = $('.symboles tbody', labo);
    const MOTS = [['position', 'id1'], [':=', ':='], ['initiale', 'id2'], ['+', '+'], ['vitesse', 'id3'], ['*', '*'], ['60', 'nb'], [';', ';']];
    // place de chaque feuille dans l'arbre : [colonne, étage]
    const FEUILLES = [[0, 1], [1, 1], [2, 3], [3, 2], [4, 4], [5, 3], [6, 4], [7, 1]];
    const NOEUDS = { P: ['P', 3.5, 0], R: ['Exp', 3.5, 1], G: ['Exp', 2, 2], D: ['Exp', 5, 2], V: ['Exp', 4, 3], N: ['Exp', 6, 3], C: ['entier_vers_<wbr>réel', 6, 4] };
    const LIENS = [['P', 0], ['P', 1], ['P', 'R'], ['P', 7], ['R', 'G'], ['R', 3], ['R', 'D'], ['G', 2], ['D', 'V'], ['D', 5], ['D', 'N'], ['V', 4], ['N', 6]];
    const ETAPES = [
      ['Le programme source', "Au départ, il n'y a qu'une suite de caractères. Personne ne sait encore où commencent les mots."],
      ['Analyse lexicale', "On découpe la ligne en unités lexicales. Chaque nom devient `id` et reçoit une ligne dans la table des symboles. 60 devient `nb`."],
      ['Analyse syntaxique', "On vérifie l'ordre des unités avec la grammaire. Le résultat est un arbre. Lues de gauche à droite, ses feuilles redonnent la ligne."],
      ['Analyse sémantique', "On vérifie le sens. vitesse est un réel et 60 un entier : on ne peut pas les multiplier directement, alors on ajoute une conversion."],
      ['Code intermédiaire', 'On écrit des instructions très simples, avec une seule opération par ligne. Les résultats provisoires vont dans Temp1, Temp2, Temp3.'],
      ['Optimisation', "On enlève le travail inutile. La conversion est faite une fois pour toutes (60.0) et deux variables provisoires disparaissent."],
      ['Code machine', "On choisit les registres et les vraies instructions de la machine. C'est la seule phase à refaire si on change de machine."]
    ].map(([nom, texte], i) => ({ nom, texte, n: i + 1 }));
    const ol = $('ol', labo);
    ol.innerHTML = ETAPES.map((e, i) => '<li><button type="button" data-i="' + i + '">' + e.nom + '</button></li>').join('');
    const jetons = MOTS.map(([l, u]) => { const s = document.createElement('span'); s.className = 'jeton'; s.innerHTML = '<i>' + l + '</i><b>' + u + '</b>'; plateau.append(s); return s; });
    const branches = {};
    for (const [k, [nom]] of Object.entries(NOEUDS)) { const s = document.createElement('span'); s.className = 'branche' + (k === 'C' ? ' conv' : ''); s.innerHTML = nom + (k === 'P' || k === 'C' ? '' : '<small>réel</small>'); plateau.append(s); branches[k] = s; }
    svg.innerHTML = [...LIENS, ['N', 'C'], ['C', 6]].map(() => '<line/>').join('');
    sorties.innerHTML = [['Code intermédiaire', '<span class="ote">Temp1 := entier_vers_réel(60)</span>\nTemp2 := Temp1 * id3\n<span class="ote2">Temp3 := id2 + Temp2</span>\nid1 := Temp3'], ['Après optimisation', 'Temp1 := id3 * 60.0\nid1 := id2 + Temp1'], ['Code machine', 'MOVF id3, R2\nMULF #60.0, R2\nMOVF id2, R1\nADDF R2, R1\nMOVF R1, id1']].map(([t, c]) => '<div><p>' + t + '</p><pre>' + c + '</pre></div>').join('');
    let n = 3;
    const placer = () => {
      const L = plateau.clientWidth, H = plateau.clientHeight, met = (e, x, y) => { e.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'; };
      if (!L) return;
      const petit = L < 520, fs = petit ? 14 : 16, col = i => 14 + (L - 28) * (i + .5) / 8, etages = n === 4 ? 5 : 4, y = p => 30 + p * (H - 66) / etages;
      jetons.forEach(j => { j.style.fontSize = ''; });
      if (n === 1) {
        const f = Math.min(petit ? 17 : 24, (L - 30) / 36 / .6), car = f * .6; let x = (L - 35 * car) / 2;
        MOTS.forEach(([l], i) => { jetons[i].style.fontSize = f + 'px'; met(jetons[i], x + l.length * car / 2, H / 2); x += (l.length + (i === 6 ? 0 : 1)) * car; });
      } else if (n === 2) {
        const lignes = [[]]; let x = 0;
        MOTS.forEach(([l, u], i) => { const w = Math.max(l.length, u.length) * fs * .6 + 32; if (x + w > L - 24) { lignes.push([]); x = 0; } lignes[lignes.length - 1].push([i, w]); x += w; });
        lignes.forEach((li, r) => { const t = li.reduce((a, b) => a + b[1], 0); let p = (L - t) / 2; for (const [i, w] of li) { met(jetons[i], p + w / 2, H / 2 + (r - (lignes.length - 1) / 2) * 84); p += w; } });
      } else if (n < 5) MOTS.forEach((_, i) => met(jetons[i], col(FEUILLES[i][0]), y(FEUILLES[i][1] + (n === 4 && i === 6 ? 1 : 0))));
      else {
        const f = petit ? 14 : 18, car = f * .6; let x = (L - 27 * car) / 2;
        MOTS.forEach(([, u], i) => { const w = u.length * car; met(jetons[i], x + w / 2, petit ? 28 : 44); x += w + car; });
      }
      const xy = {};
      for (const [k, [, c, p]] of Object.entries(NOEUDS)) { let x = col(c); if (k === 'C') x = Math.min(x, L - (petit ? 62 : 82)); xy[k] = [x, y(p)]; met(branches[k], x, y(p)); }
      const pt = k => typeof k === 'string' ? xy[k] : [col(FEUILLES[k][0]), y(FEUILLES[k][1] + (n === 4 && k === 6 ? 1 : 0))];
      [...LIENS, ['N', 'C'], ['C', 6]].forEach(([a, b], i) => {
        const l = svg.children[i], [x1, y1] = pt(a), [x2, y2] = pt(b), conv = i >= LIENS.length;
        for (const [q, v] of Object.entries({ x1, y1: y1 + 8, x2, y2: y2 - 8 })) l.setAttribute(q, v);
        l.style.opacity = n === 4 || (n === 3 && !conv) ? (n === 4 && i === LIENS.length - 1 ? 0 : 1) : 0;
      });
      $('b', jetons[6]).textContent = n > 5 ? '60.0' : 'nb';
    };
    const lecteur = new Lecteur(labo, e => {
      n = e.n;
      plateau.className = 'plateau s' + n;
      placer();
      $$('button', ol).forEach((b, i) => i === n - 1 ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
      const actif = $('[aria-current]', ol);
      if (ol.scrollWidth > ol.clientWidth) ol.scrollLeft = actif.offsetLeft - ol.offsetLeft - 40;
      corps.innerHTML = [1, 2, 3].map(i => '<tr><td>' + i + '</td><td>' + (n > 1 ? ['position', 'initiale', 'vitesse'][i - 1] : '&nbsp;') + '</td><td>' + (n > 3 ? '<span class="act">réel</span>' : '') + '</td></tr>').join('');
    }, e => '<b>' + e.nom + '.</b> ' + colorer(e.texte));
    ol.addEventListener('click', e => { if (e.target.dataset.i) { lecteur.pause(); lecteur.aller(+e.target.dataset.i); } });
    lecteur.charger(ETAPES, 2);
    let vierge = true;
    $('[data-a=jouer]', labo).addEventListener('click', () => { if (vierge && lecteur.i === 2) lecteur.aller(0); vierge = false; }, true);
    new ResizeObserver(placer).observe(plateau);
    if (document.fonts) document.fonts.ready.then(placer);
  }

  /* ================= Quiz : quelle phase trouve l'erreur ? ================= */
  {
    const labo = $('#labo-quiz'), scene = $('.scene', labo), verdict = $('.verdict', labo), cmd = $('.cmd', labo);
    const PHASES = ['Lexicale', 'Syntaxique', 'Sémantique', 'Exécution'];
    const Q = [
      ['a := (b + 2;', 1, 'Tous les mots existent, mais il manque la parenthèse fermante : la grammaire ne peut pas générer cette suite.'],
      ['a := 3 @ b;', 0, 'Le caractère @ ne correspond à aucun modèle du langage. L’analyseur lexical ne trouve aucune unité.'],
      ['Var a : entier;\na := 2.5;', 2, 'La phrase est bien construite, mais on range un réel dans un entier : les types sont incompatibles.'],
      ['a := b / 0;', 3, 'La phrase est correcte et les types aussi. La division par zéro n’arrive qu’au moment de calculer : c’est la sémantique dynamique.'],
      ['si a > 10 a := 1;', 1, 'Il manque « alors ». L’ordre des mots ne suit pas la règle du si.'],
      ['x := 5;', 2, 'Si x n’est jamais déclaré, il n’est pas dans la table avec un type : son type est erreur_de_type.'],
      ['tant que 1 = 1 faire a := a + 1;', 3, 'Le compilateur accepte ce programme. C’est à l’exécution qu’il ne s’arrête jamais : boucle infinie.'],
      ['Var a : entier;\nVar a : réel;', 2, 'Un objet se déclare une seule fois. C’est le contrôle d’unicité, une vérification sémantique statique.'],
      ['a := 4 +;', 1, 'Après +, la grammaire attend une expression. On lit un point-virgule : erreur syntaxique.']
    ];
    let i = 0, juste = 0, repondu = false;
    const montrer = () => {
      repondu = false; verdict.textContent = ''; verdict.className = 'verdict';
      const [code] = Q[i];
      scene.innerHTML = '<pre class="listing" style="font-size:19px">' + code.split('\n').map(l => '<span class="l">' + esc(l) + '</span>').join('') + '</pre>';
      cmd.innerHTML = PHASES.map((p, j) => '<button type="button" data-p="' + j + '">' + p + '</button>').join('') + '<output style="margin-left:auto;min-width:0">' + (i + 1) + ' sur ' + Q.length + '</output>';
    };
    cmd.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.suite) { if (i === Q.length - 1) { i = juste = 0; } else i++; montrer(); $('button', cmd).focus({ preventScroll: true }); return; }
      if (repondu) return;
      repondu = true;
      const bon = Q[i][1], ok = +b.dataset.p === bon;
      if (ok) juste++;
      verdict.className = 'verdict' + (ok ? ' ok' : '');
      verdict.innerHTML = '<b>' + (ok ? 'Oui, ' : 'Non, ') + (bon === 3 ? 'c’est à l’exécution' : 'c’est l’analyse ' + PHASES[bon].toLowerCase()) + '.</b> ' + typo(Q[i][2]) + (i === Q.length - 1 ? ' <b>Score : ' + juste + ' sur ' + Q.length + '.</b>' : '');
      cmd.innerHTML = '<button type="button" class="fort" data-suite="1">' + (i === Q.length - 1 ? 'Recommencer' : 'Ligne suivante') + '</button><output style="margin-left:auto;min-width:0">' + juste + ' juste' + (juste > 1 ? 's' : '') + '</output>';
      $('button', cmd).focus({ preventScroll: true });
    });
    montrer();
  }

  /* ================= Dérivation et arbre ================= */
  const DERIV = {
    examen: ['Examen 2024', M.GRAMMAIRES.examen.texte, '( id + 1 ) * ( nb + id )'],
    affectation: ['Affectation (cours)', 'INST -> id := EXP ;\nEXP -> id | nb | EXP + EXP | EXP * EXP | EXP - EXP | EXP / EXP | ( EXP )', 'id := id + ( id * nb ) ;'],
    types: ['Types (cours)', 'Type -> array [ Type_simple ] of Type | Type_simple | ^ Type\nType_simple -> integer | char | nb 2points nb', 'array [ nb 2points nb ] of integer'],
    td: ['TD, let … in', "Z -> let A in E\nA -> a = E ; A | ε\nR -> T R'\nR' -> + T R' | ε\nE -> R | ε\nT -> id | ( E )", 'let a = id ; in ( id + id )'],
    si: ['TD, si … sinon', 'I -> si B alors I sinon I | id := E ;\nB -> E opr E | non B | B et B | B ou B\nE -> nb | id | E opa E | ( E )', 'si id opr nb alors si id opr id alors id := id ; sinon id := nb ; sinon id := nb ;']
  };
  {
    const labo = $('#labo-derivation'), choix = $('[data-choix]', labo), champ = $('#mot-derivation'), msg = $('.msg', labo), lignes = $('[data-lignes]', labo), hote = $('[data-arbre]', labo);
    let g, arbre, formes, cle;
    const lecteur = new Lecteur(labo, (e, i) => {
      const vus = new Set(), ouverts = new Set();
      for (let j = 0; j <= i; j++) { formes[j].front.forEach(k => vus.add(k)); if (formes[j].ouvert !== null) ouverts.add(formes[j].ouvert); }
      for (const n of arbre.noeuds) if (ouverts.has(n.k)) n.e.forEach(c => { if (c.s === 'ε') vus.add(c.k); });
      arbre.montrer(vus, new Set(e.ouvert === null ? [0] : [e.ouvert]));
      centrer(hote, $('g.ici', hote));
      $$('.l', lignes).forEach((l, j) => { l.hidden = j > i; l.classList.toggle('ici', j === i); });
      lignes.scrollTop = lignes.scrollHeight;
    }, e => e.ouvert === null ? 'On part de l’axiome ' + symbole(e.symboles[0], g.nt) + '.' : 'On remplace le ' + symbole(e.regle.g, g.nt) + ' le plus à gauche avec la règle ' + regleHtml(e.regle, g.nt) + '.' + (e.symboles.some(s => g.estNT(s)) ? '' : ' Il n’y a plus que des terminaux : on a obtenu le mot.'));
    const calculer = () => {
      const mot = M.decouper(champ.value), l = M.arbres(g, mot, 1);
      msg.textContent = mot.length && l.length ? '' : mot.length ? 'Ce mot n’est pas généré par la grammaire : on ne peut pas construire d’arbre. ' + (mot.some(m => !g.t.includes(m)) ? 'Terminaux possibles : ' + g.t.join('  ') : '') : 'Écrivez un mot.';
      if (!l.length) return;
      formes = M.derivation(l[0]);
      arbre = new Arbre(hote, l[0], { nt: g.nt });
      lignes.innerHTML = formes.map((f, i) => '<span class="l">' + (i ? '⇒ ' : '&nbsp; ') + f.symboles.map((s, j) => (i && f.longueur && j === f.debut ? '<mark>' : '') + symbole(s, g.nt) + (i && f.longueur && j === f.debut + f.longueur - 1 ? '</mark>' : '')).join(' ') + (f.symboles.length ? '' : symbole('ε')) + '</span>').join('');
      lecteur.charger(formes, Math.min(4, formes.length - 1));
    };
    const choisir = v => { cle = v; enfoncer(choix, v); g = M.lireGrammaire(DERIV[v][1]); $('[data-gram]', labo).innerHTML = grammaireHtml(g); champ.value = DERIV[v][2]; calculer(); };
    boutons(choix, Object.entries(DERIV).map(([k, v]) => [k, v[0]]), 'examen', choisir, 'pm');
    champ.addEventListener('input', calculer);
    aller.deriv = choisir;
    choisir('examen');

    /* Deux arbres pour un mot : l'ambiguïté */
    const amb = M.lireGrammaire('Exp -> Exp + Exp | Exp * Exp | 2 | 3 | 4');
    $('#deux-arbres').innerHTML = '<figure><div></div><figcaption></figcaption></figure><figure><div></div><figcaption></figcaption></figure>';
    M.arbres(amb, ['2', '+', '3', '*', '4'], 2).sort((a, b) => (a.e[1].s === '*') - (b.e[1].s === '*')).forEach((a, i) => {
      const f = $$('#deux-arbres figure')[i];
      new Arbre($('div', f), a, { nt: amb.nt, titre: i ? 'Arbre qui calcule (2 + 3) * 4' : 'Arbre qui calcule 2 + (3 * 4)' });
      $('figcaption', f).innerHTML = i ? 'L’addition est en bas, donc faite d’abord : (2 + 3) * 4 = <b>20</b>.' : 'La multiplication est en bas, donc faite d’abord : 2 + (3 * 4) = <b>14</b>.';
    });
  }

  /* ================= Automate lexical ================= */
  {
    const labo = $('#automate'), choix = $('[data-choix]', labo), champ = $('#texte-lexical'), dessin = $('[data-auto]', labo), code = $('[data-code]', labo), r = $('[data-ruban]', labo);
    let A, nom, visible = [];
    const car = c => c === ' ' ? '␣' : c === '\n' ? '↵' : c;
    const lecteur = new Lecteur(labo, (e, i, m) => {
      ruban(r, visible, e.pos, e.erreur);
      const arc = e.arc ? A.arcs.indexOf(e.arc) : -1;
      $$('.etat', dessin).forEach(s => s.classList.toggle('ici', +s.dataset.e === e.etat));
      $$('.arc', dessin).forEach(s => s.classList.toggle('ici', s.dataset.a.split(' ').includes(String(arc))));
      centrer(dessin, $('.etat.ici', dessin));
      const l = $$('.l', code);
      let premiere = null;
      l.forEach(x => { const ici = x.dataset.e === String(e.etat); x.classList.toggle('ici', ici); if (ici && !premiere) premiere = x; });
      if (premiere) code.scrollTop = premiere.offsetTop - code.offsetTop - 60;
      $('[data-unites] tbody', labo).innerHTML = e.unites.map((u, j) => '<tr><td><span class="' + (m.doux && e.sortie && j === e.unites.length - 1 ? 'pop' : '') + '"><code>' + esc(u.lexeme || 'fin') + '</code></span></td><td>' + symbole(u.unite) + '</td><td>' + esc(u.att) + '</td></tr>').join('') || '<tr><td colspan="3">Rien pour l’instant</td></tr>';
      $('[data-ids] tbody', labo).innerHTML = e.tab.map((t, j) => '<tr><td>' + (j + 1) + '</td><td><code>' + esc(t) + '</code></td></tr>').join('') || '<tr><td colspan="2">Vide</td></tr>';
    }, e => colorer(e.texte));
    const calculer = i => {
      const t = champ.value;
      visible = [...t].map(car).concat('EOF');
      const s = M.lexer(A, t).etapes;
      lecteur.charger(s, Math.min(i || 0, s.length - 1));
    };
    const choisir = v => {
      nom = v; A = M.AUTOMATES[v]; enfoncer(choix, v);
      dessin.innerHTML = automateSvg(A);
      code.innerHTML = M.codeC(v).map(l => '<span class="l"' + (l.etat === null ? '' : ' data-e="' + l.etat + '"') + retrait(l.t) + '>' + esc(l.t) + '</span>').join('');
      champ.value = A.exemple;
      calculer(v === 'cours' ? 14 : 9);
    };
    boutons(choix, [['cours', 'Automate du cours'], ['examen', 'Automate de l’examen'], ['td', 'Automate du TD']], 'cours', choisir, 'pm');
    champ.addEventListener('input', () => calculer(0));
    aller.auto = choisir;
    choisir('cours');
  }

  /* ================= La grammaire de travail, partagée par tout le chapitre 3 ================= */
  const G = { cle: 'cours1' }, abonnes = [];
  const NOMS = { cours1: 'Cours, + et *', cours2: 'Cours, et ou non', td: 'TD, let … in', examen: 'Examen 2024', sinon: 'Le sinon, pas LL(1)' };
  /* Quelques mots à essayer pour une grammaire inventée : tirés au hasard, puis vérifiés */
  function motsPour(g, T) {
    const court = {}; g.nt.forEach(a => { court[a] = 99; });
    for (let k = 0; k < g.nt.length + 1; k++) for (const r of g.regles) court[r.g] = Math.min(court[r.g], 1 + Math.max(0, ...r.d.map(s => g.estNT(s) ? court[s] : 0)));
    const faire = (s, p) => {
      if (!g.estNT(s)) return [s];
      const l = g.de(s), prof = r => Math.max(0, ...r.d.map(x => g.estNT(x) ? court[x] : 0)), min = Math.min(...l.map(prof)), c = p > 0 ? l : l.filter(r => prof(r) === min);
      return c[Math.floor(Math.random() * c.length)].d.flatMap(x => faire(x, p - 1));
    };
    const bons = new Set();
    for (let i = 0; i < 300 && bons.size < 12; i++) { const w = faire(g.axiome, 5); if (w.length && w.length < 10 && M.analyser(g, T, w).accepte) bons.add(espace(w)); }
    const l = [...bons].sort((a, b) => b.length - a.length).slice(0, 2);
    if (l[0]) { const w = l[0].split(' '); w.splice(Math.floor(w.length / 2), 1); if (w.length) l.push(espace(w)); }
    return l;
  }
  {
    const labo = $('#labo-grammaire'), choix = $('[data-choix]', labo), zone = $('[data-mienne]', labo), texte = $('#texte-grammaire'), msg = $('.msg', labo);
    texte.value = 'S -> S a B | B\nB -> b B | c';
    const appliquer = (cle, t) => {
      const d = M.GRAMMAIRES[cle];
      let brute, prep, E, T;
      try {
        brute = M.lireGrammaire(d ? d.texte : t, d && d.ordre);
        prep = M.preparer(brute);
        const reste = M.recursiviteGauche(prep.g);
        if (reste.length) throw new Error('Il reste une récursivité à gauche indirecte sur ' + reste.join(', ') + ' (elle passe par plusieurs règles). La méthode du cours ne la traite pas : remplacez d’abord ce non-terminal par ses règles.');
        E = M.ensembles(prep.g); T = M.table(prep.g, E);
      } catch (e) { msg.textContent = e.message; return; }
      msg.textContent = '';
      Object.assign(G, { cle, nom: d ? NOMS[cle] : 'votre grammaire', brute, prep, g: prep.g, E, T, mots: d ? d.mots : motsPour(prep.g, T) });
      $('[data-avant]', labo).innerHTML = grammaireHtml(brute);
      $('[data-apres]', labo).innerHTML = grammaireHtml(G.g);
      $$('#syntaxique [data-nom]').forEach(p => { p.innerHTML = 'Grammaire : ' + esc(G.nom) + '. <a href="#labo-grammaire">Changer</a>'; });
      abonnes.forEach(f => f());
    };
    const choisir = v => { enfoncer(choix, v); zone.hidden = v !== 'mienne'; appliquer(v, texte.value); };
    boutons(choix, [...Object.entries(NOMS), ['mienne', 'La mienne']], 'cours1', choisir, 'pm');
    texte.addEventListener('input', () => appliquer('mienne', texte.value));
    aller.gram = choisir;
    G.demarrer = () => choisir('cours1');
  }

  /* ================= Préparer : récursivité à gauche, factorisation ================= */
  {
    const labo = $('#labo-preparer'), avant = $('[data-avant]', labo), apres = $('[data-apres]', labo);
    const lecteur = new Lecteur(labo, e => {
      avant.innerHTML = grammaireHtml(e.a, e.marque);
      apres.innerHTML = e.b ? grammaireHtml(e.b, e.marque2) : '<span class="petit">Rien à changer</span>';
    }, e => e.html);
    abonnes.push(() => {
      const nt = G.g.nt, liste = l => l.map(d => suite(d, nt)).join(' et ');
      let regles = G.brute.regles.slice();
      const de = l => ({ regles: l, nt: [...new Set(l.map(r => r.g))].concat(nt) });
      const rec = [...new Set(G.brute.regles.filter(r => r.d[0] === r.g).map(r => r.g))];
      const S = [{ a: de(regles), b: null, marque: rec, html: rec.length ? 'On cherche les non-terminaux qui reviennent <b>en premier</b> dans leur propre règle : ' + rec.map(a => symbole(a, nt)).join(' et ') + '.' : 'Aucun non-terminal ne revient en premier dans sa propre règle : <b>pas de récursivité à gauche</b>. On passe à la factorisation.' }];
      for (const e of G.prep.etapes) {
        const i = regles.findIndex(r => r.g === e.nt), suivantes = regles.filter(r => r.g !== e.nt);
        suivantes.splice(regles.slice(0, i).filter(r => r.g !== e.nt).length, 0, ...e.apres);
        const A = symbole(e.nt, nt), N = symbole(e.neuf, nt);
        S.push({
          a: de(regles), b: de(suivantes), marque: [e.nt], marque2: [e.nt, e.neuf],
          html: e.type === 'recursivite'
            ? '<b>Récursivité à gauche sur ' + A + '.</b> Ici α = ' + liste(e.alpha) + ', et β = ' + liste(e.beta) + '. On écrit β suivi de ' + N + ', puis ' + N + ' qui répète α ou s’arrête avec ε.'
            : '<b>Factorisation de ' + A + '.</b> Plusieurs règles commencent par ' + suite(e.alpha, nt) + '. On écrit ce début une seule fois, et ' + N + ' choisit la suite : ' + e.restes.map(d => suite(d, nt)).join(' ou ') + '.'
        });
        regles = suivantes;
      }
      S.push({ a: de(G.brute.regles), b: de(regles), marque: [], marque2: [], html: G.prep.etapes.length ? 'C’est prêt : plus de récursivité à gauche, plus de début commun. On peut calculer Premier et Suivant.' : 'Rien à transformer : la grammaire est déjà prête.' + (G.T.ll1 ? '' : ' Pourtant elle n’est pas LL(1) : la table le montrera.') });
      lecteur.charger(S, Math.min(1, S.length - 1));
    });
  }

  /* ================= Premier et Suivant ================= */
  {
    const labo = $('#labo-ensembles'), mode = $('[data-mode]', labo), pas = $('[data-pas]', labo), exo = $('[data-exo]', labo), regles = $('[data-regles]', labo), corps = $('.ens tbody', labo);
    const lecteur = new Lecteur(labo, (e, i, m) => {
      regles.innerHTML = G.g.regles.map(r => {
        const ici = r === e.regle, h = '<var>' + esc(r.g) + '</var> → ' + (r.d.length ? r.d.map((s, j) => ici && j === e.position ? '<b style="border-bottom:3px solid">' + symbole(s, G.g.nt) + '</b>' : symbole(s, G.g.nt)).join(' ') : symbole('ε'));
        return ici ? '<mark>' + h + '</mark>' : h;
      }).join('\n');
      const ens = (l, quoi, a) => '{ ' + l.map(x => (e.nt === a && e.quoi === quoi && e.ajout.includes(x) ? '<span class="neuf' + (m.doux ? ' pop' : '') + '">' + symbole(x) + '</span>' : symbole(x))).join(', ') + ' }';
      corps.innerHTML = G.g.nt.map(a => '<tr><th scope="row"' + (e.nt === a ? ' class="ici"' : '') + '>' + symbole(a, G.g.nt) + '</th><td>' + ens(e.P[a], 'premier', a) + '</td><td>' + ens(e.S[a], 'suivant', a) + '</td></tr>').join('');
    }, e => e.html || colorer(e.texte, G.g.nt));
    /* À vous : cocher les cases */
    let quoi = 'P', coches = new Set(), etat = '';
    const dessiner = () => {
      const cols = quoi === 'P' ? [...G.g.t, 'ε'] : [...G.g.t, '$'], vrai = (a, x) => G.E[quoi][a].has(x);
      let juste = 0, trop = 0, oubli = 0;
      const lignes = G.g.nt.map(a => '<tr><th scope="row">' + symbole(a, G.g.nt) + '</th>' + cols.map(x => {
        const c = coches.has(a + ' ' + x), v = vrai(a, x);
        if (c && v) juste++; else if (c) trop++; else if (v) oubli++;
        const cl = etat === 'verif' ? (c ? (v ? 'juste' : 'faux') : v ? 'oubli' : '') : etat === 'sol' && v ? 'juste' : '';
        return '<td><button type="button" class="' + cl + '" aria-pressed="' + c + '" data-x="' + esc(a + ' ' + x) + '" aria-label="' + esc(x + ' dans ' + (quoi === 'P' ? 'Premier' : 'Suivant') + '(' + a + ')') + '">' + esc(x) + '</button></td>';
      }).join('') + '</tr>').join('');
      exo.innerHTML = '<p style="margin:0">Cochez les éléments de <b>' + (quoi === 'P' ? 'Premier' : 'Suivant') + '</b> pour chaque ligne.</p><div class="scroll"><table class="coche"><tbody>' + lignes + '</tbody></table></div><div class="boutons"><button type="button" class="fort" data-f="verif">Vérifier</button><button type="button" data-f="autre">Passer à ' + (quoi === 'P' ? 'Suivant' : 'Premier') + '</button><button type="button" data-f="vide">Tout effacer</button><button type="button" data-f="sol">Voir la solution</button></div>' +
        (etat === 'verif' ? '<p class="verdict' + (trop + oubli ? '' : ' ok') + '" role="status">' + (trop + oubli ? juste + ' juste' + (juste > 1 ? 's' : '') + ', ' + trop + ' en trop (barré), ' + oubli + ' oublié' + (oubli > 1 ? 's' : '') + ' (en pointillé).' : '<b>Tout est juste.</b>') + '</p>' : '');
    };
    exo.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.x) { coches.has(b.dataset.x) ? coches.delete(b.dataset.x) : coches.add(b.dataset.x); etat = ''; }
      else if (b.dataset.f === 'autre') { quoi = quoi === 'P' ? 'S' : 'P'; coches = new Set(); etat = ''; }
      else if (b.dataset.f === 'vide') { coches = new Set(); etat = ''; }
      else etat = b.dataset.f;
      const cle = b.dataset.x || b.dataset.f;
      dessiner();
      const f = $$('button', exo).find(x => (x.dataset.x || x.dataset.f) === cle);
      if (f) f.focus({ preventScroll: true });
    });
    const choisir = v => { enfoncer(mode, v); const s = v === 'exo'; pas.hidden = lecteur.hote.hidden = s; exo.hidden = !s; if (s) { lecteur.pause(); dessiner(); } };
    boutons(mode, [['pas', 'Regarder le calcul'], ['exo', 'À moi de les trouver']], 'pas', choisir, 'pm');
    abonnes.push(() => {
      const vide = Object.fromEntries(G.g.nt.map(a => [a, []])), dernier = G.E.etapes[G.E.etapes.length - 1];
      lecteur.charger([{ html: 'Au départ, tous les ensembles sont vides. On commence par Premier, en partant des non-terminaux du bas.', P: vide, S: vide, ajout: [] }, ...G.E.etapes, { html: 'On relit toutes les règles : plus rien ne change. <b>C’est fini.</b>', P: dernier.P, S: dernier.S, ajout: [] }], Math.min(4, G.E.etapes.length));
      coches = new Set(); etat = ''; if (!exo.hidden) dessiner();
    });
  }

  /* ================= Table d'analyse ================= */
  {
    const labo = $('#labo-table'), mode = $('[data-mode]', labo), pas = $('[data-pas]', labo), exo = $('[data-exo]', labo), hote = $('[data-table]', labo), verdict = $('.verdict', labo);
    const lecteur = new Lecteur(labo, (e, i, m) => {
      const remplies = new Set(), regles = new Set(), T = G.T;
      T.etapes.slice(0, i + 1).forEach(s => { if (s.regle) { regles.add(s.regle); s.cases.forEach(x => remplies.add(s.nt + ' ' + x)); } else s.sync.forEach(([a, x]) => remplies.add(a + ' ' + x)); });
      hote.innerHTML = tableHtml(G.g, T, { remplies, nombre: regles });
      const neuves = e.regle ? e.cases.map(x => e.nt + ' ' + x) : e.sync.map(([a, x]) => a + ' ' + x);
      $$('td', hote).forEach(td => { if (neuves.includes(td.dataset.c)) { td.classList.add(e.conflit.length ? 'err' : 'neuf'); if (m.doux) td.innerHTML = '<span class="pop">' + td.innerHTML + '</span>'; } });
      if (e.regle) $$('th[data-lig]', hote).forEach(th => th.classList.toggle('ici', th.dataset.lig === e.nt));
    }, e => colorer(e.texte, G.g.nt));
    /* À vous : que met-on dans cette case ? */
    let q = null, bons = 0, faits = 0;
    const question = () => {
      const T = G.T, cases = G.g.nt.flatMap(a => T.cols.map(x => [a, x])), pleines = cases.filter(([a, x]) => T.M[a][x]), l = Math.random() < .75 ? pleines : cases;
      let neuve; do neuve = l[Math.floor(Math.random() * l.length)]; while (q && neuve[0] === q[0] && neuve[1] === q[1] && l.length > 1);
      q = neuve; verdict.textContent = '';
      const [a, x] = q, choix = [...G.g.de(a).map((r, i) => [String(i), regleHtml(r, G.g.nt)]), ['sync', 'Sync'], ['vide', 'rien, case vide']];
      exo.innerHTML = '<p style="margin:0;font-size:20px">Que met-on dans <b>M[' + symbole(a, G.g.nt) + ', ' + symbole(x) + ']</b> ?</p><p style="margin:0">Premier(' + symbole(a, G.g.nt) + ') = {' + [...G.E.P[a]].map(s => symbole(s)).join(', ') + '} et Suivant(' + symbole(a, G.g.nt) + ') = {' + [...G.E.S[a]].map(s => symbole(s)).join(', ') + '}</p><div class="boutons">' + choix.map(([v, t]) => '<button type="button" data-r="' + v + '" style="font-weight:400">' + t + '</button>').join('') + '</div><p class="petit" style="margin:0">' + bons + ' juste' + (bons > 1 ? 's' : '') + ' sur ' + faits + '</p>';
    };
    exo.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.s) { question(); $('button', exo).focus({ preventScroll: true }); return; }
      const [a, x] = q, c = G.T.M[a][x], l = G.g.de(a), attendu = !c ? ['vide'] : c === 'sync' ? ['sync'] : c.map(r => String(l.indexOf(r))), ok = attendu.includes(b.dataset.r);
      faits++; if (ok) bons++;
      const A = symbole(a, G.g.nt), X = symbole(x);
      const pourquoi = !c ? X + ' n’est ni dans Premier(' + A + '), ni dans Suivant(' + A + ') : la case reste vide.' : c === 'sync' ? X + ' est dans Suivant(' + A + ') et aucune règle n’occupe la case : on écrit Sync.' :
        c.map(r => regleHtml(r, G.g.nt) + ', car ' + X + (M.premierDe(G.g, G.E.P, r.d).has(x) ? ' est dans Premier de la partie droite' : ' est dans Suivant(' + A + ') et la partie droite peut donner ε')).join(' ; et aussi ') + '.' + (c.length > 1 ? ' Deux règles dans la même case : ce n’est pas LL(1).' : '');
      verdict.className = 'verdict' + (ok ? ' ok' : '');
      verdict.innerHTML = typo('<b>' + (ok ? 'Oui.' : 'Non.') + '</b> ' + pourquoi);
      $('.boutons', exo).innerHTML = '<button type="button" class="fort" data-s="1">Autre case</button>';
      $('.petit', exo).textContent = bons + ' juste' + (bons > 1 ? 's' : '') + ' sur ' + faits;
      $('button', exo).focus({ preventScroll: true });
    });
    const choisir = v => { enfoncer(mode, v); const s = v === 'exo'; pas.hidden = lecteur.hote.hidden = s; exo.hidden = !s; verdict.textContent = ''; if (s) { lecteur.pause(); question(); } };
    boutons(mode, [['pas', 'Regarder le remplissage'], ['exo', 'À moi de remplir']], 'pas', choisir, 'pm');
    abonnes.push(() => { lecteur.charger(G.T.etapes, Math.min(3, G.T.etapes.length - 1)); q = null; bons = faits = 0; if (!exo.hidden) question(); });
  }

  /* ================= La pile ================= */
  {
    const labo = $('#labo-pile'), champ = $('#mot-pile'), mots = $('[data-mots]', labo), msg = $('.msg', labo), hote = $('[data-table]', labo), pile = $('[data-pile]', labo), suivi = $('[data-suivi]', labo), corps = $('tbody', suivi);
    let a = null;
    const lecteur = new Lecteur(labo, (e, i, m) => {
      ruban($('[data-ruban]', labo), a.entree, e.pos, e.erreur);
      dessinerPile(pile, e.pile, m.doux, G.g.nt);
      const c = e.cellule ? e.cellule.join(' ') : null;
      let vue = null;
      $$('td', hote).forEach(td => { const ici = td.dataset.c === c; td.classList.toggle(e.erreur ? 'err' : 'ici', ici); td.classList.remove(e.erreur ? 'ici' : 'err'); if (ici) vue = td; });
      if (vue && hote.scrollWidth > hote.clientWidth) hote.scrollLeft = vue.offsetLeft - hote.clientWidth / 2;
      [...corps.children].forEach((tr, j) => { tr.hidden = j > i; tr.classList.toggle('ici', j === i); });
      const tr = corps.children[i];
      if (tr) suivi.scrollTop = tr.offsetTop - suivi.clientHeight + tr.offsetHeight + 40;
    }, e => colorer(e.texte, G.g.nt));
    const calculer = depart => {
      const mot = M.decouper(champ.value);
      try { if (!mot.length) throw new Error('Écrivez un mot.'); a = M.analyser(G.g, G.T, mot); } catch (e) { msg.textContent = e.message; return; }
      msg.textContent = '';
      corps.innerHTML = a.etapes.map(e => '<tr' + (e.erreur ? ' class="err"' : '') + '>' + ligneTrace(e, a.entree, G.g.nt) + '</tr>').join('');
      lecteur.charger(a.etapes, depart || 0);
    };
    const prendre = v => { champ.value = v; enfoncer(mots, v); calculer(); };
    champ.addEventListener('input', () => { enfoncer(mots, champ.value); calculer(); });
    abonnes.push(() => {
      hote.innerHTML = tableHtml(G.g, G.T);
      const l = G.mots.map(m => [m, m]);
      boutons(mots, l, l.length ? l[0][0] : '', prendre, 'pm mono');
      champ.value = l.length ? l[0][0] : '';
      calculer(5);
    });
    aller.mot = (v, i) => { aller.gram(v); prendre(G.mots[+i || 0]); };
  }

  /* ================= Analyseur récursif ================= */
  {
    const labo = $('#labo-recursif'), champ = $('#mot-recursif'), mots = $('[data-mots]', labo), msg = $('.msg', labo), code = $('[data-code]', labo), pile = $('[data-appels]', labo);
    let r = null;
    const lecteur = new Lecteur(labo, (e, i, m) => {
      ruban($('[data-ruban]', labo), r.entree, e.pos, e.erreur);
      dessinerPile(pile, e.appels.map((s, j) => ({ s: s + '()', k: j + s })), m.doux);
      const cle = e.nt ? e.nt + ' ' + e.ligne : '', appel = e.appel !== undefined ? cle + ' ' + e.appel : null;
      let vue = null;
      $$('.l', code).forEach(l => { const ici = l.dataset.c === cle && !!cle; l.classList.toggle('ici', ici && !e.erreur); l.classList.toggle('err', ici && !!e.erreur); if (ici) vue = l; });
      $$('[data-p]', code).forEach(s => { s.style.outline = s.dataset.p === appel ? '2px solid' : ''; });
      if (vue) code.scrollTop = vue.offsetTop - code.offsetTop - 70;
    }, e => colorer(e.texte, G.g.nt));
    const calculer = d => {
      const mot = M.decouper(champ.value);
      try { if (!mot.length) throw new Error('Écrivez un mot.'); const x = mot.find(m => !G.g.t.includes(m)); if (x) throw new Error('« ' + x + ' » n’est pas un terminal de cette grammaire.'); r = M.executerRecursif(G.g, G.T, mot); } catch (e) { msg.textContent = e.message; return; }
      msg.textContent = '';
      lecteur.charger(r.etapes, d || 0);
    };
    const prendre = v => { champ.value = v; enfoncer(mots, v); calculer(); };
    champ.addEventListener('input', () => { enfoncer(mots, champ.value); calculer(); });
    abonnes.push(() => {
      const L = [];
      for (const p of M.recursif(G.g, G.T)) {
        const l = (t, c) => L.push('<span class="l"' + (c === undefined ? '' : ' data-c="' + esc(p.nt + ' ' + c) + '"') + retrait(t.replace(/<[^>]+>/g, '')) + '>' + t + '</span>');
        l('<b>Procédure ' + esc(p.nt) + '()</b>');
        p.corps.forEach((c, i) => {
          const actes = c.appels.map((x, j) => '<span data-p="' + esc(p.nt + ' ' + i + ' ' + j) + '">' + esc(x) + '</span>').join(' ; ');
          const cond = c.cond && (c.cond.length === 1 ? 'symbole = ' + esc(c.cond[0]) : 'symbole ∈ {' + c.cond.map(esc).join(', ') + '}');
          l('  ' + (c.cond ? (i ? 'Sinon si ' : 'Si ') + cond + ' alors ' : '') + actes, i);
        });
        if (p.sinon === 'erreur') l('  Sinon erreur()', 'sinon');
        if (p.sinon === 'rien') l('  <span class="com">' + (p.corps.length ? 'sinon ε : on ne fait rien' : 'ε : on ne fait rien') + '</span>', 'sinon');
        l('Fin');
      }
      code.innerHTML = L.join('');
      const bons = G.mots.filter(m => M.analyser(G.g, G.T, m.split(' ')).accepte), faux = G.mots.filter(m => !bons.includes(m)).slice(0, 1), l = [...bons, ...faux].map(m => [m, m]);
      boutons(mots, l, l.length ? l[0][0] : '', prendre, 'pm mono');
      champ.value = l.length ? l[0][0] : '';
      calculer(4);
    });
  }
  G.demarrer();

  /* ================= Notation postfixée ================= */
  {
    const labo = $('#labo-postfixe'), mode = $('[data-mode]', labo), champ = $('#expression'), choix = $('[data-choix]', labo), msg = $('.msg', labo), hote = $('[data-arbre]', labo);
    let m0 = 'dds', arbre;
    const lecteur = new Lecteur(labo, (e, i) => {
      arbre.montrer(null, new Set(e.k === undefined ? [] : [e.k]), e.notes);
      $('[data-quoi]', labo).textContent = m0 === 'dds' ? 'Exp.t =' : 'Écrit jusqu’ici :';
      $('[data-sortie]', labo).textContent = e.sortie || ' ';
    }, e => e.html);
    const calculer = () => {
      let p;
      try { p = M.postfixe(champ.value); } catch (e) { msg.textContent = e.message; return; }
      msg.textContent = '';
      const v = '<var>Exp</var>', act = s => '<span class="act">' + esc(s) + '</span>';
      if (m0 === 'dds') {
        arbre = new Arbre(hote, p.arbre, { nt: ['Exp'], note: n => n.t && n.s === 'Exp' ? 't = ' + n.t.join(' ') : '', haut: 66 });
        const notes = new Set();
        lecteur.charger([{ html: 'L’arbre de l’expression. On va calculer l’attribut t de chaque ' + v + ', <b>des feuilles vers la racine</b>.', notes: new Set() }, ...p.ordre.map((n, i) => {
          notes.add(n.k);
          const r = n.regle, der = i === p.ordre.length - 1 ? ' C’est la racine : <b>le résultat est ' + act(n.t.join(' ')) + '</b>.' : '';
          return { k: n.k, notes: new Set(notes), sortie: n.t.join(' '), html: (r.length === 2 ? v + ' → ' + symbole(r[1]) + ' : une valeur ne change pas, t = ' + act(r[1]) + '.' : r[1] === '(' ? v + ' → ( ' + v + ' ) : on recopie t, les parenthèses disparaissent.' : v + ' → ' + v + '1 ' + symbole(r[2]) + ' ' + v + '2 : on colle les deux morceaux puis l’opérateur, t = ' + act(n.t.join(' ')) + '.') + der };
        })], Math.min(4, p.ordre.length));
      } else {
        const actions = [];
        const avec = n => {
          n.e.forEach(avec);
          if (n.imprime) { const a = { s: 'I(' + n.imprime + ')', e: [], k: 'a' + n.k, action: true, v: n.imprime }; n.e = [...n.e, a]; }
        };
        avec(p.arbre);
        const lire = n => { if (n.action) actions.push(n); n.e.forEach(lire); };
        lire(p.arbre);
        arbre = new Arbre(hote, p.arbre, { nt: ['Exp'] });
        let sortie = [];
        lecteur.charger([{ html: 'Les actions Imprimer sont accrochées à l’arbre comme des feuilles, notées I( ). On les exécute <b>de gauche à droite</b>.' }, ...actions.map((a, i) => {
          sortie = [...sortie, a.v];
          return { k: a.k, sortie: sortie.join(' '), html: 'On rencontre l’action ' + act('Imprimer(' + a.v + ')') + '.' + (i === actions.length - 1 ? ' C’est la dernière : <b>on a écrit ' + act(sortie.join(' ')) + '</b>.' : '') };
        })], Math.min(3, actions.length));
      }
    };
    boutons(mode, [['dds', 'Avec la DDS'], ['schema', 'Avec le schéma']], 'dds', v => { m0 = v; enfoncer(mode, v); calculer(); }, 'pm');
    boutons(choix, [['(5+9)*2', '(5+9)*2'], ['5+9*2', '5+9*2'], ['8-3-2', '8-3-2'], ['(1+3)*(7-2)/4', '(1+3)*(7-2)/4']], '(5+9)*2', v => { champ.value = v; enfoncer(choix, v); calculer(); }, 'pm mono');
    champ.value = '(5+9)*2';
    champ.addEventListener('input', () => { enfoncer(choix, champ.value); calculer(); });
    calculer();
  }

  /* Un choix de programmes prêts, plus « Le mien » */
  function programmes(labo, champ, liste, calculer) {
    const choix = $('[data-choix]', labo), zone = $('[data-edition]', labo);
    const choisir = v => { enfoncer(choix, v); zone.hidden = v !== 'mien'; if (v !== 'mien') champ.value = liste[v][1]; calculer(v); };
    boutons(choix, [...Object.entries(liste).map(([k, v]) => [k, v[0]]), ['mien', 'Écrire le mien']], Object.keys(liste)[0], choisir, 'pm');
    champ.addEventListener('input', () => { enfoncer(choix, 'mien'); zone.hidden = false; calculer('mien'); });
    return choisir;
  }

  /* ================= Contrôle de type ================= */
  {
    const labo = $('#types'), champ = $('#programme-types'), msg = $('.msg', labo), source = $('[data-source]', labo);
    const P = {
      cours: ['Exemple du cours', 'Var a : entier;\nVar b : réel;\ndébut\n  b := 2.23;\n  a := b;\nfin'],
      boucle: ['Boucle de l’examen', 'Var a, b : entier;\na = 1;\nb = 3;\nRépéter\n  a = a + 1;\n  b = b * a;\nJusqu\'à (a == 10);'],
      condition: ['Mauvaise condition', 'Var a : entier;\nVar r : réel;\nsi a alors a := 1;\nsi a > 1 alors r := a * 2.5;\nc := a;'],
      tableau: ['Tableau', 'Var T : tableau[10] de entier;\nVar i : entier;\nVar c : caractère;\ni := T[i] mod 2;\ni := T[c];\nc := \'x\';']
    };
    let texte = '';
    const lecteur = new Lecteur(labo, e => {
      const notes = {};
      e.verdicts.forEach(v => { notes[texte.slice(0, v.deb).split('\n').length - 1] = v.v; });
      source.innerHTML = programmeHtml(texte, e.deb === undefined ? -1 : e.deb, e.fin, notes, e.erreur);
      const n = Math.max(e.tab.length, 1);
      $('[data-table] tbody', labo).innerHTML = Array.from({ length: n }, (_, i) => e.tab[i] ? '<tr><td>' + (i + 1) + '</td><td><code>' + esc(e.tab[i].nom) + '</code></td><td><span class="act">' + esc(M.direType(e.tab[i].type)) + '</span></td></tr>' : '<tr><td colspan="3">Vide</td></tr>').join('');
      $('[data-regle]', labo).textContent = e.regle || '';
      $('[data-type]', labo).textContent = e.type ? M.direType(e.type) : '';
    }, e => colorer(e.texte));
    const choisir = programmes(labo, champ, P, v => {
      let r;
      try { r = M.typer(M.parser(champ.value)); } catch (e) { msg.textContent = e.message; return; }
      msg.textContent = ''; texte = champ.value;
      lecteur.charger(r.etapes, v === 'cours' ? r.etapes.length - 2 : 0);
    });
    choisir('cours');
  }

  /* ================= Machine à pile ================= */
  const EXAMEN = "a = 1 ;\nb = 3 ;\nRépéter\n  a = a + 1 ;\n  b = b * a ;\nJusqu'à (a == 10) ;";
  const PROG = {
    examen: ['Examen : répéter', EXAMEN, ''],
    jour: ['Cours : jour', 'jour := (1461*a)/4 + (153*m+2)/5 + j;', 'a=2 m=3.5 j=7'],
    si: ['TD : si sinon', 'si b > 10 alors\n  si a > b alors a := b;\n  sinon b := 0;\nsinon a := 0;', 'a=20 b=12'],
    tantque: ['Tant que', 's := 0;\ni := 1;\ntant que i < 4 faire début\n  s := s + i;\n  i := i + 1;\nfin', ''],
    selon: ['Selon', 'selon v faire\n  cas 1 : x := 10;\n  cas 2 : x := 20;\n  autre : x := 0;\nfin selon', 'v=2'],
    simple: ['Si', 'si a > b alors a := 10;', 'a=5 b=3']
  };
  {
    const labo = $('#executer'), champ = $('#programme-machine'), mem = $('#memoire-depart'), msg = $('.msg', labo), mode = $('[data-mode]', labo), source = $('[data-source]', labo), codeH = $('[data-code]', labo), pile = $('[data-pile]', labo), donnees = $('.memoire tbody', labo);
    let quoi = 'executer', texte = '', code = [], depart = {};
    const pourquoi = (c, i) => {
      const o = c.op, a = c.arg;
      if (o === 'Valeurg') return 'À gauche du :=, on veut savoir <b>où</b> ranger. On émet l’adresse : ' + vert(c) + '.';
      if (o === 'Valeurd') return (c.role ? 'On évalue la variable du « selon »' : esc(a) + ' est dans une expression, on veut son <b>contenu</b>') + ' : ' + vert(c) + '.';
      if (o === 'Empiler') return 'Une constante s’empile : ' + vert(c) + '.';
      if (o === ':=') return 'L’expression est traduite. On émet ' + vert(c) + ', qui rangera le résultat.';
      if (/^[-+*/]$|div|mod/.test(o)) return 'Les deux opérandes sont traduits, on émet l’opérateur : ' + vert(c) + '.';
      if (/^Comparer/.test(o)) return 'Les deux côtés sont traduits, on émet la comparaison : ' + vert(c) + '.';
      if (/^(et|ou|non)$/.test(o)) return 'Opérateur booléen, après ses opérandes : ' + vert(c) + '.';
      if (o === 'Etiq') return 'On pose un repère : ' + vert(c) + '.' + (/^Debut|^Test/.test(a) ? ' La boucle reviendra ici.' : /^Sinon/.test(a) ? ' Ici commence la branche sinon.' : /^L/.test(a) ? ' Ici commence le cas suivant.' : ' On sort ici.');
      if (o === 'Aller-si-faux') return 'La condition est sur la pile. Si elle est fausse, ' + (/^Debut/.test(a) ? 'on recommence' : /^Sinon/.test(a) ? 'on va à la branche sinon' : /^L/.test(a) ? 'on essaie le cas suivant' : 'on sort') + ' : ' + vert(c) + '.';
      if (o === 'Aller à') return (/^Test/.test(a) ? 'On remonte tester la condition' : 'La branche est finie, on saute la suite') + ' : ' + vert(c) + '.';
      if (o === 'Copier') return 'La comparaison va consommer la valeur, on en garde une copie : ' + vert(c) + '.';
      if (o === 'Dépiler') return 'La valeur du « selon » ne sert plus : ' + vert(c) + '.';
      return 'Le programme est fini : ' + vert(c) + '.';
    };
    const vert = c => '<span class="act">' + esc(M.dire(c)) + '</span>';
    const montrerCode = (n, ici, faute) => {
      $$('.l', codeH).forEach((l, i) => { l.style.visibility = i < n ? '' : 'hidden'; l.classList.toggle('ici', i === ici && !faute); l.classList.toggle('err', i === ici && !!faute); });
      const l = codeH.children[ici];
      if (l) codeH.scrollTop = l.offsetTop - codeH.offsetTop - codeH.clientHeight / 2; else if (ici < 0) codeH.scrollTop = 0;
    };
    const lecteur = new Lecteur(labo, (e, i, m) => {
      const c = quoi === 'traduire' ? code[e.n] : code[e.ins];
      source.innerHTML = programmeHtml(texte, c && c.op !== 'Halte' ? c.deb : -1, c ? c.fin : 0);
      if (quoi === 'traduire') { montrerCode(e.n + 1, e.n); dessinerPile(pile, [], false); donnees.innerHTML = '<tr><td class="petit">Rien ne s’exécute encore</td></tr>'; return; }
      montrerCode(code.length, e.ins, e.erreur);
      dessinerPile(pile, e.pile.map(x => ({ s: x.t, k: x.k })), m.doux);
      const avant = lecteur.etapes[i - 1], noms = [...new Set([...Object.keys(depart), ...Object.keys(e.mem), ...variables])];
      donnees.innerHTML = noms.map(n => '<tr><th>' + esc(n) + '</th><td class="' + (avant && avant.mem[n] !== e.mem[n] ? 'neuf' : '') + '">' + (e.mem[n] === undefined ? '?' : esc(M.fmt(e.mem[n]))) + '</td></tr>').join('') || '<tr><td>Aucune variable</td></tr>';
    }, e => e.html || colorer(e.texte));
    let variables = [];
    const calculer = v => {
      if (PROG[v] && calculer.dernier !== v) mem.value = PROG[v][2];
      calculer.dernier = v;
      let prog;
      try { prog = M.parser(champ.value); code = M.traduire(prog); } catch (e) { msg.textContent = e.message; return; }
      msg.textContent = ''; texte = champ.value;
      depart = {};
      for (const m of mem.value.matchAll(/([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)\s*=\s*(-?\d+(?:[.,]\d+)?)/g)) depart[m[1]] = parseFloat(m[2].replace(',', '.'));
      variables = [...new Set(code.filter(c => c.op === 'Valeurg' || c.op === 'Valeurd').map(c => c.arg))];
      const l = String(code.length).length;
      codeH.innerHTML = code.map((c, i) => '<span class="l"><span class="petit" style="font-size:inherit">' + String(i + 1).padStart(l) + '</span>  <span class="act">' + esc(M.dire(c)) + '</span></span>').join('');
      if (quoi === 'traduire') lecteur.charger(code.map((c, n) => ({ n, html: pourquoi(c, n) })), 0);
      else lecteur.charger(M.executer(code, depart, 1500).etapes, v === 'examen' && !calculer.vu ? 11 : 0);
      calculer.vu = true;
    };
    const choisir = programmes(labo, champ, PROG, calculer);
    boutons(mode, [['traduire', '1. Traduire'], ['executer', '2. Exécuter']], 'executer', v => { quoi = v; enfoncer(mode, v); calculer(calculer.dernier); }, '');
    mem.addEventListener('input', () => calculer(calculer.dernier));
    aller.map = v => { quoi = 'executer'; enfoncer(mode, quoi); calculer.dernier = null; choisir(v); };
    aller.map('examen');
  }

  /* ================= Patrons de traduction ================= */
  $('#liste-patrons').innerHTML = [
    ['Affectation', 'id := E ;', ['Valeurg id', '_E', ':='], 'simple'],
    ['Si', 'si B alors I1', ['_B', 'Aller-si-faux Sortie', '_I1', 'Etiq Sortie'], 'simple'],
    ['Si, avec sinon', 'si B alors I1 sinon I2', ['_B', 'Aller-si-faux Sinon', '_I1', 'Aller à Sortie', 'Etiq Sinon', '_I2', 'Etiq Sortie'], 'si'],
    ['Tant que', 'tant que B faire I1', ['Etiq Test', '_B', 'Aller-si-faux Sortie', '_I1', 'Aller à Test', 'Etiq Sortie'], 'tantque'],
    ['Répéter', 'Répéter L_I Jusqu’à B ;', ['Etiq Debut', '_L_I', '_B', 'Aller-si-faux Debut'], 'examen'],
    ['Selon', 'Selon V faire cas V1 : I1 … autre : In Fin Selon', ['Valeurd V', 'Copier', 'Empiler V1', 'Comparer-si-égal', 'Aller-si-faux L1', 'Dépiler', '_I1', 'Aller à Suite', 'Etiq L1', '=… pareil pour chaque cas, puis :', 'Dépiler', '_In', 'Etiq Suite'], 'selon']
  ].map(([t, forme, l, lien]) => '<div><h4>' + t + '</h4><p><code>' + forme + '</code></p><pre class="listing">' + l.map(x => x[0] === '_' ? '<span class="l code">code de ' + x.slice(1) + '</span>' : x[0] === '=' ? '<span class="l petit" style="white-space:normal">' + x.slice(1) + '</span>' : '<span class="l">' + x + '</span>').join('') + '</pre><p><a href="#executer" data-va="map:' + lien + '">Le faire tourner</a></p></div>').join('');

  /* ================= Réponses de l'examen, calculées par le même moteur ================= */
  {
    const ex = M.GRAMMAIRES.examen, brute = M.lireGrammaire(ex.texte, ex.ordre), g = M.preparer(brute).g, E = M.ensembles(g), T = M.table(g, E);
    const u = M.lexer(M.AUTOMATES.examen, M.AUTOMATES.examen.exemple).unites.slice(0, -1);
    $('[data-lexemes]').innerHTML = '<tbody><tr><th scope="row">Lexème</th>' + u.map(x => '<td><code>' + esc(x.lexeme) + '</code></td>').join('') + '</tr><tr><th scope="row">Unité</th>' + u.map(x => '<td>' + symbole(x.unite) + '</td>').join('') + '</tr></tbody>';
    const a = M.arbres(brute, M.decouper(DERIV.examen[2]), 1)[0], f = M.derivation(a);
    $('[data-ex-derivation]').innerHTML = f.map((x, i) => '<span class="l">' + (i ? '⇒ ' : '&nbsp; ') + x.symboles.map(s => symbole(s, brute.nt)).join(' ') + '</span>').join('');
    new Arbre($('[data-ex-arbre]'), a, { nt: brute.nt });
    const ens = s => '{' + [...s].map(x => symbole(x)).join(', ') + '}';
    $('[data-ex-ensembles] tbody').innerHTML = g.nt.map(n => '<tr><th scope="row">' + symbole(n, g.nt) + '</th><td>' + ens(E.P[n]) + '</td><td>' + ens(E.S[n]) + '</td></tr>').join('');
    $('[data-ex-table]').innerHTML = tableHtml(g, T);
    $$('[data-ex-trace]').forEach(h => { h.innerHTML = traceHtml(g, T, h.dataset.exTrace.split(' ')); });
    $('[data-ex-auto]').innerHTML = automateSvg(M.AUTOMATES.examen);
    $('[data-ex-code]').innerHTML = M.codeC('examen').map(l => '<span class="l">' + esc(l.t) + '</span>').join('');
    const code = M.traduire(M.parser(EXAMEN)), notes = { 0: 'a = 1', 3: 'b = 3', 6: 'Répéter', 7: 'a = a + 1', 12: 'b = b * a', 17: 'a == 10', 20: 'Jusqu’à', 21: 'fin' };
    $('[data-ex-map]').innerHTML = '<table style="max-width:560px"><thead><tr><th>Source</th><th>Code</th></tr></thead><tbody>' + Object.keys(notes).map(Number).map((d, i, l) => '<tr><td><code>' + notes[d] + '</code></td><td><pre class="act">' + code.slice(d, l[i + 1]).map(c => esc(M.dire(c).replace('Debut1', 'Debut'))).join('\n') + '</pre></td></tr>').join('') + '</tbody></table>';
  }

  /* ================= Cartes à apprendre ================= */
  {
    const THEMES = { intro: 'Introduction', lex: 'Lexical', syn: 'Syntaxique', sem: 'Traduction et types', map: 'Machine à pile' };
    const g = (t, nt) => '<pre class="gram" style="background:none;border:0;padding:0;margin:0">' + colorerGrammaire(t, nt) + '</pre>', c = l => '<pre class="act">' + l.map(esc).join('\n') + '</pre>';
    const C = [
      ['intro', 'Qu’est-ce qu’un compilateur ?', 'Un programme qui lit un programme en langage source, le traduit en un programme équivalent en langage cible, et signale les erreurs.'],
      ['intro', 'Les six phases, dans l’ordre ?', 'Analyse lexicale, syntaxique, sémantique, code intermédiaire, optimisation, code machine.'],
      ['intro', 'Quelle est la différence entre analyse et synthèse ?', 'L’analyse découpe le source et construit une représentation intermédiaire. La synthèse construit le programme cible à partir d’elle.'],
      ['intro', 'On change de machine. Que faut-il réécrire ?', 'Seulement la partie terminale. La partie frontale ne dépend que du langage source.'],
      ['intro', 'Que contient la table des symboles ?', 'Les mots-clés et les identificateurs, avec leurs attributs : lexème, type, adresse.'],
      ['intro', 'Sémantique statique ou dynamique ?', 'Statique : vérifiée à la compilation (types, portée, unicité, variable non déclarée). Dynamique : à l’exécution (division par zéro, boucle infinie, accès mémoire interdit).'],
      ['intro', 'Que veut dire G = (V, T, S, R) ?', 'V : non-terminaux. T : terminaux. S : axiome. R : règles de la forme A → u.'],
      ['intro', 'Quand une grammaire est-elle vraiment ambiguë ?', 'Quand un même mot a deux arbres syntaxiques différents.'],
      ['intro', 'À quoi servent Lex et Yacc ?', 'Lex fabrique un analyseur lexical à partir des modèles d’unités. Yacc fabrique un analyseur syntaxique à partir de la grammaire.'],
      ['intro', 'Les deux qualités d’un compilateur ?', 'Donner le maximum d’erreurs en une seule compilation, et être rapide.'],
      ['lex', 'Lexème, modèle, unité lexicale ?', 'Lexème : le texte exact (compte). Modèle : la règle qui le décrit (lettre (lettre + chiffre)*). Unité : le nom de la famille (id).'],
      ['lex', 'Que veut dire l’étoile sur un état final ?', 'On a lu un caractère de trop. On recule d’une position : Reculer(1), ou ungetc.'],
      ['lex', 'UnilexId() et RangerId() ?', 'UnilexId() rend l’unité : le mot-clé, ou id. RangerId() rend l’attribut : 0 pour un mot-clé, sinon le numéro de ligne dans la table. Elle ajoute le nom s’il est nouveau.'],
      ['lex', 'Expressions régulières de id et de nb ?', 'id : lettre (lettre + chiffre)*. nb : chiffre⁺ + chiffre⁺ . chiffre⁺'],
      ['lex', 'PPQ, PPE, EGA, DIF, PGQ, PGE ?', '&lt; , &lt;= , = , &lt;&gt; , &gt; , &gt;= . Ce sont les attributs de l’unité oprel.'],
      ['lex', 'Comment calcule-t-on la valeur d’un nombre en le lisant ?', '<code>ValLex = ValLex * 10 + T - \'0\'</code>. Pour 345 : 3, puis 34, puis 345.'],
      ['lex', 'On ajoute un mot-clé au langage. Que change-t-on ?', 'On l’ajoute dans la table des symboles. L’automate ne change pas.'],
      ['lex', 'Comment passer de l’automate au code ?', 'while (1) et switch (etat). Un état devient un case, une flèche un if, une boucle un ajouter, une étoile un Reculer(1), un état final un return.'],
      ['syn', 'Éliminer la récursivité à gauche de A → A α | β', g("A → β A'\nA' → α A' | ε")],
      ['syn', 'Factoriser A → α β1 | α β2', g("A → α A'\nA' → β1 | β2")],
      ['syn', 'Premier(A), en une phrase ?', 'Les terminaux par lesquels peut commencer un A, plus ε si A peut disparaître.'],
      ['syn', 'Les trois règles de Suivant ?', '1. $ dans Suivant(axiome). 2. Si A → α B β : Premier(β) sans ε va dans Suivant(B). 3. Si A → α B, ou si β peut donner ε : Suivant(A) va dans Suivant(B).'],
      ['syn', 'ε peut-il être dans un Suivant ?', 'Non, jamais. En revanche $ peut y être.'],
      ['syn', 'Où écrit-on la règle A → α dans la table ?', 'Dans M[A, a] pour chaque a de Premier(α). Si α peut donner ε, aussi dans M[A, b] pour chaque b de Suivant(A).'],
      ['syn', 'Où écrit-on Sync ?', 'Dans les cases encore vides de la ligne A, sous les symboles de Suivant(A).'],
      ['syn', 'Que veut dire LL(1) ?', 'Lecture de gauche à droite, dérivation gauche, un seul symbole d’avance. Aucune case de la table ne contient deux règles.'],
      ['syn', 'Que contient la pile au début ? À la fin ?', 'Au début : $ puis l’axiome au sommet. À la fin, si tout va bien : $ seul, avec $ en entrée.'],
      ['syn', 'Le sommet est un non-terminal A et la case contient A → X Y Z', 'On dépile A, puis on empile Z, Y, X. X se retrouve au sommet.'],
      ['syn', 'Le sommet est le terminal t, mais on lit autre chose', 'Erreur « t manquant » : on dépile t et on continue.'],
      ['syn', 'La case M[A, a] est vide', 'Erreur « a mal inséré » : on saute a dans l’entrée, la pile ne bouge pas.'],
      ['syn', 'La case M[A, a] contient Sync', 'Au milieu : on dépile A, « A mal formé ». Au tout début : on saute jusqu’à un symbole de Premier(A).'],
      ['syn', 'Que fait accepter(t) ?', 'Si le symbole courant est t, elle demande l’unité suivante. Sinon, erreur.'],
      ['syn', 'Analyse descendante ou ascendante ?', 'Descendante : de la racine (axiome) vers les feuilles. Ascendante : des feuilles vers la racine.'],
      ['sem', 'DDS ou schéma de traduction ?', 'DDS : chaque règle calcule des attributs, et le résultat est l’attribut de la racine. Schéma : des actions { } placées dans la partie droite, exécutées de gauche à droite.'],
      ['sem', 'Forme postfixée de (5+9)*2, puis de 5+9*2 ?', '<span class="act">5 9 + 2 *</span>, puis <span class="act">5 9 2 * +</span>'],
      ['sem', 'Producteur et consommateur ?', 'L’analyseur lexical produit une unité avec ses attributs. Le traducteur la consomme et demande la suivante.'],
      ['sem', 'Les types de base ?', 'Entier, réel, caractère, booléen, et erreur_de_type. Une instruction correcte a le type vide.'],
      ['sem', 'Quel est le type de array[1..10] of integer ?', 'tableau(1..10, integer)'],
      ['sem', 'Règle sémantique de I → id := E ;', '<code class="act">I.type := si compatible(chercher_type(id.entrée), E.type) alors vide sinon erreur_de_type</code>'],
      ['sem', 'Règle sémantique de I → si B alors I1', '<code class="act">I.type := si B.type = booléen alors I1.type sinon erreur_de_type</code>'],
      ['sem', 'Règle sémantique de E → E1 opa E2', 'Deux entiers donnent entier. Entier et réel, ou deux réels, donnent réel. Le reste donne erreur_de_type.'],
      ['sem', 'Peut-on ranger un entier dans un réel ? Un réel dans un entier ?', 'Entier dans réel : oui, il est converti. Réel dans entier : non, erreur_de_type.'],
      ['map', 'Valeur-g ou valeur-d ?', 'Valeur-g : l’adresse, à gauche du :=. Valeur-d : le contenu, à droite.'],
      ['map', 'Que fait l’instruction := ?', 'Elle range la valeur du sommet à l’adresse qui est juste en dessous, puis dépile les deux.'],
      ['map', 'Que fait Comparer-si-sup ?', 'Elle dépile deux valeurs et empile 1 si le sous-sommet est supérieur au sommet, sinon 0.'],
      ['map', 'Traduire a := a + 1', c(['Valeurg a', 'Valeurd a', 'Empiler 1', '+', ':='])],
      ['map', 'Patron de « si B alors I1 sinon I2 »', c(['code de B', 'Aller-si-faux Sinon', 'code de I1', 'Aller à Sortie', 'Etiq Sinon', 'code de I2', 'Etiq Sortie'])],
      ['map', 'Patron de « tant que B faire I1 »', c(['Etiq Test', 'code de B', 'Aller-si-faux Sortie', 'code de I1', 'Aller à Test', 'Etiq Sortie'])],
      ['map', 'Patron de « Répéter L_I Jusqu’à B »', c(['Etiq Debut', 'code de L_I', 'code de B', 'Aller-si-faux Debut'])],
      ['map', 'Pourquoi Copier et Dépiler dans « selon » ?', 'La comparaison consomme la valeur : Copier en garde une pour les cas suivants. Dépiler l’enlève quand le bon cas est trouvé, ou avant « autre ».'],
      ['map', 'créer_Etiq() et Emettre() ?', 'créer_Etiq() rend un numéro nouveau à chaque appel, pour ne jamais avoir deux étiquettes pareilles. Emettre() écrit une instruction dans le code produit.']
    ];
    const labo = $('#labo-cartes'), choix = $('[data-choix]', labo), carte = $('.carte', labo), cmd = $('.cmd', labo);
    const su = memoire.lire('cartes', {}) || {}; // question → 1 (sue) ou 0 (à revoir)
    let theme = 'tout', courante = null, ouverte = false;
    const paquet = () => C.filter(x => theme === 'tout' || x[0] === theme);
    const suivante = () => {
      const l = paquet(), neuves = l.filter(x => su[x[1]] === undefined && x !== courante), rev = l.filter(x => su[x[1]] === 0 && x !== courante);
      // une carte à revoir revient environ une fois sur trois
      courante = (neuves.length && (!rev.length || Math.random() < .67) ? neuves[0] : rev.length ? rev[Math.floor(Math.random() * rev.length)] : l.find(x => su[x[1]] !== 1)) || null;
      ouverte = false; montrer();
    };
    const montrer = () => {
      const l = paquet(), n = l.filter(x => su[x[1]] === 1).length, r = l.filter(x => su[x[1]] === 0).length;
      $('.su', labo).style.width = 100 * n / l.length + '%';
      $('.rev', labo).style.width = 100 * r / l.length + '%';
      $('[data-compte]', labo).textContent = n + ' sue' + (n > 1 ? 's' : '') + ', ' + r + ' à revoir, ' + (l.length - n - r) + ' pas encore vue' + (l.length - n - r > 1 ? 's' : '') + '.';
      if (!courante) { carte.innerHTML = '<p class="q">Tout est su dans ce paquet.</p><p style="margin:0">Changez de paquet, ou recommencez demain : c’est ce qui fixe la mémoire.</p>'; cmd.innerHTML = '<button type="button" data-f="zero">Recommencer ce paquet</button>'; return; }
      carte.innerHTML = '<p class="petit" style="margin:0">' + THEMES[courante[0]] + '</p><p class="q">' + typo(courante[1]) + '</p>' + (ouverte ? '<div class="r">' + typo(courante[2]) + '</div>' : '');
      cmd.innerHTML = ouverte ? '<button type="button" class="fort" data-f="su">Je savais</button><button type="button" data-f="rev">À revoir</button>' : '<button type="button" class="fort" data-f="voir">Voir la réponse</button><button type="button" data-f="passer">Passer</button>';
    };
    cmd.addEventListener('click', e => {
      const f = e.target.dataset.f;
      if (!f) return;
      if (f === 'voir') { ouverte = true; montrer(); }
      else if (f === 'zero') { paquet().forEach(x => delete su[x[1]]); memoire.ecrire('cartes', su); suivante(); }
      else { if (f !== 'passer') { su[courante[1]] = f === 'su' ? 1 : 0; memoire.ecrire('cartes', su); } suivante(); }
      const b = $('button', cmd); if (b) b.focus({ preventScroll: true });
    });
    boutons(choix, [['tout', 'Tout (' + C.length + ')'], ...Object.entries(THEMES)], 'tout', v => { theme = v; enfoncer(choix, v); courante = null; suivante(); }, 'pm');
    suivante();
  }

  /* ================= La page ================= */
  $('#polices').media = 'all'; // les polices arrivent après : sans connexion, la page s'affiche quand même tout de suite
  $$('pre.gram').forEach(p => { if (!p.children.length && p.textContent) { if (p.textContent.includes('{')) p.classList.add('raide'); p.innerHTML = colorerGrammaire(p.textContent, (p.dataset.nt || '').split(' ').filter(Boolean)); } });
  $$('pre[data-c]').forEach(p => { p.innerHTML = lignesC(p.textContent); });
  $$('.listing .l:not([style])').forEach(l => { const r = l.textContent.search(/\S/); if (r > 0) l.style.setProperty('--r', r); });
  /* liens qui règlent une machine avant d'y aller */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-va]');
    if (a) { const [quoi, ...v] = a.dataset.va.split(':'); aller[quoi](...v); }
  });
  /* une question dévoilée par un lien direct */
  const ouvrir = () => { const q = location.hash === '#code-c' && $('#code-c details'); if (q) q.open = true; };
  addEventListener('hashchange', ouvrir); ouvrir();
  /* animations oui ou non */
  {
    const b = $('#mouvement'), poser = v => { document.body.classList.toggle('fixe', !v); b.setAttribute('aria-pressed', v); b.textContent = 'Animations : ' + (v ? 'oui' : 'non'); };
    poser(memoire.lire('mouvement', true));
    b.addEventListener('click', () => { const v = !mouvement(); poser(v); memoire.ecrire('mouvement', v); });
  }
  /* sommaire : la partie visible */
  {
    const liens = new Map($$('nav.sections a').map(a => [a.hash.slice(1), a]));
    const oeil = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { liens.forEach(a => a.removeAttribute('aria-current')); const a = liens.get(x.target.id); if (a) { a.setAttribute('aria-current', 'true'); const n = a.parentElement; if (n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - n.offsetLeft - 60; } } }), { rootMargin: '-20% 0px -75% 0px' });
    $$('section.page').forEach(s => oeil.observe(s));
  }
  /* vidéos : sous-titres et texte complet */
  $$('figure.video').forEach(f => {
    const v = $('video', f), t = (window.SOUS_TITRES || {})[f.dataset.video];
    if (!v || !t) return;
    const piste = v.addTextTrack('captions', 'Français', 'fr');
    t.forEach(([a, b, x]) => piste.addCue(new VTTCue(a, b, x)));
    piste.mode = 'showing';
    const d = document.createElement('details');
    d.innerHTML = '<summary>Lire le texte de la vidéo</summary><p></p>';
    $('p', d).textContent = t.map(x => x[2]).join(' ');
    $('figcaption', f).append(d);
    v.addEventListener('play', () => { if (enLecture) enLecture.pause(); $$('video').forEach(w => { if (w !== v) w.pause(); }); });
  });
}
