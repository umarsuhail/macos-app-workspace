"use client";

import { Suspense } from "react";
import { appsById } from "@/lib/app-registry";

export default function StandaloneApp({ id }: { id: string }) {
  const App = appsById[id].component;
  return (
    <main className="desktop standalone">
      <div className="app-viewport glass"><Suspense fallback={<div className="app-loading" aria-label="Loading app"><span/><span/><span/></div>}><App/></Suspense></div>
    </main>
  );
}
