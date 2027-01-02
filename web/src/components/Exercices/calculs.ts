/**
 * Calculs purs sur les exercices (aucune dépendance au navigateur ni à Firebase) : testés par calculs.test.mjs.
 */
import type { EtatExecution, ExerciceCatalogue, ExerciceDoc, LectureNotion, LigneSignalee, Statut } from "./types";
import { premierDuMois } from "../../utils/premierDuMois";

export const STATUTS: Statut[] = ["parfait", "a-ameliorer", "erreur", "en-correction", "remis", "non-commence"];

export const LIBELLES: Record<Statut, string> = {
  parfait: "Parfait",
  "a-ameliorer": "À améliorer",
  erreur: "En erreur",
  "en-correction": "En correction",
  remis: "Remis",
  "non-commence": "Non commencé",
};

/** Résultat de l'exécution, affiché avec « Remis » (un fait, sans jugement sur la qualité du code). */
export const LIBELLES_EXECUTION: Record<EtatExecution, string> = {
  ok: "s'exécute",
  saisie: "s'exécute (attend une saisie)",
  erreur: "erreur à l'exécution",
  delai: "délai d'exécution dépassé",
};

export type Comptes = Record<Statut, number> & { total: number };

export type Exercices = ReadonlyMap<string, ExerciceDoc>;

/**
 * Les statuts IAG peuvent-ils être montrés? Seulement si l'étudiant a accepté. Sans décision (null : jamais décidé, ou
 * décision retirée) ou après un refus : non. Pendant la lecture du choix (undefined), on les montre pour éviter un
 * clignotement (sans consentement, le serveur n'écrit de toute façon aucun statut).
 */
export function iagAutoriseDe(consentement: { retroactionIag: boolean } | null | undefined): boolean {
  return consentement === undefined || consentement?.retroactionIag === true;
}

/**
 * État affiché d'un exercice. `iagAutorise` : faux si l'étudiant a refusé (ou retiré) son consentement : un ancien
 * statut IAG n'est alors plus montré, l'exercice est « remis ».
 * - aucun document : non commencé;
 * - statut IAG (et consentement) : ce statut;
 * - rétroaction IAG attendue (Qwen injoignable), sans statut encore : en correction;
 * - sinon : remis (avec le résultat de l'exécution).
 */
export function statutDe(doc: ExerciceDoc | undefined, iagAutorise = true): Statut {
  if (!doc) return "non-commence";
  if (iagAutorise && doc.statut) return doc.statut;
  if (iagAutorise && doc.iagEnAttente) return "en-correction";
  return "remis";
}

/**
 * Un exercice déjà corrigé dont une nouvelle version attend sa correction (reçue au push, ou Qwen injoignable) : l'ancien
 * statut reste affiché (il est vrai pour la dernière version corrigée), avec une pastille bleue « Nouvelle version en
 * correction ».
 */
export function nouvelleVersionEnCorrection(doc: ExerciceDoc | undefined, iagAutorise = true): boolean {
  return iagAutorise && !!doc?.statut && doc.iagEnAttente;
}

/** Nombre d'exercices déjà corrigés dont une nouvelle version attend sa correction (pastille bleue). */
export function nouvellesVersions(catalogue: readonly ExerciceCatalogue[], exercices: Exercices, iagAutorise = true): number {
  return catalogue.filter((exo) => nouvelleVersionEnCorrection(exercices.get(exo.id), iagAutorise)).length;
}

/** « 1 nouvelle version en correction », « 2 nouvelles versions en correction ». */
export function texteNouvellesVersions(n: number): string {
  return n > 1 ? `${n} nouvelles versions en correction` : `${n} nouvelle version en correction`;
}

/** Texte de l'exécution à afficher avec « Remis », ou null s'il n'est pas connu. */
export function libelleExecution(doc: ExerciceDoc | undefined): string | null {
  return doc?.execution ? LIBELLES_EXECUTION[doc.execution.etat] : null;
}

export function comptesVides(): Comptes {
  return { parfait: 0, "a-ameliorer": 0, erreur: 0, "en-correction": 0, remis: 0, "non-commence": 0, total: 0 };
}

/** Nombre d'exercices de chaque état parmi ceux du catalogue (un exercice sans document est « non commencé »). */
export function compter(catalogue: readonly ExerciceCatalogue[], exercices: Exercices, iagAutorise = true): Comptes {
  const comptes = comptesVides();
  for (const exo of catalogue) {
    comptes[statutDe(exercices.get(exo.id), iagAutorise)] += 1;
    comptes.total += 1;
  }
  return comptes;
}

/** Exercices à reprendre : ceux en erreur, puis ceux à améliorer, dans l'ordre de la page. Aucun sans consentement (statuts IAG). */
export function aReprendre(catalogue: readonly ExerciceCatalogue[], exercices: Exercices, iagAutorise = true): { exo: ExerciceCatalogue; statut: Statut; enCorrection: boolean }[] {
  return (["erreur", "a-ameliorer"] as const).flatMap((statut) =>
    catalogue
      .filter((exo) => statutDe(exercices.get(exo.id), iagAutorise) === statut)
      .map((exo) => ({ exo, statut, enCorrection: nouvelleVersionEnCorrection(exercices.get(exo.id), iagAutorise) })),
  );
}

/** Numéros de rencontre du catalogue, du plus petit au plus grand. */
export function rencontresDe(catalogue: readonly ExerciceCatalogue[]): number[] {
  return [...new Set(catalogue.map((e) => e.rencontre))].sort((a, b) => a - b);
}

export function exercicesDeRencontre(catalogue: readonly ExerciceCatalogue[], rencontre: number): ExerciceCatalogue[] {
  return catalogue.filter((e) => e.rencontre === rencontre);
}

export function compterParRencontre(catalogue: readonly ExerciceCatalogue[], exercices: Exercices): Record<number, Comptes> {
  const resultat: Record<number, Comptes> = {};
  for (const r of rencontresDe(catalogue)) resultat[r] = compter(exercicesDeRencontre(catalogue, r), exercices);
  return resultat;
}

/** Part d'exercices parfaits, en pourcentage entier (0 s'il n'y a aucun exercice). */
export function pourcentParfaits(comptes: Comptes): number {
  return comptes.total ? Math.round((comptes.parfait / comptes.total) * 100) : 0;
}

/**
 * Notions d'un exercice avec le verdict de l'étudiant :
 * - pas de document : « a-venir » (rien n'a encore été remis);
 * - document sans aucun verdict (analyse non faite, consentement refusé) : « a-venir »;
 * - sinon, une notion absente des verdicts est « non-demontree ».
 */
export function lectureNotions(exo: ExerciceCatalogue, doc: ExerciceDoc | undefined): LectureNotion[] {
  const verdicts = new Map((doc?.notions ?? []).map((v) => [v.id, v]));
  // Un verdict ajouté par l'enseignant·e ne veut pas dire que l'analyse des autres notions est faite.
  const analysee = (doc?.notions ?? []).some((v) => !v.revisee || v.auto);
  return exo.notions.map((n) => {
    const v = verdicts.get(n.id);
    if (v) return { id: n.id, label: n.label, etat: v.etat, justification: v.justification, ...(v.revisee ? { revisee: true } : {}) };
    return { id: n.id, label: n.label, etat: analysee ? "non-demontree" : "a-venir" };
  });
}

/** Le statut ou au moins une notion a été modifié par un·e enseignant·e (mention « Révisé par ton enseignant·e »). */
export function estRevise(doc: ExerciceDoc | undefined): boolean {
  return !!doc && (!!doc.statutRevise || doc.notions.some((n) => n.revisee));
}

/**
 * Écran 26 : le statut et les verdicts se contredisent-ils? Simple avertissement, rien n'est bloqué ni changé tout seul.
 * null : rien à signaler (y compris si aucune notion n'a encore de verdict).
 */
export function contradiction(statut: Statut, notions: readonly LectureNotion[]): string | null {
  const aRevoir = notions.filter((n) => n.etat === "a-revoir");
  if (statut === "parfait" && aRevoir.length > 0) {
    const noms = aRevoir.map((n) => `« ${n.label} »`).join(", ");
    return aRevoir.length > 1
      ? `le statut est « Parfait », mais les notions ${noms} sont « À revoir ».`
      : `le statut est « Parfait », mais la notion ${noms} est « À revoir ».`;
  }
  if ((statut === "a-ameliorer" || statut === "erreur") && aRevoir.length === 0 && notions.some((n) => n.etat === "acquise")) {
    return `aucune notion n'est « À revoir », mais le statut est « ${LIBELLES[statut]} ».`;
  }
  return null;
}

/** La remarque n'est affichée qu'une fois validée par l'enseignant. */
export function remarqueVisible(doc: ExerciceDoc | undefined): string | null {
  return doc && doc.remarqueEtat === "validee" && doc.remarque ? doc.remarque : null;
}

/**
 * La comparaison (écran 3) n'est offerte que pour « parfait » et « à améliorer » (statut IAG, donc avec consentement) :
 * un exercice en erreur ou seulement remis ne montre pas la solution possible (le serveur ne la copie d'ailleurs pas).
 * Il faut aussi un code à comparer.
 */
export function peutComparer(doc: ExerciceDoc | undefined, iagAutorise = true): boolean {
  const statut = statutDe(doc, iagAutorise);
  return !!doc && (statut === "parfait" || statut === "a-ameliorer") && (!!doc.codeEtudiant || !!doc.solutionPossible);
}

/**
 * Un exercice « en erreur » ouvre la même fenêtre, sans la solution possible : son code, les lignes en erreur et ses
 * notions. Seulement avec le consentement (`iag`), puisque ce statut vient de l'IAG.
 */
export function peutVoirErreurs(doc: ExerciceDoc | undefined, iag: boolean): boolean {
  return iag && statutDe(doc) === "erreur" && (!!doc?.codeEtudiant || !!doc?.notions.length);
}

/** Date lisible en français (« 14 octobre 2026 à 10 h 42 »); null si inconnue. */
export function dateLisible(ms: number): string | null {
  if (!ms) return null;
  return premierDuMois(new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(ms)));
}

/** Lignes du code, numérotées, avec les signalements de chacune (pour l'affichage). */
export function lignesNumerotees(
  code: string,
  signalees: readonly LigneSignalee[] = [],
): { numero: number; texte: string; types: LigneSignalee["type"][] }[] {
  const parLigne = new Map<number, LigneSignalee["type"][]>();
  for (const s of signalees) parLigne.set(s.ligne, [...(parLigne.get(s.ligne) ?? []), s.type]);
  return code
    .replace(/\r\n/g, "\n")
    .replace(/\n+$/, "")
    .split("\n")
    .map((texte, i) => ({ numero: i + 1, texte, types: [...new Set(parLigne.get(i + 1) ?? [])] }));
}

/** Nombre de remarques en attente de validation parmi les exercices donnés (écran de l'enseignant). */
export function remarquesEnAttente(exercices: Exercices): number {
  let n = 0;
  exercices.forEach((d) => {
    if (d.remarqueEtat === "en-attente") n += 1;
  });
  return n;
}
