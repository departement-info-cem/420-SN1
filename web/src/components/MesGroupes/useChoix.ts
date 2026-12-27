import { useEffect } from "react";
import { useHistory, useLocation } from "@docusaurus/router";
import { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import { adresseChoix, resoudreChoix, type Choix, type Memoire, type Rencontre } from "./choix";

/** Par onglet du navigateur : des numéros de groupe et de rencontre, rien de personnel. */
const CLES = { groupe: "sn1-choix-groupe", rencontre: "sn1-choix-rencontre" } as const;

function lire(): Memoire {
  try {
    return { groupe: window.sessionStorage.getItem(CLES.groupe), rencontre: window.sessionStorage.getItem(CLES.rencontre) };
  } catch {
    return {};
  }
}

function retenir(cle: keyof typeof CLES, valeur: string): void {
  try {
    window.sessionStorage.setItem(CLES[cle], valeur);
  } catch {
    /* choix non gardé d'une page à l'autre : sans conséquence */
  }
}

const AUCUNE: readonly number[] = [];

/** Choix de la page, gardé en passant d'une page de « Mes groupes » à l'autre. `rencontres` absent : page sans rencontre. */
export function useChoix(
  page: string,
  groupes: readonly string[],
  rencontres?: readonly number[],
  parDefaut?: string,
): Choix & { choisirGroupe: (g: string) => void; choisirRencontre: (r: Rencontre) => void } {
  const { search } = useLocation();
  const history = useHistory();
  const { withBaseUrl } = useBaseUrlUtils();
  const choix = resoudreChoix(search, lire(), groupes, rencontres ?? AUCUNE, parDefaut);
  const groupe = choix.groupeChoisi ? choix.groupe : undefined;
  const rencontre = rencontres && choix.rencontreChoisie ? choix.rencontre : undefined;
  const adresse = withBaseUrl(adresseChoix(page, groupe, rencontre));

  useEffect(() => {
    if (groupe !== undefined) retenir("groupe", groupe);
    if (rencontre !== undefined) retenir("rencontre", String(rencontre));
    // Choix venu de la mémoire : écrit dans l'adresse, pour que « Précédent » et un signet y ramènent.
    if (search.slice(1) !== (adresse.split("?")[1] ?? "")) history.replace(adresse);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adresse, search]);

  return {
    ...choix,
    choisirGroupe: (g) => history.push(withBaseUrl(adresseChoix(page, g, rencontre))),
    choisirRencontre: (r) => history.push(withBaseUrl(adresseChoix(page, groupe, r))),
  };
}
