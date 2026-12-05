import * as T from "three";
import { printDialFace } from "./dial-face";

const finishes = {
  silver: { shell: 0xc4c4c3, trim: 0xe2e3e4, leather: 0x242425, roughness: .34 },
  brass: { shell: 0xa5804f, trim: 0xd1ae76, leather: 0x62391f, roughness: .39 },
};

// Planar mapping in metres keeps the texture scale consistent across separate castings.
function surfaceUV(geometry, period, horizontal=false) {
  const {position, normal} = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i=0; i<position.count; i++) {
    const nx=Math.abs(normal.getX(i)), ny=Math.abs(normal.getY(i)), nz=Math.abs(normal.getZ(i));
    const top=horizontal || (ny>nx && ny>nz);
    uv[i*2]=(top || nz>=nx ? position.getX(i) : position.getZ(i))/period;
    uv[i*2+1]=(top ? position.getZ(i) : position.getY(i))/period;
  }
  geometry.setAttribute("uv",new T.BufferAttribute(uv,2));
}

// Recover a tangent-space relief signal. The photographed sample has no role in base colour.
function leatherNormal(image) {
  const canvas=document.createElement("canvas");
  canvas.width=image.width;
  canvas.height=image.height;
  const ctx=canvas.getContext("2d");
  ctx.drawImage(image,0,0);
  const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
  const {width,height}=canvas;
  const buffer=new Uint8Array(data.length);
  const sample=(x,y)=>data[4*(((y+height)%height)*width+(x+width)%width)]/255;
  const normal=new T.Vector3();
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    normal.set(sample(x-1,y)-sample(x+1,y),sample(x,y+1)-sample(x,y-1),1).normalize();
    const i=4*((height-y-1)*width+x);
    buffer.set([127.5+127.5*normal.x,127.5+127.5*normal.y,127.5+127.5*normal.z,255],i);
  }
  const texture=new T.DataTexture(buffer,width,height);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.anisotropy=8;
  texture.needsUpdate=true;
  return texture;
}

export function finishSurfaces(meshes, grain){
  const dialFaces=[];
  const relief=leatherNormal(grain.image);
  const coatingCanvas=document.createElement("canvas");
  coatingCanvas.width=256;coatingCanvas.height=160;
  const c=coatingCanvas.getContext("2d"), gradient=c.createLinearGradient(0,0,210,240);
  for(const [p,color] of [[0,"#364b85"],[.25,"#174b6a"],[.5,"#126858"],[.78,"#363966"],[1,"#192b59"]])gradient.addColorStop(p,color);
  c.fillStyle=gradient;c.fillRect(0,0,256,160);
  const coating=new T.CanvasTexture(coatingCanvas);coating.colorSpace=T.SRGBColorSpace;
  const hide = meshes.find(mesh => mesh.material.name === "hide")?.material;
  const dialInk = new T.MeshStandardMaterial({ color: 0x292724, roughness: .68 });
  const graphite = new T.MeshStandardMaterial({color:0x27282a, metalness:.26, roughness:.38});
  const gripMaterial = hide.clone();
  gripMaterial.name = "panel_leather";
  for(const mesh of meshes){
    if (/^(iso|speed|ev)_crown$/.test(mesh.name)) dialFaces.push(printDialFace(mesh,mesh.name.split("_")[0]));
    if (/^(iso_value_|speed_value_|ev_value_|speed_step_|ev_plus_)/.test(mesh.name)) mesh.visible=false;
    if (/^(rear_casting|rear_command|front_command|key_(ok|menu|disp|info|selector|zin|zout))$/.test(mesh.name)) {
      mesh.material = graphite;
    }
    if (mesh.name.startsWith("crown_inlay")) mesh.material = gripMaterial;
    if (mesh.name === "monitor_frame") mesh.material = hide;
    if (/^(play_symbol|trash_|legend_ael)/.test(mesh.name)) mesh.material = dialInk;
    if (mesh.material.name === "ink" && /^(iso_|ev_|speed_|dial_index_|badge_|model_)/.test(mesh.name)) {
      mesh.material = dialInk;
    }
    const m=mesh.material;
    if(m.name==="hide" || m===gripMaterial){
      surfaceUV(mesh.geometry,.022,m===gripMaterial);
      m.normalMap=relief;
      m.normalScale.set(.56,.56);
      m.metalness=0;
      m.roughness=.51;
      m.needsUpdate=true;
    }
    if(mesh.name==="sensor_glass"){
      const g=mesh.geometry,p=g.attributes.position,uv=new Float32Array(p.count*2);
      g.computeBoundingBox();const {min,max}=g.boundingBox;
      for(let i=0;i<p.count;i++){uv[2*i]=(p.getX(i)-min.x)/(max.x-min.x);uv[2*i+1]=(p.getY(i)-min.y)/(max.y-min.y);}
      g.setAttribute("uv",new T.BufferAttribute(uv,2));m.map=coating;m.color.setHex(0xffffff);m.metalness=.48;m.needsUpdate=true;
    }
  }
  gripMaterial.color.setHex(0x222223);
  const materials = new Set(meshes.map(mesh => mesh.material));
  return {
    setFinish(key) {
      const finish = finishes[key];
      for (const m of materials) {
        if (/^(enamel|switch_casting|dial_lacquer)/.test(m.name)) {
          m.color.setHex(finish.shell);
          m.metalness = .93;
          m.roughness = m.name === "dial_lacquer" ? .25 : finish.roughness;
        } else if (m.name === "chrome") {
          m.color.setHex(finish.trim);
          m.metalness = .97;
          m.roughness = .18;
        } else if (m.name === "hide") {
          m.color.setHex(finish.leather);
        }
      }
    },
    dispose() { dialFaces.forEach(texture=>texture.dispose()); relief.dispose(); coating.dispose(); dialInk.dispose(); graphite.dispose(); gripMaterial.dispose(); }
  };
}
