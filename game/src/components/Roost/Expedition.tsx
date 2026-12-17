import { LightRoute } from './LightTable';
import { PiecePortrait } from './PiecePortrait';
import { useEffect, useMemo, useState } from 'react';
import { painting } from '../ModCard/illustration';
import { modifiers, offer } from './hand';
import {
  ArrowRight,
  ChevronRight,
  CornerDownLeft,
  Crown,
  Eye,
  Feather,
  Grid2x2,
  Hourglass,
  Skull,
  Swords,
  Wheat,
  type LucideIcon,
} from 'lucide-react';
import { playCardFlip, playClick } from '../../sound';
import { startBattle } from './battle';
import {
  courierOffer,
  courierPrice,
  gainsXP,
  reserveCharge,
  canUpgrade,
  deals,
  district,
  enter,
  launch,
  note,
  route,
  spec,
  type Run,
  type Stop,
} from './campaign';
import { Portrait } from './Cast';
import { glyph } from './Library';
import { heroes, districts, stops, modes, goals } from './lore';
import { challenges, rivals } from './winter';
import type { Battle, Goal } from './types';
import RouteMap from './RouteMap';
import s from './Roost.module.css';
import e from './Expedition.module.css';

type Scout = { step: number; choice: number };
type Props = {
  r: Run;
  commit: (r: Run) => void;
  inspect: (id: string) => void;
  inventory: (open: boolean) => void;
};

// The same opening used by draft, before the player changes formation or adds
// cards. Concealed opponents stay anonymous, even on the scouting board.
function Miniature({ b }: { b: Battle }) {
  return (
    <svg
      viewBox={`0 0 ${b.w * 12} ${b.h * 12}`}
      className={e.board}
      role="img"
      aria-label={`Opening formation, ${b.w} by ${b.h}. Your flock in ivory, rivals in red.`}
    >
      {Array.from({ length: b.w * b.h }, (_, i) => {
        if (b.holes.includes(i)) return null;
        const x = i % b.w,
          y = Math.floor(i / b.w);
        const piece = b.units.find((p) => p.at === i);
        const target = b.targets.includes(i);
        const wall = b.terrain[i] === 'wall';
        const marked = piece && !piece.hidden && piece.id === b.mark;
        return (
          <g key={i} transform={`translate(${x * 12},${y * 12})`}>
            <rect
              width="11.5"
              height="11.5"
              rx="1"
              fill={
                wall
                  ? '#090916'
                  : target
                    ? '#24716b'
                    : b.danger.includes(i)
                      ? '#963c27'
                      : (x + y) % 2
                        ? '#333247'
                        : '#585265'
              }
            />
            {wall && <path d="M2 2l8 8M2 10l8-8" stroke="#978eac" />}
            {b.bread.includes(i) && <path d="M6 2L10 6 6 10 2 6Z" fill="#ffce52" />}
            {piece && (
              <>
                <circle
                  cx="5.75"
                  cy="5.75"
                  r={marked ? 5 : 4.4}
                  fill={piece.enemy ? '#8e261d' : '#ffe9bd'}
                  stroke={marked ? '#fff280' : piece.enemy ? '#ff8470' : '#fff7de'}
                  strokeWidth={marked ? 1.4 : 0.5}
                />
                <text
                  x="5.75"
                  y="8.35"
                  fontWeight="bold"
                  fontSize="7.6"
                  fontFamily="serif"
                  textAnchor="middle"
                  fill={piece.enemy ? '#fff2c8' : '#15172a'}
                >
                  {piece.hidden ? '?' : glyph[piece.kind]}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Stat({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span>
      <Icon size={16} aria-hidden />
      {children}
    </span>
  );
}

function Market({ run, node }: { run: Run; node: Stop }) {
  const focus = node.kind === 'nest' ? run.squad.find(gainsXP) : run.squad.find((u) => u.kind !== 'king');
  const offers = deals({ ...run, phase: 'shop', spent: [] }, focus?.id ?? run.squad[1]?.id);
  const reserve = run.winter?.marketVersion === 2 && !run.winter.chargedDistricts?.includes(district(run));
  const letter = node.kind === 'mystery',
    sacrifice = node.kind === 'statue';
  return (
    <>
      <p>{node.event !== undefined ? note(run) : stops[node.kind as keyof typeof stops][1]}</p>
      <div className={e.offers}>
        {offers.map((o) => (
          <div key={o.id} data-costly={o.cost > run.crumbs || !!o.blocked || undefined}>
            <span>{o.title}</span>
            <b>{sacrifice ? 'One bird' : o.cost ? o.cost + ' crumbs' : 'Free'}</b>
            {(letter ||
              sacrifice ||
              o.id === 'retire' ||
              o.id === 'swap' ||
              o.title.startsWith('Cursed')) && <p>{o.desc}</p>}
            {o.blocked && <p className={e.lock}>{o.blocked}</p>}
          </div>
        ))}
      </div>
      {reserve && offers.some((o) => o.cost > 0) && (
        <p className={s.forecast}>
          Wallet · {run.crumbs} crumbs. The Bell courier costs {courierPrice(run)} at the boss.
        </p>
      )}
      {sacrifice && run.winter && (
        <p className={s.forecast}>{run.blessings}/2 sacrifices for Empty Sky. Sacrifices are permanent.</p>
      )}
    </>
  );
}

function BattleInfo({ run, node, b }: { run: Run; node: Stop; b: Battle }) {
  const bonus = node.challenge === undefined ? null : challenges[node.challenge];
  const boss = node.kind === 'boss';
  const rival = node.rival;
  const neutral =
    rival !== undefined && !run.winter?.allies.includes(rival) && !run.winter?.foes.includes(rival);
  const base = 12 + (node.elite ? 18 : 0) + (boss ? 28 : 0);
  const mark = b.units.find((p) => p.id === b.mark && !p.hidden);
  return (
    <>
      <p className={e.objective}>
        {node.fugitive
          ? 'Hit the silver thief three times. Each hit triggers a teleport.'
          : (boss ? districts[district(run)][2] : b.objective).replace(/\.$/, '')}
        {mark && !node.fugitive && <b> · {mark.hp} HP</b>}
      </p>
      <div className={e.stats}>
        <Stat icon={Grid2x2}>
          {b.w}×{b.h}
        </Stat>
        <Stat icon={Swords}>{b.units.filter((p) => p.enemy).length} foes</Stat>
        <Stat icon={Hourglass}>
          {b.limit} {node.kind === 'survive' ? 'waves' : 'turns'}
        </Stat>
        <Stat icon={Wheat}>{base} base</Stat>
        <Stat icon={Feather}>{node.elite ? 3 : 1}</Stat>
      </div>
      {node.elite && (
        <strong className={e.elite}>
          <Skull size={16} aria-hidden />
          Elite guard · +18 crumbs included
        </strong>
      )}
      {bonus && (
        <div className={e.trial}>
          <b>Optional · {bonus.task}</b> +{bonus.crumbs} crumbs &amp; 3 feathers.
          {(run.winter?.elites.length ?? 0) < 3 && <span> Belfry key {run.winter?.elites.length}/3</span>}
        </div>
      )}
      {rival !== undefined && !neutral && <p className={s.forecast}>{note(run).split(' Bonus · ')[0]}</p>}
      {node.fugitive && <p className={s.forecast}>Unlock Moonstone pieces. {note(run)}</p>}
      {boss && b.bossPreview && <p className={s.forecast}>{b.bossPreview}</p>}
      {b.warning && !boss && !bonus && <p className={s.forecast}>{b.warning}</p>}
    </>
  );
}

export function Expedition({ r, commit, inspect, inventory }: Props) {
  const [preview, scout] = useState<Scout | null>(null);
  const d = district(r),
    zone = districts[d];
  const rows = route(r);
  const run = useMemo(() => {
    if (!preview) return r;
    const passed = rows.slice(r.step, preview.step).filter((row) => row[0].kind in goals).length;
    return { ...r, ...preview, wager: false, wins: r.wins + passed };
  }, [r, preview]);
  const node = rows[run.step][run.choice];
  const shop = node.kind in stops;
  const b = useMemo(() => (shop ? null : startBattle(spec(run))), [run, shop]);
  // Fetch only the current five paintings while the player studies the table.
  // Never warm alternate previews or compete with a metered connection.
  useEffect(() => {
    if (!b || preview || !navigator.onLine) return;
    const link = (navigator as Navigator & {
      connection?: { type?: string; saveData?: boolean; effectiveType?: string };
    }).connection;
    if (link?.saveData || link?.type === 'cellular' || link?.effectiveType?.includes('2g')) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) return;
      const sheets = new Set(offer(b).map((id) => painting('MOD-' + modifiers[id][3])[0]));
      for (const url of sheets) {
        const picture = new Image();
        picture.fetchPriority = 'low';
        picture.src = url;
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [b, preview]);
  const districtLabel = r.winter?.detour
    ? 'Secret district'
    : r.mode === 'campaign'
      ? 'District ' + (r.chapter + 1) + ' / 6'
      : modes[r.mode][0];
  const next = rows[run.step + 1];
  const rival = shop || node.rival === undefined ? '' : rivals[node.rival].name;
  const category = shop
    ? node.event !== undefined
      ? 'Sealed letter'
      : 'Rest stop'
    : node.kind === 'boss'
      ? 'District boss'
      : goals[node.kind as Goal][0];
  const upcoming = next
    ? null
    : r.winter?.detour
      ? 'Return to the main route'
      : r.mode !== 'campaign'
        ? r.mode === 'endless'
          ? 'Continue through the city'
          : 'End of run'
        : !r.winter
          ? 'District finale'
          : r.chapter === 5
            ? 'Council of flocks'
            : r.chapter === 0
              ? 'Underground or Glasshouse'
              : r.chapter === 2
                ? 'Neon Alley or Night Ferry'
                : districts[r.winter.route[r.chapter + 1]][0];
  const select = (choice: number) => {
    playClick();
    scout(null);
    if (r.choice !== choice) commit({ ...r, choice });
  };
  const look = (step: number, choice: number) => {
    playClick();
    scout({ step, choice });
  };
  const back = () => {
    playClick();
    scout(null);
  };
  const courier = !preview ? courierOffer(r) : undefined;
  const penalty = Math.floor((courier?.after ?? r.crumbs) / 2);
  return (
    <section className={`${s.explore} ${e.expedition}`}>
      <div className={`${s.map} ${e.route}`}>
        <RouteMap
          rows={rows}
          current={r.step}
          path={r.path}
          selected={r.choice}
          onSelect={select}
          district={d}
          preview={preview}
          onScout={look}
          onReturn={back}
        />
      </div>
      <div className={`${s.panel} ${e.panel}`} data-preview={preview ? 'yes' : undefined}>
        <div className={`${s.landscape} ${e.scene}`}>
          <div className={s.rival}>
            <Portrait id={d + 8} />
          </div>
          <div className={e.place}>
            <small>
              {districtLabel} · {r.wins} wins
            </small>
            <b>{zone[0]}</b>
            <span>
              <Crown size={15} aria-hidden /> {zone[1]}
            </span>
          </div>
        </div>
        <div className={e.details} aria-live="polite">
          <div className={e.title}>
            <div>
              <small>
                {preview ? 'Preview' : 'Now'} · Sector {run.step + 1}
                {rival ? ' · ' + rival : ''}
                {category !== node.title ? ' · ' + category : ''}
              </small>
              <h2>{node.title}</h2>
            </div>
            {b && <Miniature b={b} />}
          </div>
          {b ? <BattleInfo run={run} node={node} b={b} /> : <Market run={run} node={node} />}
        </div>
        {courier && (
          <label className={s.bet + ' ' + e.wager + ' ' + e.courier} data-bet={courier.reserved}>
            <input
              type="checkbox"
              checked={courier.reserved}
              disabled={!courier.affordable}
              onChange={(ev) => {
                playClick();
                commit(reserveCharge(r, ev.target.checked));
              }}
            />
            <span>
              <b>Bell courier · {courier.price} crumbs</b> +1 {heroes[r.hero][1]} charge for this attempt
              only.{' '}
              {courier.reserved
                ? courier.after + ' left.'
                : !courier.affordable
                  ? courier.price - r.crumbs + ' short.'
                  : 'Once per district.'}
            </span>
          </label>
        )}
        {preview ? (
          <p className={e.hint}>
            <Eye size={16} aria-hidden />
            Based on your current flock. Finish sector {r.step + 1} first.
          </p>
        ) : (
          !shop && (
            <label className={`${s.bet} ${e.wager}`} data-bet={r.wager}>
              <input
                type="checkbox"
                checked={r.wager}
                onChange={(ev) => commit({ ...r, wager: ev.target.checked })}
              />
              <span>
                <b>Wager · Double battle pay</b> on a win with no casualties. Otherwise lose half your bank (
                <em>{penalty} crumbs</em>).
              </span>
            </label>
          )
        )}
        {preview ? (
          <button className={s.gold} onClick={back}>
            <CornerDownLeft size={18} />
            Back to sector {r.step + 1}
          </button>
        ) : (
          <button
            className={s.gold}
            onClick={() => {
              inspect('');
              playCardFlip();
              const arrival = enter(r);
              commit(arrival.phase === 'duel' && d >= 8 ? launch(arrival) : arrival);
            }}
          >
            {shop ? 'Visit' : node.kind === 'boss' ? 'Face the boss' : 'Start battle'}
            {courier?.reserved && ' · Pay ' + courier.price}
            <ArrowRight size={18} />
          </button>
        )}
        <div className={e.ahead}>
          <small>{next ? 'Scout next' : 'After this'}</small>
          {next ? (
            next.map((n, choice) => (
              <button key={n.id} onClick={() => look(run.step + 1, choice)}>
                {n.title}
                <ChevronRight size={13} aria-hidden />
              </button>
            ))
          ) : (
            <span>{upcoming}</span>
          )}
        </div>
        <button
          className={`${s.pieces} ${e.roster}`}
          aria-label="Manage flock"
          onClick={() => inventory(true)}
        >
          {r.squad.map((u) => (
            <span key={u.id} data-ready={canUpgrade(u)} data-rest={r.injured.includes(u.id)}>
              <PiecePortrait unit={u} />
            </span>
          ))}
          <small>{r.squad.some(canUpgrade) ? '✦ Upgrade ready' : 'Manage flock'}</small>
        </button>
        <LightRoute r={r} />
      </div>
    </section>
  );
}
