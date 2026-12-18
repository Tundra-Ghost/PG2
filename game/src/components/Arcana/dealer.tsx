import { ink, ivory, type Plate } from './plate';

function Card({ p, secret = false }: { p: Plate; secret?: boolean }) {
  const { gold, hue, sky, accent, url, use, motion } = p;
  return (
    <>
      <rect width="62" height="95" x="-31" y="-95" rx="4" fill={ink} stroke={ink} strokeWidth="7" />
      <rect
        width="62"
        height="95"
        x="-31"
        y="-95"
        rx="4"
        fill={secret ? url('prism') : url('lacquer')}
        stroke={secret ? ivory : gold}
        strokeWidth="2.7"
      />
      <path
        d="M-25 -80 -16 -89H16L25 -80V-15L16 -6H-16L-25 -15Z"
        fill={ink}
        stroke={secret ? ivory : accent}
        strokeWidth="1.7"
      />
      <path
        d="M0 -82 5 -60 22 -63 12 -49 20 -30 4 -34 0 -13 -6 -34 -20 -28 -10 -47 -19 -63 -5 -59Z"
        fill={secret ? gold : hue}
      />
      <path d="M0 -76 17 -48 0 -20 -17 -48Z" fill={ink} stroke={secret ? ivory : sky} strokeWidth="1.6" />
      {use('cab', 'translate(0 -48) scale(.98)')}
      {use('star', 'translate(-20 -80) scale(.31)', ivory)}
      {use('star', 'translate(20 -15) scale(.31)', ivory)}
      {secret && (
        <g className={motion('facets')}>
          <circle cy="-50" r="42" fill={url('aura')} />
          {use('star', 'translate(5 -52) scale(.86)', '#fff')}
        </g>
      )}
    </>
  );
}

export function dealer(p: Plate) {
  const { gold, light, sky, accent, url, use, motion } = p;
  return {
    behind: (
      <>
        <path
          d="M48 158 24 115 74 108 51 56 109 79 128 22 161 61 204 20 201 74 272 50 235 107 305 119 241 180 182 213Z"
          fill={ink}
          stroke={gold}
          strokeWidth="3.4"
        />
        <path
          d="M64 147 36 119 93 120 65 72 116 94 127 38 151 109 201 36 185 101 257 65 208 142 285 119 227 167Z"
          fill={url('prism')}
        />
        <path
          d="M82 156 60 125 86 132 85 91 132 113 129 68 166 116 195 62 193 132 228 102 202 150Z"
          fill={ink}
        />
        <g className={motion('drift')}>
          {use('cab', 'translate(113 64) rotate(-25) scale(.59)')}
          {use('cab', 'translate(212 59) rotate(18) scale(.63)')}
          {use('star', 'translate(79 107) scale(.58)', ivory)}
          {use('star', 'translate(234 105) scale(.65)', ivory)}
        </g>
      </>
    ),
    head: (
      <>
        <path
          d="M76 154 58 111 98 125 117 97 139 114 180 79 161 116Q222 119 239 78L223 130 252 96Q248 152 168 178L154 177 129 198 120 189 117 176 99 179 103 159Z"
          fill={url('prism')}
          stroke={ink}
          strokeWidth="3.7"
        />
        <path
          d="M80 139 106 134 117 115 130 134 206 122 218 113 205 144 236 123 190 165 166 153 135 182 110 157 88 151Z"
          fill={ink}
          stroke={gold}
          strokeWidth="2"
        />
        <path
          d="M100 144Q129 125 170 136Q122 182 100 144"
          fill={url('velvet')}
          stroke={gold}
          strokeWidth="2"
        />
        <path d="M106 145Q129 130 157 139Q127 170 106 145" fill={sky} />
        <path d="M108 144Q128 132 153 139Q131 164 108 144" fill="#fff" className={motion('oracle')} />
        <path d="M130 135 133 146 128 156 123 143Z" fill={ink} />
        <path d="M145 161 177 133 195 131 177 146 180 138Z" fill={accent} />
        {use('lace', 'translate(226 120) scale(-.98 .98)')}
        <path
          d="M79 139Q88 146 99 143M121 166 130 177 136 166 147 166"
          fill="none"
          stroke={light}
          strokeWidth="1.4"
        />
        <path d="M149 115 164 96 156 118 163 116 161 126 149 125 153 118Z" fill={light} />
        {use('cab', 'translate(118 114) rotate(-10) scale(.84)')}
        {use('cab', 'translate(203 156) rotate(24) scale(.94)')}
        <path
          d="M181 169Q207 206 204 168Q221 223 197 235Q200 202 171 167"
          fill="none"
          stroke={gold}
          strokeDasharray="3 2"
          strokeWidth="2"
        />
        {use('cab', 'translate(196 229) rotate(17) scale(.71)')}
        {use('star', 'translate(205 151) scale(.85)', ivory)}
      </>
    ),
    coat: (
      <>
        <path
          d="M29 204 76 235 66 201 130 298 242 166 262 198 282 160 306 227 331 249 323 441H0V267Z"
          fill={url('lacquer')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M9 244 56 265 31 200 69 226 121 301 101 308 4 277Z"
          fill={url('prism')}
          stroke={gold}
          strokeWidth="3"
        />
        <path d="M56 245 112 294 86 288 66 268 55 272 66 269Z" fill={ink} />
        <path
          d="M113 315 242 166 243 217 293 159 280 229 318 213 208 340 129 384Z"
          fill={url('prism')}
          stroke={gold}
          strokeWidth="3"
        />
        <path
          d="M131 318 231 188 217 237 267 214 283 191 255 266 287 237 151 354Z"
          fill={ink}
          stroke={accent}
          strokeWidth="1.5"
        />
        <path d="M150 309 221 227 198 273 260 231 234 264 242 266Z" fill={url('prism')} />
        {use('lace', 'translate(234 253) scale(-1.28 1.28) rotate(-5)')}
        <path
          d="M32 290Q50 340 128 310Q218 374 267 254M132 313Q221 396 298 252"
          fill="none"
          stroke={gold}
          strokeWidth="3.5"
          strokeDasharray="4 2"
        />
        {use('cab', 'translate(126 302) rotate(2) scale(1.9)')}
        <path d="M12 327Q29 270 76 291L59 275 79 276 44 239 58 272 26 251Z" fill={ink} />
        {use('lace', 'translate(35 262) scale(.87 .89)')}
        {use('star', 'translate(78 274) scale(.68)', ivory)}
        <g transform="translate(53 403) rotate(-5)">
          <g className={motion('sleight')}>
            <Card p={p} secret />
          </g>
        </g>
        <path d="M16 377 0 341V441H151L123 398Z" fill={url('ash')} />
        {[-19, -6, 7, 18, 28].map((d, j) =>
          use(
            'pinion',
            'translate(17 395) rotate(' + (d - 95) + ') scale(1.51 ' + (1.57 + j * 0.08) + ')',
            undefined,
            1,
            j,
          ),
        )}
        <path d="M0 336 27 380 43 367 81 446H0Z" fill={url('lacquer')} stroke={gold} strokeWidth="3" />
        {use('cab', 'translate(36 407) rotate(-31) scale(1.16)')}
        <g transform="translate(208 424)">
          {[-62, -45, -27, -9, 9, 27, 45, 62].map((a) => (
            <g key={a} transform={'rotate(' + a + ') translate(0 -18)'}>
              <Card p={p} />
            </g>
          ))}
        </g>
        {[-13, -3, 5].map((d, j) =>
          use(
            'pinion',
            'translate(292 436) rotate(' + (d + 110) + ') scale(1.62 ' + (1.83 - j * 0.18) + ')',
            undefined,
            1,
            j,
          ),
        )}
        <path
          d="M236 453 264 392 279 406 290 366 302 384 316 372 331 450Z"
          fill={url('prism')}
          stroke={gold}
          strokeWidth="3"
        />
        {use('cab', 'translate(282 413) rotate(19) scale(1.2)')}
      </>
    ),
  };
}
