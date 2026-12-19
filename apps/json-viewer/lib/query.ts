import type { JsonValue as J } from '../types';
import { pointerPart } from './json';

/**
 * A JSONPath query engine (RFC 9535 subset) that returns JSON Pointers, so
 * results can be selected in the tree.
 *
 * Supported: $ . .. * ['name'] [0] [-1] [0,2] [1:3] [::2] and filters such
 * as [?(@.price > 5 && @.tags)], with == != < <= > >= =~ /regex/flags, ! and
 * parentheses. A leading "$" may be left out.
 */
export type QueryMatch = { path: string; value: J };

type Selector =
  | { kind: 'name'; name: string }
  | { kind: 'wild' }
  | { kind: 'index'; index: number }
  | { kind: 'slice'; start?: number; end?: number; step?: number }
  | { kind: 'filter'; expr: Expr };
type Segment = { descendant: boolean; selectors: Selector[] };

type Operand =
  | { kind: 'path'; segments: Segment[] }
  | { kind: 'literal'; value: J }
  | { kind: 'regex'; regex: RegExp };
type Expr =
  | { kind: 'or' | 'and'; left: Expr; right: Expr }
  | { kind: 'not'; expr: Expr }
  | { kind: 'test'; operand: Operand }
  | { kind: 'compare'; op: string; left: Operand; right: Operand };

class Parser {
  i = 0;
  constructor(private s: string) {}
  fail(what: string): never {
    throw new Error(`${what} at position ${this.i + 1}`);
  }
  ws() {
    while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
  }
  peek(text: string) {
    return this.s.startsWith(text, this.i);
  }
  eat(text: string) {
    this.ws();
    if (this.peek(text)) {
      this.i += text.length;
      return true;
    }
    return false;
  }
  expect(text: string) {
    if (!this.eat(text)) this.fail(`Expected "${text}"`);
  }
  name() {
    const m = /^[^\s.[\]()=<>!&|,'"*~]+/.exec(this.s.slice(this.i));
    if (!m) this.fail('Expected a key name');
    this.i += m[0].length;
    return m[0];
  }
  int() {
    this.ws();
    const m = /^-?\d+/.exec(this.s.slice(this.i));
    if (!m) return undefined;
    this.i += m[0].length;
    return Number(m[0]);
  }
  string() {
    this.ws();
    const quote = this.s[this.i];
    if (quote !== "'" && quote !== '"') return undefined;
    let out = '';
    this.i++;
    while (this.i < this.s.length && this.s[this.i] !== quote) {
      if (this.s[this.i] === '\\') {
        const next = this.s[++this.i];
        out += next === 'n' ? '\n' : next === 't' ? '\t' : next;
      } else out += this.s[this.i];
      this.i++;
    }
    if (this.i >= this.s.length) this.fail('Unclosed quote');
    this.i++;
    return out;
  }

  /** Segments until the end, or until a character that ends a filter operand. */
  segments(inFilter: boolean): Segment[] {
    const out: Segment[] = [];
    for (;;) {
      this.ws();
      if (this.peek('..')) {
        this.i += 2;
        if (this.peek('[')) out.push({ descendant: true, selectors: this.bracket() });
        else if (this.eat('*')) out.push({ descendant: true, selectors: [{ kind: 'wild' }] });
        else out.push({ descendant: true, selectors: [{ kind: 'name', name: this.name() }] });
      } else if (this.peek('.')) {
        this.i++;
        if (this.eat('*')) out.push({ descendant: false, selectors: [{ kind: 'wild' }] });
        else out.push({ descendant: false, selectors: [{ kind: 'name', name: this.name() }] });
      } else if (this.peek('[')) {
        out.push({ descendant: false, selectors: this.bracket() });
      } else if (inFilter || this.i >= this.s.length) {
        return out;
      } else {
        this.fail(`Unexpected "${this.s[this.i]}"`);
      }
    }
  }

  bracket(): Selector[] {
    this.expect('[');
    const selectors: Selector[] = [];
    do {
      this.ws();
      if (this.eat('?')) {
        const wrapped = this.eat('(');
        selectors.push({ kind: 'filter', expr: this.or() });
        if (wrapped) this.expect(')');
        continue;
      }
      if (this.eat('*')) {
        selectors.push({ kind: 'wild' });
        continue;
      }
      const str = this.string();
      if (str !== undefined) {
        selectors.push({ kind: 'name', name: str });
        continue;
      }
      const start = this.int();
      this.ws();
      if (this.peek(':')) {
        this.i++;
        const end = this.int();
        let step: number | undefined;
        if (this.eat(':')) step = this.int();
        selectors.push({ kind: 'slice', start, end, step });
      } else if (start !== undefined) {
        selectors.push({ kind: 'index', index: start });
      } else {
        this.fail('Expected a key, index, slice or filter');
      }
    } while (this.eat(','));
    this.expect(']');
    return selectors;
  }

  or(): Expr {
    let left = this.and();
    while (this.eat('||')) left = { kind: 'or', left, right: this.and() };
    return left;
  }
  and(): Expr {
    let left = this.unary();
    while (this.eat('&&')) left = { kind: 'and', left, right: this.unary() };
    return left;
  }
  unary(): Expr {
    if (this.eat('!')) return { kind: 'not', expr: this.unary() };
    this.ws();
    if (this.peek('(')) {
      this.i++;
      const inner = this.or();
      this.expect(')');
      return inner;
    }
    const left = this.operand();
    this.ws();
    const op = ['==', '!=', '<=', '>=', '=~', '<', '>'].find((o) => this.peek(o));
    if (!op) return { kind: 'test', operand: left };
    this.i += op.length;
    return { kind: 'compare', op, left, right: this.operand(op === '=~') };
  }
  operand(allowRegex = false): Operand {
    this.ws();
    if (this.peek('@') || this.peek('$')) {
      this.i++;
      return { kind: 'path', segments: this.segments(true) };
    }
    if (allowRegex && this.peek('/')) {
      const m = /^\/((?:\\.|[^/\\])*)\/([a-z]*)/.exec(this.s.slice(this.i));
      if (!m) this.fail('Unclosed regular expression');
      this.i += m[0].length;
      try {
        return { kind: 'regex', regex: new RegExp(m[1], m[2]) };
      } catch {
        this.fail('Invalid regular expression');
      }
    }
    const str = this.string();
    if (str !== undefined) return { kind: 'literal', value: str };
    const m = /^(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(this.s.slice(this.i));
    if (!m) this.fail('Expected a value');
    this.i += m[0].length;
    return { kind: 'literal', value: JSON.parse(m[0]) as J };
  }
}

function children(node: J, base: string): QueryMatch[] {
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node).map(([k, v]) => ({ path: `${base}/${pointerPart(k)}`, value: v }));
}

function descendants(m: QueryMatch, out: QueryMatch[] = []): QueryMatch[] {
  out.push(m);
  for (const c of children(m.value, m.path)) descendants(c, out);
  return out;
}

function select(m: QueryMatch, sel: Selector, root: J): QueryMatch[] {
  const node = m.value;
  switch (sel.kind) {
    case 'wild':
      return children(node, m.path);
    case 'name':
      if (node !== null && typeof node === 'object' && !Array.isArray(node) && sel.name in node) {
        return [{ path: `${m.path}/${pointerPart(sel.name)}`, value: node[sel.name] }];
      }
      return [];
    case 'index': {
      if (!Array.isArray(node)) return [];
      const i = sel.index < 0 ? node.length + sel.index : sel.index;
      return i >= 0 && i < node.length ? [{ path: `${m.path}/${i}`, value: node[i] }] : [];
    }
    case 'slice': {
      if (!Array.isArray(node)) return [];
      const n = node.length;
      const step = sel.step ?? 1;
      if (step === 0) return [];
      const norm = (v: number | undefined, d: number) =>
        v === undefined ? d : v < 0 ? Math.max(n + v, step > 0 ? 0 : -1) : Math.min(v, step > 0 ? n : n - 1);
      const start = norm(sel.start, step > 0 ? 0 : n - 1);
      const end = norm(sel.end, step > 0 ? n : -1);
      const out: QueryMatch[] = [];
      for (let i = start; step > 0 ? i < end : i > end; i += step) {
        out.push({ path: `${m.path}/${i}`, value: node[i] });
      }
      return out;
    }
    case 'filter':
      return children(node, m.path).filter((c) => evaluate(sel.expr, c.value, root));
  }
}

function run(start: QueryMatch[], segments: Segment[], root: J): QueryMatch[] {
  let current = start;
  for (const seg of segments) {
    const next: QueryMatch[] = [];
    const seen = new Set<string>();
    const sources = seg.descendant ? current.flatMap((m) => descendants(m)) : current;
    for (const src of sources) {
      for (const sel of seg.selectors) {
        for (const hit of select(src, sel, root)) {
          if (!seen.has(hit.path)) {
            seen.add(hit.path);
            next.push(hit);
          }
        }
      }
    }
    current = next;
  }
  return current;
}

function resolve(op: Operand, current: J, root: J): J | undefined | RegExp {
  if (op.kind === 'literal') return op.value;
  if (op.kind === 'regex') return op.regex;
  return run([{ path: '', value: current }], op.segments, root)[0]?.value;
}

function evaluate(expr: Expr, current: J, root: J): boolean {
  switch (expr.kind) {
    case 'or':
      return evaluate(expr.left, current, root) || evaluate(expr.right, current, root);
    case 'and':
      return evaluate(expr.left, current, root) && evaluate(expr.right, current, root);
    case 'not':
      return !evaluate(expr.expr, current, root);
    case 'test': {
      const v = resolve(expr.operand, current, root);
      return v !== undefined && v !== null && v !== false;
    }
    case 'compare': {
      const a = resolve(expr.left, current, root);
      const b = resolve(expr.right, current, root);
      if (a === undefined || b === undefined) return expr.op === '!=' && a !== b;
      if (expr.op === '=~') return b instanceof RegExp && typeof a === 'string' && b.test(a);
      if (expr.op === '==') return JSON.stringify(a) === JSON.stringify(b);
      if (expr.op === '!=') return JSON.stringify(a) !== JSON.stringify(b);
      const comparable =
        (typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string');
      if (!comparable) return false;
      if (expr.op === '<') return a < b;
      if (expr.op === '<=') return a <= b;
      if (expr.op === '>') return a > b;
      return a >= b;
    }
  }
}

export function queryJson(root: J, expression: string): QueryMatch[] {
  let text = expression.trim();
  if (!text) return [];
  if (!/^[$.[]/.test(text)) text = '$.' + text;
  const p = new Parser(text);
  if (p.peek('$')) p.i++;
  const segments = p.segments(false);
  return run([{ path: '', value: root }], segments, root);
}
