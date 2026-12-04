import * as T from "three";

import {monitorPose,monitorClearance} from "./settings";

export function makeMonitor(root, texture){
  const panel=root.getObjectByName("monitor_active_area");
  const geometry=panel.geometry;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const vertices=geometry.attributes.position;
  const uv=new Float32Array(vertices.count*2);
  for(let i=0;i<vertices.count;i++){
    uv[2*i]=(max.x-vertices.getX(i))/(max.x-min.x);
    uv[2*i+1]=(vertices.getY(i)-min.y)/(max.y-min.y);
  }
  geometry.setAttribute("uv",new T.BufferAttribute(uv,2));
  panel.material=new T.MeshBasicMaterial({map:texture,toneMapped:false});
  texture.center.set(.5,.5);

  const hinge=new T.Group();
  root.add(hinge);
  hinge.position.set(.0694,.0315,-.02015);
  const swivel=new T.Group();
  hinge.add(swivel);
  swivel.position.set(-.00645,0,.00370);
  for(const name of ["monitor_frame","monitor_glass","monitor_active_area","hinge_panel_socket","hinge_panel_leaf"]){
    swivel.attach(root.getObjectByName(name));
  }
  for(const name of ["hinge_yoke_barrel","hinge_yoke_arm","hinge_yoke_boss","hinge_axle"]){
    hinge.attach(root.getObjectByName(name));
  }

  let swing=0,tilt=0;
  function update(opening,rotation,dt,instant){
    const {swing:targetSwing,tilt:targetTilt}=monitorPose(opening,rotation);
    const advance=(value,goal,speed)=>value+T.MathUtils.clamp(goal-value,-speed*dt,speed*dt);
    if(instant){
      swing=targetSwing;
      tilt=targetTilt;
    }else{
      const nextTilt=advance(tilt,targetTilt,260);
      const crossesRightAngle=(tilt-90)*(nextTilt-90)<0;
      const clearance=Math.max(monitorClearance(tilt),monitorClearance(nextTilt),
        crossesRightAngle?monitorClearance(90):0);
      swing=advance(swing,Math.max(targetSwing,clearance),300);
      if(swing+1e-8>=clearance)tilt=nextTilt;
    }
    hinge.rotation.y=-T.MathUtils.degToRad(swing);
    // The exported glass faces the photographer. A half turn seats it face-in.
    swivel.rotation.x=T.MathUtils.degToRad(tilt-180);
    texture.rotation=Math.cos(swivel.rotation.x)<0?Math.PI:0;
    return Math.abs(swing-targetSwing)>1e-8 || tilt!==targetTilt;
  }
  update(0,0,0,true);
  return {update};
}
