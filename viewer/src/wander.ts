import {Object3D,Vector3} from "three";
import {ROOM_SPOTS} from "./room.ts";

export function createWander(root:Object3D, play:(clip:string,fade:number)=>void, select:(id:string)=>void){
  const origin=root.position.clone(), initialYaw=root.rotation.y;
  const goal=new Vector3(), direction=new Vector3();
  let spot=ROOM_SPOTS[0], moving=false, pending=false, walking=false, wait=6.5;
  function move(id:string){
    spot=ROOM_SPOTS.find(s=>s.id===id) ?? ROOM_SPOTS[0];
    select(spot.id);
    goal.fromArray(spot.position).add(origin);
    moving=pending=true;
    if(goal.distanceTo(root.position)>.04 && !walking){
      walking=true;
      play("walk.vrma",.22);
    }
  }
  function reset(){
    root.position.copy(origin);
    root.rotation.y=initialYaw;
    if(moving || spot.id!=="center" || walking)play("idle.vrma",.25);
    moving=pending=walking=false;
    spot=ROOM_SPOTS[0];
    select(spot.id);
    wait=6.5;
  }
  function step(dt:number,auto:boolean){
    if(!moving){
      if(auto && (wait-=dt)<=0){
        const choices=ROOM_SPOTS.filter(s=>s!==spot);
        move(choices[Math.floor(Math.random()*choices.length)].id);
      }
      return;
    }
    direction.subVectors(goal,root.position);
    const dist=direction.length();
    const arrived=dist<=.04;
    const yaw=initialYaw+(arrived?spot.yaw:Math.atan2(direction.x,direction.z));
    const angle=yaw-root.rotation.y;
    const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    root.rotation.y+=turn*Math.min(1,dt*(arrived?4.5:6.5));
    if(!arrived){
      root.position.addScaledVector(direction,Math.min(1,dt*Math.min(2.1,1.05/dist)));
      return;
    }
    root.position.copy(goal);
    if(pending){
        play(spot.poses[Math.floor(Math.random()*spot.poses.length)],.36);
        walking=pending=false;
    }
    if(Math.abs(turn)<.02){
      root.rotation.y=yaw;
      moving=false;
      wait=7.5+Math.random()*6;
    }
  }
  return {move,reset,step};
}
