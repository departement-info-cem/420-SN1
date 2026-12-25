/**
 * Clé PUBLIQUE de l'enseignant·e connecté·e (evalCles/{courriel}), partagée par le bouton de la clé, la page « Ma clé » et les
 * évaluations : une clé créée à un endroit est aussitôt connue des autres.
 * undefined : pas encore lue; null : aucune clé.
 */
import { useEffect, useSyncExternalStore } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { chargerEvaluations } from "../Evaluations/local";
import { signalerErreur } from "../Erreurs/signalerErreur";
import type { CoupleCles } from "../Evaluations/chiffrement";
import type { ClePublique } from "../Evaluations/services";

let pour = "";
let valeur: ClePublique | null | undefined;
const abonnes = new Set<() => void>();

function retenir(identifiant: string, v: ClePublique | null | undefined): void {
  pour = identifiant;
  valeur = v;
  abonnes.forEach((f) => f());
}

export async function publierNouvelleCle(identifiant: string, couple: CoupleCles): Promise<void> {
  await (await chargerEvaluations()).publierCle(identifiant, couple.jwkPublique, couple.empreinte);
  // La liste des clés des groupes, gardée en mémoire, ne contient pas encore la nouvelle.
  (await chargerServices()).oublierDestinataires();
  retenir(identifiant, { jwk: couple.jwkPublique, empreinte: couple.empreinte, creeLe: Date.now() });
}

const abonner = (f: () => void) => {
  abonnes.add(f);
  return () => void abonnes.delete(f);
};

export function useClePubliee(identifiant: string | null | undefined): ClePublique | null | undefined {
  const v = useSyncExternalStore(abonner, () => (pour === identifiant ? valeur : undefined), () => undefined);
  useEffect(() => {
    if (!identifiant || (pour === identifiant && valeur !== undefined)) return;
    void chargerEvaluations()
      .then((s) => s.lireCle(identifiant))
      .then((c) => retenir(identifiant, c))
      .catch((e) => signalerErreur("cle.lecture", e, { annonce: false }));
  }, [identifiant]);
  return v;
}
