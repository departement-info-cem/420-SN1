# Génère un nouveau secret pour le webhook de l'application GitHub « SN1 autocorrecteur », l'enregistre dans Firebase (GITHUB_WEBHOOK_SECRET),
# redéploie relaisGithub et copie le secret dans le presse-papiers (jamais affiché).
# À lancer depuis le dossier 420-SN1 :  & .\outils\nouveau-secret-webhook.ps1
# Ensuite : coller le presse-papiers dans le champ « Secret » du webhook de l'application
# (https://github.com/settings/apps/sn1-autocorrecteur).
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

$octets = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($octets)
$secret = -join ($octets | ForEach-Object { $_.ToString('x2') })

# Fichier temporaire sans saut de ligne (sinon la signature ne correspond jamais), effacé aussitôt.
$fichier = New-TemporaryFile
try {
    [IO.File]::WriteAllText($fichier, $secret)
    firebase functions:secrets:set GITHUB_WEBHOOK_SECRET --data-file $fichier --project cem-sn1 --force
    if ($LASTEXITCODE -ne 0) { throw "firebase functions:secrets:set a échoué" }
} finally {
    Remove-Item $fichier -ErrorAction SilentlyContinue
}

firebase deploy --only functions:relaisGithub --project cem-sn1
if ($LASTEXITCODE -ne 0) { throw "Le déploiement de relaisGithub a échoué" }

Set-Clipboard $secret
Remove-Variable secret, octets
Write-Host ""
Write-Host "Secret enregistré, relaisGithub redéployé, secret copié dans le presse-papiers." -ForegroundColor Green
Write-Host "Colle-le (Ctrl+V) dans le champ Secret : https://github.com/settings/apps/sn1-autocorrecteur"
