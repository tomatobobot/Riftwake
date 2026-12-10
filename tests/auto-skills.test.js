import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';
import {equipSkill} from '../src/game/skills.js';

const dt=1/60;

function exercise(stage=1) {
  const mission=new Mission(blankProfile(),{stage,stageCount:3});
  mission.wave=mission.route.waves.length;
  for(const weapon of Object.values(mission.player.weapons)) weapon.cooldown=Infinity;
  return mission;
}

test('a collected missile skill keeps its charge until a target is worth a salvo',()=>{
  const game=exercise(),p=game.player;
  for(let i=0;i<3;i++) {
    const enemy=game.spawn('skimmer',p.x,p.y+.6);
    game.damageEnemy(enemy,enemy.hp);
  }
  for(let frame=0;frame<24;frame++) game.step(dt);
  assert.equal(game.skill.id,'missile');
  assert.equal(game.skill.left,1);
  assert.equal(game.bullets.active.length,0);

  const target=game.spawn('gunship',p.x+1,p.y+6);
  game.step(dt);
  const salvo=game.bullets.active.filter(shot=>shot.style==='missile');
  assert.equal(salvo.length,4);
  assert.ok(salvo.every(shot=>shot.guidance.target===target));
  assert.equal(game.skill.left,0);
  assert.equal(game.useSkill(),false);
});

test('EMP saves charges for incoming danger and the counter turns a threatening shot',()=>{
  const emp=exercise(),p=emp.player;
  equipSkill(emp.skill,'emp');
  emp.fire(p.x,p.y+1,0,8,'enemy');
  emp.step(dt);
  assert.equal(emp.skill.left,1);
  emp.fire(p.x-.14,p.y+1.7,Math.PI,10,'enemy');
  emp.fire(p.x+.14,p.y+2,Math.PI,10,'enemy');
  emp.step(dt);
  assert.equal(emp.skill.left,0);
  assert.equal(emp.bullets.active.length,0);
  assert.equal(emp.hits,0);

  const counter=exercise(),pilot=counter.player;
  equipSkill(counter.skill,'counter');
  counter.fire(pilot.x,pilot.y+1.6,Math.PI,11,'enemy');
  counter.step(dt);
  assert.equal(counter.bullets.active[0].style,'counter');
  assert.equal(counter.skill.left,0);
  assert.equal(counter.hits,0);
});

test('automatic phase dash requires player movement and keeps its direction',()=>{
  const game=exercise(),p=game.player;
  equipSkill(game.skill,'phase');
  game.fire(p.x,p.y+1.1,Math.PI,10,'enemy');
  game.step(dt);
  assert.equal(game.skill.left,1);
  assert.equal(p.phase,null);

  game.bullets.clear();
  game.fire(p.x+1.55,p.y+1.3,Math.PI,10,'enemy');
  game.step(dt,{x:1});
  assert.equal(game.skill.left,0);
  assert.deepEqual([p.phase.x,p.phase.y],[1,0]);
});

test('lance waits for an aligned target, while wingmen deploy against a formation',()=>{
  const lance=exercise(),p=lance.player;
  equipSkill(lance.skill,'lance');
  const target=lance.spawn('gunship',4,p.y+5);
  lance.step(dt);
  assert.equal(lance.skill.left,1);
  target.x=0;
  lance.step(dt);
  assert.ok(target.hp<target.maxHp);
  assert.equal(lance.skill.left,0);

  const wingmen=exercise(),pilot=wingmen.player;
  equipSkill(wingmen.skill,'wingmen');
  wingmen.spawn('skimmer',-1,pilot.y+4);
  wingmen.step(dt);
  assert.equal(wingmen.skill.left,1);
  wingmen.spawn('skimmer',1,pilot.y+4);
  wingmen.step(dt);
  assert.ok(pilot.wingmen);
  assert.equal(wingmen.skill.left,0);
  assert.equal(wingmen.bullets.active.filter(shot=>shot.style==='wingmen').length,2);
});

test('later stages flank a player who stays in one lane, and patrols wait between attacks',()=>{
  const opening=exercise(1),fixed=exercise(2),moving=exercise(3);
  for(const game of [opening,fixed,moving]) game.time=14;
  for(let frame=0;frame<270;frame++) {
    opening.step(dt);
    fixed.step(dt);
    moving.step(dt,{touch:{x:frame%120<60?-4:4,y:-8.5}});
  }
  assert.equal(opening.spawned,0);
  assert.equal(moving.spawned,0);
  assert.equal(fixed.flankPressure.left,1);
  assert.equal(fixed.enemies.filter(enemy=>enemy.type==='flanker').length,2);
  assert.ok(fixed.audio.includes('warning'));
  for(let frame=0;frame<300;frame++) fixed.step(dt);
  assert.equal(fixed.flankPressure.left,1);
});

test('expedition attack skills produce real chained hits and a crossing salvo',()=>{
  const game=exercise(),p=game.player;
  equipSkill(game.skill,'arc');
  const targets=Array.from({length:5},(_,i)=>game.spawn('gunship',1,p.y+3+i*1.3));
  game.step(dt);
  const arc=game.effects.find(effect=>effect.kind==='arc');
  assert.equal(arc.links.length,5);
  assert.ok(targets.slice(0,4).every(target=>target.hp<target.maxHp));
  assert.equal(targets[4].hp,targets[4].maxHp);
  assert.equal(game.skill.left,0);

  const salvo=exercise();
  equipSkill(salvo.skill,'salvo');
  salvo.spawn('gunship',0,salvo.player.y+6);
  salvo.step(dt);
  const shots=salvo.bullets.active.filter(shot=>shot.style==='pulse');
  assert.equal(shots.length,14);
  assert.ok(shots.some(shot=>shot.vx<0) && shots.some(shot=>shot.vx>0));
  assert.equal(salvo.skill.left,0);
});

test('expedition emergency skills preserve charges until repairs or a threatened shield are needed',()=>{
  const repair=exercise(),p=repair.player;
  equipSkill(repair.skill,'repairDrone');
  repair.step(dt);
  assert.equal(repair.skill.left,1);
  p.hull-=2;
  repair.step(dt);
  assert.equal(p.hull,p.maxHull);
  assert.equal(repair.skill.left,0);

  const shield=exercise(),pilot=shield.player;
  equipSkill(shield.skill,'aegis');
  pilot.shield=0;
  shield.step(dt);
  assert.equal(shield.skill.left,1);
  shield.fire(pilot.x,pilot.y+1.4,Math.PI,12,'enemy');
  shield.step(dt);
  assert.equal(pilot.shield,2);
  assert.equal(shield.skill.left,0);
});
