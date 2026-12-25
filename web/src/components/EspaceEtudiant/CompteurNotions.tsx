import React, { type JSX } from "react";
import Compteur from "./Compteur";
import { useMesNotionsSession } from "./useMesNotionsSession";

/** Nombre de notions à revoir. Chargé à la demande par le menu du compte (données des notions absentes des autres pages). */
export default function CompteurNotions(): JSX.Element | null {
  const { notions } = useMesNotionsSession();
  return <Compteur n={notions?.aRevoir.length ?? 0} texte="à revoir" />;
}
