// Update the occupied prefix of a reusable instance buffer.
export function uploadInstances(attribute,count) {
  if(!attribute || !count) return;
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0,count*attribute.itemSize);
  attribute.needsUpdate=true;
}
