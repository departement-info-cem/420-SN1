import { useCallback, useEffect, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import type { Journal } from "./journal";

/** Les réponses arrivées presque ensemble sont affichées d'un coup. */
const REGROUPER = 100;

interface Lecture {
  /** Demande à laquelle ces journaux répondent. */
  signature: string;
  journaux: ReadonlyMap<string, Journal>;
  echecs: number;
  complet: boolean;
}

const VIDE: ReadonlyMap<string, Journal> = new Map();

/** Journaux de ces personnes (identifiant → événements), en temps réel. Seuls les nouveaux événements sont facturés. */
export function useJournaux(identifiants: readonly string[]): { journaux: ReadonlyMap<string, Journal>; chargement: boolean; echecs: number; reessayer: () => void } {
  const signature = [...identifiants].sort().join(",");
  const [jeton, setJeton] = useState(0);
  const [lecture, setLecture] = useState<Lecture | null>(null);

  useEffect(() => {
    if (!signature) return undefined;
    const attendus = new Set(signature.split(","));
    const journaux = new Map<string, Journal>();
    const arrets: (() => void)[] = [];
    let echecs = 0;
    let fini = false;
    let affichage: ReturnType<typeof setTimeout> | undefined;
    const afficher = () => {
      affichage ??= setTimeout(() => {
        affichage = undefined;
        setLecture({ signature, journaux: new Map(journaux), echecs, complet: attendus.size === 0 });
      }, REGROUPER);
    };
    const echec = (id: string, e: unknown) => {
      if (fini) return;
      if (echecs === 0) signalerErreur("journal.lecture", e, { annonce: false });
      echecs += 1;
      attendus.delete(id);
      afficher();
    };
    const tous = [...attendus];
    chargerServices().then(
      (s) => {
        if (fini) return;
        for (const id of tous) {
          arrets.push(
            s.ecouterJournal(
              id,
              (journal) => {
                if (fini) return;
                journaux.set(id, [...journal.values()]);
                attendus.delete(id);
                afficher();
              },
              (e) => echec(id, e),
            ),
          );
        }
      },
      (e) => tous.forEach((id) => echec(id, e)),
    );
    return () => {
      fini = true;
      clearTimeout(affichage);
      arrets.forEach((arret) => arret());
    };
  }, [signature, jeton]);

  const reessayer = useCallback(() => {
    setLecture(null);
    setJeton((j) => j + 1);
  }, []);
  const actuelle = lecture?.signature === signature ? lecture : null;
  return { journaux: actuelle?.journaux ?? VIDE, chargement: signature !== "" && !actuelle?.complet, echecs: actuelle?.echecs ?? 0, reessayer };
}
