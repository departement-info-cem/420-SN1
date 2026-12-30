"""
Agent d'une machine de correction : relie la page « Serveurs de correction » du site aux scripts de la machine.

Il roule en permanence (lancer-agent.sh), sans modèle d'IA ni abonnement Pub/Sub. Il écoute l'état VOULU, écrit par un·e
administrateur·trice, et rend la machine conforme :
  serveursConsigne/{machine}       { actif, le, par } : la machine doit-elle corriger?
  serveursConsigne/{machine}__maj  { le, par } : mise à jour demandée
et publie l'état RÉEL dans serveursCorrection/{machine} (en direct quand la page est ouverte, voir presence.py).

SCRIPT_ACTIVER    démarre l'IA, puis correcteur.py
SCRIPT_DESACTIVER arrête correcteur.py, puis l'IA
Un script renvoie 0 si tout va bien; sinon, la dernière ligne de sa sortie d'erreur est montrée sur le site.

Mise à jour : tout libérer, git, dépendances, vérification, puis relance de l'agent (code 75) par lancer-agent.sh. En cas
d'échec, retour au commit précédent. Ensuite, la machine reprend son état voulu.

Sécurité : rien de ce qui vient de Firestore n'est exécuté ni passé aux scripts, qui viennent de correcteur.env.
"""
from __future__ import annotations

import logging
import os
import signal
import subprocess
import sys
import threading
import time
from datetime import datetime

from google.cloud import firestore

import presence as p

journal = logging.getLogger("correcteur")

CONSIGNES = "serveursConsigne"
RELANCE = 75  # code de sortie : lancer-agent.sh relance l'agent avec le nouveau code
SURVEILLANCE = 5  # secondes entre deux contrôles du correcteur (local : aucune lecture Firestore)
DELAI_ACTIVER = 300  # le script lui-même (l'IA charge ensuite, voir DELAI_PRET)
DELAI_PRET = 240  # ATTENTE_IA de correcteur.py, et une marge
DELAI_DESACTIVER = 480  # FIN_CORRECTIONS de correcteur.py, l'arrêt de l'IA, et une marge
MAJ_PERIMEE = 600  # une demande plus vieille (machine éteinte entre-temps) est ignorée
VERIF_VERSION = 30 * 60  # secondes entre deux « git fetch » pour savoir si une nouvelle version existe
VERIF_VERSION_DIRECT = 60  # quand la page est ouverte
# Ce que la mise à jour change pour l'autocorrecteur : son code, et les pages dont vient catalogue.json
# (exporter-catalogue.cjs). Les autres commits du site ne comptent pas.
CHEMINS_VERSION = [":(top)serveur-correction", ":(top)web/docs/01-cours", ":(top)web/plugins/exercices",
                   ":(top,exclude)serveur-correction/README.md", ":(top,glob,exclude)serveur-correction/test_*.py"]
MAX_PLANTAGES = 3  # relances du correcteur en une heure

ETAT_AGENT = os.path.join(p.DOSSIER_ETAT, "agent.json")
# Lus par lancer-agent.sh : commit à remettre si le nouvel agent ne démarre pas, et trace de ce retour en arrière.
A_L_ESSAI = os.path.join(p.DOSSIER_ETAT, "commit-precedent")
RETOUR = os.path.join(p.DOSSIER_ETAT, "retour-en-arriere")


class Echec(Exception):
    """Message montré sur le site."""


# ── Scripts et dépôt ─────────────────────────────────────────────────────────────────

def commande(script: str) -> list[str]:
    script = os.path.expanduser(script)
    fin = os.path.splitext(script)[1].lower()
    if fin == ".sh":
        return ["bash", script]
    if fin == ".ps1":
        return ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script]
    return [sys.executable, script] if fin == ".py" else [script]


class Machine:
    """Les scripts de la machine et sa copie du dépôt."""

    def __init__(self, activer: str, desactiver: str, environnement: dict | None = None) -> None:
        self._scripts = {"activer": activer, "desactiver": desactiver}
        self._env = environnement  # celui d'avant correcteur.env : le correcteur relit lui-même ce fichier

    def _script(self, nom: str, delai: int) -> None:
        script = self._scripts[nom]
        if not script or not os.path.isfile(os.path.expanduser(script)):
            raise Echec(f"Script « {nom} » introuvable : vérifier SCRIPT_{nom.upper()} dans correcteur.env.")
        # Sortie dans un fichier : un programme laissé en marche par le script garderait un tube ouvert.
        chemin = os.path.join(p.DOSSIER_ETAT, f"{nom}.log")
        os.makedirs(p.DOSSIER_ETAT, exist_ok=True)
        with open(chemin, "w", encoding="utf-8") as sortie:
            try:
                r = subprocess.run(commande(script), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                   stderr=sortie, env=self._env, timeout=delai)
            except subprocess.TimeoutExpired:
                raise Echec(f"Le script « {nom} » n'a pas fini après {delai // 60} minutes.") from None
            except OSError as e:
                raise Echec(f"Le script « {nom} » n'a pas pu être lancé ({type(e).__name__}).") from None
        if r.returncode:
            with open(chemin, encoding="utf-8", errors="replace") as f:
                lignes = [ligne.strip() for ligne in f if ligne.strip()]
            raise Echec((lignes[-1] if lignes else f"Le script « {nom} » a échoué (code {r.returncode}).")[:300])

    def activer(self) -> None:
        self._script("activer", DELAI_ACTIVER)

    def desactiver(self) -> None:
        self._script("desactiver", DELAI_DESACTIVER)

    def _executer(self, args: list[str], delai: int, probleme: str) -> str:
        env = {**os.environ, "GIT_TERMINAL_PROMPT": "0"}
        try:
            r = subprocess.run(args, cwd=p.ICI, stdin=subprocess.DEVNULL, capture_output=True, text=True,
                               encoding="utf-8", errors="replace", env=env, timeout=delai)
        except (OSError, subprocess.TimeoutExpired) as e:
            journal.error("%s : %s", probleme, e)
            raise Echec(probleme) from None
        if r.returncode:
            journal.error("%s\n%s\n%s", probleme, r.stdout[-2000:], r.stderr[-2000:])
            raise Echec(probleme)
        return r.stdout.strip()

    def controler_depot(self) -> None:
        """Avant d'arrêter quoi que ce soit : la mise à jour doit pouvoir se faire sans rien écraser."""
        if self._executer(["git", "rev-parse", "--abbrev-ref", "HEAD"], 30, "Ce serveur n'est pas une copie Git du dépôt.") != "main":
            raise Echec("Mise à jour refusée : la copie du dépôt n'est pas sur la branche main.")
        if self._executer(["git", "status", "--porcelain", "--untracked-files=no"], 60, "État du dépôt illisible."):
            raise Echec("Mise à jour refusée : des fichiers du dépôt ont été modifiés sur ce serveur.")

    def commit(self) -> str:
        return self._executer(["git", "rev-parse", "HEAD"], 30, "Commit illisible.")

    def _dependances(self) -> None:
        self._executer([sys.executable, "-m", "pip", "install", "-q", "-r", "requirements.txt"], 600,
                       "Les dépendances Python n'ont pas pu être installées.")

    def nouvelle_version(self) -> datetime | None:
        """Date du dernier changement à installer; None si l'autocorrecteur est à jour. Ne modifie aucun fichier."""
        probleme = "Impossible de savoir si une nouvelle version existe."
        self._executer(["git", "fetch", "-q", "origin", "main"], 60, probleme)
        date = self._executer(["git", "log", "-1", "--format=%cI", "HEAD..FETCH_HEAD", "--", *CHEMINS_VERSION], 30, probleme)
        return datetime.fromisoformat(date) if date else None

    def telecharger(self) -> None:
        self._executer(["git", "fetch", "origin", "main"], 300, "Le téléchargement de la dernière version a échoué.")
        self._executer(["git", "merge", "--ff-only", "FETCH_HEAD"], 60,
                       "Le serveur a des commits qui ne sont pas sur GitHub : mise à jour impossible.")
        self._dependances()
        self._executer([sys.executable, "verifier.py", "--sans-ia"], 180,
                       "La nouvelle version n'a pas passé la vérification (verifier.py).")

    def revenir(self, commit: str) -> None:
        """controler_depot a confirmé qu'aucun fichier suivi n'était modifié : rien n'est perdu."""
        if self.commit() != commit:
            self._executer(["git", "reset", "--hard", commit], 60, "Le retour au commit précédent a échoué.")
            self._dependances()


# ── Agent ────────────────────────────────────────────────────────────────────────────

class Agent(p.SignesDeVie):
    def __init__(self, db: firestore.Client, machine: Machine, qwen_url: str) -> None:
        self.nom = p.nom_machine()
        super().__init__(db, f"{p.COLLECTION}/{self.nom}", qwen_url)
        self.machine = machine
        self._fixes = {"machine": self.nom, **p.version_code()}
        self.etat = "desactive"  # demarrage, actif, arret, mise-a-jour, erreur
        self.message: str | None = None
        self._consigne: tuple[bool, datetime | None] | None = None  # (actif, écrite le); None : pas encore reçue
        self._echec: tuple[str, datetime | None] | None = None  # (action ratée, consigne) : on ne réessaie qu'à la suivante
        self._plantages: list[float] = []
        self._maj: datetime | None = None
        self._a_jour: bool | None = None  # None : inconnu (GitHub n'a pas répondu)
        self._nouvelle_le: datetime | None = None
        self._version_verifiee: float | None = None
        self._travail = threading.Event()
        self.relancer = False
        memoire = p.lire_json(ETAT_AGENT)
        self._maj_traitee = memoire.get("majTraitee")
        self._derniere_maj = memoire.get("derniereMaj")
        if os.path.exists(RETOUR):
            os.remove(RETOUR)
            self._noter_maj(False, "La nouvelle version n'a pas démarré : retour à la version précédente.")

    # ── Firestore ──

    def _abonnements(self) -> list:
        consigne = f"{CONSIGNES}/{self.nom}"
        return [*super()._abonnements(), (consigne, self._consigne_recue), (f"{consigne}__maj", self._maj_recue)]

    def _consigne_recue(self, documents: list, *_: object) -> None:
        d = next((d for d in documents if d.exists), None)
        self._consigne = (d is not None and d.get("actif") is True, d.get("le") if d else None)
        self._travail.set()

    def _maj_recue(self, documents: list, *_: object) -> None:
        d = next((d for d in documents if d.exists), None)
        le = d.get("le") if d else None
        if isinstance(le, datetime):
            self._maj = le
            self._travail.set()

    def _etat(self) -> dict:
        c = p.lire_correcteur()
        return {**self._fixes, "etat": self.etat, "message": self.message, "derniereMaj": self._derniere_maj,
                "aJour": self._a_jour, "nouvelleLe": self._nouvelle_le,
                "enCours": c.get("enCours", []) if self.etat in ("actif", "arret") else [],
                "corrections": c.get("corrections", 0), "derniereCorrection": c.get("derniereCorrection"),
                "derniereErreur": c.get("derniereErreur")}

    def _passer(self, etat: str, message: str | None = None) -> None:
        if (etat, message) != (self.etat, self.message):
            self.etat, self.message = etat, message
            journal.info("État : %s%s", etat, f" ({message})" if message else "")

    # ── Activer et désactiver ──

    def _liberer(self) -> None:
        self.machine.desactiver()
        if p.correcteur_vivant():
            raise Echec("Le correcteur roule encore après le script de désactivation.")

    def desactiver(self) -> None:
        self._passer("arret")
        try:
            self._liberer()
        except Echec as e:
            self._echec = ("desactiver", self._consigne[1])
            self._passer("erreur", str(e))
            return
        self._echec = None
        self._passer("desactive")

    def activer(self) -> None:
        le = self._consigne[1]
        self._passer("demarrage")
        try:
            if not p.correcteur_vivant():
                p.noter_correcteur({"etat": "demarrage"})
                try:
                    self.machine.activer()
                except Echec:  # arrêté tout de suite : le correcteur a peut-être dit pourquoi
                    raison = p.lire_correcteur()
                    if raison.get("etat") == "erreur" and raison.get("message"):
                        raise Echec(raison["message"]) from None
                    raise
            if not self._attendre_pret():
                return  # désactivée entre-temps : le prochain tour l'arrête
        except Echec as e:
            self._abandonner(le, str(e))
            return
        self._echec = None
        self._passer("actif")

    def _attendre_pret(self) -> bool:
        debut = time.monotonic()
        vu = False
        while not self._fin.is_set():
            local, vivant = p.lire_correcteur(), p.correcteur_vivant()
            vu = vu or vivant
            if vivant and local.get("etat") == "pret":
                return True
            if local.get("etat") == "erreur":
                raise Echec(local.get("message") or "Le correcteur s'est arrêté au démarrage.")
            attente = time.monotonic() - debut
            if (vu and not vivant and attente > 3) or attente > (DELAI_PRET if vivant else 90):
                raise Echec("Le correcteur s'est arrêté au démarrage : voir son journal sur le serveur." if not vivant
                            else "Le correcteur n'est pas prêt après 4 minutes.")
            if not self._consigne[0]:
                return False
            self._fin.wait(0.5)
        return False

    def _abandonner(self, le: datetime | None, message: str) -> None:
        """Libère ce qui a pu démarrer, puis montre l'erreur jusqu'à la prochaine consigne."""
        journal.error("%s", message)
        self._echec = ("activer", le)
        try:
            self._liberer()
        except Echec as e:
            self._echec = ("desactiver", le)
            message = f"{message} Les ressources n'ont pas pu être libérées : {e}"
        self._passer("erreur", message)

    # ── Mise à jour ──

    def _noter_maj(self, ok: bool, message: str | None) -> None:
        self._derniere_maj = {"ok": ok, "message": message, "le": p.maintenant().isoformat()}
        self._memoriser()

    def _memoriser(self) -> None:
        p.ecrire_json(ETAT_AGENT, {"majTraitee": self._maj_traitee, "derniereMaj": self._derniere_maj})

    def _maj_a_faire(self) -> bool:
        le = self._maj
        if le is None or le.isoformat() == self._maj_traitee:
            return False
        self._maj_traitee = le.isoformat()  # noté avant de commencer : jamais deux fois la même demande
        self._memoriser()
        if (p.maintenant() - le).total_seconds() > MAJ_PERIMEE:
            journal.info("Demande de mise à jour du %s périmée : ignorée", le)
            return False
        return True

    def mettre_a_jour(self) -> None:
        avant = (self.etat, self.message)
        self._passer("mise-a-jour")
        try:
            self.machine.controler_depot()
            if p.correcteur_vivant():
                self._liberer()
                avant = ("desactive", None)  # si la suite échoue, le prochain tour le réactive
            ancien = self.machine.commit()
            try:
                self.machine.telecharger()
            except Echec:
                self.machine.revenir(ancien)
                raise
            with open(A_L_ESSAI, "w", encoding="ascii", newline="\n") as f:
                f.write(ancien)
            self._noter_maj(True, None)
            self.relancer = True
            journal.info("Mise à jour terminée : relance de l'agent")
        except Echec as e:
            journal.error("Mise à jour : %s", e)
            self._noter_maj(False, str(e))
            self._passer(*avant)

    def verifier_version(self) -> None:
        delai = VERIF_VERSION_DIRECT if self.en_direct() else VERIF_VERSION
        if self._version_verifiee is not None and time.monotonic() - self._version_verifiee < delai:
            return
        self._version_verifiee = time.monotonic()
        try:
            le = self.machine.nouvelle_version()
        except Echec:
            self._a_jour, self._nouvelle_le = None, None
            return
        self._a_jour, self._nouvelle_le = le is None, le

    # ── Boucle ──

    def tour(self) -> None:
        if self._maj_a_faire():
            self.mettre_a_jour()
            if self.relancer:
                return
        if self._consigne is None:
            return  # Firestore n'a pas encore répondu : ne rien démarrer ni arrêter
        voulu, le = self._consigne
        if self._echec and self._echec[1] == le:
            return
        vivant = p.correcteur_vivant()
        if not voulu:
            if vivant or (self._echec and self._echec[0] == "desactiver"):
                self.desactiver()
            else:
                self._echec = None
                self._passer("desactive")
            return
        if self._echec:  # nouvelle demande : on repart à neuf
            self._plantages = []
        if vivant and p.lire_correcteur().get("etat") == "pret":
            self._echec = None
            self._passer("actif")
            return
        if self.etat == "actif" and not vivant:
            self._plantages = [t for t in self._plantages if time.monotonic() - t < 3600] + [time.monotonic()]
            if len(self._plantages) > MAX_PLANTAGES:
                self._abandonner(le, f"Le correcteur s'est arrêté {len(self._plantages)} fois en une heure : voir son journal sur le serveur.")
                return
            journal.warning("Correcteur arrêté sans consigne : relance")
        self.activer()

    def rouler(self, arret: threading.Event) -> int:
        self.demarrer()
        journal.info("Agent de %s (version %s)", self.nom, self._fixes["version"])
        if os.path.exists(A_L_ESSAI):  # le nouveau code démarre : plus de retour en arrière
            os.remove(A_L_ESSAI)

        def suivre_arret() -> None:
            arret.wait()
            self._fin.set()
            self._travail.set()
        threading.Thread(target=suivre_arret, daemon=True).start()
        while not self._fin.is_set() and not self.relancer:
            self._travail.clear()
            try:
                self.tour()
                if not self.relancer and not self._fin.is_set():
                    self.verifier_version()
            except Exception:  # noqa: BLE001
                journal.exception("Erreur inattendue de l'agent : nouvel essai")
            if not self.relancer:
                self._travail.wait(SURVEILLANCE)
        self.arreter(annoncer=not self.relancer)  # relance : le site garde « Mise à jour » au lieu d'annoncer un arrêt
        return RELANCE if self.relancer else 0


def principal() -> int:
    environnement = dict(os.environ)
    p.lire_env(os.path.join(p.ICI, "correcteur.env"))
    logging.basicConfig(level=os.environ.get("JOURNAL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")
    try:
        verrou = p._ouvrir_verrou(os.path.join(p.DOSSIER_ETAT, "agent.verrou"))  # noqa: F841 (gardé ouvert)
    except OSError:
        print("Un agent roule déjà sur cette machine.", file=sys.stderr)
        return 0  # rien à relancer
    arret = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: arret.set())
    machine = Machine(os.environ.get("SCRIPT_ACTIVER", ""), os.environ.get("SCRIPT_DESACTIVER", ""), environnement)
    db = firestore.Client(project=os.environ.get("PROJET", "cem-sn1"))
    qwen = os.environ.get("QWEN_URL", "http://127.0.0.1:8080/v1").rstrip("/")
    return Agent(db, machine, qwen).rouler(arret)


if __name__ == "__main__":
    sys.exit(principal())
