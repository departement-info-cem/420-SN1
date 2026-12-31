import React, { JSX, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Markdown from "markdown-to-jsx";
import { Highlight } from "prism-react-renderer";
import { usePrismTheme } from "@docusaurus/theme-common";
import { translate } from "@docusaurus/Translate";
import IconCopy from "@theme/Icon/Copy";
import IconSuccess from "@theme/Icon/Success";
import type { Colonne } from "./correction";
import styles from "./styles.module.css";

/**
 * Morceaux partagés par la trace interactive (TraceInteractive) et l'exécution pas à pas des exemples
 * du site (ExecutionPasAPas) : panneau de code surligné, bouton Copier, liste des changements, vitesses.
 */

export function mouvementReduit(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Hauteur des onglets collants du site (en plus de la barre de navigation), pour placer la barre de commandes. */
export function useDecalageCollant(): number {
  const [hauteur, setHauteur] = useState(0);
  useEffect(() => {
    const mesurer = () => {
      const onglets = document.querySelector<HTMLElement>(".tabs-collants");
      setHauteur(onglets && getComputedStyle(onglets).position === "sticky" ? onglets.getBoundingClientRect().height : 0);
    };
    mesurer();
    window.addEventListener("resize", mesurer);
    return () => window.removeEventListener("resize", mesurer);
  }, []);
  return hauteur;
}

export const md = (texte: string) => <Markdown options={{ forceInline: true }}>{texte}</Markdown>;

export const nomPortee = (nom: string) => (nom === "globale" ? "Globale" : nom);

export function PanneauCode({
  code,
  ligneCourante,
  lignePrecedente,
  ligneSurvol,
  ligneErreur,
  comptes,
  onClic,
  titre = "programme.py",
}: {
  code: string;
  ligneCourante?: number | null;
  lignePrecedente?: number | null;
  ligneSurvol?: number | null;
  ligneErreur?: number | null;
  comptes?: Map<number, number>;
  onClic?: (ligne: number) => void;
  /** Nom de fichier affiché dans la barre de la fenêtre. */
  titre?: string;
}): JSX.Element {
  const theme = usePrismTheme();
  return (
    <div className={styles.code}>
      <div className={styles.fenetreBarre}>
        <span className={styles.fenetrePoints} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.fenetreTitre}>{titre}</span>
        {onClic && <span className={styles.codeAstuce}>👆 Cliquer sur une ligne pour l'ajouter à la trace</span>}
      </div>
      <div className={styles.codeCorps}>
      <BoutonCopier code={code} />
      <Highlight theme={theme} code={code} language="python">
        {({ className, style, tokens, getLineProps, getTokenProps }) => (
          <pre className={clsx(className, styles.codePre)} style={{ ...style, backgroundColor: "transparent" }}>
            {tokens.map((line, i) => {
              const n = i + 1;
              const texte = line.map((t) => t.content).join("");
              const cliquable = !!onClic && texte.trim() !== "" && !texte.trim().startsWith("#");
              const props = getLineProps({ line });
              const compte = comptes?.get(n);
              return (
                <div
                  key={i}
                  {...props}
                  data-ligne-code={n}
                  className={clsx(
                    props.className,
                    styles.codeLigne,
                    cliquable && styles.codeCliquable,
                    n === ligneSurvol && styles.codeSurvol,
                    n === lignePrecedente && styles.codePrecedente,
                    n === ligneCourante && styles.codeCourante,
                    n === ligneErreur && styles.codeErreur,
                  )}
                  onClick={cliquable ? () => onClic!(n) : undefined}
                  title={cliquable ? `Ajouter la ligne ${n} à la trace` : undefined}
                  aria-current={n === ligneCourante ? "step" : undefined}
                >
                  <span className={styles.gouttiere}>
                    <span className={styles.fleche} aria-hidden>
                      {n === ligneCourante || n === ligneErreur ? "➜" : ""}
                    </span>
                    {n}
                  </span>
                  <span className={styles.codeTexte}>
                    {line.map((token, key) => (
                      <span key={key} {...getTokenProps({ token })} />
                    ))}
                    {texte === "" && " "}
                  </span>
                  {compte ? (
                    <span className={styles.compte} title={`Ligne utilisée ${compte} fois dans votre trace`}>
                      ×{compte}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </pre>
        )}
      </Highlight>
      </div>
    </div>
  );
}

/**
 * Bouton « Copier » du code, comme sur les blocs de code du site (mêmes icônes, mêmes libellés traduits) :
 * il apparaît au survol du code et permet, par exemple, de tester le programme dans PyCharm.
 */
export function BoutonCopier({ code }: { code: string }): JSX.Element {
  const [copie, setCopie] = useState(false);
  const minuterie = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(minuterie.current), []);
  const copier = async () => {
    // L'API du presse-papiers n'existe qu'en contexte sécurisé (HTTPS, localhost) et peut être refusée
    // par le navigateur : on se rabat alors sur l'ancienne méthode (copy-text-to-clipboard).
    let reussi = false;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(code);
        reussi = true;
      }
    } catch {
      /* refusé : méthode de secours ci-dessous */
    }
    if (!reussi) reussi = (await import("copy-text-to-clipboard")).default(code);
    if (!reussi) return;
    setCopie(true);
    window.clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(() => setCopie(false), 1000);
  };
  const libelle = copie
    ? translate({ id: "theme.CodeBlock.copied", message: "Copied", description: "The copied button label on code blocks" })
    : translate({
        id: "theme.CodeBlock.copyButtonAriaLabel",
        message: "Copy code to clipboard",
        description: "The ARIA label for copy code blocks button",
      });
  return (
    <button
      type="button"
      className={clsx("clean-btn", styles.boutonCopier, copie && styles.boutonCopierCopie)}
      onClick={copier}
      aria-label={libelle}
      title={translate({ id: "theme.CodeBlock.copy", message: "Copy", description: "The copy button label on code blocks" })}
    >
      <span className={styles.copierIcones} aria-hidden="true">
        <IconCopy className={styles.copierIcone} />
        <IconSuccess className={styles.copierSucces} />
      </span>
    </button>
  );
}

export const VITESSES = [
  { nom: "Lent", icone: "🐢", ms: 3200 },
  { nom: "Normal", icone: "🚶", ms: 1900 },
  { nom: "Rapide", icone: "🐇", ms: 900 },
];

export function Changements({
  colonnes,
  valeurs,
  indices,
  affichage,
}: {
  colonnes: Colonne[];
  valeurs: string[];
  indices: Set<number>;
  affichage?: string;
}): JSX.Element | null {
  if (!indices.size && !affichage) return null;
  return (
    <ul className={styles.changements}>
      {[...indices].map((k) => (
        <li key={k} className={styles.changement} style={{ "--i": k } as React.CSSProperties}>
          <code>{colonnes[k].variable}</code>
          {colonnes[k].portee !== "globale" && <small>{colonnes[k].portee}</small>} ← <code>{valeurs[k]}</code>
        </li>
      ))}
      {affichage && (
        <li className={clsx(styles.changement, styles.changementAffichage)}>
          🖨️ <code>{affichage}</code>
        </li>
      )}
    </ul>
  );
}
