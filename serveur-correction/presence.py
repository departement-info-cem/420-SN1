"""
Signes de vie d'une instance du correcteur, pour la page Administration → « Serveurs de correction » du site.

Chaque instance écrit SON document serveursCorrection/{machine}__{numéro} :
  - au démarrage et à l'arrêt normal;
  - quand un·e administrateur·trice le demande (la page écrit serveursDemande/verification, écouté ici);
  - sinon toutes les 30 minutes.
Rien n'est écrit au début ni à la fin d'une correction. Aucune donnée d'étudiant : ni nom, ni dépôt (les messages
d'erreur sont remplacés par une phrase, voir decrire_erreur). Une panne de Firestore n'arrête jamais les corrections.

Le numéro est le premier libre sur la machine : un fichier verrouillé tant que l'instance tourne, libéré par le système
même après un plantage. Rien à configurer (NOM_SERVEUR, dans correcteur.env, remplace au besoin le nom de la machine).
"""
from __future__ import annotations

import hashlib
import logging
import os
import re
import socket
import tempfile
import threading
import time
from datetime import datetime, timezone

import requests
from google.cloud import firestore

ICI = os.path.dirname(os.path.abspath(__file__))
journal = logging.getLogger("correcteur")

COLLECTION = "serveursCorrection"
DEMANDE = "serveursDemande/verification"
INTERVALLE = 30 * 60  # secondes entre deux signes de vie; le site compte dessus (web/src/components/Serveurs/etat.ts)
REPRISE = 60  # nouvel essai après une écriture ratée, et contrôle de l'écoute des demandes (sans lecture ni écriture)
MAX_INSTANCES = 50


def nom_machine() -> str:
    """Nom affiché et utilisé dans l'identifiant du document : NOM_SERVEUR, sinon le nom de l'ordinateur."""
    nom = os.environ.get("NOM_SERVEUR", "").strip() or socket.gethostname()
    return re.sub(r"[^A-Za-z0-9.-]+", "-", nom).strip("-.")[:60] or "serveur"


def version_code() -> str:
    """Empreinte du code chargé au démarrage : différente si un serveur n'a pas été mis à jour (ou redémarré)."""
    h = hashlib.sha256()
    for nom in ("correcteur.py", "evaluation.py", "presence.py"):
        with open(os.path.join(ICI, nom), "rb") as f:
            h.update(f.read().replace(b"\r\n", b"\n"))
    return h.hexdigest()[:6]


def _verrouiller(fd: int) -> None:
    """Verrou exclusif sans attente; OSError s'il est déjà pris. Le système le libère à la fin du processus."""
    if os.name == "nt":
        import msvcrt
        msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
    else:
        import fcntl
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)


def reserver_numero(machine: str, dossier: str | None = None) -> tuple[int, int]:
    """(numéro, descripteur à garder ouvert) : le premier numéro libre sur cette machine."""
    dossier = dossier or tempfile.gettempdir()
    for numero in range(1, MAX_INSTANCES + 1):
        chemin = os.path.join(dossier, f"sn1-correcteur-{machine}-{numero}.verrou")
        try:
            try:
                fd = os.open(chemin, os.O_RDONLY)  # peut appartenir à un autre utilisateur de la machine
            except FileNotFoundError:
                fd = os.open(chemin, os.O_RDWR | os.O_CREAT, 0o644)
        except OSError:
            continue
        try:
            _verrouiller(fd)
            return numero, fd
        except OSError:
            os.close(fd)
    raise RuntimeError(f"aucun numéro d'instance libre dans {dossier}")


def decrire_erreur(e: BaseException) -> str:
    """Phrase affichée sur le site. Jamais le message d'origine : il peut contenir le nom d'un dépôt d'étudiant."""
    texte = str(e)
    if "Qwen" in texte:
        return "L'IA ne répond pas. La correction sera reprise automatiquement."
    if texte.startswith("GitHub"):
        code = re.match(r"GitHub (\d{3})", texte)
        return f"GitHub {f'a répondu {code[1]}' if code else 'ne répond pas'}. La correction sera reprise automatiquement."
    return f"Erreur {type(e).__name__} : le détail est dans le journal du serveur."


def ia_repond(url: str, occupee: bool) -> bool:
    """L'IA locale répond-elle? Un délai dépassé pendant une correction veut dire « occupée », pas « en panne »."""
    try:
        return requests.get(f"{url}/models", timeout=5).ok
    except requests.ReadTimeout:
        return occupee
    except requests.RequestException:
        return False


class Presence:
    def __init__(self, db: firestore.Client, qwen_url: str, paralleles: int, dossier_verrous: str | None = None) -> None:
        self.db = db
        self.qwen_url = qwen_url
        self.machine = nom_machine()
        self.numero, self._verrou_numero = reserver_numero(self.machine, dossier_verrous)
        self.ref = db.document(f"{COLLECTION}/{self.machine}__{self.numero}")
        self._fixes = {"machine": self.machine, "numero": self.numero, "version": version_code(),
                       "paralleles": paralleles, "demarreLe": datetime.now(timezone.utc)}
        self._verrou = threading.Lock()
        self._en_cours: dict[int, str] = {}  # fil d'exécution → exercice
        self._corrections = 0
        self._derniere_correction: dict | None = None
        self._derniere_erreur: dict | None = None
        self._demande: str | None = None
        self._reveil = threading.Event()
        self._fin = threading.Event()
        self._ecoute = None
        self._fil = threading.Thread(target=self._boucle, name="presence", daemon=True)

    # ── Appelé par le correcteur (mémoire seulement, aucune écriture) ──

    def commence(self, exercice: str) -> None:
        with self._verrou:
            self._en_cours[threading.get_ident()] = exercice

    def corrige(self, exercice: str) -> None:
        with self._verrou:
            self._corrections += 1
            self._derniere_correction = {"exercice": exercice, "le": datetime.now(timezone.utc)}

    def libre(self) -> None:
        with self._verrou:
            self._en_cours.pop(threading.get_ident(), None)

    def erreur(self, e: BaseException) -> None:
        with self._verrou:
            self._derniere_erreur = {"message": decrire_erreur(e), "le": datetime.now(timezone.utc)}

    # ── Cycle de vie ──

    def demarrer(self) -> None:
        journal.info("Instance %s n° %d (version %s)", self.machine, self.numero, self._fixes["version"])
        self._fil.start()

    def arreter(self, normal: bool = True) -> None:
        """Arrêt normal : « Arrêtée » sur le site. Sinon, l'instance y sera « Ne répond pas », avec sa dernière erreur."""
        self._fin.set()
        self._reveil.set()
        self._fil.join(timeout=15)
        self._cesser_ecoute()
        if not self._fil.is_alive():  # un envoi encore bloqué ne doit pas retarder l'arrêt
            self._signaler(arret=normal)

    # ── Fil de fond ──

    def _boucle(self) -> None:
        self._ecouter()
        self._reveil.wait(5)  # la dernière demande arrive tout de suite : un seul document écrit au démarrage
        prochain = 0.0
        while not self._fin.is_set():
            demandee = self._reveil.is_set()
            self._reveil.clear()
            if demandee or time.monotonic() >= prochain:
                periodique = not demandee and prochain > 0
                prochain = time.monotonic() + (INTERVALLE if self._signaler() else REPRISE)
                if periodique:
                    self._ecouter()  # une connexion coupée en silence ne se voit pas : réabonnement à chaque signe de vie
            elif self._ecoute is None or not self._ecoute.is_active:
                self._ecouter()
            self._reveil.wait(max(0.1, min(REPRISE, prochain - time.monotonic())))

    def _ecouter(self) -> None:
        self._cesser_ecoute()
        try:
            self._ecoute = self.db.document(DEMANDE).on_snapshot(self._demande_recue)
        except Exception as e:  # noqa: BLE001
            journal.warning("Demandes de vérification non écoutées (%s) : nouvel essai plus tard", e)

    def _cesser_ecoute(self) -> None:
        ecoute, self._ecoute = self._ecoute, None
        if ecoute is not None:
            try:
                ecoute.unsubscribe()
            except Exception:  # noqa: BLE001
                pass

    def _demande_recue(self, documents: list, *_: object) -> None:
        demande = next((d.get("id") for d in documents if d.exists), None)
        if isinstance(demande, str) and demande != self._demande:
            self._demande = demande
            self._reveil.set()

    def _signaler(self, arret: bool = False) -> bool:
        """Écrit l'état de l'instance (document entier); False si Firestore ne répond pas."""
        with self._verrou:
            en_cours = sorted(set(self._en_cours.values()))
            champs = {**self._fixes, "arret": arret, "demande": self._demande, "enCours": [] if arret else en_cours,
                      "corrections": self._corrections, "derniereCorrection": self._derniere_correction,
                      "derniereErreur": self._derniere_erreur, "vuLe": firestore.SERVER_TIMESTAMP}
        champs["ia"] = None if arret else ia_repond(self.qwen_url, bool(en_cours))
        try:
            self.ref.set(champs, timeout=10)
            return True
        except Exception as e:  # noqa: BLE001
            journal.warning("Signe de vie non envoyé : %s", e)
            return False
