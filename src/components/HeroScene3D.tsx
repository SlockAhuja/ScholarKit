import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ThemeMode } from '../types';

interface HeroScene3DProps {
  theme: ThemeMode;
}

interface FloatingCluster {
  group: THREE.Group;
  basePos: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  bobAmp: number;
  bobSpeed: number;
  bobOffset: number;
  parallaxFactor: number;
  shellMat: THREE.MeshPhysicalMaterial;
  coreMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  ringMats: THREE.MeshStandardMaterial[];
  lightHex: { shell: number; core: number; edge: number };
  darkHex: { shell: number; core: number; edge: number };
}

interface SceneRefs {
  scene: THREE.Scene;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  haloMat: THREE.MeshStandardMaterial;
  pMat: THREE.MeshStandardMaterial;
  clusters: FloatingCluster[];
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function HeroScene3D({ theme }: HeroScene3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const refsRef = useRef<SceneRefs | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;
  const [webglFallback, setWebglFallback] = useState(false);

  // Dynamically re-tint scene when theme toggles without recreating WebGL context
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;
    const isDark = theme === 'dark';

    refs.scene.fog = new THREE.FogExp2(isDark ? 0x09090b : 0xf8fafc, 0.042);
    refs.hemiLight.color.setHex(isDark ? 0x312e81 : 0xeef2ff);
    refs.hemiLight.groundColor.setHex(isDark ? 0x09090b : 0xfdf4ff);
    refs.hemiLight.intensity = isDark ? 0.95 : 1.35;
    refs.keyLight.intensity = isDark ? 1.8 : 1.55;
    refs.haloMat.color.setHex(isDark ? 0x818cf8 : 0x6366f1);
    refs.haloMat.opacity = isDark ? 0.34 : 0.22;
    refs.pMat.opacity = isDark ? 0.8 : 0.6;

    for (const c of refs.clusters) {
      const pal = isDark ? c.darkHex : c.lightHex;
      c.shellMat.color.setHex(pal.shell);
      c.shellMat.opacity = isDark ? 0.36 : 0.42;
      c.coreMat.color.setHex(pal.core);
      c.edgeMat.color.setHex(pal.edge);
      c.edgeMat.opacity = isDark ? 0.55 : 0.35;
      c.ringMats.forEach((rm, idx) => {
        rm.color.setHex(pal.edge);
        rm.opacity = idx === 0 ? (isDark ? 0.62 : 0.48) : isDark ? 0.38 : 0.28;
      });
    }

    try {
      refs.renderer.render(refs.scene, refs.camera);
    } catch {
      setWebglFallback(true);
    }
  }, [theme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareWebGL();
    const initialDark = themeRef.current === 'dark';

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || 200;

    let renderer: THREE.WebGLRenderer | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    let frameId = 0;
    let isDisposed = false;
    let handlePointerMove: ((e: PointerEvent) => void) | null = null;
    let handlePointerLeave: (() => void) | null = null;
    let handleResize: (() => void) | null = null;

    try {
      const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(initialDark ? 0x09090b : 0xf8fafc, 0.042);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(0, 0.15, 11.2);

    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(
      initialDark ? 0x312e81 : 0xeef2ff,
      initialDark ? 0x09090b : 0xfdf4ff,
      initialDark ? 0.95 : 1.35,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, initialDark ? 1.8 : 1.55);
    keyLight.position.set(8, 10, 9);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x99f6e4, 0.85);
    fillLight.position.set(-8, -3, 5);
    scene.add(fillLight);

    const clusters: FloatingCluster[] = [];

    const addCluster = (opts: {
      pos: [number, number, number];
      scale: number;
      outerGeo: THREE.BufferGeometry;
      innerGeo: THREE.BufferGeometry;
      lightHex: { shell: number; core: number; edge: number };
      darkHex: { shell: number; core: number; edge: number };
      withRings?: boolean;
      rotSpeed: [number, number, number];
      bobAmp: number;
      bobSpeed: number;
      bobOffset: number;
      parallax: number;
    }) => {
      const pal = initialDark ? opts.darkHex : opts.lightHex;
      const group = new THREE.Group();
      group.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
      group.scale.setScalar(opts.scale);

      geometries.push(opts.outerGeo, opts.innerGeo);

      const coreMat = new THREE.MeshStandardMaterial({
        color: pal.core,
        roughness: 0.38,
        metalness: 0.36,
        flatShading: true,
      });
      const shellMat = new THREE.MeshPhysicalMaterial({
        color: pal.shell,
        roughness: 0.18,
        metalness: 0.05,
        transmission: isSoftwareGl ? 0 : 0.55,
        thickness: 1.1,
        ior: 1.46,
        transparent: true,
        opacity: initialDark ? 0.36 : 0.42,
        clearcoat: 0.85,
        flatShading: true,
        depthWrite: false,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: pal.edge,
        transparent: true,
        opacity: initialDark ? 0.55 : 0.35,
      });
      materials.push(coreMat, shellMat, edgeMat);

      const core = new THREE.Mesh(opts.innerGeo, coreMat);
      core.scale.setScalar(0.45);
      group.add(core);

      const shell = new THREE.Mesh(opts.outerGeo, shellMat);
      shell.renderOrder = 2;
      group.add(shell);

      const edgesGeo = new THREE.EdgesGeometry(opts.outerGeo);
      geometries.push(edgesGeo);
      const edges = new THREE.LineSegments(edgesGeo, edgeMat);
      edges.scale.setScalar(1.015);
      group.add(edges);

      const ringMats: THREE.MeshStandardMaterial[] = [];
      if (opts.withRings) {
        const ringGeo = new THREE.TorusGeometry(1.5, 0.025, 10, 56);
        geometries.push(ringGeo);
        const rm1 = new THREE.MeshStandardMaterial({
          color: pal.edge,
          roughness: 0.25,
          metalness: 0.8,
          transparent: true,
          opacity: initialDark ? 0.62 : 0.48,
        });
        materials.push(rm1);
        ringMats.push(rm1);
        const r1 = new THREE.Mesh(ringGeo, rm1);
        r1.rotation.x = Math.PI * 0.38;
        group.add(r1);
      }

      scene.add(group);
      clusters.push({
        group,
        basePos: new THREE.Vector3(opts.pos[0], opts.pos[1], opts.pos[2]),
        rotSpeed: new THREE.Vector3(opts.rotSpeed[0], opts.rotSpeed[1], opts.rotSpeed[2]),
        bobAmp: opts.bobAmp,
        bobSpeed: opts.bobSpeed,
        bobOffset: opts.bobOffset,
        parallaxFactor: opts.parallax,
        shellMat,
        coreMat,
        edgeMat,
        ringMats,
        lightHex: opts.lightHex,
        darkHex: opts.darkHex,
      });
    };

    // Flank clusters framing the slim banner cleanly
    addCluster({
      pos: [-6.4, 0.15, -1.0],
      scale: 0.95,
      outerGeo: new THREE.IcosahedronGeometry(1.0, 0),
      innerGeo: new THREE.OctahedronGeometry(0.9, 0),
      lightHex: { shell: 0xc7d2fe, core: 0x4f46e5, edge: 0x4f46e5 },
      darkHex: { shell: 0x4338ca, core: 0x818cf8, edge: 0x818cf8 },
      withRings: true,
      rotSpeed: [0.14, 0.22, 0.05],
      bobAmp: 0.18,
      bobSpeed: 0.65,
      bobOffset: 0.2,
      parallax: 0.55,
    });

    addCluster({
      pos: [6.4, -0.05, -1.1],
      scale: 0.92,
      outerGeo: new THREE.DodecahedronGeometry(0.95, 0),
      innerGeo: new THREE.IcosahedronGeometry(0.88, 0),
      lightHex: { shell: 0x99f6e4, core: 0x0d9488, edge: 0x0f766e },
      darkHex: { shell: 0x0f766e, core: 0x2dd4bf, edge: 0x2dd4bf },
      withRings: true,
      rotSpeed: [-0.12, 0.18, 0.08],
      bobAmp: 0.16,
      bobSpeed: 0.58,
      bobOffset: 1.7,
      parallax: 0.6,
    });

    addCluster({
      pos: [-3.9, 0.95, -3.5],
      scale: 0.45,
      outerGeo: new THREE.OctahedronGeometry(1.0, 0),
      innerGeo: new THREE.TetrahedronGeometry(0.9, 0),
      lightHex: { shell: 0xddd6fe, core: 0x7c3aed, edge: 0x7c3aed },
      darkHex: { shell: 0x6d28d9, core: 0xa78bfa, edge: 0xa78bfa },
      rotSpeed: [0.22, -0.18, 0.11],
      bobAmp: 0.14,
      bobSpeed: 0.8,
      bobOffset: 3.1,
      parallax: 0.32,
    });

    addCluster({
      pos: [4.0, -0.95, -3.2],
      scale: 0.44,
      outerGeo: new THREE.OctahedronGeometry(0.95, 0),
      innerGeo: new THREE.BoxGeometry(0.8, 0.8, 0.8),
      lightHex: { shell: 0xfecdd3, core: 0xe11d48, edge: 0xbe123c },
      darkHex: { shell: 0x9f1239, core: 0xfb7185, edge: 0xfb7185 },
      rotSpeed: [-0.18, 0.25, -0.09],
      bobAmp: 0.14,
      bobSpeed: 0.72,
      bobOffset: 4.4,
      parallax: 0.35,
    });

    const haloGeo = new THREE.TorusGeometry(7.2, 0.014, 10, 100);
    geometries.push(haloGeo);
    const haloMat = new THREE.MeshStandardMaterial({
      color: initialDark ? 0x818cf8 : 0x6366f1,
      roughness: 0.3,
      metalness: 0.7,
      transparent: true,
      opacity: initialDark ? 0.34 : 0.22,
    });
    materials.push(haloMat);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 0, -5.2);
    halo.rotation.x = Math.PI * 0.43;
    scene.add(halo);

    // Subtle instanced geometric dust
    const particleCount = 34;
    const pGeo = new THREE.OctahedronGeometry(0.05, 0);
    geometries.push(pGeo);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.3,
      transparent: true,
      opacity: initialDark ? 0.8 : 0.6,
    });
    materials.push(pMat);
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    particles.frustumCulled = false;

    const palette = [0x818cf8, 0x2dd4bf, 0xa78bfa, 0xfb7185, 0x94a3b8];
    const pSeeds: Array<{ x: number; y: number; z: number; scale: number; speed: number; phase: number }> = [];
    for (let i = 0; i < particleCount; i++) {
      const x = ((i / particleCount) * 2 - 1) * 9.5;
      const y = (((i * 29) % 100) / 100 - 0.5) * 3.4;
      const z = -1.6 - (i % 4) * 1.4;
      const scale = 0.6 + (i % 4) * 0.25;
      pSeeds.push({ x, y, z, scale, speed: 0.35 + (i % 5) * 0.08, phase: i * 0.7 });
      _dummy.position.set(x, y, z);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      particles.setMatrixAt(i, _dummy.matrix);
      _color.setHex(palette[i % palette.length]);
      particles.setColorAt(i, _color);
    }
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    particles.computeBoundingSphere();
    scene.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    refsRef.current = { scene, hemiLight, keyLight, haloMat, pMat, clusters, renderer, camera };

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };

    handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerTarget.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerTarget.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    handlePointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    handleResize = () => {
      if (!container || !renderer) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || 200;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    renderer.render(scene, camera);

    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      if (!renderer) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const tick = () => {
      if (isDisposed || !renderer) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      pointerCurrent.x = THREE.MathUtils.damp(pointerCurrent.x, pointerTarget.x, 3.2, dt);
      pointerCurrent.y = THREE.MathUtils.damp(pointerCurrent.y, pointerTarget.y, 3.2, dt);

      camera.position.x = pointerCurrent.x * 0.45;
      camera.position.y = 0.15 + pointerCurrent.y * 0.25;
      camera.lookAt(0, 0, -1.2);

      for (const c of clusters) {
        c.group.rotation.x += c.rotSpeed.x * dt;
        c.group.rotation.y += c.rotSpeed.y * dt;
        c.group.rotation.z += c.rotSpeed.z * dt;
        c.group.position.x = c.basePos.x + pointerCurrent.x * c.parallaxFactor * 0.55;
        c.group.position.y =
          c.basePos.y +
          Math.sin(elapsed * c.bobSpeed + c.bobOffset) * c.bobAmp +
          pointerCurrent.y * c.parallaxFactor * 0.35;
      }

      halo.rotation.z = elapsed * 0.06;

      for (let i = 0; i < particleCount; i++) {
        const s = pSeeds[i];
        _dummy.position.set(
          s.x + Math.sin(elapsed * s.speed * 0.5 + s.phase) * 0.18,
          s.y + Math.cos(elapsed * s.speed + s.phase) * 0.16,
          s.z,
        );
        _dummy.rotation.set(elapsed * 0.3 + s.phase, elapsed * 0.22 + s.phase, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        particles.setMatrixAt(i, _dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (!reducedMotion) {
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }
    } catch {
      setWebglFallback(true);
    }

    return () => {
      isDisposed = true;
      refsRef.current = null;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      if (handlePointerMove) window.removeEventListener('pointermove', handlePointerMove);
      if (handlePointerLeave) window.removeEventListener('pointerleave', handlePointerLeave);
      if (handleResize) window.removeEventListener('resize', handleResize);
      try {
        envTarget?.dispose();
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      } catch {
        // Ignore cleanup errors if WebGL context was already lost
      }
    };
  }, []);

  if (webglFallback) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-indigo-100/70 via-sky-50/50 to-violet-100/60 dark:from-indigo-950/55 dark:via-zinc-950/70 dark:to-teal-950/40"
      />
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    />
  );
}
