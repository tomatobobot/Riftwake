import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile,loadProfile,writeProfile} from '../src/game/progress.js';
import {MAX_PROJECTILES} from '../src/game/rules.js';

const dt=1/60;
const create=(rank=0)=>new Mission({...blankProfile(),skill:'missile',upgrades:{cannon:0,shield:0,emp:rank}});

function advance(g,frames,stop=()=>false) {
  for(let i=0;i<frames && !stop();i++) g.updateBullets(dt);
}

test('guided salvo spends one skill charge and turns four missiles toward separate targets',()=>{
  const g=create(1);
  const targets=[[-5,0],[-2,4],[2,4],[5,0]].map(([x,y])=>g.spawn('gunship',x,y));
  assert.equal(g.useSkill(),true);
  assert.equal(g.skill.left,1);
  assert.equal(g.useSkill(),false);
  const volley=g.bullets.active.slice(),heading=volley.map(b=>b.guidance.heading);
  assert.equal(volley.length,4);
  assert.deepEqual(new Set(volley.map(b=>b.guidance.target)),new Set(targets));
  assert.ok(volley[0].x<g.player.x && volley[3].x>g.player.x);
  advance(g,20);
  assert.ok(volley.every((b,i)=>b.guidance.heading!==heading[i]));
  advance(g,110);
  assert.equal(g.bullets.active.length,0);
  assert.ok(targets.every(enemy=>enemy.hp<enemy.maxHp));
});

test('a missile reassigns a destroyed target and its blast only affects nearby craft',()=>{
  const g=create();
  const first=g.spawn('gunship',-3,-1),neighbor=g.spawn('gunship',-3.19,-.9),far=g.spawn('gunship',5,1);
  g.useSkill();
  while(g.bullets.active.length>1) g.bullets.remove(g.bullets.active.length-1);
  advance(g,90,()=>g.effects.some(event=>event.kind==='missileBlast'));
  const damage=[first,neighbor].map(enemy=>enemy.maxHp-enemy.hp).sort((a,b)=>a-b);
  assert.ok(damage[0]>0 && damage[0]<damage[1]);
  assert.equal(damage[1],36);
  assert.equal(far.hp,far.maxHp);
  assert.ok(g.audio.includes('missileImpact'));

  const other=create();
  const decoy=other.spawn('skimmer',-3,.5),replacement=other.spawn('gunship',-4,4);
  other.useSkill();
  const missile=other.bullets.active.find(b=>b.guidance.target===decoy);
  assert.ok(missile);
  other.damageEnemy(decoy,decoy.hp);
  advance(other,14);
  assert.equal(missile.guidance.target,replacement);
});

test('boss armor gates missile locks and normal shots can reuse projectile slots',()=>{
  const g=create(1);
  g.enterBoss();
  const [left,right,core]=g.boss.parts;
  for(const part of g.boss.parts) part.y=2;
  g.useSkill();
  assert.ok(g.bullets.active.every(b=>b.guidance.target===left || b.guidance.target===right));
  advance(g,160);
  assert.ok(left.hp<left.maxHp && right.hp<right.maxHp);
  assert.equal(core.hp,core.maxHp);

  for(const part of [left,right]) g.damagePart(part,part.hp);
  g.skill.cooldown=0;
  assert.equal(g.useSkill(),true);
  assert.ok(g.bullets.active.every(b=>b.guidance.target===core));
  advance(g,155);
  assert.ok(core.hp<core.maxHp);
  assert.equal(g.bullets.active.length,0);
  g.fire(0,0,0,10,'player');
  assert.equal(g.bullets.active[0].guidance,null);
});

test('a full projectile pool preserves the charge and the selected missile skill survives reload',()=>{
  const g=create();
  for(let i=0;i<MAX_PROJECTILES-3;i++) g.fire(0,0,0,10,'player');
  assert.equal(g.useSkill(),false);
  assert.equal(g.skill.left,1);
  assert.equal(g.skill.cooldown,0);

  let data;
  const storage={getItem:()=>data,setItem:(_key,value)=>{data=value;}};
  writeProfile({...blankProfile(),skill:'missile'},storage);
  assert.equal(loadProfile(storage).skill,'missile');
});
