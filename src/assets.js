export const oceanTextureUrls=[
  new URL('../assets/tidal-reef.jpg',import.meta.url).href,
  new URL('../assets/jungle-river.jpg',import.meta.url).href,
  new URL('../assets/storm-coast.jpg',import.meta.url).href,
  new URL('../assets/storm-breakwater.jpg',import.meta.url).href,
  new URL('../assets/cargo-harbor.jpg',import.meta.url).href,
  new URL('../assets/ice-fjord.jpg',import.meta.url).href
];
export const waterMaskUrl=new URL('../assets/route-water-masks.png',import.meta.url).href;
export const aircraftAtlasUrl=new URL('../assets/aircraft-atlas.webp',import.meta.url).href;
export const explosionAtlasUrl=new URL('../assets/explosion-atlas.webp',import.meta.url).href;
export const equipmentAtlasUrl=new URL('../assets/flight-expansion.webp',import.meta.url).href;
export const tacticsAtlasUrl=new URL('../assets/tactics-atlas.webp',import.meta.url).href;
export const squadronAtlasUrl=new URL('../assets/squadron-atlas.webp',import.meta.url).href;
export const missileIconUrl=new URL('../assets/missile-icon.webp',import.meta.url).href;
export const fleetAtlasUrl=new URL('../assets/fleet-atlas.webp',import.meta.url).href;
export const ATLAS_SIZE=1024;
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
export const AIRCRAFT_IMAGES={
  player:{atlas:'aircraft',left:24,top:24,size:640},
  scout:{atlas:'equipment',left:16,top:16,size:480},
  heavy:{atlas:'equipment',left:528,top:16,size:480},
  wing:{atlas:'tactics',left:16,top:16,size:480},
  tender:{atlas:'tactics',left:528,top:16,size:480},
  manta:SQUADRON_IMAGES.manta,
  lark:SQUADRON_IMAGES.lark,
  thunder:FLEET_IMAGES.thunder,
  petrel:FLEET_IMAGES.petrel
};
export const PICKUP_IMAGES={
  shield:{atlas:'equipment',left:16,top:528,size:224},
  rapid:{atlas:'equipment',left:272,top:528,size:224},
  charge:{atlas:'equipment',left:528,top:528,size:224},
  repair:{atlas:'equipment',left:784,top:528,size:224},
  cannon:{atlas:'tactics',left:528,top:592,size:224},
  support:{atlas:'tactics',left:784,top:592,size:224}
};
export const SKILL_IMAGES={
  emp:{atlas:'equipment',left:16,top:784,size:224},
  phase:{atlas:'equipment',left:272,top:784,size:224},
  lance:{atlas:'equipment',left:528,top:784,size:224},
  counter:{atlas:'tactics',left:16,top:592,size:224},
  wingmen:{atlas:'tactics',left:272,top:592,size:224},
  missile:{atlas:'missile',left:0,top:0,size:256,atlasSize:256}
};
