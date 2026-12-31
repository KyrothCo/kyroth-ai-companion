import * as T from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// Draw on the nearer surface only. Opposite taps cancel the depth slope
// across a smooth surface without picking up the fabric weave or eye paint.
type InkCamera = T.PerspectiveCamera | T.OrthographicCamera;

export class InkPass extends Pass {
  samples = 4;
  lines = true;
  adjustExposure = true;
  private material = new T.ShaderMaterial({
    uniforms: {
      lines: {value:true}, brightness: {value:1}, image: {value:null}, depths: {value:null},
      pixel: {value:new T.Vector2()}, cameraRange: {value:new T.Vector2()}, orthographic: {value:0},
    },
    depthWrite:false, depthTest:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      uniform sampler2D image, depths;
      uniform vec2 pixel, cameraRange;
      uniform float orthographic, brightness;
      varying vec2 vUv;
      float distanceAt(vec2 uv){
        float d=texture2D(depths,uv).r;
        return mix(cameraRange.x*cameraRange.y/mix(cameraRange.y,cameraRange.x,d),
                   mix(cameraRange.x,cameraRange.y,d),orthographic);
      }
      float pairEdge(vec2 stepUV,float z){
        float a=distanceAt(vUv+stepUV)-z;
        float b=distanceAt(vUv-stepUV)-z;
        float threshold=0.0018+0.002*z;
        return smoothstep(threshold,threshold*3.6,a+b);
      }
      // Sum coverage around a disk instead of taking the strongest axis.
      // A single diagonal hit should only feather the edge of the line.
      float celHits(vec2 offset, float z){
        vec2 delta = vec2(distanceAt(vUv+offset),distanceAt(vUv-offset))-z;
        // Cancel gradual slopes and discount isolated holes between strands.
        float jump=max(delta.x,delta.y)+min(0.,min(delta.x,delta.y));
        return smoothstep(.007,.022,jump);
      }
      float celStroke(float z){
        vec2 x=vec2(pixel.x,0.), y=vec2(0.,pixel.y);
        float nearHits=celHits(x,z)+celHits(y,z);
        float corners=celHits(x+y,z)+celHits(x-y,z);
        float farHits=celHits(2.*x,z)+celHits(2.*y,z);
        return smoothstep(.49,2.19,nearHits+.8*corners+.93*farHits);
      }
      uniform bool lines;
      void main(){
        vec4 c=texture2D(image,vUv);
        float z=distanceAt(vUv);
        if (lines && orthographic > .5) {
          if (z < cameraRange.y-.001) {
            vec3 ink=vec3(.038,.014,.047);
            c.rgb=mix(c.rgb,min(c.rgb,ink),celStroke(z));
          }
        } else if (lines) {
          float axes=max(pairEdge(vec2(pixel.x,0.),z),pairEdge(vec2(0.,pixel.y),z));
          float diagonals=max(pairEdge(pixel,z),pairEdge(vec2(pixel.x,-pixel.y),z));
          vec2 wide=2.*pixel;
          float outside=max(max(distanceAt(vUv+vec2(wide.x,0.)),distanceAt(vUv-vec2(wide.x,0.))),
                            max(distanceAt(vUv+vec2(0.,wide.y)),distanceAt(vUv-vec2(0.,wide.y))));
          float contour=smoothstep(.12,.35,outside-z);
          float edge=max(max(axes,.62*diagonals),.52*contour);
          vec3 ink=vec3(.009,.005,.014)+min(c.rgb,vec3(1.))*.022;
          c.rgb=mix(c.rgb,min(c.rgb,ink),edge*.98);
        }
        if (z < cameraRange.y-.001) c.rgb *= brightness;
        gl_FragColor=c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  private quad = new FullScreenQuad(this.material);

  // Keep scene depth separate from the composer's alternating colour buffers.
  // ASCII and Glyph need the original silhouette after grading and output.
  readonly depth = new T.DepthTexture(1,1);
  private sceneTarget = new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType, depthTexture:this.depth
  });
  constructor(private scene:T.Scene, private camera:InkCamera){super();}
  render(renderer:T.WebGLRenderer,write:T.WebGLRenderTarget){
    this.renderView(renderer,this.renderToScreen ? null : write);
  }
  renderView(renderer:T.WebGLRenderer,output:T.WebGLRenderTarget|null = null){
    const input=this.sceneTarget;
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    const w=output?.width ?? size.x, h=output?.height ?? size.y;
    const samples = w*h < 2400000 ? Math.min(this.samples,renderer.capabilities.maxSamples) : 0;
    if (input.samples !== samples) {
      input.dispose();
      input.samples = samples;
    }
    input.setSize(w,h);
    renderer.setRenderTarget(input);
    renderer.render(this.scene,this.camera);
    renderer.setRenderTarget(output);
    const u=this.material.uniforms;
    u.lines.value=this.lines;
    u.brightness.value=this.adjustExposure ? renderer.toneMappingExposure / .98 : 1;
    u.image.value=input.texture;
    u.depths.value=this.depth;
    u.pixel.value.set(1/w,1/h);
    u.cameraRange.value.set(this.camera.near,this.camera.far);
    u.orthographic.value = Number(this.camera instanceof T.OrthographicCamera);
    this.quad.render(renderer);
  }
  dispose(){this.sceneTarget.dispose();this.quad.dispose();this.material.dispose();}
}
