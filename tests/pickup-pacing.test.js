import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';

const start=()=>new Mission(blankProfile());
const consumable=item=>!item.pair && item.kind!=='skill' && item.kind!=='airframe';

function kill(g) {
  const enemy=g.spawn('skimmer',0,6);
  g.damageEnemy(enemy,enemy.hp);
}

test('loot opportunities are spread out by kill count, with one module choice',()=>{
  const g=start();
  const schedule={consumables:[],skill:[],airframe:[],modules:[]};
  for(let i=0;i<80;i++) {
    kill(g);
    for(const item of g.pickups) {
      const kind=item.pair?'modules':consumable(item)?'consumables':item.kind;
      schedule[kind].push(g.kills);
    }
    g.pickups.length=0;
  }
  assert.deepEqual(schedule,{
    consumables:[10,18,26,34,42,50,58,66,74],
    skill:[3,15,37,62],
    airframe:[6,23,46],
    modules:[30,30]
  });
});

test('uncollected consumables stay capped at two without blocking rare drops',()=>{
  const g=start();
  for(let i=0;i<62;i++) {
    kill(g);
    assert.ok(g.pickups.filter(consumable).length<=2);
  }
  assert.equal(g.pickups.filter(consumable).length,2);
  assert.equal(g.pickups.filter(item=>item.kind==='skill').length,4);
  assert.equal(g.pickups.filter(item=>item.kind==='airframe').length,3);
  assert.equal(g.pickups.filter(item=>item.pair).length,2);
});
