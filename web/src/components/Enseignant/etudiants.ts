import { numeroDe } from "../Identites/numeros";

/**
 * Calculs purs de la gestion des étudiants (écrans 10 et 11) : testés par ../Exercices/calculs.test.mjs.
 * Garder NOM_REGEX synchronisé avec nomValide (firestore.rules).
 */

export const DOMAINE = "@cegepmontpetit.ca";
/** Lettres (accents compris), puis lettres, espaces, points, apostrophes, traits d'union; 60 caractères au plus. */
export const NOM_REGEX = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
/** N° étudiant (matricule) : des chiffres; le courriel du Cégep en est tiré. */
export const NO_ETUDIANT_REGEX = /^\d{6,9}$/;
/** Login GitHub (compte de test) : lettres, chiffres et traits d'union, 39 caractères au plus. */
export const LOGIN_GITHUB_REGEX = /^[A-Za-z\d](?:[A-Za-z\d-]{0,38})$/;
/** Alias des comptes de test (garder synchronisé avec functions/enseignants.js et index.js). */
export const PREFIXE_TEST = "zz-test-";

export function courrielDe(noEtudiant: string): string {
  return `${noEtudiant.trim()}${DOMAINE}`;
}

export function noEtudiantDe(identifiant: string): string {
  return numeroDe(identifiant);
}

/** Nom ou prénom nettoyé (espaces en trop retirés); null s'il n'est pas valide. */
export function nomPropre(valeur: string): string | null {
  const n = valeur.trim().replace(/\s+/g, " ");
  return n.length >= 1 && n.length <= 60 && NOM_REGEX.test(n) ? n : null;
}

export interface ErreursFiche {
  nom?: string;
  prenom?: string;
  noEtudiant?: string;
  groupe?: string;
}

/** Validation du formulaire (ajout ou modification). */
export function validerFiche(f: { nom: string; prenom: string; noEtudiant: string; groupe: string }, groupes: readonly string[]): ErreursFiche {
  const e: ErreursFiche = {};
  if (!nomPropre(f.nom)) e.nom = "Lettres, espaces, apostrophes et traits d'union seulement (60 caractères au plus).";
  if (!nomPropre(f.prenom)) e.prenom = "Lettres, espaces, apostrophes et traits d'union seulement (60 caractères au plus).";
  if (!NO_ETUDIANT_REGEX.test(f.noEtudiant.trim())) e.noEtudiant = "Le N° étudiant est fait de chiffres seulement (ex. 2682396).";
  if (!groupes.includes(f.groupe)) e.groupe = "Choisis un de tes groupes.";
  return e;
}

// ── Importation d'un classeur Excel (écran 11, voir xlsx.ts) ──

/** Ce que fera une ligne du fichier : ajouter, modifier un étudiant déjà là, rien (inchangé), ou rien (erreur). */
export type ActionImport = "ajout" | "modification" | "inchange" | "erreur";

/** Étudiant déjà dans les groupes de l'enseignant·e, tel qu'il est maintenant (pour comparer avec le fichier). */
export interface EtudiantExistant {
  nom?: string;
  prenom?: string;
  groupe: string;
  /** Compte de test : login GitHub (la ligne du fichier le retrouve par là). */
  loginGithub?: string;
}

export interface LigneImport {
  /** Numéro de ligne dans le fichier (1 = en-tête). */
  ligne: number;
  nom: string;
  prenom: string;
  /** Vide pour un compte de test. */
  noEtudiant: string;
  /** Rempli seulement pour un compte de test (en minuscules). */
  loginGithub: string;
  groupe: string;
  /** Adresse visée : N°@cegepmontpetit.ca, ou l'alias d'un compte de test existant (absente pour un nouveau compte de test). */
  identifiant?: string;
  action: ActionImport;
  /** Raison du refus (action « erreur »). */
  erreur?: string;
  /** Valeurs actuelles d'un étudiant modifié (action « modification ») : pour l'aperçu « avant → après ». */
  avant?: EtudiantExistant;
}

export interface AnalyseImport {
  lignes: LigneImport[];
  /** Erreur qui empêche de lire le fichier (colonnes manquantes). */
  erreurFichier?: string;
}

/** Nom de colonne normalisé : minuscules, sans accents ni espaces. */
function colonne(nom: string): string {
  return nom.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s_°.-]+/g, "");
}

const COLONNES: Record<string, string[]> = {
  nom: ["nom", "nomdefamille"],
  prenom: ["prenom"],
  noEtudiant: ["noetudiant", "numeroetudiant", "netudiant", "matricule", "da", "numero"],
  groupe: ["groupe", "gr"],
  loginGithub: ["logingithub", "github", "utilisateurgithub", "comptegithub"],
};
/** login_github est facultative (seulement pour des comptes de test). */
const COLONNES_OBLIGATOIRES = ["nom", "prenom", "noEtudiant", "groupe"];

/**
 * Analyse la première feuille d'un classeur Excel d'étudiants (première ligne : en-tête nom, prenom, no_etudiant, groupe,
 * dans n'importe quel ordre). `existants` : étudiants déjà inscrits dans les groupes de l'enseignant·e, par courriel. Une
 * ligne d'un étudiant déjà là devient une MODIFICATION (nom ou prénom différent) ou est INCHANGÉE; son groupe ne peut
 * pas changer (erreur). Le classeur exporté (versTableau) se réimporte donc tel quel. Un étudiant absent du fichier
 * n'est JAMAIS retiré. Un étudiant d'un autre groupe n'est pas connu ici : firestore.rules refusera la ligne.
 */
export function analyserTableau(
  tableau: readonly (readonly string[])[],
  groupes: readonly string[],
  existants: ReadonlyMap<string, EtudiantExistant>,
  /** Identifiant enregistré d'un N° étudiant (son pseudonyme, voir numerosDuTableau). */
  identifiantDe: (noEtudiant: string) => string = courrielDe,
): AnalyseImport {
  const titres = (tableau[0] ?? []).map((t) => colonne(String(t)));
  const position: Record<string, number> = {};
  for (const [cle, noms] of Object.entries(COLONNES)) position[cle] = titres.findIndex((t) => noms.includes(t));
  const manquantes = Object.entries(position)
    .filter(([cle, i]) => i < 0 && COLONNES_OBLIGATOIRES.includes(cle))
    .map(([cle]) => ({ nom: "nom", prenom: "prenom", noEtudiant: "no_etudiant", groupe: "groupe" })[cle]);
  if (manquantes.length) {
    return { lignes: [], erreurFichier: `Colonnes manquantes dans la première ligne : ${manquantes.join(", ")}.` };
  }

  const vus = new Map<string, number>();
  const parLogin = new Map<string, [string, EtudiantExistant]>();
  for (const [identifiant, e] of existants) if (e.loginGithub) parLogin.set(e.loginGithub.toLowerCase(), [identifiant, e]);
  const lignes: LigneImport[] = [];
  tableau.forEach((brute, i) => {
    const c = brute.map((x) => String(x ?? "").trim());
    if (i === 0 || c.every((x) => x === "")) return;
    const ligne: LigneImport = {
      ligne: i + 1,
      nom: c[position.nom] ?? "",
      prenom: c[position.prenom] ?? "",
      noEtudiant: (c[position.noEtudiant] ?? "").replace(/\s/g, ""),
      loginGithub: position.loginGithub >= 0 ? (c[position.loginGithub] ?? "").trim().toLowerCase() : "",
      groupe: (c[position.groupe] ?? "").trim(),
      action: "ajout",
    };
    const nom = nomPropre(ligne.nom);
    const prenom = nomPropre(ligne.prenom);
    // Sans N° mais avec un nom GitHub : compte de test. Avec un N° : étudiant réel, et son nom GitHub (copié à sa
    // connexion, colonne remplie par l'export) est ignoré.
    const test = ligne.noEtudiant === "" && ligne.loginGithub !== "";
    if (!test) ligne.loginGithub = "";
    const cle = test ? `github:${ligne.loginGithub}` : ligne.noEtudiant;
    if (!ligne.noEtudiant && !ligne.loginGithub) ligne.erreur = "N° étudiant manquant (ou nom GitHub pour un compte de test)";
    else if (test && !LOGIN_GITHUB_REGEX.test(ligne.loginGithub)) ligne.erreur = "Nom GitHub invalide";
    else if (!test && !NO_ETUDIANT_REGEX.test(ligne.noEtudiant)) ligne.erreur = "N° étudiant invalide (chiffres seulement)";
    else if (!nom) ligne.erreur = "Nom manquant ou invalide";
    else if (!prenom) ligne.erreur = "Prénom manquant ou invalide";
    else if (!groupes.includes(ligne.groupe)) ligne.erreur = `Groupe non assigné à ton compte (${groupes.join(", ")})`;
    else if (vus.has(cle)) ligne.erreur = `${test ? "Nom GitHub" : "N° étudiant"} déjà utilisé dans le fichier (ligne ${vus.get(cle)})`;
    if (nom) ligne.nom = nom;
    if (prenom) ligne.prenom = prenom;
    if (ligne.erreur) ligne.action = "erreur";
    else {
      const trouve = test ? parLogin.get(ligne.loginGithub) : undefined;
      if (!test) ligne.identifiant = identifiantDe(ligne.noEtudiant);
      else if (trouve) ligne.identifiant = trouve[0];
      const avant = ligne.identifiant ? existants.get(ligne.identifiant) : undefined;
      // Étudiant réel : on garde le nom GitHub qu'il a déjà (les règles refusent de l'effacer ou de le changer).
      if (!test && avant?.loginGithub) ligne.loginGithub = avant.loginGithub;
      if (avant && avant.groupe !== ligne.groupe) {
        // Le groupe d'un étudiant ne se modifie pas (ni ici, ni dans « Modifier », ni par firestore.rules).
        ligne.action = "erreur";
        ligne.erreur = `Le groupe ne peut pas être modifié (actuellement ${avant.groupe})`;
      } else if (avant) {
        const pareil = avant.nom === ligne.nom && avant.prenom === ligne.prenom && avant.groupe === ligne.groupe;
        ligne.action = pareil ? "inchange" : "modification";
        if (!pareil) ligne.avant = avant;
      }
    }
    if ((test ? LOGIN_GITHUB_REGEX.test(ligne.loginGithub) : NO_ETUDIANT_REGEX.test(ligne.noEtudiant)) && !vus.has(cle)) vus.set(cle, ligne.ligne);
    lignes.push(ligne);
  });
  return { lignes };
}

/** N° étudiants valides du fichier (toutes colonnes reconnues), pour demander leurs pseudonymes avant l'analyse. */
export function numerosDuTableau(tableau: readonly (readonly string[])[]): string[] {
  const i = (tableau[0] ?? []).map((t) => colonne(String(t))).findIndex((t) => COLONNES.noEtudiant.includes(t));
  if (i < 0) return [];
  const numeros = tableau.slice(1).map((l) => String(l[i] ?? "").replace(/\s/g, ""));
  return [...new Set(numeros.filter((n) => NO_ETUDIANT_REGEX.test(n)))];
}

/** Nom du fichier exporté : « etudiants-1110-2026-12-19.xlsx » ou « etudiants-tous-mes-groupes-2026-12-19.xlsx ». */
export function nomFichierExport(groupe: string | null, date: Date): string {
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(date); // AAAA-MM-JJ
  return `etudiants-${groupe ?? "tous-mes-groupes"}-${jour}.xlsx`;
}

/** Lignes de la feuille Excel exportée (en-tête compris), avec une colonne « erreur » au besoin. */
export function versTableau(
  lignes: readonly (Pick<LigneImport, "nom" | "prenom" | "noEtudiant" | "groupe" | "erreur"> & { loginGithub?: string })[],
  avecErreur: boolean,
): string[][] {
  return [
    ["nom", "prenom", "no_etudiant", "login_github", "groupe", ...(avecErreur ? ["erreur"] : [])],
    ...lignes.map((l) => [l.nom, l.prenom, l.noEtudiant, l.loginGithub ?? "", l.groupe, ...(avecErreur ? [l.erreur ?? ""] : [])]),
  ];
}
