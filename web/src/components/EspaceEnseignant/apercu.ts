/**
 * Calculs de l'accueil de l'espace enseignant, sans React ni Firebase : testés par apercu.test.mjs (npm run test:espace).
 */
import { exercicesDeRencontre, statutDe } from "../Exercices/calculs";
import { estCompteTest, iagEtudiant, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue } from "../Exercices/types";
import { prochainesSeances, seancesDe, type EntreeCours, type Seance } from "../EspaceEtudiant/accueil";
import { situationDuGroupe, type EntreeCalendrier } from "../MonGroupe/monGroupe";
import { cleQuestionnaire, type ColonneCalculee, type LigneCarte } from "../Notions/carte";
import type { Item } from "../Validation/validation";

export interface SituationCours {
  groupe: string;
  /** Prochain cours; absent : session terminée. Sans date : groupe absent des calendriers. */
  prochaine?: Seance;
  /** Dernière rencontre donnée qui a des notions : ce qu'il y a à reprendre en début de cours. */
  precedente?: number;
}

/** Où en est chaque groupe, le prochain cours d'abord. Sans calendrier : d'après le dernier exercice remis. */
export function situationsDe(
  entrees: readonly (EntreeCours & EntreeCalendrier)[],
  groupes: readonly string[],
  etudiantsDe: (groupe: string) => readonly EtudiantSuivi[],
  avecNotions: readonly number[],
  aujourdhui: string,
): SituationCours[] {
  return groupes
    .map((groupe): SituationCours => {
      const seances = seancesDe(entrees, situationDuGroupe([...entrees], groupe, aujourdhui).dates);
      const dates = seances.some((s) => s.date);
      const travaillee = Math.max(0, ...etudiantsDe(groupe).filter((e) => !estCompteTest(e)).flatMap((e) => [...e.exercices.values()].map((d) => d.rencontre)));
      const prochaine = dates ? prochainesSeances(seances, aujourdhui)[0] : seances.find((s) => s.rencontre === travaillee + 1);
      const donnees = seances.filter((s) => (dates ? !!s.date && s.date < aujourdhui : s.rencontre <= travaillee)).map((s) => s.rencontre);
      const precedente = donnees.filter((r) => avecNotions.includes(r)).at(-1);
      return { groupe, ...(prochaine ? { prochaine } : {}), ...(precedente ? { precedente } : {}) };
    })
    .sort((a, b) => (a.prochaine?.date ?? "9999").localeCompare(b.prochaine?.date ?? "9999") || a.groupe.localeCompare(b.groupe));
}

/** Dernière rencontre donnée à tous les groupes; undefined s'il manque un groupe, ou s'il n'y en a qu'un. */
export function rencontreCommune(situations: readonly SituationCours[]): number | undefined {
  if (situations.length < 2 || situations.some((s) => !s.precedente)) return undefined;
  return Math.min(...situations.map((s) => s.precedente as number));
}

/** Questionnaire fait : au moins une tentative complète; réussi : la dernière atteint le seuil (comme pour l'étudiant·e). */
export function avancement(etudiants: readonly EtudiantSuivi[], tentatives: ReadonlyMap<string, number>, rencontre: number, seuil: number): { faits: number; reussis: number } {
  const pourcents = etudiants.flatMap((e) => {
    const p = e.uid ? tentatives.get(cleQuestionnaire(e.uid, rencontre)) : undefined;
    return p === undefined ? [] : [p];
  });
  return { faits: pourcents.length, reussis: pourcents.filter((p) => p >= seuil).length };
}

/** Exercice de la rencontre le plus souvent en erreur; null si aucun. */
export function exerciceEnErreur(etudiants: readonly EtudiantSuivi[], catalogue: readonly ExerciceCatalogue[], rencontre: number): { exo: ExerciceCatalogue; n: number } | null {
  const comptes = exercicesDeRencontre(catalogue, rencontre)
    .map((exo) => ({ exo, n: etudiants.filter((e) => statutDe(e.exercices.get(exo.id), iagEtudiant(e)) === "erreur").length }))
    .sort((a, b) => b.n - a.n);
  return comptes[0]?.n ? comptes[0] : null;
}

/** Seuils de « Étudiant·es à aller voir ». */
export const NOTIONS_A_REVOIR = 3;
export const EXERCICES_EN_ERREUR = 3;
export const JOURS_SANS_REMISE = 10;
const JOUR = 86_400_000;

export interface AVoir {
  etudiant: EtudiantSuivi;
  causes: string[];
}

/** Jours depuis la dernière remise; Infinity : aucune; null : inconnu (remise en correction, ou documents sans date). */
function joursSansRemise(e: EtudiantSuivi, maintenant: number): number | null {
  const docs = [...e.exercices.values()];
  if (docs.length === 0) return Infinity;
  const derniere = Math.max(...docs.map((d) => d.retroactionLe));
  return docs.some((d) => d.iagEnAttente) || !derniere ? null : Math.floor((maintenant - derniere) / JOUR);
}

/**
 * Qui aller voir : beaucoup de notions à revoir ou d'exercices en erreur à la dernière rencontre, ou aucune remise récente.
 * Les personnes jamais connectées sont comptées ailleurs (« Ça attend après toi »).
 */
export function etudiantsAVoir(lignes: readonly LigneCarte[], catalogue: readonly ExerciceCatalogue[], rencontre: number, maintenant: number): AVoir[] {
  const exercices = exercicesDeRencontre(catalogue, rencontre);
  return lignes
    .filter((l) => l.etudiant.uid)
    .map(({ etudiant, aRevoir }) => {
      const erreurs = exercices.filter((x) => statutDe(etudiant.exercices.get(x.id), iagEtudiant(etudiant)) === "erreur").length;
      const jours = joursSansRemise(etudiant, maintenant);
      const absent = jours !== null && jours >= JOURS_SANS_REMISE;
      const causes = [
        absent && (jours === Infinity ? "Aucun exercice remis" : `Aucune remise depuis ${jours} jours`),
        aRevoir >= NOTIONS_A_REVOIR && `${aRevoir} notions à revoir`,
        erreurs >= EXERCICES_EN_ERREUR && `${erreurs} exercices en erreur`,
      ].filter((c): c is string => !!c);
      return { etudiant, causes, poids: aRevoir + erreurs + (absent ? NOTIONS_A_REVOIR + 1 : 0) };
    })
    .filter((x) => x.causes.length > 0)
    .sort((a, b) => b.causes.length - a.causes.length || b.poids - a.poids)
    .map(({ etudiant, causes }) => ({ etudiant, causes }));
}

/** Rétroactions qui attendent une validation, et la date de la plus ancienne (0 si inconnue). */
export function aValider(items: readonly Item[]): { n: number; plusAncienne: number } {
  const dates = items.filter((i) => i.etat === "en-attente").map((i) => i.doc.retroactionLe);
  const connues = dates.filter((d) => d > 0);
  return { n: dates.length, plusAncienne: connues.length ? Math.min(...connues) : 0 };
}

export interface LigneComparaison {
  id: string;
  nom: string;
  /** Pourcentage par groupe, dans l'ordre reçu; null : aucun résultat. */
  pourcents: (number | null)[];
}

/** Notions les plus difficiles, un pourcentage par groupe (les mêmes que sur la carte des notions). */
export function comparer(parGroupe: readonly (readonly ColonneCalculee[])[], nombre: number): LigneComparaison[] {
  const moyenne = (l: LigneComparaison) => {
    const v = l.pourcents.filter((p): p is number => p !== null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : -1;
  };
  return (parGroupe[0] ?? [])
    .map(({ colonne }) => ({ id: colonne.id, nom: colonne.nom, pourcents: parGroupe.map((g) => g.find((c) => c.colonne.id === colonne.id)?.pourcent ?? null) }))
    .filter((l) => moyenne(l) >= 0)
    .sort((a, b) => moyenne(b) - moyenne(a))
    .slice(0, nombre);
}

/** « 1090 », « 1090 et 1100 », « 1090, 1100 et 1110 ». */
export function enumerer(noms: readonly string[]): string {
  return noms.length < 2 ? (noms[0] ?? "") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
}
