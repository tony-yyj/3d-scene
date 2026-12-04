import {angleAtSeat,seatAtAngle} from "./dial-scale";

// Rotation is integrated in units of notches. The hand can load the spring
// before crossing a stop; releasing it draws the wheel back into its seat.
export function driveDetents(group,destination,count,now,reduced,origin=0,pitch=2*Math.PI/count,wrap=true,load=0,stops){
  const data=group.userData;
  const start=stops?seatAtAngle(stops,group.rotation.y,wrap):(group.rotation.y-origin)/pitch;
  const spring=data.detentSpring??={seat:Math.round(start),position:start,velocity:0,time:now,unlock:now};
  const offset=destination-spring.seat;
  const remaining=wrap?offset-count*Math.round(offset/count):offset;
  const elapsed=Math.min(.06,Math.max(0,(now-spring.time)/1000));
  spring.time=now;
  if(reduced){
    spring.seat+=remaining;spring.position=spring.seat;spring.velocity=0;
  }else{
    if(remaining && now>=spring.unlock){
      spring.seat+=Math.sign(remaining);
      spring.unlock=now+85;
    }
    const target=spring.seat+(remaining?0:load);
    const steps=Math.max(1,Math.ceil(elapsed*240)),dt=elapsed/steps;
    for(let i=0;i<steps;i++){
      const acceleration=1550*(target-spring.position)-60*spring.velocity;
      spring.velocity+=acceleration*dt;
      spring.position+=spring.velocity*dt;
    }
    if(Math.abs(target-spring.position)<.0015 && Math.abs(spring.velocity)<.045){
      spring.position=target;spring.velocity=0;
    }
  }
  group.rotation.y=stops?angleAtSeat(stops,spring.position,wrap):origin+spring.position*pitch;
  return !reduced && (!!remaining || spring.velocity!==0 || Math.abs(spring.position-spring.seat-load)>.0015);
}
