import * as T from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// Draw on the nearer surface only. Opposite taps cancel the depth slope
// across a smooth surface without picking up the fabric weave or eye paint.
export class InkPass extends Pass {
  private material = new T.ShaderMaterial({
    uniforms: {
      image: {value:null}, depths: {value:null},
      pixel: {value:new T.Vector2()}, cameraRange: {value:new T.Vector2()},
    },
    depthWrite:false, depthTest:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      uniform sampler2D image, depths;
      uniform vec2 pixel, cameraRange;
      varying vec2 vUv;
      float distanceAt(vec2 uv){
        float d=texture2D(depths,uv).r;
        return cameraRange.x*cameraRange.y/mix(cameraRange.y,cameraRange.x,d);
      }
      float pairEdge(vec2 stepUV,float z){
        float a=distanceAt(vUv+stepUV)-z;
        float b=distanceAt(vUv-stepUV)-z;
        float threshold=0.0018+0.002*z;
        return smoothstep(threshold,threshold*3.6,a+b);
      }
      void main(){
        vec4 c=texture2D(image,vUv);
        float z=distanceAt(vUv);
        float axes=max(pairEdge(vec2(pixel.x,0.),z),pairEdge(vec2(0.,pixel.y),z));
        float diagonals=max(pairEdge(pixel,z),pairEdge(vec2(pixel.x,-pixel.y),z));
        // Give the silhouette more weight than interior strand lines.
        vec2 wide=2.*pixel;
        float outside=max(max(distanceAt(vUv+vec2(wide.x,0.)),distanceAt(vUv-vec2(wide.x,0.))),
                          max(distanceAt(vUv+vec2(0.,wide.y)),distanceAt(vUv-vec2(0.,wide.y))));
        float contour=smoothstep(.12,.35,outside-z);
        float edge=max(max(axes,.62*diagonals),.52*contour);
        vec3 ink=vec3(.009,.005,.014)+min(c.rgb,vec3(1.))*.022;
        c.rgb=mix(c.rgb,min(c.rgb,ink),edge*.98);
        gl_FragColor=c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  private quad = new FullScreenQuad(this.material);
  private direct?:T.WebGLRenderTarget;
  constructor(private camera:T.PerspectiveCamera){super();}
  private draw(renderer:T.WebGLRenderer, input:T.WebGLRenderTarget,camera:T.PerspectiveCamera) {
    const u=this.material.uniforms;
    u.image.value=input.texture;
    u.depths.value=input.depthTexture;
    u.pixel.value.set(1/input.width,1/input.height);
    u.cameraRange.value.set(camera.near,camera.far);
    this.quad.render(renderer);
  }
  render(renderer:T.WebGLRenderer,write:T.WebGLRenderTarget,read:T.WebGLRenderTarget){
    renderer.setRenderTarget(this.renderToScreen?null:write);
    this.draw(renderer,read,this.camera);
  }
  // Clear background and companion view bypass the normal composer.
  renderView(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
    if(!this.enabled) return renderer.render(scene,camera);
    const view=renderer.getViewport(new T.Vector4());
    const w=Math.round(view.z*renderer.getPixelRatio()),h=Math.round(view.w*renderer.getPixelRatio());
    this.direct ??= new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h)});
    this.direct.setSize(w,h);
    renderer.setRenderTarget(this.direct);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    this.draw(renderer,this.direct,camera);
  }
  dispose(){this.direct?.dispose();this.quad.dispose();this.material.dispose();}
}
