"""
Serveur de correction du cours 420-SN1 : écoute le sujet Pub/Sub « github-push » (abonnement partagé par les serveurs,
chaque message est traité par UN seul d'entre eux), exécute les exercices modifiés, demande le statut et une rétroaction
à Qwen (IA locale, aucune donnée ne sort des serveurs du Cégep ou des enseignants) si l'étudiant y a consenti, puis écrit
le résultat dans Firestore.

Lancement :  par l'agent de la machine (agent.py), quand un·e administrateur·trice l'active sur le site
             python correcteur.py            (à la main, seulement si l'agent est arrêté : sinon il suit le site)
             python correcteur.py --une-fois  (traite les messages en attente puis s'arrête, pour tester)
Configuration : correcteur.env dans le même dossier, voir correcteur.env.exemple.

Pour chaque message (publié par functions/relais-github.js) et chaque fichier qui correspond à un exercice :
  1. code récupéré sur GitHub, au commit exact du push (fichier vide ou identique au gabarit : non commencé, ignoré);
  2. consentements/{uid}.retroactionIag == true → exécution unique dans un conteneur isolé (s'exécute, plante, délai,
     saisie), puis Qwen : STATUT (parfait / a-ameliorer / erreur, encadré : un programme qui plante est toujours
     « erreur »), lignes, verdicts des notions, remarque;
  3. sans consentement : « Remis », SANS VÉRIFICATION : ni exécution, ni IAG, ni code conservé;
     Fichier de réponses .md (ex. r01_expressions.md) : toujours « Remis » de cette façon, même avec consentement;
  4. écriture (transaction) de progression/{uid}/exercices/{id} et, avec Qwen, de progression/{uid}/brouillons/{id};
  5. index du suivi des enseignants suiviGroupes/{groupe} (qui a changé, et quand) : le site ne retélécharge que ça;
  6. marque « reçu » du relais (« En correction » dès le push) retirée : au résultat, ou si le fichier est ignoré.
Un message avec relance: true (functions/enseignants.js, écrans 15 et 16) corrige de nouveau un commit déjà corrigé.
Un commit plus ancien que celui déjà corrigé est ignoré (Pub/Sub peut livrer dans le désordre ou en double).
L'état du correcteur est noté dans etat/ (presence.py); l'agent le publie : page « Serveurs de correction » du site.
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.parse
from datetime import datetime

import requests
from google.api_core import exceptions as gexc
from google.cloud import firestore, pubsub_v1

import evaluation as ev
from github_app import ErreurApp, GithubApp
from presence import DEMANDE_ARRET, Presence, ia_repond, lire_env

ICI = os.path.dirname(os.path.abspath(__file__))
journal = logging.getLogger("correcteur")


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
        self.abonnement = os.environ.get("ABONNEMENT", "github-push-correction")
        # Accès à GitHub : dans Secret Manager (un seul endroit pour les 3 serveurs); une variable de correcteur.env,
        # si elle existe, a priorité (développement).
        # Dépôts des étudiants : application GitHub, installée dans chaque organisation.
        cle_app = secret(self.projet, "GITHUB_APP_CLE", "GITHUB_APP_CLE")
        if not cle_app:
            raise SystemExit("Clé de l'application GitHub introuvable (secret GITHUB_APP_CLE)")
        try:
            self.github_app = GithubApp(cle_app)
        except ValueError:
            raise SystemExit("GITHUB_APP_CLE illisible : enregistrer le fichier .pem de GitHub tel quel") from None
        # Solutionnaire (dépôt privé des enseignants, autre organisation : un fine-grained token par organisation).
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
    """Panne passagère (GitHub, Qwen, Firestore, Docker) : le message sera relivré plus tard."""


# ── GitHub ───────────────────────────────────────────────────────────────────────────

def jeton_app(cfg: Config, depot: str) -> str | None:
    """Jeton de l'application GitHub pour ce dépôt; None si elle n'y est pas installée."""
    try:
        return cfg.github_app.jeton(depot)
    except ErreurApp as e:
        raise Temporaire(str(e)) from e


def jeton_depot(cfg: Config, depot: str) -> str:
    """Jeton pour lire le dépôt d'un étudiant; le message est reporté si l'application n'y a pas accès."""
    jeton = jeton_app(cfg, depot)
    if not jeton:
        raise Temporaire("application GitHub absente de l'organisation, ou sans accès à ce dépôt")
    return jeton


def appel_github(cfg: Config, url: str, jeton: str) -> dict:
    try:
        r = requests.get(url, headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {jeton}",
            "User-Agent": "sn1-correcteur",
            "X-GitHub-Api-Version": "2022-11-28",
        }, timeout=15)
    except requests.RequestException as e:
        # Jamais l'adresse dans l'erreur : elle peut contenir le nom du dépôt d'un·e étudiant·e, et l'erreur va au journal.
        raise Temporaire(f"GitHub injoignable : {type(e).__name__}") from e
    if not r.ok:
        raise Temporaire(f"GitHub {r.status_code} (lecture d'un dépôt)")
    return r.json()


def lire_fichier_github(cfg: Config, depot: str, chemin: str, sha: str | None, jeton: str | None = None) -> str | None:
    """Contenu du fichier au commit donné (branche par défaut si sha est None); None s'il n'existe pas."""
    jeton = jeton or jeton_depot(cfg, depot)
    url = f"https://api.github.com/repos/{depot}/contents/{urllib.parse.quote(chemin)}"
    try:
        r = requests.get(
            url,
            params={"ref": sha} if sha else None,
            headers={
                "Accept": "application/vnd.github.raw",
                "Authorization": f"Bearer {jeton}",
                "User-Agent": "sn1-correcteur",
                "X-GitHub-Api-Version": "2022-11-28",
            },
            timeout=15,
        )
    except requests.RequestException as e:
        # Le texte de l'erreur contient l'adresse, donc le nom du dépôt : seule sa sorte est gardée.
        raise Temporaire(f"GitHub injoignable : {type(e).__name__}") from e
    if r.status_code == 404:
        return None
    if r.status_code in (401, 403):
        raise Temporaire(f"GitHub refuse l'accès ({r.status_code}) : vérifier l'application GitHub ou le jeton (Contents en lecture)")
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
        if arbre.get("truncated"):
            journal.warning("Arborescence du solutionnaire tronquée par GitHub : certaines solutions peuvent manquer")
        self._index, self._index_le = index, time.monotonic()
        journal.info("Solutionnaire : %d solutions dans %s/%s", len(index), depot, self.cfg.dossier_solutions)

    _regles: dict | None = None

    def regles(self) -> dict | None:
        """
        Règles de correction (regles-correction.md), relues à chaque appel : une modification par un enseignant
        s'applique dès la correction suivante. Si GitHub ne répond pas, la dernière version lue sert.
        """
        if not self.cfg.github_token_solutions:
            return None
        try:
            texte = lire_fichier_github(self.cfg, self.cfg.depot_solutions, self.cfg.fichier_regles, None,
                                        self.cfg.github_token_solutions)
        except Temporaire as e:
            journal.warning("Règles de correction illisibles (%s) : dernière version connue utilisée", e)
            return self._regles
        if texte is None:
            journal.warning("Règles de correction absentes : %s/%s", self.cfg.depot_solutions, self.cfg.fichier_regles)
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
        contenu = lire_fichier_github(self.cfg, self.cfg.depot_solutions, chemin, None, self.cfg.github_token_solutions)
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
        journal.info("Modèle Qwen : %s", _modele_qwen)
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
        except (ValueError, KeyError, TypeError) as e:
            journal.warning("Réponse de Qwen inutilisable (essai %d) : %s", essai, e)
    return None


# ── Firestore ────────────────────────────────────────────────────────────────────────

def date_commit(valeur: str | None) -> datetime | None:
    if not valeur:
        return None
    try:
        return datetime.fromisoformat(valeur.replace("Z", "+00:00"))
    except ValueError:
        return None


def groupe_etudiant(db: firestore.Client, identifiant: str) -> str | None:
    """Groupe de l'étudiant inscrit (autorisations/{courriel}); None s'il n'est pas (ou plus) inscrit comme étudiant."""
    snap = db.document(f"autorisations/{identifiant}").get()
    donnees = (snap.to_dict() or {}) if snap.exists else {}
    groupe = donnees.get("groupe")
    return groupe if donnees.get("role") == "etudiant" and isinstance(groupe, str) and groupe else None


def signaler_suivi(db: firestore.Client, groupe: str, uid: str, depot_chiffre: str | None) -> None:
    """
    Index du suivi des enseignants (écrans 8 et 9) : suiviGroupes/{groupe}.etudiants.{uid} = date du dernier changement
    et dépôt GitHub (chiffré par les fonctions : jamais écrit en clair ici). Le site lit ce SEUL petit document pour savoir quels étudiants ont changé, puis ne télécharge que
    leurs exercices modifiés (requête majLe > dernière date vue) : sans changement, rien n'est retéléchargé.
    Écrit APRÈS l'exercice (sa date est donc toujours ≥ celle de l'exercice) et hors transaction : beaucoup de remises
    simultanées d'un même groupe ne se bloquent pas entre elles. Un échec est journalisé sans bloquer la correction
    (l'enseignant le rattrape avec « Tout recharger »).
    """
    try:
        db.document(f"suiviGroupes/{groupe}").set(
            {"etudiants": {uid: {"majLe": firestore.SERVER_TIMESTAMP, **({"depotChiffre": depot_chiffre} if depot_chiffre else {})}},
             "majLe": firestore.SERVER_TIMESTAMP},
            merge=True,
        )
    except gexc.GoogleAPICallError as erreur:
        journal.warning("Index du suivi (groupe %s) non mis à jour : %s", groupe, erreur)


def consentement_iag(db: firestore.Client, uid: str, transaction: firestore.Transaction | None = None) -> bool:
    """Relu juste avant d'appeler Qwen, puis en écrivant le résultat : un retrait du consentement s'applique aussitôt."""
    snap = db.document(f"consentements/{uid}").get(transaction=transaction)
    return snap.exists and (snap.to_dict() or {}).get("retroactionIag") is True


def marque_de(sha: str) -> tuple[str, str]:
    """Marques « reçu » qui visent ce commit : celle du relais (push) et celle d'une relance (functions/enseignants.js)."""
    return sha, f"relance:{sha}"


def marque_plus_recente(ancien: dict, sha: str, commit_le: datetime | None) -> bool:
    """La marque « reçu » vient-elle d'un push plus récent que ce commit? (Alors on la garde : il reste à corriger.)"""
    if ancien.get("recuSha") in marque_de(sha):
        return False
    marque_le = ancien.get("recuCommitLe")
    return bool(marque_le and commit_le and marque_le > commit_le)


def retirer_marque(db: firestore.Client, uid: str, exercice_id: str, sha: str, groupe: str | None, depot_chiffre: str | None) -> None:
    """
    Fichier du push ignoré (fichier de départ, hors catalogue, absent) : la marque « reçu » de CE push est retirée, pour
    que rien ne reste « En correction ». Le document n'est pas supprimé : majLe change, le suivi des enseignants (delta)
    voit donc le retrait; un document sans statut ni marque est affiché « Non commencé ».
    """
    ref = db.document(f"progression/{uid}/exercices/{exercice_id}")

    @firestore.transactional
    def retirer(transaction: firestore.Transaction) -> bool:
        snap = ref.get(transaction=transaction)
        if not snap.exists or (snap.to_dict() or {}).get("recuSha") not in marque_de(sha):
            return False
        transaction.update(ref, {"recuSha": firestore.DELETE_FIELD, "recuLe": firestore.DELETE_FIELD,
                                 "recuCommitLe": firestore.DELETE_FIELD, "majLe": firestore.SERVER_TIMESTAMP})
        return True

    try:
        if retirer(db.transaction()) and groupe:
            signaler_suivi(db, groupe, uid, depot_chiffre)
    except gexc.GoogleAPICallError as erreur:
        journal.warning("Marque « reçu » de %s non retirée pour %s : %s", exercice_id, uid, erreur)


def premier_depot(ancien: dict, commit_le: datetime | None) -> datetime | None:
    """
    Date de la première remise, gardée pour toujours : la page Consultations y compare l'ouverture des solutions.
    Exercice déjà remis avant l'ajout de ce champ : la plus ancienne date encore connue.
    """
    return ancien.get("premierDepotLe") or ancien.get("commitLe") or commit_le


def ecrire_resultat(db: firestore.Client, uid: str, identifiant: str, exercice_id: str, champs: dict,
                    brouillon: dict | None, commit_le: datetime | None, relance: bool = False,
                    consenti: bool = False) -> bool | str:
    """
    Écrit le résultat si le commit est plus récent que celui déjà corrigé. Retourne True s'il est écrit, False s'il est
    ignoré, « marque » s'il est ignoré mais que la marque « reçu » de ce push a été retirée (l'index du suivi change).
    Exception : un commit déjà corrigé dont la rétroaction IAG était en attente (Qwen injoignable, iagEnAttente) est
    complété quand elle arrive enfin (brouillon fourni).
    consenti : le résultat vient de l'IAG. « retire », sans rien écrire, si le consentement a été retiré pendant l'analyse :
    sinon le code et le statut reviendraient après leur effacement (functions/enseignants.js, effacerResultatsIag).
    """
    fiche = db.document(f"progression/{uid}")
    ref = db.document(f"progression/{uid}/exercices/{exercice_id}")
    ref_brouillon = db.document(f"progression/{uid}/brouillons/{exercice_id}")

    @firestore.transactional
    def ecrire(transaction: firestore.Transaction) -> bool | str:
        snap_fiche = fiche.get(transaction=transaction)
        snap = ref.get(transaction=transaction)
        if consenti and not consentement_iag(db, uid, transaction):
            return "retire"
        ancien = snap.to_dict() or {}
        def ignorer() -> bool | str:
            # Rien à écrire, mais la marque « reçu » de ce push (message en double, commit plus ancien) ne doit pas rester.
            if ancien.get("recuSha") in marque_de(champs["commitSha"]):
                transaction.update(ref, {"recuSha": firestore.DELETE_FIELD, "recuLe": firestore.DELETE_FIELD,
                                         "recuCommitLe": firestore.DELETE_FIELD, "majLe": firestore.SERVER_TIMESTAMP})
                return "marque"
            return False

        # relance : un·e enseignant·e redemande la correction du même commit (règles modifiées) : on ne l'ignore pas.
        if not relance and ancien.get("commitSha") == champs["commitSha"] and not (ancien.get("iagEnAttente") and brouillon):
            return ignorer()  # déjà corrigé (message en double), sauf rétroaction IAG enfin disponible
        ancien_le = ancien.get("commitLe")
        if ancien_le and commit_le and commit_le < ancien_le:
            return ignorer()  # commit plus ancien que celui déjà corrigé

        # La fiche (courriel) permet aux enseignants du groupe de lire les exercices (firestore.rules, enseigneA).
        if not snap_fiche.exists:
            transaction.set(fiche, {"identifiant": identifiant, "majLe": firestore.SERVER_TIMESTAMP})

        donnees = {
            **champs,
            "commitLe": commit_le,
            "premierDepotLe": premier_depot(ancien, commit_le) or firestore.SERVER_TIMESTAMP,
            "retroactionLe": firestore.SERVER_TIMESTAMP,
            # Date de toute écriture du document : le suivi des enseignants ne télécharge que majLe > dernière date vue.
            "majLe": firestore.SERVER_TIMESTAMP,
            # Une remarque validée portait sur un ancien commit : elle n'est plus affichée.
            "remarque": firestore.DELETE_FIELD,
            "tests": firestore.DELETE_FIELD,  # ancien format (statut par les tests de sortie)
        }
        # Sans consentement : ni exécution ni code conservé (None dans champs = champ retiré).
        for cle in ("execution", "codeEtudiant"):
            if cle in champs and champs[cle] is None:
                donnees[cle] = firestore.DELETE_FIELD
        # statut : absent de champs = inchangé (rétroaction IAG en attente); None = retiré (« Remis », sans IAG).
        if "statut" in champs:
            if champs["statut"] is None:
                donnees["statut"] = firestore.DELETE_FIELD
                donnees["statutLe"] = firestore.DELETE_FIELD
            elif ancien.get("statut") != champs["statut"] or "statutLe" not in ancien:
                donnees["statutLe"] = firestore.SERVER_TIMESTAMP
        # Marque « reçu » du relais (functions/relais-github.js) : retirée, sauf si elle vient d'un push plus récent.
        if "recuSha" in ancien and not marque_plus_recente(ancien, champs["commitSha"], commit_le):
            for cle in ("recuSha", "recuLe", "recuCommitLe"):
                donnees[cle] = firestore.DELETE_FIELD
        # Décision d'un·e enseignant·e : une relance de la même version la garde, et la solution possible suit SON statut;
        # une nouvelle version (ou un consentement retiré) l'efface.
        if "correctionEnseignant" in ancien:
            decision = ev.correction_a_garder(ancien, champs)
            if decision is None:
                donnees["correctionEnseignant"] = firestore.DELETE_FIELD
            elif decision.get("statut") == "erreur":
                donnees["solutionPossible"] = firestore.DELETE_FIELD
            elif decision.get("statut") and donnees.get("solutionPossible") is firestore.DELETE_FIELD:
                del donnees["solutionPossible"]  # l'IAG dit « erreur », l'enseignant·e non : la solution déjà copiée reste
        transaction.set(ref, donnees, merge=True)  # merge : garde solutionPossible

        if brouillon:
            transaction.set(ref_brouillon, {**brouillon, "creeLe": firestore.SERVER_TIMESTAMP})
        else:
            transaction.delete(ref_brouillon)  # un ancien brouillon ne correspond plus au code
        return True

    return ecrire(db.transaction())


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
        raison = ("exporter-catalogue.cjs absent" if not os.path.isfile(script)
                  else "pas dans une copie du dépôt 420-SN1 (web/docs/01-cours introuvable)" if not os.path.isdir(pages)
                  else "Node introuvable")
        journal.info("Catalogue non régénéré (%s) : catalogue.json existant utilisé", raison)
        return
    try:
        r = subprocess.run([node, script, cfg.catalogue], cwd=racine, capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        journal.warning("Régénération du catalogue impossible (%s) : catalogue.json existant utilisé", e)
        return
    if r.returncode == 0:
        journal.info("Catalogue régénéré : %s", r.stdout.strip())
    else:
        journal.warning("Régénération du catalogue en échec : %s", (r.stderr or r.stdout).strip()[:300])


def est_fichier_reponses(fichier: str) -> bool:
    """Réponses écrites en Markdown (r01_expressions.md) : rien à exécuter ni à corriger, l'exercice est « Remis »."""
    return fichier.lower().endswith(".md")


def exercice_du_fichier(catalogue: dict[str, dict], fichier: str) -> tuple[str, dict | None]:
    """
    Identifiant et exercice du catalogue (None s'il n'y en a pas). Un .md compte seulement si l'énoncé demande ce fichier :
    des notes « r05_cible.md » ne remplacent pas le résultat de r05_cible.py.
    """
    exercice_id = os.path.splitext(fichier)[0].lower()
    exercice = catalogue.get(exercice_id)
    if exercice and est_fichier_reponses(fichier) and f"`{exercice_id}.md`" not in exercice.get("enonce", "").lower():
        exercice = None
    return exercice_id, exercice


class Correcteur:
    presence: Presence | None = None  # état local (principal); None dans les outils et les tests

    def __init__(self, cfg: Config) -> None:
        self.cfg = cfg
        self.db = firestore.Client(project=cfg.projet)
        generer_catalogue(cfg)
        if not os.path.isfile(cfg.catalogue):
            raise SystemExit(f"{cfg.catalogue} introuvable : lancer node serveur-correction/exporter-catalogue.cjs depuis 420-SN1")
        with open(cfg.catalogue, encoding="utf-8") as f:
            contenu = json.load(f)
        self.catalogue: dict[str, dict] = contenu["exercices"]
        # Sujets de chaque rencontre (onglets des pages du cours) : les « notions vues » transmises à Qwen.
        self.rencontres: dict[str, dict] = contenu.get("rencontres", {})
        if not self.rencontres:
            journal.warning("catalogue.json sans « rencontres » : relancer node serveur-correction/exporter-catalogue.cjs")
        journal.info("Catalogue : %d exercices, %d rencontres", len(self.catalogue), len(self.rencontres))
        self.solutionnaire = Solutionnaire(cfg)
        if not cfg.github_token_solutions:
            journal.warning("GITHUB_TOKEN_SOLUTIONS absent : les exercices seront corrigés sans solution possible")

    def champ_solution(self, exercice_id: str, statut: str) -> dict:
        """
        solutionPossible, seulement pour « parfait » et « à améliorer » : un exercice en erreur ne montre pas la solution
        (et une solution déjà copiée est retirée). Sans accès au solutionnaire (panne, jeton), le champ n'est pas touché.
        """
        if statut not in ("parfait", "a-ameliorer"):
            return {"solutionPossible": firestore.DELETE_FIELD}
        if not self.cfg.github_token_solutions:
            return {}
        try:
            solution = self.solutionnaire.solution(exercice_id)
        except Temporaire as e:
            journal.warning("Solutionnaire inaccessible (%s) : solution possible non mise à jour", e)
            return {}
        if not solution or not ev.normaliser_code(solution):
            return {"solutionPossible": firestore.DELETE_FIELD}
        return {"solutionPossible": solution[:ev.MAX_CODE]}

    _gabarits: dict[str, str | None] = {}
    _fichiers_depart: dict[tuple[str, str], str | None] = {}

    def fichier_depart(self, depot: str, chemin: str) -> str | None:
        """
        Version du fichier dans le gabarit du devoir (dépôt « template » de GitHub Classroom), ou None s'il n'y en a pas.
        Mis en cache : le gabarit ne change pas pendant que le correcteur tourne.
        """
        if depot not in self._gabarits:
            gabarit = appel_github(self.cfg, f"https://api.github.com/repos/{depot}", jeton_depot(self.cfg, depot)).get("template_repository")
            self._gabarits[depot] = gabarit["full_name"] if gabarit else None
        gabarit = self._gabarits[depot]
        if not gabarit:
            return None
        cle = (gabarit, chemin)
        if cle not in self._fichiers_depart:
            # Gabarit dans une autre organisation, sans l'application : le jeton du dépôt lit au moins un gabarit public.
            jeton = jeton_app(self.cfg, gabarit) or jeton_depot(self.cfg, depot)
            self._fichiers_depart[cle] = lire_fichier_github(self.cfg, gabarit, chemin, None, jeton)
        return self._fichiers_depart[cle]

    def retirer_marques(self, etudiants: list[dict], exercice_id: str, sha: str, depot_chiffre: str | None) -> None:
        for e in etudiants:
            retirer_marque(self.db, e["uid"], exercice_id, sha, e.get("groupe"), depot_chiffre)

    def traiter(self, donnees: dict, livraison: str) -> None:
        # Journal : jamais le nom du dépôt ni le nom GitHub. « livraison » permet de retrouver le push dans GitHub.
        depot, sha = donnees["depot"], donnees["sha"]
        depot_chiffre = donnees.get("depotChiffre")  # seule forme enregistrée dans Firestore (suiviGroupes)
        commit_le = date_commit(donnees.get("commitLe"))
        # Relance demandée par un·e enseignant·e (functions/enseignants.js) : le même commit est corrigé de nouveau.
        relance = donnees.get("relance") is True
        regles: dict | None = None
        regles_lues = False

        etudiants = []
        for e in donnees.get("etudiants", []):
            if not e.get("uid") or not e.get("identifiant"):
                journal.warning("%s : un·e étudiant·e ne s'est jamais connecté·e au site, ignoré·e", livraison)
            elif not (groupe := groupe_etudiant(self.db, e["identifiant"])):
                journal.warning("%s : %s n'est pas (ou plus) inscrit comme étudiant, ignoré", livraison, e["identifiant"])
            else:
                etudiants.append({**e, "groupe": groupe})
        if not etudiants:
            return

        qwen_en_panne: Temporaire | None = None
        for chemin in donnees.get("fichiers", []):
            fichier = os.path.basename(chemin)
            exercice_id, exercice = exercice_du_fichier(self.catalogue, fichier)
            if not exercice:
                journal.info("%s : %s ne correspond à aucun exercice du catalogue", livraison, os.path.basename(chemin))
                self.retirer_marques(etudiants, exercice_id, sha, depot_chiffre)
                continue
            code = lire_fichier_github(self.cfg, depot, chemin, sha)
            if code is None:
                journal.info("%s : %s absent au commit %s", livraison, os.path.basename(chemin), sha[:7])
                self.retirer_marques(etudiants, exercice_id, sha, depot_chiffre)
                continue
            # Non commencé : fichier vide, ou identique au fichier de départ du gabarit. GitHub Classroom crée le dépôt
            # par un commit au nom de l'étudiant qui contient TOUS les fichiers de départ : sans ce filtre, chaque
            # exercice serait corrigé (et souvent « erreur ») avant même que l'étudiant l'ait ouvert.
            depart = self.fichier_depart(depot, chemin)
            if ev.normaliser_code(code) == "" or (depart is not None and ev.normaliser_code(code) == ev.normaliser_code(depart)):
                journal.info("%s %s : non commencé (fichier vide ou identique au fichier de départ), ignoré", livraison, exercice_id)
                self.retirer_marques(etudiants, exercice_id, sha, depot_chiffre)
                continue

            if self.presence:
                self.presence.commence(exercice_id)
            # Avec consentement : exécution (preuve pour Qwen), puis statut par Qwen; une seule fois par fichier, même
            # pour une équipe. Sans consentement : « remis », sans aucune vérification (ni exécution, ni IAG).
            # Fichier de réponses .md : traité comme sans consentement, pour tout le monde.
            reponses = est_fichier_reponses(fichier)
            execution: ev.ResultatExecution | None = None
            iag_calcule, iag, panne_ici = False, None, False
            nouveau = False
            for e in etudiants:
                retro, en_attente, consenti = None, False, not reponses and consentement_iag(self.db, e["uid"])
                if consenti:
                    if execution is None:
                        try:
                            execution = ev.executer_programme(code, fichier, self.cfg.mode_execution, self.cfg.image)
                        except (RuntimeError, OSError) as erreur:
                            raise Temporaire(str(erreur)) from erreur
                        journal.info("%s %s : exécution %s", livraison, exercice_id, execution.etat)
                    if not iag_calcule:
                        try:
                            if not regles_lues:  # relues avant chaque correction (une fois par push)
                                regles, regles_lues = self.solutionnaire.regles(), True
                            iag = demander_qwen(
                                self.cfg, exercice, code, execution,
                                ev.regles_applicables(regles, exercice["rencontre"], exercice_id),
                                ev.notions_vues(self.rencontres, exercice["rencontre"]),
                            )
                        except Temporaire as panne:
                            # L'exécution est écrite tout de suite (« En correction »); le statut et la rétroaction
                            # seront ajoutés quand le message sera relivré (Qwen revenu), grâce à iagEnAttente.
                            qwen_en_panne = qwen_en_panne or panne
                            iag, panne_ici = None, True
                        iag_calcule = True
                    retro = iag
                    en_attente = panne_ici

                champs = {**ev.champs_exercice(exercice["rencontre"], execution if consenti else None, code, sha, retro),
                          "iagEnAttente": en_attente}
                if en_attente:
                    champs.pop("statut")  # statut précédent conservé jusqu'à la nouvelle rétroaction
                    solution = {}
                else:
                    # « Remis » (sans consentement, ou réponse de Qwen inutilisable) : jamais de solution.
                    solution = self.champ_solution(exercice_id, retro["statut"] if retro else "remis")
                champs.update(solution)
                brouillon = ev.champs_brouillon(sha, retro) if retro else None
                champs["chemin"] = chemin  # chemin du fichier dans le dépôt : utile pour une relance
                ecrit = ecrire_resultat(self.db, e["uid"], e["identifiant"], exercice_id, champs, brouillon, commit_le, relance, consenti)
                if ecrit == "retire":  # consentement retiré pendant l'analyse : seulement « Remis », comme sans consentement
                    retro, en_attente, consenti = None, False, False
                    champs = {**ev.champs_exercice(exercice["rencontre"], None, code, sha, None), "iagEnAttente": False,
                              **self.champ_solution(exercice_id, "remis"), "chemin": chemin}
                    ecrit = ecrire_resultat(self.db, e["uid"], e["identifiant"], exercice_id, champs, None, commit_le, relance)
                nouveau = nouveau or (ecrit is True and not en_attente)
                if ecrit:  # True ou « marque » : le document a changé
                    signaler_suivi(self.db, e["groupe"], e["uid"], depot_chiffre)
                etat = (f"statut {retro['statut']} (IAG)" if retro else
                        "en correction (Qwen injoignable)" if en_attente else
                        "remis (réponse de Qwen inutilisable)" if consenti else
                        "remis, sans vérification (fichier de réponses .md)" if reponses else "remis, sans vérification (pas de consentement)")
                journal.info("  %s : %s, %s", e["identifiant"], "écrit" if ecrit is True else "ignoré (commit déjà corrigé ou plus ancien)", etat)

            if nouveau and self.presence:
                self.presence.corrige(exercice_id)

        if qwen_en_panne:
            # L'exécution est écrite; le message est relivré plus tard pour ajouter le statut et la rétroaction IAG.
            raise Temporaire(f"rétroaction IAG reportée : {qwen_en_panne}")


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
    logging.basicConfig(level=os.environ.get("JOURNAL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")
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
        presence.echec(f"Erreur {type(e).__name__} : le détail est dans le journal du serveur.")
        raise


def corriger(presence: Presence, arret: threading.Event, une_fois: bool) -> None:
    cfg = Config()
    if cfg.mode_execution == "local":
        journal.warning("MODE_EXECUTION=local : le code des étudiants s'exécute SANS isolation (développement seulement)")
    correcteur = Correcteur(cfg)
    correcteur.presence = presence
    if not attendre_ia(cfg.qwen_url, arret):
        return

    abonne = pubsub_v1.SubscriberClient()
    chemin = abonne.subscription_path(cfg.projet, cfg.abonnement)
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
        livraison = message.attributes.get("delivery_id", message.message_id)
        try:
            donnees = json.loads(message.data.decode("utf-8"))
        except ValueError:
            journal.error("Message %s illisible, abandonné", livraison)
            message.ack()
            return
        try:
            correcteur.traiter(donnees, livraison)
            message.ack()
        except Temporaire as e:
            journal.warning("Livraison %s reportée : %s", livraison, e)
            presence.erreur(e)
            message.nack()  # relivré plus tard, à ce serveur ou à un autre
        except Exception as e:  # noqa: BLE001
            journal.exception("Livraison %s : erreur inattendue, reportée", livraison)
            presence.erreur(e)
            message.nack()

    controle = pubsub_v1.types.FlowControl(max_messages=cfg.paralleles)
    # À l'arrêt, la correction en cours se termine; les messages reçus mais pas commencés retournent dans la file.
    futur = abonne.subscribe(chemin, callback=recevoir, flow_control=controle, await_callbacks_on_shutdown=True)
    journal.info("En écoute sur %s (%d message(s) à la fois)", chemin, cfg.paralleles)

    presence.pret()

    with abonne:
        try:
            while not arret.is_set():
                if futur.done():
                    try:
                        futur.result()  # relance l'erreur (abonnement absent, droits retirés…)
                    except gexc.NotFound:
                        raise SystemExit(f"Abonnement introuvable : {chemin} (le créer sur le sujet github-push)")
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
    journal.info("Arrêt.")


if __name__ == "__main__":
    try:
        principal()
    except KeyboardInterrupt:
        sys.exit(0)
