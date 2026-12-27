import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { chargerServices } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { CodeNumerote, IconeNotion } from "../Exercices/Comparaison";
import { IconeStatut } from "../Exercices/SuiviGroupe";
import { dateLisible, estRevise, lectureNotions, LIBELLES, statutDe } from "../Exercices/calculs";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import ex from "../Exercices/Exercices.module.css";
import styles from "./Validation.module.css";
import { MAX_REMARQUE, type ActionRemarque, type Brouillon, type EtatValidation, type Item } from "./validation";

const LIBELLE_NOTION = { acquise: "Acquise", "a-revoir": "À revoir", "non-demontree": "Non démontrée", "a-venir": "À venir" } as const;

type Lecture = { etat: "chargement" } | { etat: "erreur"; message: string } | { etat: "absent" } | { etat: "lu"; brouillon: Brouillon };

/** Une remarque : le code, ce que l'IAG a relevé, le texte à modifier et les trois actions (écran 13). */
export default function DetailRemarque({
  item,
  texte,
  setTexte,
  traitee,
  resteApres,
  modifierStatut,
}: {
  item: Item;
  /** Modifié, pas encore enregistré. */
  texte: string | undefined;
  setTexte: (cle: string, texte: string | null) => void;
  /** La remarque a changé d'état (publiée ou non). */
  traitee: (etat: EtatValidation) => void;
  /** Une autre remarque s'ouvrira après celle-ci. */
  resteApres: boolean;
  modifierStatut: () => void;
}): JSX.Element {
  const { cle, uid, etudiant, exo, doc, etat } = item;
  const [lecture, setLecture] = useState<Lecture>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [apercu, setApercu] = useState(false);
  const [occupe, setOccupe] = useState<ActionRemarque | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState("");

  useEffect(() => {
    let annule = false;
    setLecture({ etat: "chargement" });
    chargerServices()
      .then((s) => s.lireBrouillon(uid, exo.id, doc.commitSha))
      .then(
        (brouillon) => !annule && setLecture(brouillon ? { etat: "lu", brouillon } : { etat: "absent" }),
        (e) => {
          const message = signalerErreur("validation.brouillon", e, { annonce: false });
          if (!annule) setLecture({ etat: "erreur", message });
        },
      );
    return () => {
      annule = true;
    };
  }, [uid, exo.id, doc.commitSha, essai]);

  const brouillon = lecture.etat === "lu" ? lecture.brouillon : null;
  const enregistre = brouillon ? (brouillon.remarqueEnseignant ?? brouillon.remarqueIag) : "";
  const valeur = texte ?? enregistre;
  const modifie = valeur !== enregistre;
  const vide = !valeur.trim();
  const statut = statutDe(doc);
  const notions = lectureNotions(exo, doc);
  const date = dateLisible(doc.retroactionLe);
  const changer = (t: string) => {
    setTexte(cle, t === enregistre ? null : t);
    setAnnonce("");
  };

  async function agir(action: ActionRemarque) {
    setOccupe(action);
    setErreur(null);
    setAnnonce("");
    const s = await chargerServices();
    try {
      const remarque = valeur.trim();
      await s.traiterRemarque({ uid, exercice: exo.id, commitSha: doc.commitSha, etatVu: etat, action, ...(action === "ne-pas-publier" ? {} : { remarque }) });
      setTexte(cle, null);
      if (action !== "ne-pas-publier" && brouillon) setLecture({ etat: "lu", brouillon: { ...brouillon, remarqueEnseignant: remarque } });
      if (action === "brouillon") setAnnonce("Brouillon enregistré. L'étudiant·e ne voit pas ce changement.");
      else {
        if (action === "publier" && etat === "validee") setAnnonce("Changements publiés.");
        traitee(action === "publier" ? "validee" : "non-publiee");
      }
    } catch (e) {
      // Le texte modifié reste dans le champ.
      setErreur(s.messageFonction(e));
    } finally {
      setOccupe(null);
    }
  }

  return (
    <article aria-labelledby="titre-remarque">
      <header className={styles.entete}>
        <div>
          <h2 id="titre-remarque">
            <NomOuChiffre e={etudiant} /> · {exo.titre}
          </h2>
          <p className={ex.note}>
            {exo.id} · groupe {etudiant.groupe} · rencontre {exo.rencontre}
            {date && ` · corrigé le ${date}`}
          </p>
        </div>
        <div className={styles.statut}>
          <span className={styles.statutNom}>
            <IconeStatut statut={statut} /> {LIBELLES[statut]}
          </span>
          {estRevise(doc) && <span className={ex.badgeRevise}>Révisé</span>}
          <button type="button" className="button button--sm button--secondary" onClick={modifierStatut}>
            Modifier le statut et les notions
          </button>
        </div>
      </header>

      {doc.iagEnAttente && (
        <p className={ex.alerteEvaluation}>Une correction est en cours : elle remplacera cette remarque par une nouvelle, à valider de nouveau.</p>
      )}

      <div className={ex.colonnes}>
        <div className={ex.colonne}>
          <h3>Son code</h3>
          {doc.codeEtudiant ? <CodeNumerote code={doc.codeEtudiant} lignes={doc.lignes} titre="Code de l'étudiant·e" /> : <p className={ex.vide}>Aucun code n'a été conservé.</p>}
        </div>
        <div className={ex.colonne}>
          <h3>Solution possible</h3>
          {doc.solutionPossible ? (
            <CodeNumerote code={doc.solutionPossible} titre="Solution possible" />
          ) : (
            <p className={ex.vide}>{statut === "erreur" ? "Pas montrée pour un exercice « En erreur »." : "Aucune solution possible n'est disponible."}</p>
          )}
        </div>
      </div>

      {brouillon && (brouillon.lignes.length > 0 || notions.length > 0) && (
        <details className={styles.releve}>
          <summary>Ce que l'IA a relevé (réservé aux enseignant·es)</summary>
          {brouillon.lignes.length > 0 && (
            <ul>
              {brouillon.lignes.map((l, i) => (
                <li key={i}>
                  <strong>
                    Ligne {l.ligne}, {l.type === "erreur" ? "erreur" : "amélioration"} :
                  </strong>{" "}
                  {l.explication}
                </li>
              ))}
            </ul>
          )}
          <ul className={styles.notions}>
            {notions.map((n) => (
              <li key={n.id}>
                <IconeNotion etat={n.etat} />
                <span>
                  <strong>{n.label}</strong> : {LIBELLE_NOTION[n.etat]}
                  {n.revisee && " (révisée)"}
                  {brouillon.justifications.has(n.id) && <span className={styles.justification}>{brouillon.justifications.get(n.id)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <section aria-labelledby="titre-texte" className={styles.remarque}>
        <div className={styles.remarqueEntete}>
          <h3 id="titre-texte">Remarque pour l'étudiant·e</h3>
          {brouillon && (
            <div role="group" aria-label="Affichage de la remarque" className={styles.pastilles}>
              {[false, true].map((v) => (
                <button key={String(v)} type="button" className={clsx(ex.pastilleRencontre, styles.pastille, apercu === v && ex.pastilleRencontreChoisie)} aria-pressed={apercu === v} onClick={() => setApercu(v)}>
                  {v ? "Aperçu étudiant" : "Édition"}
                </button>
              ))}
            </div>
          )}
        </div>
        {lecture.etat === "chargement" && <p className={ex.note}>Lecture de la remarque…</p>}
        {lecture.etat === "absent" && <p className={ex.vide}>La remarque de cette version est introuvable. Relance la correction de cet exercice depuis le suivi pour en obtenir une nouvelle.</p>}
        {lecture.etat === "erreur" && (
          <p className={ex.alerteEvaluation} role="alert">
            {lecture.message}{" "}
            <button type="button" className={ex.lien} onClick={() => setEssai(essai + 1)}>
              Réessayer
            </button>
          </p>
        )}
        {brouillon && (
          <>
            {apercu ? (
              <p className={ex.remarque}>{valeur.trim() || "(vide)"}</p>
            ) : (
              <textarea className={styles.texte} aria-labelledby="titre-texte" rows={6} maxLength={MAX_REMARQUE} value={valeur} disabled={occupe !== null} onChange={(e) => changer(e.target.value)} />
            )}
            <div className={styles.sousTexte}>
              <span>
                {valeur.length} / {MAX_REMARQUE} caractères
              </span>
              {valeur !== brouillon.remarqueIag && (
                <button type="button" className={ex.lien} disabled={occupe !== null} onClick={() => changer(brouillon.remarqueIag)}>
                  Revenir au texte de l'IA
                </button>
              )}
              <span className={ex.espace} />
              <span>Publiée sous « Rétroaction préparée par IAG et validée par ton enseignant »</span>
            </div>
            {etat === "validee" && doc.remarque !== undefined && doc.remarque !== valeur.trim() && !annonce && (
              <p className={ex.note}>L'étudiant·e voit encore l'ancienne version, jusqu'à ce que tu publies les changements.</p>
            )}
            {erreur && (
              <p className={ex.erreurRelance} role="alert">
                {erreur}
              </p>
            )}
            <p role="status" className={ex.note}>
              {annonce}
            </p>
            <div className={ex.actionsPanneau}>
              <button type="button" className="button button--primary" disabled={occupe !== null || vide || (etat === "validee" && doc.remarque === valeur.trim())} onClick={() => void agir("publier")}>
                {occupe === "publier" ? "Publication…" : etat === "validee" ? "Publier les changements" : resteApres ? "Publier et passer à la suivante" : "Valider et publier"}
              </button>
              <button type="button" className="button button--secondary" disabled={occupe !== null || vide || !modifie} onClick={() => void agir("brouillon")}>
                {occupe === "brouillon" ? "Enregistrement…" : "Enregistrer le brouillon"}
              </button>
              {etat !== "non-publiee" && (
                <button type="button" className="button button--secondary" disabled={occupe !== null} onClick={() => void agir("ne-pas-publier")}>
                  {etat === "validee" ? "Retirer la remarque" : "Ne pas publier"}
                </button>
              )}
            </div>
            <p className={ex.note}>
              {etat === "non-publiee"
                ? "L'étudiant·e ne voit aucune remarque pour cet exercice. Tu peux encore la publier."
                : `« ${etat === "validee" ? "Retirer la remarque" : "Ne pas publier"} » : l'étudiant·e ne verra aucune remarque pour cet exercice. Tu pourras changer d'avis dans « Non publiées ».`}
            </p>
          </>
        )}
      </section>
    </article>
  );
}
