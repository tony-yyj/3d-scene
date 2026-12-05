"use client";

import { useEffect, useRef, useState } from "react";
import { distanceLabel } from "./focus";
import { dials, initial, views, exposure, evLabel, shutterLabel, commandSpeeds, modes, drives, monitorLimits, monitorPose } from "./settings";
import s from "./bench.module.css";

export default function CameraBench(){
  const host=useRef(null), feedHost=useRef(null), page=useRef(null), api=useRef(null), handler=useRef(null);
  const [settings,setSettings]=useState(initial),[view,setView]=useState("hero"),[status,setStatus]=useState("loading");
  const [finish,setFinish]=useState("silver");
  const [panel,setPanel]=useState(null),[shots,setShots]=useState([]),[selected,setSelected]=useState(0);
  const [message,setMessage]=useState(""),[full,setFull]=useState(false),[recording,setRecording]=useState(false);
  const [display,setDisplay]=useState("正常"),[attempt,setAttempt]=useState(0),[flash,setFlash]=useState(0);
  const urls=useRef(new Set()), serial=useRef(0), timer=useRef();
  function toast(text){setMessage(text);clearTimeout(timer.current);timer.current=setTimeout(()=>setMessage(""),2300);}
  function go(key){setView(key);setPanel(null);if(key!=="finder")api.current?.pose(key);}
  function changeDial(key,index){
    setSettings(prev=>({...prev,[key]:index}));toast(dials[key].title+" "+dials[key].values[index]);
  }
  function addShot(src,type,ext="jpg"){
    const item={src,type,ext,id:++serial.current,parameters:type==="photo"?exposure(settings):null};
    setShots(prev=>[item,...prev]);setSelected(0);
  }
  function fullscreen(){
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>toast("请使用浏览器的全屏选项"));
    else if(page.current.requestFullscreen)page.current.requestFullscreen().catch(()=>toast("请使用浏览器的全屏选项"));
    else toast("页面已铺满窗口，可从浏览器菜单隐藏工具栏");
  }
  function action(id,steps=1){
    if(status!=="ready")return;
    if(id==="finder"){go("finder");return;}
    if(id==="shoeCover"){
      if(view==="finder")go("hero");
      setSettings(prev=>({...prev,coverInstalled:!prev.coverInstalled}));
      return;
    }
    if(id==="lens"){
      setSettings(prev=>({...prev,mounted:!prev.mounted}));return;
    }
    if(id==="focus"){
      setSettings(prev=>({...prev,focus:Math.max(0,Math.min(359,prev.focus+steps))}));return;
    }
    const mark=/^(mode|drive)_mark_(\d+)$/.exec(id);
    if(mark || id==="mode" || id==="drive"){
      const key=mark?mark[1]:id, options=key==="mode"?modes:drives;
      setSettings(prev=>{
        const index=mark?Number(mark[2]):Math.max(0,Math.min(options.length-1,prev[key]+steps));
        return {...prev,[key]:index};
      });
      return;
    }
    if(id==="rearWheel"){
      if(dials.speed.values[settings.speed]==="1/3 STEP"){
        setSettings(p=>({...p,commandSpeed:commandSpeeds[Math.max(0,Math.min(commandSpeeds.length-1,commandSpeeds.indexOf(p.commandSpeed)+steps))]}));
        return;
      }
      id="speed";
    }
    if(id in dials){const count=dials[id].values.length;
      setSettings(prev=>({...prev,[id]:((prev[id]+steps)%count+count)%count}));
      return;}
    if(["power","powerOn","powerOff"].includes(id)){
      const on=id==="power"?!settings.on:id==="powerOn";
      if(on===settings.on)return;
      if(recording){api.current.record();setRecording(false);}
      setSettings(p=>({...p,on}));toast(on?"机身已开机":"机身已关机");return;
    }
    if(id==="screen" || id==="stow"){
      setSettings(p=>p.swing>0
        ? {...p,swing:0,tilt:id==="stow"?0:180}
        : {...p,swing:180});
      setView("rear");setPanel(null);return;
    }
    if(id==="screenDrag"){
      setSettings(p=>({...p,...monitorPose(p.swing+steps.swing,p.tilt+steps.tilt)}));return;
    }
    if(id==="zin"||id==="zout"){api.current.zoom(id==="zin"?.8:1.25);return;}
    if(!settings.on){toast("请先打开机身电源");return;}
    switch(id){
      case "shutter":{
        if(settings.drive===2){action("record");break;}
        const photo=api.current.capture(settings);
        if(!photo){toast("请先装上镜头");break;}
        addShot(photo,"photo");setFlash(f=>f+1);toast("取景照片已存入相册");break;
      }
      case "record":
        try{const on=api.current.record(settings.drive===2);setRecording(on);toast(on?"正在录制模型画面":"录像已结束");}catch{toast("此浏览器无法录制模型画面");}break;
      case "play":setPanel(p=>p==="album"?null:"album");break;
      case "delete":setPanel("album");toast("在相册中选择要删除的作品");break;
      case "disp":{const modes=["正常","网格","隐藏"];const m=modes[(modes.indexOf(display)+1)%3];setDisplay(m);api.current.displayMode(m);toast("后屏显示 · "+m);break;}
      case "selector":case "ok":setPanel(p=>p==="iso"?null:"iso");break;
      case "info":case "menu":setPanel(p=>p==="menu"?null:"menu");break;
      case "ael":toast("当前设定 · ISO "+dials.iso.values[settings.iso]+"  "+dials.speed.values[settings.speed]+" 秒");break;
    }
  }
  handler.current=action;
  useEffect(()=>{
    let disposed=false, instance;
    import("./studio").then(({createStudio})=>{
      if(disposed)return;
      instance=createStudio(host.current,feedHost.current,{
        action:(id,steps)=>handler.current(id,steps),ready:()=>setStatus("ready"),fail:()=>setStatus("error"),
        video:blob=>{const url=URL.createObjectURL(blob);urls.current.add(url);addShot(url,"video",blob.type.includes("mp4")?"mp4":"webm");toast("录像已存入相册");}
      });
      api.current=instance;
    }).catch(()=>{if(!disposed)setStatus("error");});
    return()=>{disposed=true;instance?.dispose();api.current=null;};
  },[attempt]);
  useEffect(()=>{api.current?.setFinish(finish);},[finish,status]);
  useEffect(()=>{api.current?.apply(settings);},[settings,status]);
  useEffect(()=>{
    const update=()=>setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",update);
    const resources=urls.current;
    return()=>{document.removeEventListener("fullscreenchange",update);clearTimeout(timer.current);for(const url of resources)URL.revokeObjectURL(url);};
  },[]);
  useEffect(()=>{
    function key(e){
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key==="Escape"){setPanel(null);return;}
      if(panel || status!=="ready")return;
      if(e.code==="Space" && e.target.matches?.('input[type="range"]')){
        e.preventDefault();if(!e.repeat)action("shutter");return;
      }
      if(e.target.closest?.("button,a,input,select,video"))return;
      if(e.code==="Space"){e.preventDefault();if(!e.repeat)action("shutter");}
      if(["1","2","3"].includes(e.key))go(Object.keys(views)[Number(e.key)-1]);
      if(e.key==="+"||e.key==="=")action("zin");
      if(e.key==="-")action("zout");
    }
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  });
  const optical=exposure(settings);
  const ready=status==="ready", item=shots[selected];
  function removeItem(){
    if(!item)return;
    if(urls.current.delete(item.src))URL.revokeObjectURL(item.src);
    setShots(prev=>prev.filter(x=>x.id!==item.id));setSelected(Math.max(0,Math.min(selected,shots.length-2)));
  }
  return <main className={s.page} ref={page}>
    <header className={s.header}>
      <h1>Nikon <i>Z f</i></h1>
      <div className={s.finishes} role="group" aria-label="机身配色">
        {[["silver","银黑"],["brass","黄铜棕"]].map(([key,label])=>
          <button key={key} data-finish={key} disabled={!ready} aria-pressed={finish===key} onClick={()=>setFinish(key)}>
            <i aria-hidden="true"/>{label}
          </button>)}
      </div>
      <button className={s.full} onClick={fullscreen}>{full?"退出全屏":"全屏"} <span aria-hidden="true">⛶</span></button>
    </header>
    <section className={s.stage} aria-label="相机观察台">
      <div ref={host} className={s.canvas}/>
      {status!=="ready"&&<div className={s.loading}><img src="/scenes/nikon-zf.webp" alt="黑色 Nikon Z f 机身"/><p>{status==="error"?"无法载入 3D 模型，请检查 WebGL 与网络":"正在载入机身…"}</p>{status==="error"&&<button onClick={()=>{setStatus("loading");setAttempt(n=>n+1);}}>重新加载</button>}</div>}
      <div className={s.feed} data-expanded={view==="finder"} data-ready={ready} data-active={settings.on&&settings.mounted}>
        <button className={s.frame} onClick={()=>go(view==="finder"?"rear":"finder")} aria-label={view==="finder"?"返回机背":"放大实时取景"}>
          <span ref={feedHost} className={s.image}/>
          {(!settings.on||!settings.mounted)&&<span className={s.noSignal}>{settings.on?"请装上镜头":"机身已关机"}</span>}
          {settings.on&&settings.mounted&&<span className={s.focusBracket}/>}
          <span className={s.feedCaption}>{modes[settings.mode]} · {drives[settings.drive]} · MF {distanceLabel(settings.focus)}　{settings.on&&settings.mounted&&<>ISO {optical.iso}　{shutterLabel(optical.seconds)}　f/{optical.aperture}　{evLabel(optical.ev)} EV　</>}{view==="finder"?"返回机背 ↗":"放大取景 ↗"}</span>
        </button>
      </div>
      {flash>0&&<div key={flash} className={s.flash}/>}
      <nav aria-label="观察角度" className={s.views}>{Object.entries({hero:"展示",...views,finder:"取景器"}).map(([k,v])=><button key={k} disabled={!ready} aria-pressed={view===k} onClick={()=>go(k)}>{v}</button>)}</nav>
      <div className={s.zoom} hidden={view==="finder"}><button disabled={!ready} onClick={()=>action("zin")} aria-label="放大">＋</button><button disabled={!ready} onClick={()=>action("zout")} aria-label="缩小">−</button></div>
      <p className={s.hint}>{view==="finder"?"拖动对焦环滑杆调焦 · 按快门拍摄":"拖动旋转 · 滚轮或双指缩放 · 点按机身控件"}</p>
      <div role="status" className={s.toast}>{message}</div>
    </section>
    <footer className={s.deck}>
      <div className={s.dials}>{Object.entries(dials).map(([k,d])=><button key={k} disabled={!ready} className={s.dial} aria-expanded={panel===k} onClick={()=>setPanel(p=>p===k?null:k)}>
        <span>{d.label} <em>{d.title}</em></span><strong>{d.values[settings[k]]}</strong><b aria-hidden="true">⌃</b>
      </button>)}</div>
      <div className={s.actions}>
        <button disabled={!ready} onClick={()=>action("shoeCover")}>{settings.coverInstalled?"抽出热靴盖":"插入热靴盖"}</button>
        <button disabled={!ready} onClick={()=>action("screen")} aria-pressed={(settings.swing>0)}>{(settings.swing>0)?"屏朝外折回":"翻开屏幕"}</button>
        {(settings.swing>0)&&<button onClick={()=>action("stow")}>屏朝内收起</button>}
        <button disabled={!ready} onClick={()=>setPanel(panel==="menu"?null:"menu")} aria-expanded={panel==="menu"}>操控</button>
        <button onClick={()=>setPanel(panel==="album"?null:"album")} aria-expanded={panel==="album"}>相册 <sup>{shots.length}</sup></button>
        <button className={s.shutter} disabled={!ready||!settings.on||!settings.mounted} onClick={()=>action("shutter")} aria-label={settings.drive===2?(recording?"停止取景录像":"开始取景录像"):"按下快门，拍摄取景画面"} title="拍摄取景画面（空格）"><i/></button>
      </div>
    </footer>
    {panel&&<><button className={s.dismiss} aria-label="关闭面板" onClick={()=>setPanel(null)}/>
    <section role="dialog" aria-label={dials[panel]?.title||(panel==="album"?"相册":"机身操控")} className={s.panel}>
      <header><h2>{dials[panel]?.title||(panel==="album"?"相册":"机身操控")}</h2><button onClick={()=>setPanel(null)} aria-label="关闭">×</button></header>
      {dials[panel]&&<div className={s.choices}>{dials[panel].values.map((v,i)=><button key={v} aria-pressed={settings[panel]===i} onClick={()=>{changeDial(panel,i);if(!["C","B","T","1/3 STEP"].includes(v))setPanel(null);}}>{v}</button>)}</div>}
      {panel==="iso"&&dials.iso.values[settings.iso]==="C"&&<label className={s.custom}>自定义 ISO <select value={settings.customIso} onChange={e=>{const customIso=Number(e.target.value);setSettings(p=>({...p,customIso}));}}>{dials.iso.values.slice(0,-1).map(n=><option key={n}>{n}</option>)}</select></label>}
      {panel==="ev"&&dials.ev.values[settings.ev]==="C"&&<label className={s.custom}>自定义补偿 <input aria-label="自定义曝光补偿" type="range" min={settings.drive===2?-9:-15} max={settings.drive===2?9:15} step="1" value={Math.round(optical.ev*3)} onChange={e=>{const customEv=Number(e.target.value)/3;setSettings(p=>({...p,customEv}));}}/>{evLabel(optical.ev)} EV</label>}
      {panel==="speed"&&dials.speed.values[settings.speed]==="1/3 STEP"&&<label className={s.custom}>后指令拨盘 <select value={settings.commandSpeed} onChange={e=>{const commandSpeed=Number(e.target.value);setSettings(p=>({...p,commandSpeed}));}}>{commandSpeeds.map(t=><option key={t} value={t}>{shutterLabel(t)}</option>)}</select></label>}
      {panel==="speed"&&["B","T"].includes(dials.speed.values[settings.speed])&&<label className={s.custom}>模拟长曝光时长 <select value={settings.longSeconds} onChange={e=>{const longSeconds=Number(e.target.value);setSettings(p=>({...p,longSeconds}));}}>{[2,4,8,15,30].map(n=><option key={n} value={n}>{n} 秒</option>)}</select></label>}
      {panel==="menu"&&<div className={s.menu}>
      <section className={s.lens} aria-label="镜头控制">
        <div><strong>40mm <i>f/2 SE</i></strong><button disabled={!ready} onClick={()=>action("lens")}>{settings.mounted?"卸下镜头":"装上镜头"}</button></div>
        <label>对焦环 <input type="range" min="0" max="359" step="1" value={settings.focus} disabled={!ready} aria-label="对焦环角度" aria-valuetext={distanceLabel(settings.focus)} onChange={e=>setSettings(p=>({...p,focus:Number(e.target.value)}))}/><output>{distanceLabel(settings.focus)}</output></label>
      </section>
      {ready&&view!=="finder"&&(view==="rear"||settings.swing>0)&&<div className={s.screenTilt}>
        <label>水平开合 <input type="range" min="0" max="180" aria-label="屏幕水平开合角度" value={settings.swing} onChange={e=>{const swing=Number(e.target.value);setSettings(p=>({...p,...monitorPose(swing,p.tilt)}));}}/><output>{settings.swing}°</output></label>
        <label>竖向翻转 <input type="range" min={monitorLimits.min} max={monitorLimits.max} disabled={!settings.swing} aria-label="屏幕翻转角度" value={Math.round(settings.tilt)} onChange={e=>{const tilt=Number(e.target.value);setSettings(p=>({...p,...monitorPose(p.swing,tilt)}));}}/><output>{Math.round(settings.tilt)}°</output></label>
      </div>}
        <fieldset className={s.selector}><legend>曝光模式</legend>{modes.map((m,i)=><button key={m} aria-pressed={i===settings.mode} onClick={()=>action("mode_mark_"+i)}>{m}</button>)}</fieldset>
        <fieldset className={s.selector}><legend>拍摄拨档</legend>{drives.map((d,i)=><button key={d} aria-pressed={i===settings.drive} onClick={()=>action("drive_mark_"+i)}>{d}</button>)}</fieldset>
        <button onClick={()=>action("power")}>机身电源 <strong>{settings.on?"ON":"OFF"}</strong></button>
        <button disabled={!settings.on} onClick={()=>action("record")}>画面录像 <strong>{recording?"停止 ●":"开始 ◎"}</strong></button>
        <button disabled={!settings.on} onClick={()=>{go("rear");action("disp");}}>切换后屏显示 <strong>{display}</strong></button>
        <button onClick={()=>{setSettings(initial);setDisplay("正常");api.current.displayMode("正常");go("hero");toast("已复位机身与视角");}}>复位机身与视角 <strong>↺</strong></button>
      </div>}
      {panel==="album"&&(item?<><div className={s.media}>{item.type==="photo"?<img src={item.src} alt="拍摄的取景照片"/>:<video controls src={item.src}/>}</div>{item.parameters&&<p className={s.exif}>ISO {item.parameters.iso}　f/{item.parameters.aperture}　{shutterLabel(item.parameters.seconds)}　{evLabel(item.parameters.ev)} EV</p>}<div className={s.gallery}>
        <button disabled={selected===0} onClick={()=>setSelected(i=>i-1)}>‹</button><span>{selected+1} / {shots.length}</span><button disabled={selected===shots.length-1} onClick={()=>setSelected(i=>i+1)}>›</button>
        <a download={'Nikon-Zf-'+item.id+"."+item.ext} href={item.src}>下载</a><button onClick={removeItem}>删除</button></div></>:<p>按下快门，保存当前取景画面。作品保留在本次页面中。</p>)}
    </section></>}
    {recording&&<button className={s.rec} onClick={()=>action("record")}>● 停止录像</button>}
  </main>;
}
