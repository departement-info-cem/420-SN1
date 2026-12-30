#!/usr/bin/env bash
# MODÈLE à adapter : démarre l'IA, puis le correcteur. Copier hors du dépôt, puis indiquer le chemin dans correcteur.env
# (SCRIPT_ACTIVER). Exemple complet : ../dgx/activer.sh
#
# Contrat avec l'agent :
#   - renvoyer 0 dès que tout est LANCÉ (le correcteur attend lui-même que l'IA réponde, 3 minutes au plus);
#   - ne rien faire pour un programme qui roule déjà;
#   - les programmes doivent continuer de rouler après la fin du script (tmux, systemd…);
#   - en cas d'échec : une phrase claire sur la sortie d'erreur (elle apparaît sur le site), puis exit 1.
set -u
CODE="$HOME/420-SN1/serveur-correction"

# 1. L'IA
if ! curl -s -o /dev/null --max-time 5 http://127.0.0.1:8080/v1/models; then
  echo "À ADAPTER : commande qui démarre l'IA dans activer.sh." >&2; exit 1
fi

# 2. Le correcteur
tmux has-session -t "=correcteur" 2>/dev/null && exit 0
tmux new-session -d -s correcteur "cd '$CODE' && exec .venv/bin/python correcteur.py >> correcteur.log 2>&1" \
  || { echo "Le correcteur n'a pas pu être lancé." >&2; exit 1; }
