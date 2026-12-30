import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { nomsDuCode, nomsNonOfferts } from "./noms.ts";

const noms = (code) => Object.fromEntries(nomsDuCode(code).map((p) => [p.nom, p.variables]));

test("toutes les traces du site : chaque nom de la solution est offert, et aucun autre", async () => {
  const dossier = new URL("../../data/traces/", import.meta.url);
  let nb = 0;
  for (const f of readdirSync(dossier).filter((x) => x.endsWith(".ts"))) {
    for (const t of (await import(new URL(f, dossier))).default) {
      assert.deepEqual(nomsNonOfferts(t.code, t), [], t.id);
      const attendus = new Map(t.portees.map((p) => [p.nom, p.variables]));
      for (const p of nomsDuCode(t.code)) {
        assert.deepEqual([...p.variables].sort(), [...(attendus.get(p.nom) ?? [])].sort(), `${t.id}, ${p.nom}`);
      }
      nb++;
    }
  }
  assert.ok(nb > 5);
});

test("exemple d'évaluation", () => {
  const e = JSON.parse(readFileSync(new URL("../Evaluations/exemple-controle.json", import.meta.url), "utf8"));
  for (const t of e.elements.filter((x) => x.type === "trace")) assert.deepEqual(nomsNonOfferts(t.code, t), []);
});

test("affectations", () => {
  assert.deepEqual(noms("a = b = 1\nc, (d, *e) = f(x=3)\ng: int = 2\nt[i] = 4\no.champ = 5\na += 1\nif a == 3: h = 1; k = 2"), {
    globale: ["a", "b", "c", "d", "e", "g", "h", "k"],
  });
});

test("chaînes, commentaires et instructions sur plusieurs lignes", () => {
  assert.deepEqual(noms('a = """\nfaux = 1\n"""\n# faux = 2\nb = [\n  1,\n  2,\n]\nprint(f"z = {a}", end="")\nc = 1 + \\\n  2\nd = "#"\nété = 1'), {
    globale: ["a", "b", "c", "d", "été"],
  });
});

test("boucles, with, except, :=, compréhensions, import", () => {
  const code =
    "from math import pi, sqrt\nimport random\nfor i, (x, y) in enumerate(l):\n  pass\nwith open('f') as fic:\n  pass\ntry:\n  pass\nexcept ValueError as err:\n  pass\nwhile (n := 3) > 4: m = 1\nq = [w for w in l]\nd = {1: 2}[1:2]";
  assert.deepEqual(noms(code).globale, ["pi", "i", "x", "y", "fic", "err", "n", "m", "q", "d"]);
});

test("fonctions : paramètres, locales, global, imbriquées", () => {
  const code = `
def f(a, b: int = g(1, 2), *args, c=[1, 2], **autres) -> int:
    global total
    total = a
    r = a + b

    return r
def vide(): pass
def dehors(n):
    k = 2
    def dedans():
        nonlocal k
        k = n
        z = 1
    dedans()
x = f(1)
`;
  assert.deepEqual(noms(code), {
    globale: ["total", "x"],
    f: ["a", "b", "args", "c", "autres", "r"],
    vide: [],
    dehors: ["n", "k"],
    dedans: ["z", "k", "n"],
  });
});

test("lambda", () => {
  assert.deepEqual(noms("carre = lambda x: x * x\nt = sorted(l, key=lambda c: c[1])"), { globale: ["t"], "<lambda>": ["x", "c"] });
});
