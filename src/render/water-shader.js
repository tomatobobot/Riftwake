import {waterMaskSampling} from './water-mask.js';

export const waterFragment=`
uniform sampler2D coast;
uniform sampler2D nextCoast;
uniform float waveTime;
uniform float menu;
uniform float swell;
uniform float storm;
uniform float rain;
uniform float snow;
uniform float dust;
varying vec2 vUV;
${waterMaskSampling}

vec3 illuminateWater(sampler2D surface, vec2 tile, vec2 uv, vec2 dx, vec2 dy,
                     vec2 displacement, float light, float highlights) {
  // The mask keeps the moving water surface off the banks, reefs and pier.
  float liquid=sampleLiquid(tile,uv);
  vec3 color=textureGrad(surface,uv+liquid*displacement,dx,dy).rgb;
  return color*(1.+light*liquid)+liquid*highlights*vec3(.48,.82,1.);
}

vec3 waterAt(sampler2D surface, vec2 tile, vec2 uv, vec2 dx, vec2 dy,
             vec2 displacement, float light, float highlights) {
  vec3 color=illuminateWater(surface,tile,uv,dx,dy,displacement,light,highlights);
  if(uv.y<.11) {
    vec3 overlap=illuminateWater(surface,tile,uv+vec2(0.,.89),dx,dy,displacement,light,highlights);
    color=mix(overlap,color,smoothstep(0.,.11,uv.y));
  }
  return color;
}

void main() {
  vec2 coords=terrainCoordinates(vUV);
  float x=coords.x,phase=coords.y;
  float y=fract(phase)*.89;
  vec2 unwrapped=vec2(x,phase*.89);
  vec2 dx=dFdx(unwrapped),dy=dFdy(unwrapped),uv=vec2(x,y);

  vec2 p=vec2(x,vUV.y);
  float light=0.,highlights=0.;
  vec2 displace=vec2(0.);
  // Dry terrain bypasses the swelling and highlights used for the sea.
  if(swell>0.) {
#if LOW_POWER_WATER == 1
  float primary=dot(p,vec2(37.,-53.))+waveTime*3.6;
  float secondary=dot(p,vec2(-47.,-83.))+waveTime*4.8;
  float swellA=sin(primary),swellB=cos(secondary);
  float crest=smoothstep(.46,.94,swellA*.63+swellB*.37);
  light=swell*(.15*swellA+.084*swellB);
  highlights=swell*crest*.012;
  displace=swell*vec2(swellB*.0042,(swellA+swellB)*-.0032);
#else
  float warp=1.35*sin(p.x*10.+p.y*6.+waveTime*.27);
  float primary=dot(p,vec2(37.,-53.))+waveTime*3.6+warp;
  float secondary=dot(p,vec2(-47.,-83.))+waveTime*4.8-warp*.6;
  float capillary=dot(p,vec2(126.,-219.))+waveTime*7.1+warp;
  vec2 slope=vec2(.46,-.69)*cos(primary)+vec2(-.31,-.55)*cos(secondary)
    +vec2(.11,-.16)*cos(capillary);
  vec3 normal=normalize(vec3(-slope*.33,1.));
  float diffuse=dot(normal,vec3(-.32,.41,.854));
  float crest=smoothstep(.47,.93,sin(primary)*.63+sin(secondary)*.37);
  float reflection=pow(max(dot(normal,vec3(-.16,.22,.962)),0.),14.);
  light=swell*((diffuse-.854)*.8+sin(primary)*.11+sin(secondary)*.064);
  highlights=swell*(reflection*.006+crest*.012*(.67+.33*sin(capillary)));
  displace=swell*(slope*.0059+vec2(cos(secondary),sin(primary))*.0015);
#endif
  }

  vec3 sea=waterAt(coast,coastMask,uv,dx,dy,displace,light,highlights);
  if(change>0.) {
    vec3 next=waterAt(nextCoast,nextMask,uv,dx,dy,displace,light,highlights);
    sea=mix(sea,next,change);
  }

  float edge=smoothstep(.24,.71,distance(vUV,vec2(.48,.54)));
  float clouds=sin(vUV.x*8.+vUV.y*11.-waveTime*.45)*sin(vUV.y*6.+waveTime*.37);
  vec3 shaded=sea*(1.04-edge*.23-menu*.1+clouds*.095*storm);
  shaded+=vec3(.028,.046,.06)*edge*storm;
  if(rain>0.) {
    vec2 drops=vec2((vUV.x+.35*vUV.y)*98.,vUV.y*24.+waveTime*16.);
    vec2 cell=floor(drops);
    float seed=fract(sin(dot(cell,vec2(52.1,89.7)))*14257.3);
    vec2 position=fract(drops);
    float streak=(1.-smoothstep(.01,.095,abs(position.x-.5)))*sin(position.y*3.14159);
    shaded+=vec3(.033,.06,.072)*rain*step(.8,seed)*streak*(.45+.5*edge);
  }
  if(snow>0.) {
    vec2 grains=vUV*vec2(67.,86.)+vec2(waveTime*1.8,waveTime*3.6);
    vec2 cell=floor(grains);
    float seed=fract(sin(dot(cell,vec2(67.7,127.1)))*17432.9);
    vec2 offset=vec2(.26+.39*seed,.23+.54*fract(seed*29.1));
    float flake=(1.-smoothstep(.035,.13,length(fract(grains)-offset)))*step(.78,seed);
    shaded+=vec3(.038,.061,.075)*snow*flake;
  }
  if(dust>0.) {
    vec2 wind=vec2(vUV.x+waveTime*.055,vUV.y-waveTime*.019);
    float ribbon=sin(wind.y*29.+wind.x*5.+2.4*sin(wind.x*6.5+wind.y*9.));
    float coverage=.46+.54*sin(wind.x*18.+wind.y*12.);
    float haze=smoothstep(.08,.93,ribbon)*(.30+.70*coverage);
    float grain=.78+.22*sin(wind.x*73.+wind.y*112.);
    shaded=mix(shaded,vec3(.62,.26,.105),dust*(.035+.27*haze*grain));
  }
  gl_FragColor=vec4(shaded,1.);
  #include <colorspace_fragment>
}
`;
