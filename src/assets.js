export const oceanTextureUrls=[
  new URL('../assets/tidal-reef.jpg',import.meta.url).href,
  new URL('../assets/jungle-river.jpg',import.meta.url).href,
  new URL('../assets/storm-coast.jpg',import.meta.url).href,
  new URL('../assets/storm-breakwater.jpg',import.meta.url).href,
  new URL('../assets/cargo-harbor.jpg',import.meta.url).href,
  new URL('../assets/ice-fjord.jpg',import.meta.url).href,
  new URL('../assets/canyon-channel.webp',import.meta.url).href,
  new URL('../assets/basalt-channel.webp',import.meta.url).href,
  new URL('../assets/mars-canyon.webp',import.meta.url).href,
  new URL('../assets/mars-craters.webp',import.meta.url).href,
  new URL('../assets/mars-outpost.webp',import.meta.url).href,
  new URL('../assets/glacier-lab.webp',import.meta.url).href,
  new URL('../assets/orbital-shipyard.webp',import.meta.url).href
];
export const mobileOceanTextureUrls=[
  new URL('../assets/tidal-reef-mobile.webp',import.meta.url).href,
  new URL('../assets/jungle-river-mobile.webp',import.meta.url).href,
  new URL('../assets/storm-coast-mobile.webp',import.meta.url).href,
  new URL('../assets/storm-breakwater-mobile.webp',import.meta.url).href,
  new URL('../assets/cargo-harbor-mobile.webp',import.meta.url).href,
  new URL('../assets/ice-fjord-mobile.webp',import.meta.url).href,
  new URL('../assets/canyon-channel-mobile.webp',import.meta.url).href,
  new URL('../assets/basalt-channel-mobile.webp',import.meta.url).href,
  new URL('../assets/mars-canyon-mobile.webp',import.meta.url).href,
  new URL('../assets/mars-craters-mobile.webp',import.meta.url).href,
  new URL('../assets/mars-outpost-mobile.webp',import.meta.url).href,
  new URL('../assets/glacier-lab-mobile.webp',import.meta.url).href,
  new URL('../assets/orbital-shipyard-mobile.webp',import.meta.url).href
];
export const waterMaskUrl=new URL('../assets/expedition-water-masks.png',import.meta.url).href;
export const bossAtlasNames={storm:'bossStorm',harbor:'bossHarbor',ice:'bossIce'};
export const atlasUrls={
  aircraft:new URL('../assets/aircraft-atlas.webp',import.meta.url).href,
  explosion:new URL('../assets/explosion-atlas.webp',import.meta.url).href,
  equipment:new URL('../assets/flight-expansion.webp',import.meta.url).href,
  tactics:new URL('../assets/tactics-atlas.webp',import.meta.url).href,
  squadron:new URL('../assets/squadron-atlas.webp',import.meta.url).href,
  missile:new URL('../assets/missile-icon.webp',import.meta.url).href,
  fleet:new URL('../assets/fleet-atlas.webp',import.meta.url).href,
  patrol:new URL('../assets/patrol-airframes-atlas.webp',import.meta.url).href,
  salvage:new URL('../assets/salvage-items-atlas.webp',import.meta.url).href,
  ordnance:new URL('../assets/ordnance-atlas.webp',import.meta.url).href,
  expeditionAircraft:new URL('../assets/expedition-aircraft.webp',import.meta.url).href,
  expeditionEquipment:new URL('../assets/expedition-equipment.webp',import.meta.url).href,
  prototypeAllied:new URL('../assets/prototype-allied.webp',import.meta.url).href,
  prototypeHostile:new URL('../assets/prototype-hostile.webp',import.meta.url).href,
  frontierAircraft:new URL('../assets/frontier-aircraft.webp',import.meta.url).href,
  frontierSupplies:new URL('../assets/frontier-supplies.webp',import.meta.url).href,
  bossStorm:new URL('../assets/boss-storm-armor.webp',import.meta.url).href,
  bossHarbor:new URL('../assets/boss-harbor-armor.webp',import.meta.url).href,
  bossIce:new URL('../assets/boss-ice-armor.webp',import.meta.url).href
};
export const mobileAtlasUrls={
  explosion:new URL('../assets/explosion-atlas-mobile.webp',import.meta.url).href,
  equipment:new URL('../assets/flight-expansion-mobile.webp',import.meta.url).href,
  tactics:new URL('../assets/tactics-atlas-mobile.webp',import.meta.url).href,
  squadron:new URL('../assets/squadron-atlas-mobile.webp',import.meta.url).href,
  fleet:new URL('../assets/fleet-atlas-mobile.webp',import.meta.url).href,
  patrol:new URL('../assets/patrol-airframes-atlas-mobile.webp',import.meta.url).href,
  salvage:new URL('../assets/salvage-items-atlas-mobile.webp',import.meta.url).href,
  expeditionAircraft:new URL('../assets/expedition-aircraft-mobile.webp',import.meta.url).href,
  expeditionEquipment:new URL('../assets/expedition-equipment-mobile.webp',import.meta.url).href,
  prototypeAllied:new URL('../assets/prototype-allied-mobile.webp',import.meta.url).href,
  prototypeHostile:new URL('../assets/prototype-hostile-mobile.webp',import.meta.url).href,
  frontierAircraft:new URL('../assets/frontier-aircraft-mobile.webp',import.meta.url).href,
  frontierSupplies:new URL('../assets/frontier-supplies-mobile.webp',import.meta.url).href,
  bossStorm:new URL('../assets/boss-storm-armor-mobile.webp',import.meta.url).href,
  bossHarbor:new URL('../assets/boss-harbor-armor-mobile.webp',import.meta.url).href,
  bossIce:new URL('../assets/boss-ice-armor-mobile.webp',import.meta.url).href
};
export const ATLAS_SIZE=1024;
const expeditionPlane=(column,row)=>({atlas:'expeditionAircraft',left:16+336*column,top:16+336*row,size:320});
const prototypeTile=(atlas,column,row)=>({atlas,left:16+512*column,top:16+512*row,size:480});
export const PROTOTYPE_ENEMY_IMAGES={
  trident:prototypeTile('prototypeHostile',0,0),fracture:prototypeTile('prototypeHostile',1,0),
  gate:prototypeTile('prototypeHostile',0,1),relay:prototypeTile('prototypeHostile',1,1),
  spider:prototypeTile('frontierAircraft',0,1),magnetar:prototypeTile('frontierAircraft',1,1)
};
export const EXPEDITION_ENEMY_IMAGES={
  needle:expeditionPlane(0,1),mirror:expeditionPlane(1,1),bastion:expeditionPlane(2,1)
};
export const FLEET_IMAGES={
  thunder:{atlas:'fleet',left:16,top:16,size:320},
  petrel:{atlas:'fleet',left:352,top:16,size:320},
  weaver:{atlas:'fleet',left:688,top:16,size:320},
  siege:{atlas:'fleet',left:16,top:352,size:320},
  thief:{atlas:'fleet',left:352,top:352,size:320}
};
export const SQUADRON_IMAGES={
  flanker:{atlas:'squadron',left:16,top:16,size:320},
  diver:{atlas:'squadron',left:352,top:16,size:320},
  warden:{atlas:'squadron',left:688,top:16,size:320},
  raider:{atlas:'squadron',left:16,top:352,size:320},
  carrier:{atlas:'squadron',left:352,top:352,size:320},
  manta:{atlas:'squadron',left:688,top:352,size:320},
  lark:{atlas:'squadron',left:16,top:688,size:320}
};
export const PATROL_IMAGES={
  coastalScout:{atlas:'patrol',left:16,top:16,size:480},
  frostManta:{atlas:'patrol',left:528,top:16,size:480},
  jungleFlanker:{atlas:'patrol',left:16,top:528,size:480},
  harborSiege:{atlas:'patrol',left:528,top:528,size:480}
};
const AIRCRAFT_VARIANTS={
  storm:{scout:'coastalScout',flanker:'jungleFlanker'},
  harbor:{siege:'harborSiege'},
  ice:{manta:'frostManta'}
};

export function aircraftImageId(kind,route) {
  return AIRCRAFT_VARIANTS[route]?.[kind] ?? kind;
}

export const AIRCRAFT_IMAGES={
  player:{atlas:'aircraft',left:24,top:24,size:640},
  scout:{atlas:'equipment',left:16,top:16,size:480},
  heavy:{atlas:'equipment',left:528,top:16,size:480},
  wing:{atlas:'tactics',left:16,top:16,size:480},
  tender:{atlas:'tactics',left:528,top:16,size:480},
  manta:SQUADRON_IMAGES.manta,
  lark:SQUADRON_IMAGES.lark,
  thunder:FLEET_IMAGES.thunder,
  petrel:FLEET_IMAGES.petrel,
  coastalScout:PATROL_IMAGES.coastalScout,
  frostManta:PATROL_IMAGES.frostManta,
  kite:expeditionPlane(0,0),shade:expeditionPlane(1,0),bulwark:expeditionPlane(2,0),
  corona:prototypeTile('prototypeAllied',0,0),prism:prototypeTile('prototypeAllied',1,0),
  crescent:prototypeTile('prototypeAllied',0,1),monolith:prototypeTile('prototypeAllied',1,1),
  comet:prototypeTile('frontierAircraft',0,0),harpoon:prototypeTile('frontierAircraft',1,0)
};
const salvageTile=(column,row)=>({atlas:'salvage',left:32+column*336,top:32+row*336,size:288});
const counterTile={atlas:'tactics',left:16,top:592,size:224};
const expeditionSkill=(column,row)=>({atlas:'expeditionEquipment',left:8+256*column,top:8+256*row,size:240,atlasSize:512});
const frontierSupply=(column,row)=>({atlas:'frontierSupplies',left:8+256*column,top:8+256*row,size:240,atlasSize:512});
export const PICKUP_IMAGES={
  shield:salvageTile(0,0),
  rapid:salvageTile(1,0),
  charge:salvageTile(0,1),
  repair:salvageTile(2,0),
  cannon:salvageTile(2,1),
  support:salvageTile(1,1),
  railGraze:salvageTile(1,1),
  counterPulse:counterTile,
  capacitor:frontierSupply(0,0),shieldCell:frontierSupply(1,0),
  splitCell:frontierSupply(0,1),decoy:frontierSupply(1,1)
};
export const SKILL_IMAGES={
  emp:salvageTile(0,2),
  phase:salvageTile(1,2),
  lance:salvageTile(2,2),
  counter:counterTile,
  wingmen:{atlas:'tactics',left:272,top:592,size:224},
  missile:{atlas:'missile',left:0,top:0,size:256,atlasSize:256},
  arc:expeditionSkill(0,0),salvo:expeditionSkill(1,0),repairDrone:expeditionSkill(0,1),aegis:expeditionSkill(1,1)
};
