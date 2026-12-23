/**
 * Fichiers Excel (.xlsx) minimaux, sans bibliothèque : un .xlsx est une archive ZIP de fichiers XML.
 * - ecrireXlsx : une feuille, des cellules texte (le N° étudiant reste du texte : Excel ne le change pas en nombre),
 *   en-tête en gras et figé, largeur des colonnes. Archive ZIP sans compression (« stored »).
 * - lireXlsx : la PREMIÈRE feuille d'un classeur Excel, LibreOffice ou Google Sheets; cellules texte (partagées ou en
 *   ligne), nombres et booléens. Décompression par DecompressionStream (« deflate-raw », navigateurs récents et Node 18+).
 * Analyse du XML par expressions régulières (pas de DOMParser) : testé dans Node par ../Exercices/calculs.test.mjs.
 */

// ── ZIP ──

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(octets: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < octets.length; i += 1) c = TABLE_CRC[(c ^ octets[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Archive ZIP sans compression. */
export function ecrireZip(fichiers: { nom: string; contenu: Uint8Array }[]): Uint8Array {
  const encodeur = new TextEncoder();
  const morceaux: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let position = 0;
  for (const f of fichiers) {
    const nom = encodeur.encode(f.nom);
    const crc = crc32(f.contenu);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // noms en UTF-8
    local.setUint16(8, 0, true); // stored
    local.setUint32(14, crc, true);
    local.setUint32(18, f.contenu.length, true);
    local.setUint32(22, f.contenu.length, true);
    local.setUint16(26, nom.length, true);
    morceaux.push(new Uint8Array(local.buffer), nom, f.contenu);

    const entree = new DataView(new ArrayBuffer(46));
    entree.setUint32(0, 0x02014b50, true);
    entree.setUint16(4, 20, true);
    entree.setUint16(6, 20, true);
    entree.setUint16(8, 0x0800, true);
    entree.setUint16(10, 0, true);
    entree.setUint32(16, crc, true);
    entree.setUint32(20, f.contenu.length, true);
    entree.setUint32(24, f.contenu.length, true);
    entree.setUint16(28, nom.length, true);
    entree.setUint32(42, position, true);
    central.push(new Uint8Array(entree.buffer), nom);
    position += 30 + nom.length + f.contenu.length;
  }
  const tailleCentral = central.reduce((n, c) => n + c.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, fichiers.length, true);
  fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true);
  fin.setUint32(16, position, true);
  const tout = [...morceaux, ...central, new Uint8Array(fin.buffer)];
  const resultat = new Uint8Array(tout.reduce((n, c) => n + c.length, 0));
  let i = 0;
  for (const c of tout) {
    resultat.set(c, i);
    i += c.length;
  }
  return resultat;
}

async function inflerBrut(octets: Uint8Array): Promise<Uint8Array> {
  const flux = new Blob([octets]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

/** Fichiers d'une archive ZIP (stored ou deflate), par nom. */
export async function lireZip(donnees: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const vue = new DataView(donnees);
  const octets = new Uint8Array(donnees);
  let fin = -1;
  for (let i = octets.length - 22; i >= Math.max(0, octets.length - 65557); i -= 1) {
    if (vue.getUint32(i, true) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error("Ce fichier n'est pas un classeur Excel (.xlsx) valide.");
  const nombre = vue.getUint16(fin + 10, true);
  let p = vue.getUint32(fin + 16, true);
  const decodeur = new TextDecoder();
  const fichiers = new Map<string, Uint8Array>();
  for (let n = 0; n < nombre; n += 1) {
    if (vue.getUint32(p, true) !== 0x02014b50) throw new Error("Classeur Excel endommagé.");
    const methode = vue.getUint16(p + 10, true);
    const taille = vue.getUint32(p + 20, true);
    const longueurNom = vue.getUint16(p + 28, true);
    const longueurExtra = vue.getUint16(p + 30, true);
    const longueurCommentaire = vue.getUint16(p + 32, true);
    const debutLocal = vue.getUint32(p + 42, true);
    const nom = decodeur.decode(octets.subarray(p + 46, p + 46 + longueurNom));
    const debut = debutLocal + 30 + vue.getUint16(debutLocal + 26, true) + vue.getUint16(debutLocal + 28, true);
    const brut = octets.subarray(debut, debut + taille);
    if (methode === 0) fichiers.set(nom, brut);
    else if (methode === 8) fichiers.set(nom, await inflerBrut(brut));
    p += 46 + longueurNom + longueurExtra + longueurCommentaire;
  }
  return fichiers;
}

// ── XLSX ──

function xml(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Caractères interdits en XML 1.0 (sauf tabulation et fins de ligne).
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

function texteXml(texte: string): string {
  return texte
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");
}

function lettreColonne(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function indexColonne(reference: string): number {
  const lettres = /^[A-Z]+/.exec(reference)?.[0] ?? "A";
  let n = 0;
  for (const c of lettres) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * Classeur d'une feuille : la première ligne est l'en-tête (en gras, figé). Les cellules sont du texte, sauf dans les
 * colonnes `colonnesNombres` (indices) où une valeur numérique (« 12.5 ») devient un vrai nombre (ex. notes pour LÉA).
 */
export function ecrireXlsx(nomFeuille: string, lignes: string[][], colonnesNombres: number[] = []): Uint8Array {
  const e = new TextEncoder();
  const largeurs = (lignes[0] ?? []).map((_, j) => Math.min(60, Math.max(10, ...lignes.map((l) => (l[j] ?? "").length + 2))));
  const rangees = lignes
    .map((ligne, i) => {
      const cellules = ligne
        .map((v, j) =>
          i > 0 && colonnesNombres.includes(j) && /^-?\d+(\.\d+)?$/.test(v)
            ? `<c r="${lettreColonne(j)}${i + 1}"><v>${v}</v></c>`
            : `<c r="${lettreColonne(j)}${i + 1}" t="inlineStr"${i === 0 ? ' s="1"' : ""}><is><t xml:space="preserve">${xml(v)}</t></is></c>`,
        )
        .join("");
      return `<row r="${i + 1}">${cellules}</row>`;
    })
    .join("");
  const feuille =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${largeurs.map((l, j) => `<col min="${j + 1}" max="${j + 1}" width="${l}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${rangees}</sheetData></worksheet>`;
  const nom = xml(nomFeuille.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Feuille1");
  return ecrireZip([
    {
      nom: "[Content_Types].xml",
      contenu: e.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
          `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
          `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
          `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
          `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      ),
    },
    {
      nom: "_rels/.rels",
      contenu: e.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
    },
    {
      nom: "xl/workbook.xml",
      contenu: e.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
          `<sheets><sheet name="${nom}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
    },
    {
      nom: "xl/_rels/workbook.xml.rels",
      contenu: e.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
          `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      ),
    },
    {
      nom: "xl/styles.xml",
      contenu: e.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
          `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
          `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
          `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
          `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
          `<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>` +
          `</styleSheet>`,
      ),
    },
    { nom: "xl/worksheets/sheet1.xml", contenu: e.encode(feuille) },
  ]);
}

/** Texte d'un élément <si> ou <is> : la concaténation de ses <t> (texte enrichi compris). */
function textesT(fragment: string): string {
  return [...fragment.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => texteXml(m[1])).join("");
}

/** Cellules (texte) de la première feuille d'un classeur .xlsx, ligne par ligne; une cellule vide vaut "". */
export async function lireXlsx(donnees: ArrayBuffer): Promise<string[][]> {
  const fichiers = await lireZip(donnees);
  const d = new TextDecoder();
  const lire = (nom: string) => {
    const f = fichiers.get(nom);
    return f ? d.decode(f) : null;
  };
  // Première feuille : workbook.xml (ordre des onglets) → relation → fichier.
  let chemin = "xl/worksheets/sheet1.xml";
  const classeur = lire("xl/workbook.xml");
  const relations = lire("xl/_rels/workbook.xml.rels");
  const rid = classeur && /<sheet\b[^>]*\br:id="([^"]+)"/.exec(classeur)?.[1];
  if (rid && relations) {
    const cible = new RegExp(`<Relationship\\b[^>]*\\bId="${rid}"[^>]*\\bTarget="([^"]+)"`).exec(relations)?.[1]
      ?? new RegExp(`<Relationship\\b[^>]*\\bTarget="([^"]+)"[^>]*\\bId="${rid}"`).exec(relations)?.[1];
    if (cible) chemin = cible.startsWith("/") ? cible.slice(1) : `xl/${cible}`;
  }
  const feuille = lire(chemin);
  if (!feuille) throw new Error("Aucune feuille trouvée dans ce classeur Excel.");
  const partages = [...(lire("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textesT(m[1]));

  const lignes: string[][] = [];
  // Ligne vide « <row r="3"/> » d'abord : sinon elle avalerait la ligne suivante.
  for (const rangee of feuille.matchAll(/<row\b([^>]*?)\/>|<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const attributs = rangee[1] ?? rangee[2] ?? "";
    const numero = Number(/\br="(\d+)"/.exec(attributs)?.[1] ?? lignes.length + 1);
    const ligne: string[] = [];
    for (const c of (rangee[3] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attr = c[1];
      const contenu = c[2] ?? "";
      const reference = /\br="([A-Z]+\d*)"/.exec(attr)?.[1];
      const j = reference ? indexColonne(reference) : ligne.length;
      const type = /\bt="([^"]+)"/.exec(attr)?.[1] ?? "n";
      const v = /<v>([\s\S]*?)<\/v>/.exec(contenu)?.[1];
      let valeur = "";
      if (type === "s") valeur = partages[Number(v)] ?? "";
      else if (type === "inlineStr") valeur = textesT(contenu);
      else if (type === "b") valeur = v === "1" ? "VRAI" : "FAUX";
      else if (v !== undefined) valeur = texteXml(v);
      // Un N° étudiant saisi comme nombre peut revenir « 2682396.0 » ou en notation scientifique : on le rend entier.
      if (type === "n" && /^\d+(\.0+)?$/.test(valeur)) valeur = valeur.replace(/\.0+$/, "");
      else if (type === "n" && /^\d+(\.\d+)?E\+\d+$/i.test(valeur)) valeur = String(Math.round(Number(valeur)));
      while (ligne.length < j) ligne.push("");
      ligne[j] = valeur;
    }
    while (lignes.length < numero - 1) lignes.push([]);
    lignes[numero - 1] = ligne;
  }
  return lignes;
}

export const TYPE_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Fait télécharger un classeur au navigateur (aucun envoi réseau). */
export function telechargerXlsx(nom: string, nomFeuille: string, lignes: string[][], colonnesNombres: number[] = []): void {
  const url = URL.createObjectURL(new Blob([ecrireXlsx(nomFeuille, lignes, colonnesNombres)], { type: TYPE_XLSX }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  URL.revokeObjectURL(url);
}
