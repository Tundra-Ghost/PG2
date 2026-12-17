import { useRef, useState } from 'react';
import { Check, KeyRound, LockKeyhole, X } from 'lucide-react';
import { useModalSheet } from '../../a11y/useModalSheet';
import { lots, nextMissing, stock, type Curio } from './stock';
import { redeem, useCabinet, sessionOnly } from './counter';
import { useChimes } from './chimes';
import { Relic } from './Relic';
import Balance from './Balance';
import s from './Shop.module.css';

export default function Shop({ id, exit }: { id: Curio; exit: () => void }) {
  const dialog = useModalSheet(true, exit, { restore: false });
  const page = useRef<HTMLDivElement>(null);
  const [lot, pick] = useState(id);
  const [turn, setTurn] = useState(0);
  const [hint, clarify] = useState(false);
  const [heist, play] = useState(false);
  const found = useCabinet();
  const chime = useChimes();
  const item = stock[lot];
  const next = nextMissing(lot, found);
  const opened = found.has(lot);
  function wind() {
    chime(lot);
    redeem(lot);
    setTurn((n) => n + 1);
  }
  function change(what: Curio) {
    pick(what);
    setTurn(0);
    clarify(false);
    chime('latch');
    if (page.current) page.current.scrollTop = 0;
  }
  function mode(on: boolean) {
    play(on);
    chime('latch');
    if (page.current) page.current.scrollTop = 0;
    dialog.current?.querySelector('h2')?.focus({ preventScroll: true });
  }
  return (
    <div className={s.backdrop} onClick={exit}>
      <div
        className={s.shop}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pawn-shop-title"
        ref={dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <small>
              After hours · {found.size} / {lots.length}
            </small>
            <h2 id="pawn-shop-title" tabIndex={-1}>
              {heist ? 'The perfect lift' : 'The Pawn Shop'}
            </h2>
          </div>
          <button type="button" aria-label="Leave pawn shop" onClick={exit}>
            <X size={21} />
          </button>
        </header>
        <div className={s.page} ref={page}>
          {heist ? (
            <Balance back={() => mode(false)} />
          ) : (
            <>
              <div className={s.showcase}>
                <div className={s.dome} data-active={turn > 0 || undefined}>
                  <div className={s.ornament}>
                    <Relic id={lot} active={turn > 0} turn={turn} />
                  </div>
                  <span>{item.weight}</span>
                </div>
                <div className={s.receipt}>
                  <small>
                    Lot {String(lots.indexOf(lot) + 1).padStart(2, '0')} · {item.weight}{' '}
                    {item.weight === 1 ? 'gram' : 'grams'}
                  </small>
                  <h3>{item.name}</h3>
                  <p role="status">
                    {turn === 0
                      ? item.ticket
                      : lot === 'die' && turn % 7 === 0
                        ? 'Forty-two. We seem to have mislaid the question.'
                        : item.reveal}
                  </p>
                  <button className={s.action} type="button" onClick={wind}>
                    <KeyRound size={18} />
                    {item.action}
                  </button>
                </div>
              </div>
              <div className={s.lots} role="group" aria-label="Collected curios">
                {lots.map((key) => (
                  <button
                    type="button"
                    key={key}
                    disabled={key !== id && !found.has(key)}
                    aria-label={found.has(key) ? stock[key].name : key === id ? item.name : 'Missing curio'}
                    aria-pressed={key === lot}
                    onClick={() => change(key)}
                  >
                    {found.has(key) || id === key ? <Relic small id={key} /> : <LockKeyhole size={17} />}
                    {found.has(key) && <Check className={s.check} size={14} />}
                  </button>
                ))}
              </div>
              {!opened ? (
                <p className={s.note}>Work the mechanism to keep this curio.</p>
              ) : next ? (
                <div className={s.hint}>
                  <p role="status">
                    <strong>Next hallmark</strong> {hint ? stock[next].place : stock[next].clue}
                  </p>
                  <button type="button" onClick={() => clarify(!hint)}>
                    {hint ? 'Clue' : 'Where?'}
                  </button>
                </div>
              ) : (
                <button type="button" className={s.vault} onClick={() => mode(true)}>
                  <LockKeyhole size={18} />
                  Try the vault
                </button>
              )}
              <footer>
                {sessionOnly() ? 'Storage blocked · keep this tab open' : 'Your curios stay on this device'}
              </footer>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
