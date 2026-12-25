import { chargerServices } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { empreinteClePrivee, importerClePrivee } from "../Evaluations/chiffrement";
import { chargerEvaluations } from "../Evaluations/local";
import { deverrouiller, type CleDeverrouillee } from "./magasin";

/** La clé collée est valide, mais ce n'est pas la clé actuelle de l'enseignant·e. */
export class CleDifferente extends Error {
  constructor(
    readonly collee: string,
    readonly attendue: string,
  ) {
    super("Ce n'est pas ta clé actuelle.");
  }
}

/**
 * Déverrouille la page avec la clé privée collée (identités et, à l'écran « Résultats », soumissions), puis redonne leur
 * copie aux enseignant·es des mêmes groupes (partagerIdentites).
 * « ancienne » : l'enseignant·e confirme une ancienne clé; on attend alors la reprise des fiches par la clé actuelle.
 */
export async function ouvrirAvecCle(
  pem: string,
  identifiant: string,
  groupes: string[],
  ancienne = false,
): Promise<CleDeverrouillee & { reprises: number }> {
  const collee = await empreinteClePrivee(await importerClePrivee(pem));
  const publiee = await (await chargerEvaluations()).lireCle(identifiant);
  if (publiee && publiee.empreinte !== collee && !ancienne) throw new CleDifferente(collee, publiee.empreinte);
  const cle = await deverrouiller(pem, identifiant);
  const partage = chargerServices()
    .then((s) => s.partagerIdentites(identifiant, groupes, cle.cle))
    .catch((erreur) => {
      signalerErreur("identites.partage", erreur, { annonce: false });
      return 0;
    });
  return { ...cle, reprises: ancienne ? await partage : 0 };
}
