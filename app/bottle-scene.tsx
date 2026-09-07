'use client';
import {useEffect,useRef,useState} from 'react';
import {products,type ProductKey} from './products';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
type Controller={change:(key:ProductKey)=>void;reset:()=>void};
export default function BottleScene({product,opened,onOpenedChange}:{product:ProductKey;opened:boolean;onOpenedChange:(value:boolean)=>void}){
  const host=useRef<HTMLDivElement>(null),controller=useRef<Controller|null>(null),openRef=useRef(opened),callback=useRef(onOpenedChange);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  openRef.current=opened;callback.current=onOpenedChange;
  useEffect(()=>{controller.current?.change(product)},[product]);
  useEffect(()=>{
    const element=host.current;if(!element)return;const el:HTMLDivElement=element;
    let disposed=false,frame=0,visible=true,loadingId=0;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});}catch{setStatus('error');return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;el.appendChild(renderer.domElement);
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(30,1,.1,100);camera.position.set(.15,6.1,18.9);camera.lookAt(0,3.95,0);
    const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();
    const env=pmrem.fromScene(room,.035);scene.environment=env.texture;scene.environmentIntensity=.85;room.dispose();pmrem.dispose();
    scene.add(new THREE.AmbientLight(0xe4edff,1));
    const key=new THREE.DirectionalLight(0xeaf2ff,3.5);key.position.set(-5,8,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-6;key.shadow.camera.right=6;key.shadow.camera.top=10;key.shadow.camera.bottom=-5;key.shadow.bias=-.001;key.shadow.normalBias=.02;scene.add(key);
    const rim=new THREE.DirectionalLight(0xb8dcff,4);rim.position.set(4,4,-4);scene.add(rim);
    const fill=new THREE.DirectionalLight(0xffffff,1.5);fill.position.set(-3,3,-4);scene.add(fill);
    const plinthMat=new THREE.MeshPhysicalMaterial({color:products[product].floor,roughness:.43,metalness:.16,clearcoat:.3});
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(2.26,2.30,.30,128,1),plinthMat);plinth.position.y=-.16;plinth.receiveShadow=true;scene.add(plinth);
    const ringMat=new THREE.MeshStandardMaterial({color:0xd1dbe3,roughness:.24,metalness:.6});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.265,.013,8,128),ringMat);ring.rotation.x=Math.PI/2;ring.position.y=-.015;scene.add(ring);
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d')!;
    const grad=ctx.createRadialGradient(64,64,3,64,64,64);grad.addColorStop(0,'rgba(5,16,28,.6)');grad.addColorStop(.5,'rgba(5,16,28,.2)');grad.addColorStop(1,'rgba(5,16,28,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    const shadowTexture=new THREE.CanvasTexture(shadowCanvas);const shadowMat=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,opacity:.7});
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(4.4,4.4),shadowMat);shadow.rotation.x=-Math.PI/2;shadow.position.y=.001;scene.add(shadow);
    const rig=new THREE.Group();scene.add(rig);
    let model:THREE.Group|null=null,lid:THREE.Object3D|null=null;
    const lidY=4.44;
    const loader=new GLTFLoader();const cache=new Map<ProductKey,THREE.Group>();
    function disposeModel(root:THREE.Object3D){root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>{for(const value of Object.values(m))if(value instanceof THREE.Texture)value.dispose();m.dispose();});}});}
    async function change(key:ProductKey){
      const request=++loadingId;setStatus('loading');
      try{
        let loaded=cache.get(key);
        if(!loaded){const gltf=await loader.loadAsync(`/models/${key}.glb`);loaded=gltf.scene;if(disposed){disposeModel(loaded);return;}loaded.rotation.y=0;loaded.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=false;const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){if(m instanceof THREE.MeshPhysicalMaterial){m.envMapIntensity=1.0;if(m.transmission>0){m.thickness=.22;m.attenuationDistance=3.0;}}}}});cache.set(key,loaded);}
        if(disposed||request!==loadingId)return;
        if(model)rig.remove(model);model=loaded;rig.add(model);lid=model.getObjectByName('Bottle_Lid')||null;
        plinthMat.color.set(products[key].floor);setStatus('ready');
      }catch{if(request===loadingId&&!disposed){if(model){rig.remove(model);model=null;}setStatus('error');}}
    }
    const reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
    let proximity=0,px=0,py=0,lift=0,velocity=0,turn=0,drag=false,lastX=0,moved=false;
    function move(e:PointerEvent){if(drag){const dx=e.clientX-lastX;turn+=dx*.006;lastX=e.clientX;if(Math.abs(dx)>2)moved=true;return;}if(!fine.matches)return;const box=el.getBoundingClientRect();px=(e.clientX-box.left)/box.width*2-1;py=(e.clientY-box.top)/box.height*2-1;proximity=Math.max(0,1-Math.hypot(px*1.45,(py+.02)*.85));}
    const leave=()=>{proximity=0;px=0;py=0;};
    const down=(e:PointerEvent)=>{drag=true;moved=false;lastX=e.clientX;el.setPointerCapture(e.pointerId)};
    const up=()=>{if(drag&&!moved)callback.current(!openRef.current);drag=false};
    const cancel=()=>{drag=false;leave()};
    const reset=()=>{turn=0;proximity=0;callback.current(false)};
    const keydown=(e:KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();callback.current(!openRef.current)}else if(e.key==='Escape')reset();else if(e.key==='ArrowLeft'){e.preventDefault();turn-=.25;}else if(e.key==='ArrowRight'){e.preventDefault();turn+=.25;}};
    const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.position.z=camera.aspect<.85?23:18.9;camera.updateProjectionMatrix();};
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting},{threshold:0});intersection.observe(el);
    el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave);el.addEventListener('pointerdown',down);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('keydown',keydown);window.addEventListener('sarkar-reset',reset);
    let last=performance.now();
    function animate(now:number){frame=requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.025);last=now;if(!visible||document.hidden)return;
      const target=openRef.current?1:proximity;
      if(reduce.matches){lift=openRef.current?1:0;velocity=0;}else{velocity+=(100*(target-lift)-10*velocity)*dt;lift+=velocity*dt;}
      const t=THREE.MathUtils.clamp(lift,0,1.08);
      rig.position.y=t*.55;rig.rotation.z=reduce.matches?0:-t*.075+px*t*.035;rig.rotation.x=reduce.matches?0:py*t*.025;
      rig.rotation.y=reduce.matches?turn:THREE.MathUtils.damp(rig.rotation.y,turn+px*.10,6,dt);
      if(lid){const opening=THREE.MathUtils.smoothstep(t,.28,.95);lid.position.y=lidY+opening*1.20;lid.position.x=opening*.24;lid.rotation.z=reduce.matches?0:-opening*.11;}
      shadowMat.opacity=.7-t*.35;shadow.scale.setScalar(1+t*.24);renderer.render(scene,camera);
    }
    controller.current={change,reset};change(product);frame=requestAnimationFrame(animate);
    return()=>{disposed=true;cancelAnimationFrame(frame);controller.current=null;observer.disconnect();intersection.disconnect();el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);el.removeEventListener('pointerdown',down);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('keydown',keydown);window.removeEventListener('sarkar-reset',reset);cache.forEach(disposeModel);plinth.geometry.dispose();plinthMat.dispose();ring.geometry.dispose();ringMat.dispose();shadow.geometry.dispose();shadowMat.dispose();shadowTexture.dispose();env.dispose();renderer.dispose();renderer.domElement.remove();};
  },[]);
  return <div className="bottle-scene-wrap"><div ref={host} className="bottle-canvas" role="button" tabIndex={0} aria-label={`${products[product].name} interactive 3D bottle. Move closer to levitate, drag to rotate, or press Enter to open the lid. Arrow keys rotate.`} aria-pressed={opened}/>{status==='loading'&&<span className="model-loading" role="status">Preparing your fragrance…</span>}{status==='error'&&<div className="model-fallback"><img src={`/models/${product}-studio.png`} alt={`${products[product].name} studio render`}/><p>Studio view · 3D is unavailable on this device</p></div>}</div>
}
