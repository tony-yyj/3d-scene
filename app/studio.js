import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { lightStudio } from "./studio-light";
import { dials, initial, exposure, modes, evLabel, shutterLabel, commandSpeeds } from "./settings";

import { startDialGesture } from "./dial-gesture";
import { driveDetents } from "./detents";
import { makeMonitor } from "./monitor";
import { createLiveView } from "./live-view";
import { distanceLabel } from "./focus";
import { createLens } from "./lens";
import { finishSurfaces } from "./surfaces";

const directions = { hero: [-.56,.51,-1], front: [0,0,1], top: [0,1,-.0001], rear: [0,0,-1] };
function controlFor(name) {
  if (/^(shoe_|hot_shoe_)/.test(name)) return "shoeCover";
  if (name.startsWith("focus_")) return "focus";
  if (/^iso_/.test(name)) return "iso";
  if (name==="rear_command") return "rearWheel";
  if (/^speed_/.test(name)) return "speed";
  if (/^ev_/.test(name)) return "ev";
  if (name === "aperture_display" || /^front_command|^aperture_/.test(name)) return "aperture";
  if (/^ocular_|^eyecup_|^finder_feed/.test(name)) return "finder";
  if (/^monitor_|^hinge_/.test(name)) return "screen";
  if(name.startsWith("mode_mark_") || name.startsWith("drive_mark_"))return name.replace(/_(tick|amp)$/,"");
  if(name.startsWith("mode_"))return "mode";
  if(name.startsWith("drive_"))return "drive";
  if(name==="shutter_collar")return "power";
  if (/^shutter_/.test(name)) return "shutter";
  if (/^record_/.test(name)) return "record";
  if(name==="power_ON")return "powerOn";
  if(name==="power_OFF")return "powerOff";
  if (/^power_/.test(name)) return "power";
  if (/^play_symbol|^trash_/.test(name)) return name.startsWith("play") ? "play" : "delete";
  if (name === "legend_ael_lower") return "ael";
  if (/^(key_(rim_)?|legend_)/.test(name)) return name.replace(/^(key_(rim_)?|legend_)/,"");
  if (name.startsWith("housing_")) return name.slice(8);
  if (/^zoom_(loupe|stem)_/.test(name)) return name.split("_").pop();
  if (/^selector_index/.test(name)) return "selector";
  if (/^zoom_plus/.test(name)) return "zin";
  if (/^lens_release/.test(name)) return "lens";
  if (/^function/.test(name)) return "info";
  return null;
}

export function createStudio(host, feedHost, events) {
  const renderer = new T.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label","尼康 Z f 可旋转模型");
  host.append(canvas);
  const scene = new T.Scene();
  scene.background = new T.Color(0xdbe1e4);
  // A long product-photography lens keeps front and rear features close to scale.
  const camera = new T.PerspectiveCamera(8,1,.12,4);
  const lensScale = Math.tan(T.MathUtils.degToRad(15))/Math.tan(T.MathUtils.degToRad(camera.fov/2));
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.enableDamping=true;
  controls.minDistance=.115*lensScale;
  controls.maxDistance=.83*lensScale;
  controls.rotateSpeed=.75;
  const target = new T.Vector3(0,.048,0);
  controls.target.copy(target);
  const freeLighting=lightStudio(renderer,scene);

  const shadowCanvas=document.createElement("canvas");
  shadowCanvas.width=shadowCanvas.height=128;
  const ctx=shadowCanvas.getContext("2d");
  const gradient=ctx.createRadialGradient(64,64,0,64,64,63);
  gradient.addColorStop(0,"rgba(52,62,69,.48)"); gradient.addColorStop(.46,"rgba(52,62,69,.22)"); gradient.addColorStop(1,"rgba(52,62,69,0)");
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const shadowTexture=new T.CanvasTexture(shadowCanvas);
  const shadow=new T.Mesh(new T.PlaneGeometry(.22,.105),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=-.001; scene.add(shadow);

  let dead=false, frame=0, goal=null, model, pointer=null, pressTime=0, recorder, moving=false;
  let surfaces, lens, monitor, previousTick=0;
  const cover=new T.Group();
  const coverSeat=new T.Vector3(.0074,.10190,-.003);
  const coverRest=new T.Vector3(-.101,0,-.034);
  let coverTravel=0;
  let screenDrag=[0,0];
  let draggedDial=null, detent=0, load=0, dialMotion=null, owner=null;
  let state={...initial}, screenMode="正常", lastView="hero", fresh=true;
  const groups={}, angles={}, parts=[], geometry=new Set(), materials=new Set();
  const selectorStops={};
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ray=new T.Raycaster(), mouse=new T.Vector2();
  function distance() {
    return lensScale * Math.max(.261,.184 / (2*Math.tan(T.MathUtils.degToRad(15))*camera.aspect));
  }
  function pose(view, immediate=false) {
    lastView=view;
    const center=target.clone();
    if(state.swing) center.x=.041;
    center.z=view==="top" && state.mounted ? .022 : 0;
    if(!state.mounted) center.x=.039;
    let dist=distance()*(state.mounted?(state.swing?1.47:1.06):1.47);
    if(!state.coverInstalled){
      center.x=state.mounted && !state.swing ? -.016 : .018;
      dist=Math.max(dist,distance()*(state.mounted && !state.swing ? 1.24 : 1.72));
    }
    const position=new T.Vector3(...directions[view]).normalize().multiplyScalar(dist).add(center);
    goal={position,center};
    if(immediate || reduce) {camera.position.copy(position); controls.target.copy(center); goal=null;controls.update();}
    wake();
  }
  function resize(){
    const {width,height}=host.getBoundingClientRect();
    camera.aspect=width/Math.max(height,1);camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    if(fresh)pose(lastView,true);
    wake();
  }
  function pivot(name,position,match){
    const p=new T.Group();
    p.position.set(...position);scene.add(p);
    for(const obj of parts.filter(m=>match(m.name))) p.attach(obj);
    groups[name]=p; angles[name]=0;
  }
  function bearing(group,mesh){
    const center=new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
    return Math.atan2(group.position.z-center.z,center.x-group.position.x);
  }
  // Read the radial scale in the neutral pose, before animating the collar.
  function calibrateSelector(key,first,last,intervals){
    const group=groups[key];
    const start=bearing(group,model.getObjectByName(first));
    const end=bearing(group,model.getObjectByName(last));
    const pointer=bearing(group,group.getObjectByName(key+"_pointer"));
    selectorStops[key]={origin:start-pointer,pitch:(end-start)/intervals};
    group.rotation.y=selectorStops[key].origin;
  }
  const live=createLiveView();
  feedHost.append(live.frame);
  let lastFeed=-Infinity, capturedFocus=null, feedTimer;
  const finderFrame=document.createElement("canvas");finderFrame.width=510;finderFrame.height=340;
  const finderContext=finderFrame.getContext("2d");
  const vignette=finderContext.createRadialGradient(255,170,72,255,170,300);
  vignette.addColorStop(0,"rgba(0,0,0,.04)");
  vignette.addColorStop(.78,"rgba(0,0,0,.24)");
  vignette.addColorStop(1,"rgba(0,0,0,.9)");
  const finderTexture=new T.CanvasTexture(finderFrame);
  finderTexture.colorSpace=T.SRGBColorSpace;
  const finder=new T.Mesh(new T.PlaneGeometry(.016,.01067),
    new T.MeshBasicMaterial({map:finderTexture,color:0x7d7862,toneMapped:false}));
  finder.rotation.y=Math.PI;
  finder.position.set(.0074,.0798,-.02305);
  finder.name="finder_feed";
  // A live rear display sits just above the model's active LCD surface.
  const meter=document.createElement("canvas");
  meter.width=96;meter.height=60;
  const meterContext=meter.getContext("2d");
  function paintMeter(){
    meterContext.fillStyle="#263337";meterContext.fillRect(0,0,96,60);
    meterContext.fillStyle="#c8d9d4";meterContext.font="bold 30px monospace";meterContext.textAlign="center";
    meterContext.fillText("F"+exposure(state).aperture,48,40);
    meterTexture.needsUpdate=true;
  }
  const meterTexture=new T.CanvasTexture(meter);meterTexture.colorSpace=T.SRGBColorSpace;
  const meterFace=new T.Mesh(new T.PlaneGeometry(.0082,.0056),new T.MeshBasicMaterial({map:meterTexture,toneMapped:false}));
  meterFace.position.set(-.0428,.07817,-.008);meterFace.rotation.set(-Math.PI/2,0,Math.PI);
  meterFace.name="aperture_display";
  const lcd=document.createElement("canvas");lcd.width=510;lcd.height=340;
  const screenTexture=new T.CanvasTexture(lcd);screenTexture.colorSpace=T.SRGBColorSpace;
  function drawLCD(){
    const optical=exposure(state);
    const c=lcd.getContext("2d");c.fillStyle="#101a20";c.fillRect(0,0,lcd.width,lcd.height);
    if(state.on && state.mounted){
      c.drawImage(live.frame,0,0,lcd.width,lcd.height);
      c.fillStyle="rgba(10,18,21,.55)";c.fillRect(0,0,512,50);c.fillRect(0,272,lcd.width,68);
      c.fillStyle="#e1eadf";c.font="bold 25px monospace";c.fillText(modes[state.mode]+"  MF  "+distanceLabel(state.focus),20,40);
      c.textAlign="right";c.fillText("ISO "+optical.iso,492,40);c.textAlign="left";
      c.strokeStyle="#8caaa5";c.lineWidth=2;c.strokeRect(226,140,60,48);
      c.font="22px monospace";c.fillText(shutterLabel(optical.seconds)+"   F"+optical.aperture,18,305);
      c.textAlign="right";c.fillText("EV "+evLabel(optical.ev),492,305);c.textAlign="left";
      finderContext.drawImage(live.frame,0,0,510,340);
      finderContext.fillStyle=vignette;
      finderContext.fillRect(0,0,510,340);
      finderTexture.needsUpdate=true;
      if(screenMode==="隐藏"){c.fillStyle="#101a20";c.fillRect(0,0,lcd.width,lcd.height);}
      if(screenMode==="网格"){c.strokeStyle="#55666a";for(const f of [1/3,2/3]){c.beginPath();c.moveTo(lcd.width*f,0);c.lineTo(lcd.width*f,lcd.height);c.moveTo(0,lcd.height*f);c.lineTo(lcd.width,lcd.height*f);c.stroke();}}
    }
    screenTexture.needsUpdate=true;
  }
  function updateFeed(now,force=false){
    finder.visible=state.on && state.mounted;
    if(finder.visible && (force || capturedFocus!==state.focus || now-lastFeed>=100)){
      live.render(state,now);
      capturedFocus=state.focus;lastFeed=now;
      drawLCD();
    }
  }
  function apply(next){
    const changed=(next.swing>0)!==(state.swing>0);
    const mountChanged=next.mounted!==state.mounted;
    const coverChanged=next.coverInstalled!==state.coverInstalled;
    const imageChanged=["focus","iso","speed","ev","aperture","customIso","customEv","commandSpeed","longSeconds","on","drive","mode"].some(k=>next[k]!==state[k]);
    const meterChanged=imageChanged || capturedFocus===null;
    state={...next};renderer.shadowMap.needsUpdate=true;
    if(meterChanged)paintMeter();



    meterFace.visible=state.on && state.mounted;
    updateFeed(performance.now(),mountChanged || imageChanged || capturedFocus===null);drawLCD(); if(changed)pose("rear");else if(mountChanged || coverChanged)pose(lastView);wake();
  }
  function tick(now){
    frame=0;if(dead)return;
    let active=lens?.update(state,now,reduce) ?? false;
    const dt=Math.min(.1,(now-previousTick)/1000);
    previousTick=now;
    const coverGoal=state.coverInstalled ? 0 : 1;
    if(coverTravel!==coverGoal){
      coverTravel=reduce ? coverGoal : coverTravel+T.MathUtils.clamp(coverGoal-coverTravel,-dt/.85,dt/.85);
      const ease=(from,to)=>T.MathUtils.smoothstep(coverTravel,from,to);
      // First withdraw 24 mm straight through the rear rail opening at constant height.
      // Only after both tongues clear the rails can the cap turn and travel to the bench.
      const withdrawnZ=coverSeat.z-.024;
      const across=ease(.42,.78);
      cover.position.x=T.MathUtils.lerp(coverSeat.x,coverRest.x,across);
      cover.position.z=coverSeat.z-.024*ease(0,.42)+(coverRest.z-withdrawnZ)*across;
      cover.position.y=T.MathUtils.lerp(coverSeat.y,coverRest.y,ease(.78,1));
      cover.rotation.y=-.32*across;
      active=true;
    }
    if(monitor?.update(state.swing,state.tilt,dt,reduce))active=true;
    if(goal){
      const current=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const desired=new T.Spherical().setFromVector3(goal.position.clone().sub(goal.center));
      const turn=T.MathUtils.euclideanModulo(desired.theta-current.theta+Math.PI,2*Math.PI)-Math.PI;
      current.theta+=turn*.19;
      current.phi=T.MathUtils.lerp(current.phi,desired.phi,.19);
      current.radius=T.MathUtils.lerp(current.radius,desired.radius,.19);
      controls.target.lerp(goal.center,.19);
      camera.position.setFromSpherical(current).add(controls.target);
      if(camera.position.distanceTo(goal.position)<.0001){
        camera.position.copy(goal.position);controls.target.copy(goal.center);goal=null;
      }else active=true;
    }
    for(const [k,g] of Object.entries(groups)){
      if(k==="button"){g.position.y=.0821-Math.max(0,1-(now-pressTime)/170)*.0013;continue;}
      if(k==="mode" || k==="drive"){
        const {origin,pitch,stops}=selectorStops[k];
        if(driveDetents(g,state[k],k==="mode"?5:3,now,reduce,
          origin,pitch,false,draggedDial===k?load:0,stops))active=true;
        continue;
      }
      if(k==="rearWheel"){
        const third=dials.speed.values[state.speed]==="1/3 STEP";
        const position=third?commandSpeeds.indexOf(state.commandSpeed):state.speed;
        if(driveDetents(g,position,third?commandSpeeds.length:dials.speed.values.length,now,reduce))active=true;
        continue;
      }
      const dial=k;
      if(dial in dials){
        const count=dials[dial].values.length;
        const scale=selectorStops[dial];
        if(driveDetents(g,state[dial],count,now,reduce,scale?.origin??0,scale?.pitch??2*Math.PI/count,true,draggedDial===dial?load:0,scale?.stops))active=true;
        continue;
      }
      if(k==="power"){
        if(driveDetents(g,state.on?0:1,2,now,reduce,selectorStops.power.origin,selectorStops.power.pitch,false,draggedDial===k?load:0))active=true;
        continue;
      }
      let delta=T.MathUtils.euclideanModulo(angles[k]-g.rotation.y+Math.PI,Math.PI*2)-Math.PI;
      if(Math.abs(delta)>.0008){g.rotation.y+=reduce?delta:T.MathUtils.clamp(delta,-dt*12,dt*12);active=true;}
    }
    if(model)updateFeed(now);
    if(active || now-pressTime<180)renderer.shadowMap.needsUpdate=true;
    const changed=controls.update();renderer.render(scene,camera);
    if(active||changed||now-pressTime<180||recorder?.state==="recording")wake();
    else if(model && state.on && state.mounted && !document.hidden){
      clearTimeout(feedTimer);feedTimer=setTimeout(wake,Math.max(1,101-(performance.now()-lastFeed)));
    }
  }
  function wake(){if(!dead&&!frame)frame=requestAnimationFrame(tick);}
  const observer=new ResizeObserver(resize);
  function grab(){goal=null;}
  controls.addEventListener("start",grab);controls.addEventListener("change",wake);
  function hit(e){
    const b=canvas.getBoundingClientRect();
    mouse.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(mouse,camera);
    const found=ray.intersectObjects(parts,false).find(hit=>hit.object.visible);
    return found && controlFor(found.object.name);
  }
  function down(e){
    if(!e.isPrimary || e.button!==0 || owner!==null)return;
    owner=e.pointerId;
    pointer=[e.clientX,e.clientY];moving=false;
    const id=hit(e);
    if(id && (id==="rearWheel" || id in dials || ["focus","screen","mode","drive","power"].includes(id))){
      draggedDial=id;screenDrag=[0,0];detent=0;load=0;controls.enabled=false;canvas.setPointerCapture(owner);
      if(groups[id]){
        const pitch=selectorStops[id]?.pitch??2*Math.PI/(id==="rearWheel"?commandSpeeds.length:dials[id].values.length);
        dialMotion=startDialGesture(groups[id],camera,canvas,e,pitch,selectorStops[id]?.stops,state[id],!!dials[id]?.slots);
      }
    }
  }
  function move(e){
    if(owner!==null && e.pointerId!==owner)return;
    if(pointer && Math.hypot(e.clientX-pointer[0],e.clientY-pointer[1])>4){moving=true;fresh=false;}
    if(draggedDial && pointer){
      const dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];
      if(draggedDial==="screen"){
        if(moving){
          const horizontal=Math.round(-dx*1.2),vertical=Math.round(-dy*1.2);
          events.action("screenDrag",{swing:horizontal-screenDrag[0],tilt:vertical-screenDrag[1]});
          screenDrag=[horizontal,vertical];
        }
      }else if(draggedDial==="focus"){
        const step=Math.trunc((dx-dy)/2);
        if(step!==detent && moving){events.action("focus",step-detent);detent=step;}
      }else{
        const travel=dialMotion(e.clientX,e.clientY,dx,dy);
        const residual=travel-detent;
        const steps=Math.abs(residual)>=.70?Math.sign(residual)*Math.floor(Math.abs(residual)+.30):0;
        if(steps){
          if(draggedDial==="power")events.action(steps>0?"powerOff":"powerOn");
          else events.action(draggedDial,steps);
          detent+=steps;
        }
        load=.38*Math.tanh((travel-detent)*1.7);
        if(draggedDial==="power" || draggedDial==="mode" || draggedDial==="drive"){
          const index=draggedDial==="power"?Number(!state.on):state[draggedDial];
          const last=draggedDial==="mode"?4:draggedDial==="drive"?2:1;
          if((index===0 && load<0)||(index===last && load>0))load=0;
        }
        wake();
      }
    }
    const id=pointer?null:hit(e);
    const labels={shoeCover:state.coverInstalled?"抽出热靴盖":"插入热靴盖",rearWheel:"后指令拨盘 · 拖动调节快门",focus:"对焦环 · 拖动旋转",screen:"左右拖动开合 · 上下拖动翻面",shutter:"快门",record:"录像",power:"拨动电源手柄",mode:"曝光模式拨杆",drive:"照片 / 视频 / 黑白拨杆",play:"回放",delete:"选择要删除的作品",finder:"取景器",selector:"方向环 · 感光度选单",ok:"确认 · 感光度选单",zin:"放大",zout:"缩小",info:"机身操控",disp:"后屏显示",menu:"菜单",ael:"曝光设定",lens:"镜头释放"};
    canvas.title=id ? (dials[id]?.title+" · 拖动调节") : "";
    if(id && !dials[id])canvas.title=labels[id]||"点按控件";
    canvas.style.cursor=pointer?"grabbing":id?"pointer":"grab";}
  function cancel(e){
    if(e.pointerId!==owner)return;
    pointer=null;draggedDial=null;dialMotion=null;load=0;owner=null;
    controls.enabled=true;canvas.style.cursor="grab";wake();
  }
  function up(e){
    if(e.pointerId!==owner)return;
    if(pointer&&!moving&&e.button===0){const id=hit(e);if(id)events.action(id);}
    cancel(e);
  }
  function zoom(factor){fresh=false;goal=null;const v=camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).add(v.setLength(T.MathUtils.clamp(v.length()*factor,controls.minDistance,controls.maxDistance)));wake();}
  function clearModel(root){root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;geometry.add(o.geometry);for(const m of [].concat(o.material))materials.add(m);}});}
  function release(){for(const g of geometry)g.dispose();for(const m of materials)m.dispose();}
  const loader=new GLTFLoader();
  const loadAsset=async path=>{
    const {scene:root}=await loader.loadAsync(path);
    clearModel(root);
    if(dead)release();
    return root;
  };
  let grain;
  const grainReady = new T.TextureLoader().loadAsync("/scenes/leather-height.webp").then(texture=>{
    grain=texture;
    if(dead) texture.dispose();
    return texture;
  });
  Promise.all([loadAsset("/scenes/nikon-zf.glb?v=flush-cover10"),loadAsset("/scenes/nikkor-40mm-se.glb"),grainReady]).then(([root,optic,leather])=>{
    if(dead)return;
    model=root;scene.add(model);root.updateMatrixWorld(true);
    root.traverse(o=>{if(o.isMesh)parts.push(o);});
    cover.position.copy(coverSeat);
    scene.add(cover);
    cover.attach(root.getObjectByName("shoe_cover"));
    surfaces=finishSurfaces(parts,leather);
    surfaces.setFinish("silver");
    const oldMeter=root.getObjectByName("readout_digits");
    if(oldMeter)oldMeter.visible=false;
    scene.add(finder,meterFace);parts.push(finder,meterFace);
    monitor=makeMonitor(root,screenTexture);
    for(const [k,x,z] of [["iso",.042,-.003],["speed",-.022,-.003],["ev",-.057,-.007]]){
      pivot(k,[x,.082,z],n=>n.startsWith(k+"_")&&!/foot|lever|split/.test(n));
      const {slots,divisions,direction}=dials[k];
      const group=groups[k],pitch=-direction*2*Math.PI/divisions;
      const neutral=initial[k];
      const origin=bearing(group,root.getObjectByName("dial_index_"+k))
        -bearing(group,group.getObjectByName(k+"_value_"+neutral))-pitch*slots[neutral];
      const stops=[...slots,divisions].map(slot=>origin+pitch*slot);
      selectorStops[k]={origin,pitch,stops};
      group.rotation.y=stops[state[k]];
    }
    pivot("aperture",[-.051,.064,.0132],n=>n==="front_command");
    pivot("rearWheel",[-.058,.065,-.0143],n=>n==="rear_command");
    pivot("power",[-.043,.0812,.008],n=>/^power_(ring|handle|pointer|ridge)/.test(n));
    pivot("mode",[.042,.0784,-.003],n=>/^mode_(ring|handle|pointer)(_|$)/.test(n));
    pivot("drive",[-.022,.0784,-.003],n=>/^drive_(ring|handle|mark)(_|$)/.test(n));
    calibrateSelector("mode","mode_mark_0_tick","mode_mark_4_tick",4);
    calibrateSelector("power","power_ON","power_OFF",1);
    const collar=groups.drive;
    const index=bearing(collar,model.getObjectByName("drive_pointer"));
    const stops=[0,1,2].map(i=>index-bearing(collar,collar.getObjectByName("drive_mark_"+i)));
    selectorStops.drive={stops,origin:stops[0],pitch:stops[1]-stops[0]};
    collar.rotation.y=stops[state.drive];
    pivot("button",[-.043,.0821,.008],n=>n==="shutter_button"||n==="shutter_thread");
    lens=createLens(optic,scene,parts,shadow);
    lens.update(state,performance.now(),true);
    apply(state);renderer.render(scene,camera);events.ready();
  }).catch(()=>{if(!dead)events.fail();});
  canvas.addEventListener("pointerdown",down,true);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",cancel);canvas.addEventListener("lostpointercapture",cancel);
  document.addEventListener("visibilitychange",wake);
  resize();observer.observe(host);
  return {apply,pose,zoom,setFinish(key){surfaces?.setFinish(key);wake();},displayMode(mode){screenMode=mode;drawLCD();wake();},
    capture(settings){
      if(settings)apply(settings);
      if(!state.on || !state.mounted)return null;
      pressTime=performance.now();
      if(capturedFocus!==state.focus)updateFeed(pressTime,true);
      wake();return live.frame.toDataURL("image/jpeg",.94);
    },
    record(optical=false){
      if(recorder?.state==="recording"){recorder.stop();return false;}
      const source=optical?live.frame:canvas;
      if(!source.captureStream || !window.MediaRecorder)throw Error();
      const stream=source.captureStream(24);
      try{recorder=new MediaRecorder(stream);}catch(error){stream.getTracks().forEach(t=>t.stop());throw error;}
      const chunks=[],mimeType=recorder.mimeType;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(!dead)events.video(new Blob(chunks,{type:mimeType}));};
      recorder.start();wake();return true;
    },
    dispose(){dead=true;clearTimeout(feedTimer);document.removeEventListener("visibilitychange",wake);observer.disconnect();cancelAnimationFrame(frame);controls.dispose();
      if(recorder?.state==="recording")recorder.stop();
      canvas.removeEventListener("pointerdown",down,true);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",cancel);canvas.removeEventListener("lostpointercapture",cancel);
      scene.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);materials.add(o.material);}});release();
      live.frame.remove();live.dispose();meterTexture.dispose();finderTexture.dispose();lens?.dispose();surfaces?.dispose();grain?.dispose();shadowTexture.dispose();screenTexture.dispose();freeLighting();renderer.dispose();canvas.remove();}
  };
}
