import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Object3D,Scene,Texture,Vector2,Vector3} from 'three';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';
import {upgradeAirframe} from '../src/game/player.js';
import {MAX_AIRCRAFT_WRECKS} from '../src/game/rules.js';
import {AircraftDebris} from '../src/render/aircraft-debris.js';
import {splitAirframe} from '../src/render/airframe-breakup.js';
import {landingTime,panelContact,poseFloatingPanel,wreckPosition} from '../src/render/floating-wreckage.js';

test('aircraft destruction snapshots the airframe and its motion while surface targets use a normal blast',()=>{
  const game=new Mission(blankProfile());
  upgradeAirframe(game,'petrel');
  const enemy=game.spawn('interceptor',3,7,-1);
  game.updateEnemies(1/60);
  const {heading,flightVx,flightVy}=enemy;
  game.damageEnemy(enemy,enemy.hp);
  enemy.heading=0;
  const wreck=game.effects.at(-1);
  assert.equal(wreck.kind,'blast');
  assert.deepEqual(wreck.airframe,{
    kind:'interceptor',player:false,heading,bank:enemy.bank,vx:flightVx,vy:flightVy
  });
  assert.ok(wreck.airframe.vy<0);
  const turret=game.spawn('turret',0,5);
  game.damageEnemy(turret,turret.hp);
  assert.equal(game.effects.at(-1).airframe,undefined);

  const p=game.player;
  p.shield=0;p.hull=1;
  game.move({x:1,y:1},1/60);
  game.damagePlayer({x:0,y:1});
  const playerWreck=game.effects.at(-1);
  assert.equal(game.status,'defeat');
  assert.equal(playerWreck.airframe.kind,'petrel');
  assert.equal(playerWreck.airframe.player,true);
  assert.ok(playerWreck.airframe.vx>0 && playerWreck.airframe.vy>0);
});

test('the sprite splits into identifiable panels that separate, tumble and retire',()=>{
  const scene=new Scene(),texture=new Texture();
  const frame={left:16,top:16,size:320,span:2.9,light:1.3};
  const debris=new AircraftDebris(scene,{wreckSource:()=>({frame,texture})},{});
  const game=new Mission(blankProfile());
  game.destroyAircraft(game.player,2.3);
  const event=game.effects.at(-1);
  const engine=debris.draw(event,0,false);
  debris.finish();

  const panels=Object.fromEntries([...debris.active].map(mesh=>[mesh.name,mesh]));
  assert.deepEqual(Object.keys(panels),['port-wing','starboard-wing','nose','fuselage','tail']);
  assert.ok(Object.values(panels).every(mesh=>mesh.count===1 && mesh.material.map===texture));
  const getMatrix=name=>{
    const matrix=new Matrix4();
    panels[name].getMatrixAt(0,matrix);
    return matrix;
  };
  const leftStart=getMatrix('port-wing'),rightStart=getMatrix('starboard-wing');
  debris.begin();
  debris.draw(event,.37,false);
  debris.finish();
  const leftMoved=getMatrix('port-wing'),rightMoved=getMatrix('starboard-wing');
  assert.ok(leftMoved.elements[12]<leftStart.elements[12]-.5);
  assert.ok(rightMoved.elements[12]>rightStart.elements[12]+.5);
  assert.notEqual(leftMoved.elements[5],leftStart.elements[5]);
  const normal=wreckPosition(engine,.37,false,new Vector3());
  const reduced=wreckPosition(engine,.37,true,new Vector3());
  assert.ok(reduced.distanceTo(engine.start)<normal.distanceTo(engine.start));

  debris.begin();
  debris.draw(event,1.8,false);
  debris.finish();
  assert.ok(scene.children.every(mesh=>mesh.count===0));
});

test('wing panels start floating at the exact landing point, then drift and sink',()=>{
  const path={start:new Vector3(.7,1.23,-2),panel:{floats:true},yaw:.4,bank:.1,
    seed:3,vx:-3.8,vz:1.2,lift:1.9,spin:3.1};
  for(const reduced of [false,true]) {
    const impact=landingTime(path,reduced);
    const contact=wreckPosition(path,impact,reduced,new Vector3());
    const pose=new Object3D();
    const life=4.6,current=.81;
    poseFloatingPanel(pose,path,impact,0,life,current,reduced);
    assert.ok(pose.position.distanceTo(contact)<1e-8);
    poseFloatingPanel(pose,path,impact,2,life,current,reduced);
    assert.ok(pose.position.z>contact.z+1);
    assert.ok(pose.position.y>-.02);
    poseFloatingPanel(pose,path,impact,life,life,current,reduced);
    assert.ok(pose.position.y<-.12);
  }
});

test('prototype wrecks keep their original sections and engine trails',()=>{
  const probe=new AircraftDebris(new Scene(),{wreckSource:()=>({
    frame:{left:16,top:16,size:480,span:3.2,light:1.4},texture:new Texture()
  })},{});
  for(const [kind,names,engine] of [
    ['corona',['bridge-arc','starboard-arc','drive-arc','port-arc'],'drive-arc'],
    ['prism',['port-pod','starboard-pod','cockpit-spine'],'cockpit-spine'],
    ['crescent',['port-scythe','starboard-scythe','pilot-cell'],'pilot-cell'],
    ['relay',['fore-loop','aft-loop'],'aft-loop']
  ]) {
    probe.begin();
    const tail=probe.draw({airframe:{kind,heading:0,bank:0,vx:0,vy:0},x:0,y:0,startedAt:0},.3,false);
    assert.equal(tail.panel.name,engine);
    assert.deepEqual([...probe.active].map(({name})=>name),names);
  }
  const ring=splitAirframe('corona'),pod=splitAirframe('prism');
  assert.ok(ring.every(arc=>arc.polygon.some(([x,y])=>x===.5 && y===.51)));
  assert.ok(pod[0].polygon.every(([x])=>x<=.39) && pod[1].polygon.every(([x])=>x>=.612));
  const [wing,,,hull]=splitAirframe('player');
  assert.ok(wing.physics.thickness<hull.physics.thickness && wing.physics.gravity<hull.physics.gravity);
});

test('floating fragments outlive the blast and respect the mobile and session limits',()=>{
  const mission=new Mission(blankProfile());
  mission.wave=mission.route.waves.length;
  for(let i=0;i<MAX_AIRCRAFT_WRECKS+3;i++) mission.destroyAircraft(mission.player,1);
  assert.equal(mission.aircraftWrecks.length,MAX_AIRCRAFT_WRECKS);
  for(let i=0;i<155;i++) mission.step(1/60);
  assert.equal(mission.effects.length,0);

  const frame={left:0,top:0,size:288,span:2.78,light:1.28};
  const texture=new Texture();
  const surface={maskReady:{value:true},surfaceSize:{value:new Vector2(15.2,25)}};
  const wreckage=new AircraftDebris(new Scene(),{wreckSource:()=>({frame,texture})},surface,true);
  wreckage.begin();
  wreckage.drawFloating(mission,mission.time,false);
  assert.equal(wreckage.ripples.mesh.count,8);
  assert.deepEqual([...wreckage.active].map(mesh=>mesh.count),[4,4]);
  wreckage.begin();
  wreckage.drawFloating(mission,mission.time+8,false);
  assert.equal(wreckage.ripples.mesh.count,0);
  assert.equal(wreckage.active.size,0);
});

test('a heavy sinking tail and a broad light wing produce distinct splashes at their own impact points',()=>{
  const scene=new Scene(),texture=new Texture();
  const frame={left:24,top:24,size:640,span:2.78,light:1.28};
  const surface={maskReady:{value:true},surfaceSize:{value:new Vector2(15.2,25)}};
  const debris=new AircraftDebris(scene,{wreckSource:()=>({frame,texture})},surface,true);
  const mission=new Mission(blankProfile()),p=mission.player;
  p.y=0;
  mission.destroyAircraft(p,2.3);
  const paths=debris.pathsFor(mission.aircraftWrecks[0],mission.routeId);
  const wing=paths.find(path=>path.panel.name==='port-wing');
  const tail=paths.find(path=>path.panel.name==='tail');
  assert.ok(wing.width>tail.width*2);
  const light=panelContact(wing,false),heavy=panelContact(tail,false);
  assert.ok(!tail.panel.floats && heavy.time<light.time);
  assert.ok(heavy.force>light.force && light.stretch>heavy.stretch);

  const {ripples}=debris;
  for(const contact of [light,heavy]) {
    ripples.begin();
    ripples.drawImpact(contact,.12,false);
    assert.ok(ripples.spray.count>0);
    const matrix=new Matrix4();
    ripples.mesh.getMatrixAt(0,matrix);
    assert.ok(Math.abs(matrix.elements[12]-contact.x)<1e-6 && Math.abs(matrix.elements[14]-contact.z)<1e-6);
  }
  const denseSpray=ripples.spray.count;
  ripples.begin();
  ripples.drawImpact(light,.12,false);
  assert.ok(ripples.spray.count<denseSpray);

  debris.begin();
  debris.drawFloating(mission,heavy.time+.12,false);
  assert.ok(ripples.impacts>0);
  assert.equal(debris.active.size,0);
  debris.begin();
  debris.drawFloating(mission,heavy.time+.12,true);
  assert.ok(ripples.impacts>0 && ripples.spray.count===0);

  debris.begin();
  mission.route={...mission.route,surface:'mars'};
  debris.drawFloating(mission,heavy.time+.12,false);
  assert.equal(ripples.mesh.count,0);
  assert.equal(ripples.spray.count,0);
});
