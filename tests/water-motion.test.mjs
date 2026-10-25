import assert from 'node:assert/strict';
import {test} from 'node:test';
import {waterPose,splashPose,DROP_COUNT} from '../app/water-motion.ts';
import {fragranceNotes} from '../app/fragrance-notes.ts';
import {access} from 'node:fs/promises';

test('all four fragrances have three matching artwork layers',async()=>{
  for(const [key,layers] of Object.entries(fragranceNotes)) {
    assert.equal(layers.length,3);
    for(const id of ['top','heart','base']) await access(new URL('../public/notes/'+key+'-'+id+'.webp',import.meta.url));
  }
  await access(new URL('../public/notes/water-splash.webp',import.meta.url));
});
test('droplets stay finite and inside the composition through reveal and reverse',()=>{
  for(let t=0;t<1.66;t+=.01) for(let i=0;i<DROP_COUNT;i++){
    const p=waterPose(t,i);
    assert.ok(Object.values(p).every(Number.isFinite));
    assert.ok(Math.abs(p.x)<4.1 && p.y>.8 && p.y<8);
    assert.ok(p.opacity>=0 && p.opacity<=1);
  }
  assert.equal(splashPose(0).opacity,0);
  assert.deepEqual(waterPose(.7,10),waterPose(.7,10));
});
test('reduced motion water uses fixed positions and gently fades',()=>{
  for(let i=0;i<DROP_COUNT;i++){
    const a=waterPose(.1,i,true),b=waterPose(1.65,i,true);
    assert.equal(a.x,b.x);assert.equal(a.y,b.y);assert.equal(a.stretch,1);
  }
  assert.equal(splashPose(.1,true).scale,1);
  assert.equal(splashPose(.1,true).rotation,0);
});
