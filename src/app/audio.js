const SOUNDS={
  shot:[310,112,.084,.058,'triangle'],
  spreadShot:[240,124,.09,.047,'triangle'],
  railShot:[500,102,.21,.122,'triangle'],
  pulseShot:[380,175,.076,.045,'sine'],
  overdriveShot:[218,73,.13,.074,'triangle'],
  impact:[1060,570,.068,.043,'triangle'],
  armor:[950,680,.08,.036,'sine'],
  blast:[128,39,.34,.13,'triangle'],
  hurt:[80,39,.24,.13,'sawtooth'],
  warning:[350,470,.25,.08,'square'],
  pickup:[450,830,.22,.10,'sine'],
  levelUp:[390,940,.26,.13,'triangle'],
  emp:[147,48,.38,.17,'sine'],
  phase:[215,735,.2,.092,'sine'],
  lance:[498,137,.31,.14,'triangle'],
  counter:[265,1040,.24,.082,'triangle'],
  counterHit:[690,392,.085,.05,'sine'],
  wingmen:[380,765,.23,.074,'sine'],
  wingShot:[485,240,.059,.027,'triangle'],
  missile:[410,188,.26,.12,'triangle'],
  arc:[760,216,.23,.11,'triangle'],
  salvo:[408,134,.24,.13,'triangle'],
  repairDrone:[280,710,.25,.09,'sine'],
  aegis:[345,850,.24,.1,'sine'],
  missileLock:[560,970,.22,.07,'triangle'],
  enemyMissile:[576,183,.22,.10,'sawtooth'],
  bossCannon:[215,64,.2,.10,'triangle'],
  bossCharge:[105,410,.8,.065,'sine'],
  bossSweep:[480,72,.38,.105,'triangle'],
  missileImpact:[172,49,.27,.12,'triangle'],
  shieldHit:[720,265,.14,.095,'sine'],
  shieldBreak:[970,115,.31,.12,'triangle'],
  graze:[500,890,.09,.038,'sine'],
  overdrive:[280,1130,.34,.09,'triangle']
};

const NOISE={
  shot:[1550,.064,.052],
  spreadShot:[2150,.071,.058],
  railShot:[2100,.16,.132],
  pulseShot:[1700,.062,.046],
  overdriveShot:[1160,.105,.075],
  impact:[2550,.048,.036],
  blast:[630,.35,.19],
  lance:[1850,.25,.1],
  missile:[1550,.25,.15],
  enemyMissile:[1110,.20,.11],
  bossCannon:[930,.17,.12],
  bossSweep:[1840,.36,.14],
  missileImpact:[800,.29,.16],
  emp:[380,.36,.105]
};

export class FlightAudio {
  constructor(muted) {this.muted=muted;this.last={};}

  unlock() {
    if(this.muted) return;
    const Context=globalThis.AudioContext || globalThis.webkitAudioContext;
    if(!Context) return;
    try {
      this.context ||= new Context();
      this.context.resume()?.catch(()=>{});
    } catch { /* Audio is optional. */ }
  }

  noiseLayer([cutoff,life,level],time) {
    const ctx=this.context;
    if(!this.noise) {
      this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.4),ctx.sampleRate);
      const samples=this.noise.getChannelData(0);
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    }
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
    source.buffer=this.noise;
    filter.type='lowpass';
    filter.frequency.setValueAtTime(cutoff,time);
    filter.frequency.exponentialRampToValueAtTime(cutoff*.32,time+life);
    amp.gain.setValueAtTime(level,time);
    amp.gain.exponentialRampToValueAtTime(.001,time+life);
    source.connect(filter);filter.connect(amp);amp.connect(ctx.destination);
    source.start(time);
    source.stop(time+life);
    source.onended=()=>{source.disconnect();filter.disconnect();amp.disconnect();};
  }

  play(id) {
    if(this.muted || !this.context || this.context.state!=='running' || !SOUNDS[id]) return;
    const ctx=this.context,time=ctx.currentTime;
    if(time-(this.last[id] ?? -1)<.065) return;
    this.last[id]=time;
    const [start,end,life,level,type]=SOUNDS[id];
    const wave=ctx.createOscillator(),amp=ctx.createGain();
    wave.type=type;
    wave.frequency.setValueAtTime(start,time);
    wave.frequency.exponentialRampToValueAtTime(end,time+life);
    amp.gain.setValueAtTime(.001,time);
    amp.gain.linearRampToValueAtTime(level,time+.008);
    amp.gain.exponentialRampToValueAtTime(.001,time+life);
    wave.connect(amp);amp.connect(ctx.destination);
    wave.start(time);wave.stop(time+life+.015);
    wave.onended=()=>{wave.disconnect();amp.disconnect();};
    if(NOISE[id]) this.noiseLayer(NOISE[id],time);
  }
}
