'use client';
import { useState } from 'react';

// Free, key-less public APIs that send CORS headers, so the browser can call them directly.
//   DummyJSON  https://dummyjson.com   fixed sample collections (max = collection size)
//   RandomUser https://randomuser.me   freshly generated people on every request
type Dataset = { id: string; label: string; max: number; url: (n: number) => string; pick: string };

const DATASETS: Dataset[] = [
  { id: 'users', label: 'Users', max: 208, pick: 'users', url: (n) => `https://dummyjson.com/users?limit=${n}` },
  { id: 'products', label: 'Products', max: 194, pick: 'products', url: (n) => `https://dummyjson.com/products?limit=${n}` },
  { id: 'posts', label: 'Posts', max: 251, pick: 'posts', url: (n) => `https://dummyjson.com/posts?limit=${n}` },
  { id: 'comments', label: 'Comments', max: 340, pick: 'comments', url: (n) => `https://dummyjson.com/comments?limit=${n}` },
  { id: 'recipes', label: 'Recipes', max: 50, pick: 'recipes', url: (n) => `https://dummyjson.com/recipes?limit=${n}` },
  { id: 'todos', label: 'Todos', max: 254, pick: 'todos', url: (n) => `https://dummyjson.com/todos?limit=${n}` },
  { id: 'quotes', label: 'Quotes', max: 1454, pick: 'quotes', url: (n) => `https://dummyjson.com/quotes?limit=${n}` },
  { id: 'random-people', label: 'Random people (new each time)', max: 5000, pick: 'results', url: (n) => `https://randomuser.me/api/?results=${n}&nat=us,gb,ca,au` },
];

export function DataGenerator({ onGenerate, toast }: { onGenerate: (json: string) => void; toast: (s: string) => void }) {
  const [id, setId] = useState(DATASETS[0].id);
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const dataset = DATASETS.find((d) => d.id === id)!;
  const n = Math.min(Math.max(Math.floor(count) || 1, 1), dataset.max);

  async function generate() {
    setBusy(true);
    try {
      const res = await fetch(dataset.url(n));
      if (!res.ok) throw new Error(`Service replied ${res.status}`);
      const body = (await res.json()) as Record<string, unknown>;
      const items = body[dataset.pick];
      if (!Array.isArray(items)) throw new Error('Unexpected response');
      onGenerate(JSON.stringify(items.slice(0, n), null, 2));
      toast(`Generated ${Math.min(items.length, n)} ${dataset.label.toLowerCase()}`);
    } catch (e) {
      toast(`Could not generate data: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="generator">
      <label>
        Generate
        <select aria-label="Data type" value={id} onChange={(e) => setId(e.target.value)}>
          {DATASETS.map((d) => (
            <option key={d.id} value={d.id}>{d.label}</option>
          ))}
        </select>
      </label>
      <label>
        Count
        <input
          type="number"
          aria-label="Number of items"
          min={1}
          max={dataset.max}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
        />
        <small>max {dataset.max}</small>
      </label>
      <button disabled={busy} onClick={generate}>{busy ? 'Generating…' : '✦ Generate JSON'}</button>
    </div>
  );
}
