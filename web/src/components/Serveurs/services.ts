/** Accès Firestore des serveurs de correction (administrateurs, voir firestore.rules). Chargé à la demande (useServeurs.ts). */
import { getApps } from "firebase/app";
import { collection, doc, getDocs, getFirestore, onSnapshot, serverTimestamp, setDoc, Timestamp, writeBatch, type DocumentData } from "firebase/firestore";
import "../Compte/services"; // initialise l'application Firebase et le cache Firestore
import type { Demande, InstanceServeur } from "./etat";

const db = getFirestore(getApps()[0]);
const instances = collection(db, "serveursCorrection");
const demande = doc(db, "serveursDemande", "verification");

const ms = (v: unknown): number => (v instanceof Timestamp ? v.toMillis() : 0);
const texte = (v: unknown): string => (typeof v === "string" ? v : "");

function versInstance(id: string, d: DocumentData): InstanceServeur {
  return {
    id,
    machine: texte(d.machine) || id,
    numero: Number(d.numero) || 1,
    version: texte(d.version),
    paralleles: Number(d.paralleles) || 1,
    demarreLe: ms(d.demarreLe),
    vuLe: ms(d.vuLe),
    arret: d.arret === true,
    demande: texte(d.demande) || null,
    ia: typeof d.ia === "boolean" ? d.ia : null,
    enCours: Array.isArray(d.enCours) ? d.enCours.map(String) : [],
    corrections: Number(d.corrections) || 0,
    derniereCorrection: d.derniereCorrection ? { exercice: texte(d.derniereCorrection.exercice), le: ms(d.derniereCorrection.le) } : null,
    derniereErreur: d.derniereErreur ? { message: texte(d.derniereErreur.message), le: ms(d.derniereErreur.le) } : null,
  };
}

export async function lireInstances(): Promise<InstanceServeur[]> {
  return (await getDocs(instances)).docs.map((d) => versInstance(d.id, d.data()));
}

export function ecouterInstances(rappel: (i: InstanceServeur[]) => void, erreur: (e: unknown) => void): () => void {
  return onSnapshot(instances, (s) => rappel(s.docs.map((d) => versInstance(d.id, d.data()))), erreur);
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

/** Demande à toutes les instances de se signaler maintenant. */
export async function demanderVerification(): Promise<void> {
  await setDoc(demande, { id: crypto.randomUUID(), le: serverTimestamp() });
}

/** Retire des instances de la liste; une instance encore vivante y revient à son prochain signe de vie. */
export async function retirerInstances(ids: string[]): Promise<void> {
  const lot = writeBatch(db);
  for (const id of ids) lot.delete(doc(instances, id));
  await lot.commit();
}
