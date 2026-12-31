/**
 * Logique de l'éditeur des auto-évaluations, sans React ni Firebase (testée par brouillon.test.mjs).
 *
 * - Variantes, questions et versions déjà enregistrées : « retirées » (drapeau), jamais effacées, car les tentatives des
 *   étudiant·es les désignent par leur numéro. Celles qui viennent d'être ajoutées sont vraiment effacées.
 * - Vérification : ce que Python affiche est gardé dans `Sorties`, par programme exécuté. Un programme et sa réponse
 *   inchangés depuis la version chargée sont tenus pour vérifiés (ils l'ont été avant d'être en ligne).
 */
import type { NotionCours } from "../../data/notions/types";
import { notionDe } from "../Notions/carte";
import { nettoyerCode } from "../ValidationConnaissances/correction";
import type { Preambule, Questionnaire, QuestionValidation, TableauDonnees, Variante } from "../ValidationConnaissances/types";

/** Résultat d'une exécution; `texte` : ce que la console affiche, ou le message d'erreur. */
export interface Sortie {
  ok: boolean;
  texte: string;
}
export type Sorties = ReadonlyMap<string, Sortie>;

export type EtatVariante = "retiree" | "verifiee" | "a-verifier" | "differente" | "erreur" | "incomplete";

const nettoyerSortie = (s: string): string => s.replace(/\r\n/g, "\n").replace(/\s+$/, "");
const vide = (s: string | undefined): boolean => !s?.trim();

/** Copie modifiable, avec les codes sans saut de ligne au début ni à la fin. */
export function ouvrir(q: Questionnaire): Questionnaire {
  const copie = JSON.parse(JSON.stringify(q)) as Questionnaire;
  if (copie.preambule) copie.preambule.code = nettoyerCode(copie.preambule.code);
  copie.versions?.forEach((v) => (v.code = nettoyerCode(v.code)));
  copie.questions.forEach((x) => x.variantes.forEach((v) => v.code !== undefined && (v.code = nettoyerCode(v.code))));
  return copie;
}

/* ── Programmes à exécuter ── */

const preambuleDe = (q: Questionnaire, v: number): Preambule | undefined => (q.versions ? q.versions[v] : q.preambule);

/** Programme complet d'une variante : les données communes, puis son code. */
export function programme(q: Questionnaire, variante: Variante, v: number): string {
  const p = preambuleDe(q, v);
  return (p ? `${p.code}\n` : "") + (variante.code ?? "");
}

const MARQUE = "__donnees__";
/** Programme qui décrit le tableau de données tel que Pandas l'affiche. */
export function programmeTableau(p: Preambule): string {
  return [
    p.code,
    "import json as _json, pandas as _pd",
    `_df = ${p.tableau!.expression}`,
    `print(${JSON.stringify(MARQUE)} + _json.dumps({'colonnes': [str(c) for c in _df.columns], 'lignes': [['NaN' if _pd.isna(v) else str(v) for v in r] for r in _df.itertuples(index=False)]}))`,
  ].join("\n");
}

export function lireTableau(p: Preambule, sortie: string): TableauDonnees | null {
  const i = sortie.lastIndexOf(MARQUE);
  if (i < 0) return null;
  try {
    return { expression: p.tableau!.expression, ...(JSON.parse(sortie.slice(i + MARQUE.length)) as Pick<TableauDonnees, "colonnes" | "lignes">) };
  } catch {
    return null;
  }
}

/** Questionnaire dont les tableaux de données correspondent au code (recalculés par Python). */
export function avecTableaux(q: Questionnaire, sorties: Sorties): Questionnaire {
  const maj = (p: Preambule): Preambule => {
    const s = p.tableau && sorties.get(programmeTableau(p));
    const tableau = s?.ok ? lireTableau(p, s.texte) : null;
    return tableau ? { ...p, tableau } : p;
  };
  return { ...q, ...(q.preambule ? { preambule: maj(q.preambule) } : {}), ...(q.versions ? { versions: q.versions.map(maj) } : {}) };
}

/* ── État des variantes et des données ── */

export const versionRetiree = (q: Questionnaire, v: number): boolean => {
  const liees = q.questions.filter((x) => x.parVersion);
  return liees.length > 0 && liees.every((x) => x.variantes[v]?.retiree);
};

export function etatVariante(q: Questionnaire, question: QuestionValidation, v: number, original: Questionnaire, sorties: Sorties): EtatVariante {
  const variante = question.variantes[v];
  if (variante.retiree) return "retiree";
  if (vide(variante.reponse) || (vide(variante.code) && vide(variante.enonce ?? question.enonce))) return "incomplete";
  if (vide(variante.code)) return "verifiee";
  const code = programme(q, variante, v);
  const avant = original.questions.find((x) => x.id === question.id)?.variantes[v];
  const attendues = (x: Variante) => [x.reponse, ...(x.acceptees ?? [])].map(nettoyerSortie);
  if (avant && programme(original, avant, v) === code && JSON.stringify(attendues(avant)) === JSON.stringify(attendues(variante))) return "verifiee";
  const s = sorties.get(code);
  if (!s) return "a-verifier";
  if (!s.ok) return "erreur";
  return attendues(variante).includes(nettoyerSortie(s.texte)) ? "verifiee" : "differente";
}

export function etatDonnees(q: Questionnaire, v: number, original: Questionnaire, sorties: Sorties): "verifiee" | "a-verifier" | "erreur" {
  const p = preambuleDe(q, v);
  const avant = preambuleDe(original, v);
  if (!p?.tableau || p.code === avant?.code) return "verifiee";
  const s = sorties.get(programmeTableau(p));
  if (!s) return "a-verifier";
  return s.ok && lireTableau(p, s.texte) ? "verifiee" : "erreur";
}

/** Prochain programme à exécuter : d'abord la question affichée. null : tout est vérifié. */
export function prochainProgramme(q: Questionnaire, original: Questionnaire, sorties: Sorties, questionId?: string | null): string | null {
  const versions = q.versions ?? (q.preambule ? [q.preambule] : []);
  for (let v = 0; v < versions.length; v++) {
    if (!versionRetiree(q, v) && etatDonnees(q, v, original, sorties) === "a-verifier") return programmeTableau(versions[v]);
  }
  const ordre = [...q.questions].sort((a, b) => Number(b.id === questionId) - Number(a.id === questionId));
  for (const x of ordre) {
    if (x.retiree) continue;
    const v = x.variantes.findIndex((_, i) => etatVariante(q, x, i, original, sorties) === "a-verifier");
    if (v >= 0) return programme(q, x.variantes[v], v);
  }
  return null;
}

/* ── Ce qui empêche d'enregistrer ── */

export interface Probleme {
  texte: string;
  questionId?: string;
  variante?: number;
  version?: number;
}

/** `notions` : celles de la rencontre, dans la carte des notions. */
export function problemes(q: Questionnaire, original: Questionnaire, sorties: Sorties, notions: readonly NotionCours[]): Probleme[] {
  const liste: Probleme[] = [];
  const seuil = q.seuilReussite ?? 90;
  if (vide(q.titre)) liste.push({ texte: "le titre est vide" });
  if (!Number.isInteger(seuil) || seuil < 1 || seuil > 100) liste.push({ texte: "le seuil de réussite doit être de 1 à 100" });
  q.versions?.forEach((p, v) => {
    if (versionRetiree(q, v)) return;
    const etat = etatDonnees(q, v, original, sorties);
    const nom = `données, version ${v + 1}`;
    if (vide(p.titre)) liste.push({ version: v, texte: `${nom}, le titre est vide` });
    if (etat === "erreur") liste.push({ version: v, texte: `${nom}, le code ne crée pas de tableau` });
    if (etat === "a-verifier") liste.push({ version: v, texte: `${nom}, vérification avec Python en cours` });
  });
  const actives = q.questions.filter((x) => !x.retiree);
  if (!actives.length) liste.push({ texte: "il faut au moins une question" });
  actives.forEach((x) => {
    const nom = `question ${q.questions.indexOf(x) + 1}`;
    const ajouter = (texte: string, variante?: number) => liste.push({ questionId: x.id, variante, texte: `${nom}${variante === undefined ? "" : `, ${x.parVersion ? "version" : "variante"} ${variante + 1}`}, ${texte}` });
    if (vide(x.notion)) ajouter("la notion est vide");
    if (!x.defi && !notionDe(notions, x)) ajouter("choisis la notion où elle compte");
    if (vide(x.justification)) ajouter("« Pourquoi cette question ? » est vide");
    const restantes = x.variantes.filter((v) => !v.retiree).length;
    if (!restantes) ajouter("il faut au moins une variante");
    else if (!x.parVersion && (x.nombre ?? 1) > restantes) ajouter(`posée ${x.nombre} fois, mais seulement ${restantes} variante${restantes > 1 ? "s" : ""}`);
    const programmes = x.variantes.map((v, i) => (v.retiree || vide(v.code) ? null : programme(q, v, i).trim()));
    x.variantes.forEach((variante, v) => {
      const etat = etatVariante(q, x, v, original, sorties);
      if (etat === "retiree") return;
      if (etat === "incomplete") ajouter(vide(variante.reponse) ? "la réponse est vide" : "le code est vide", v);
      else if (etat === "erreur") ajouter("le code produit une erreur", v);
      else if (etat === "differente") ajouter("la réponse ne correspond pas à Python", v);
      else if (etat === "a-verifier") ajouter("vérification avec Python en cours", v);
      if (vide(variante.explication)) ajouter("l'explication est vide", v);
      const jumelle = programmes[v] === null ? v : programmes.indexOf(programmes[v]);
      if (jumelle !== v) ajouter(`même code que la ${x.parVersion ? "version" : "variante"} ${jumelle + 1}`, v);
    });
  });
  return liste;
}

/* ── Modifications ── */

const majQuestion = (q: Questionnaire, id: string, f: (x: QuestionValidation) => QuestionValidation): Questionnaire => ({ ...q, questions: q.questions.map((x) => (x.id === id ? f(x) : x)) });

export function modifierQuestion(q: Questionnaire, id: string, changements: Partial<QuestionValidation>): Questionnaire {
  return majQuestion(q, id, (x) => ({ ...x, ...changements }));
}

export function modifierVariante(q: Questionnaire, id: string, v: number, changements: Partial<Variante>): Questionnaire {
  return majQuestion(q, id, (x) => ({ ...x, variantes: x.variantes.map((y, i) => (i === v ? { ...y, ...changements } : y)) }));
}

/** Nouvelle variante, à la fin : copie de la variante `modele`, à modifier. */
export function ajouterVariante(q: Questionnaire, id: string, modele: number): Questionnaire {
  return majQuestion(q, id, (x) => ({ ...x, variantes: [...x.variantes, { ...x.variantes[modele], retiree: undefined }] }));
}

/** Retire une variante enregistrée (ou la remet); efface une variante qui vient d'être ajoutée. */
export function basculerVariante(q: Questionnaire, id: string, v: number, original: Questionnaire): Questionnaire {
  const enregistrees = original.questions.find((x) => x.id === id)?.variantes.length ?? 0;
  return majQuestion(q, id, (x) =>
    v >= enregistrees && !x.variantes[v].retiree
      ? { ...x, variantes: x.variantes.filter((_, i) => i !== v) }
      : { ...x, variantes: x.variantes.map((y, i) => (i === v ? { ...y, retiree: y.retiree ? undefined : true } : y)) },
  );
}

/** Retire une question enregistrée (ou la remet); efface une question qui vient d'être ajoutée. */
export function basculerQuestion(q: Questionnaire, id: string, original: Questionnaire): Questionnaire {
  if (!original.questions.some((x) => x.id === id)) return { ...q, questions: q.questions.filter((x) => x.id !== id) };
  return majQuestion(q, id, (x) => ({ ...x, retiree: x.retiree ? undefined : true }));
}

/** Identifiant stable d'une nouvelle question (clé de la progression des étudiant·es). */
function idLibre(q: Questionnaire): string {
  for (let i = q.questions.length + 1; ; i++) if (!q.questions.some((x) => x.id === `question-${i}`)) return `question-${i}`;
}

export function ajouterQuestion(q: Questionnaire, defi: boolean): { questionnaire: Questionnaire; id: string } {
  const id = idLibre(q);
  const variante = (v: number): Variante => ({ code: "", reponse: "", explication: "", ...(versionRetiree(q, v) ? { retiree: true } : {}) });
  const question: QuestionValidation = {
    id,
    notion: "",
    justification: "",
    ...(defi ? { defi: true } : {}),
    ...(q.versions ? { parVersion: true } : {}),
    variantes: (q.versions ?? [null]).map((_, v) => variante(v)),
  };
  return { questionnaire: { ...q, questions: [...q.questions, question] }, id };
}

export function dupliquerQuestion(q: Questionnaire, id: string): { questionnaire: Questionnaire; id: string } {
  const i = q.questions.findIndex((x) => x.id === id);
  const copie = { ...(JSON.parse(JSON.stringify(q.questions[i])) as QuestionValidation), id: idLibre(q) };
  // Une copie n'a aucune tentative : ses variantes retirées n'ont pas à garder leur place (sauf si elles suivent les versions).
  if (!copie.parVersion) copie.variantes = copie.variantes.filter((v) => !v.retiree);
  return { questionnaire: { ...q, questions: [...q.questions.slice(0, i + 1), copie, ...q.questions.slice(i + 1)] }, id: copie.id };
}

export function deplacerQuestion(q: Questionnaire, i: number, d: -1 | 1): Questionnaire {
  if (i + d < 0 || i + d >= q.questions.length) return q;
  const questions = [...q.questions];
  [questions[i], questions[i + d]] = [questions[i + d], questions[i]];
  return { ...q, questions };
}

/* ── Versions (données communes) ── */

export function modifierVersion(q: Questionnaire, v: number, changements: Partial<Preambule>): Questionnaire {
  return { ...q, versions: q.versions!.map((p, i) => (i === v ? { ...p, ...changements } : p)) };
}

/** Nouvelle version : copie des données `modele` et de la variante correspondante de chaque question. */
export function ajouterVersion(q: Questionnaire, modele: number): Questionnaire {
  return {
    ...q,
    versions: [...q.versions!, { ...q.versions![modele] }],
    questions: q.questions.map((x) => (x.parVersion ? { ...x, variantes: [...x.variantes, { ...x.variantes[modele], retiree: undefined }] } : x)),
  };
}

export function basculerVersion(q: Questionnaire, v: number, original: Questionnaire): Questionnaire {
  const retiree = versionRetiree(q, v);
  if (!retiree && v >= (original.versions?.length ?? 0)) {
    return {
      ...q,
      versions: q.versions!.filter((_, i) => i !== v),
      questions: q.questions.map((x) => (x.parVersion ? { ...x, variantes: x.variantes.filter((_, i) => i !== v) } : x)),
    };
  }
  return { ...q, questions: q.questions.map((x) => (x.parVersion ? { ...x, variantes: x.variantes.map((y, i) => (i === v ? { ...y, retiree: retiree ? undefined : true } : y)) } : x)) };
}

/* ── Recherche (liste des questionnaires) ── */

export interface Trouvaille {
  question: QuestionValidation;
  numero: number;
  /** Première variante où le texte apparaît; absent : dans la question elle-même. */
  variante?: number;
}

const simplifier = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Questions qui contiennent le texte (notion, justification, code, réponse ou explication), sans accents ni majuscules. */
export function chercher(q: Questionnaire, texte: string): Trouvaille[] {
  const t = simplifier(texte.trim());
  if (!t) return [];
  const contient = (...champs: (string | undefined)[]) => champs.some((c) => c && simplifier(c).includes(t));
  return q.questions.flatMap((question, i): Trouvaille[] => {
    if (contient(question.notion, question.justification, question.enonce)) return [{ question, numero: i + 1 }];
    const variante = question.variantes.findIndex((v) => contient(v.code, v.reponse, v.explication, v.enonce));
    return variante < 0 ? [] : [{ question, numero: i + 1, variante }];
  });
}
