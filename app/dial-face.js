import * as T from "three";
import {dials, initial} from "./settings";

// Print the radial scale on the cap; the Forma mark meshes remain calibration landmarks.
export function printDialFace(mesh,key) {
  const {slots,values,divisions,direction}=dials[key];
  const geometry=mesh.geometry;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const diameter=max.x-min.x;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext("2d"), scale=1024/(diameter*1000);
  ctx.translate(512,512);
  ctx.scale(scale,scale);
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  for(const [i,value] of values.entries()){
    const angle=(key==="iso"?Math.PI:0)+(slots[i]-slots[initial[key]])*2*Math.PI/divisions*direction;
    const dot=key==="iso" ? i%3!==0 && value!=="C" : key==="ev" && value!=="C" && !Number.isInteger(Number(value));
    ctx.save();
    ctx.rotate(-angle);
    ctx.fillStyle=value==="1/3 STEP"?"#235779":value.includes("″")?"#9c3b29":"#20201e";
    if(dot){
      ctx.beginPath();ctx.arc(key==="ev"?7.65:10.65,0,.17,0,2*Math.PI);ctx.fill();
    }else{
      const text=value==="1/3 STEP" ? "1/3 STEP" : value.replace(/^1\//,"").replace("″","");
      const radius=key==="ev"?6.85:text.length>3?8.3:9.0;
      ctx.translate(radius,0);
      if(key!=="iso") ctx.rotate(Math.PI);
      // Work at pixel font sizes for consistent sub-millimetre lettering on all browsers.
      ctx.scale(.01,.01);
      ctx.font="600 "+(text.length>4?128:155)+"px Arial";
      ctx.fillText(text,0,0,key==="ev"?285:565);
    }
    ctx.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=8;
  const plate=new T.Mesh(new T.PlaneGeometry(diameter,diameter),
    new T.MeshStandardMaterial({map:texture,transparent:true,roughness:.88,metalness:0,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  plate.rotation.x=-Math.PI/2;
  plate.position.set((min.x+max.x)/2,max.y+.000015,(min.z+max.z)/2);
  mesh.add(plate);
  return texture;
}
