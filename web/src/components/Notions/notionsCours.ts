import { useEffect, useState } from "react";
import { contenuEnregistre } from "../Compte/contenuEnregistre";
import { signalerErreur } from "../Erreurs/signalerErreur";
import type { NotionCours } from "./types";

/** Contenu du document notionsCours/session : notions de chaque rencontre, dans l'ordre d'affichage. */
export interface NotionsCours {
  id: string;
  rencontres: Record<number, NotionCours[]>;
}
/** Un seul document : une notion garde le même nom dans toutes les rencontres, et la carte de la session en lit un seul. */
export const ID_NOTIONS = "session";

export function notionsDepuis(json: string, id: string): NotionsCours {
  const n = JSON.parse(json) as NotionsCours;
  const valide =
    n?.id === id &&
    !!n.rencontres &&
    Object.values(n.rencontres).every((l) => Array.isArray(l) && l.every((x) => typeof x?.id === "string" && typeof x.nom === "string" && Array.isArray(x.exercices)));
  if (!valide) throw new Error("Notions enregistrées illisibles.");
  return n;
}

/** Notions enregistrées dans Firestore par la page /mon-espace/notions (../GestionNotions) : le site n'en a pas d'autre copie. */
const { lire, retenir } = contenuEnregistre("notionsCours", notionsDepuis);
export const notionsEnregistrees = (relire = false) => lire(ID_NOTIONS, relire);
export const retenirNotions = retenir;

/** Notions d'une rencontre, pour les choisir dans un éditeur; null : pas encore lues. */
export function useNotionsRencontre(rencontre: number): NotionCours[] | null {
  const [notions, setNotions] = useState<NotionCours[] | null>(null);
  useEffect(() => {
    let annule = false;
    setNotions(null);
    notionsEnregistrees(true).then(
      ({ contenu }) => !annule && setNotions(contenu.rencontres[rencontre] ?? []),
      (e) => signalerErreur("notions.lire", e),
    );
    return () => {
      annule = true;
    };
  }, [rencontre]);
  return notions;
}
