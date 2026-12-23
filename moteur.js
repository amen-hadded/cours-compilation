/* Moteur du cours : tous les calculs, aucun affichage.
   Dans les textes, un symbole de grammaire est entouré de `accents graves` : la page le colorie. */
(function (racine) {
  'use strict';
  const EPS = 'ε', FIN = '$';
  const memes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const ens = (s) => '{' + [...s].map(x => '`' + x + '`').join(', ') + '}';
  const suite = (d) => d.length ? d.map(x => '`' + x + '`').join(' ') : '`ε`';
  const ecrire = (r) => '`' + r.g + '` → ' + suite(r.d);

  /* ================= Grammaires ================= */
  const NOM = /^[\wÀ-ÖØ-öø-ÿ']+$/;
  function decouper(t, nt) {
    const out = [];
    for (const bloc of t.replace(/[’′`]/g, "'").trim().split(/\s+/).filter(Boolean)) {
      if ((nt && nt.has(bloc)) || NOM.test(bloc)) out.push(bloc);
      else out.push(...(bloc.match(/[A-Za-zÀ-ÖØ-öø-ÿ_][\wÀ-ÖØ-öø-ÿ]*'*|\d+|:=|<=|>=|<>|==|\S/g) || []));
    }
    return out;
  }

  function grammaire(regles, axiome, ordre) {
    const nt = [], t = [];
    for (const r of regles) if (!nt.includes(r.g)) nt.push(r.g);
    for (const r of regles) for (const s of r.d) if (!nt.includes(s) && !t.includes(s)) t.push(s);
    if (ordre) t.sort((a, b) => (ordre.indexOf(a) + 1 || 99) - (ordre.indexOf(b) + 1 || 99));
    const g = { regles, axiome, nt, t, ordre, estNT: s => nt.includes(s), de: a => regles.filter(r => r.g === a) };
    g.nul = new Set();
    for (let plus = true; plus;) {
      plus = false;
      for (const r of regles) if (!g.nul.has(r.g) && r.d.every(s => g.nul.has(s))) { g.nul.add(r.g); plus = true; }
    }
    return g;
  }

  function lireGrammaire(texte, ordre) {
    const brut = [];
    for (let l of texte.replace(/[’′`]/g, "'").split('\n')) {
      l = l.trim();
      if (!l) continue;
      const m = l.match(/^(\S+?)\s*(?:→|->|::=)\s*(.*)$/);
      if (m) brut.push({ g: m[1], d: m[2] });
      else if (l[0] === '|' && brut.length) brut[brut.length - 1].d += ' ' + l;
      else throw new Error('Ligne non comprise : « ' + l + ' ». Exemple correct : E -> E + T | T');
    }
    if (!brut.length) throw new Error('Écrivez au moins une règle, par exemple : S -> a S | b');
    const noms = new Set(brut.map(b => b.g)), regles = [];
    for (const b of brut) for (const alt of b.d.split('|')) {
      const d = decouper(alt, noms).filter(x => !/^(ε|eps|epsilon)$/i.test(x));
      if (!regles.some(r => r.g === b.g && memes(r.d, d))) regles.push({ g: b.g, d });
    }
    return grammaire(regles, brut[0].g, ordre);
  }

  const nommeur = (nt) => { const pris = new Set(nt); return a => { let n = a + "'"; while (pris.has(n)) n += "'"; pris.add(n); return n; }; };

  /* A → A α | β   devient   A → β A' ; A' → α A' | ε */
  function eliminerRecursivite(g) {
    const etapes = [], regles = [], neuf = nommeur(g.nt);
    for (const a of g.nt) {
      const alts = g.de(a).map(r => r.d), rec = alts.filter(d => d[0] === a), reste = alts.filter(d => d[0] !== a);
      if (!rec.length) { alts.forEach(d => regles.push({ g: a, d })); continue; }
      if (!reste.length) throw new Error('« ' + a + " » n'a que des règles récursives : il ne peut produire aucun mot.");
      const p = neuf(a), alpha = rec.map(d => d.slice(1)).filter(d => d.length);
      const nouvelles = [...reste.map(d => ({ g: a, d: [...d, p] })), ...alpha.map(d => ({ g: p, d: [...d, p] })), { g: p, d: [] }];
      regles.push(...nouvelles);
      etapes.push({ type: 'recursivite', nt: a, neuf: p, alpha, beta: reste, avant: alts.map(d => ({ g: a, d })), apres: nouvelles });
    }
    return { g: grammaire(regles, g.axiome, g.ordre), etapes };
  }

  /* A → α β1 | α β2   devient   A → α A' ; A' → β1 | β2 */
  function factoriser(g) {
    const etapes = [], neuf = nommeur(g.nt);
    let regles = g.regles.slice();
    for (let tour = 0; tour < 60; tour++) {
      const gg = grammaire(regles, g.axiome, g.ordre);
      let fait = false;
      for (const a of gg.nt) {
        const alts = gg.de(a).map(r => r.d), tetes = [...new Set(alts.filter(d => d.length).map(d => d[0]))];
        const tete = tetes.find(s => alts.filter(d => d[0] === s).length > 1);
        if (!tete) continue;
        const groupe = alts.filter(d => d[0] === tete);
        let k = 1;
        while (groupe.every(d => d.length > k && d[k] === groupe[0][k])) k++;
        const alpha = groupe[0].slice(0, k), p = neuf(a);
        const restes = groupe.map(d => d.slice(k)).sort((x, y) => (x.length ? 0 : 1) - (y.length ? 0 : 1));
        const nouvA = [];
        for (const d of alts) {
          if (d[0] !== tete) nouvA.push({ g: a, d });
          else if (d === groupe[0]) nouvA.push({ g: a, d: [...alpha, p] });
        }
        const nouvP = restes.map(d => ({ g: p, d }));
        const i = regles.findIndex(r => r.g === a);
        regles = regles.filter(r => r.g !== a);
        regles.splice(i, 0, ...nouvA, ...nouvP);
        etapes.push({ type: 'factorisation', nt: a, neuf: p, alpha, restes, avant: alts.map(d => ({ g: a, d })), apres: [...nouvA, ...nouvP] });
        fait = true;
        break;
      }
      if (!fait) break;
    }
    return { g: grammaire(regles, g.axiome, g.ordre), etapes };
  }

  function preparer(g) {
    const r = eliminerRecursivite(g), f = factoriser(r.g);
    return { g: f.g, etapes: [...r.etapes, ...f.etapes] };
  }

  /* Un non-terminal qui se retrouve lui-même tout à gauche en passant par d'autres règles */
  function recursiviteGauche(g) {
    const lien = {};
    for (const a of g.nt) {
      lien[a] = new Set();
      for (const r of g.de(a)) for (const s of r.d) { if (!g.estNT(s)) break; lien[a].add(s); if (!g.nul.has(s)) break; }
    }
    return g.nt.filter(a => {
      const vu = new Set(), pile = [...lien[a]];
      while (pile.length) { const s = pile.pop(); if (s === a) return true; if (!vu.has(s)) { vu.add(s); pile.push(...lien[s]); } }
      return false;
    });
  }

  /* ================= Premier et Suivant ================= */
  function premierDe(g, P, d) {
    const out = new Set();
    for (const s of d) {
      if (!g.estNT(s)) { out.add(s); return out; }
      for (const x of P[s]) if (x !== EPS) out.add(x);
      if (!g.nul.has(s)) return out;
    }
    out.add(EPS);
    return out;
  }

  function ensembles(g) {
    const P = {}, S = {}, etapes = [];
    for (const a of g.nt) { P[a] = new Set(); S[a] = new Set(); }
    const photo = (e) => {
      const c = o => Object.fromEntries(g.nt.map(a => [a, [...o[a]]]));
      etapes.push({ ...e, P: c(P), S: c(S) });
    };
    const ordre = [], vu = {};
    const visiter = (a) => {
      if (vu[a]) return;
      vu[a] = 1;
      for (const r of g.de(a)) for (const s of r.d) { if (!g.estNT(s)) break; visiter(s); if (!g.nul.has(s)) break; }
      ordre.push(a);
    };
    g.nt.forEach(visiter);
    for (let plus = true; plus;) {
      plus = false;
      for (const a of ordre) for (const r of g.de(a)) {
        const f = premierDe(g, P, r.d), ajout = [...f].filter(x => !P[a].has(x));
        if (!ajout.length) continue;
        ajout.forEach(x => P[a].add(x));
        plus = true;
        photo({ quoi: 'premier', nt: a, regle: r, ajout, texte: direPremier(g, P, r) });
      }
    }
    S[g.axiome].add(FIN);
    photo({ quoi: 'suivant', nt: g.axiome, ajout: [FIN], phase: 1, texte: '`' + g.axiome + "` est l'axiome : après lui il n'y a que la fin du mot. On ajoute `$` à Suivant(`" + g.axiome + '`).' });
    for (const r of g.regles) r.d.forEach((b, i) => {
      if (!g.estNT(b)) return;
      const beta = r.d.slice(i + 1);
      if (!beta.length) return;
      const f = premierDe(g, P, beta), ajout = [...f].filter(x => x !== EPS && !S[b].has(x));
      if (!ajout.length) return;
      ajout.forEach(x => S[b].add(x));
      photo({
        quoi: 'suivant', nt: b, regle: r, position: i, ajout, phase: 2,
        texte: 'Dans ' + ecrire(r) + ', juste après `' + b + '` il y a ' + (g.estNT(beta[0]) ? 'Premier(' + suite(beta) + ')' + (f.has(EPS) ? ', sans ε' : '') : 'le terminal `' + beta[0] + '`') + ' : on ajoute ' + ajout.map(x => '`' + x + '`').join(', ') + ' à Suivant(`' + b + '`).'
      });
    });
    for (let plus = true; plus;) {
      plus = false;
      for (const r of g.regles) for (let i = r.d.length - 1; i >= 0; i--) {
        const b = r.d[i], beta = r.d.slice(i + 1);
        if (g.estNT(b) && b !== r.g) {
          const ajout = [...S[r.g]].filter(x => !S[b].has(x));
          if (ajout.length) {
            ajout.forEach(x => S[b].add(x));
            plus = true;
            photo({
              quoi: 'suivant', nt: b, regle: r, position: i, ajout, phase: 3,
              texte: 'Dans ' + ecrire(r) + ', `' + b + '` ' + (beta.length ? 'est suivi de ' + suite(beta) + ', qui peut donner ε' : 'est à la fin') + ' : ce qui suit `' + r.g + '` peut suivre `' + b + '`. On copie Suivant(`' + r.g + '`) dans Suivant(`' + b + '`).'
            });
          }
        }
        if (!g.nul.has(b)) break;
      }
    }
    return { P, S, etapes };
  }

  function direPremier(g, P, r) {
    const d = r.d;
    if (!d.length) return ecrire(r) + ' : `' + r.g + '` peut disparaître. On ajoute ε à Premier(`' + r.g + '`).';
    if (!g.estNT(d[0])) return ecrire(r) + ' commence par le terminal `' + d[0] + '` : on ajoute `' + d[0] + '` à Premier(`' + r.g + '`).';
    let t = ecrire(r) + ' commence par `' + d[0] + '` : on ajoute Premier(`' + d[0] + '`)';
    for (let i = 0; i < d.length; i++) {
      if (!g.estNT(d[i]) || !g.nul.has(d[i])) return t + ' à Premier(`' + r.g + '`).';
      if (i + 1 < d.length) t += '. `' + d[i] + '` peut donner ε, donc on ajoute aussi ' + (g.estNT(d[i + 1]) ? 'Premier(`' + d[i + 1] + '`)' : '`' + d[i + 1] + '`');
    }
    return t + ". Tout peut donner ε : on ajoute aussi ε.";
  }

  /* ================= Table d'analyse ================= */
  function table(g, E) {
    E = E || ensembles(g);
    const M = {}, cols = [...g.t, FIN], etapes = [];
    for (const a of g.nt) M[a] = {};
    for (const r of g.regles) {
      const f = premierDe(g, E.P, r.d), directs = cols.filter(x => f.has(x)), parSuivant = f.has(EPS) ? cols.filter(x => E.S[r.g].has(x)) : [];
      const cases = [...new Set([...directs, ...parSuivant])];
      const conflit = cases.filter(x => M[r.g][x]);
      cases.forEach(x => (M[r.g][x] = M[r.g][x] || []).push(r));
      let texte = ecrire(r) + ' : ';
      if (directs.length) texte += 'Premier(' + suite(r.d) + ') contient ' + directs.map(x => '`' + x + '`').join(', ') + ', on écrit la règle dans ' + (directs.length > 1 ? 'ces colonnes' : 'cette colonne') + (parSuivant.length ? '. ' : '.');
      if (parSuivant.length) texte += (directs.length ? 'Elle peut aussi donner ε' : 'la règle donne ε') + ', on regarde Suivant(`' + r.g + '`) : on écrit la règle sous ' + parSuivant.map(x => '`' + x + '`').join(', ') + '.';
      if (conflit.length) texte += ' Attention : la case ' + conflit.map(x => 'M[`' + r.g + '`, `' + x + '`]').join(', ') + " contient maintenant deux règles, la grammaire n'est pas LL(1).";
      etapes.push({ regle: r, nt: r.g, cases, conflit, texte });
    }
    const sync = [];
    for (const a of g.nt) for (const x of cols) if (!M[a][x] && E.S[a].has(x)) { M[a][x] = 'sync'; sync.push([a, x]); }
    etapes.push({ sync, cases: [], conflit: [], texte: sync.length ? 'Dernière étape : dans chaque case encore vide sous un symbole de Suivant, on écrit Sync. Elle servira à réparer les erreurs. Les autres cases restent vides.' : "Aucune case vide sous un symbole de Suivant : il n'y a pas de Sync à écrire." });
    const conflits = [];
    for (const a of g.nt) for (const x of cols) if (Array.isArray(M[a][x]) && M[a][x].length > 1) conflits.push([a, x]);
    return { M, cols, etapes, conflits, ll1: !conflits.length, P: E.P, S: E.S };
  }

  /* ================= Analyse avec la pile ================= */
  function analyser(g, T, mot) {
    const inconnus = mot.filter(m => !g.t.includes(m));
    if (inconnus.length) throw new Error('« ' + inconnus[0] + ' » n’est pas un terminal de cette grammaire. Terminaux : ' + g.t.join('  ') + '.');
    let cle = 2, pos = 0, erreurs = 0, commence = false;
    const entree = [...mot, FIN], pile = [{ s: FIN, k: 0 }, { s: g.axiome, k: 1 }], etapes = [];
    const photo = (e) => etapes.push({ pile: pile.slice(), pos, erreurs, ...e });
    photo({ type: 'debut', texte: "Au départ : `$` puis l'axiome `" + g.axiome + '` dans la pile, et le mot suivi de `$` en entrée.' });
    for (let tour = 0; pile.length > 1 && tour < 600; tour++) {
      const x = pile[pile.length - 1].s, a = entree[pos];
      if (!g.estNT(x)) {
        if (x === a) {
          pile.pop(); pos++; commence = true;
          photo({ type: 'avance', t: x, texte: 'Le sommet et l\'entrée sont le même terminal `' + x + '` : on dépile et on avance.' });
        } else {
          pile.pop(); erreurs++;
          photo({ type: 'manque', t: x, erreur: true, message: '`' + x + '` manquant', texte: 'On attendait `' + x + '` et on lit `' + a + '` : erreur, « `' + x + '` manquant ». On dépile `' + x + '` et on continue.' });
        }
        continue;
      }
      const c = T.M[x][a], ou = 'M[`' + x + '`, `' + a + '`]';
      if (Array.isArray(c)) {
        const r = c[0];
        pile.pop();
        for (let i = r.d.length - 1; i >= 0; i--) pile.push({ s: r.d[i], k: cle++ });
        photo({
          type: 'regle', regle: r, cellule: [x, a],
          texte: ou + ' contient ' + ecrire(r) + '. ' + (r.d.length ? 'On dépile `' + x + '` et on empile la partie droite à l\'envers : `' + r.d[0] + '` se retrouve au sommet.' : 'On dépile `' + x + '` sans rien empiler.') + (c.length > 1 ? ' (Cette case a deux règles : on prend la première.)' : '')
        });
      } else if (c === 'sync' && !commence) {
        const saute = [];
        while (entree[pos] !== FIN && !T.P[x].has(entree[pos])) saute.push(entree[pos++]);
        erreurs++;
        if (saute.length) photo({ type: 'saut-premier', cellule: [x, a], erreur: true, message: saute.map(s => '`' + s + '`').join(' ') + ' mal inséré', texte: ou + " = Sync, et rien n'a encore été reconnu : on saute l'entrée jusqu'à un symbole de Premier(`" + x + '`) = ' + ens(T.P[x]) + '.' });
        else { pile.pop(); photo({ type: 'sync', cellule: [x, a], erreur: true, message: '`' + x + '` mal formé', texte: "L'entrée est vide : on dépile `" + x + '`.' }); }
      } else if (c === 'sync' || a === FIN) {
        pile.pop(); erreurs++;
        photo({ type: 'sync', cellule: [x, a], erreur: true, message: 'dépiler `' + x + '` : `' + x + '` mal formé', texte: ou + (c === 'sync' ? ' = Sync' : ' est vide et le mot est fini') + ' : erreur, « `' + x + '` mal formé ». On dépile `' + x + '` et on continue avec la suite de la pile.' });
      } else {
        pos++; erreurs++;
        photo({ type: 'saut', t: a, cellule: [x, a], erreur: true, message: 'sauter `' + a + '` : `' + a + '` mal inséré', texte: ou + ' est vide : erreur, « `' + a + '` mal inséré ». On saute `' + a + '` dans l\'entrée et on garde la pile.' });
      }
    }
    const reste = entree.slice(pos, -1);
    if (pile.length > 1) { erreurs++; etapes[etapes.length - 1].texte += ' Arrêt : trop d\'étapes.'; }
    if (reste.length) {
      erreurs++;
      photo({ type: 'reste', erreur: true, message: 'il reste ' + reste.map(s => '`' + s + '`').join(' '), texte: "La pile est vide mais il reste " + reste.map(s => '`' + s + '`').join(' ') + " en entrée : erreur, l'analyse s'arrête là." });
    }
    const fin = etapes[etapes.length - 1];
    fin.verdict = erreurs ? 'refuse' : 'accepte';
    if (!reste.length) fin.texte += erreurs ? ' Fin : le mot est refusé (' + erreurs + (erreurs > 1 ? ' erreurs' : ' erreur') + '), mais l\'analyse est allée jusqu\'au bout.' : ' Pile et entrée sont à `$` : le mot est accepté.';
    return { etapes, entree, erreurs, accepte: !erreurs };
  }

  /* Arbre et dérivation gauche d'un mot correct */
  function arbreLL(g, T, mot) {
    const entree = [...mot, FIN];
    let pos = 0, n = 0;
    const faire = (s) => {
      if (++n > 900) throw new Error('arbre trop grand');
      if (!g.estNT(s)) { if (entree[pos] !== s) throw new Error('mot refusé'); pos++; return { s, e: [] }; }
      const c = T.M[s][entree[pos]];
      if (!Array.isArray(c)) throw new Error('mot refusé');
      return { s, e: c[0].d.length ? c[0].d.map(faire) : [{ s: EPS, e: [] }] };
    };
    const a = faire(g.axiome);
    if (entree[pos] !== FIN) throw new Error('mot refusé');
    return a;
  }

  /* Les arbres d'un mot (au plus max), pour n'importe quelle petite grammaire, même récursive à gauche ou ambiguë */
  function arbres(g, mot, max) {
    max = max || 2;
    const memo = new Map(), enCours = new Set(), court = {};
    for (const a of g.nt) court[a] = Infinity;
    const long = d => d.reduce((n, s) => n + (g.estNT(s) ? court[s] : 1), 0);
    for (let plus = true; plus;) { plus = false; for (const r of g.regles) if (long(r.d) < court[r.g]) { court[r.g] = long(r.d); plus = true; } }
    const copie = n => ({ s: n.s, e: n.e.map(copie) });
    const sym = (s, i, j) => {
      if (!g.estNT(s)) return j === i + 1 && mot[i] === s ? [{ s, e: [] }] : [];
      const cle = s + ' ' + i + ' ' + j;
      if (memo.has(cle)) return memo.get(cle);
      if (enCours.has(cle)) return [];
      enCours.add(cle);
      const out = [];
      for (const r of g.de(s)) {
        if (!r.d.length) { if (i === j) out.push({ s, e: [{ s: EPS, e: [] }] }); }
        else for (const e of rang(r.d, i, j)) out.push({ s, e });
        if (out.length >= max) break;
      }
      enCours.delete(cle);
      memo.set(cle, out.slice(0, max));
      return memo.get(cle);
    };
    const rang = (d, i, j) => {
      if (!d.length) return i === j ? [[]] : [];
      if (long(d) > j - i) return [];
      const out = [], reste = d.slice(1), fin = reste.length ? j - long(reste) : j;
      for (let m = reste.length ? i : j; m <= fin; m++) {
        const tetes = sym(d[0], i, m);
        if (!tetes.length) continue;
        for (const t of tetes) for (const q of rang(reste, m, j)) { out.push([t, ...q]); if (out.length >= max) return out; }
      }
      return out;
    };
    return sym(g.axiome, 0, mot.length).map(copie);
  }

  /* À partir d'un arbre : on remplace toujours le non-terminal le plus à gauche */
  function derivation(arbre) {
    let k = 0;
    const num = (n) => { n.k = k++; n.e.forEach(num); return n; };
    num(arbre);
    let front = [arbre];
    const formes = [{ front: front.map(n => n.k), symboles: front.map(n => n.s), ouvert: null }];
    for (;;) {
      const i = front.findIndex(n => n.e.length);
      if (i < 0) break;
      const n = front[i], enfants = n.e.length === 1 && n.e[0].s === EPS ? [] : n.e;
      front = [...front.slice(0, i), ...enfants, ...front.slice(i + 1)];
      formes.push({ front: front.map(x => x.k), symboles: front.map(x => x.s), ouvert: n.k, regle: { g: n.s, d: enfants.map(x => x.s) }, debut: i, longueur: enfants.length });
    }
    return formes;
  }

  /* ================= Analyseur récursif : une procédure par non-terminal ================= */
  function recursif(g, T) {
    const procs = g.nt.map(a => {
      const alts = g.de(a), vide = alts.some(r => !r.d.length), pleines = alts.filter(r => r.d.length), corps = [];
      const appel = s => g.estNT(s) ? s + '()' : 'accepter(' + s + ')';
      if (alts.length === 1 && pleines.length) corps.push({ cond: null, regle: alts[0], appels: alts[0].d.map(appel) });
      else pleines.forEach(r => {
        const f = premierDe(g, T.P, r.d), c = new Set([...f].filter(x => x !== EPS));
        if (f.has(EPS)) T.S[a].forEach(x => c.add(x));
        corps.push({ cond: [...c], regle: r, appels: r.d.map(appel) });
      });
      return { nt: a, corps, sinon: alts.length === 1 && pleines.length ? null : (vide ? 'rien' : 'erreur') };
    });
    return procs;
  }
  function executerRecursif(g, T, mot) {
    const procs = Object.fromEntries(recursif(g, T).map(p => [p.nt, p])), entree = [...mot, FIN], etapes = [], appels = [];
    let pos = 0, stop = false;
    const photo = e => etapes.push({ pos, appels: appels.map(x => x), ...e });
    const accepter = (t, ou) => {
      if (entree[pos] === t) { pos++; photo({ ...ou, type: 'accepter', texte: 'accepter(`' + t + '`) : c\'est bien le symbole courant, on demande l\'unité suivante.' }); }
      else { stop = true; photo({ ...ou, type: 'erreur', erreur: true, texte: 'accepter(`' + t + '`) : on lit `' + entree[pos] + '`, erreur « `' + t + '` manquant ». Cette version simple s\'arrête.' }); }
    };
    const appeler = (a) => {
      if (stop || etapes.length > 900) { stop = true; return; }
      appels.push(a);
      const p = procs[a], x = entree[pos];
      const i = p.corps.findIndex(c => !c.cond || c.cond.includes(x));
      if (i < 0) {
        if (p.sinon === 'rien') photo({ nt: a, ligne: 'sinon', type: 'rien', texte: 'On entre dans `' + a + '`(). Le symbole `' + x + '` ne commence aucune règle : c\'est le cas ε, on ne fait rien et on sort.' });
        else { stop = true; photo({ nt: a, ligne: 'sinon', type: 'erreur', erreur: true, texte: 'On entre dans `' + a + '`(). Le symbole `' + x + '` ne convient à aucune règle : erreur.' }); }
      } else {
        const c = p.corps[i];
        photo({ nt: a, ligne: i, type: 'entrer', texte: 'On entre dans `' + a + '`(). ' + (c.cond ? 'Le symbole est `' + x + '` : on suit ' : 'Une seule règle : on suit ') + ecrire(c.regle) + '.' });
        c.regle.d.forEach((s, j) => { if (stop) return; if (g.estNT(s)) appeler(s); else accepter(s, { nt: a, ligne: i, appel: j }); });
      }
      appels.pop();
    };
    appeler(g.axiome);
    const ok = !stop && entree[pos] === FIN;
    etapes.push({ pos, appels: [], type: 'fin', erreur: !ok, verdict: ok ? 'accepte' : 'refuse', texte: ok ? 'Tous les appels sont terminés et le symbole courant est `$` : le mot est accepté.' : stop ? 'Le mot est refusé.' : 'Les appels sont terminés mais il reste `' + entree[pos] + '` en entrée : le mot est refusé.' });
    return { etapes, entree, accepte: ok };
  }

  /* ================= Automates lexicaux ================= */
  const LETTRE = 'lettre', CHIFFRE = 'chiffre', BLANC = 'blanc', AUTRE = 'autre', FICHIER = 'fin';
  const classe = c => c === undefined ? FICHIER : /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(c) ? LETTRE : /[0-9]/.test(c) ? CHIFFRE : /\s/.test(c) ? BLANC : c;
  const OPREL = { PPQ: '<', PPE: '<=', EGA: '=', DIF: '<>', PGQ: '>', PGE: '>=' };
  /* etats : numéro → [colonne, rangée, {fin, etoile, unite}] ; arcs : [de, vers, étiquette] */
  const AUTOMATES = {
    cours: {
      nom: 'Celui du cours', mots: ['si', 'alors', 'sinon'],
      exemple: 'si a1 >= b alors a1 := 10;',
      etats: {
        0: [0, 5], 1: [1, 0], 2: [2, 0, { etoile: 1, unite: 'id' }], 3: [1, 1], 4: [2, 1, { etoile: 1, unite: 'nb' }],
        5: [1, 3], 6: [2, 2, { unite: 'oprel', att: 'PPE' }], 7: [2, 3, { unite: 'oprel', att: 'DIF' }], 8: [2, 4, { etoile: 1, unite: 'oprel', att: 'PPQ' }],
        9: [1, 5, { unite: 'oprel', att: 'EGA' }], 10: [1, 6.5], 11: [2, 6, { unite: 'oprel', att: 'PGE' }], 12: [2, 7, { etoile: 1, unite: 'oprel', att: 'PGQ' }],
        15: [1, 8], 16: [2, 8, { unite: 'opaff', att: ':=' }], 17: [1, 9, { unite: 'pv', att: ';' }], 13: [1, 10, { unite: 'EOF' }], 14: [0, 10, { erreur: 1 }]
      },
      arcs: [[0, 0, BLANC], [0, 1, LETTRE], [1, 1, LETTRE], [1, 1, CHIFFRE], [1, 2, AUTRE], [0, 3, CHIFFRE], [3, 3, CHIFFRE], [3, 4, AUTRE], [0, 5, '<'], [5, 6, '='], [5, 7, '>'], [5, 8, AUTRE], [0, 9, '='], [0, 10, '>'], [10, 11, '='], [10, 12, AUTRE], [0, 15, ':'], [15, 16, '='], [15, 14, AUTRE], [0, 17, ';'], [0, 13, FICHIER], [0, 14, AUTRE]]
    },
    examen: {
      nom: "Celui de l'examen", mots: [],
      exemple: '(aa + 1) * (b1+ 10)',
      etats: {
        0: [0, 3], 1: [1, 0], 2: [2, 0, { etoile: 1, unite: 'id' }], 3: [1, 1], 4: [2, 1, { etoile: 1, unite: 'nombre' }],
        5: [1, 2, { unite: '+' }], 6: [1, 3, { unite: '*' }], 7: [1, 4, { unite: '(' }], 8: [1, 5, { unite: ')' }], 9: [1, 6, { unite: 'EOF' }], 10: [0, 6, { erreur: 1 }]
      },
      arcs: [[0, 0, BLANC], [0, 1, LETTRE], [1, 1, LETTRE], [1, 1, CHIFFRE], [1, 2, AUTRE], [0, 3, CHIFFRE], [3, 3, CHIFFRE], [3, 4, AUTRE], [0, 5, '+'], [0, 6, '*'], [0, 7, '('], [0, 8, ')'], [0, 9, FICHIER], [0, 10, AUTRE]]
    },
    td: {
      nom: 'Celui du TD', mots: ['let', 'in', 'a'],
      exemple: 'let a=t1; in (b1 + t)',
      etats: {
        0: [0, 3], 1: [1, 0], 2: [2, 0, { etoile: 1, unite: 'id' }], 3: [1, 1, { unite: ';' }], 4: [1, 2, { unite: '=' }],
        5: [1, 3, { unite: '+' }], 6: [1, 4, { unite: '(' }], 7: [1, 5, { unite: ')' }], 8: [1, 6, { unite: 'EOF' }], 9: [0, 6, { erreur: 1 }]
      },
      arcs: [[0, 0, BLANC], [0, 1, LETTRE], [1, 1, LETTRE], [1, 1, CHIFFRE], [1, 2, AUTRE], [0, 3, ';'], [0, 4, '='], [0, 5, '+'], [0, 6, '('], [0, 7, ')'], [0, 8, FICHIER], [0, 9, AUTRE]]
    }
  };

  const nomCar = c => c === undefined ? 'la fin du fichier' : c === ' ' ? 'un blanc' : c === '\n' ? 'une fin de ligne' : c === '\t' ? 'une tabulation' : '« ' + c + ' »';

  function lexer(A, texte) {
    const etapes = [], unites = [], tab = [];
    let pos = 0, etat = 0, lexeme = '', arrivee = false;
    const photo = e => etapes.push({ etat, pos, lexeme, unites: unites.slice(), tab: tab.slice(), ...e });
    photo({ texte: "L'automate est dans l'état 0, la tête de lecture sur le premier caractère." });
    for (let tour = 0; tour < 4000 && !arrivee; tour++) {
      const c = texte[pos], k = classe(c);
      const arc = A.arcs.find(a => a[0] === etat && a[2] === k) || A.arcs.find(a => a[0] === etat && a[2] === AUTRE);
      const vers = arc[1], info = A.etats[vers][2] || {}, de = etat;
      etat = vers;
      if (de === 0 && vers === 0) { pos++; photo({ arc, lu: pos - 1, texte: 'On lit ' + nomCar(c) + ' : on l\'ignore et on reste dans l\'état 0.' }); continue; }
      if (info.erreur) {
        if (de === 0) { pos++; photo({ arc, lu: pos - 1, erreur: true, texte: nomCar(c) + " n'existe pas dans ce langage : erreur lexicale. On l'ignore et on revient à l'état 0." }); }
        else photo({ arc, lu: pos, erreur: true, texte: '« ' + lexeme + ' » tout seul n\'est pas une unité : erreur lexicale. On revient à l\'état 0.' });
        etat = 0; lexeme = '';
        photo({ etat: 0, texte: "On repart de l'état 0." });
        continue;
      }
      if (!info.unite) {
        const debut = de === 0;
        lexeme += c; pos++;
        const suite = k === LETTRE || k === CHIFFRE ? (debut ? ' : un ' + (k === LETTRE ? 'mot' : 'nombre') + ' commence.' : ' : on reste dans l\'état ' + vers + ', le lexème devient « ' + lexeme + ' ».') : ' : il faut lire le caractère suivant pour savoir.';
        photo({ arc, lu: pos - 1, texte: 'On lit ' + nomCar(c) + (debut ? ', état 0 vers état ' + vers : '') + suite });
        continue;
      }
      if (info.etoile) {
        photo({ arc, lu: pos, recule: true, texte: 'On lit ' + nomCar(c) + ' : « ' + lexeme + ' » est terminé. État ' + vers + ', marqué * : on a lu un caractère de trop, on le rend.' });
      } else if (info.unite !== 'EOF') {
        lexeme += c; pos++;
        photo({ arc, lu: pos - 1, texte: 'On lit ' + nomCar(c) + ' : état final ' + vers + ', l\'unité est complète.' });
      }
      const u = { lexeme, unite: info.unite, att: info.att === undefined ? 0 : info.att };
      let dire;
      if (info.unite === 'EOF') { arrivee = true; u.lexeme = ''; dire = "Fin du fichier : l'analyse lexicale est terminée."; }
      else if (info.unite === 'id') {
        if (A.mots.includes(lexeme)) { u.unite = lexeme; dire = '« ' + lexeme + ' » est dans la table des mots-clés : UnilexId() renvoie `' + lexeme + '`, RangerId() renvoie 0.'; }
        else {
          let i = tab.indexOf(lexeme), neuf = i < 0;
          if (neuf) i = tab.push(lexeme) - 1;
          u.att = i + 1;
          dire = '« ' + lexeme + ' » n\'est pas un mot-clé : UnilexId() renvoie `id`. ' + (neuf ? 'RangerId() l\'ajoute dans la table, ligne ' + (i + 1) + '.' : 'RangerId() le retrouve ligne ' + (i + 1) + '.');
        }
      } else if (info.unite === 'nb') { u.att = +lexeme; dire = 'Unité `nb`, avec sa valeur ' + lexeme + '.'; }
      else if (info.unite === 'nombre') {
        u.unite = lexeme === '0' || lexeme === '1' ? lexeme : 'nb'; u.att = +lexeme;
        dire = u.unite === 'nb' ? 'Le nombre entier est « ' + lexeme + ' » : ce n\'est ni 0 ni 1, donc unité `nb`.' : 'Le nombre lu en entier est ' + lexeme + ' : c\'est le terminal `' + lexeme + '` de la grammaire.';
      } else if (info.unite === 'oprel') dire = 'Unité `oprel`, avec l\'attribut ' + info.att + ' (' + OPREL[info.att] + ').';
      else dire = 'Unité `' + info.unite + '`.';
      unites.push(u);
      photo({ sortie: true, arc: null, texte: dire });
      etat = 0; lexeme = '';
    }
    return { etapes, unites, tab };
  }

  /* Le même automate écrit en C : un case par état */
  function codeC(nom) {
    const A = AUTOMATES[nom], out = [], ligne = (etat, t) => out.push({ etat, t });
    const cst = { '+': 'PLUS', '*': 'MULT', '(': 'PO', ')': 'PF', ';': 'PV', '=': 'EGAL', EOF: 'FIN', id: 'ID', nb: 'NB', oprel: 'OPREL', opaff: 'OPAFF', pv: 'PV' };
    const test = e => ({ [LETTRE]: 'isalpha(car)', [CHIFFRE]: 'isdigit(car)', [FICHIER]: 'car == EOF' }[e] || "car == '" + e + "'");
    ligne(null, 'int AnalLex() {');
    ligne(null, '  int etat = 0;');
    ligne(null, '  while (1) {');
    ligne(null, '    switch (etat) {');
    for (const n of Object.keys(A.etats).map(Number).sort((a, b) => a - b)) {
      const info = A.etats[n][2] || {}, arcs = A.arcs.filter(a => a[0] === n), l = t => ligne(n, t);
      if (info.erreur) continue;
      if (info.unite) {
        const att = info.att ? 'symbole.Att = ' + (info.unite === 'oprel' ? info.att : '0') + '; ' : '';
        if (info.unite === 'id') { l('    case ' + n + ':'); l('      Reculer(1);'); if (A.mots.length) { l('      symbole.Att = RangerId();'); l('      return UnilexId();'); } else { l('      symbole.Att = RangerId();'); l('      return ID;'); } }
        else if (info.unite === 'nb') { l('    case ' + n + ':'); l('      Reculer(1);'); l('      symbole.Att = atoi(chaine);'); l('      return NB;'); }
        else if (info.unite === 'nombre') { l('    case ' + n + ':'); l('      Reculer(1);'); l('      if (strcmp(chaine, "0") == 0) return ZERO;'); l('      if (strcmp(chaine, "1") == 0) return UN;'); l('      return NB;'); }
        else l('    case ' + n + ': ' + (info.etoile ? 'Reculer(1); ' : '') + att + 'return ' + cst[info.unite] + ';');
        continue;
      }
      l('    case ' + n + ':');
      if (n === 0) l('      Init(chaine);');
      l('      car = carsuivant();');
      const boucles = arcs.filter(a => a[1] === n && a[2] !== BLANC), autres = arcs.filter(a => a[1] !== n && a[2] !== AUTRE), autre = arcs.find(a => a[2] === AUTRE);
      const vers = m => (A.etats[m][2] || {}).erreur ? 'Erreur();' : 'etat = ' + m + ';';
      let sinon = '';
      if (n === 0) { l("      if (car == ' ' || car == '\\t' || car == '\\n') etat = 0;"); sinon = 'else '; }
      if (boucles.length) { l('      if (' + boucles.map(a => test(a[2])).join(' || ') + ') ajouter(car, chaine);'); sinon = 'else '; }
      for (const a of autres) {
        const garde = a[2] === LETTRE || a[2] === CHIFFRE;
        l('      ' + sinon + 'if (' + test(a[2]) + ') ' + (garde ? '{ ajouter(car, chaine); etat = ' + a[1] + '; }' : 'etat = ' + a[1] + ';'));
        sinon = 'else ';
      }
      if (autre) l('      ' + sinon + (n !== 0 && (A.etats[autre[1]][2] || {}).erreur ? '{ Reculer(1); Erreur(); etat = 0; }' : vers(autre[1])));
      l('      break;');
    }
    ligne(null, '    }');
    ligne(null, '  }');
    ligne(null, '}');
    return out;
  }

  /* ================= Petit langage du cours : lecture ================= */
  const sansAccent = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const CLES = new Set(['var', 'debut', 'fin', 'si', 'alors', 'sinon', 'tant', 'que', 'faire', 'repeter', "jusqu'a", 'selon', 'cas', 'autre', 'non', 'et', 'ou', 'mod', 'div', 'entier', 'reel', 'booleen', 'caractere', 'tableau', 'de', 'vrai', 'faux']);
  function lire(texte) {
    const jetons = [];
    const re = /\s+|([A-Za-zÀ-ÖØ-öø-ÿ_][\wÀ-ÖØ-öø-ÿ]*(?:['’][aà])?)|(\d+(?:[.,]\d+)?)|('[^'\n]')|(:=|<=|>=|<>|==|[-+*/()[\];:,=<>^])|(.)/gu;
    for (let m; (m = re.exec(texte));) {
      const deb = m.index, fin = re.lastIndex;
      if (m[1]) { const n = sansAccent(m[1]).replace('’', "'"); jetons.push(CLES.has(n) ? { t: n, deb, fin } : { t: 'id', v: m[1], deb, fin }); }
      else if (m[2]) jetons.push({ t: 'nb', v: parseFloat(m[2].replace(',', '.')), reel: /[.,]/.test(m[2]), deb, fin });
      else if (m[3]) jetons.push({ t: 'car', v: m[3], deb, fin });
      else if (m[4]) jetons.push({ t: m[4], deb, fin });
      else if (m[5]) throw erreurA(texte, deb, 'le caractère « ' + m[5] + ' » n\'existe pas dans ce langage (erreur lexicale)');
    }
    jetons.push({ t: 'EOF', deb: texte.length, fin: texte.length });
    return jetons;
  }
  function erreurA(texte, pos, msg) {
    const l = texte.slice(0, pos).split('\n').length, e = new Error('Ligne ' + l + ' : ' + msg + '.');
    e.ligne = l; e.pos = pos;
    return e;
  }

  function parser(texte) {
    const J = lire(texte);
    let i = 0;
    const voir = (t, d) => J[i + (d || 0)] && J[i + (d || 0)].t === t;
    const nomme = t => t === 'EOF' ? 'la fin du programme' : t === 'id' ? 'un identificateur' : t === 'nb' ? 'un nombre' : '« ' + t + ' »';
    const rate = (attendu) => { throw erreurA(texte, J[i].deb, 'on attendait ' + attendu + ' et on lit ' + (J[i].t === 'id' ? '« ' + J[i].v + ' »' : nomme(J[i].t)) + ' (erreur syntaxique)'); };
    const prendre = (t) => { if (!voir(t)) rate(nomme(t)); return J[i++]; };
    const si = t => voir(t) ? J[i++] : null;
    const N = (t, deb, o) => ({ t, deb, fin: J[i - 1].fin, ...o });

    function type() {
      if (si('entier')) return 'entier';
      if (si('reel')) return 'réel';
      if (si('booleen')) return 'booléen';
      if (si('caractere')) return 'caractère';
      if (si('tableau')) { prendre('['); const n = prendre('nb').v; prendre(']'); prendre('de'); return { tab: n, de: type() }; }
      if (si('^')) return { ptr: type() };
      return rate('un type (entier, réel, booléen, caractère, tableau[n] de …)');
    }
    function decl() {
      const deb = prendre('var').deb, noms = [prendre('id')];
      while (si(',')) noms.push(prendre('id'));
      prendre(':');
      const ty = type();
      prendre(';');
      return N('decl', deb, { noms, ty });
    }
    const DEBUT = ['id', 'si', 'tant', 'repeter', 'selon', 'debut'];
    function liste(stop) {
      const l = [];
      while (DEBUT.some(t => voir(t)) && !(stop && stop())) l.push(inst());
      return l;
    }
    function inst() {
      const deb = J[i].deb;
      if (si('debut')) { const l = liste(); prendre('fin'); si(';'); return N('bloc', deb, { l }); }
      if (si('si')) {
        const b = bool(); prendre('alors');
        const a = inst(), s = si('sinon') ? inst() : null;
        // « Fin Si » facultatif : seulement si « si » n'ouvre pas une nouvelle instruction
        if (voir('fin') && voir('si', 1) && !/\n/.test(texte.slice(J[i].fin, J[i + 1].deb)) && ([';', 'EOF', 'fin', 'sinon'].includes(J[i + 2].t) || /\n/.test(texte.slice(J[i + 1].fin, J[i + 2].deb)))) { i += 2; si(';'); }
        return N('si', deb, { b, a, s });
      }
      if (si('tant')) { prendre('que'); const b = bool(); prendre('faire'); const a = inst(); return N('tq', deb, { b, a }); }
      if (si('repeter')) { const l = liste(); if (!l.length) rate('une instruction'); prendre("jusqu'a"); const b = bool(); si(';'); return N('rep', deb, { l, b }); }
      if (si('selon')) {
        const v = prendre('id'); prendre('faire');
        const cas = [];
        while (si('cas')) { const n = prendre('nb'); prendre(':'); cas.push({ v: n.v, i: inst() }); }
        if (!cas.length) rate('« cas »');
        prendre('autre'); prendre(':');
        const autre = inst();
        prendre('fin'); prendre('selon'); si(';');
        return N('selon', deb, { v, cas, autre });
      }
      const v = voir('id') ? J[i++] : rate('une instruction');
      if (!si(':=') && !si('=')) rate('« := »');
      const e = bool();
      prendre(';');
      return N('aff', deb, { v, e });
    }
    const binaire = (ops, sous, t) => function () {
      const deb = J[i].deb;
      let a = sous();
      while (ops.some(o => voir(o))) { const op = J[i++].t, b = sous(); a = N(t, deb, { op, a, b }); }
      return a;
    };
    function prim() {
      const deb = J[i].deb;
      if (voir('nb')) { const n = J[i++]; return N('nb', deb, { v: n.v, reel: n.reel }); }
      if (voir('car')) return N('car', deb, { v: J[i++].v });
      if (si('vrai')) return N('bool', deb, { v: 1 });
      if (si('faux')) return N('bool', deb, { v: 0 });
      if (voir('id')) { const v = J[i++].v; if (si('[')) { const x = bool(); prendre(']'); return N('idx', deb, { v, x }); } return N('id', deb, { v }); }
      if (si('(')) { const e = bool(); prendre(')'); return N('par', deb, { e }); }
      return rate('une valeur');
    }
    const terme = binaire(['*', '/', 'div', 'mod'], prim, 'opa'), arith = binaire(['+', '-'], terme, 'opa');
    function comp() {
      const deb = J[i].deb, a = arith(), ops = ['<', '>', '=', '==', '<=', '>=', '<>'];
      if (!ops.some(o => voir(o))) return a;
      const op = J[i++].t, b = arith();
      return N('opr', deb, { op: op === '==' ? '=' : op, a, b });
    }
    function non() { const deb = J[i].deb; if (si('non')) { const e = non(); return N('non', deb, { e }); } return comp(); }
    const etou = binaire(['et', 'ou'], non, 'log');
    function bool() { return etou(); }

    const decls = [];
    while (voir('var')) decls.push(decl());
    const l = liste();
    if (!l.length && !decls.length) rate('une instruction');
    if (!voir('EOF')) rate('une instruction');
    return { decls, l, texte };
  }

  /* ================= Traduction en code pour machine à pile ================= */
  const OPR = { '>': 'Comparer-si-sup', '<': 'Comparer-si-inf', '=': 'Comparer-si-égal' };
  function traduire(prog) {
    const code = [];
    let n = 0;
    const em = (op, arg, x, role) => code.push({ op, arg, deb: x.deb, fin: x.fin, role });
    function exp(e) {
      switch (e.t) {
        case 'nb': em('Empiler', fmt(e.v), e); break;
        case 'bool': em('Empiler', String(e.v), e); break;
        case 'id': em('Valeurd', e.v, e); break;
        case 'par': exp(e.e); break;
        case 'opa': exp(e.a); exp(e.b); em(e.op, null, e); break;
        case 'opr':
          exp(e.a); exp(e.b);
          if (OPR[e.op]) em(OPR[e.op], null, e);
          else { em(OPR[{ '<=': '>', '>=': '<', '<>': '=' }[e.op]], null, e); em('non', null, e); }
          break;
        case 'log': exp(e.a); exp(e.b); em(e.op, null, e); break;
        case 'non': exp(e.e); em('non', null, e); break;
        default: throw erreurA(prog.texte, e.deb, 'les tableaux et les caractères ne sont pas traduits par cette machine');
      }
    }
    function inst(s) {
      if (s.t === 'aff') { em('Valeurg', s.v.v, s.v); exp(s.e); em(':=', null, s); return; }
      if (s.t === 'bloc') { s.l.forEach(inst); return; }
      const k = ++n;
      if (s.t === 'si') {
        exp(s.b);
        if (s.s) {
          em('Aller-si-faux', 'Sinon' + k, s, 1); inst(s.a); em('Aller à', 'Sortie' + k, s, 1); em('Etiq', 'Sinon' + k, s, 1); inst(s.s); em('Etiq', 'Sortie' + k, s, 1);
        } else { em('Aller-si-faux', 'Sortie' + k, s, 1); inst(s.a); em('Etiq', 'Sortie' + k, s, 1); }
      } else if (s.t === 'tq') {
        em('Etiq', 'Test' + k, s, 1); exp(s.b); em('Aller-si-faux', 'Sortie' + k, s, 1); inst(s.a); em('Aller à', 'Test' + k, s, 1); em('Etiq', 'Sortie' + k, s, 1);
      } else if (s.t === 'rep') {
        em('Etiq', 'Debut' + k, s, 1); s.l.forEach(inst); exp(s.b); em('Aller-si-faux', 'Debut' + k, s, 1);
      } else if (s.t === 'selon') {
        em('Valeurd', s.v.v, s.v);
        s.cas.forEach((c, j) => {
          em('Copier', null, s, 1); em('Empiler', fmt(c.v), s, 1); em('Comparer-si-égal', null, s, 1); em('Aller-si-faux', 'L' + k + '_' + (j + 1), s, 1);
          em('Dépiler', null, s, 1); inst(c.i); em('Aller à', 'Suite' + k, s, 1); em('Etiq', 'L' + k + '_' + (j + 1), s, 1);
        });
        em('Dépiler', null, s, 1); inst(s.autre); em('Etiq', 'Suite' + k, s, 1);
      }
    }
    prog.l.forEach(inst);
    code.push({ op: 'Halte', arg: null, deb: prog.texte.length, fin: prog.texte.length });
    return code;
  }
  const dire = ins => ins.op + (ins.arg === null || ins.arg === undefined ? '' : ' ' + ins.arg);

  function fmt(v) {
    if (typeof v !== 'number') return String(v);
    return String(Math.round(v * 1e6) / 1e6).replace('.', ',');
  }

  function executer(code, memoire, limite) {
    const mem = { ...(memoire || {}) }, pile = [], etapes = [], etiq = {};
    code.forEach((c, i) => { if (c.op === 'Etiq') etiq[c.arg] = i; });
    let co = 0, k = 0;
    const montre = x => x.adr ? '@' + x.adr : fmt(x.v);
    const pousser = v => pile.push({ v, k: k++ });
    const photo = e => etapes.push({ co, pile: pile.map(x => ({ t: montre(x), k: x.k })), mem: { ...mem }, ...e });
    photo({ ins: -1, texte: 'La pile est vide. CO, le compteur ordinal, montre la première instruction.' });
    for (let tour = 0; co < code.length; tour++) {
      if (tour > (limite || 3000)) { photo({ ins: co, erreur: true, fini: true, texte: 'Trop d\'étapes : c\'est sans doute une boucle infinie. Le compilateur ne pouvait pas la voir, c\'est une erreur de sémantique dynamique.' }); break; }
      const c = code[co], ici = co;
      let t = '', stop = false, faute = false, saut = null;
      co++;
      const deux = () => { const b = pile.pop(), a = pile.pop(); return [a.v, b.v]; };
      switch (c.op) {
        case 'Empiler': pousser(parseFloat(c.arg.replace(',', '.'))); t = 'On empile la constante ' + c.arg + '.'; break;
        case 'Valeurd':
          if (mem[c.arg] === undefined) { faute = stop = true; t = '« ' + c.arg + " » n'a pas encore de valeur. Donnez-lui une valeur de départ."; } else { pousser(mem[c.arg]); t = 'On empile le contenu de ' + c.arg + ' : ' + fmt(mem[c.arg]) + '.'; }
          break;
        case 'Valeurg': pile.push({ adr: c.arg, k: k++ }); t = "On empile l'adresse de " + c.arg + ', pas son contenu. Elle attend le :=.'; break;
        case ':=': { const v = pile.pop(), a = pile.pop(); mem[a.adr] = v.v; t = 'Le sommet ' + fmt(v.v) + ' est rangé à l\'adresse @' + a.adr + ' qui est juste en dessous. On dépile les deux.'; break; }
        case 'Dépiler': pile.pop(); t = 'On enlève le sommet.'; break;
        case 'Copier': pousser(pile[pile.length - 1].v); t = 'On copie le sommet, car la comparaison va le consommer.'; break;
        case '+': case '-': case '*': case '/': case 'div': case 'mod': {
          const [a, b] = deux();
          if ((c.op === '/' || c.op === 'div' || c.op === 'mod') && b === 0) { faute = stop = true; t = 'Division par zéro : erreur à l\'exécution. Le compilateur ne pouvait pas la voir, c\'est la sémantique dynamique.'; break; }
          const r = c.op === '+' ? a + b : c.op === '-' ? a - b : c.op === '*' ? a * b : c.op === 'mod' ? a % b : a / b;
          pousser(r); t = 'On dépile ' + fmt(b) + ' puis ' + fmt(a) + ', on empile ' + fmt(a) + ' ' + ({ '*': '×', '-': '−', '/': '÷', div: '÷' }[c.op] || c.op) + ' ' + fmt(b) + ' = ' + fmt(r) + '.'; break;
        }
        case 'et': case 'ou': { const [a, b] = deux(), r = c.op === 'et' ? +(a && b ? 1 : 0) : +(a || b ? 1 : 0); pousser(r); t = 'On dépile deux booléens, on empile leur « ' + c.op + ' » : ' + r + '.'; break; }
        case 'non': { const a = pile.pop().v, r = a ? 0 : 1; pousser(r); t = 'On remplace le sommet par son contraire : ' + r + '.'; break; }
        case 'Comparer-si-sup': case 'Comparer-si-inf': case 'Comparer-si-égal': {
          const [a, b] = deux(), s = c.op.slice(-3) === 'sup' ? '>' : c.op.slice(-3) === 'inf' ? '<' : '=', r = s === '>' ? a > b : s === '<' ? a < b : a === b;
          pousser(+r); t = fmt(a) + ' ' + s + ' ' + fmt(b) + ' ? ' + (r ? 'Oui, on empile 1.' : 'Non, on empile 0.'); break;
        }
        case 'Etiq': t = 'Une étiquette ne fait rien : c\'est un repère pour les sauts.'; break;
        case 'Aller à': co = etiq[c.arg]; saut = co; t = 'On saute à ' + c.arg + '.'; break;
        case 'Aller-si-faux': { const v = pile.pop().v; if (v === 0) { co = etiq[c.arg]; saut = co; t = 'On dépile 0, donc faux : on saute à ' + c.arg + '.'; } else t = 'On dépile ' + fmt(v) + ', donc vrai : on continue à la ligne suivante.'; break; }
        case 'Aller-si-vrai': { const v = pile.pop().v; if (v !== 0) { co = etiq[c.arg]; saut = co; t = 'On dépile ' + fmt(v) + ', donc vrai : on saute à ' + c.arg + '.'; } else t = 'On dépile 0, donc faux : on continue.'; break; }
        case 'Halte': stop = true; t = 'Halte : l\'exécution est finie, la pile est vide.'; break;
        default: throw new Error('instruction inconnue ' + c.op);
      }
      if (stop) co = ici;
      photo({ ins: ici, texte: t, saut, erreur: faute, fini: stop });
      if (stop) break;
    }
    return { etapes, mem };
  }

  /* ================= Contrôle de type ================= */
  const ERR = 'erreur_de_type';
  const direType = t => typeof t === 'string' ? t : t.tab ? 'tableau(1..' + t.tab + ', ' + direType(t.de) + ')' : 'pointeur(' + direType(t.ptr) + ')';
  const memeType = (a, b) => direType(a) === direType(b);
  const compatible = (v, e) => v !== ERR && e !== ERR && (memeType(v, e) || (v === 'réel' && e === 'entier'));
  function typer(prog) {
    const tab = [], etapes = [], verdicts = [];
    const photo = e => etapes.push({ tab: tab.slice(), verdicts: verdicts.slice(), ...e });
    photo({ texte: 'La table des symboles est vide.' });
    for (const d of prog.decls) for (const n of d.noms) {
      const deja = tab.find(x => x.nom === n.v);
      if (deja) { photo({ deb: n.deb, fin: n.fin, erreur: true, regle: 'D → Var id : T ;', texte: '« ' + n.v + " » est déjà déclaré : erreur d'unicité, un objet se déclare une seule fois." }); verdicts.push({ deb: d.deb, v: ERR }); continue; }
      tab.push({ nom: n.v, type: d.ty });
      photo({ deb: d.deb, fin: d.fin, regle: 'D → Var id : T ;   { ajouter_type(id.entrée, T.type) }', texte: 'On range le type de « ' + n.v + ' » dans la table, ligne ' + tab.length + ' : ' + direType(d.ty) + '.' });
    }
    const pas = (e, type, regle, texte) => { photo({ deb: e.deb, fin: e.fin, type, regle, texte, erreur: type === ERR }); return type; };
    const cherche = n => { const x = tab.find(y => y.nom === n); return x ? x.type : ERR; };
    function exp(e) {
      switch (e.t) {
        case 'nb': return pas(e, e.reel ? 'réel' : 'entier', e.reel ? 'E → nbr   { E.type := réel }' : 'E → nb   { E.type := entier }', fmt(e.v) + (e.reel ? ' a une virgule : réel.' : ' est un nombre entier.'));
        case 'car': return pas(e, 'caractère', 'E → littéral   { E.type := caractère }', e.v + ' est un caractère.');
        case 'bool': return pas(e, 'booléen', 'B → vrai | faux   { B.type := booléen }', 'Une valeur booléenne.');
        case 'par': return exp(e.e);
        case 'id': { const t = cherche(e.v); return pas(e, t, 'E → id   { E.type := chercher_type(id.entrée) }', t === ERR ? '« ' + e.v + " » n'est pas dans la table : variable non déclarée, son type est erreur_de_type." : 'La table dit : « ' + e.v + ' » est ' + direType(t) + '.'); }
        case 'idx': {
          const x = exp(e.x), t = cherche(e.v), ok = x === 'entier' && t.tab;
          return pas(e, ok ? t.de : ERR, 'E → E1[E2]   { si E2.type = entier et E1.type = tableau(I, T) alors T sinon erreur_de_type }', ok ? 'Indice entier et ' + e.v + ' est un tableau : on obtient un élément, ' + direType(t.de) + '.' : !t.tab ? '« ' + e.v + " » n'est pas un tableau." : "L'indice doit être entier.");
        }
        case 'opa': {
          const a = exp(e.a), b = exp(e.b);
          if (e.op === 'mod') { const ok = a === 'entier' && b === 'entier'; return pas(e, ok ? 'entier' : ERR, 'E → E1 mod E2   { si les deux sont entiers alors entier sinon erreur_de_type }', ok ? 'mod entre deux entiers : entier.' : 'mod demande deux entiers.'); }
          const num = t => t === 'entier' || t === 'réel', ok = num(a) && num(b), t = !ok ? ERR : a === 'entier' && b === 'entier' ? 'entier' : 'réel';
          return pas(e, t, 'E → E1 opa E2   { deux entiers : entier ; un réel au moins : réel ; sinon erreur_de_type }', ok ? direType(a) + ' ' + e.op + ' ' + direType(b) + ' donne ' + t + (t === 'réel' && a !== b ? " : l'entier est converti en réel." : '.') : 'On ne peut pas calculer ' + direType(a) + ' ' + e.op + ' ' + direType(b) + '.');
        }
        case 'opr': { const a = exp(e.a), b = exp(e.b), ok = a !== ERR && b !== ERR; return pas(e, ok ? 'booléen' : ERR, 'B → E1 opr E2   { si aucun des deux n\'est erreur_de_type alors booléen sinon erreur_de_type }', ok ? 'Une comparaison donne un booléen.' : 'Un des deux côtés est en erreur : la comparaison aussi.'); }
        case 'log': { const a = exp(e.a), b = exp(e.b), ok = a === 'booléen' && b === 'booléen'; return pas(e, ok ? 'booléen' : ERR, 'B → B1 ' + e.op + ' B2   { si les deux sont booléens alors booléen sinon erreur_de_type }', ok ? 'Deux booléens donnent un booléen.' : '« ' + e.op + ' » demande deux booléens.'); }
        case 'non': { const a = exp(e.e), t = a === 'booléen' ? a : ERR; return pas(e, t, 'B → non B1   { B.type := B1.type }', t === ERR ? '« non » demande un booléen.' : 'Le contraire d\'un booléen est un booléen.'); }
      }
      throw new Error(e.t);
    }
    const verdict = (s, t, regle, texte) => { verdicts.push({ deb: s.deb, v: t }); photo({ deb: s.deb, fin: s.fin, type: t, regle, texte, erreur: t === ERR, instruction: true }); return t; };
    function inst(s) {
      if (s.t === 'aff') {
        const e = exp(s.e), v = cherche(s.v.v), ok = compatible(v, e);
        return verdict(s, ok ? 'vide' : ERR, 'I → id := E   { si compatible(chercher_type(id.entrée), E.type) alors vide sinon erreur_de_type }',
          ok ? (memeType(v, e) ? 'Même type des deux côtés (' + direType(v) + ')' : 'On range un entier dans un réel, il est converti') + ' : instruction correcte, type vide.' : v === ERR ? '« ' + s.v.v + " » n'est pas déclaré : erreur_de_type." : e === ERR ? "L'expression est en erreur, donc l'instruction aussi." : 'On ne peut pas ranger ' + direType(e) + ' dans ' + direType(v) + ' : erreur_de_type.');
      }
      if (s.t === 'bloc') { const r = s.l.map(inst); return r.every(x => x === 'vide') ? 'vide' : ERR; }
      if (s.t === 'si') {
        const b = exp(s.b), a = inst(s.a), c = s.s ? inst(s.s) : 'vide', ok = b === 'booléen' && a === 'vide' && c === 'vide';
        return verdict(s, ok ? 'vide' : ERR, s.s ? 'I → si B alors I1 sinon I2   { si B.type = booléen et I1.type = vide alors I2.type sinon erreur_de_type }' : 'I → si B alors I1   { si B.type = booléen alors I1.type sinon erreur_de_type }', ok ? 'Condition booléenne et branches correctes : vide.' : b !== 'booléen' ? 'La condition doit être booléenne, elle est ' + direType(b) + '.' : "Une branche est en erreur : l'erreur remonte.");
      }
      if (s.t === 'tq' || s.t === 'rep') {
        let b, a;
        if (s.t === 'tq') { b = exp(s.b); a = inst(s.a); } else { a = s.l.map(inst).every(x => x === 'vide') ? 'vide' : ERR; b = exp(s.b); }
        const ok = b === 'booléen' && a === 'vide';
        return verdict(s, ok ? 'vide' : ERR, s.t === 'tq' ? 'I → tant que B faire I1   { si B.type = booléen alors I1.type sinon erreur_de_type }' : "I → répéter L_I jusqu'à B ;   { si B.type = booléen alors L_I.type sinon erreur_de_type }", ok ? 'Condition booléenne et corps correct : vide.' : b !== 'booléen' ? 'La condition doit être booléenne, elle est ' + direType(b) + '.' : "Le corps est en erreur : l'erreur remonte.");
      }
      s.cas.forEach(c => inst(c.i)); inst(s.autre);
      return 'vide';
    }
    prog.l.forEach(inst);
    const faux = verdicts.filter(x => x.v === ERR).length;
    photo({ fini: true, erreur: faux > 0, texte: faux ? 'Terminé : ' + faux + (faux > 1 ? ' instructions sont' : ' instruction est') + ' en erreur de type.' : 'Terminé : tout le programme a un sens.' });
    return { etapes, verdicts, tab, correct: !faux };
  }

  /* ================= Notation postfixée : DDS et schéma de traduction ================= */
  function postfixe(texte) {
    const J = texte.match(/[A-Za-z0-9]+|[-+*/()]|\S/g) || [];
    let i = 0, k = 0;
    const faire = (s, e, o) => ({ s, e, ...o });
    const feuille = s => faire(s, []);
    function prim() {
      const j = J[i++];
      if (j === '(') { const e = somme(); if (J[i++] !== ')') throw new Error('Il manque une parenthèse fermante.'); return faire('Exp', [feuille('('), e, feuille(')')], { t: e.t, regle: ['Exp', '(', 'Exp1', ')'] }); }
      if (!j || !/^[A-Za-z0-9]+$/.test(j)) throw new Error(j ? 'On attendait un nombre ou une lettre, on lit « ' + j + ' ».' : 'Il manque un opérande à la fin.');
      return faire('Exp', [feuille(j)], { t: [j], regle: ['Exp', j], imprime: j });
    }
    const niveau = (ops, sous) => () => {
      let a = sous();
      while (ops.includes(J[i])) { const op = J[i++], b = sous(); a = faire('Exp', [a, feuille(op), b], { t: [...a.t, ...b.t, op], regle: ['Exp', 'Exp1', op, 'Exp2'], imprime: op }); }
      return a;
    };
    const produit = niveau(['*', '/'], prim), somme = niveau(['+', '-'], produit);
    if (!J.length) throw new Error('Tapez une expression, par exemple (5+9)*2.');
    const arbre = somme();
    if (i < J.length) throw new Error('On ne comprend pas « ' + J[i] + ' » à cet endroit.');
    const ordre = [];
    const num = n => { n.k = k++; n.e.forEach(num); };
    num(arbre);
    const post = n => { n.e.forEach(post); if (n.s === 'Exp') ordre.push(n); };
    post(arbre);
    return { arbre, ordre, resultat: arbre.t };
  }

  /* ================= Grammaires prêtes ================= */
  const GRAMMAIRES = {
    cours1: { nom: 'Cours, exemple 1 : + et *', ordre: ['id', '+', '*', '(', ')'], texte: 'E -> E + T | T\nT -> T * F | F\nF -> id | ( E )', mots: ['id + id * id', ') id * + id', '( id + id ) * id', 'id * ( id'] },
    cours2: { nom: 'Cours, exemple 2 : et, ou, non', ordre: ['id', 'et', 'ou', 'non', '(', ')'], texte: 'E -> E ou T | T\nT -> T et F | F\nF -> non F | ( E ) | id', mots: ['( id et id ) ou id', 'non id et ou id'] },
    td: { nom: 'TD : let … in', ordre: ['let', 'in', 'a', ';', '=', '+', '(', ')', 'id'], texte: 'Z -> let A in E\nA -> a = E ; A | ε\nR -> T | R + T\nE -> R | ε\nT -> id | ( E )', mots: ['let a = id ; in ( id + id )', 'let in id = id', 'let a = id in id'] },
    examen: { nom: 'Examen de janvier 2024', ordre: ['+', '*', '(', ')', '0', '1', 'nb', 'id'], texte: 'S -> NP | NP + S\nNP -> NPT * NP | NPT\nNPT -> ( S ) | 0 | 1 | nb | id', mots: ['( id + 1 ) * nb', 'nb + * ) + id', '( id + 1 ) * ( nb + id )'] },
    sinon: { nom: 'Cours : le sinon, pas LL(1)', ordre: ['a', 'b', 'e', 'i', 't'], texte: "S -> i E t S S' | a\nS' -> e S | ε\nE -> b", mots: ['i b t a e a', 'i b t a'] },
  };

  racine.Moteur = {
    EPS, FIN, decouper, grammaire, lireGrammaire, eliminerRecursivite, factoriser, preparer, recursiviteGauche, premierDe, ensembles, table, analyser, arbreLL, arbres, derivation,
    recursif, executerRecursif, AUTOMATES, OPREL, lexer, codeC, parser, traduire, executer, dire, fmt, typer, direType, postfixe, GRAMMAIRES, ecrire, suite
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = racine.Moteur;
})(typeof window !== 'undefined' ? window : globalThis);
