import * as T from "three";

export function lightStudio(renderer,scene){
  const room=new T.Scene();
  room.background=new T.Color(.24,.255,.27);
  const cardGeometry=new T.PlaneGeometry();
  // The panels are baked once into the environment. Their reflections follow
  // the curved glass and machined edges as the visitor moves around the camera.
  function softbox(x,y,z,width,height,color,power){
    const material=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)});
    const card=new T.Mesh(cardGeometry,material);
    card.position.set(x,y,z);card.scale.set(width,height,1);card.lookAt(0,0,0);room.add(card);
  }
  softbox(-2.2,3.2,2.6,4.6,2.4,0xfff5e6,4.2);
  softbox(2.8,1.4,-1.8,1.3,4.6,0xd2e6ff,5.2);
  softbox(.8,2.5,3.6,.75,3.3,0xe2f2ff,2.8);
  softbox(0,3,-2.2,3.2,1.1,0xfff8ea,2.4);
  softbox(2.1,1.2,3.5,2.8,1.8,0xe4f4ff,4.2);
  const pmrem=new T.PMREMGenerator(renderer);
  const env=pmrem.fromScene(room,.06);
  scene.environment=env.texture;
  cardGeometry.dispose();room.children.forEach(card=>card.material.dispose());pmrem.dispose();

  const key=new T.DirectionalLight(0xfff1df,2);
  key.position.set(-.18,.30,.18);key.target.position.set(0,.035,0);
  scene.add(key,key.target);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-.21,right:.21,top:.17,bottom:-.17,near:.04,far:.72});
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.00012;key.shadow.bias=-.00016;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const fill=new T.DirectionalLight(0xe5efff,.65);
  fill.position.set(2,1,-2);scene.add(fill);

  const paper=document.createElement("canvas");paper.width=512;paper.height=512;
  const c=paper.getContext("2d");
  const gradient=c.createRadialGradient(205,174,12,260,214,410);
  gradient.addColorStop(0,"#f0f0eb");gradient.addColorStop(.62,"#dce1e2");gradient.addColorStop(1,"#c3cdd1");
  c.fillStyle=gradient;c.fillRect(0,0,512,512);
  const backdrop=new T.CanvasTexture(paper);backdrop.colorSpace=T.SRGBColorSpace;
  scene.background=backdrop;
  const floor=new T.Mesh(new T.PlaneGeometry(.85,.85),new T.ShadowMaterial({opacity:.075,depthWrite:false}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.0012;floor.receiveShadow=true;scene.add(floor);
  return ()=>{env.dispose();backdrop.dispose();key.shadow.dispose();};
}
