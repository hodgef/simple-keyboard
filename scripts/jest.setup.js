/**
 * Jest setup: mock fetch for the kanji dictionary load.
 * The Composition service uses import.meta.url which doesn't work in Jest's
 * CommonJS environment. By mocking fetch, we avoid the URL resolution issue.
 */
global.fetch = jest.fn(() =>
  Promise.resolve({
    json: () => Promise.resolve({}),
  })
);
