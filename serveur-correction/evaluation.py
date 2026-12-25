"""
Logique de correction sans dépendance externe (testée par test_evaluation.py) :
- exécution du programme de l'étudiant (conteneur Docker isolé, ou localement pour le développement) : un FAIT
  (s'exécute, plante, dépasse le délai, attend une saisie), seulement avec consentement, comme preuve pour Qwen
  (sans consentement, l'exercice est seulement « remis », sans aucune vérification);
- statut (parfait / a-ameliorer / erreur) déterminé par Qwen, seulement avec le consentement de l'étudiant, encadré par
  une règle mécanique : un programme qui plante ou dépasse le délai est toujours « erreur »;
- message envoyé à Qwen et validation de sa réponse;
- contenu des documents Firestore à écrire.

Décision de l'enseignant : la sortie seule ne suffit pas à juger un exercice (on peut obtenir le bon affichage d'une
mauvaise façon). Il n'y a donc plus de tests de sortie (.json) : c'est Qwen qui juge, avec l'exécution comme preuve.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import uuid
from dataclasses import dataclass

STATUTS = ("parfait", "a-ameliorer", "erreur")
ETATS_EXECUTION = ("ok", "saisie", "erreur", "delai")
TYPES_LIGNE = ("erreur", "amelioration")
ETATS_NOTION = ("acquise", "a-revoir", "non-demontree")

DELAI_EXECUTION = 5          # secondes
MAX_SORTIE = 64_000          # caractères gardés de la sortie
MAX_SORTIE_QWEN = 3_000      # extrait de la sortie transmis à Qwen
MAX_CODE = 20_000            # normaliser.ts n'affiche pas un codeEtudiant plus long
MAX_LIGNES_IAG = 20
MAX_EXPLICATION = 400
MAX_REMARQUE = 1500
MAX_JUSTIFICATION = 600      # normaliser.ts : justification bornée à 600


# ── Exécution ────────────────────────────────────────────────────────────────────────

@dataclass
class ResultatExecution:
    """
    etat : « ok » (se termine normalement), « saisie » (s'arrête sur un input() : aucune entrée n'est fournie, ce n'est
    pas une erreur), « erreur » (exception ou erreur de syntaxe), « delai » (dépasse le délai, ex. boucle infinie).
    """
    etat: str
    sortie: str
    erreurs: str
    ligne_erreur: int | None = None

    @property
    def plante(self) -> bool:
        return self.etat in ("erreur", "delai")


def commande_execution(mode: str, dossier: str, fichier: str, delai: int, image: str) -> tuple[list[str], str | None]:
    """Commande qui exécute le programme de l'étudiant, et nom du conteneur (None en mode local)."""
    if mode == "local":
        # DÉVELOPPEMENT SEULEMENT : le code de l'étudiant s'exécute sans isolation.
        # -X utf8 : -I ignore PYTHONIOENCODING; sans lui, Windows affiche les accents en cp1252.
        return [sys.executable, "-I", "-X", "utf8", os.path.join(dossier, fichier)], None
    nom = f"sn1-correction-{uuid.uuid4().hex[:12]}"
    return [
        "docker", "run", "--rm", "-i", "--name", nom,
        "--network", "none",
        "--memory", "256m", "--memory-swap", "256m",
        "--cpus", "0.5",
        "--pids-limit", "64",
        "--read-only", "--tmpfs", "/tmp:size=16m",
        "--user", "65534:65534",
        "--cap-drop", "ALL",
        "--security-opt", "no-new-privileges",
        "-v", f"{dossier}:/code:ro",
        "-w", "/tmp",
        image,
        "timeout", "-s", "KILL", str(delai), "python", "-I", "-X", "utf8", f"/code/{fichier}",
    ], nom


def _texte(valeur) -> str:
    if valeur is None:
        return ""
    return valeur.decode("utf-8", "replace") if isinstance(valeur, bytes) else valeur


def lignes_traceback(erreurs: str, fichier: str) -> list[int]:
    """Numéro de la dernière ligne du fichier de l'étudiant dans la trace d'erreur (exception ou syntaxe)."""
    trouvees = re.findall(r'File "[^"]*?' + re.escape(fichier) + r'", line (\d+)', erreurs)
    return [int(trouvees[-1])] if trouvees else []


def attend_une_saisie(erreurs: str) -> bool:
    """Le programme s'est arrêté sur un input() faute d'entrée (EOFError levée par input) : ce n'est pas une erreur."""
    return "EOFError" in erreurs and re.search(r"\binput\(", erreurs) is not None


def executer_programme(code: str, fichier: str, mode: str, image: str, delai: int = DELAI_EXECUTION) -> ResultatExecution:
    """Exécute une fois le programme de l'étudiant, sans entrée au clavier, dans un dossier temporaire."""
    dossier = tempfile.mkdtemp(prefix="sn1-")
    try:
        # Lisible par l'utilisateur sans privilège du conteneur (65534).
        os.chmod(dossier, 0o755)
        chemin = os.path.join(dossier, fichier)
        with open(chemin, "w", encoding="utf-8", newline="\n") as f:
            f.write(code)
        os.chmod(chemin, 0o644)

        commande, conteneur = commande_execution(mode, dossier, fichier, delai, image)
        try:
            fini = subprocess.run(
                commande,
                input="",
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                # En mode docker, « timeout » coupe le programme; ce délai-ci ne couvre que le démarrage du conteneur.
                timeout=delai + (2 if mode == "local" else 30),
            )
        except subprocess.TimeoutExpired as e:
            if conteneur:
                subprocess.run(["docker", "rm", "-f", conteneur], capture_output=True)
            return ResultatExecution("delai", _texte(e.stdout)[:MAX_SORTIE], _texte(e.stderr)[:MAX_SORTIE])

        sortie = fini.stdout[:MAX_SORTIE].replace("\r\n", "\n")
        erreurs = fini.stderr[:MAX_SORTIE].replace("\r\n", "\n")
        if mode != "local" and fini.returncode in (125, 126, 127) and "Traceback" not in erreurs:
            # Docker lui-même a échoué (image absente, démon arrêté) : ce n'est pas la faute de l'étudiant.
            raise RuntimeError(f"Exécution impossible (docker, code {fini.returncode}) : {erreurs.strip()[:500]}")
        if fini.returncode in (124, 137) or fini.returncode == -9:
            return ResultatExecution("delai", sortie, erreurs)
        if fini.returncode == 0:
            return ResultatExecution("ok", sortie, erreurs)
        if attend_une_saisie(erreurs):
            return ResultatExecution("saisie", sortie, erreurs)
        lignes = [n for n in lignes_traceback(erreurs, fichier) if n <= nombre_lignes(code)]
        return ResultatExecution("erreur", sortie, erreurs, lignes[0] if lignes else None)
    finally:
        shutil.rmtree(dossier, ignore_errors=True)


# ── Qwen ─────────────────────────────────────────────────────────────────────────────

SCHEMA_QWEN = {
    "type": "object",
    "additionalProperties": False,
    "required": ["statut", "lignes", "notions", "remarque"],
    "properties": {
        "statut": {"type": "string", "enum": list(STATUTS)},
        "lignes": {
            "type": "array",
            "maxItems": MAX_LIGNES_IAG,
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["ligne", "type", "explication"],
                "properties": {
                    "ligne": {"type": "integer", "minimum": 1},
                    "type": {"type": "string", "enum": list(TYPES_LIGNE)},
                    "explication": {"type": "string", "maxLength": MAX_EXPLICATION},
                },
            },
        },
        "notions": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["id", "etat", "justification"],
                "properties": {
                    "id": {"type": "string"},
                    "etat": {"type": "string", "enum": list(ETATS_NOTION)},
                    "justification": {"type": "string", "maxLength": MAX_JUSTIFICATION},
                },
            },
        },
        "remarque": {"type": "string", "maxLength": MAX_REMARQUE},
    },
}

CONSIGNES_SYSTEME = """Tu es correcteur dans un cours d'introduction à la programmation Python au collégial (420-SN1).
Tu analyses le programme d'un étudiant pour un exercice à faire à la maison. Tu écris en français, en tutoyant l'étudiant.

Règles :
- Tu décides le statut de l'exercice :
  « parfait » : le programme répond à l'énoncé, donne le bon résultat pour toutes les valeurs possibles (pas seulement
  celles de l'exemple) et applique correctement les notions visées;
  « a-ameliorer » : le résultat est correct, mais une notion visée est mal appliquée ou contournée (valeur écrite en
  dur, calcul fait à la main au lieu du code, consigne de l'énoncé non suivie sans fausser le résultat);
  « erreur » : le programme plante, donne un résultat faux, ou ne fait pas ce que l'énoncé demande.
  Obtenir la sortie attendue ne suffit pas : vérifie COMMENT elle est obtenue.
- Un programme qui plante ou dépasse le délai à l'exécution est toujours « erreur ». S'il s'arrête seulement parce
  qu'il attend une saisie au clavier (input), ce n'est pas une erreur : juge le code.
- Si le statut est « parfait », « lignes » ne contient aucune ligne de type « erreur ».
- Les numéros de ligne renvoient au code numéroté fourni (« 12| … » = ligne 12). N'invente jamais de ligne.
- « erreur » : la ligne provoque une exception ou un résultat faux. « amelioration » : le programme fonctionne, mais la
  ligne applique mal une notion visée ou peut être plus claire.
- Pour chaque notion visée (et seulement celles-là, avec leur identifiant exact) : « acquise », « a-revoir » ou
  « non-demontree » (l'exercice ne permet pas de conclure), avec une justification courte.
- Ne donne jamais la solution complète ni de code corrigé : guide l'étudiant par des questions et des pistes.
- La remarque générale fait au plus 5 phrases, encourageantes et précises.
- Si le programme est correct et bien écrit, « lignes » est une liste vide.
- Juge le code par rapport aux « notions vues » fournies : n'exige jamais et ne suggère jamais une notion « pas encore
  vue ». Un étudiant peut en utiliser une : ne le pénalise pas, vérifie seulement qu'elle est bien utilisée.
- Applique les règles de correction de l'enseignant fournies. En cas de contradiction : règle de l'exercice, puis de la
  rencontre, puis générale. Ces règles priment sur les consignes ci-dessus, sauf la règle sur un programme qui plante.
Réponds uniquement avec l'objet JSON demandé."""


# ── Règles de correction (regles-correction.md du solutionnaire) ─────────────────────

def _cle_titre(titre: str) -> str:
    """Titre comparable : minuscules, sans accents ni ponctuation (« Règles générales » → « regles generales »)."""
    t = unicodedata.normalize("NFD", titre).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9_]+", " ", t).strip()


def _sections(texte: str, niveau: int) -> list[tuple[str, str]]:
    """(titre, contenu) de chaque section du niveau donné (« ## » = 2), hors blocs de code."""
    sections, titre, lignes, dans_code = [], None, [], False
    marque = "#" * niveau + " "
    for ligne in texte.replace("\r\n", "\n").split("\n"):
        if ligne.lstrip().startswith("```"):
            dans_code = not dans_code
        if not dans_code and ligne.startswith(marque):
            if titre is not None:
                sections.append((titre, "\n".join(lignes).strip()))
            titre, lignes = ligne[len(marque):].strip(), []
        elif titre is not None:
            # Une section de niveau supérieur (ex. « ## » pendant qu'on lit des « ### ») termine la section courante.
            if not dans_code and re.match(r"#{1,%d} " % (niveau - 1), ligne):
                sections.append((titre, "\n".join(lignes).strip()))
                titre, lignes = None, []
            else:
                lignes.append(ligne)
    if titre is not None:
        sections.append((titre, "\n".join(lignes).strip()))
    return sections


def analyser_regles(texte: str) -> dict:
    """
    regles-correction.md → { "generales": str, "rencontres": {numéro: str}, "exercices": {identifiant: str} }.
    Sections reconnues (titres de niveau 2) : « Règles générales », « Règles par rencontres », « Règles par exercices »;
    sous-sections de niveau 3 : « Rencontre 4 », « r03_min_max ».
    """
    regles = {"generales": "", "rencontres": {}, "exercices": {}}
    for titre, contenu in _sections(texte, 2):
        cle = _cle_titre(titre)
        if cle.startswith("regles generales"):
            regles["generales"] = contenu
        elif cle.startswith("regles par rencontre"):
            for sous_titre, sous_contenu in _sections(contenu, 3):
                numero = re.search(r"\d+", sous_titre)
                if numero and sous_contenu:
                    regles["rencontres"][int(numero.group())] = sous_contenu
        elif cle.startswith("regles par exercice"):
            for sous_titre, sous_contenu in _sections(contenu, 3):
                identifiant = re.search(r"[A-Za-z0-9_]+", sous_titre.replace("`", ""))
                if identifiant and sous_contenu:
                    regles["exercices"][identifiant.group().lower()] = sous_contenu
    return regles


def regles_applicables(regles: dict | None, rencontre: int, exercice_id: str) -> str | None:
    """Texte des règles à transmettre à Qwen pour cet exercice (générales + rencontre + exercice), ou None."""
    if not regles:
        return None
    parties = []
    if regles.get("generales"):
        parties.append("Règles générales :\n" + regles["generales"])
    if regles.get("rencontres", {}).get(rencontre):
        parties.append(f"Règles de la rencontre {rencontre} :\n" + regles["rencontres"][rencontre])
    if regles.get("exercices", {}).get(exercice_id.lower()):
        parties.append(f"Règles de l'exercice {exercice_id} :\n" + regles["exercices"][exercice_id.lower()])
    return "\n\n".join(parties) or None


# ── Notions vues (pages du cours, catalogue.json « rencontres ») ──────────────────────

def notions_vues(rencontres: dict, rencontre: int) -> str | None:
    """
    Résumé pour Qwen : sujets des rencontres 1 à N (« vues »), puis ceux des rencontres suivantes (« pas encore vues »).
    Les sujets facultatifs (onglets en italique) sont indiqués comme tels.
    """
    if not rencontres:
        return None
    vues, futures = [], []
    for numero in sorted(rencontres, key=int):
        r = rencontres[numero]
        sujets = list(r.get("sujets", []))
        if r.get("facultatifs"):
            sujets.append("facultatif : " + ", ".join(r["facultatifs"]))
        if not sujets:
            continue  # TP, examens : aucune matière nouvelle
        ligne = f"- Rencontre {numero} ({r.get('titre', '')}) : " + ", ".join(sujets)
        (vues if int(numero) <= rencontre else futures).append(ligne)
    texte = "Notions vues jusqu'à la rencontre de l'exercice :\n" + ("\n".join(vues) or "(aucune)")
    if futures:
        texte += "\n\nNotions PAS ENCORE VUES (rencontres suivantes, ne pas exiger ni suggérer) :\n" + "\n".join(futures)
    return texte


def normaliser_code(code: str) -> str:
    """Pour comparer deux versions d'un fichier : fins de ligne, espaces de fin de ligne et lignes vides finales ignorés."""
    return "\n".join(l.rstrip() for l in code.replace("\r\n", "\n").split("\n")).strip()


def numeroter(code: str) -> str:
    lignes = code.replace("\r\n", "\n").split("\n")
    largeur = len(str(len(lignes)))
    return "\n".join(f"{i:>{largeur}}| {l}" for i, l in enumerate(lignes, start=1))


def nombre_lignes(code: str) -> int:
    return len(code.replace("\r\n", "\n").split("\n"))


LIBELLE_EXECUTION = {
    "ok": "le programme s'exécute sans erreur",
    "saisie": "le programme s'arrête sur un input() : aucune saisie n'est fournie à l'exécution (ce n'est pas une erreur)",
    "erreur": "le programme PLANTE (exception ou erreur de syntaxe)",
    "delai": f"le programme DÉPASSE LE DÉLAI de {DELAI_EXECUTION} s (boucle infinie?)",
}


def resume_execution(execution: ResultatExecution) -> str:
    texte = f"Exécution (sans saisie au clavier) : {LIBELLE_EXECUTION[execution.etat]}."
    if execution.ligne_erreur:
        texte += f" Ligne de l'erreur : {execution.ligne_erreur}."
    if execution.sortie.strip():
        texte += "\nSortie affichée :\n" + execution.sortie.strip()[:MAX_SORTIE_QWEN]
    if execution.etat == "erreur" and execution.erreurs.strip():
        texte += "\nMessage d'erreur :\n" + "\n".join(execution.erreurs.strip().splitlines()[-4:])[:800]
    return texte


def message_qwen(exercice: dict, code: str, execution: ResultatExecution, regles: str | None,
                 vues: str | None = None) -> list[dict]:
    notions = "\n".join(f"- {n['id']} : {n['label']}" for n in exercice.get("notions", [])) or "(aucune)"
    parties = [
        f"Exercice : {exercice.get('titre', '')} (rencontre {exercice.get('rencontre')})",
        "Énoncé :\n" + (exercice.get("enonce") or "(non fourni)"),
        "Notions visées (identifiant : libellé) :\n" + notions,
    ]
    if vues:
        parties.append(vues)
    if regles:
        parties.append("Règles de correction de l'enseignant :\n" + regles.strip())
    parties += [
        resume_execution(execution),
        "Code de l'étudiant (numéroté) :\n" + numeroter(code),
    ]
    return [
        {"role": "system", "content": CONSIGNES_SYSTEME},
        {"role": "user", "content": "\n\n".join(parties)},
    ]


def extraire_json(texte: str) -> dict:
    """Objet JSON de la réponse (certains modèles ajoutent un bloc <think> ou des balises ```json)."""
    texte = re.sub(r"<think>.*?</think>", "", texte, flags=re.S).strip()
    texte = re.sub(r"^```(?:json)?\s*|\s*```$", "", texte).strip()
    debut, fin = texte.find("{"), texte.rfind("}")
    if debut < 0 or fin < debut:
        raise ValueError("aucun objet JSON dans la réponse")
    return json.loads(texte[debut:fin + 1])


def statut_encadre(statut: str, execution: ResultatExecution, lignes: list[dict]) -> str:
    """
    Règle mécanique qui encadre le statut de Qwen : un programme qui plante ou dépasse le délai est toujours « erreur »;
    « parfait » est incompatible avec une ligne signalée comme erreur (→ « erreur ») ou comme amélioration
    (→ « a-ameliorer »).
    """
    if execution.plante:
        return "erreur"
    if statut == "parfait":
        if any(l["type"] == "erreur" for l in lignes):
            return "erreur"
        if lignes:
            return "a-ameliorer"
    return statut


def valider_reponse_qwen(brut: dict, nb_lignes: int, notions_visees: list[str],
                         execution: ResultatExecution | None = None) -> dict:
    """Réponse nettoyée, ou ValueError si elle est inutilisable. Les éléments hors bornes sont écartés."""
    if not isinstance(brut, dict):
        raise ValueError("la réponse n'est pas un objet")
    if brut.get("statut") not in STATUTS:
        raise ValueError("statut absent ou inconnu")
    lignes, vues = [], set()
    for l in brut.get("lignes", []) or []:
        if not isinstance(l, dict):
            continue
        n, t, e = l.get("ligne"), l.get("type"), l.get("explication")
        if not isinstance(n, int) or isinstance(n, bool) or not 1 <= n <= nb_lignes:
            continue
        if t not in TYPES_LIGNE or not isinstance(e, str) or not e.strip():
            continue
        if (n, t) in vues:
            continue
        vues.add((n, t))
        lignes.append({"ligne": n, "type": t, "explication": e.strip()[:MAX_EXPLICATION]})
    lignes = sorted(lignes, key=lambda x: x["ligne"])[:MAX_LIGNES_IAG]

    notions, ids = [], set()
    for v in brut.get("notions", []) or []:
        if not isinstance(v, dict) or v.get("id") not in notions_visees or v.get("id") in ids:
            continue
        if v.get("etat") not in ETATS_NOTION:
            continue
        ids.add(v["id"])
        j = v.get("justification")
        notions.append({"id": v["id"], "etat": v["etat"], "justification": j.strip()[:MAX_JUSTIFICATION] if isinstance(j, str) else ""})

    remarque = brut.get("remarque")
    if not isinstance(remarque, str) or not remarque.strip():
        raise ValueError("remarque absente")
    if notions_visees and not notions:
        raise ValueError("aucun verdict sur les notions visées")
    statut = brut["statut"] if execution is None else statut_encadre(brut["statut"], execution, lignes)
    return {"statut": statut, "lignes": lignes, "notions": notions, "remarque": remarque.strip()[:MAX_REMARQUE]}


# ── Documents Firestore ──────────────────────────────────────────────────────────────

def lignes_document(execution: ResultatExecution | None, iag: dict | None) -> list[dict]:
    """Numéros de ligne affichables sans validation (aucun texte) : trace de l'exécution et lignes de l'IAG."""
    lignes = []
    if execution and execution.ligne_erreur:
        lignes.append({"ligne": execution.ligne_erreur, "type": "erreur", "source": "execution"})
    if iag:
        lignes += [{"ligne": l["ligne"], "type": l["type"], "source": "iag"} for l in iag["lignes"]]
    return lignes


def champs_exercice(rencontre: int, execution: ResultatExecution | None, code: str, sha: str, iag: dict | None) -> dict:
    """
    Champs de progression/{uid}/exercices/{id} (sans les dates, ajoutées par l'appelant). Une valeur None veut dire
    « retirer le champ » (l'appelant la remplace par DELETE_FIELD).
    - Sans consentement (execution None, iag None) : seulement « remis », sans vérification : ni exécution, ni statut,
      ni code conservé (rien n'est vérifié, rien n'est gardé au-delà du nécessaire).
    - Avec consentement : exécution (preuve transmise à Qwen), statut et verdicts de Qwen, code (écran de comparaison).
    Jamais de texte non validé : les explications, justifications et la remarque vont dans le brouillon.
    """
    return {
        "rencontre": rencontre,
        "remis": True,
        "statut": iag["statut"] if iag else None,
        "execution": ({"etat": execution.etat, **({"ligne": execution.ligne_erreur} if execution.ligne_erreur else {})}
                      if execution else None),
        "commitSha": sha,
        "lignes": lignes_document(execution, iag),
        "notions": [{"id": n["id"], "etat": n["etat"]} for n in iag["notions"]] if iag else [],
        "remarqueEtat": "en-attente" if iag else "aucune",
        "codeEtudiant": code[:MAX_CODE] if execution else None,
    }


def correction_a_garder(ancien: dict, champs: dict) -> dict | None:
    """
    Décision d'un·e enseignant·e (correctionEnseignant, écrite par functions/enseignants.js) encore valable pour ce
    résultat : même version du code (relance de la correction) et consentement toujours donné (code conservé). Sinon None.
    """
    c = ancien.get("correctionEnseignant")
    if not isinstance(c, dict) or c.get("commitSha") != champs["commitSha"] or champs.get("codeEtudiant") is None:
        return None
    return c


def champs_brouillon(sha: str, iag: dict) -> dict:
    """progression/{uid}/brouillons/{id} : texte de Qwen en attente de validation par l'enseignant."""
    return {"commitSha": sha, "remarque": iag["remarque"], "lignes": iag["lignes"], "notions": iag["notions"]}
