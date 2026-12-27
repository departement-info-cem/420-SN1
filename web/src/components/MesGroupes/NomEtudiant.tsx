import React, { Fragment, type JSX, type ReactNode } from "react";
import ex from "../Exercices/Exercices.module.css";
import { estChiffre, estCompteTest, libelleSuivi, type EtudiantSuivi } from "../Exercices/groupe";
import Chiffre from "../Identites/Chiffre";
import { useCleDeverrouillee } from "../Identites/magasin";
import { CHIFFRE } from "../Identites/numeros";

/** Badge jaune « Test » d'un compte de test (faux étudiant). */
export function BadgeTest({ e }: { e: EtudiantSuivi }): JSX.Element | null {
  return estCompteTest(e) ? <span className={ex.badgeTest}>Test</span> : null;
}

/** Vrai : la clé donnerait le nom. Faux aussi avec la clé, si aucun nom n'a été saisi (rien à déchiffrer). */
function useVerrouille(): (e: EtudiantSuivi) => boolean {
  const cle = useCleDeverrouillee();
  return (e) => estChiffre(e) && (!cle || !!e.identite);
}

/** Même chose en texte seulement, pour une liste déroulante : « 🔒 chiffré · Étudiant·e 7 », « 🔒 chiffré · Test ». */
export function useNomTexte(): (e: EtudiantSuivi) => string {
  const verrouille = useVerrouille();
  return (e) => (verrouille(e) ? `${CHIFFRE} · ${libelleSuivi(e)}` : estChiffre(e) ? `${libelleSuivi(e)} · nom à compléter` : libelleSuivi(e));
}

/** Nom dans une phrase ou un titre : sans la clé, « 🔒 chiffré · Étudiant·e 7 », ou « 🔒 chiffré » et le badge « Test ». `bouton` faux : à l'intérieur d'un autre bouton. */
export function NomOuChiffre({ e, bouton = true }: { e: EtudiantSuivi; bouton?: boolean }): JSX.Element {
  const verrouille = useVerrouille()(e);
  return (
    <>
      {verrouille && (bouton ? <Chiffre /> : CHIFFRE)}
      {verrouille && !estCompteTest(e) && " · "}
      {!estChiffre(e) || !estCompteTest(e) ? libelleSuivi(e) : !verrouille && "Nom à compléter"}
      <BadgeTest e={e} />
    </>
  );
}

/** Première colonne des tableaux : nom, ou « 🔒 chiffré » et « Étudiant·e 7 » sans la clé; dessous, les détails de la page. */
export default function NomEtudiant({ e, details = [] }: { e: EtudiantSuivi; details?: ReactNode[] }): JSX.Element {
  const verrouille = useVerrouille()(e);
  const test = estCompteTest(e);
  // Un compte de test n'a pas de numéro : le badge suffit.
  const ligne = [!test && (verrouille ? libelleSuivi(e) : estChiffre(e) && "nom à compléter"), ...details].filter(Boolean);
  return (
    <>
      <span className={ex.nomEtudiant}>
        {verrouille ? <Chiffre /> : test && estChiffre(e) ? "Nom à compléter" : libelleSuivi(e)}
        <BadgeTest e={e} />
      </span>
      {ligne.length > 0 && (
        <span className={ex.depotEtudiant}>
          {ligne.map((d, i) => (
            <Fragment key={i}>
              {i > 0 && " · "}
              {d}
            </Fragment>
          ))}
        </span>
      )}
    </>
  );
}
