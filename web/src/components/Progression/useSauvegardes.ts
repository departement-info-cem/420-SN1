import { useCallback, useEffect, useState } from "react";
import type { TypeProgression } from "../Compte/services";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { lireSauvegarde } from "./memoire";

export type Sauvegardes = ReadonlyMap<string, string | null>;
const VIDE: Sauvegardes = new Map();

/**
 * Lit une fois plusieurs sauvegardes de la personne connectée (pas de temps réel). `cles` : « type/id ». Un échec
 * n'empêche pas d'obtenir les autres : la clé est alors absente de `lues`.
 */
export function useSauvegardes(uid: string | undefined, cles: readonly string[], actif: boolean): { lues: Sauvegardes; chargement: boolean; echecs: number; reessayer: () => void } {
  const signature = actif && uid ? cles.join(",") : "";
  const demande = `${uid}|${signature}`;
  const [resultat, setResultat] = useState<{ demande: string; lues: Sauvegardes; echecs: number } | null>(null);
  const [jeton, setJeton] = useState(0);

  useEffect(() => {
    if (!uid || !signature) return undefined;
    let annule = false;
    void Promise.allSettled(
      signature.split(",").map(async (cle): Promise<[string, string | null]> => {
        const [type, id] = cle.split("/");
        return [cle, await lireSauvegarde(uid, type as TypeProgression, id)];
      }),
    ).then((lectures) => {
      const rates = lectures.flatMap((l) => (l.status === "rejected" ? [l.reason as unknown] : []));
      if (rates.length) signalerErreur("espace.progression", rates[0], { annonce: false });
      if (annule) return;
      setResultat({ demande, lues: new Map(lectures.flatMap((l) => (l.status === "fulfilled" ? [l.value] : []))), echecs: rates.length });
    });
    return () => {
      annule = true;
    };
  }, [uid, signature, demande, jeton]);

  const reessayer = useCallback(() => setJeton((j) => j + 1), []);
  const a = resultat?.demande === demande ? resultat : null;
  return { lues: a?.lues ?? VIDE, chargement: !!signature && !a, echecs: a?.echecs ?? 0, reessayer };
}
