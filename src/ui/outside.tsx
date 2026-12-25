/** Ce qui sort du jeu : la page de confidentialité, et la nouvelle version. */
import { PRIVACY, SITE } from '../content/site.ts';
import { useEnv } from './env.ts';
import { Button } from './parts.tsx';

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
