"""Windows : outils partagés par activer.py et desactiver.py (démarrage caché, arrêt de nos propres programmes)."""
from __future__ import annotations

import os
import socket
import subprocess
import sys
import time

CODE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, CODE)
import presence as p  # noqa: E402

p.lire_env(os.path.join(CODE, "correcteur.env"))
BASALT = os.environ.get("BASALT_DOSSIER", r"C:\GitHub\basalt")
PORT_IA = 8080
CACHE = subprocess.CREATE_NO_WINDOW  # sa propre console, invisible : fermer la fenêtre de l'agent ne l'arrête pas

if sys.stderr:
    sys.stderr.reconfigure(encoding="utf-8")  # relu par l'agent


def erreur(message: str) -> None:
    """La phrase apparaît sur le site : jamais de donnée d'étudiant."""
    print(message, file=sys.stderr)
    sys.exit(1)


def port_occupe() -> bool:
    with socket.socket() as s:
        s.settimeout(1)
        return s.connect_ex(("127.0.0.1", PORT_IA)) == 0


def attendre(condition, secondes: float) -> bool:
    fin = time.monotonic() + secondes
    while not condition():
        if time.monotonic() >= fin:
            return False
        time.sleep(0.5)
    return True


def _naissance(pid: int) -> str:
    """Date de création du processus, "" s'il n'existe plus : Windows réutilise les numéros."""
    r = subprocess.run(["powershell", "-NoProfile", "-Command",
                        f"(Get-CimInstance Win32_Process -Filter 'ProcessId={int(pid)}').CreationDate.Ticks"],
                       stdin=subprocess.DEVNULL, capture_output=True, text=True, creationflags=CACHE)
    return r.stdout.strip()


def _fiche(nom: str) -> str:
    return os.path.join(p.DOSSIER_ETAT, f"{nom}.pid.json")


def en_marche(nom: str) -> int | None:
    """PID du programme que nous avons lancé, s'il roule encore."""
    fiche = p.lire_json(_fiche(nom))
    pid = fiche.get("pid")
    return pid if isinstance(pid, int) and fiche.get("ne") and _naissance(pid) == fiche["ne"] else None


def lancer(nom: str, args: list[str], dossier: str) -> subprocess.Popen:
    with open(os.path.join(CODE, f"{nom}.log"), "ab") as sortie:
        processus = subprocess.Popen(args, cwd=dossier, stdin=subprocess.DEVNULL, stdout=sortie,
                                     stderr=subprocess.STDOUT, creationflags=CACHE)
    p.ecrire_json(_fiche(nom), {"pid": processus.pid, "ne": _naissance(processus.pid)})
    return processus


def forcer(nom: str) -> None:
    """Ferme de force le programme que nous avons lancé et ses enfants; aucun autre."""
    pid = en_marche(nom)
    if pid:
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], stdin=subprocess.DEVNULL, capture_output=True,
                       creationflags=CACHE)
