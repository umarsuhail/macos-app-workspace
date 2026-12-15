import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectNonEmptyObjects } from './json';

test('collects non-empty object nodes, including nested objects in arrays', () => {
  const selections = collectNonEmptyObjects({
    'root/key': { '~child': { value: true }, empty: {}, list: [{ item: 1 }, []] },
    blank: {},
    values: [null, 1],
  });

  assert.deepEqual(
    selections.map(({ path }) => path),
    ['', '/root~1key', '/root~1key/~0child', '/root~1key/list/0'],
  );
});
