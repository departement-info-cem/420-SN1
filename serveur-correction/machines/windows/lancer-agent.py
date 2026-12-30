"""
Windows : garde l'agent en marche (équivalent de lancer-agent.sh). À laisser ouvert dans une fenêtre :
  .venv\\Scripts\\python.exe machines\\windows\\lancer-agent.py
Ctrl+C arrête l'agent, mais ni l'IA ni le correcteur : désactiver d'abord le serveur sur le site.
"""
import os
import signal
import subprocess
import sys
import time

CODE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ETAT = os.path.join(CODE, "etat")
PRECEDENT = os.path.join(ETAT, "commit-precedent")


def ecrire(ligne: str) -> None:
    with open(os.path.join(CODE, "agent.log"), "a", encoding="utf-8") as f:
        f.write(ligne)
    print(ligne, end="", flush=True)


def revenir(code: int) -> None:
    """Le nouvel agent s'est arrêté avant d'avoir démarré. Aucun fichier suivi n'était modifié avant la mise à jour."""
    with open(PRECEDENT, encoding="utf-8") as f:
        commit = f.read().strip()
    ecrire(f"Le nouvel agent n'a pas démarré (code {code}) : retour au commit {commit}\n")
    if (subprocess.call(["git", "reset", "--hard", commit], cwd=CODE) == 0
            and subprocess.call([sys.executable, "-m", "pip", "install", "-q", "-r", "requirements.txt"], cwd=CODE) == 0):
        open(os.path.join(ETAT, "retour-en-arriere"), "w").close()
    os.remove(PRECEDENT)


def principal() -> int:
    os.makedirs(ETAT, exist_ok=True)
    if sys.stdout:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    # Ctrl+C va aussi à l'agent, qui s'arrête proprement (code 0).
    signal.signal(signal.SIGINT, lambda *_: None)
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUNBUFFERED": "1"}
    while True:
        agent = subprocess.Popen([sys.executable, "agent.py"], cwd=CODE, env=env, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
        for ligne in agent.stdout:
            ecrire(ligne)
        code = agent.wait()
        if code == 0:
            return 0
        if code != 75 and os.path.exists(PRECEDENT) and os.path.getsize(PRECEDENT):
            revenir(code)
        if code != 75:
            time.sleep(10)


sys.exit(principal())
