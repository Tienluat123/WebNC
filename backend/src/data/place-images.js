import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PAGE = 'https://commons.wikimedia.org/wiki/File:';
const isText = (value) => typeof value === 'string' && value.length > 0;

/** Turn one dataset image record into a public, attributed image, or null when
 * it cannot be credited. The files are served by Wikimedia, not by this app. */
export function toPlaceImage(record) {
  if (
    !record?.page?.startsWith(PAGE) ||
    !isText(record.author) ||
    !isText(record.license) ||
    !record.license_url?.match(/^https?:\/\//)
  )
    return null;
  const file = record.page.slice(PAGE.length);
  return {
    url: `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=640`,
    author: record.author,
    license: record.license,
    licenseUrl: record.license_url,
    sourceUrl: record.page,
  };
}

/** Images are presentation only, so they stay outside the data reader and are
 * never sent to the model.
 * @param {string} dataDir folder containing places.json */
export function loadPlaceImages(dataDir) {
  const places = JSON.parse(readFileSync(join(dataDir, 'places.json'), 'utf8'));
  return new Map(
    places.flatMap((place) => {
      const image = (place.images ?? []).map(toPlaceImage).find(Boolean);
      return image ? [[place.id, image]] : [];
    }),
  );
}
