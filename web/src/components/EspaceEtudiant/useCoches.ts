import { useCallback, useEffect, useState } from "react";

const cleCoches = (uid: string): string => `sn1-devoirs-coches-${uid}`;

function lire(uid: string | null | undefined): ReadonlySet<string> {
  if (!uid) return new Set();
  try {
    const lus: unknown = JSON.parse(window.localStorage.getItem(cleCoches(uid)) ?? "[]");
    return new Set(Array.isArray(lus) ? lus.filter((c): c is string => typeof c === "string") : []);
  } catch {
    return new Set();
  }
}

/** Devoirs cochés « C'est fait » par l'étudiant·e : dans ce navigateur seulement, par compte. Rien n'est écrit dans Firestore. */
export function useCoches(uid: string | null | undefined): { coches: ReadonlySet<string>; basculer: (cle: string) => void } {
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => setCoches(lire(uid)), [uid]);
  const basculer = useCallback(
    (cle: string) => {
      const suivant = new Set(coches);
      if (!suivant.delete(cle)) suivant.add(cle);
      setCoches(suivant);
      if (!uid) return;
      try {
        window.localStorage.setItem(cleCoches(uid), JSON.stringify([...suivant]));
      } catch {
        /* localStorage plein ou indisponible : la case reste cochée jusqu'au prochain chargement */
      }
    },
    [coches, uid],
  );
  return { coches, basculer };
}
