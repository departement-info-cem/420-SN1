/** Icônes des évaluations (maquettes 5 et 6). Décoratives : le texte à côté dit toujours la même chose. */
import React, { type JSX } from "react";

const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Icone({ taille = 20, children }: { taille?: number; children: React.ReactNode }): JSX.Element {
  return (
    <svg width={taille} height={taille} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function LogoEval(): JSX.Element {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M4 22 L14 6 L16 10 L8 22Z M12 24 L22 8 L24 12 L16 24Z M20 26 L28 12 L30 16 L24 26Z" fill="currentColor" />
    </svg>
  );
}

export const IconeCoche = (): JSX.Element => (
  <Icone taille={18}>
    <path d="M4.5 10.5l3.7 3.7 7.3-7.6" {...trait} strokeWidth={2.6} />
  </Icone>
);

export const IconeAlerte = (): JSX.Element => (
  <Icone>
    <circle cx="10" cy="10" r="8" {...trait} />
    <path d="M10 5.7v5" {...trait} strokeWidth={1.8} />
    <circle cx="10" cy="13.9" r="1.1" fill="currentColor" />
  </Icone>
);

export const IconeInfo = (): JSX.Element => (
  <Icone>
    <circle cx="10" cy="10" r="8" {...trait} />
    <path d="M10 9v5" {...trait} strokeWidth={1.8} />
    <circle cx="10" cy="6.3" r="1" fill="currentColor" />
  </Icone>
);

export const IconeHorloge = (): JSX.Element => (
  <Icone>
    <circle cx="10" cy="10" r="8" {...trait} />
    <path d="M10 5.5V10l3 2" {...trait} />
  </Icone>
);

export const IconeSauvegarde = (): JSX.Element => (
  <Icone>
    <path d="M4 3h9l3 3v11H4z" {...trait} />
    <path d="M7 17v-6h6v6" {...trait} strokeWidth={1.4} />
  </Icone>
);

export const IconeCadenas = (): JSX.Element => (
  <Icone>
    <rect x="4" y="9" width="12" height="8" rx="1.5" {...trait} />
    <path d="M7 9V6.5a3 3 0 016 0V9" {...trait} />
  </Icone>
);

/** Grandes icônes des cartes d'état (maquettes 9 et 10). */
export const IconeSoumise = (): JSX.Element => (
  <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
    <circle cx="22" cy="22" r="22" fill="currentColor" />
    <path d="M14.5 22.5l5 5 10-11" fill="none" stroke="var(--coche)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconeCloturee = (): JSX.Element => (
  <svg width="44" height="44" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth={2.5} />
    <rect x="14" y="14" width="12" height="12" rx="2" fill="currentColor" />
  </svg>
);

export const IconeSortie = (): JSX.Element => (
  <svg width="44" height="44" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M17 8H9v24h8M16 20h17M27 14l6 6-6 6" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconeGitHub = (): JSX.Element => (
  <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
    />
  </svg>
);
