import * as THREE from 'three';
import {atlasUrls,mobileAtlasUrls} from '../assets.js';

export class AtlasTextures {
  constructor(lowPower,invalidate) {
    this.urls=lowPower?{...atlasUrls,...mobileAtlasUrls}:atlasUrls;
    this.anisotropy=lowPower?2:8;
    this.invalidate=invalidate;
    this.loader=new THREE.TextureLoader();
    this.loaded=new Map();
    this.requests=new Map();
  }

  get(name) {
    return this.loaded.get(name);
  }

  request(name) {
    if(!this.requests.has(name)) {
      const request=this.loader.loadAsync(this.urls[name]).then(texture=>{
        texture.colorSpace=THREE.SRGBColorSpace;
        texture.anisotropy=this.anisotropy;
        this.loaded.set(name,texture);
        this.invalidate();
        return texture;
      },()=>null);
      this.requests.set(name,request);
    }
    return this.requests.get(name);
  }
}
