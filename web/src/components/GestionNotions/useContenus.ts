import { useCallback, useEffect, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import type { Version } from "../Compte/contenuEnregistre";
import type { EcritureContenu } from "../Compte/services";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { notionsEnregistrees, retenirNotions, type NotionsCours } from "../Notions/notionsCours";
import { idQuestionnaire, RENCONTRES_QUESTIONNAIRE, RENCONTRES_TRACES } from "../Notions/sources";
import type { TracesRencontre } from "../TraceInteractive/cours";
import { retenirTraces, tracesEnregistrees } from "../TraceInteractive/version";
import type { Questionnaire } from "../ValidationConnaissances/types";
import { retenirVersion, versionEnregistree } from "../ValidationConnaissances/version";
import type { aEnregistrer, Contenus } from "./rangement";

interface Lus {
  contenus: Contenus;
  /** Heure de chaque version lue; clé : « collection/id ». */
  bases: ReadonlyMap<string, number>;
}

/** Notions, questionnaires et traces du cours, lus à l'ouverture et enregistrés ensemble (tout ou rien). */
export function useContenus(identifiant: string): {
  contenus: Contenus | null;
  erreur: string | null;
  recharger: () => void;
  /** `contenus` : enregistrés; `erreur` : rien ne l'est. */
  enregistrer: (changes: ReturnType<typeof aEnregistrer>) => Promise<{ contenus: Contenus } | { erreur: string }>;
} {
  const [lus, setLus] = useState<Lus | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [jeton, setJeton] = useState(0);
  useEffect(() => {
    let annule = false;
    setErreur(null);
    Promise.all([
      notionsEnregistrees(true),
      Promise.all(RENCONTRES_QUESTIONNAIRE.map(async (r) => [r, await versionEnregistree(idQuestionnaire(r), true)] as const)),
      Promise.all(RENCONTRES_TRACES.map(async (r) => [r, await tracesEnregistrees(idQuestionnaire(r), true)] as const)),
    ]).then(
      ([notions, questionnaires, traces]) => {
        if (annule) return;
        const bases = new Map([[`notionsCours/${notions.contenu.id}`, notions.majLe]]);
        for (const [, v] of questionnaires) bases.set(`questionnaires/${v.contenu.id}`, v.majLe);
        for (const [, v] of traces) bases.set(`tracesCours/${v.contenu.id}`, v.majLe);
        setLus({
          contenus: { notions: notions.contenu, questionnaires: new Map(questionnaires.map(([r, v]) => [r, v.contenu])), traces: new Map(traces.map(([r, v]) => [r, v.contenu])) },
          bases,
        });
      },
      (e) => !annule && setErreur(signalerErreur("gestionNotions.ouvrir", e, { annonce: false })),
    );
    return () => {
      annule = true;
    };
  }, [jeton]);

  const enregistrer = async ({ notions, questionnaires, traces }: ReturnType<typeof aEnregistrer>): Promise<{ contenus: Contenus } | { erreur: string }> => {
    if (!lus) return { erreur: "Les notions ne sont pas encore lues." };
    // Un document à écrire, et sa version à garder en mémoire une fois enregistrée.
    const documents: { ecriture: EcritureContenu; retenir: (majLe: number, majPar: string) => void }[] = [];
    const ajouter = <T extends { id: string }>(collection: EcritureContenu["collection"], contenu: T, retenir: (v: Version<T>) => void) =>
      documents.push({
        ecriture: { collection, id: contenu.id, donnees: JSON.stringify(contenu), base: lus.bases.get(`${collection}/${contenu.id}`) ?? null },
        retenir: (majLe, majPar) => retenir({ contenu, majLe, majPar }),
      });
    if (notions) ajouter<NotionsCours>("notionsCours", notions, retenirNotions);
    for (const [, q] of questionnaires) ajouter<Questionnaire>("questionnaires", q, retenirVersion);
    for (const [, t] of traces) ajouter<TracesRencontre>("tracesCours", t, retenirTraces);
    if (!documents.length) return { contenus: lus.contenus };
    try {
      const r = await (await chargerServices()).enregistrerContenus(documents.map((d) => d.ecriture), identifiant);
      if ("conflit" in r) {
        return {
          erreur: `${r.conflit?.majPar ?? "Un·e collègue"} a enregistré des notions, des questions ou des traces pendant tes modifications : rien n'a été enregistré. Note tes changements (bouton « Voir »), puis recharge la page pour partir de sa version.`,
        };
      }
      const bases = new Map(lus.bases);
      r.enregistres.forEach((v, i) => {
        const { ecriture, retenir } = documents[i];
        bases.set(`${ecriture.collection}/${ecriture.id}`, v.majLe);
        retenir(v.majLe, v.majPar);
      });
      const contenus: Contenus = {
        notions: notions ?? lus.contenus.notions,
        questionnaires: new Map([...lus.contenus.questionnaires, ...questionnaires]),
        traces: new Map([...lus.contenus.traces, ...traces]),
      };
      setLus({ contenus, bases });
      return { contenus };
    } catch (e) {
      return { erreur: signalerErreur("gestionNotions.enregistrer", e, { annonce: false }) };
    }
  };
  return { contenus: lus?.contenus ?? null, erreur, recharger: useCallback(() => setJeton((j) => j + 1), []), enregistrer };
}
