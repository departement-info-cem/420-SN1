# Serveurs de correction

Écran 28 (Administration → « Serveurs de correction ») et 28a (avis dans l'accueil). Administrateurs seulement.

| Fichier | Rôle |
|---|---|
| `Serveurs.tsx` | La page : une carte par machine, une ligne par instance |
| `AvisServeurs.tsx` | « Aucun serveur de correction en ligne », dans « Ça attend après toi » |
| `useServeurs.ts` | Écoute en temps réel et demande de vérification |
| `services.ts` | Accès Firestore |
| `etat.ts` | Calculs sans React ni Firebase, testés par `npm run test:espace` |

Chaque instance écrit elle-même son état : `serveur-correction/presence.py`.

- **Vérification** : la page écrit `serveursDemande/verification`; chaque instance répond en réécrivant son document. À
  l'ouverture, une demande de moins d'une minute est réutilisée. Sans réponse après 15 secondes : « Ne répond pas ».
- **Sans demande** : un signe de vie toutes les 30 minutes. L'accueil avertit après 65 minutes de silence (`SILENCE`).
- **Version** : empreinte du code chargé par l'instance. Elle change à chaque modification de `correcteur.py`,
  `evaluation.py` ou `presence.py`; une instance non redémarrée garde l'ancienne.
