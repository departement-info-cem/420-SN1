// Tests de l'import des évaluations et de la correction automatique. Lancer : npm run test:evaluations (dans web/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ecrireEvaluation, lireEvaluation } from "./importation.ts";
import { bilan, detailNotes, formaterNote, lireNote } from "./correction.ts";
import { colonnesANommer } from "../TraceInteractive/correction.ts";
import { estEnClasse } from "./contexte.ts";
import { seanceDuLocal, seancePourEtudiant, seancesAEssayer } from "./seances.ts";
import { delaiSignal, ECART_PRESENCE, ECART_PROGRESSION, INACTIVE_APRES, suivre } from "./suivi.ts";
import { elementVu, estRepondu, matriculeDe, nombreVersions, totalPoints, versionPour } from "./types.ts";

const fichier = {
  id: "r04",
  titre: "Contrôle : conditions",
  categorie: "controle",
  nature: "sommative",
  consignes: "Réponds à tout.",
  dureeMin: 15,
  elements: [
    { type: "question", id: "q1", points: 1, enonce: "Qu'affiche ce code ?", code: "print('B')", reponse: "B", acceptees: ["b"], explication: "…" },
    { type: "question", id: "q2", points: 1, reponse: "True" },
    {
      type: "trace",
      id: "t1",
      points: 2,
      code: "a = 4\nb = a * 2\nprint(a, b)",
      portees: [{ nom: "globale", variables: ["a", "b"] }],
      etapes: [
        { ligne: 1, contexte: "globale", valeurs: { globale: ["4", null] } },
        { ligne: 2, contexte: "globale", valeurs: { globale: ["4", "8"] } },
        { ligne: 3, contexte: "globale", valeurs: { globale: ["4", "8"] }, affichage: "4 8" },
      ],
    },
    { type: "code", id: "c1", points: 5, enonce: "Écris le programme.", solution: "print(1)" },
  ],
};

test("séances simultanées : chacun·e va vers la sienne", () => {
  const s = (id, par, groupes, hote, lanceLe, statut = "active") => ({ id, evaluation: "r02", par, groupes, hote, statut, lanceLe });
  const a = s("a", "prof.a", ["1010", "1020"], "10.0.12.5", 1);
  const b = s("b", "prof.b", ["1030"], "10.0.12.6", 2);
  const toutes = [a, b];
  const id = (x) => x?.id ?? null;
  // Connecté·e : par groupe, quelle que soit la dernière séance lancée.
  assert.equal(id(seancePourEtudiant(toutes, "1020", null)), "a");
  assert.equal(id(seancePourEtudiant(toutes, "1030", null)), "b");
  assert.equal(id(seancePourEtudiant(toutes, "1040", null)), null, "autre groupe : pas dérangé");
  assert.equal(id(seancePourEtudiant(toutes, undefined, null)), null);
  // Rattrapage : la séance rejointe avec le code prime; une séance terminée est oubliée.
  assert.equal(id(seancePourEtudiant(toutes, "1010", "b")), "b");
  assert.equal(id(seancePourEtudiant(toutes, "1010", "ancienne")), "a");
  // Une séance clôturée ne masque pas une séance active du même groupe.
  assert.equal(id(seancePourEtudiant([s("c", "prof.c", ["1010"], "", 9, "cloture"), a], "1010", null)), "a");
  // Avant la connexion : par adresse du local.
  assert.equal(id(seanceDuLocal(toutes, "10.0.12.5")), "a");
  assert.equal(id(seanceDuLocal(toutes, "10.0.12.6")), "b");
  assert.equal(id(seanceDuLocal(toutes, "10.0.12.7")), null);
  assert.equal(id(seanceDuLocal([s("l", "p", [], "localhost", 1)], "10.0.12.7")), "l", "lancée sur le serveur même : adresse inconnue");
  assert.equal(id(seanceDuLocal([s("f", "p", [], "10.0.12.5", 1, "cloture")], "10.0.12.5")), null);
  // Code tapé : sa séance d'abord, puis les autres, jamais une séance clôturée.
  assert.deepEqual(seancesAEssayer(toutes, a).map(id), ["a", "b"]);
  assert.deepEqual(seancesAEssayer([...toutes, s("f", "p", [], "", 3, "cloture")], null).map(id), ["b", "a"]);
});

test("suivi d'une machine : écrit ce qui change, sinon de loin en loin", () => {
  const s = (repondus, etat = "en-cours") => ({ etat, repondus, total: 8 });
  const envoi = (signal, echec = false) => ({ signal, le: 1000, echec });
  assert.equal(delaiSignal(null, s(0), 5000), 0, "premier signalement tout de suite");
  assert.equal(delaiSignal(envoi(s(0, "attente-code")), s(0), 1000), 0, "code accepté : tout de suite");
  assert.equal(delaiSignal(envoi(s(5)), s(6), 6000), ECART_PROGRESSION - 5000);
  assert.equal(delaiSignal(envoi(s(5)), s(6), 60_000), 0, "changement longtemps après : tout de suite");
  assert.equal(delaiSignal(envoi(s(6)), s(6), 1000), ECART_PRESENCE, "taper sans changer la progression n'écrit rien");
  assert.equal(delaiSignal(envoi(s(6), true), s(6), 1000), ECART_PROGRESSION, "envoi refusé : réessayé plus tôt");
  assert.ok(INACTIVE_APRES >= 2 * ECART_PRESENCE);
});

test("suivi d'une machine : 20 minutes simulées", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  const envois = [];
  let accepte = true;
  const envoyer = async (s) => (envois.push([Date.now() - 1_000_000, s.repondus]), accepte);
  const avancer = async (secondes) => {
    for (let i = 0; i < secondes; i++) {
      t.mock.timers.tick(1000);
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  const dernier = { current: null };
  let arreter = suivre(dernier, { etat: "en-cours", repondus: 0, total: 8 }, envoyer);
  await avancer(5);
  // Deux réponses coup sur coup : un seul envoi, avec la dernière valeur.
  for (const n of [1, 2]) {
    arreter();
    arreter = suivre(dernier, { etat: "en-cours", repondus: n, total: 8 }, envoyer);
    await avancer(2);
  }
  await avancer(20);
  assert.deepEqual(envois.map((e) => e[1]), [0, 2]);
  // Une réponse toutes les 2 min 30 s, puis plus rien.
  for (const n of [3, 4, 5, 6, 7, 8]) {
    arreter();
    arreter = suivre(dernier, { etat: "en-cours", repondus: n, total: 8 }, envoyer);
    await avancer(150);
  }
  await avancer(271);
  assert.ok(envois.length >= 12 && envois.length <= 18, `${envois.length} envois en 20 min`);
  const ecarts = envois.slice(1).map((e, i) => e[0] - envois[i][0]);
  assert.ok(Math.max(...ecarts) <= ECART_PRESENCE + 1000 && Math.min(...ecarts) >= ECART_PROGRESSION);
  // Un refus est réessayé après 15 s; l'arrêt coupe tout.
  accepte = false;
  await avancer(150);
  const n = envois.length;
  await avancer(31);
  assert.ok(envois.length - n >= 2);
  arreter();
  const fin = envois.length;
  await avancer(300);
  assert.equal(envois.length, fin);
  t.diagnostic(`${n} envois`);
});

test("import : le contenu ne contient aucune réponse, le corrigé les contient toutes", () => {
  const e = lireEvaluation(JSON.stringify(fichier));
  const contenu = JSON.stringify(e.contenu);
  for (const secret of ['"reponse"', '"acceptees"', '"explication"', '"etapes"', '"solution"', '"portees"']) {
    assert.ok(!contenu.includes(secret), `le contenu ne doit pas contenir ${secret}`);
  }
  assert.equal(e.corrige.elements.q1.reponse, "B");
  assert.equal(e.corrige.elements.t1.etapes.length, 3);
  assert.equal(e.corrige.elements.c1.solution, "print(1)");
  assert.equal(e.contenu.revelerReponses, true, "un contrôle révèle les réponses par défaut");
});

test("import puis export redonne le même fichier", () => {
  const e = lireEvaluation(JSON.stringify(fichier));
  assert.deepEqual(lireEvaluation(ecrireEvaluation(e)), e);
});

test("import : erreurs lisibles et toutes listées", () => {
  const mauvais = { ...fichier, id: "R 04", categorie: "examen", elements: [{ type: "question", id: "q1", points: 0 }, { type: "autre", id: "q1", points: 1 }] };
  assert.throws(() => lireEvaluation(JSON.stringify(mauvais)), (e) => {
    assert.match(e.message, /« id »/);
    assert.match(e.message, /« categorie »/);
    assert.match(e.message, /« points »/);
    assert.match(e.message, /« reponse » obligatoire/);
    assert.match(e.message, /déjà utilisé/);
    assert.match(e.message, /« type »/);
    return true;
  });
  assert.throws(() => lireEvaluation("{ pas du json"), /JSON valide/);
  assert.throws(() => lireEvaluation(JSON.stringify({ ...fichier, elements: [{ ...fichier.elements[1], choix: ["True", "False"] }] })), /à choix/);
});

const portees = [{ id: "p", nom: "globale", variables: [{ id: "va", nom: "a" }, { id: "vb", nom: "b" }] }];
const lignesParfaites = [
  { ligne: "1", contexte: "globale", valeurs: { va: "4", vb: "" }, affichage: "" },
  { ligne: "2", contexte: "globale", valeurs: { va: "4", vb: "8" }, affichage: "" },
  { ligne: "3", contexte: "globale", valeurs: { va: "4", vb: "8" }, affichage: "4 8" },
];

test("correction : questions, trace parfaite et code à corriger", () => {
  const e = lireEvaluation(JSON.stringify(fichier));
  const reponses = {
    q1: { type: "question", texte: " b " },
    q2: { type: "question", texte: "False" },
    t1: { type: "trace", portees, lignes: lignesParfaites },
    c1: { type: "code", code: "print(1)" },
  };
  const b = bilan(e.contenu.elements, e.corrige.elements, reponses);
  assert.deepEqual(b.elements.map((n) => n.retenue), [1, 0, 2, null]);
  assert.equal(b.total, 3);
  assert.equal(b.max, 9);
  assert.equal(b.maxNote, 4, "pointage montré à l'étudiant·e : sans le code à corriger (5 points)");
  assert.equal(b.aCorriger, 1);
});

test("correction : la note manuelle remplace la note automatique et compte comme ajustée", () => {
  const e = lireEvaluation(JSON.stringify(fichier));
  const reponses = { q1: { type: "question", texte: "x" } };
  const b = bilan(e.contenu.elements, e.corrige.elements, reponses, { q1: { points: 0.5 }, c1: { points: 4 } });
  assert.equal(b.elements[0].auto, 0);
  assert.equal(b.elements[0].retenue, 0.5);
  assert.equal(b.ajustees, 1, "le code corrigé à la main n'est pas un ajustement");
  assert.equal(b.aCorriger, 0);
  assert.equal(b.total, 4.5, "élément sans réponse : 0");
});

test("utilitaires : notes, matricule, éléments répondus, contexte en classe", () => {
  assert.equal(formaterNote(12.5), "12,5");
  assert.equal(formaterNote(null), "?");
  assert.equal(lireNote("2,5"), 2.5);
  assert.equal(lireNote(""), null);
  assert.ok(Number.isNaN(lireNote("abc")));
  assert.equal(matriculeDe("2412345@cegepmontpetit.ca"), "2412345");
  assert.equal(estRepondu({ type: "code" }, { type: "code", code: "  " }), false);
  assert.equal(estRepondu({ type: "trace" }, { type: "trace", portees, lignes: [{ ligne: "1", contexte: "", valeurs: {}, affichage: "" }] }), true);
  for (const h of ["localhost", "127.0.0.1", "10.0.12.5", "192.168.2.90", "[::1]", "poste.localhost"]) assert.ok(estEnClasse(h), h);
  for (const h of ["info.cegepmontpetit.ca", "example.com", "300.1.1.1"]) assert.ok(!estEnClasse(h), h);
});

const trace = (corrige) => ({
  type: "trace",
  portees: corrige.portees.map((p, i) => ({ id: `p${i}`, nom: p.nom, variables: p.variables.map((v) => ({ id: `${p.nom}.${v}`, nom: v })) })),
  lignes: corrige.etapes.map((x) => ({
    ligne: String(x.ligne),
    contexte: x.contexte,
    valeurs: Object.fromEntries(corrige.portees.flatMap((p) => p.variables.map((v, i) => [`${p.nom}.${v}`, x.valeurs[p.nom]?.[i] ?? ""]))),
    affichage: x.affichage ?? "",
  })),
});

// Contrôle inventé à trois versions (les vrais contenus sont dans le dépôt privé, voir plus bas).
const troisVersions = {
  ...fichier,
  elements: [1, 2].map((n) => ({
    type: "question",
    id: `q${n}`,
    points: 1,
    variantes: ["a", "b", "c"].map((l) => ({ code: `print("${l}${n}", end=" ")`, reponse: `${l}${n} ` })),
  })),
};

test("versions : chaque étudiant·e a une version stable, et la correction suit sa version", () => {
  const e = lireEvaluation(JSON.stringify(troisVersions));
  assert.equal(nombreVersions(e.contenu.elements), 3);
  assert.ok(!JSON.stringify(e.contenu).includes('"reponse"'), "aucune réponse dans le contenu, même dans les versions");
  assert.deepEqual(lireEvaluation(ecrireEvaluation(e)), e, "import puis export identiques");
  const v = versionPour("uid-alice", "r04", 3);
  assert.equal(versionPour("uid-alice", "r04", 3), v, "stable");
  const reparties = new Set(Array.from({ length: 60 }, (_, i) => versionPour(`uid-${i}`, "r04", 3)));
  assert.deepEqual([...reparties].sort(), [0, 1, 2], "les trois versions sont distribuées");
  // Réponses exactes de la version 2 : tous les points avec la version 2, aucun avec la version 1.
  const reponses = { q1: { type: "question", texte: "b1" }, q2: { type: "question", texte: "b2" } };
  assert.equal(bilan(e.contenu.elements, e.corrige.elements, reponses, {}, 1).total, 2);
  assert.equal(bilan(e.contenu.elements, e.corrige.elements, reponses, {}, 0).total, 0);
  // La question vue par l'étudiant·e est celle de sa version.
  assert.equal(elementVu(e.contenu.elements[0], 2).code, 'print("c1", end=" ")');
});

test("code préalable (données communes) : gardé à l'import et à l'export", () => {
  const e = lireEvaluation(JSON.stringify({ ...fichier, elements: [{ ...fichier.elements[0], prealable: "x = 1" }, { ...troisVersions.elements[1], prealable: "y = 2" }] }));
  assert.deepEqual(e.contenu.elements.map((x) => x.prealable), ["x = 1", "y = 2"]);
  assert.deepEqual(lireEvaluation(ecrireEvaluation(e)), e);
});

test("affichage sur plusieurs lignes et code de départ", () => {
  const e = lireEvaluation(
    JSON.stringify({
      ...fichier,
      elements: [
        { type: "question", id: "q1", points: 2, code: "print(1)\nprint(2)", reponse: "1\n2" },
        { type: "code", id: "c1", points: 3, enonce: "Affiche la somme.", depart: "nombres = [1, 2]", solution: "print(sum(nombres))" },
      ],
    }),
  );
  const note = (texte) => bilan(e.contenu.elements, e.corrige.elements, { q1: { type: "question", texte } }).elements[0].retenue;
  assert.equal(note("1\n2\n"), 2);
  assert.equal(note("1 2"), 0);
  // Le code de départ est dans le contenu; le laisser tel quel ne compte pas comme une réponse.
  const c1 = e.contenu.elements[1];
  assert.equal(c1.depart, "nombres = [1, 2]");
  assert.equal(estRepondu(c1, { type: "code", code: c1.depart }), false);
  assert.equal(estRepondu(c1, { type: "code", code: `${c1.depart}\nprint(3)` }), true);
});

test("exemple-controle.json s'importe, et une trace exacte vaut tous ses points", () => {
  const e = lireEvaluation(readFileSync(new URL("./exemple-controle.json", import.meta.url), "utf8"));
  assert.equal(totalPoints(e.contenu.elements), 9);
  const b = bilan(e.contenu.elements, e.corrige.elements, { t1: trace(e.corrige.elements.t1) });
  assert.equal(b.elements.find((n) => n.id === "t1").retenue, 2);
});

test("export : note de chaque élément, point décimal, « ? » si le code n'est pas corrigé", () => {
  const e = lireEvaluation(JSON.stringify(fichier));
  const detail = (correction) => detailNotes(bilan(e.contenu.elements, e.corrige.elements, { q1: { type: "question", texte: "B" } }, correction));
  assert.match(detail({}), /^q1 : 1\/1, q2 : 0\/1, t1 : 0\/2, c1 : \?\/\d+$/);
  assert.match(detail({ q2: { points: 0.75 }, c1: { points: 1.5 } }), /^q1 : 1\/1, q2 : 0\.75\/1, t1 : 0\/2, c1 : 1\.5\/\d+$/);
});

test("trace : colonnes remplies sans nom de variable ou de portée", () => {
  const portees = [
    { id: "p1", nom: "globale", variables: [{ id: "a", nom: "a" }, { id: "b", nom: " " }, { id: "vide", nom: "" }, { id: "n", nom: "5" }] },
    { id: "p2", nom: "", variables: [{ id: "x", nom: "x" }] },
  ];
  const noms = [{ nom: "globale", variables: ["a", "b", "x"] }];
  const ligne = (valeurs) => ({ ligne: "1", contexte: "globale", valeurs, affichage: "" });
  assert.deepEqual(colonnesANommer(noms, portees, [ligne({ a: "1", b: "2", n: "5" }), ligne({ x: "3", vide: " " })]), ["b", "n", "x"]);
  assert.deepEqual(colonnesANommer(noms, portees, [ligne({ a: "1" })]), []);
  // Nom mal écrit, ou variable d'une autre portée.
  const faute = [{ id: "p1", nom: "globale", variables: [{ id: "a", nom: "aa" }] }];
  assert.deepEqual(colonnesANommer(noms, faute, [ligne({ a: "1" })]), ["a"]);
});

// Vrais contenus (questions ET réponses) : dépôt privé 420-SN1-prof, dossier evaluations/, jamais dans ce dépôt public.
// Vérifiés seulement si les deux dépôts sont côte à côte (ou si EVALUATIONS_DIR donne le dossier).
const PRIVE = process.env.EVALUATIONS_DIR ?? fileURLToPath(new URL("../../../../../420-SN1-prof/evaluations/", import.meta.url));
test("contenus du dépôt privé : import, export, aucune réponse dans le contenu", { skip: !existsSync(PRIVE) && "420-SN1-prof absent" }, () => {
  const fichiers = readdirSync(PRIVE).filter((f) => f.endsWith(".json"));
  assert.ok(fichiers.length > 0);
  for (const f of fichiers) {
    const e = lireEvaluation(readFileSync(join(PRIVE, f), "utf8"));
    assert.equal(`${e.id}.json`, f);
    assert.ok(!/"(solution|etapes|reponse|acceptees|grille)"/.test(JSON.stringify(e.contenu)), `${f} : aucune réponse dans le contenu`);
    assert.deepEqual(lireEvaluation(ecrireEvaluation(e)), e, `${f} : import puis export identiques`);
    if (e.contenu.categorie === "controle") {
      for (const [id, c] of Object.entries(e.corrige.elements)) {
        for (const v of c.variantes ?? [c]) assert.ok(v.explication, `${f} : ${id} sans explication`);
      }
    }
    for (const x of e.contenu.elements.filter((y) => y.type === "trace")) {
      const b = bilan([x], e.corrige.elements, { [x.id]: trace(e.corrige.elements[x.id]) });
      assert.equal(b.total, x.points, `${f} : ${x.id}`);
    }
  }
});
