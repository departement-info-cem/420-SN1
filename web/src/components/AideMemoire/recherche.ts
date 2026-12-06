/**
 * Recherche dans l'aide-mémoire : comparaison sans accents ni majuscules, et surlignage des
 * occurrences avec l'API CSS Custom Highlight (le contenu des blocs n'est jamais modifié).
 * Le style du surlignage est dans src/css/custom.css (::highlight(am-recherche)).
 */

const NOM_SURLIGNAGE = "am-recherche";
const NOM_COURANT = "am-recherche-courant";

/** Texte normalisé, et pour chaque caractère normalisé, sa position dans le texte d'origine. */
function normaliserAvecIndex(texte: string): { texte: string; index: number[] } {
  let resultat = "";
  const index: number[] = [];
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    for (const _ of c) index.push(i);
    resultat += c;
  }
  return { texte: resultat, index };
}

/** « Élément » → « element » */
export function normaliserTexte(texte: string): string {
  return normaliserAvecIndex(texte).texte;
}

type RegistreSurlignage = { set(nom: string, h: unknown): void; delete(nom: string): void };

function registre(): RegistreSurlignage | null {
  const highlights = (globalThis.CSS as unknown as { highlights?: RegistreSurlignage } | undefined)?.highlights;
  return highlights && typeof (globalThis as { Highlight?: unknown }).Highlight === "function" ? highlights : null;
}

/** Surligne les occurrences du terme (déjà normalisé) dans les zones données et les retourne, dans l'ordre du document. */
export function surligner(zones: Element[], terme: string): Range[] {
  const reg = registre();
  const plages: Range[] = [];
  for (const zone of zones) {
    const parcours = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
    for (let noeud = parcours.nextNode() as Text | null; noeud; noeud = parcours.nextNode() as Text | null) {
      const { texte, index } = normaliserAvecIndex(noeud.data);
      for (let pos = texte.indexOf(terme); pos >= 0; pos = texte.indexOf(terme, pos + terme.length)) {
        const plage = new Range();
        plage.setStart(noeud, index[pos]);
        plage.setEnd(noeud, index[pos + terme.length - 1] + 1);
        plages.push(plage);
      }
    }
  }
  if (reg) reg.set(NOM_SURLIGNAGE, new (constructeur())(...plages));
  return plages;
}

function constructeur() {
  return (globalThis as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight;
}

/** Met en évidence l'occurrence courante (aucune si null). */
export function surlignerCourant(plage: Range | null): void {
  const reg = registre();
  if (!reg) return;
  if (plage) reg.set(NOM_COURANT, new (constructeur())(plage));
  else reg.delete(NOM_COURANT);
}

export function effacerSurlignage(): void {
  registre()?.delete(NOM_SURLIGNAGE);
  registre()?.delete(NOM_COURANT);
}
