'use client';
import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import {REVEAL_DURATION,SLIDE_DURATION,revealPose,slidePose,easeInOut} from './bottle-motion';
import {products,type ProductKey} from './products';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
export type BottleSceneHandle={prepare:(key:ProductKey)=>Promise<void>;transitionTo:(key:ProductKey,direction:1|-1)=>Promise<void>};
type Controller=BottleSceneHandle & {syncProduct:(key:ProductKey)=>void;reset:()=>void};
const BottleScene=forwardRef<BottleSceneHandle,{product:ProductKey;opened:boolean;onOpenedChange:(value:boolean)=>void}>(function BottleScene({product,opened,onOpenedChange},ref){
  const host=useRef<HTMLDivElement>(null),controller=useRef<Controller|null>(null),openRef=useRef(opened),callback=useRef(onOpenedChange);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  openRef.current=opened;callback.current=onOpenedChange;
  useImperativeHandle(ref,()=>({prepare:async key=>{await controller.current?.prepare(key)},transitionTo:async(key,direction)=>{await controller.current?.transitionTo(key,direction)}}),[]);
  useEffect(()=>{controller.current?.syncProduct(product)},[product]);
  useEffect(()=>{
    const element=host.current;if(!element)return;const el:HTMLDivElement=element;
    let disposed=false,frame=0,visible=true;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});}catch{setStatus('error');return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;el.appendChild(renderer.domElement);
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

    type Exhibit={root:THREE.Group;model:THREE.Group;mixer:THREE.AnimationMixer;action:THREE.AnimationAction};
    type Slide={from:Exhibit;to:Exhibit;direction:1|-1;elapsed:number;resolve:()=>void;floorFrom:THREE.Color;floorTo:THREE.Color};
    let current:Exhibit|null=null,slide:Slide|null=null,targetKey=product;
    let playhead=0,playbackRate=0,hovered=false,px=0,turn=0,drag=false,lastX=0,totalDrag=0;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const loader=new GLTFLoader(),cache=new Map<ProductKey,Exhibit>(),pending=new Map<ProductKey,Promise<Exhibit>>();
    function disposeExhibit(ex:Exhibit){
      ex.mixer.stopAllAction();ex.mixer.uncacheRoot(ex.root);
      ex.model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>{for(const value of Object.values(m))if(value instanceof THREE.Texture)value.dispose();m.dispose();});}});
    }
    // Explicit keyframe tracks: lift, settle into a tilt, then rotate and raise the cap.
    function makeExhibit(model:THREE.Group):Exhibit{
      const root=new THREE.Group();root.add(model);
      model.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){if(m instanceof THREE.MeshPhysicalMaterial){m.envMapIntensity=1;if(m.transmission>0){m.thickness=.22;m.attenuationDistance=3;}}}}});
      const times=Array.from({length:126},(_,i)=>i/100),poses=times.map(revealPose);
      const tracks=[
        new THREE.NumberKeyframeTrack('.position[y]',times,poses.map(p=>p.lift)),
        new THREE.NumberKeyframeTrack('.rotation[z]',times,poses.map(p=>p.tilt)),
        new THREE.NumberKeyframeTrack('Bottle_Lid.position[y]',times,poses.map(p=>p.capY)),
        new THREE.NumberKeyframeTrack('Bottle_Lid.position[x]',times,poses.map(p=>p.capX)),
        new THREE.NumberKeyframeTrack('Bottle_Lid.rotation[y]',times,poses.map(p=>p.capYaw)),
        new THREE.NumberKeyframeTrack('Bottle_Lid.rotation[z]',times,poses.map(p=>p.capTilt)),
      ];
      const mixer=new THREE.AnimationMixer(root),action=mixer.clipAction(new THREE.AnimationClip('Lift then uncrown',REVEAL_DURATION,tracks));
      action.play();action.paused=true;
      return {root,model,mixer,action};
    }
    function load(key:ProductKey):Promise<Exhibit>{
      const cached=cache.get(key);if(cached)return Promise.resolve(cached);
      const inflight=pending.get(key);if(inflight)return inflight;
      const promise=loader.loadAsync(`/models/${key}.glb`).then(gltf=>{const ex=makeExhibit(gltf.scene);if(disposed){disposeExhibit(ex);throw new Error('Viewer closed');}cache.set(key,ex);pending.delete(key);return ex;}).catch(error=>{pending.delete(key);throw error;});
      pending.set(key,promise);return promise;
    }
    function apply(ex:Exhibit,time:number){ex.action.time=time;ex.mixer.update(0);}
    function finishSlide(){if(!slide)return;scene.remove(slide.from.root);slide.to.root.position.x=0;current=slide.to;plinthMat.color.copy(slide.floorTo);slide.resolve();slide=null;el.dataset.transition='idle';}
    async function transitionTo(key:ProductKey,direction:1|-1){
      if(disposed||targetKey===key&&current)return;
      const next=await load(key);if(disposed)return;
      if(slide)finishSlide();targetKey=key;hovered=false;playhead=0;playbackRate=0;turn=0;
      apply(next,0);next.root.rotation.y=0;next.root.position.x=0;
      if(!current||current===next||reduce.matches){if(current)scene.remove(current.root);current=next;scene.add(next.root);plinthMat.color.set(products[key].floor);setStatus('ready');el.dataset.product=key;return;}
      scene.add(next.root);next.root.position.x=direction*8.5;
      el.dataset.transition='sliding';el.dataset.product=key;
      return new Promise<void>(resolve=>{slide={from:current!,to:next,direction,elapsed:0,resolve,floorFrom:plinthMat.color.clone(),floorTo:new THREE.Color(products[key].floor)};});
    }
    async function syncProduct(key:ProductKey){
      if(targetKey===key&&current)return;
      if(!current){targetKey=key;try{const ex=await load(key);if(disposed||targetKey!==key)return;current=ex;scene.add(ex.root);apply(ex,0);el.dataset.product=key;plinthMat.color.set(products[key].floor);setStatus('ready');
        // Cache the small GLB collection while the first bottle is already visible.
        for(const other of Object.keys(products) as ProductKey[])if(other!==key)void load(other).catch(()=>{});
      }catch{if(!disposed)setStatus('error');}}
      else await transitionTo(key,1);
    }
    const center=new THREE.Vector3(),upper=new THREE.Vector3(),lower=new THREE.Vector3(),edge=new THREE.Vector3();
    function move(e:PointerEvent){
      if(drag){const dx=e.clientX-lastX;turn+=dx*.006;lastX=e.clientX;totalDrag+=Math.abs(dx);return;}
      // Actual mouse/pen events identify hover-capable input, including hybrid devices.
      if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return;
      if(slide||!current){hovered=false;return;}
      const box=el.getBoundingClientRect();center.set(0,3.5,0).project(camera);upper.set(0,7.2,0).project(camera);lower.set(0,0,0).project(camera);edge.set(1.5,3.5,0).project(camera);
      const cx=box.left+(center.x+1)*box.width/2,top=box.top+(1-upper.y)*box.height/2,bottom=box.top+(1-lower.y)*box.height/2;
      const halfWidth=Math.abs(edge.x-center.x)*box.width/2+70+(hovered?28:0);
      const inRange=Math.abs(e.clientX-cx)<halfWidth&&e.clientY>top-40&&e.clientY<bottom+30;
      hovered=inRange;px=inRange?THREE.MathUtils.clamp((e.clientX-cx)/halfWidth,-1,1):0;
    }
    const leaveWindow=()=>{hovered=false;px=0;};
    const down=(e:PointerEvent)=>{if(slide)return;drag=true;totalDrag=0;lastX=e.clientX;el.setPointerCapture(e.pointerId)};
    const up=()=>{if(drag&&totalDrag<5)callback.current(!openRef.current);drag=false;};
    const cancel=()=>{drag=false;leaveWindow()};
    const reset=()=>{turn=0;hovered=false;callback.current(false)};
    const keydown=(e:KeyboardEvent)=>{if(slide)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();callback.current(!openRef.current)}else if(e.key==='Escape')reset();else if(e.key==='ArrowLeft'){e.preventDefault();turn-=.25;}else if(e.key==='ArrowRight'){e.preventDefault();turn+=.25;}};
    const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.position.z=camera.aspect<.85?23:18.9;camera.updateProjectionMatrix();};
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting},{threshold:0});intersection.observe(el);
    window.addEventListener('pointermove',move,{passive:true});window.addEventListener('blur',leaveWindow);document.documentElement.addEventListener('pointerleave',leaveWindow);
    el.addEventListener('pointerdown',down);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('keydown',keydown);window.addEventListener('sarkar-reset',reset);
    let last=performance.now(),lastProgress=-1;
    function animate(now:number){
      frame=requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;
      // Finish state transitions even when scrolling away; skip GPU work offscreen.
      if(document.hidden)return;
      if(slide){slide.elapsed+=dt;const progress=Math.min(1,slide.elapsed/SLIDE_DURATION),pose=slidePose(progress,slide.direction);slide.from.root.position.x=pose.outX;slide.to.root.position.x=pose.inX;plinthMat.color.lerpColors(slide.floorFrom,slide.floorTo,easeInOut(progress));if(progress===1)finishSlide();}
      else if(current){
        const target=(openRef.current||hovered)?REVEAL_DURATION:0;
        if(reduce.matches){playhead=openRef.current?REVEAL_DURATION:0;playbackRate=0;}
        else{const wanted=Math.abs(target-playhead)<.001?0:Math.sign(target-playhead);playbackRate=THREE.MathUtils.damp(playbackRate,wanted,12,dt);playhead=THREE.MathUtils.clamp(playhead+playbackRate*dt,0,REVEAL_DURATION);}
        apply(current,playhead);current.root.rotation.y=reduce.matches?turn:THREE.MathUtils.damp(current.root.rotation.y,turn+px*.05,6,dt);
        const pose=revealPose(playhead);shadowMat.opacity=.7-pose.lift*.55;shadow.scale.setScalar(1+pose.lift*.36);
        const progress=Math.round(playhead/REVEAL_DURATION*100);if(progress!==lastProgress){el.dataset.revealProgress=String(progress);lastProgress=progress;}
      }
      el.dataset.reducedMotion=String(reduce.matches);
      if(visible)renderer.render(scene,camera);
    }
    controller.current={prepare:async key=>{await load(key)},transitionTo,syncProduct:key=>{void syncProduct(key)},reset};
    void syncProduct(product);frame=requestAnimationFrame(animate);
    return()=>{disposed=true;slide?.resolve();cancelAnimationFrame(frame);controller.current=null;observer.disconnect();intersection.disconnect();window.removeEventListener('pointermove',move);window.removeEventListener('blur',leaveWindow);document.documentElement.removeEventListener('pointerleave',leaveWindow);el.removeEventListener('pointerdown',down);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('keydown',keydown);window.removeEventListener('sarkar-reset',reset);cache.forEach(disposeExhibit);plinth.geometry.dispose();plinthMat.dispose();ring.geometry.dispose();ringMat.dispose();shadow.geometry.dispose();shadowMat.dispose();shadowTexture.dispose();env.dispose();renderer.dispose();renderer.domElement.remove();};
  },[]);
  return <div className="bottle-scene-wrap"><div ref={host} className="bottle-canvas" role="button" tabIndex={0} aria-label={`${products[product].name} interactive 3D bottle. Move closer to levitate, drag to rotate, or press Enter to open the lid. Arrow keys rotate.`} aria-pressed={opened}/>{status==='loading'&&<span className="model-loading" role="status">Preparing your fragrance…</span>}{status==='error'&&<div className="model-fallback"><img src={`/models/${product}-studio.png`} alt={`${products[product].name} studio render`}/><p>Studio view · 3D is unavailable on this device</p></div>}</div>
});
export default BottleScene;
