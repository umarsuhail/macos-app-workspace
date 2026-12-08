"use client";
import { Particles, ParticlesProvider } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import type { ISourceOptions } from "@tsparticles/engine";

/** The exported tsParticles config, running live (hover and click it). */
export default function TsParticlesPreview({ options }: { options: object }) {
  return (
    <ParticlesProvider
      init={async (engine) => {
        await loadSlim(engine);
      }}
    >
      <Particles id="dm-tsparticles-preview" options={options as unknown as ISourceOptions} className="absolute inset-0" />
    </ParticlesProvider>
  );
}
