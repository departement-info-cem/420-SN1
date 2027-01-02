"""
Lien entre cette machine et le site : la fonction serveurCorrection (../functions/serveurs.js) et la file de réveil.

La machine n'a accès ni à la base de données, ni aux dépôts des étudiants. Sa clé (GOOGLE_APPLICATION_CREDENTIALS) sert à
prouver son identité à la fonction et à lire les files d'attente (rôle « Pub/Sub Subscriber »).
"""
from __future__ import annotations

import os
import time
from datetime import datetime

import requests

URL = "https://northamerica-northeast1-cem-sn1.cloudfunctions.net/serveurCorrection"
ESSAIS = (0, 2, 5)  # secondes avant chaque essai
DELAI = 30


class SiteInjoignable(Exception):
    """Panne passagère : réessayer plus tard. Jamais de donnée d'étudiant dans le message."""


class DemandeRefusee(Exception):
    """Le site refuse cette demande pour de bon : la refaire donnerait la même réponse."""


def _json(valeur: object) -> str:
    if isinstance(valeur, datetime):
        return valeur.isoformat()
    raise TypeError(type(valeur).__name__)


class Liaison:
    def __init__(self) -> None:
        self.url = os.environ.get("URL_SITE_CORRECTION", "").strip() or URL
        if self.url.startswith("http://127.0.0.1:"):  # émulateur, pour le développement
            self._session = requests.Session()
            return
        from google.auth.transport.requests import AuthorizedSession
        from google.oauth2 import service_account
        cle = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "")
        try:
            identite = service_account.IDTokenCredentials.from_service_account_file(cle, target_audience=self.url)
        except (OSError, ValueError):
            raise SystemExit("Clé du compte de service introuvable ou illisible (GOOGLE_APPLICATION_CREDENTIALS)") from None
        self._session = AuthorizedSession(identite)

    def appeler(self, action: str, essais: tuple = ESSAIS, **champs: object) -> dict:
        import json

        from google.auth.exceptions import GoogleAuthError
        corps = json.dumps({"action": action, **champs}, default=_json).encode("utf-8")
        probleme = ""
        for attente in essais:
            time.sleep(attente)
            try:
                r = self._session.post(self.url, data=corps, headers={"Content-Type": "application/json"}, timeout=DELAI)
            except (requests.RequestException, GoogleAuthError) as e:
                probleme = type(e).__name__
                continue
            if r.ok:
                return r.json()
            if r.status_code == 400:
                raise DemandeRefusee(f"Le site a refusé la demande « {action} ».")
            probleme = str(r.status_code)
            if r.status_code in (401, 403, 404):
                break  # droits ou adresse : un deuxième essai n'y changera rien
        raise SiteInjoignable(f"Site injoignable ({probleme})")

    # ── Corrections ──

    def commencer(self, numero: str) -> bool:
        """Cette remise est-elle encore à corriger? Relit le consentement : un retrait s'applique aussitôt."""
        return self.appeler("commencer", numero=numero).get("corriger") is True

    def resultat(self, numero: str, **champs: object) -> None:
        self.appeler("resultat", numero=numero, **champs)

    # ── Agent ──

    def etat(self, machine: str, etat: dict, abonner: bool = False) -> dict:
        """Publie l'état de la machine; retourne ses consignes { consigne, maj, demande }."""
        return self.appeler("etat", essais=(0,), machine=machine, etat=etat, abonner=abonner)

    def ecouter_reveils(self, machine: str, rappel) -> object:
        """Appelle `rappel` à chaque réveil (consigne donnée, page ouverte). Retourne le fil d'écoute : cancel(), done()."""
        from google.cloud import pubsub_v1
        abonne = pubsub_v1.SubscriberClient()
        chemin = abonne.subscription_path(os.environ.get("PROJET", "cem-sn1"), f"reveil-{machine}")

        def recu(message) -> None:
            message.ack()
            rappel()
        return abonne.subscribe(chemin, callback=recu)


def date(iso: object) -> datetime | None:
    try:
        return datetime.fromisoformat(iso) if isinstance(iso, str) else None
    except ValueError:
        return None
