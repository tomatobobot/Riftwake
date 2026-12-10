import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene,Texture,Vector3} from 'three';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';
import {upgradeAirframe} from '../src/game/player.js';
import {AircraftDebris,wreckPosition} from '../src/render/aircraft-debris.js';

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
  const debris=new AircraftDebris(scene,{wreckSource:()=>({frame,texture})});
  const game=new Mission(blankProfile());
  game.destroyAircraft(game.player,2.3);
  const event=game.effects.at(-1);
  const engine=debris.draw(event,0,false);
  debris.finish();

  const panels=Object.fromEntries(scene.children.map(mesh=>[mesh.name,mesh]));
  assert.deepEqual(Object.keys(panels),['port-wing','starboard-wing','nose','fuselage','tail']);
  assert.ok(scene.children.every(mesh=>mesh.count===1 && mesh.material.map===texture));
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
