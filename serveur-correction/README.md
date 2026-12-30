# Serveur de correction (Pub/Sub → exécution → Qwen → Firestore)

Programme Python qui tourne sur chacun des 3 serveurs. Il écoute l'abonnement Pub/Sub `github-push-correction`
(alimenté par la fonction `relaisGithub`, voir `../functions/relais-github.js`), puis pour chaque exercice modifié :

1. récupère le code sur GitHub au commit exact du push;
2. avec consentement seulement, exécute une fois le programme dans un conteneur Docker isolé → `execution`
   (s'exécute, plante, délai, attend une saisie), transmis à Qwen comme preuve;
3. si `consentements/{uid}.retroactionIag == true` : demande à Qwen (IA locale) le **statut** (`parfait`,
   `a-ameliorer`, `erreur`), les lignes à revoir, les verdicts des notions et une remarque. Règle mécanique : un
   programme qui plante ou dépasse le délai est toujours `erreur`. Sans consentement, **rien n'est exécuté ni envoyé à
   Qwen**, et le code n'est pas conservé : l'exercice est seulement « Remis », sans vérification;
4. écrit `progression/{uid}/exercices/{id}` (statut, `execution`, `retroactionLe`, `majLe`, `lignes`, …) et, avec Qwen,
   `progression/{uid}/brouillons/{id}` (texte en attente de validation par l'enseignant);
5. met à jour l'index du suivi des enseignants `suiviGroupes/{groupe}` (`etudiants.{uid}` : date et dépôt GitHub). Le
   site lit ce seul petit document pour savoir qui a changé, puis ne télécharge que les exercices modifiés
   (`majLe` > dernière date vue) : sans changement, rien n'est retéléchargé. Tout autre programme qui modifie un
   exercice (ex. la validation d'une rétroaction) doit aussi mettre à jour `majLe` et cet index.

Pour les statuts `parfait` et `a-ameliorer` seulement, la **solution possible** est copiée dans `solutionPossible`
depuis le dépôt privé `departement-info-cem/420-SN1-prof` (`exercices/code_solution`, fichier du même nom que celui de
l'étudiant, quel que soit le dossier de rencontre). Pour `erreur`, elle est retirée : l'étudiant ne la voit pas.
Les fichiers vides ou identiques au gabarit Classroom (non commencés) sont ignorés.

Les 3 serveurs partagent **le même abonnement** : chaque message est traité par un seul serveur. Si un serveur tombe
pendant un traitement, Pub/Sub relivre le message à un autre. Un commit déjà corrigé ou plus ancien est ignoré.

| Fichier | Rôle |
|---|---|
| `correcteur.py` | Programme principal (Pub/Sub, GitHub, Qwen, Firestore) |
| `github_app.py` | Accès aux dépôts des étudiants par l'application GitHub (un jeton d'une heure par organisation) |
| `test_github_app.py` | Tests de `github_app.py` : `python -m unittest test_github_app` |
| `evaluation.py` | Exécution, message à Qwen, validation et encadrement de son statut (sans dépendance) |
| `presence.py` | Signes de vie de l'instance, pour la page **Administration → Serveurs de correction** du site |
| `test_presence.py` | Tests de `presence.py` : `python -m unittest test_presence` |
| `test_evaluation.py` | Tests de `evaluation.py` : `python -m unittest test_evaluation` |
| `catalogue.json` | Exercices et sujets des rencontres, **généré** (pas dans le dépôt). **Régénéré à chaque démarrage du correcteur** à partir des pages du cours (`CATALOGUE_AUTO=oui`, Node requis, correcteur placé dans une copie du dépôt `420-SN1`); sinon le fichier existant sert. À la main : `node serveur-correction/exporter-catalogue.cjs` depuis `420-SN1` |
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
   - sur les secrets `GITHUB_APP_CLE` et `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : rôle
     **Secret Manager Secret Accessor** (et sur aucun autre secret);
   - *Keys* → *Add key* → JSON. Copier la clé sur chaque serveur (jamais dans un dépôt).
3. **Accès à GitHub**, rangés dans **Secret Manager** (projet `cem-sn1`), jamais sur les serveurs :
   - `GITHUB_APP_CLE` : clé privée de l'application GitHub [SN1 autocorrecteur](https://github.com/apps/sn1-autocorrecteur)
     (fichier `.pem` tel quel). Chaque enseignant installe l'application dans son organisation (*All repositories*,
     Contents et Metadata en lecture seule) et le correcteur obtient un jeton d'une heure par organisation
     (`github_app.py`). Partagée avec le relais (`../functions/github-app.js`). Enregistrer la clé :
     `firebase functions:secrets:set GITHUB_APP_CLE --data-file CHEMIN.pem --project cem-sn1`, puis supprimer le fichier.
     Une nouvelle organisation s'ajoute dans `../functions/organisations.js`; rien à changer au correcteur.
   - `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : fine-grained token, `departement-info-cem`, dépôt `420-SN1-prof` seulement,
     **Contents : Read-only**.
   - Remplacer un jeton (un seul endroit pour les 3 serveurs), depuis `420-SN1` :
     `firebase functions:secrets:set CORRECTEUR_GITHUB_TOKEN_SOLUTIONS --project cem-sn1`, détruire l'ancienne version
     quand Firebase le propose, puis redémarrer le correcteur sur chaque serveur.

## Sur chaque serveur (Linux)

Prérequis : Python 3.10+, Docker (l'utilisateur du service doit pouvoir lancer `docker`), Qwen sur `http://127.0.0.1:8080/v1`.

```bash
sudo mkdir -p /opt/sn1-correcteur && sudo chown $USER /opt/sn1-correcteur
# copier : correcteur.py evaluation.py github_app.py presence.py test_evaluation.py verifier.py remplir-solutions.py requirements.txt
#          exporter-catalogue.cjs correcteur.env.exemple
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
Description=Correcteur 420-SN1 (Pub/Sub -> exécution -> Qwen -> Firestore)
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

## Voir les serveurs en ligne

Site → Administration → **Serveurs de correction** : une ligne par instance (état, IA, corrections, version du code).

- **Écritures** : au démarrage, à l'arrêt, à chaque vérification demandée depuis la page, sinon toutes les 30 minutes
  (48 par jour et par instance). Rien au début ni à la fin d'une correction.
- **Plusieurs instances sur une machine** : lancer simplement `correcteur.py` plusieurs fois. Chacune prend le premier
  numéro libre (fichiers `sn1-correcteur-….verrou` du dossier temporaire). Elles partagent la même IA locale.
- **Deux machines du même nom** (ou Windows et WSL) : donner un `NOM_SERVEUR` à chacune dans `correcteur.env`.
- **Données** : `serveursCorrection/{machine}__{numéro}`, sans nom d'étudiant ni de dépôt. Le compte de service a déjà
  le droit d'y écrire (Cloud Datastore User).

## Mise à jour des exercices

1. Ajouter l'exercice à la page du cours : le catalogue est régénéré au redémarrage du correcteur (`git pull` d'abord,
   puis `sudo systemctl restart sn1-correcteur` sur chaque serveur). Aucun fichier de tests à écrire.
2. Au besoin, ajouter des règles pour l'exercice dans `regles-correction.md` du dépôt `420-SN1-prof`, et sa solution
   dans `code_solution` : aucune copie ni redémarrage, ils sont relus par le correcteur.

## Ce que voit l'étudiant

| Affichage | Quand |
|---|---|
| **Non commencé** | aucun push du fichier, ou fichier identique au gabarit |
| **Remis** · sans vérification | sans consentement (rien n'est exécuté ni analysé), ou réponse de Qwen inutilisable |
| **En correction** | avec consentement, Qwen momentanément injoignable : le statut arrivera à la relivraison |
| **Parfait / À améliorer / En erreur** | avec consentement : statut de Qwen, encadré (un programme qui plante est `erreur`) |

Avec consentement, la ligne d'une exception (trace Python) est ajoutée à `lignes` (`source: "execution"`).
Les lignes de Qwen (`source: "iag"`) ne sont ajoutées qu'avec consentement. Les explications de Qwen restent dans
`brouillons/{id}` jusqu'à la validation par l'enseignant.

## Sécurité

- Le code des étudiants ne s'exécute **que** dans un conteneur jetable : pas de réseau, 256 Mo, ½ processeur,
  64 processus, système de fichiers en lecture seule, utilisateur sans privilège, délai imposé.
- `MODE_EXECUTION=local` exécute le code **sans isolation** : réservé au développement sur ton poste.
- Qwen tourne localement (serveurs du Cégep, ou des enseignants en cas de panne) : aucun code ne sort vers une
  entreprise d'IA. Une réponse inutilisable (2 essais) donne « Remis » plutôt qu'un statut douteux.
