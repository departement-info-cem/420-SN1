import { substituer } from "../ExecutionPasAPas/trace";
import {
  analyserPile,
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
  | { type: "ajouterVariable"; portee: string }
  | { type: "ajouterPortee" }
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

/** Le guide explique les séquences, les fonctions, les conditions et les boucles, mais pas les autres structures. */
export const guideOffert = (trace: TraceExercice): boolean =>
  trace.etapes.length > 0 && !/^\s*(try|raise|with|class|match\s.*:)/m.test(trace.code);

const enCode = (s: string) => "`" + s.replace(/`/g, "'") + "`";

/** Ligne `def` d'une fonction et ses paramètres. */
function definition(lignesCode: string[], fonction: string): { ligne: number; parametres: string[] } | null {
  for (let i = 0; i < lignesCode.length; i++) {
    const m = lignesCode[i].match(/^\s*def\s+(\w+)\s*\(([^)]*)\)/);
    if (m?.[1] !== fonction) continue;
    return { ligne: i + 1, parametres: m[2].split(",").map((p) => p.split(/[:=]/)[0].replace(/^\*+/, "").trim()).filter(Boolean) };
  }
  return null;
}

const retrait = (ligne: string) => ligne.match(/^\s*/)![0].length;

/** La ligne `m` est-elle dans le bloc de l'en-tête `n` (`if`, `while`, `for`…)? Numéros à partir de 1. */
const dansBloc = (lignesCode: string[], n: number, m: number): boolean =>
  m > n && lignesCode.slice(n, m).every((l) => !l.trim() || retrait(l) > retrait(lignesCode[n - 1]));

/** Pourquoi Python passe de la ligne `de` à la ligne `a` (même contexte), s'il y a une condition ou une boucle en jeu. */
function deplacement(lignesCode: string[], de: number, a: number, evaluer: (expr: string) => string | null): { titre: string; consigne: string } | null {
  const texte = (n: number) => (lignesCode[n - 1] ?? "").trim();
  const entre = dansBloc(lignesCode, de, a);
  const [, mot, condition] = texte(de).match(/^(if|elif|while)\b\s*(.+?)\s*:/) ?? [];
  if (mot) {
    const calcul = evaluer(condition);
    const resultat = `${enCode(condition)}${calcul ? `, donc ${enCode(calcul)},` : ""} vaut ${entre ? "`True`" : "`False`"}`;
    if (entre) return { titre: mot === "while" ? "Entrer dans la boucle" : "Entrer dans le bloc", consigne: `${resultat} : Python **entre dans le bloc**. Cliquez sur sa première ligne.` };
    if (mot === "while") return { titre: "Sortir de la boucle", consigne: `${resultat} : Python **sort de la boucle**. Cliquez sur la ligne exécutée ensuite.` };
    if (/^elif\b/.test(texte(a))) return { titre: "Tester la condition suivante", consigne: `${resultat} : Python **saute ce bloc** et teste la condition suivante. Cliquez sur la ligne du \`elif\`.` };
    const sinon = lignesCode.findIndex((l, i) => i >= de && i < a && l.trim().startsWith("else") && dansBloc(lignesCode, i + 1, a)) >= 0;
    return sinon
      ? { titre: "Entrer dans le else", consigne: `${resultat} : aucune condition n'est vraie, Python exécute donc le bloc du \`else\`. Le \`else\` ne teste rien : on **ne le note pas**. Cliquez sur la première ligne de son bloc.` }
      : { titre: "Sauter le bloc", consigne: `${resultat} : Python **saute ce bloc**. Cliquez sur la ligne exécutée ensuite.` };
  }
  if (/^for\b/.test(texte(de))) {
    return entre
      ? { titre: "Entrer dans la boucle", consigne: "La variable de boucle a reçu une valeur : Python **entre dans le bloc**. Cliquez sur sa première ligne." }
      : { titre: "Sortir de la boucle", consigne: "Il ne reste plus de valeur : Python **sort de la boucle**. Cliquez sur la ligne exécutée ensuite." };
  }
  if (/^break\b/.test(texte(de))) return { titre: "Sortir de la boucle", consigne: "`break` fait **sortir immédiatement** de la boucle. Cliquez sur la ligne exécutée ensuite." };
  if (dansBloc(lignesCode, a, de)) {
    return {
      titre: "Remonter à la boucle",
      consigne: /^for\b/.test(texte(a))
        ? "Le bloc est terminé : Python **remonte à la ligne du `for`** pour voir s'il reste une valeur. Cliquez de nouveau sur cette ligne."
        : "Le bloc est terminé : Python **remonte à la ligne du `while`** pour tester de nouveau la condition. Cliquez de nouveau sur cette ligne.",
    };
  }
  if (lignesCode.slice(de, a - 1).some((l) => /^\s*(elif|else)\b/.test(l))) {
    return { titre: "Sauter les autres blocs", consigne: "Un bloc a été exécuté : Python **saute tous les `elif` et `else` qui restent**, sans les tester. Cliquez sur la ligne exécutée ensuite." };
  }
  return null;
}

export function prochaineEtape(trace: TraceExercice, code: string, portees: PorteeSaisie[], lignes: LigneSaisie[]): EtapeGuide {
  const lignesCode = code.split("\n");
  const texte = (n: number) => (lignesCode[n - 1] ?? "").trim();
  const etapes = trace.etapes.map((e) => ligneAttendue(trace, e));
  const attendues = colonnesDe(trace);
  /** Portées qui ont des variables : les seules à avoir des colonnes. */
  const porteesAttendues = trace.portees.filter((p) => p.variables.length > 0);
  const avecFonctions = porteesAttendues.some((p) => p.nom !== "globale");
  const infos = analyserPile(trace.etapes);

  /* ─── 1. Les colonnes ─── */

  const commun = { phase: "colonnes" as const, numero: 0 };
  const noms = nomsDuCode(code);
  const saisieDe = (nom: string) => portees.find((p) => normContexte(p.nom) === normContexte(nom));
  const porteesManquantes = porteesAttendues.filter((p) => !saisieDe(p.nom));
  for (const portee of portees) {
    if (!porteeDuCode(noms, portee.nom)) {
      if (!porteesManquantes.length) continue;
      return {
        ...commun,
        cle: `portee-${porteesManquantes[0].nom}`,
        cible: { type: "entete", id: portee.id },
        titre: "Nommer la portée",
        consigne: avecFonctions
          ? "Une fonction garde ses variables dans **sa propre portée**. Cliquez ici et choisissez une fonction qui n'a pas encore ses colonnes."
          : "Cliquez ici et choisissez la **portée** des variables. Tout le code est à l'extérieur de toute fonction.",
        reponse: `Choisissez ${enCode(porteesManquantes[0].nom)}.`,
      };
    }
    const attendue = porteesAttendues.find((p) => normContexte(p.nom) === normContexte(portee.nom));
    const nommees = portee.variables.map((v) => normVariable(v.nom)).filter(Boolean);
    const manquante = attendue?.variables.find((v) => !nommees.includes(v));
    if (!attendue || !manquante) continue;
    const globale = attendue.nom === "globale";
    const def = globale ? null : definition(lignesCode, attendue.nom);
    // Où la trouver dans le code : la ligne `def` pour un paramètre, sinon la première ligne qui lui donne une valeur.
    const k = attendues.findIndex((c) => c.portee === attendue.nom && c.variable === manquante);
    const creation = def?.parametres.includes(manquante) ? def.ligne : Number(etapes.find((e) => e.valeurs[k] !== "")?.ligne ?? 0);
    const connues = porteeDuCode(noms, attendue.nom)?.variables ?? [];
    const vide = portee.variables.find((v) => !connues.includes(normVariable(v.nom)));
    const premiere = nommees.length === 0;
    if (!vide) {
      return {
        ...commun,
        cle: `colonne-${attendue.nom}-${manquante}`,
        cible: { type: "ajouterVariable", portee: portee.id },
        titre: "Ajouter une colonne",
        consigne: globale
          ? "Il reste au moins une variable sans colonne. Cliquez sur **＋ var** pour lui en ajouter une."
          : `Il reste au moins une variable de ${enCode(attendue.nom)} sans colonne. Cliquez sur **＋ var** pour lui en ajouter une.`,
      };
    }
    return {
      ...commun,
      cle: `variable-${attendue.nom}-${manquante}`,
      cible: { type: "entete", id: vide.id },
      titre: premiere ? (globale ? "Nommer la première variable" : "Nommer une variable de la fonction") : "Nommer la variable suivante",
      consigne: globale
        ? premiere
          ? `Il faut **une colonne par variable**. Une variable est créée quand un nom apparaît **à gauche d'un \`=\`**${/^\s*for\b/m.test(code) ? " ou **juste après le mot `for`**" : ""}.${avecFonctions ? " Ici, cherchez seulement dans le code **à l'extérieur des fonctions** (sans retrait)." : ""} Trouvez la première dans le code, puis cliquez ici pour la choisir.`
          : "Quel est le prochain **nouveau** nom à gauche d'un `=`? Un nom qui revient plus bas garde la même colonne."
        : premiere
          ? `Les variables de ${enCode(attendue.nom)} sont ses **paramètres** (entre les parenthèses du \`def\`) et les noms **à gauche d'un \`=\`** dans son code. Cliquez ici pour en choisir une.`
          : `Quel autre paramètre ou nom à gauche d'un \`=\` trouvez-vous dans ${enCode(attendue.nom)}?`,
      indice: creation ? `Regardez la ligne ${creation} du code.` : undefined,
      reponse: `Choisissez ${enCode(manquante)}.`,
    };
  }
  if (porteesManquantes.length) {
    return {
      ...commun,
      cle: `ajouter-portee-${porteesManquantes[0].nom}`,
      cible: { type: "ajouterPortee" },
      titre: "Ajouter la portée d'une fonction",
      consigne: "Les variables d'une fonction n'existent que **dans cette fonction** : elles ont leurs propres colonnes. Cliquez sur **＋ Portée**.",
    };
  }

  /* ─── 2. Les lignes exécutées ─── */

  // Les lignes import, def… notées sont acceptées par la correction : le guide les saute.
  const places = lignes.map((_, i) => i).filter((i) => !estLigneDefinition(lignesCode, lignes[i].ligne));
  const idColonne = attendues.map((c) => saisieDe(c.portee)!.variables.find((v) => normVariable(v.nom) === c.variable)!.id);
  const toutes = portees.flatMap((p) => p.variables.map((v) => v.id));

  for (let i = 0; i < etapes.length; i++) {
    const a = etapes[i];
    const prec = etapes[i - 1];
    const n = Number(a.ligne);
    const { evenement, pile } = infos[i];
    const terminee = evenement === "retour" ? prec.contexte : null;
    // Au retour, la fonction reprend dans l'état où elle était à sa dernière ligne notée.
    const j = evenement === "retour" ? infos.slice(0, i).map((x) => x.pile.length).lastIndexOf(pile.length) : i - 1;
    const reprise = etapes[j];
    /** Remplace les variables par leur valeur à l'étape `e`. Une variable locale masque la globale du même nom. */
    const evaluer = (e: typeof a | undefined, expr: string) =>
      substituer(expr, (v) => {
        const valeur = (p: string) => e?.valeurs[attendues.findIndex((c) => c.portee === p && c.variable === v)];
        return valeur(a.contexte) || valeur("globale") || null;
      });
    const saut = i > 0 && !evenement ? deplacement(lignesCode, Number(prec.ligne), n, (expr) => evaluer(prec, expr)) : null;
    const etape = { phase: "lignes" as const, numero: i };
    const r = places[i];
    const l: LigneSaisie | undefined = lignes[r];

    if (!l || !normLigne(l.ligne)) {
      return {
        ...etape,
        cle: `l${i}-ligne`,
        cible: { type: "code", ligne: n, r: l ? r : lignes.length - 1 },
        reussite: i > 0 ? trace.etapes[i - 1].explication : undefined,
        titre:
          i === 0
            ? "Exécuter la première ligne"
            : evenement === "appel"
              ? `Entrer dans ${a.contexte}`
              : evenement === "retour"
                ? `Revenir de ${terminee}`
                : saut?.titre ?? "Passer à la ligne suivante",
        consigne:
          i === 0
            ? avecFonctions
              ? "Jouez le rôle de Python. Les `def` ne font que **mémoriser** les fonctions : leur code ne s'exécute qu'à l'appel, et on ne les note pas. Cliquez sur la première ligne **à l'extérieur des fonctions**."
              : `Jouez le rôle de Python : il exécute le code **une ligne à la fois**, de haut en bas.${n > 1 ? " Il ignore les commentaires et les lignes vides." : ""} Cliquez sur la première ligne exécutée pour la noter dans **# ligne**.`
            : evenement === "appel"
              ? `La ligne ${prec.ligne} **appelle** ${enCode(a.contexte)} : Python saute dans la fonction. Cliquez sur sa première instruction (pas sur le \`def\`).`
              : evenement === "retour"
                ? reprise.ligne === a.ligne
                  ? `${enCode(terminee!)} est terminée : Python **revient à la ligne de l'appel** pour utiliser la valeur renvoyée. Cliquez de nouveau sur cette ligne.`
                  : `${enCode(terminee!)} est terminée et il ne reste rien à faire sur la ligne de l'appel. Cliquez sur la ligne qui suit l'appel.`
                : (saut?.consigne ??
                    (i === 1
                      ? "La première ligne est terminée. Cliquez sur la ligne que Python exécute ensuite : une nouvelle ligne s'ajoute au tableau."
                      : "Cliquez sur la ligne que Python exécute ensuite.")) +
                  (!saut && /^(if|while)\b/.test(texte(n)) ? " Une ligne qui **teste une condition** se note aussi." : ""),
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
        consigne: !avecFonctions
          ? "Où se trouve cette ligne de code? Ici, tout le code est **à l'extérieur de toute fonction**. Cliquez ici et choisissez le contexte."
          : evenement === "appel"
            ? `Le contexte change : la ligne ${n} est **à l'intérieur d'une fonction**. Laquelle? Cliquez ici et choisissez son nom.`
            : evenement === "retour"
              ? `Le contexte change : on est sorti de ${enCode(terminee!)}. Où se trouve la ligne ${n}? Cliquez ici et choisissez le contexte.`
              : `Le contexte dit **où se trouve la ligne exécutée** : \`globale\`, ou le nom de la fonction. Où se trouve la ligne ${n}? Cliquez ici et choisissez.`,
        reponse: `Choisissez ${enCode(a.contexte)}.`,
      };
    }

    // D'abord ce que la ligne change, puis ce qui devait être recopié ou laissé vide.
    const change = (k: number) => a.valeurs[k] !== "" && a.valeurs[k] !== (prec?.valeurs[k] ?? "");
    const fausses = attendues.map((_, k) => k).filter((k) => normValeur(l.valeurs[idColonne[k]] ?? "") !== normValeur(a.valeurs[k]));
    const k = fausses.find(change) ?? fausses[0];
    if (k !== undefined) {
      const { portee, variable } = attendues[k];
      const cleColonne = portee === "globale" ? variable : `${portee}.${variable}`;
      // Deux portées peuvent avoir une variable du même nom.
      const nom = attendues.some((c, m) => m !== k && c.variable === variable) ? `${enCode(variable)} (${portee === "globale" ? "globale" : `de ${enCode(portee)}`})` : enCode(variable);
      const saisie = (l.valeurs[idColonne[k]] ?? "").trim();
      const avant = reprise?.valeurs[k] ?? "";
      const cible = { type: "case" as const, r, c: toutes.indexOf(idColonne[k]) + 2 };
      if (a.valeurs[k] === "") {
        return {
          ...etape,
          cle: `l${i}-vide-${cleColonne}`,
          cible,
          titre: "Laisser la case vide",
          consigne: !prec?.valeurs[k]
            ? `Après la ligne ${n}, ${nom} n'existe pas encore. Effacez cette valeur : la case vide apparaît barrée.`
            : portee === terminee
              ? `${enCode(portee)} est terminée : sa variable ${nom} **n'existe plus**. Effacez cette valeur : la case vide apparaît barrée.`
              : `Pendant que ${enCode(a.contexte)} s'exécute, la variable ${nom} de ${enCode(portee)} **n'est pas accessible**. Effacez cette valeur : la case vide apparaît barrée.`,
        };
      }
      const [, cibles, source] = texte(n).match(/^for\s+(.+?)\s+in\s+(.+):/) ?? [];
      if (cibles?.split(/[\s,()]+/).includes(variable)) {
        const suivante = etapes[i + 1];
        const reste = suivante !== undefined && dansBloc(lignesCode, n, Number(suivante.ligne));
        const premierTour = !prec || !dansBloc(lignesCode, n, Number(prec.ligne));
        return {
          ...etape,
          cle: `l${i}-boucle-${cleColonne}`,
          cible,
          titre: avant ? `Modifier ${variable}` : `Remplir ${variable}`,
          consigne: reste
            ? `${enCode(texte(n))}\n\nÀ chaque tour, le \`for\` donne une nouvelle valeur à ${nom}. Quelle est la **${premierTour ? "première" : "prochaine"} valeur** de ${enCode(source)}? Écrivez-la ici.`
            : `Il ne reste plus de valeur dans ${enCode(source)} : ${nom} **garde sa dernière valeur**. Laquelle?`,
          erreur: saisie && normValeur(saisie) !== normValeur(avant) ? `${enCode(saisie)} n'est pas la bonne valeur.` : undefined,
          indice: !reste
            ? "Regardez la ligne du dessus."
            : /^range\(/.test(source)
              ? "`range` commence à `0` si on ne lui donne pas de début, et s'arrête **avant** la valeur de fin."
              : "Prenez les éléments un à la fois, dans l'ordre.",
          reponse: `Écrivez ${enCode(a.valeurs[k])}.`,
        };
      }
      if (!change(k)) {
        return {
          ...etape,
          cle: `l${i}-copie-${cleColonne}`,
          cible,
          titre: "Recopier une valeur",
          consigne: `La ligne ${n} ne modifie pas ${nom} : sa valeur reste **la même que sur la ligne du dessus**. Recopiez-la ici.`,
          reponse: `Écrivez ${enCode(a.valeurs[k])}.`,
        };
      }
      if (evenement === "retour" && portee !== "globale" && a.valeurs[k] === avant) {
        return {
          ...etape,
          cle: `l${i}-reprise-${cleColonne}`,
          cible,
          titre: `Retrouver ${variable}`,
          consigne: `${enCode(portee)} reprend là où elle était : ses variables sont de nouveau accessibles et **n'ont pas changé**. Quelle valeur avait ${nom}?`,
          erreur: saisie ? `${enCode(saisie)} n'est pas la bonne valeur. Regardez plus haut dans la colonne.` : undefined,
          indice: `Regardez la dernière ligne du tableau où le contexte était ${enCode(portee)}.`,
          reponse: `Écrivez ${enCode(a.valeurs[k])}.`,
        };
      }
      const droite = texte(n).match(new RegExp(`^${variable}\\s*=(?!=)\\s*(.+)$`))?.[1];
      const calcul = droite && evaluer(reprise, droite);
      if (evenement === "appel" && !droite && definition(lignesCode, portee)?.parametres.includes(variable)) {
        return {
          ...etape,
          cle: `l${i}-parametre-${cleColonne}`,
          cible,
          titre: `Remplir le paramètre ${variable}`,
          consigne: `Ligne ${prec.ligne} : ${enCode(texte(Number(prec.ligne)))}\n\nÀ l'appel, le paramètre ${nom} reçoit la **valeur de l'argument**. Laquelle? Écrivez-la ici.`,
          erreur: saisie ? `${enCode(saisie)} n'est pas la valeur reçue. Regardez l'appel à la ligne ${prec.ligne}.` : undefined,
          indice: "Trouvez l'argument entre les parenthèses de l'appel, puis sa valeur sur la ligne du dessus. S'il y a plusieurs appels sur la ligne, ils se font de gauche à droite.",
          reponse: `Écrivez ${enCode(a.valeurs[k])}.`,
        };
      }
      return {
        ...etape,
        cle: `l${i}-valeur-${cleColonne}`,
        cible,
        titre: avant ? `Modifier ${variable}` : `Remplir ${variable}`,
        consigne: avant
          ? `${enCode(texte(n))}\n\nLa variable ${nom} existe déjà : sa valeur est **remplacée**. Calculez la partie à droite du \`=\` et écrivez la nouvelle valeur ici.`
          : `${enCode(texte(n))}\n\nQuelle valeur contient ${nom} **après** cette ligne? Écrivez-la ici.${i === 0 && attendues.length > 1 ? " Les autres variables n'existent pas encore : leurs cases restent vides." : ""}`,
        erreur: saisie && normValeur(saisie) !== normValeur(avant) ? `${enCode(saisie)} n'est pas la bonne valeur. ${calcul ? "Refaites le calcul." : "Relisez la ligne de code."}` : undefined,
        indice: calcul && evenement === "retour"
          ? `Remplacez chaque appel par la valeur que la fonction a **renvoyée** : ${enCode(calcul)}.`
          : calcul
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
