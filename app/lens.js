import * as T from "three";
import {exposure} from "./settings";

// The GLB's origin is the mounting flange. Its optical axis is local +Y.
export function createLens(root, scene, parts, benchShadow) {
  const carrier = new T.Group();
  carrier.rotation.x = Math.PI / 2;
  carrier.add(root);
  scene.add(carrier);
  const ring = new T.Group();
  root.add(ring);
  const rotating = [];
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    parts.push(mesh);
    if (mesh.name.startsWith("focus_")) rotating.push(mesh);
  });
  // Exported meshes share the optical-axis origin.
  rotating.forEach(mesh => ring.add(mesh));

  const element=root.getObjectByName("front_element");
  const {position,normal}=element.geometry.attributes;
  const curved=new T.Vector3();
  for(let i=0;i<normal.count;i++){
    if(normal.getY(i)>.3){
      curved.set(position.getX(i),.038,position.getZ(i)).normalize();
      normal.setXYZ(i,curved.x,curved.y,curved.z);
    }
  }
  normal.needsUpdate=true;
  element.material=new T.MeshPhysicalMaterial({
    color:0x536f41,metalness:.53,roughness:.12,iridescence:.48,
    iridescenceThicknessRange:[250,365],clearcoat:1,clearcoatRoughness:.07,
    transparent:true,opacity:.56,depthWrite:false
  });
  element.castShadow=false;
  const iris=new T.Mesh(new T.CircleGeometry(.017,96),
    new T.MeshStandardMaterial({color:0x282725,metalness:.52,roughness:.42}));
  iris.rotation.x=-Math.PI/2;iris.position.y=.030;root.add(iris);
  const pupil=new T.Mesh(new T.CircleGeometry(.010,9),
    new T.MeshStandardMaterial({color:0x050807,metalness:.10,roughness:.57}));
  pupil.rotation.copy(iris.rotation);pupil.position.y=.03008;root.add(pupil);
  // The engraving follows the retaining ring. Keep it on the stationary barrel.
  const plate=document.createElement("canvas");
  plate.width=plate.height=1024;
  const c=plate.getContext("2d");
  function inscription(text, middleAngle, font, radius) {
    c.font=font;
    c.textAlign="center";
    c.textBaseline="middle";
    c.fillStyle="#d8d8d5";
    const widths=Array.from(text,letter=>c.measureText(letter).width+3);
    let angle=middleAngle-widths.reduce((sum,w)=>sum+w,0)/(2*radius);
    Array.from(text).forEach((letter,i)=>{
      const half=widths[i]/(2*radius);
      angle+=half;
      c.save();
      c.translate(512+radius*Math.sin(angle),512-radius*Math.cos(angle));
      c.rotate(angle);
      c.fillText(letter,0,0);
      c.restore();
      angle+=half;
    });
  }
  inscription("NIKKOR Z  40mm  1:2 SE  Ø52",0,"44px sans-serif",435);
  inscription("Nikon",Math.PI,"bold 48px sans-serif",435);
  const lettering=new T.CanvasTexture(plate);
  lettering.colorSpace=T.SRGBColorSpace;
  lettering.anisotropy=8;
  const legend=new T.Mesh(new T.PlaneGeometry(.052,.052),new T.MeshStandardMaterial({
    map:lettering,transparent:true,alphaTest:.12,depthWrite:false,roughness:.55
  }));
  legend.rotation.x=-Math.PI/2;
  legend.position.y=.04255;
  root.add(legend);
  root.traverse(mesh=>{if(mesh.name.startsWith("label_"))mesh.visible=false;});
  let aperture;
  const contactShadow = benchShadow.clone();
  contactShadow.scale.set(.51, .77, 1);
  scene.add(contactShadow);
  const flange = new T.Vector3(.0074, .0387, .0232);
  const parked = new T.Vector3(.117, .0358, .017);
  const clearance = .046;
  let progress = 0;
  let lastTime;
  function update(state, now, reducedMotion) {
    const nextAperture=exposure(state).aperture;
    if(aperture!==nextAperture){
      aperture=nextAperture;pupil.scale.setScalar(2/aperture);
    }
    const destination = state.mounted ? 0 : 1;
    const dt = Math.min((now - (lastTime ?? now)) / 1000, .1);
    lastTime = now;
    progress = reducedMotion ? destination : progress + T.MathUtils.clamp(destination - progress, -dt / .95, dt / .95);
    const ease = (from, to) => T.MathUtils.smoothstep(progress, from, to);
    // Unlock first, withdraw along the optical axis, then move onto the bench.
    carrier.position.lerpVectors(flange, parked, ease(.44, 1));
    carrier.position.z += clearance * (ease(.19, .53) - ease(.62, 1));
    contactShadow.position.x = carrier.position.x;
    contactShadow.position.z = carrier.position.z + .024;
    root.rotation.y = -.50 * ease(0, .21);
    // The focus ring uses a continuous greased bearing, unlike the stepped dials.
    const target=T.MathUtils.degToRad(state.focus);
    ring.rotation.y=reducedMotion?target:T.MathUtils.damp(ring.rotation.y,target,15,dt);
    if(Math.abs(ring.rotation.y-target)<.0004)ring.rotation.y=target;
    return progress!==destination || ring.rotation.y!==target;
  }
  return {update, dispose(){
    for(const mesh of [element,iris,pupil,legend]) mesh.material.dispose();
    for(const mesh of [iris,pupil,legend]) mesh.geometry.dispose();
    lettering.dispose();
  }};
}
