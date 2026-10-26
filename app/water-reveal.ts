import * as THREE from 'three';
import {DROP_COUNT, waterPose, splashPose} from './water-motion';

export function createWaterReveal(parent: THREE.Group, camera: THREE.Camera) {
  const geometry = new THREE.SphereGeometry(1, 12, 10);
  const material = new THREE.MeshPhysicalMaterial({color: '#e4f3ff', roughness: .07, metalness: .05, transmission: .35, thickness: .09, ior: 1.333, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.8, transparent: true, opacity: 0, depthWrite: false});
  const drops = new THREE.InstancedMesh(geometry, material, DROP_COUNT);
  drops.name = 'Refractive splash droplets';
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  parent.add(drops);
  const splashMaterial = new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const splashReveal = {value: 0};
  splashMaterial.onBeforeCompile = shader => {
    shader.uniforms.uSplashReveal = splashReveal;
    shader.fragmentShader = `uniform float uSplashReveal;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      #ifdef USE_MAP
        // A soft angular wipe changes visibility only; the final texture is untouched.
        vec2 splashOffset = vMapUv - vec2(0.5);
        float splashAngle = mod(atan(splashOffset.x, splashOffset.y) + 6.28318530718, 6.28318530718) / 6.28318530718;
        float splashFeather = 0.065;
        float splashFront = uSplashReveal * (1.0 + splashFeather);
        diffuseColor.a *= 1.0 - smoothstep(splashFront - splashFeather, splashFront, splashAngle);
      #endif`
    );
  };
  splashMaterial.customProgramCacheKey = () => 'splash-angular-reveal-v1';
  const splashGeometry = new THREE.PlaneGeometry(1,1);
  const splash = new THREE.Mesh(splashGeometry,splashMaterial);
  splash.name = 'Fine water splash';
  splash.position.set(0,4.25,-2.6);
  parent.add(splash);
  const dummy = new THREE.Object3D();
  let texture: THREE.Texture | null = null, pending: Promise<void> | null = null, disposed = false;
  function load() {
    if (texture) return Promise.resolve();
    if (pending) return pending;
    pending = new THREE.TextureLoader().loadAsync('/notes/water-splash.webp').then(map => {
      if (disposed) { map.dispose(); return; }
      map.colorSpace = THREE.SRGBColorSpace;
      texture = map;
      splashMaterial.map = map;
      splashMaterial.needsUpdate = true;
    }).finally(() => {pending = null;});
    return pending;
  }
  function update(time: number, accent: string, reduced: boolean, fade: number) {
    drops.visible = time > 0 && fade > 0;
    if (!drops.visible) { splash.visible = false; return; }
    const pose = splashPose(time,reduced);
    splash.visible = !!texture && pose.opacity > 0;
    splash.quaternion.copy(camera.quaternion);
    splash.rotateZ(pose.rotation);
    splash.scale.set(7.5 * pose.scale,6.8 * pose.scale,1);
    splashMaterial.color.set(accent);
    splashMaterial.opacity = pose.opacity * fade;
    splashReveal.value = pose.reveal;
    material.color.set(accent);
    material.opacity = Math.min(1,time * 5) * .8 * fade;
    for(let i=0;i<DROP_COUNT;i++) {
      const drop = waterPose(time,i,reduced);
      dummy.position.set(drop.x,drop.y,drop.z);
      dummy.rotation.set(0,0,drop.angle-Math.PI/2);
      const r = drop.radius * (.7 + .3 * drop.opacity);
      dummy.scale.set(r,r*drop.stretch,r);
      dummy.updateMatrix();
      drops.setMatrixAt(i,dummy.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  }
  function dispose() { disposed=true; geometry.dispose();material.dispose();splashGeometry.dispose();splashMaterial.dispose();texture?.dispose(); }
  return {load,update,dispose};
}
