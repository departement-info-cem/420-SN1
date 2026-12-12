import json, sys, csv, re, collections, itertools
from pathlib import Path
sortie = Path(sys.argv[1])
D = json.loads((sortie / "_donnees.json").read_text(encoding="utf-8"))
L = D["lignes"]
for l in L:
    l["court"] = l["cle"]

def synt(l):
    """Éléments de syntaxe/paramètres/modes (pas des fonctions à proprement parler)."""
    return l["type"] in ("construction", "mode", "paramètre", "exception")

pandas = [l for l in L if l["domaine"] == "pandas"]
fich = [l for l in L if l["domaine"] == "fichiers"]
def tri(x):
    return sorted(x, key=lambda d: (-d["occ"], -d["fichiers"], d["cle"].lower()))
pandas, fich = tri(pandas), tri(fich)
tot_p = sum(l["occ"] for l in pandas); tot_f = sum(l["occ"] for l in fich)
assert tot_p + tot_f == sum(l["occ"] for l in L)
for l in L:
    assert sum(l["par_fichier"].values()) == l["occ"], l["cle"]

nom = lambda f: f.split("/")[-1]
def cat_txt(c):
    return ", ".join(f"{k} {v}" for k, v in sorted(c.items(), key=lambda kv: -kv[1]))
def court(s, n=70):
    s = s.replace("|", "\\|")
    return s if len(s) <= n else s[:n - 1] + "…"

nfich = D["fichiers_lus"]
exo_files = collections.Counter()
for l in L:
    for k, v in l["cats"].items():
        pass
occ_exo = sum(l["cats"].get("exercice", 0) for l in L)
occ_cours = sum(l["cats"].get("cours", 0) for l in L)
occ_res = sum(l["cats"].get("ressource", 0) for l in L)
occ_other = sum(l["occ"] for l in L) - occ_exo - occ_cours - occ_res

top5 = tri(L)[:5]
fonct_p = [l for l in pandas if not synt(l)]
fonct_f = [l for l in fich if not synt(l)]

out = []
w = out.append
w("# Rapport — Pandas et gestion de fichiers dans le cours 420-SN1 lui-même\n")
w(f"> Dossier analysé : le dépôt du site du cours (`420-SN1-V4`) — pages `web/docs/01-cours`, `02-tp`, `tp_archives_idees`, ")
w("> et les ressources `web/static/ressources` (2 scripts `.py`, 3 notebooks). Versions utilisées pour les signatures : **" + D["versions"] + "**.  ")
w("> Méthode : analyse syntaxique `ast` des blocs de code Python (extraits des .md/.mdx, cellules des .ipynb, fichiers .py).\n")
w("> ⚠️ **Constat préalable important.** Ce dépôt ne contient **pas de code d'exercices ni de solutions** : les énoncés (80 blocs « Exercice – … ») sont rédigés en prose et renvoient à des fichiers de départ (`r10_fichiers_json_ecriture.py`, etc.) qui ne sont **pas** dans le dépôt. "
  "Le code analysé est donc surtout celui des **démonstrations du cours** (catégorie « cours »). La colonne « énoncés d'exercice » ne compte que le code qui figure *dans* un énoncé. "
  "Les 3 notebooks et les 2 scripts .py sont des ressources de cours, non des exercices.\n")

w("## 1. Résumé\n")
w("**Fichiers analysés (par type)**\n")
w("| Type | Nombre |\n|---|---|")
for k, v in sorted(nfich.items()):
    w(f"| `{k}` | {v} |")
w(f"| **Total** | **{sum(nfich.values())}** |\n")
w(f"Blocs de code Python examinés : {sum(D['blocs_total'].values())} (cours {D['blocs_total'].get('cours',0)}, dans les énoncés d'exercice {D['blocs_total'].get('exercice',0)}, "
  f"ressources {D['blocs_total'].get('ressource',0)}, tp {D['blocs_total'].get('tp',0)}, archives {D['blocs_total'].get('archives',0)}). "
  f"{len(D['blocs_echec'])} blocs n'ont pas pu être analysés (syntaxe invalide, souvent volontaire : exemples d'erreurs, gabarits, sorties) et {len(D['partiels'])} l'ont été partiellement (préfixe valide) — voir « Limites ».\n")
w(f"**Fichiers non lisibles** : {len(D['non_lus'])} (aucun fichier texte n'a échoué à la lecture). "
  f"**Non analysés par nature** : {len(D['non_analyses'])} PDF/ZIP (voir « Limites »).\n")
w("| Domaine | Entrées distinctes | dont fonctions/méthodes/attributs | Occurrences |\n|---|---|---|---|")
w(f"| Pandas | {len(pandas)} | {len(fonct_p)} | **{tot_p}** |")
w(f"| Fichiers (hors Pandas) | {len(fich)} | {len(fonct_f)} | **{tot_f}** |")
w(f"| **Total** | {len(L)} | {len(fonct_p)+len(fonct_f)} | **{tot_p+tot_f}** |\n")
w("Les « entrées distinctes » incluent des éléments de syntaxe qui font partie du contenu enseigné (`with open(...) as`, modes d'ouverture, paramètres `encoding=`, `except FileNotFoundError`) ; la 3ᵉ colonne les exclut.\n")
w(f"Répartition des occurrences par provenance : **énoncés d'exercice {occ_exo}**, démonstrations du cours {occ_cours}, ressources (notebooks/scripts) {occ_res}, autres {occ_other}.\n")
w("**Les 5 fonctions les plus utilisées (tous domaines)** :\n")
for i, l in enumerate(top5, 1):
    w(f"{i}. `{l['cle']}` ({l['domaine']}) — {l['occ']} occurrences dans {l['fichiers']} fichier(s)")
w("")
w("**Vérification de somme** : somme du tableau Pandas = " + str(tot_p) + " ; somme du tableau Fichiers = " + str(tot_f) + " ; total = " + str(tot_p + tot_f) + " (égal à la somme de toutes les lignes, vérifié par le script).\n")


def tableau(lst, titre_sec):
    w("| Rang | Fonction / méthode | Type | Signature | Occurrences | Exercices (fichiers) |")
    w("|------|--------------------|------|-----------|-------------|-----------|")
    for i, l in enumerate(lst, 1):
        w(f"| {i} | `{l['cle'].replace('|','\\|')}` | {l['type']} | {'`'+court(l['sig'])+'`' if not l['sig'].startswith('signature non') else 'signature non vérifiée'} | {l['occ']}{' (⚠ '+str(l['douteux'])+')' if l['douteux'] else ''} | {l['fichiers']} |")
    w("")
    for i, l in enumerate(lst, 1):
        w(f"#### {i}. `{l['cle']}` — {l['occ']} occurrence{'s' if l['occ']>1 else ''} dans {l['fichiers']} fichier{'s' if l['fichiers']>1 else ''}")
        w(f"- **Signature** : " + (f"`{l['sig']}`" if not l['sig'].startswith('signature non') else "signature non vérifiée" + (" (élément de syntaxe, pas une fonction)" if synt(l) else "")))
        ex = l["ex"]
        w("- **Exemple** :")
        w("  ```python")
        for ln in ex["code"].splitlines():
            w("  " + ln)
        w("  ```")
        loc = f"{ex['fichier']}:{ex['ligne']}" + (" (ligne dans la cellule)" if ex['fichier'].endswith('.ipynb') else "")
        w(f"- **Source de l'exemple** : `{loc}` (catégorie : {ex['cat']}; extrait tel quel, non ré-exécuté)")
        w("- **Répartition** : " + cat_txt(l["cats"]) + (f" ; dont {l['douteux']} « ⚠ à vérifier » (type de l'objet incertain)" if l["douteux"] else "") +
          " — énoncé/solution : sans objet (aucune solution en code dans le dépôt)")
        w("- **Où elle apparaît** : " + " ; ".join(f"`{nom(f)}` ({n})" for f, n in sorted(l["par_fichier"].items(), key=lambda kv: (-kv[1], kv[0]))))
        w("")

w("## 2. Pandas — tableau trié par occurrences décroissantes\n")
tableau(pandas, "pandas")
w("## 3. Fichiers (hors Pandas) — tableau trié par occurrences décroissantes\n")
tableau(fich, "fichiers")

# ------------------------------------------------------------ 4. données
w("## 4. Fichiers de données rencontrés\n")
w("**Présents dans le dépôt (`web/static/ressources`)**\n")
w("| Fichier | Format | Utilisé dans (code ou texte des pages) |\n|---|---|---|")
usage = {"Turing.csv": "—  (aucune référence trouvée dans le code analysé)", "mpg_dataset.csv": "01-cours/12-rencontre12.mdx", "tips_dataset.csv": "01-cours/11-rencontre11.mdx",
         "temperatures.txt": "—  (aucune référence trouvée dans le code analysé)", "accelerations.npy": "01-cours/10-rencontre10.mdx (`np.load`)"}
fmt = {"csv": "CSV", "txt": "texte brut", "npy": "NumPy binaire (.npy)"}
for f, u in usage.items():
    w(f"| `{f}` | {fmt[f.split('.')[-1]]} | {u} |")
w("")
w("**Créés/lus par le code de démonstration (n'existent pas dans le dépôt, fichiers hypothétiques)**\n")
w("| Nom | Format | Utilisé dans |\n|---|---|---|")
for k, v in sorted(D["data_refs"].items()):
    if k.startswith("(bloc"):
        continue
    ext = k.rsplit(".", 1)[-1]
    if k in ("tips_dataset.csv", "mpg_dataset.csv"):
        continue
    w(f"| `{k}` | {ext.upper()} | {', '.join('`'+nom(x)+'`' for x in v)} |")
w("")
w("Les fichiers `Turing.csv` et `temperatures.txt` ne sont référencés dans aucun code analysé (ils pourraient l'être dans des énoncés en prose ou dans des fichiers de départ hors dépôt). Les 3 notebooks (`.ipynb`) sont aussi distribués en `.zip`.\n")

# ------------------------------------------------------------ 5. analyse
w("## 5. Analyse pour aider à réduire le contenu (observations factuelles)\n")
# fichiers par pages
pages_p = collections.defaultdict(set); pages_f = collections.defaultdict(set)
for l in L:
    for f in l["par_fichier"]:
        (pages_p if l["domaine"] == "pandas" else pages_f)[f].add(l["cle"])
np_, nf_ = len(pages_p), len(pages_f)
w("### Noyau (utilisé dans une grande proportion des fichiers concernés)\n")
w(f"- Pandas apparaît dans **{np_} fichiers** seulement ({', '.join('`'+nom(f)+'`' for f in sorted(pages_p))}). "
  f"Fichiers (hors Pandas) : **{nf_} fichiers** ({', '.join('`'+nom(f)+'`' for f in sorted(pages_f))}).")
def part(l, n): return l["fichiers"] / n
noy_p = [l for l in pandas if part(l, np_) >= 0.5 and not synt(l)]
noy_f = [l for l in fich if part(l, nf_) >= 0.5]
w("- Pandas, présent dans ≥ 50 % de ces fichiers : " + (", ".join(f"`{l['cle']}` ({l['fichiers']}/{np_})" for l in noy_p) or "aucun") + ".")
w("- Fichiers, présent dans ≥ 50 % de ces fichiers : " + (", ".join(f"`{l['cle']}` ({l['fichiers']}/{nf_})" for l in noy_f) or "aucun") + ".")
w("- À l'échelle des 80 énoncés d'exercice, ce sont très peu de lignes de code : voir « Exercices les plus lourds » ci-dessous.\n")
w("### Longue traîne (1 ou 2 occurrences)\n")
lt_p = [l for l in pandas if l["occ"] <= 2 and not synt(l)]
lt_f = [l for l in fich if l["occ"] <= 2]
w(f"**Pandas : {len(lt_p)} éléments sur {len(fonct_p)}** (≈ {round(100*len(lt_p)/len(fonct_p))} %).\n")
w("| Élément | Occ. | Où |\n|---|---|---|")
for l in lt_p:
    w(f"| `{l['cle']}` | {l['occ']} | " + ", ".join(f"`{nom(f)}`" for f in l["par_fichier"]) + " |")
w("")
w(f"**Fichiers : {len(lt_f)} éléments sur {len(fich)}**.\n")
w("| Élément | Type | Occ. | Où |\n|---|---|---|---|")
for l in lt_f:
    w(f"| `{l['cle']}` | {l['type']} | {l['occ']} | " + ", ".join(f"`{nom(f)}`" for f in l["par_fichier"]) + " |")
w("")

# exercices lourds
w("### Exercices (énoncés) et pages les plus « lourds »\n")
ex_list = D["exercices"]
code_ex = collections.defaultdict(set)
for l in L:
    for f_, n in l["par_fichier"].items():
        pass
vocab = set()
for l in L:
    c = l["cle"]
    m = re.match(r"^(?:pd\.|np\.|plt\.|\.)?([A-Za-z_][\w]*)", c.replace("fichier.", "").replace("os.path.", ""))
    if m and l["domaine"] in ("pandas", "fichiers") and not synt(l):
        vocab.add(m.group(1))
vocab |= {"open", "read_csv", "to_csv", "json.load", "json.dump", "np.load"}
men = D["mentions_ex"]
poids = []
for k, toks in men.items():
    f, t = k.split("||")
    rel = [x for x in toks if x.split(".")[-1] in vocab and x.split(".")[-1] not in ("sum", "max", "min", "map", "items", "count", "round", "info", "head")] if True else []
    rel = [x for x in toks if x.split(".")[-1] in vocab]
    if rel:
        poids.append((len(rel), nom(f), t, rel))
poids.sort(key=lambda x: (-x[0], x[2]))
w("Dans les **énoncés d'exercice**, le code Pandas/fichiers *écrit* est quasi absent ; on peut seulement relever les fonctions **nommées en code en ligne** dans la prose (ces mentions ne sont pas des appels, elles sont comptées à part et ne figurent pas dans les tableaux) :\n")
if poids:
    w("| Énoncé | Page | Mentions (code en ligne) | Nb |\n|---|---|---|---|")
    for n, f, t, rel in poids[:15]:
        w(f"| {t} | `{f}` | {', '.join('`'+r+'()`' for r in rel)} | {n} |")
    w("")
code_in_ex = [(l["cle"], l["ex"]) for l in L if l["cats"].get("exercice")]
w("Code Pandas/fichiers réellement écrit dans un énoncé : " + (", ".join(f"`{c}` ({e['fichier'].split('/')[-1]}:{e['ligne']})" for c, e in code_in_ex) or "aucun") + ".\n")
w("**Pages de cours qui mobilisent le plus d'éléments distincts** (code de démonstration) :\n")
w("| Page | Éléments Pandas distincts | Éléments fichiers distincts | Total |\n|---|---|---|---|")
allp = set(pages_p) | set(pages_f)
rows = sorted(((len(pages_p.get(f, ())), len(pages_f.get(f, ())), f) for f in allp), key=lambda r: -(r[0] + r[1]))
for a, b, f in rows:
    w(f"| `{nom(f)}` | {a} | {b} | {a+b} |")
w("")
# énoncés dont le texte (prose) traite de fichiers / Pandas
RACINE = Path(sys.argv[2])
KW = {"fichiers": r"fichier|\bopen\b|\.json|\bjson\b|\bcsv\b|\.txt|\.npy|lire|lecture|écriture|ecriture|encodage|encoding",
      "pandas": r"pandas|dataframe|\bdf\b|groupby|read_csv|colonne"}
res = []
for e in D["exercices"]:
    lignes = (RACINE / e["fichier"]).read_text(encoding="utf-8").splitlines()
    m = re.match(r"^\s*(:{3,})", lignes[e["ligne"] - 1])
    n = len(m.group(1)) if m else 4
    fin = e["ligne"]
    while fin < len(lignes) and not re.match(rf"^\s*:{{{n}}}\s*$", lignes[fin]):
        fin += 1
    txt = "\n".join(lignes[e["ligne"]:fin]).lower()
    c = {k: len(re.findall(v, txt)) for k, v in KW.items()}
    if c["fichiers"] or c["pandas"]:
        res.append((e["fichier"], e["titre"], c))
w("### Énoncés dont le **texte** (prose) évoque des fichiers ou Pandas\n")
w("Relevé par mots-clés (fichier, json, csv, open, lecture/écriture… / pandas, DataFrame, groupby, colonne…) dans le texte des 79 énoncés. C'est un indice, pas un comptage de fonctions : les mots courants (« lire », « colonne ») donnent des faux positifs.\n")
w("| Page | Énoncé | Mots-clés « fichiers » | Mots-clés « pandas » |\n|---|---|---|---|")
res.sort(key=lambda r: (-(r[2]["fichiers"] + r[2]["pandas"]), r[0]))
for f, t, c in res:
    if c["fichiers"] + c["pandas"] >= 3:
        w(f"| `{nom(f)}` | {t} | {c['fichiers']} | {c['pandas']} |")
w(f"\n({sum(1 for r in res if r[2]['fichiers']+r[2]['pandas']>=3)} énoncés sur {len(D['exercices'])} avec au moins 3 mots-clés ; seuil choisi pour écarter le bruit.)\n")
# regroupements
w("### Regroupements (toujours utilisés ensemble)\n")
blocs = D["blocs_par_cle"]
cles = [l["cle"] for l in L if len(blocs.get(l["cle"], [])) >= 2 and not l["cle"].startswith(("open — mode", "Sélection"))]
paires = []
for a, b in itertools.combinations(cles, 2):
    A = {tuple(x) for x in blocs[a]}; B = {tuple(x) for x in blocs[b]}
    if A == B and len(A) >= 2:
        paires.append((a, b, len(A)))
groupes = collections.defaultdict(set)
for a, b, n in paires:
    groupes[frozenset([a, b])] = n
# regrouper en composantes
comp = []
for a, b, n in paires:
    for c in comp:
        if a in c[0] or b in c[0]:
            c[0].update([a, b]); break
    else:
        comp.append([{a, b}, n])
if comp:
    for c, n in comp:
        w(f"- {', '.join('`'+x+'`' for x in sorted(c))} — présents dans exactement les mêmes {n} blocs de code.")
else:
    w("- Aucun groupe strictement identique sur ≥ 2 blocs.")
# couples fréquents (>=80%)
w("")
w("Associations fréquentes (au moins 3 blocs en commun, la 2ᵉ fonction est présente dans ≥ 80 % des blocs de la 1ʳᵉ) :\n")
fr = []
for a in cles:
    A = {tuple(x) for x in blocs[a]}
    for b in cles:
        if a == b: continue
        B = {tuple(x) for x in blocs[b]}
        if len(A & B) >= 3 and len(A & B) / len(A) >= 0.8 and len(B) > len(A) * 0 :
            fr.append((a, b, len(A & B), len(A)))
for a, b, n, t in sorted(fr, key=lambda x: (-x[2], x[0]))[:12]:
    w(f"- `{a}` → `{b}` ({n}/{t} blocs)")
w("\n*Constats présentés comme observations ; aucune décision de retrait n'est prise ici.*\n")

# ------------------------------------------------------------ 6. limites
w("## 6. Limites et incertitudes\n")
w("1. **Aucune solution ni code d'exercice dans le dépôt** : les énoncés renvoient à des fichiers `.py` de départ (ex. `r10_fichiers_json_ecriture.py`) absents du dépôt (probablement distribués via Classroom — non vérifié). Les comptes reflètent donc **ce que le cours enseigne/démontre**, non ce que les étudiant·es *écrivent* dans les exercices. Il faudrait lancer le prompt sur ces dépôts de départ/solutionnaires pour répondre à la question initiale.")
w(f"2. **Fichiers non analysés** (PDF/ZIP, {len(D['non_analyses'])}) : le prompt demande de lire les `.pdf`; aucun lecteur PDF n'a été utilisé ici. Il s'agit de solutionnaires de traces (R01–R05), du calendrier et des plans de cours : contenu probablement sans Pandas ni fichiers, **non vérifié**. Les `.zip` de notebooks sont des doublons des `.ipynb`.")
w("3. **Autres dossiers volontairement exclus** : `web/docs/04-aidememoire` et `_components/AideMemoire*` (aide-mémoire de référence, qui contiennent beaucoup de Pandas/fichiers mais ne sont pas des exercices), `03-recettes` (procédures PyCharm/Git), et le code TypeScript du site. Si on les inclut, les chiffres Pandas augmentent fortement.")
w(f"4. **Blocs non analysables** ({len(D['blocs_echec'])}) : syntaxe invalide, majoritairement intentionnelle (exemples d'erreurs `SyntaxError`/`IndentationError`, gabarits à trous, sorties collées). Aucun ne semble contenir de Pandas ou de fichiers, mais ils n'ont pas pu être vérifiés par `ast`. Détail :")
for f, ln, msg, cat in D["blocs_echec"]:
    w(f"   - `{nom(f)}:{ln}` — {msg}")
w(f"5. **Blocs analysés partiellement** ({len(D['partiels'])}) : code valide suivi de lignes de sortie (par ex. emojis de `print`) ; seul le préfixe valide est compté.")
w("6. **Type incertain ⚠** : les occurrences marquées « ⚠ » (crochets sur un nom qui ressemble à un DataFrame mais jamais assigné dans le bloc) sont comptées mais à vérifier — voir les fiches. Les méthodes à nom ambigu (`sum`, `mean`, `max`, `min`… également valables pour NumPy/listes) ne sont comptées comme Pandas que si l'objet provient d'un `pd.*`/DataFrame connu dans le même fichier de cours ; si le DataFrame est défini dans une page différente, l'appel est omis plutôt que deviné. Les chaînes de méthodes sont résolues par heuristique (ex. `.groupby(...).mean()` est classé « DataFrame.mean » pour la signature, alors que l'objet réel est un GroupBy).")
if D["code_dyn"]:
    w("7. **Code dynamique** (`getattr`, `eval`, `exec`) : " + ", ".join(f"`{nom(f)}:{l}` ({n})" for f, l, n in D["code_dyn"]) + ".")
else:
    w("7. **Code dynamique** (`getattr`, `eval`, `exec`) : aucun détecté.")
w("8. **Images / captures** : le dépôt contient 157 PNG (captures, schémas) dont le contenu n'a pas été lu ; un usage de Pandas/fichiers visible uniquement dans une image n'est pas compté.")
w("9. **Prose** : les mentions de fonctions en texte courant (hors blocs de code) ne sont pas comptées, sauf le relevé séparé des mentions en code en ligne dans les énoncés (section 5).")
w("10. **Exemples** : cités tels quels depuis les fichiers (fichier:ligne), non ré-exécutés ; plusieurs dépendent de fichiers de données absents. Dans les notebooks, la ligne est relative à la cellule. Signatures : issues de `inspect.signature` sur les versions indiquées ; pour les attributs/indexeurs, « propriété (pas de signature) ».")
w("11. **Définition « Exercices »** : par fichiers distincts (comme demandé), et non par énoncé. Un fichier de rencontre contient de nombreux exercices.")
w("")
(sortie / "rapport_420SN1_pandas_fichiers.md").write_text("\n".join(out), encoding="utf-8")

with open(sortie / "rapport_420SN1_pandas_fichiers.csv", "w", encoding="utf-8-sig", newline="") as fh:
    cw = csv.writer(fh, delimiter=";")
    cw.writerow(["domaine", "fonction", "type", "signature", "occurrences", "exercices", "occ_enonces_exercice", "occ_cours", "occ_ressources", "dont_a_verifier"])
    for l in sorted(L, key=lambda d: (-d["occ"], -d["fichiers"], d["cle"].lower())):
        cw.writerow([l["domaine"], l["cle"], l["type"], l["sig"], l["occ"], l["fichiers"], l["cats"].get("exercice", 0), l["cats"].get("cours", 0), l["cats"].get("ressource", 0) + l["cats"].get("tp", 0) + l["cats"].get("archives", 0), l["douteux"]])
print("ok", tot_p, tot_f, len(out))
