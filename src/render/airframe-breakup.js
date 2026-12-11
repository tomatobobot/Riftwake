const JET={root:.39,nose:.45,tail:.69,wingX:.26,wingY:.68};
const BROAD={root:.33,nose:.42,tail:.64,wingX:.24,wingY:.52,heavyPods:true};
const FLYING_WING={root:.39,nose:.45,tail:.61,wingX:.25,wingY:.60};
const SLENDER={root:.445,nose:.47,tail:.70,wingX:.378,wingY:.73};
const STANDARD={
  gunship:BROAD,heavy:BROAD,tender:BROAD,carrier:BROAD,warden:BROAD,siege:BROAD,
  wing:FLYING_WING,flanker:FLYING_WING,diver:SLENDER,lark:SLENDER,
  coastalScout:SLENDER,frostManta:BROAD,jungleFlanker:FLYING_WING,harborSiege:BROAD,
  kite:SLENDER,shade:FLYING_WING,bulwark:BROAD,needle:SLENDER,mirror:BROAD,bastion:FLYING_WING,
  comet:{root:.43,nose:.39,tail:.74,wingX:.27,wingY:.72}
};

const MOTION={
  panel:{thickness:.018,drag:1.96,gravity:2.49,spin:3.5,axes:[.35,.57,1],wake:.88,buoyancy:4.2},
  rotor:{thickness:.038,drag:1.36,gravity:2.76,spin:2.22,axes:[.37,1.2,.26],wake:1.27,buoyancy:4.55},
  engine:{thickness:.053,drag:1.24,gravity:3.38,spin:1.82,axes:[.91,.38,.65],wake:1.06,buoyancy:3.15},
  cell:{thickness:.036,drag:1.46,gravity:2.93,spin:2.45,axes:[.59,.8,.42],wake:.98,buoyancy:3.85}
};

function part(name,pivot,polygon,impulse,material,floats=false,burns=false) {
  return {name,pivot,polygon,impulse,physics:MOTION[material],floats,burns};
}

function conventional(kind) {
  const {root,nose,tail,wingX,wingY,heavyPods}=STANDARD[kind] ?? JET;
  const left=[
    [root-.019,0],[root+.017,nose*.59],[root-.018,nose],[root+.027,(nose+tail)*.5],
    [root+.006,tail],[root-.03,(tail+1)*.5],[root,1]
  ];
  const right=left.map(([x,y])=>[1-x,y]);
  const frontEdge=[[.452,nose+.029],[.509,nose-.017],[.558,nose+.02]];
  const rearEdge=[[.456,tail-.023],[.519,tail+.027],[.561,tail-.014]];
  const tailCenter=kind==='wing'?.667:(1+tail)*.5;
  const wingMaterial=heavyPods?'rotor':'panel';
  const portKick=heavyPods?[-3.55,-.25,1.13]:[-4.9,.68,1.55];
  const starboardKick=heavyPods?[4.02,.48,1.38]:[5.3,.29,1.84];
  return [
    part('port-wing',[wingX,wingY],[[0,0],...left,[0,1]],portKick,wingMaterial,true),
    part('starboard-wing',[1-wingX,wingY],[[1,0],...right,[1,1]],starboardKick,wingMaterial,true),
    part('nose',[.5,nose*.69],[...left.slice(0,3),...frontEdge,...right.slice(0,3).reverse()],
      [.75,-3.45,1.34],'cell'),
    part('fuselage',[.5,(nose+tail)*.5],[...left.slice(2,5),...rearEdge,...right.slice(2,5).reverse(),...frontEdge.slice().reverse()],
      [.46,-.61,.64],'engine'),
    part('tail',[.5,tailCenter],[...left.slice(4),...right.slice(4).reverse(),...rearEdge.slice().reverse()],
      [-.8,2.82,1.09],'engine',false,true)
  ];
}

function sectionCuts(left,right) {
  const top=left[0][1],base=left.at(-1)[1];
  return [
    [[0,top],...left,[0,base]],
    [...left,...right.slice().reverse()],
    [[1,top],...right,[1,base]]
  ];
}

function prism() {
  const [port,hull,starboard]=sectionCuts([[.39,0],[.39,1]],[[.612,0],[.612,1]]);
  return [
    part('port-pod',[.22,.44],port,[-5.45,-.7,2.0],'rotor',true),
    part('starboard-pod',[.78,.44],starboard,[4.8,-.1,1.57],'rotor',true),
    part('cockpit-spine',[.50,.53],hull,[.12,2.65,.73],'engine',false,true)
  ];
}

function crescent() {
  const left=[[.47,0],[.46,.41],[.37,.57],[.35,.73],[.393,1]];
  const [port,hull,starboard]=sectionCuts(left,left.map(([x,y])=>[1-x,y]));
  return [
    part('port-scythe',[.27,.65],port,[-4.4,-2.2,1.66],'panel',true),
    part('starboard-scythe',[.73,.65],starboard,[4.0,-1.9,2.12],'panel',true),
    part('pilot-cell',[.50,.78],hull,[.45,2.4,.75],'cell',false,true)
  ];
}

const TWO_PI=Math.PI*2;
const CORNERS=[[0,0],[1,0],[1,1],[0,1]];

function rayEdge([x,y],angle) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const extent=Math.min(dx>0?(1-x)/dx:-x/dx,dy>0?(1-y)/dy:-y/dy);
  return [x+dx*extent,y+dy*extent];
}

function ringWedge(center,start,end) {
  const [x,y]=center;
  const sides=CORNERS.map(point=>{
    const sweep=(Math.atan2(point[1]-y,point[0]-x)-start+TWO_PI)%TWO_PI;
    return {point,sweep};
  }).filter(({sweep})=>sweep<end-start).sort((a,b)=>a.sweep-b.sweep);
  return [center,rayEdge(center,start),...sides.map(({point})=>point),rayEdge(center,end)];
}

function corona() {
  const center=[.5,.51],angles=[-151,-37,49,137,209].map(degrees=>degrees*Math.PI/180);
  const pieces=[
    ['bridge-arc',[.50,.18],[.15,-3.38,1.17],false,false],
    ['starboard-arc',[.85,.54],[4.35,.63,1.69],true,false],
    ['drive-arc',[.49,.85],[-.7,3.65,.85],false,true],
    ['port-arc',[.16,.56],[-4.81,.27,1.42],true,false]
  ];
  return pieces.map(([name,pivot,impulse,floats,burns],i)=>
    part(name,pivot,ringWedge(center,angles[i],angles[i+1]),impulse,'rotor',floats,burns));
}

function monolith() {
  const left=[[.42,0],[.3,.34],[.33,.51],[.42,.66],[.42,1]];
  const [port,hull,starboard]=sectionCuts(left,left.map(([x,y])=>[1-x,y]));
  return [
    part('port-armor',[.25,.51],port,[-3.95,.27,1.09],'panel',true),
    part('starboard-armor',[.75,.51],starboard,[3.55,-.3,1.24],'panel',true),
    part('reactor-hull',[.50,.63],hull,[.58,1.74,.51],'engine',false,true)
  ];
}

function trident() {
  const left=[[.405,0],[.405,.43],[.40,.76]];
  const [port,spine,starboard]=sectionCuts(left,left.map(([x,y])=>[1-x,y]));
  return [
    part('port-prong',[.345,.49],port,[-4.55,-1.53,1.7],'panel',true),
    part('center-prong',[.5,.32],spine,[.58,-4.75,1.17],'cell'),
    part('starboard-prong',[.655,.50],starboard,[4.01,-.89,1.4],'panel',true),
    part('nozzle',[.50,.84],[[0,.76],[1,.76],[1,1],[0,1]],[-.46,2.51,.55],'engine',false,true)
  ];
}

function fracture() {
  const corner=[[0,0],[.50,0],[.50,.385],[.385,.50],[0,.50]];
  return [
    part('fore-port-blade',[.25,.25],corner,[-4.25,-3.65,1.35],'panel',true),
    part('fore-starboard-blade',[.75,.25],corner.map(([x,y])=>[1-x,y]),[4.55,-2.95,1.69],'panel',true),
    part('aft-port-blade',[.25,.75],corner.map(([x,y])=>[x,1-y]),[-3.2,3.07,1.09],'panel'),
    part('aft-starboard-blade',[.75,.75],corner.map(([x,y])=>[1-x,1-y]),[3.55,3.3,1.41],'panel'),
    part('control-hub',[.5,.50],[[.5,.385],[.615,.5],[.5,.615],[.385,.5]],[-.25,1.42,.64],'cell',false,true)
  ];
}

function gate() {
  const left=[[.32,0],[.32,.31],[.39,.44],[.4,1]];
  const [port,bridge,starboard]=sectionCuts(left,left.map(([x,y])=>[1-x,y]));
  return [
    part('port-bay',[.22,.57],port,[-3.31,1.07,.85],'engine'),
    part('starboard-bay',[.78,.57],starboard,[3.45,.50,1.02],'engine'),
    part('carrier-bridge',[.5,.32],bridge,[.38,-2.97,.91],'cell',true,true)
  ];
}

function relay() {
  const spine=[[0,.52],[.34,.53],[.40,.476],[.49,.503],[.58,.483],[.65,.53],[1,.51]];
  return [
    part('fore-loop',[.5,.265],[[0,0],[1,0],...spine.slice().reverse()],[-1.82,-3.65,1.42],'rotor',true),
    part('aft-loop',[.5,.75],[...spine,[1,1],[0,1]],[1.21,3.88,.96],'rotor',true,true)
  ];
}

function harpoon() {
  const left=[[.47,0],[.445,.47],[.372,.63],[.407,1]];
  const [port,hull,starboard]=sectionCuts(left,left.map(([x,y])=>[1-x,y]));
  return [
    part('port-prong',[.27,.49],port,[-4.2,-2.3,1.69],'panel',true),
    part('starboard-prong',[.73,.49],starboard,[4.6,-2.1,1.52],'panel',true),
    part('rail-core',[.50,.645],hull,[.2,2.8,.8],'engine',false,true)
  ];
}

function spider() {
  return [
    part('port-fore-claw',[.23,.29],[[0,0],[.5,0],[.5,.29],[.295,.51],[0,.51]],[-4.6,-2.8,1.65],'panel',true),
    part('starboard-fore-claw',[.77,.28],[[1,0],[.5,0],[.5,.29],[.705,.51],[1,.51]],[4.4,-2.5,1.63],'panel',true),
    part('port-aft-claw',[.23,.71],[[0,1],[.5,1],[.5,.725],[.295,.51],[0,.51]],[-3.9,2.1,1.3],'panel',true),
    part('starboard-aft-claw',[.77,.72],[[1,1],[.5,1],[.5,.725],[.705,.51],[1,.51]],[4.0,2.5,1.8],'panel',true),
    part('red-core',[.5,.51],[[.5,.29],[.705,.51],[.5,.725],[.295,.51]],[-.36,2.4,.95],'cell',false,true)
  ];
}

function magnetar() {
  const front=[[0,.49],[.34,.43],[.46,.36],[.54,.36],[.66,.43],[1,.49]];
  const rear=[[0,.57],[.35,.63],[.47,.69],[.53,.69],[.65,.63],[1,.57]];
  return [
    part('fore-chevron',[.5,.27],[[0,0],[1,0],...front.slice().reverse()],[-1.45,-3.75,1.26],'panel',true),
    part('rotor-bed',[.5,.51],[...front,...rear.slice().reverse()],[1.3,.55,1.2],'rotor',false,true),
    part('aft-chevron',[.5,.79],[...rear,[1,1],[0,1]],[1.5,3.82,.84],'panel',true)
  ];
}

const CUSTOM={corona,prism,crescent,monolith,trident,fracture,gate,relay,harpoon,spider,magnetar};

export function splitAirframe(kind) {
  return CUSTOM[kind]?.() ?? conventional(kind);
}
