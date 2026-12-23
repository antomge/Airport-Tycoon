/** La bulle de prise en main : posée dans la zone libre, elle désigne le vrai bouton sans rien recouvrir. */
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { GUIDE_END, guideCue, type Cue } from './guide.ts';
import { useEnv, useShown } from './env.ts';
import { measureInsets } from './layout.ts';
import { Icon } from './parts.tsx';
import type { TabId } from './tabs.ts';

const GAP = 12;
/** la bulle suit son bouton : la liste défile, un repère change de fiche, un panneau finit de glisser */
const FOLLOW_MS = 200;
/** place qu'il faut au bouton de la petite action, marges comprises */
const ACTION_ROOM = 74;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface GuideProps { tab: TabId; step: number; calm: boolean; onSkip(): void; onOk(): void }

export function Guide(props: GuideProps) {
  const { store } = useEnv(), { tab, step } = props;
  const none = { text: null, target: '', ok: false };
  const cue = useShown<Cue | typeof none>(store, (v) => guideCue(v, step, tab) ?? none)!;
  return cue.text ? <Bubble {...props} cue={cue} /> : null;
}

function Bubble({ cue, step, calm, onSkip, onOk }: GuideProps & { cue: Cue }) {
  const { tr } = useEnv();
  const bubble = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), placed = useRef('');
  const target = cue.target;

  const place = () => {
    const box = bubble.current, halo = ring.current, root = box?.closest<HTMLElement>('.ui');
    if (!box || !halo || !root) return;
    const el = root.querySelector<HTMLElement>(`[data-guide="${target}"]`), all = root.getBoundingClientRect();
    const r = el?.getBoundingClientRect(), list = el?.closest('.list')?.getBoundingClientRect();
    if (!r || (r.width === 0 && r.height === 0)) {
      box.hidden = halo.hidden = true;
      placed.current = '';
      return;
    }
    if (box.hidden) box.hidden = false;
    const free = measureInsets(root), w = box.offsetWidth, h = box.offsetHeight;
    const key = [r.left, r.top, r.width, r.height, all.width, all.height, w, h, ...Object.values(free)].map(Math.round).join();
    if (key === placed.current) return;
    placed.current = key;

    // Le bouton peut être sorti de la liste en défilant : la bulle reste, l'anneau s'efface.
    halo.hidden = !!list && (r.top < list.top - 8 || r.bottom > list.bottom + 8);
    const x = r.left + r.width / 2 - all.left, y = r.top + r.height / 2 - all.top;
    halo.style.transform = `translate(${Math.round(r.left - all.left)}px, ${Math.round(r.top - all.top)}px)`;
    halo.style.width = `${Math.round(r.width)}px`;
    halo.style.height = `${Math.round(r.height)}px`;

    const left = free.left + GAP, right = all.width - free.right - GAP, top = free.top + GAP, bottom = all.height - free.bottom - GAP;
    const side = x > all.width - free.right ? 'right' : x < free.left ? 'left' : y > all.height - free.bottom ? 'bottom' : 'top';
    const across = side === 'left' || side === 'right';
    const bx = side === 'right' ? right - w : side === 'left' ? left : clamp(x - w / 2, left, right - w);
    // Sur les côtés, la bulle suit le bouton mais ne passe pas sur le bandeau du haut.
    const hud = root.querySelector('[data-part="hud"]')?.getBoundingClientRect();
    const under = !!hud && bx + w > hud.left - all.left && bx < hud.right - all.left;
    const by = side === 'bottom' ? bottom - h : side === 'top' ? top : clamp(y - h / 2, under ? top : GAP, all.height - GAP - h);
    box.dataset.side = side;
    // Le bouton de la petite action se pose à l'autre bout de la zone libre. Sans la place, il attend la fin de la bulle.
    const above = by - free.top, below = all.height - free.bottom - by - h, stage = box.parentElement;
    stage?.toggleAttribute('data-low', above > below);
    stage?.toggleAttribute('data-full', Math.max(above, below) < ACTION_ROOM);
    // Une flèche prend le relais quand la bulle est loin du bouton.
    halo.dataset.far = String(side === 'bottom' && r.top - all.top - bottom > 96);
    box.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`;
    box.style.setProperty('--tail', `${Math.round(across ? clamp(y - by, 24, h - 24) : clamp(x - bx, 24, w - 24))}px`);
  };

  const latest = useRef(place);
  latest.current = place;
  useLayoutEffect(place);
  useEffect(() => {
    const again = () => latest.current(), timer = setInterval(again, FOLLOW_MS), stage = bubble.current?.parentElement;
    window.addEventListener('scroll', again, true);
    window.addEventListener('resize', again);
    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', again, true);
      window.removeEventListener('resize', again);
      stage?.removeAttribute('data-low');
      stage?.removeAttribute('data-full');
    };
  }, []);
  // Amène une seule fois le bouton à l'écran, puis laisse le joueur défiler.
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(`[data-guide="${target}"]`), row = el?.closest<HTMLElement>('.row') ?? (el?.closest('.list') && el);
    row?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [target]);

  return (
    <>
      <div class="ring" ref={ring} hidden aria-hidden="true"><i class="corners" /><i class="arrow" /></div>
      <div class="bubble" ref={bubble} hidden role="region" aria-label={tr('tuto.label')}>
        <div class="bubble-in px">
          <Icon name="team" size={48} />
          <p aria-live="polite">{tr(cue.text)}</p>
          <div class="bubble-foot">
            <span class="steps">
              {step < GUIDE_END && <><span class="sr">{tr('tuto.step', { n: step + 1 })}</span>
                {Array.from({ length: GUIDE_END }, (_, n) => <i key={n} data-on={n <= step || undefined} aria-hidden="true" />)}</>}
            </span>
            {step < GUIDE_END && <button type="button" class="link" onClick={onSkip}>{tr('tuto.skip')}</button>}
            {cue.ok && <button type="button" class="btn px sun" onClick={onOk}>{tr('tuto.ok')}</button>}
          </div>
        </div>
        <i class="tail" aria-hidden="true" />
      </div>
    </>
  );
}
