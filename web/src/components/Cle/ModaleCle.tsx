/**
 * Création (ou remplacement) de la clé de l'enseignant·e, en fenêtre modale et en trois étapes : comprendre, ranger,
 * vérifier. Le couple est généré dans le navigateur; la clé publique n'est publiée qu'après que la clé privée a été
 * recollée depuis le gestionnaire de mots de passe.
 */
import React, { useEffect, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import { useCompte } from "../Compte/CompteContext";
import { chargerServices } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { empreinteClePrivee, genererCouple, importerClePrivee, type CoupleCles } from "../Evaluations/chiffrement";
import { ouvrirAvecCle } from "../Identites/deverrouillage";
import { cleCourante, verrouiller } from "../Identites/magasin";
import { publierNouvelleCle } from "./clePubliee";
import Fenetre from "./Fenetre";
import styles from "./Cle.module.css";

const ETAPES = ["Créer", "Ranger", "Vérifier"];

function Point({ icone, titre, children }: { icone: string; titre: string; children: ReactNode }): JSX.Element {
  return (
    <div className={styles.point}>
      <span aria-hidden="true">{icone}</span>
      <div>
        <strong>{titre}</strong>
        <p>{children}</p>
      </div>
    </div>
  );
}

export default function ModaleCle({ regeneration = false, fermer }: { regeneration?: boolean; fermer: () => void }): JSX.Element {
  const { identifiant, groupes } = useCompte();
  const [etape, setEtape] = useState(1);
  const [couple, setCouple] = useState<CoupleCles | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [copiee, setCopiee] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [verif, setVerif] = useState<"ok" | "autre" | "illisible" | null>(null);
  const [enCours, setEnCours] = useState(false);
  // Une seule ligne : un champ « mot de passe » ne garde pas les retours à la ligne.
  const cleUneLigne = couple?.pemPrive.replace(/\r?\n/g, "") ?? "";

  useEffect(() => {
    genererCouple()
      .then(setCouple)
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, []);

  const verifier = async (texte: string) => {
    setSaisie(texte);
    setVerif(null);
    if (!texte.trim() || !couple) return;
    try {
      const empreinte = await empreinteClePrivee(await importerClePrivee(texte));
      setVerif(empreinte === couple.empreinte ? "ok" : "autre");
    } catch {
      setVerif("illisible");
    }
  };

  const telecharger = () => {
    if (!couple) return;
    const url = URL.createObjectURL(new Blob([couple.pemPrive], { type: "application/x-pem-file" }));
    Object.assign(document.createElement("a"), { href: url, download: "cle-420-sn1.pem" }).click();
    URL.revokeObjectURL(url);
  };

  const activer = async () => {
    if (!couple || !identifiant || verif !== "ok") return;
    setEnCours(true);
    setErreur(null);
    try {
      const ancienne = cleCourante();
      await publierNouvelleCle(identifiant, couple);
      try {
        if (!regeneration) await ouvrirAvecCle(saisie, identifiant, groupes ?? []);
        else if (ancienne) {
          // L'ancienne clé est encore en mémoire : les noms passent tout de suite à la nouvelle.
          await (await chargerServices()).partagerIdentites(identifiant, groupes ?? [], ancienne.cle);
          verrouiller();
        }
      } catch (e) {
        // La clé est bien publiée : le bouton de la barre d'onglets permet de reprendre.
        signalerErreur("cle.activation", e, { annonce: false });
      }
      fermer();
    } catch (e) {
      setErreur(signalerErreur("cle.publication", e, { annonce: false }));
      setEnCours(false);
    }
  };

  return (
    <Fenetre titreId="cle-titre" vue={etape} bloquee={enCours} fermer={fermer}>
        <ol className={styles.etapes} aria-label="Étapes">
          {ETAPES.map((nom, i) => (
            <li key={nom} className={clsx(i + 1 <= etape && styles.etapeFaite, i + 1 === etape && styles.etapeIci)} aria-current={i + 1 === etape ? "step" : undefined}>
              {i + 1 < etape ? "✓" : `${i + 1}.`} {nom}
            </li>
          ))}
        </ol>

        {etape === 1 && (
          <>
            <h2 id="cle-titre">{regeneration ? "Remplacer ta clé" : "Protège les renseignements de tes étudiants"}</h2>
            <p>
              Les noms, les matricules, les comptes GitHub et les réponses aux évaluations sont chiffrés : dans la base, ils sont illisibles. Ta clé
              personnelle est ce qui permet de les lire. {regeneration ? "La nouvelle remplacera l'ancienne." : "Tu la crées une seule fois."}
            </p>
            {regeneration && (
              <p className={styles.attention}>
                Garde ton ancienne clé : elle seule lit les évaluations déjà remises, et elle permet de reprendre les noms.
              </p>
            )}
            <div className={styles.carte}>
              <Point icone="🔑" titre="Toi seul détiens ta clé.">
                Le site ne la conserve pas. Il faudra la coller à chaque nouvelle page où tu veux voir des informations sensibles. Ni le site ni un
                administrateur ne peuvent te la redonner.
              </Point>
              <Point icone="🗄️" titre="Il te faut un gestionnaire de mots de passe.">
                Bitwarden, par exemple. Ouvre-le avant de commencer : la clé est affichée une seule fois, et tu devras l'y enregistrer tout de suite.
              </Point>
            </div>
            <div className={clsx(styles.carte, styles.carteRisque)}>
              <strong>⚠️ Si tu perds ta clé</strong>
              <Point icone="👥" titre="Noms, matricules et comptes GitHub">
                Tu ne les vois plus. Après avoir créé une nouvelle clé, un collègue du même groupe peut te les redonner. Si tu es seul dans un groupe,
                ils sont perdus : il faut supprimer les étudiants puis les ajouter de nouveau, ce qui efface leur progression.
              </Point>
              <Point icone="📝" titre="Réponses aux évaluations">
                Les copies déjà remises deviennent illisibles pour toujours. Aucun collègue ne peut les récupérer, donc tu ne pourrais plus les
                corriger.
              </Point>
              <Point icone="✅" titre="Ce qui n'est pas touché">
                La progression des exercices, les rétroactions et les groupes restent là, car ils ne sont pas chiffrés avec ta clé.
              </Point>
            </div>
            <div className={styles.pied}>
              <button type="button" className="button button--secondary" onClick={fermer}>
                Plus tard
              </button>
              <button type="button" className="button button--primary" disabled={!couple} onClick={() => setEtape(2)}>
                Créer ma clé
              </button>
            </div>
          </>
        )}

        {etape === 2 && couple && (
          <>
            <h2 id="cle-titre">Range ta clé dans ton gestionnaire de mots de passe</h2>
            <p>Elle ne sera plus jamais affichée. Crée un élément « Identifiant » et colle ta clé dans son champ « Mot de passe ».</p>
            <div className={styles.carte}>
              <div className={styles.champBouton}>
                <label className={styles.champ}>
                  Mot de passe (ta clé privée, sur une ligne)
                  <input type="password" readOnly value={cleUneLigne} autoComplete="off" />
                </label>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() =>
                    void navigator.clipboard.writeText(cleUneLigne).then(
                      () => setCopiee(true),
                      () => setErreur("La copie a échoué : télécharge le fichier à la place."),
                    )
                  }
                >
                  Copier
                </button>
              </div>
              <small>
                Empreinte : <code>{couple.empreinte}</code> (à noter dans l'élément pour la reconnaître)
              </small>
            </div>
            {copiee && (
              <p className={styles.succes} role="status">
                ✓ Copiée. Vide le presse-papiers après l'avoir collée.
              </p>
            )}
            <button type="button" className={clsx("button button--link", styles.lien)} onClick={telecharger}>
              Je préfère télécharger un fichier .pem (à effacer ensuite)
            </button>
            <div className={styles.pied}>
              <button type="button" className="button button--secondary" onClick={() => setEtape(1)}>
                Retour
              </button>
              <button type="button" className="button button--primary" onClick={() => setEtape(3)}>
                C'est rangé, vérifier
              </button>
            </div>
          </>
        )}

        {etape === 3 && couple && (
          <form
            className={styles.formulaire}
            onSubmit={(e) => {
              e.preventDefault();
              void activer();
            }}
          >
            <h2 id="cle-titre">Vérifie ta sauvegarde</h2>
            <p>
              Colle la clé <strong>à partir de ton gestionnaire</strong>, pas du presse-papiers d'avant. Elle ne sera activée que si elle correspond.
            </p>
            <div className={clsx(styles.carte, verif === "ok" && styles.carteBonne)}>
              <label className={styles.champ}>
                Ta clé privée
                <input type="password" autoComplete="off" value={saisie} onChange={(e) => void verifier(e.target.value)} />
              </label>
              <span role="status">
                {verif === "ok" && <strong className={styles.bon}>✓ Elle correspond ({couple.empreinte})</strong>}
                {verif === "autre" && <strong className={styles.mauvais}>✕ C'est une autre clé que celle que tu viens de créer.</strong>}
                {verif === "illisible" && <strong className={styles.mauvais}>✕ Clé incomplète : copie-la en entier.</strong>}
              </span>
            </div>
            <p className={styles.discret}>Rien n'est publié avant cette étape : si tu fermes la fenêtre, tu recommences sans conséquence.</p>
            <div className={styles.pied}>
              <button type="button" className="button button--secondary" onClick={() => setEtape(2)} disabled={enCours}>
                Retour
              </button>
              <button type="submit" className="button button--primary" disabled={verif !== "ok" || enCours}>
                {enCours ? "Activation…" : regeneration ? "Remplacer ma clé" : "Activer ma clé"}
              </button>
            </div>
          </form>
        )}
        {erreur && (
          <p className={styles.mauvais} role="alert">
            {erreur}
          </p>
        )}
    </Fenetre>
  );
}
