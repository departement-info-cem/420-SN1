import { THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import { useAideMemoire } from "../AideMemoire/AideMemoireContext";

/** Blocs épinglés pas encore classés dans l'aide-mémoire (0 tant qu'il n'est pas lu). */
export function useAClasser(): number {
  const { pret, aideMemoire } = useAideMemoire();
  return pret ? (aideMemoire.sections.find((s) => s.id === THEME_A_CLASSER)?.elements.length ?? 0) : 0;
}
