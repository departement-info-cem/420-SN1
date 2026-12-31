import React, { useEffect, useRef, useState, type JSX, type RefObject } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import Markdown from "markdown-to-jsx";
import type { CibleGuide, EtapeGuide } from "./etapesGuide";
import { mouvementReduit } from "./partage";
import trace from "./styles.module.css";
import styles from "./guide.module.css";

/** Laisse le temps de finir de taper avant de passer à l'étape suivante, ou de signaler une erreur. */
const DELAI_SUITE = 500;
const DELAI_ERREUR = 1200;
const MARGE = 8;

const texte = (t: string) => <Markdown options={{ forceBlock: true }}>{t}</Markdown>;

function selecteur(c: CibleGuide): string {
  switch (c.type) {
    case "code":
      return `[data-ligne-code="${c.ligne}"]`;
    case "entete":
      return `[data-entete="${c.id}"]`;
    case "ajouterVariable":
      return `[data-guide="variable-${c.portee}"]`;
    case "ajouterPortee":
      return '[data-guide="portee"]';
    case "case":
      return `[data-r="${c.r}"][data-c="${c.c}"]`;
    case "supprimerLigne":
      return `[data-guide="supprimer-${c.r}"]`;
    case "valider":
      return '[data-guide="valider"]';
  }
}

/** Invitation à ouvrir le guide : bien en évidence tant que le tableau est vide (`vierge`), discrète ensuite. */
export function BoutonGuide({ ouvert, vierge, onClick }: { ouvert: boolean; vierge: boolean; onClick: () => void }): JSX.Element {
  const enEvidence = vierge && !ouvert;
  return (
    <div className={clsx(styles.invitation, enEvidence && styles.invitationEnEvidence)}>
      {enEvidence && (
        <span className={styles.invitationIcone} aria-hidden>
          🧭
        </span>
      )}
      <div className={styles.invitationTexte}>
        {enEvidence ? (
          <>
            <strong>Pas certain·e de savoir comment faire? Suivez le guide!</strong>
            <span>Une flèche vous montre quoi faire, une étape à la fois. C'est vous qui remplissez le tableau.</span>
          </>
        ) : ouvert ? (
          "Suivez la flèche : c'est vous qui remplissez le tableau."
        ) : (
          "Bloqué·e? Le guide reprend là où vous êtes rendu·e."
        )}
      </div>
      <button type="button" className={clsx(styles.boutonGuide, ouvert && styles.boutonArreter)} onClick={onClick}>
        {ouvert ? "Arrêter le guide" : enEvidence ? "Me guider pas à pas ➜" : "🧭 Me guider pas à pas"}
      </button>
    </div>
  );
}

/** Étape affichée : en retard sur le tableau pendant la frappe (« 1 » puis « 10 »), pour ne pas sauter trop vite à la suite. */
function useEtapeAffichee(etape: EtapeGuide): EtapeGuide {
  const [affichee, setAffichee] = useState(etape);
  const attend = affichee.cle !== etape.cle && affichee.cible.type === "case";
  useEffect(() => {
    if (!attend) {
      setAffichee(etape);
      return undefined;
    }
    const minuterie = window.setTimeout(() => setAffichee(etape), DELAI_SUITE);
    return () => window.clearTimeout(minuterie);
  }, [etape, attend]);
  return attend ? affichee : etape;
}

/**
 * Bulle, flèche et contour qui montrent le prochain geste (etapesGuide.ts). Rien n'est fait à la place de l'étudiant·e, et
 * rien n'est bloqué : le contour laisse passer les clics.
 */
export default function Guide({
  etape: calculee,
  nbEtapes,
  racine,
  consultes,
  onReponse,
  onFermer,
}: {
  etape: EtapeGuide;
  nbEtapes: number;
  /** Zone d'édition où chercher les cibles. */
  racine: RefObject<HTMLElement>;
  /** Indices déjà consultés (sauvegarde). */
  consultes: string[];
  onReponse: (cle: string) => void;
  onFermer: () => void;
}): JSX.Element {
  const etape = useEtapeAffichee(calculee);
  const [indiceDe, setIndiceDe] = useState<string | null>(null);
  const [erreurVisible, setErreurVisible] = useState(false);
  const bulle = useRef<HTMLDivElement>(null);
  const contour = useRef<HTMLDivElement>(null);
  const fleche = useRef<HTMLDivElement>(null);
  const cleReponse = `guide:${etape.cle}`;
  const reponseVisible = consultes.includes(cleReponse);
  const indiceVisible = indiceDe === etape.cle || reponseVisible;

  useEffect(() => {
    setErreurVisible(false);
    if (!etape.erreur) return undefined;
    const minuterie = window.setTimeout(() => setErreurVisible(true), DELAI_ERREUR);
    return () => window.clearTimeout(minuterie);
  }, [etape.cle, etape.erreur]);

  // Nouvelle étape, ou bulle agrandie : on défile juste assez pour voir la cible (sous les barres collantes) et la bulle dessous,
  // sans quoi elle passerait au-dessus et cacherait les valeurs de la ligne précédente.
  useEffect(() => {
    const cible = racine.current?.querySelector<HTMLElement>(selecteur(etape.cible));
    if (!cible) return;
    const dessous = etape.cible.type === "code" ? 40 : (bulle.current?.offsetHeight ?? 0) + 60;
    cible.style.scrollMargin = `130px 16px ${dessous}px`;
    cible.scrollIntoView({ behavior: mouvementReduit() ? "auto" : "smooth", block: "nearest", inline: "nearest" });
    cible.style.scrollMargin = "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etape.cle, indiceVisible, reponseVisible, erreurVisible]);

  // La cible bouge (défilement de la page ou du tableau, colonnes ajoutées, plein écran) : on la suit à chaque image.
  const selection = selecteur(etape.cible);
  const surCode = etape.cible.type === "code";
  useEffect(() => {
    let raf = 0;
    const placer = () => {
      raf = requestAnimationFrame(placer);
      const [b, c, f] = [bulle.current, contour.current, fleche.current];
      const zone = racine.current?.getBoundingClientRect();
      if (!b || !c || !f || !zone) return;
      const cible = racine.current!.querySelector<HTMLElement>(selection);
      const largeur = document.documentElement.clientWidth;
      const hauteur = window.innerHeight;
      // Autre onglet ouvert, ou trace hors de l'écran : le guide s'efface.
      const present = !!cible && zone.height > 0 && zone.bottom > 80 && zone.top < hauteur - 40;
      b.style.visibility = present ? "visible" : "hidden";
      if (!present) {
        c.style.visibility = f.style.visibility = "hidden";
        return;
      }
      const r = cible.getBoundingClientRect();
      const fenetre = cible.closest(`.${trace.defilementTableau}`)?.getBoundingClientRect();
      const milieu = r.left + r.width / 2;
      const vue = r.bottom > 0 && r.top < hauteur && (!fenetre || (milieu > fenetre.left && milieu < fenetre.right));
      c.style.visibility = f.style.visibility = vue ? "visible" : "hidden";
      c.style.transform = `translate(${r.left - 3}px, ${r.top - 3}px)`;
      c.style.width = `${r.width + 6}px`;
      c.style.height = `${r.height + 6}px`;

      const lb = b.offsetWidth;
      const hb = b.offsetHeight;
      const lf = f.offsetWidth;
      let x: number;
      let y: number;
      if (surCode) {
        // Flèche au bout du texte de la ligne; bulle à droite du code s'il y a la place, sinon dessous.
        const finDuTexte = (ligne: Element) => {
          const etendue = document.createRange();
          etendue.selectNodeContents(ligne.children[1]);
          return etendue.getBoundingClientRect().right;
        };
        const panneau = cible.closest(`.${trace.code}`)!.getBoundingClientRect();
        const bout = Math.min(finDuTexte(cible), panneau.right - lf - 16);
        f.style.transform = `translate(${bout + 8}px, ${r.top + r.height / 2 - lf / 2}px) rotate(-90deg)`;
        const plusLong = Math.max(...Array.from(cible.parentElement!.children, finDuTexte));
        if (plusLong + lf + 24 + lb <= panneau.right) {
          x = plusLong + lf + 24;
          y = r.top - 12;
        } else {
          x = panneau.left + 8;
          y = panneau.bottom + 8;
          if (y + hb > hauteur - MARGE) y = panneau.top - hb - 8;
        }
      } else {
        // Sous la cible (et sous la liste de choix si elle est ouverte), sinon au-dessus.
        const liste = document.getElementById(cible.getAttribute("aria-expanded") === "true" ? (cible.getAttribute("aria-controls") ?? "") : "");
        const bas = Math.max(r.bottom, liste?.getBoundingClientRect().bottom ?? 0);
        const dessous = bas + lf + 10 + hb <= hauteur - MARGE || r.top - lf - 10 - hb < 70;
        f.style.transform = `translate(${milieu - lf / 2}px, ${dessous ? r.bottom + 4 : r.top - lf - 4}px) rotate(${dessous ? 0 : 180}deg)`;
        x = milieu - lb / 2;
        y = dessous ? Math.max(bas + 6, r.bottom + lf + 8) : r.top - lf - 8 - hb;
      }
      x = Math.max(MARGE, Math.min(x, largeur - lb - MARGE));
      y = Math.max(MARGE, Math.min(y, hauteur - hb - MARGE));
      b.style.transform = `translate(${x}px, ${y}px)`;
    };
    placer();
    return () => cancelAnimationFrame(raf);
  }, [racine, selection, surCode]);

  const phases = { colonnes: "Les colonnes", lignes: `Ligne exécutée ${etape.numero + 1} sur ${nbEtapes}`, fin: "Terminé" };
  const avancement = etape.phase === "fin" ? 1 : etape.phase === "colonnes" ? 0 : etape.numero / nbEtapes;
  // Les boutons de la bulle ne prennent pas le curseur : on continue de taper dans la case.
  const garderFocus = (e: React.MouseEvent) => e.preventDefault();

  // Dans <body> : le conteneur de la trace (requête de conteneur) serait sinon la référence de « position: fixed ».
  return createPortal(
    <div className={styles.guide}>
      <div ref={contour} className={styles.contour} aria-hidden />
      <div ref={fleche} className={styles.fleche} aria-hidden>
        <svg viewBox="0 0 24 24" width="100%" height="100%">
          <path d="M12 2 L21 12 H15.5 V22 H8.5 V12 H3 Z" />
        </svg>
      </div>
      <div ref={bulle} className={styles.bulle} role="region" aria-label="Guide pas à pas">
        <div className={styles.entete}>
          <span>{phases[etape.phase]}</span>
          <button type="button" className={styles.fermer} onMouseDown={garderFocus} onClick={onFermer} aria-label="Arrêter le guide" title="Arrêter le guide">
            ✕
          </button>
        </div>
        <div className={styles.jauge} aria-hidden>
          <span style={{ width: `${avancement * 100}%` }} />
        </div>
        <div key={etape.cle} className={styles.contenu} aria-live="polite">
          {etape.reussite && <div className={styles.reussite}>{texte(`✓ ${etape.reussite}`)}</div>}
          <strong className={styles.titre}>{etape.titre}</strong>
          {texte(etape.consigne)}
          {erreurVisible && etape.erreur && <div className={styles.erreur}>{texte(etape.erreur)}</div>}
          {indiceVisible && etape.indice && <div className={styles.indice}>{texte(`💡 ${etape.indice}`)}</div>}
          {reponseVisible && etape.reponse && <div className={styles.indice}>{texte(`👉 ${etape.reponse}`)}</div>}
        </div>
        {!reponseVisible && etape.reponse && (
          <div className={styles.actions}>
            {etape.indice && !indiceVisible ? (
              <button type="button" onMouseDown={garderFocus} onClick={() => setIndiceDe(etape.cle)}>
                💡 Un indice
              </button>
            ) : (
              <button type="button" onMouseDown={garderFocus} onClick={() => onReponse(cleReponse)} title="Compte comme un indice consulté dans votre résultat">
                Voir la réponse
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
