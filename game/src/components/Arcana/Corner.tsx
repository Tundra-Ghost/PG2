import { useEffect, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { album, earned, useAlbum, witness } from './album';
import { SigilIcon } from '../Roost/SigilBadge';
import type { Battle } from '../Roost/types';
import type { Combo } from '../Roost/winterRules';
import s from './Corner.module.css';

export type Cover = { combo: Combo; trigger: HTMLButtonElement };
export type Invite = (cover: Cover) => void;

export function Corner({ battle, onOpen, calm }: { battle: Battle; onOpen: Invite; calm: boolean }) {
  const seal = witness(battle);
  const [fresh, setFresh] = useState(() => seal && !album.read().has(seal.id));
  useEffect(() => {
    if (seal) album.add(seal.id);
  }, [seal]);
  if (!seal) return null;
  return (
    <button
      className={s.corner}
      data-fresh={(fresh && !calm) || undefined}
      aria-label={(fresh ? 'New engraving • ' : 'Engraving • ') + seal.name}
      aria-haspopup="dialog"
      onClick={(e) => {
        setFresh(false);
        onOpen({ combo: seal.id, trigger: e.currentTarget });
      }}
    >
      <span>
        <SigilIcon id={seal.id} />
      </span>
      <b>{fresh ? 'New engraving' : seal.name}</b>
    </button>
  );
}

export function GuildEntry({ onOpen }: { onOpen: Invite }) {
  const copies = earned(useAlbum());
  if (!copies.length) return null;
  return (
    <button
      className={s.inscription}
      aria-haspopup="dialog"
      onClick={(e) => onOpen({ combo: copies[0].id, trigger: e.currentTarget })}
    >
      <Sparkles size={17} /> Guild engravings <strong>{copies.length} / 24</strong>
      <ChevronRight size={17} />
    </button>
  );
}
