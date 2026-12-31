import { substituer } from "../ExecutionPasAPas/trace";
import {
  colonnesDe,
  estLigneDefinition,
  ligneAttendue,
  lignesUtiles,
  normAffichage,
  normContexte,
  normLigne,
  normValeur,
  normVariable,
  porteeDuCode,
  type LigneSaisie,
  type PorteeSaisie,
} from "./correction";
import { nomsDuCode } from "./noms";
import type { TraceExercice } from "./types";

/**
 * Guide pas à pas : LE prochain geste à faire, déduit seulement de l'état du tableau. Il n'y a pas de position à
 * retenir : le guide peut être ouvert en tout temps, et revient de lui-même sur une case effacée ou erronée.
 * L'étudiant·e fait toujours l'action; `reponse` n'est montrée que sur demande.
 */

/** Élément de l'interface montré par la flèche. */
export type CibleGuide =
  /** Ligne du code à cliquer; `r` : ligne du tableau active, pour que le numéro aille au bon endroit. */
  | { type: "code"; ligne: number; r: number }
  | { type: "entete"; id: string }
  | { type: "ajouterVariable" }
  | { type: "case"; r: number; c: number }
  | { type: "supprimerLigne"; r: number }
  | { type: "valider" };

export interface EtapeGuide {
  /** Identifiant stable de l'étape (réponses consultées, changement d'étape). */
  cle: string;
  cible: CibleGuide;
  phase: "colonnes" | "lignes" | "fin";
  /** Étape de l'exécution en cours (0 = première). */
  numero: number;
  titre: string;
  /** Textes en markdown. */
  consigne: string;
  /** Ce qui vient d'être réussi : explication de la ligne précédente. */
  reussite?: string;
  /** La case contient une réponse inexacte. */
  erreur?: string;
  indice?: string;
  reponse?: string;
}

/** Le guide est écrit pour les traces simplifiées (R01) : tout le code est dans la portée globale. */
export const guideOffert = (trace: TraceExercice): boolean => trace.portees.length === 1 && trace.portees[0].nom === "globale" && trace.etapes.length > 0;

const enCode = (s: string) => "`" + s.replace(/`/g, "'") + "`";

export function prochaineEtape(trace: TraceExercice, code: string, portees: PorteeSaisie[], lignes: LigneSaisie[]): EtapeGuide {
  const lignesCode = code.split("\n");
  const texte = (n: number) => (lignesCode[n - 1] ?? "").trim();
  const etapes = trace.etapes.map((e) => ligneAttendue(trace, e));
  const attendues = colonnesDe(trace).map((c) => c.variable);

  /* ─── 1. Les colonnes ─── */

  const commun = { phase: "colonnes" as const, numero: 0 };
  const portee = portees.find((p) => normContexte(p.nom) === "globale") ?? portees[0];
  if (normContexte(portee.nom) !== "globale") {
    return {
      ...commun,
      cle: "portee",
      cible: { type: "entete", id: portee.id },
      titre: "Nommer la portée",
      consigne: "Cliquez ici et choisissez la **portée** des variables. Tout le code est à l'extérieur de toute fonction.",
      reponse: "Choisissez `globale`.",
    };
  }
  const nommees = portee.variables.map((v) => normVariable(v.nom)).filter(Boolean);
  const manquante = attendues.find((v) => !nommees.includes(v));
  if (manquante) {
    // Première ligne où la variable reçoit une valeur : c'est là qu'on la trouve dans le code.
    const k = attendues.indexOf(manquante);
    const creation = Number(etapes.find((e) => e.valeurs[k] !== "")?.ligne ?? 0);
    const connues = porteeDuCode(nomsDuCode(code), "globale")?.variables ?? [];
    const vide = portee.variables.find((v) => !connues.includes(normVariable(v.nom)));
    const premiere = nommees.length === 0;
    if (!vide) {
      return {
        ...commun,
        cle: `colonne-${manquante}`,
        cible: { type: "ajouterVariable" },
        titre: "Ajouter une colonne",
        consigne: "Il reste au moins une variable sans colonne. Cliquez sur **＋ var** pour lui en ajouter une.",
      };
    }
    return {
      ...commun,
      cle: `variable-${manquante}`,
      cible: { type: "entete", id: vide.id },
      titre: premiere ? "Nommer la première variable" : "Nommer la variable suivante",
      consigne: premiere
        ? "Il faut **une colonne par variable**. Une variable est créée quand un nom apparaît **à gauche d'un `=`**. Trouvez la première dans le code, puis cliquez ici pour la choisir."
        : "Quel est le prochain **nouveau** nom à gauche d'un `=`? Un nom qui revient plus bas garde la même colonne.",
      indice: creation ? `Regardez la ligne ${creation} du code.` : undefined,
      reponse: `Choisissez ${enCode(manquante)}.`,
    };
  }

  /* ─── 2. Les lignes exécutées ─── */

  // Les lignes import, def… notées sont acceptées par la correction : le guide les saute.
  const places = lignes.map((_, i) => i).filter((i) => !estLigneDefinition(lignesCode, lignes[i].ligne));
  const idColonne = attendues.map((nom) => portee.variables.find((v) => normVariable(v.nom) === nom)!.id);
  const toutes = portees.flatMap((p) => p.variables.map((v) => v.id));

  for (let i = 0; i < etapes.length; i++) {
    const a = etapes[i];
    const prec = etapes[i - 1];
    const n = Number(a.ligne);
    const etape = { phase: "lignes" as const, numero: i };
    const r = places[i];
    const l: LigneSaisie | undefined = lignes[r];

    if (!l || !normLigne(l.ligne)) {
      return {
        ...etape,
        cle: `l${i}-ligne`,
        cible: { type: "code", ligne: n, r: l ? r : lignes.length - 1 },
        reussite: i > 0 ? trace.etapes[i - 1].explication : undefined,
        titre: i === 0 ? "Exécuter la première ligne" : "Passer à la ligne suivante",
        consigne:
          i === 0
            ? `Jouez le rôle de Python : il exécute le code **une ligne à la fois**, de haut en bas.${n > 1 ? " Il ignore les commentaires et les lignes vides." : ""} Cliquez sur la première ligne exécutée pour la noter dans **# ligne**.`
            : i === 1
              ? "La première ligne est terminée. Cliquez sur la ligne que Python exécute ensuite : une nouvelle ligne s'ajoute au tableau."
              : "Cliquez sur la ligne que Python exécute ensuite.",
      };
    }
    if (normLigne(l.ligne) !== a.ligne) {
      return {
        ...etape,
        cle: `l${i}-numero`,
        cible: { type: "case", r, c: 0 },
        titre: "Vérifier le numéro de ligne",
        consigne: "Une ligne du tableau par ligne exécutée, dans l'ordre. Corrigez le numéro ici.",
        erreur: `Python n'exécute pas la ligne ${normLigne(l.ligne)} à ce moment-ci.`,
        reponse: `Écrivez \`${n}\`.`,
      };
    }
    if (normContexte(l.contexte) !== normContexte(a.contexte)) {
      return {
        ...etape,
        cle: `l${i}-contexte`,
        cible: { type: "case", r, c: 1 },
        titre: "Indiquer le contexte",
        consigne: "Où se trouve cette ligne de code? Pour l'instant, tout le code est **à l'extérieur de toute fonction**. Cliquez ici et choisissez le contexte.",
        reponse: "Choisissez `globale`.",
      };
    }

    // D'abord ce que la ligne change, puis ce qui devait être recopié ou laissé vide.
    const change = (k: number) => a.valeurs[k] !== "" && a.valeurs[k] !== (prec?.valeurs[k] ?? "");
    const fausses = attendues.map((_, k) => k).filter((k) => normValeur(l.valeurs[idColonne[k]] ?? "") !== normValeur(a.valeurs[k]));
    const k = fausses.find(change) ?? fausses[0];
    if (k !== undefined) {
      const nom = enCode(attendues[k]);
      const saisie = (l.valeurs[idColonne[k]] ?? "").trim();
      const avant = prec?.valeurs[k] ?? "";
      const cible = { type: "case" as const, r, c: toutes.indexOf(idColonne[k]) + 2 };
      if (a.valeurs[k] === "") {
        return {
          ...etape,
          cle: `l${i}-vide-${attendues[k]}`,
          cible,
          titre: "Laisser la case vide",
          consigne: `Après la ligne ${n}, ${nom} n'existe pas encore. Effacez cette valeur : la case vide apparaît barrée.`,
        };
      }
      if (!change(k)) {
        return {
          ...etape,
          cle: `l${i}-copie-${attendues[k]}`,
          cible,
          titre: "Recopier une valeur",
          consigne: `La ligne ${n} ne modifie pas ${nom} : sa valeur reste **la même que sur la ligne du dessus**. Recopiez-la ici.`,
          reponse: `Écrivez ${enCode(a.valeurs[k])}.`,
        };
      }
      const droite = texte(n).match(new RegExp(`^${attendues[k]}\\s*=(?!=)\\s*(.+)$`))?.[1];
      const calcul = droite && substituer(droite, (v) => prec?.valeurs[attendues.indexOf(v)] || null);
      return {
        ...etape,
        cle: `l${i}-valeur-${attendues[k]}`,
        cible,
        titre: avant ? `Modifier ${attendues[k]}` : `Remplir ${attendues[k]}`,
        consigne: avant
          ? `${enCode(texte(n))}\n\nLa variable ${nom} existe déjà : sa valeur est **remplacée**. Calculez la partie à droite du \`=\` et écrivez la nouvelle valeur ici.`
          : `${enCode(texte(n))}\n\nQuelle valeur contient ${nom} **après** cette ligne? Écrivez-la ici.${i === 0 && attendues.length > 1 ? " Les autres variables n'existent pas encore : leurs cases restent vides." : ""}`,
        erreur: saisie && normValeur(saisie) !== normValeur(avant) ? `${enCode(saisie)} n'est pas la bonne valeur. ${calcul ? "Refaites le calcul." : "Relisez la ligne de code."}` : undefined,
        indice: calcul
          ? `Remplacez chaque variable par sa valeur sur la ligne du dessus : ${enCode(calcul)}.`
          : droite && !/[A-Za-z_(]/.test(droite.replace(/(["']).*?\1/g, ""))
            ? "La valeur est écrite à droite du `=`."
            : "Calculez la partie à droite du `=`, avec les valeurs de la ligne du dessus.",
        reponse: `Écrivez ${enCode(a.valeurs[k])}.`,
      };
    }

    if (normAffichage(l.affichage) !== normAffichage(a.affichage)) {
      if (!a.affichage) {
        return {
          ...etape,
          cle: `l${i}-sans-affichage`,
          cible: { type: "case", r, c: toutes.length + 2 },
          titre: "Laisser l'affichage vide",
          consigne: `La ligne ${n} n'affiche rien : il n'y a pas de \`print\`. Effacez cette case.`,
        };
      }
      return {
        ...etape,
        cle: `l${i}-affichage`,
        cible: { type: "case", r, c: toutes.length + 2 },
        titre: "Écrire l'affichage",
        consigne: `${enCode(texte(n))}\n\nUn \`print\` ne change aucune variable, mais affiche du texte dans la console. Écrivez **exactement** ce qui apparaît, sans guillemets.`,
        erreur: l.affichage.trim() ? "Ce n'est pas exactement ce qui s'affiche. Vérifiez les espaces et la ponctuation." : undefined,
        indice: /^print\(\s*f["']/.test(texte(n))
          ? "Remplacez chaque `{…}` par la valeur de la variable et gardez le reste du texte tel quel, sans le `f` ni les guillemets."
          : /^print\(\s*["']/.test(texte(n))
            ? "Recopiez le texte entre les guillemets, sans les guillemets."
            : "Trouvez d'abord la valeur de ce qui est entre les parenthèses du `print` : c'est elle qui s'affiche.",
        reponse: `Écrivez ${enCode(a.affichage)}.`,
      };
    }
  }

  /* ─── 3. La fin ─── */

  const fin = { phase: "fin" as const, numero: etapes.length - 1 };
  const enTrop = places.slice(etapes.length).find((r) => lignesUtiles([lignes[r]]).length > 0);
  if (enTrop !== undefined) {
    return {
      ...fin,
      cle: `en-trop-${enTrop}`,
      cible: { type: "supprimerLigne", r: enTrop },
      titre: "Retirer la ligne en trop",
      consigne: "Le programme est déjà terminé à ce moment-ci. Supprimez cette ligne avec **✕**.",
    };
  }
  return {
    ...fin,
    cle: "valider",
    cible: { type: "valider" },
    reussite: trace.etapes[etapes.length - 1].explication,
    titre: "Valider la trace",
    consigne: "Il ne reste plus de ligne à exécuter : votre trace est complète! Cliquez sur **Valider ma trace**, puis lancez le code pour revoir l'exécution.",
  };
}
