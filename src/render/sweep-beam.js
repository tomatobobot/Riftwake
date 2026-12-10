import * as THREE from 'three';
import {SWEEP_MUZZLE, SWEEP_SPEED, SWEEP_SPREAD} from '../game/sweep-beam.js';

const {clamp,smoothstep}=THREE.MathUtils;

export class SweepBeamVisual {
  constructor(scene) {
    this.uniforms={
      origin:{value:new THREE.Vector2()},
      direction:{value:new THREE.Vector2()},
      limits:{value:new THREE.Vector2()},
      spread:{value:SWEEP_SPREAD},
      muzzle:{value:SWEEP_MUZZLE},
      halfWidth:{value:0},
      charge:{value:0},
      firing:{value:0},
      fade:{value:0},
      reach:{value:0},
      ripple:{value:0}
    };
    const geometry=new THREE.PlaneGeometry(1,1);
    geometry.rotateX(-Math.PI/2);
    this.mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      uniforms:this.uniforms,transparent:true,depthWrite:false,toneMapped:false,
      blending:THREE.AdditiveBlending,
      vertexShader:`
        varying vec2 world;
        void main() {
          vec4 p=modelMatrix*vec4(position,1.);
          world=p.xz;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 world;
        uniform vec2 origin, direction, limits;
        uniform float spread, muzzle, halfWidth, charge, firing, fade, reach, ripple;

        void main() {
          vec2 p=world-origin;
          float along=dot(p,direction);
          float across=abs(dot(p,vec2(direction.y,-direction.x)));
          float width=halfWidth+max(0.,along)*spread;
          float mouth=smoothstep(muzzle-.1,muzzle+.22,along);
          float edge=across/width;
          vec3 color;
          float light;
          if(firing<0.) {
            float feather=.17+max(0.,p.y)*.027;
            float inside=min(p.x-limits.x*p.y,limits.y*p.y-p.x);
            float fan=smoothstep(-feather,feather,inside);
            float depth=1.-smoothstep(reach*.72,reach,p.y);
            float water=.8+.2*sin(p.x*11.+p.y*6.8+ripple)*sin(p.y*4.5-p.x*2.6-ripple);
            float trace=(1.-smoothstep(.04,.22,across))*.22;
            light=(fan*water*.18+trace)*charge*depth*mouth;
            color=mix(vec3(1.,.23,.055),vec3(1.,.55,.21),trace*3.);
          } else {
            float core=1.-smoothstep(.08,.42,edge);
            float body=1.-smoothstep(.56,1.08,edge);
            float glow=1.-smoothstep(.45,2.05,edge);
            float water=.86+.14*sin(p.x*10.+p.y*6.2-ripple)*sin(p.y*5.-p.x*2.6+ripple*.7);
            float front=1.-smoothstep(reach-.18,reach+.65,along);
            float nozzle=1.-smoothstep(muzzle,muzzle+1.15,along);
            light=(core*.54+body*.37+glow*water*.22+nozzle*glow*.18)*mouth*fade*front;
            color=mix(vec3(1.,.135,.022),vec3(1.,.91,.68),max(core,body*.43));
          }
          gl_FragColor=vec4(color,clamp(light,0.,1.));
          #include <colorspace_fragment>
        }`
    }));
    this.mesh.visible=false;
    scene.add(this.mesh);
  }

  draw(boss,worldW,worldH,reduced) {
    const beam=boss?.beam;
    this.mesh.visible=beam?.kind==='sweep';
    if(!this.mesh.visible) return;
    const u=this.uniforms,elapsed=beam.age-beam.warning;
    const heading=elapsed<0?boss.sweepHeading ?? beam.start:beam.heading;
    const dx=Math.sin(heading),dz=Math.cos(heading);
    const depth=Math.max(1,worldH+beam.from+.1);
    u.origin.value.set(beam.x,-beam.from);
    u.direction.value.set(dx,dz);
    u.halfWidth.value=beam.width*.5;
    u.firing.value=elapsed;
    u.ripple.value=reduced?0:beam.age*13;
    if(elapsed<0) {
      const t=beam.age/beam.warning;
      u.charge.value=smoothstep(t,0,.32)*(.63+.37*t);
      u.reach.value=depth*(.25+.94*smoothstep(t,0,.6));
      u.limits.value.set(Math.tan(Math.min(beam.start,beam.end)),Math.tan(Math.max(beam.start,beam.end)));
      this.mesh.position.set(0,.044,depth*.5-beam.from);
      this.mesh.rotation.y=0;
      this.mesh.scale.set(worldW*2,1,depth);
    } else {
      const length=depth/dz+2;
      u.fade.value=1-smoothstep(clamp(elapsed-beam.active,0,beam.release),0,beam.release);
      u.reach.value=SWEEP_MUZZLE+elapsed*SWEEP_SPEED;
      this.mesh.position.set(beam.x+dx*length*.5,.044,-beam.from+dz*length*.5);
      this.mesh.rotation.y=beam.heading;
      this.mesh.scale.set(2.2*(beam.width+length*SWEEP_SPREAD*2),1,length);
    }
  }
}
