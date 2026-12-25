import React, { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useHistory, useLocation } from "@docusaurus/router";
import { chargerServices, useCompte } from "./CompteContext";
import Avatar from "./Avatar";
import { preparerAvatar } from "./image";
import { SURNOM_MAX, validerSurnom, type Profil } from "./config";
import styles from "./styles.module.css";

/**
 * Carte de profil de la personne connectée : avatar (image téléversée ou générée) et surnom modifiables. Facultative pour
 * les enseignant·es (le formulaire ne s'ouvre pas tout seul) : seulement pour personnaliser leur espace et le menu du site.
 * `accueil` : sous-titre de l'en-tête. L'adresse ?profil=modifier (menu du compte) ouvre le formulaire.
 */
export default function CarteProfil({ accueil }: { accueil: string }): JSX.Element {
  const { uid, identifiant, role, profil, majProfil } = useCompte();
  const enseignant = role === "enseignant";
  const [edition, setEdition] = useState(!profil && !enseignant);
  const [surnom, setSurnom] = useState(profil?.surnom ?? "");
  const [avatar, setAvatar] = useState<string | null>(profil?.avatar ?? null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const viserChamp = useRef(false);
  const history = useHistory();
  const { search, pathname } = useLocation();
  const demande = new URLSearchParams(search).get("profil") === "modifier";

  function ouvrirEdition() {
    setSurnom(profil?.surnom ?? "");
    setAvatar(profil?.avatar ?? null);
    setErreur(null);
    setSucces(null);
    setEdition(true);
  }

  useEffect(() => {
    if (!demande) return;
    if (!edition) ouvrirEdition();
    viserChamp.current = true;
    history.replace(pathname); // un rechargement ne rouvre pas le formulaire
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demande]);
  // Après chaque affichage : le champ n'existe qu'une fois le formulaire ouvert.
  useEffect(() => {
    if (!viserChamp.current || !champ.current) return;
    viserChamp.current = false;
    champ.current.focus();
  });

  async function choisirImage(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErreur(null);
    try {
      setAvatar(await preparerAvatar(f));
      if (!edition) ouvrirEdition();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    const probleme = validerSurnom(surnom);
    if (probleme) {
      setErreur(probleme);
      return;
    }
    setOccupe(true);
    setErreur(null);
    const services = await chargerServices();
    const nouveau: Profil = { identifiant: identifiant!, surnom: surnom.trim(), avatar };
    try {
      await services.enregistrerProfil(uid!, nouveau);
      majProfil(nouveau);
      setEdition(false);
      setSucces("Profil enregistré.");
    } catch (err) {
      setErreur(services.messageErreur(err));
    } finally {
      setOccupe(false);
    }
  }

  const nomAffiche = (edition ? surnom.trim() : profil?.surnom) || (enseignant ? "Enseignant·e" : "Étudiant·e");
  const imageAffichee = edition ? avatar : profil?.avatar;

  return (
    <div className={styles.accueil}>
      <div className={styles.entete}>
        <button
          type="button"
          className={styles.boutonAvatar}
          onClick={() => fichier.current?.click()}
          aria-label="Changer mon image de profil"
          title="Changer mon image"
        >
          <Avatar graine={uid!} nom={nomAffiche} image={imageAffichee} taille={60} />
          <span className={styles.pastilleCamera} aria-hidden="true">
            📷
          </span>
        </button>
        <input ref={fichier} type="file" accept="image/*" hidden onChange={(e) => void choisirImage(e)} />
        <div className={styles.enteteTexte}>
          <h1>{profil?.surnom ? `Salut ${nomAffiche}` : "Bienvenue"}</h1>
          <div className={styles.sousTexte}>{accueil}</div>
        </div>
        {!edition && (
          <button className="button button--secondary button--sm" onClick={ouvrirEdition}>
            {profil ? "Modifier mon profil" : "Personnaliser mon profil"}
          </button>
        )}
      </div>

      {edition && (
        <form onSubmit={(e) => void enregistrer(e)} noValidate style={{ marginTop: "1.25rem" }}>
          {!profil && !enseignant && (
            <p className={styles.info}>
              Bienvenue ! Choisis un surnom et, si tu veux, une image. Tu peux aussi garder l'avatar généré avec tes
              initiales.
            </p>
          )}
          <label className={styles.etiquette} htmlFor="surnom">
            Surnom
          </label>
          <input
            id="surnom"
            ref={champ}
            className={styles.champ}
            value={surnom}
            maxLength={SURNOM_MAX}
            placeholder="PythonNinja"
            onChange={(e) => {
              setSurnom(e.target.value);
              setErreur(null);
            }}
            aria-invalid={!!erreur}
          />
          <div className={styles.ligneBoutons}>
            <button
              type="button"
              className="button button--secondary button--sm"
              onClick={() => fichier.current?.click()}
            >
              {avatar ? "Changer l'image" : "Téléverser une image"}
            </button>
            {avatar && (
              <button type="button" className="button button--secondary button--sm" onClick={() => setAvatar(null)}>
                Utiliser l'avatar généré
              </button>
            )}
          </div>
          <p className={styles.sousTexte} style={{ marginTop: "0.75rem" }}>
            {enseignant
              ? "Juste pour le plaisir : ton surnom et ton image s'affichent dans ton espace et dans le menu du site. Tes étudiant·es ne les voient pas."
              : "Ton surnom et ton image sont visibles par tes enseignant·es."}{" "}
            L'image est réduite à 256 × 256 px dans ton
            navigateur, et ses métadonnées (position, appareil) sont retirées avant l'envoi.
          </p>
          <div className={styles.ligneBoutons}>
            <button type="submit" className="button button--primary" disabled={occupe}>
              {occupe ? "Enregistrement…" : "Enregistrer"}
            </button>
            {(profil || enseignant) && (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => {
                  setErreur(null);
                  setEdition(false);
                }}
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      )}

      {erreur && (
        <p className={styles.erreur} role="alert">
          {erreur}
        </p>
      )}
      {succes && !edition && (
        <p className={styles.succes} role="status">
          {succes}
        </p>
      )}
    </div>
  );
}
