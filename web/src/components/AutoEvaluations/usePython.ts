import { useEffect, useRef, useState } from "react";
import { executerDirect } from "../ExecutionPasAPas/moteur";
import type { Sortie, Sorties } from "./brouillon";

/** Pause dans la frappe avant d'exécuter (comme la solution d'une trace dans l'éditeur d'évaluations). */
const PAUSE = 800;

/**
 * Exécute un à un les programmes à vérifier. `prochain` : le prochain programme selon les sorties déjà connues.
 * `panne` : Python n'a pas pu être chargé (hors ligne…); rien n'est exécuté jusqu'à `reessayer`.
 */
export function usePython(prochain: (sorties: Sorties) => string | null): { sorties: Sorties; panne: string | null; reessayer: () => void } {
  const [sorties, setSorties] = useState<Sorties>(new Map());
  const [panne, setPanne] = useState<string | null>(null);
  const enCours = useRef(false);
  const dernierFini = useRef(0);
  const programme = panne ? null : prochain(sorties);

  useEffect(() => {
    if (programme === null || enCours.current) return undefined;
    // Suite d'une série (ex. les dix questions d'une version) : pas de pause entre deux programmes.
    const pause = Date.now() - dernierFini.current < 100 ? 0 : PAUSE;
    const minuterie = window.setTimeout(() => {
      enCours.current = true;
      const finir = (s: Sortie | null, message = "") => {
        enCours.current = false;
        dernierFini.current = Date.now();
        if (s) setSorties((m) => new Map(m).set(programme, s));
        else setPanne(message);
      };
      executerDirect({ code: programme }).then(
        (r) => {
          if (r.erreur) finir({ ok: false, texte: `${r.erreur.type} : ${r.erreur.message}` });
          else if (r.entreeManquante) finir({ ok: false, texte: "Le code demande une saisie avec input() : sa sortie dépend de la réponse." });
          else if (r.importsAjoutes.length) finir({ ok: false, texte: `Il manque « ${r.importsAjoutes.join(" », « ")} » dans le code.` });
          else if (r.tronquee) finir({ ok: false, texte: "Le code affiche trop de texte." });
          else finir({ ok: true, texte: r.sortie });
        },
        (e) => {
          const message = e instanceof Error ? e.message : String(e);
          // Boucle infinie : c'est le programme qui est en cause, pas Python.
          if (message.startsWith("Le programme prend trop")) finir({ ok: false, texte: message });
          else finir(null, message);
        },
      );
    }, pause);
    return () => window.clearTimeout(minuterie);
  }, [programme, sorties]);

  return { sorties, panne, reessayer: () => setPanne(null) };
}
