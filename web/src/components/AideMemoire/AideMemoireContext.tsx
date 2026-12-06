import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { NOTE_MAX, THEMES, THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import {
  adaptateurLocal,
  aideMemoireVide,
  normaliser,
  nouvelId,
  type Adaptateur,
  type AideMemoire,
  type Element,
} from "./stockage";

export interface ActionsAideMemoire {
  /** Le stockage a été lu (faux pendant le rendu serveur et le premier rendu). */
  pret: boolean;
  aideMemoire: AideMemoire;
  nombre: number;
  estEpingle(ref: string): boolean;
  /** Ajoute le bloc à la section « À classer », ou le retire s'il y est déjà. */
  basculer(ref: string): void;
  retirer(ref: string): void;
  deplacerElement(ref: string, sectionId: string, index: number): void;
  /** Les blocs de la section retournent dans « À classer ». */
  supprimerSection(sectionId: string): void;
  deplacerSection(sectionId: string, decalage: -1 | 1): void;
  /** Place la section à cette position parmi les sections thématiques (« À classer » reste en tête). */
  placerSection(sectionId: string, index: number): void;
  /** Trie les sections thématiques selon l'ordre de la matière (ordre de THEMES). */
  trierSections(): void;
  /** Range chaque bloc dans la section de son thème (créée au besoin, à la fin). */
  classer(paires: { ref: string; theme: string }[]): void;
  /** Remplace toutes les parties masquées du bloc. */
  definirMasques(ref: string, masques: string[]): void;
  definirNote(ref: string, note: string): void;
  /** Bascule entre pleine largeur et demi-largeur. */
  basculerLargeur(ref: string): void;
  vider(): void;
  /** Retire les sections thématiques vides (appelé à la fin d'un glisser-déposer). */
  retirerSectionsVides(): void;
}

const Contexte = createContext<ActionsAideMemoire | null>(null);

function modifierElement(a: AideMemoire, ref: string, f: (e: Element) => Element): AideMemoire {
  return {
    ...a,
    sections: a.sections.map((s) => ({ ...s, elements: s.elements.map((e) => (e.ref === ref ? f(e) : e)) })),
  };
}

function sansElement(a: AideMemoire, ref: string): AideMemoire {
  return { ...a, sections: a.sections.map((s) => ({ ...s, elements: s.elements.filter((e) => e.ref !== ref) })) };
}

export function AideMemoireProvider({
  children,
  adaptateur = adaptateurLocal,
}: {
  children: ReactNode;
  adaptateur?: Adaptateur;
}) {
  const [aideMemoire, setAideMemoire] = useState<AideMemoire>(aideMemoireVide);
  const [pret, setPret] = useState(false);
  const courant = useRef(aideMemoire);
  courant.current = aideMemoire;

  useEffect(() => {
    const charger = () => setAideMemoire(normaliser(adaptateur.lire()));
    charger();
    setPret(true);
    return adaptateur.ecouter(charger);
  }, [adaptateur]);

  /**
   * Applique une modification et l'enregistre. Les sections thématiques vides sont retirées
   * (« À classer » reste toujours), sauf pendant un glisser-déposer : le bloc glissé peut quitter
   * puis réintégrer sa section, qui ne doit pas disparaître en route.
   */
  const modifier = useCallback(
    (f: (a: AideMemoire) => AideMemoire, garderVides = false) => {
      const modifie = f(courant.current);
      const suivant = {
        ...modifie,
        sections: garderVides
          ? modifie.sections
          : modifie.sections.filter((s) => s.id === THEME_A_CLASSER || s.elements.length > 0),
        modifieLe: Date.now(),
      };
      courant.current = suivant;
      setAideMemoire(suivant);
      adaptateur.ecrire(suivant);
    },
    [adaptateur]
  );

  const valeur = useMemo<ActionsAideMemoire>(() => {
    const refs = new Set(aideMemoire.sections.flatMap((s) => s.elements.map((e) => e.ref)));
    return {
      pret,
      aideMemoire,
      nombre: refs.size,
      estEpingle: (ref) => refs.has(ref),
      basculer: (ref) =>
        modifier((a) => {
          if (a.sections.some((s) => s.elements.some((e) => e.ref === ref))) return sansElement(a, ref);
          return {
            ...a,
            sections: a.sections.map((s) =>
              s.id === THEME_A_CLASSER ? { ...s, elements: [...s.elements, { ref, masques: [], note: "", demi: false }] } : s
            ),
          };
        }),
      retirer: (ref) => modifier((a) => sansElement(a, ref)),
      deplacerElement: (ref, sectionId, index) =>
        modifier((a) => {
          const element = a.sections.flatMap((s) => s.elements).find((e) => e.ref === ref);
          if (!element) return a;
          const sans = sansElement(a, ref);
          return {
            ...sans,
            sections: sans.sections.map((s) => {
              if (s.id !== sectionId) return s;
              const elements = [...s.elements];
              elements.splice(Math.max(0, Math.min(index, elements.length)), 0, element);
              return { ...s, elements };
            }),
          };
        }, true),
      supprimerSection: (sectionId) =>
        modifier((a) => {
          if (sectionId === THEME_A_CLASSER) return a;
          const supprimee = a.sections.find((s) => s.id === sectionId);
          return {
            ...a,
            sections: a.sections
              .filter((s) => s.id !== sectionId)
              .map((s) => (s.id === THEME_A_CLASSER ? { ...s, elements: [...s.elements, ...(supprimee?.elements ?? [])] } : s)),
          };
        }),
      deplacerSection: (sectionId, decalage) =>
        modifier((a) => {
          // Parmi les sections thématiques : « À classer » reste en tête.
          const tete = a.sections.filter((s) => s.id === THEME_A_CLASSER);
          const autres = a.sections.filter((s) => s.id !== THEME_A_CLASSER);
          const i = autres.findIndex((s) => s.id === sectionId);
          const j = i + decalage;
          if (i < 0 || j < 0 || j >= autres.length) return a;
          [autres[i], autres[j]] = [autres[j], autres[i]];
          return { ...a, sections: [...tete, ...autres] };
        }),
      placerSection: (sectionId, index) =>
        modifier((a) => {
          const tete = a.sections.filter((s) => s.id === THEME_A_CLASSER);
          const autres = a.sections.filter((s) => s.id !== THEME_A_CLASSER);
          const i = autres.findIndex((s) => s.id === sectionId);
          if (i < 0) return a;
          const [section] = autres.splice(i, 1);
          autres.splice(Math.max(0, Math.min(index, autres.length)), 0, section);
          return { ...a, sections: [...tete, ...autres] };
        }),
      trierSections: () =>
        modifier((a) => {
          const rang = (theme: string) => {
            const i = THEMES.findIndex((t) => t.cle === theme);
            return i < 0 ? THEMES.length : i;
          };
          const tete = a.sections.filter((s) => s.id === THEME_A_CLASSER);
          const autres = a.sections.filter((s) => s.id !== THEME_A_CLASSER).sort((x, y) => rang(x.theme) - rang(y.theme));
          return { ...a, sections: [...tete, ...autres] };
        }),
      classer: (paires) =>
        modifier((a) => {
          let resultat = a;
          for (const { ref, theme } of paires) {
            const element = resultat.sections.flatMap((s) => s.elements).find((e) => e.ref === ref);
            if (!element || theme === THEME_A_CLASSER) continue;
            resultat = sansElement(resultat, ref);
            let cible = resultat.sections.find((s) => s.theme === theme && s.id !== THEME_A_CLASSER);
            if (!cible) {
              cible = { id: nouvelId(), theme, elements: [] };
              resultat = { ...resultat, sections: [...resultat.sections, cible] };
            }
            const id = cible.id;
            resultat = {
              ...resultat,
              sections: resultat.sections.map((s) => (s.id === id ? { ...s, elements: [...s.elements, element] } : s)),
            };
          }
          return resultat;
        }),
      definirMasques: (ref, masques) => modifier((a) => modifierElement(a, ref, (e) => ({ ...e, masques: [...new Set(masques)] }))),
      basculerLargeur: (ref) => modifier((a) => modifierElement(a, ref, (e) => ({ ...e, demi: !e.demi }))),
      definirNote: (ref, note) => modifier((a) => modifierElement(a, ref, (e) => ({ ...e, note: note.slice(0, NOTE_MAX) }))),
      vider: () => modifier(() => aideMemoireVide()),
      retirerSectionsVides: () => modifier((a) => a),
    };
  }, [aideMemoire, pret, modifier]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useAideMemoire(): ActionsAideMemoire {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error("useAideMemoire doit être utilisé sous <AideMemoireProvider> (src/theme/Root.tsx).");
  return valeur;
}
