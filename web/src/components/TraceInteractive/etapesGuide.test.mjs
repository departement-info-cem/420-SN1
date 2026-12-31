import assert from "node:assert/strict";
import test from "node:test";
import { corriger, ligneVide, nettoyerCode, nouvelId, porteeVide, sauvegardeNeuve } from "./correction.ts";
import { EXEMPLES } from "./exemples.ts";
import { guideOffert, prochaineEtape } from "./etapesGuide.ts";

const code = 'a = 10\nb = a * 2\na = 5\nprint(f"{a} {b}")';
const trace = {
  id: "t",
  titre: "t",
  code,
  portees: [{ nom: "globale", variables: ["a", "b"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["10"] }, explication: "un" },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["10", "20"] }, explication: "deux" },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["5", "20"] }, explication: "trois" },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["5", "20"] }, affichage: "5 20", explication: "quatre" },
  ],
};

/** Fait le geste demandé, avec la réponse du guide, comme l'interface (« Recopier la ligne précédente » au choix). */
function agir(s, e, recopier) {
  const reponse = e.reponse?.match(/`([^`]*)`/)?.[1] ?? "";
  const c = e.cible;
  const colonnes = s.portees.flatMap((p) => p.variables);
  if (c.type === "ajouterVariable") s.portees.find((p) => p.id === c.portee).variables.push({ id: nouvelId(), nom: "" });
  else if (c.type === "ajouterPortee") s.portees.push(porteeVide());
  else if (c.type === "entete") [...s.portees, ...colonnes].find((x) => x.id === c.id).nom = reponse;
  else if (c.type === "supprimerLigne") s.lignes.splice(c.r, 1);
  else if (c.type === "code") {
    const l = s.lignes[c.r];
    if (!l.ligne) l.ligne = String(c.ligne);
    else s.lignes.splice(c.r + 1, 0, { ...ligneVide(), ...(recopier && { contexte: l.contexte, valeurs: { ...l.valeurs } }), ligne: String(c.ligne) });
  } else if (c.type === "case") {
    const l = s.lignes[c.r];
    if (c.c === 0) l.ligne = reponse;
    else if (c.c === 1) l.contexte = reponse;
    else if (c.c === colonnes.length + 2) l.affichage = reponse;
    else l.valeurs[colonnes[c.c - 2].id] = reponse;
  }
}
const etape = (s) => prochaineEtape(trace, code, s.portees, s.lignes);
function terminer(s, recopier = true) {
  const cles = [];
  for (let e = etape(s); e.cible.type !== "valider"; e = etape(s)) {
    cles.push(e.cle);
    assert.ok(cles.length < 60, `le guide tourne en rond : ${cles.slice(-4)}`);
    agir(s, e, recopier);
  }
  return cles;
}

for (const recopier of [true, false]) {
  test(`suivre le guide donne une trace parfaite (recopier : ${recopier})`, () => {
    const s = sauvegardeNeuve();
    const cles = terminer(s, recopier);
    assert.equal(corriger(trace, s.portees, s.lignes).total, 2);
    assert.equal(cles.some((c) => c.includes("copie")), !recopier);
  });
}

test("une case effacée ou erronée ramène le guide sur elle", () => {
  const s = sauvegardeNeuve();
  terminer(s);
  const [a, b] = s.portees[0].variables;
  s.lignes[1].valeurs[b.id] = "";
  assert.equal(etape(s).cle, "l1-valeur-b");
  assert.equal(etape(s).erreur, undefined);
  s.lignes[1].valeurs[b.id] = "30";
  assert.match(etape(s).erreur, /30/);
  assert.match(etape(s).indice, /10 \* 2/);
  s.lignes[1].valeurs[b.id] = "20";
  s.lignes[2].valeurs[a.id] = "10"; // ancienne valeur recopiée : pas encore une erreur
  assert.equal(etape(s).cle, "l2-valeur-a");
  assert.equal(etape(s).erreur, undefined);
  s.lignes[2].valeurs[a.id] = "5.0"; // même tolérance que la correction
  assert.equal(etape(s).cible.type, "valider");
});

test("mauvais numéro, valeur trop tôt, ligne en trop", () => {
  const s = sauvegardeNeuve();
  terminer(s);
  const b = s.portees[0].variables[1];
  s.lignes[0].valeurs[b.id] = "20";
  assert.equal(etape(s).cle, "l0-vide-b");
  s.lignes[0].ligne = "2";
  assert.equal(etape(s).cle, "l0-numero");
  s.lignes[0] = { ...s.lignes[0], ligne: "1", valeurs: { ...s.lignes[0].valeurs, [b.id]: "" } };
  s.lignes.push({ ...s.lignes[3], ligne: "", affichage: "" });
  assert.deepEqual(etape(s).cible, { type: "supprimerLigne", r: 4 });
});

test("premier script (R02) : commentaires, ligne sans effet, print d'un texte et d'un calcul", () => {
  const code = '# commentaire\nprint("allo")\n6 / 2\nprint(4 / 5 * (9 + 6))\nx = 6';
  const e = (ligne, x, affichage) => ({ ligne, contexte: "globale", valeurs: x ? { globale: [x] } : {}, affichage });
  const t = { id: "s", titre: "s", code, portees: [{ nom: "globale", variables: ["x"] }], etapes: [e(2, null, "allo"), e(3), e(4, null, "12.0"), e(5, "6")] };
  const s = sauvegardeNeuve();
  const indices = {};
  let etape;
  for (let i = 0; (etape = prochaineEtape(t, code, s.portees, s.lignes)).cible.type !== "valider"; i++) {
    assert.ok(i < 30);
    indices[etape.cle] = etape.indice;
    if (etape.cle === "l0-ligne") assert.match(etape.consigne, /ignore les commentaires/);
    agir(s, etape, true);
  }
  assert.equal(corriger(t, s.portees, s.lignes).total, 2);
  assert.match(indices["l0-affichage"], /entre les guillemets/);
  assert.match(indices["l2-affichage"], /entre les parenthèses/);
  assert.match(indices["l3-valeur-x"], /écrite à droite/);
});

for (const [nom, t] of Object.entries(EXEMPLES)) {
  for (const recopier of [true, false]) {
    test(`exemple « ${nom} » : trace parfaite (recopier : ${recopier})`, () => {
      const c = nettoyerCode(t.code);
      const s = sauvegardeNeuve();
      const vues = {};
      let e;
      for (let i = 0; (e = prochaineEtape(t, c, s.portees, s.lignes)).cible.type !== "valider"; i++) {
        assert.ok(i < 150, `le guide tourne en rond : ${e.cle}`);
        vues[e.cle] = e;
        agir(s, e, recopier);
      }
      assert.equal(corriger(t, s.portees, s.lignes).total, 2);
      if (process.env.VOIR && recopier) for (const x of Object.values(vues)) console.log(`${x.cle} | ${x.titre} | ${x.consigne} | ${x.indice ?? ""} | ${x.reponse ?? ""}`);
      if (nom === "condition") {
        assert.match(vues["l1-ligne"].consigne, /teste une condition/);
        assert.match(vues["l2-ligne"].consigne, /`a > 100`, donc `42 > 100`, vaut `False`.*`elif`/);
        assert.match(vues["l3-ligne"].consigne, /`42 > 10`, vaut `True`/);
        assert.match(vues["l4-ligne"].consigne, /saute tous les `elif` et `else`/);
        assert.match(vues["l5-ligne"].consigne, /bloc du `else`.*ne le note pas/);
      }
      if (nom === "tantQue") {
        assert.match(vues["l2-ligne"].consigne, /`0 < 2`, vaut `True`/);
        assert.match(vues["l4-ligne"].consigne, /remonte à la ligne du `while`/);
        assert.match(vues["l8-ligne"].consigne, /`2 < 2`, vaut `False`.*sort de la boucle/);
      }
      if (nom === "pour") {
        assert.match(vues["l0-boucle-j"].consigne, /première valeur/);
        assert.match(vues["l2-ligne"].consigne, /remonte à la ligne du `for`/);
        assert.match(vues["l2-boucle-j"].consigne, /prochaine valeur/);
        if (!recopier) assert.match(vues["l4-boucle-j"].consigne, /garde sa dernière valeur/);
        assert.match(vues["l5-ligne"].consigne, /plus de valeur/);
      }
      if (nom !== "fonctions") return;
      assert.match(vues["l2-ligne"].consigne, /appelle\*\* `affiche_resultat`/);
      assert.match(vues["l5-parametre-carre.n"].consigne, /reçoit/);
      if (recopier) assert.match(vues["l5-vide-affiche_resultat.a"].consigne, /pas accessible/);
      if (recopier) assert.match(vues["l6-vide-carre.n"].consigne, /n'existe plus/);
      assert.match(vues["l6-ligne"].consigne, /revient à la ligne de l'appel/);
      assert.match(vues["l6-reprise-affiche_resultat.b"].consigne, /reprend là où elle était/);
      assert.match(vues["l8-valeur-affiche_resultat.total"].indice, /carre\(2\) \+ carre\(3\)/);
    });
  }
}

test("structures imbriquées : if dans un for, break", () => {
  const code = "for n in [1, 5]:\n    if n > 3:\n        break\n    else:\n        print(n)\nprint('fin')";
  const e = (ligne, n, affichage) => ({ ligne, contexte: "globale", valeurs: { globale: [n] }, affichage });
  const t = { id: "s", titre: "s", code, portees: [{ nom: "globale", variables: ["n"] }], etapes: [e(1, "1"), e(2, "1"), e(5, "1", "1"), e(1, "5"), e(2, "5"), e(3, "5"), e(6, "5", "fin")] };
  const s = sauvegardeNeuve();
  const titres = {};
  let etape;
  for (let i = 0; (etape = prochaineEtape(t, code, s.portees, s.lignes)).cible.type !== "valider"; i++) {
    assert.ok(i < 40);
    titres[etape.cle] = etape.titre;
    agir(s, etape, true);
  }
  assert.equal(corriger(t, s.portees, s.lignes).total, 2);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => titres[`l${i}-ligne`]), ["Entrer dans la boucle", "Entrer dans le else", "Remonter à la boucle", "Entrer dans la boucle", "Entrer dans le bloc", "Sortir de la boucle"]);
});

test("offert pour les fonctions, les conditions et les boucles, pas pour les autres structures", () => {
  assert.ok(guideOffert(trace));
  for (const t of Object.values(EXEMPLES)) assert.ok(guideOffert(t));
  assert.ok(!guideOffert({ ...trace, code: "try:\n    x = 1\nexcept ValueError:\n    x = 2" }));
});
