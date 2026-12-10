import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile,loadProfile} from '../src/game/progress.js';
import {MAX_SKILL_CHARGES,SKILLS} from '../src/game/equipment.js';
import {updatePickups} from '../src/game/pickups.js';

const create=options=>new Mission({...blankProfile(),...options});
const skillDrops=g=>g.pickups.filter(item=>item.kind==='skill');
function destroy(g,count) {
  for(let i=0;i<count;i++) {
    const enemy=g.spawn('skimmer',2,-4);
    g.damageEnemy(enemy,enemy.hp);
  }
}
function collect(g,item) {
  g.player.x=item.x;
  g.player.y=item.y;
  updatePickups(g,.19);
}

test('a legacy skill does not equip at takeoff and the first battle drop requires proximity',()=>{
  const data=JSON.stringify({skill:'lance',aircraft:'thunder'});
  const profile=loadProfile({getItem:()=>data});
  const g=new Mission(profile);
  assert.equal(g.player.aircraft,'player');
  assert.equal(g.skill.id,null);
  assert.equal(g.skill.left,0);
  assert.equal(g.useSkill(),false);

  destroy(g,2);
  assert.equal(skillDrops(g).length,0);
  destroy(g,1);
  const [first]=skillDrops(g);
  assert.equal(first.skillId,'missile');
  updatePickups(g,.2);
  assert.equal(g.skill.id,null);
  assert.equal(skillDrops(g).length,1);

  collect(g,first);
  assert.equal(g.skill.id,'missile');
  assert.equal(g.skill.left,1);
  assert.equal(skillDrops(g).length,0);
  assert.ok(g.radio.includes(SKILLS.missile.name));
  assert.equal(g.useSkill(),true);
  assert.equal(g.bullets.active.filter(b=>b.style==='missile').length,4);
  assert.equal(g.skill.left,0);
  assert.equal(new Mission(profile).skill.id,null);
});

test('the next collected skill replaces the current one and shares the charge cap',()=>{
  const g=create({});
  destroy(g,3);
  collect(g,skillDrops(g)[0]);
  assert.equal(g.useSkill(),true);
  destroy(g,12);
  const [second]=skillDrops(g);
  collect(g,second);
  assert.equal(g.skill.id,'counter');
  assert.equal(g.skill.left,1);
  assert.equal(g.useSkill(),false);
  g.move({},g.skill.cooldown+.01);
  assert.equal(g.useSkill(),true);
  assert.ok(g.player.counter);
  g.skill.left=MAX_SKILL_CHARGES;
  destroy(g,22);
  collect(g,skillDrops(g)[0]);
  assert.equal(g.skill.id,'emp');
  assert.equal(g.skill.left,MAX_SKILL_CHARGES);
});

test('reserve charges cannot activate an empty slot and the three routes cover all six skills',()=>{
  const available=new Set();
  for(const route of ['storm','harbor','ice']) {
    const g=create({route});
    g.pickups.push({kind:'charge',x:0,y:g.player.y,drift:0,age:1});
    updatePickups(g,0);
    assert.equal(g.skill.left,1);
    assert.equal(g.useSkill(),false);
    const seen=new Set();
    for(let kill=0;kill<62;kill++) {
      destroy(g,1);
      for(const item of skillDrops(g)) seen.add(item.skillId);
    }
    assert.equal(seen.size,4);
    for(const skill of seen) available.add(skill);
  }
  assert.deepEqual(available,new Set(['missile','counter','emp','wingmen','lance','phase']));
});
