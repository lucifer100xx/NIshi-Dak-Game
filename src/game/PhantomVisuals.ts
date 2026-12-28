import * as THREE from 'three';
/** Original obscured low-poly cloth silhouette, not a full character rig. */
export function makePhantomBody():THREE.LatheGeometry{
 const points=[
  new THREE.Vector2(.05,.04),new THREE.Vector2(.31,.13),
  new THREE.Vector2(.25,.45),new THREE.Vector2(.21,.86),
  new THREE.Vector2(.18,1.17),new THREE.Vector2(.22,1.50),
  new THREE.Vector2(.30,1.73),new THREE.Vector2(.23,1.88),
  new THREE.Vector2(.10,2.04),new THREE.Vector2(.04,2.06)
 ];
 return new THREE.LatheGeometry(points,12);
}
/** Curved human silhouette rather than a solid rectangle crossing a window. */
export function makePhantomShadow():THREE.ShapeGeometry{
 const s=new THREE.Shape();
 s.moveTo(-.23,-1.15);
 s.quadraticCurveTo(-.34,-.58,-.27,-.10);
 s.quadraticCurveTo(-.48,.28,-.32,.65);
 s.quadraticCurveTo(-.16,.73,-.12,.83);
 s.quadraticCurveTo(-.24,1.18,.02,1.22);
 s.quadraticCurveTo(.24,1.19,.18,.84);
 s.quadraticCurveTo(.46,.69,.42,.37);
 s.quadraticCurveTo(.29,-.02,.30,-.42);
 s.quadraticCurveTo(.36,-.84,.19,-1.15);
 s.lineTo(-.23,-1.15);return new THREE.ShapeGeometry(s,12);
}
