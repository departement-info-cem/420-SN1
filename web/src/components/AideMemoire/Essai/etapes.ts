import { THEME_A_CLASSER } from "../../../data/aideMemoire";
import type { AideMemoire, Element } from "../stockage";

/**
 * Essai guidé de l'aide-mémoire (rencontre 2, onglet « Réussir ») : LE prochain geste à faire, déduit de l'état de l'essai.
 * L'étudiant·e fait toujours le geste; le guide ne fait que le montrer.
 */

/** Blocs de la rencontre 1 utilisés dans l'essai (onglet « Types »), retrouvés par leur titre dans le registre. */
export const BLOC_CONVERSION = /^rencontre1\/types\/[a-z]+-changement-de-type$/;
export const BLOC_PLUS = /^rencontre1\/types\/[a-z]+-polymorphisme-des-operateurs$/;

export type CleEtape =
  | "epinglerA"
  | "epinglerB"
  | "ouvrir"
  | "classerA"
  | "classerB"
  | "masquer"
  | "noter"
  | "cote"
  | "deplacer"
  | "consulter"
  | "rechercher";

export interface EtatEssai {
  ecran: "rencontre" | "feuille";
  mode: "organiser" | "consulter";
  aideMemoire: AideMemoire;
  /** Panneau ✂️ du bloc A ouvert. */
  masquageOuvert: boolean;
  /** Panneau 📝 du bloc A ouvert. */
  noteOuverte: boolean;
  /** Un bloc a été glissé ailleurs. */
  deplace: boolean;
  recherche: { terme: string; nb: number };
  /** Étapes terminées ou passées. */
  faites: ReadonlySet<CleEtape>;
  /** Écran étroit : les blocs ne se placent pas côte à côte. */
  etroit: boolean;
}

export interface EtapeEssai {
  /** Change à chaque nouveau geste. */
  cle: string;
  etape: CleEtape;
  numero: number;
  total: number;
  phase: string;
  titre: string;
  /** Textes en markdown. */
  consigne: string;
  /** Ce que le geste précédent a donné. */
  reussite?: string;
  /** Sélecteur CSS de l'élément à montrer, dans la zone d'essai. */
  cible: string;
  /** Étape facultative : bouton « Passer ». */
  passable?: boolean;
  /** Étape terminée par un bouton dans la bulle (actif quand `pret`). */
  bouton?: { texte: string; pret: boolean };
}

type Geste = Pick<EtapeEssai, "titre" | "consigne" | "cible" | "reussite" | "passable" | "bouton"> & { variante?: string };

const sectionDe = (a: AideMemoire, ref: string) => a.sections.find((s) => s.elements.some((e) => e.ref === ref));
const elementDe = (a: AideMemoire, ref: string): Element | undefined =>
  a.sections.flatMap((s) => s.elements).find((e) => e.ref === ref);

const PHASES: Record<CleEtape, string> = {
  epinglerA: "📌 Épingler",
  epinglerB: "📌 Épingler",
  ouvrir: "🗂️ Organiser",
  classerA: "🗂️ Organiser",
  classerB: "🗂️ Organiser",
  masquer: "🗂️ Organiser",
  noter: "🗂️ Organiser",
  cote: "🗂️ Organiser",
  deplacer: "🗂️ Organiser",
  consulter: "📖 Consulter",
  rechercher: "📖 Consulter",
};

const ordre = (etroit: boolean): CleEtape[] =>
  (Object.keys(PHASES) as CleEtape[]).filter((c) => !(etroit && c === "cote"));

/** L'étape est-elle terminée? Épingler et classer sont revérifiés : le guide y revient si un bloc est retiré. */
function terminee(cle: CleEtape, e: EtatEssai, a: string, b: string): boolean {
  const am = e.aideMemoire;
  const classe = (ref: string) => (sectionDe(am, ref)?.id ?? THEME_A_CLASSER) !== THEME_A_CLASSER;
  switch (cle) {
    case "epinglerA":
      return !!elementDe(am, a);
    case "epinglerB":
      return !!elementDe(am, b);
    case "classerA":
      return classe(a);
    case "classerB":
      return classe(b) && sectionDe(am, a) === sectionDe(am, b);
    default:
      return e.faites.has(cle);
  }
}

/** Le geste de l'étape vient-il d'être fait? (« noter » et « rechercher » se terminent par le bouton de la bulle.) */
export function gesteFait(cle: CleEtape, e: EtatEssai, a: string, b: string): boolean {
  const [blocA, blocB] = [elementDe(e.aideMemoire, a), elementDe(e.aideMemoire, b)];
  switch (cle) {
    case "ouvrir":
      return e.ecran === "feuille";
    case "masquer":
      return !!blocA?.masques.length && !e.masquageOuvert;
    case "cote":
      return !!blocA?.demi && !!blocB?.demi;
    case "deplacer":
      return e.deplace;
    case "consulter":
      return e.mode === "consulter";
    default:
      return false;
  }
}

function geste(cle: CleEtape, e: EtatEssai, a: string, b: string): Geste {
  const carte = (ref: string) => `[data-am-ref="${ref}"]`;
  const blocA = elementDe(e.aideMemoire, a);
  switch (cle) {
    case "epinglerA":
      return {
        titre: "Épinglez un premier bloc",
        consigne: "Ce bloc explique comment changer un type avec `str()` et `int()`. C'est utile à garder! Cliquez sur la punaise **📌**.",
        cible: `[data-am-id="${a}"]`,
      };
    case "epinglerB":
      return {
        titre: "Épinglez un deuxième bloc",
        reussite: "Bravo! Le ✅ indique que le bloc est dans votre aide-mémoire.",
        consigne: "Celui-ci montre que `+` additionne des nombres, mais **colle** des textes. Cliquez aussi sur sa punaise **📌**.",
        cible: `[data-am-id="${b}"]`,
      };
    case "ouvrir":
      return {
        titre: "Ouvrez votre aide-mémoire",
        reussite: "Le petit chiffre indique que 2 blocs attendent d'être classés.",
        consigne: "Cliquez sur **📌 Mon aide-mémoire**, ici, en haut de l'essai.",
        cible: '[data-guide="onglet-feuille"]',
      };
    case "classerA":
      return {
        titre: "Rangez le premier bloc",
        reussite: "Voici votre aide-mémoire. Vos 2 blocs sont arrivés dans « À classer ».",
        consigne: "Le site vous propose une section qui convient. Cliquez sur son nom, à côté de **Classer dans**.",
        cible: `${carte(a)} [data-guide="classer"]`,
      };
    case "classerB":
      if ((sectionDe(e.aideMemoire, b)?.id ?? THEME_A_CLASSER) !== THEME_A_CLASSER) {
        return {
          variante: "rejoindre",
          titre: "Regroupez les deux blocs",
          consigne: "Vos blocs sont dans deux sections différentes. Cliquez sur **📂** et choisissez la section de l'autre bloc.",
          cible: `${carte(b)} [data-guide="deplacer-vers"]`,
        };
      }
      return {
        titre: "Rangez le deuxième bloc",
        reussite: "La section a été créée, et le bloc y est rangé.",
        consigne: "Faites la même chose avec l'autre bloc, dans la **même section**.",
        cible: `${carte(b)} [data-guide="classer"]`,
      };
    case "masquer":
      if (!e.masquageOuvert) {
        return {
          titre: "Cachez ce qui est inutile",
          reussite: "Vos deux blocs sont rangés ensemble.",
          consigne: "Un bon aide-mémoire est court. Cliquez sur les ciseaux **✂️** du bloc « Changement de type ».",
          cible: `${carte(a)} [data-guide="masquer"]`,
        };
      }
      if (!blocA?.masques.length) {
        return {
          variante: "choisir",
          titre: "Choisissez quoi cacher",
          consigne: "« Voici quelques exemples, essayez-les… » : cette phrase ne vous aidera pas à l'examen. **Cliquez dessus.**",
          cible: `${carte(a)} .theme-admonition > div:last-child > :nth-child(2)`,
        };
      }
      return {
        variante: "terminer",
        titre: "Terminez",
        reussite: "La partie cachée devient pâle. Un autre clic dessus la ferait réapparaître : rien n'est perdu.",
        consigne: "Cliquez sur **Terminé**.",
        cible: `${carte(a)} [data-guide="masquage-termine"]`,
      };
    case "noter": {
      const note = blocA?.note.trim() ?? "";
      if (!e.noteOuverte && !note) {
        return {
          titre: "Ajoutez une note personnelle",
          reussite: "Le bloc va maintenant à l'essentiel.",
          consigne: "Cliquez sur **📝** pour écrire une note sous ce bloc.",
          cible: `${carte(a)} [data-guide="note"]`,
        };
      }
      return {
        variante: "ecrire",
        titre: "Écrivez votre note",
        consigne:
          'Notez une erreur à éviter, dans vos mots. Par exemple :\n\n> Piège : `"Âge : " + 18` plante! J\'écris `"Âge : " + str(18)`\n\nQuand vous avez fini, cliquez sur le bouton ci-dessous.',
        cible: `${carte(a)} textarea`,
        bouton: { texte: "Ma note est écrite ➜", pret: note.length > 0 },
      };
    }
    case "cote": {
      const cible = blocA?.demi ? b : a;
      return {
        variante: cible === a ? "a" : "b",
        titre: "Placez les blocs côte à côte",
        reussite: cible === a ? "Votre note est affichée sous le bloc. Vous l'aurez aussi à l'examen." : "Ce bloc occupe maintenant la moitié de la largeur.",
        consigne:
          cible === a
            ? "Pour voir plus de matière d'un coup d'œil, cliquez sur le bouton de **largeur** (les deux petits rectangles) de ce bloc."
            : "Cliquez sur le même bouton, dans l'autre bloc.",
        cible: `${carte(cible)} [data-guide="largeur"]`,
        passable: true,
      };
    }
    case "deplacer":
      return {
        titre: "Changez l'ordre des blocs",
        reussite: e.etroit ? "Votre note est affichée sous le bloc. Vous l'aurez aussi à l'examen." : e.faites.has("cote") && blocA?.demi ? "Vos deux blocs sont côte à côte." : undefined,
        consigne: `Placez la souris sur les points **⠿**, gardez le bouton de la souris **enfoncé**, glissez le bloc ${
          e.etroit ? "plus bas" : "par-dessus l'autre"
        }, puis relâchez.`,
        cible: `${carte(a)} [data-guide="poignee"]`,
        passable: true,
      };
    case "consulter":
      return {
        titre: "Voyez le résultat",
        reussite: "Votre aide-mémoire est organisé!",
        consigne: "Cliquez sur **📖 Consulter** pour le voir comme vous l'aurez à l'examen.",
        cible: '[data-guide="mode-consulter"]',
      };
    case "rechercher":
      return {
        titre: "Trouvez une information vite",
        reussite: "La phrase cachée a disparu et votre note est là. Dans ce mode, on ne peut rien modifier par accident.",
        consigne: "À l'examen, chaque minute compte. Écrivez `float` dans la case de recherche : seul le bloc qui contient ce mot reste affiché.",
        cible: '[data-guide="recherche"]',
        bouton: { texte: "J'ai vu le résultat ➜", pret: e.recherche.terme.length >= 3 && e.recherche.nb > 0 },
      };
  }
}

/** Prochain geste, ou null quand l'essai est terminé. */
export function prochaineEtape(e: EtatEssai, a: string, b: string): EtapeEssai | null {
  const etapes = ordre(e.etroit);
  const i = etapes.findIndex((c) => !terminee(c, e, a, b));
  if (i < 0) return null;
  const etape = etapes[i];
  const commun = { etape, numero: i + 1, total: etapes.length, phase: PHASES[etape] };

  // Mauvais écran ou mauvais mode : le guide ramène d'abord au bon endroit.
  const surRencontre = etape === "epinglerA" || etape === "epinglerB";
  if (surRencontre && e.ecran !== "rencontre") {
    return {
      ...commun,
      cle: `${etape}:retour`,
      titre: "Retournez à la rencontre 1",
      consigne: "Il manque un bloc dans votre aide-mémoire. Cliquez sur **📖 Rencontre 1** pour l'épingler.",
      cible: '[data-guide="onglet-rencontre"]',
    };
  }
  if (!surRencontre && etape !== "ouvrir") {
    if (e.ecran !== "feuille") {
      return {
        ...commun,
        cle: `${etape}:feuille`,
        titre: "Revenez à votre aide-mémoire",
        consigne: "Cliquez sur **📌 Mon aide-mémoire** pour continuer.",
        cible: '[data-guide="onglet-feuille"]',
      };
    }
    const mode = etape === "rechercher" ? "consulter" : "organiser";
    if (etape !== "consulter" && e.mode !== mode) {
      return {
        ...commun,
        cle: `${etape}:mode`,
        titre: mode === "organiser" ? "Revenez au mode Organiser" : "Revenez au mode Consulter",
        consigne: mode === "organiser" ? "Pour modifier vos blocs, cliquez sur **✏️ Organiser**." : "Cliquez sur **📖 Consulter** pour continuer.",
        cible: `[data-guide="mode-${mode}"]`,
      };
    }
  }

  const { variante, ...g } = geste(etape, e, a, b);
  return { ...commun, ...g, cle: variante ? `${etape}:${variante}` : etape };
}
