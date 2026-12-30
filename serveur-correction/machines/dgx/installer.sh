#!/usr/bin/env bash
# DGX, une seule fois : prépare l'agent. Ne démarre rien et ne remplace aucun fichier existant.
#   bash ~/sn1/420-SN1/serveur-correction/machines/dgx/installer.sh
set -eu
SN1="${SN1:-$HOME/sn1}"
CODE="$SN1/420-SN1/serveur-correction"
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

[ -f "$CODE/correcteur.env" ] || { echo "Introuvable : $CODE/correcteur.env" >&2; exit 1; }
for f in activer.sh desactiver.sh; do
  if [ -e "$SN1/$f" ]; then echo "Déjà là, gardé : $SN1/$f"; else cp "$ICI/$f" "$SN1/$f"; echo "Copié : $SN1/$f"; fi
done
# Le fichier peut finir sans saut de ligne.
[ -z "$(tail -c 1 "$CODE/correcteur.env")" ] || echo >> "$CODE/correcteur.env"
ajouter() {
  if grep -q "^$1=" "$CODE/correcteur.env"; then echo "Déjà réglé : $1"; else echo "$1=$2" >> "$CODE/correcteur.env"; echo "Ajouté : $1=$2"; fi
}
ajouter SCRIPT_ACTIVER "$SN1/activer.sh"
ajouter SCRIPT_DESACTIVER "$SN1/desactiver.sh"
"$CODE/.venv/bin/pip" install -q -r "$CODE/requirements.txt"
echo "Prêt. Démarrer l'agent :"
echo "  tmux new-session -d -s agent 'bash $CODE/lancer-agent.sh'"
