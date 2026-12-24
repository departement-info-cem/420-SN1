import { chargerServices } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { deverrouiller, type CleDeverrouillee } from "./magasin";

/**
 * Déverrouille la page avec la clé privée collée (identités et, à l'écran « Résultats », soumissions), puis redonne en
 * arrière-plan leur copie aux collègues des mêmes groupes (partagerIdentites).
 */
export async function ouvrirAvecCle(pem: string, identifiant: string, groupes: string[]): Promise<CleDeverrouillee> {
  const cle = await deverrouiller(pem, identifiant);
  void chargerServices()
    .then((s) => s.partagerIdentites(identifiant, groupes, cle.cle))
    .catch((erreur) => signalerErreur("identites.partage", erreur, { annonce: false }));
  return cle;
}
