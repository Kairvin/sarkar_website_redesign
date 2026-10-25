'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { products, type ProductKey } from './products';

export interface FlyToBagHandle {
  fly: (
    startRect: DOMRect,
    endRect: DOMRect,
    product: ProductKey,
    onArrive?: () => void
  ) => void;
}

interface FlyingItem {
  id: number;
  product: ProductKey;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  startTime: number;
  onArrive?: () => void;
}

const DURATION = 820; // ms for luxury arc flight

// Shared model cache across flying instances
const gltfCache = new Map<ProductKey, THREE.Group>();
const gltfLoading = new Map<ProductKey, Promise<THREE.Group>>();

function loadModel(key: ProductKey): Promise<THREE.Group> {
  const cached = gltfCache.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = gltfLoading.get(key);
  if (pending) return pending;

  const loader = new GLTFLoader();
  const promise = loader.loadAsync(`/models/${key}.glb`).then(gltf => {
    // Enhance materials for miniature rendering
    gltf.scene.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (m instanceof THREE.MeshPhysicalMaterial) {
            m.envMapIntensity = 1.2;
            if (m.transmission > 0) {
              m.thickness = 0.3;
              m.attenuationDistance = 2.5;
            }
          }
        });
      }
    });
    gltfCache.set(key, gltf.scene);
    gltfLoading.delete(key);
    return gltf.scene;
  }).catch(err => {
    gltfLoading.delete(key);
    throw err;
  });

  gltfLoading.set(key, promise);
  return promise;
}

// Single miniature 3D canvas viewport
function MiniatureBottle({
  product,
  rotationY,
  rotationX,
  rotationZ,
}: {
  product: ProductKey;
  rotationY: number;
  rotationX: number;
  rotationZ: number;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [modelReady, setModelReady] = useState(false);
  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    bottleGroup: THREE.Group;
  } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let disposed = false;
    const width = 88;
    const height = 88;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 3.4, 15.5);
    camera.lookAt(0, 3.4, 0);

    // Dynamic studio lights for luxury sparkle
    const ambient = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(-4, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(products[product].floor, 2.5);
    rimLight.position.set(4, 5, -5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 1.2);
    fillLight.position.set(0, -3, 5);
    scene.add(fillLight);

    const bottleGroup = new THREE.Group();
    scene.add(bottleGroup);

    void loadModel(product).then(model => {
      if (disposed) return;
      const clone = model.clone(true);
      bottleGroup.add(clone);
      renderer.render(scene, camera);
      setModelReady(true);
    });

    sceneRef.current = { renderer, scene, camera, bottleGroup };

    return () => {
      disposed = true;
      if (el.contains(renderer.domElement)) {
        el.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [product]);

  useEffect(() => {
    if (!sceneRef.current) return;
    const { renderer, scene, camera, bottleGroup } = sceneRef.current;
    bottleGroup.rotation.y = rotationY;
    bottleGroup.rotation.x = rotationX;
    bottleGroup.rotation.z = rotationZ;
    renderer.render(scene, camera);
  }, [rotationY, rotationX, rotationZ]);

  return (
    <div
      ref={mountRef}
      style={{
        width: 88,
        height: 88,
        display: 'grid',
        placeItems: 'center',
        position: 'relative',
      }}
    >
      {/* Instant fallback cutout until 3D model is active */}
      {!modelReady && (
        <img
          src={`/models/${product}-studio.png`}
          alt=""
          style={{
            position: 'absolute',
            inset: 8,
            width: 'calc(100% - 16px)',
            height: 'calc(100% - 16px)',
            objectFit: 'contain',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}

const FlyToBag = forwardRef<FlyToBagHandle, object>(function FlyToBag(_, ref) {
  const [items, setItems] = useState<FlyingItem[]>([]);
  const nextId = useRef(1);

  // Lazily preload models after initial render so it doesn't compete with the main 3D scene
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const key of Object.keys(products) as ProductKey[]) {
        void loadModel(key).catch(() => {});
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      fly: (startRect, endRect, product, onArrive) => {
        const startX = startRect.left + startRect.width / 2;
        const startY = startRect.top + startRect.height / 2;
        const endX = endRect.left + endRect.width / 2;
        const endY = endRect.top + endRect.height / 2;

        const item: FlyingItem = {
          id: nextId.current++,
          product,
          startX,
          startY,
          endX,
          endY,
          startTime: performance.now(),
          onArrive,
        };

        setItems(prev => [...prev, item]);
      },
    }),
    []
  );

  return (
    <div
      className="fly-to-bag-layer"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 9999,
        overflow: 'hidden',
      }}
    >
      {items.map(item => (
        <FlyingInstance
          key={item.id}
          item={item}
          onDone={() => {
            setItems(prev => prev.filter(i => i.id !== item.id));
          }}
        />
      ))}
    </div>
  );
});

function FlyingInstance({
  item,
  onDone,
}: {
  item: FlyingItem;
  onDone: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const arrivedRef = useRef(false);

  useEffect(() => {
    let frameId: number;

    const animate = (now: number) => {
      const elapsed = now - item.startTime;
      const p = Math.min(1, elapsed / DURATION);
      setProgress(p);

      if (p >= 0.88 && !arrivedRef.current) {
        arrivedRef.current = true;
        item.onArrive?.();
      }

      if (p < 1) {
        frameId = requestAnimationFrame(animate);
      } else {
        onDone();
      }
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [item, onDone]);

  // Luxury bezier easing for motion
  // Parametric progression
  const t = Math.pow(progress, 0.85);

  // Parabolic upward curve: apex reaches upwards by 150px at mid-flight
  const arcLift = -150 * 4 * progress * (1 - progress);

  const currentX = item.startX + (item.endX - item.startX) * t;
  const currentY = item.startY + (item.endY - item.startY) * t + arcLift;

  // Scale: starts at 0.35 at button -> expands to 1.05 at apex -> shrinks to 0.18 at bag
  let scale = 1;
  if (progress < 0.22) {
    scale = 0.35 + (1.05 - 0.35) * (progress / 0.22);
  } else if (progress < 0.72) {
    scale = 1.05 - 0.05 * ((progress - 0.22) / 0.5);
  } else {
    const fadeOut = (progress - 0.72) / 0.28;
    scale = 1.0 - 0.82 * Math.pow(fadeOut, 1.5);
  }

  // Opacity: fades in rapidly, stays 1.0, fades sharply into bag at the very end
  let opacity = 1;
  if (progress < 0.08) {
    opacity = progress / 0.08;
  } else if (progress > 0.85) {
    opacity = Math.max(0, 1 - (progress - 0.85) / 0.15);
  }

  // 3D rotation parameters
  const rotationY = progress * Math.PI * 3.2; // ~1.6 full rotations
  const rotationX = Math.sin(progress * Math.PI) * 0.32;
  const rotationZ = -Math.sin(progress * Math.PI) * 0.28;

  const washColor = products[item.product].floor;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${currentX - 44}px, ${currentY - 44}px, 0) scale(${scale})`,
        opacity,
        willChange: 'transform, opacity',
        filter: `drop-shadow(0 8px 24px ${washColor}66)`,
      }}
    >
      {/* Luxury stardust glow ring behind the miniature */}
      <div
        style={{
          position: 'absolute',
          inset: -10,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${washColor}55 0%, transparent 70%)`,
          filter: 'blur(8px)',
          pointerEvents: 'none',
        }}
      />
      <MiniatureBottle
        product={item.product}
        rotationY={rotationY}
        rotationX={rotationX}
        rotationZ={rotationZ}
      />
    </div>
  );
}

export default FlyToBag;
