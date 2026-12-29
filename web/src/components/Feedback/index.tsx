import React, { useEffect, useState, useRef } from 'react';
import styles from './styles.module.css';
import type { FeedbackConfig } from './FeedbackContext';
import { useFeedbackConfig } from './FeedbackContext';
import { chargerServices, useCompte } from '../Compte/CompteContext';
import ResumeEnseignant from './ResumeEnseignant';
import { premierDuMois } from "../../utils/premierDuMois";

// ── Types ─────────────────────────────────────────────────────────────────────

interface FeedbackProps extends FeedbackConfig {
  /**
   * Identifiant lisible associant la rétroaction à son contexte.
   * Exemples : "Rencontre #4 - if" · "Rencontre #1 - Variables"
   * Ce champ est obligatoire et enregistré tel quel (200 caractères au plus).
   */
  surveyId: string;
}

// ── Icônes ────────────────────────────────────────────────────────────────────

function StarIcon({ filled, size = 26 }: { filled: boolean; size?: number }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size}
         fill={filled ? 'currentColor' : 'none'}
         stroke="currentColor" strokeWidth="1.6"
         strokeLinejoin="round" strokeLinecap="round">
      <path d="M12 2.6 14.96 8.6 21.6 9.57 16.8 14.24 17.93 20.86 12 17.74 6.07 20.86 7.2 14.24 2.4 9.57 9.04 8.6Z" />
    </svg>
  );
}

function CheckIcon({ size = 20 }: { size?: number }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none"
         stroke="currentColor" strokeWidth="2.6"
         strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5 10 17.5 19.5 7" />
    </svg>
  );
}

// ── Utilitaires ───────────────────────────────────────────────────────────────

// Garder synchronisé avec firestore.rules (retroactionValide).
const MAX_CHARS = 500;

// ── Composant principal ───────────────────────────────────────────────────────

/**
 * Widget de rétroaction par étoiles, affiché seulement aux personnes connectées.
 * La rétroaction est enregistrée dans Firestore (retroactions/{auto}) avec l'uid et le courriel de la session;
 * les enseignants la consultent dans leur espace (/mon-espace/retroactions).
 * Un·e enseignant·e voit plutôt le résumé des rétroactions des étudiant·es (ResumeEnseignant).
 * Si la personne avait déjà répondu à ce sondage (même surveyId), sa rétroaction est réaffichée et peut être modifiée.
 * Toutes les props sont optionnelles — les valeurs manquantes sont héritées
 * du FeedbackProvider parent, puis des DEFAULT_CONFIG.
 */
export default function Feedback({ surveyId, ...configProps }: FeedbackProps): JSX.Element | null {
  const { statut, uid, identifiant, role, horsLigne } = useCompte();

  // Résolution de la configuration (props > contexte > défauts)
  const {
    question,
    minLabel,
    maxLabel,
    ratingFeedback,
    allowComment,
  } = useFeedbackConfig(configProps);

  // État étoiles
  const [rating, setRating]   = useState(0);
  const [hover, setHover]     = useState(0);
  const [shake, setShake]     = useState(0);

  // État soumission note
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending]     = useState(false);
  const [error, setError]         = useState<string | null>(null);

  // État commentaire (modification post-soumission)
  const [comment, setComment]               = useState('');
  const [commentSent, setCommentSent]       = useState(false);
  const [commentSending, setCommentSending] = useState(false);
  // Commentaire tel qu'enregistré dans Firestore (conservé quand la note change).
  const [savedComment, setSavedComment]     = useState('');

  // Rétroaction d'une visite précédente : date d'envoi (ms), null sinon.
  const [previousDate, setPreviousDate] = useState<number | null>(null);
  // false tant qu'on cherche une rétroaction précédente (évite d'afficher les étoiles vides un instant).
  const [ready, setReady] = useState(false);

  // Identifiant du document Firestore, connu après le premier envoi (les suivants le mettent à jour).
  const idRef        = useRef<string | null>(null);
  const textareaRef  = useRef<HTMLTextAreaElement>(null);

  // ── Rétroaction précédente ──────────────────────────────────────────────────

  const connecte = !horsLigne && statut === 'connecte' && !!uid && !!identifiant;
  useEffect(() => {
    if (!connecte || !uid || role === 'enseignant') return;
    let actif = true;
    void chargerServices()
      .then((services) => services.lireMesRetroactions(uid))
      .then((liste) => {
        if (!actif || idRef.current) return;
        // La plus récente pour ce sondage (il peut y en avoir plusieurs, envoyées avant cette fonctionnalité).
        const precedente = liste
          .filter((r) => r.surveyId === surveyId.slice(0, 200) && r.rating >= 1 && r.rating <= 5)
          .sort((a, b) => b.date - a.date)[0];
        if (!precedente) return;
        idRef.current = precedente.id;
        setRating(precedente.rating);
        setSavedComment(precedente.comment);
        setComment(precedente.comment);
        setCommentSent(!!precedente.comment);
        setPreviousDate(precedente.date || null);
        setSubmitted(true);
      })
      .catch((err) => console.warn('[feedback] rétroaction précédente illisible :', err))
      .finally(() => {
        if (actif) setReady(true);
      });
    return () => {
      actif = false;
    };
  }, [connecte, uid, role, surveyId]);

  // ── Envoi générique ─────────────────────────────────────────────────────────

  const send = async (ratingValue: number, commentValue: string): Promise<void> => {
    if (!uid || !identifiant) return;
    const loc = window.location;
    // Bornes : voir retroactionValide dans firestore.rules.
    const contenu = {
      surveyId:    surveyId.slice(0, 200),
      rating:      ratingValue,
      ratingLabel: (ratingFeedback[ratingValue] ?? '').slice(0, 200),
      comment:     commentValue.slice(0, MAX_CHARS),
      domain:      loc.hostname.slice(0, 200),
      page:        loc.pathname.slice(0, 300),
      // Sans les paramètres ni l'ancre; le navigateur de la personne n'est pas enregistré (protection des renseignements).
      url:         (loc.origin + loc.pathname).slice(0, 1000),
    };
    try {
      const services = await chargerServices();
      idRef.current = await services.enregistrerRetroaction(idRef.current, uid, identifiant, contenu);
      setError(null);
    } catch (err) {
      console.error('[feedback] envoi échoué :', err, contenu);
      setError((err as { code?: string })?.code ?? (err instanceof Error ? err.message : 'Envoi échoué'));
    }
  };

  // ── Clic sur une étoile → soumission immédiate (optimiste) ─────────────────

  const onStarClick = async (n: number) => {
    if (sending || submitted) return;
    setRating(n);
    setShake(n);
    setTimeout(() => setShake(0), 380);
    setSubmitted(true);
    setSending(true);
    await send(n, savedComment);
    setSending(false);
  };

  // ── Envoi du commentaire ────────────────────────────────────────────────────

  const onSubmitComment = async () => {
    const texte = comment.trim();
    if (texte === savedComment || commentSending) return;
    setCommentSending(true);
    await send(rating, texte);
    setCommentSending(false);
    setSavedComment(texte);
    setComment(texte);
    setCommentSent(!!texte);
  };

  // ── Réinitialisation ────────────────────────────────────────────────────────

  const onModifyRating = () => {
    setSubmitted(false);
    setPreviousDate(null);
    setComment(savedComment);
    setCommentSent(!!savedComment);
    setError(null);
    setRating(0);
    setHover(0);
  };

  // ── ─────────────────────────────────────────────────────────────────────────
  //  ÉTAT SOUMIS
  // ────────────────────────────────────────────────────────────────────────────

  // Réservé aux personnes connectées (la rétroaction est associée à leur uid).
  if (!connecte) return null;
  if (role === 'enseignant') return <ResumeEnseignant surveyId={surveyId.slice(0, 200)} />;
  if (!ready) return null;

  if (submitted) {
    return (
      <section className={styles.root} aria-label="Rétroaction envoyée">
        <div className={styles.thanks}>

          <div className={styles.check} aria-hidden="true">
            <CheckIcon size={20} />
          </div>

          <div className={styles.thanksContent}>
            <h3 className={styles.thanksTitle}>
              {previousDate !== null ? 'Ta rétroaction' : 'Merci pour ta rétroaction !'}
            </h3>

            {/* Étoiles statiques */}
            <div className={styles.thanksStars} aria-label={`Note : ${rating} sur 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={n <= rating ? styles.thanksStarFilled : styles.thanksStarEmpty}>
                  <StarIcon filled={n <= rating} size={20} />
                </span>
              ))}
            </div>

            <p className={styles.thanksBody}>
              {previousDate !== null
                ? `Envoyée le ${premierDuMois(new Date(previousDate).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }))}. Tu peux la modifier en tout temps.`
                : ratingFeedback[rating]}
            </p>

            {error && (
              <p className={styles.errorNote}>
                <strong>Oups&nbsp;:</strong> ta rétroaction n'a pas pu être enregistrée ({error}).
                Réessaie plus tard.
              </p>
            )}

            {/* Zone commentaire (optionnelle selon la config) */}
            {allowComment && (
              !commentSent ? (
                <div className={styles.commentSection}>
                  <label className={styles.commentLabel} htmlFor="fb-comment">
                    {savedComment ? 'Modifier ton commentaire' : 'Ajouter un commentaire'}{' '}
                    <span className={styles.optional}>(optionnel)</span>
                  </label>
                  <textarea
                    id="fb-comment"
                    ref={textareaRef}
                    className={styles.textarea}
                    placeholder="Explique-nous brièvement ce qui pourrait être amélioré…"
                    value={comment}
                    maxLength={MAX_CHARS}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <div className={styles.commentActions}>
                    <span className={`${styles.charCount}${comment.length > MAX_CHARS - 50 ? ` ${styles.charCountWarn}` : ''}`}>
                      {comment.length} / {MAX_CHARS}
                    </span>
                    <button
                      type="button"
                      className={styles.submit}
                      disabled={comment.trim() === savedComment || commentSending}
                      onClick={onSubmitComment}
                    >
                      {commentSending ? 'Envoi…' : 'Envoyer'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.savedComment}>
                  <p className={styles.commentConfirm} aria-live="polite">
                    <CheckIcon size={14} />
                    &nbsp;Commentaire enregistré
                  </p>
                  <blockquote className={styles.savedCommentText}>{savedComment}</blockquote>
                  <button type="button" className={styles.thanksLink} onClick={() => setCommentSent(false)}>
                    Modifier mon commentaire
                  </button>
                </div>
              )
            )}

            <button type="button" className={styles.thanksLink} onClick={onModifyRating}>
              Modifier ma note
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ── ─────────────────────────────────────────────────────────────────────────
  //  ÉTAT INITIAL — sélection de la note
  // ────────────────────────────────────────────────────────────────────────────

  const displayRating = hover || rating;

  return (
    <section className={styles.root} aria-labelledby="fb-prompt">
      <p id="fb-prompt" className={styles.prompt}>
        {question}
      </p>

      <div className={styles.starsWrap}>
        <div
          className={styles.stars}
          role="radiogroup"
          aria-label="Note de 1 à 5"
          onMouseLeave={() => setHover(0)}
        >
          {[1, 2, 3, 4, 5].map((n) => {
            const active = n <= displayRating;
            const cls = [
              styles.star,
              active      ? styles.starActive  : '',
              shake === n ? styles.shake        : '',
              sending     ? styles.starDisabled : '',
            ].filter(Boolean).join(' ');
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                className={cls}
                disabled={sending}
                onMouseEnter={() => { if (!sending) setHover(n); }}
                onFocus={()      => { if (!sending) setHover(n); }}
                onBlur={()       => setHover(0)}
                onClick={()      => onStarClick(n)}
              >
                <StarIcon filled={active} size={30} />
              </button>
            );
          })}
        </div>

        <div className={styles.scaleLabels} aria-hidden="true">
          <span>{minLabel}</span>
          <span className={styles.scaleDot}>·</span>
          <span>{maxLabel}</span>
        </div>

        <div className={styles.ratingText} aria-live="polite">
          {sending
            ? 'Envoi en cours…'
            : displayRating > 0
            ? ratingFeedback[displayRating]
            : ' '}
        </div>
      </div>
    </section>
  );
}
