import * as T from "three";

// Independent scalp, graduated panels and swept fringe. Dimensions in mm.
export function sweepBob(head:number){
  const g=new T.BufferGeometry();
  const positions:number[]=[],uv:number[]=[],indices:number[]=[],joints:number[]=[],weights:number[]=[];
  function patch(cols:number,rows:number,point:(u:number,t:number)=>number[],span:number,offset:number){
    const base=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,t=j/rows,[x,y,z]=point(u,t);
      positions.push(x*.001,1.768-y*.001,z*.001);
      uv.push(offset+span*u,.01+.97*t);
      joints.push(head,0,0,0);weights.push(1,0,0,0);
      const k=base+j*(cols+1)+i;
      if(i&&j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
    }
  }
  const smooth=T.MathUtils.smoothstep;
  const profile=new T.CatmullRomCurve3([
    [1,1,0],[44,47,9],[78,82,32],[99,105,68],[108,117,113],
    [109,118,155],[106,108,196],[95,91,226],[84,74,250]
  ].map(v=>new T.Vector3(...v)));
  function shell(u:number,t:number,lift:number,extra:number){
    const [w,d,y]=profile.getPoint(t).toArray();
    const gap=.94*smooth(y,43,153)+.09*smooth(y,160,235);
    const a=gap+u*(2*Math.PI-2*gap),s=Math.sin(a),c=Math.cos(a);
    const tip=smooth(y,145,250);
    return [(w+lift)*s+15*(1-smooth(y,0,95)),
      y+tip*(extra+21*c-12*s+1.8*Math.cos(15*a)),
      -13+(d+lift)*c+tip*(14+9*c)];
  }
  patch(96,42,(u,t)=>shell(u,t,0,0),2,0);
  for(let i=0;i<19;i++){
    const mid=(i+.5)/19;
    patch(8,32,(u,t)=>{
      const taper=smooth(t,.73,1);
      const a=mid+(u-.5)*.064*(1-.97*taper)+.022*Math.sin(t*5+mid*3)*t;
      return shell(a,t,Math.sin(t*2.6)*(3+5*Math.sin(Math.PI*u)),9+6*Math.sin(i*4));
    },.19,.1+(i%4)*.17);
  }
  // Curved ribbons taper along the direction of growth.
  function lock(width:number,points:number[][]){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    patch(10,32,(u,t)=>{
      const v=path.getPoint(t),dir=path.getTangent(t);
      const r=(2*u-1)*width*(.28+.72*smooth(t,0,.25))*(1-.99*smooth(t,.57,1));
      const tilt=v.x*.007;
      return [v.x+r*dir.y,v.y-r*dir.x,v.z-r*tilt+4*Math.sin(Math.PI*u)*(1-t)];
    },.23,.32);
  }
  lock(25,[[18,9,28],[-9,18,59],[-33,48,92],[-60,90,92],[-86,129,68],[-89,184,65],[-68,247,65]]);
  lock(17,[[15,13,33],[3,37,79],[-14,78,106],[-45,104,96],[-72,114,83]]);
  lock(6,[[16,18,32],[8,51,89],[0,88,106],[-13,120,104],[-29,137,99]]);
  lock(23,[[15,8,26],[47,28,65],[69,62,78],[88,117,71],[96,172,60],[89,227,55],[69,263,69]]);
  lock(11,[[14,14,32],[35,47,89],[54,89,94],[77,117,83],[83,158,74],[70,204,77]]);
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(joints,4));
  g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  g.setIndex(indices);g.computeVertexNormals();
  g.addGroup(0,indices.length,0);
  return g;
}
