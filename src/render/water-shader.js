export const waterFragment=`
uniform sampler2D coast;
uniform sampler2D nextCoast;
uniform sampler2D waterMasks;
uniform vec2 coastMask;
uniform vec2 nextMask;
uniform bool maskReady;
uniform float scrollTime;
uniform float waveTime;
uniform float menu;
uniform float crop;
uniform float change;
uniform float swell;
uniform float storm;
uniform float rain;
uniform float snow;
varying vec2 vUV;

vec3 illuminateWater(sampler2D surface, vec2 tile, vec2 uv, vec2 dx, vec2 dy,
                     vec2 displacement, float light, float highlights) {
  // The mask keeps the moving water surface off the banks, reefs and pier.
  float liquid=0.;
  if(maskReady) liquid=texture(waterMasks,tile+vec2(.003,.002)+uv*vec2(.494,.329333)).r;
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
  float x=.5+(vUV.x-.5)*crop;
  float phase=vUV.y*.84+scrollTime*.044+.14;
  float y=fract(phase)*.89;
  vec2 unwrapped=vec2(x,phase*.89);
  vec2 dx=dFdx(unwrapped),dy=dFdy(unwrapped),uv=vec2(x,y);

  // Interfering swells have their own clock and light normals, separate from the scrolling photograph.
  vec2 p=vec2(x,vUV.y);
#if LOW_POWER_WATER == 1
  float primary=dot(p,vec2(37.,-53.))+waveTime*3.6;
  float secondary=dot(p,vec2(-47.,-83.))+waveTime*4.8;
  float swellA=sin(primary),swellB=cos(secondary);
  float crest=smoothstep(.46,.94,swellA*.63+swellB*.37);
  float light=swell*(.15*swellA+.084*swellB);
  float highlights=swell*crest*.012;
  vec2 displace=swell*vec2(swellB*.0042,(swellA+swellB)*-.0032);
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
  float light=swell*((diffuse-.854)*.8+sin(primary)*.11+sin(secondary)*.064);
  float highlights=swell*(reflection*.006+crest*.012*(.67+.33*sin(capillary)));
  vec2 displace=swell*(slope*.0059+vec2(cos(secondary),sin(primary))*.0015);
#endif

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
  gl_FragColor=vec4(shaded,1.);
  #include <colorspace_fragment>
}
`;
