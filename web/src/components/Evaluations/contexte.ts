/**
 * Contexte d'exécution du site (PLAN-EVALUATIONS.md § 5) : « en classe » (localhost ou adresse IP du serveur du
 * local) ou site public (nom de domaine). Le mode évaluation ne s'active et ne redirige qu'en classe.
 */

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

/** true pour localhost, 127.0.0.1, ::1, *.localhost ou une adresse IPv4/IPv6 littérale. */
export function estEnClasse(hote: string): boolean {
  const h = hote.toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h.endsWith(".localhost") || h === "::1" || IPV4.test(h) || (h.includes(":") && /^[0-9a-f:]+$/.test(h));
}

/** Contexte de la page courante (navigateur seulement). */
export function contexteCourant(): { enClasse: boolean; hote: string } {
  const hote = typeof window === "undefined" ? "" : window.location.hostname;
  return { enClasse: estEnClasse(hote), hote };
}
