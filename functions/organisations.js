/**
 * Organisations GitHub dont les dépôts sont corrigés. L'application GitHub est publique (sinon une autre organisation ne
 * pourrait pas l'installer) : sans cette liste, n'importe qui pourrait l'installer et envoyer ses push au relais.
 *
 * Ajouter un·e enseignant·e : ajouter ici le nom de son organisation, puis
 *   firebase deploy --only functions:relaisGithub --project cem-sn1
 */
const ORGANISATIONS = ["kevinleduc-cem", "dupontmathieu-sn1"];

const organisationAcceptee = (login, liste = ORGANISATIONS) =>
  typeof login === "string" && liste.some((o) => o.toLowerCase() === login.toLowerCase());

module.exports = { ORGANISATIONS, organisationAcceptee };
