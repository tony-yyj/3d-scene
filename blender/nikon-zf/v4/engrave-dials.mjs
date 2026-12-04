// Regenerate the three engraved faces in the Forma source from the web simulator's stops.
import {readFileSync,writeFileSync} from "node:fs";
import {dials,initial} from "../../../app/settings.js";

const file=new URL("./nikon-zf.forma",import.meta.url);
const source=readFileSync(file,"utf8").split("# Calibrated top dial engravings")[0].trimEnd();
const lines=[source,"","# Calibrated top dial engravings"];
const ink='mat("ink",color=(.88,.85,.78),metallic=.15,roughness=.37)';
const red='mat("seconds_red",color=(.82,.12,.06),metallic=.1,roughness=.44)';
const blue='mat("step_blue",color=(.04,.51,.68),metallic=.1,roughness=.44)';
for(const [key,x,y,z,index] of [["iso",42,3,89.26,180],["speed",-22,3,89.26,0],["ev",-57,7,84.36,0]]){
  const {slots,values,divisions,direction}=dials[key];
  for(const [i,value] of values.entries()){
    const angle=index+(slots[i]-slots[initial[key]])*360/divisions*direction;
    const outward=key==="iso",side=outward?1:-1;
    let radius=key==="ev"?6.85:9.0;
    let mark=value.replace("1/","").replace("″","");
    if(key==="iso" && mark.length===5)radius-=.75;
    if(key==="speed" && mark.length>=4)radius-=value==="1/3 STEP"?.85:.45;
    const dot=(key==="iso"&&i%3!==0&&value!=="C")||(key==="ev"&&value!=="C"&&!Number.isInteger(Number(value)));
    const mat=key==="speed"&&value.includes("″")?red:value==="1/3 STEP"?blue:ink;
    function engrave(name,shape,along=0,across=0){
      lines.push(name+" = "+shape+" | rot(0,0,"+(outward?0:180)+") | move("+(radius+side*along)+","+(side*across)+",0) | rot(0,0,"+angle.toFixed(5)+") | move("+[x,y,z]+") | "+mat);
    }
    if(dot){
      radius=key==="ev"?7.65:10.7;
      engrave(key+"_value_"+i,"cyl(.19,.12,segs=24)");
      continue;
    }
    if(value==="1/3 STEP"){
      engrave("speed_value_"+i,'text3d("3STEP",height=1.15,depth=.12)',.62);
      engrave("speed_step_one",'text3d("1",height=1.15,depth=.12)',-2.56);
      engrave("speed_step_slash","box(.16,1.32,.12) | rot(0,0,-24)",-1.97);
    }else if(key==="ev"&&mark.startsWith("+")){
      engrave("ev_value_"+i,'text3d("'+mark.slice(1)+'",height=1.45,depth=.12)',.60);
      engrave("ev_plus_h_"+i,"box(.92,.19,.13)",-.67);
      engrave("ev_plus_v_"+i,"box(.19,.92,.13)",-.67);
    }else{
      engrave(key+"_value_"+i,'text3d("'+mark+'",height='+(key==="iso"?1.32:1.45)+',depth=.12)');
    }
  }
}
// ISO and shutter indexes are painted on the sloping finder housing.
lines.push('index_ev_plinth = box(1.60,1.28,.66) | bevel(vertical,.22,3) | move(-47.05,7,78.02) | mat("rubber",color=(.018,.019,.021),metallic=.04,roughness=.64)');
for(const [key,x,y,z,tilt,length] of [["iso",28.65,3,86.75,55.57,2.3],["speed",-9.25,3,93.01,-50,2.3],["ev",-47.05,7,78.44,0,1.12]]){
  lines.push("dial_index_"+key+" = box("+length+",.7,.18) | rot(0,"+tilt+",0) | move("+[x,y,z]+") | "+ink);
}
writeFileSync(file,lines.join("\n")+"\n");
