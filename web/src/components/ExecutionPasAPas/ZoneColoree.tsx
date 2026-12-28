import React, { forwardRef, useRef, type JSX } from "react";
import { Highlight } from "prism-react-renderer";
import { usePrismTheme } from "@docusaurus/theme-common";
import styles from "./styles.module.css";

/**
 * Zone de modification d'un code Python, colorée : le texte de la zone est transparent et une couche colorée,
 * de même police et de mêmes marges, est affichée dessous.
 */
const ZoneColoree = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }>(
  function ZoneColoree(props, ref): JSX.Element {
    const theme = usePrismTheme();
    const couche = useRef<HTMLPreElement>(null);
    return (
      <div className={styles.pile}>
        <Highlight theme={theme} code={props.value} language="python">
          {({ tokens, getTokenProps }) => (
            <pre ref={couche} className={styles.couche} aria-hidden style={{ color: theme.plain.color }}>
              {tokens.map((jetons, i) => (
                <div key={i}>
                  {jetons.map((token, k) => (
                    <span key={k} {...getTokenProps({ token })} />
                  ))}
                </div>
              ))}
            </pre>
          )}
        </Highlight>
        <textarea
          {...props}
          ref={ref}
          className={styles.zoneTexte}
          wrap="off"
          onScroll={(e) => couche.current && (couche.current.scrollLeft = e.currentTarget.scrollLeft)}
        />
      </div>
    );
  },
);

export default ZoneColoree;
