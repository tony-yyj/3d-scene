// The 40 mm model focuses from 0.29 m to infinity.
export function focusMetres(angle){
  return .29 / Math.max(.00001, 1-angle/359);
}

export function distanceLabel(angle){
  const distance=focusMetres(angle);
  return angle===359 ? "∞" : distance.toFixed(distance<1?2:1)+" m";
}
