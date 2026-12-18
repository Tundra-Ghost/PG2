import { useState, useEffect } from 'react';
import { Download, ArrowLeft, Smartphone, Image } from 'lucide-react';
import { proofPrint } from './press';
import type { Sound } from './ink';
import type { Neck } from './prints';
import s from './Wall.module.css';

export default function Printshop({
  close,
  signature,
  neck,
  sound,
}: {
  close: () => void;
  signature: string;
  neck: Neck;
  sound: Sound;
}) {
  const [mobile, format] = useState(() => matchMedia('(orientation:portrait)').matches);
  const [image, replace] = useState('');
  const [error, fail] = useState(false);
  useEffect(() => {
    let active = true,
      href = '';
    replace('');
    fail(false);
    proofPrint(signature.split('.').map(Number), neck === 'long', mobile)
      .then((file) => {
        if (!active) return;
        href = URL.createObjectURL(file);
        replace(href);
        sound('shutter');
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [signature, mobile, neck, sound]);
  return (
    <div className={s.wall}>
      <div className={s.print}>
        {image ? (
          <img alt="Your signed night painting" src={image} />
        ) : (
          <span role="status">
            {error ? 'Couldn’t prepare this print. Try another size.' : 'Pressing the ink…'}
          </span>
        )}
      </div>
      <div className={s.notes}>
        <h2 autoFocus tabIndex={-1}>
          Print room
        </h2>
        <p>A copy of the wall as you left it. Your name stays off the print.</p>
        <div className={s.row}>
          <button onClick={() => format(true)} aria-pressed={mobile}>
            <Smartphone size={18} />
            Phone
          </button>
          <button onClick={() => format(false)} aria-pressed={!mobile}>
            <Image size={18} />
            Postcard
          </button>
        </div>
        {image && (
          <a
            href={image}
            download={'Night-painters-' + (mobile ? 'phone' : 'postcard') + '.png'}
            onClick={() => sound('paper')}
          >
            <Download size={18} />
            Save PNG
          </a>
        )}
        <button onClick={close}>
          <ArrowLeft size={16} />
          Back to the wall
        </button>
        <p className={s.tip}>You can also hold the picture to save it on your phone.</p>
      </div>
    </div>
  );
}
