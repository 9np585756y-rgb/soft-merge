/* PINBALL LAB — original fixed-step circle / rotating capsule physics. */
(function(root,factory){const api=factory();if(typeof module!=='undefined')module.exports=api;else root.Pinball=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const C={W:400,H:632,wall:12,ballR:7,launchY:42,dividerY:558,finishY:617,dt:1/180,gravity:380,topSpeed:850,balls:10,interventions:2,maxFlight:24,pockets:[10,50,100,300,100,50,10]};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hypot=Math.hypot;
const rand=(rng,a,b)=>a+(b-a)*rng();
const pocketX=i=>C.wall+(C.W-2*C.wall)*i/7;
function seeded(n){return()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function board(seed){
 const rng=seeded(seed),b={pegs:[],bumpers:[],bars:[],portals:[],boosters:[]};
 const reserved=[];
 const add=(type,o)=>{o.id=type+'-'+b[type].length;b[type].push(o);reserved.push({x:o.x,y:o.y,r:o.clear||o.r});return o};
 const free=(x,y,r)=>reserved.every(p=>hypot(x-p.x,y-p.y)>r+p.r+12);
 // Distinct feature bands ensure each randomly generated board is playable.
 add('bumpers',{x:rand(rng,84,140),y:rand(rng,158,183),r:21});
 add('bumpers',{x:rand(rng,262,317),y:rand(rng,305,334),r:21});
 add('bars',{x:rand(rng,265,300),y:rand(rng,132,163),r:5,len:64,clear:38,angle:rand(rng,0,Math.PI),omega:(rng()<.5?-1:1)*rand(rng,.9,1.5)});
 add('bars',{x:rand(rng,95,140),y:rand(rng,352,388),r:5,len:64,clear:38,angle:rand(rng,0,Math.PI),omega:(rng()<.5?-1:1)*rand(rng,.9,1.5)});
 add('portals',{x:rand(rng,70,112),y:rand(rng,257,285),r:15});
 add('portals',{x:rand(rng,290,330),y:rand(rng,430,454),r:15});
 add('boosters',{x:rand(rng,162,238),y:rand(rng,461,495),r:18});
 for(let row=0;row<9;row++){
  let cols=row%2?5:6;
  for(let i=0;i<cols;i++){
   const x=(row%2?65:40)+i*64+rand(rng,-7,7),y=95+row*48+rand(rng,-7,7);
   if(x>25&&x<375&&free(x,y,5))add('pegs',{x,y,r:4.5});
  }
 }
 return b;
}
function launchVelocity(dx,dy){const p=clamp(hypot(dx,dy),0,105),len=hypot(dx,dy)||1,ax=clamp(-dx/len,-.92,.92),ay=Math.max(.32,-dy/len),n=hypot(ax,ay)||1,speed=150+p*5.5;return {vx:ax/n*speed,vy:ay/n*speed}}
function bounce(ball,nx,ny,restitution,sx=0,sy=0){const dot=(ball.vx-sx)*nx+(ball.vy-sy)*ny;if(dot>=0)return false;ball.vx-=(1+restitution)*dot*nx;ball.vy-=(1+restitution)*dot*ny;return true}
function circleHit(ball,o,e){let dx=ball.x-o.x,dy=ball.y-o.y,d=hypot(dx,dy),r=C.ballR+o.r;if(d>=r)return false;let nx=d>1e-8?dx/d:0,ny=d>1e-8?dy/d:-1;ball.x=o.x+nx*(r+.1);ball.y=o.y+ny*(r+.1);return bounce(ball,nx,ny,e)}
function barHit(ball,o,t){const a=o.angle+o.omega*t,ux=Math.cos(a),uy=Math.sin(a),proj=clamp((ball.x-o.x)*ux+(ball.y-o.y)*uy,-o.len/2,o.len/2),cx=o.x+ux*proj,cy=o.y+uy*proj,dx=ball.x-cx,dy=ball.y-cy,d=hypot(dx,dy),r=C.ballR+o.r;if(d>=r)return false;const nx=d>1e-8?dx/d:-uy,ny=d>1e-8?dy/d:ux;ball.x=cx+nx*(r+.1);ball.y=cy+ny*(r+.1);return bounce(ball,nx,ny,.88,-o.omega*(cy-o.y),o.omega*(cx-o.x))}
class Game{
 constructor(seed=Date.now()>>>0){this.reset(seed)}
 reset(seed){this.seed=seed>>>0;this.board=board(this.seed);this.score=0;this.used=0;this.state='ready';this.ball=null;this.left=C.interventions;this.time=0;this.shots=[];this.events=[];this.aimX=C.W/2;this.shotScore=0;this.lastPocket=null;this.endReason='';this.readyAt=0}
 get remaining(){return C.balls-this.used}
 emit(kind,x,y,points=0){this.events.push({kind,x,y,points})}
 takeEvents(){return this.events.splice(0)}
 launch(x,vx=0,vy=240){if(this.state!=='ready'||!this.remaining)return false;this.aimX=clamp(x,C.wall+C.ballR+1,C.W-C.wall-C.ballR-1);this.used++;this.left=C.interventions;this.shotScore=0;this.lastPocket=null;this.ball={x:this.aimX,y:C.launchY,vx:clamp(vx,-650,650),vy:clamp(vy,80,750),age:0,contacts:{},portalAt:-100,boostAt:-100,lowTime:0};this.state='flight';this.emit('launch',this.ball.x,this.ball.y);return true}
 nudge(x,y){const b=this.ball;if(this.state!=='flight'||!b||!this.left)return false;let dx=b.x-x,dy=b.y-y,len=hypot(dx,dy);if(len<1){dx=0;dy=-1;len=1}b.vx+=dx/len*250;b.vy+=dy/len*250;this.left--;this.emit('nudge',b.x,b.y);return true}
 points(b,o,n,kind){if(b.age-(b.contacts[o.id]??-100)<.4)return;b.contacts[o.id]=b.age;this.score+=n;this.shotScore+=n;this.emit(kind,o.x,o.y,n)}
 finish(pocket,reason='pocket'){if(this.state!=='flight')return;const b=this.ball,n=pocket===null?0:C.pockets[pocket];this.score+=n;this.shotScore+=n;this.lastPocket=pocket;this.shots.push({score:this.shotScore,pocket,reason});this.endReason=reason;this.emit('pocket',b.x,b.y,n);this.ball=null;this.state=this.remaining?'settled':'over';this.readyAt=this.time+.7}
 step(dt=C.dt){this.time+=dt;if(this.state==='settled'){if(this.time>=this.readyAt)this.state='ready';return}if(this.state!=='flight')return;
 const b=this.ball;b.age+=dt;b.vy+=C.gravity*dt;const drag=Math.exp(-.12*dt);b.vx*=drag;b.vy*=drag;const speed=hypot(b.vx,b.vy);if(speed>C.topSpeed){b.vx*=C.topSpeed/speed;b.vy*=C.topSpeed/speed}b.x+=b.vx*dt;b.y+=b.vy*dt;
 const left=C.wall+C.ballR,right=C.W-left;if(b.x<left){b.x=left;b.vx=Math.abs(b.vx)*.88}if(b.x>right){b.x=right;b.vx=-Math.abs(b.vx)*.88}if(b.y<C.ballR+5){b.y=C.ballR+5;b.vy=Math.abs(b.vy)*.84}
 for(const o of this.board.pegs)if(circleHit(b,o,.72))this.points(b,o,10,'peg');
 for(const o of this.board.bumpers)if(circleHit(b,o,.96)){const dx=b.x-o.x,dy=b.y-o.y,n=hypot(dx,dy)||1;b.vx+=dx/n*220;b.vy+=dy/n*220;this.points(b,o,30,'bumper')}
 for(const o of this.board.bars)if(barHit(b,o,this.time))this.emit('bar',b.x,b.y);
 if(b.age-b.portalAt>.9){const i=this.board.portals.findIndex(o=>hypot(b.x-o.x,b.y-o.y)<o.r);if(i>=0){const from=this.board.portals[i],to=this.board.portals[1-i];this.emit('warp',from.x,from.y);b.x=to.x;b.y=to.y+to.r+C.ballR+2;b.vy=Math.max(140,Math.abs(b.vy));b.portalAt=b.age;this.emit('warp',to.x,to.y)}}
 for(const o of this.board.boosters)if(b.age-b.boostAt>1&&hypot(b.x-o.x,b.y-o.y)<o.r+C.ballR){b.vy=-520;b.vx+=(b.x-o.x)*7;b.boostAt=b.age;this.emit('boost',o.x,o.y)}
 // Seven physical dividers; rounded tips bounce, vertical sides guide the ball.
 for(let i=1;i<7;i++){const x=pocketX(i);if(b.y<C.dividerY-C.ballR-3)continue;if(b.y<C.dividerY){circleHit(b,{x,y:C.dividerY,r:2.5},.66)}else if(Math.abs(b.x-x)<C.ballR+2.5){const side=b.x<x?-1:b.x>x?1:(b.vx>0?-1:1);b.x=x+side*(C.ballR+2.6);if(b.vx*side<0)b.vx=-b.vx*.65}}
 if(b.y>=C.finishY){this.finish(clamp(Math.floor((b.x-C.wall)/(C.W-2*C.wall)*7),0,6));return}
 if(b.age>=C.maxFlight){this.finish(null,'timeout');return}
 if(hypot(b.vx,b.vy)<20)b.lowTime+=dt;else b.lowTime=0;if(b.lowTime>.55){b.vx+=(b.x<C.W/2?1:-1)*80;b.vy+=35;b.lowTime=0}
 }
}
return {C,Game,board,seeded,launchVelocity,pocketX,circleHit,barHit};
});
