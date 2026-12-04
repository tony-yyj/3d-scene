// Stops include the repeated first bearing one turn later for circular scales.
function segment(position, count, cyclic) {
  const turn=cyclic?Math.floor(position/count):0;
  const local=position-turn*count;
  const i=Math.max(0,Math.min(count-1,Math.floor(local)));
  return {turn,i,fraction:local-i};
}

export function angleAtSeat(stops,seat,cyclic){
  const count=stops.length-1;
  const {turn,i,fraction}=segment(seat,count,cyclic);
  return turn*(stops[count]-stops[0])+stops[i]+fraction*(stops[i+1]-stops[i]);
}

export function seatAtAngle(stops,angle,cyclic){
  const count=stops.length-1,span=stops[count]-stops[0];
  const turn=cyclic?Math.floor((angle-stops[0])/span):0;
  const local=angle-turn*span;
  let i=0;
  while(i<count-1 && (local-stops[i+1])*span>=0)i++;
  return turn*count+i+(local-stops[i])/(stops[i+1]-stops[i]);
}
