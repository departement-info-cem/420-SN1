import { useEffect, useRef, useState } from "react";
import { executerDirect } from "../ExecutionPasAPas/moteur";
import type { Sortie } from "./brouillon";

/** Pause dans la frappe avant d'exécuter (comme la solution d'une trace dans l'éditeur d'évaluations). */
const PAUSE = 800;

/** Ce que la console affiche. */
async function sortieDe(code: string): Promise<Sortie> {
  const r = await executerDirect({ code });
  const echec = (texte: string): Sortie => ({ ok: false, texte });
  if (r.erreur) return echec(`${r.erreur.type} : ${r.erreur.message}`);
  if (r.entreeManquante) return echec("Le code demande une saisie avec input() : sa sortie dépend de la réponse.");
  if (r.importsAjoutes.length) return echec(`Il manque « ${r.importsAjoutes.join(" », « ")} » dans le code.`);
  if (r.tronquee) return echec("Le code affiche trop de texte.");
  return { ok: true, texte: r.sortie };
}

/**
 * Exécute un à un les programmes à vérifier. `prochain` : le prochain programme selon les résultats déjà connus;
 * `executer` (stable) : une erreur du programme est un résultat, une promesse rejetée est une panne de Python.
 * `panne` : Python n'a pas pu être chargé (hors ligne…); rien n'est exécuté jusqu'à `reessayer`.
 */
export function usePython<S extends Sortie = Sortie>(
  prochain: (sorties: ReadonlyMap<string, S>) => string | null,
  executer: (programme: string) => Promise<S> = sortieDe as (programme: string) => Promise<S>,
): { sorties: ReadonlyMap<string, S>; panne: string | null; reessayer: () => void } {
  const [sorties, setSorties] = useState<ReadonlyMap<string, S>>(new Map());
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
      const finir = (s: S | null, message = "") => {
        enCours.current = false;
        dernierFini.current = Date.now();
        if (s) setSorties((m) => new Map(m).set(programme, s));
        else setPanne(message);
      };
      executer(programme).then(finir, (e) => {
        const message = e instanceof Error ? e.message : String(e);
        // Boucle infinie : c'est le programme qui est en cause, pas Python.
        if (message.startsWith("Le programme prend trop")) finir({ ok: false, texte: message } as S);
        else finir(null, message);
      });
    }, pause);
    return () => window.clearTimeout(minuterie);
  }, [programme, sorties, executer]);

  return { sorties, panne, reessayer: () => setPanne(null) };
}
