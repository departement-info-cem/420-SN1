import { NOTE_MAX, THEMES, THEME_A_CLASSER } from "@site/src/data/aideMemoire";

/**
 * Modèle et stockage de l'aide-mémoire personnalisé.
 *
 * L'aide-mémoire ne contient que des **références** aux blocs du site (jamais leur contenu) : la page
 * /aidememoire/mon-aide-memoire affiche toujours la version compilée du bloc. Les données venant du stockage
 * sont validées par `normaliser`, qui rejette tout le reste.
 *
 * Le stockage passe par un `Adaptateur` : localStorage pour l'instant, Firestore plus tard.
 */

/** « t », « 3 » ou « 3.1 » (voir Element.masques). */
const MASQUE_VALIDE = /^(t|\d{1,3}(\.\d{1,3})?)$/;

export interface Element {
  /** Identifiant du bloc (ex. « rencontre5/for/info-structure-de-la-boucle-for »). */
  ref: string;
  /**
   * Parties masquées du bloc (voir BlocRendu) :
   * « t » = titre, « 3 » = 4ᵉ partie du contenu, « 3.1 » = 2ᵉ élément de la liste qu'est la 4ᵉ partie.
   */
  masques: string[];
  /** Note personnelle, affichée sous le bloc (aussi en mode « Consulter » et à l'examen). */
  note: string;
  /** Bloc en demi-largeur : deux blocs peuvent être placés côte à côte. */
  demi: boolean;
}

export interface Section {
  id: string;
  /** Clé d'un thème de src/data/aideMemoire.ts. */
  theme: string;
  elements: Element[];
}

export interface AideMemoire {
  version: 1;
  sections: Section[];
  /** Date de la dernière modification (ms). */
  modifieLe: number;
}

export interface Adaptateur {
  lire(): unknown;
  ecrire(aideMemoire: AideMemoire): void;
  /** Appelle `rappel` quand les données changent ailleurs (autre onglet, autre appareil). */
  ecouter(rappel: () => void): () => void;
}

const REF_VALIDE = /^[a-z0-9][a-z0-9/_-]{0,199}$/;
const THEMES_CONNUS = new Set(THEMES.map((t) => t.cle));

export function nouvelId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function aideMemoireVide(): AideMemoire {
  return { version: 1, sections: [{ id: THEME_A_CLASSER, theme: THEME_A_CLASSER, elements: [] }], modifieLe: 0 };
}

/** Valide des données inconnues ; ce qui n'est pas conforme est ignoré. */
export function normaliser(donnees: unknown): AideMemoire {
  const resultat = aideMemoireVide();
  if (!donnees || typeof donnees !== "object") return resultat;
  const { sections, modifieLe } = donnees as Partial<AideMemoire>;
  if (!Array.isArray(sections)) return resultat;

  const vus = new Set<string>();
  const idsSections = new Set<string>();
  const valides: Section[] = [];
  for (const s of sections.slice(0, 50)) {
    if (!s || typeof s !== "object") continue;
    // Thème inconnu : les blocs de la section vont dans « À classer ».
    const aClasser = s.id === THEME_A_CLASSER || !THEMES_CONNUS.has(s.theme) || s.theme === THEME_A_CLASSER;
    const theme = aClasser ? THEME_A_CLASSER : s.theme;
    let id = aClasser ? THEME_A_CLASSER : typeof s.id === "string" && /^[a-z0-9-]{1,30}$/.test(s.id) ? s.id : nouvelId();
    if (!aClasser && idsSections.has(id)) id = nouvelId();
    idsSections.add(id);
    const elements: Element[] = [];
    for (const e of Array.isArray(s.elements) ? s.elements.slice(0, 500) : []) {
      if (!e || typeof e.ref !== "string" || !REF_VALIDE.test(e.ref) || vus.has(e.ref)) continue;
      vus.add(e.ref);
      elements.push({
        ref: e.ref,
        masques: Array.isArray(e.masques)
          ? [
              ...new Set(
                e.masques
                  // Anciennes données : index numériques des parties du contenu.
                  .map((m: unknown) => (typeof m === "number" ? String(m) : m))
                  .filter((m: unknown): m is string => typeof m === "string" && MASQUE_VALIDE.test(m))
              ),
            ].slice(0, 300)
          : [],
        note: typeof e.note === "string" ? e.note.slice(0, NOTE_MAX) : "",
        demi: e.demi === true,
      });
    }
    const existante = valides.find((v) => v.id === id);
    if (existante) existante.elements.push(...elements);
    else valides.push({ id, theme, elements });
  }
  // La section « À classer » existe toujours : les nouveaux blocs y arrivent.
  if (!valides.some((s) => s.id === THEME_A_CLASSER)) valides.unshift(resultat.sections[0]);
  return { version: 1, sections: valides, modifieLe: typeof modifieLe === "number" ? modifieLe : 0 };
}

const CLE_LOCALE = "sn1-aide-memoire";

/** Stockage dans le navigateur (localStorage), synchronisé entre les onglets. */
export const adaptateurLocal: Adaptateur = {
  lire() {
    try {
      const brut = window.localStorage.getItem(CLE_LOCALE);
      return brut ? JSON.parse(brut) : null;
    } catch {
      return null;
    }
  },
  ecrire(aideMemoire) {
    try {
      window.localStorage.setItem(CLE_LOCALE, JSON.stringify(aideMemoire));
    } catch {
      // Stockage plein ou désactivé (navigation privée) : l'aide-mémoire reste en mémoire.
    }
  },
  ecouter(rappel) {
    const surStockage = (e: StorageEvent) => {
      if (e.key === CLE_LOCALE) rappel();
    };
    window.addEventListener("storage", surStockage);
    return () => window.removeEventListener("storage", surStockage);
  },
};
