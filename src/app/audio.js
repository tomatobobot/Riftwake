const SOUNDS={
  shot:[500,310,.055,.033,'triangle'],blast:[124,47,.22,.12,'triangle'],hurt:[80,39,.24,.13,'sawtooth'],
  warning:[350,470,.25,.08,'square'],pickup:[450,830,.22,.10,'sine'],emp:[147,48,.38,.17,'sine'],
  shieldHit:[720,265,.14,.095,'sine'],shieldBreak:[970,115,.31,.12,'triangle']
};

export class FlightAudio {
  constructor(muted) {this.muted=muted;this.last={};}
  unlock() {
    if(this.muted) return;
    const Context=globalThis.AudioContext || globalThis.webkitAudioContext;
    if(!Context) return;
    try {this.context ||= new Context();this.context.resume()?.catch(()=>{});} catch { /* Audio is optional. */ }
  }
  play(id) {
    if(this.muted || !this.context || this.context.state!=='running') return;
    const ctx=this.context,time=ctx.currentTime;
    if(time-(this.last[id] ?? -1)<.065) return;
    this.last[id]=time;
    const [start,end,life,level,type]=SOUNDS[id];
    const wave=ctx.createOscillator(),amp=ctx.createGain();
    wave.type=type;wave.frequency.setValueAtTime(start,time);wave.frequency.exponentialRampToValueAtTime(end,time+life);
    amp.gain.setValueAtTime(.001,time);amp.gain.linearRampToValueAtTime(level,time+.013);
    amp.gain.exponentialRampToValueAtTime(.001,time+life);
    wave.connect(amp);amp.connect(ctx.destination);wave.start(time);wave.stop(time+life+.015);
    wave.onended=()=>{wave.disconnect();amp.disconnect();};
  }
}
