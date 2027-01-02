"""Windows : démarre Docker Desktop, Basalt (l'IA), puis le correcteur, sans fenêtre. Appelé par l'agent."""
import glob
import os
import subprocess
import sys

import commun as w


def docker_repond() -> bool:
    try:
        return subprocess.run(["docker", "info"], stdin=subprocess.DEVNULL, capture_output=True, timeout=30,
                              creationflags=w.CACHE).returncode == 0
    except subprocess.TimeoutExpired:
        return False


def docker() -> None:
    try:
        if docker_repond():
            return
        subprocess.run(["docker", "desktop", "start"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=150, creationflags=w.CACHE)
    except FileNotFoundError:
        w.erreur("Docker n'est pas installé.")
    except subprocess.TimeoutExpired:
        pass
    if not w.attendre(docker_repond, 30):
        w.erreur("Docker Desktop ne démarre pas : l'ouvrir sur l'ordinateur pour voir pourquoi.")


def basalt() -> None:
    if w.en_marche("basalt"):
        return
    if w.port_occupe():
        w.erreur("Basalt (ou un autre programme) utilise déjà le port 8080 : fermer sa fenêtre, puis réessayer.")
    moteurs = sorted(glob.glob(os.path.join(w.BASALT, "engine", "*", "bin", "basalt.exe")), key=os.path.getmtime)
    if not moteurs:
        w.erreur("Basalt est introuvable : vérifier BASALT_DOSSIER dans correcteur.env.")
    # Mêmes réglages que « demarrer-basalt.ps1 », option 1 (modèle officiel, carte de 16 Go).
    moteur = w.lancer("basalt", [moteurs[-1], "serve", "--config", os.path.join(w.BASALT, "basalt_config.json"),
                                 "--max-context", "131072", "--kv", "nvfp4", "--spec", "8", "--ple-io", "direct",
                                 "--vision", "dynamic", "--max-running", "1"],
                      os.path.dirname(os.path.dirname(moteurs[-1])))
    # Le modèle charge ensuite : le correcteur l'attend.
    if w.attendre(lambda: moteur.poll() is not None, 5):
        w.erreur("Basalt s'est arrêté tout de suite : le lancer à la main sur l'ordinateur pour voir pourquoi.")


def correcteur() -> None:
    if w.p.correcteur_vivant():
        return
    if os.path.exists(w.p.DEMANDE_ARRET):
        os.remove(w.p.DEMANDE_ARRET)
    processus = w.lancer("correcteur", [sys.executable, "correcteur.py"], w.CODE)
    w.attendre(lambda: w.p.correcteur_vivant() or processus.poll() is not None, 60)
    if processus.poll() is not None:
        w.erreur("Le correcteur s'est arrêté tout de suite : lancer verifier.py sur l'ordinateur pour voir pourquoi.")


docker()
basalt()
correcteur()
