/**
 * Pseudonymes des étudiant·es (PLAN-PSEUDONYMES.md) : aucun document Firestore ne contient leur courriel du Cégep.
 *
 * pseudonyme = « e-<32 hex>@cegepmontpetit.ca », HMAC-SHA256(secret, courriel en minuscules) tronqué à 128 bits. Il a
 * la FORME d'une adresse du Cégep : il prend la place du courriel partout (autorisations/{pseudonyme}, champ
 * « courriel », revendication de session), sans changer les règles ni le serveur de correction. Le même courriel donne
 * toujours le même pseudonyme; sans le secret (Secret Manager, fonctions seulement), on ne peut pas faire le calcul.
 * Secret perdu ou changé = plus aucun étudiant ne retrouve ses données.
 *
 * Restent en clair : les enseignant·es, et les alias de test (zz-test-…), qui ne désignent personne.
 */
const { createHmac } = require("node:crypto");
const { defineSecret } = require("firebase-functions/params");

const SECRET_PSEUDONYMES = defineSecret("SECRET_PSEUDONYMES");
const DOMAINE = "@cegepmontpetit.ca";
const EST_PSEUDONYME = /^e-[0-9a-f]{32}@cegepmontpetit[.]ca$/;

function pseudonyme(courriel, secret = SECRET_PSEUDONYMES.value()) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("SECRET_PSEUDONYMES absent ou trop court (32 caractères au moins).");
  const hache = createHmac("sha256", secret).update(courriel.trim().toLowerCase()).digest("hex");
  return `e-${hache.slice(0, 32)}${DOMAINE}`;
}

module.exports = { SECRET_PSEUDONYMES, EST_PSEUDONYME, pseudonyme };
