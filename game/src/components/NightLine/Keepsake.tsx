import { memo, useId } from 'react';
import { strike, type Drawing } from './keepsakes/metal';
import { ticket, fare, signal, bell } from './keepsakes/station';
import { silver, ember, gilt } from './keepsakes/negatives';
import { east, west, windowGlass } from './keepsakes/light';
import { encore, nightline, extra } from './keepsakes/paper';
import { cabinet, aerial } from './keepsakes/machinery';
import s from './Keepsake.module.css';

const mural: Drawing = paint => (
  <g transform="rotate(-12 120 120)" stroke="#1c1521" strokeWidth="3">
    <rect x="55" y="49" width="130" height="158" rx="13" fill={paint('bronze')}/>
    <path d="M56 69H184V181H56Z" fill={paint('turquoise')}/>
    <path d="M60 102Q67 124 85 120C99 91 123 139 134 111L135 163Q109 184 84 148Z" fill={paint('brass')}/>
    <path d="M130 120Q117 79 146 86Q155 87 155 99L169 107 151 111Q159 158 125 161" fill={paint('brass')}/>
    <circle cx="143" cy="97" r="3" fill="#fff"/>
    <path d="M91 133Q100 149 122 124Q127 148 99 152Z" fill={paint('paper')}/>
    <ellipse cx="120" cy="51" rx="65" ry="20" fill={paint('chrome')}/>
    <ellipse cx="120" cy="52" rx="57" ry="13" fill={paint('turquoise')}/>
    <path d="M70 54Q74 108 80 93L84 66Q90 80 90 55" fill={paint('turquoise')} stroke="none"/>
    <path d="M51 93Q-6 163 62 196M187 87Q225 177 176 198" stroke={paint('brass')} strokeWidth="8" fill="none"/>
  </g>
);

const matinee: Drawing = paint => (
  <g stroke="#290f1d" strokeWidth="2.5">
    <path d="M140 115 Q105 165 176 177 Q200 185 225 201L215 232L189 210L163 214Q73 170 83 125" fill={paint('silk')}/>
    <circle cx="110" cy="110" r="94" fill={paint('steel')}/>
    <circle cx="110" cy="102" r="94" fill={paint('brass')}/>
    <circle cx="110" cy="102" r="86" fill={paint('bronze')} stroke={paint('edge')} strokeWidth="3"/>
    {Array.from({length:8},(_,i)=>(
      <g key={i} transform={'rotate('+i*45+' 110 102)'}>
        <path d="M87 39Q110 22 133 39L117 71H103Z" fill={paint('steel')} stroke={paint('brass')} strokeWidth="4"/>
        <circle cx="110" cy="40" r="5.5" fill={paint(i%2?'opal':'ruby')}/>
      </g>
    ))}
    <circle cx="110" cy="102" r="21" fill={paint('brass')}/>
    <circle cx="110" cy="102" r="15" fill={paint('ruby')}/>
    <path d="M103 89Q92 103 106 110L106 104Z" fill="#fff8e2" stroke="none"/>
  </g>
);

const mask: Drawing = paint => (
  <g transform="rotate(8 120 120)" stroke="#150d25" strokeWidth="3">
    <path d="M109 50Q92 2 59 18T8 15L15 52Q52 26 104 91M131 50Q148 2 181 18T232 15L225 52Q188 26 136 91" fill={paint('silk')}/>
    <path d="M12 49L70 76L102 71L120 43L138 71L170 76L228 49L212 119L179 173L140 156L120 223L100 156L61 173L28 119Z" fill={paint('brass')}/>
    <path d="M23 66L67 85L104 80L120 58L136 80L173 85L217 66L199 119L175 159L135 141L120 192L105 141L65 159L41 119Z" fill={paint('steel')}/>
    {[false,true].map(mirror=><g key={String(mirror)} transform={mirror?'translate(240) scale(-1 1)':undefined}>
      <path d="M44 92Q74 92 107 111Q64 148 44 92Z" fill={paint('opal')} stroke={paint('edge')}/>
      <path d="M76 98L86 113L76 121L66 107Z" fill="#0f1026" stroke="none"/>
      <path d="M39 119L66 148L87 136L66 156Z" fill={paint('brass')} stroke="none"/>
    </g>)}
    <path d="M120 64L137 97L120 124L103 97Z" fill={paint('brass')}/>
    <path d="M120 74L130 97L120 115L110 97Z" fill={paint('opal')} strokeWidth="1"/>
    <path d="M120 126L135 141L120 196L105 141Z" fill={paint('edge')}/>
    <path d="M120 128V188" stroke="#fff5c4"/>
  </g>
);

const aria: Drawing = paint => (
  <g stroke="#180b21" strokeWidth="3">
    <circle cx="120" cy="124" r="105" fill={paint('bronze')}/>
    <circle cx="120" cy="119" r="105" fill={paint('brass')}/>
    <circle cx="120" cy="119" r="98" fill={paint('steel')} stroke={paint('lip')}/>
    {['#ffd45a','#7abbff','#a483ea','#28c6aa','#f1759f','#e67c3b'].map((tone, i) => (
      <g key={tone} transform={'rotate(' + 60*i + ' 120 119)'}>
        <path d="M120 17Q49 51 120 111Q191 51 120 17Z" fill={paint('edge')}/>
        <path d="M120 27Q70 52 120 98Q170 52 120 27Z" fill={tone}/>
        <path d="M120 27L115 56L97 54M115 56L133 63L140 43M133 63L120 98M115 56L110 83" fill="none" strokeWidth="2"/>
        <path d="M117 32Q102 43 100 51L112 52Z" fill="#fffae9" opacity=".8" stroke="none"/>
        <circle cx="160" cy="50" r="9" fill={paint('opal')} stroke={paint('brass')}/>
      </g>
    ))}
    <circle cx="120" cy="119" r="47" fill={paint('brass')}/>
    <circle cx="120" cy="119" r="38" fill={paint('steel')}/>
    <path d="M92 138Q115 117 107 110L97 105L109 100C116 80 137 93 134 110Q132 124 148 136Q119 155 92 138Z" fill={paint('nickel')}/>
    <circle cx="119" cy="102" r="4" fill="#fcb846"/>
    <path d="M111 118Q117 125 130 116L136 131Q121 140 104 132Z" fill={paint('opal')} stroke="none"/>
    <path d="M43 64L46 77L59 80L46 83L43 96L40 83L27 80L40 77Z" stroke="none" fill="#fffbd2"/>
  </g>
);

const miniatures = {
  aria,
  mask,
  matinee,
  mural,
  ticket,
  silver,
  ember,
  gilt,
  signal,
  fare,
  east,
  west,
  encore,
  nightline,
  cabinet,
  extra,
  aerial,
  window: windowGlass,
  bell,
};
export type KeepsakeId = keyof typeof miniatures;
export const Keepsake = memo(function Keepsake({ item }: { item: KeepsakeId }) {
  const id = 'relic' + useId().replace(/[^\w-]/g, '') + '-';
  return (
    <svg
      className={s.relic}
      viewBox="-4 -4 248 248"
      focusable="false"
      aria-hidden="true"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {strike(miniatures[item], id)}
    </svg>
  );
});
