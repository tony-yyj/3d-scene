import * as T from "three";

// A tabletop still life in metres, seen along -Z. Printed detail and the moving
// second hand give each focal plane something recognizable to resolve.
export function makeSubject(){
  const scene=new T.Scene();
  scene.background=new T.Color(0x96aba1);
  const paper=(w,h,draw)=>{
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    draw(canvas.getContext("2d"));
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map:t,roughness:.8});
  };
  let layer=0;
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.62});
  function mesh(geometry,material,x,y,z,parent=scene){
    const obj=new T.Mesh(geometry,material);obj.layers.set(layer);obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
  const cylinder=(r,h,m,x,y,z)=>mesh(new T.CylinderGeometry(r,r,h,64),m,x,y,z);
  const plane=(w,h,m,x,y,z)=>mesh(new T.PlaneGeometry(w,h),m,x,y,z);
  const wood=mat(0x956e49), black=mat(0x232a2a), ivory=mat(0xf5e5c3), brass=mat(0xbb905c);
  const timber=paper(1024,512,c=>{
    c.fillStyle="#997553";c.fillRect(0,0,1024,512);
    for(let i=0;i<520;i++){
      const y=i*.99, wave=Math.sin(i*.32);
      c.strokeStyle=i%7===0?"rgba(66,39,19,.17)":"rgba(224,189,128,.13)";
      c.beginPath();c.moveTo(0,y);
      for(let x=16;x<=1024;x+=16)c.lineTo(x,y+wave*1.6+Math.sin(x/92+i*.018)*2.3);
      c.stroke();
    }
  });
  timber.map.wrapS=timber.map.wrapT=T.RepeatWrapping;timber.map.repeat.set(5,5);
  box(4,.06,3,[wood,wood,timber,wood,wood,wood],0,-.16,-1.3);
  function contact(x,z,w,d){
    const shade=paper(96,96,c=>{
      const grad=c.createRadialGradient(48,48,1,48,48,47);
      grad.addColorStop(0,"rgba(52,32,16,.5)");grad.addColorStop(1,"rgba(52,32,16,0)");
      c.fillStyle=grad;c.fillRect(0,0,96,96);
    });
    shade.transparent=true;shade.depthWrite=false;
    const spot=plane(w,d,shade,x,-.1298,z);spot.rotation.x=-Math.PI/2;
  }
  contact(.12,-.88,.36,.16);contact(-.06,-.46,.30,.19);
  const pine=mat(0x315648);
  box(4,2,.06,pine,0,.60,-2.35);
  const window=mat(0xdce5d2);
  window.emissive.setHex(0x99b3a5);window.emissiveIntensity=.46;
  box(1.10,1.05,.035,window,-.7,.46,-2.28);
  for(let i=0;i<5;i++)box(.024,1.05,.05,brass,-1.24+i*.27,.46,-2.25);
  for(let i=0;i<5;i++)box(1.10,.02,.05,brass,-.7,-.04+i*.25,-2.25);
  const print=paper(512,640,c=>{
    c.fillStyle="#e6ddbf";c.fillRect(0,0,512,640);c.fillStyle="#303d35";c.font="bold 45px Georgia";c.fillText("BOTANICA",32,70);
    c.strokeStyle="#526e52";c.lineWidth=4;c.beginPath();c.moveTo(154,552);c.quadraticCurveTo(265,350,321,132);c.stroke();
    for(let i=0;i<14;i++){const x=175+i*10,y=510-i*25;c.fillStyle=i%2?"#9b9d62":"#637954";c.beginPath();c.ellipse(x+(i%2?22:-20),y,47,12,i%2?-.7:.6,0,Math.PI*2);c.fill();}
    c.font="18px monospace";c.fillStyle="#464d41";c.fillText("HERBARIUM   /   FIG. 07",32,603);
  });
  box(.65,.81,.045,brass,.59,.32,-1.99);
  plane(.62,.78,print,.59,.32,-1.963);
  const bulb=new T.MeshStandardMaterial({color:0xffcc81,emissive:0xffb15d,emissiveIntensity:1.5});
  for(let i=0;i<11;i++)mesh(new T.SphereGeometry(.014,12,8),bulb,-.93+.18*i,.31+.16*Math.pow((i-5)/5,2),-1.8);
  // Middle distance, an enamel clock with a printed dial.
  layer=1;
  const clock=new T.Group();scene.add(clock);clock.position.set(.116,.018,-.89);
  const dial=paper(640,640,c=>{
    c.fillStyle="#efe7d0";c.fillRect(0,0,640,640);c.translate(320,320);
    for(let i=0;i<60;i++){
      c.save();c.rotate(i*Math.PI/30);c.fillStyle="#303831";c.fillRect(i%5?-1:-3,-293,i%5?2:6,i%5?11:24);c.restore();
    }
    c.fillStyle="#273629";c.textAlign="center";c.textBaseline="middle";c.font="bold 48px Georgia";
    for(let i=1;i<=12;i++){const a=i*Math.PI/6;c.fillText(String(i),236*Math.sin(a),-236*Math.cos(a));}
    c.font="19px Georgia";c.fillText("MÉCANIQUE",0,-100);c.font="12px monospace";c.fillText("SECONDES",0,111);
  });
  const housing=mesh(new T.CylinderGeometry(.139,.14,.064,96),mat(0x376357),0,0,0,clock);
  housing.rotation.x=Math.PI/2;
  mesh(new T.TorusGeometry(.129,.006,12,96),brass,0,0,.035,clock);
  mesh(new T.CircleGeometry(.128,96),dial,0,0,.036,clock);
  function hand(length,width,color,angle,z){
    const pivot=new T.Group();clock.add(pivot);pivot.position.z=z;
    mesh(new T.BoxGeometry(width,length,.001),color,0,length*.38,0,pivot);pivot.rotation.z=angle;return pivot;
  }
  hand(.077,.009,black,.95,.038);hand(.113,.005,black,-1.16,.040);
  const second=hand(.132,.0024,mat(0xc54521),0,.043);
  // Sample the hand's swept arc during a long exposure.
  const ghostMaterial=new T.MeshStandardMaterial({color:0xc54521,transparent:true,depthWrite:false});
  const ghosts=Array.from({length:12},()=>hand(.132,.0024,ghostMaterial,0,.0431));
  mesh(new T.SphereGeometry(.006,12,8),brass,0,0,.045,clock);
  for(const dx of [-.079,.079])cylinder(.014,.047,brass,.116+dx,-.111,-.89);
  // Foreground, yellow film carton with type on its front and side.
  layer=2;
  const carton=paper(600,640,c=>{
    c.fillStyle="#e9ad38";c.fillRect(0,0,600,640);c.fillStyle="#802e24";c.fillRect(0,115,600,34);
    c.fillStyle="#272d26";c.font="bold 50px Georgia";c.fillText("CHROMA",36,91);
    c.font="bold 170px Georgia";c.fillText("400",25,338);c.font="bold 34px monospace";c.fillText("COLOR NEGATIVE",34,411);
    c.fillStyle="#f5dfa5";c.fillRect(0,489,600,151);c.fillStyle="#27372f";c.font="28px monospace";c.fillText("135  /  36 EXP.",34,555);
    for(let i=0;i<43;i++)c.fillRect(36+i*9,590,(i%3)+2,29);
  });
  const sides=mat(0xd59330);
  const film=mesh(new T.BoxGeometry(.088,.096,.048),[sides,sides,sides,sides,carton,sides],-.066,-.048,-.43);
  film.rotation.y=.20;film.rotation.z=-.035;
  const book=box(.246,.027,.147,mat(0x4e6160),-.065,-.112,-.46);book.rotation.y=-.12;
  const pages=box(.237,.006,.14,ivory,-.065,-.099,-.46);pages.rotation.y=-.12;
  const fill=new T.HemisphereLight(0xfff2d6,0x81735c,1.1);fill.layers.enableAll();scene.add(fill);
  for(const [color,power,x,y,z] of [[0xffedd6,2.1,-2,3,2],[0xbad7d3,1.4,2,1,-1]]){
    const light=new T.DirectionalLight(color,power);light.layers.enableAll();light.position.set(x,y,z);scene.add(light);
  }
  return {scene,animate(time,seconds){
    second.rotation.z=-time*Math.PI/30000;
    second.visible=seconds<.15;
    ghostMaterial.opacity=Math.min(.55,Math.max(.11,.24/Math.sqrt(seconds)));
    ghosts.forEach((sample,i)=>{
      sample.visible=!second.visible;
      sample.rotation.z=second.rotation.z+(i+.5)/ghosts.length*seconds*Math.PI/30;
    });
  }};
}
