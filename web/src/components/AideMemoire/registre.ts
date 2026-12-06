import type { ComponentType } from "react";
import { SUGGESTIONS } from "@site/src/data/aideMemoire";
// Généré à chaque compilation par plugins/aide-memoire (dossier ignoré par git).
// @ts-ignore : module JavaScript généré
import { blocs as blocsGeneres, pages as pagesGenerees } from "@site/docs/_aidememoire/registre";

export interface InfoBloc {
  page: string;
  type: string;
  titre?: string;
  langage?: string;
  onglet?: string;
  ongletLabel?: string;
  charger: () => Promise<{ default: ComponentType }>;
}

export interface InfoPage {
  titre: string;
  url: string;
}

export const blocs = blocsGeneres as Record<string, InfoBloc>;
export const pages = pagesGenerees as Record<string, InfoPage>;

/** Ancre du bloc dans sa rencontre (voir BlocEpinglable). */
export const ancreBloc = (ref: string) => `am-${ref}`;

/** Lien vers le bloc dans sa rencontre : bon onglet et, si ref est donné, défilement jusqu'au bloc. */
export function urlSource(info: InfoBloc, ref?: string): string | undefined {
  const page = pages[info.page];
  if (!page) return undefined;
  const url = info.onglet ? `${page.url}?onglet=${encodeURIComponent(info.onglet)}` : page.url;
  return ref ? `${url}#${ancreBloc(ref)}` : url;
}

/** « 5 - 🔄 For, zip et try/except › for / range » */
export function libelleSource(info: InfoBloc): string {
  const page = pages[info.page]?.titre ?? info.page;
  return info.ongletLabel ? `${page} › ${info.ongletLabel}` : page;
}

/** Thème suggéré pour un bloc (selon son onglet d'origine), ou undefined. */
export function themeSuggere(ref: string): string | undefined {
  const info = blocs[ref];
  return info?.onglet ? SUGGESTIONS[`${info.page}/${info.onglet}`] : undefined;
}
