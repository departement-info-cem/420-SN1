import { chargerServices } from "../Compte/CompteContext";
import type { TypeProgression } from "../Compte/services";
import { codeDe } from "../Erreurs/signalerErreur";

/**
 * Sauvegardes déjà lues ou envoyées pendant la visite (JSON brut), pour ne pas les relire dans Firebase à chaque passage
 * dans l'espace étudiant. En mémoire seulement : rien n'est gardé sur le poste.
 */
const DUREE = 10 * 60 * 1000;
const memoire = new Map<string, { le: number; donnees: string | null }>();
/** Une même sauvegarde demandée par deux composants à la fois n'est lue qu'une fois. */
const enCours = new Map<string, Promise<string | null>>();
const cleDe = (uid: string, type: TypeProgression, id: string): string => `${uid}/${type}/${id}`;

export function retenir(uid: string, type: TypeProgression, id: string, donnees: string | null): void {
  memoire.set(cleDe(uid, type, id), { le: Date.now(), donnees });
}

/** Sauvegarde de la personne connectée; null si elle n'a jamais rien enregistré. */
export function lireSauvegarde(uid: string, type: TypeProgression, id: string): Promise<string | null> {
  const cle = cleDe(uid, type, id);
  const connue = memoire.get(cle);
  if (connue && Date.now() - connue.le < DUREE) return Promise.resolve(connue.donnees);
  const deja = enCours.get(cle);
  if (deja) return deja;
  const debut = Date.now();
  const lecture = chargerServices()
    .then((s) => s.lireProgression(uid, type, id))
    .catch((erreur: unknown) => {
      // Attendu : aucune fiche de progression (rien fait encore), les règles refusent alors la lecture.
      if (codeDe(erreur) === "permission-denied") return null;
      throw erreur;
    })
    .then((donnees) => {
      // Enregistrée ici pendant la lecture : cette version est plus récente.
      const envoyee = memoire.get(cle);
      if (envoyee && envoyee.le >= debut) return envoyee.donnees;
      retenir(uid, type, id, donnees);
      return donnees;
    })
    .finally(() => enCours.delete(cle));
  enCours.set(cle, lecture);
  return lecture;
}
