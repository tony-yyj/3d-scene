import * as T from "three";
import {makeSubject} from "./subject";
import {exposure} from "./settings";
import {focusMetres} from "./focus";

export function createLiveView(){
  const width=960,height=640;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width,height,false);
  const {scene,animate}=makeSubject();
  const backdrop=scene.background;
  const camera=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(24/80)),1.5,.06,12);
  camera.position.y=.015;
  camera.rotation.x=-.053;

  // Keep occluded background pixels available when a defocused foreground
  // silhouette spreads across them. The clock is the only moving layer.
  const targets=Array.from({length:3},()=>new T.WebGLRenderTarget(width,height,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  }));
  targets[0].depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
  const post=new T.Scene(),screenCamera=new T.Camera();
  const material=new T.ShaderMaterial({
    uniforms:{
      room:{value:targets[0].texture},clock:{value:targets[1].texture},film:{value:targets[2].texture},
      depthMap:{value:targets[0].depthTexture},focus:{value:.43},fNumber:{value:2},gain:{value:1},grain:{value:0},seed:{value:0},monochrome:{value:0}
    },
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D room,clock,film,depthMap;
      uniform float focus,fNumber,gain,grain,seed,monochrome;
      varying vec2 coord;
      float radius(float z){
        // Thin-lens circle of confusion in pixels for 40 mm, f/2, a 36 mm sensor.
        return clamp(.5*960./.036*.04*.04/fNumber*abs(focus-z)/(z*(focus-.04)),0.,36.);
      }
      vec4 disk(sampler2D layer,float z){
        float r=radius(z);
        if(r<.5)return texture2D(layer,coord);
        vec4 sum=vec4(0.);
        float mip=clamp(log2(max(1.,r*.24)),0.,4.);
        for(int i=0;i<32;i++){
          float t=float(i)+.5;
          vec2 dir=vec2(cos(t*2.399963),sin(t*2.399963))*sqrt(t/32.);
          sum+=textureLod(layer,coord+dir*r/vec2(960.,640.),mip);
        }
        return sum/32.;
      }
      void main(){
        float depth=.06*12./(12.-texture2D(depthMap,coord).x*(12.-.06));
        vec3 color=disk(room,depth).rgb;
        vec4 middle=disk(clock,.85);
        color=middle.rgb+color*(1.-middle.a);
        vec4 front=disk(film,.41);
        color=(front.rgb+color*(1.-front.a))*gain;
        // Roll off highlights in linear light before adding ISO-dependent grain.
        color=color/(1.+color*.60);
        float noise=fract(sin(dot(mod(gl_FragCoord.xy+seed,4096.),vec2(12.9898,78.233)))*43758.5453)-.5;
        color+=noise*grain*sqrt(clamp(color,0.,1.)+.004);
        color=mix(color,vec3(dot(color,vec3(.2126,.7152,.0722))),monochrome);
        gl_FragColor=vec4(clamp(color,0.,1.),1.);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.PlaneGeometry(2,2);
  post.add(new T.Mesh(quad,material));
  const frame=renderer.domElement;
  let primed=false;
  function render(state,time){
    const {iso,aperture,gain,seconds}=exposure(state);
    const u=material.uniforms;
    u.monochrome.value=state.drive===0?1:0;
    u.focus.value=focusMetres(state.focus);u.fNumber.value=aperture;u.gain.value=gain;
    u.grain.value=Math.min(.42,.012*Math.sqrt(iso/100));u.seed.value=Math.floor(time/68)%1024;
    animate(time,seconds);
    for(let i=0;i<targets.length;i++){
      if(primed && i!==1)continue;
      camera.layers.set(i);
      scene.background=i===0?backdrop:null;
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(targets[i]);renderer.render(scene,camera);
      renderer.setRenderTarget(null);
    }
    primed=true;renderer.render(post,screenCamera);
  }
  function dispose(){
    const materials=new Set();
    scene.traverse(obj=>{if(obj.isMesh){obj.geometry.dispose();[].concat(obj.material).forEach(m=>materials.add(m));}});
    for(const mat of materials){mat.map?.dispose();mat.dispose();}
    quad.dispose();material.dispose();targets.forEach(t=>t.dispose());renderer.dispose();renderer.forceContextLoss();
  }
  return {frame,render,dispose};
}
