#!/usr/bin/env bash
# MODÈLE à adapter : arrête le correcteur, puis l'IA. Copier hors du dépôt, puis indiquer le chemin dans correcteur.env
# (SCRIPT_DESACTIVER). Exemple complet : ../dgx/desactiver.sh
#
# Contrat avec l'agent :
#   - ne renvoyer 0 qu'une fois les programmes ARRÊTÉS et la mémoire libérée (8 minutes au plus);
#   - renvoyer 0 si rien ne roulait;
#   - arrêter le correcteur avec Ctrl+C ou SIGTERM : il finit sa correction en cours (6 minutes au plus);
#   - en cas d'échec : une phrase claire sur la sortie d'erreur (elle apparaît sur le site), puis exit 1.
set -u

# 1. Le correcteur
if tmux has-session -t "=correcteur" 2>/dev/null; then
  tmux send-keys -t "=correcteur:" C-c
  for _ in $(seq 390); do tmux has-session -t "=correcteur" 2>/dev/null || break; sleep 1; done
  tmux kill-session -t "=correcteur" 2>/dev/null
fi

# 2. L'IA
echo "À ADAPTER : commande qui arrête l'IA dans desactiver.sh." >&2; exit 1
