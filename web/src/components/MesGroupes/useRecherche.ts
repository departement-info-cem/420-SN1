import { useEffect, useState } from "react";
import { useCleDeverrouillee } from "../Identites/magasin";

/** Texte cherché. Les noms et les matricules sont chiffrés : sans la clé, aucune recherche, et le texte est effacé si elle est retirée. */
export function useRecherche(): [string, (v: string) => void] {
  const cle = useCleDeverrouillee();
  const [recherche, setRecherche] = useState("");
  useEffect(() => {
    if (!cle) setRecherche("");
  }, [cle]);
  return [cle ? recherche : "", setRecherche];
}
