import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute} from 'three';
import {FrameClock} from '../src/app/frame-clock.js';
import {RenderBudget} from '../src/render/render-budget.js';
import {uploadInstances} from '../src/render/instance-upload.js';

test('a phone has the same render cap when rotated and a smaller world buffer than desktop',()=>{
  const phone=new RenderBudget(true),desktop=new RenderBudget(false);
  for(const [width,height] of [[374,782],[276,328]]) {
    const ratio=phone.worldRatio(width,height,3);
    assert.ok(ratio<=1.5);
    assert.ok(width*height*ratio**2<=470001);
    assert.ok(desktop.worldRatio(width,height,3)>ratio);
    assert.ok(phone.overlayRatio(width,height,3)>=ratio);
  }
  const clock=new FrameClock();
  let rendered=0;
  for(let i=1;i<=120;i++) if(clock.tick(i*1000/60,phone.fps)!==null) rendered++;
  assert.ok(rendered>=59 && rendered<=61);
  assert.equal(phone.fps,30);
  assert.equal(desktop.fps,60);
});

test('resolution adapts after sustained slow delivery while short stalls and pause gaps are ignored',()=>{
  const phone=new RenderBudget(true),desktop=new RenderBudget(false);
  const normal=phone.worldRatio(374,782,3);
  for(let i=0;i<=40;i++) assert.equal(phone.observe(i*1000/30),false);
  phone.resetTiming();
  assert.equal(phone.observe(10000),false);
  let reductions=0;
  for(let i=1;i<=120;i++) {
    reductions+=Number(phone.observe(10000+i*50));
    assert.equal(desktop.observe(10000+i*50),false);
  }
  assert.equal(reductions,2);
  assert.ok(phone.worldRatio(374,782,3)<normal);
  assert.equal(phone.overlayRatio(374,782,3),new RenderBudget(true).overlayRatio(374,782,3));
  phone.resetTiming();
  assert.ok(phone.worldRatio(374,782,3)<normal);
});

test('instance uploads cover only the active entries and replace stale ranges',()=>{
  const matrices=new BufferAttribute(new Float32Array(16*100),16);
  uploadInstances(matrices,5);
  assert.deepEqual(matrices.updateRanges,[{start:0,count:80}]);
  uploadInstances(matrices,2);
  assert.deepEqual(matrices.updateRanges,[{start:0,count:32}]);
  assert.equal(matrices.version,2);
  uploadInstances(matrices,0);
  assert.equal(matrices.version,2);
});
