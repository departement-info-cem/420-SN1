import type { NomsPortee } from "./noms";
import type { EtapeTrace, TraceExercice } from "./types";

/* ═══════════════════════════════ Modèle du tableau ═══════════════════════════════ */

/**
 * Les colonnes « Portées et variables » sont construites par l'étudiant·e : comme sur la
 * feuille de trace, c'est à lui ou à elle de déterminer quelles variables existent dans
 * chaque portée. Chaque colonne a un identifiant stable, auquel les valeurs sont rattachées.
 */
export interface VariableSaisie {
  id: string;
  nom: string;
}

export interface PorteeSaisie {
  id: string;
  nom: string;
  variables: VariableSaisie[];
}

/** Une ligne du tableau de trace telle que saisie par l'étudiant·e. */
export interface LigneSaisie {
  ligne: string;
  contexte: string;
  /** Valeur par identifiant de colonne (VariableSaisie.id). */
  valeurs: Record<string, string>;
  affichage: string;
}

/** Une étape de la solution : une valeur par colonne attendue ("" = case barrée). */
export interface LigneAttendue {
  ligne: string;
  contexte: string;
  valeurs: string[];
  affichage: string;
}

/** Colonne de la solution. */
export interface Colonne {
  portee: string;
  variable: string;
  /** Première colonne de sa portée (pour tracer la séparation entre portées). */
  debutPortee: boolean;
}

/** Colonne saisie, à plat. */
export interface ColonneSaisie {
  id: string;
  porteeId: string;
  portee: string;
  variable: string;
  debutPortee: boolean;
}

/** Colonne du tableau corrigé : colonne attendue et/ou colonne saisie. */
export interface ColonneUnifiee {
  /** Portée affichée (celle de la solution si elle est reconnue, sinon celle saisie). */
  portee: string;
  variable: string;
  /** Indice dans les colonnes de la solution (null : colonne en trop). */
  attendu: number | null;
  /** Identifiant de la colonne saisie (null : colonne oubliée). */
  saisie: string | null;
  debutPortee: boolean;
}

export const colonnesDe = (trace: TraceExercice): Colonne[] =>
  trace.portees.flatMap((p) => p.variables.map((variable, i) => ({ portee: p.nom, variable, debutPortee: i === 0 })));

export const colonnesSaisies = (portees: PorteeSaisie[]): ColonneSaisie[] =>
  portees.flatMap((p) =>
    p.variables.map((v, i) => ({ id: v.id, porteeId: p.id, portee: p.nom, variable: v.nom, debutPortee: i === 0 })),
  );

export const nettoyerCode = (code: string) => code.replace(/^\r?\n/, "").replace(/\r?\n\s*$/, "");

export const nouvelId = () => Math.random().toString(36).slice(2, 10);

export const ligneVide = (): LigneSaisie => ({ ligne: "", contexte: "", valeurs: {}, affichage: "" });

export const porteeVide = (nom = ""): PorteeSaisie => ({ id: nouvelId(), nom, variables: [{ id: nouvelId(), nom: "" }] });

/** Portée du code qui porte ce nom (`Global` et `f()` sont acceptés); undefined : elle n'existe pas. */
export const porteeDuCode = (noms: NomsPortee[], nom: string): NomsPortee | undefined =>
  noms.find((n) => normContexte(n.nom) === normContexte(nom));

/** La variable existe-t-elle dans cette portée du code? */
export const variableExiste = (noms: NomsPortee[], portee: string, variable: string): boolean =>
  !!porteeDuCode(noms, portee)?.variables.includes(normVariable(variable));

/** Colonnes qui contiennent des valeurs, mais dont la variable ou la portée n'existe pas (elles seraient « en trop »). */
export function colonnesANommer(noms: NomsPortee[], portees: PorteeSaisie[], lignes: LigneSaisie[]): string[] {
  return portees.flatMap((p) =>
    p.variables
      .filter((v) => !variableExiste(noms, p.nom, v.nom) && lignes.some((l) => (l.valeurs[v.id] ?? "").trim() !== ""))
      .map((v) => v.id),
  );
}

/** Une étape de la solution, sous forme de ligne de tableau ("" = barrée). */
export function ligneAttendue(trace: TraceExercice, etape: EtapeTrace): LigneAttendue {
  return {
    ligne: String(etape.ligne),
    contexte: etape.contexte,
    valeurs: trace.portees.flatMap((p) => p.variables.map((_, i) => etape.valeurs[p.nom]?.[i] ?? "")),
    affichage: etape.affichage ?? "",
  };
}

/* ═══════════════════════════════ Normalisation ═══════════════════════════════ */

/** Marques acceptées pour une cellule barrée (variable inexistante ou inaccessible). */
const BARREES = new Set(["/", "\\", "-", "–", "—", "∅"]);

export function normLigne(s: string): string {
  const n = parseInt(s.replace(/^\s*[#lL]\s*/, ""), 10);
  return Number.isNaN(n) ? "" : String(n);
}

/** Contexte ou nom de portée : `globale`, `Global`, `f()`, `` `f` `` sont acceptés. */
export function normContexte(s: string): string {
  const c = s
    .toLowerCase()
    .replace(/[`'"«»\s]/g, "")
    .replace(/\(\)$/, "");
  if (c === "global" || c === "<module>" || c === "module") return "globale";
  return c;
}

export const normVariable = (s: string) => s.trim().replace(/^`(.*)`$/, "$1");

/**
 * Écrit les nombres sous une forme unique : `4.0` → `4`, `2.50` → `2.5`, `-0.0` → `0`.
 * Dans une trace, on ne fait pas de différence entre un `int` et un `float` de même valeur.
 */
export function normNombres(s: string): string {
  return s.replace(/(?<![\w.])-?\d+\.\d+(?![\w.])/g, (n) => String(Number(n)).replace(/^-0$/, "0"));
}

/** Une valeur de variable : guillemets d'une chaîne facultatifs, espaces après les virgules ignorés, 4 = 4.0. */
export function normValeur(s: string): string {
  let v = s.trim();
  if (BARREES.has(v)) return "";
  const m = v.match(/^(['"])(.*)\1$/s);
  if (m) return "str:" + m[2];
  v = v.replace(/\s*([,:[\](){}])\s*/g, "$1");
  return normNombres(v);
}

/** L'affichage : exact, sauf les espaces au début et à la fin, et 4 = 4.0. */
export function normAffichage(s: string): string {
  return normNombres(s.replace(/\r\n/g, "\n").trim());
}

/* ═══════════════════════════════ Colonnes ═══════════════════════════════ */

/**
 * Apparie les colonnes saisies à celles de la solution (même portée, même nom de variable;
 * l'ordre des colonnes dans une portée n'a pas d'importance).
 * Ordre du résultat : pour chaque portée de la solution, les colonnes saisies dans cette portée
 * (dans l'ordre de l'étudiant·e), puis les colonnes oubliées; enfin les portées inconnues.
 * Une colonne saisie sans nom ni valeur est ignorée.
 */
export function unifierColonnes(trace: TraceExercice, portees: PorteeSaisie[], lignes: LigneSaisie[]): ColonneUnifiee[] {
  const attendues = colonnesDe(trace);
  const saisies = colonnesSaisies(portees).filter(
    (c) => normVariable(c.variable) !== "" || lignes.some((l) => (l.valeurs[c.id] ?? "").trim() !== ""),
  );
  const appariement = new Map<string, number>(); // id saisie → indice attendu
  const prises = new Set<number>();
  saisies.forEach((c) => {
    const k = attendues.findIndex(
      (a, i) =>
        !prises.has(i) && normContexte(a.portee) === normContexte(c.portee) && a.variable === normVariable(c.variable),
    );
    if (k >= 0) {
      appariement.set(c.id, k);
      prises.add(k);
    }
  });

  const resultat: ColonneUnifiee[] = [];
  const placees = new Set<string>();
  trace.portees.forEach((p) => {
    const groupe: ColonneUnifiee[] = [];
    saisies
      .filter((c) => normContexte(c.portee) === normContexte(p.nom))
      .forEach((c) => {
        placees.add(c.id);
        const k = appariement.get(c.id);
        groupe.push({ portee: p.nom, variable: c.variable, attendu: k ?? null, saisie: c.id, debutPortee: false });
      });
    attendues.forEach((a, k) => {
      if (a.portee === p.nom && !prises.has(k)) {
        groupe.push({ portee: p.nom, variable: a.variable, attendu: k, saisie: null, debutPortee: false });
      }
    });
    if (groupe.length) groupe[0].debutPortee = true;
    resultat.push(...groupe);
  });
  // Portées saisies qui n'existent pas dans la solution (nom mal écrit, fonction jamais appelée…).
  let porteePrecedente: string | null = null;
  saisies
    .filter((c) => !placees.has(c.id))
    .forEach((c) => {
      resultat.push({
        portee: c.portee.trim() || "(sans nom)",
        variable: c.variable,
        attendu: null,
        saisie: c.id,
        debutPortee: c.porteeId !== porteePrecedente,
      });
      porteePrecedente = c.porteeId;
    });
  return resultat;
}

/* ═══════════════════════════════ Correction ═══════════════════════════════ */

/**
 * ok : information nouvelle exacte (rapporte); ko : erreur (coûte);
 * neutre : ne compte pas (valeur recopiée correctement, case barrée laissée vide…);
 * reportee : erreur recopiée telle quelle depuis la ligne précédente de l'étudiant·e, déjà comptée (ne coûte pas).
 */
export type EtatCellule = "ok" | "ko" | "neutre" | "reportee";

export interface Paire {
  /** Indice dans les étapes de la solution (null : ligne en trop dans la trace de l'étudiant·e). */
  attendu: number | null;
  /** Indice dans les lignes saisies (null : ligne manquante). */
  saisie: number | null;
  ligneOk: boolean;
  /** contexte, chaque colonne unifiée, puis affichage. */
  cellules: EtatCellule[];
  /** Ligne `def` (ou `class`, décorateur) notée par l'étudiant·e : acceptée sans pénalité, non corrigée. */
  def?: boolean;
  /**
   * Ligne déplacée : cette ligne en trop et une ligne oubliée portent le même numéro. Les deux
   * paires sont marquées et comptent pour UNE ligne mal placée.
   */
  deplacee?: boolean;
  /** Pour la ligne saisie déplacée : indice de sa vraie étape dans la solution (valeurs comparées à celle-ci). */
  etapeDeplacee?: number;
}

export interface Penalites {
  oubliee: number;
  enTrop: number;
  malPlacee: number;
}

export const PENALITES_PAR_DEFAUT: Penalites = { oubliee: 0.2, enTrop: 0.2, malPlacee: 0.3 };

export function penalitesDe(trace: TraceExercice): Penalites {
  const p = { ...PENALITES_PAR_DEFAUT, ...trace.penalites };
  const ok = (x: number, defaut: number) => (Number.isFinite(x) && x >= 0 ? x : defaut);
  return {
    oubliee: ok(p.oubliee, PENALITES_PAR_DEFAUT.oubliee),
    enTrop: ok(p.enTrop, PENALITES_PAR_DEFAUT.enTrop),
    malPlacee: ok(p.malPlacee, PENALITES_PAR_DEFAUT.malPlacee),
  };
}

/**
 * La ligne saisie désigne-t-elle une ligne `def`, `class`, un décorateur ou un `import` du code?
 * Ces lignes ne sont pas notées dans la solution, mais acceptées sans pénalité si l'étudiant·e les note.
 */
export function estLigneDefinition(lignesCode: string[], numero: string): boolean {
  const texte = lignesCode[Number(normLigne(numero)) - 1] ?? "";
  return /^\s*(def|class|import)\s/.test(texte) || /^\s*from\s+\S+\s+import\s/.test(texte) || /^\s*@/.test(texte);
}

export interface StatCategorie {
  nom: string;
  ok: number;
  total: number;
}

export interface Diagnostic {
  icone: string;
  titre: string;
  texte: string;
}

export interface Correction {
  colonnes: ColonneUnifiee[];
  paires: Paire[];
  /** Sur 1 : colonne « # ligne » (1 moins les pénalités, minimum 0). */
  pointsLigne: number;
  penalites: Penalites;
  nbOubliees: number;
  nbEnTrop: number;
  nbMalPlacees: number;
  /** Lignes `def` notées (acceptées sans pénalité). */
  nbDef: number;
  /** Sur 1 : contexte, variables et affichage, après application du seuil. */
  pointsReste: number;
  /** Proportion brute de cases exactes (0 à 1), avant le seuil. */
  proportionReste: number;
  /** Seuil appliqué (0 à 1). */
  seuil: number;
  /** Sur 2. */
  total: number;
  categories: StatCategorie[];
  diagnostics: Diagnostic[];
  nbLignesOk: number;
  nbCellulesOk: number;
  nbCellules: number;
  nbColonnesTrouvees: number;
  nbColonnesAttendues: number;
  nbColonnesEnTrop: number;
}

/** Valeur d'une colonne unifiée dans une ligne saisie / attendue. */
export const valeurSaisie = (l: LigneSaisie | null, c: ColonneUnifiee) => (l && c.saisie ? (l.valeurs[c.saisie] ?? "") : "");
export const valeurAttendue = (l: LigneAttendue | null, c: ColonneUnifiee) => (l && c.attendu !== null ? (l.valeurs[c.attendu] ?? "") : "");

function comparerCellules(colonnes: ColonneUnifiee[], s: LigneSaisie | null, a: LigneAttendue | null): EtatCellule[] {
  const comparer = (vs: string, va: string, norm: (x: string) => string): EtatCellule => {
    const ns = norm(vs);
    const na = norm(va);
    if (ns === "" && na === "") return "neutre";
    return ns === na ? "ok" : "ko";
  };
  return [
    comparer(s?.contexte ?? "", a?.contexte ?? "", normContexte),
    ...colonnes.map((c) => comparer(valeurSaisie(s, c), valeurAttendue(a, c), normValeur)),
    comparer(s?.affichage ?? "", a?.affichage ?? "", normAffichage),
  ];
}

/** Lignes réellement remplies (une ligne entièrement vide est ignorée). */
export function lignesUtiles(lignes: LigneSaisie[]): LigneSaisie[] {
  return lignes.filter(
    (l) => l.ligne.trim() || l.contexte.trim() || l.affichage.trim() || Object.values(l.valeurs).some((v) => v.trim()),
  );
}

/**
 * Aligne les lignes saisies sur les étapes de la solution (programmation dynamique) :
 * une ligne oubliée ou ajoutée ne décale pas la correction de toutes les suivantes.
 */
function aligner(colonnes: ColonneUnifiee[], saisies: LigneSaisie[], attendues: LigneAttendue[]): Paire[] {
  const ns = saisies.length;
  const na = attendues.length;
  const paire = (i: number | null, j: number | null): Paire => {
    const s = i === null ? null : saisies[i];
    const a = j === null ? null : attendues[j];
    return {
      saisie: i,
      attendu: j,
      ligneOk: !!s && !!a && normLigne(s.ligne) === normLigne(a.ligne),
      cellules: comparerCellules(colonnes, s, a),
    };
  };
  const sim = (i: number, j: number) => {
    const p = paire(i, j);
    const comptees = p.cellules.filter((e) => e !== "neutre");
    const proportion = comptees.length ? comptees.filter((e) => e === "ok").length / comptees.length : 1;
    return (p.ligneOk ? 3 : 0) + proportion;
  };
  const sims: number[][] = Array.from({ length: ns }, (_, i) => Array.from({ length: na }, (_, j) => sim(i, j)));
  // score[i][j] : meilleur alignement des i premières saisies avec les j premières étapes.
  const score: number[][] = Array.from({ length: ns + 1 }, () => Array(na + 1).fill(0));
  for (let i = 1; i <= ns; i++) {
    for (let j = 1; j <= na; j++) {
      score[i][j] = Math.max(score[i - 1][j - 1] + sims[i - 1][j - 1], score[i - 1][j], score[i][j - 1]);
    }
  }
  const paires: Paire[] = [];
  let i = ns;
  let j = na;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && Math.abs(score[i][j] - (score[i - 1][j - 1] + sims[i - 1][j - 1])) < 1e-9) {
      paires.push(paire(i - 1, j - 1));
      i--;
      j--;
    } else if (j > 0 && (i === 0 || score[i][j - 1] >= score[i - 1][j])) {
      paires.push(paire(null, j - 1));
      j--;
    } else {
      paires.push(paire(i - 1, null));
      i--;
    }
  }
  return paires.reverse();
}

/**
 * Cases d'une étape de la solution qui apportent une information nouvelle par rapport à l'étape
 * précédente (même ordre que `Paire.cellules` : contexte, colonnes unifiées, affichage) :
 * contexte qui change, valeur créée ou modifiée, variable qui disparaît ou devient inaccessible
 * (la case devient barrée), affichage non vide. Au retour d'une fonction, les variables locales de
 * l'appelant réapparaissent sans avoir changé : elles ne sont pas nouvelles.
 */
export function casesNouvelles(
  colonnes: ColonneUnifiee[],
  attendues: LigneAttendue[],
  infos: InfoEtape[],
  j: number,
): boolean[] {
  const a = attendues[j];
  const prec = j > 0 ? attendues[j - 1] : null;
  const retour = infos[j]?.evenement === "retour";
  return [
    !prec || normContexte(a.contexte) !== normContexte(prec.contexte),
    ...colonnes.map((c) => {
      if (c.attendu === null) return false;
      const v = a.valeurs[c.attendu] ?? "";
      // La variable disparaît (fin de fonction) ou devient inaccessible (appel) : il faut la barrer.
      if (!v) return !!prec?.valeurs[c.attendu];
      if (retour && c.portee !== "globale") return false;
      return v !== (prec?.valeurs[c.attendu] ?? "");
    }),
    normAffichage(a.affichage) !== "",
  ];
}

/** Seuil par défaut du point « Contexte, variables et affichage », en %. */
export const SEUIL_PAR_DEFAUT = 50;

/** Seuil de la trace, entre 0 et 0,99 (une valeur invalide donne le seuil par défaut). */
export function seuilDe(trace: TraceExercice): number {
  const s = trace.seuil ?? SEUIL_PAR_DEFAUT;
  return Number.isFinite(s) ? Math.min(99, Math.max(0, s)) / 100 : SEUIL_PAR_DEFAUT / 100;
}

/**
 * Ramène une proportion de cases exactes en points : 0 au seuil (ou moins), 1 à 100 %, linéaire entre les deux.
 * Ex. avec un seuil de 50 % : 75 % → 0,5; 90 % → 0,8.
 */
export function appliquerSeuil(proportion: number, seuil: number): number {
  return Math.max(0, Math.min(1, (proportion - seuil) / (1 - seuil)));
}

/**
 * Corrige une trace :
 * - 1 point pour la colonne « # ligne » : on retire une pénalité par ligne oubliée, en trop ou
 *   mal placée (défauts 0,2 / 0,2 / 0,3, minimum 0). Les lignes `def` notées sont acceptées;
 * - 1 point pour les en-têtes de colonnes de variables et toutes les autres cellules
 *   (contexte, variables, affichage) : la proportion de cases exactes est ramenée
 *   linéairement entre le seuil de la trace (0 point, défaut 50 %) et 100 % (1 point).
 *   Une cellule vide des deux côtés (variable barrée laissée vide) ne compte pas :
 *   laisser le tableau vide ne rapporte donc rien. Une colonne oubliée fait perdre
 *   toutes ses valeurs; une colonne en trop, toutes les valeurs qu'on y a écrites.
 * `lignes` doit être le résultat de `lignesUtiles`.
 */
export function corriger(trace: TraceExercice, portees: PorteeSaisie[], lignes: LigneSaisie[]): Correction {
  const colonnes = unifierColonnes(trace, portees, lignes);
  const attendues = trace.etapes.map((e) => ligneAttendue(trace, e));
  const lignesCode = nettoyerCode(trace.code).split("\n");

  // Les lignes `def` notées (variante acceptée) ne sont ni alignées ni corrigées; elles sont
  // remises à leur place dans la trace de l'étudiant·e pour l'affichage.
  const estDef = lignes.map((l) => estLigneDefinition(lignesCode, l.ligne));
  const indicesNotes = lignes.map((_, i) => i).filter((i) => !estDef[i]);
  const notees = aligner(
    colonnes,
    indicesNotes.map((i) => lignes[i]),
    attendues,
  ).map((p) => ({ ...p, saisie: p.saisie === null ? null : indicesNotes[p.saisie] }));
  const paires: Paire[] = [];
  const defs = lignes.map((_, i) => i).filter((i) => estDef[i]);
  const pairesDef = (jusqua: number) => {
    while (defs.length && defs[0] < jusqua) {
      const i = defs.shift()!;
      paires.push({ attendu: null, saisie: i, ligneOk: false, cellules: Array(colonnes.length + 2).fill("neutre"), def: true });
    }
  };
  notees.forEach((p) => {
    if (p.saisie !== null) pairesDef(p.saisie);
    paires.push(p);
  });
  pairesDef(Infinity);

  // Ligne déplacée : une ligne en trop et une ligne oubliée portant le même numéro sont une seule
  // erreur d'ordre (la ligne est là, mais au mauvais endroit), et non deux erreurs.
  // Ses valeurs sont corrigées une seule fois, par rapport à sa vraie étape : la ligne saisie porte
  // la comparaison, la place vide (étape « oubliée ») ne compte plus.
  paires.forEach((p) => {
    if (p.attendu !== null || p.def || p.deplacee) return;
    const numero = normLigne(lignes[p.saisie!].ligne);
    const oubliee = paires.find((q) => q.saisie === null && !q.deplacee && attendues[q.attendu!].ligne === numero);
    if (numero && oubliee) {
      p.deplacee = true;
      p.etapeDeplacee = oubliee.attendu!;
      p.cellules = comparerCellules(colonnes, lignes[p.saisie!], attendues[oubliee.attendu!]);
      oubliee.deplacee = true;
      oubliee.cellules = Array(colonnes.length + 2).fill("neutre");
    }
  });

  // ── Correction « information nouvelle + erreur reportée » ──
  // - Case NOUVELLE (contexte qui change, valeur créée ou modifiée, variable qui disparaît, affichage) :
  //   corrigée par rapport à la solution; exacte, elle rapporte; fausse, elle coûte.
  // - Case RECOPIÉE (rien ne change) : ne rapporte rien, mais coûte si elle est fausse (vide alors que la
  //   variable existe, valeur écrite alors qu'elle devrait être barrée, valeur erronée)… sauf si
  //   l'étudiant·e recopie fidèlement SA valeur de la ligne précédente : l'erreur est « reportée » et
  //   n'est pas comptée une deuxième fois.
  // - Ligne oubliée : déjà pénalisée à « # ligne »; seules ses cases nouvelles comptent.
  // - Ligne en trop : comparée à l'état de la dernière étape atteinte, comme des cases recopiées.
  // - Colonne oubliée : déjà pénalisée par son en-tête; seules ses cases nouvelles comptent.
  const infos = analyserPile(trace.etapes);
  const n = colonnes.length;
  const valeurCase = (l: LigneSaisie, k: number) =>
    k === 0 ? l.contexte : k === n + 1 ? l.affichage : valeurSaisie(l, colonnes[k - 1]);
  const normCase = (k: number, v: string) => (k === 0 ? normContexte(v) : k === n + 1 ? normAffichage(v) : normValeur(v));
  let precedente: LigneSaisie | null = null;
  let derniereEtape: number | null = null;
  paires.forEach((p) => {
    if (p.def) return;
    if (p.saisie === null) {
      if (!p.deplacee) {
        const nouvelles = casesNouvelles(colonnes, attendues, infos, p.attendu!);
        p.cellules = p.cellules.map((e, k) => (nouvelles[k] ? e : "neutre"));
      }
      derniereEtape = p.attendu;
      return;
    }
    const saisie = lignes[p.saisie];
    const etape = p.attendu ?? p.etapeDeplacee ?? null;
    const reference = etape !== null ? attendues[etape] : derniereEtape !== null ? attendues[derniereEtape] : null;
    const nouvelles = etape !== null ? casesNouvelles(colonnes, attendues, infos, etape) : Array(n + 2).fill(false);
    const prec = precedente;
    p.cellules = comparerCellules(colonnes, saisie, reference).map((e, k): EtatCellule => {
      const colonneOubliee = k >= 1 && k <= n && colonnes[k - 1].saisie === null;
      if (nouvelles[k]) {
        // Variable correctement barrée au moment où elle disparaît : information exacte.
        if (e === "neutre" && !colonneOubliee) return "ok";
        return e;
      }
      if (e !== "ko" || colonneOubliee) return "neutre";
      // L'erreur reportée ne vaut que pour les VALEURS de variables (une donnée calculée qui se propage) :
      // le contexte et l'affichage se déterminent à chaque ligne, une erreur y coûte toujours.
      if (k === 0 || k === n + 1) return "ko";
      const v = valeurCase(saisie, k);
      if (v.trim() && prec && normCase(k, v) === normCase(k, valeurCase(prec, k))) return "reportee";
      return "ko";
    });
    precedente = saisie;
    if (p.attendu !== null) derniereEtape = p.attendu;
  });

  const categories: StatCategorie[] = [
    { nom: "Colonnes de variables", ok: 0, total: 0 },
    { nom: "Contexte", ok: 0, total: 0 },
    ...trace.portees.map((p) => ({ nom: p.nom === "globale" ? "Portée globale" : `Portée ${p.nom}`, ok: 0, total: 0 })),
    { nom: "Colonnes en trop", ok: 0, total: 0 },
    { nom: "Affichage", ok: 0, total: 0 },
  ];
  const categorieDe = (k: number) => {
    if (k === 0) return categories[1];
    if (k === colonnes.length + 1) return categories[categories.length - 1];
    const c = colonnes[k - 1];
    if (c.attendu === null) return categories[categories.length - 2];
    return categories[2 + trace.portees.findIndex((p) => p.nom === c.portee)];
  };

  let nbLignesOk = 0;
  let nbCellulesOk = 0;
  let nbCellules = 0;
  // Chaque en-tête de colonne compte comme une case : colonne trouvée (ok), oubliée ou en trop (ko).
  colonnes.forEach((c) => {
    categories[0].total++;
    nbCellules++;
    if (c.attendu !== null && c.saisie !== null) {
      categories[0].ok++;
      nbCellulesOk++;
    }
  });
  paires.forEach((p) => {
    if (p.ligneOk) nbLignesOk++;
    p.cellules.forEach((e, k) => {
      if (e === "neutre" || e === "reportee") return;
      const c = categorieDe(k);
      c.total++;
      nbCellules++;
      if (e === "ok") {
        c.ok++;
        nbCellulesOk++;
      }
    });
  });
  const penalites = penalitesDe(trace);
  const nbDeplacees = paires.filter((p) => p.deplacee && p.saisie !== null).length;
  const nbOubliees = paires.filter((p) => p.saisie === null && !p.deplacee).length;
  const nbEnTrop = paires.filter((p) => p.attendu === null && !p.def && !p.deplacee).length;
  const nbMalPlacees = paires.filter((p) => p.saisie !== null && p.attendu !== null && !p.ligneOk).length + nbDeplacees;
  const pointsLigne = Math.max(
    0,
    1 - nbOubliees * penalites.oubliee - nbEnTrop * penalites.enTrop - nbMalPlacees * penalites.malPlacee,
  );
  const proportionReste = nbCellules ? nbCellulesOk / nbCellules : 0;
  const seuil = seuilDe(trace);
  const pointsReste = appliquerSeuil(proportionReste, seuil);
  return {
    colonnes,
    paires,
    pointsLigne,
    penalites,
    nbOubliees,
    nbEnTrop,
    nbMalPlacees,
    nbDef: paires.filter((p) => p.def).length,
    pointsReste,
    proportionReste,
    seuil,
    total: pointsLigne + pointsReste,
    categories: categories.filter((c) => c.total > 0),
    diagnostics: lignes.length ? diagnostiquer(trace, colonnes, lignes, attendues, paires) : [],
    nbLignesOk,
    nbCellulesOk,
    nbCellules,
    nbColonnesTrouvees: colonnes.filter((c) => c.attendu !== null && c.saisie !== null).length,
    nbColonnesAttendues: colonnesDe(trace).length,
    nbColonnesEnTrop: colonnes.filter((c) => c.attendu === null).length,
  };
}

/* ═══════════════════════════════ Diagnostics ═══════════════════════════════ */

const listeColonnes = (cols: ColonneUnifiee[]) =>
  cols.map((c) => `\`${normVariable(c.variable) || "(sans nom)"}\` (${c.portee})`).join(", ");

/** Repère les erreurs typiques et propose un rappel ciblé de la méthode. */
function diagnostiquer(
  trace: TraceExercice,
  colonnes: ColonneUnifiee[],
  saisies: LigneSaisie[],
  attendues: LigneAttendue[],
  paires: Paire[],
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lignesCode = nettoyerCode(trace.code).split("\n");
  const infos = analyserPile(trace.etapes);

  // Colonnes oubliées ou en trop.
  const oubliees = colonnes.filter((c) => c.saisie === null);
  const enTrop = colonnes.filter((c) => c.attendu === null);
  if (oubliees.length) {
    const memeNom = oubliees.some((o) => colonnesDe(trace).filter((a) => a.variable === o.variable).length > 1);
    diagnostics.push({
      icone: "🧩",
      titre: oubliees.length > 1 ? "Variables oubliées" : "Variable oubliée",
      texte:
        `Il manque une colonne pour ${listeColonnes(oubliees)}. Chaque variable de chaque portée a sa propre colonne, ` +
        "**y compris les paramètres** d'une fonction." +
        (memeNom ? " Deux variables du même nom dans deux portées différentes sont **deux variables distinctes** : deux colonnes!" : ""),
    });
  }
  const porteesInconnues = [...new Set(enTrop.map((c) => c.portee))].filter(
    (p) => !trace.portees.some((a) => normContexte(a.nom) === normContexte(p)),
  );
  if (porteesInconnues.length) {
    diagnostics.push({
      icone: "🏷️",
      titre: "Nom de portée",
      texte:
        `${porteesInconnues.map((p) => `\`${p}\``).join(", ")} : une portée s'appelle \`globale\` ou porte le **nom exact** d'une fonction appelée pendant l'exécution.`,
    });
  }
  if (enTrop.length) {
    diagnostics.push({
      icone: "➕",
      titre: enTrop.length > 1 ? "Colonnes en trop" : "Colonne en trop",
      texte:
        `${listeColonnes(enTrop)} : cette variable n'existe pas dans cette portée (ou son nom ou celui de la portée est mal écrit). ` +
        "Une variable appartient à la portée où elle est **créée** : une affectation dans une fonction crée une variable **locale**.",
    });
  }

  // Lignes inexistantes ou vides.
  const horsCode = saisies.some((s) => {
    const n = Number(normLigne(s.ligne));
    return (
      s.ligne.trim() !== "" &&
      (!n || n > lignesCode.length || lignesCode[n - 1].trim() === "" || lignesCode[n - 1].trim().startsWith("#"))
    );
  });
  if (horsCode) {
    diagnostics.push({
      icone: "🚫",
      titre: "Numéros de ligne impossibles",
      texte: "Certaines lignes de votre trace correspondent à une ligne vide, un commentaire ou une ligne qui n'existe pas dans le code.",
    });
  }

  // Lignes manquantes : retour après un appel, ou ligne de l'appel elle-même.
  let retourManquant = false;
  let appelManquant = false;
  paires.forEach((p) => {
    if (p.saisie !== null || p.attendu === null || p.deplacee) return;
    if (infos[p.attendu].evenement === "retour") retourManquant = true;
    else if (infos[p.attendu + 1]?.evenement === "appel") appelManquant = true;
  });
  if (appelManquant) {
    diagnostics.push({
      icone: "📞",
      titre: "Ligne de l'appel oubliée",
      texte:
        "La ligne qui contient l'appel d'une fonction est notée **avant** d'entrer dans la fonction (dans le contexte de l'appelant), comme le débogueur s'y arrête.",
    });
  }
  if (retourManquant) {
    diagnostics.push({
      icone: "↩️",
      titre: "Retour à la ligne de l'appel oublié",
      texte:
        "Après le `return`, l'exécution **revient à la ligne de l'appel** pour terminer l'instruction (ex. : affecter le résultat). Cette ligne est donc notée **une deuxième fois**.",
    });
  }

  // Paramètres reçus dans le mauvais ordre : bonnes valeurs, mauvaises colonnes, à l'entrée d'une fonction.
  let ordreArguments = false;
  paires.forEach((p) => {
    if (p.saisie === null || p.attendu === null || infos[p.attendu].evenement !== "appel") return;
    const portee = trace.etapes[p.attendu].contexte;
    const cols = colonnes.filter((c) => c.portee === portee && c.attendu !== null && c.saisie !== null);
    const vs = cols.map((c) => normValeur(valeurSaisie(saisies[p.saisie!], c)));
    const va = cols.map((c) => normValeur(valeurAttendue(attendues[p.attendu!], c)));
    const trier = (l: string[]) => l.filter((v) => v !== "").sort().join("\u0000");
    if (vs.join("\u0000") !== va.join("\u0000") && trier(vs) !== "" && trier(vs) === trier(va)) ordreArguments = true;
  });
  if (ordreArguments) {
    diagnostics.push({
      icone: "🔀",
      titre: "Ordre des arguments",
      texte:
        "À l'appel, les paramètres reçoivent les arguments **par position** : le 1er argument va dans le 1er paramètre, le 2e dans le 2e, etc. Le **nom** des variables passées en argument n'a aucune importance.",
    });
  }

  let valeurHorsPortee = false;
  let valeurNonRecopiee = false;
  let contexteKo = false;
  let affichageGuillemets = false;
  let affichageKo = false;
  paires.forEach((p) => {
    if (p.saisie === null || p.attendu === null) return;
    const s = saisies[p.saisie];
    const a = attendues[p.attendu];
    if (p.cellules[0] === "ko") contexteKo = true;
    colonnes.forEach((c, k) => {
      // Les colonnes oubliées ou en trop font déjà l'objet d'un rappel.
      if (p.cellules[k + 1] !== "ko" || c.saisie === null || c.attendu === null) return;
      const vs = normValeur(valeurSaisie(s, c));
      const va = normValeur(valeurAttendue(a, c));
      if (va === "" && vs !== "") valeurHorsPortee = true;
      if (va !== "" && vs === "") valeurNonRecopiee = true;
    });
    if (p.cellules[colonnes.length + 1] === "ko") {
      affichageKo = true;
      if (/^(['"]).*\1$/.test(s.affichage.trim())) affichageGuillemets = true;
    }
  });
  if (contexteKo) {
    diagnostics.push({
      icone: "🧭",
      titre: "Contexte",
      texte:
        "Le contexte est `globale` à l'extérieur de toute fonction, sinon le **nom de la fonction** en cours d'exécution. Il change dès la première ligne exécutée **dans** la fonction et redevient celui de l'appelant au retour.",
    });
  }
  if (valeurHorsPortee) {
    diagnostics.push({
      icone: "🔒",
      titre: "Valeurs pour des variables inaccessibles",
      texte:
        "Sur une ligne de trace, seules les variables de la portée **globale** et celles de la fonction **en cours d'exécution** (le contexte) ont une valeur. Les autres cellules sont barrées : la variable n'existe pas encore, n'existe plus (la fonction est terminée) ou n'est pas accessible.",
    });
  }
  if (valeurNonRecopiee) {
    diagnostics.push({
      icone: "📋",
      titre: "Valeurs manquantes",
      texte:
        "Chaque ligne de trace montre l'**état complet** des variables accessibles : on recopie les valeurs qui n'ont pas changé. N'oubliez pas les **paramètres**, qui reçoivent leur valeur dès l'entrée dans la fonction.",
    });
  }
  if (affichageGuillemets) {
    diagnostics.push({
      icone: "🖨️",
      titre: "Affichage sans guillemets",
      texte: "La colonne *affichage* contient **exactement** ce qui apparaît dans la console : `print(\"allo\")` affiche `allo`, sans guillemets.",
    });
  } else if (affichageKo) {
    diagnostics.push({
      icone: "🖨️",
      titre: "Affichage",
      texte:
        "La colonne *affichage* contient **exactement** ce que la ligne affiche dans la console (rien si la ligne n'affiche rien). Attention aux espaces qu'ajoute `print` entre ses arguments.",
    });
  }
  return diagnostics;
}

/* ═══════════════════════════════ Pile d'appels ═══════════════════════════════ */

export interface InfoEtape {
  /** Pile d'appels après cette étape (le dernier élément est le sommet). */
  pile: string[];
  evenement: "appel" | "retour" | null;
}

/** Déduit la pile d'appels de la colonne contexte : appel quand le contexte change vers une nouvelle fonction. */
export function analyserPile(etapes: EtapeTrace[]): InfoEtape[] {
  let pile = ["globale"];
  return etapes.map((e) => {
    const sommet = pile[pile.length - 1];
    let evenement: InfoEtape["evenement"] = null;
    if (e.contexte !== sommet) {
      const idx = pile.lastIndexOf(e.contexte);
      if (idx >= 0) {
        pile = pile.slice(0, idx + 1);
        evenement = "retour";
      } else {
        pile = [...pile, e.contexte];
        evenement = "appel";
      }
    }
    return { pile, evenement };
  });
}

/* ═══════════════════════════════ Sauvegarde ═══════════════════════════════ */

export interface EntreeHistorique {
  date: number;
  total: number;
  pointsLigne: number;
  pointsReste: number;
  indices: number;
}

export interface Sauvegarde {
  version: 2;
  /** Colonnes « Portées et variables » construites par l'étudiant·e. */
  portees: PorteeSaisie[];
  lignes: LigneSaisie[];
  recopier: boolean;
  /** La trace a été soumise : on affiche la correction. */
  corrigee: boolean;
  /** Indices consultés pendant la tentative en cours. */
  indices: string[];
  historique: EntreeHistorique[];
  debut: number;
}

export const sauvegardeNeuve = (historique: EntreeHistorique[] = []): Sauvegarde => ({
  version: 2,
  portees: [porteeVide("globale")],
  lignes: [ligneVide()],
  recopier: true,
  corrigee: false,
  indices: [],
  historique,
  debut: Date.now(),
});

/**
 * Sauvegarde à partir du JSON enregistré dans Firebase (progression/{uid}/traces/{id}, voir
 * src/components/Progression). null ou contenu invalide : trace neuve.
 */
export function lireSauvegarde(brut: string | null): Sauvegarde {
  try {
    if (!brut) return sauvegardeNeuve();
    const s = JSON.parse(brut) as Sauvegarde;
    if (s.version !== 2 || !Array.isArray(s.lignes) || !Array.isArray(s.portees)) return sauvegardeNeuve();
    if (!s.portees.length) s.portees = [porteeVide("globale")];
    if (!s.lignes.length) s.lignes = [ligneVide()];
    return { ...sauvegardeNeuve(), ...s };
  } catch {
    return sauvegardeNeuve();
  }
}

/* ═══════════════════════════════ Formatage ═══════════════════════════════ */

export const formaterPoints = (x: number) =>
  (Math.round(x * 100) / 100).toLocaleString("fr-CA", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
