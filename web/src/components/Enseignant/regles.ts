/**
 * Calculs purs de l'écran 14 (règles de correction) : testés par ../Exercices/calculs.test.mjs.
 */

export interface TitreRegles {
  /** Numéro de ligne (1 = première). */
  ligne: number;
  niveau: 1 | 2 | 3;
  texte: string;
}

/** Titres Markdown (#, ##, ###) du fichier, hors blocs de code, pour la navigation de gauche. */
export function titresDe(texte: string): TitreRegles[] {
  const titres: TitreRegles[] = [];
  let dansCode = false;
  texte.split(/\r?\n/).forEach((brute, i) => {
    if (/^\s*```/.test(brute)) {
      dansCode = !dansCode;
      return;
    }
    if (dansCode) return;
    const m = /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(brute);
    if (m) titres.push({ ligne: i + 1, niveau: m[1].length as 1 | 2 | 3, texte: m[2] });
  });
  return titres;
}

/**
 * Lignes (début, fin, incluses) de la section qui contient cette ligne : du titre qui la précède jusqu'avant le titre
 * suivant (de n'importe quel niveau), comme le bloc surligné de la maquette 14. Avant le premier titre : null.
 */
export function sectionDe(titres: readonly TitreRegles[], ligne: number, nbLignes: number): { debut: number; fin: number; titre: TitreRegles } | null {
  let courant: TitreRegles | null = null;
  for (const t of titres) if (t.ligne <= ligne) courant = t;
  if (!courant) return null;
  const debut = courant.ligne;
  const suivant = titres.find((t) => t.ligne > debut);
  return { debut, fin: (suivant?.ligne ?? nbLignes + 1) - 1, titre: courant };
}

/** Numéro de ligne (1 = première) d'une position dans le texte. */
export function ligneDe(texte: string, position: number): number {
  let n = 1;
  for (let i = 0; i < position && i < texte.length; i += 1) if (texte[i] === "\n") n += 1;
  return n;
}

/** Position du début d'une ligne (1 = première). */
export function debutDeLigne(texte: string, ligne: number): number {
  let position = 0;
  for (let n = 1; n < ligne; n += 1) {
    const suivante = texte.indexOf("\n", position);
    if (suivante < 0) return texte.length;
    position = suivante + 1;
  }
  return position;
}
