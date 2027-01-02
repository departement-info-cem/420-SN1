// Tests de l'extraction du catalogue. Lancer : « npm run test:exercices » (dans web/).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { extraireExercices, extraireNotions, formeOriginale, slug } = require("./extraire");

const page = `
::::info Exercice - EXPRESSIONS

📁 Écrivez vos réponses dans le fichier [*Markdown*](/x) \`r01_expressions.md\` (ou sur papier).

:::note Notions visées
Opérateurs arithmétiques (\`/\`, \`//\`, \`%\`), priorité des opérations, \`round()\`
:::

::::

::::info Exercice - Sans fichier
Texte.
:::note Notions visées
Variables
:::
::::

::::info Exercice - Sans notions
📁 \`r01_a.py\`
::::
`;

test("extraireExercices : fichier, titre, notions, rencontre", () => {
  const ex = extraireExercices(page, 1);
  assert.equal(ex.length, 3);
  assert.equal(ex[0].id, "r01_expressions");
  assert.equal(ex[0].titre, "EXPRESSIONS");
  assert.equal(ex[0].rencontre, 1);
  assert.deepEqual(ex[0].notions.map((n) => n.label), [
    "Opérateurs arithmétiques (/, //, %)",
    "priorité des opérations",
    "round()",
  ]);
});

test("extraireExercices : sans fichier, l'id vient du titre; sans notions, liste vide", () => {
  const ex = extraireExercices(page, 1);
  assert.equal(ex[1].id, "r01_sans_fichier");
  assert.deepEqual(ex[2].notions, []);
  assert.equal(ex[2].id, "r01_a");
});

test("extraireExercices : identifiants dupliqués rendus uniques", () => {
  const dup = "::::info Exercice - A\n`r02_x.py`\n::::\n::::info Exercice - B\n`r02_x.py`\n::::\n";
  assert.deepEqual(extraireExercices(dup, 2).map((e) => e.id), ["r02_x", "r02_x_2"]);
});

test("extraireNotions : virgules entre parenthèses, doublons, slug", () => {
  const n = extraireNotions("Boucle while, boucle while, f-strings (formatage, alignement)");
  assert.equal(n.length, 2);
  assert.equal(slug("Opérateurs arithmétiques"), "operateurs-arithmetiques");
});

test("extraireNotions : symboles du code gardés dans le nom, sans changer l'identifiant", () => {
  const n = extraireNotions("chargement CSV `read_csv()`, opérateurs arithmétiques (`*`, `**`), **gras** et _italique_, [lien `a_b`](/x)");
  assert.deepEqual(n, [
    { id: "chargement-csv-readcsv", label: "chargement CSV read_csv()" },
    { id: "operateurs-arithmetiques", label: "opérateurs arithmétiques (*, **)" },
    { id: "gras-et-italique", label: "gras et italique" },
    { id: "lien-ab", label: "lien a_b" },
  ]);
});

test("pages réelles du cours : identifiants uniques, notions présentes", () => {
  const dossier = path.join(__dirname, "..", "..", "docs", "01-cours");
  if (!fs.existsSync(dossier)) return;
  const tous = [];
  for (const nom of fs.readdirSync(dossier).sort()) {
    const m = /^\d+-rencontre(\d+)\.mdx?$/.exec(nom);
    if (m) tous.push(...extraireExercices(fs.readFileSync(path.join(dossier, nom), "utf8"), Number(m[1])));
  }
  assert.ok(tous.length > 40, `exercices trouvés : ${tous.length}`);
  assert.equal(new Set(tous.map((e) => e.id)).size, tous.length);
  for (const e of tous) assert.match(e.id, /^[a-z0-9_]{1,80}$/, e.id);
  console.log(`  ${tous.length} exercices, ${tous.filter((e) => !e.notions.length).length} sans notions`);
  for (const e of tous.filter((e) => !e.notions.length)) console.log(`   sans notions : ${e.id}`);
});

test("forme transformée par Docusaurus (:::info[Titre]) reconnue comme la forme d'origine", () => {
  assert.equal(formeOriginale("    ::::info[Exercice - A]"), "    ::::info Exercice - A");
  assert.equal(formeOriginale(":::note[Notions visées]"), ":::note Notions visées");
  assert.equal(formeOriginale("texte [lien](x)"), "texte [lien](x)");
  const transformee = page.replace(/^(\s*:{3,}\w[\w-]*) +(.*)$/gm, "$1[$2]");
  assert.deepEqual(extraireExercices(transformee, 1), extraireExercices(page, 1));
});

test("remark : l'exercice et sa note « Notions visées » reçoivent l'identifiant", async () => {
  const { avant, apres } = require("./remark");
  const [{ unified }, { default: parse }, { default: directive }] = await Promise.all([import("unified"), import("remark-parse"), import("remark-directive")]);
  const source = [
    "::::info[Exercice - Un]",
    "Fichier `r02_un.py`.",
    "",
    ":::note[Autre note]",
    "Texte.",
    ":::",
    "",
    ":::note[Notions visées]",
    "`round()`",
    ":::",
    "::::",
    "",
    ":::note[Notions visées]",
    "Hors d'un exercice.",
    ":::",
  ].join("\n");
  const arbre = unified().use(parse).use(directive).parse(source);
  avant()(arbre, { path: "docs/02-rencontre2.mdx", value: source });
  apres()(arbre);
  const props = [];
  (function visiter(n) {
    if (n.type === "containerDirective") props.push(n.data?.hProperties ?? null);
    (n.children ?? []).forEach(visiter);
  })(arbre);
  assert.deepEqual(props, [{ exerciceId: "r02_un" }, null, { notionsDe: "r02_un" }, null]);
});
