/** Petites pièces communes : icône, bouton, interrupteur, compteur. */
import type { ComponentChildren } from 'preact';
import type { AirportId, PlaneId } from '../sim/types.ts';
import { useEnv, useShown } from './env.ts';
import { counter, percent } from './format.ts';

/** le plus bel avion de chaque aéroport, pour le décor des fenêtres */
export const PLANE_OF: Record<AirportId, PlaneId> = { aerodrome: 'tourism', regional: 'turboprop', national: 'jet', international: 'widebody', hub: 'superjumbo', megahub: 'supersonic' };

/** L'image peut manquer ou arriver tard : sa place est réservée et rien ne bouge. */
export function Icon({ name, size = 32 }: { name: string; size?: 32 | 48 | 96 }) {
  const { icon } = useEnv();
  return (
    <span class={`ico i${size}`} aria-hidden="true">
      <img src={icon(name)} alt="" width={32} height={32} draggable={false}
        onLoad={(e) => { e.currentTarget.style.opacity = ''; }}
        onError={(e) => { e.currentTarget.style.opacity = '0'; }} />
    </span>
  );
}

/** Un gain en grand : de l'argent, ou des Ailes. */
export function Prize({ label, value, note, icon = 'coin', tone }: { label: string; value: string; note?: string; icon?: string; tone?: 'wings' }) {
  return <p class="prize px" data-tone={tone}><Icon name={icon} /><span><small>{label}</small><b>{value}</b>{note && <small>{note}</small>}</span></p>;
}

interface ButtonProps {
  tone?: 'sun' | 'plain' | 'danger';
  onClick(): void;
  children: ComponentChildren;
}
export function Button({ tone = 'sun', onClick, children }: ButtonProps) {
  return <button type="button" class={`btn px ${tone}`} onClick={onClick}>{children}</button>;
}

export function Switch({ icon, on, label, text, onPress }: { icon?: string; on: boolean; label: string; text: string; onPress(e: Event): void }) {
  return (
    <button type="button" role="switch" aria-checked={on} class="switch" onClick={onPress}>
      {icon && <span class="tile px"><Icon name={icon} size={48} /></span>}
      <span class="switch-text"><b>{label}</b><small>{text}</small></span>
      <span class="track px" aria-hidden="true"><i class="px" /></span>
    </button>
  );
}

/** Un volume, de 0 (silence) à 1, par pas de 10 %. Un vrai curseur du navigateur : le clavier et le lecteur d'écran le connaissent déjà. */
export function Volume({ icon, label, value, onChange }: { icon: string; label: string; value: number; onChange(value: number): void }) {
  const { lang, tr } = useEnv(), at = Math.round(value * 10), text = at ? percent(at / 10, lang) : tr('settings.mute');
  return (
    <label class="volume">
      <Icon name={icon} />
      <b>{label}</b>
      <span aria-hidden="true">{text}</span>
      <input type="range" min={0} max={10} step={1} value={at} aria-valuetext={text} style={{ '--part': `${at * 10}%` }}
        onInput={(e) => { const next = Number(e.currentTarget.value); if (next !== at) onChange(next / 10); }} />
    </label>
  );
}

/**
 * Le compteur d'argent. Lexend n'a pas de chiffres de même largeur : chaque chiffre reçoit sa propre case.
 * Il suit la boucle du jeu, dix fois par seconde au plus ; sa boîte est isolée du reste (voir .counter).
 */
export function Counter() {
  const { store, lang } = useEnv();
  const { text } = useShown(store, (v) => ({ text: counter(v.state.cash, lang) }))!;
  return (
    <span class="counter">
      {[...text].map((c, i) => <i key={i} class={c >= '0' && c <= '9' ? 'digit' : ''}>{c}</i>)}
    </span>
  );
}
