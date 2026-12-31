import { contenuEnregistre } from "../Compte/contenuEnregistre";
import { tracesDepuis } from "./cours";

/** Traces des rencontres enregistrées dans Firestore (tracesCours/{rXX}) par l'éditeur : /mon-espace/traces. */
export const { lire: tracesEnregistrees, retenir: retenirTraces } = contenuEnregistre("tracesCours", tracesDepuis);
