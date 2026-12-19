# Serveur de correction (Pub/Sub → tests → Qwen → Firestore)

Programme Python qui tourne sur chacun des 3 serveurs. Il écoute l'abonnement Pub/Sub `github-push-correction`
(alimenté par la fonction `relaisGithub`, voir `../functions/relais-github.js`), puis pour chaque exercice modifié :

1. récupère le code sur GitHub au commit exact du push;
2. exécute les tests dans un conteneur Docker isolé → **statut pour tous** (`parfait`, `a-ameliorer`, `erreur`);
3. si `consentements/{uid}.retroactionIag == true` : demande à Qwen (local) les lignes à revoir, les verdicts des
   notions et une remarque. Sinon, **rien n'est envoyé à Qwen**;
4. écrit `progression/{uid}/exercices/{id}` (statut, `retroactionLe`, `tests`, `lignes`, …) et, avec Qwen,
   `progression/{uid}/brouillons/{id}` (texte en attente de validation par l'enseignant).

Pour les statuts `parfait` et `a-ameliorer` seulement, la **solution possible** est copiée dans `solutionPossible`
depuis le dépôt privé `departement-info-cem/420-SN1-prof` (`exercices/code_solution`, fichier du même nom que celui de
l'étudiant, quel que soit le dossier de rencontre). Pour `erreur`, elle est retirée : l'étudiant ne la voit pas.
Les fichiers vides ou identiques au gabarit Classroom (non commencés) sont ignorés.

Les 3 serveurs partagent **le même abonnement** : chaque message est traité par un seul serveur. Si un serveur tombe
pendant un traitement, Pub/Sub relivre le message à un autre. Un commit déjà corrigé ou plus ancien est ignoré.

| Fichier | Rôle |
|---|---|
| `correcteur.py` | Programme principal (Pub/Sub, GitHub, Qwen, Firestore) |
| `evaluation.py` | Tests, statut, message à Qwen, validation de sa réponse (sans dépendance) |
| `test_evaluation.py` | Tests de `evaluation.py` : `python -m unittest test_evaluation` |
| `catalogue.json` | Exercices et sujets des rencontres, **généré** (pas dans le dépôt). **Régénéré à chaque démarrage du correcteur** à partir des pages du cours (`CATALOGUE_AUTO=oui`, Node requis, correcteur placé dans une copie du dépôt `420-SN1`); sinon le fichier existant sert. À la main : `node serveur-correction/exporter-catalogue.cjs` depuis `420-SN1` |
| `tests-exercices/{id}.json` | Tests d'un exercice (format dans l'en-tête de `evaluation.py`). **Sans fichier, l'exercice n'est pas corrigé.** |
| `420-SN1-prof/exercices/code_solution/regles-correction.md` | Règles de correction communes aux enseignants (générales, par rencontre, par exercice), **relues avant chaque correction** et transmises à Qwen avec les notions vues jusqu'à la rencontre de l'exercice |
| `correcteur.env.exemple` | Configuration à copier en `correcteur.env` |

## Une seule fois (Google Cloud)

1. **Abonnement** : console Google Cloud → Pub/Sub → sujet `github-push` → *Create subscription*
   - ID : `github-push-correction`, type **Pull**
   - *Acknowledgement deadline* : 600 s; *Message retention* : 7 jours
   - *Retry policy* : *Retry after exponential backoff delay* (10 s à 600 s)
2. **Compte de service** : IAM → Service accounts → créer `correcteur-sn1`, puis :
   - sur l'abonnement `github-push-correction` : rôle **Pub/Sub Subscriber**;
   - sur le projet : rôle **Cloud Datastore User** (lecture/écriture Firestore);
   - sur les secrets `CORRECTEUR_GITHUB_TOKEN` et `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : rôle
     **Secret Manager Secret Accessor** (et sur aucun autre secret);
   - *Keys* → *Add key* → JSON. Copier la clé sur chaque serveur (jamais dans un dépôt).
3. **Jetons GitHub des serveurs**, rangés dans **Secret Manager** (projet `cem-sn1`), jamais sur les serveurs :
   - `CORRECTEUR_GITHUB_TOKEN` : fine-grained token, organisation des dépôts Classroom, tous les dépôts,
     **Contents : Read-only** (+ Metadata). Il lit le code des étudiants.
   - `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : fine-grained token, `departement-info-cem`, dépôt `420-SN1-prof` seulement,
     **Contents : Read-only**.
   - Remplacer un jeton (un seul endroit pour les 3 serveurs), depuis `420-SN1` :
     `firebase functions:secrets:set CORRECTEUR_GITHUB_TOKEN --project cem-sn1`, détruire l'ancienne version
     quand Firebase le propose, puis redémarrer le correcteur sur chaque serveur.

## Sur chaque serveur (Linux)

Prérequis : Python 3.10+, Docker (l'utilisateur du service doit pouvoir lancer `docker`), Qwen sur `http://127.0.0.1:8080/v1`.

```bash
sudo mkdir -p /opt/sn1-correcteur && sudo chown $USER /opt/sn1-correcteur
# copier : correcteur.py evaluation.py test_evaluation.py verifier.py remplir-solutions.py requirements.txt
#          tests-exercices/ correcteur.env.exemple
#          catalogue.json : régénéré au démarrage si le serveur a une copie du dépôt 420-SN1 et Node
#          (le plus simple : git clone du dépôt, puis git pull avant chaque redémarrage); sinon le copier
# ne jamais copier dans un dépôt : correcteur.env, cle-correcteur.json
cd /opt/sn1-correcteur
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp correcteur.env.exemple correcteur.env && nano correcteur.env      # chemin de la clé (aucun jeton ici)
chmod 600 correcteur.env cle-correcteur.json
docker pull python:3.12-slim
.venv/bin/python -m unittest test_evaluation   # facultatif (exécute en mode local)
.venv/bin/python correcteur.py --une-fois      # essai : traite les messages en attente puis s'arrête
```

Service permanent (`/etc/systemd/system/sn1-correcteur.service`) :

```ini
[Unit]
Description=Correcteur 420-SN1 (Pub/Sub -> tests -> Qwen -> Firestore)
After=network-online.target docker.service
Wants=network-online.target

[Service]
User=correcteur
WorkingDirectory=/opt/sn1-correcteur
ExecStart=/opt/sn1-correcteur/.venv/bin/python correcteur.py
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now sn1-correcteur
journalctl -u sn1-correcteur -f
```

## Mise à jour des exercices

1. Ajouter ou modifier `tests-exercices/{id}.json`. Les règles de correction se modifient directement dans
   `regles-correction.md` du dépôt `420-SN1-prof` : aucune copie ni redémarrage, elles sont relues à chaque correction.
2. Le catalogue est régénéré au redémarrage (`git pull` d'abord); à la main : `node serveur-correction/exporter-catalogue.cjs`.
3. Copier les fichiers sur les 3 serveurs, puis `sudo systemctl restart sn1-correcteur`.

## Règles de statut (sans IA, identiques pour tous)

| Statut | Règle |
|---|---|
| `erreur` | un cas plante (exception, syntaxe), dépasse le délai, ou aucun cas ne réussit |
| `a-ameliorer` | le programme s'exécute, mais certains cas échouent |
| `parfait` | tous les cas réussissent |

La ligne d'une exception (trace Python) est ajoutée à `lignes` pour tous (`source: "execution"`).
Les lignes de Qwen (`source: "iag"`) ne sont ajoutées qu'avec consentement. Les explications de Qwen restent dans
`brouillons/{id}` jusqu'à la validation par l'enseignant.

## Sécurité

- Le code des étudiants ne s'exécute **que** dans un conteneur jetable : pas de réseau, 256 Mo, ½ processeur,
  64 processus, système de fichiers en lecture seule, utilisateur sans privilège, délai imposé.
- `MODE_EXECUTION=local` exécute le code **sans isolation** : réservé au développement sur ton poste.
- Le statut ne dépend jamais de Qwen. Une réponse de Qwen inutilisable (2 essais) n'empêche pas d'écrire le statut.
