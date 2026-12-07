import { useEffect, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { normaliser, type Retroaction } from "./donnees";

export interface EtatRetroactions {
  retroactions: Retroaction[];
  chargement: boolean;
  erreur: string | null;
  /** Heure de la dernière mise à jour reçue de Firestore. */
  synchro: number | null;
}

/**
 * Suit la collection retroactions en temps réel (enseignants seulement, voir firestore.rules).
 * Rien n'est gardé dans le navigateur après la visite : pas de cache local des commentaires.
 * Les rétroactions des enseignants (envoyées avant qu'elles leur soient interdites) sont écartées.
 */
export function useRetroactions(): EtatRetroactions {
  const [etat, setEtat] = useState<EtatRetroactions>({
    retroactions: [],
    chargement: true,
    erreur: null,
    synchro: null,
  });

  useEffect(() => {
    let arreter: (() => void) | null = null;
    let actif = true;
    void chargerServices().then(async (services) => {
      const enseignants = await services.lireCourrielsEnseignants().catch(() => new Set<string>());
      if (!actif) return;
      arreter = services.ecouterRetroactions(
        (documents) =>
          setEtat({
            retroactions: documents
              .map(normaliser)
              .filter((r): r is Retroaction => r !== null && !enseignants.has(r.courriel)),
            chargement: false,
            erreur: null,
            synchro: Date.now(),
          }),
        (erreur) => {
          console.error("Lecture des rétroactions impossible :", erreur);
          const code = (erreur as { code?: string })?.code;
          setEtat((precedent) => ({
            ...precedent,
            chargement: false,
            erreur:
              code === "permission-denied"
                ? "Accès refusé : les rétroactions sont réservées aux enseignant·es."
                : "Impossible de charger les rétroactions. Réessaie plus tard.",
          }));
        },
      );
    });
    return () => {
      actif = false;
      arreter?.();
    };
  }, []);

  return etat;
}
