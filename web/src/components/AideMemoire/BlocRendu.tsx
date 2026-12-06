import React, { Suspense, lazy, useLayoutEffect, useRef, useState } from "react";
import type { ComponentType, LazyExoticComponent, MouseEvent } from "react";
import clsx from "clsx";
import MDXContent from "@theme/MDXContent";
import { blocs } from "./registre";
import styles from "./feuille.module.css";

const composants = new Map<string, LazyExoticComponent<ComponentType>>();

function composant(ref: string) {
  let c = composants.get(ref);
  if (!c) {
    c = lazy(blocs[ref].charger);
    composants.set(ref, c);
  }
  return c;
}

/** Admonition principale du bloc : le :not() exclut les admonitions imbriquées. */
const ADMONITION = ".theme-admonition:not(.theme-admonition .theme-admonition)";
/** Titre de l'admonition (absent si l'admonition n'a qu'un enfant : le contenu). */
export const SELECTEUR_TITRE = `${ADMONITION} > div:first-child:not(:last-child)`;
/** Contenu de l'admonition principale ; ses enfants directs sont les parties masquables. */
export const SELECTEUR_CONTENU = `${ADMONITION} > div:last-child`;

/** Listes et tableaux : leurs éléments (ou rangées) se masquent un à un ou tous d'un coup. */
const EST_COLLECTION = /^(UL|OL|TABLE)$/;

/** Éléments d'une liste, ou rangées du corps d'un tableau. */
function elementsDe(collection: Element): Element[] {
  if (collection.tagName === "TABLE") {
    return Array.from(collection.querySelectorAll(":scope > tbody > tr"));
  }
  return Array.from(collection.children).filter((e) => e.tagName === "LI");
}

/**
 * Sélecteur CSS d'une partie masquée :
 * « t » = titre, « 3 » = 4ᵉ enfant du contenu, « 3.1 » = 2ᵉ élément de la liste (ou 2ᵉ rangée
 * du tableau) qu'est le 4ᵉ enfant.
 */
function selecteurPartie(portee: string, partie: string): string | null {
  const racine = `[data-am-portee="${portee}"]`;
  if (partie === "t") return `${racine} ${SELECTEUR_TITRE}`;
  const m = partie.match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) return null;
  const enfant = `${racine} ${SELECTEUR_CONTENU} > :nth-child(${Number(m[1]) + 1})`;
  if (m[2] === undefined) return enfant;
  const k = Number(m[2]) + 1;
  return `${enfant} > li:nth-child(${k}), ${enfant} > tbody > tr:nth-child(${k})`;
}

/** Partie cliquée : le titre, un élément d'une liste du contenu, ou un enfant direct du contenu. */
function partieCliquee(conteneur: HTMLElement, cible: Element): string | null {
  if (conteneur.querySelector(SELECTEUR_TITRE)?.contains(cible)) return "t";
  const contenu = conteneur.querySelector(SELECTEUR_CONTENU);
  if (!contenu) return null;
  let el: Element | null = cible;
  while (el && el.parentElement !== contenu) {
    el = el.parentElement;
  }
  if (!el) return null;
  const i = Array.from(contenu.children).indexOf(el);
  // Liste ou tableau : chaque élément (ou rangée) se masque séparément.
  if (EST_COLLECTION.test(el.tagName)) {
    const elements = elementsDe(el);
    const item = elements.find((x) => x.contains(cible));
    if (item) return `${i}.${elements.indexOf(item)}`;
  }
  return String(i);
}

export default function BlocRendu({
  refBloc,
  masques,
  masquageActif,
  onChangerMasques,
}: {
  refBloc: string;
  masques: string[];
  masquageActif: boolean;
  /** Nouvelles parties masquées du bloc. */
  onChangerMasques(masques: string[]): void;
}) {
  const conteneur = useRef<HTMLDivElement>(null);
  const Fragment = composant(refBloc);
  const portee = refBloc.replace(/[^a-z0-9]/gi, "_");
  const selecteurs = masques
    .map((m) => selecteurPartie(portee, m))
    .filter(Boolean)
    .join(", ");

  // Mode masquage : un bouton « Toute la liste » sur chaque liste du contenu (un clic sur un élément
  // ne masque que cet élément).
  const [listes, setListes] = useState<{ partie: string; haut: number; tableau: boolean }[]>([]);
  useLayoutEffect(() => {
    const racine = conteneur.current;
    if (!masquageActif || !racine) {
      setListes([]);
      return undefined;
    }
    const mesurer = () => {
      const contenu = racine.querySelector(SELECTEUR_CONTENU);
      const origine = racine.getBoundingClientRect().top;
      setListes(
        Array.from(contenu?.children ?? []).flatMap((el, i) =>
          EST_COLLECTION.test(el.tagName)
            ? [{ partie: String(i), haut: el.getBoundingClientRect().top - origine, tableau: el.tagName === "TABLE" }]
            : []
        )
      );
    };
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(racine);
    return () => observateur.disconnect();
  }, [masquageActif, refBloc]);

  /** Nombre d'éléments de la liste (ou de rangées du tableau) qu'est la partie i (0 sinon). */
  function tailleListe(i: string): number {
    const el = conteneur.current?.querySelector(SELECTEUR_CONTENU)?.children[Number(i)];
    return el && EST_COLLECTION.test(el.tagName) ? elementsDe(el).length : 0;
  }

  /**
   * Bascule une partie. Une liste (ou un tableau) est masquée soit en entier (« i »), soit élément par élément (« i.k »),
   * jamais les deux à la fois :
   * - liste entière : remplace les éléments masqués un à un ; la réafficher réaffiche tout ;
   * - élément d'une liste entièrement masquée : seul cet élément réapparaît ;
   * - tous les éléments masqués un à un : équivaut à la liste entière.
   */
  function basculer(partie: string) {
    const [i, k] = partie.split(".");
    const deLaListe = (m: string) => m === i || m.startsWith(`${i}.`);
    if (k === undefined) {
      const masquee = masques.includes(i);
      if (tailleListe(i) > 0) {
        onChangerMasques(masquee ? masques.filter((m) => !deLaListe(m)) : [...masques.filter((m) => !deLaListe(m)), i]);
      } else {
        onChangerMasques(masques.includes(i) ? masques.filter((m) => m !== i) : [...masques, i]);
      }
      return;
    }
    const n = tailleListe(i);
    if (masques.includes(i)) {
      const autres = Array.from({ length: n }, (_, j) => `${i}.${j}`).filter((m) => m !== partie);
      onChangerMasques([...masques.filter((m) => m !== i), ...autres]);
      return;
    }
    const suivants = masques.includes(partie) ? masques.filter((m) => m !== partie) : [...masques, partie];
    const elements = suivants.filter((m) => m.startsWith(`${i}.`));
    onChangerMasques(n > 0 && elements.length >= n ? [...suivants.filter((m) => !deLaListe(m)), i] : suivants);
  }

  function surClic(e: MouseEvent) {
    if (!masquageActif || !conteneur.current) return;
    const partie = partieCliquee(conteneur.current, e.target as Element);
    if (partie === null) return;
    e.preventDefault();
    e.stopPropagation();
    basculer(partie);
  }

  return (
    <div
      ref={conteneur}
      data-am-portee={portee}
      className={clsx("am-rendu", styles.rendu, masquageActif && styles.masquageActif)}
      onClickCapture={surClic}
    >
      {selecteurs && (
        <style>{`
          ${selecteurs} { opacity: 0.25; filter: grayscale(1); }
          :is(.am-feuille--examen) :is(${selecteurs}) { display: none !important; }
        `}</style>
      )}
      {listes.map(({ partie, haut, tableau }) => (
        <button
          key={partie}
          type="button"
          className={styles.boutonListe}
          style={{ top: haut }}
          onClick={() => basculer(partie)}
          title={`Masquer ou réafficher ${tableau ? "tout le tableau" : "toute la liste"} d'un coup`}
        >
          {masques.includes(partie)
            ? `↩️ Réafficher ${tableau ? "le tableau" : "la liste"}`
            : `✂️ ${tableau ? "Tout le tableau" : "Toute la liste"}`}
        </button>
      ))}
      <Suspense fallback={<div className={styles.chargement}>Chargement…</div>}>
        <MDXContent>
          <Fragment />
        </MDXContent>
      </Suspense>
    </div>
  );
}
