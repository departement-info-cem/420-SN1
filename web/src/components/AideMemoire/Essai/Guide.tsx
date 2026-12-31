import React, { useEffect, useRef, type JSX, type RefObject } from "react";
import { createPortal } from "react-dom";
import Markdown from "markdown-to-jsx";
import guide from "../../TraceInteractive/guide.module.css";
import { mouvementReduit } from "../../TraceInteractive/partage";
import type { EtapeEssai } from "./etapes";
import styles from "./essai.module.css";

const MARGE = 8;
const texte = (t: string) => <Markdown options={{ forceBlock: true }}>{t}</Markdown>;

/** Bulle, flèche et contour qui montrent le prochain geste (même apparence que le guide des traces). */
export default function Guide({
  etape,
  racine,
  onSuite,
  onFermer,
}: {
  etape: EtapeEssai;
  racine: RefObject<HTMLElement>;
  /** Étape passée, ou terminée par le bouton de la bulle. */
  onSuite: () => void;
  onFermer: () => void;
}): JSX.Element {
  const bulle = useRef<HTMLDivElement>(null);
  const contour = useRef<HTMLDivElement>(null);
  const fleche = useRef<HTMLDivElement>(null);
  const { cible: selection, cle } = etape;

  // Nouvelle étape : on défile juste assez pour voir la cible (sous les barres collantes) et la bulle dessous.
  // Le contenu d'un bloc peut arriver un peu plus tard : on attend que la cible existe.
  useEffect(() => {
    let essais = 0;
    let minuterie = 0;
    const defiler = () => {
      const cible = racine.current?.querySelector<HTMLElement>(selection);
      if (!cible) {
        if (essais++ < 30) minuterie = window.setTimeout(defiler, 100);
        return;
      }
      cible.style.scrollMargin = `130px 16px ${(bulle.current?.offsetHeight ?? 0) + 60}px`;
      cible.scrollIntoView({ behavior: mouvementReduit() ? "auto" : "smooth", block: "nearest", inline: "nearest" });
      cible.style.scrollMargin = "";
    };
    // Laisse la page se réorganiser après le geste précédent.
    minuterie = window.setTimeout(defiler, 120);
    return () => window.clearTimeout(minuterie);
  }, [cle, selection, racine]);

  // La cible bouge (défilement, blocs déplacés) : on la suit à chaque image.
  useEffect(() => {
    let raf = 0;
    const placer = () => {
      raf = requestAnimationFrame(placer);
      const [b, c, f] = [bulle.current, contour.current, fleche.current];
      const zone = racine.current?.getBoundingClientRect();
      if (!b || !c || !f || !zone) return;
      const largeur = document.documentElement.clientWidth;
      const hauteur = window.innerHeight;
      // Autre onglet ouvert, ou essai hors de l'écran : le guide s'efface.
      const present = zone.height > 0 && zone.bottom > 80 && zone.top < hauteur - 40;
      b.style.visibility = present ? "visible" : "hidden";
      const cible = present ? racine.current!.querySelector<HTMLElement>(selection) : null;
      const r = cible?.getBoundingClientRect();
      const vue = !!r && r.height > 0 && r.bottom > 0 && r.top < hauteur;
      c.style.visibility = f.style.visibility = vue ? "visible" : "hidden";
      if (!present) return;
      const lb = b.offsetWidth;
      const hb = b.offsetHeight;
      let x = largeur - lb - 16;
      let y = hauteur - hb - 16;
      if (r) {
        const lf = f.offsetWidth;
        const milieu = r.left + r.width / 2;
        c.style.transform = `translate(${r.left - 3}px, ${r.top - 3}px)`;
        c.style.width = `${r.width + 6}px`;
        c.style.height = `${r.height + 6}px`;
        const dessous = r.bottom + lf + 10 + hb <= hauteur - MARGE || r.top - lf - 10 - hb < 70;
        f.style.transform = `translate(${milieu - lf / 2}px, ${dessous ? r.bottom + 4 : r.top - lf - 4}px) rotate(${dessous ? 0 : 180}deg)`;
        x = milieu - lb / 2;
        y = dessous ? r.bottom + lf + 8 : r.top - lf - 8 - hb;
      }
      x = Math.max(MARGE, Math.min(x, largeur - lb - MARGE));
      y = Math.max(MARGE, Math.min(y, hauteur - hb - MARGE));
      b.style.transform = `translate(${x}px, ${y}px)`;
    };
    placer();
    return () => cancelAnimationFrame(raf);
  }, [racine, selection]);

  return createPortal(
    <div className={guide.guide}>
      <div ref={contour} className={guide.contour} aria-hidden />
      <div ref={fleche} className={guide.fleche} aria-hidden>
        <svg viewBox="0 0 24 24" width="100%" height="100%">
          <path d="M12 2 L21 12 H15.5 V22 H8.5 V12 H3 Z" />
        </svg>
      </div>
      <div ref={bulle} className={guide.bulle} role="region" aria-label="Guide pas à pas">
        <div className={guide.entete}>
          <span>
            {etape.phase} · étape {etape.numero} sur {etape.total}
          </span>
          <button type="button" className={guide.fermer} onClick={onFermer} aria-label="Arrêter le guide" title="Arrêter le guide">
            ✕
          </button>
        </div>
        <div className={guide.jauge} aria-hidden>
          <span style={{ width: `${((etape.numero - 1) / etape.total) * 100}%` }} />
        </div>
        <div key={cle} className={guide.contenu} aria-live="polite">
          {etape.reussite && <div className={guide.reussite}>{texte(`✓ ${etape.reussite}`)}</div>}
          <strong className={guide.titre}>{etape.titre}</strong>
          {texte(etape.consigne)}
        </div>
        {(etape.bouton || etape.passable) && (
          <div className={guide.actions}>
            {etape.bouton ? (
              <button type="button" className={styles.suite} disabled={!etape.bouton.pret} onClick={onSuite}>
                {etape.bouton.texte}
              </button>
            ) : (
              <button type="button" onClick={onSuite}>
                Passer cette étape
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
