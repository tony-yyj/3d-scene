import * as T from "three";
import {seatAtAngle} from "./dial-scale";

// Project the pointer onto the top deck. Using its signed angular displacement
// keeps the grab attached to the rim even when the visitor orbits the camera.
export function startDialGesture(group,camera,canvas,event,pitch,stops,seat,cyclic=false){
  const center=group.getWorldPosition(new T.Vector3());
  const plane=new T.Plane(new T.Vector3(0,1,0),-center.y);
  const ray=new T.Raycaster(),point=new T.Vector3();
  function polar(x,y){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera);
    if(Math.abs(ray.ray.direction.y)<.22 || !ray.ray.intersectPlane(plane,point))return null;
    const dx=point.x-center.x,dz=point.z-center.z;
    return Math.hypot(dx,dz)<.002?null:Math.atan2(dx,dz);
  }
  let oldAngle=polar(event.clientX,event.clientY),total=0,path=null;
  return (x,y,dx,dy)=>{
    const angle=polar(x,y);
    if(angle!==null && oldAngle!==null){
      const delta=angle-oldAngle;
      total+=Math.atan2(Math.sin(delta),Math.cos(delta));
    }
    oldAngle=angle;
    let travel=total/pitch;
    if(stops)travel=seatAtAngle(stops,stops[seat]+total,cyclic)-seat;
    if(!path && Math.hypot(dx,dy)>=4)path=Math.abs(travel)>.08?"arc":"linear";
    return path==="arc"?travel:Math.sign(pitch)*(dx-dy)/24;
  };
}
