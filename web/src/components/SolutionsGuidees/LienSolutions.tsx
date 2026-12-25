import React, { type JSX, useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { ancreRencontre } from "./ancre";
import { solutionsGuidees } from "./donnees";
import styles from "./styles.module.css";

/**
 * Lien discret de l'espace étudiant vers la page des solutions guidées (/mon-espace/solutions) : un clic de plus,
 * pour que les solutions ne soient pas la première chose qu'on voit en arrivant.
 * Arrivée par le lien d'une rencontre (/mon-espace?solutions-rencontre=2) : l'espace défile jusqu'à cet encadré, le met
 * brièvement en évidence et place le focus sur son bouton, qui mène à la liste de cette rencontre.
 */
export default function LienSolutions(): JSX.Element {
  const [rencontre, setRencontre] = useState<number | null>(null);
  const [enEvidence, setEnEvidence] = useState(false);
  const encadre = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    // Paramètre plutôt qu'ancre : l'espace n'existe que dans le navigateur, une ancre serait signalée brisée au build.
    const demandee = Number(new URLSearchParams(window.location.search).get("solutions-rencontre"));
    const trouvee = solutionsGuidees.find((r) => r.rencontre === demandee)?.rencontre ?? null;
    setRencontre(trouvee);
    if (trouvee === null) return;
    // Les sections au-dessus se remplissent encore (connexion lente) : on garde l'encadré en vue, sauf si la personne défile.
    const suivi = new ResizeObserver(() => encadre.current?.scrollIntoView({ block: "center" }));
    const cesser = () => suivi.disconnect();
    const gestes = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    gestes.forEach((g) => window.addEventListener(g, cesser, { once: true, passive: true }));
    // Petit délai : la carte de profil, au-dessus, finit de s'afficher et ne décale plus l'encadré.
    const montrer = setTimeout(() => {
      const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      encadre.current?.scrollIntoView({ block: "center", behavior: reduit ? "auto" : "smooth" });
      bouton.current?.focus({ preventScroll: true });
      setEnEvidence(true);
    }, 300);
    // Après le défilement animé, pour ne pas l'interrompre.
    const suivre = setTimeout(() => encadre.current && suivi.observe(encadre.current.closest("main") ?? document.body), 1000);
    const lacher = setTimeout(cesser, 10_000);
    const finir = setTimeout(() => setEnEvidence(false), 3300);
    return () => {
      clearTimeout(montrer);
      clearTimeout(finir);
      clearTimeout(suivre);
      clearTimeout(lacher);
      cesser();
      gestes.forEach((g) => window.removeEventListener(g, cesser));
    };
  }, []);

  return (
    <div ref={encadre} className={clsx(styles.lien, enEvidence && styles.lienEnEvidence)}>
      <span className={styles.lienTexte}>
        <span aria-hidden="true">📺</span> Bloqué depuis un bon moment sur un exercice?
        <br />
        Pense d'abord à en parler à ton enseignant·e; les solutions guidées pas à pas sont aussi rangées ici.
      </span>
      <Link
        ref={bouton}
        className="button button--secondary button--sm"
        to={rencontre ? `/mon-espace/solutions#${ancreRencontre(rencontre)}` : "/mon-espace/solutions"}
      >
        {rencontre ? `Solutions guidées de la rencontre ${rencontre}` : "Solutions guidées"}
      </Link>
    </div>
  );
}
