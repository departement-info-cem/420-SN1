/**
 * Lecture défensive d'un document progression/{uid}/exercices/{id} : le serveur l'écrit, mais le site ne
 * lui fait pas aveuglément confiance (forme inattendue, ancien format) et ignore ce qui n'est pas conforme.
 * Sans dépendance au navigateur ni à Firebase : testé par calculs.test.mjs.
 */
import type { EtatExecution, EtatNotion, ExerciceDoc, LigneSignalee, RemarqueEtat, StatutIag, VerdictNotion } from "./types";

const STATUTS_VALIDES = ["parfait", "a-ameliorer", "erreur"] as const;
const ETATS_EXECUTION: EtatExecution[] = ["ok", "saisie", "erreur", "delai"];
const ETATS_VALIDES: EtatNotion[] = ["acquise", "a-revoir", "non-demontree"];
const REMARQUES_VALIDES: RemarqueEtat[] = ["aucune", "en-attente", "validee", "non-publiee"];

/** Texte affiché dans la page : borné, pour qu'un document démesuré ne ralentisse pas l'affichage. */
const MAX_TEXTE = 20000;

function texte(valeur: unknown, max = MAX_TEXTE): string | undefined {
  return typeof valeur === "string" && valeur.length <= max ? valeur : undefined;
}

function millis(valeur: unknown): number {
  const v = valeur as { toMillis?: () => number } | null | undefined;
  return typeof v?.toMillis === "function" ? v.toMillis() : typeof valeur === "number" ? valeur : 0;
}

function verdict(brut: unknown): VerdictNotion | null {
  const b = brut as Record<string, unknown> | null;
  if (!b || typeof b.id !== "string" || !ETATS_VALIDES.includes(b.etat as EtatNotion)) return null;
  const justification = texte(b.justification, 600);
  return { id: b.id, etat: b.etat as EtatNotion, ...(justification ? { justification } : {}) };
}

/** Lignes signalées valides, sans doublon, triées (au plus 50). */
function lignes(brut: unknown): LigneSignalee[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  const resultat: LigneSignalee[] = [];
  for (const l of brut) {
    const b = l as Record<string, unknown> | null;
    if (!b || !Number.isInteger(b.ligne) || (b.ligne as number) < 1) continue;
    if (b.type !== "erreur" && b.type !== "amelioration") continue;
    if (b.source !== "execution" && b.source !== "iag") continue;
    const cle = `${b.ligne}-${b.type}`;
    if (vues.has(cle)) continue;
    vues.add(cle);
    resultat.push({ ligne: b.ligne as number, type: b.type, source: b.source });
  }
  return resultat.sort((a, b) => a.ligne - b.ligne).slice(0, 50);
}

/**
 * Décision d'un·e enseignant·e (functions/enseignants.js, modifierEvaluation). Elle porte sur une version précise du code :
 * ignorée si une version plus récente a été corrigée depuis.
 */
function correctionEnseignant(d: Record<string, unknown>): { statut?: StatutIag; notions: Map<string, EtatNotion>; le: number } | null {
  const c = d.correctionEnseignant as Record<string, unknown> | null | undefined;
  if (!c || typeof c !== "object" || typeof d.commitSha !== "string" || c.commitSha !== d.commitSha) return null;
  const statut = STATUTS_VALIDES.find((s) => s === c.statut);
  const notions = new Map<string, EtatNotion>();
  for (const [id, etat] of Object.entries((c.notions as Record<string, unknown> | null) ?? {})) {
    if (ETATS_VALIDES.includes(etat as EtatNotion)) notions.set(id, etat as EtatNotion);
  }
  return { ...(statut ? { statut } : {}), notions, le: millis(c.le) };
}

function execution(brut: unknown): ExerciceDoc["execution"] {
  const b = brut as Record<string, unknown> | null;
  if (!b || !ETATS_EXECUTION.includes(b.etat as EtatExecution)) return undefined;
  const ligne = Number.isInteger(b.ligne) && (b.ligne as number) >= 1 ? (b.ligne as number) : undefined;
  return { etat: b.etat as EtatExecution, ...(ligne ? { ligne } : {}) };
}

/**
 * Marque « reçu » écrite par le relais GitHub dès le push (functions/relais-github.js), pour un étudiant qui a consenti :
 * le code est en route vers le correcteur. Ignorée après 7 jours (durée de conservation des messages Pub/Sub) : un
 * message perdu ne laisse pas l'exercice « En correction » pour toujours. Le correcteur la retire normalement lui-même.
 */
export const DUREE_MARQUE_RECU = 7 * 24 * 3600 * 1000;

function marqueRecu(d: Record<string, unknown>, maintenant: number): boolean {
  if (typeof d.recuSha !== "string" || d.recuSha === d.commitSha) return false;
  const le = millis(d.recuLe);
  return le === 0 || maintenant - le < DUREE_MARQUE_RECU;
}

/**
 * null : document absent ou non conforme (l'exercice est alors affiché comme non commencé).
 * Un document valide a un statut IAG, une rétroaction en attente (« en correction »), ou la marque « remis » (exercice
 * reçu; sans consentement, il n'est pas vérifié).
 */
export function normaliserExercice(donnees: unknown, maintenant: number = Date.now()): ExerciceDoc | null {
  const d = donnees as Record<string, unknown> | null;
  if (!d || typeof d !== "object" || typeof d.rencontre !== "number") return null;
  const statutAuto = STATUTS_VALIDES.find((s) => s === d.statut);
  const decision = correctionEnseignant(d);
  // La décision de l'enseignant·e l'emporte partout (affichage, comptes, solution possible).
  const statut = decision?.statut ?? statutAuto;
  const resultatExecution = execution(d.execution);
  // « En correction » : rétroaction IAG attendue (Qwen injoignable), ou nouvelle remise reçue, pas encore corrigée.
  const iagEnAttente = d.iagEnAttente === true || marqueRecu(d, maintenant);
  // « remis » : écrit pour toute remise traitée, y compris sans consentement (ni statut ni exécution).
  if (!statut && !resultatExecution && !iagEnAttente && d.remis !== true) return null;

  const remarqueEtat = REMARQUES_VALIDES.includes(d.remarqueEtat as RemarqueEtat) ? (d.remarqueEtat as RemarqueEtat) : "aucune";
  // Jamais de texte non validé : même si le serveur en écrivait par erreur, il ne serait pas affiché.
  const remarque = remarqueEtat === "validee" ? texte(d.remarque, 2000) : undefined;
  // Même règle pour les justifications des notions : elles sont du texte rédigé par l'IAG, relu par l'enseignant.
  const notionsAuto = (Array.isArray(d.notions) ? d.notions : [])
    .map(verdict)
    .filter((v): v is VerdictNotion => v !== null)
    .map(({ justification, ...v }) => (remarqueEtat === "validee" && justification ? { ...v, justification } : v));
  // Notion modifiée : la justification de l'IAG défendait l'ancien verdict, elle n'est plus montrée avec le nouveau.
  const notions: VerdictNotion[] = notionsAuto.map((v) => {
    const etat = decision?.notions.get(v.id);
    return etat ? { id: v.id, etat, revisee: true, auto: v.etat } : v;
  });
  decision?.notions.forEach((etat, id) => {
    if (!notionsAuto.some((v) => v.id === id)) notions.push({ id, etat, revisee: true });
  });

  return {
    rencontre: d.rencontre,
    corrige: typeof d.commitSha === "string",
    ...(typeof d.commitSha === "string" ? { commitSha: d.commitSha } : {}),
    ...(statut ? { statut } : {}),
    ...(decision?.statut ? { statutRevise: true, ...(statutAuto ? { statutAuto } : {}) } : {}),
    statutLe: decision?.statut ? decision.le : millis(d.statutLe),
    retroactionLe: millis(d.retroactionLe),
    ...(millis(d.premierDepotLe) ? { premierDepotLe: millis(d.premierDepotLe) } : {}),
    ...(resultatExecution ? { execution: resultatExecution } : {}),
    lignes: lignes(d.lignes),
    iagEnAttente,
    notions,
    remarqueEtat,
    ...(remarque ? { remarque } : {}),
    ...(texte(d.codeEtudiant) ? { codeEtudiant: texte(d.codeEtudiant) } : {}),
    // Solution seulement pour « parfait » et « à améliorer », même si le document en contenait une autrement.
    ...((statut === "parfait" || statut === "a-ameliorer") && texte(d.solutionPossible)
      ? { solutionPossible: texte(d.solutionPossible) }
      : {}),
  };
}
