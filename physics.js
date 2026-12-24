/* SOFT MERGE — original deformable quadrilateral physics, no external dependencies. */
(function(root,factory){const api=factory();if(typeof module!=='undefined')module.exports=api;else root.Soft=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const W=360,H=570,LEFT=16,RIGHT=344,FLOOR=550,DANGER=130,LAUNCH_Y=57,DT=1/120,GRAVITY=430,MAX_LEVEL=30;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),size=l=>Math.min(272,25*1.245**l),value=l=>2**(l+1);
const colors=['#ffcc78','#b6deb5','#9ed1e7','#c1b3ed','#f3aba2','#e8b5d8','#9acdc5','#f5d49c','#a7afea','#ec9a7e','#91b6e7','#d3b0eb'];
const center=b=>{let x=0,y=0;for(const p of b.p){x+=p.x;y+=p.y}return {x:x/4,y:y/4}};
function createBody(id,l,x,y,vx=0,vy=0,angle=0){let s=size(l),r=s/2,c=Math.cos(angle),n=Math.sin(angle);let p=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>{let xx=x+a*c-b*n,yy=y+a*n+b*c;return {x:xx,y:yy,px:xx-vx*DT,py:yy-vy*DT}});return {id,l,p,s,mass:s*s/625,age:0,danger:0}}
function bounds(b){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let p of b.p){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)}return {x0,x1,y0,y1}}
function move(p,x,y,damp=.82){p.x+=x;p.y+=y;p.px+=x*damp;p.py+=y*damp}
function shape(b,k=.32){const c=center(b),r=b.s/2,local=[[-r,-r],[r,-r],[r,r],[-r,r]];let d=0,a=0;for(let i=0;i<4;i++){let p=b.p[i],x=p.x-c.x,y=p.y-c.y,[u,v]=local[i];d+=x*u+y*v;a+=y*u-x*v}let len=Math.hypot(d,a)||1,cos=d/len,sin=a/len;if(len<1){cos=1;sin=0}for(let i=0;i<4;i++){let p=b.p[i],[u,v]=local[i],x=c.x+u*cos-v*sin,y=c.y+u*sin+v*cos;move(p,(x-p.x)*k,(y-p.y)*k,.95)}}
function project(b,nx,ny){let min=Infinity,max=-Infinity;for(const p of b.p){let v=p.x*nx+p.y*ny;min=Math.min(min,v);max=Math.max(max,v)}return {min,max}}
function overlap(a,b,ba=bounds(a),bb=bounds(b)){if(ba.x1<bb.x0||bb.x1<ba.x0||ba.y1<bb.y0||bb.y1<ba.y0)return null;let best=Infinity,axis=null;for(const q of [a,b])for(let i=0;i<4;i++){let p=q.p[i],r=q.p[(i+1)%4],dx=r.x-p.x,dy=r.y-p.y,len=Math.hypot(dx,dy);if(len<.01)continue;let nx=-dy/len,ny=dx/len,pa=project(a,nx,ny),pb=project(b,nx,ny),pos=pa.max-pb.min,neg=pb.max-pa.min;if(pos<0||neg<0)return null;let depth=Math.min(pos,neg);if(depth<best){best=depth;axis={nx:pos<=neg?nx:-nx,ny:pos<=neg?ny:-ny,depth}}}return axis}
function collide(a,b,h){const {nx,ny,depth}=h;if(depth<.015)return;let ia=1/a.mass,ib=1/b.mass,da=Math.min(depth,Math.min(a.s,b.s)*.35)*.88*ia/(ia+ib),db=Math.min(depth,Math.min(a.s,b.s)*.35)*.88*ib/(ia+ib);
const ma=project(a,nx,ny).max,mb=project(b,nx,ny).min;
let ca=center(a),cb=center(b);
for(const p of a.p){let proximity=clamp(1-(ma-p.x*nx-p.y*ny)/(a.s*.58),0,1);move(p,-nx*da*(.56+.7*proximity),-ny*da*(.56+.7*proximity))}
for(const p of b.p){let proximity=clamp(1-(p.x*nx+p.y*ny-mb)/(b.s*.58),0,1);move(p,nx*db*(.56+.7*proximity),ny*db*(.56+.7*proximity))}
 // Contact friction: damp relative tangent, leave angular motion from unequal corner corrections.
let avx=0,avy=0,bvx=0,bvy=0;for(let p of a.p){avx+=(p.x-p.px)/4;avy+=(p.y-p.py)/4}for(let p of b.p){bvx+=(p.x-p.px)/4;bvy+=(p.y-p.py)/4}
let tangent=clamp((avx-bvx)*(-ny)+(avy-bvy)*nx,-3,3)*.035;for(let p of a.p){p.px+=-ny*tangent*ia/(ia+ib);p.py+=nx*tangent*ia/(ia+ib)}for(let p of b.p){p.px-= -ny*tangent*ib/(ia+ib);p.py-=nx*tangent*ib/(ia+ib)}
}
function walls(b){for(let p of b.p){if(p.x<LEFT){let v=p.x-p.px;p.x=LEFT;p.px=p.x+Math.min(0,v)*.20;p.py=p.y-(p.y-p.py)*.91}if(p.x>RIGHT){let v=p.x-p.px;p.x=RIGHT;p.px=p.x+Math.max(0,v)*.20;p.py=p.y-(p.y-p.py)*.91}if(p.y>FLOOR){let v=p.y-p.py;p.y=FLOOR;p.py=p.y+Math.max(0,v)*.14;p.px=p.x-(p.x-p.px)*.76}if(p.y<4){p.y=4;p.py=4}}}
function randomLevel(max,rng){let cap=Math.min(4,Math.max(1,max-1));let v=rng(),l=0;while(l<cap&&v<.48){l++;v/=.48}return l}
class Game{
 constructor(rng=Math.random){this.rng=rng;this.reset()}
 reset(){this.bodies=[];this.nextId=1;this.score=0;this.max=0;this.shots=0;this.combo=0;this.bestCombo=0;this.lastMerge=-99;this.time=0;this.cooldown=0;this.over=false;this.warning=0;this.events=[];this.choices=[0,1,0];this.selected=0}
 add(l,x,y,vx=0,vy=0,angle=0){let b=createBody(this.nextId++,l,x,y,vx,vy,angle);this.bodies.push(b);this.max=Math.max(this.max,l);return b}
 canShoot(x=W/2){if(this.over||this.cooldown>0||this.bodies.length>=120)return false;const s=size(this.choices[this.selected]);return !this.bodies.some(b=>{let q=bounds(b);return q.x1>x-s/2&&q.x0<x+s/2&&q.y1>LAUNCH_Y-s/2&&q.y0<LAUNCH_Y+s/2})}
 shoot(vx=0,vy=180,x=W/2){x=clamp(x,LEFT+size(this.choices[this.selected])/2,RIGHT-size(this.choices[this.selected])/2);if(!this.canShoot(x))return false;let l=this.choices[this.selected];this.add(l,x,LAUNCH_Y,clamp(vx,-480,480),clamp(vy,70,650));this.shots++;this.cooldown=.52;this.choices[this.selected]=randomLevel(this.max,this.rng);this.events.push({type:'shot',x,y:LAUNCH_Y,l});return true}
 merge(a,b){if(a.l!==b.l||a.l>=MAX_LEVEL)return false;let c=center(a),d=center(b),vx=0,vy=0;for(let p of [...a.p,...b.p]){vx+=(p.x-p.px)/(DT*8);vy+=(p.y-p.py)/(DT*8)}let l=a.l+1,r=size(l)/2,x=clamp((c.x+d.x)/2,LEFT+r,RIGHT-r),y=Math.min(FLOOR-r,(c.y+d.y)/2);let angle=Math.atan2(a.p[1].y-a.p[0].y,a.p[1].x-a.p[0].x)*.5;this.bodies=this.bodies.filter(p=>p!==a&&p!==b);this.add(l,x,y,clamp(vx,-200,200),clamp(vy-24,-100,200),angle);this.combo=this.time-this.lastMerge<1.25?this.combo+1:1;this.bestCombo=Math.max(this.bestCombo,this.combo);this.lastMerge=this.time;let points=value(l);this.score+=points;this.events.push({type:'merge',x,y,l,points,combo:this.combo});return true}
 step(){if(this.over)return;this.time+=DT;this.cooldown=Math.max(0,this.cooldown-DT);
 for(let b of this.bodies){b.age+=DT;for(let p of b.p){let vx=clamp((p.x-p.px)*.995,-7,7),vy=clamp((p.y-p.py)*.997,-8,8);p.px=p.x;p.py=p.y;p.x+=vx;p.y+=vy+GRAVITY*DT*DT}}
 const merged=new Set(),pairs=[];
 for(let it=0;it<7;it++){for(let b of this.bodies){shape(b,it===0?.48:.26);walls(b)}
 const ordered=this.bodies.map(b=>({b,q:bounds(b)})).sort((a,b)=>a.q.x0-b.q.x0);for(let i=0;i<ordered.length;i++){let {b:a,q:qa}=ordered[i];if(merged.has(a.id))continue;for(let j=i+1;j<ordered.length;j++){let {b,q:qb}=ordered[j];if(qb.x0>qa.x1+5)break;if(merged.has(b.id)||qb.y0>qa.y1+5||qb.y1<qa.y0-5)continue;let h=overlap(a,b);if(!h)continue;if(a.l===b.l&&a.l<MAX_LEVEL){merged.add(a.id);merged.add(b.id);pairs.push([a,b]);break}collide(a,b,h)}}}
 for(let [a,b] of pairs)this.merge(a,b);for(let b of this.bodies)walls(b);
 let alarm=0;for(let b of this.bodies){let q=bounds(b),vy=b.p.reduce((n,p)=>n+(p.y-p.py)/DT,0)/4;if(b.age>1.25&&q.y0<DANGER&&Math.abs(vy)<90)b.danger+=DT;else b.danger=Math.max(0,b.danger-DT*2);alarm=Math.max(alarm,b.danger)}
 this.warning=clamp(alarm/2.8,0,1);if(alarm>=2.8||this.bodies.length>=120){this.over=true;this.events.push({type:'over'})}
 }
 drain(){return this.events.splice(0)}
}
function aimVector(dx,dy){ // Slingshot delta from pulled point to launcher; downward only.
 let mag=Math.hypot(dx,Math.max(18,dy));let speed=clamp(mag*5,150,650);return {vx:clamp(dx/mag*speed,-480,480),vy:Math.max(75,Math.max(18,dy)/mag*speed)}
}
return {W,H,LEFT,RIGHT,FLOOR,DANGER,LAUNCH_Y,DT,GRAVITY,colors,clamp,size,value,center,bounds,createBody,overlap,Game,aimVector};
});
