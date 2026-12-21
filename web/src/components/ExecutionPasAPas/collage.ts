/**
 * Nettoyage du code collé dans une boîte de saisie (souvent copié d'une page web).
 * Utilisé par les éditeurs d'ExecutionPasAPas (trace et exécution directe) et de TentativeExercice.
 */
import type React from "react";

/**
 * Nettoie un texte collé :
 * - sauts de ligne Windows, anciens Mac et Unicode (U+2028, U+2029, U+0085, saut de page) → « \n »
 *   (la boîte les affiche comme des lignes, mais les numéros de ligne ne les comptaient pas);
 * - espaces insécables et autres espaces Unicode → espace ordinaire (Python les refuse : « invalid non-printable character »);
 * - caractères invisibles de largeur nulle (U+200B à U+200D, U+2060, U+FEFF) → retirés;
 * - tabulations → 4 espaces (comme la touche Tab des boîtes).
 */
export function nettoyerCollage(texte: string): string {
  return texte
    .replace(/\r\n?|[\u2028\u2029\u0085\f\v]/g, "\n")
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\t/g, "    ");
}

/**
 * Même nettoyage, sans changer la longueur du texte (à chaque frappe : le curseur ne bouge pas).
 * Ex. Option+Espace sur Mac tape une espace insécable.
 */
export function nettoyerFrappe(texte: string): string {
  return texte.replace(/\r\n?|[\u2028\u2029\u0085\f\v]/g, "\n").replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ");
}

/**
 * Gestionnaire onPaste d'une zone de texte : le texte collé est nettoyé (nettoyerCollage) avant d'être inséré.
 * Un collage ordinaire est laissé au navigateur. `changer` ne sert que si le navigateur refuse insertText.
 */
export function collerNettoye(e: React.ClipboardEvent<HTMLTextAreaElement>, valeur: string, changer: (texte: string) => void): void {
  const brut = e.clipboardData.getData("text/plain");
  const propre = nettoyerCollage(brut);
  if (propre === brut) return;
  e.preventDefault();
  const z = e.currentTarget;
  // insertText garde l'historique d'annulation (Ctrl+Z) et déclenche l'événement input (onChange de React).
  if (document.queryCommandSupported?.("insertText") && document.execCommand("insertText", false, propre)) return;
  const { selectionStart: d, selectionEnd: f } = z;
  changer(valeur.slice(0, d) + propre + valeur.slice(f));
  requestAnimationFrame(() => z.setSelectionRange(d + propre.length, d + propre.length));
}
