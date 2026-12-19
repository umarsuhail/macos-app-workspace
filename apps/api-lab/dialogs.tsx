"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Copy, Plus, Trash2, X } from "lucide-react";
import { toCurl, toFetch, toGo, toHttpie, toPowerShell, toPython } from "./convert";
import { KVTable } from "./fields";
import { JsonTree } from "./json-tree";
import { kv, uid, type Env } from "./model";
import type { Prepared } from "./send";
import { decodeToken, findToken, readableClaims, tokenState } from "./token";

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return (
    // React passes a nested dialog's cancel (Escape) up to this one too, so only its own counts.
    <dialog ref={dialog} className="lab-dialog" aria-label={title} onCancel={event => { event.preventDefault(); if (event.target === event.currentTarget) close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="lab-dialog-inner">
        <header><h2>{title}</h2><button type="button" className="lab-icon" aria-label="Close" onClick={close}><X size={16} /></button></header>
        {children}
      </div>
    </dialog>
  );
}

const LANGUAGES = [{ id: "curl", label: "cURL", build: toCurl }, { id: "fetch", label: "JavaScript", build: toFetch }, { id: "python", label: "Python", build: toPython }, { id: "httpie", label: "HTTPie", build: toHttpie }, { id: "go", label: "Go", build: toGo }, { id: "powershell", label: "PowerShell", build: toPowerShell }];

export function CodeDialog({ prepared, copy, close }: { prepared: Prepared; copy: (text: string, what: string) => void; close: () => void }) {
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const code = language.build(prepared);
  return (
    <Modal title="Copy this request as code" close={close}>
      <div className="lab-body-tools">
        <div className="lab-segment" role="group" aria-label="Language">
          {LANGUAGES.map(item => <button key={item.id} type="button" className={language.id === item.id ? "active" : ""} aria-pressed={language.id === item.id} onClick={() => setLanguage(item)}>{item.label}</button>)}
        </div>
        <span className="lab-spacer" />
        <button type="button" className="lab-button" onClick={() => copy(code, language.label)}><Copy size={13} /> Copy</button>
      </div>
      {prepared.urlError ? <p className="lab-warn">{prepared.urlError}</p> : <pre className="lab-raw lab-code-output">{code}</pre>}
      <p className="lab-muted">Variables are filled in, so this includes the real values of any secrets.</p>
    </Modal>
  );
}

type CopyText = (text: string, what: string) => void;

const tagsOf = (header: Record<string, unknown>, ...keys: string[]) => keys.filter(key => typeof header[key] === "string" && header[key]).map(key => `${key} ${header[key]}`);

function TokenPart({ title, text, copy, children }: { title: string; text: string; copy: CopyText; children: ReactNode }) {
  return (
    <section className="lab-token-part">
      <header><h3>{title}</h3><button type="button" className="lab-link" onClick={() => copy(text, title)}><Copy size={12} /> Copy</button></header>
      {children}
    </section>
  );
}

// Decodes in the browser: nothing about the token is sent anywhere.
export function TokenDialog({ token, label, copy, close }: { token: string; label: string; copy: CopyText; close: () => void }) {
  const [now] = useState(() => Date.now());
  const decoded = useMemo(() => decodeToken(token), [token]);
  const from = <p className="lab-muted">From {label}. Decoded in this browser; the token isn&apos;t sent anywhere.</p>;

  if (!decoded) {
    return <Modal title="Token" close={close}>{from}<p className="lab-token-state bad">This token couldn&apos;t be decoded.</p></Modal>;
  }
  const headerText = JSON.stringify(decoded.header, null, 2);
  const header = <TokenPart title="Header" text={headerText} copy={copy}><pre className="lab-raw lab-code-output">{headerText}</pre></TokenPart>;

  if (decoded.kind === "jwe") {
    return (
      <Modal title="Encrypted token (JWE)" close={close}>
        {from}
        <div className="lab-token-tags">{tagsOf(decoded.header, "alg", "enc", "kid", "typ").map(tag => <span key={tag}>{tag}</span>)}</div>
        <p className="lab-token-state neutral">The contents are encrypted. Only the server that holds its private key or secret can read them, so only the header is shown.</p>
        {header}
        <div><button type="button" className="lab-button" onClick={() => copy(token, "Token")}><Copy size={13} /> Copy token</button></div>
      </Modal>
    );
  }

  const state = tokenState(decoded.payload, now);
  const claims = readableClaims(decoded.payload, now);
  const isJson = decoded.payload !== null && typeof decoded.payload === "object";
  const payloadText = isJson ? JSON.stringify(decoded.payload, null, 2) : decoded.payloadText;
  return (
    <Modal title="Decoded token (JWT)" close={close}>
      {from}
      <div className="lab-token-tags">{tagsOf(decoded.header, "alg", "typ", "kid").map(tag => <span key={tag}>{tag}</span>)}</div>
      <p className={`lab-token-state ${state.tone}`} role="status">{state.text}</p>
      {claims.length > 0 && (
        <table className="lab-table lab-token-claims"><tbody>{claims.map(claim => (
          <tr key={claim.key}><th>{claim.label} <small>{claim.key}</small></th><td>{claim.value}{claim.detail && <small>{claim.detail}</small>}</td></tr>
        ))}</tbody></table>
      )}
      <TokenPart title="Payload" text={payloadText} copy={copy}>
        {isJson ? <div className="lab-code-output"><JsonTree value={decoded.payload} actions={null} query="" openDepth={3} /></div> : <pre className="lab-raw lab-code-output">{payloadText}</pre>}
      </TokenPart>
      {header}
      <div className="lab-body-tools">
        <button type="button" className="lab-button" onClick={() => copy(token, "Token")}><Copy size={13} /> Copy token</button>
        <span className="lab-muted">
          {decoded.signed
            ? "The signature isn't checked; that needs the issuer's key. Anyone with this token can read it like this, so it shouldn't hold secrets."
            : "This token has no signature (alg none), so anyone could have made it."}
        </span>
      </div>
    </Modal>
  );
}

type EnvDialogProps = {
  envs: Env[];
  activeEnv: string | null;
  focusVar?: string;
  copy: CopyText;
  onChange: (envs: Env[], activeEnv: string | null) => void;
  close: () => void;
};

export function EnvDialog({ envs, activeEnv, focusVar, copy, onChange, close }: EnvDialogProps) {
  const [selected, setSelected] = useState(activeEnv ?? envs[0]?.id ?? null);
  const [decoding, setDecoding] = useState<{ token: string; label: string } | null>(null);
  const current = envs.find(env => env.id === selected);

  function addEnv() {
    const env: Env = { id: uid(), name: `Environment ${envs.length + 1}`, vars: [] };
    onChange([...envs, env], activeEnv ?? env.id);
    setSelected(env.id);
  }
  function removeEnv(id: string) {
    const remaining = envs.filter(env => env.id !== id);
    onChange(remaining, activeEnv === id ? remaining[0]?.id ?? null : activeEnv);
    setSelected(remaining[0]?.id ?? null);
  }
  const updateCurrent = (change: Partial<Env>) => onChange(envs.map(env => (env.id === selected ? { ...env, ...change } : env)), activeEnv);

  return (
    <Modal title="Environments" close={close}>
      <div className="lab-env">
        <nav aria-label="Environments">
          {envs.map(env => <button key={env.id} type="button" className={env.id === selected ? "active" : ""} onClick={() => setSelected(env.id)}>{env.name}{env.id === activeEnv && <small>active</small>}</button>)}
          <button type="button" className="lab-link" onClick={addEnv}><Plus size={12} /> New environment</button>
        </nav>
        {current ? (
          <section>
            <div className="lab-env-head">
              <input aria-label="Environment name" value={current.name} onChange={event => updateCurrent({ name: event.target.value })} />
              {current.id !== activeEnv && <button type="button" className="lab-link" onClick={() => onChange(envs, current.id)}>Make active</button>}
              <button type="button" className="lab-icon" aria-label={`Delete ${current.name}`} title="Delete environment" onClick={() => removeEnv(current.id)}><Trash2 size={13} /></button>
            </div>
            {focusVar && !current.vars.some(row => row.key === focusVar) && <button type="button" className="lab-button" onClick={() => updateCurrent({ vars: [...current.vars, kv(focusVar)] })}><Plus size={12} /> Add {`{{${focusVar}}}`}</button>}
            <KVTable label="Variables" rows={current.vars} vars={[]} keyPlaceholder="Variable" tokens={{ find: findToken, open: (token, label) => setDecoding({ token, label }) }} onChange={vars => updateCurrent({ vars })} />
            <p className="lab-muted">Use these anywhere as {"{{name}}"}. Paste several &ldquo;name=value&rdquo; lines at once to fill the table. Values stay in this browser only.</p>
          </section>
        ) : <section><p className="lab-muted">Create an environment to keep values like base URLs and tokens in one place.</p></section>}
      </div>
      {decoding && <TokenDialog token={decoding.token} label={decoding.label} copy={copy} close={() => setDecoding(null)} />}
    </Modal>
  );
}
