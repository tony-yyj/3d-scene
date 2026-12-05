// Each slot is an angular division of the engraved face. Blank divisions around C
// leave room for its legend; they are not selectable detents.
const isoValues=[100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800,16000,20000,25600,32000,40000,51200,64000,"C"].map(String);
const shutterDenominators=[2,4,8,15,30,60,125,250,500,1000,2000,4000,8000];
const speedValues=["4″","2″","1″",...shutterDenominators.map(n=>"1/"+n),"1/3 STEP","X","T","B"];
const evThirds=[0,1,2,3,4,5,6,7,8,9,null,-9,-8,-7,-6,-5,-4,-3,-2,-1];
export function evLabel(ev){
  return (ev>0?"+":"")+Number(ev.toFixed(1));
}
export const dials={
  iso:{label:"ISO",title:"感光度",values:isoValues,slots:isoValues.map((_,i)=>i===29?30:i),divisions:32,direction:1},
  speed:{label:"TIME",title:"快门速度",values:speedValues,slots:speedValues.map((_,i)=>i),divisions:20,direction:1},
  aperture:{label:"F",title:"光圈",values:["2","2.8","4","5.6","8","11","16"]},
  ev:{label:"EV",title:"曝光补偿",values:evThirds.map(n=>n===null?"C":evLabel(n/3)),slots:evThirds.map(n=>n===null?12:(n+24)%24),divisions:24,direction:-1},
};
export const commandSpeeds=[30,25,20,15,13,10,8,6,5,4,3.2,2.5,2,1.6,1.3,1,.8,.6,.5,.4,1/3,1/4,1/5,1/6,1/8,1/10,1/13,1/15,1/20,1/25,1/30,1/40,1/50,1/60,1/80,1/100,1/125,1/160,1/200,1/250,1/320,1/400,1/500,1/640,1/800,1/1000,1/1250,1/1600,1/2000,1/2500,1/3200,1/4000,1/5000,1/6400,1/8000];
export function shutterLabel(seconds){
  return seconds<=.5 && seconds!==.4?"1/"+Math.round(1/seconds):Number(seconds.toFixed(1))+"″";
}
export const modes=["M","A","S","P","AUTO"];
export const drives=["黑白","照片","视频"];
export const initial = { mode:0, drive:1, iso: 0, speed: speedValues.indexOf("1/125"), ev: 0, swing: 0, tilt: 0, aperture: 0, customIso: 100, customEv: 0, commandSpeed:1/125, longSeconds: 2, on: true, mounted: true, coverInstalled: true, focus: 112 };
export const views = { front: "正面", top: "机顶", rear: "背面" };

export function exposure(state){
  const isoSetting=dials.iso.values[state.iso],speed=dials.speed.values[state.speed],evSetting=dials.ev.values[state.ev];
  const iso=isoSetting==="C"?state.customIso:Number(isoSetting);
  const ev=evSetting==="C"?(state.drive===2?Math.max(-3,Math.min(3,state.customEv)):state.customEv):evThirds[state.ev]/3;
  let seconds=parseFloat(speed)||1;
  if(speed==="1/3 STEP")seconds=state.commandSpeed;
  else if(speed.startsWith("1/"))seconds=1/Number(speed.slice(2));
  if(speed==="X")seconds=1/200;
  if(speed==="T"||speed==="B")seconds=state.longSeconds;
  let aperture=Number(dials.aperture.values[state.aperture]);
  // Meter against the same studio light used by the manual exposure baseline.
  const baseline=2**ev/(125*(iso/100));
  const mode=modes[state.mode];
  if(mode==="P" || mode==="AUTO")aperture=mode==="AUTO"?4:2.8;
  if(mode==="S")aperture=Math.min(16,Math.max(2,2*Math.sqrt(seconds/baseline)));
  else if(mode!=="M")seconds=Math.max(1/8000,Math.min(30,baseline*(aperture/2)**2));
  aperture=Math.round(aperture*10)/10;
  return {iso,ev,seconds,aperture,gain:(iso/100)*(seconds*125)*(2/aperture)**2};
}

export const monitorLimits=Object.freeze({min:-90,max:180});
export const limitTilt=angle=>Math.min(monitorLimits.max,Math.max(monitorLimits.min,angle));

// Panel half-height and offset from the vertical hinge to the near screen edge (mm).
// Keep the panel clear of the body while either joint is moving.
export function monitorClearance(tilt){
  if(tilt===0 || tilt===180)return 0;
  return Math.atan2(29*Math.abs(Math.sin(tilt*Math.PI/180)),6)*180/Math.PI;
}
export function monitorPose(swing,tilt){
  swing=Math.max(0,Math.min(180,swing));
  tilt=limitTilt(tilt);
  if(swing<monitorClearance(tilt)){
    const free=Math.asin(Math.min(1,Math.tan(swing*Math.PI/180)*6/29))*180/Math.PI;
    tilt=tilt>90?180-free:Math.sign(tilt)*free;
  }
  return {swing,tilt};
}
