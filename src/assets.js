export const oceanTextureUrls=[
  new URL('../assets/tidal-reef.jpg',import.meta.url).href,
  new URL('../assets/jungle-river.jpg',import.meta.url).href,
  new URL('../assets/storm-coast.jpg',import.meta.url).href,
  new URL('../assets/storm-breakwater.jpg',import.meta.url).href
];
export const waterMaskUrl=new URL('../assets/water-masks.png',import.meta.url).href;
export const aircraftAtlasUrl=new URL('../assets/aircraft-atlas.webp',import.meta.url).href;
export const explosionAtlasUrl=new URL('../assets/explosion-atlas.webp',import.meta.url).href;
export const equipmentAtlasUrl=new URL('../assets/flight-expansion.webp',import.meta.url).href;
export const ATLAS_SIZE=1024;
export const AIRCRAFT_IMAGES={
  player:{atlas:'aircraft',left:24,top:24,size:640},
  scout:{atlas:'equipment',left:16,top:16,size:480},
  heavy:{atlas:'equipment',left:528,top:16,size:480}
};
export const PICKUP_IMAGES={
  shield:{left:16,top:528,size:224},
  rapid:{left:272,top:528,size:224},
  charge:{left:528,top:528,size:224},
  repair:{left:784,top:528,size:224}
};
export const SKILL_IMAGES={
  emp:{atlas:'equipment',left:16,top:784,size:224},
  phase:{atlas:'equipment',left:272,top:784,size:224},
  lance:{atlas:'equipment',left:528,top:784,size:224}
};
