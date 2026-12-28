import { premierDuMois } from "../../utils/premierDuMois";

// Calendrier d'un groupe à partir des calendriers de sidebars.js (voir sidebarDocs.js, généré au build).
// Chaque cours y liste, par enseignant, les groupes et leur date : { "Kevin": [{ "1090": "2026-09-17" }, …] }.

type Calendrier = Record<string, Array<Record<string, string>>>;

export interface EntreeCalendrier {
  id: string;
  customProps?: { calendrier?: Calendrier };
}

export interface CoursDuGroupe {
  id: string; // ex : « cours/rencontre4 »
  date: string; // AAAA-MM-JJ
}

export interface SituationGroupe {
  groupe: string;
  /** Enseignant du groupe, tel que nommé dans les calendriers (ex : « Kevin »). */
  enseignant?: string;
  /** Prochain cours du groupe, aujourd'hui inclus. */
  prochain?: CoursDuGroupe;
  /** Date du cours du groupe pour chaque id de la sidebar. */
  dates: Record<string, string>;
}

const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Enseignant et date du groupe pour une entrée de la sidebar, s'il y figure. */
function coursDuGroupe(entree: EntreeCalendrier, groupe: string): { enseignant: string; date: string } | undefined {
  for (const [enseignant, groupes] of Object.entries(entree.customProps?.calendrier ?? {})) {
    if (!Array.isArray(groupes)) continue;
    for (const item of groupes) {
      const date = item?.[groupe];
      if (typeof date === "string" && FORMAT_DATE.test(date)) return { enseignant, date };
    }
  }
  return undefined;
}

/** Calendrier du groupe : son enseignant, la date de chaque cours et le prochain cours. */
export function situationDuGroupe(entrees: EntreeCalendrier[], groupe: string, aujourdhui: string): SituationGroupe {
  const situation: SituationGroupe = { groupe, dates: {} };
  for (const entree of entrees) {
    const cours = coursDuGroupe(entree, groupe);
    if (!cours) continue;
    situation.enseignant ??= cours.enseignant;
    situation.dates[entree.id] = cours.date;
    if (cours.date >= aujourdhui && (!situation.prochain || cours.date < situation.prochain.date)) {
      situation.prochain = { id: entree.id, date: cours.date };
    }
  }
  return situation;
}

/** « jeudi 17 septembre » */
export function formaterDateLongue(date: string): string {
  const [annee, mois, jour] = date.split("-").map(Number);
  return premierDuMois(new Date(annee, mois - 1, jour).toLocaleDateString("fr-CA", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }));
}

/** « lun. 7 déc. » */
export function formaterDateCourte(date: string): string {
  const [annee, mois, jour] = date.split("-").map(Number);
  return premierDuMois(new Date(annee, mois - 1, jour).toLocaleDateString("fr-CA", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }));
}
