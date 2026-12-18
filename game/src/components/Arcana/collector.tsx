import { ink, ivory, ochre, bronze, type Plate } from './plate';

function Key({ p }: { p: Plate }) {
  const { gold, use } = p;
  return (
    <>
      <path d="M-4 12H4V58H17V65H12V71H17V80H-4Z" fill={gold} stroke={ink} strokeWidth="2.1" />
      <path d="M-9 14H9V22H-9Z" fill={gold} stroke={ink} strokeWidth="1.6" />
      <circle r="15" stroke={ink} strokeWidth="10" fill="none" />
      <circle r="15" stroke={gold} strokeWidth="6" fill="none" />
      {use('cab', 'scale(.68)')}
    </>
  );
}

function Cap({ p }: { p: Plate }) {
  return (
    <>
      <circle r="22" fill={bronze} stroke={ink} strokeWidth="3" />
      <circle r="21" stroke={ivory} strokeWidth="4" strokeDasharray="3 3" />
      <circle r="17" stroke={ochre} fill={p.accent} strokeWidth="3" />
      <path d="M0 -16 4 -5 16 -5 6 2 9 12 0 7 -9 12 -6 2 -16 -5 -4 -5Z" fill={ivory} />
    </>
  );
}

export function collector(p: Plate) {
  const { gold, sky, accent, url, use, motion } = p;
  return {
    behind: (
      <>
        <path
          d="M22 212Q18 168 48 161L129 156 230 142Q311 127 307 197L316 302 43 283Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M18 173Q31 155 54 156L91 160 59 176 19 190ZM207 162 282 140Q311 144 310 179L305 194 279 164 238 184Z"
          fill={url('rim')}
          stroke={ink}
          strokeWidth="2.3"
        />
        <path d="M255 196 301 176V207L257 236Z" fill={accent} />
        <g transform="translate(284 178) scale(.68)">
          <Cap p={p} />
        </g>
        <g transform="translate(259 183) rotate(19)">
          <g className={motion('keys')}>
            <Key p={p} />
          </g>
        </g>
      </>
    ),
    head: (
      <>
        <path
          d="M39 118Q127 139 182 100L211 179 287 147 221 117 187 94 91 108Z"
          fill={ink}
          stroke={gold}
          strokeWidth="2"
        />
        <path
          d="M81 113C75 68 107 26 141 54Q161 71 196 59Q214 78 209 118Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="3.5"
        />
        <path
          d="M91 77Q114 39 142 66Q158 82 174 70L152 91 142 79 123 84 131 69 116 70 112 87 112 65Z"
          fill={accent}
        />
        <path
          d="M85 94Q156 111 207 83L214 119 80 123Z"
          fill={url('lacquer')}
          stroke={gold}
          strokeWidth="2.3"
        />
        <path
          d="M41 91Q75 119 145 111L282 92 294 133Q284 180 189 131L145 116Q70 128 41 91Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="3"
        />
        <path
          d="M33 77Q97 121 186 98Q237 82 270 63L284 146Q267 94 163 117Q39 140 33 77Z"
          fill={url('rim')}
          stroke={ink}
          strokeWidth="4"
        />
        <path d="M39 86Q96 111 193 105Q114 123 65 111Z" fill={gold} />
        <path d="M220 98 268 70 275 113 267 93 260 98 238 91Z" fill={sky} />
        <path
          d="M44 92Q95 118 147 107M232 91Q265 81 269 109"
          stroke={ivory}
          strokeDasharray="3 2"
          strokeWidth="1.4"
          fill="none"
        />
        <path d="M79 109Q137 126 182 105L205 122 130 118 115 121 103 117Z" fill={ink} />
        <path
          d="M179 92Q196 36 236 37L220 54 228 52 208 73 219 68 198 95Z"
          fill={accent}
          stroke={ink}
          strokeWidth="2"
        />
        {use('pinion', 'translate(190 95) rotate(-131) scale(.74 1)')}
        <g transform="translate(187 98) rotate(16)">
          <Cap p={p} />
        </g>
        {use('cab', 'translate(68 107) rotate(-27) scale(.68)')}
        <path
          d="M230 141Q188 196 219 222L214 238 229 249 235 235Q198 200 233 146Z"
          fill={gold}
          stroke={ink}
          strokeWidth="2"
        />
        {use('cab', 'translate(225 235) rotate(-18) scale(.83)')}
        <path d="M153 167 166 147 159 164 174 156 144 179Z" fill={accent} />
      </>
    ),
    coat: (
      <>
        <path
          d="M39 228Q68 277 140 243L139 250 241 209 279 245 328 280V447H-7V302Z"
          fill={url('velvet')}
          stroke={ink}
          strokeWidth="4"
        />
        <path
          d="M28 270 71 291 235 232 263 249Q230 298 86 317L59 350 8 307Z"
          fill={accent}
          stroke={ink}
          strokeWidth="2"
        />
        <path
          d="M29 264Q120 339 184 241L174 267 248 212 233 247 215 249 190 282 153 283 130 300 74 301ZM32 300Q133 342 245 264L221 298 82 368 21 328Z"
          fill={url('velvet')}
        />
        <path d="M18 262Q112 291 226 229L186 255 194 236 145 273 121 269 101 281Z" fill={gold} />
        <path
          d="M-4 345 61 371 182 321 285 248 337 260V443H-6Z"
          fill={url('lacquer')}
          stroke={ink}
          strokeWidth="4"
        />
        <path d="M-4 357 65 392 168 361 144 392 242 337 232 361 321 294 332 449H-12Z" fill={ink} />
        <path d="M105 426 268 217 300 254 158 430Z" fill={url('ash')} stroke={gold} strokeWidth="3" />
        <path d="M176 375 234 276 238 308 262 269 275 274 244 321Z" fill={sky} />
        <path
          d="M19 363 43 365 44 369M153 410 266 259M189 355 207 334M231 308 277 241"
          fill="none"
          stroke={ivory}
          strokeDasharray="4 4"
          strokeWidth="1.85"
        />
        <path d="M36 295Q86 305 102 302L60 314 70 326Z" fill={url('hatch')} />
        <g transform="translate(249 279) rotate(35) scale(1.17)">
          <Cap p={p} />
        </g>
        <path
          d="M24 283Q53 426 236 270M27 285Q41 383 189 265"
          fill="none"
          stroke={gold}
          strokeWidth="3"
          strokeDasharray="5 2"
        />
        {use('cab', 'translate(33 288) rotate(-32) scale(1.15)')}
        <g transform="translate(95 345) rotate(10)">
          <g className={motion('keys')}>
            <Key p={p} />
          </g>
        </g>
        <g transform="translate(139 344) rotate(-16) scale(.89)">
          <Key p={p} />
        </g>
        <g transform="translate(49 338) scale(.77)">
          <Cap p={p} />
        </g>
        <g transform="translate(289 322) rotate(23) scale(1.37)">
          <Key p={p} />
        </g>
        <path d="M226 344 196 359 217 388 239 368Z" fill={url('prism')} stroke={gold} strokeWidth="2.2" />
        <path d="M200 360 214 364 223 346 224 363 236 368 214 365 215 384Z" fill={ivory} />
        <g className={motion('spark')}>{use('star', 'translate(217 361) scale(.91)', ivory)}</g>
        {use('cab', 'translate(186 390) rotate(33) scale(.68)')}
      </>
    ),
  };
}
