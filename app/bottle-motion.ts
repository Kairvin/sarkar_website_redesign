// Shared, deterministic choreography. Durations are in seconds.
export const REVEAL_DURATION = 1.25;
export const SLIDE_DURATION = 1.1;
export function bezier(x:number, x1:number,y1:number,x2:number,y2:number){
  x=Math.min(1,Math.max(0,x));
  if(x===0||x===1)return x;
  const at=(t:number,a:number,b:number)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
  let lo=0,hi=1;
  for(let i=0;i<18;i++){const mid=(lo+hi)/2;if(at(mid,x1,x2)<x)lo=mid;else hi=mid;}
  return at((lo+hi)/2,y1,y2);
}
export const easeOut=(t:number)=>bezier(t,.23,1,.32,1);
export const easeInOut=(t:number)=>bezier(t,.77,0,.175,1);
export function revealPose(time:number){
  const lift=easeOut(time/.60);
  const cap=easeInOut((time-.36)/.89);
  const tilt=easeInOut((time-.22)/.85);
  return {lift:lift*.64,tilt:-tilt*.075,capY:4.44+cap*1.12,capX:cap*.18,capYaw:cap*1.05,capTilt:-cap*.12};
}
export function slidePose(progress:number,direction:1|-1){
  return {outX:-direction*8.5*easeInOut(progress/.82),inX:direction*8.5*(1-easeOut((progress-.18)/.82))};
}
