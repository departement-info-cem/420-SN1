/**
 * Groupe et rencontre choisis dans les pages de « Mes groupes ». L'adresse décide (?groupe=…&rencontre=…); sans elle, le
 * dernier choix fait dans cet onglet, puis le choix par défaut de la page. Sans dépendance : testé avec Node.
 */
export const TOUS = "tous";
/** Valeur du paramètre « rencontre » pour toutes les rencontres. */
export const SESSION = "session";
export type Rencontre = number | typeof SESSION;

export interface Memoire {
  groupe?: string | null;
  rencontre?: string | null;
}

export interface Choix {
  groupe: string;
  /** Faux : valeur par défaut de la page, à ne pas retenir pour les autres pages. */
  groupeChoisi: boolean;
  rencontre: Rencontre;
  /** Faux : aucun choix; la page peut remplacer « toute la session » par sa propre valeur par défaut. */
  rencontreChoisie: boolean;
}

function groupeValide(g: string | null | undefined, groupes: readonly string[]): string | undefined {
  if (g === TOUS) return groupes.length > 1 ? TOUS : undefined;
  return g && groupes.includes(g) ? g : undefined;
}

function rencontreValide(r: string | null | undefined, rencontres: readonly number[]): Rencontre | undefined {
  if (r === SESSION) return SESSION;
  return r && rencontres.includes(Number(r)) ? Number(r) : undefined;
}

/** `parDefaut` : groupe affiché sans aucun choix (TOUS dans Étudiant·es); sinon, le premier. */
export function resoudreChoix(search: string, memoire: Memoire, groupes: readonly string[], rencontres: readonly number[], parDefaut?: string): Choix {
  const p = new URLSearchParams(search);
  const groupe = groupeValide(p.get("groupe"), groupes) ?? groupeValide(memoire.groupe, groupes);
  const rencontre = rencontreValide(p.get("rencontre"), rencontres) ?? rencontreValide(memoire.rencontre, rencontres);
  return {
    groupe: groupe ?? groupeValide(parDefaut, groupes) ?? groupes[0],
    groupeChoisi: groupe !== undefined,
    rencontre: rencontre ?? SESSION,
    rencontreChoisie: rencontre !== undefined,
  };
}

/** Sans groupe ou sans rencontre choisis : absents de l'adresse. */
export function adresseChoix(page: string, groupe?: string, rencontre?: Rencontre): string {
  const p = new URLSearchParams();
  if (groupe !== undefined) p.set("groupe", groupe);
  if (rencontre !== undefined) p.set("rencontre", String(rencontre));
  const parametres = p.toString();
  return `/mon-espace/${page}${parametres && `?${parametres}`}`;
}
