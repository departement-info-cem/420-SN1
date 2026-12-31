import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BLOC_CONVERSION, BLOC_PLUS, gesteFait, prochaineEtape } from "./etapes.ts";

const A = "rencontre1/types/tip-changement-de-type";
const B = "rencontre1/types/info-polymorphisme-des-operateurs";
const bloc = (ref) => ({ ref, masques: [], note: "", demi: false });

function depart(etroit = false) {
  return {
    ecran: "rencontre",
    mode: "organiser",
    aideMemoire: { version: 1, modifieLe: 0, sections: [{ id: "a-classer", theme: "a-classer", elements: [] }] },
    masquageOuvert: false,
    noteOuverte: false,
    deplace: false,
    recherche: { terme: "", nb: 0 },
    faites: new Set(),
    etroit,
  };
}
const trouver = (e, ref) => e.aideMemoire.sections.flatMap((s) => s.elements).find((x) => x.ref === ref);
function classer(e, ref, theme = "bases") {
  const b = trouver(e, ref);
  for (const s of e.aideMemoire.sections) s.elements = s.elements.filter((x) => x.ref !== ref);
  let s = e.aideMemoire.sections.find((x) => x.theme === theme);
  if (!s) e.aideMemoire.sections.push((s = { id: theme, theme, elements: [] }));
  s.elements.push(b);
}

/** Fait le geste montré par le guide. */
function agir(e, etape) {
  const ref = etape.cible.includes(A) ? A : B;
  if (etape.cible.includes("data-am-id")) e.aideMemoire.sections[0].elements.push(bloc(ref));
  else if (etape.cible.includes("onglet-feuille")) e.ecran = "feuille";
  else if (etape.cible.includes("onglet-rencontre")) e.ecran = "rencontre";
  else if (etape.cible.includes('"classer"') || etape.cible.includes("deplacer-vers")) classer(e, ref);
  else if (etape.cible.includes('"masquer"')) e.masquageOuvert = true;
  else if (etape.cible.includes("nth-child")) trouver(e, A).masques = ["1"];
  else if (etape.cible.includes("masquage-termine")) e.masquageOuvert = false;
  else if (etape.cible.includes('"note"')) e.noteOuverte = true;
  else if (etape.cible.includes("textarea")) trouver(e, A).note = "Piège";
  else if (etape.cible.includes("largeur")) trouver(e, ref).demi = true;
  else if (etape.cible.includes("poignee")) e.deplace = true;
  else if (etape.cible.includes("mode-consulter")) e.mode = "consulter";
  else if (etape.cible.includes("mode-organiser")) e.mode = "organiser";
  else if (etape.cible.includes("recherche")) e.recherche = { terme: "float", nb: 1 };
  else assert.fail(`geste inconnu : ${etape.cible}`);
}

function suivre(e) {
  const cles = [];
  for (let n = 0; n < 40; n++) {
    const etape = prochaineEtape(e, A, B);
    if (!etape) return cles;
    if (gesteFait(etape.etape, e, A, B) || etape.bouton?.pret) {
      e.faites.add(etape.etape);
      continue;
    }
    cles.push(etape.cle);
    agir(e, etape);
  }
  return assert.fail(`le guide tourne en rond : ${cles.join(", ")}`);
}

test("suivre le guide mène à la fin, chaque geste une seule fois", () => {
  const cles = suivre(depart());
  assert.deepEqual(cles, [
    "epinglerA", "epinglerB", "ouvrir", "classerA", "classerB", "masquer", "masquer:choisir", "masquer:terminer",
    "noter", "noter:ecrire", "cote:a", "cote:b", "deplacer", "consulter", "rechercher",
  ]);
});

test("écran étroit : pas d'étape côte à côte", () => {
  const cles = suivre(depart(true));
  assert.ok(!cles.some((c) => c.startsWith("cote")));
  assert.equal(prochaineEtape(depart(true), A, B).total, 10);
});

test("un bloc retiré : le guide revient le faire épingler", () => {
  const e = depart();
  suivre(e);
  e.aideMemoire.sections.forEach((s) => (s.elements = s.elements.filter((x) => x.ref !== B)));
  assert.equal(prochaineEtape(e, A, B).cle, "epinglerB:retour");
  assert.deepEqual(suivre(e), ["epinglerB:retour", "epinglerB", "classerB:feuille", "classerB:mode", "classerB"]);
});

test("blocs dans deux sections : le guide les fait regrouper", () => {
  const e = depart();
  e.ecran = "feuille";
  e.faites.add("ouvrir");
  e.aideMemoire.sections[0].elements.push(bloc(A), bloc(B));
  classer(e, A);
  classer(e, B, "autre");
  assert.equal(prochaineEtape(e, A, B).cle, "classerB:rejoindre");
});

test("les blocs de l'exemple existent encore dans la rencontre 1", () => {
  assert.match(A, BLOC_CONVERSION);
  assert.match(B, BLOC_PLUS);
  const page = readFileSync(new URL("../../../../docs/01-cours/01-rencontre1.mdx", import.meta.url), "utf8").replace(/\r/g, "");
  const types = page.slice(page.indexOf('<TabItem value="types"'), page.indexOf('<TabItem value="variables"'));
  assert.match(types, /:::\w+ Polymorphisme des opérateurs\n/);
  // Le guide fait masquer le 2ᵉ paragraphe et rechercher « float ».
  const conversion = types.match(/:::\w+ Changement de type\n([\s\S]*?)\n\s*:::/)?.[1] ?? "";
  assert.match(conversion.trim().split(/\n\s*\n/)[1], /^\s*Voici quelques exemples/);
  assert.match(conversion, /float/);
});
