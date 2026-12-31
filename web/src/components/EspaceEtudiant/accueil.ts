/**
 * Calculs de l'accueil de l'espace étudiant, sans React ni Firebase : testés par accueil.test.mjs (npm run test:espace).
 */
import { iagAutoriseDe, remarqueVisible, statutDe } from "../Exercices/calculs";
import type { ExerciceCatalogue, ExerciceDoc, Statut } from "../Exercices/types";
import { formaterDateLongue, type SituationGroupe } from "../MonGroupe/monGroupe";
import { TITRES } from "../Notions/rencontres";
import { lignesUtiles, lireSauvegarde as lireTrace } from "../TraceInteractive/correction";
import type { TraceExercice } from "../TraceInteractive/types";
import { lireSauvegarde as lireQuestionnaire } from "../ValidationConnaissances/correction";
import type { Questionnaire } from "../ValidationConnaissances/types";

type Exercices = ReadonlyMap<string, ExerciceDoc>;

/* ── Rencontres et calendrier ── */

/** Rencontres sans notions, donc absentes de Notions/rencontres.ts. */
const AUTRES_TITRES: Record<number, string> = {
  6: "TP1",
  7: "Examen intra formatif",
  8: "Examen intra",
  12: "TP2 et TP3",
  13: "Examen final formatif",
  14: "Examen final",
  15: "Remise du TP3",
};
/** Une ou deux syllabes utiles : place limitée dans la frise de la session. */
const COURTS: Record<number, string> = {
  1: "Intro", 2: "Listes", 3: "Fonctions", 4: "If, while", 5: "For, dict", 6: "TP1", 7: "Formatif", 8: "Intra",
  9: "Fichiers", 10: "NumPy", 11: "Pandas", 12: "TP2, TP3", 13: "Formatif", 14: "Final", 15: "TP3",
};
export const titreRencontre = (n: number): string => TITRES[n] ?? AUTRES_TITRES[n] ?? "";
export const titreCourt = (n: number): string => COURTS[n] ?? "";
export const lienRencontre = (n: number): string => `/cours/rencontre${n}`;

/** Entrée de la barre latérale des cours (sidebars.js). */
export interface EntreeCours {
  id: string;
  className?: string;
}
export interface Remise {
  nom: string;
  /** Page de l'énoncé. */
  lien: string;
  /** Jour de la remise (AAAA-MM-JJ), jusqu'à minuit; absent sans calendrier. */
  date?: string;
}
export interface Seance {
  rencontre: number;
  type: "cours" | "examen" | "tp";
  /** AAAA-MM-JJ; absente si le groupe n'est dans aucun calendrier. */
  date?: string;
  remise?: Remise;
}

/** Travaux annoncés par le className des rencontres. `jours` : délai de remise après la rencontre (voir les énoncés, docs/02-tp). */
const REMISES: Record<string, Omit<Remise, "date"> & { jours: number }> = {
  "remise-tp1": { nom: "TP1", lien: "/tp/tp1", jours: 6 },
  "remise-tp2": { nom: "TP2", lien: "/tp/tp2", jours: 6 },
  "remise-tp3": { nom: "TP3", lien: "/tp/tp3", jours: 0 },
};
/** Examens formatifs : même préparation qu'un examen, mais aucun className dans sidebars.js. */
const FORMATIFS = [7, 13];

export function ajouterJours(date: string, jours: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + jours * 86_400_000).toISOString().slice(0, 10);
}

/** Rencontres du cours, dans l'ordre de sidebars.js, avec leur date pour ce groupe. */
export function seancesDe(entrees: readonly EntreeCours[], dates: SituationGroupe["dates"] = {}): Seance[] {
  return entrees.flatMap((e): Seance[] => {
    const rencontre = Number(/^cours\/rencontre(\d+)$/.exec(e.id)?.[1] ?? 0);
    if (!rencontre) return [];
    const date = dates[e.id];
    const tp = REMISES[e.className ?? ""];
    return [
      {
        rencontre,
        type: tp ? "tp" : e.className === "examen" || FORMATIFS.includes(rencontre) ? "examen" : "cours",
        ...(date ? { date } : {}),
        ...(tp ? { remise: { nom: tp.nom, lien: tp.lien, ...(date ? { date: ajouterJours(date, tp.jours) } : {}) } } : {}),
      },
    ];
  });
}

/** Travaux à remettre d'ici une date (comprise); sans date : tous ceux à venir. */
export function remisesAVenir(seances: readonly Seance[], aujourdhui: string, jusque = "9999"): (Remise & { date: string })[] {
  return seances
    .flatMap((s) => (s.remise?.date && s.remise.date >= aujourdhui && s.remise.date <= jusque ? [{ ...s.remise, date: s.remise.date }] : []))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface Echeance {
  cle: string;
  date: string;
  titre: string;
  detail: string;
  lien: string;
}
/** Prochaines dates du groupe : rencontres et remises de travaux, mêlées dans l'ordre. */
export function prochainesDates(seances: readonly Seance[], aujourdhui: string, controle: (rencontre: number) => boolean, nombre = 4): Echeance[] {
  const cours = prochainesSeances(seances, aujourdhui).map((s): Echeance => ({
    cle: `r${s.rencontre}`,
    date: s.date,
    titre: s.type === "examen" ? titreRencontre(s.rencontre) : `Rencontre ${s.rencontre}`,
    detail: s.type === "examen" ? `Rencontre ${s.rencontre}` : controle(s.rencontre) ? "Contrôle noté au début" : titreRencontre(s.rencontre),
    lien: lienRencontre(s.rencontre),
  }));
  const remises = remisesAVenir(seances, aujourdhui).map((r): Echeance => ({ cle: r.nom, date: r.date, titre: `Remise : ${r.nom}`, detail: "Avant minuit", lien: r.lien }));
  return [...cours, ...remises].sort((a, b) => a.date.localeCompare(b.date)).slice(0, nombre);
}

/** Séances à venir (aujourd'hui inclus), de la plus proche à la plus lointaine. */
export function prochainesSeances(seances: readonly Seance[], aujourdhui: string): (Seance & { date: string })[] {
  return seances
    .filter((s): s is Seance & { date: string } => !!s.date && s.date >= aujourdhui)
    .sort((a, b) => a.date.localeCompare(b.date) || a.rencontre - b.rencontre);
}

/** Nombre de jours entre deux dates AAAA-MM-JJ (en UTC : un changement d'heure ne décale rien). */
export function joursEntre(de: string, a: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}
export function delai(date: string, aujourdhui: string): string {
  const n = joursEntre(aujourdhui, date);
  return n <= 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`;
}
/** « À faire avant jeudi » : le jour seul suffit dans la semaine qui vient, sinon la date complète. */
export function titreAFaire(date: string | undefined, rencontre: number, aujourdhui: string): string {
  if (!date) return `À faire pour la rencontre ${rencontre}`;
  const n = joursEntre(aujourdhui, date);
  if (n <= 0) return "À faire avant le cours d'aujourd'hui";
  if (n === 1) return "À faire avant demain";
  const longue = formaterDateLongue(date);
  return n < 7 ? `À faire avant ${longue.split(" ")[0]}` : `À faire avant le ${longue}`;
}

/* ── À faire : questionnaire et traces de la rencontre ── */

export interface Etape {
  cle: string;
  titre: string;
  fait: boolean;
  detail: string;
  action: string;
  vers: string;
  /** Le site ne peut pas le vérifier : l'étudiant·e coche « C'est fait » (gardé dans ce navigateur, useCoches.ts). */
  aCocher?: boolean;
}

const pluriel = (n: number, un: string, plusieurs = `${un}s`): string => `${n} ${n > 1 ? plusieurs : un}`;
const points = (n: number): string => (Math.round(n * 100) / 100).toLocaleString("fr-CA");

/** Fait : la dernière tentative complète atteint le seuil de réussite du questionnaire. */
export function etapeQuestionnaire(q: Questionnaire, brut: string | null, rencontre: number, vers: string): Etape {
  const s = lireQuestionnaire(q, brut);
  const derniere = s.historique.filter((h) => !h.partielle && h.total > 0).at(-1);
  const fait = !!derniere && (derniere.bonnes / derniere.total) * 100 >= (q.seuilReussite ?? 90);
  const enCours = s.tentative && !s.tentative.fin ? s.tentative : null;
  const reponses = enCours?.reponses.filter((r) => r?.trim()).length ?? 0;
  const resultat = derniere ? `Dernière tentative complète : ${pluriel(derniere.bonnes, "bonne réponse", "bonnes réponses")} sur ${derniere.total}` : null;
  return {
    cle: `questionnaires/${q.id}`,
    titre: `Questionnaire de la rencontre ${rencontre}`,
    fait,
    detail: enCours ? `Tentative en cours : ${pluriel(reponses, "réponse")} sur ${enCours.items.length}` : resultat ?? (s.historique.length ? "Entraînement commencé" : "Pas commencé"),
    action: enCours ? "Continuer" : fait ? "Revoir" : s.historique.length ? "Refaire" : "Commencer",
    vers,
  };
}

/** Fait : la trace a été validée au moins une fois, peu importe le résultat (il est affiché). */
export function etapeTrace(trace: Pick<TraceExercice, "id" | "titre">, brut: string | null, vers: string): Etape {
  const s = lireTrace(brut);
  const derniere = s.historique.at(-1);
  const lignes = s.corrigee ? 0 : lignesUtiles(s.lignes).length;
  return {
    cle: `traces/${trace.id}`,
    titre: trace.titre.replace(/^Exercice\s*-\s*/, ""),
    fait: !!derniere,
    detail: derniere ? `Dernier résultat : ${points(derniere.total)} sur 2` : lignes ? `Commencée : ${pluriel(lignes, "ligne remplie", "lignes remplies")}` : "Pas commencée",
    action: derniere ? "Revoir" : lignes ? "Continuer" : "Commencer",
    vers,
  };
}

/**
 * Devoirs de l'onglet « Activités à faire à la maison » qui ne sont ni un questionnaire ni une trace (docs/01-cours).
 * Indicateur « fait » : `exercice` (identifiant du catalogue) remis, `fait` toujours vrai, ou `aCocher` par l'étudiant·e.
 */
const DEVOIRS: Record<number, (Omit<Etape, "cle" | "fait" | "vers"> & { fait?: boolean; vers?: string; exercice?: string })[]> = {
  1: [
    // Toujours fait : la connexion au site passe par GitHub.
    { titre: "Préparer ton compte GitHub et te connecter au site", fait: true, detail: "Fait : ton adresse du Cégep est validée et tu es connecté·e au site.", action: "Voir le devoir" },
    { titre: "Installer PyCharm", detail: "Facultatif : seulement pour travailler sur ton ordinateur", action: "Voir la recette", vers: "/recettes/installer-pyCharm", aCocher: true },
  ],
  3: [{ titre: "Portée des variables", detail: "Exercice de compréhension, sur papier ou dans ton dépôt", action: "Voir l'exercice", exercice: "r03_portee_variables" }],
  9: [{ titre: "Affichage des virus - liste simple", detail: "Révision : listes et boucles", action: "Voir l'exercice", exercice: "r09_virus_liste_simple" }],
};

export function etapesDevoirs(rencontre: number, exercices: Exercices, coches: ReadonlySet<string>): Etape[] {
  return (DEVOIRS[rencontre] ?? []).map(({ exercice, vers, ...d }, i) => {
    const cle = `devoirs/${rencontre}-${i + 1}`;
    const remis = !!exercice && exercices.has(exercice);
    return { ...d, cle, fait: !!d.fait || remis || (!!d.aCocher && coches.has(cle)), detail: remis ? "Remis" : d.detail, vers: vers ?? `${lienRencontre(rencontre)}?onglet=Activités` };
  });
}

/* ── Session et exercices ── */

/** Questionnaires utiles à l'accueil : rencontres commencées, la prochaine, et celles où l'étudiant·e a déjà travaillé. */
export function rencontresUtiles(seances: readonly Seance[], exercices: Exercices, aujourdhui: string): number[] {
  if (!seances.some((s) => s.date)) return seances.map((s) => s.rencontre); // aucun calendrier : on ne peut pas filtrer
  const prochaine = prochainesSeances(seances, aujourdhui)[0]?.rencontre;
  const travaillees = new Set([...exercices.values()].map((d) => d.rencontre));
  return seances.filter((s) => (s.date && s.date <= aujourdhui) || s.rencontre === prochaine || travaillees.has(s.rencontre)).map((s) => s.rencontre);
}

/** Rencontres déjà données (avant aujourd'hui); sans calendrier : jusqu'à la dernière où un exercice a été remis. */
export function rencontresPassees(seances: readonly Seance[], exercices: Exercices, aujourdhui: string): number[] {
  if (seances.some((s) => s.date)) return seances.filter((s) => s.date && s.date < aujourdhui).map((s) => s.rencontre);
  const derniere = Math.max(0, ...[...exercices.values()].map((d) => d.rencontre));
  return seances.filter((s) => s.rencontre <= derniere).map((s) => s.rencontre);
}

/** Rencontre ouverte au départ : la dernière donnée qui a des exercices, sinon la première qui en a. */
export function rencontreChoisie(passees: readonly number[], avecExercices: readonly number[]): number | undefined {
  return [...passees].reverse().find((r) => avecExercices.includes(r)) ?? avecExercices[0];
}

/** État des exercices, dans l'ordre de la page de la rencontre. `restant` : à reprendre ou à faire. Sans consentement à l'IAG, un exercice remis n'a plus rien à reprendre. */
export function etatsExercices(liste: readonly ExerciceCatalogue[], exercices: Exercices, iag: boolean): { exo: ExerciceCatalogue; statut: Statut; restant: boolean }[] {
  return liste
    .map((exo) => ({ exo, statut: statutDe(exercices.get(exo.id), iag) }))
    .map((e) => ({ ...e, restant: e.statut !== "parfait" && e.statut !== "remis" }));
}

/** Rétroaction validée de l'exercice remis le plus récemment; jamais sans consentement. */
export function derniereRetroaction(
  catalogue: readonly ExerciceCatalogue[],
  exercices: Exercices,
  consentement: { retroactionIag: boolean } | null | undefined,
): { exo: ExerciceCatalogue; doc: ExerciceDoc; remarque: string } | null {
  if (!consentement || !iagAutoriseDe(consentement)) return null;
  return (
    catalogue
      .flatMap((exo) => {
        const doc = exercices.get(exo.id);
        const remarque = remarqueVisible(doc);
        return doc && remarque ? [{ exo, doc, remarque }] : [];
      })
      .sort((a, b) => b.doc.retroactionLe - a.doc.retroactionLe)[0] ?? null
  );
}
