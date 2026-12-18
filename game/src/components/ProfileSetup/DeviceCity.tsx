import { Crown } from 'lucide-react';
import type { City } from './profileReview';
import s from './ProfileSetup.module.css';

export function DeviceCity({ city }: { city: City }) {
  const { campaign } = city;
  return (
    <article className={s.city}>
      <h3>
        <Crown aria-hidden size={21} /> Rule the Roost
      </h3>
      <p>On this device · All runs</p>
      <dl>
        <div>
          <dt>Tables freed</dt>
          <dd>{city.wins}</dd>
        </div>
        <div>
          <dt>Best run</dt>
          <dd>{city.best}</dd>
        </div>
        <div>
          <dt>Crowns</dt>
          <dd>{city.clears}</dd>
        </div>
      </dl>
      {campaign && (
        <div className={s.route}>
          <span>{campaign.status}</span>
          <b>{campaign.wins} of 60 battles won</b>
          <div aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i}>
                <i style={{ width: Math.min(100, Math.max(0, campaign.wins - i * 10) * 10) + '%' }} />
              </span>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
