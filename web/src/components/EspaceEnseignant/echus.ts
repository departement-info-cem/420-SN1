import { useSyncExternalStore } from "react";

/**
 * Groupes à supprimer (loi 25), comptés par la page Administration à son ouverture. Le menu latéral montre ce nombre sans
 * rien lire lui-même : il reste à 0 tant qu'aucune page d'administration n'a été ouverte.
 */
let nombre = 0;
const abonnes = new Set<() => void>();

export function definirEchus(n: number): void {
  if (n === nombre) return;
  nombre = n;
  abonnes.forEach((r) => r());
}

const abonner = (r: () => void) => {
  abonnes.add(r);
  return () => void abonnes.delete(r);
};

export const useEchus = (): number => useSyncExternalStore(abonner, () => nombre, () => 0);
