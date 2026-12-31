import { contenuEnregistre } from "../Compte/contenuEnregistre";
import { questionnaireDepuis } from "./correction";

/** Questionnaires enregistrés dans Firestore (questionnaires/{rXX}) par l'éditeur : /mon-espace/auto-evaluations. */
export const { lire: versionEnregistree, retenir: retenirVersion } = contenuEnregistre("questionnaires", questionnaireDepuis);
