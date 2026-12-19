"""
Vérifie la configuration d'un serveur de correction SANS traiter de message :
    python verifier.py
Contrôle : correcteur.env, clé du compte de service, Firestore, abonnement Pub/Sub, jeton GitHub, Qwen, Docker.
"""
import os
import shutil
import subprocess
import sys

import requests

import correcteur as c


def ligne(ok: bool, quoi: str, detail: str = "") -> bool:
    print(f"  {'OK ' if ok else 'XX '} {quoi}{' : ' + detail if detail else ''}")
    return ok


def principal() -> int:
    c.lire_env(os.path.join(c.ICI, "correcteur.env"))
    tout = True
    print("Vérification du correcteur")

    cle = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "")
    tout &= ligne(os.path.isfile(cle), "clé du compte de service", cle or "GOOGLE_APPLICATION_CREDENTIALS absent")
    if not tout:
        return 1
    source = "correcteur.env" if os.environ.get("GITHUB_TOKEN") else "Secret Manager (CORRECTEUR_GITHUB_TOKEN)"
    cfg = c.Config()
    ligne(True, "jeton GitHub lu", source)

    try:
        from google.cloud import firestore
        db = firestore.Client(project=cfg.projet)
        list(db.collection("autorisations").limit(1).stream())
        ligne(True, "Firestore (lecture)", cfg.projet)
    except Exception as e:  # noqa: BLE001
        tout &= ligne(False, "Firestore (lecture)", str(e).splitlines()[0][:200])

    try:
        from google.cloud import pubsub_v1
        from google.iam.v1 import iam_policy_pb2
        abonne = pubsub_v1.SubscriberClient()
        chemin = abonne.subscription_path(cfg.projet, cfg.abonnement)
        voulu = ["pubsub.subscriptions.consume"]
        reponse = abonne.test_iam_permissions(request=iam_policy_pb2.TestIamPermissionsRequest(resource=chemin, permissions=voulu))
        tout &= ligne(list(reponse.permissions) == voulu, "Pub/Sub (droit de consommer)", chemin)
    except Exception as e:  # noqa: BLE001
        tout &= ligne(False, "Pub/Sub", str(e).splitlines()[0][:200])

    try:
        r = requests.get("https://api.github.com/rate_limit", headers={"Authorization": f"Bearer {cfg.github_token}"}, timeout=10)
        tout &= ligne(r.ok, "jeton GitHub valide", f"HTTP {r.status_code}")
    except requests.RequestException as e:
        tout &= ligne(False, "jeton GitHub", str(e)[:200])

    if not cfg.github_token_solutions:
        tout &= ligne(False, "solutionnaire", "secret CORRECTEUR_GITHUB_TOKEN_SOLUTIONS absent ou inaccessible")
    else:
        try:
            s = c.Solutionnaire(cfg)
            s._indexer()
            ligne(True, "solutionnaire", f"{len(s._index)} solutions dans {cfg.depot_solutions}/{cfg.dossier_solutions}")
        except Exception as e:  # noqa: BLE001
            tout &= ligne(False, "solutionnaire", f"{cfg.depot_solutions} : {str(e)[:200]}")

    try:
        modele = c.modele_qwen(cfg)
        ligne(True, "Qwen", f"{cfg.qwen_url} ({modele})")
    except Exception as e:  # noqa: BLE001
        tout &= ligne(False, "Qwen", str(e)[:200])

    if cfg.mode_execution == "docker":
        docker = shutil.which("docker")
        if not docker:
            tout &= ligne(False, "Docker", "commande « docker » introuvable dans le PATH")
        elif subprocess.run([docker, "info"], capture_output=True, text=True).returncode != 0:
            tout &= ligne(False, "Docker", "le moteur ne répond pas : démarrer Docker Desktop")
        else:
            r = subprocess.run([docker, "image", "inspect", cfg.image], capture_output=True, text=True)
            if r.returncode != 0:
                tout &= ligne(False, "Docker", f"image {cfg.image} absente : lancer « docker pull {cfg.image} »")
            else:
                ligne(True, "Docker", cfg.image)
    else:
        ligne(True, "MODE_EXECUTION=local", "ATTENTION : code des étudiants exécuté sans isolation")

    print("Tout est prêt." if tout else "À corriger avant de démarrer.")
    return 0 if tout else 1


if __name__ == "__main__":
    sys.exit(principal())
