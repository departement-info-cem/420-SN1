/** « 1 février » → « 1er février » : en français, seul le premier du mois est un ordinal, ce que Intl ne fait pas. */
export function premierDuMois(date: string): string {
  return date.replace(/(^|\s)1(?=\s(?:janv|févr|mars|avr|mai|juin|juill|août|sept|oct|nov|déc))/g, "$11er");
}
