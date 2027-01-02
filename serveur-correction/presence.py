"""
État du serveur de correction de cette machine, pour la page Administration → « Serveurs de correction » du site.

  - Presence (dans correcteur.py) : note l'état du correcteur dans un fichier local, etat/correcteur.json. Un fichier
    verrouillé tant qu'il tourne, libéré par le système même après un plantage, dit à l'agent s'il vit.
  - SignesDeVie (dans agent.py) : envoie l'état de la machine au site (liaison.py), qui répond avec ses consignes :
      au démarrage et à l'arrêt normal;
      à chaque réveil (consigne donnée sur le site, page ouverte);
      EN DIRECT, à chaque changement, pendant 90 secondes après une demande de la page (renouvelée tant qu'elle est
      visible et que quelqu'un s'en sert);
      sinon toutes les 30 minutes, ou chaque minute si la file de réveil ne répond pas.

Aucune donnée d'étudiant : ni nom, ni dépôt (les messages d'erreur sont remplacés par une phrase, voir decrire_erreur).
Une panne du site n'arrête jamais les corrections. NOM_SERVEUR, dans correcteur.env, remplace au besoin le nom de
la machine.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import socket
import subprocess
import threading
import time
import traceback
from datetime import datetime, timezone

import requests

from liaison import Liaison, date

ICI = os.path.dirname(os.path.abspath(__file__))

INTERVALLE = 30 * 60  # secondes entre deux signes de vie; le site compte dessus (web/src/components/Serveurs/etat.ts)
DIRECT = 90  # secondes de direct après une demande; la page la renouvelle plus souvent (RENOUVELLEMENT, etat.ts)
SONDE = 5  # en direct : secondes entre deux contrôles de l'IA (écrit seulement si la réponse change)
ESPACEMENT = 1  # secondes entre deux contrôles, donc entre deux écritures, en direct (limite de la base par document)
REPRISE = 60  # nouvel essai après un envoi raté, et entre deux états quand la file de réveil ne répond pas
DOSSIER_ETAT = os.path.join(ICI, "etat")  # verrous et état local (pas dans le dépôt)
DEMANDE_ARRET = os.path.join(DOSSIER_ETAT, "arret-demande")  # Windows : tient lieu de Ctrl+C (machines/windows)


def lire_env(chemin: str) -> None:
    """Fichier KEY=valeur (sans dépendance); les variables déjà définies dans l'environnement ont priorité."""
    if not os.path.isfile(chemin):
        return
    with open(chemin, encoding="utf-8-sig") as f:  # -sig : Set-Content -Encoding utf8 (PowerShell 5.1) ajoute un BOM
        for ligne in f:
            ligne = ligne.strip()
            if not ligne or ligne.startswith("#") or "=" not in ligne:
                continue
            cle, valeur = ligne.split("=", 1)
            os.environ.setdefault(cle.strip(), valeur.strip().strip('"').strip("'"))


def nom_machine() -> str:
    """Nom affiché et utilisé dans l'identifiant du document : NOM_SERVEUR, sinon le nom de l'ordinateur."""
    nom = os.environ.get("NOM_SERVEUR", "").strip() or socket.gethostname()
    return re.sub(r"[^A-Za-z0-9.-]+", "-", nom).strip("-.")[:60] or "serveur"


def _git(*args: str) -> str:
    try:
        r = subprocess.run(["git", *args], cwd=ICI, capture_output=True, text=True, encoding="utf-8", timeout=15)
        return r.stdout.strip() if r.returncode == 0 else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""


def version_code() -> dict:
    """
    Commit du code chargé au démarrage et sa date (celle du site). Sans dépôt Git : empreinte des fichiers, sans date.
    """
    commit, _, date = _git("show", "-s", "--abbrev=7", "--format=%h %cI", "HEAD").partition(" ")
    if commit and date:
        return {"version": commit, "versionLe": datetime.fromisoformat(date)}
    h = hashlib.sha256()
    for nom in ("correcteur.py", "evaluation.py", "presence.py"):
        with open(os.path.join(ICI, nom), "rb") as f:
            h.update(f.read().replace(b"\r\n", b"\n"))
    return {"version": h.hexdigest()[:6], "versionLe": None}


def _verrouiller(fd: int) -> None:
    """Verrou exclusif sans attente; OSError s'il est déjà pris. Le système le libère à la fin du processus."""
    if os.name == "nt":
        import msvcrt
        msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
    else:
        import fcntl
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)


def _ouvrir_verrou(chemin: str) -> int:
    """Descripteur du fichier verrouillé; OSError si un autre processus le tient."""
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    fd = os.open(chemin, os.O_RDWR | os.O_CREAT, 0o644)
    try:
        _verrouiller(fd)
        return fd
    except OSError:
        os.close(fd)
        raise


def ecrire_json(chemin: str, valeur: dict) -> None:
    """Remplace le fichier d'un coup : un lecteur ne voit jamais un fichier à moitié écrit."""
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin + ".tmp", "w", encoding="utf-8") as f:
        json.dump(valeur, f, ensure_ascii=False)
    for essai in range(5):
        try:
            os.replace(chemin + ".tmp", chemin)
            return
        except PermissionError:  # Windows : fichier en cours de lecture
            time.sleep(0.05)
    os.replace(chemin + ".tmp", chemin)


def lire_json(chemin: str) -> dict:
    try:
        with open(chemin, encoding="utf-8") as f:
            valeur = json.load(f)
        return valeur if isinstance(valeur, dict) else {}
    except (OSError, ValueError):
        return {}


def correcteur_vivant() -> bool:
    """Un processus tient-il le verrou du correcteur?"""
    try:
        os.close(_ouvrir_verrou(os.path.join(DOSSIER_ETAT, "correcteur.verrou")))
        return False
    except OSError:
        return True


def lire_correcteur() -> dict:
    """{ etat: demarrage|pret|erreur, message, enCours, corrections, derniereCorrection, derniereErreur }"""
    return lire_json(os.path.join(DOSSIER_ETAT, "correcteur.json"))


def noter_correcteur(champs: dict) -> None:
    ecrire_json(os.path.join(DOSSIER_ETAT, "correcteur.json"), champs)


def decrire_erreur(e: BaseException) -> str:
    """Phrase affichée sur le site. Jamais le message d'origine : il peut contenir le nom d'un dépôt d'étudiant."""
    texte = str(e)
    if "Qwen" in texte:
        return "L'IA ne répond pas. La correction sera reprise automatiquement."
    if texte.startswith("Site injoignable"):
        return f"{texte}. La correction sera reprise automatiquement."
    if texte.startswith("GitHub"):
        code = re.match(r"GitHub (\d{3})", texte)
        return f"GitHub {f'a répondu {code[1]}' if code else 'ne répond pas'}. La correction sera reprise automatiquement."
    # Le correcteur ne tient aucun journal : l'endroit du code est la seule piste pour dépanner.
    endroits = [f for f in traceback.extract_tb(e.__traceback__) if os.path.dirname(os.path.abspath(f.filename)) == ICI]
    return f"Erreur {type(e).__name__}{f' ({os.path.basename(endroits[-1].filename)}, ligne {endroits[-1].lineno})' if endroits else ''}."


def ia_repond(url: str, occupee: bool) -> bool:
    """L'IA locale répond-elle? Un délai dépassé pendant une correction veut dire « occupée », pas « en panne »."""
    try:
        return requests.get(f"{url}/models", timeout=5).ok
    except requests.ReadTimeout:
        return occupee
    except requests.RequestException:
        return False


def maintenant() -> datetime:
    return datetime.now(timezone.utc)


class Presence:
    """État du correcteur, dans un fichier local. RuntimeError si un correcteur roule déjà sur cette machine."""

    def __init__(self) -> None:
        for essai in range(10):  # l'agent prend le verrou un instant pour le contrôler (correcteur_vivant)
            try:
                self._fichier_verrou = _ouvrir_verrou(os.path.join(DOSSIER_ETAT, "correcteur.verrou"))
                break
            except OSError:
                time.sleep(0.2)
        else:
            raise RuntimeError("Un correcteur roule déjà sur cette machine.")
        self._verrou = threading.Lock()
        self._en_cours: dict[int, str] = {}  # fil d'exécution → exercice
        self._champs = {"etat": "demarrage", "message": None, "corrections": 0, "derniereCorrection": None, "derniereErreur": None}
        self._noter()

    def _noter(self, **champs: object) -> None:
        with self._verrou:
            self._champs.update(champs)
            try:
                noter_correcteur({**self._champs, "enCours": sorted(set(list(self._en_cours.values())))})
            except OSError:
                pass

    def pret(self) -> None:
        self._noter(etat="pret")

    def echec(self, message: str) -> None:
        self._noter(etat="erreur", message=message)

    def commence(self, exercice: str) -> None:
        self._en_cours[threading.get_ident()] = exercice
        self._noter()

    def corrige(self, exercice: str) -> None:
        with self._verrou:
            self._champs["corrections"] += 1
        self._noter(derniereCorrection={"exercice": exercice, "le": maintenant().isoformat()})

    def libre(self) -> None:
        if self._en_cours.pop(threading.get_ident(), None):
            self._noter()

    def erreur(self, e: BaseException) -> None:
        self._noter(derniereErreur={"message": decrire_erreur(e), "le": maintenant().isoformat()})


class SignesDeVie:
    """État de la machine, envoyé au site. Les sous-classes donnent ses champs (_etat) et reçoivent les consignes."""

    def __init__(self, liaison: Liaison, machine: str, qwen_url: str) -> None:
        self.liaison = liaison
        self.nom = machine
        self.qwen_url = qwen_url
        self._ia: bool | None = None
        self._envoye: object = None  # dernier état envoyé : en direct, on n'envoie que s'il change
        self._direct_jusqua = 0.0
        self._demandee = threading.Event()  # réveil : le site a une consigne, ou la page demande un état complet
        self._reveil = threading.Event()
        self._fin = threading.Event()
        self._ecoute = None
        self._fil = threading.Thread(target=self._boucle, name="presence", daemon=True)

    # ── À définir ──

    def _etat(self) -> dict:
        raise NotImplementedError

    def _consignes_recues(self, reponse: dict) -> None:
        """Consignes du site : { consigne: {actif, le} | null, maj: date | null }"""

    # ── Cycle de vie ──

    def en_direct(self) -> bool:
        return time.monotonic() < self._direct_jusqua

    def demarrer(self) -> None:
        self._fil.start()

    def arreter(self, annoncer: bool = True) -> None:
        self._fin.set()
        self._reveil.set()
        self._fil.join(timeout=15)
        self._cesser_ecoute()
        if annoncer and not self._fil.is_alive():  # un envoi encore bloqué ne doit pas retarder l'arrêt
            self._signaler(arret=True)

    # ── Fil de fond ──

    def _boucle(self) -> None:
        prochain = sonde = 0.0
        while not self._fin.is_set():
            self._reveil.clear()
            demandee, echeance = self._demandee.is_set(), time.monotonic() >= prochain
            self._demandee.clear()
            if demandee or echeance or (self.en_direct() and time.monotonic() >= sonde):
                self._sonder()
                sonde = time.monotonic() + SONDE
            if demandee or echeance or (self.en_direct() and (self._etat(), self._ia) != self._envoye):
                # Le site crée l'abonnement de la machine au besoin : l'écoute commence après le premier envoi. Une
                # connexion coupée en silence ne se voit pas : elle est refaite à chaque signe de vie périodique.
                reecouter = echeance or not self._a_l_ecoute()
                envoye = self._signaler(abonner=reecouter)
                if envoye and reecouter:
                    self._ecouter()
                prochain = time.monotonic() + (INTERVALLE if envoye and self._a_l_ecoute() else REPRISE)
            elif not self._a_l_ecoute():
                prochain = min(prochain, time.monotonic() + REPRISE)
            if self.en_direct():
                self._fin.wait(ESPACEMENT)
            else:
                self._reveil.wait(max(0.1, min(REPRISE, prochain - time.monotonic())))

    def _sonder(self) -> None:
        self._ia = ia_repond(self.qwen_url, bool(self._etat().get("enCours")))

    def _a_l_ecoute(self) -> bool:
        return self._ecoute is not None and not self._ecoute.done()

    def _ecouter(self) -> None:
        self._cesser_ecoute()
        try:
            self._ecoute = self.liaison.ecouter_reveils(self.nom, self._reveille)
        except Exception:  # noqa: BLE001
            pass  # chaque minute, l'état envoyé rapporte quand même les consignes

    def _cesser_ecoute(self) -> None:
        ecoute, self._ecoute = self._ecoute, None
        if ecoute:
            try:
                ecoute.cancel()
            except Exception:  # noqa: BLE001
                pass

    def _reveille(self) -> None:
        self._demandee.set()
        self._reveil.set()

    def _signaler(self, arret: bool = False, abonner: bool = False) -> bool:
        """Envoie l'état et applique les consignes reçues; False si le site ne répond pas."""
        etat = self._etat()
        try:
            reponse = self.liaison.etat(self.nom, {**etat, "arret": arret, "ia": None if arret else self._ia}, abonner)
        except Exception:  # noqa: BLE001
            return False
        self._envoye = (etat, self._ia)
        le = date((reponse.get("demande") or {}).get("le"))
        reste = DIRECT - (maintenant() - le).total_seconds() if le else 0  # la dernière demande peut dater de plusieurs jours
        self._direct_jusqua = time.monotonic() + min(reste, DIRECT) if reste > 0 else 0.0
        if not arret:
            self._consignes_recues(reponse)
        return True
