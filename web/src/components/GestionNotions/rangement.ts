/**
 * Page « Notions » (/mon-espace/notions) : calculs purs, testés par rangement.test.mjs (npm run test:notions).
 *
 * Un élément (question, trace ou étiquette d'exercice) est rangé dans une ou plusieurs notions de sa rencontre. Les
 * étiquettes viennent des pages du cours; leur place est enregistrée avec les notions (notionsCours/session). La place
 * d'une question ou d'une trace est enregistrée dans son propre document (`notionCarte`, `notionsCarte`).
 */
import type { NotionCours } from "../Notions/types";
import type { ExerciceCatalogue } from "../Exercices/types";
import type { NotionsCours } from "../Notions/notionsCours";
import type { TracesRencontre } from "../TraceInteractive/cours";
import type { Questionnaire } from "../ValidationConnaissances/types";

export type Sorte = "question" | "trace" | "exercice";

export interface Element {
  /** « sorte/id », unique dans la rencontre. */
  cle: string;
  sorte: Sorte;
  id: string;
  libelle: string;
  /** D'où il vient : « exercice Cible », « question 3 de l'auto-évaluation ». */
  source: string;
}

export interface Notion {
  id: string;
  nom: string;
}

/** Ce que la page modifie, pour toutes les rencontres. */
export interface Rangement {
  notions: Readonly<Record<number, readonly Notion[]>>;
  /** Par rencontre, puis par `cle` d'élément : ses notions. Aucune : à classer. */
  places: Readonly<Record<number, Readonly<Record<string, readonly string[]>>>>;
}

/** Contenu lu dans Firestore. */
export interface Contenus {
  notions: NotionsCours;
  questionnaires: ReadonlyMap<number, Questionnaire>;
  traces: ReadonlyMap<number, TracesRencontre>;
}

export type Elements = Readonly<Record<number, readonly Element[]>>;

/** Élément choisi : dans une notion (`de`), ou à classer (null). */
export interface Choisi {
  cle: string;
  de: string | null;
}

const sansAccents = (t: string): string => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const cleDe = (sorte: Sorte, id: string): string => `${sorte}/${id}`;

/** Éléments actifs de chaque rencontre et leur place. Un défi combine plusieurs notions : il ne compte dans aucune. */
export function ouvrir(contenus: Contenus, catalogue: readonly ExerciceCatalogue[], rencontres: readonly number[]): { elements: Elements; rangement: Rangement } {
  const elements: Record<number, Element[]> = {};
  const notions: Record<number, Notion[]> = {};
  const places: Record<number, Record<string, string[]>> = {};
  for (const r of rencontres) {
    const cours = contenus.notions.rencontres[r] ?? [];
    const existe = (id: string) => cours.some((n) => n.id === id);
    notions[r] = cours.map(({ id, nom }) => ({ id, nom }));
    elements[r] = [];
    places[r] = {};
    const ajouter = (sorte: Sorte, id: string, libelle: string, source: string, ou: readonly string[]) => {
      const cle = cleDe(sorte, id);
      elements[r].push({ cle, sorte, id, libelle, source });
      places[r][cle] = ou.filter(existe);
    };
    contenus.questionnaires.get(r)?.questions.forEach((q, i) => {
      if (!q.retiree && !q.defi) ajouter("question", q.id, q.notion, `question ${i + 1} de l'auto-évaluation`, q.notionCarte ? [q.notionCarte] : []);
    });
    for (const t of contenus.traces.get(r)?.traces ?? []) {
      if (!t.retiree) ajouter("trace", t.id, t.titre.replace(/^Exercice\s*-\s*/, ""), "trace", t.notionsCarte ?? []);
    }
    const etiquettes = new Map<string, { libelle: string; exercices: string[] }>();
    for (const e of catalogue) {
      if (e.rencontre !== r) continue;
      for (const n of e.notions) {
        const connue = etiquettes.get(n.id);
        if (connue) connue.exercices.push(e.titre);
        else etiquettes.set(n.id, { libelle: n.label, exercices: [e.titre] });
      }
    }
    for (const [id, { libelle, exercices }] of etiquettes) {
      const liste = [...new Set(exercices)];
      ajouter("exercice", id, libelle, `${liste.length > 1 ? "exercices" : "exercice"} ${liste.join(", ")}`, cours.filter((n) => n.exercices.includes(id)).map((n) => n.id).slice(0, 1));
    }
  }
  return { elements, rangement: { notions, places } };
}

const avecPlaces = (g: Rangement, r: number, places: Record<string, readonly string[]>): Rangement => ({ ...g, places: { ...g.places, [r]: places } });
const avecNotions = (g: Rangement, r: number, notions: readonly Notion[]): Rangement => ({ ...g, notions: { ...g.notions, [r]: notions } });

/** Déplace les éléments dans la notion `vers`. `garder` : ils comptent aussi là où ils étaient (traces). */
export function deplacer(g: Rangement, r: number, choisis: readonly Choisi[], vers: string, garder = false): Rangement {
  const places = { ...g.places[r] };
  for (const { cle, de } of choisis) {
    const restent = (places[cle] ?? []).filter((id) => id !== vers && (garder || id !== de));
    places[cle] = [...restent, vers];
  }
  return avecPlaces(g, r, places);
}

/** Vrai si chacun compte aussi ailleurs : on peut l'enlever d'ici sans le mettre à classer. */
export const comptentAilleurs = (g: Rangement, r: number, choisis: readonly Choisi[]): boolean =>
  choisis.length > 0 && choisis.every(({ cle, de }) => de !== null && (g.places[r][cle] ?? []).some((id) => !choisis.some((c) => c.cle === cle && c.de === id)));

export function enlever(g: Rangement, r: number, choisis: readonly Choisi[]): Rangement {
  const places = { ...g.places[r] };
  for (const { cle, de } of choisis) places[cle] = (places[cle] ?? []).filter((id) => id !== de);
  return avecPlaces(g, r, places);
}

/** Retire la notion de cette rencontre seulement; ce qu'elle seule contenait est à classer. */
export function retirerNotion(g: Rangement, r: number, id: string): Rangement {
  const places = Object.fromEntries(Object.entries(g.places[r]).map(([cle, ou]) => [cle, ou.filter((x) => x !== id)]));
  return avecPlaces(avecNotions(g, r, g.notions[r].filter((n) => n.id !== id)), r, places);
}

/** Le nom change dans toutes les rencontres où la notion est vue. */
export function renommerNotion(g: Rangement, id: string, nom: string): Rangement {
  return { ...g, notions: Object.fromEntries(Object.entries(g.notions).map(([r, l]) => [r, l.map((n) => (n.id === id ? { ...n, nom } : n))])) };
}

export function bougerNotion(g: Rangement, r: number, id: string, pas: -1 | 1): Rangement {
  const l = [...g.notions[r]];
  const i = l.findIndex((n) => n.id === id);
  if (i < 0 || !l[i + pas]) return g;
  [l[i], l[i + pas]] = [l[i + pas], l[i]];
  return avecNotions(g, r, l);
}

const toutes = (g: Rangement): Notion[] => Object.values(g.notions).flat();

/** Notion du cours qui porte ce nom (sans tenir compte des accents ni des majuscules). */
export const notionNommee = (g: Rangement, nom: string): Notion | undefined => toutes(g).find((n) => sansAccents(n.nom) === sansAccents(nom));

/**
 * Ajoute une notion en haut de la rencontre. Un nom déjà utilisé dans une autre rencontre reprend la même notion : leurs
 * résultats s'additionnent dans « Toute la session ». `reserves` : identifiants à ne pas réutiliser (notions retirées
 * depuis l'ouverture de la page, encore portées par d'anciennes questions).
 */
export function ajouterNotion(g: Rangement, r: number, nom: string, reserves: readonly string[] = []): { rangement: Rangement; notion: Notion } {
  const connue = notionNommee(g, nom);
  if (connue && g.notions[r].some((n) => n.id === connue.id)) return { rangement: g, notion: connue };
  let notion = connue;
  if (!notion) {
    const pris = new Set([...toutes(g).map((n) => n.id), ...reserves]);
    const base = sansAccents(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "notion";
    let id = base;
    for (let i = 2; pris.has(id); i += 1) id = `${base}-${i}`;
    notion = { id, nom: nom.trim() };
  }
  return { rangement: avecNotions(g, r, [notion, ...g.notions[r]]), notion };
}

/** Autres rencontres où la notion est vue. */
export const aussiEn = (g: Rangement, r: number, id: string): number[] =>
  Object.keys(g.notions).map(Number).filter((x) => x !== r && g.notions[x].some((n) => n.id === id)).sort((a, b) => a - b);

/** Notions des autres rencontres dont le nom contient ce texte, à reprendre ici. */
export function suggestions(g: Rangement, r: number, texte: string): Notion[] {
  const t = sansAccents(texte);
  if (!t) return [];
  const vues = new Set(g.notions[r].map((n) => n.id));
  return toutes(g)
    .filter((n) => sansAccents(n.nom).includes(t) && !vues.has(n.id) && !!vues.add(n.id))
    .slice(0, 5);
}

export const aClasser = (g: Rangement, elements: Elements, r: number): Element[] => (elements[r] ?? []).filter((e) => !g.places[r][e.cle]?.length);
export const contenuDe = (g: Rangement, elements: Elements, r: number, id: string): Element[] => (elements[r] ?? []).filter((e) => g.places[r][e.cle]?.includes(id));

export function elementTrouve(e: Element, texte: string): boolean {
  const t = sansAccents(texte);
  return !!t && sansAccents(`${e.libelle} ${e.source}`).includes(t);
}

/** Notions de la rencontre dont le nom ou un élément contient le texte. */
export const notionsTrouvees = (g: Rangement, elements: Elements, r: number, texte: string): Notion[] =>
  g.notions[r].filter((n) => sansAccents(n.nom).includes(sansAccents(texte)) || contenuDe(g, elements, r, n.id).some((e) => elementTrouve(e, texte)));

/** Ce qui empêche d'enregistrer. */
export function probleme(g: Rangement): string | null {
  for (const [r, l] of Object.entries(g.notions)) if (l.some((n) => !n.nom.trim())) return `une notion de R${r} n'a pas de nom`;
  const parNom = new Map<string, string>();
  for (const n of toutes(g)) {
    const nom = sansAccents(n.nom);
    if ((parNom.get(nom) ?? n.id) !== n.id) return `deux notions différentes s'appellent « ${n.nom.trim()} »`;
    parNom.set(nom, n.id);
  }
  return null;
}

const memes = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));

/** Documents à enregistrer : seulement ceux qui changent, avec tout le reste de leur contenu intact. */
export function aEnregistrer(contenus: Contenus, avant: Rangement, g: Rangement, elements: Elements): { notions?: NotionsCours; questionnaires: [number, Questionnaire][]; traces: [number, TracesRencontre][] } {
  const change = (r: number, cle: string): boolean => !memes(avant.places[r]?.[cle] ?? [], g.places[r]?.[cle] ?? []);
  const rencontres = { ...contenus.notions.rencontres };
  for (const [cle, liste] of Object.entries(g.notions)) {
    const r = Number(cle);
    const connues = new Set((elements[r] ?? []).filter((e) => e.sorte === "exercice").map((e) => e.id));
    const ici = (id: string, notion: string) => !!g.places[r][cleDe("exercice", id)]?.includes(notion);
    rencontres[r] = liste.map((n): NotionCours => {
      const anciennes = contenus.notions.rencontres[r]?.find((x) => x.id === n.id)?.exercices ?? [];
      // Une étiquette absente de cette version du site est gardée : une page du cours pas encore déployée peut la contenir.
      const gardees = anciennes.filter((id) => !connues.has(id) || ici(id, n.id));
      return { id: n.id, nom: n.nom.trim(), exercices: [...gardees, ...[...connues].filter((id) => ici(id, n.id) && !gardees.includes(id))] };
    });
  }
  const notions: NotionsCours = { ...contenus.notions, rencontres };
  const questionnaires = [...contenus.questionnaires].flatMap(([r, q]): [number, Questionnaire][] => {
    if (!q.questions.some((x) => change(r, cleDe("question", x.id)))) return [];
    const questions = q.questions.map((x) => {
      if (!change(r, cleDe("question", x.id))) return x;
      const { notionCarte: _ancienne, ...reste } = x;
      const [notion] = g.places[r][cleDe("question", x.id)];
      return notion ? { ...reste, notionCarte: notion } : reste;
    });
    return [[r, { ...q, questions }]];
  });
  const traces = [...contenus.traces].flatMap(([r, t]): [number, TracesRencontre][] =>
    t.traces.some((x) => change(r, cleDe("trace", x.id)))
      ? [[r, { ...t, traces: t.traces.map((x) => (change(r, cleDe("trace", x.id)) ? { ...x, notionsCarte: [...g.places[r][cleDe("trace", x.id)]] } : x)) }]]
      : [],
  );
  return { ...(JSON.stringify(notions) === JSON.stringify(contenus.notions) ? {} : { notions }), questionnaires, traces };
}
