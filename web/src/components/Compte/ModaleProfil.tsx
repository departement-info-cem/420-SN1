import React, { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type JSX } from "react";
import clsx from "clsx";
import Fenetre from "../Cle/Fenetre";
import { chargerServices, useCompte } from "./CompteContext";
import Avatar from "./Avatar";
import { preparerAvatar } from "./image";
import { SURNOM_MAX, validerSurnom, type Profil } from "./config";
import styles from "./styles.module.css";

/**
 * Fenêtre « Modifier mon profil » : surnom et image, avec un aperçu qui suit la saisie. Le profil est enregistré en clair
 * (contrairement aux noms et aux matricules) : la fenêtre le dit avant l'enregistrement.
 */
export default function ModaleProfil({ fermer, enregistre }: { fermer: () => void; enregistre: () => void }): JSX.Element {
  const { uid, identifiant, role, profil, majProfil } = useCompte();
  const enseignant = role === "enseignant";
  const [surnom, setSurnom] = useState(profil?.surnom ?? "");
  const [avatar, setAvatar] = useState<string | null>(profil?.avatar ?? null);
  const [erreurSurnom, setErreurSurnom] = useState<string | null>(null);
  const [erreurImage, setErreurImage] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const propre = surnom.trim();

  useEffect(() => champ.current?.focus(), []);

  async function choisirImage(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // le même fichier peut être choisi de nouveau
    if (!f) return;
    setErreurImage(null);
    try {
      setAvatar(await preparerAvatar(f));
    } catch (err) {
      setErreurImage((err as Error).message);
    }
  }

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    const probleme = validerSurnom(surnom);
    setErreurSurnom(probleme);
    if (probleme) {
      champ.current?.focus();
      return;
    }
    if (profil && propre === profil.surnom && avatar === profil.avatar) {
      fermer(); // rien à écrire
      return;
    }
    setOccupe(true);
    setErreur(null);
    const nouveau: Profil = { identifiant: identifiant!, surnom: propre, avatar };
    try {
      const services = await chargerServices();
      try {
        await services.enregistrerProfil(uid!, nouveau);
      } catch (err) {
        setErreur(services.messageErreur(err));
        setOccupe(false);
        return;
      }
    } catch {
      setErreur("Impossible d'enregistrer ton profil. Vérifie ta connexion Internet, puis réessaie.");
      setOccupe(false);
      return;
    }
    majProfil(nouveau);
    enregistre();
  }

  return (
    <Fenetre titreId="titre-profil" etroite bloquee={occupe} fermer={fermer}>
      <h2 id="titre-profil">{profil ? "Modifier mon profil" : "Personnaliser mon profil"}</h2>
      <form className={styles.formulaireProfil} onSubmit={(e) => void enregistrer(e)} noValidate>
        <div className={styles.apercuProfil}>
          <Avatar graine={uid!} nom={propre || (enseignant ? "Enseignant·e" : "Étudiant·e")} image={avatar} taille={88} />
          <div>
            <div className={styles.apercuNom}>{propre ? `Salut ${propre}` : "Bienvenue"}</div>
            <div className={styles.actionsImage}>
              <button type="button" className="button button--secondary button--sm" disabled={occupe} onClick={() => fichier.current?.click()}>
                {avatar ? "Changer l'image" : "Ajouter une image"}
              </button>
              {avatar && (
                <button
                  type="button"
                  className="button button--link button--sm"
                  disabled={occupe}
                  onClick={() => {
                    setAvatar(null);
                    setErreurImage(null);
                  }}
                >
                  Retirer
                </button>
              )}
            </div>
            <input ref={fichier} type="file" accept="image/*" hidden onChange={(e) => void choisirImage(e)} />
          </div>
        </div>
        {avatar && <p className={styles.sousTexte}>L'image est réduite, et ses données cachées (lieu, date, appareil) sont retirées avant l'envoi.</p>}
        {erreurImage && (
          <p className={styles.erreurChamp} role="alert">
            {erreurImage}
          </p>
        )}

        <div>
          <div className={styles.ligneEtiquette}>
            <label htmlFor="surnom">Surnom</label>
            <span className={styles.sousTexte} aria-hidden="true">
              {surnom.length} / {SURNOM_MAX}
            </span>
          </div>
          <input
            id="surnom"
            ref={champ}
            className={styles.champ}
            value={surnom}
            maxLength={SURNOM_MAX}
            placeholder="PythonNinja"
            autoComplete="off"
            disabled={occupe}
            onChange={(e) => {
              setSurnom(e.target.value);
              setErreurSurnom(null);
            }}
            aria-invalid={!!erreurSurnom}
            aria-describedby={clsx(erreurSurnom && "surnom-erreur", "profil-avis")}
          />
          {erreurSurnom && (
            <p id="surnom-erreur" className={styles.erreurChamp} role="alert">
              {erreurSurnom}
            </p>
          )}
        </div>

        <div id="profil-avis" className={styles.avisProfil}>
          <strong>Ton surnom et ton image ne sont pas chiffrés.</strong>
          <p>
            N'y mets rien qui permet de t'identifier : ni ton nom complet, ni {enseignant ? "ton courriel" : "ton matricule"}, ni une photo de toi.{" "}
            {enseignant
              ? "Les autres enseignant·es du cours peuvent y avoir accès, mais pas les étudiant·es."
              : "Les enseignant·es du cours peuvent y avoir accès, mais pas les autres étudiant·es."}
          </p>
        </div>

        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
          </p>
        )}
        <div className={styles.piedProfil}>
          <button type="button" className="button button--secondary" disabled={occupe} onClick={fermer}>
            Annuler
          </button>
          <button type="submit" className="button button--primary" disabled={occupe}>
            {occupe ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </form>
    </Fenetre>
  );
}
