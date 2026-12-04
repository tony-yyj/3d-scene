import * as T from "three";

// Tileable pebbled grain in physical units, shared by the body wrap and grip.
function grainTexture(){
  const size=256, cells=14, heights=new Float32Array(size*size);
  let seed=59;
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  const seeds=Array.from({length:cells*cells},()=>[random(),random()]);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*cells/size+.15*Math.sin(y/size*Math.PI*8),v=y*cells/size+.18*Math.sin(x/size*Math.PI*10);
    let first=8,second=8;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const a=Math.floor(u)+i,b=Math.floor(v)+j;
      const [dx,dy]=seeds[((b+cells)%cells)*cells+(a+cells)%cells];
      const distance=Math.hypot(a+dx-u,b+dy-v);
      if(distance<first){second=first;first=distance;}else second=Math.min(second,distance);
    }
    heights[y*size+x]=Math.min(1,(second-first)*3)+random()*.09;
  }
  const rgba=new Uint8Array(size*size*4),n=new T.Vector3();
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x;
    n.set((heights[y*size+(x+255)%256]-heights[y*size+(x+1)%256])*1.7,
      (heights[((y+255)%256)*size+x]-heights[((y+1)%256)*size+x])*1.7,1).normalize();
    rgba.set([(n.x+1)*127.5,(n.y+1)*127.5,(n.z+1)*127.5,255],i*4);
  }
  const tex=new T.DataTexture(rgba,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}

export function finishSurfaces(meshes){
  const grain=grainTexture();
  const coatingCanvas=document.createElement("canvas");
  coatingCanvas.width=256;coatingCanvas.height=160;
  const c=coatingCanvas.getContext("2d"), gradient=c.createLinearGradient(0,0,210,240);
  for(const [p,color] of [[0,"#364b85"],[.25,"#174b6a"],[.5,"#126858"],[.78,"#363966"],[1,"#192b59"]])gradient.addColorStop(p,color);
  c.fillStyle=gradient;c.fillRect(0,0,256,160);
  const coating=new T.CanvasTexture(coatingCanvas);coating.colorSpace=T.SRGBColorSpace;
  for(const mesh of meshes){
    const m=mesh.material;
    if(m.name.startsWith("enamel")){
      m.color.setHex(0x38393b);m.metalness=.48;m.roughness=.31;
    }else if(m.name==="chrome"){
      m.roughness=.22;m.metalness=.95;
    }else if(m.name==="dial_lacquer"){
      m.color.setHex(0x212224);m.roughness=.38;
    }
    if(m.name==="hide"){
      const g=mesh.geometry,{position,normal}=g.attributes, uv=new Float32Array(position.count*2);
      for(let i=0;i<position.count;i++){
        const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
        uv[i*2]=(nx>nz?position.getZ(i):position.getX(i))/.012;
        uv[i*2+1]=(ny>Math.max(nx,nz)?position.getZ(i):position.getY(i))/.012;
      }
      g.setAttribute("uv",new T.BufferAttribute(uv,2));m.normalMap=grain;m.normalScale.set(.43,.43);
      m.color.setHex(0x363537);m.roughness=.53;m.needsUpdate=true;
    }
    if(mesh.name==="sensor_glass"){
      const g=mesh.geometry,p=g.attributes.position,uv=new Float32Array(p.count*2);
      g.computeBoundingBox();const {min,max}=g.boundingBox;
      for(let i=0;i<p.count;i++){uv[2*i]=(p.getX(i)-min.x)/(max.x-min.x);uv[2*i+1]=(p.getY(i)-min.y)/(max.y-min.y);}
      g.setAttribute("uv",new T.BufferAttribute(uv,2));m.map=coating;m.color.setHex(0xffffff);m.metalness=.48;m.needsUpdate=true;
    }
  }
  return ()=>{grain.dispose();coating.dispose();};
}
