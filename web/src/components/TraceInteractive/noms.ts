/**
 * Noms offerts dans le tableau de trace : les portées d'un programme Python (« globale » et ses fonctions) et les
 * variables qui existent dans chacune. Tout est déduit du CODE, jamais de la solution : pendant une évaluation,
 * la solution n'est pas dans le navigateur.
 *
 * Analyse volontairement simple (pas un vrai analyseur Python), mais les noms produits par le traceur du cours
 * (scripts/trace_python.py) doivent tous s'y trouver : noms.test.mjs le vérifie pour toutes les traces du site, et
 * l'éditeur d'évaluations refuse un programme dont un nom manquerait (Evaluations/traceAuto.ts).
 */
export interface NomsPortee {
  nom: string;
  /** Paramètres d'abord, puis les variables dans l'ordre du code. */
  variables: string[];
}

interface Espace {
  nom: string;
  /** Retrait de la ligne `def` : la fonction se termine à la première ligne qui n'est pas plus en retrait. */
  retrait: number;
  parent: Espace | null;
  variables: Set<string>;
  /** Noms déclarés `global` ou `nonlocal` : ils n'appartiennent pas à cette portée. */
  exterieures: Set<string>;
  utilises: Set<string>;
}

const JETON =
  /(?<commentaire>#[^\n]*)|(?<chaine>(?:\b[rbfuRBFU]{1,2})?(?:"""(?:\\[\s\S]|[^\\])*?"""|'''(?:\\[\s\S]|[^\\])*?'''|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'))|(?<suite>\\\r?\n)|(?<fin>\r?\n)|(?<nom>[\p{L}_][\p{L}\p{N}_]*)|(?<nombre>\d[\w.]*)|(?<op>\*\*=|\/\/=|>>=|<<=|:=|[-+*/%&|^@=!<>]=|->|\S)/gu;

const MOTS_CLES = new Set(
  "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "),
);
const estNom = (j: string | undefined): j is string => !!j && /^[\p{L}_]/u.test(j) && !MOTS_CLES.has(j);
const OUVRE = "([{";
const FERME = ")]}";

/** Lignes logiques (une instruction répartie sur plusieurs lignes n'en fait qu'une), en jetons; une chaîne devient `""`. */
function lignesLogiques(code: string): { retrait: number; jetons: string[] }[] {
  const lignes: { retrait: number; jetons: string[] }[] = [];
  let courante: string[] = [];
  let retrait = 0;
  let profondeur = 0;
  const terminer = () => {
    if (courante.length) lignes.push({ retrait, jetons: courante });
    courante = [];
  };
  for (const m of code.matchAll(JETON)) {
    const g = m.groups!;
    if (g.commentaire !== undefined || g.suite !== undefined) continue;
    if (g.fin !== undefined) {
      if (profondeur <= 0) terminer();
      continue;
    }
    if (!courante.length) {
      const debut = code.lastIndexOf("\n", m.index! - 1) + 1;
      retrait = code.slice(debut, m.index).replace(/\t/g, "        ").length;
    }
    if (OUVRE.includes(m[0])) profondeur++;
    else if (FERME.includes(m[0])) profondeur--;
    courante.push(g.chaine !== undefined ? '""' : m[0]);
  }
  terminer();
  return lignes;
}

/** Découpe à chaque `separateur` qui n'est pas entre parenthèses, crochets ou accolades. */
function decouper(jetons: string[], separateur: string): string[][] {
  const parties: string[][] = [[]];
  let profondeur = 0;
  for (const j of jetons) {
    if (OUVRE.includes(j)) profondeur++;
    else if (FERME.includes(j)) profondeur--;
    if (j === separateur && profondeur === 0) parties.push([]);
    else parties[parties.length - 1].push(j);
  }
  return parties;
}

/** Indice du premier `:` qui termine un en-tête (`if …:`), en sautant ceux des `lambda` et des tranches. */
function finEntete(jetons: string[]): number {
  let profondeur = 0;
  let lambdas = 0;
  for (let i = 0; i < jetons.length; i++) {
    const j = jetons[i];
    if (OUVRE.includes(j)) profondeur++;
    else if (FERME.includes(j)) profondeur--;
    else if (profondeur === 0 && j === "lambda") lambdas++;
    else if (profondeur === 0 && j === ":" && lambdas-- <= 0) return i;
  }
  return -1;
}

/** Noms affectés par une cible : `a, (b, *c)` → a, b, c; `t[i]` et `objet.champ` n'en créent aucun. */
function nomsDeCible(jetons: string[]): string[] {
  const noms: string[] = [];
  for (let i = 0; i < jetons.length; i++) {
    if (!estNom(jetons[i])) continue;
    if (!["[", ".", "("].includes(jetons[i + 1])) {
      noms.push(jetons[i]);
      continue;
    }
    // Élément, attribut ou appel : on saute au prochain morceau de la cible.
    let profondeur = 0;
    while (i + 1 < jetons.length && !(profondeur === 0 && (jetons[i + 1] === "," || FERME.includes(jetons[i + 1])))) {
      i++;
      if (OUVRE.includes(jetons[i])) profondeur++;
      else if (FERME.includes(jetons[i])) profondeur--;
    }
  }
  return noms;
}

const nomsDeParametres = (jetons: string[]): string[] =>
  decouper(jetons, ",").flatMap((p) => p.find((j) => j !== "*" && j !== "**" && j !== "/") ?? []).filter(estNom);

const BLOCS = new Set(["if", "elif", "else", "while", "for", "with", "try", "except", "finally", "async"]);

export function nomsDuCode(code: string): NomsPortee[] {
  const nouvelEspace = (nom: string, retrait: number, parent: Espace | null): Espace => ({
    nom,
    retrait,
    parent,
    variables: new Set(),
    exterieures: new Set(),
    utilises: new Set(),
  });
  const globale = nouvelEspace("globale", -1, null);
  const espaces = [globale];
  let espace = globale;

  const ajouter = (noms: string[]) =>
    noms.forEach((n) => {
      if (!n.startsWith("__") && !espace.exterieures.has(n)) espace.variables.add(n);
    });

  const instruction = (jetons: string[], retrait: number): void => {
    if (!jetons.length) return;
    const premier = jetons[0] === "async" ? jetons[1] : jetons[0];

    if (premier === "def" || premier === "class") {
      const i = jetons.indexOf(premier);
      const fin = finEntete(jetons);
      if (!estNom(jetons[i + 1]) || fin < 0) return;
      espace = nouvelEspace(jetons[i + 1], retrait, espace);
      espaces.push(espace);
      if (premier === "def") {
        const entete = jetons.slice(i + 2, fin);
        let profondeur = 0;
        const ferme = entete.findIndex((j) => (OUVRE.includes(j) ? (profondeur++, false) : FERME.includes(j) && --profondeur === 0));
        ajouter(nomsDeParametres(entete.slice(1, ferme)));
      }
      suite(jetons.slice(fin + 1), retrait + 1);
      return;
    }
    if (premier === "global" || premier === "nonlocal") {
      jetons.slice(1).filter(estNom).forEach((n) => {
        espace.exterieures.add(n);
        espace.utilises.add(n);
        if (premier === "global") globale.variables.add(n);
      });
      return;
    }
    if (premier === "import") return;
    if (premier === "from") {
      // Les modules et les fonctions importés ne sont pas des variables de la trace; les constantes (pi), oui.
      const importes = decouper(jetons.slice(jetons.indexOf("import") + 1).filter((j) => j !== "(" && j !== ")"), ",");
      ajouter(importes.filter(([n]) => /^(pi|e|tau|inf|nan|[A-Z][A-Z0-9_]+)$/.test(n ?? "")).map((p) => p[p.length - 1]));
      return;
    }

    jetons.forEach((j, i) => {
      if (estNom(j) && jetons[i - 1] !== ".") espace.utilises.add(j);
      if (jetons[i + 1] === ":=" && estNom(j)) ajouter([j]);
      if (j === "lambda") {
        // Le traceur note une fonction lambda comme une portée « <lambda> ».
        const reste = jetons.slice(i + 1);
        let lambda = espaces.find((e) => e.nom === "<lambda>");
        if (!lambda) espaces.push((lambda = nouvelEspace("<lambda>", -1, null)));
        nomsDeParametres(reste.slice(0, finEntete(reste))).forEach((n) => lambda!.variables.add(n));
      }
    });

    const fin = finEntete(jetons);
    const cas = premier === "case" && fin > 1 && !decouper(jetons.slice(0, fin), "=")[1];
    if (BLOCS.has(premier) || cas) {
      const entete = jetons.slice(jetons.indexOf(premier) + 1, fin < 0 ? undefined : fin);
      if (premier === "for") ajouter(nomsDeCible(entete.slice(0, entete.indexOf("in"))));
      if (premier === "with" || premier === "except") ajouter(entete.filter((j, i) => entete[i - 1] === "as" && estNom(j)));
      if (cas) {
        const motif = decouper(entete, "if")[0];
        ajouter(motif.filter((j, i) => estNom(j) && j !== "_" && motif[i - 1] !== "." && !["(", ".", "="].includes(motif[i + 1])));
      }
      if (fin >= 0) suite(jetons.slice(fin + 1), retrait);
      return;
    }

    // Affectation : `a = b = 1`, `a, b = b, a`, `x: int = 3`, `x += 1`.
    const op = jetons.findIndex((j) => /^(\*\*|\/\/|>>|<<|[-+*/%&|^@])=$/.test(j));
    const parties = op > 0 ? [jetons.slice(0, op), jetons.slice(op + 1)] : decouper(jetons, "=");
    const valeur = parties.pop()!;
    // Une fonction n'est pas notée comme une variable (`carre = lambda x: x * x`).
    if (valeur[0] !== "lambda") parties.forEach((cible) => ajouter(nomsDeCible(decouper(cible, ":")[0])));
  };
  const suite = (jetons: string[], retrait: number) => decouper(jetons, ";").forEach((j) => instruction(j, retrait));

  for (const { retrait, jetons } of lignesLogiques(code)) {
    while (espace.parent && retrait <= espace.retrait) espace = espace.parent;
    // `;` : le bloc d'un `if x: a = 1; b = 2` se découpe pareil, à la même portée.
    suite(jetons, retrait);
  }

  // Fonction imbriquée : les variables de la fonction englobante qu'elle utilise y sont visibles.
  for (const e of [...espaces].reverse()) {
    if (!e.parent?.parent) continue;
    e.utilises.forEach((n) => {
      if (e.variables.has(n) || e.nom === "globale") return;
      for (let p = e.parent; p?.parent; p = p.parent) if (p.variables.has(n)) e.variables.add(n);
      e.parent!.utilises.add(n);
    });
  }

  const parNom = new Map<string, Set<string>>();
  for (const e of espaces) {
    const vues = parNom.get(e.nom) ?? new Set<string>();
    e.variables.forEach((v) => vues.add(v));
    parNom.set(e.nom, vues);
  }
  return [...parNom].map(([nom, variables]) => ({ nom, variables: [...variables] }));
}

/** Noms de la solution qui ne seraient pas offerts à l'étudiant·e (vide : la trace peut être remplie au complet). */
export function nomsNonOfferts(code: string, solution: { portees: NomsPortee[]; etapes: { contexte: string }[] }): string[] {
  const offerts = new Map(nomsDuCode(code).map((p) => [p.nom, p.variables]));
  return [
    ...new Set([
      ...solution.portees.flatMap((p) =>
        offerts.has(p.nom) ? p.variables.filter((v) => !offerts.get(p.nom)!.includes(v)).map((v) => `${v} (${p.nom})`) : [p.nom],
      ),
      ...solution.etapes.map((e) => e.contexte).filter((c) => !offerts.has(c)),
    ]),
  ];
}
