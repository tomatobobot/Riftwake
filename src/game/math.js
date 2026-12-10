export const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const approach=(value,target,step)=>value+clamp(target-value,-step,step);
export const angleDelta=(target,current)=>Math.atan2(Math.sin(target-current),Math.cos(target-current));
