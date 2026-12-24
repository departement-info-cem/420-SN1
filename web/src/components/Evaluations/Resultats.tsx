/**
 * Onglet « Résultats » (maquettes 12 à 14) : la clé privée collée déchiffre les soumissions DANS CE NAVIGATEUR
 * (gardée en mémoire seulement, oubliée au rechargement de la page). Notes automatiques recalculées avec le corrigé,
 * correction manuelle des codes à écrire, ajustement des notes (re-chiffrées puis ré-enregistrées), export XLSX
 * (matricule, note, commentaire : note de chaque élément) pour l'importation dans LÉA.
 */
import React, { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import { telechargerXlsx } from "../Enseignant/xlsx";
import { chiffrer, dechiffrer, empreinteClePrivee, ErreurCle, importerClePrivee } from "./chiffrement";
import { bilan, detailNotes, formaterNote, lireNote, type Bilan } from "./correction";
import { LectureElement } from "./Lecture";
import type { PropsOnglet } from "./PageEnseignant";
import { libelleGenre, texteMd } from "./Saisie";
import { EtiquetteNature } from "./Seance";
import { elementVu, matriculeDe, nombreVersions, type ContenuEvaluation, type CorrectionElement, type Corrige, type DonneesSoumission, type Soumission } from "./types";
import styles from "./Evaluations.module.css";

/** Clé privée en mémoire pour la durée de la page (jamais enregistrée). */
let cleEnMemoire: { cle: CryptoKey; empreinte: string } | null = null;

const dateHeure = (ms: number) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));

interface Copie {
  soumission: Soumission;
  donnees: DonneesSoumission | null;
  erreur?: string;
  bilan: Bilan | null;
  nom: string;
}

export default function OngletResultats(props: PropsOnglet): JSX.Element {
  const [cle, setCle] = useState(cleEnMemoire);
  if (!cle) return <Deverrouiller {...props} onCle={(c) => setCle((cleEnMemoire = c))} />;
  return (
    <ListeResultats
      {...props}
      clePrivee={cle}
      verrouiller={() => {
        cleEnMemoire = null;
        setCle(null);
      }}
    />
  );
}

function Deverrouiller({ cle, onCle }: PropsOnglet & { onCle: (c: { cle: CryptoKey; empreinte: string }) => void }): JSX.Element {
  const [pem, setPem] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const valider = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const privee = await importerClePrivee(pem);
      const empreinte = await empreinteClePrivee(privee);
      setPem("");
      onCle({ cle: privee, empreinte });
    } catch (e) {
      setErreur(e instanceof ErreurCle ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  };
  return (
    <section className={clsx(styles.carte, styles.carteDeverrouiller)} aria-labelledby="deverrouiller-titre">
      <h2 id="deverrouiller-titre">Déverrouille tes résultats</h2>
      <label className={styles.champ}>
        <span className={styles.libelle}>Colle ta clé privée (PEM), depuis ton gestionnaire de secrets</span>
        <textarea className={styles.zoneCle} rows={6} placeholder="-----BEGIN PRIVATE KEY-----" value={pem} onChange={(e) => setPem(e.target.value)} spellCheck={false} />
      </label>
      <p>
        Clé actuelle : empreinte <code>{cle.empreinte}</code>, publiée le {dateHeure(cle.creeLe)}.
      </p>
      <p className={styles.discret}>Le déchiffrement se fait dans ce navigateur. La clé n'est ni envoyée ni enregistrée : elle est oubliée au rechargement de la page.</p>
      <button type="button" className="button button--primary" disabled={!pem.trim() || enCours} onClick={() => void valider()}>
        {enCours ? "Vérification…" : "Déverrouiller"}
      </button>
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
    </section>
  );
}

function ListeResultats({
  services,
  courriel,
  cle: cleActuelle,
  clePrivee: cle,
  verrouiller,
}: PropsOnglet & { clePrivee: { cle: CryptoKey; empreinte: string }; verrouiller: () => void }): JSX.Element {
  const [liste, setListe] = useState<{ id: string; contenu: ContenuEvaluation }[]>([]);
  const [choisie, setChoisie] = useState<string>("");
  const [copies, setCopies] = useState<Copie[] | null>(null);
  const [corrige, setCorrige] = useState<Corrige>({ elements: {} });
  const [groupe, setGroupe] = useState<string>("");
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    void services.listerContenus().then((l) => setListe(l.sort((a, b) => a.id.localeCompare(b.id, "fr", { numeric: true }))));
  }, [services]);

  const charger = useCallback(
    async (id: string) => {
      setCopies(null);
      setErreur(null);
      try {
        const [soumissions, cor] = await Promise.all([services.lireSoumissions(courriel, id), services.lireCorrige(id)]);
        const c = cor ?? { elements: {} };
        setCorrige(c);
        const identites = await services.lireIdentites(soumissions.map((s) => s.courriel));
        const lues = await Promise.all(
          soumissions.map(async (s): Promise<Copie> => {
            const i = identites.get(s.courriel);
            const nom = i?.nom ? `${i.nom}, ${i.prenom ?? ""}` : "";
            try {
              const d = await dechiffrer<DonneesSoumission>(s.donnees, cle.cle);
              return { soumission: s, donnees: d, bilan: bilan(d.snapshot.elements, c.elements, d.reponses, d.correction, d.variante), nom };
            } catch (e) {
              return { soumission: s, donnees: null, erreur: e instanceof Error ? e.message : String(e), bilan: null, nom };
            }
          }),
        );
        lues.sort((a, b) => (a.nom || a.soumission.courriel).localeCompare(b.nom || b.soumission.courriel, "fr"));
        setCopies(lues);
      } catch (e) {
        setErreur(e instanceof Error ? e.message : String(e));
      }
    },
    [services, courriel, cle],
  );

  useEffect(() => {
    if (choisie) void charger(choisie);
  }, [choisie, charger]);

  const contenu = liste.find((x) => x.id === choisie)?.contenu;
  const groupes = useMemo(() => [...new Set((copies ?? []).map((c) => c.soumission.groupe))].sort(), [copies]);
  const visibles = (copies ?? []).filter((c) => !groupe || c.soumission.groupe === groupe);
  const lisibles = visibles.filter((c) => c.bilan);
  const aCorriger = lisibles.filter((c) => c.bilan!.aCorriger > 0);
  const completes = lisibles.filter((c) => c.bilan!.aCorriger === 0);
  const max = lisibles[0]?.bilan?.max ?? 0;
  const moyenne = completes.length ? completes.reduce((s, c) => s + c.bilan!.total, 0) / completes.length : null;

  const exporter = () => {
    if (!contenu) return;
    if (aCorriger.length && !window.confirm(`${aCorriger.length} copie(s) ont encore des codes à écrire non corrigés : ils compteront pour 0. Exporter quand même ?`)) return;
    const lignes = [
      ["matricule", "note", "Commentaire"],
      ...lisibles.map((c) => [matriculeDe(c.soumission.courriel), String(Math.round(c.bilan!.total * 100) / 100), detailNotes(c.bilan!)]),
    ];
    telechargerXlsx(`notes-${choisie}${groupe ? `-${groupe}` : ""}.xlsx`, choisie, lignes, [1]);
  };

  const enregistrerCorrection = async (copie: Copie, correction: Record<string, CorrectionElement>) => {
    if (!copie.donnees) return;
    const maCle = await services.lireCle(courriel);
    if (!maCle) throw new Error("Ta clé publique est introuvable.");
    const donnees: DonneesSoumission = { ...copie.donnees, correction, corrigeLe: Date.now(), corrigePar: courriel };
    await services.majSoumission(copie.soumission.id, await chiffrer(donnees, maCle.jwk));
    setCopies((cs) =>
      (cs ?? []).map((c) =>
        c.soumission.id === copie.soumission.id ? { ...c, donnees, bilan: bilan(donnees.snapshot.elements, corrige.elements, donnees.reponses, correction, donnees.variante) } : c,
      ),
    );
  };

  const indexOuverte = visibles.findIndex((c) => c.soumission.id === ouverte);
  if (ouverte && indexOuverte >= 0) {
    const copie = visibles[indexOuverte];
    const suivanteACorriger = visibles.find((c, i) => i > indexOuverte && c.bilan && c.bilan.aCorriger > 0) ?? visibles.find((c) => c !== copie && c.bilan && c.bilan.aCorriger > 0);
    return (
      <CorrectionCopie
        key={copie.soumission.id}
        copie={copie}
        corrige={corrige}
        titre={contenu?.titre ?? choisie}
        position={`Copie ${indexOuverte + 1} / ${visibles.length}`}
        precedente={indexOuverte > 0 ? () => setOuverte(visibles[indexOuverte - 1].soumission.id) : undefined}
        suivante={indexOuverte < visibles.length - 1 ? () => setOuverte(visibles[indexOuverte + 1].soumission.id) : undefined}
        prochaineACorriger={suivanteACorriger ? () => setOuverte(suivanteACorriger.soumission.id) : undefined}
        retour={() => setOuverte(null)}
        enregistrer={(c) => enregistrerCorrection(copie, c)}
      />
    );
  }

  return (
    <div className={styles.pile}>
      {/* Une ancienne clé reste acceptée (anciennes soumissions), mais l'écart doit se voir. */}
      {cle.empreinte !== cleActuelle.empreinte && (
        <p className={styles.bandeauAttention} role="alert">
          <strong>Tu as collé une ancienne clé</strong> (empreinte {cle.empreinte}). Ta clé actuelle, publiée le {dateHeure(cleActuelle.creeLe)}, a
          l'empreinte {cleActuelle.empreinte} : les soumissions reçues depuis ne se lisent qu'avec sa clé privée. Clique sur « Verrouiller », puis
          colle la bonne clé.
        </p>
      )}
      <div className={styles.barreOutils}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Évaluation</span>
          <select value={choisie} onChange={(e) => setChoisie(e.target.value)}>
            <option value="">Choisis une évaluation…</option>
            {liste.map(({ id, contenu: c }) => (
              <option key={id} value={id}>
                {c.titre} ({id})
              </option>
            ))}
          </select>
        </label>
        {groupes.length > 1 && (
          <div className={styles.pastilles} role="group" aria-label="Groupe">
            <button type="button" aria-pressed={!groupe} className={clsx(styles.pastille, !groupe && styles.pastilleActive)} onClick={() => setGroupe("")}>
              Tous mes groupes
            </button>
            {groupes.map((g) => (
              <button key={g} type="button" aria-pressed={groupe === g} className={clsx(styles.pastille, groupe === g && styles.pastilleActive)} onClick={() => setGroupe(g)}>
                Groupe {g}
              </button>
            ))}
          </div>
        )}
        <span className={styles.espace} />
        <span className={styles.pastilleEnClasse + " " + styles.pastilleContexte}>
          🔓 Déverrouillé · {cle.empreinte}
          <button type="button" className="button button--sm button--link" onClick={verrouiller}>
            Verrouiller
          </button>
        </span>
      </div>
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
      {!choisie ? (
        <p className={styles.discret}>Choisis une évaluation pour voir les copies chiffrées pour toi (toutes tes séances, rattrapages compris).</p>
      ) : copies === null ? (
        <p>Déchiffrement des copies…</p>
      ) : (
        <>
          <div className={styles.grilleStats4}>
            <div className={clsx(styles.stat, styles.stat_vert)}>
              <div className={styles.statValeur}>{visibles.length}</div>
              <div className={styles.statTitre}>Soumissions</div>
              <div className={styles.discret}>{contenu && <EtiquetteNature nature={contenu.nature} />}</div>
            </div>
            <div className={clsx(styles.stat, styles.stat_jaune)}>
              <div className={styles.statValeur}>{aCorriger.length}</div>
              <div className={styles.statTitre}>Copies à corriger</div>
              <div className={styles.discret}>Codes à écrire sans note</div>
            </div>
            <div className={clsx(styles.stat, styles.stat_bleu)}>
              <div className={styles.statValeur}>
                {moyenne === null ? "—" : formaterNote(moyenne)} / {formaterNote(max)}
              </div>
              <div className={styles.statTitre}>Moyenne provisoire</div>
              <div className={styles.discret}>Sur les copies entièrement corrigées</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statValeur}>{lisibles.reduce((s, c) => s + c.bilan!.ajustees, 0)}</div>
              <div className={styles.statTitre}>Notes ajustées</div>
              <div className={styles.discret}>Note automatique remplacée</div>
            </div>
          </div>
          <section className={styles.carte} aria-labelledby="copies-titre">
            <div className={styles.entete}>
              <h2 id="copies-titre">Copies</h2>
              <div className={styles.actionsLigne}>
                <button type="button" className="button button--secondary" disabled={!aCorriger.length} onClick={() => aCorriger[0] && setOuverte(aCorriger[0].soumission.id)}>
                  Prochaine copie à corriger
                </button>
                <button type="button" className="button button--primary" disabled={!lisibles.length} onClick={exporter}>
                  Exporter pour LÉA (XLSX)
                </button>
              </div>
            </div>
            {aCorriger.length > 0 && (
              <p className={styles.bandeauAttention}>
                {aCorriger.length} copie(s) ont des codes à écrire non corrigés : l'export les compterait à 0. Le fichier contient trois colonnes :{" "}
                <code>matricule</code>, <code>note</code> et <code>Commentaire</code> (la note de chaque question).
              </p>
            )}
            {contenu?.nature === "formative" && <p className={styles.discret}>Évaluation formative : elle ne compte pas dans la note, mais tu peux quand même exporter.</p>}
            <div className={styles.tableauDefilant}>
              <table className={styles.tableau}>
                <thead>
                  <tr>
                    <th>Matricule</th>
                    <th>Étudiant·e</th>
                    <th>Groupe</th>
                    <th>Soumis</th>
                    <th className={styles.droite}>Questions</th>
                    <th className={styles.droite}>Traces</th>
                    <th className={styles.droite}>Codes</th>
                    <th className={styles.droite}>Total / {formaterNote(max)}</th>
                    <th>
                      <span className={styles.invisible}>Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((c) => {
                    const somme = (t: string) => {
                      const ns = c.bilan?.elements.filter((n) => n.type === t) ?? [];
                      if (!ns.length) return "—"; // aucun élément de ce type dans l'évaluation
                      if (ns.some((n) => n.retenue === null)) return <span className={styles.etiquetteACorriger}>À corriger</span>;
                      return `${formaterNote(ns.reduce((s, n) => s + (n.retenue ?? 0), 0))} / ${formaterNote(ns.reduce((s, n) => s + n.max, 0))}`;
                    };
                    return (
                      <tr key={c.soumission.id}>
                        <td className={styles.mono}>{matriculeDe(c.soumission.courriel)}</td>
                        <td>{c.nom || "—"}</td>
                        <td>{c.soumission.groupe}</td>
                        <td>
                          {dateHeure(c.soumission.soumisLe)}
                          {c.donnees?.mode === "cloture" ? " · clôture" : ""}
                        </td>
                        {c.bilan ? (
                          <>
                            <td className={styles.droite}>{somme("question")}</td>
                            <td className={styles.droite}>{somme("trace")}</td>
                            <td className={styles.droite}>{somme("code")}</td>
                            <td className={clsx(styles.droite, styles.gras)}>
                              {formaterNote(c.bilan.total)}
                              {c.bilan.aCorriger ? " + ?" : ""}
                            </td>
                            <td className={styles.droite}>
                              <button type="button" className="button button--sm button--link" onClick={() => setOuverte(c.soumission.id)}>
                                {c.bilan.aCorriger ? "Corriger" : "Revoir"}
                              </button>
                            </td>
                          </>
                        ) : (
                          <td colSpan={5} className={styles.texteAttention}>
                            {c.erreur}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {!visibles.length && (
                    <tr>
                      <td colSpan={9} className={styles.discret}>
                        Aucune soumission chiffrée pour toi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function CorrectionCopie({
  copie,
  corrige,
  titre,
  position,
  precedente,
  suivante,
  prochaineACorriger,
  retour,
  enregistrer,
}: {
  copie: Copie;
  corrige: Corrige;
  titre: string;
  position: string;
  precedente?: () => void;
  suivante?: () => void;
  prochaineACorriger?: () => void;
  retour: () => void;
  enregistrer: (c: Record<string, CorrectionElement>) => Promise<void>;
}): JSX.Element {
  const d = copie.donnees!;
  const [saisies, setSaisies] = useState<Record<string, { points: string; commentaire: string }>>(() =>
    Object.fromEntries(d.snapshot.elements.map((e) => [e.id, { points: d.correction?.[e.id]?.points == null ? "" : String(d.correction[e.id].points).replace(".", ","), commentaire: d.correction?.[e.id]?.commentaire ?? "" }])),
  );
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, setEnCours] = useState(false);

  const correction = useMemo(() => {
    const c: Record<string, CorrectionElement> = {};
    for (const [id, s] of Object.entries(saisies)) {
      const n = lireNote(s.points);
      if ((n !== null && !Number.isNaN(n)) || s.commentaire.trim()) c[id] = { points: n !== null && !Number.isNaN(n) ? n : null, ...(s.commentaire.trim() ? { commentaire: s.commentaire.trim() } : {}) };
    }
    return c;
  }, [saisies]);
  const b = bilan(d.snapshot.elements, corrige.elements, d.reponses, correction, d.variante);
  const invalides = d.snapshot.elements.filter((e) => {
    const n = lireNote(saisies[e.id]?.points ?? "");
    return n !== null && (Number.isNaN(n) || n > e.points);
  });

  const sauver = async (ensuite?: () => void) => {
    if (invalides.length) return setMessage({ type: "erreur", texte: `Note invalide pour : ${invalides.map((e) => e.id).join(", ")} (nombre entre 0 et le maximum).` });
    setEnCours(true);
    setMessage(null);
    try {
      await enregistrer(correction);
      setMessage({ type: "ok", texte: "Correction enregistrée (copie re-chiffrée)." });
      ensuite?.();
    } catch (e) {
      setMessage({ type: "erreur", texte: e instanceof Error ? e.message : String(e) });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className={styles.pile}>
      <nav className={styles.discret} aria-label="Fil d'Ariane">
        <button type="button" className={styles.lienBouton} onClick={retour}>
          Résultats
        </button>{" "}
        › {titre} › {copie.nom || matriculeDe(copie.soumission.courriel)}
      </nav>
      <div className={styles.entete}>
        <div>
          <h2 className={styles.titreSection}>
            {copie.nom || "—"} <span className={styles.discret}>· {matriculeDe(copie.soumission.courriel)} · groupe {copie.soumission.groupe}</span>
          </h2>
          <p className={styles.discret}>
            Soumise le {dateHeure(d.soumisLe)}
            {d.mode === "cloture" ? " par la clôture" : ""}
            {d.variante !== undefined && nombreVersions(d.snapshot.elements) > 1 ? ` · version ${d.variante + 1}` : ""} · contenu tel qu'au moment de l'évaluation
          </p>
        </div>
        <div className={styles.actionsLigne}>
          <button type="button" className="button button--sm button--secondary" onClick={precedente} disabled={!precedente}>
            ‹ Précédente
          </button>
          <span>{position}</span>
          <button type="button" className="button button--sm button--secondary" onClick={suivante} disabled={!suivante}>
            Suivante ›
          </button>
        </div>
      </div>
      <div className={styles.dispositionCorrection}>
        <div className={styles.pile}>
          {d.snapshot.elements.map((e, i) => {
            const n = b.elements[i];
            const s = saisies[e.id] ?? { points: "", commentaire: "" };
            const maj = (x: Partial<typeof s>) => setSaisies((p) => ({ ...p, [e.id]: { ...s, ...x } }));
            return (
              <section key={e.id} className={clsx(styles.carte, e.type === "code" && n.retenue === null && styles.carteACorriger, n.ajustee && styles.carteAjustee)}>
                <div className={styles.entete}>
                  <h3>
                    {i + 1} · {libelleGenre(e)} <span className={styles.discret}>· {e.id}</span>
                  </h3>
                  <label className={styles.notePoints}>
                    {n.auto !== null && <span className={n.ajustee ? styles.barre : styles.discret}>Auto {formaterNote(n.auto)}</span>}
                    <input
                      aria-label={`Points, élément ${i + 1}`}
                      value={s.points}
                      placeholder={n.auto !== null ? formaterNote(n.auto) : "?"}
                      inputMode="decimal"
                      onChange={(ev) => maj({ points: ev.target.value })}
                    />
                    <span>/ {formaterNote(e.points)}</span>
                  </label>
                </div>
                {e.type === "question" && n.exacte !== undefined && (
                  <p className={n.exacte ? styles.texteSucces : styles.texteAttention}>{n.exacte ? "Réponse correcte" : "Réponse refusée automatiquement"}</p>
                )}
                {elementVu(e, d.variante).enonce && <div className={styles.enonce}>{texteMd(elementVu(e, d.variante).enonce!)}</div>}
                <LectureElement element={e} reponse={d.reponses[e.id]} corrige={corrige.elements[e.id]} variante={d.variante} pourEnseignant />
                <label className={styles.champ}>
                  <span className={styles.libelle}>Commentaire (pour toi, non montré à l'étudiant·e)</span>
                  <textarea rows={2} value={s.commentaire} onChange={(ev) => maj({ commentaire: ev.target.value })} />
                </label>
              </section>
            );
          })}
        </div>
        <aside className={clsx(styles.carte, styles.resumeNote)} aria-labelledby="note-titre">
          <h3 id="note-titre" className={styles.surtitre}>
            Note
          </h3>
          <div className={styles.noteGeante}>
            {formaterNote(b.total)}
            {b.aCorriger ? " + ?" : ""} <span className={styles.discret}>/ {formaterNote(b.max)}</span>
          </div>
          <p className={styles.discret}>
            {b.aCorriger ? `${b.aCorriger} élément(s) à corriger. ` : ""}
            {b.ajustees ? `${b.ajustees} note(s) ajustée(s) : la note automatique reste visible, barrée.` : "Laisse un champ vide pour garder la note automatique."}
          </p>
          <button type="button" className="button button--primary" disabled={enCours} onClick={() => void sauver(prochaineACorriger ?? suivante)}>
            {prochaineACorriger ? "Enregistrer et copie suivante à corriger" : "Enregistrer et copie suivante"}
          </button>
          <button type="button" className="button button--secondary" disabled={enCours} onClick={() => void sauver()}>
            Enregistrer
          </button>
          {message && (
            <p className={message.type === "ok" ? styles.succesBloc : styles.erreurBloc} role={message.type === "ok" ? "status" : "alert"}>
              {message.texte}
            </p>
          )}
          <p className={styles.discret}>🔒 La copie est re-chiffrée avec ta clé publique avant l'enregistrement.</p>
        </aside>
      </div>
    </div>
  );
}
