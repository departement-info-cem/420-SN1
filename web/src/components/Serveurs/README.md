# Serveurs de correction

Écran 28 (Administration → « Serveurs de correction ») et 28a (avis dans l'accueil). Administrateurs seulement.

| Fichier | Rôle |
|---|---|
| `Serveurs.tsx` | La page : une carte par machine; activer, désactiver, mettre à jour |
| `AvisServeurs.tsx` | « Aucun serveur de correction en ligne » (ou « activé »), dans « Ça attend après toi » |
| `useServeurs.ts` | Écoute en temps réel, renouvellement du direct et consignes |
| `services.ts` | Accès Firestore |
| `etat.ts` | Calculs sans React ni Firebase, testés par `npm run test:espace` |

L'agent de chaque machine (`serveur-correction/agent.py`) envoie son état à la fonction `serveurCorrection`, qui l'écrit dans
`serveursCorrection/{machine}`. Il n'a pas accès à la base.

- **Consignes** : la page écrit l'état VOULU dans `serveursConsigne`; une fonction réveille l'agent, qui l'applique et publie l'état réel.
- **En direct** : la page visible renouvelle `serveursDemande/verification` toutes les 45 secondes (`RENOUVELLEMENT`); les
  serveurs publient chaque changement pendant 90 secondes (`DIRECT`). Sans réponse après 25 secondes : « Ne répond pas ».
- **Pause** : après 10 minutes sans souris ni clavier (`PAUSE`), la page ne renouvelle plus rien; le premier geste la relance.
- **Page fermée** : un signe de vie toutes les 30 minutes. L'accueil avertit après 65 minutes de silence (`SILENCE`).
- **Version** : commit du code chargé, et sa date.
