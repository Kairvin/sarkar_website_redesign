import * as THREE from 'three';
import { notePose, noteLayout, NOTE_LAYOUT } from './note-motion';
import { fragranceNotes, noteAccent } from './fragrance-notes';
import type { ProductKey } from './products';
import { createWaterReveal } from './water-reveal';

type NoteSet = {textures: THREE.Texture[]; materials: THREE.MeshBasicMaterial[]; images: THREE.Mesh[]; group: THREE.Group};
export function createFragranceReveal(scene: THREE.Scene, camera: THREE.Camera, anisotropy: number) {
  const root = new THREE.Group();
  root.name = 'Fragrance ingredient reveal';
  scene.add(root);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const loader = new THREE.TextureLoader();
  const sets = new Map<ProductKey, NoteSet>();
  const pending = new Map<ProductKey, Promise<void>>();
  const water = createWaterReveal(root, camera);
  const anchor = new THREE.Vector3();
  let disposed = false, labelledProduct: ProductKey | null = null;

  function load(key: ProductKey): Promise<void> {
    void water.load().catch(() => {}); // Optional splash failure never blocks the product.
    if (sets.has(key)) return Promise.resolve();
    const inflight = pending.get(key);
    if (inflight) return inflight;
    const promise = Promise.allSettled(NOTE_LAYOUT.map(note => loader.loadAsync(`/notes/${key}-${note.id}.webp`))).then(results => {
      const textures = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      if (disposed || textures.length !== NOTE_LAYOUT.length) {
        textures.forEach(texture => texture.dispose());
        if (!disposed) throw new Error('Ingredient artwork could not load');
        return;
      }
      const group = new THREE.Group();
      group.visible = false;
      root.add(group);
      const materials: THREE.MeshBasicMaterial[] = [];
      const images = textures.map((texture, index) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(anisotropy, 8);
        const material = new THREE.MeshBasicMaterial({map: texture, transparent: true, opacity: 0, depthWrite: false, toneMapped: false});
        const plane = new THREE.Mesh(geometry, material);
        plane.name = `${key} ${NOTE_LAYOUT[index].id} notes`;
        plane.renderOrder = 1;
        plane.frustumCulled = false;
        group.add(plane);
        materials.push(material);
        return plane;
      });
      sets.set(key, {textures, materials, images, group});
    }).finally(() => pending.delete(key));
    pending.set(key, promise);
    return promise;
  }

  function update(time: number, key: ProductKey | null, reducedMotion: boolean, offsetX: number, fade: number, width: number, height: number, labelRoot: HTMLElement | null) {
    const set = key ? sets.get(key) : undefined;
    root.visible = !!key && time > 0 && fade > 0;
    root.position.x = offsetX;
    sets.forEach(value => { value.group.visible = value === set && root.visible; });
    water.update(time, key ? noteAccent[key] : '#ffffff', reducedMotion, fade);
    if (labelRoot) {
      labelRoot.dataset.visible = String(root.visible && !!set);
      if (key && labelledProduct !== key) {
        labelledProduct = key;
        Array.from(labelRoot.children).forEach((label, index) => {
          const lines = label.querySelector('.note-ingredients');
          if (lines) lines.replaceChildren(...fragranceNotes[key][index].map(line => {
            const span = document.createElement('span');
            span.textContent = line;
            return span;
          }));
        });
      }
    }
    NOTE_LAYOUT.forEach((_, index) => {
      const note = noteLayout(index, width < 500);
      const label = labelRoot?.children[index] as HTMLElement | undefined;
      if (!root.visible || !set) { if (label) label.style.opacity = '0'; return; }
      const pose = notePose(time, index, reducedMotion, width < 500);
      const plane = set.images[index];
      plane.position.set(pose.x, pose.y, pose.z);
      plane.quaternion.copy(camera.quaternion);
      plane.rotateZ(pose.roll);
      plane.scale.setScalar(note.size * pose.scale);
      set.materials[index].opacity = pose.opacity * fade;
      if (label) {
        anchor.set(note.x + offsetX, note.y - note.size * .43, pose.z).project(camera);
        label.style.transform = `translate3d(${(anchor.x + 1) * width / 2}px,${(1 - anchor.y) * height / 2}px,0) translateX(-50%)`;
        label.style.opacity = String(pose.labelOpacity * fade);
      }
    });
  }

  function dispose() {
    disposed = true;
    scene.remove(root);
    geometry.dispose();
    water.dispose();
    sets.forEach(set => {
      set.materials.forEach(material => material.dispose());
      set.textures.forEach(texture => texture.dispose());
    });
    sets.clear();
  }
  return {load, update, dispose, ready: (key: ProductKey) => sets.has(key)};
}

