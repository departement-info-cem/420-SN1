/** Accès Firestore des serveurs de correction (administrateurs, voir firestore.rules). Chargé à la demande (useServeurs.ts). */
import { getApps } from "firebase/app";
import { collection, doc, getDocs, getFirestore, onSnapshot, serverTimestamp, setDoc, Timestamp, writeBatch, type DocumentData, type QuerySnapshot } from "firebase/firestore";
import "../Compte/services"; // initialise l'application Firebase et le cache Firestore
import type { Consignes, Demande, EtatAgent, Serveur } from "./etat";

const db = getFirestore(getApps()[0]);
const serveurs = collection(db, "serveursCorrection");
const consignes = collection(db, "serveursConsigne");
const demande = doc(db, "serveursDemande", "verification");
const miseAJour = (machine: string) => doc(consignes, `${machine}__maj`);

/** Date de Firestore, ou texte ISO noté sur le serveur. */
const ms = (v: unknown): number => (v instanceof Timestamp ? v.toMillis() : typeof v === "string" ? Date.parse(v) || 0 : 0);
const texte = (v: unknown): string => (typeof v === "string" ? v : "");

function versServeur(id: string, d: DocumentData): Serveur {
  return {
    machine: id,
    etat: d.etat as EtatAgent,
    message: texte(d.message) || null,
    version: texte(d.version),
    versionLe: ms(d.versionLe),
    aJour: typeof d.aJour === "boolean" ? d.aJour : null,
    nouvelleLe: ms(d.nouvelleLe),
    vuLe: ms(d.vuLe),
    arret: d.arret === true,
    demande: texte(d.demande) || null,
    ia: typeof d.ia === "boolean" ? d.ia : null,
    enCours: Array.isArray(d.enCours) ? d.enCours.map(String) : [],
    corrections: Number(d.corrections) || 0,
    derniereCorrection: d.derniereCorrection ? { exercice: texte(d.derniereCorrection.exercice), le: ms(d.derniereCorrection.le) } : null,
    derniereErreur: d.derniereErreur ? { message: texte(d.derniereErreur.message), le: ms(d.derniereErreur.le) } : null,
    derniereMaj: d.derniereMaj ? { ok: d.derniereMaj.ok === true, message: texte(d.derniereMaj.message) || null, le: ms(d.derniereMaj.le) } : null,
  };
}

/** Sans « etat » : document d'un ancien correcteur, sans agent. */
const versListe = (s: QuerySnapshot): Serveur[] => s.docs.filter((d) => texte(d.data().etat)).map((d) => versServeur(d.id, d.data()));

export async function lireServeurs(): Promise<Serveur[]> {
  return versListe(await getDocs(serveurs));
}

export function ecouterServeurs(rappel: (s: Serveur[]) => void, erreur: (e: unknown) => void): () => void {
  return onSnapshot(serveurs, (s) => rappel(versListe(s)), erreur);
}

export function ecouterConsignes(rappel: (c: Consignes) => void, erreur: (e: unknown) => void): () => void {
  return onSnapshot(consignes, (s) => rappel(new Map(s.docs.map((d) => [d.id, d.data().actif === true]))), erreur);
}

/** Dernière demande CONFIRMÉE par Firestore (ni la copie locale, ni une demande qui n'est pas encore partie). */
export function ecouterDemande(rappel: (d: Demande | null) => void, erreur: (e: unknown) => void): () => void {
  return onSnapshot(
    demande,
    { includeMetadataChanges: true },
    (s) => {
      if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
      rappel(s.exists() ? { id: texte(s.data().id), le: ms(s.data().le) } : null);
    },
    erreur,
  );
}

/** Les serveurs se signalent, puis publient chaque changement pendant 90 secondes. */
export async function demanderVerification(): Promise<void> {
  await setDoc(demande, { id: crypto.randomUUID(), le: serverTimestamp() });
}

/** Active ou désactive un serveur : son agent applique la consigne, même après un redémarrage. */
export async function demanderActivation(machine: string, actif: boolean, par: string): Promise<void> {
  await setDoc(doc(consignes, machine), { actif, le: serverTimestamp(), par });
}

export async function demanderMiseAJour(machine: string, par: string): Promise<void> {
  await setDoc(miseAJour(machine), { le: serverTimestamp(), par });
}

/** Retire un serveur de la liste, avec ses consignes : s'il revient, il y réapparaît désactivé. */
export async function retirerServeur(machine: string): Promise<void> {
  const lot = writeBatch(db);
  lot.delete(doc(serveurs, machine));
  lot.delete(doc(consignes, machine));
  lot.delete(miseAJour(machine));
  await lot.commit();
}
