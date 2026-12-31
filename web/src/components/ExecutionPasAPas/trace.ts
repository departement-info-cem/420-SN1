import type { ResultatBrut } from "./moteur";

/**
 * Transforme la trace brute du traceur Python en étapes prêtes à afficher, avec une explication
 * générée automatiquement pour chaque étape (condition vraie ou fausse, tour de boucle, appel, retour…).
 */

export interface ColonneDemo {
  portee: string;
  variable: string;
  /** Première colonne de sa portée (bordure plus épaisse). */
  debutPortee: boolean;
}

export interface EtapeDemo {
  ligne: number;
  contexte: string;
  /** Une valeur par colonne; `null` = variable inexistante ou inaccessible (case barrée). */
  valeurs: (string | null)[];
  affichage: string;
  pile: string[];
  evenement: "appel" | "retour" | null;
  /** Colonnes dont la valeur vient d'être créée ou modifiée. */
  changees: Set<number>;
  explication: string;
  erreur: boolean;
}

export interface TraceDemo {
  colonnes: ColonneDemo[];
  etapes: EtapeDemo[];
  erreur: ResultatBrut["erreur"];
  limiteAtteinte: boolean;
}

/** `'abc'` → `"abc"` (comme dans le code du cours), y compris dans les listes et les dictionnaires. */
export function formaterValeur(repr: string): string {
  return repr.replace(/'([^'"\\]*)'/g, '"$1"');
}

const MOTS_CLES = new Set(["and", "or", "not", "in", "is", "True", "False", "None", "if", "else", "lambda"]);

/** Remplace les variables d'une expression simple par leur valeur : `age >= 18` → `20 >= 18`. */
export function substituer(expr: string, valeurDe: (nom: string) => string | null): string | null {
  if (/["'.\[]/.test(expr)) return null; // chaînes, attributs, indices : trop risqué
  let tout = true;
  let utile = false;
  const res = expr.replace(/\b[A-Za-z_]\w*\b(?!\s*\()/g, (nom) => {
    if (MOTS_CLES.has(nom)) return nom;
    const v = valeurDe(nom);
    if (v === null) {
      tout = false;
      return nom;
    }
    utile = true;
    return v;
  });
  return tout && utile ? res : null;
}

const code = (s: string) => "`" + s.replace(/`/g, "'") + "`";

export function construireTrace(brut: ResultatBrut, source: string): TraceDemo {
  const lignesCode = source.split("\n");
  const texte = (n: number) => (lignesCode[n - 1] ?? "").trim();
  const retrait = (n: number) => (lignesCode[n - 1] ?? "").match(/^\s*/)![0].length;

  // Colonnes : globale d'abord, puis chaque fonction dans l'ordre d'apparition (portées vides retirées).
  const portees = brut.portees.filter((p) => p.variables.length > 0);
  const colonnes: ColonneDemo[] = portees.flatMap((p) =>
    p.variables.map((v, i) => ({ portee: p.nom, variable: v, debutPortee: i === 0 })),
  );

  // Paramètres de chaque fonction (pour expliquer l'appel).
  const parametres = new Map<string, string[]>();
  for (const l of lignesCode) {
    const m = l.match(/^\s*def\s+(\w+)\s*\(([^)]*)\)/);
    if (m) {
      parametres.set(
        m[1],
        m[2]
          .split(",")
          .map((p) => p.split(/[:=]/)[0].replace(/^\*+/, "").trim())
          .filter(Boolean),
      );
    }
  }

  const pile: string[] = ["globale"];
  const tours = new Map<number, number>(); // ligne de boucle → nombre de tours commencés
  const etapes: EtapeDemo[] = brut.lignes.map((l, k) => {
    // Pile d'appels.
    let evenement: EtapeDemo["evenement"] = null;
    if (l.contexte !== pile[pile.length - 1]) {
      const pos = pile.lastIndexOf(l.contexte);
      if (pos >= 0 && (l.renvoi !== undefined || pos < pile.length - 1)) {
        pile.length = pos + 1;
        evenement = "retour";
      } else {
        pile.push(l.contexte);
        evenement = "appel";
      }
    } else if (l.renvoi !== undefined) evenement = "retour"; // récursivité : même nom de contexte
    const valeurs = colonnes.map((c) => {
      const v = l.valeurs[c.portee]?.[c.variable];
      return v === undefined ? null : formaterValeur(v);
    });
    return {
      ligne: l.ligne,
      contexte: l.contexte,
      valeurs,
      affichage: l.affichage,
      pile: [...pile],
      evenement,
      changees: new Set<number>(),
      explication: "",
      erreur: !!l.erreur,
    };
  });

  etapes.forEach((e, k) => {
    const brute = brut.lignes[k];
    const prec = k > 0 ? etapes[k - 1] : null;
    const suiv = k + 1 < etapes.length ? etapes[k + 1] : null;
    const t = texte(e.ligne);
    const phrases: string[] = [];

    // Valeurs créées ou modifiées par la ligne.
    const crees: string[] = [];
    const modifiees: string[] = [];
    colonnes.forEach((c, i) => {
      const v = e.valeurs[i];
      if (v === null) return;
      // Au retour d'une fonction, les variables de l'appelant réapparaissent sans avoir changé.
      if (e.evenement === "retour" && c.portee !== "globale") {
        const avant = [...etapes.slice(0, k)].reverse().find((x) => x.contexte === e.contexte && x.pile.length === e.pile.length);
        if (avant && avant.valeurs[i] === v) return;
      }
      const ancienne = prec && (prec.contexte === e.contexte || c.portee === "globale") ? prec.valeurs[i] : null;
      if (e.evenement === "appel" && c.portee === e.contexte && (parametres.get(e.contexte) ?? []).includes(c.variable)) {
        e.changees.add(i);
        return; // paramètres : expliqués avec l'appel
      }
      if (ancienne === null || ancienne === undefined) {
        e.changees.add(i);
        crees.push(c.variable);
      } else if (ancienne !== v) {
        e.changees.add(i);
        modifiees.push(`${code(c.variable)} passe de ${code(ancienne)} à ${code(v)}`);
      }
    });

    const valeurDe = (nom: string): string | null => {
      const i = colonnes.findIndex((c) => c.variable === nom && (c.portee === e.contexte || c.portee === "globale") && e.valeurs[colonnes.indexOf(c)] !== null);
      const locale = colonnes.findIndex((c) => c.variable === nom && c.portee === e.contexte);
      const j = locale >= 0 && e.valeurs[locale] !== null ? locale : i;
      return j >= 0 ? e.valeurs[j] : null;
    };
    // L'étape suivante est-elle dans le bloc indenté juste sous cette ligne (et pas, par exemple, dans le `else`)?
    const dansBloc = (n: number): boolean => {
      if (n <= e.ligne || retrait(n) <= retrait(e.ligne)) return false;
      for (let j = e.ligne + 1; j < n; j++) {
        const tj = texte(j);
        if (tj && !tj.startsWith("#") && retrait(j) <= retrait(e.ligne)) return false;
      }
      return true;
    };
    const entreDansBloc = !!suiv && suiv.contexte === e.contexte && dansBloc(suiv.ligne);
    const suite = (): string => {
      if (!suiv) return "le programme se termine";
      if (suiv.contexte !== e.contexte && suiv.evenement === "retour") return `la fonction se termine`;
      const ts = texte(suiv.ligne);
      // Python ne s'arrête pas sur la ligne « else: » : on la repère juste au-dessus du bloc exécuté.
      for (let n = suiv.ligne - 1; n > e.ligne; n--) {
        if (!texte(n) || texte(n).startsWith("#")) continue;
        if (/^else\s*:/.test(texte(n)) && retrait(n) === retrait(e.ligne)) return `on exécute le bloc du ${code("else")} (ligne ${suiv.ligne})`;
        break;
      }
      if (/^elif\b/.test(ts)) return `on teste le ${code("elif")} de la ligne ${suiv.ligne}`;
      return `on continue à la ligne ${suiv.ligne}`;
    };

    if (e.evenement === "appel") {
      const params = parametres.get(e.contexte) ?? [];
      const recus = params
        .map((p) => {
          const i = colonnes.findIndex((c) => c.portee === e.contexte && c.variable === p);
          return i >= 0 && e.valeurs[i] !== null ? `${code(p)} ← ${code(e.valeurs[i]!)}` : null;
        })
        .filter(Boolean);
      phrases.push(
        `📞 On entre dans la fonction ${code(e.contexte)}.` +
          (recus.length ? ` Les paramètres reçoivent les arguments **dans l'ordre** : ${recus.join(", ")}.` : ""),
      );
    }

    if (e.evenement === "retour" && brute.renvoi === undefined && prec) {
      // Appel « seul » (ex. `saluer("Ana")`) : rien à faire au retour, on continue directement.
      phrases.push(`↩️ La fonction ${code(prec.contexte)} est terminée : on revient dans ${code(e.contexte)} et on continue.`);
    }

    if (brute.renvoi !== undefined && e.evenement === "retour") {
      phrases.push(
        brute.renvoi === "None"
          ? `↩️ ${code(brute.fonction ?? "")} est terminée et ne renvoie rien (${code("None")}) : on revient à la ligne ${e.ligne}.`
          : `↩️ ${code(brute.fonction ?? "")} renvoie ${code(formaterValeur(brute.renvoi))} : on revient à la ligne ${e.ligne}, où l'appel est remplacé par cette valeur.`,
      );
    } else if (/^(if|elif)\b/.test(t)) {
      const mot = t.startsWith("elif") ? "elif" : "if";
      const cond = t.replace(/^(if|elif)\s*/, "").replace(/:\s*(#.*)?$/, "").trim();
      const sub = substituer(cond, valeurDe);
      const quoi = `La condition ${code(cond)}${sub && sub !== cond ? ` (${code(sub)})` : ""}`;
      phrases.push(
        entreDansBloc
          ? `${quoi} est **vraie** : on exécute le bloc du ${code(mot)}.`
          : `${quoi} est **fausse** : le bloc du ${code(mot)} est sauté, ${suite()}.`,
      );
    } else if (/^while\b/.test(t)) {
      const cond = t.replace(/^while\s*/, "").replace(/:\s*(#.*)?$/, "").trim();
      const sub = substituer(cond, valeurDe);
      const quoi = `La condition ${code(cond)}${sub && sub !== cond ? ` (${code(sub)})` : ""}`;
      if (entreDansBloc) {
        const n = (tours.get(e.ligne) ?? 0) + 1;
        tours.set(e.ligne, n);
        phrases.push(`${quoi} est **vraie** : on entre dans la boucle (tour ${n}).`);
      } else {
        tours.delete(e.ligne);
        phrases.push(`${quoi} est **fausse** : on sort de la boucle, ${suite()}.`);
      }
    } else if (/^for\b/.test(t)) {
      const m = t.match(/^for\s+(.+?)\s+in\s+(.+?):/);
      if (entreDansBloc) {
        const n = (tours.get(e.ligne) ?? 0) + 1;
        tours.set(e.ligne, n);
        const vars = (m?.[1] ?? "").split(",").map((v) => v.trim());
        const vals = vars.map((v) => valeurDe(v)).filter((v) => v !== null);
        phrases.push(
          `Tour ${n} de la boucle ${code("for")} : ${vars.length === 1 && vals.length ? `${code(vars[0])} reçoit ${code(vals[0]!)}` : `${vars.map(code).join(", ")} reçoivent la valeur suivante`}.`,
        );
        crees.length = 0;
        modifiees.length = 0;
      } else {
        tours.delete(e.ligne);
        phrases.push(`Plus de valeur à parcourir dans ${code(m?.[2] ?? "la séquence")} : la boucle se termine, ${suite()}.`);
      }
    } else if (/^return\b/.test(t)) {
      const prochainRetour = etapes.slice(k + 1).find((x, j) => brut.lignes[k + 1 + j].renvoi !== undefined && x.pile.length === e.pile.length - 1);
      const renvoi = prochainRetour ? brut.lignes[etapes.indexOf(prochainRetour)].renvoi : undefined;
      phrases.push(
        renvoi !== undefined && prochainRetour === suiv
          ? `${code("return")} termine la fonction et renvoie ${code(formaterValeur(renvoi))} à l'appelant.`
          : `${code("return")} termine la fonction et renvoie la valeur calculée à l'appelant.`,
      );
    } else if (/^break\b/.test(t)) {
      phrases.push(`${code("break")} **quitte la boucle immédiatement** : ${suite()}.`);
    } else if (/^continue\b/.test(t)) {
      phrases.push(`${code("continue")} **passe directement au tour suivant** de la boucle.`);
    } else if (/^try\s*:/.test(t)) {
      phrases.push(`${code("try")} : Python **essaie** d'exécuter le bloc. Si une erreur s'y produit, il saute au ${code("except")}.`);
    } else if (/^except\b/.test(t)) {
      const type = t.match(/^except\s+([\w.]+)/)?.[1];
      phrases.push(
        `Une erreur${type ? ` ${code(type)}` : ""} s'est produite dans le ${code("try")} : au lieu de planter, Python exécute le bloc ${code("except")}.`,
      );
    } else if (/^finally\s*:/.test(t)) {
      phrases.push(`Le bloc ${code("finally")} s'exécute toujours, qu'il y ait eu une erreur ou non.`);
    } else if (/^pass\b/.test(t)) {
      phrases.push(`${code("pass")} ne fait rien.`);
    } else if (suiv && suiv.evenement === "appel" && suiv.pile.length > e.pile.length) {
      phrases.push(
        `La ligne appelle la fonction ${code(suiv.contexte)} : Python exécute son code, puis revient à cette ligne.` +
          (/^\w+\s*=/.test(t) ? " L'affectation se fera au retour." : ""),
      );
    } else if (/\binput\s*\(/.test(t)) {
      phrases.push(`${code("input()")} affiche le message et attend que l'utilisateur tape une valeur (toujours reçue comme du texte, ${code("str")}).`);
    } else if (/^print\s*\(/.test(t)) {
      phrases.push(`${code("print")} affiche du texte dans la console.`);
    }

    // Erreur rattrapée : la ligne suivante est un `except` (la ligne n'a pas été exécutée jusqu'au bout).
    if (suiv && /^except\b/.test(texte(suiv.ligne)) && !/^except\b/.test(t)) {
      phrases.push(`💥 Mais cette ligne provoque une erreur : Python abandonne le reste du ${code("try")} et saute au ${code("except")} (ligne ${suiv.ligne}).`);
    }
    if (crees.length) phrases.push(`Création de ${crees.map(code).join(", ")}.`);
    if (modifiees.length) phrases.push(modifiees.join(", ") + ".");
    if (e.erreur && brut.erreur) {
      // La ligne fautive ne s'exécute pas jusqu'au bout : on ne garde que l'explication de l'appel, s'il y a lieu.
      const appel = e.evenement === "appel" ? phrases[0] : null;
      phrases.length = 0;
      if (appel) phrases.push(appel);
      phrases.push(
        `💥 Python tente d'exécuter cette ligne, mais elle provoque une erreur : **${brut.erreur.type}** (${brut.erreur.message}). Le programme s'arrête ici.`,
      );
    }
    if (!phrases.length) phrases.push("Ligne exécutée.");
    e.explication = phrases.join(" ");
    // Exécution coupée (boucle infinie?) : sans étape suivante, on ne peut rien conclure sur cette ligne.
    if (brut.limiteAtteinte && !suiv) e.explication = "⏸ L'exécution est interrompue ici : trop d'étapes.";
  });

  return { colonnes, etapes, erreur: brut.erreur, limiteAtteinte: brut.limiteAtteinte };
}
