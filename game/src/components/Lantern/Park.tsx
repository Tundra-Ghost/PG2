import {
  brass,
  count,
  Crown,
  gold,
  ink,
  Move,
  Rays,
  red,
  shade,
  Star,
  tide,
  white,
  wine,
  type Frame,
} from './GlassTools';

function Dial({ second, beat }: { second?: boolean } & Frame) {
  return (
    <g transform={second ? 'translate(42 -56)' : 'translate(-42 -56)'}>
      <circle r="38" fill={ink} stroke={brass} strokeWidth="4" />
      <circle r="31" fill={beat === 2 ? white : gold} />
      <g stroke={ink} strokeWidth={3}>
        {count(12).map((i) => (
          <path key={i} d="M0-25V-21" transform={`rotate(${i * 30})`} />
        ))}
        <Move angle={second ? [90, 180, 300][beat] : [0, 190, 360][beat]}>
          <path d="M-12-7L0 0L4-18" strokeWidth={5} fill="none" />
        </Move>
        <circle r="4" fill={red} />
        <path d={second ? 'M-20 25L-14 7L-21-2L-9-6L-12-26' : 'M10 30L14 15L24 14L16 6L19-3'} fill="none" />
      </g>
      <Move size={beat === 2 ? 1 : 0.2} opacity={beat === 2 ? 1 : 0}>
        <circle r="24" fill={white} opacity=".85" />
        <Star x={0} y={0} color={red} size={21} />
      </Move>
    </g>
  );
}

export function Clock({ beat }: Frame) {
  return (
    <>
      {/* A lit cone peels out of the broken clock. Stars are the perforations
      in the strip of paper the usher has slipped between the dials. */}
      <g transform="translate(416 318)">
        <Move sy={beat === 2 ? 1 : 0.03} opacity={beat === 2 ? 1 : 0}>
          <path d="M-51 19L-40-209L126-131L30 17Z" fill={white} opacity=".53" />
          <path d="M-47 12L-18-195L20-188L-19 13ZM0 2L67-173L93-109L11 5Z" fill={white} opacity=".65" />
          <path d="M-53 10L-41-207M32 4L125-134" fill="none" stroke={white} strokeWidth="4" />
          <g transform="translate(22 -124)">
            <Rays n={14} from={38} to={64} color={gold} />
            <path
              d="M0-47L8-12L30-26L17-5L44 1L15 8L26 31L7 16L0 44L-7 15L-28 27L-16 7L-44 0L-16-8L-28-26L-8-14Z"
              stroke={wine}
              strokeWidth={4}
              fill={gold}
            />
            <Star x={0} y={0} size={26} color={white} />
          </g>
          <Star x={-17} y={-61} size={15} color={red} />
          <Star x={45} y={-44} size={19} delay={420} />
          <Star x={-26} y={-161} size={9} color={red} delay={830} />
          <Star x={89} y={-82} size={12} color={wine} />
        </Move>
      </g>
      <g transform="translate(401 426)" fill={ink}>
        <path d="M-105-12V-2H103V-14L92-21L86-101L65-114H-69L-88-101L-92-23Z" stroke={ink} strokeWidth="4" />
        <path d="M-95-13H95M-84-96L-65-109H60L82-97" fill="none" stroke={brass} strokeWidth={5} />
        <path d="M-2-13L-6-28L0-35L5-27L1-14M-6-93H8L4-78L0-72Z" fill={gold} />
        <Move y={beat ? 8 : 0}>
          <path d="M-61-111V-125H-71V-134H-30V-125H-41V-111Z" />
          <path d="M-69-130H-33" stroke={red} strokeWidth={5} />
        </Move>
        <path d="M47-114V-127L35-129L38-135L68-126L66-118L57-121V-113Z" />
        <Dial beat={beat} />
        <Dial second beat={beat} />
      </g>
      <g transform="translate(403 313)" stroke={ink} strokeWidth={5} fill={gold}>
        <Move angle={[44, -106, -177][beat]}>
          <path d="M-6 4V-22A13 13 0 1 1 0-42A13 13 0 1 1 6-22V4Z" />
          <circle cx="-10" cy="-34" r="4" fill={wine} stroke="none" />
          <circle cx="10" cy="-34" r="4" fill={wine} stroke="none" />
        </Move>
        <circle r="7" fill={red} />
      </g>
    </>
  );
}

function HighChair() {
  return (
    <g transform="translate(415 427)" fill={ink} stroke={ink} strokeWidth="5">
      <path d="M-25-3L-52-167L-17-200L33-172L44-58L70-52L82 2L67 2L57-39L-13-37L-9-4Z" fill={ink} />
      <path d="M-35-155L-15-180L18-157L30-68L-21-62Z" fill={tide} stroke={brass} strokeWidth="4" />
      <path d="M-38-138L21-142M-33-109L27-114M-27-86L30-90" strokeWidth="8" />
      <path d="M-62-144L-51-158L-37-144L-47-133ZM17-151L29-163L42-149L32-138Z" fill={gold} strokeWidth="3" />
      <path d="M-63-164Q-35-175-21-207L-4-206L39-173L34-151L-12-180L-58-149Z" fill={shade} />
      <path d="M-50-163L-14-193L27-166" fill="none" stroke={brass} />
      <path d="M-43-70L44-74L78-54L-4-42Z" fill={brass} />
      <path d="M-43-64L-33-1L-20-1L-28-58ZM-8-55L-1 8H15L7-43Z" />
      <path d="M-36-65L0-53L67-57M-28-51L-25-12M1-41L5 1M64-45L73-5" fill="none" stroke={gold} strokeWidth="3" />
      <path d="M-51-155L-25-176L-14-201L-1-193L-5-209L-23-210L-39-179L-61-169Z" fill={white} stroke="none" />
      <path d="M30-160Q73-134 60-102T99-58L79-59L78-42Q32-62 38-104Q44-136 23-146Z" fill={red} />
      <path d="M19-156L41-167L52-151L34-133L17-136Z" fill={wine} />
      <path d="M23-151L42-158L38-148Z" fill={red} stroke="none" />
    </g>
  );
}

export function LastGuest({ beat }: Frame) {
  return (
    <>
      <HighChair />
      {/* One crown travels the entire arc between the two principals.
      The first pose registers with the king's head on the middle glass. */}
      <g className={beat === 1 ? 'vit-lift' : undefined}>
        <Move x={[233, 317, 419][beat]} y={[205, 204, 368][beat]} angle={[-11, 18, -4][beat]} size={1.19}>
          <Crown />
        </Move>
      </g>
      <Move opacity={beat === 2 ? 1 : 0} delay={420}>
        {[
          'M467 269C481 338 398 399 294 424Q240 445 218 413',
          'M453 280C548 388 263 464 222 414',
          'M472 285C423 387 409 376 356 387Q194 424 219 410',
          'M463 273C526 327 418 410 349 389Q292 381 219 415',
        ].map((d, i) => (
          <path
            key={i}
            className={beat === 2 ? 'vit-thread' : undefined}
            pathLength="100"
            style={{ animationDelay: 180 + i * 100 + 'ms' }}
            d={d}
            stroke={i % 2 ? red : wine}
            strokeWidth={i % 2 ? 5 : 4}
            fill="none"
          />
        ))}
        <Star x={242} y={412} delay={800} />
        <Star x={336} y={390} size={13} delay={520} />
        <Star x={439} y={357} size={15} delay={430} />
        <Star x={417} y={267} size={12} />
      </Move>
    </>
  );
}
