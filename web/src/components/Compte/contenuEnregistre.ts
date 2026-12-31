import { chargerServices } from "./CompteContext";
import type { CollectionContenu } from "./services";

/** Contenu du cours enregistré dans Firestore par un éditeur ({collection}/{rXX}). */
export interface Version<T> {
  contenu: T;
  /** Heure de l'enregistrement. */
  majLe: number;
  majPar?: string;
}

const DUREE = 10 * 60 * 1000;

/**
 * Lecture d'une collection de contenu, gardée 10 minutes en mémoire. `depuis` : JSON enregistré → contenu (lève une
 * erreur s'il est illisible). Une lecture impossible ou un document absent est une erreur : le site n'a pas d'autre copie.
 */
export function contenuEnregistre<T extends { id: string }>(collection: CollectionContenu, depuis: (json: string, id: string) => T) {
  const memoire = new Map<string, { le: number; version: Version<T> }>();
  const enCours = new Map<string, Promise<Version<T>>>();
  const retenir = (version: Version<T>): void => {
    memoire.set(version.contenu.id, { le: Date.now(), version });
  };
  const telecharger = async (id: string): Promise<Version<T>> => {
    const lu = await (await chargerServices()).lireContenuEnregistre(collection, id);
    if (!lu) throw new Error(`« ${collection}/${id} » n'est pas dans la base de données.`);
    const version = { contenu: depuis(lu.donnees, id), majLe: lu.majLe, majPar: lu.majPar };
    retenir(version);
    return version;
  };
  /** `id` : ex. « r04 ». `relire` : sans la copie en mémoire (contenu affiché dans une page, éditeur). */
  const lire = (id: string, relire = false): Promise<Version<T>> => {
    const connue = memoire.get(id);
    if (!relire && connue && Date.now() - connue.le < DUREE) return Promise.resolve(connue.version);
    // Plusieurs composants d'une même page demandent le même document : une seule lecture.
    let lecture = enCours.get(id);
    if (!lecture) {
      lecture = telecharger(id).finally(() => enCours.delete(id));
      enCours.set(id, lecture);
    }
    return lecture;
  };
  return { lire, retenir };
}
