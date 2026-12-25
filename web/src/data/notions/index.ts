import type { NotionRegroupee } from "./types";
import r01 from "./r01";
import r02 from "./r02";
import r03 from "./r03";
import r04 from "./r04";
import r05 from "./r05";
import r09 from "./r09";
import r10 from "./r10";
import r11 from "./r11";

/** Correspondance de chaque rencontre (voir README.md). Nouvelle rencontre : l'ajouter ici (vérifié par test:notions). */
export const NOTIONS: Record<number, NotionRegroupee[]> = { 1: r01, 2: r02, 3: r03, 4: r04, 5: r05, 9: r09, 10: r10, 11: r11 };
