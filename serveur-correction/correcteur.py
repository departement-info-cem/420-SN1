"""
Serveur de correction du cours 420-SN1 : lit la file « corrections » (partagée par les serveurs, chaque message est traité
par UN seul d'entre eux), exécute l'exercice, demande le statut et une rétroaction à Qwen (IA locale, aucune donnée ne sort
des serveurs du Cégep ou des enseignants), puis envoie le résultat au site.

Lancement :  par l'agent de la machine (agent.py), quand un·e administrateur·trice l'active sur le site
             python correcteur.py            (à la main, seulement si l'agent est arrêté : sinon il suit le site)
             python correcteur.py --une-fois  (traite les messages en attente puis s'arrête, pour tester)
Configuration : correcteur.env dans le même dossier, voir correcteur.env.exemple.

Message : { numero, fichier, code }, seulement pour un étudiant qui a consenti à l'IAG. Le serveur n'a accès ni à la base, ni
aux dépôts des étudiants : il ne sait pas de qui vient le code. « numero » est à rendre tel quel avec le résultat.
Le tri (consentement, fichier de départ, fichier de réponses .md) est déjà fait par functions/preparer-correction.js.
  1. liaison.commencer : le consentement est relu; rien n'est analysé s'il a été retiré, ou si la remise a été remplacée;
  2. exécution unique dans un conteneur isolé (s'exécute, plante, délai, saisie);
  3. Qwen : STATUT (parfait / a-ameliorer / erreur, encadré : un programme qui plante est toujours « erreur »), lignes,
     verdicts des notions, remarque;
  4. liaison.resultat : functions/resultats.js range le tout.
Qwen ou le site en panne : le message est relivré plus tard (7 jours au plus), et l'exercice reste « En correction ».
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.parse

import requests
from google.api_core import exceptions as gexc
from google.cloud import pubsub_v1

import evaluation as ev
from liaison import DemandeRefusee, Liaison, SiteInjoignable
from presence import DEMANDE_ARRET, Presence, decrire_erreur, ia_repond, lire_env

ICI = os.path.dirname(os.path.abspath(__file__))


# ── Configuration ────────────────────────────────────────────────────────────────────

def lire_secret(projet: str, nom: str) -> str:
    """
    Dernière version d'un secret de Secret Manager (projet Google du cours). Le compte de service du serveur
    (GOOGLE_APPLICATION_CREDENTIALS) doit avoir le rôle « Secret Manager Secret Accessor » sur ce secret.
    """
    from google.api_core import exceptions as gexc
    from google.cloud import secretmanager

    try:
        reponse = secretmanager.SecretManagerServiceClient().access_secret_version(
            name=f"projects/{projet}/secrets/{nom}/versions/latest")
    except gexc.NotFound:
        return ""
    except gexc.PermissionDenied as e:
        raise SystemExit(f"Accès refusé au secret {nom} (rôle Secret Manager Secret Accessor manquant) : {e}")
    return reponse.payload.data.decode("utf-8").strip()


def secret(projet: str, variable: str, nom_secret: str) -> str:
    """Variable d'environnement si elle est définie (développement), sinon le secret de Secret Manager."""
    return os.environ.get(variable, "").strip() or lire_secret(projet, nom_secret)


class Config:
    def __init__(self) -> None:
        self.projet = os.environ.get("PROJET", "cem-sn1")
        # Solutionnaire (dépôt privé des enseignants) : fine-grained token, dans Secret Manager (un seul endroit pour tous les
        # serveurs); une variable de correcteur.env, si elle existe, a priorité (développement).
        # Sans jeton, les exercices sont corrigés quand même, sans solution possible.
        self.github_token_solutions = secret(
            self.projet, "GITHUB_TOKEN_SOLUTIONS", os.environ.get("SECRET_GITHUB_TOKEN_SOLUTIONS", "CORRECTEUR_GITHUB_TOKEN_SOLUTIONS"))
        self.depot_solutions = os.environ.get("DEPOT_SOLUTIONS", "departement-info-cem/420-SN1-prof")
        self.dossier_solutions = os.environ.get("DOSSIER_SOLUTIONS", "exercices/code_solution").strip("/")
        # Règles de correction communes aux enseignants, relues avant chaque correction (même dépôt et même jeton).
        self.fichier_regles = os.environ.get("FICHIER_REGLES", f"{self.dossier_solutions}/regles-correction.md").strip("/")
        self.qwen_url = os.environ.get("QWEN_URL", "http://127.0.0.1:8080/v1").rstrip("/")
        self.qwen_modele = os.environ.get("QWEN_MODELE", "")
        self.qwen_delai = int(os.environ.get("QWEN_DELAI_SECONDES", "300"))
        self.catalogue = os.path.join(ICI, os.environ.get("CATALOGUE", "catalogue.json"))
        self.mode_execution = os.environ.get("MODE_EXECUTION", "docker")
        self.image = os.environ.get("IMAGE_PYTHON", "python:3.12-slim")
        self.paralleles = int(os.environ.get("MESSAGES_EN_PARALLELE", "1"))
        if self.mode_execution not in ("docker", "local"):
            raise SystemExit("MODE_EXECUTION doit être « docker » ou « local »")


# ── Erreurs ──────────────────────────────────────────────────────────────────────────

class Temporaire(Exception):
    """Panne passagère (GitHub, Qwen, Docker) : le message sera relivré plus tard."""


# ── GitHub ───────────────────────────────────────────────────────────────────────────

def appel_github(cfg: Config, url: str, jeton: str) -> dict:
    try:
        r = requests.get(url, headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {jeton}",
            "User-Agent": "sn1-correcteur",
            "X-GitHub-Api-Version": "2022-11-28",
        }, timeout=15)
    except requests.RequestException as e:
        raise Temporaire(f"GitHub injoignable : {type(e).__name__}") from e
    if not r.ok:
        raise Temporaire(f"GitHub {r.status_code} (lecture d'un dépôt)")
    return r.json()


def lire_fichier_github(cfg: Config, depot: str, chemin: str, jeton: str) -> str | None:
    """Contenu du fichier (branche par défaut); None s'il n'existe pas."""
    url = f"https://api.github.com/repos/{depot}/contents/{urllib.parse.quote(chemin)}"
    try:
        r = requests.get(
            url,
            headers={
                "Accept": "application/vnd.github.raw",
                "Authorization": f"Bearer {jeton}",
                "User-Agent": "sn1-correcteur",
                "X-GitHub-Api-Version": "2022-11-28",
            },
            timeout=15,
        )
    except requests.RequestException as e:
        raise Temporaire(f"GitHub injoignable : {type(e).__name__}") from e
    if r.status_code == 404:
        return None
    if r.status_code in (401, 403):
        raise Temporaire(f"GitHub refuse l'accès ({r.status_code}) : vérifier le jeton (Contents en lecture)")
    if not r.ok:
        raise Temporaire(f"GitHub {r.status_code} pour {os.path.basename(chemin)}")
    r.encoding = "utf-8"
    return r.text


class Solutionnaire:
    """
    Solutions possibles du dépôt privé des enseignants (departement-info-cem/420-SN1-prof, exercices/code_solution) :
    un dossier par rencontre, un fichier par exercice, du même nom que celui de l'étudiant (r02_distance_2_points.py).
    Le fichier est trouvé par son nom (index de l'arborescence), peu importe le nom du dossier de rencontre.
    Index et contenus sont gardés DUREE secondes : une correction du solutionnaire est reprise au push suivant.
    """
    DUREE = 600

    def __init__(self, cfg: Config) -> None:
        self.cfg = cfg
        self._index: dict[str, str] = {}
        self._index_le = float("-inf")
        self._contenus: dict[str, tuple[float, str | None]] = {}

    def _indexer(self) -> None:
        depot = self.cfg.depot_solutions
        info = appel_github(self.cfg, f"https://api.github.com/repos/{depot}", self.cfg.github_token_solutions)
        arbre = appel_github(
            self.cfg,
            f"https://api.github.com/repos/{depot}/git/trees/{info['default_branch']}?recursive=1",
            self.cfg.github_token_solutions,
        )
        prefixe = self.cfg.dossier_solutions + "/"
        index: dict[str, str] = {}
        for element in arbre.get("tree", []):
            chemin = element.get("path", "")
            if element.get("type") == "blob" and chemin.startswith(prefixe) and chemin.endswith(".py"):
                index[os.path.basename(chemin).lower()] = chemin
        self._index, self._index_le = index, time.monotonic()

    _regles: dict | None = None

    def regles(self) -> dict | None:
        """
        Règles de correction (regles-correction.md), relues à chaque appel : une modification par un enseignant
        s'applique dès la correction suivante. Si GitHub ne répond pas, la dernière version lue sert.
        """
        if not self.cfg.github_token_solutions:
            return None
        try:
            texte = lire_fichier_github(self.cfg, self.cfg.depot_solutions, self.cfg.fichier_regles,
                                        self.cfg.github_token_solutions)
        except Temporaire:  # dernière version connue
            return self._regles
        if texte is None:
            self._regles = None
            return None
        self._regles = ev.analyser_regles(texte)
        return self._regles

    def solution(self, exercice_id: str) -> str | None:
        if not self.cfg.github_token_solutions:
            return None
        maintenant = time.monotonic()
        if maintenant - self._index_le > self.DUREE:
            self._indexer()
        chemin = self._index.get(f"{exercice_id}.py")
        if not chemin:
            return None
        en_cache = self._contenus.get(chemin)
        if en_cache and maintenant - en_cache[0] <= self.DUREE:
            return en_cache[1]
        contenu = lire_fichier_github(self.cfg, self.cfg.depot_solutions, chemin, self.cfg.github_token_solutions)
        self._contenus[chemin] = (maintenant, contenu)
        return contenu


# ── Qwen ─────────────────────────────────────────────────────────────────────────────

_modele_qwen: str | None = None


def modele_qwen(cfg: Config) -> str:
    global _modele_qwen
    if cfg.qwen_modele:
        return cfg.qwen_modele
    if _modele_qwen is None:
        try:
            r = requests.get(f"{cfg.qwen_url}/models", timeout=10)
            r.raise_for_status()
            _modele_qwen = r.json()["data"][0]["id"]
        except Exception as e:  # noqa: BLE001
            raise Temporaire(f"Qwen injoignable ({cfg.qwen_url}/models) : {e}") from e
    return _modele_qwen


def demander_qwen(cfg: Config, exercice: dict, code: str, execution: ev.ResultatExecution, regles: str | None,
                  vues: str | None = None) -> dict | None:
    """
    Rétroaction validée (statut compris), ou None si Qwen répond deux fois de façon inutilisable : l'exercice est alors
    « Remis » (exécution seulement), sans statut.
    """
    corps = {
        "model": modele_qwen(cfg),
        "messages": ev.message_qwen(exercice, code, execution, regles, vues),
        "temperature": 0.2,
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": "retroaction", "strict": True, "schema": ev.SCHEMA_QWEN},
        },
    }
    notions = [n["id"] for n in exercice.get("notions", [])]
    for essai in (1, 2):
        try:
            r = requests.post(f"{cfg.qwen_url}/chat/completions", json=corps, timeout=cfg.qwen_delai)
            r.raise_for_status()
            texte = r.json()["choices"][0]["message"]["content"]
        except requests.RequestException as e:
            raise Temporaire(f"Qwen injoignable : {e}") from e
        try:
            return ev.valider_reponse_qwen(ev.extraire_json(texte), ev.nombre_lignes(code), notions, execution)
        except (ValueError, KeyError, TypeError):
            pass  # réponse inutilisable : nouvel essai
    return None


# ── Traitement d'un message ──────────────────────────────────────────────────────────

def generer_catalogue(cfg: Config) -> None:
    """
    Régénère catalogue.json à partir des pages du cours (exporter-catalogue.cjs, dans ce dossier), si le correcteur se
    trouve dans une copie du dépôt 420-SN1 et que Node est installé. En cas d'échec, l'ancien catalogue sert.
    """
    if os.environ.get("CATALOGUE_AUTO", "oui").lower() in ("non", "0", "false"):
        return
    racine = os.path.dirname(ICI)
    script = os.path.join(ICI, "exporter-catalogue.cjs")
    pages = os.path.join(racine, "web", "docs", "01-cours")
    node = shutil.which("node")
    if not os.path.isfile(script) or not os.path.isdir(pages) or not node:
        return
    try:
        subprocess.run([node, script, cfg.catalogue], cwd=racine, capture_output=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired):
        pass


class Correcteur:
    presence: Presence | None = None  # état local (principal); None dans les outils et les tests

    def __init__(self, cfg: Config) -> None:
        self.cfg = cfg
        self.liaison = Liaison()
        generer_catalogue(cfg)
        if not os.path.isfile(cfg.catalogue):
            raise SystemExit(f"{cfg.catalogue} introuvable : lancer node serveur-correction/exporter-catalogue.cjs depuis 420-SN1")
        with open(cfg.catalogue, encoding="utf-8") as f:
            contenu = json.load(f)
        self.catalogue: dict[str, dict] = contenu["exercices"]
        # Sujets de chaque rencontre (onglets des pages du cours) : les « notions vues » transmises à Qwen.
        self.rencontres: dict[str, dict] = contenu.get("rencontres", {})
        self.solutionnaire = Solutionnaire(cfg)

    def champ_solution(self, exercice_id: str, statut: str | None) -> dict:
        """
        Solution possible, seulement pour « parfait » et « à améliorer »; None : il n'y en a pas. Sans accès au solutionnaire
        (panne, jeton), le champ est absent : le site garde la solution déjà copiée.
        """
        if statut not in ("parfait", "a-ameliorer"):
            return {"solution": None}
        if not self.cfg.github_token_solutions:
            return {}
        try:
            solution = self.solutionnaire.solution(exercice_id)
        except Temporaire:
            return {}
        return {"solution": solution if solution and ev.normaliser_code(solution) else None}

    def traiter(self, donnees: dict) -> None:
        numero, fichier, code = donnees["numero"], donnees["fichier"], donnees["code"]
        exercice_id = os.path.splitext(fichier)[0].lower()
        exercice = self.catalogue.get(exercice_id)
        if not exercice:
            self.liaison.resultat(numero, horsCatalogue=True)
            return
        if not self.liaison.commencer(numero):
            return
        if self.presence:
            self.presence.commence(exercice_id)
        try:
            execution = ev.executer_programme(code, fichier, self.cfg.mode_execution, self.cfg.image)
        except (RuntimeError, OSError) as e:
            raise Temporaire(str(e)) from e
        iag = demander_qwen(
            self.cfg, exercice, code, execution,
            ev.regles_applicables(self.solutionnaire.regles(), exercice["rencontre"], exercice_id),
            ev.notions_vues(self.rencontres, exercice["rencontre"]),
        )
        self.liaison.resultat(numero, code=code, **ev.resultat(execution, iag),
                              **self.champ_solution(exercice_id, iag["statut"] if iag else None))
        if self.presence:
            self.presence.corrige(exercice_id)


ABONNEMENT = "corrections-serveurs"  # créé et partagé par functions/file.js; le garder synchronisé


# ── Boucle Pub/Sub ───────────────────────────────────────────────────────────────────

ATTENTE_IA = 180  # secondes laissées à l'IA pour charger son modèle (agent.py compte dessus)
FIN_CORRECTIONS = 360  # secondes laissées à la correction en cours à l'arrêt; ensuite, Pub/Sub la redonne plus tard


def attendre_ia(url: str, arret: threading.Event, secondes: float = ATTENTE_IA) -> bool:
    """Attend que l'IA réponde, avant de prendre des corrections. False si l'arrêt est demandé entre-temps."""
    fin = time.monotonic() + secondes
    while not arret.is_set():
        if ia_repond(url, occupee=False):
            return True
        if time.monotonic() >= fin:
            raise SystemExit(f"L'IA ne répond pas après {secondes / 60:.0f} minutes.")
        arret.wait(2)
    return False


def suivre_demande_arret(arret: threading.Event) -> None:
    """Sous Windows, desactiver.py ne peut pas envoyer de Ctrl+C au correcteur : il crée ce fichier."""
    while not arret.wait(1):
        if os.path.exists(DEMANDE_ARRET):
            arret.set()


def principal() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--une-fois", action="store_true", help="traiter les messages en attente puis s'arrêter")
    args = parser.parse_args()

    lire_env(os.path.join(ICI, "correcteur.env"))
    arret = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: arret.set())
    try:
        presence = Presence()
    except RuntimeError as e:
        raise SystemExit(str(e)) from None
    if os.name == "nt":
        threading.Thread(target=suivre_demande_arret, args=(arret,), daemon=True).start()
    try:
        corriger(presence, arret, args.une_fois)
    except SystemExit as e:  # message écrit ici, sans donnée d'étudiant : l'agent le montre sur le site
        presence.echec(str(e))
        raise
    except Exception as e:  # noqa: BLE001
        presence.echec(decrire_erreur(e))
        raise


def corriger(presence: Presence, arret: threading.Event, une_fois: bool) -> None:
    cfg = Config()
    correcteur = Correcteur(cfg)
    correcteur.presence = presence
    if not attendre_ia(cfg.qwen_url, arret):
        return

    abonne = pubsub_v1.SubscriberClient()
    chemin = abonne.subscription_path(cfg.projet, ABONNEMENT)
    derniere_activite = [time.monotonic()]
    en_cours = [0]
    verrou = threading.Lock()

    def recevoir(message: pubsub_v1.subscriber.message.Message) -> None:
        with verrou:
            en_cours[0] += 1
        try:
            traiter_message(message)
        finally:
            presence.libre()
            with verrou:
                en_cours[0] -= 1
                derniere_activite[0] = time.monotonic()

    def traiter_message(message: pubsub_v1.subscriber.message.Message) -> None:
        try:
            donnees = json.loads(message.data.decode("utf-8"))
        except ValueError:
            message.ack()
            return
        try:
            correcteur.traiter(donnees)
            message.ack()
        except DemandeRefusee as e:  # jamais relivré : ce serait refusé encore
            presence.erreur(e)
            message.ack()
        except (Temporaire, SiteInjoignable) as e:
            presence.erreur(e)
            message.nack()  # relivré plus tard, à ce serveur ou à un autre
        except Exception as e:  # noqa: BLE001
            presence.erreur(e)
            message.nack()

    controle = pubsub_v1.types.FlowControl(max_messages=cfg.paralleles)
    # À l'arrêt, la correction en cours se termine; les messages reçus mais pas commencés retournent dans la file.
    futur = abonne.subscribe(chemin, callback=recevoir, flow_control=controle, await_callbacks_on_shutdown=True)

    presence.pret()

    with abonne:
        try:
            while not arret.is_set():
                if futur.done():
                    try:
                        futur.result()  # relance l'erreur (abonnement absent, droits retirés…)
                    except gexc.NotFound:
                        raise SystemExit(f"Abonnement introuvable : {chemin} (créé par le site à la première remise avec consentement)")
                    except gexc.PermissionDenied as e:
                        raise SystemExit(f"Accès refusé à {chemin} (rôle Pub/Sub Subscriber manquant) : {e}")
                with verrou:
                    inactif = en_cours[0] == 0 and time.monotonic() - derniere_activite[0] > 20
                if une_fois and inactif:
                    break
                arret.wait(1)
        except BaseException as e:
            presence.erreur(e)
            raise
        finally:
            futur.cancel()
            try:
                futur.result(timeout=FIN_CORRECTIONS)
            except Exception:  # noqa: BLE001
                pass


if __name__ == "__main__":
    try:
        principal()
    except KeyboardInterrupt:
        sys.exit(0)
