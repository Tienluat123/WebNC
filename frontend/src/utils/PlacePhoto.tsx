import { useState } from 'react';
import type { PlacePreview } from '../api/places';

export default function PlacePhoto({
  place,
  links = false,
}: {
  place: PlacePreview;
  /** Credit as links; leave off inside a button. */
  links?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const image = place.image;
  if (!image || failed)
    return <span className="place-photo placeholder">Chưa có ảnh</span>;
  return (
    <span className="place-photo">
      <img
        src={image.url}
        alt={place.name}
        loading="lazy"
        onError={() => setFailed(true)}
      />
      <small>
        Ảnh:{' '}
        {links ? (
          <>
            <a href={image.sourceUrl} target="_blank" rel="noreferrer">
              {image.author}
            </a>{' '}
            (
            <a href={image.licenseUrl} target="_blank" rel="noreferrer">
              {image.license}
            </a>
            )
          </>
        ) : (
          `${image.author} (${image.license})`
        )}
      </small>
    </span>
  );
}
