import React from 'react';
import Admonition from '@theme-original/Admonition';
import BlocEpinglable from '@site/src/components/AideMemoire/BoutonEpingler';
import AncreActivite from '@site/src/components/Exercices/AncreActivite';
import EtatExercice, { useNotionsEnHaut } from '@site/src/components/Exercices/EtatExercice';

function AdmonitionTypee(props) {
  // Types "no title"
  if (props.type === 'note-nt') {
    return <Admonition {...props} type="note" title="" />;
  }
  if (props.type === 'info-nt') {
    return <Admonition {...props} type="info" title="" />;
  }
  if (props.type === 'tip-nt') {
    return <Admonition {...props} type="tip" title="" />;
  }
  if (props.type === 'warning-nt') {
    return <Admonition {...props} type="warning" title="" />;
  }
  if (props.type === 'danger-nt') {
    return <Admonition {...props} type="danger" title="" />;
  }

  return <Admonition {...props} />;
}

/** Note « Notions visées » d'un exercice : masquée quand ses notions sont déjà affichées au-dessus du bloc. */
function NoteNotions({notionsDe, ...props}) {
  return useNotionsEnHaut(notionsDe) ? null : <AdmonitionWrapper {...props} />;
}

export default function AdmonitionWrapper({amId, exerciceId, notionsDe, ...props}) {
  // notionsDe : note « Notions visées » de cet exercice (ajouté par plugins/exercices/remark.js)
  if (notionsDe) return <NoteNotions notionsDe={notionsDe} amId={amId} exerciceId={exerciceId} {...props} />;
  // amId : bloc épinglable dans l'aide-mémoire (ajouté par plugins/aide-memoire/remark.js)
  // exerciceId : bloc « Exercice - … » (ajouté par plugins/exercices/remark.js) : état de l'exercice au-dessus du bloc
  const contenu = !amId ? (
    <AdmonitionTypee {...props} />
  ) : (
    <BlocEpinglable amId={amId} type="admonition">
      <AdmonitionTypee {...props} />
    </BlocEpinglable>
  );
  if (!exerciceId) return contenu;
  return (
    <>
      <AncreActivite id={`exercice-${exerciceId}`} />
      <EtatExercice exerciceId={exerciceId} />
      {contenu}
    </>
  );
}
