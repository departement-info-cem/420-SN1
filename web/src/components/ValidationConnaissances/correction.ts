import { normNombres } from "../TraceInteractive/correction";
import type { Questionnaire, QuestionValidation, Variante } from "./types";

/** Retire le premier et le dernier saut de ligne d'un bloc de code écrit dans un gabarit. */
export function nettoyerCode(code: string): string {
  return code.replace(/^\r?\n/, "").replace(/\r?\n$/, "");
}

/** Espaces insécables → espaces, espaces de début/fin retirées. */
function normaliser(texte: string): string {
  return texte.replace(/\u00a0/g, " ").replace(/\r\n/g, "\n").trim();
}

/**
 * Forme comparée d'une saisie : les espaces répétées et un « .0 » inutile ne comptent pas, ni la casse,
 * sauf pour les variantes qui l'évaluent.
 */
function forme(texte: string, casse = false): string {
  const lignes = normaliser(texte).split("\n").map((l) => l.replace(/\s+/g, " ").trim());
  const net = lignes.join("\n");
  return normNombres(casse ? net : net.toLowerCase());
}

/** La virgule décimale est acceptée : « 2,5 » → « 2.5 » (seulement entre deux chiffres, sans espace). */
const virguleEnPoint = (texte: string) => texte.replace(/(\d),(?=\d)/g, "$1.");

export function estCorrecte(reponse: string, variante: Variante): boolean {
  const r = normaliser(reponse);
  if (!r) return false;
  const attendues = [variante.reponse, ...(variante.acceptees ?? [])];
  // La saisie est essayée telle quelle, puis avec la virgule décimale (« [1,2] » reste une liste).
  const saisies = [forme(r, variante.casse), forme(virguleEnPoint(r), variante.casse)];
  return attendues.some((attendue) => saisies.includes(forme(attendue, variante.casse)));
}

/**
 * Pour une réponse erronée, cherche une erreur « presque juste » fréquente afin de
 * donner un indice précis (espaces, majuscules, guillemets, float vs int…).
 */
export function diagnostic(reponse: string, variante: Variante): string | null {
  const r = normaliser(reponse);
  const a = normaliser(variante.reponse);
  if (!r) return null;

  const sansEspaces = (s: string) => forme(s).replace(/\s/g, "");
  const sansGuillemets = (s: string) => forme(s).replace(/["']/g, "");

  if (variante.casse && forme(r) === forme(a)) {
    return "Presque! Ici, les majuscules et les minuscules comptent : vérifiez ce que fait chaque méthode.";
  }
  if (forme(r).replace(/\s+/g, " ") === forme(a).replace(/\s+/g, " ")) {
    return "Presque! Les valeurs sont bonnes, mais pas les changements de ligne : chaque print() affiche sur sa propre ligne.";
  }
  if (sansEspaces(r) === sansEspaces(a)) {
    return "Presque! Les valeurs sont bonnes, mais pas les espaces. Vérifiez les espaces dans les chaînes et entre les valeurs.";
  }
  if (sansGuillemets(r) === forme(a)) {
    return "Presque! print() n'affiche pas les guillemets qui entourent une chaîne.";
  }
  return null;
}

/** Questionnaire enregistré dans l'éditeur (JSON). Lance une erreur si le contenu est inutilisable. */
export function questionnaireDepuis(json: string, id: string): Questionnaire {
  const q = JSON.parse(json) as Questionnaire;
  const valide = q?.id === id && typeof q.titre === "string" && Array.isArray(q.questions) && q.questions.every((x) => typeof x?.id === "string" && Array.isArray(x.variantes));
  if (!valide || !q.questions.some(estActive)) throw new Error(`Questionnaire « ${id} » enregistré illisible.`);
  return q;
}

/** Variantes qui peuvent être tirées (sans celles retirées dans l'éditeur). */
export const variantesActives = (question: QuestionValidation): Variante[] => question.variantes.filter((v) => !v.retiree);

/** Vrai si la question peut être posée. */
export const estActive = (question: QuestionValidation): boolean => !question.retiree && question.variantes.some((v) => !v.retiree);

/** Questions posées aux étudiant·es (sans celles retirées dans l'éditeur). */
export const questionsActives = (questionnaire: Questionnaire): QuestionValidation[] => questionnaire.questions.filter(estActive);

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

/**
 * Sauvegarde à partir du JSON enregistré dans Firebase (progression/{uid}/questionnaires/{id}, voir
 * src/components/Progression). null ou contenu invalide : sauvegarde vide.
 */
export function lireSauvegarde(questionnaire: Questionnaire, brut: string | null): Sauvegarde {
  try {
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

export function trouverVariante(
  questionnaire: Questionnaire,
  item: ItemTentative,
): { question: QuestionValidation; variante: Variante; numero: number } | null {
  const numero = questionnaire.questions.findIndex((q) => q.id === item.questionId);
  const question = questionnaire.questions[numero];
  const variante = question?.variantes[item.variante];
  // Numéro affiché : les questions retirées ne comptent pas.
  return question && variante ? { question, variante, numero: questionnaire.questions.slice(0, numero).filter(estActive).length + 1 } : null;
}

/** Nombre minimal de fois qu'une notion est posée en entraînement ciblé. */
export const MINIMUM_CIBLE = 2;

/**
 * Nombre de variantes d'une question posées par tentative : `nombre` (défaut 1), au moins
 * `minimum` (ex. 2 en entraînement ciblé), sans dépasser le nombre de variantes disponibles.
 */
export function nombreParTentative(question: QuestionValidation, minimum = 1): number {
  // Une seule fois par tentative : ses autres variantes portent sur d'autres données.
  if (question.parVersion) return 1;
  return Math.max(1, Math.min(Math.max(question.nombre ?? 1, minimum), variantesActives(question).length));
}

/** Nombre total de questions affichées pour cette liste de questions. */
export function totalQuestions(questions: QuestionValidation[], minimum = 1): number {
  return questions.reduce((n, q) => n + nombreParTentative(q, minimum), 0);
}

/** Version commune aux questions `parVersion` : la moins vue, en évitant celle de la tentative précédente (`premiere` : la première). */
function tirerVersion(questions: QuestionValidation[], vues: Record<string, number[]>, derniere: Tentative | null, premiere: boolean): number {
  const liees = questions.filter((q) => q.parVersion);
  if (!liees.length) return 0;
  const compte = liees[0].variantes.map((_, v) => liees.reduce((n, q) => n + (vues[q.id]?.[v] ?? 0), 0));
  const precedente = derniere?.items.find((item) => liees.some((q) => q.id === item.questionId))?.variante;
  const toutes = compte.map((_, v) => v).filter((v) => liees.every((q) => q.variantes[v] && !q.variantes[v].retiree));
  if (premiere) return toutes[0];
  const fraiches = toutes.filter((v) => v !== precedente);
  const reserve = fraiches.length ? fraiches : toutes;
  const min = Math.min(...reserve.map((v) => compte[v]));
  const candidates = reserve.filter((v) => compte[v] === min);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Tire, pour chaque question, `nombre` variantes différentes en privilégiant les moins vues
 * (on finit ainsi par toutes les voir) et en évitant celles de la tentative précédente.
 * Avec `premiere` (aucun questionnaire corrigé jusqu'ici), rien n'est tiré au hasard : ce sont les premières variantes
 * de chaque question, dans l'ordre de l'éditeur, sans celles retirées.
 * Les variantes multiples d'une même question sont réparties dans le questionnaire :
 * la k-ième copie de la question n° i est placée vers la position i + k × (nb questions / nombre).
 * Les défis sont toujours placés à la fin.
 */
export function nouvelleTentative(
  questions: QuestionValidation[],
  vues: Record<string, number[]>,
  derniere: Tentative | null,
  options: { partielle: boolean; cible?: boolean; premiere?: boolean },
): { tentative: Tentative; vues: Record<string, number[]> } {
  const nouvellesVues = { ...vues };
  const places: { cle: number; item: ItemTentative }[] = [];
  const minimum = options.cible ? MINIMUM_CIBLE : 1;
  const notions = questions.filter((q) => !q.defi);
  const defis = questions.filter((q) => q.defi);

  const premiere = options.premiere === true;
  const version = tirerVersion(questions, vues, derniere, premiere);

  [...notions, ...defis].forEach((question) => {
    const nombre = nombreParTentative(question, minimum);
    // Les copies réparties d'une notion peuvent dépasser notions.length : les défis viennent bien après.
    const rang = question.defi ? 1e6 + defis.indexOf(question) : notions.indexOf(question);
    const espacement = question.defi ? 0.01 : notions.length / nombre;
    const compte = question.variantes.map((_, v) => vues[question.id]?.[v] ?? 0);
    const precedentes = new Set(
      derniere?.items.filter((item) => item.questionId === question.id).map((item) => item.variante) ?? [],
    );
    const toutes = compte.map((_, v) => v).filter((v) => !question.variantes[v].retiree);
    const fraiches = toutes.filter((v) => !precedentes.has(v));
    let reserve = !premiere && fraiches.length >= nombre ? fraiches : toutes;

    if (question.parVersion) reserve = [version];

    for (let k = 0; k < nombre; k++) {
      const min = Math.min(...reserve.map((v) => compte[v]));
      const candidates = reserve.filter((v) => compte[v] === min);
      const variante = premiere ? reserve[0] : candidates[Math.floor(Math.random() * candidates.length)];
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
