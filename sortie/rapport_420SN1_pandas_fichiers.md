# Rapport — Pandas et gestion de fichiers dans le cours 420-SN1 lui-même

> Dossier analysé : le dépôt du site du cours (`420-SN1-V4`) — pages `web/docs/01-cours`, `02-tp`, `tp_archives_idees`, 
> et les ressources `web/static/ressources` (2 scripts `.py`, 3 notebooks). Versions utilisées pour les signatures : **Python 3.13.4, pandas 2.3.1, numpy 2.3.2**.  
> Méthode : analyse syntaxique `ast` des blocs de code Python (extraits des .md/.mdx, cellules des .ipynb, fichiers .py).

> ⚠️ **Constat préalable important.** Ce dépôt ne contient **pas de code d'exercices ni de solutions** : les énoncés (80 blocs « Exercice – … ») sont rédigés en prose et renvoient à des fichiers de départ (`r10_fichiers_json_ecriture.py`, etc.) qui ne sont **pas** dans le dépôt. Le code analysé est donc surtout celui des **démonstrations du cours** (catégorie « cours »). La colonne « énoncés d'exercice » ne compte que le code qui figure *dans* un énoncé. Les 3 notebooks et les 2 scripts .py sont des ressources de cours, non des exercices.

## 1. Résumé

**Fichiers analysés (par type)**

| Type | Nombre |
|---|---|
| `.ipynb` | 3 |
| `.md` | 5 |
| `.mdx` | 19 |
| `.py` | 2 |
| **Total** | **29** |

Blocs de code Python examinés : 680 (cours 589, dans les énoncés d'exercice 80, ressources 7, tp 1, archives 3). 22 blocs n'ont pas pu être analysés (syntaxe invalide, souvent volontaire : exemples d'erreurs, gabarits, sorties) et 10 l'ont été partiellement (préfixe valide) — voir « Limites ».

**Fichiers non lisibles** : 0 (aucun fichier texte n'a échoué à la lecture). **Non analysés par nature** : 27 PDF/ZIP (voir « Limites »).

| Domaine | Entrées distinctes | dont fonctions/méthodes/attributs | Occurrences |
|---|---|---|---|
| Pandas | 46 | 46 | **260** |
| Fichiers (hors Pandas) | 24 | 17 | **140** |
| **Total** | 70 | 63 | **400** |

Les « entrées distinctes » incluent des éléments de syntaxe qui font partie du contenu enseigné (`with open(...) as`, modes d'ouverture, paramètres `encoding=`, `except FileNotFoundError`) ; la 3ᵉ colonne les exclut.

Répartition des occurrences par provenance : **énoncés d'exercice 2**, démonstrations du cours 370, ressources (notebooks/scripts) 28, autres 0.

**Les 5 fonctions les plus utilisées (tous domaines)** :

1. `Sélection / filtrage par crochets` (pandas) — 145 occurrences dans 4 fichier(s)
2. `open` (fichiers) — 24 occurrences dans 4 fichier(s)
3. `open(..., encoding=...)` (fichiers) — 24 occurrences dans 4 fichier(s)
4. `with open(...) as` (fichiers) — 23 occurrences dans 4 fichier(s)
5. `open — mode "r"` (fichiers) — 13 occurrences dans 2 fichier(s)

**Vérification de somme** : somme du tableau Pandas = 260 ; somme du tableau Fichiers = 140 ; total = 400 (égal à la somme de toutes les lignes, vérifié par le script).

## 2. Pandas — tableau trié par occurrences décroissantes

| Rang | Fonction / méthode | Type | Signature | Occurrences | Exercices (fichiers) |
|------|--------------------|------|-----------|-------------|-----------|
| 1 | `Sélection / filtrage par crochets` | opération | signature non vérifiée | 145 (⚠ 6) | 4 |
| 2 | `.head()` | méthode | `DataFrame.head(self, n: 'int' = 5) -> 'Self'` | 10 | 2 |
| 3 | `.groupby()` | méthode | `DataFrame.groupby(self, by=None, axis: 'Axis \| lib.NoDefault' = <no_…` | 8 | 3 |
| 4 | `.sort_values()` | méthode | `DataFrame.sort_values(self, by: 'IndexLabel', *, axis: 'Axis' = 0, as…` | 8 | 2 |
| 5 | `pd.read_csv` | fonction | `pd.read_csv(filepath_or_buffer: 'FilePath \| ReadCsvBuffer[bytes] \| …` | 7 | 3 |
| 6 | `.dropna()` | méthode | `DataFrame.dropna(self, *, axis: 'Axis' = 0, how: 'AnyAll \| lib.NoDef…` | 6 | 2 |
| 7 | `pd.DataFrame` | fonction | `pd.DataFrame(data=None, index: 'Axes \| None' = None, columns: 'Axes …` | 6 | 2 |
| 8 | `.isin()` | méthode | `DataFrame.isin(self, values: 'Series \| DataFrame \| Sequence \| Mapp…` | 6 | 1 |
| 9 | `.mean()` | méthode | `DataFrame.mean(self, axis: 'Axis \| None' = 0, skipna: 'bool' = True,…` | 5 | 2 |
| 10 | `.iloc[...]` | indexeur | `propriété DataFrame.iloc (pas de signature)` | 4 | 1 |
| 11 | `.shape` | attribut | `propriété DataFrame.shape (pas de signature)` | 4 | 1 |
| 12 | `.agg()` | méthode | `DataFrame.agg(self, func=None, axis: 'Axis' = 0, *args, **kwargs)` | 3 | 2 |
| 13 | `.count()` | méthode | `DataFrame.count(self, axis: 'Axis' = 0, numeric_only: 'bool' = False)` | 3 | 1 |
| 14 | `.fillna()` | méthode | `DataFrame.fillna(self, value: 'Hashable \| Mapping \| Series \| DataF…` | 3 | 1 |
| 15 | `.info()` | méthode | `DataFrame.info(self, verbose: 'bool \| None' = None, buf: 'WriteBuffe…` | 2 | 2 |
| 16 | `.describe()` | méthode | `DataFrame.describe(self, percentiles=None, include=None, exclude=None…` | 2 | 1 |
| 17 | `.dtypes` | attribut | `propriété DataFrame.dtypes (pas de signature)` | 2 | 1 |
| 18 | `.items()` | méthode | `DataFrame.items(self) -> 'Iterable[tuple[Hashable, Series]]'` | 2 | 1 |
| 19 | `.iterrows()` | méthode | `DataFrame.iterrows(self) -> 'Iterable[tuple[Hashable, Series]]'` | 2 | 1 |
| 20 | `.loc[...]` | indexeur | `propriété DataFrame.loc (pas de signature)` | 2 | 1 |
| 21 | `.pivot_table()` | méthode | `DataFrame.pivot_table(self, values=None, index=None, columns=None, ag…` | 2 | 1 |
| 22 | `.sum()` | méthode | `DataFrame.sum(self, axis: 'Axis \| None' = 0, skipna: 'bool' = True, …` | 2 | 1 |
| 23 | `.tolist()` | méthode | `Series.tolist(self)` | 2 | 1 |
| 24 | `pd.set_option` | fonction | `pd.set_option(*args, **kwds) -> 'T'` | 2 | 1 |
| 25 | `.apply()` | méthode | `DataFrame.apply(self, func: 'AggFuncType', axis: 'Axis' = 0, raw: 'bo…` | 1 | 1 |
| 26 | `.astype()` | méthode | `DataFrame.astype(self, dtype, copy: 'bool_t \| None' = None, errors: …` | 1 | 1 |
| 27 | `.at[...]` | indexeur | `propriété DataFrame.at (pas de signature)` | 1 | 1 |
| 28 | `.boxplot()` | méthode | `DataFrame.boxplot(self: 'DataFrame', column=None, by=None, ax=None, f…` | 1 | 1 |
| 29 | `.columns` | attribut | `propriété DataFrame.columns (pas de signature)` | 1 | 1 |
| 30 | `.drop_duplicates()` | méthode | `DataFrame.drop_duplicates(self, subset: 'Hashable \| Sequence[Hashabl…` | 1 | 1 |
| 31 | `.hist()` | méthode | `DataFrame.hist(data: 'DataFrame', column: 'IndexLabel \| None' = None…` | 1 | 1 |
| 32 | `.iat[...]` | indexeur | `propriété DataFrame.iat (pas de signature)` | 1 | 1 |
| 33 | `.isnull()` | méthode | `DataFrame.isnull(self) -> 'DataFrame'` | 1 | 1 |
| 34 | `.map()` | méthode | `DataFrame.map(self, func: 'PythonFuncType', na_action: 'str \| None' …` | 1 | 1 |
| 35 | `.max()` | méthode | `DataFrame.max(self, axis: 'Axis \| None' = 0, skipna: 'bool' = True, …` | 1 | 1 |
| 36 | `.median()` | méthode | `DataFrame.median(self, axis: 'Axis \| None' = 0, skipna: 'bool' = Tru…` | 1 | 1 |
| 37 | `.min()` | méthode | `DataFrame.min(self, axis: 'Axis \| None' = 0, skipna: 'bool' = True, …` | 1 | 1 |
| 38 | `.nunique()` | méthode | `DataFrame.nunique(self, axis: 'Axis' = 0, dropna: 'bool' = True) -> '…` | 1 | 1 |
| 39 | `.plot()` | méthode | `DataFrame.plot(data: 'Series \| DataFrame') -> 'None'` | 1 | 1 |
| 40 | `.str.contains()` | méthode (accesseur) | signature non vérifiée | 1 | 1 |
| 41 | `.str.len()` | méthode (accesseur) | signature non vérifiée | 1 | 1 |
| 42 | `.str.startswith()` | méthode (accesseur) | signature non vérifiée | 1 | 1 |
| 43 | `.to_csv()` | méthode | `DataFrame.to_csv(self, path_or_buf: 'FilePath \| WriteBuffer[bytes] \…` | 1 | 1 |
| 44 | `.unique()` | méthode | `Series.unique(self) -> 'ArrayLike'` | 1 | 1 |
| 45 | `.value_counts()` | méthode | `DataFrame.value_counts(self, subset: 'IndexLabel \| None' = None, nor…` | 1 | 1 |
| 46 | `.values` | attribut | `propriété DataFrame.values (pas de signature)` | 1 | 1 |

#### 1. `Sélection / filtrage par crochets` — 145 occurrences dans 4 fichiers
- **Signature** : signature non vérifiée
- **Exemple** :
  ```python
  non_metaux = df[df["Type"] == "Non-métal"]
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:2069` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 145 ; dont 6 « ⚠ à vérifier » (type de l'objet incertain) — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (120) ; `12-rencontre12.mdx` (14) ; `10-rencontre10.mdx` (6) ; `01-rencontre1.mdx` (5)

#### 2. `.head()` — 10 occurrences dans 2 fichiers
- **Signature** : `DataFrame.head(self, n: 'int' = 5) -> 'Self'`
- **Exemple** :
  ```python
  print(df.head())    # → les 5 premières lignes
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:173` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 10 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (9) ; `12-rencontre12.mdx` (1)

#### 3. `.groupby()` — 8 occurrences dans 3 fichiers
- **Signature** : `DataFrame.groupby(self, by=None, axis: 'Axis | lib.NoDefault' = <no_default>, level: 'IndexLabel | None' = None, as_index: 'bool' = True, sort: 'bool' = True, group_keys: 'bool' = True, observed: 'bool | lib.NoDefault' = <no_default>, dropna: 'bool' = True) -> 'DataFrameGroupBy'`
- **Exemple** :
  ```python
  stats = df.groupby("Type")["Masse_Atomique"].agg(["min", "max", "count"])
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:2076` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 8 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (5) ; `12-rencontre12.mdx` (2) ; `01-rencontre1.mdx` (1)

#### 4. `.sort_values()` — 8 occurrences dans 2 fichiers
- **Signature** : `DataFrame.sort_values(self, by: 'IndexLabel', *, axis: 'Axis' = 0, ascending: 'bool | list[bool] | tuple[bool, ...]' = True, inplace: 'bool' = False, kind: 'SortKind' = 'quicksort', na_position: 'str' = 'last', ignore_index: 'bool' = False, key: 'ValueKeyFunc | None' = None) -> 'DataFrame | None'`
- **Exemple** :
  ```python
  non_metaux = non_metaux.sort_values(by="Nom")
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:2071` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 8 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (7) ; `01-rencontre1.mdx` (1)

#### 5. `pd.read_csv` — 7 occurrences dans 3 fichiers
- **Signature** : `pd.read_csv(filepath_or_buffer: 'FilePath | ReadCsvBuffer[bytes] | ReadCsvBuffer[str]', *, sep: 'str | None | lib.NoDefault' = <no_default>, delimiter: 'str | None | lib.NoDefault' = None, header: "int | Sequence[int] | None | Literal['infer']" = 'infer', names: 'Sequence[Hashable] | None | lib.NoDefault' = <no_default>, index_col: 'IndexLabel | Literal[False] | None' = None, usecols: 'UsecolsArgType' = None, dtype: 'DtypeArg | None' = None, engine: 'CSVEngine | None' = None, converters: 'Mapping[Hashable, Callable] | None' = None, true_values: 'list | None' = None, false_values: 'list | None' = None, skipinitialspace: 'bool' = False, skiprows: 'list[int] | int | Callable[[Hashable], bool] | None' = None, skipfooter: 'int' = 0, nrows: 'int | None' = None, na_values: 'Hashable | Iterable[Hashable] | Mapping[Hashable, Iterable[Hashable]] | None' = None, keep_default_na: 'bool' = True, na_filter: 'bool' = True, verbose: 'bool | lib.NoDefault' = <no_default>, skip_blank_lines: 'bool' = True, parse_dates: 'bool | Sequence[Hashable] | None' = None, infer_datetime_format: 'bool | lib.NoDefault' = <no_default>, keep_date_col: 'bool | lib.NoDefault' = <no_default>, date_parser: 'Callable | lib.NoDefault' = <no_default>, date_format: 'str | dict[Hashable, str] | None' = None, dayfirst: 'bool' = False, cache_dates: 'bool' = True, iterator: 'bool' = False, chunksize: 'int | None' = None, compression: 'CompressionOptions' = 'infer', thousands: 'str | None' = None, decimal: 'str' = '.', lineterminator: 'str | None' = None, quotechar: 'str' = '"', quoting: 'int' = 0, doublequote: 'bool' = True, escapechar: 'str | None' = None, comment: 'str | None' = None, encoding: 'str | None' = None, encoding_errors: 'str | None' = 'strict', dialect: 'str | csv.Dialect | None' = None, on_bad_lines: 'str' = 'error', delim_whitespace: 'bool | lib.NoDefault' = <no_default>, low_memory: 'bool' = True, memory_map: 'bool' = False, float_precision: "Literal['high', 'legacy'] | None" = None, storage_options: 'StorageOptions | None' = None, dtype_backend: 'DtypeBackend | lib.NoDefault' = <no_default>) -> 'DataFrame | TextFileReader'`
- **Exemple** :
  ```python
  df = pd.read_csv("mesures.csv")
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:468` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 7 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (5) ; `10-rencontre10.mdx` (1) ; `12-rencontre12.mdx` (1)

#### 6. `.dropna()` — 6 occurrences dans 2 fichiers
- **Signature** : `DataFrame.dropna(self, *, axis: 'Axis' = 0, how: 'AnyAll | lib.NoDefault' = <no_default>, thresh: 'int | lib.NoDefault' = <no_default>, subset: 'IndexLabel | None' = None, inplace: 'bool' = False, ignore_index: 'bool' = False) -> 'DataFrame | None'`
- **Exemple** :
  ```python
  df_propre = df_joueurs.dropna()
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1109` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 6 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (4) ; `12-rencontre12.mdx` (2)

#### 7. `pd.DataFrame` — 6 occurrences dans 2 fichiers
- **Signature** : `pd.DataFrame(data=None, index: 'Axes | None' = None, columns: 'Axes | None' = None, dtype: 'Dtype | None' = None, copy: 'bool | None' = None) -> 'None'`
- **Exemple** :
  ```python
  df = pd.DataFrame(data)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:2355` (catégorie : exercice; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 5, exercice 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (5) ; `01-rencontre1.mdx` (1)

#### 8. `.isin()` — 6 occurrences dans 1 fichier
- **Signature** : `DataFrame.isin(self, values: 'Series | DataFrame | Sequence | Mapping') -> 'DataFrame'`
- **Exemple** :
  ```python
  df_jours_semaine = df[df["day"].isin(["Thur", "Fri"])]
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:521` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 6 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (6)

#### 9. `.mean()` — 5 occurrences dans 2 fichiers
- **Signature** : `DataFrame.mean(self, axis: 'Axis | None' = 0, skipna: 'bool' = True, numeric_only: 'bool' = False, **kwargs)`
- **Exemple** :
  ```python
  moyenne_score = df_joueurs["Score"].mean()
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1234` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 5 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (3) ; `12-rencontre12.mdx` (2)

#### 10. `.iloc[...]` — 4 occurrences dans 1 fichier
- **Signature** : `propriété DataFrame.iloc (pas de signature)`
- **Exemple** :
  ```python
  df_debut = df.iloc[0:3]
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:736` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 4 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (4)

#### 11. `.shape` — 4 occurrences dans 1 fichier
- **Signature** : `propriété DataFrame.shape (pas de signature)`
- **Exemple** :
  ```python
  print(df.shape)        # → (244, 7)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:210` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 4 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (4)

#### 12. `.agg()` — 3 occurrences dans 2 fichiers
- **Signature** : `DataFrame.agg(self, func=None, axis: 'Axis' = 0, *args, **kwargs)`
- **Exemple** :
  ```python
  stats = df.groupby("Type")["Masse_Atomique"].agg(["min", "max", "count"])
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:2076` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 3 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2) ; `01-rencontre1.mdx` (1)

#### 13. `.count()` — 3 occurrences dans 1 fichier
- **Signature** : `DataFrame.count(self, axis: 'Axis' = 0, numeric_only: 'bool' = False)`
- **Exemple** :
  ```python
  nb_par_annee = df_consoles.groupby("Année_Sortie")["Console"].count()
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:962` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 3 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (3)

#### 14. `.fillna()` — 3 occurrences dans 1 fichier
- **Signature** : `DataFrame.fillna(self, value: 'Hashable | Mapping | Series | DataFrame | None' = None, *, method: 'FillnaOptions | None' = None, axis: 'Axis | None' = None, inplace: 'bool_t' = False, limit: 'int | None' = None, downcast: 'dict | None | lib.NoDefault' = <no_default>) -> 'Self | None'`
- **Exemple** :
  ```python
  df_joueurs["Région"] = df_joueurs["Région"].fillna("Inconnue")
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1218` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 3 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (3)

#### 15. `.info()` — 2 occurrences dans 2 fichiers
- **Signature** : `DataFrame.info(self, verbose: 'bool | None' = None, buf: 'WriteBuffer[str] | None' = None, max_cols: 'int | None' = None, memory_usage: 'bool | str | None' = None, show_counts: 'bool | None' = None) -> 'None'`
- **Exemple** :
  ```python
  df.info()   # affiche directement — pas besoin de print()
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:289` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1) ; `12-rencontre12.mdx` (1)

#### 16. `.describe()` — 2 occurrences dans 1 fichier
- **Signature** : `DataFrame.describe(self, percentiles=None, include=None, exclude=None) -> 'Self'`
- **Exemple** :
  ```python
  print(df.describe())
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:325` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 17. `.dtypes` — 2 occurrences dans 1 fichier
- **Signature** : `propriété DataFrame.dtypes (pas de signature)`
- **Exemple** :
  ```python
  print(df.dtypes)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:264` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 18. `.items()` — 2 occurrences dans 1 fichier
- **Signature** : `DataFrame.items(self) -> 'Iterable[tuple[Hashable, Series]]'`
- **Exemple** :
  ```python
  for annee, nombre in nb_par_annee.items():
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:975` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 19. `.iterrows()` — 2 occurrences dans 1 fichier
- **Signature** : `DataFrame.iterrows(self) -> 'Iterable[tuple[Hashable, Series]]'`
- **Exemple** :
  ```python
  for index, row in df_consoles.iterrows():
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:891` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 20. `.loc[...]` — 2 occurrences dans 1 fichier
- **Signature** : `propriété DataFrame.loc (pas de signature)`
- **Exemple** :
  ```python
  mean_tip = desc.loc["mean", "tip"]        # → 2.998279
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:800` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 21. `.pivot_table()` — 2 occurrences dans 1 fichier
- **Signature** : `DataFrame.pivot_table(self, values=None, index=None, columns=None, aggfunc: 'AggFuncType' = 'mean', fill_value=None, margins: 'bool' = False, dropna: 'bool' = True, margins_name: 'Level' = 'All', observed: 'bool | lib.NoDefault' = <no_default>, sort: 'bool' = True) -> 'DataFrame'`
- **Exemple** :
  ```python
  df_pivot = df.pivot_table(
      values="tip",          # valeur à calculer
      index="size",          # regroupement sur les lignes
      columns="day",         # regroupement sur les colonnes
      aggfunc="mean"         # fonction statistique
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1728` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 22. `.sum()` — 2 occurrences dans 1 fichier
- **Signature** : `DataFrame.sum(self, axis: 'Axis | None' = 0, skipna: 'bool' = True, numeric_only: 'bool' = False, min_count: 'int' = 0, **kwargs)`
- **Exemple** :
  ```python
  print(df_joueurs.isnull().sum())
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1084` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 23. `.tolist()` — 2 occurrences dans 1 fichier
- **Signature** : `Series.tolist(self)`
- **Exemple** :
  ```python
  print(df.columns.tolist()) # → ['total_bill', 'tip', 'sex', 'smoker', 'day', 'time', 'size']
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:237` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 24. `pd.set_option` — 2 occurrences dans 1 fichier
- **Signature** : `pd.set_option(*args, **kwds) -> 'T'`
- **Exemple** :
  ```python
  pd.set_option('display.max_colwidth', None)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:197` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (2)

#### 25. `.apply()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.apply(self, func: 'AggFuncType', axis: 'Axis' = 0, raw: 'bool' = False, result_type: "Literal['expand', 'reduce', 'broadcast'] | None" = None, args=(), by_row: "Literal[False, 'compat']" = 'compat', engine: "Literal['python', 'numba']" = 'python', engine_kwargs: 'dict[str, bool] | None' = None, **kwargs)`
- **Exemple** :
  ```python
  df["categorie"] = df["tip"].apply(lambda x: "généreux" if x > 5 else "normal")
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1507` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 26. `.astype()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.astype(self, dtype, copy: 'bool_t | None' = None, errors: 'IgnoreRaise' = 'raise') -> 'Self'`
- **Exemple** :
  ```python
  df_joueurs["Niveau"] = df_joueurs["Niveau"].astype(int)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1283` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 27. `.at[...]` — 1 occurrence dans 1 fichier
- **Signature** : `propriété DataFrame.at (pas de signature)`
- **Exemple** :
  ```python
  valeur = df.at[0, "tip"]           # ligne d’index 0, colonne "tip" → 1.01
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:768` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 28. `.boxplot()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.boxplot(self: 'DataFrame', column=None, by=None, ax=None, fontsize: 'int | None' = None, rot: 'int' = 0, grid: 'bool' = True, figsize: 'tuple[float, float] | None' = None, layout=None, return_type=None, backend=None, **kwargs)`
- **Exemple** :
  ```python
  df.boxplot(
      column="tip_percentage",  # axe des y
      by="day"                  # regroupement (axe des x)
  )
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1905` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 29. `.columns` — 1 occurrence dans 1 fichier
- **Signature** : `propriété DataFrame.columns (pas de signature)`
- **Exemple** :
  ```python
  print(df.columns.tolist()) # → ['total_bill', 'tip', 'sex', 'smoker', 'day', 'time', 'size']
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:237` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 30. `.drop_duplicates()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.drop_duplicates(self, subset: 'Hashable | Sequence[Hashable] | None' = None, *, keep: 'DropKeep' = 'first', inplace: 'bool' = False, ignore_index: 'bool' = False) -> 'DataFrame | None'`
- **Exemple** :
  ```python
  df_propre = df_joueurs.drop_duplicates()
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1171` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 31. `.hist()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.hist(data: 'DataFrame', column: 'IndexLabel | None' = None, by=None, grid: 'bool' = True, xlabelsize: 'int | None' = None, xrot: 'float | None' = None, ylabelsize: 'int | None' = None, yrot: 'float | None' = None, ax=None, sharex: 'bool' = False, sharey: 'bool' = False, figsize: 'tuple[int, int] | None' = None, layout: 'tuple[int, int] | None' = None, bins: 'int | Sequence[int]' = 10, backend: 'str | None' = None, legend: 'bool' = False, **kwargs)`
- **Exemple** :
  ```python
  df["tip_percentage"].hist(
      bins=20  # diviser en 20 intervalles
  )
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1871` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 32. `.iat[...]` — 1 occurrence dans 1 fichier
- **Signature** : `propriété DataFrame.iat (pas de signature)`
- **Exemple** :
  ```python
  valeur = df.iat[0, 1]              # ligne 0, colonne 1 → tip = 1.01
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:765` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 33. `.isnull()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.isnull(self) -> 'DataFrame'`
- **Exemple** :
  ```python
  print(df_joueurs.isnull().sum())
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1084` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 34. `.map()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.map(self, func: 'PythonFuncType', na_action: 'str | None' = None, **kwargs) -> 'DataFrame'`
- **Exemple** :
  ```python
  df_cryptos["nom"] = df_cryptos["symbole"].map(dict_symboles_noms)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1473` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 35. `.max()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.max(self, axis: 'Axis | None' = 0, skipna: 'bool' = True, numeric_only: 'bool' = False, **kwargs)`
- **Exemple** :
  ```python
  print(df["tip"].max())     # → 10.0      (maximum)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1560` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 36. `.median()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.median(self, axis: 'Axis | None' = 0, skipna: 'bool' = True, numeric_only: 'bool' = False, **kwargs)`
- **Exemple** :
  ```python
  print(df["tip"].median())  # → 2.9       (médiane)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1561` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 37. `.min()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.min(self, axis: 'Axis | None' = 0, skipna: 'bool' = True, numeric_only: 'bool' = False, **kwargs)`
- **Exemple** :
  ```python
  print(df["tip"].min())     # → 1.0       (minimum)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1559` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 38. `.nunique()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.nunique(self, axis: 'Axis' = 0, dropna: 'bool' = True) -> 'Series'`
- **Exemple** :
  ```python
  print(df["day"].nunique())   # → 4
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1599` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 39. `.plot()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.plot(data: 'Series | DataFrame') -> 'None'`
- **Exemple** :
  ```python
  df_pivot.plot(marker="o")
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1974` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 40. `.str.contains()` — 1 occurrence dans 1 fichier
- **Signature** : signature non vérifiée
- **Exemple** :
  ```python
  df_jours_th    = df[df["day"].str.contains("Th")]   # "Thur" contient "Th"
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:484` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 41. `.str.len()` — 1 occurrence dans 1 fichier
- **Signature** : signature non vérifiée
- **Exemple** :
  ```python
  df_jours_longs = df[df["day"].str.len() > 3]        # "Thur" a 4 caractères, "Fri" en a 3
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:485` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 42. `.str.startswith()` — 1 occurrence dans 1 fichier
- **Signature** : signature non vérifiée
- **Exemple** :
  ```python
  df_majuscule_f = df[df["sex"].str.startswith("F")]  # "Female" commence par "F"
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:486` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 43. `.to_csv()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.to_csv(self, path_or_buf: 'FilePath | WriteBuffer[bytes] | WriteBuffer[str] | None' = None, *, sep: 'str' = ',', na_rep: 'str' = '', float_format: 'str | Callable | None' = None, columns: 'Sequence[Hashable] | None' = None, header: 'bool_t | list[str]' = True, index: 'bool_t' = True, index_label: 'IndexLabel | None' = None, mode: 'str' = 'w', encoding: 'str | None' = None, compression: 'CompressionOptions' = 'infer', quoting: 'int | None' = None, quotechar: 'str' = '"', lineterminator: 'str | None' = None, chunksize: 'int | None' = None, date_format: 'str | None' = None, doublequote: 'bool_t' = True, escapechar: 'str | None' = None, decimal: 'str' = '.', errors: 'OpenFileErrors' = 'strict', storage_options: 'StorageOptions | None' = None) -> 'str | None'`
- **Exemple** :
  ```python
  df_export.to_csv("soupers_genereux.csv", index=False)
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1808` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 44. `.unique()` — 1 occurrence dans 1 fichier
- **Signature** : `Series.unique(self) -> 'ArrayLike'`
- **Exemple** :
  ```python
  print(df["day"].unique())    # → [‘Sun’ ‘Sat’ ‘Thur’ ‘Fri’]
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1598` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 45. `.value_counts()` — 1 occurrence dans 1 fichier
- **Signature** : `DataFrame.value_counts(self, subset: 'IndexLabel | None' = None, normalize: 'bool' = False, sort: 'bool' = True, ascending: 'bool' = False, dropna: 'bool' = True) -> 'Series'`
- **Exemple** :
  ```python
  print(df["day"].value_counts())
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:1580` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

#### 46. `.values` — 1 occurrence dans 1 fichier
- **Signature** : `propriété DataFrame.values (pas de signature)`
- **Exemple** :
  ```python
  tips = df["tip"].values
  ```
- **Source de l'exemple** : `web/docs/01-cours/11-rencontre11.mdx:819` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `11-rencontre11.mdx` (1)

## 3. Fichiers (hors Pandas) — tableau trié par occurrences décroissantes

| Rang | Fonction / méthode | Type | Signature | Occurrences | Exercices (fichiers) |
|------|--------------------|------|-----------|-------------|-----------|
| 1 | `open` | fonction | `open(file, mode='r', buffering=-1, encoding=None, errors=None, newlin…` | 24 | 4 |
| 2 | `open(..., encoding=...)` | paramètre | signature non vérifiée | 24 | 4 |
| 3 | `with open(...) as` | construction | signature non vérifiée | 23 | 4 |
| 4 | `open — mode "r"` | mode | signature non vérifiée | 13 | 2 |
| 5 | `fichier.write()` | méthode (fichier) | `TextIOWrapper.write(self, text, /)` | 10 | 4 |
| 6 | `plt.savefig` | fonction (matplotlib) | `plt.savefig(*args, **kwargs) -> 'None'` | 8 | 1 |
| 7 | `open — mode "w"` | mode | signature non vérifiée | 7 | 4 |
| 8 | `fichier.read()` | méthode (fichier) | `TextIOWrapper.read(self, size=-1, /)` | 6 | 1 |
| 9 | `fichier.readlines()` | méthode (fichier) | `TextIOWrapper.readlines(self, hint=-1, /)` | 3 | 2 |
| 10 | `os.path.abspath` | fonction | `os.path.abspath(path)` | 3 | 2 |
| 11 | `np.load` | fonction (NumPy) | `np.load(file, mmap_mode=None, allow_pickle=False, fix_imports=True, e…` | 3 | 1 |
| 12 | `open — mode "a"` | mode | signature non vérifiée | 3 | 1 |
| 13 | `open(..., newline=...)` | paramètre | signature non vérifiée | 2 | 1 |
| 14 | `csv.reader` | fonction | signature non vérifiée | 1 | 1 |
| 15 | `fichier.close()` | méthode (fichier) | `TextIOWrapper.close(self, /)` | 1 | 1 |
| 16 | `fichier.writelines()` | méthode (fichier) | `TextIOWrapper.writelines(self, lines, /)` | 1 | 1 |
| 17 | `json.dump` | fonction | `json.dump(obj, fp, *, skipkeys=False, ensure_ascii=True, check_circul…` | 1 | 1 |
| 18 | `json.load` | fonction | `json.load(fp, *, cls=None, object_hook=None, parse_float=None, parse_…` | 1 | 1 |
| 19 | `np.genfromtxt` | fonction (NumPy) | `np.genfromtxt(fname, dtype=<class 'float'>, comments='#', delimiter=N…` | 1 | 1 |
| 20 | `np.save` | fonction (NumPy) | `np.save(file, arr, allow_pickle=True, fix_imports=<no value>)` | 1 | 1 |
| 21 | `open — mode par défaut (omis)` | mode | signature non vérifiée | 1 | 1 |
| 22 | `os.path.dirname` | fonction | `os.path.dirname(p)` | 1 | 1 |
| 23 | `os.path.isfile` | fonction | `os.path.isfile(path)` | 1 | 1 |
| 24 | `os.path.join` | fonction | `os.path.join(path, *paths)` | 1 | 1 |

#### 1. `open` — 24 occurrences dans 4 fichiers
- **Signature** : `open(file, mode='r', buffering=-1, encoding=None, errors=None, newline=None, closefd=True, opener=None)`
- **Exemple** :
  ```python
  with open("pokemons.txt", "w", encoding="UTF-8") as f:
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:1992` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 20, ressource 4 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (18) ; `autocorrection.py` (3) ; `01-rencontre1.mdx` (2) ; `autocorrecteur.py` (1)

#### 2. `open(..., encoding=...)` — 24 occurrences dans 4 fichiers
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
  with open("pokemons.txt", "w", encoding="UTF-8") as f:
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:1992` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 20, ressource 4 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (18) ; `autocorrection.py` (3) ; `01-rencontre1.mdx` (2) ; `autocorrecteur.py` (1)

#### 3. `with open(...) as` — 23 occurrences dans 4 fichiers
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
  with open("pokemons.txt", "w", encoding="UTF-8") as f:
      f.write("Pikachu\n")
      f.write("Pitchu\n")
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:1992` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 19, ressource 4 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (17) ; `autocorrection.py` (3) ; `01-rencontre1.mdx` (2) ; `autocorrecteur.py` (1)

#### 4. `open — mode "r"` — 13 occurrences dans 2 fichiers
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
  with open("pokemons.txt", "r", encoding="UTF-8") as f:
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:1996` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 13 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (12) ; `01-rencontre1.mdx` (1)

#### 5. `fichier.write()` — 10 occurrences dans 4 fichiers
- **Signature** : `TextIOWrapper.write(self, text, /)`
- **Exemple** :
  ```python
      f.write("Pikachu\n")
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:1993` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 8, ressource 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (6) ; `01-rencontre1.mdx` (2) ; `autocorrection.py` (1) ; `autocorrecteur.py` (1)

#### 6. `plt.savefig` — 8 occurrences dans 1 fichier
- **Signature** : `plt.savefig(*args, **kwargs) -> 'None'`
- **Exemple** :
  ```python
  plt.savefig("mon_graphique.png")  # Sauvegarde le graphique en format PNG
  ```
- **Source de l'exemple** : `web/docs/01-cours/09-rencontre9.mdx:1381` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 8 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `09-rencontre9.mdx` (8)

#### 7. `open — mode "w"` — 7 occurrences dans 4 fichiers
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
  with open("pokemons.txt", "w", encoding="UTF-8") as f:
  ```
- **Source de l'exemple** : `web/docs/01-cours/01-rencontre1.mdx:1992` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 4, ressource 3 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (3) ; `autocorrection.py` (2) ; `01-rencontre1.mdx` (1) ; `autocorrecteur.py` (1)

#### 8. `fichier.read()` — 6 occurrences dans 1 fichier
- **Signature** : `TextIOWrapper.read(self, size=-1, /)`
- **Exemple** :
  ```python
      contenu = f.read()
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:74` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 6 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (6)

#### 9. `fichier.readlines()` — 3 occurrences dans 2 fichiers
- **Signature** : `TextIOWrapper.readlines(self, hint=-1, /)`
- **Exemple** :
  ```python
      lignes = f.readlines()
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:169` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2, ressource 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (2) ; `autocorrection.py` (1)

#### 10. `os.path.abspath` — 3 occurrences dans 2 fichiers
- **Signature** : `os.path.abspath(path)`
- **Exemple** :
  ```python
              with open(os.path.abspath(__file__), "w", encoding="utf-8") as f:
  ```
- **Source de l'exemple** : `web/static/ressources/tp1/autocorrection.py:507` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 3 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrecteur.py` (2) ; `autocorrection.py` (1)

#### 11. `np.load` — 3 occurrences dans 1 fichier
- **Signature** : `np.load(file, mmap_mode=None, allow_pickle=False, fix_imports=True, encoding='ASCII', *, max_header_size=10000)`
- **Exemple** :
  ```python
  accelerations_np   = np.load("accelerations.npy")  # tableau NumPy
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:2039` (catégorie : exercice; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 2, exercice 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (3)

#### 12. `open — mode "a"` — 3 occurrences dans 1 fichier
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
  with open("journal.txt", "a", encoding="utf-8") as f:
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:231` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 3 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (3)

#### 13. `open(..., newline=...)` — 2 occurrences dans 1 fichier
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
          with open(chemin, encoding="utf-8", newline="") as fichier:
  ```
- **Source de l'exemple** : `web/static/ressources/tp1/autocorrection.py:437` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 2 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrection.py` (2)

#### 14. `csv.reader` — 1 occurrence dans 1 fichier
- **Signature** : signature non vérifiée
- **Exemple** :
  ```python
      lecteur = csv.reader(fichier)
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:417` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (1)

#### 15. `fichier.close()` — 1 occurrence dans 1 fichier
- **Signature** : `TextIOWrapper.close(self, /)`
- **Exemple** :
  ```python
  fichier.close()
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:268` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (1)

#### 16. `fichier.writelines()` — 1 occurrence dans 1 fichier
- **Signature** : `TextIOWrapper.writelines(self, lines, /)`
- **Exemple** :
  ```python
              fichier.writelines(lignes)
  ```
- **Source de l'exemple** : `web/static/ressources/tp1/autocorrection.py:457` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrection.py` (1)

#### 17. `json.dump` — 1 occurrence dans 1 fichier
- **Signature** : `json.dump(obj, fp, *, skipkeys=False, ensure_ascii=True, check_circular=True, allow_nan=True, cls=None, indent=None, separators=None, default=None, sort_keys=False, **kw)`
- **Exemple** :
  ```python
      json.dump(experience, f, indent=4, ensure_ascii=False)
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:546` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (1)

#### 18. `json.load` — 1 occurrence dans 1 fichier
- **Signature** : `json.load(fp, *, cls=None, object_hook=None, parse_float=None, parse_int=None, parse_constant=None, object_pairs_hook=None, **kw)`
- **Exemple** :
  ```python
      experience = json.load(f)
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:577` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (1)

#### 19. `np.genfromtxt` — 1 occurrence dans 1 fichier
- **Signature** : `np.genfromtxt(fname, dtype=<class 'float'>, comments='#', delimiter=None, skip_header=0, skip_footer=0, converters=None, missing_values=None, filling_values=None, usecols=None, names=None, excludelist=None, deletechars=" !#$%&'()*+,-./:;<=>?@[\\]^{|}~", replace_space='_', autostrip=False, case_sensitive=True, defaultfmt='f%i', unpack=None, usemask=False, loose=True, invalid_raise=True, max_rows=None, encoding=None, *, ndmin=0, like=None)`
- **Exemple** :
  ```python
  donnees = np.genfromtxt(
      "mesures.csv",
      delimiter=",",
      names=True,
      dtype=None,
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:441` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (1)

#### 20. `np.save` — 1 occurrence dans 1 fichier
- **Signature** : `np.save(file, arr, allow_pickle=True, fix_imports=<no value>)`
- **Exemple** :
  ```python
  np.save("scores.npy", scores)
  ```
- **Source de l'exemple** : `web/docs/01-cours/10-rencontre10.mdx:1706` (catégorie : cours; extrait tel quel, non ré-exécuté)
- **Répartition** : cours 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `10-rencontre10.mdx` (1)

#### 21. `open — mode par défaut (omis)` — 1 occurrence dans 1 fichier
- **Signature** : signature non vérifiée (élément de syntaxe, pas une fonction)
- **Exemple** :
  ```python
          with open(chemin, encoding="utf-8", newline="") as fichier:
  ```
- **Source de l'exemple** : `web/static/ressources/tp1/autocorrection.py:437` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrection.py` (1)

#### 22. `os.path.dirname` — 1 occurrence dans 1 fichier
- **Signature** : `os.path.dirname(p)`
- **Exemple** :
  ```python
      dossier = os.path.dirname(os.path.abspath(__file__))
  ```
- **Source de l'exemple** : `web/static/ressources/tp2/autocorrecteur.py:669` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrecteur.py` (1)

#### 23. `os.path.isfile` — 1 occurrence dans 1 fichier
- **Signature** : `os.path.isfile(path)`
- **Exemple** :
  ```python
      if not os.path.isfile(chemin):
  ```
- **Source de l'exemple** : `web/static/ressources/tp2/autocorrecteur.py:672` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrecteur.py` (1)

#### 24. `os.path.join` — 1 occurrence dans 1 fichier
- **Signature** : `os.path.join(path, *paths)`
- **Exemple** :
  ```python
      chemin  = os.path.join(dossier, SCRIPT_TELECHARGEMENT_CSV)
  ```
- **Source de l'exemple** : `web/static/ressources/tp2/autocorrecteur.py:670` (catégorie : ressource; extrait tel quel, non ré-exécuté)
- **Répartition** : ressource 1 — énoncé/solution : sans objet (aucune solution en code dans le dépôt)
- **Où elle apparaît** : `autocorrecteur.py` (1)

## 4. Fichiers de données rencontrés

**Présents dans le dépôt (`web/static/ressources`)**

| Fichier | Format | Utilisé dans (code ou texte des pages) |
|---|---|---|
| `Turing.csv` | CSV | —  (aucune référence trouvée dans le code analysé) |
| `mpg_dataset.csv` | CSV | 01-cours/12-rencontre12.mdx |
| `tips_dataset.csv` | CSV | 01-cours/11-rencontre11.mdx |
| `temperatures.txt` | texte brut | —  (aucune référence trouvée dans le code analysé) |
| `accelerations.npy` | NumPy binaire (.npy) | 01-cours/10-rencontre10.mdx (`np.load`) |

**Créés/lus par le code de démonstration (n'existent pas dans le dépôt, fichiers hypothétiques)**

| Nom | Format | Utilisé dans |
|---|---|---|
| `accelerations.npy` | NPY | `10-rencontre10.mdx` |
| `experience.json` | JSON | `10-rencontre10.mdx` |
| `journal.txt` | TXT | `10-rencontre10.mdx` |
| `mesures.csv` | CSV | `10-rencontre10.mdx` |
| `monfichier.txt` | TXT | `10-rencontre10.mdx` |
| `monfichierr.txt` | TXT | `10-rencontre10.mdx` |
| `pokemons.txt` | TXT | `01-rencontre1.mdx` |
| `scores.npy` | NPY | `10-rencontre10.mdx` |

Les fichiers `Turing.csv` et `temperatures.txt` ne sont référencés dans aucun code analysé (ils pourraient l'être dans des énoncés en prose ou dans des fichiers de départ hors dépôt). Les 3 notebooks (`.ipynb`) sont aussi distribués en `.zip`.

## 5. Analyse pour aider à réduire le contenu (observations factuelles)

### Noyau (utilisé dans une grande proportion des fichiers concernés)

- Pandas apparaît dans **4 fichiers** seulement (`01-rencontre1.mdx`, `10-rencontre10.mdx`, `11-rencontre11.mdx`, `12-rencontre12.mdx`). Fichiers (hors Pandas) : **5 fichiers** (`01-rencontre1.mdx`, `09-rencontre9.mdx`, `10-rencontre10.mdx`, `autocorrection.py`, `autocorrecteur.py`).
- Pandas, présent dans ≥ 50 % de ces fichiers : `Sélection / filtrage par crochets` (4/4), `.head()` (2/4), `.groupby()` (3/4), `.sort_values()` (2/4), `pd.read_csv` (3/4), `.dropna()` (2/4), `pd.DataFrame` (2/4), `.mean()` (2/4), `.agg()` (2/4), `.info()` (2/4).
- Fichiers, présent dans ≥ 50 % de ces fichiers : `open` (4/5), `open(..., encoding=...)` (4/5), `with open(...) as` (4/5), `fichier.write()` (4/5), `open — mode "w"` (4/5).
- À l'échelle des 80 énoncés d'exercice, ce sont très peu de lignes de code : voir « Exercices les plus lourds » ci-dessous.

### Longue traîne (1 ou 2 occurrences)

**Pandas : 32 éléments sur 46** (≈ 70 %).

| Élément | Occ. | Où |
|---|---|---|
| `.info()` | 2 | `11-rencontre11.mdx`, `12-rencontre12.mdx` |
| `.describe()` | 2 | `11-rencontre11.mdx` |
| `.dtypes` | 2 | `11-rencontre11.mdx` |
| `.items()` | 2 | `11-rencontre11.mdx` |
| `.iterrows()` | 2 | `11-rencontre11.mdx` |
| `.loc[...]` | 2 | `11-rencontre11.mdx` |
| `.pivot_table()` | 2 | `11-rencontre11.mdx` |
| `.sum()` | 2 | `11-rencontre11.mdx` |
| `.tolist()` | 2 | `11-rencontre11.mdx` |
| `pd.set_option` | 2 | `11-rencontre11.mdx` |
| `.apply()` | 1 | `11-rencontre11.mdx` |
| `.astype()` | 1 | `11-rencontre11.mdx` |
| `.at[...]` | 1 | `11-rencontre11.mdx` |
| `.boxplot()` | 1 | `11-rencontre11.mdx` |
| `.columns` | 1 | `11-rencontre11.mdx` |
| `.drop_duplicates()` | 1 | `11-rencontre11.mdx` |
| `.hist()` | 1 | `11-rencontre11.mdx` |
| `.iat[...]` | 1 | `11-rencontre11.mdx` |
| `.isnull()` | 1 | `11-rencontre11.mdx` |
| `.map()` | 1 | `11-rencontre11.mdx` |
| `.max()` | 1 | `11-rencontre11.mdx` |
| `.median()` | 1 | `11-rencontre11.mdx` |
| `.min()` | 1 | `11-rencontre11.mdx` |
| `.nunique()` | 1 | `11-rencontre11.mdx` |
| `.plot()` | 1 | `11-rencontre11.mdx` |
| `.str.contains()` | 1 | `11-rencontre11.mdx` |
| `.str.len()` | 1 | `11-rencontre11.mdx` |
| `.str.startswith()` | 1 | `11-rencontre11.mdx` |
| `.to_csv()` | 1 | `11-rencontre11.mdx` |
| `.unique()` | 1 | `11-rencontre11.mdx` |
| `.value_counts()` | 1 | `11-rencontre11.mdx` |
| `.values` | 1 | `11-rencontre11.mdx` |

**Fichiers : 12 éléments sur 24**.

| Élément | Type | Occ. | Où |
|---|---|---|---|
| `open(..., newline=...)` | paramètre | 2 | `autocorrection.py` |
| `csv.reader` | fonction | 1 | `10-rencontre10.mdx` |
| `fichier.close()` | méthode (fichier) | 1 | `10-rencontre10.mdx` |
| `fichier.writelines()` | méthode (fichier) | 1 | `autocorrection.py` |
| `json.dump` | fonction | 1 | `10-rencontre10.mdx` |
| `json.load` | fonction | 1 | `10-rencontre10.mdx` |
| `np.genfromtxt` | fonction (NumPy) | 1 | `10-rencontre10.mdx` |
| `np.save` | fonction (NumPy) | 1 | `10-rencontre10.mdx` |
| `open — mode par défaut (omis)` | mode | 1 | `autocorrection.py` |
| `os.path.dirname` | fonction | 1 | `autocorrecteur.py` |
| `os.path.isfile` | fonction | 1 | `autocorrecteur.py` |
| `os.path.join` | fonction | 1 | `autocorrecteur.py` |

### Exercices (énoncés) et pages les plus « lourds »

Dans les **énoncés d'exercice**, le code Pandas/fichiers *écrit* est quasi absent ; on peut seulement relever les fonctions **nommées en code en ligne** dans la prose (ces mentions ne sont pas des appels, elles sont comptées à part et ne figurent pas dans les tableaux) :

| Énoncé | Page | Mentions (code en ligne) | Nb |
|---|---|---|---|
| Exercice - Analyse : Modèles de véhicules | `11-rencontre11.mdx` | `describe()`, `info()`, `read_csv()`, `sort_values()`, `to_csv()` | 5 |
| Exercice - Nettoyage et sélection de données | `11-rencontre11.mdx` | `drop_duplicates()`, `dropna()`, `fillna()`, `head()` | 4 |
| Exercice - Analyse : Prix Turing | `11-rencontre11.mdx` | `count()`, `groupby()`, `items()` | 3 |
| Exercice - CALCULER DES STATISTIQUES | `05-rencontre5.mdx` | `max()`, `min()`, `sum()` | 3 |
| Exercice - Températures minimale et maximale | `03-rencontre3.mdx` | `max()`, `min()` | 2 |
| Exercice - EXPRESSIONS | `01-rencontre1.mdx` | `str()` | 1 |
| Exercice - Graphique - Courbe simple | `09-rencontre9.mdx` | `plt.plot()` | 1 |
| Exercice - Graphique - Nuage de points et courbe | `09-rencontre9.mdx` | `plot()` | 1 |
| Exercice - MOYENNE PRESSION SYSTOLIQUE | `02-rencontre2.mdx` | `sum()` | 1 |
| Exercice - NumPy vs boucles | `10-rencontre10.mdx` | `np.load()` | 1 |
| Exercice - Oscillation amortie | `10-rencontre10.mdx` | `plt.plot()` | 1 |
| Exercice - Refactorisation du code - Calcul de densité | `03-rencontre3.mdx` | `sum()` | 1 |
| Exercice - Visualisation : Pourboire par personne | `11-rencontre11.mdx` | `head()` | 1 |
| Exercice - groupby et moyenne | `11-rencontre11.mdx` | `groupby()` | 1 |

Code Pandas/fichiers réellement écrit dans un énoncé : `pd.DataFrame` (11-rencontre11.mdx:2355), `np.load` (10-rencontre10.mdx:2039).

**Pages de cours qui mobilisent le plus d'éléments distincts** (code de démonstration) :

| Page | Éléments Pandas distincts | Éléments fichiers distincts | Total |
|---|---|---|---|
| `11-rencontre11.mdx` | 46 | 0 | 46 |
| `10-rencontre10.mdx` | 2 | 16 | 18 |
| `01-rencontre1.mdx` | 5 | 6 | 11 |
| `autocorrection.py` | 0 | 10 | 10 |
| `autocorrecteur.py` | 0 | 9 | 9 |
| `12-rencontre12.mdx` | 7 | 0 | 7 |
| `09-rencontre9.mdx` | 0 | 1 | 1 |

### Énoncés dont le **texte** (prose) évoque des fichiers ou Pandas

Relevé par mots-clés (fichier, json, csv, open, lecture/écriture… / pandas, DataFrame, groupby, colonne…) dans le texte des 79 énoncés. C'est un indice, pas un comptage de fonctions : les mots courants (« lire », « colonne ») donnent des faux positifs.

| Page | Énoncé | Mots-clés « fichiers » | Mots-clés « pandas » |
|---|---|---|---|
| `11-rencontre11.mdx` | Exercice - Analyse : Modèles de véhicules | 21 | 22 |
| `10-rencontre10.mdx` | Exercice - Fichiers texte | 24 | 0 |
| `10-rencontre10.mdx` | Exercice - Fichier JSON | 23 | 0 |
| `10-rencontre10.mdx` | Exercice - NumPy vs boucles | 22 | 0 |
| `11-rencontre11.mdx` | Exercice - Analyse : Prix Turing | 6 | 15 |
| `11-rencontre11.mdx` | Exercice - Nettoyage et sélection de données | 1 | 12 |
| `11-rencontre11.mdx` | Exercice - Visualisation : Pourboire par personne | 6 | 5 |
| `11-rencontre11.mdx` | Exercice - groupby et moyenne | 6 | 4 |
| `04-rencontre4.mdx` | Exercice - Analyse d'échantillons chimiques 🧪 | 5 | 1 |
| `02-rencontre2.mdx` | Exercice - CALCUL DE LA NOTE FINALE DU COURS | 2 | 2 |
| `02-rencontre2.mdx` | Exercice - GÉNÉRER UN NOMBRE ALÉATOIRE | 3 | 0 |
| `03-rencontre3.mdx` | Exercice - ÉNERGIE CINÉTIQUE | 3 | 0 |

(12 énoncés sur 79 avec au moins 3 mots-clés ; seuil choisi pour écarter le bruit.)

### Regroupements (toujours utilisés ensemble)

- `open`, `open(..., encoding=...)` — présents dans exactement les mêmes 19 blocs de code.

Associations fréquentes (au moins 3 blocs en commun, la 2ᵉ fonction est présente dans ≥ 80 % des blocs de la 1ʳᵉ) :

- `open` → `open(..., encoding=...)` (19/19 blocs)
- `open(..., encoding=...)` → `open` (19/19 blocs)
- `open` → `with open(...) as` (18/19 blocs)
- `open(..., encoding=...)` → `with open(...) as` (18/19 blocs)
- `with open(...) as` → `open` (18/18 blocs)
- `with open(...) as` → `open(..., encoding=...)` (18/18 blocs)
- `fichier.read()` → `open` (6/6 blocs)
- `fichier.read()` → `open(..., encoding=...)` (6/6 blocs)
- `fichier.write()` → `open` (6/6 blocs)
- `fichier.write()` → `open(..., encoding=...)` (6/6 blocs)
- `fichier.write()` → `with open(...) as` (6/6 blocs)
- `fichier.read()` → `with open(...) as` (5/6 blocs)

*Constats présentés comme observations ; aucune décision de retrait n'est prise ici.*

## 6. Limites et incertitudes

1. **Aucune solution ni code d'exercice dans le dépôt** : les énoncés renvoient à des fichiers `.py` de départ (ex. `r10_fichiers_json_ecriture.py`) absents du dépôt (probablement distribués via Classroom — non vérifié). Les comptes reflètent donc **ce que le cours enseigne/démontre**, non ce que les étudiant·es *écrivent* dans les exercices. Il faudrait lancer le prompt sur ces dépôts de départ/solutionnaires pour répondre à la question initiale.
2. **Fichiers non analysés** (PDF/ZIP, 27) : le prompt demande de lire les `.pdf`; aucun lecteur PDF n'a été utilisé ici. Il s'agit de solutionnaires de traces (R01–R05), du calendrier et des plans de cours : contenu probablement sans Pandas ni fichiers, **non vérifié**. Les `.zip` de notebooks sont des doublons des `.ipynb`.
3. **Autres dossiers volontairement exclus** : `web/docs/04-aidememoire` et `_components/AideMemoire*` (aide-mémoire de référence, qui contiennent beaucoup de Pandas/fichiers mais ne sont pas des exercices), `03-recettes` (procédures PyCharm/Git), et le code TypeScript du site. Si on les inclut, les chiffres Pandas augmentent fortement.
4. **Blocs non analysables** (22) : syntaxe invalide, majoritairement intentionnelle (exemples d'erreurs `SyntaxError`/`IndentationError`, gabarits à trous, sorties collées). Aucun ne semble contenir de Pandas ou de fichiers, mais ils n'ont pas pu être vérifiés par `ast`. Détail :
   - `01-rencontre1.mdx:239` — invalid syntax (l.1)
   - `01-rencontre1.mdx:912` — invalid syntax (l.1)
   - `03-rencontre3.mdx:236` — expected an indented block after function definition on line 1 (l.2)
   - `04-rencontre4.mdx:56` — invalid syntax. Maybe you meant '==' or ':=' instead of '='? (l.1)
   - `04-rencontre4.mdx:225` — expected an indented block after 'if' statement on line 1 (l.2)
   - `04-rencontre4.mdx:230` — expected ':' (l.1)
   - `04-rencontre4.mdx:1806` — expected an indented block after 'case' statement on line 2 (l.4)
   - `05-rencontre5.mdx:62` — expected an indented block after 'for' statement on line 1 (l.2)
   - `05-rencontre5.mdx:474` — expected an indented block after 'for' statement on line 1 (l.1)
   - `09-rencontre9.mdx:123` — expected an indented block after 'for' statement on line 1 (l.1)
   - `09-rencontre9.mdx:214` — expected 'else' after 'if' expression (l.1)
   - `09-rencontre9.mdx:775` — invalid syntax. Perhaps you forgot a comma? (l.6)
   - `09-rencontre9.mdx:1913` — expected an indented block after 'for' statement on line 1 (l.1)
   - `09-rencontre9.mdx:2033` — invalid syntax (l.1)
   - `10-rencontre10.mdx:474` — unexpected indent (l.1)
   - `10-rencontre10.mdx:1143` — invalid syntax. Perhaps you forgot a comma? (l.1)
   - `10-rencontre10.mdx:1161` — invalid syntax. Perhaps you forgot a comma? (l.1)
   - `10-rencontre10.mdx:1183` — invalid syntax. Perhaps you forgot a comma? (l.1)
   - `10-rencontre10.mdx:1215` — invalid syntax. Perhaps you forgot a comma? (l.1)
   - `10-rencontre10.mdx:1497` — invalid syntax. Perhaps you forgot a comma? (l.1)
   - `10-rencontre10.mdx:1552` — invalid syntax. Perhaps you forgot a comma? (l.1)
   - `10-rencontre10.mdx:1577` — invalid syntax. Perhaps you forgot a comma? (l.1)
5. **Blocs analysés partiellement** (10) : code valide suivi de lignes de sortie (par ex. emojis de `print`) ; seul le préfixe valide est compté.
6. **Type incertain ⚠** : les occurrences marquées « ⚠ » (crochets sur un nom qui ressemble à un DataFrame mais jamais assigné dans le bloc) sont comptées mais à vérifier — voir les fiches. Les méthodes à nom ambigu (`sum`, `mean`, `max`, `min`… également valables pour NumPy/listes) ne sont comptées comme Pandas que si l'objet provient d'un `pd.*`/DataFrame connu dans le même fichier de cours ; si le DataFrame est défini dans une page différente, l'appel est omis plutôt que deviné. Les chaînes de méthodes sont résolues par heuristique (ex. `.groupby(...).mean()` est classé « DataFrame.mean » pour la signature, alors que l'objet réel est un GroupBy).
7. **Code dynamique** (`getattr`, `eval`, `exec`) : `autocorrecteur.py:808` (getattr), `autocorrecteur.py:877` (getattr).
8. **Images / captures** : le dépôt contient 157 PNG (captures, schémas) dont le contenu n'a pas été lu ; un usage de Pandas/fichiers visible uniquement dans une image n'est pas compté.
9. **Prose** : les mentions de fonctions en texte courant (hors blocs de code) ne sont pas comptées, sauf le relevé séparé des mentions en code en ligne dans les énoncés (section 5).
10. **Exemples** : cités tels quels depuis les fichiers (fichier:ligne), non ré-exécutés ; plusieurs dépendent de fichiers de données absents. Dans les notebooks, la ligne est relative à la cellule. Signatures : issues de `inspect.signature` sur les versions indiquées ; pour les attributs/indexeurs, « propriété (pas de signature) ».
11. **Définition « Exercices »** : par fichiers distincts (comme demandé), et non par énoncé. Un fichier de rencontre contient de nombreux exercices.
