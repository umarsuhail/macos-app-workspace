import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { JsonValue } from '../types';
import { queryJson } from './query';
import { repairJson, locateError } from './repair';
import { toTypeScript, toJsonSchema, toYaml, toCsv } from './convert';
import { tableOf, sortRows, tableSources, valueAt } from './table';
import { diffJson } from './diff';
import { sortKeys, searchTree } from './json';

const doc: JsonValue = {
  store: {
    name: 'Corner shop',
    books: [
      { id: 1, title: 'Dune', price: 9.5, tags: ['sf'] },
      { id: 2, title: 'Emma', price: 4, author: { name: 'Austen' } },
      { id: 3, title: 'Ulysses', price: 12 },
    ],
  },
  'odd/key': { '~x': true },
};

const paths = (expr: string) => queryJson(doc, expr).map((m) => m.path);
const values = (expr: string) => queryJson(doc, expr).map((m) => m.value);

test('query: members, indexes, wildcards and slices return JSON pointers', () => {
  assert.deepEqual(paths('$'), ['']);
  assert.deepEqual(values('$.store.name'), ['Corner shop']);
  assert.deepEqual(values("$['store']['books'][0].title"), ['Dune']);
  assert.deepEqual(values('$.store.books[-1].title'), ['Ulysses']);
  assert.deepEqual(values('$.store.books[*].id'), [1, 2, 3]);
  assert.deepEqual(values('$.store.books[0:2].id'), [1, 2]);
  assert.deepEqual(values('$.store.books[0,2].id'), [1, 3]);
  assert.deepEqual(paths("$['odd/key']['~x']"), ['/odd~1key/~0x']);
  assert.deepEqual(paths('store.name'), ['/store/name']);
});

test('query: recursive descent and filters', () => {
  assert.deepEqual(values('$..name'), ['Corner shop', 'Austen']);
  assert.deepEqual(values('$..books[?(@.price > 5)].title'), ['Dune', 'Ulysses']);
  assert.deepEqual(values("$..books[?(@.title == 'Emma')].id"), [2]);
  assert.deepEqual(values('$..books[?(@.author)].id'), [2]);
  assert.deepEqual(values('$..books[?(@.price >= 4 && @.id != 1)].id'), [2, 3]);
  assert.deepEqual(values('$..books[?(@.id == 1 || @.id == 3)].id'), [1, 3]);
  assert.deepEqual(values('$..books[?(@.title =~ /^u/i)].id'), [3]);
});

test('query: reports a clear error for broken expressions', () => {
  assert.throws(() => queryJson(doc, '$.store.books[0'), /Expected "]"/);
  assert.throws(() => queryJson(doc, '$..books[?(@.price >)]'), /value/i);
});

test('repair: fixes comments, quotes, trailing commas, bare keys and Python literals', () => {
  const broken = `// settings
{
  name: 'Clear JSON', /* inline */
  "list": [1, 2, 3,],
  active: True,
  missing: None,
  nested: {a: 1 b: 2}
  "tail": "ok",
}`;
  const fixed = repairJson(broken);
  assert.deepEqual(JSON.parse(fixed), {
    name: 'Clear JSON',
    list: [1, 2, 3],
    active: true,
    missing: null,
    nested: { a: 1, b: 2 },
    tail: 'ok',
  });
});

test('repair: closes cut-off documents and keeps escapes inside strings', () => {
  assert.deepEqual(JSON.parse(repairJson('{"a": [1, {"b": "x\\"y // not a comment"')), {
    a: [1, { b: 'x"y // not a comment' }],
  });
  assert.deepEqual(JSON.parse(repairJson("{'it\\'s': 'fine'}")), { "it's": 'fine' });
  assert.throws(() => repairJson('{"a": }}}'));
});

test('locateError turns a parse failure into line and column', () => {
  const raw = '{\n  "a": 1\n  "b": 2\n}';
  let message = '';
  try {
    JSON.parse(raw);
  } catch (e) {
    message = (e as Error).message;
  }
  const at = locateError(raw, message);
  assert.ok(at);
  assert.equal(at.line, 3);
  assert.equal(raw.slice(at.position, at.position + 3), '"b"');
});

test('convert: TypeScript interfaces merge array items and mark optional keys', () => {
  const ts = toTypeScript(doc);
  assert.match(ts, /export interface Root \{\n {2}store: Store;\n {2}"odd\/key": OddKey;\n\}/);
  assert.match(ts, /export interface Book \{\n {2}id: number;\n {2}title: string;\n {2}price: number;\n {2}tags\?: string\[\];\n {2}author\?: Author;\n\}/);
  assert.match(ts, /books: Book\[\];/);
  assert.match(toTypeScript([1, 'a', null]), /export type Root = \(number \| string \| null\)\[\];/);
});

test('convert: JSON Schema lists required keys present in every item', () => {
  type Node = { properties: Record<string, Node>; items: Node; required?: string[] };
  const schema = toJsonSchema(doc) as unknown as Node & { $schema: string };
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  const book = schema.properties.store.properties.books.items;
  assert.deepEqual(book.required, ['id', 'title', 'price']);
  assert.deepEqual(book.properties.price, { type: 'number' });
  assert.deepEqual(book.properties.id, { type: 'integer' });
});

test('convert: YAML quotes strings that would change meaning', () => {
  assert.equal(
    toYaml({ a: 'yes', b: '12', c: 'plain text', d: [1, { e: null }], f: [], g: 'x: y', h: 'two\nlines' }),
    `a: "yes"\nb: "12"\nc: plain text\nd:\n  - 1\n  - e: null\nf: []\ng: "x: y"\nh: "two\\nlines"\n`,
  );
});

test('convert: CSV flattens nested objects and escapes cells', () => {
  assert.equal(
    toCsv([{ a: 1, b: { c: 'x,y' } }, { a: 2, d: 'say "hi"' }]),
    'a,b.c,d\r\n1,"x,y",\r\n2,,"say ""hi"""',
  );
  assert.throws(() => toCsv('text'), /list/);
});

test('table: rows from arrays and keyed objects, sorted by column', () => {
  const t = tableOf(valueAt(doc, '/store/books')!);
  assert.ok(t);
  assert.deepEqual(t.columns, ['id', 'title', 'price', 'tags', 'author.name']);
  assert.deepEqual(t.rows[1].cells, [2, 'Emma', 4, undefined, 'Austen']);
  assert.equal(t.rows[2].path, '/2');
  assert.deepEqual(
    sortRows(t.rows, 2, 'desc').map((r) => r.cells[1]),
    ['Ulysses', 'Dune', 'Emma'],
  );
  const keyed = tableOf({ x: { n: 1 }, y: { n: 2 } });
  assert.deepEqual(keyed?.columns, ['(key)', 'n']);
  assert.deepEqual(tableOf([1, 2])?.columns, ['(value)']);
  assert.equal(tableOf('nope'), null);
});

test('diff: reports added, removed and changed paths, matching list items by id', () => {
  const before = { a: 1, list: [{ id: 1, v: 'x' }, { id: 2, v: 'y' }], gone: true };
  const after = { a: 2, list: [{ id: 2, v: 'y' }, { id: 1, v: 'z' }, { id: 3, v: 'n' }], added: [] };
  assert.deepEqual(diffJson(before, after), [
    { op: 'changed', path: '/a', before: 1, after: 2 },
    { op: 'changed', path: '/list/0/v', before: 'x', after: 'z' },
    { op: 'added', path: '/list/2', after: { id: 3, v: 'n' } },
    { op: 'removed', path: '/gone', before: true },
    { op: 'added', path: '/added', after: [] },
  ]);
  assert.deepEqual(diffJson([1, 2], [1, 2, 3]), [{ op: 'added', path: '/2', after: 3 }]);
});

test('sortKeys orders object keys at every level and keeps arrays in order', () => {
  assert.equal(
    JSON.stringify(sortKeys({ b: 1, a: { d: [{ z: 1, y: 2 }], c: 2 } })),
    '{"a":{"c":2,"d":[{"y":2,"z":1}]},"b":1}',
  );
});

test('searchTree finds matches and the rows needed to show them', () => {
  const found = searchTree(doc, 'austen');
  assert.deepEqual(found.matches, ['/store/books/1/author/name']);
  assert.ok(found.visible.has(''));
  assert.ok(found.visible.has('/store/books/1/author'));
  assert.ok(!found.visible.has('/store/books/0'));
  assert.deepEqual(searchTree(doc, 'books').matches, ['/store/books']);
  assert.equal(searchTree(doc, '').matches.length, 0);
});

test('tableSources lists every list that can be a table, and valueAt reads a pointer', () => {
  assert.deepEqual(tableSources(doc), ['', '/store/books', '/store/books/0/tags']);
  assert.equal(valueAt(doc, '/store/books/1/author/name'), 'Austen');
  assert.equal(valueAt(doc, '/odd~1key/~0x'), true);
  assert.equal(valueAt(doc, '/store/missing'), undefined);
});
