export const waterMaskSampling=`
uniform sampler2D waterMasks;
uniform vec2 coastMask, nextMask;
uniform bool maskReady;
uniform float scrollTime, crop, change;
uniform vec2 surfaceSize;

vec2 terrainCoordinates(vec2 screenUV) {
  return vec2(.5+(screenUV.x-.5)*crop, screenUV.y*.84+scrollTime*.044+.14);
}

float sampleLiquid(vec2 tile, vec2 uv) {
  if(!maskReady || tile.x<0.) return 0.;
  return texture2D(waterMasks,tile+vec2(.003,.0012)+uv*vec2(.494,.1976)).r;
}

float tiledLiquid(vec2 tile, vec2 uv) {
  float liquid=sampleLiquid(tile,uv);
  if(uv.y<.11) liquid=mix(sampleLiquid(tile,uv+vec2(0.,.89)),liquid,smoothstep(0.,.11,uv.y));
  return liquid;
}

float waterAtWorld(vec2 world) {
  vec2 uv=terrainCoordinates(.5+vec2(world.x,-world.y)/surfaceSize);
  uv.y=fract(uv.y)*.89;
  float liquid=tiledLiquid(coastMask,uv);
  if(change>0.) liquid=mix(liquid,tiledLiquid(nextMask,uv),change);
  return liquid;
}
`;
