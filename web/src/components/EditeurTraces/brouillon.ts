/**
 * Logique de l'éditeur des traces, sans React ni Firebase (testée par brouillon.test.mjs).
 *
 * - La solution (portées, étapes) n'est jamais saisie : elle est calculée par le traceur Python du cours à partir du code.
 * - Quand le code change, chaque explication suit son étape. Si l'étape n'est plus la même (valeurs, affichage, numéro de
 *   ligne), l'explication est marquée « à relire » : Python ne peut pas la vérifier.
 * - Une trace enregistrée est « retirée » (drapeau), jamais effacée : le travail des étudiant·es est rangé sous son id.
 */
import type { NotionCours } from "../../data/notions/types";
import type { Sortie } from "../AutoEvaluations/brouillon";
import type { CorrigeTrace } from "../Evaluations/types";
import { nettoyerCode } from "../TraceInteractive/correction";
import type { TraceCours, TracesRencontre } from "../TraceInteractive/cours";
import type { EtapeTrace, Portee } from "../TraceInteractive/types";

export interface EtapeBrouillon extends EtapeTrace {
  aRelire?: true;
}
export interface TraceBrouillon extends TraceCours {
  etapes: EtapeBrouillon[];
  /** Programme (voir `programme`) dont viennent `portees` et `etapes`. */
  resolu: string;
}
export interface Brouillon {
  id: string;
  traces: TraceBrouillon[];
}

export interface Solution extends Sortie {
  solution?: CorrigeTrace;
}
export type Solutions = ReadonlyMap<string, Solution>;
export type EtatTrace = "retiree" | "incomplete" | "a-verifier" | "erreur" | "verifiee";

const vide = (s: string | undefined): boolean => !s?.trim();

/** Ce qui détermine la solution : le code et la convention de l'appel seul. */
export const programme = (t: Pick<TraceCours, "code" | "retourApresAppelSeul">): string => JSON.stringify([nettoyerCode(t.code), !!t.retourApresAppelSeul]);
export function lireProgramme(p: string): { code: string; retourAppelsSeuls: boolean } {
  const [code, retourAppelsSeuls] = JSON.parse(p) as [string, boolean];
  return { code, retourAppelsSeuls };
}

export function ouvrir(r: TracesRencontre): Brouillon {
  const copie = JSON.parse(JSON.stringify(r)) as TracesRencontre;
  return { id: copie.id, traces: copie.traces.map((t) => ({ ...t, code: nettoyerCode(t.code), resolu: programme(t) })) };
}

/** Contenu à enregistrer : sans les marques de l'éditeur ni les champs vides. */
export function aEnregistrer(b: Brouillon): TracesRencontre {
  return {
    id: b.id,
    traces: b.traces.map(({ resolu: _resolu, ...t }) => ({
      ...t,
      etapes: t.etapes.map(({ aRelire: _aRelire, explication, ...e }) => ({ ...e, ...(vide(explication) ? {} : { explication }) })),
    })),
  };
}

/* ── Solution et explications ── */

const ligneDe = (code: string, n: number): string => (code.split("\n")[n - 1] ?? "").trim();

/** Ce que l'étape montre : si rien de cela ne change, son explication reste juste. */
const contenuEtape = (portees: Portee[], e: EtapeTrace): string =>
  JSON.stringify([
    e.ligne,
    e.affichage ?? "",
    portees.flatMap((p) => p.variables.flatMap((v, i) => (e.valeurs[p.nom]?.[i] == null ? [] : [`${p.nom}.${v}=${e.valeurs[p.nom][i]}`]))).sort(),
  ]);

/** Pour chaque étape de `b`, l'étape de `a` qui lui correspond (-1 : aucune). Même ligne de code d'abord, puis même rang entre deux repères. */
function apparier(a: string[], b: string[], contextesA: string[], contextesB: string[]): number[] {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const paires = new Array<number>(b.length).fill(-1);
  let [i, j, debutA, debutB] = [0, 0, 0, 0];
  const combler = (finA: number, finB: number) => {
    // Ligne modifiée (ex. x = 5 devient x = 6) : autant d'étapes des deux côtés.
    if (finA - debutA === finB - debutB) for (let k = 0; k < finB - debutB; k++) if (contextesA[debutA + k] === contextesB[debutB + k]) paires[debutB + k] = debutA + k;
  };
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      combler(i, j);
      paires[j++] = i++;
      [debutA, debutB] = [i, j];
    } else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  combler(a.length, b.length);
  return paires;
}

type Resolue = Pick<TraceBrouillon, "portees" | "etapes" | "resolu">;

/** Explications des étapes de `source`, reportées sur la solution d'un autre programme. */
function reporter(source: Resolue, solution: CorrigeTrace, code: string): Pick<EtapeBrouillon, "explication" | "aRelire">[] {
  const avant = lireProgramme(source.resolu).code;
  const cles = (etapes: EtapeTrace[], c: string) => etapes.map((e) => `${e.contexte}|${ligneDe(c, e.ligne)}`);
  const contextes = (etapes: EtapeTrace[]) => etapes.map((e) => e.contexte);
  const paires = apparier(cles(source.etapes, avant), cles(solution.etapes, code), contextes(source.etapes), contextes(solution.etapes));
  return paires.map((i, j) => {
    const ancienne = source.etapes[i];
    if (!ancienne || vide(ancienne.explication)) return {};
    const nouvelle = solution.etapes[j];
    const pareille = contenuEtape(source.portees, ancienne) === contenuEtape(solution.portees, nouvelle) && ligneDe(avant, ancienne.ligne) === ligneDe(code, nouvelle.ligne);
    return { explication: ancienne.explication, ...(ancienne.aRelire || !pareille ? { aRelire: true as const } : {}) };
  });
}

type Report = Pick<EtapeBrouillon, "explication" | "aRelire">;
const choisir = (actuelle: Report, enregistree: Report): Report =>
  !actuelle.explication || (actuelle.aRelire && enregistree.explication && !enregistree.aRelire) ? enregistree : actuelle;

function resoudre(t: TraceBrouillon, solution: CorrigeTrace, originale: TraceBrouillon | undefined): TraceBrouillon {
  const { code } = lireProgramme(programme(t));
  const actuelles = reporter(t, solution, code);
  // Étape changée ou disparue pendant la frappe, puis revenue : son explication enregistrée est reprise.
  const enregistrees = originale ? reporter(originale, solution, code) : [];
  return {
    ...t,
    portees: solution.portees,
    etapes: solution.etapes.map(({ ligne, contexte, valeurs, affichage }, i) => ({
      ligne,
      contexte,
      valeurs,
      ...(affichage ? { affichage } : {}),
      ...choisir(actuelles[i], enregistrees[i] ?? {}),
    })),
    resolu: programme(t),
  };
}

const originaleDe = (original: Brouillon, id: string): TraceBrouillon | undefined => original.traces.find((t) => t.id === id);

function solutionDe(t: TraceBrouillon, original: Brouillon, solutions: Solutions): Solution | undefined {
  const p = programme(t);
  const o = originaleDe(original, t.id);
  // Programme enregistré : sa solution est déjà connue.
  return solutions.get(p) ?? (o?.resolu === p ? { ok: true, texte: "", solution: { portees: o.portees, etapes: o.etapes } } : undefined);
}

/** Brouillon dont chaque solution connue correspond au code actuel. */
export function avecSolutions(b: Brouillon, original: Brouillon, solutions: Solutions): Brouillon {
  let change = false;
  const traces = b.traces.map((t) => {
    if (t.resolu === programme(t)) return t;
    const s = solutionDe(t, original, solutions);
    if (!s?.solution) return t;
    change = true;
    return resoudre(t, s.solution, originaleDe(original, t.id));
  });
  return change ? { ...b, traces } : b;
}

/** `t` : trace d'un brouillon passé par `avecSolutions`. */
export function etatTrace(t: TraceBrouillon, solutions: Solutions): EtatTrace {
  if (t.retiree) return "retiree";
  if (vide(t.code)) return "incomplete";
  if (t.resolu === programme(t)) return "verifiee";
  return solutions.get(programme(t))?.ok === false ? "erreur" : "a-verifier";
}

/** Prochain programme à exécuter : d'abord celui de la trace affichée. null : tout est calculé. */
export function prochainProgramme(b: Brouillon, original: Brouillon, solutions: Solutions, choisie?: string | null): string | null {
  const complet = avecSolutions(b, original, solutions);
  const attente = complet.traces.filter((t) => etatTrace(t, solutions) === "a-verifier");
  const t = attente.find((x) => x.id === choisie) ?? attente[0];
  return t ? programme(t) : null;
}

export const nombreARelire = (t: TraceBrouillon): number => (t.retiree ? 0 : t.etapes.filter((e) => e.aRelire).length);

/* ── Ce qui empêche d'enregistrer ── */

export interface Probleme {
  texte: string;
  traceId: string;
}

/** `notions` : celles de la rencontre, dans la carte des notions. */
export function problemes(b: Brouillon, solutions: Solutions, notions: readonly NotionCours[]): Probleme[] {
  return b.traces.flatMap((t, i) => {
    if (t.retiree) return [];
    const liste: string[] = [];
    const etat = etatTrace(t, solutions);
    if (vide(t.titre)) liste.push("le titre est vide");
    if (etat === "incomplete") liste.push("le code est vide");
    if (etat === "erreur") liste.push("la solution ne peut pas être calculée");
    if (etat === "a-verifier") liste.push("calcul de la solution en cours");
    if (etat === "verifiee" && t.etapes.length === 0) liste.push("le programme n'a aucune ligne à noter");
    if (!notions.some((n) => t.notionsCarte?.includes(n.id))) liste.push("choisis au moins une notion de la carte");
    return liste.map((texte) => ({ traceId: t.id, texte: `trace ${i + 1}, ${texte}` }));
  });
}

/* ── Modifications ── */

/** Une valeur `undefined` retire le champ, comme s'il n'avait jamais été rempli. */
export function modifierTrace(b: Brouillon, id: string, changements: Partial<TraceBrouillon>): Brouillon {
  return { ...b, traces: b.traces.map((t) => (t.id === id ? (JSON.parse(JSON.stringify({ ...t, ...changements })) as TraceBrouillon) : t)) };
}

/** Explication écrite, ou relue telle quelle (`explication` inchangée) : elle n'est plus « à relire ». */
export function expliquer(b: Brouillon, id: string, etape: number, explication: string | undefined): Brouillon {
  const t = b.traces.find((x) => x.id === id)!;
  return modifierTrace(b, id, { etapes: t.etapes.map((e, i) => (i === etape ? { ...e, explication, aRelire: undefined } : e)) });
}

function idLibre(b: Brouillon): string {
  for (let i = b.traces.length + 1; ; i++) if (!b.traces.some((t) => t.id === `${b.id}-trace-${i}`)) return `${b.id}-trace-${i}`;
}

export function ajouterTrace(b: Brouillon): { brouillon: Brouillon; id: string } {
  const id = idLibre(b);
  // Comme le débogueur : la ligne d'un appel seul est notée de nouveau au retour.
  const t: TraceBrouillon = { id, titre: "", code: "", portees: [], etapes: [], notions: [], notionsCarte: [], retourApresAppelSeul: true, resolu: "" };
  return { brouillon: { ...b, traces: [...b.traces, { ...t, resolu: programme(t) }] }, id };
}

export function dupliquerTrace(b: Brouillon, id: string): { brouillon: Brouillon; id: string } {
  const i = b.traces.findIndex((t) => t.id === id);
  const { page: _page, retiree: _retiree, ...copie } = JSON.parse(JSON.stringify(b.traces[i])) as TraceBrouillon;
  const nouvel = idLibre(b);
  return { brouillon: { ...b, traces: [...b.traces.slice(0, i + 1), { ...copie, id: nouvel, titre: `${copie.titre} (copie)` }, ...b.traces.slice(i + 1)] }, id: nouvel };
}

/** Retire une trace enregistrée (ou la remet); efface une trace qui vient d'être ajoutée. */
export function basculerTrace(b: Brouillon, id: string, original: Brouillon): Brouillon {
  if (!originaleDe(original, id)) return { ...b, traces: b.traces.filter((t) => t.id !== id) };
  return modifierTrace(b, id, { retiree: b.traces.find((t) => t.id === id)?.retiree ? undefined : true });
}

export function deplacerTrace(b: Brouillon, i: number, d: -1 | 1): Brouillon {
  if (i + d < 0 || i + d >= b.traces.length) return b;
  const traces = [...b.traces];
  [traces[i], traces[i + d]] = [traces[i + d], traces[i]];
  return { ...b, traces };
}

/* ── Recherche (liste) ── */

const simplifier = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Où le texte apparaît d'abord dans la trace, sans accents ni majuscules; null : nulle part. */
export function trouver(t: TraceCours, texte: string): { ou: string; etape?: number } | null {
  const cherche = simplifier(texte.trim());
  const contient = (s: string | undefined) => !!s && simplifier(s).includes(cherche);
  if (!cherche) return null;
  if (contient(t.titre)) return { ou: "le titre" };
  if (t.notions?.some(contient)) return { ou: "les notions" };
  if (contient(t.code)) return { ou: "le code" };
  if (contient(t.introduction)) return { ou: "l'introduction" };
  const etape = t.etapes.findIndex((e) => contient(e.explication));
  return etape < 0 ? null : { ou: `l'explication de l'étape ${etape + 1}`, etape };
}
