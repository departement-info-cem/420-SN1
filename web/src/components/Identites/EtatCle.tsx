import React, { useEffect, useState, type JSX } from "react";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import type { AccesGroupe } from "../Compte/services";
import { useClePubliee } from "../Cle/clePubliee";
import ModaleCle from "../Cle/ModaleCle";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { brancherHote, type DemandeCle } from "./demandeCle";
import { useCleDeverrouillee, verrouiller } from "./magasin";
import ModaleAcces from "./ModaleAcces";
import ModaleSaisie from "./ModaleSaisie";
import styles from "./Identites.module.css";

/** Une seule vérification par clé et par chargement de page : les onglets sont remontés à chaque navigation. */
let accesLus: { pour: string; liste: Promise<AccesGroupe[]> } | null = null;
function lireAcces(moi: string, empreinte: string, groupes: string): Promise<AccesGroupe[]> {
  const pour = `${moi}|${empreinte}|${groupes}`;
  if (accesLus?.pour !== pour) {
    const liste = chargerServices().then((s) => s.accesAuxNoms(moi, empreinte, groupes ? groupes.split(",") : []));
    accesLus = { pour, liste };
    liste.catch(() => (accesLus = null));
  }
  return accesLus!.liste;
}

/**
 * Bouton de la clé, dans la barre d'onglets des enseignant·es : créer, afficher ou masquer les données chiffrées. Tout
 * le reste se passe dans une fenêtre modale. La clé reste en mémoire (jamais enregistrée) : nouvel onglet ou
 * rechargement, il faut la coller de nouveau.
 */
export default function EtatCle(): JSX.Element | null {
  const { identifiant, groupes, role } = useCompte();
  const moi = role === "enseignant" ? identifiant : null;
  const publiee = useClePubliee(moi);
  const cle = useCleDeverrouillee();
  const [modale, setModale] = useState<"creation" | "saisie" | "acces" | null>(null);
  const [demande, setDemande] = useState<DemandeCle | null>(null);
  const [acces, setAcces] = useState<AccesGroupe[]>([]);
  const listeGroupes = (groupes ?? []).join(",");
  const actuelle = !!cle && cle.empreinte === publiee?.empreinte;

  // Avec la bonne clé : reste-t-il des fiches chiffrées avant sa création ?
  useEffect(() => {
    if (!moi || !actuelle || !cle) return setAcces([]);
    let actif = true;
    void lireAcces(moi, cle.empreinte, listeGroupes)
      .then((a) => actif && setAcces(a.filter((g) => g.illisibles > 0)))
      .catch((e) => signalerErreur("identites.acces", e, { annonce: false }));
    return () => {
      actif = false;
    };
  }, [moi, actuelle, cle, listeGroupes]);

  // Une action de la page a besoin de la clé (demanderCle).
  const sansCle = publiee === null;
  useEffect(() => {
    if (!moi) return;
    return brancherHote((d) => {
      setDemande(d);
      setModale(sansCle ? "creation" : "saisie");
    });
  }, [moi, sansCle]);

  if (!moi) return null;
  const fermer = () => {
    setModale(null);
    setDemande(null);
  };
  const reussir = () => {
    fermer();
    // Après le rendu : l'action voit les noms déchiffrés et la fenêtre a rendu le focus.
    if (demande?.suite) window.setTimeout(demande.suite, 0);
  };

  return (
    <span className={styles.etat}>
      {acces.length > 0 && (
        <button type="button" className={`${styles.bouton} ${styles.attente}`} onClick={() => setModale("acces")} title={`Noms pas encore accessibles : ${acces.map((a) => a.groupe).join(", ")}`}>
          ⏳ Noms manquants
        </button>
      )}
      {cle ? (
        <button type="button" className={`${styles.bouton} ${styles.ouvert}`} onClick={verrouiller} title={`Affichées jusqu'au rechargement de la page (empreinte ${cle.empreinte})`}>
          🔓 {actuelle || !publiee ? (acces.length > 0 ? "" : "Infos affichées · ") : "Ancienne clé · "}
          <strong>Masquer</strong>
        </button>
      ) : publiee === null ? (
        <button type="button" className={`${styles.bouton} ${styles.ferme}`} onClick={() => setModale("creation")}>
          🔑 <strong>Créer ma clé</strong>
        </button>
      ) : (
        <button type="button" className={`${styles.bouton} ${styles.ferme}`} onClick={() => setModale("saisie")}>
          🔒 Infos masquées · <strong>Afficher</strong>
        </button>
      )}
      {modale === "creation" && <ModaleCle fermer={fermer} />}
      {modale === "saisie" && <ModaleSaisie identifiant={moi} groupes={groupes ?? []} raison={demande?.raison} reussir={reussir} fermer={fermer} />}
      {modale === "acces" && <ModaleAcces acces={acces} fermer={fermer} />}
    </span>
  );
}
