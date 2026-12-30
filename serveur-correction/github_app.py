"""
Accès aux dépôts des étudiants par l'application GitHub « SN1 autocorrecteur », que chaque enseignant installe dans son
organisation (https://github.com/apps/sn1-autocorrecteur). Aucun jeton fixe : l'application signe une preuve d'identité
avec sa clé privée (secret GITHUB_APP_CLE), et GitHub remet un jeton d'une heure, valable pour une seule organisation et
en lecture seule. Même principe que functions/github-app.js, qui, lui, ne demande que les métadonnées.
"""
from __future__ import annotations

import threading
import time
from datetime import datetime

import requests
from google.auth import crypt, jwt

CLIENT_ID = "Iv23lixUuSOeQBoPE6ZV"  # identifiant public; garder synchronisé avec functions/github-app.js
API = "https://api.github.com"
MARGE = 300  # un jeton est remplacé 5 minutes avant son expiration


class ErreurApp(Exception):
    """GitHub injoignable ou réponse inattendue. Jamais le nom du dépôt dans le message : il va au journal."""


class GithubApp:
    def __init__(self, cle_privee: str) -> None:
        self._signataire = crypt.RSASigner.from_string(cle_privee)  # ValueError si la clé est illisible
        self._installations: dict[str, int] = {}  # propriétaire (minuscules) → id de l'installation
        self._jetons: dict[int, tuple[str, float]] = {}  # id de l'installation → (jeton, expiration)
        self._verrou = threading.Lock()  # plusieurs messages en parallèle (MESSAGES_EN_PARALLELE)

    def preuve(self) -> str:
        """JWT RS256 de l'application (au plus 10 minutes selon GitHub)."""
        s = int(time.time())
        return jwt.encode(self._signataire, {"iat": s - 60, "exp": s + 540, "iss": CLIENT_ID}).decode("ascii")

    def appeler(self, methode: str, chemin: str, **options) -> requests.Response:
        try:
            r = requests.request(methode, f"{API}{chemin}", timeout=15, headers={
                "Accept": "application/vnd.github+json",
                "Authorization": f"Bearer {self.preuve()}",
                "User-Agent": "sn1-correcteur",
                "X-GitHub-Api-Version": "2022-11-28",
            }, **options)
        except requests.RequestException as e:
            raise ErreurApp(f"GitHub injoignable : {type(e).__name__}") from e
        if not r.ok and r.status_code != 404:
            raise ErreurApp(f"application GitHub refusée ({r.status_code}) : vérifier GITHUB_APP_CLE")
        return r

    def _installation(self, depot: str) -> int | None:
        proprietaire = depot.split("/")[0].lower()
        if proprietaire not in self._installations:
            r = self.appeler("GET", f"/repos/{depot}/installation")
            if r.status_code == 404:
                return None
            self._installations[proprietaire] = r.json()["id"]
        return self._installations[proprietaire]

    def jeton(self, depot: str) -> str | None:
        """Jeton pour lire ce dépôt (« organisation/nom »), ou None si l'application n'y a pas accès."""
        with self._verrou:
            for _ in range(2):  # 2e essai : l'installation gardée en mémoire a été supprimée, puis refaite
                installation = self._installation(depot)
                if installation is None:
                    return None
                jeton, expire = self._jetons.get(installation, ("", 0.0))
                if expire - MARGE > time.time():
                    return jeton
                r = self.appeler("POST", f"/app/installations/{installation}/access_tokens",
                                 json={"permissions": {"contents": "read", "metadata": "read"}})
                if r.status_code != 404:
                    corps = r.json()
                    expire = datetime.fromisoformat(corps["expires_at"].replace("Z", "+00:00")).timestamp()
                    self._jetons[installation] = (corps["token"], expire)
                    return corps["token"]
                self._installations.pop(depot.split("/")[0].lower(), None)
                self._jetons.pop(installation, None)
            return None

    def organisations(self) -> list[str]:
        """Organisations où l'application est installée (verifier.py)."""
        r = self.appeler("GET", "/app/installations?per_page=100")
        if r.status_code == 404:
            raise ErreurApp("application GitHub introuvable")
        return [i["account"]["login"] for i in r.json()]
