import React from 'react';
import Admonition from '@theme-original/Admonition';
import BlocEpinglable from '@site/src/components/AideMemoire/BoutonEpingler';
import AncreActivite from '@site/src/components/Exercices/AncreActivite';
import EtatExercice from '@site/src/components/Exercices/EtatExercice';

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

export default function AdmonitionWrapper({amId, exerciceId, ...props}) {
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
