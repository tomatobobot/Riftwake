const PHONE_PIXELS=[470000,350000,260000];
const SAMPLE_WINDOW=1200;

function pixelRatio(width,height,deviceRatio,maxRatio,maxPixels) {
  return Math.min(deviceRatio,maxRatio,Math.sqrt(maxPixels/Math.max(1,width*height)));
}

export class RenderBudget {
  constructor(lowPower) {
    this.lowPower=lowPower;
    this.fps=lowPower?30:60;
    this.tier=0;
    this.resetTiming();
  }

  worldRatio(width,height,deviceRatio) {
    const pixels=this.lowPower?PHONE_PIXELS[this.tier]:1600000;
    return pixelRatio(width,height,deviceRatio,this.lowPower?1.5:2.5,pixels);
  }

  overlayRatio(width,height,deviceRatio) {
    return pixelRatio(width,height,deviceRatio,this.lowPower?1.5:2.5,this.lowPower?520000:1750000);
  }

  resetTiming() {
    this.startedAt=null;
    this.frames=0;
    this.slowWindows=0;
  }

  observe(now) {
    if(!this.lowPower || this.tier===PHONE_PIXELS.length-1) return false;
    if(this.startedAt===null) {
      this.startedAt=now;
      return false;
    }
    this.frames++;
    const elapsed=now-this.startedAt;
    if(elapsed<SAMPLE_WINDOW) return false;
    this.slowWindows=this.frames*1000/elapsed<this.fps*.84?this.slowWindows+1:0;
    this.startedAt=now;
    this.frames=0;
    if(this.slowWindows<2) return false;
    this.tier++;
    this.slowWindows=0;
    return true;
  }
}
