import React, { useEffect, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { NOTE_MAX, THEMES, THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import { useAideMemoire } from "./AideMemoireContext";
import BlocRendu from "./BlocRendu";
import { blocs, pages, urlSource } from "./registre";
import type { Element } from "./stockage";
import styles from "./feuille.module.css";

/** Note personnelle telle qu'elle apparaît en mode « Consulter ». */
function NoteExamen({ note }: { note: string }) {
  if (!note.trim()) return null;
  return <div className={clsx("am-note", styles.noteExamen)}>{note.trim()}</div>;
}

/** Icône du bouton de largeur : ce que le bloc deviendra (deux colonnes ou une seule). */
function IconeLargeur({ demi }: { demi: boolean }) {
  return (
    <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
      {demi ? (
        <rect x="1" y="1" width="16" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      ) : (
        <>
          <rect x="1" y="1" width="7" height="12" rx="2" fill="currentColor" opacity="0.85" />
          <rect x="10" y="1" width="7" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </>
      )}
    </svg>
  );
}

const labelTheme = (cle: string) => THEMES.find((t) => t.cle === cle)?.label ?? cle;

/**
 * Liste déroulante « déplacer vers une section » : les sections existantes d'abord, puis les thèmes
 * qui créeraient une nouvelle section. Choisir une option déplace le bloc aussitôt.
 */
function ChoixSection({
  refBloc,
  themeActuel,
  invite,
  className,
  titre,
}: {
  refBloc: string;
  themeActuel: string;
  invite: string;
  className?: string;
  titre?: string;
}) {
  const { aideMemoire, classer } = useAideMemoire();
  const existants = new Set(aideMemoire.sections.map((s) => s.theme));
  const themes = THEMES.filter((t) => t.cle !== THEME_A_CLASSER && t.cle !== themeActuel);
  const miennes = themes.filter((t) => existants.has(t.cle));
  const nouvelles = themes.filter((t) => !existants.has(t.cle));
  return (
    <select
      className={className}
      value=""
      title={titre}
      aria-label={titre ?? invite}
      onChange={(e) => e.target.value && classer([{ ref: refBloc, theme: e.target.value }])}
    >
      <option value="">{invite}</option>
      {miennes.length > 0 && (
        <optgroup label="Mes sections">
          {miennes.map((t) => (
            <option key={t.cle} value={t.cle}>
              {t.label}
            </option>
          ))}
        </optgroup>
      )}
      {nouvelles.length > 0 && (
        <optgroup label="Nouvelle section">
          {nouvelles.map((t) => (
            <option key={t.cle} value={t.cle}>
              ＋ {t.label}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}

/** Un bloc de l'aide-mémoire. En mode étude : poignée de déplacement, masquage, note, retrait. */
export default function ElementFeuille({
  element,
  examen,
  themeSection,
  suggestion,
  horsRecherche = false,
}: {
  element: Element;
  examen: boolean;
  /** Thème de la section qui contient le bloc. */
  themeSection: string;
  /** Thème suggéré (blocs de « À classer » seulement). */
  suggestion?: string;
  /** Recherche en cours et ce bloc ne contient pas le terme : caché (mais gardé dans la page). */
  horsRecherche?: boolean;
}) {
  const { retirer, definirMasques, definirNote, basculerLargeur, classer, etatNotes, essai } = useAideMemoire();
  const notesModifiables = etatNotes === "modifiables";
  const aClasser = themeSection === THEME_A_CLASSER;
  const [masquage, setMasquage] = useState(false);
  const [noteOuverte, setNoteOuverte] = useState(false);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: element.ref,
    disabled: examen,
  });
  // Essai guidé : le guide doit savoir quels panneaux sont ouverts.
  const surPanneau = essai?.surPanneau;
  useEffect(() => surPanneau?.(element.ref, "masquage", masquage), [surPanneau, element.ref, masquage]);
  useEffect(() => surPanneau?.(element.ref, "note", noteOuverte), [surPanneau, element.ref, noteOuverte]);
  const info = blocs[element.ref];
  const style = { transform: CSS.Translate.toString(transform), transition };

  if (examen && !info) return null;

  if (!info) {
    return (
      <div ref={setNodeRef} style={style} className={clsx(styles.carte, styles.carteIntrouvable, element.demi && styles.demi)}>
        <span>⚠️ Ce bloc n'existe plus sur le site du cours (il a été renommé ou retiré).</span>
        <button type="button" className={styles.bouton} onClick={() => retirer(element.ref)}>
          Retirer
        </button>
      </div>
    );
  }

  const source = urlSource(info, element.ref);
  const titrePage = pages[info.page]?.titre ?? info.page;
  const masquable = info.type !== "code";
  const libelleSource = `${titrePage}${info.ongletLabel ? ` › ${info.ongletLabel}` : ""}`;
  // Lien vers la matière d'origine : visible au survol du bloc (toujours sur écran tactile).
  const lienSource = source && (
    <Link
      to={source}
      target="_blank"
      className={styles.voirSource}
      title={`Ouvrir dans un nouvel onglet : ${libelleSource}`}
    >
      ↗ Voir dans la rencontre
    </Link>
  );
  const aUneNote = element.note.trim().length > 0;
  const afficherNote = (noteOuverte && notesModifiables) || aUneNote;

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-am-ref={element.ref}
      className={clsx(
        styles.carte,
        horsRecherche && styles.horsRecherche,
        element.demi && styles.demi,
        isDragging && styles.carteDeplacee,
        masquage && styles.carteMasquage
      )}
    >
      {examen && lienSource && <span className={styles.voirFlottant}>{lienSource}</span>}
      {!examen && (
      <div className={styles.barreCarte}>
        <button
          type="button"
          ref={setActivatorNodeRef}
          className={styles.poignee}
          data-guide="poignee"
          title="Glisser pour déplacer (au clavier : Espace, puis les flèches)"
          aria-label="Déplacer ce bloc"
          {...attributes}
          {...listeners}
        >
          ⠿
        </button>
        {lienSource}
        <span className={styles.espace} />
        <span className={styles.actionsCarte}>
          {!aClasser && (
            <span className={clsx(styles.boutonIcone, styles.boutonDeplacerVers)} aria-hidden="false" data-guide="deplacer-vers">
              <span aria-hidden="true">📂</span>
              <ChoixSection
                refBloc={element.ref}
                themeActuel={themeSection}
                invite="Déplacer vers…"
                titre="Déplacer vers une autre section"
              />
            </span>
          )}
          <button
            type="button"
            className={clsx(styles.boutonIcone, styles.boutonLargeur)}
            data-guide="largeur"
            onClick={() => basculerLargeur(element.ref)}
            aria-label={element.demi ? "Pleine largeur" : "Demi-largeur"}
            title={
              element.demi
                ? "Pleine largeur"
                : "Demi-largeur : deux blocs en demi-largeur qui se suivent sont placés côte à côte"
            }
          >
            <IconeLargeur demi={element.demi} />
          </button>
          {masquable && (
            <button
              type="button"
              className={clsx(styles.boutonIcone, masquage && styles.boutonIconeActif)}
              data-guide="masquer"
              onClick={() => setMasquage((m) => !m)}
              aria-pressed={masquage}
              aria-label="Masquer des parties du bloc"
              title="Masquer des parties du bloc (elles n'apparaîtront pas à l'examen)"
            >
              ✂️
            </button>
          )}
          <button
            type="button"
            className={clsx(styles.boutonIcone, afficherNote && styles.boutonIconeActif, aUneNote && styles.avecPoint)}
            data-guide="note"
            onClick={() => setNoteOuverte((o) => !o)}
            aria-pressed={afficherNote}
            disabled={!notesModifiables}
            aria-label="Note personnelle"
            title={
              notesModifiables
                ? "Note personnelle (affichée sous le bloc, aussi à l'examen)"
                : etatNotes === "bloquees"
                  ? "Les notes de l'aide-mémoire sont bloquées pendant la période d'examen"
                  : "Notes de l'aide-mémoire indisponibles"
            }
          >
            📝
          </button>
          <button
            type="button"
            className={clsx(styles.boutonIcone, styles.boutonDanger)}
            onClick={() => retirer(element.ref)}
            aria-label="Retirer de mon aide-mémoire"
            title="Retirer de mon aide-mémoire"
          >
            🗑️
          </button>
        </span>
      </div>
      )}
      {aClasser && !examen && !masquage && (
        <div className={styles.classerDans}>
          <span className={styles.classerDansLibelle}>📂 Classer dans</span>
          {suggestion && (
            <>
              <button
                type="button"
                className={clsx(styles.bouton, styles.boutonClasser)}
                data-guide="classer"
                onClick={() => classer([{ ref: element.ref, theme: suggestion }])}
                title="✨ Section suggérée selon la rencontre d'où vient le bloc"
              >
                {labelTheme(suggestion)}
              </button>
              <span className={styles.classerDansOu}>ou</span>
            </>
          )}
          <ChoixSection
            refBloc={element.ref}
            themeActuel={themeSection}
            invite={suggestion ? "une autre section…" : "choisir une section…"}
            className={styles.choixSectionBloc}
          />
        </div>
      )}
      {masquage && (
        <div className={styles.bandeauMasquage}>
          <span>Cliquez sur un paragraphe, une liste ou un exemple pour le masquer ou l'afficher.</span>
          <button type="button" className={clsx(styles.bouton, styles.boutonPrincipal)} data-guide="masquage-termine" onClick={() => setMasquage(false)}>
            Terminé
          </button>
        </div>
      )}
      <BlocRendu
        refBloc={element.ref}
        masques={element.masques}
        masquageActif={masquage && !examen}
        onChangerMasques={(m) => definirMasques(element.ref, m)}
      />
      {examen && <NoteExamen note={element.note} />}
      {afficherNote && !examen && !notesModifiables && (
        <div className={styles.note}>
          <span className={styles.noteTitre}>
            📝 Ma note d'aide-mémoire <span className={styles.lectureSeule}>🔒 Lecture seule</span>
          </span>
          <div className={styles.noteBloquee}>{element.note.trim()}</div>
        </div>
      )}
      {afficherNote && !examen && notesModifiables && (
        <div className={styles.note}>
          <label>
            <span className={styles.noteTitre}>📝 Ma note d'aide-mémoire</span>
            <textarea
              value={element.note}
              maxLength={NOTE_MAX}
              rows={Math.min(12, Math.max(2, element.note.split("\n").length + 1))}
              placeholder="Ce que j'en retiens, le piège à éviter…"
              onChange={(e) => definirNote(element.ref, e.target.value)}
              autoFocus={noteOuverte && !aUneNote}
            />
          </label>
        </div>
      )}
    </article>
  );
}
