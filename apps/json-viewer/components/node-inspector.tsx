import type { JsonValue as J } from '../types';
import { kind, type JsonNodeSelection } from '../lib/json';

export function NodeInspector({
  selection,
  onClose,
  copy,
  download,
}: {
  selection: JsonNodeSelection[];
  onClose: () => void;
  copy: (s: string) => void;
  download: (v: J, name?: string) => void;
}) {
  const single = selection.length === 1 ? selection[0] : null;
  const selectedValues = selection.map(({ path, value }) => ({ path: path || 'root', value }));
  const selectedJson = JSON.stringify(selectedValues, null, 2);
  const bytes = new TextEncoder().encode(selectedJson).length;

  return (
    <aside className="selection">
      <div>
        <span className="eyebrow">{single ? 'SELECTED NODE' : `SELECTED OBJECTS · ${selection.length}`}</span>
        <button aria-label="Close selection" onClick={onClose}>
          ×
        </button>
      </div>
      {single ? (
        <>
          <code>{single.path || 'root'}</code>
          <span className="subtle">
            {kind(single.value)} · {new TextEncoder().encode(JSON.stringify(single.value)).length} bytes
          </span>
          <pre>{JSON.stringify(single.value, null, 2)}</pre>
        </>
      ) : (
        <>
          <span className="subtle">{selection.length} non-empty objects · {bytes} bytes</span>
          <pre>{selectedJson}</pre>
        </>
      )}
      <div>
        {single ? (
          <>
            <button onClick={() => copy(JSON.stringify(single.value, null, 2))}>Copy value</button>
            <button onClick={() => copy(single.path)}>Copy pointer</button>
            <button onClick={() => download(single.value, 'selection.json')}>Download</button>
          </>
        ) : (
          <>
            <button onClick={() => copy(selectedJson)}>Copy objects</button>
            <button onClick={() => download(selectedValues, 'selected-objects.json')}>Download</button>
          </>
        )}
      </div>
    </aside>
  );
}
