import React, { JSX, Suspense, lazy, useState } from "react";
import CodeBlock from "@theme-original/CodeBlock";
import type CodeBlockType from "@theme/CodeBlock";
import type { WrapperProps } from "@docusaurus/types";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { usePrismTheme } from "@docusaurus/theme-common";
import useIsBrowser from "@docusaurus/useIsBrowser";
import clsx from "clsx";
import styles from "@site/src/components/ExecutionPasAPas/styles.module.css";
import BlocEpinglable from "@site/src/components/AideMemoire/BoutonEpingler";

/**
 * Blocs de code du site : les exemples Python marqués `executable` peuvent être exécutés pas à pas.
 *
 *   ```python showLineNumbers executable
 *   age = 20
 *   if age >= 18:
 *       print("Vous êtes majeur.")
 *   ```
 *
 * Options (dans la même ligne que `executable`) :
 * - `entrees="20|Alice"` : valeurs données d'avance aux `input()` (sinon, elles sont demandées dans la console);
 * - `retour-appels-seuls` : la ligne d'un appel de fonction « seul » est notée de nouveau au retour.
 *
 * Le panneau (et Python) n'est chargé qu'au clic. Pas d'exécution dans la version hors-ligne (examens).
 */
const ExecutionPasAPas = lazy(() => import("@site/src/components/ExecutionPasAPas"));

type Props = WrapperProps<typeof CodeBlockType> & { metastring?: string; className?: string };

/** Commentaires magiques de Docusaurus : retirés du code exécuté (ils ne sont pas affichés non plus). */
const COMMENTAIRE_MAGIQUE = /^\s*#\s*highlight-(next-line|start|end)\s*$/;

function options(metastring: string | undefined) {
  const meta = metastring ?? "";
  const executable = /(^|\s)executable(\s|$)/.test(meta);
  const entrees = meta.match(/entrees=(["'])(.*?)\1/)?.[2];
  return {
    executable,
    entrees: entrees !== undefined ? entrees.split("|") : [],
    retourAppelsSeuls: /(^|\s)retour-appels-seuls(\s|$)/.test(meta),
  };
}

/** Identifiant d'aide-mémoire (« amid=… », ajouté par plugins/aide-memoire/remark.js aux blocs épinglables). */
const AMID = /(?:^|\s)amid=(\S+)/;

export default function CodeBlockWrapper({ metastring, ...props }: Props): JSX.Element {
  const amId = metastring?.match(AMID)?.[1];
  const bloc = <CodeBlockExecutable {...props} metastring={metastring?.replace(AMID, "").trim() || undefined} />;
  if (!amId) return bloc;
  return (
    <BlocEpinglable amId={amId} type="code">
      {bloc}
    </BlocEpinglable>
  );
}

function CodeBlockExecutable(props: Props): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  const theme = usePrismTheme();
  // Le rendu serveur utilise toujours le thème clair : on recrée le style une fois dans le navigateur.
  const isBrowser = useIsBrowser();
  const [ouvert, setOuvert] = useState(false);
  const opts = options(props.metastring);
  const langage = props.language ?? props.className?.match(/language-(\w+)/)?.[1];
  const actif =
    opts.executable && (langage === "python" || langage === "py") && typeof props.children === "string" && !siteConfig.customFields?.horsLigne;
  if (!actif) return <CodeBlock {...props} />;

  const code = (props.children as string)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((l) => !COMMENTAIRE_MAGIQUE.test(l))
    .join("\n")
    .replace(/\n+$/, "");

  return (
    <>
      <div
        key={String(isBrowser)}
        className={styles.blocExecutable}
        // Mêmes couleurs que les boutons « Retour à la ligne » et « Copier » (définies par Docusaurus dans le bloc).
        style={
          {
            "--prism-color": theme.plain.color,
            "--prism-background-color": theme.plain.backgroundColor,
          } as React.CSSProperties
        }
      >
        <CodeBlock {...props} />
        <button
          type="button"
          className={clsx(styles.boutonExecuter, ouvert && styles.boutonExecuterActif)}
          onClick={() => setOuvert((o) => !o)}
          aria-expanded={ouvert}
          title={ouvert ? "Fermer l'exécution pas à pas" : "Exécuter ce code ligne par ligne et observer la trace et la console"}
        >
          {ouvert ? "✕ Fermer" : "▶ Exécuter pas à pas"}
        </button>
      </div>
      {ouvert && (
        <Suspense fallback={null}>
          <ExecutionPasAPas
            code={code}
            entrees={opts.entrees}
            retourAppelsSeuls={opts.retourAppelsSeuls}
            onFermer={() => setOuvert(false)}
          />
        </Suspense>
      )}
    </>
  );
}
