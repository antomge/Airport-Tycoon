/** Ce qui sort du jeu : l'avis du joueur, la page de confidentialité, et la nouvelle version. */
import { PRIVACY, SITE } from '../content/site.ts';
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

export function PrivacyLink({ id }: { id: 'legal.privacy' | 'legal.how' }) {
  const { lang, tr } = useEnv();
  return <a class="link" href={`${SITE}/${PRIVACY[lang]}`} target="_blank" rel="noopener">{tr(id)}</a>;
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
