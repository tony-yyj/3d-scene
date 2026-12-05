import * as T from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";

export function lightStudio(renderer,scene){
  const room=new T.Scene();
  room.background=new T.Color(.045,.048,.052);
  const cardGeometry=new T.PlaneGeometry();
  // The panels are baked once into the environment. Their reflections follow
  // the curved glass and machined edges as the visitor moves around the camera.
  function softbox(x,y,z,width,height,color,power){
    const material=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)});
    const card=new T.Mesh(cardGeometry,material);
    card.position.set(x,y,z);card.scale.set(width,height,1);card.lookAt(0,0,0);room.add(card);
  }
  softbox(-2.8,2.4,1.8,3.2,3.4,0xfff6ec,2);
  softbox(2.3,1.3,-2.5,.75,3.8,0xe9efff,2.7);
  softbox(.7,3,-1.4,2.8,1.6,0xfffaf0,1.5);
  const pmrem=new T.PMREMGenerator(renderer);
  const env=pmrem.fromScene(room,.06);
  scene.environment=env.texture;
  cardGeometry.dispose();room.children.forEach(card=>card.material.dispose());pmrem.dispose();

  RectAreaLightUniformsLib.init();
  // Nearby panels give even flat metal a changing reflection across the width of the camera.
  function panel(x,y,z,width,height,intensity,color) {
    const light=new T.RectAreaLight(color,intensity,width,height);
    light.position.set(x,y,z);
    light.lookAt(0,.05,0);
    scene.add(light);
  }
  panel(.035,.16,-.105,.20,.135,6,0xfff7ee);
  panel(-.13,.085,.045,.035,.16,7,0xe7eeff);
  panel(.045,.10,.12,.16,.085,4,0xffffff);
  const key=new T.DirectionalLight(0xfff1df,.65);
  key.position.set(-.09,.38,-.09);key.target.position.set(0,.035,0);
  scene.add(key,key.target);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-.21,right:.21,top:.17,bottom:-.17,near:.04,far:.72});
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.00012;key.shadow.bias=-.00016;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const fill=new T.DirectionalLight(0xe5efff,.18);
  fill.position.set(2,1,-2);scene.add(fill);

  const paper=document.createElement("canvas");paper.width=512;paper.height=512;
  const c=paper.getContext("2d");
  const gradient=c.createRadialGradient(90,280,10,140,260,440);
  gradient.addColorStop(0,"#565659");gradient.addColorStop(.62,"#303033");gradient.addColorStop(1,"#171719");
  c.fillStyle=gradient;c.fillRect(0,0,512,512);
  const backdrop=new T.CanvasTexture(paper);backdrop.colorSpace=T.SRGBColorSpace;
  scene.background=backdrop;
  const floor=new T.Mesh(new T.PlaneGeometry(.85,.85),new T.ShadowMaterial({opacity:.14,depthWrite:false}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.0012;floor.receiveShadow=true;scene.add(floor);
  return ()=>{floor.geometry.dispose();floor.material.dispose();env.dispose();backdrop.dispose();key.shadow.dispose();};
}
