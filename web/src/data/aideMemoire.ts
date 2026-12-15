/**
 * Configuration de l'aide-mémoire personnalisé (page /aidememoire/mon-aide-memoire).
 *
 * Les titres de section sont choisis dans cette liste : aucun texte libre n'apparaît sur la feuille
 * d'examen. Pour ajouter un thème, ajouter une entrée (la clé ne doit plus changer une fois utilisée).
 */
export const THEME_A_CLASSER = "a-classer";

/**
 * Ordre de la liste = ordre de la matière dans le cours (utilisé par « Trier selon l'ordre du cours »).
 * La couleur sert de repère visuel (bordure de la section, pastille du sommaire).
 */
export const THEMES: ReadonlyArray<{ cle: string; label: string; couleur: string }> = [
  { cle: THEME_A_CLASSER, label: "📥 À classer", couleur: "#8a8f98" },
  { cle: "bases", label: "🔤 Variables, types et opérateurs", couleur: "#3b82f6" },
  { cle: "fstring", label: "💬 Affichage et f-strings", couleur: "#06b6d4" },
  { cle: "listes", label: "📚 Listes et tuples", couleur: "#8b5cf6" },
  { cle: "fonctions", label: "⚙️ Fonctions", couleur: "#f59e0b" },
  { cle: "conditions", label: "🔍 Conditions", couleur: "#ec4899" },
  { cle: "boucles", label: "🔄 Boucles", couleur: "#22c55e" },
  { cle: "erreurs", label: "🛡️ Exceptions et validation", couleur: "#ef4444" },
  { cle: "dict-set", label: "🗃️ Dictionnaires et ensembles", couleur: "#a855f7" },
  { cle: "fichiers", label: "🗂️ Fichiers (texte, CSV, JSON)", couleur: "#d97706" },
  { cle: "matplotlib", label: "📊 Matplotlib", couleur: "#0ea5e9" },
  { cle: "numpy", label: "🔢 NumPy", couleur: "#4f7cff" },
  { cle: "pandas", label: "🐼 Pandas", couleur: "#14b8a6" },
  { cle: "ia", label: "🤖 IA et apprentissage automatique", couleur: "#e879f9" },
  { cle: "outils", label: "🛠️ Outils (PyCharm, débogueur, Git)", couleur: "#64748b" },
  { cle: "autre", label: "📌 Autre", couleur: "#94a3b8" },
];

const tous = (page: string, onglets: string[], theme: string) =>
  Object.fromEntries(onglets.map((o) => [`${page}/${o}`, theme]));

/**
 * Thème suggéré pour un bloc selon son onglet d'origine (« rencontreN/onglet »).
 * Simple suggestion affichée dans « À classer » : l'étudiant reste libre de classer autrement.
 * Un onglet absent de cette table n'a pas de suggestion.
 */
export const SUGGESTIONS: Readonly<Record<string, string>> = {
  ...tous("rencontre1", ["code", "expressions", "operateurs", "types", "variables"], "bases"),
  ...tous("rencontre1", ["pycharm", "github", "venv"], "outils"),
  ...tous("rencontre1", ["intro", "apercu"], "autre"),
  ...tous("rencontre2", ["script", "precision-flottants"], "bases"),
  ...tous("rencontre2", ["debug", "trace"], "outils"),
  ...tous("rencontre2", ["fonctions", "modules"], "fonctions"),
  ...tous("rencontre2", ["fstring"], "fstring"),
  ...tous("rencontre2", ["liste"], "listes"),
  ...tous("rencontre2", ["matplotlib"], "matplotlib"),
  ...tous(
    "rencontre3",
    ["intro", "parametres", "retour", "portee", "DRY", "modules", "pile", "param-fonction", "recusivite"],
    "fonctions"
  ),
  ...tous("rencontre3", ["tuple"], "listes"),
  ...tous("rencontre3", ["set"], "dict-set"),
  ...tous("rencontre3", ["comments"], "bases"),
  ...tous("rencontre4", ["expressions", "if", "elif", "else", "comparaison", "imbrication", "match"], "conditions"),
  ...tous("rencontre4", ["exceptions-validation"], "erreurs"),
  ...tous("rencontre4", ["affectation"], "bases"),
  ...tous("rencontre4", ["while"], "boucles"),
  ...tous("rencontre4", ["trace"], "outils"),
  ...tous("rencontre5", ["for", "zip", "forif", "forfor", "break"], "boucles"),
  ...tous("rencontre5", ["dict"], "dict-set"),
  ...tous("rencontre5", ["input"], "fstring"),
  ...tous("rencontre5", ["try-except"], "erreurs"),
  ...tous("rencontre5", ["DRY"], "fonctions"),
  ...tous("rencontre5", ["trace"], "outils"),
  ...tous("rencontre9", ["enumerate"], "boucles"),
  ...tous("rencontre9", ["compacte"], "conditions"),
  ...tous("rencontre9", ["listcomp"], "listes"),
  ...tous("rencontre9", ["fichier", "texte", "csv", "json"], "fichiers"),
  ...tous("rencontre9", ["matplotlib"], "matplotlib"),
  ...tous(
    "rencontre10",
    ["numpy", "numpy-tableaux", "numpy-vectorise", "numpy-bornes", "numpy-conditions", "restructurer-sauvegarder"],
    "numpy"
  ),
  ...tous("rencontre10", ["matplotlib"], "matplotlib"),
  ...tous(
    "rencontre11",
    [
      "data", "pandas", "pandasfiltrer", "pandastrier", "pandasselectionner", "pandasparcourir",
      "pandasordre", "pandasnettoyer", "pandastransformer", "pandasgrouper", "pandasvisualiser",
    ],
    "pandas"
  ),
  ...tous("rencontre12", ["ia", "ml", "dl", "ecologisation", "learn"], "ia"),
};

/** Garde-fou technique sur la longueur d'une note (protège le stockage du navigateur ; non affiché). */
export const NOTE_MAX = 10000;
