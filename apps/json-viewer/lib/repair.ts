/**
 * Turns almost-JSON into JSON: comments, single quotes, bare keys, trailing
 * or missing commas, Python and JavaScript literals, and documents that were
 * cut off before their closing brackets. Returns formatted JSON, or throws
 * when the text still can't be read.
 */
type Token =
  | { t: 'punct'; v: '{' | '}' | '[' | ']' | ':' | ',' }
  | { t: 'string'; v: string }
  | { t: 'number'; v: string }
  | { t: 'word'; v: string };

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', '0': '\0' };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
    } else if (src.startsWith('//', i) || c === '#') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 2;
    } else if ('{}[]:,'.includes(c)) {
      tokens.push({ t: 'punct', v: c as '{' });
      i++;
    } else if (c === '"' || c === "'" || c === '`') {
      let out = '';
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\' && i + 1 < src.length) {
          const e = src[i + 1];
          if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) {
            out += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16));
            i += 6;
            continue;
          }
          out += ESCAPES[e] ?? e;
          i += 2;
        } else {
          out += src[i++];
        }
      }
      i++;
      tokens.push({ t: 'string', v: out });
    } else {
      const num = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\w$])/.exec(src.slice(i));
      if (num) {
        let v = num[0].replace(/^\+/, '');
        v = v.replace(/^(-?)\./, '$10.').replace(/\.(?=$|[eE])/, '');
        v = v.replace(/^(-?)0+(?=\d)/, '$1');
        tokens.push({ t: 'number', v });
        i += num[0].length;
      } else {
        const word = /^[^\s{}[\]:,"'`]+/.exec(src.slice(i))![0];
        tokens.push({ t: 'word', v: word });
        i += word.length;
      }
    }
  }
  return tokens;
}

const LITERALS: Record<string, string> = {
  true: 'true',
  false: 'false',
  null: 'null',
  none: 'null',
  nil: 'null',
  undefined: 'null',
  nan: 'null',
  infinity: 'null',
  '-infinity': 'null',
};

export function repairJson(src: string): string {
  const tokens = tokenize(src);
  const out: string[] = [];
  const stack: ('{' | '[')[] = [];
  let prev: 'start' | 'open' | 'value' | 'colon' | 'comma' = 'start';
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k];
    if (tok.t === 'punct') {
      if (tok.v === ',') {
        if (prev === 'value') {
          out.push(',');
          prev = 'comma';
        }
        continue;
      }
      if (tok.v === ':') {
        out.push(':');
        prev = 'colon';
        continue;
      }
      if (tok.v === '}' || tok.v === ']') {
        if (prev === 'comma') out.pop();
        const open = stack.pop();
        out.push(open === '[' ? ']' : open === '{' ? '}' : tok.v);
        prev = 'value';
        continue;
      }
      if (prev === 'value') out.push(',');
      stack.push(tok.v);
      out.push(tok.v);
      prev = 'open';
      continue;
    }
    let text: string;
    if (tok.t === 'string') text = JSON.stringify(tok.v);
    else if (tok.t === 'number') text = tok.v;
    else {
      const next = tokens[k + 1];
      const key = next?.t === 'punct' && next.v === ':';
      const literal = LITERALS[tok.v.toLowerCase()];
      text = !key && literal ? literal : JSON.stringify(tok.v);
    }
    if (prev === 'value') out.push(',');
    out.push(text);
    prev = 'value';
  }
  if (prev === 'comma') out.pop();
  if (prev === 'colon') out.push('null');
  while (stack.length) out.push(stack.pop() === '[' ? ']' : '}');
  const text = out.join('');
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch (e) {
    throw new Error(`Couldn't repair this text: ${(e as Error).message}`);
  }
}

/** Finds where a JSON.parse error happened, from the messages Chrome, Node, Firefox and Safari give. */
export function locateError(raw: string, message: string) {
  let position: number | undefined;
  const pos = /position (\d+)/.exec(message);
  const lc = /line (\d+) column (\d+)/.exec(message);
  if (pos) position = Number(pos[1]);
  else if (lc) {
    const lines = raw.split('\n');
    const line = Math.min(Number(lc[1]), lines.length);
    position = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0) + Number(lc[2]) - 1;
  } else if (/end of (JSON )?(input|data)/i.test(message)) position = raw.length;
  if (position === undefined) return null;
  position = Math.min(Math.max(position, 0), raw.length);
  const before = raw.slice(0, position).split('\n');
  return { position, line: before.length, column: before[before.length - 1].length + 1 };
}
