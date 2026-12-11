import {EXPEDITION_LENGTH} from './rules.js';
import {ROUTES} from './routes.js';

const STAGES_PER_CHAPTER=10;
const FIRST_HALF=EXPEDITION_LENGTH/2;
const ENCOUNTERS=['courier','crossroads','weaponBoss'];
const CHALLENGES=['mines','artillery'];

const CHAPTERS=[
  {routes:['storm','harbor','ice'],waves:['line','cross','zipper','wedge','pincer','guard'],opening:'line'},
  {routes:['storm','canyon','harbor'],waves:['cross','needles','line','dive','guard','pincer'],opening:'needles'},
  {routes:['harbor','ice','basalt'],waves:['guard','mirrors','blockade','cross','weavers','dive'],opening:'mirrors'},
  {routes:['canyon','basalt','storm'],waves:['needles','bastions','wedge','flank','line','mirrors'],opening:'bastions'},
  {routes:['ice','canyon','harbor'],waves:['dive','pincer','needles','zipper','intercept','siege'],opening:'dive'},
  {routes:['basalt','harbor','storm'],waves:['blockade','siege','guard','mirrors','bastions','cross'],opening:'blockade'},
  {routes:['canyon','ice','basalt'],waves:['pincer','flank','needles','weavers','dive','bastions'],opening:'pincer'},
  {routes:['storm','harbor','basalt'],waves:['guard','escort','bastions','mirrors','siege','intercept'],opening:'guard'},
  {routes:['ice','basalt','canyon'],waves:['needles','mirrors','bastions','dive','pincer','siege'],opening:'siege'},
  {routes:['canyon','basalt','harbor','ice','storm'],waves:['bastions','mirrors','needles','guard','flank','siege'],opening:'bastions'},
  {routes:['harbor','canyon','basalt'],waves:['relays','mirrors','cross','escort','spectra','siege'],opening:'relays'},
  {routes:['storm','ice','basalt'],waves:['spectra','needles','dive','pincer','zipper','weavers'],opening:'spectra'},
  {routes:['harbor','basalt','canyon'],waves:['gates','blockade','guard','bastions','intercept','relays'],opening:'gates'},
  {routes:['ice','canyon','storm'],waves:['dive','relays','needles','flank','wedge','spectra'],opening:'dive'},
  {routes:['basalt','harbor','ice'],waves:['bastions','spectra','relays','mirrors','pincer','siege'],opening:'bastions'},
  {routes:['canyon','storm','harbor'],waves:['intercept','gates','guard','dive','weavers','blockade'],opening:'intercept'},
  {routes:['ice','basalt','canyon'],waves:['needles','spectra','relays','flank','siege','zipper'],opening:'needles'},
  {routes:['harbor','storm','basalt'],waves:['relays','gates','bastions','escort','guard','mirrors'],opening:'relays'},
  {routes:['canyon','ice','harbor'],waves:['pincer','spectra','gates','weavers','needles','siege'],opening:'pincer'},
  {routes:['basalt','canyon','ice','storm','harbor'],waves:['gates','relays','spectra','bastions','needles','siege'],opening:'gates'}
];

const TACTICS=[
  ['emp','missile','counter','phase'],['arc','salvo','lance','missile'],
  ['aegis','counter','arc','wingmen'],['repairDrone','salvo','missile','emp'],
  ['phase','arc','aegis','lance'],['salvo','wingmen','repairDrone','counter'],
  ['aegis','arc','phase','missile'],['repairDrone','counter','salvo','wingmen'],
  ['arc','aegis','lance','repairDrone'],['salvo','arc','aegis','repairDrone'],
  ['counter','lance','aegis','wingmen'],['phase','missile','arc','emp'],
  ['salvo','aegis','wingmen','counter'],['phase','arc','repairDrone','lance'],
  ['missile','emp','arc','aegis'],['wingmen','repairDrone','counter','salvo'],
  ['lance','arc','phase','aegis'],['missile','salvo','aegis','repairDrone'],
  ['emp','counter','lance','wingmen'],['arc','salvo','repairDrone','aegis']
];

const PROTOTYPES=[
  {airframe:'corona',formation:'spectra'},
  {airframe:'prism',formation:'relays'},
  {airframe:'crescent',formation:'spectra'},
  {airframe:'monolith',formation:'gates'}
];

function generator(seed) {
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)|0;
    let value=Math.imul(state^(state>>>15),state|1);
    value^=value+Math.imul(value^(value>>>7),value|61);
    return ((value^(value>>>14))>>>0)/4294967296;
  };
}

const pick=(items,random)=>items[Math.floor(random()*items.length)];

function routeFor(chapter,bag,last,random) {
  if(!bag.length) bag.push(...chapter.routes);
  const available=bag.filter(id=>id!==last);
  const id=pick(available.length?available:bag,random);
  bag.splice(bag.indexOf(id),1);
  return id;
}

function stageRoute(route,chapter,pacing,step,openingTime,random,reinforcementRandom) {
  const sign=random()<.5?-1:1;
  const count=8+Math.floor(pacing/3)+Number(step%3===1);
  const spacing=(openingTime-3)/count;
  let wavesLast;
  const waves=Array.from({length:count},(_,i)=>{
    const palette=chapter.waves.filter(kind=>kind!==wavesLast);
    const kind=i===0 && step%2===0?chapter.opening:pick(palette,random);
    wavesLast=kind;
    return [i===0?1.1:1.3+i*spacing+(random()-.5)*.64,kind,(i%3===0?sign:-sign)];
  });
  const bossTime=openingTime+(step===STAGES_PER_CHAPTER-1?38:30)+pacing*.55;
  const firstReinforcement=waves.at(-1)[0]+4.8,lastReinforcement=bossTime-4;
  const reinforcementSpan=lastReinforcement-firstReinforcement;
  const intervals=Math.round(reinforcementSpan/4.6);
  for(let i=0;i<=intervals;i++) {
    const kind=pick(chapter.waves.filter(wave=>wave!==wavesLast),reinforcementRandom);
    waves.push([firstReinforcement+i*reinforcementSpan/intervals,kind,i%2===0?-sign:sign]);
    wavesLast=kind;
  }
  const rescueX=(route.dock?1:sign)*Math.abs(route.rescueX);
  if(route.surface==='mars') {
    for(let i=1;i<waves.length;i+=3) {
      const [at,,side]=waves[i];
      waves[i]=[at,i%2===0?'marsConvoy':'dustRaid',side];
    }
  }
  if(route.cache) {
    const opening=route.waves[0][1],counter=route.waves[3][1];
    for(let i=0;i<waves.length;i+=4) {
      const [at,,side]=waves[i];
      waves[i]=[at,i%8===0?opening:counter,side];
    }
  }
  return {...route,bossTime,waves,rescueX,supplyX:-Math.sign(rescueX)*Math.abs(route.supplyX),
    rescueAt:Math.round(bossTime*(step%3===1?.29:.34)),supplyAt:Math.round(bossTime*(step%3===2?.53:.63))};
}

export function buildExpedition(seed) {
  const random=generator(seed),stages=[];
  const reinforcementRandom=generator(seed^0x81A3F72D);
  const marsRandom=generator(seed^0x38DA2261);
  const marsStages=new Set([pick([4,5],marsRandom),20,pick([34,36,38],marsRandom),60,pick([84,86,88],marsRandom),
    pick([115,117,119],marsRandom),140,pick([164,166,168],marsRandom),190]);
  const frontierRandom=generator(seed^0x487BF301);
  const challengeRandom=generator(seed^0x624B0C73);
  const glacierStages=new Set([pick([2,3],frontierRandom),pick([42,44,46],frontierRandom),70,
    pick([105,107,109],frontierRandom),130,pick([155,157,159],frontierRandom),180]);
  const orbitalStages=new Set([pick([8,9],frontierRandom),pick([52,54,56],frontierRandom),80,
    pick([122,124,126],frontierRandom),150,pick([172,174,176],frontierRandom),pick([194,196,198],frontierRandom)]);
  const visits=new Map();
  let last;
  for(const [chapterIndex,chapter] of CHAPTERS.entries()) {
    const bag=[],pacing=Math.min(chapterIndex,12);
    for(let step=0;step<STAGES_PER_CHAPTER;step++) {
      const stage=stages.length+1;
      last=routeFor(chapter,bag,last,random);
      const routeId=marsStages.has(stage)?'mars':glacierStages.has(stage)?'glacier':orbitalStages.has(stage)?'orbit':last;
      const fortress=stage%STAGES_PER_CHAPTER===0,finale=stage===EXPEDITION_LENGTH;
      const apex=stage===FIRST_HALF || finale;
      const openingTime=(fortress?37:26)+pacing*1.15+(step%4)*1.8+Math.floor(random()*4);
      const route=stageRoute(ROUTES[routeId],chapter,pacing,step,openingTime,random,reinforcementRandom);
      const kind=stage<=2?CHALLENGES[stage-1]:pick(CHALLENGES,challengeRandom);
      const tier=Math.min(2,Math.floor(chapterIndex/5));
      const side=challengeRandom()<.5?-1:1;
      const challenges=[{kind,tier,side,at:Math.round(route.bossTime*(stage===2?.65:.46))}];
      if(chapterIndex>=5 && step%3===2) {
        challenges.push({kind:kind==='mines'?'artillery':'mines',tier,side:-side,at:Math.round(route.bossTime*.73)});
      }
      const encounter=chapterIndex===0?ENCOUNTERS[step]:
        step===2+(chapterIndex*3)%7?ENCOUNTERS[chapterIndex%ENCOUNTERS.length]:undefined;
      if(encounter==='crossroads') {
        route.dock=route.dock ?? ROUTES.harbor.dock;
        route.rescueX=Math.abs(route.rescueX);
        route.supplyX=-Math.abs(route.supplyX);
      }
      const visit=visits.get(routeId) ?? 0;
      const terrainArt=route.terrainOptions[visit%route.terrainOptions.length];
      visits.set(routeId,visit+1);
      let airframes=step%3===1?['kite',...route.airframes.slice(1)]:
        step%3===2?[route.airframes[0],'shade','bulwark']:route.airframes;
      if(step%2===0) {
        const prototype=PROTOTYPES[(chapterIndex+step/2)%PROTOTYPES.length];
        const slot=2+step%3;
        const [at,,side]=route.waves[slot];
        route.waves[slot]=[at,prototype.formation,side];
        airframes=[prototype.airframe,...airframes.slice(0,2)];
      }
      if(encounter==='courier') route.waves[5][1]='courier';
      if(route.cache) airframes=route.airframes;
      const progress=(Math.min(stage,FIRST_HALF)-1)/(FIRST_HALF-1);
      const extension=Math.max(0,(stage-FIRST_HALF)/FIRST_HALF);
      stages.push({stage,routeId,route,terrainArt,chapter:chapterIndex+1,fortress,apex,finale,encounter,challenges,
        reinforcement:fortress && route.cache?route.waves[0][1]:extension>0 && fortress?chapter.opening:undefined,
        enemyArmor:1+progress*.61+step*.014+extension*.22,cadence:1-progress*.23-extension*.04,
        bossArmor:1+progress*.52+step*.013+extension*.23,pressure:chapterIndex===0?1:Math.min(4,1+Math.floor(chapterIndex/2)),
        airframes,skills:TACTICS[chapterIndex].map((_,i)=>TACTICS[chapterIndex][(i+step)%4])});
    }
  }
  return stages;
}
