"""
Windows, une seule fois : fait de cet ordinateur un serveur de correction. Ne démarre rien.
  python serveur-correction\\machines\\windows\\installer.py

Crée une copie du dépôt réservée au serveur (par défaut « 420-SN1-serveur », à côté de celle-ci) : la mise à jour à partir
du site est refusée dans un dossier où des fichiers ont été modifiés. Y copie correcteur.env et la clé du correcteur.
"""
import argparse
import os
import re
import shutil
import subprocess
import sys

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEPOT = os.path.dirname(ICI)


def executer(*args: str, dossier: str | None = None) -> None:
    if subprocess.call(args, cwd=dossier):
        sys.exit(f"Échec : {' '.join(args[:3])}…")


def regler(texte: str, cle: str, valeur: str) -> str:
    ligne = f"{cle}={valeur}"
    nouveau, n = re.subn(rf"(?m)^{cle}=.*$", lambda _: ligne, texte)
    return nouveau if n else f"{texte.rstrip()}\n{ligne}\n"


def principal() -> None:
    arguments = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    arguments.add_argument("--dossier", default=os.path.join(os.path.dirname(DEPOT), "420-SN1-serveur"))
    arguments.add_argument("--source", help="adresse du dépôt (par défaut : celle de cette copie)")
    args = arguments.parse_args()
    code = os.path.join(os.path.abspath(args.dossier), "serveur-correction")
    ici_env = os.path.join(ICI, "correcteur.env")
    if not os.path.isfile(ici_env):
        sys.exit(f"Introuvable : {ici_env}")

    if os.path.isdir(code):
        print(f"Déjà là, gardé : {args.dossier}")
    else:
        source = args.source or subprocess.check_output(["git", "remote", "get-url", "origin"], cwd=DEPOT, text=True).strip()
        executer("git", "clone", "--branch", "main", source, args.dossier)
    scripts = os.path.join(code, "machines", "windows")
    if not os.path.isfile(os.path.join(scripts, "activer.py")):
        sys.exit("La copie n'a pas les scripts Windows : pousser d'abord les changements sur GitHub, puis « git pull » dans la copie.")

    env = os.path.join(code, "correcteur.env")
    if os.path.exists(env):
        print("Déjà là, gardé : correcteur.env")
    else:
        with open(ici_env, encoding="utf-8-sig") as f:
            texte = f.read()
        cle = re.search(r"(?m)^GOOGLE_APPLICATION_CREDENTIALS=(.+)$", texte)
        origine = os.path.join(ICI, cle[1].strip().strip("\"'")) if cle else ""
        if not os.path.isfile(origine):
            sys.exit("Clé du correcteur introuvable : vérifier GOOGLE_APPLICATION_CREDENTIALS dans correcteur.env.")
        copie = os.path.join(code, "cle-correcteur.json")
        shutil.copyfile(origine, copie)
        for nom, valeur in (("GOOGLE_APPLICATION_CREDENTIALS", copie),
                            ("SCRIPT_ACTIVER", os.path.join(scripts, "activer.py")),
                            ("SCRIPT_DESACTIVER", os.path.join(scripts, "desactiver.py"))):
            texte = regler(texte, nom, valeur)
        with open(env, "w", encoding="utf-8", newline="\n") as f:
            f.write(texte)
        print("Copiés : correcteur.env et la clé du correcteur")

    python = os.path.join(code, ".venv", "Scripts", "python.exe")
    if not os.path.isfile(python):
        executer(sys.executable, "-m", "venv", os.path.join(code, ".venv"))
    executer(python, "-m", "pip", "install", "-q", "--disable-pip-version-check", "-r", "requirements.txt", dossier=code)
    print("\nPrêt. Démarrer l'agent, dans une fenêtre à laisser ouverte :")
    print(f'  & "{python}" "{os.path.join(scripts, "lancer-agent.py")}"')


principal()
