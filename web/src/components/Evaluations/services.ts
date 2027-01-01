/**
 * Accès Firestore des évaluations (collections « eval… », voir firestore.rules). Chargé à la demande
 * (chargerEvaluations) comme Compte/services.ts, dont il réutilise l'instance Firebase : les composants ne voient
 * jamais de types Firebase (les dates sont en millisecondes).
 */
import { identiteDe, noterIdentite } from "../Identites/magasin";
import { getApps } from "firebase/app";
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getCountFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import "../Compte/services"; // initialise l'application Firebase et le cache Firestore
import type { ContenuEvaluation, Corrige, Machine, Session, Soumission } from "./types";

const db = getFirestore(getApps()[0]);

const ms = (v: unknown): number => (v instanceof Timestamp ? v.toMillis() : typeof v === "number" ? v : Date.now());

function aleatoire(n: number, alphabet = "ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"): string {
  const octets = crypto.getRandomValues(new Uint8Array(n));
  return [...octets].map((o) => alphabet[o % alphabet.length]).join("");
}

/** Code de connexion : 5 caractères sans ambiguïté (ni O/0 ni I/1). Garder synchronisé avec firestore.rules. */
export const ALPHABET_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const genererCode = () => aleatoire(5, ALPHABET_CODE);

/** Le refus d'une règle (mauvais code, séance close…) plutôt qu'une panne. */
export function estRefus(e: unknown): boolean {
  return (e as { code?: string })?.code === "permission-denied";
}

// ── Séance ─────────────────────────────────────────────────────────────────────
function versSession(d: DocumentData): Session {
  return { id: d.id, evaluation: d.evaluation, par: d.par, groupes: d.groupes, hote: d.hote ?? "", statut: d.statut, lanceLe: ms(d.lanceLe), clotureLe: d.clotureLe ? ms(d.clotureLe) : undefined };
}

/** Écoute les séances en cours, une par enseignant·e (lisibles sans connexion). */
export function ecouterSessions(rappel: (s: Session[]) => void, erreur?: (e: unknown) => void): () => void {
  return onSnapshot(
    collection(db, "evalSession"),
    // Une séance d'avant les séances par enseignant·e (document « active », sans groupes) est ignorée.
    (snap) => rappel(snap.docs.filter((d) => Array.isArray(d.data().groupes)).map((d) => versSession(d.data()))),
    (e) => erreur?.(e),
  );
}

/**
 * Lance une séance : séance et code écrits dans un même lot (firestore.rules : getAfter).
 * notes : pour un examen, bloque aussi les notes de l'aide-mémoire (« bloquer »), ou note que ces groupes ont passé
 * l'examen si elles le sont déjà (« ajouter ») : voir blocageNotes.ts. Tout réussit ou tout échoue ensemble.
 */
export async function lancerSeance(
  par: string,
  evaluation: string,
  groupes: string[],
  hote: string,
  notes?: { action: "bloquer"; titre: string; groupes: string[] } | { action: "ajouter" },
): Promise<{ session: string; code: string }> {
  const session = aleatoire(16, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789");
  const code = genererCode();
  const lot = writeBatch(db);
  lot.set(doc(db, "evalSession", par), { id: session, evaluation, par, groupes, hote, statut: "active", lanceLe: serverTimestamp() });
  lot.set(doc(db, "evalCodes", par), { code, session });
  const etat = doc(db, "blocageNotes", "etat");
  if (notes?.action === "bloquer") {
    lot.set(etat, { actif: true, evaluation, titre: notes.titre.slice(0, 200), depuis: serverTimestamp(), par, groupes: notes.groupes, leveLe: null, levePar: null });
  } else if (notes) lot.update(etat, { groupes: arrayUnion(...groupes) });
  await lot.commit();
  return { session, code };
}

export async function lireCode(par: string): Promise<string | null> {
  const snap = await getDoc(doc(db, "evalCodes", par));
  return snap.exists() ? (snap.data().code as string) : null;
}

/** Clôture : les machines encore en cours soumettent ce qui a été saisi. */
export function cloturerSeance(par: string): Promise<void> {
  return updateDoc(doc(db, "evalSession", par), { statut: "cloture", clotureLe: serverTimestamp() });
}

/** Ferme la séance : supprime séance, code, participants et machines (les soumissions restent). */
export async function terminerSeance({ id: session, par }: Session): Promise<void> {
  const [participants, machines] = await Promise.all([
    getDocs(query(collection(db, "evalParticipants"), where("session", "==", session))),
    getDocs(query(collection(db, "evalMachines"), where("session", "==", session))),
  ]);
  const refs = [...participants.docs, ...machines.docs].map((d) => d.ref);
  for (let i = 0; i < refs.length; i += 400) {
    const lot = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => lot.delete(r));
    await lot.commit();
  }
  const lot = writeBatch(db);
  lot.delete(doc(db, "evalCodes", par));
  lot.delete(doc(db, "evalSession", par));
  await lot.commit();
}

// ── Clés publiques ─────────────────────────────────────────────────────────────
export interface ClePublique {
  jwk: string;
  empreinte: string;
  creeLe: number;
}

export async function lireCle(identifiant: string): Promise<ClePublique | null> {
  const snap = await getDocFromServer(doc(db, "evalCles", identifiant)).catch(() => getDoc(doc(db, "evalCles", identifiant)));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { jwk: d.jwk, empreinte: d.empreinte, creeLe: ms(d.creeLe) };
}

export function publierCle(identifiant: string, jwk: string, empreinte: string): Promise<void> {
  return setDoc(doc(db, "evalCles", identifiant), { jwk, empreinte, creeLe: serverTimestamp() });
}

// ── Contenu et corrigé ─────────────────────────────────────────────────────────
function versContenu(d: DocumentData): ContenuEvaluation {
  return {
    titre: d.titre,
    categorie: d.categorie,
    nature: d.nature,
    consignes: d.consignes ?? "",
    dureeMin: d.dureeMin ?? null,
    revelerReponses: d.revelerReponses === true,
    elements: Array.isArray(d.elements) ? d.elements : [],
    majLe: ms(d.majLe),
    majPar: d.majPar,
  };
}

export async function listerContenus(): Promise<{ id: string; contenu: ContenuEvaluation }[]> {
  const snap = await getDocs(collection(db, "evalContenus"));
  return snap.docs.map((d) => ({ id: d.id, contenu: versContenu(d.data()) }));
}

export async function lireContenu(id: string): Promise<ContenuEvaluation | null> {
  const snap = await getDoc(doc(db, "evalContenus", id));
  return snap.exists() ? versContenu(snap.data()) : null;
}

export async function lireCorrige(id: string): Promise<Corrige | null> {
  const snap = await getDoc(doc(db, "evalCorriges", id));
  return snap.exists() ? { elements: snap.data().elements ?? {} } : null;
}

/** Enregistre contenu et corrigé ensemble. */
export async function enregistrerEvaluation(id: string, contenu: ContenuEvaluation, corrige: Corrige, par: string): Promise<void> {
  const { titre, categorie, nature, consignes, dureeMin, revelerReponses, elements } = contenu;
  const lot = writeBatch(db);
  // JSON aller-retour : retire les « undefined », que Firestore refuse.
  const propre = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  lot.set(doc(db, "evalContenus", id), { ...propre({ titre, categorie, nature, consignes, dureeMin, revelerReponses, elements, majPar: par }), majLe: serverTimestamp() });
  lot.set(doc(db, "evalCorriges", id), { elements: propre(corrige.elements), majLe: serverTimestamp() });
  await lot.commit();
}

export async function supprimerEvaluation(id: string): Promise<void> {
  const lot = writeBatch(db);
  lot.delete(doc(db, "evalContenus", id));
  lot.delete(doc(db, "evalCorriges", id));
  await lot.commit();
}

// ── Participants (rejoindre avec le code) ──────────────────────────────────────
/** Rejoint la séance; false si le code est refusé (mauvais code ou séance close). */
export async function rejoindre(uid: string, identifiant: string, session: Session, code: string, machine: string): Promise<boolean> {
  try {
    await setDoc(doc(db, "evalParticipants", uid), {
      session: session.id,
      evaluation: session.evaluation,
      par: session.par,
      identifiant,
      code: code.toUpperCase(),
      machine,
      rejointLe: serverTimestamp(),
    });
    return true;
  } catch (e) {
    if (estRefus(e)) return false;
    throw e;
  }
}

/** Essaie le code dans chaque séance, dans l'ordre; null si aucune ne l'accepte. */
export async function rejoindreAvecCode(uid: string, identifiant: string, sessions: Session[], code: string, machine: string): Promise<Session | null> {
  for (const s of sessions) if (await rejoindre(uid, identifiant, s, code, machine)) return s;
  return null;
}

/** A-t-on déjà rejoint CETTE séance (retour après un rafraîchissement) ? */
export async function aRejoint(uid: string, session: string): Promise<boolean> {
  try {
    const snap = await getDocFromServer(doc(db, "evalParticipants", uid));
    return snap.exists() && snap.data().session === session;
  } catch {
    return false;
  }
}

// ── Machines ───────────────────────────────────────────────────────────────────
function versMachine(id: string, d: DocumentData): Machine {
  return { id, session: d.session, identifiant: d.identifiant, etat: d.etat, repondus: d.repondus ?? 0, total: d.total ?? 0, vuLe: ms(d.vuLe), exclue: d.exclue === true };
}

export function ecouterMachine(id: string, rappel: (m: Machine | null) => void): () => void {
  return onSnapshot(doc(db, "evalMachines", id), (snap) => rappel(snap.exists() ? versMachine(id, snap.data()) : null), () => rappel(null));
}

/** Machine et séance déjà déclarées par cette page : leur fiche peut être mise à jour sans la relire. */
let declaree = "";

/**
 * Déclare ou met à jour la machine (l'exclusion n'est jamais changée ici : seul·e l'enseignant·e le fait). La fiche n'est
 * relue qu'à la première déclaration : ensuite « exclue » n'est pas envoyé, donc reste tel quel.
 */
export async function signalerMachine(id: string, m: { session: string; par: string; identifiant: string; etat: Machine["etat"]; repondus: number; total: number }): Promise<void> {
  const ref = doc(db, "evalMachines", id);
  const cle = `${id} ${m.session} ${m.identifiant}`;
  if (declaree === cle) {
    try {
      return await updateDoc(ref, { etat: m.etat, repondus: m.repondus, total: m.total, vuLe: serverTimestamp() });
    } catch {
      declaree = ""; // fiche supprimée ou reprise par un autre onglet : la déclarer de nouveau
    }
  }
  // Une exclusion vaut pour la séance en cours seulement (firestore.rules).
  const actuelle = await getDocFromServer(ref).catch(() => null);
  const exclue = actuelle?.exists() ? actuelle.data().session === m.session && actuelle.data().exclue === true : false;
  await setDoc(ref, { ...m, vuLe: serverTimestamp(), exclue });
  declaree = cle;
}

export function ecouterMachines(session: string, rappel: (m: Machine[]) => void, erreur?: (e: unknown) => void): () => void {
  return onSnapshot(
    query(collection(db, "evalMachines"), where("session", "==", session)),
    (snap) => rappel(snap.docs.map((d) => versMachine(d.id, d.data()))),
    (e) => erreur?.(e),
  );
}

export function exclureMachine(id: string, exclue: boolean): Promise<void> {
  return updateDoc(doc(db, "evalMachines", id), { exclue });
}

// ── Soumissions ────────────────────────────────────────────────────────────────
const idSoumission = (evaluation: string, uid: string) => `${evaluation}__${uid}`;

function versSoumission(id: string, d: DocumentData): Soumission {
  return {
    id,
    evaluation: d.evaluation,
    session: d.session,
    uid: d.uid,
    identifiant: d.identifiant,
    groupe: d.groupe ?? "",
    par: d.par,
    donnees: d.donnees,
    soumisLe: ms(d.soumisLe),
    majLe: ms(d.majLe),
  };
}

export async function dejaSoumis(evaluation: string, uid: string): Promise<boolean> {
  const ref = doc(db, "evalSoumissions", idSoumission(evaluation, uid));
  const snap = await getDocFromServer(ref).catch(() => getDoc(ref));
  return snap.exists();
}

export function soumettre(s: { evaluation: string; session: string; uid: string; identifiant: string; groupe: string; par: string; donnees: string }): Promise<void> {
  return setDoc(doc(db, "evalSoumissions", idSoumission(s.evaluation, s.uid)), {
    ...s,
    version: 1,
    soumisLe: serverTimestamp(),
    majLe: serverTimestamp(),
  });
}

/** Soumissions d'une séance chiffrées pour moi (écran « Séance en cours »). */
export function ecouterSoumissionsSeance(par: string, session: string, rappel: (n: Soumission[]) => void): () => void {
  return onSnapshot(
    query(collection(db, "evalSoumissions"), where("par", "==", par), where("session", "==", session)),
    (snap) => rappel(snap.docs.map((d) => versSoumission(d.id, d.data()))),
    () => rappel([]),
  );
}

/** Toutes les soumissions d'une évaluation chiffrées pour moi (toutes séances, rattrapages compris). */
export async function lireSoumissions(par: string, evaluation: string): Promise<Soumission[]> {
  const snap = await getDocs(query(collection(db, "evalSoumissions"), where("par", "==", par), where("evaluation", "==", evaluation)));
  return snap.docs.map((d) => versSoumission(d.id, d.data()));
}

/** Nombre de soumissions par évaluation, pour mes séances (écran de lancement : rattrapages). */
export async function compterSoumissions(par: string, evaluations: string[]): Promise<Map<string, number>> {
  const n = await Promise.all(
    evaluations.map(async (e) => {
      try {
        const c = await getCountFromServer(query(collection(db, "evalSoumissions"), where("par", "==", par), where("evaluation", "==", e)));
        return [e, c.data().count] as const;
      } catch {
        return [e, 0] as const;
      }
    }),
  );
  return new Map(n);
}

/** Ré-écrit une soumission corrigée (re-chiffrée). */
export function majSoumission(id: string, donnees: string): Promise<void> {
  return updateDoc(doc(db, "evalSoumissions", id), { donnees, majLe: serverTimestamp() });
}

/**
 * Noms et groupe des étudiant·es (autorisations, lisibles par les enseignant·es). Les noms sont chiffrés : ils ne sont
 * remplis que si la clé a été saisie (../Identites/magasin.ts). Une lecture qui échoue est omise.
 */
export async function lireIdentites(courriels: string[]): Promise<Map<string, { nom?: string; prenom?: string; groupe?: string }>> {
  const uniques = [...new Set(courriels)];
  const fiches = await Promise.all(
    uniques.map(async (c) => {
      try {
        const snap = await getDoc(doc(db, "autorisations", c));
        const d = (snap.data() ?? {}) as { identite?: unknown; groupe?: string };
        await noterIdentite(c, d.identite);
        const i = identiteDe(c);
        return [c, { groupe: d.groupe, ...(i ? { nom: i.nom, prenom: i.prenom } : {}) }] as const;
      } catch {
        return null;
      }
    }),
  );
  return new Map(fiches.filter((f): f is NonNullable<typeof f> => f !== null));
}
