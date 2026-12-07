/** Ancre de la rencontre dans l'espace étudiant (/mon-espace#solutions-r02) : ouvre et montre sa liste de solutions. */
export function ancreRencontre(rencontre: number): string {
  return `solutions-r${String(rencontre).padStart(2, "0")}`;
}
