/**
 * Format d'échange d'une évaluation (fichier JSON importé et exporté par l'éditeur).
 *
 * Un seul fichier contient tout, réponses comprises; à l'enregistrement, il est séparé en evalContenus (sans
 * réponses, lisible pendant l'évaluation) et evalCorriges (réponses, lues par les enseignant·es seulement).
 *
 * {
 *   "id": "r04", "titre": "Contrôle : conditions", "categorie": "controle", "nature": "sommative",
 *   "consignes": "…", "dureeMin": 15, "revelerReponses": true,
 *   "elements": [
 *     { "type": "question", "id": "q1", "points": 1, "enonce": "Qu'affiche ce code ?", "code": "print(1 + 1)",
 *       "reponse": "2", "acceptees": [], "explication": "…" },
 *     { "type": "question", "id": "q2", "points": 1,           ← plusieurs versions (même notion, code différent)
 *       "variantes": [{ "code": "…", "reponse": "…" }, { "code": "…", "reponse": "…" }, { "code": "…", "reponse": "…" }] },
 *       (« prealable », facultatif : code des données communes, déjà dans les consignes, préparé avant le pas à pas)
 *     { "type": "trace", "id": "t1", "points": 2, "titre": "…", "code": "a = 4\nb = a * 2",
 *       "portees": [{ "nom": "globale", "variables": ["a", "b"] }],
 *       "etapes": [{ "ligne": 1, "contexte": "globale", "valeurs": { "globale": ["4", null] } }, …] },
 *     { "type": "code", "id": "c1", "points": 5, "enonce": "Écris…", "depart": "donnees = [1, 2]", "solution": "…", "grille": "…" }
 *   ]
 * }
 */
import type { Categorie, ContenuEvaluation, Corrige, CorrigeElement, Element, Nature } from "./types";
import { ID_EVALUATION } from "./types";

export interface EvaluationComplete {
  id: string;
  contenu: ContenuEvaluation;
  corrige: Corrige;
}

const ID_ELEMENT = /^[a-z0-9-]{1,40}$/;
type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const texte = (v: unknown) => (typeof v === "string" ? v : undefined);
const listeTextes = (v: unknown) => (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : undefined);

/** Lit et valide un fichier d'évaluation. Lève une Error au message lisible (en français) si le fichier est invalide. */
export function lireEvaluation(json: string): EvaluationComplete {
  let brut: unknown;
  try {
    brut = JSON.parse(json);
  } catch (e) {
    throw new Error(`Le fichier n'est pas un JSON valide (${(e as Error).message}).`);
  }
  if (!estObjet(brut)) throw new Error("Le fichier doit contenir un objet JSON { … }.");
  const erreurs: string[] = [];
  const id = texte(brut.id) ?? "";
  if (!ID_EVALUATION.test(id)) erreurs.push("« id » : lettres minuscules, chiffres et tirets seulement (ex. « r04 », « intra »).");
  const titre = (texte(brut.titre) ?? "").trim();
  if (!titre || titre.length > 120) erreurs.push("« titre » : obligatoire, 120 caractères au plus.");
  const categorie = brut.categorie as Categorie;
  if (!["controle", "intra", "final"].includes(categorie)) erreurs.push("« categorie » : « controle », « intra » ou « final ».");
  const nature = brut.nature as Nature;
  if (!["formative", "sommative"].includes(nature)) erreurs.push("« nature » : « formative » ou « sommative ».");
  const consignes = texte(brut.consignes) ?? "";
  const dureeMin = brut.dureeMin ?? null;
  if (dureeMin !== null && !(Number.isInteger(dureeMin) && (dureeMin as number) >= 1 && (dureeMin as number) <= 300)) {
    erreurs.push("« dureeMin » : nombre entier de minutes (1 à 300), ou null.");
  }
  const revelerReponses = brut.revelerReponses ?? categorie === "controle";
  if (typeof revelerReponses !== "boolean") erreurs.push("« revelerReponses » : true ou false.");
  if (!Array.isArray(brut.elements) || brut.elements.length === 0 || brut.elements.length > 80) {
    erreurs.push("« elements » : une liste de 1 à 80 éléments.");
  }

  const elements: Element[] = [];
  const corrige: Record<string, CorrigeElement> = {};
  const vus = new Set<string>();
  (Array.isArray(brut.elements) ? brut.elements : []).forEach((e: unknown, i: number) => {
    const ou = `Élément ${i + 1}`;
    if (!estObjet(e)) return void erreurs.push(`${ou} : doit être un objet.`);
    const eid = texte(e.id) ?? "";
    if (!ID_ELEMENT.test(eid)) erreurs.push(`${ou} : « id » invalide (lettres minuscules, chiffres, tirets).`);
    else if (vus.has(eid)) erreurs.push(`${ou} : « id » « ${eid} » déjà utilisé.`);
    vus.add(eid);
    const points = e.points;
    if (typeof points !== "number" || !(points > 0) || points > 100) erreurs.push(`${ou} (${eid}) : « points » doit être un nombre positif.`);
    const enonce = texte(e.enonce);
    const prealable = texte(e.prealable)?.trim() ? { prealable: texte(e.prealable) } : {};
    if (e.type === "question") {
      // Une question simple, ou plusieurs versions (« variantes ») : chacune a son code et sa réponse.
      const lireVariante = (v: Objet, ou2: string) => {
        const reponse = texte(v.reponse);
        if (reponse === undefined || reponse.trim() === "") erreurs.push(`${ou2} : « reponse » obligatoire.`);
        if (v.choix !== undefined) erreurs.push(`${ou2} : les questions à choix n'existent plus; retire « choix » (la réponse s'écrit).`);
        const acceptees = v.acceptees === undefined ? undefined : listeTextes(v.acceptees);
        if (v.acceptees !== undefined && !acceptees) erreurs.push(`${ou2} : « acceptees » doit être une liste de textes.`);
        return {
          vue: { ...(texte(v.code) ? { code: texte(v.code) } : {}), ...(texte(v.enonce) && v !== e ? { enonce: texte(v.enonce) } : {}) },
          corrige: { reponse: reponse ?? "", ...(acceptees?.length ? { acceptees } : {}), ...(texte(v.explication) ? { explication: texte(v.explication) } : {}) },
        };
      };
      if (e.variantes !== undefined) {
        if (!Array.isArray(e.variantes) || e.variantes.length < 1 || e.variantes.length > 10 || !e.variantes.every(estObjet)) {
          erreurs.push(`${ou} (${eid}) : « variantes » doit être une liste de 1 à 10 objets { code, reponse, … }.`);
        } else {
          const lues = (e.variantes as Objet[]).map((v, j) => lireVariante(v, `${ou} (${eid}), variante ${j + 1}`));
          elements.push({ type: "question", id: eid, points: points as number, ...(enonce ? { enonce } : {}), ...prealable, variantes: lues.map((l) => l.vue) });
          corrige[eid] = { reponse: lues[0].corrige.reponse, variantes: lues.map((l) => l.corrige) };
        }
      } else {
        const l = lireVariante(e, `${ou} (${eid})`);
        elements.push({ type: "question", id: eid, points: points as number, ...(enonce ? { enonce } : {}), ...prealable, ...l.vue });
        corrige[eid] = l.corrige;
      }
    } else if (e.type === "trace") {
      // Une trace simple, ou plusieurs versions (« variantes ») : chacune a son code et sa solution.
      const lireTrace = (v: Objet, ou2: string) => {
      const code = texte(v.code);
      if (!code?.trim()) erreurs.push(`${ou2} : « code » obligatoire.`);
      const portees = v.portees;
      const portesOk = Array.isArray(portees) && portees.length > 0 && portees.every((p) => estObjet(p) && typeof p.nom === "string" && listeTextes(p.variables));
      if (!portesOk) erreurs.push(`${ou2} : « portees » doit être une liste de { nom, variables: [ … ] }.`);
      const etapes = v.etapes;
      const etapesOk = Array.isArray(etapes) && etapes.length > 0 && etapes.every((x) => estObjet(x) && Number.isInteger(x.ligne) && typeof x.contexte === "string" && estObjet(x.valeurs));
      if (!etapesOk) erreurs.push(`${ou2} : « etapes » doit être une liste de { ligne, contexte, valeurs, affichage? } (dans l'éditeur : ouvre la trace et attends le calcul de la solution).`);
        return {
          vue: { code: code ?? "", ...(texte(v.enonce) && v !== e ? { enonce: texte(v.enonce) } : {}) },
          corrige: {
            portees: (portesOk ? portees : []) as never,
            etapes: (etapesOk ? etapes : []) as never,
            ...(texte(v.explication) ? { explication: texte(v.explication) } : {}),
          },
        };
      };
      let lues: ReturnType<typeof lireTrace>[] = [];
      if (e.variantes === undefined) lues = [lireTrace(e, `${ou} (${eid})`)];
      else if (!Array.isArray(e.variantes) || e.variantes.length < 1 || e.variantes.length > 10 || !e.variantes.every(estObjet)) {
        erreurs.push(`${ou} (${eid}) : « variantes » doit être une liste de 1 à 10 objets { code, portees, etapes, … }.`);
      } else lues = (e.variantes as Objet[]).map((v, j) => lireTrace(v, `${ou} (${eid}), variante ${j + 1}`));
      const penalites = estObjet(e.penalites) ? (e.penalites as unknown as { oubliee?: number; enTrop?: number; malPlacee?: number }) : undefined;
      const versions = e.variantes !== undefined && lues.length > 0;
      elements.push({
        type: "trace",
        id: eid,
        points: points as number,
        code: lues[0]?.vue.code ?? "",
        ...(enonce ? { enonce } : {}),
        ...(texte(e.titre) ? { titre: texte(e.titre) } : {}),
        ...(penalites ? { penalites } : {}),
        ...(versions ? { variantes: lues.map((l) => l.vue) } : {}),
      });
      if (lues[0]) corrige[eid] = { ...lues[0].corrige, ...(versions ? { variantes: lues.map((l) => l.corrige) } : {}) };
    } else if (e.type === "code") {
      if (!enonce?.trim()) erreurs.push(`${ou} (${eid}) : « enonce » obligatoire pour un code à écrire.`);
      elements.push({ type: "code", id: eid, points: points as number, enonce: enonce ?? "", ...(texte(e.depart) ? { depart: texte(e.depart) } : {}) });
      corrige[eid] = { ...(texte(e.solution) ? { solution: texte(e.solution) } : {}), ...(texte(e.grille) ? { grille: texte(e.grille) } : {}) };
    } else {
      erreurs.push(`${ou} (${eid}) : « type » doit être « question », « trace » ou « code ».`);
    }
  });

  if (erreurs.length) throw new Error(`Fichier refusé :\n• ${erreurs.join("\n• ")}`);
  return {
    id,
    contenu: { titre, categorie, nature, consignes, dureeMin: dureeMin as number | null, revelerReponses: revelerReponses as boolean, elements },
    corrige: { elements: corrige },
  };
}

/** Recompose le fichier JSON d'échange (contenu + corrigé) : exporter, ou relire après une modification. */
/** Une évaluation enregistrée avant le retrait des questions à choix s'ouvre et s'enregistre sans eux. */
const sansChoix = <T extends object>({ choix, ...reste }: T & { choix?: unknown }) => reste;

export function ecrireEvaluation(e: EvaluationComplete): string {
  const { titre, categorie, nature, consignes, dureeMin, revelerReponses } = e.contenu;
  return JSON.stringify(
    {
      id: e.id,
      titre,
      categorie,
      nature,
      consignes,
      dureeMin,
      revelerReponses,
      elements: e.contenu.elements.map((el) => {
        const c = (e.corrige.elements[el.id] ?? {}) as { variantes?: object[] };
        if (el.type === "trace" && el.variantes?.length) {
          const { variantes, code, ...base } = el;
          return { ...base, variantes: variantes.map((v, i) => ({ ...v, ...(c.variantes?.[i] ?? {}) })) };
        }
        if (el.type === "question" && el.variantes?.length) {
          const { variantes, ...base } = el;
          return { ...sansChoix(base), variantes: variantes.map((v, i) => ({ ...sansChoix(v), ...(c.variantes?.[i] ?? {}) })) };
        }
        return { ...sansChoix(el), ...c };
      }),
    },
    null,
    2,
  );
}
