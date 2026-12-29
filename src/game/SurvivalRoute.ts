import type { HidingSpot } from './CollisionSystem';
export interface Point2 {x:number;z:number}
export interface RefugeQuery {
 player:Point2; enemy:Point2|null; danger:boolean; gentle:boolean; forced:boolean;
 spots:readonly HidingSpot[]; clear:(from:Point2,to:Point2)=>boolean;
}
function distance(a:Point2,b:Point2){return Math.hypot(a.x-b.x,a.z-b.z)}
/** Clearance from the antagonist to the direct route, not just its destination. */
export function routeClearance(start:Point2,end:Point2,enemy:Point2):number{
 const dx=end.x-start.x,dz=end.z-start.z, denom=dx*dx+dz*dz;
 const t=denom>1e-6?Math.max(0,Math.min(1,((enemy.x-start.x)*dx+(enemy.z-start.z)*dz)/denom)):0;
 return Math.hypot(enemy.x-(start.x+t*dx),enemy.z-(start.z+t*dz));
}
/** Advisory, not a pathfinder: never label a blocked or occupied hiding point as reachable.
 * No sorting or allocations across the entire level. Only nearby plausible routes are ray-tested. */
export function chooseRefuge(q:RefugeQuery):HidingSpot|null{
 let best:HidingSpot|null=null,bestScore=Infinity;
 for(const spot of q.spots){
  const target={x:spot.triggerX,z:spot.triggerZ},d=distance(q.player,target),inReach=d<=spot.triggerRadius;
  if(!Number.isFinite(d)||d>24)continue;
  if(q.forced&&(!q.gentle||spot.type!=='enclosed'||d>12))continue;
  if(!inReach&&!q.clear(q.player,target))continue;
  let score=d+(q.danger&&spot.type==='cover'?5:0);
  if(q.danger&&q.enemy){
   const destDistance=distance(q.enemy,target);
   const clearance=routeClearance(q.player,target,q.enemy);
   const escaping=destDistance>distance(q.enemy,q.player)+1;
   // Immediate enclosed concealment in assisted play remains an intentional escape mechanic.
   if(!(inReach&&q.gentle&&spot.type==='enclosed')){
    if(destDistance<2.8||(!escaping&&clearance<1.8))continue;
    if(clearance<3.5)score+=7;
   }
   if(escaping)score-=1.5;
  }
  if(inReach)score-=8;
  if(score<bestScore){best=spot;bestScore=score}
 }
 return best;
}
export function forwardSafeZone(x:number,zones:readonly {minX:number;maxX:number}[]):number|null{
 let best=Infinity;
 for(const zone of zones){if(zone.maxX>=x&&zone.minX>x&&zone.minX<best)best=zone.minX;}
 return Number.isFinite(best)?best:null;
}
