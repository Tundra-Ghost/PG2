// Enamel, reflected sky, rim light, deep sky and secondary pigment.
// The first eight plates share a brass inlay. The dealer has oil-slick foil.
const pigments = [
  ['#fa3625', '#ff912b', '#fff391', '#67102f', '#ff426f'],
  ['#138277', '#29f7b3', '#d9ffac', '#092435', '#c787ff'],
  ['#6b29cf', '#cb65ff', '#ffddff', '#271955', '#ff3965'],
  ['#ed553f', '#ffbd59', '#fff6b1', '#a22252', '#ff93aa'],
  ['#344dc7', '#7696ff', '#9bedff', '#152456', '#ffd580'],
  ['#055fa9', '#1fffea', '#d7ffff', '#101679', '#e776ff'],
  ['#c67a0d', '#ffbe39', '#fffbac', '#6a2d43', '#73f5e2'],
  ['#027873', '#74d4c9', '#fff1a5', '#174253', '#ff774b'],
  ['#752ddf', '#80ecff', '#fff7c0', '#331874', '#ff5dda'],
];

export const ink = '#090b22';
export const ivory = '#fff3cb';
export const bronze = '#884024';
export const ochre = '#df9f56';

export function plate(i: number, prefix: string, calm: boolean) {
  const [hue, sky, light, shade, accent] = pigments[i];
  const url = (name: string) => 'url(#' + prefix + name + ')';
  const use = (name: string, transform: string, fill?: string, opacity?: number, key?: number) => (
    <use key={key} href={'#' + prefix + name} transform={transform} opacity={opacity} fill={fill} />
  );
  return {
    i,
    prefix,
    hue,
    sky,
    light,
    shade,
    accent,
    url,
    use,
    gold: url('gold'),
    flame: url('rim'),
    lacquer: url('lacquer'),
    motion: (animation: string) => (calm ? undefined : 'arcana-' + animation),
  };
}
export type Plate = ReturnType<typeof plate>;

export function Etchings({ p }: { p: Plate }) {
  const { i, prefix, hue, sky, light, shade, accent, url, gold } = p;
  const black = i === 1 || i === 2 || i === 8;
  const pale = i === 3 || i === 6;
  const foil =
    i === 8
      ? ['#eefbff', '#66ffdf', '#9d73ff', '#ffc9f1', '#e18eff', '#88f6ff', '#fffac7']
      : [ivory, '#f7bf65', '#ae5d29', '#ffeb98', '#fff8ce', '#dc9b49', '#7b301f'];
  const gradients: Record<string, string[]> = {
    gold: foil,
    rim: [light, sky, hue, shade],
    jewel: [ivory, accent, hue, shade, ink],
    enamel: [ivory, sky, hue, shade],
    lacquer: [sky, hue, shade, ink, ink],
    velvet: [accent, shade, ink],
    steel: ['#ffffff', '#93aff5', '#524478', ink, ink],
    ash: ['#5089ab', '#362e58', '#15122d', ink],
    crown: pale
      ? ['#fffbee', '#ffdcaf', '#cd9390', '#62456b', '#322749']
      : black
        ? [sky, '#456699', '#20324f', '#15152f', ink]
        : [light, '#accce9', '#6974a2', '#34395f', ink],
    cheek: pale
      ? ['#fff7ca', '#edb18d', '#895a7a', '#422e58']
      : black
        ? ['#394a73', '#1c2243', ink]
        : ['#9aa5cf', '#4f5484', '#181f41'],
    gloss: ['#87ffff', '#198ba0', '#743fad', '#fe60a6', '#6d287b', '#141639'],
    prism: ['#a8ffe5', '#2390b6', '#313873', '#974cb2', '#ffd9aa'],
    iris:
      i === 8 || i === 3 || i === 1
        ? [ivory, sky, '#0cd5db', '#3541a4']
        : ['#fffbb5', '#ffcf46', '#ff5612', '#871529'],
  };
  return (
    <defs>
      {Object.entries(gradients).map(([name, colors]) => {
        const downward = name === 'gold' || name === 'gloss' || name === 'iris';
        const backwards = name === 'lacquer' || name === 'prism';
        return (
          <linearGradient
            key={name}
            id={prefix + name}
            x1={backwards ? '1' : '0'}
            y1={name === 'iris' ? '1' : '0'}
            x2={downward ? '0.15' : backwards ? '0' : '1'}
            y2={name === 'iris' ? '0' : '1'}
          >
            {colors.map((color, j) => (
              <stop key={j} offset={j / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        );
      })}
      <radialGradient id={prefix + 'sky'} cy="47%" r="64%">
        <stop stopColor={sky} />
        <stop offset=".39" stopColor={hue} />
        <stop offset=".73" stopColor={shade} />
        <stop offset="1" stopColor={ink} />
      </radialGradient>
      <radialGradient id={prefix + 'aura'}>
        <stop stopColor={light} />
        <stop offset=".25" stopColor={sky} stopOpacity=".72" />
        <stop offset="1" stopColor={hue} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={prefix + 'fire'}>
        <stop stopColor="#fff" />
        <stop offset=".12" stopColor={light} />
        <stop offset=".38" stopColor={sky} stopOpacity=".5" />
        <stop offset="1" stopColor={sky} stopOpacity="0" />
      </radialGradient>
      <pattern
        id={prefix + 'hatch'}
        width="3"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(32)"
      >
        <path stroke={ink} strokeWidth=".8" d="M0 0v6" />
      </pattern>
      <pattern id={prefix + 'windows'} width="7" height="19" patternUnits="userSpaceOnUse">
        <path d="M0 0h1v5H0zM4 5h1v7H4zM1 15h1v3H1z" fill={light} />
      </pattern>
      <g id={prefix + 'cab'}>
        <path d="M0 -14 10 -2 8 7 0 14 -8 7 -10 -2Z" fill={ink} stroke={gold} strokeWidth="2" />
        <path d="M0 -12 8 -2 6 6 0 12 -6 6 -8 -2Z" fill={url(i === 3 || i === 6 ? 'jewel' : 'enamel')} />
        <path d="M0 -11 -3 0 0 11 4 -1Z" fill={light} />
        <path d="M0 -11 -8 -2 -3 0ZM0 11 4 -1 7 0 5 6Z" fill="#fff" opacity=".68" />
        <path d="M-4 -9v7m-4 -4h7" stroke="#fff" />
      </g>
      <path id={prefix + 'star'} d="M0 -19Q1 -1 11 0Q1 1 0 19Q-1 1 -11 0Q-1 -1 0 -19" />
      <path
        id={prefix + 'dove'}
        d="M-21 5 -17 3Q-14 -1 -10 2Q-5 2 -10 -5L-15 -18 -11 -16 -11 -19Q-1 -13 0 -4Q5 -12 17 -14L14 -11 20 -12Q12 -3 5 0L3 4 13 7 14 12 11 14Q7 8 -4 8Q-11 8 -14 5Z"
      />
      <g id={prefix + 'vane'}>
        <path
          d="M0 0 Q-14 14 -7 42L-4 46 -6 45Q-5 61 2 82Q10 54 9 34L5 38 9 31Q10 9 0 0"
          fill={ink}
          stroke={ink}
        />
        <path d="M0 0Q-10 17 -5 41L-3 44 -4 43Q-5 51 2 78L1 23Z" fill={url('ash')} />
        <path d="M0 0Q6 25 1 72L3 57 6 42 3 47 8 35 4 38 8 29Q9 13 0 0" fill={url('prism')} />
        <path d="M1 4 0 65 -4 54 -4 56 1 77 1 50 7 39 2 45Z" fill={sky} opacity=".68" />
      </g>
      <g id={prefix + 'pinion'}>
        <path
          d="M0 0Q-15 12 -9 38L-6 40 -8 40Q-6 61 2 82Q13 59 12 36L8 39 12 31Q12 10 0 0"
          fill={url('steel')}
          stroke={ink}
          strokeWidth="1.6"
        />
        <path d="M-8 15Q0 33 1 77Q7 58 10 41L3 49 9 37 3 39 10 29Q10 20 0 10" fill={url('ash')} />
        <path d="M-3 10Q2 45 1 74L3 52 9 42 3 49 2 42 8 32 1 39" fill={sky} />
        <path d="M0 75Q-7 49 -7 41L0 48 -9 34Q-7 52 0 75" fill={gold} />
      </g>
      <g id={prefix + 'lace'}>
        <path
          fill={gold}
          d="M0 0C4 19 13 33 28 28C40 24 35 9 26 14C22 16 27 22 29 17C34 22 26 23 23 20C16 12 33 7 36 16C45 40 4 37 0 0M8 12Q16 24 22 23Q18 20 16 15Q16 10 9 8L12 12Z"
        />
        <path stroke={gold} fill="none" d="M-2 1Q11 45 41 31M11 4Q24 11 33 6Q44 1 42 17" />
        <circle cx="23" cy="26" r="2" fill={light} />
      </g>
    </defs>
  );
}
