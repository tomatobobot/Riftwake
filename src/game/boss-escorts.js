export function createBossEscorts(player,fortress) {
  return {side:player.x<0?1:-1,nextAt:.9,readyAt:0,left:fortress?3:2,corePending:false};
}

export function requestCoreEscorts(mission) {
  const {boss}=mission;
  if(boss.cut || mission.stage<2 && !mission.route.dock) return false;
  boss.escorts.corePending=true;
  updateBossEscorts(mission);
  return true;
}

function spawnTimedEscorts(mission,side) {
  const {boss}=mission;
  const fighter=boss.mars?'fracture':boss.orbit?'spider':'interceptor';
  if(boss.phase===1 && boss.age<3) {
    mission.spawn(fighter,side*5.9,10.7,side);
    mission.spawn('skimmer',-side*5.35,11.65,-side);
    if(boss.final) mission.spawn('raider',side*6.5,13.15,side);
  } else {
    mission.spawn('flanker',side*8.25,8.45);
    mission.spawn(fighter,side*5.65,11.2,-side);
    if(boss.final) mission.spawn('skimmer',-side*5.2,12.4,side);
  }
}

export function updateBossEscorts(mission) {
  const {boss}=mission;
  if(mission.status!=='playing' || boss.cut || boss.beam || boss.attack || boss.volley) return;
  if(boss.final && boss.phase===3) return;
  if(boss.openedAt!==undefined && boss.age<boss.openedAt+.65) return;
  const escorts=boss.escorts;
  const core=escorts.corePending;
  if(boss.age<escorts.readyAt || !core && (escorts.left===0 || boss.age<escorts.nextAt)) return;

  // Wait until the preceding group has thinned out. Core formations can enter up to five abreast.
  const slots=core?5:boss.final?3:2;
  const limit=boss.final?10:8;
  const active=mission.enemies.reduce((count,enemy)=>count+Number(!enemy.dead),0);
  if(active+slots>limit) return;

  if(core) {
    const formation=boss.mars?'marsConvoy':mission.operation?.reinforcement ?? 'guard';
    mission.spawnWave(formation,escorts.side);
    escorts.corePending=false;
  } else {
    spawnTimedEscorts(mission,escorts.side);
    escorts.left--;
    if(mission.radioUntil<=mission.time) {
      mission.setRadio(escorts.side<0?'左翼护航机切入':'右翼护航机切入',1.65);
      mission.audio.push('warning');
    }
  }
  escorts.side*=-1;
  escorts.readyAt=boss.age+4.4;
  escorts.nextAt=boss.age+(boss.final?7.1:7.5);
}
