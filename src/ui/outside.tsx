/** Ce qui sort du jeu : l'avis du joueur, les pages à lire, et la nouvelle version. */
import { PRIVACY, SITE, TERMS } from '../content/site.ts';
import { useEnv } from './env.ts';
import { opinionMail } from './opinion.ts';
import { Button, Icon } from './parts.tsx';

/** Un vrai lien : le téléphone ouvre la messagerie, sur un e-mail déjà commencé. */
export function OpinionLink({ onAsk }: { onAsk(): void }) {
  const { lang, about, tr } = useEnv();
  return (
    <a class="auto-card px opinion" href={opinionMail(lang, about)} onClick={onAsk}>
      <Icon name="mail" />
      <span><b>{tr('opinion.go')}</b><small>{tr('opinion.text')}</small></span>
      <i class="to-right" aria-hidden="true" />
    </a>
  );
}

export function PageLink({ id }: { id: 'legal.privacy' | 'legal.how' | 'legal.terms' }) {
  const { lang, tr } = useEnv();
  return <a class="link" href={`${SITE}/${(id === 'legal.terms' ? TERMS : PRIVACY)[lang]}`} target="_blank" rel="noopener">{tr(id)}</a>;
}

/** Sur téléphone, recharger la page rouvrirait la même version : la nouvelle est dans le magasin. */
export function UpdateText() {
  const { pocket, tr } = useEnv();
  return <>{tr(pocket ? 'newer.textStore' : 'newer.text')}</>;
}
export function UpdateButton() {
  const { pocket, tr } = useEnv();
  return <Button onClick={() => (pocket ? pocket.update() : window.location.reload())}>{tr(pocket ? 'newer.goStore' : 'newer.go')}</Button>;
}
