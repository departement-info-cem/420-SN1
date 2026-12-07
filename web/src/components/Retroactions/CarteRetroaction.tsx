import React, { type JSX, type ReactNode, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { chargerServices } from "../Compte/CompteContext";
import { Etoiles, Stylo } from "./Icones";
import { formaterDate, formaterRelatif, type Retroaction } from "./donnees";
import styles from "./styles.module.css";

const NOTE_MAX = 2000; // garder synchronisé avec firestore.rules

/** Surligne les occurrences de la recherche. */
export function surligner(texte: string, recherche: string): ReactNode {
  if (!recherche) return texte;
  const motif = new RegExp(`(${recherche.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
  return texte.split(motif).map((morceau, i) => (i % 2 === 1 ? <mark key={i}>{morceau}</mark> : morceau));
}

/**
 * Note interne de l'enseignant sur une rétroaction (champ « note », visible des enseignants seulement).
 * Enregistrée en quittant la zone de texte.
 */
function NoteInterne({
  id,
  note,
  recherche,
  ouverte,
  fermer,
}: {
  id: string;
  note: string;
  recherche: string;
  ouverte: boolean;
  fermer: () => void;
}): JSX.Element | null {
  const [texte, setTexte] = useState(note);
  const [etat, setEtat] = useState<"" | "enregistrement" | "erreur">("");
  const enregistree = useRef(note);
  const zone = useRef<HTMLTextAreaElement>(null);
  const [edition, setEdition] = useState(false);
  const visible = edition || ouverte;

  // Note modifiée ailleurs (autre enseignant, autre onglet) pendant qu'elle n'est pas en édition.
  useEffect(() => {
    if (!visible) {
      setTexte(note);
      enregistree.current = note;
    }
  }, [note, visible]);

  useEffect(() => {
    if (visible) zone.current?.focus();
  }, [visible]);

  const enregistrer = async () => {
    const valeur = texte.trim();
    if (valeur === enregistree.current) return;
    setEtat("enregistrement");
    try {
      const services = await chargerServices();
      await services.enregistrerNoteRetroaction(id, valeur);
      enregistree.current = valeur;
      setEtat("");
    } catch (erreur) {
      console.error("Note interne non enregistrée :", erreur);
      setEtat("erreur");
    }
  };

  const terminer = () => {
    void enregistrer();
    setEdition(false);
    fermer();
  };

  if (visible) {
    return (
      <div className={styles.noteEdition}>
        <div className={styles.noteEntete}>
          <Stylo />
          Note interne
          {etat === "enregistrement" && " · enregistrement…"}
          {etat === "erreur" && <span className={styles.noteErreur}> · non enregistrée</span>}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={terminer}>
            Fermer
          </button>
        </div>
        <textarea
          ref={zone}
          value={texte}
          rows={2}
          maxLength={NOTE_MAX}
          placeholder="Ajouter une note interne…"
          onChange={(e) => setTexte(e.target.value)}
          onBlur={terminer}
          onKeyDown={(e) => {
            if (e.key === "Escape") terminer();
          }}
        />
      </div>
    );
  }
  if (!texte) return null;
  return (
    <button type="button" className={styles.note} onClick={() => setEdition(true)} title="Modifier la note interne">
      <Stylo />
      <span>{surligner(texte, recherche)}</span>
    </button>
  );
}

/** Une rétroaction. `avecPage` : affiche aussi la page (liste à plat, où les rétroactions ne sont pas groupées). */
export default function CarteRetroaction({
  r,
  recherche,
  avecPage = false,
}: {
  r: Retroaction;
  recherche: string;
  avecPage?: boolean;
}): JSX.Element {
  const [noteOuverte, setNoteOuverte] = useState(false);

  return (
    <div className={styles.retroaction} style={{ borderLeftColor: `var(--r${r.rating})` }}>
      {avecPage && (
        <div className={styles.ligne}>
          <span className={styles.chemin}>{r.page}</span>
        </div>
      )}
      {r.surveyId && <div className={styles.sondage}>{r.surveyId}</div>}
      <div className={styles.ligne}>
        <Etoiles note={r.rating} />
        {r.queryString && <span className={styles.qs}>{r.queryString}</span>}
        <span className={styles.date} title={new Date(r.submittedAt).toLocaleString("fr-CA")}>
          {formaterRelatif(r.submittedAt)} · {formaterDate(r.submittedAt)}
        </span>
        <span className={styles.appareil}>
          {r.os} · {r.navigateur}
        </span>
        <button
          type="button"
          onClick={() => setNoteOuverte(true)}
          title={r.note ? "Modifier la note interne" : "Ajouter une note interne"}
          className={clsx(styles.boutonNote, r.note && styles.boutonNoteActif)}
        >
          <Stylo />
          {!r.note && "Note"}
        </button>
      </div>
      {r.comment ? (
        <p className={styles.commentaire}>{surligner(r.comment, recherche)}</p>
      ) : (
        <p className={styles.sansCommentaire}>Aucun commentaire.</p>
      )}
      <div className={styles.auteur} title={r.uid ? `uid : ${r.uid}` : undefined}>
        {surligner(r.auteur, recherche)}
      </div>
      <NoteInterne
        id={r.id}
        note={r.note}
        recherche={recherche}
        ouverte={noteOuverte}
        fermer={() => setNoteOuverte(false)}
      />
    </div>
  );
}
