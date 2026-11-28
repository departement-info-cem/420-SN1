import type { Questionnaire, QuestionValidation, Variante } from "./types";

/** Retire le premier et le dernier saut de ligne d'un bloc de code écrit dans un gabarit. */
export function nettoyerCode(code: string): string {
  return code.replace(/^\r?\n/, "").replace(/\r?\n$/, "");
}

/**
 * Normalisation minimale : espaces insécables → espaces, espaces de début/fin retirées.
 * Les espaces internes et la casse restent significatives (comme dans la console).
 */
function normaliser(texte: string): string {
  return texte.replace(/ /g, " ").replace(/\r\n/g, "\n").trim();
}

export function estCorrecte(reponse: string, variante: Variante): boolean {
  const r = normaliser(reponse);
  if (!r) return false;
  return [variante.reponse, ...(variante.acceptees ?? [])].some((attendue) => normaliser(attendue) === r);
}

/**
 * Pour une réponse erronée, cherche une erreur « presque juste » fréquente afin de
 * donner un indice précis (espaces, majuscules, guillemets, float vs int…).
 */
export function diagnostic(reponse: string, variante: Variante): string | null {
  const r = normaliser(reponse);
  const a = normaliser(variante.reponse);
  if (!r || variante.choix) return null;

  const espaces = (s: string) => s.replace(/\s+/g, " ");
  const sansEspaces = (s: string) => s.replace(/\s+/g, "");
  const sansGuillemets = (s: string) => s.replace(/["']/g, "");
  const sansPointZero = (s: string) => s.replace(/(\d)\.0(?!\d)/g, "$1");

  if (espaces(r) === espaces(a) || sansEspaces(r) === sansEspaces(a)) {
    return "Presque! Les valeurs sont bonnes, mais pas les espaces. Vérifiez le paramètre end=\" \" et les espaces dans les chaînes.";
  }
  if (r.toLowerCase() === a.toLowerCase()) {
    return "Presque! Attention aux majuscules et minuscules : Python les distingue.";
  }
  if (sansGuillemets(r) === a) {
    return "Presque! print() n'affiche pas les guillemets qui entourent une chaîne.";
  }
  if (sansPointZero(r) === sansPointZero(a) && r !== a) {
    return a.length > r.length
      ? "Presque! Le résultat est un float : il s'affiche avec une décimale (ex. 3.0 et non 3)."
      : "Presque! Ce résultat est un int : il s'affiche sans décimale (ex. 3 et non 3.0).";
  }
  return null;
}

/* ───────────────────────────── Tentatives et sauvegarde ───────────────────────────── */

export interface ItemTentative {
  questionId: string;
  variante: number;
}

export interface Tentative {
  items: ItemTentative[];
  reponses: string[];
  aRevoir: boolean[];
  position: number;
  debut: number;
  /** Moment de la correction ; absent tant que la tentative est en cours. */
  fin?: number;
  /** Vrai si la tentative ne couvre qu'une partie des notions (questions ratées ou entraînement ciblé). */
  partielle: boolean;
  /** Vrai pour un entraînement ciblé (notions choisies par l'étudiant·e). */
  cible?: boolean;
}

export interface EntreeHistorique {
  date: number;
  bonnes: number;
  total: number;
  dureeMs: number;
  partielle: boolean;
  cible?: boolean;
}

export interface Sauvegarde {
  version: 1;
  tentative: Tentative | null;
  historique: EntreeHistorique[];
  /** Pour chaque question : nombre de fois que chaque variante a été tirée. */
  vues: Record<string, number[]>;
  /** Pour chaque question : la dernière réponse à cette notion était-elle bonne ? */
  maitrise: Record<string, boolean>;
}

const sauvegardeVide = (): Sauvegarde => ({ version: 1, tentative: null, historique: [], vues: {}, maitrise: {} });
const cle = (id: string) => `validation-connaissances:${id}`;

export function lireSauvegarde(questionnaire: Questionnaire): Sauvegarde {
  try {
    const brut = window.localStorage.getItem(cle(questionnaire.id));
    if (!brut) return sauvegardeVide();
    const s = JSON.parse(brut) as Sauvegarde;
    if (s.version !== 1) return sauvegardeVide();
    // Le questionnaire a pu changer depuis : on abandonne une tentative devenue invalide.
    if (s.tentative && !s.tentative.items.every((item) => trouverVariante(questionnaire, item))) {
      s.tentative = null;
    }
    return { ...sauvegardeVide(), ...s };
  } catch {
    return sauvegardeVide();
  }
}

export function ecrireSauvegarde(questionnaire: Questionnaire, sauvegarde: Sauvegarde): void {
  try {
    window.localStorage.setItem(cle(questionnaire.id), JSON.stringify(sauvegarde));
  } catch {
    // Stockage indisponible (navigation privée, quota) : le questionnaire fonctionne quand même.
  }
}

export function trouverVariante(
  questionnaire: Questionnaire,
  item: ItemTentative,
): { question: QuestionValidation; variante: Variante; numero: number } | null {
  const numero = questionnaire.questions.findIndex((q) => q.id === item.questionId);
  const question = questionnaire.questions[numero];
  const variante = question?.variantes[item.variante];
  return question && variante ? { question, variante, numero: numero + 1 } : null;
}

/** Nombre minimal de fois qu'une notion est posée en entraînement ciblé. */
export const MINIMUM_CIBLE = 2;

/**
 * Nombre de variantes d'une question posées par tentative : `nombre` (défaut 1), au moins
 * `minimum` (ex. 2 en entraînement ciblé), sans dépasser le nombre de variantes disponibles.
 */
export function nombreParTentative(question: QuestionValidation, minimum = 1): number {
  return Math.max(1, Math.min(Math.max(question.nombre ?? 1, minimum), question.variantes.length));
}

/** Nombre total de questions affichées pour cette liste de questions. */
export function totalQuestions(questions: QuestionValidation[], minimum = 1): number {
  return questions.reduce((n, q) => n + nombreParTentative(q, minimum), 0);
}

/**
 * Tire, pour chaque question, `nombre` variantes différentes en privilégiant les moins vues
 * (on finit ainsi par toutes les voir) et en évitant celles de la tentative précédente.
 * Les variantes multiples d'une même question sont réparties dans le questionnaire :
 * la k-ième copie de la question n° i est placée vers la position i + k × (nb questions / nombre).
 * Les défis sont toujours placés à la fin.
 */
export function nouvelleTentative(
  questions: QuestionValidation[],
  vues: Record<string, number[]>,
  derniere: Tentative | null,
  options: { partielle: boolean; cible?: boolean },
): { tentative: Tentative; vues: Record<string, number[]> } {
  const nouvellesVues = { ...vues };
  const places: { cle: number; item: ItemTentative }[] = [];
  const minimum = options.cible ? MINIMUM_CIBLE : 1;
  const notions = questions.filter((q) => !q.defi);
  const defis = questions.filter((q) => q.defi);

  [...notions, ...defis].forEach((question) => {
    const nombre = nombreParTentative(question, minimum);
    // Les copies réparties d'une notion peuvent dépasser notions.length : les défis viennent bien après.
    const rang = question.defi ? 1e6 + defis.indexOf(question) : notions.indexOf(question);
    const espacement = question.defi ? 0.01 : notions.length / nombre;
    const compte = question.variantes.map((_, v) => vues[question.id]?.[v] ?? 0);
    const precedentes = new Set(
      derniere?.items.filter((item) => item.questionId === question.id).map((item) => item.variante) ?? [],
    );
    const toutes = compte.map((_, v) => v);
    const fraiches = toutes.filter((v) => !precedentes.has(v));
    let reserve = fraiches.length >= nombre ? fraiches : toutes;

    for (let k = 0; k < nombre; k++) {
      const min = Math.min(...reserve.map((v) => compte[v]));
      const candidates = reserve.filter((v) => compte[v] === min);
      const variante = candidates[Math.floor(Math.random() * candidates.length)];
      reserve = reserve.filter((v) => v !== variante);
      compte[variante]++;
      places.push({ cle: rang + k * espacement, item: { questionId: question.id, variante } });
    }
    nouvellesVues[question.id] = compte;
  });

  const triees = places.sort((a, b) => a.cle - b.cle).map((p) => p.item);
  const items = options.cible ? entrelacer(triees) : triees;
  return {
    tentative: {
      items,
      reponses: items.map(() => ""),
      aRevoir: items.map(() => false),
      position: 0,
      debut: Date.now(),
      partielle: options.partielle,
      cible: options.cible,
    },
    vues: nouvellesVues,
  };
}

/**
 * Entrelace les copies des notions (pratique entrelacée) : à chaque position, on prend la notion
 * qui a le plus de copies restantes parmi celles différentes de la précédente. On évite ainsi
 * deux questions consécutives sur la même notion chaque fois que c'est possible.
 */
function entrelacer(items: ItemTentative[]): ItemTentative[] {
  const restants = new Map<string, ItemTentative[]>();
  items.forEach((item) => restants.set(item.questionId, [...(restants.get(item.questionId) ?? []), item]));
  const resultat: ItemTentative[] = [];
  let precedente: string | null = null;
  while (resultat.length < items.length) {
    let choix: string | null = null;
    restants.forEach((liste, id) => {
      if (!liste.length || id === precedente) return;
      if (choix === null || liste.length > restants.get(choix)!.length) choix = id;
    });
    // Seule la notion précédente a encore des copies : impossible d'éviter la répétition.
    if (choix === null) choix = precedente!;
    resultat.push(restants.get(choix)!.shift()!);
    precedente = choix;
  }
  return resultat;
}

export function formaterDuree(ms: number): string {
  const secondes = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(secondes / 60);
  const s = secondes % 60;
  if (min === 0) return `${s} s`;
  return `${min} min ${String(s).padStart(2, "0")} s`;
}
