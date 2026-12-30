import * as T from 'three';
import {VRMSpringBoneJoint, type VRMSpringBoneManager} from '@pixiv/three-vrm';
import {emberBob,type EmberChain} from './emberBob.ts';

export const springManagers=new WeakMap<T.Object3D,VRMSpringBoneManager>();

export function attachEmber(hair:T.SkinnedMesh,root:T.Object3D,headIndex:number){
  const stock=hair.skeleton,head=stock.bones[headIndex],local=stock.boneInverses[headIndex];
  const manager=springManagers.get(root);
  const chains:EmberChain[]=[];
  const geometry=emberBob(chains);
  const bones=[head],inverses=[local.clone()],roots:T.Bone[]=[],springs:VRMSpringBoneJoint[]=[];
  chains.forEach(({points,stiffness,dragForce},i)=>{
    let parent=head,previous=new T.Vector3();
    points.forEach((point,k)=>{
      const position=point.clone().applyMatrix4(local);
      const bone=new T.Bone();
      bone.name='Ember_'+i+'_'+k;
      bone.position.copy(position).sub(previous);
      bone.updateMatrix();
      parent.add(bone);
      if(k===0)roots.push(bone);
      else springs.push(new VRMSpringBoneJoint(parent,bone,{stiffness,dragForce,gravityPower:0,hitRadius:0}));
      if(k<2){
        bones.push(bone);
        inverses.push(new T.Matrix4().makeTranslation(-position.x,-position.y,-position.z).multiply(local));
      }
      parent=bone;previous=position;
    });
  });
  head.updateWorldMatrix(true,true);
  for(const joint of springs){joint.setInitState();manager?.addJoint(joint)}
  const skeleton=new T.Skeleton(bones,inverses);
  hair.skeleton=skeleton;
  hair.geometry=geometry;
  return ()=>{
    for(const joint of springs)manager?.deleteJoint(joint);
    head.remove(...roots);
    hair.skeleton=stock;
    skeleton.dispose();geometry.dispose();
  };
}
