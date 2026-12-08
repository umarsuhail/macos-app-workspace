"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useScroller } from "./scroller";

const PARTICLE_COUNT = 220;
const INITIAL_PARTICLES = 100; // Reduced initial load
const FIELD_DEPTH = 60;
const FIELD_WIDTH = 44;
const CAMERA_Z = 18;
const PHASE_SCROLL_SCREENS = 3;
const MOBILE_BREAKPOINT = 768;

function createCircleTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.6, "rgba(255,255,255,0.6)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// The starfield fills its (sticky) parent and follows the window's scroller,
// not the browser window, so it works at any window size.
export default function SpaceParticles() {
  const scroller = useScroller();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = () => Math.max(canvas.clientWidth, 1);
    const height = () => Math.max(canvas.clientHeight, 1);

    const isMobile = width() <= MOBILE_BREAKPOINT;
    const initialCount = isMobile ? 50 : INITIAL_PARTICLES;
    const finalCount = isMobile ? 120 : PARTICLE_COUNT;
    const fieldWidth = isMobile ? 34 : FIELD_WIDTH;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width() / height(), 0.1, 200);
    camera.position.z = CAMERA_Z;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false, // Disabled for better performance
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); // Reduced from 2
    // CSS sizes the canvas; only the drawing buffer follows it.
    renderer.setSize(width(), height(), false);

    // Rounded, faded-blue starfield drifting through the z axis
    const positions = new Float32Array(finalCount * 3);
    const speeds = new Float32Array(finalCount);

    for (let i = 0; i < finalCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * fieldWidth;
      positions[i * 3 + 1] = (Math.random() - 0.5) * fieldWidth * 0.6;
      positions[i * 3 + 2] = -Math.random() * FIELD_DEPTH;
      speeds[i] = 0.4 + Math.random() * 0.8;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setDrawRange(0, initialCount); // Start with fewer particles

    const material = new THREE.PointsMaterial({
      map: createCircleTexture(),
      color: new THREE.Color("#93c5fd"),
      size: 0.3,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.70,
      depthWrite: false,
    });
    const field = new THREE.Points(geometry, material);
    scene.add(field);

    const normalColor = new THREE.Color("#93c5fd");
    const skyBlueColor = new THREE.Color("#9ad6ff");
    const endWhiteColor = new THREE.Color("#f8fbff");
    const phaseColor = new THREE.Color();

    const mouse = { x: 0, y: 0 };
    const rotation = { x: 0, y: 0 };
    let scrollVelocity = 0;
    let lastScrollY = scroller.scrollTop;
    const getBlueProgress = (y: number) => {
      const viewport = scroller.clientHeight;
      const start = viewport * PHASE_SCROLL_SCREENS;
      const maxScroll = scroller.scrollHeight - viewport;
      const span = Math.max(maxScroll - start, viewport);
      return THREE.MathUtils.clamp((y - start) / span, 0, 1);
    };

    let blueProgress = getBlueProgress(scroller.scrollTop);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = scroller.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      mouse.y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
    };

    const handleWheel = (e: WheelEvent) => {
      scrollVelocity += e.deltaY * 0.001;
    };

    const handleScroll = () => {
      const currentY = scroller.scrollTop;
      scrollVelocity += (currentY - lastScrollY) * 0.006;
      lastScrollY = currentY;
      blueProgress = getBlueProgress(currentY);
    };

    const resizeObserver = new ResizeObserver(() => {
      camera.aspect = width() / height();
      camera.updateProjectionMatrix();
      renderer.setSize(width(), height(), false);
    });
    resizeObserver.observe(canvas);

    scroller.addEventListener("mousemove", handleMouseMove);
    scroller.addEventListener("wheel", handleWheel, { passive: true });
    scroller.addEventListener("scroll", handleScroll, { passive: true });

    let rafId: number;
    const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
    const posArray = posAttr.array as Float32Array;
    let currentParticleCount = initialCount;

    // Gradually add more particles after initial load
    let lastParticleAddTime = 0;
    const addParticlesGradually = () => {
      const now = Date.now();
      if (now - lastParticleAddTime > 1000 && currentParticleCount < finalCount) {
        const increment = Math.min(100, finalCount - currentParticleCount);
        currentParticleCount += increment;
        geometry.setDrawRange(0, currentParticleCount);
        lastParticleAddTime = now;
      }
    };

    const animate = (time: number) => {
      rafId = requestAnimationFrame(animate);
      addParticlesGradually();

      rotation.x += (mouse.y * 0.08 - rotation.x) * 0.04;
      rotation.y += (mouse.x * 0.08 - rotation.y) * 0.04;
      field.rotation.x = rotation.x;
      field.rotation.y = rotation.y;

      // Particles drift forward only in response to scroll/wheel input
      scrollVelocity *= 0.9;
      const warp = THREE.MathUtils.clamp(scrollVelocity, -2, 2);
      const t = time * 0.001;

      const blueMix = Math.min(blueProgress / 0.72, 1);
      const endPhaseMix = THREE.MathUtils.clamp((blueProgress - 0.72) / 0.28, 0, 1);

      phaseColor.lerpColors(normalColor, skyBlueColor, blueMix);
      phaseColor.lerp(endWhiteColor, endPhaseMix);
      material.color.lerp(phaseColor, 0.06);
      const targetOpacity = THREE.MathUtils.lerp(0.6, 0.3, endPhaseMix);
      material.opacity += (targetOpacity - material.opacity) * 0.06;

      // Slow whole-field drift keeps the stars alive without per-particle math
      field.rotation.z = t * 0.004;

      // Only rewrite positions while scroll warp is actually moving the field
      if (Math.abs(warp) > 0.001) {
        for (let i = 0; i < currentParticleCount; i++) {
          const base = i * 3 + 2;
          let z = posArray[base];
          z += warp * speeds[i];
          if (z > CAMERA_Z - 3) z -= FIELD_DEPTH;
          else if (z < CAMERA_Z - FIELD_DEPTH - 3) z += FIELD_DEPTH;
          posArray[base] = z;
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };
    animate(0);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      scroller.removeEventListener("mousemove", handleMouseMove);
      scroller.removeEventListener("wheel", handleWheel);
      scroller.removeEventListener("scroll", handleScroll);
      renderer.dispose();
      geometry.dispose();
      material.map?.dispose();
      material.dispose();
    };
  }, [scroller]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
