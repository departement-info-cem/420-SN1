"""Convertit les contrôles (questionnaires-evaluation/Rxx/sommatif-*.py) en fichiers JSON pour l'Éditeur des évaluations
(onglet Éditeur → « Importer un fichier JSON… »; format : web/src/components/Evaluations/importation.ts).

Usage (depuis la racine du dépôt) :
    python -X utf8 outils/convertir-controles.py <questionnaires-evaluation.zip ou son dossier> [dossier de sortie]
    (sortie par défaut : 420-SN1-prof/evaluations/, à côté de ce dépôt; un fichier rxx.json par rencontre)

Les fichiers produits contiennent les RÉPONSES : ne jamais les mettre dans ce dépôt, qui est public.

- Chaque fichier sommatif-vN.py est une VERSION du contrôle : la question n de chaque fichier devient une variante de la
  question n (même ordre dans toutes les versions). sommatif-unique.py : une seule version.
- Chaque question vaut 1 point; énoncé « Qu'affiche ce code dans la console ? ».
- Les données communes (ex. obtenir_dataframe() de R11) sont montrées dans les consignes et exécutées avant chaque question.
- Les éléments ajoutés à la main dans un fichier existant (traces d'exécution de R02 à R05) sont conservés, après les questions.
- VÉRIFICATION : chaque extrait est EXÉCUTÉ (Python, avec NumPy et pandas pour R10-R11) et sa sortie est comparée à la
  « Réponse attendue » du fichier; un écart est signalé. N'exécuter que des fichiers de confiance (les questionnaires du
  cours). Les fichiers formatif.py ne sont pas convertis.
"""
import contextlib
import io
import json
import pathlib
import re
import sys

import tempfile
import zipfile

entree = pathlib.Path(sys.argv[1])
depot = pathlib.Path(__file__).resolve().parent.parent
prive = depot.parent / "420-SN1-prof"
if len(sys.argv) <= 2 and not prive.is_dir():
    raise SystemExit(f"Dépôt privé introuvable ({prive}) : donne le dossier de sortie en deuxième argument.")
sortie = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else prive / "evaluations"
if depot in [sortie.resolve(), *sortie.resolve().parents]:
    raise SystemExit("Refusé : ce dépôt est public et ces fichiers contiennent les réponses.")
if entree.suffix.lower() == ".zip":
    temporaire = pathlib.Path(tempfile.mkdtemp(prefix="controles-"))
    with zipfile.ZipFile(entree) as z:
        z.extractall(temporaire)
    entree = temporaire
# Le dossier qui contient R02, R03… (le zip contient un dossier « questionnaires-evaluation »).
source = next((p for p in [entree, *entree.rglob("*")] if p.is_dir() and (p / "R02").is_dir()), entree)
sortie.mkdir(parents=True, exist_ok=True)

ENTETE = re.compile(r"^# =+ Numéro #(\d+) =+\s*$", re.M)
REPONSE = re.compile(r'^# Réponse attendue : "(.*)"\s*$', re.M)
CONSIGNES = (
    "Pour chaque question, écris **exactement** ce que le code affiche dans la console.\n\n"
    "- Les espaces entre les éléments comptent : `print(..., end=\" \")` ajoute une espace.\n"
    "- Les espaces à la fin de la ligne ne comptent pas.\n"
    "- Notes, calculatrice et PyCharm non permis."
)


def lire(fichier: pathlib.Path):
    texte = fichier.read_text(encoding="utf-8")
    doc = texte.split('"""')[1]
    rencontre = re.search(r"^Rencontre (R\d\d) : (.+)$", doc, re.M)
    corps = texte.split('"""', 2)[2]
    morceaux = ENTETE.split(corps)
    commun = morceaux[0]
    questions = []
    for i in range(1, len(morceaux), 2):
        bloc = morceaux[i + 1]
        r = REPONSE.search(bloc)
        if not r:
            raise SystemExit(f"{fichier} : numéro {morceaux[i]} sans réponse attendue")
        code = bloc[: r.start()]
        code = "\n".join(l for l in code.splitlines() if not l.startswith("# (image originale"))
        questions.append({"numero": int(morceaux[i]), "code": code.strip("\n"), "reponse": r.group(1)})
    return rencontre.group(1), rencontre.group(2).strip(), commun, questions


def executer(code: str) -> str:
    tampon = io.StringIO()
    with contextlib.redirect_stdout(tampon):
        exec(compile(code, "<question>", "exec"), {"__name__": "__main__"})
    return tampon.getvalue()


bilan = []
for dossier in sorted(p for p in source.iterdir() if p.is_dir()):
    fichiers = sorted(dossier.glob("sommatif-v*.py")) or sorted(dossier.glob("sommatif-unique.py"))
    if not fichiers:
        continue
    versions = [lire(f) for f in fichiers]
    rid, titre, commun, _ = versions[0]
    nombre = len(versions[0][3])
    assert all(len(v[3]) == nombre for v in versions), f"{rid} : nombre de questions différent d'une version à l'autre"

    # Données communes (R11) : code exécuté avant chaque question et montré dans les consignes.
    code_commun = "\n".join(l for l in commun.splitlines() if l.strip() and not l.startswith("# =") and not l.startswith("# Image du résultat"))
    affichage_commun = ""
    if "def " in code_commun:
        lignes = code_commun.splitlines()
        i = next((k for k, l in enumerate(lignes) if l.startswith("# print(")), None)
        if i is not None:
            affichage_commun = "\n".join(l[4:] if l.startswith("#   ") else l[2:] for l in lignes[i + 1 :])
            code_commun = "\n".join(lignes[:i])
    else:
        code_commun = ""

    consignes = CONSIGNES
    if code_commun:
        consignes += (
            "\n\n**Les données utilisées par toutes les questions :**\n\n```python\n" + code_commun.strip() + "\n```\n\n"
            "`print(obtenir_dataframe())` affiche :\n\n```text\n" + affichage_commun.rstrip() + "\n```"
        )

    # Explications déjà rédigées dans le fichier existant : gardées pour chaque extrait dont le code n'a pas changé.
    cible = sortie / f"{rid.lower()}.json"
    explications = {}
    ajouts = []  # traces ou codes ajoutés à la main, absents des questionnaires
    if cible.exists():
        for e in json.loads(cible.read_text(encoding="utf-8"))["elements"]:
            explications.update({v["code"]: v["explication"] for v in e.get("variantes", [e]) if v.get("explication")})
            if e["type"] != "question":
                ajouts.append(e)

    elements = []
    for n in range(nombre):
        variantes = []
        for v_index, (_, _, _, qs) in enumerate(versions):
            q = qs[n]
            obtenue = executer((code_commun + "\n" if code_commun else "") + q["code"])
            attendue = q["reponse"]
            # La réponse du fichier est la sortie sur une ligne (sans le saut de ligne final de print).
            ok = obtenue.rstrip("\n") == attendue or obtenue.replace("\n", "") == attendue
            if not ok:
                print(f"  ✗ {rid} v{v_index + 1} n°{q['numero']} : fichier {attendue!r}, exécution {obtenue!r}")
            variante = {"code": q["code"], "reponse": attendue}
            if q["code"] in explications:
                variante["explication"] = explications[q["code"]]
            variantes.append(variante)
            bilan.append(ok)
        element = {"type": "question", "id": f"q{n + 1}", "points": 1, "enonce": "Qu'affiche ce code dans la console ?"}
        if code_commun:
            element["prealable"] = code_commun.strip()  # exécuté avant le pas à pas montré après la soumission
        if len(variantes) > 1:
            element["variantes"] = variantes
        else:
            element.update(variantes[0])
        elements.append(element)

    if any(e["type"] == "trace" for e in ajouts):
        consignes = consignes.replace("Pour chaque question, écris", f"Pour les questions 1 à {nombre}, écris").replace(
            "dans la console.\n\n", f"dans la console. À la question {nombre + 1}, complète la trace d'exécution.\n\n", 1
        )
    elements += ajouts

    evaluation = {
        "id": rid.lower(),
        "titre": f"Contrôle {rid} · {titre}",
        "categorie": "controle",
        "nature": "sommative",
        "consignes": consignes,
        "dureeMin": None,
        "revelerReponses": True,
        "elements": elements,
    }
    cible.write_text(json.dumps(evaluation, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{rid} : {len(versions)} version(s) × {nombre} questions → {rid.lower()}.json")

print(f"\nRéponses vérifiées par exécution : {sum(bilan)} / {len(bilan)}")
