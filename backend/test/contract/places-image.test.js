import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createFixtureCatalogue } from '../fixtures/places.js';
import { toPlaceImage } from '../../src/data/place-images.js';

const source = {
  page: 'https://commons.wikimedia.org/wiki/File:Synthetic_front.JPG',
  author: 'Synthetic author',
  license: 'CC BY-SA 4.0',
  license_url: 'https://creativecommons.org/licenses/by-sa/4.0',
};

test('only Wikimedia Commons images with full attribution are published', () => {
  assert.deepEqual(toPlaceImage(source), {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Synthetic_front.JPG?width=640',
    author: 'Synthetic author',
    license: 'CC BY-SA 4.0',
    licenseUrl: source.license_url,
    sourceUrl: source.page,
  });
  for (const change of [
    { page: 'https://example.invalid/File:x.jpg' },
    { author: '' },
    { license: undefined },
    { license_url: 'javascript:alert(1)' },
  ])
    assert.equal(toPlaceImage({ ...source, ...change }), null);
});

test('list and detail include the image only for places that have one', async (t) => {
  const image = toPlaceImage(source);
  const app = createApp({
    loadCatalogue: createFixtureCatalogue,
    cursorSecret: 'synthetic-http-test-secret-not-a-real-key',
    placeImages: new Map([['fixture-cafe-001', image]]),
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  );
  const get = async (path) =>
    (await fetch(`http://127.0.0.1:${server.address().port}${path}`)).json();
  const { items } = await get('/places?type=cafe&limit=2');
  assert.deepEqual(items[0].image, image);
  assert.equal('image' in items[1], false);
  assert.deepEqual((await get('/places/fixture-cafe-001')).image, image);
});
