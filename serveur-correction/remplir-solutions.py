"""
Ajoute la solution possible aux exercices déjà corrigés « parfait » ou « a-ameliorer » qui n'en ont pas
(corrigés avant l'ajout de GITHUB_TOKEN_SOLUTIONS, ou par un correcteur d'une ancienne version).

    python remplir-solutions.py             affiche ce qui serait fait, sans rien écrire
    python remplir-solutions.py --ecrire    écrit les solutions

Ne touche qu'au champ solutionPossible; ne retire jamais rien.
"""
import sys

from google.cloud import firestore

import correcteur as c
import evaluation as ev


def principal() -> None:
    ecrire = "--ecrire" in sys.argv
    c.lire_env(c.os.path.join(c.ICI, "correcteur.env"))
    cfg = c.Config()
    if not cfg.github_token_solutions:
        raise SystemExit("GITHUB_TOKEN_SOLUTIONS absent de correcteur.env")
    db = firestore.Client(project=cfg.projet)
    solutionnaire = c.Solutionnaire(cfg)

    a_remplir = sans_solution = 0
    for doc in db.collection_group("exercices").stream():
        d = doc.to_dict() or {}
        if d.get("statut") not in ("parfait", "a-ameliorer") or d.get("solutionPossible"):
            continue
        solution = solutionnaire.solution(doc.id)
        if not solution or not ev.normaliser_code(solution):
            sans_solution += 1
            print(f"  aucune solution dans le solutionnaire : {doc.id}")
            continue
        a_remplir += 1
        print(f"  {'écrit' if ecrire else 'à écrire'} : {doc.reference.path}")
        if ecrire:
            doc.reference.update({"solutionPossible": solution[:ev.MAX_CODE]})
    print(f"{a_remplir} solution(s) {'écrite(s)' if ecrire else 'à écrire (relancer avec --ecrire)'}; "
          f"{sans_solution} exercice(s) sans solution dans le solutionnaire.")


if __name__ == "__main__":
    principal()
