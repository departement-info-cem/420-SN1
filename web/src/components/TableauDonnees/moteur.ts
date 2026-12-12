/**
 * Mini-moteur « façon Pandas » pour illustrer les opérations de base sur un petit tableau :
 * filtrer, trier, sélectionner des colonnes, garder les n premières lignes.
 *
 * Il ne remplace pas Pandas : il sert à montrer, dans les pages du cours, ce que chaque opération
 * fait aux lignes et aux colonnes, et à produire le code Pandas équivalent.
 * Les résultats des exemples de la rencontre 11 ont été vérifiés avec pandas 2.3
 * sur static/ressources/csv/elements_extrait.csv.
 */

/** null représente une valeur manquante (NaN), une case vide dans le fichier CSV. */
export type Valeur = string | number | null;

export type Ligne = { index: number; valeurs: Record<string, Valeur> };

export type Table = {
  colonnes: string[];
  /** Colonnes de nombres à virgule (float64). */
  decimales?: string[];
  lignes: Ligne[];
};

export type Comparateur = ">" | "<" | ">=" | "<=" | "==" | "!=";

export type Condition = { colonne: string; op: Comparateur; valeur: Valeur };

export type Operation =
  | { type: "filtre"; conditions: Condition[]; lien?: "&" | "|" }
  | { type: "tri"; colonne: string; decroissant?: boolean }
  | { type: "colonnes"; colonnes: string[] }
  | { type: "head"; n: number };

/** Erreur levée quand une opération utilise une colonne absente (comme le KeyError de Pandas). */
export class ErreurColonne extends Error {
  colonne: string;
  constructor(colonne: string) {
    super(`KeyError: '${colonne}'`);
    this.colonne = colonne;
  }
}

function construire(colonnes: string[], decimales: string[], brut: Valeur[][]): Table {
  return {
    colonnes,
    decimales,
    lignes: brut.map((v, i) => ({ index: i, valeurs: Object.fromEntries(colonnes.map((c, j) => [c, v[j]])) })),
  };
}

/** Les 8 éléments de elements_extrait.csv. */
export const ELEMENTS: Table = construire(
  ["numero", "symbole", "nom", "masse_atomique", "etat", "famille", "point_fusion_C", "electronegativite"],
  ["masse_atomique", "point_fusion_C", "electronegativite"],
  [
    [1, "H", "Hydrogène", 1.008, "Gaz", "Non-métal", -259.16, 2.2],
    [8, "O", "Oxygène", 15.999, "Gaz", "Non-métal", -218.79, 3.44],
    [11, "Na", "Sodium", 22.99, "Solide", "Métal alcalin", 97.79, 0.93],
    [17, "Cl", "Chlore", 35.45, "Gaz", "Halogène", -101.5, 3.16],
    [18, "Ar", "Argon", 39.948, "Gaz", "Gaz noble", -189.34, null],
    [26, "Fe", "Fer", 55.845, "Solide", "Métal de transition", 1538.0, 1.83],
    [35, "Br", "Brome", 79.904, "Liquide", "Halogène", -7.2, 2.96],
    [80, "Hg", "Mercure", 200.59, "Liquide", "Métal de transition", -38.83, 2.0],
  ],
);

export const JEUX: Record<string, Table> = { elements: ELEMENTS };

function verifierColonne(table: Table, colonne: string) {
  if (!table.colonnes.includes(colonne)) throw new ErreurColonne(colonne);
}

/** Comme Pandas : une comparaison avec NaN est fausse, sauf != qui est vraie. */
export function evaluer(ligne: Ligne, c: Condition): boolean {
  const a = ligne.valeurs[c.colonne];
  const b = c.valeur;
  if (a === null || b === null) return c.op === "!=";
  switch (c.op) {
    case ">": return a > b;
    case "<": return a < b;
    case ">=": return a >= b;
    case "<=": return a <= b;
    case "==": return a === b;
    case "!=": return a !== b;
  }
}

/** Valeur du masque (True / False) pour chaque ligne. */
export function masque(table: Table, op: Extract<Operation, { type: "filtre" }>): boolean[] {
  op.conditions.forEach((c) => verifierColonne(table, c.colonne));
  return table.lignes.map((l) => {
    const res = op.conditions.map((c) => evaluer(l, c));
    return op.lien === "|" ? res.some(Boolean) : res.every(Boolean);
  });
}

export function appliquer(table: Table, op: Operation): Table {
  switch (op.type) {
    case "filtre": {
      const m = masque(table, op);
      return { ...table, lignes: table.lignes.filter((_, i) => m[i]) };
    }
    case "tri": {
      verifierColonne(table, op.colonne);
      const signe = op.decroissant ? -1 : 1;
      // Tri stable; les valeurs manquantes vont à la fin, dans les deux sens (comme Pandas).
      const lignes = [...table.lignes].sort((x, y) => {
        const a = x.valeurs[op.colonne];
        const b = y.valeurs[op.colonne];
        if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
        return a < b ? -signe : a > b ? signe : 0;
      });
      return { ...table, lignes };
    }
    case "colonnes": {
      op.colonnes.forEach((c) => verifierColonne(table, c));
      return { ...table, colonnes: [...op.colonnes] };
    }
    case "head":
      return { ...table, lignes: table.lignes.slice(0, op.n) };
  }
}

export function appliquerTout(table: Table, ops: Operation[] = []): Table {
  return ops.reduce(appliquer, table);
}

function litteral(v: Valeur): string {
  if (v === null) return "np.nan";
  return typeof v === "number" ? String(v) : `"${v}"`;
}

export function codeCondition(c: Condition, df: string): string {
  return `${df}["${c.colonne}"] ${c.op} ${litteral(c.valeur)}`;
}

/** Expression du masque, ex. df["etat"] == "Gaz" ou (df["etat"] == "Gaz") & (df["masse_atomique"] > 20). */
export function codeMasque(op: Extract<Operation, { type: "filtre" }>, df: string): string {
  if (op.conditions.length === 1) return codeCondition(op.conditions[0], df);
  return op.conditions.map((c) => `(${codeCondition(c, df)})`).join(` ${op.lien ?? "&"} `);
}

/** Code Pandas de l'opération appliquée au DataFrame nommé df. */
export function codeOperation(op: Operation, df: string): string {
  switch (op.type) {
    case "filtre": return `${df}[${codeMasque(op, df)}]`;
    case "tri": return `${df}.sort_values(by="${op.colonne}"${op.decroissant ? ", ascending=False" : ""})`;
    case "colonnes": return `${df}[[${op.colonnes.map((c) => `"${c}"`).join(", ")}]]`;
    case "head": return `${df}.head(${op.n})`;
  }
}

const MOTS: Record<Comparateur, string> = { ">": ">", "<": "<", ">=": "≥", "<=": "≤", "==": "=", "!=": "≠" };

/** Verbe de l'opération (Filtrer, Trier…). */
export function verbeOperation(op: Operation): string {
  return { filtre: "Filtrer", tri: "Trier", colonnes: "Sélectionner", head: "Garder" }[op.type];
}

/** Description courte de l'opération, en mots. */
export function libelleOperation(op: Operation): string {
  switch (op.type) {
    case "filtre":
      return "garder les lignes où " + op.conditions.map((c) => `${c.colonne} ${MOTS[c.op]} ${c.valeur}`).join(op.lien === "|" ? " OU " : " ET ");
    case "tri":
      return `par ${op.colonne}, ${op.decroissant ? "du plus grand au plus petit" : "du plus petit au plus grand"}`;
    case "colonnes":
      return `les colonnes ${op.colonnes.join(", ")}`;
    case "head":
      return `les ${op.n} premières lignes`;
  }
}

function nbDecimales(v: number): number {
  const s = String(v);
  return s.includes(".") ? s.split(".")[1].length : 0;
}

/**
 * Affichage d'une valeur :
 * - « csv » : comme dans le fichier (mode Data de PyCharm) : 1538.0, -7.2, case vide pour NaN;
 * - « pandas » : comme print(df) : même nombre de décimales dans toute la colonne, NaN.
 */
export function formater(table: Table, colonne: string, v: Valeur, style: "csv" | "pandas"): string {
  if (v === null) return style === "csv" ? "" : "NaN";
  if (typeof v !== "number") return v;
  if (!table.decimales?.includes(colonne)) return String(v);
  if (style === "csv") return Number.isInteger(v) ? v.toFixed(1) : String(v);
  const max = Math.max(
    1,
    ...table.lignes.map((l) => l.valeurs[colonne]).filter((x): x is number => typeof x === "number").map(nbDecimales),
  );
  return v.toFixed(Math.min(max, 6));
}
