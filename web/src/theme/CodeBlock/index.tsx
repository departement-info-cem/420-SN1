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
 * - `retour-appels-seuls` : la ligne d'un appel de fonction « seul » est notée de nouveau au retour;
 * - `direct` : exécution directe, **sans trace** : la console et les graphiques Matplotlib s'affichent
 *   (pour les simulations, les calculs NumPy et les graphiques). Remplace le pas à pas;
 * - `fichiers="/ressources/csv/a.csv|…"` (mode direct) : fichiers du site copiés à côté du programme (ex. pour `pd.read_csv("a.csv")`);
 * - `direct pas-a-pas` : les **deux** boutons, quand les deux modes ont du sens (ex. une boucle courte qui
 *   produit un graphique : on suit la boucle pas à pas, puis on voit le graphique en mode direct).
 *
 * Le panneau (et Python) n'est chargé qu'au clic. Pas d'exécution dans la version hors-ligne (examens).
 */
const ExecutionPasAPas = lazy(() => import("@site/src/components/ExecutionPasAPas"));
const ExecutionDirecte = lazy(() => import("@site/src/components/ExecutionPasAPas/ExecutionDirecte"));

type Props = WrapperProps<typeof CodeBlockType> & { metastring?: string; className?: string };

/** Commentaires magiques de Docusaurus : retirés du code exécuté (ils ne sont pas affichés non plus). */
const COMMENTAIRE_MAGIQUE = /^\s*#\s*highlight-(next-line|start|end)\s*$/;

function options(metastring: string | undefined) {
  const meta = metastring ?? "";
  const executable = /(^|\s)executable(\s|$)/.test(meta);
  const entrees = meta.match(/entrees=(["'])(.*?)\1/)?.[2];
  const fichiers = meta.match(/fichiers=(["'])(.*?)\1/)?.[2];
  return {
    executable,
    entrees: entrees !== undefined ? entrees.split("|") : [],
    fichiers: fichiers ? fichiers.split("|") : [],
    retourAppelsSeuls: /(^|\s)retour-appels-seuls(\s|$)/.test(meta),
    direct: /(^|\s)direct(\s|$)/.test(meta),
    pasAPas: /(^|\s)pas-a-pas(\s|$)/.test(meta),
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
  // Panneau ouvert : le pas à pas, l'exécution directe, ou aucun.
  const [ouvert, setOuvert] = useState<"pas" | "direct" | null>(null);
  const opts = options(props.metastring);
  const langage = props.language ?? props.className?.match(/language-(\w+)/)?.[1];
  const actif =
    opts.executable && (langage === "python" || langage === "py") && typeof props.children === "string" && !siteConfig.customFields?.horsLigne;
  if (!actif) return <CodeBlock {...props} />;
  // `executable` seul : pas à pas. `direct` : exécution directe. `direct pas-a-pas` : les deux.
  const modes: ("pas" | "direct")[] = opts.direct ? (opts.pasAPas ? ["pas", "direct"] : ["direct"]) : ["pas"];
  const libelles = {
    pas: { bouton: "▶ Pas à pas", seul: "▶ Exécuter pas à pas", titre: "Exécuter ce code ligne par ligne et observer la trace et la console" },
    direct: { bouton: "▶ Exécuter", seul: "▶ Exécuter", titre: "Exécuter ce code et voir la console et les graphiques" },
  };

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
        <span className={styles.boutonsExecution}>
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              className={clsx(styles.boutonExecuter, ouvert === m && styles.boutonExecuterActif)}
              onClick={() => setOuvert((o) => (o === m ? null : m))}
              aria-expanded={ouvert === m}
              title={ouvert === m ? "Fermer l'exécution" : libelles[m].titre}
            >
              {ouvert === m ? "✕ Fermer" : modes.length > 1 ? libelles[m].bouton : libelles[m].seul}
            </button>
          ))}
        </span>
      </div>
      {ouvert === "direct" && (
        <Suspense fallback={null}>
          <ExecutionDirecte code={code} entrees={opts.entrees} fichiers={opts.fichiers} onFermer={() => setOuvert(null)} />
        </Suspense>
      )}
      {ouvert === "pas" && (
        <Suspense fallback={null}>
          <ExecutionPasAPas
            code={code}
            entrees={opts.entrees}
            retourAppelsSeuls={opts.retourAppelsSeuls}
            onFermer={() => setOuvert(null)}
          />
        </Suspense>
      )}
    </>
  );
}
