/**
 * Accès à GitHub par l'application « SN1 autocorrecteur » (https://github.com/apps/sn1-autocorrecteur), installée par
 * chaque enseignant·e dans son organisation. Aucun jeton fixe : l'application signe une preuve d'identité avec sa clé
 * privée, et GitHub remet un jeton d'une heure, valable pour une seule organisation.
 *
 * Droits de l'application : Contents et Metadata, en lecture seule. Seul jetonContenu permet de lire le code
 * (depots.js); les autres jetons sont limités à Metadata. Les serveurs de correction n'ont aucun accès aux dépôts.
 *
 * Secret :
 *   GITHUB_APP_CLE : clé privée de l'application (fichier .pem de GitHub, tel quel)
 */
const { createSign } = require("node:crypto");
const { defineSecret } = require("firebase-functions/params");

const GITHUB_APP_CLE = defineSecret("GITHUB_APP_CLE");
const CLIENT_ID = "Iv23lixUuSOeQBoPE6ZV"; // identifiant public
const API = "https://api.github.com";
const MARGE = 5 * 60_000; // un jeton est remplacé 5 minutes avant son expiration

const METADONNEES = { metadata: "read" };
const CONTENU = { metadata: "read", contents: "read" };
const jetons = new Map(); // id de l'installation et droits → { jeton, expire }
const installations = new Map(); // propriétaire (minuscules) → id de l'installation

const base64url = (objet) => Buffer.from(JSON.stringify(objet)).toString("base64url");

/** Preuve d'identité de l'application (JWT RS256, au plus 10 minutes selon GitHub). */
function preuve(cle = GITHUB_APP_CLE.value(), maintenant = Date.now()) {
  const s = Math.floor(maintenant / 1000);
  const corps = `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url({ iat: s - 60, exp: s + 540, iss: CLIENT_ID })}`;
  return `${corps}.${createSign("RSA-SHA256").update(corps).sign(cle, "base64url")}`;
}

async function appeler(chemin, options = {}) {
  return fetch(`${API}${chemin}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${preuve()}`,
      "User-Agent": "sn1-relais-github",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(8000),
  });
}

/** Id de l'installation, ou null si l'application n'est pas installée là. chemin : /repos/{depot} ou /orgs/{org}. */
async function installationDe(proprietaire, chemin) {
  const cle = proprietaire.toLowerCase();
  if (installations.has(cle)) return installations.get(cle);
  const reponse = await appeler(`${chemin}/installation`);
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw new Error(`GitHub App (installation) : HTTP ${reponse.status}`);
  const { id } = await reponse.json();
  installations.set(cle, id);
  return id;
}

/** Jeton d'une heure pour cette installation, ou null si elle n'existe plus (application désinstallée). */
async function jetonInstallation(id, droits) {
  const cle = `${id} ${Object.keys(droits)}`;
  const enCache = jetons.get(cle);
  if (enCache && enCache.expire - MARGE > Date.now()) return enCache.jeton;
  const reponse = await appeler(`/app/installations/${encodeURIComponent(id)}/access_tokens`, {
    method: "POST",
    body: JSON.stringify({ permissions: droits }),
  });
  if (reponse.status === 404) {
    jetons.delete(cle);
    for (const [nom, valeur] of installations) if (valeur === id) installations.delete(nom);
    return null;
  }
  if (!reponse.ok) throw new Error(`GitHub App (jeton) : HTTP ${reponse.status}`);
  const { token, expires_at: expire } = await reponse.json();
  jetons.set(cle, { jeton: token, expire: Date.parse(expire) });
  return token;
}

/** Id connu (il vient du webhook) ou cherché; une deuxième recherche si l'installation en cache a été remplacée. */
async function jetonPour(proprietaire, chemin, idConnu, droits = METADONNEES) {
  if (idConnu) return jetonInstallation(idConnu, droits);
  for (let essai = 0; essai < 2; essai++) {
    const id = await installationDe(proprietaire, chemin);
    if (id === null) return null;
    const jeton = await jetonInstallation(id, droits);
    if (jeton) return jeton;
  }
  return null;
}

/** Jeton pour lire les métadonnées de ce dépôt (« organisation/nom »), ou null si l'application n'y est pas installée. */
const jetonDepot = (depot, idInstallation) => jetonPour(depot.split("/")[0], `/repos/${depot}`, idInstallation);
/** Jeton pour lire le code de ce dépôt, ou null si l'application n'y est pas installée. */
const jetonContenu = (depot, idInstallation) => jetonPour(depot.split("/")[0], `/repos/${depot}`, idInstallation, CONTENU);
/** Jeton pour cette organisation, ou null si l'application n'y est pas installée. */
const jetonOrganisation = (org) => jetonPour(org, `/orgs/${org}`);

/** Pour les tests. */
const viderCache = () => (jetons.clear(), installations.clear());

module.exports = { GITHUB_APP_CLE, CLIENT_ID, preuve, jetonDepot, jetonContenu, jetonOrganisation, viderCache };
