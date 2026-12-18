
;// One local bear, no per-camp dice rolls. A food cache is a place in the world.
// Accumulate time in 0.5-second simulation steps including accelerated sleep.
(()=>{
'use strict';
const {d,seedRandom,shore}=Land,{hypot,sin,cos,min,max}=Math;
class Forage{
 constructor(seed,save){
  this.seed=seed;
  Object.assign(this,save||{x:-39,z:24,a:1.35,t:0,lag:0,leg:0,hunger:125,stop:0,visited:null,food:0})
 }
 save(){return {...this}}
 // In a late-start trial the bear may already be in its den. A warm
 // afternoon after denning must not reset its food cache visits.
 active(game){
  const t=game.trial,s=t.season;
  if(!s)return t.day<=18&&t.weather.temp>=-7;
  return (s.day??t.day)<15&&!this.denned
 }
 goal(){
  const r=seedRandom(this.seed+this.leg*1027);
  const x=this.leg%2===0?8+r()*41:-9-r()*43;
  return {x,z:Math.max(shore(x)+6,9+r()*29)}
 }
 step(dt,game){
  let t=game.trial,p=game.p,e=game.e;let msg=null;
  if(!this.active(game))return;
  const autumn=t.season?.autumn||0;
  const retiring=autumn>.63;
  if(retiring&&d(p,this)>52){this.denned=true;return}
  this.lag+=dt;
  this.bow=(this.bow||0)+((this.stop>0?1:0)-(this.bow||0))*(1-Math.exp(-dt*3.6));
  let stores=game.structures.filter(o=>o.id==='store'&&o.portions>0&&o.y-e.height(o.x,o.z)<.87);
  while(this.lag>=.5){
   this.lag-=.5;this.t+=.5;this.hunger=max(0,this.hunger-.5*(1+.38*autumn));
   if(this.stop>0){this.stop-=.5;this.speed=0;continue}
   let target=retiring?{x:this.x<0?-33:33,z:52}:this.goal(),food=null;
   if(!this.hunger&&!retiring){
    for(let o of stores){
     if(!o.portions)continue;
     if(d(o,this)<(this.visited&&d(o,this.visited)<2?39:24)&&(!food||d(o,this)<d(food,this)))food=o
    }
   }
   if(food)target=food;
   if(d(this,target)<1.18){
    if(retiring){this.denned=true;break}
    if(food){
     this.stop=8;this.hunger=422;this.visited={x:food.x,z:food.z};
     food.portions--;food.stock?.shift();food.traces=true;
     if(d(p,food)<9)msg='储物架旁传来响动，少了一份鱼';
    }
    this.leg++;continue
   }
   let dx=target.x-this.x,dz=target.z-this.z;
   if(d(this,p)<7&&p.aboard===null){
    dx+=(this.x-p.x)*8;dz+=(this.z-p.z)*8;
   }
   let a=Math.atan2(dx,-dz),moved=false;
   for(let offset of [0,.63,-.63,1.4,-1.4,2.35]){
    let turn=a+offset,x=this.x+.416*sin(turn),z=this.z-.416*cos(turn);
    if(e.height(x,z)<.12||e.depthAt(x,z)>.4||game.cove.trees.some(o=>Math.abs(o.x-x)<.48&&hypot(o.x-x,o.z-z)<.47))continue;
    if(game.structures.some(o=>['wall','shelter'].includes(o.id)&&hypot(x-o.x,z-o.z)<1.1))continue;
    this.x=x;this.z=z;this.a=turn;this.speed=1;moved=true;break
   }
   if(!moved)this.leg++
  }
  return msg
 }
 draw(m,game){
  if(!this.active(game)||d(game.p,this)>52||!Models.bear)return;
  const a=this.a,last=this.speed?(.5-this.lag)*.832:0,c=cos(a),s=sin(a);
  const x=this.x-last*s,z=this.z+last*c,y=game.e.height(x,z);
  const distance=d(game.p,this);
  const ground=(u,v)=>game.e.height(x+c*u-s*v,z+s*u+c*v)-y;
  Models.bear(m.pose(x,y,z,a),{time:game.seconds,moving:this.speed||0,forage:this.bow||0,
   ground,distance:distance*(game.r?.soft?1.45:1)});m.pose()
 }
}
window.Forage=Forage
})();



;// Snowshoe hares. Each home range keeps a stable slot across save/reload.
// Positions are metres, local -Z is forward. Brown autumn coats lighten over
// several game weeks, with dark ear tips and pale hind feet in both phases.
(()=>{
'use strict';
const {sin,cos,PI,min,max,abs,hypot,atan2}=Math;
const {seedRandom,d,clamp}=Land;
const turn=a=>atan2(sin(a),cos(a)), ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const dens=[[-2.3,-.5],[4,11],[-10,8],[-18,-3],[13,14],[-5,20],[8,29],[-29,12],
 [24,23],[34,11],[-28,34],[41,40],[-14,47],[-51,18],[12,57],[48,28],[-36,-43]];
const dayAt=g=>g.trial.day-(g.trial.hour<7?1:0);
const hinterland=[[184,16],[166,45],[151,21],[215,32],[-197,-53],[-175,-42],[140,-230],[121,-239],[75,-267],
 [311,9],[297,21],[273,28],[312,43],[-217,159],[-244,182],[-250,144],[77,204],[22,192],[-298,-11],[-334,62],[282,-276],[304,201]];
const blockSize={wall:1.15,store:.86,shelter:1.64,bed:.63,fire:.71,camera:.3};
function open(g,x,z){
 const y=g.e.height(x,z);
 if(y<.09||(g.cove.wide?!Basin.within(x,z,1):abs(x)>91||abs(z)>91)||g.relics?.reserved({x,z},.24)||g.e.depthAt(x,z)>.18)return false;
 for(const t of g.cove.trees)if(abs(t.x-x)<.42&&abs(t.z-z)<.42)return false;
 for(const b of g.cove.rocks)if(b.scale>.29&&abs(b.x-x)<b.scale+.1&&abs(b.z-z)<b.scale+.1)return false;
 for(const s of g.structures)if(abs(s.y-y)<1&&hypot(s.x-x,s.z-z)<(blockSize[s.id]||.16))return false;
 return true
}
function newHare(g,id,day,first){
 const seed=(g.trial.seed^((id+141)*75541+day*197))>>>0;
 const rnd=seedRandom(seed), landing=first&&id===0;
 let pos=null,best=Infinity;
 for(let i=0;i<48;i++){
  const a=rnd()*PI*2,r=landing?i*.037:first?1+i*.23:3+i*.27;
  const home=dens[id]||hinterland[id-dens.length];
  const x=home[0]+r*sin(a),z=home[1]+r*cos(a);
  if(!open(g,x,z)||hypot(x-g.p.x,z-g.p.z)<(first?3.5:8))continue;
  const y=g.e.height(x,z);
  let score=r*.28+3*(abs(y-g.e.height(x+.4,z))+abs(y-g.e.height(x,z+.4)));
  for(const c of g.cove.understory){
   if(abs(c.x-x)<.75&&abs(c.z-z)<.75&&c.s>.26)
    score+=max(0,.18+c.s*.76-hypot(c.x-x,c.z-z))*3
  }
  for(const n of g.cove.nodes)if(abs(n.x-x)<1&&abs(n.z-z)<1)score+=1;
  if(score<best){pos={x,z,y};best=score}
  if(best<.31||i>7&&!landing&&pos)break
 }
 if(!pos)return null;
 return {id,seed,...pos,hx:pos.x,hz:pos.z,a:landing?1.43:rnd()*PI*2,phase:rnd()*11,
  size:landing?1.045:.92+.13*rnd(),idle:landing?21:2+6*rnd(),panic:0,alert:0,
  step:0,hop:null,dead:false,fall:0}
}
// Check both the camera and player sightlines, so a third-person camera
// above a wall does not turn the wall into an interactable window.
function visible(g,eye,h){
 const x=eye[0],z=eye[2],dx=h.x-x,dz=h.z-z,dy=h.y+.19+lift(h)-eye[1];
 const l2=dx*dx+dz*dz,n=Math.ceil(Math.sqrt(l2)*3.3);
 if(l2<.01)return true;
 for(let i=1;i<n;i++){
  const u=i/n;
  if(g.e.height(x+dx*u,z+dz*u)>eye[1]+dy*u-.015)return false
 }
 const crosses=(o,r,height)=>{
  const u=((o.x-x)*dx+(o.z-z)*dz)/l2;
  if(u<=0||u>=1||eye[1]+dy*u>o.y+height)return false;
  return (x+dx*u-o.x)**2+(z+dz*u-o.z)**2<r*r
 };
 for(const t of g.cove.trees)if(abs(t.x-x)<abs(dx)+.3&&crosses(t,.19,t.h))return false;
 for(const b of g.cove.rocks)if(b.scale>.3&&abs(b.x-x)<abs(dx)+1.3&&crosses(b,b.scale*.85,b.scale*.34))return false;
 for(const o of g.structures){
  if(o.id==='wall'){
   const s=sin(o.a),c=cos(o.a),den=dz*c-dx*s;
   if(abs(den)<1e-5)continue;
   const u=((o.z-z)*c-(o.x-x)*s)/den;
   if(u>0&&u<1&&eye[1]+dy*u<o.y+1.8&&abs((x+dx*u-o.x)*c+(z+dz*u-o.z)*s)<1.1)return false
  }else if(o.id==='shelter'&&crosses(o,1.27,1.88)||o.id==='store'&&crosses(o,.72,1.42))return false
 }
 return true
}
function plan(g,h,run){
 const r=seedRandom(h.seed+313*++h.step),p=g.p,edge=hypot(h.x-h.hx,h.z-h.hz)>5;
 const a=run?atan2(h.x-p.x,p.z-h.z):edge?atan2(h.hx-h.x,h.z-h.hz):h.a;
 const goal=a+(r()-.5)*(run?.86:1.9),len=run?1.16+r()*.62:.44+r()*.54;
 for(const shift of [0,.5,-.5,1.1,-1.1,1.92,-1.92,PI]){
  const angle=goal+shift,x=h.x+sin(angle)*len,z=h.z-cos(angle)*len;
  if(hypot(x-p.x,z-p.z)<1.46||!open(g,x,z))continue;
  if(!open(g,(h.x+x)*.5,(h.z+z)*.5))continue;
  const y=g.e.height(x,z);
  if(abs(y-h.y)>len*.48)continue;
  const da=turn(angle-h.a);
  h.hop={x:h.x,z:h.z,dx:x-h.x,dz:z-h.z,a:h.a,da,
   t:-abs(da)*(run?.047:.115),duration:run?.32:.47,high:run?.193:.129};
  h.idle=run?.048:2.6+r()*5;
  return
 }
 h.idle=.55
}
function lift(h){
 if(!h.hop)return 0;
 const u=clamp(h.hop.t/h.hop.duration);
 return 4*u*(1-u)*h.hop.high
}
// Thin the former 17 simultaneous spawns to seven territories. Keep the
// landing and island, then choose one patch in each band for this seed.
function territories(g){
 const draw=seedRandom(g.trial.seed^0x337f1);
 return [0,...[[1,2,4],[3,5],[6,7,8],[9,10,11],[12,13,14,15]].map(v=>v[Math.floor(draw()*v.length)]),16,...(g.cove.wide?hinterland.map((_,i)=>i+dens.length):[])]
}
class Hares{
 constructor(g,saved){
  this.day=saved?.day??dayAt(g);
  this.sites=saved?.sites||territories(g);
  this.list=saved?.list?saved.list.map(h=>({...h,hop:h.hop?{...h.hop}:null})):
   this.sites.map(i=>newHare(g,i,this.day,true)).filter(Boolean)
 }
 save(){return {day:this.day,sites:this.sites,list:this.list.map(h=>({...h,hop:h.hop?{...h.hop}:null}))}}
 update(g,dt){
  const day=dayAt(g);
  if(day>this.day){
   this.day=day;
   this.list=this.list.filter(h=>!h.dead||h.since===day||d(h,g.p)<9);
   for(const i of this.sites)if(this.list.length<this.sites.length&&!this.list.some(h=>h.id===i)){
    const h=newHare(g,i,day,false);if(h)this.list.push(h)
   }
  }
  for(const h of this.list){
   h.y=g.e.height(h.x,h.z);
   if(h.dead){h.fall=min(1,h.fall+dt/.53);continue}
   const dist=d(h,g.p);
   if(dist>41&&!h.hop)continue;
   const alarm=dist<(g.moving?(g.sprint?5.9:2.9-.92*(g.crouch||0)):1.7);
   if(alarm)h.panic=max(h.panic,1.28);
   const aware=dist<7||h.panic>0;
   h.alert+=((aware?1:0)-h.alert)*min(1,dt*4);
   h.panic=max(0,h.panic-dt);
   if(h.hop){
    const q=h.hop;q.t+=dt;
    h.a=q.a+q.da*ease(1+q.t/(abs(q.da)*.078+.0001));
    const u=clamp(q.t/q.duration);
    h.x=q.x+q.dx*u;h.z=q.z+q.dz*u;
    h.y=g.e.height(h.x,h.z);
    if(u>=1){h.hop=null;if(dist<8&&dt<1)g.fauna?.call('hare',h,'step')}
   }else{
    h.idle-=dt;
    if(h.idle<=0||h.panic>0||g.e.depthAt(h.x,h.z)>.15)plan(g,h,h.panic>0)
   }
  }
 }
 focus(g){
  if(g.under||!g.cam)return null;
  const {eye,front}=g.cam;
  let best=null,closest=Infinity;
  for(const h of this.list){
   if(h.dead||d(h,g.p)>24)continue;
   const x=h.x-eye[0],y=h.y+.19+lift(h)-eye[1],z=h.z-eye[2];
   const depth=x*front[0]+y*front[1]+z*front[2];
   if(depth<=.15||depth>=closest)continue;
   const dist2=x*x+y*y+z*z-depth*depth;
   if(dist2>(.275+.009*depth)**2||!visible(g,eye,h))continue;
   if(g.third&&!visible(g,[g.p.x,g.floorY+1.5,g.p.z],h))continue;
   best=h;closest=depth
  }
  return best
 }
 scare(g,h){
  for(const a of this.list)if(!a.dead&&(a===h||d(a,g.p)<8||h&&d(a,h)<7)){
   a.panic=max(a.panic,1.75);a.idle=0
  }
 }
 take(g,h){
  if(!h||h.dead||!this.list.includes(h))return false;
  h.drop=lift(h);h.dead=true;h.since=dayAt(g);h.fall=0;h.hop=null;
  this.scare(g,h);return true
 }
 near(g){
  let result=null,range=2.25;
  for(const h of this.list)if(h.dead&&h.fall>=1&&d(h,g.p)<range&&abs(h.y-g.floorY)<1.35&&visible(g,[g.p.x,g.floorY+1.3,g.p.z],h)){
   result=h;range=d(h,g.p)
  }
  return result
 }
 collect(g,h){
  if(!h||this.near(g)!==h)return false;
  this.list.splice(this.list.indexOf(h),1);return true
 }
 draw(g,m,ghost,opts){
  m.pose();ghost.pose();
  const cam=g.cam,record=g.structures.find(o=>o.id==='camera'&&g.seconds-o.last>=22);
  for(const h of this.list){
   const x=h.x-cam.eye[0],z=h.z-cam.eye[2],y=h.y+.19-cam.eye[1];
   const depth=x*cam.front[0]+z*cam.front[2]+y*cam.front[1];
   let dist=hypot(x,y,z);
   if(record)dist=min(dist,d(h,record));
   if(dist>37||depth<-.7&&!record)continue;
   const detail=dist<=(g.r.soft?5:8)?2:dist<15?1:0;
   drawHare(g,h,m,ghost,opts.time,detail)
  }
  m.pose();ghost.pose()
 }
}

// Cached, joint-local mesh sections. Positions and normals share each bone's
// orthogonal basis, including the rolled resting pose on uneven ground.
const vec=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const tint=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const blend=(a,b,t)=>vec(tint(a,1-t),b,t);
const unit=v=>tint(v,1/(hypot(...v)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rot=(v,axis)=>vec(vec(tint(axis.X,v[0]),axis.Y,v[1]),axis.Z,v[2]);
function frame(parent,p,pitch=0,yaw=0,roll=0){
 const c=cos(yaw),s=sin(yaw),u=cos(pitch),v=sin(pitch),b=cos(roll),a=sin(roll);
 const right=[c,0,s],up=[-s*v,u,c*v],back=[-s*u,-v,c*u];
 const X=vec(tint(right,b),up,a),Y=vec(tint(up,b),right,-a);
 if(!parent)return {p,X,Y,Z:back};
 return {p:vec(parent.p,rot(p,parent)),X:rot(X,parent),Y:rot(Y,parent),Z:rot(back,parent)}
}
const winter=[.948,.94,.881],cream=[.902,.823,.704],brown=[.433,.332,.254],dark=[.159,.101,.076],copper=[.648,.451,.301];
const cache=new Map();
function build(detail){
 if(cache.has(detail))return cache.get(detail);
 const near=detail===2,far=!detail,ring=near?18:far?6:10;
 const parts={},rng=seedRandom(97531);
 let part;
 function begin(name){part=parts[name]=[]}
 function point(p,n,c,white=1,k=23){
  part.push(...p,...n,...c,white,far&&k===23?0:k)
 }
 function join(a,b,c,d){
  for(const v of [a,b,c,a,c,d])point(...v)
 }
 function whisker(points,width,color,normal,up=[0,1,0]){
  let prev;
  for(let j=0;j<points.length;j++){
   const t=j/(points.length-1),p=points[j],r=width*(1-t*.97);
   const v=[p,normal,color,.18,0],a=[vec(p,up,r),...v.slice(1)],b=[vec(p,up,-r),...v.slice(1)];
   if(prev)join(prev[0],prev[1],b,a);
   prev=[a,b]
  }
 }
 // Profiles go from nose toward tail. Curved surface normals come from
 // adjacent rings. Guard hairs keep the same roots throughout each hop.
 function fur(rows,samples,color,hairs){
  const mesh=rows.map(([z,h,w,r],i)=>{
   const a=rows[max(0,i-1)],b=rows[min(i+1,rows.length-1)];
   return Array.from({length:samples},(_,j)=>{
    const x=cos(2*PI*j/samples),y=sin(2*PI*j/samples);
    const p=[x*w,h+y*r,z];
    const n=w===0?[0,0,i?1:-1]:unit(cross([-w*y,r*x,0],[(b[2]-a[2])*x,b[1]-a[1]+y*(b[3]-a[3]),b[0]-a[0]]));
    const c=tint(color(y,z,x),.9+.18*rng()+.024*sin(158*z+28*x));
    return [p,n,c,.91+.09*rng()]
   })
  });
  for(let i=1;i<rows.length;i++)for(let j=0;j<samples;j++){
   const k=(j+1)%samples,a=mesh[i-1][j],b=mesh[i-1][k],c=mesh[i][k],e=mesh[i][j];
   for(const v of [a,b,c,a,c,e])point(...v);
   if(far||!hairs)continue;
   for(let t=0;t<(near?4:1);t++){
    const u=rng(),v=rng(),normal=unit(blend(a[1],c[1],u));
    const p=vec(blend(blend(a[0],b[0],u),blend(e[0],c[0],u),v),normal,.0002);
    if(part===parts.head&&(p[2]<-.084||Math.hypot(p[2]+.039,p[1]-.009)<.017))continue;
    const len=hairs*(.53+.59*rng()),side=unit(cross(normal,[.26*rng()-.13,-.36-.3*rng(),1]));
    const tip=vec(vec(p,cross(side,normal),len),normal,(.18+.34*rng())*len);
    const shade=tint(blend(a[2],c[2],v),.74+.41*rng());
    const fade=.76+.24*rng();
    point(vec(p,side,len*.055),normal,shade,fade);
    point(vec(p,side,-len*.055),normal,shade,fade);
    point(tip,normal,tint(shade,1.19),fade)
   }
  }
 }
 function oval(p,r,c,white=1,k=23,n=far?4:near?8:6){
  const rows=Math.ceil(n*.67);
  function at(i,j){
   const a=i*2*PI/n,b=PI*(j/rows-.5),v=[cos(a)*cos(b),sin(b),sin(a)*cos(b)];
   return [vec(p,v.map((s,t)=>s*r[t])),unit(v.map((s,t)=>s/r[t])),c,white,k]
  }
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
   const a=at(i,j),b=at(i+1,j),d=at(i+1,j+1),e=at(i,j+1);
   if(j)for(const v of [a,b,d])point(...v);
   if(j<rows-1)for(const v of [a,d,e])point(...v)
  }
 }
 const coat=y=>blend(blend(blend(copper,brown,ease(y+.39)),dark,.39*ease((y-.87)*9)),cream,ease((-y-.39)*2.95));
 begin('body');
 fur([[-.162,.035,0,0],[-.155,.039,.019,.026],[-.146,.043,.035,.043],[-.129,.042,.051,.065],[-.109,.031,.061,.084],
  [-.081,.023,.067,.089],[-.043,.016,.068,.091],[-.011,.015,.068,.093],[.035,.017,.073,.1],
  [.081,.015,.078,.11],[.112,.008,.078,.115],[.14,.003,.071,.106],[.166,-.003,.059,.089],
  [.186,-.008,.04,.065],[.197,-.011,.021,.039],[.203,-.012,0,0]],ring,coat,.013);
 begin('tail');
 fur([[-.019,.003,.016,.018],[.003,0,.028,.031],[.027,.008,.024,.027],[.054,.018,.005,.006]],
  far?5:9,y=>blend(cream,brown,ease(y*1.44)),.009);
 begin('head');
 const skull=[[-.097,-.019,.003,.005],[-.093,-.022,.014,.012],[-.087,-.024,.021,.017],
  [-.079,-.023,.025,.021],[-.068,-.018,.029,.027],[-.055,-.011,.035,.036],
  [-.047,-.006,.04,.042],[-.039,-.002,.044,.046],[-.028,.001,.047,.049],
  [-.013,.001,.049,.05],[.003,0,.047,.05],[.016,-.001,.042,.045],
  [.03,-.006,.032,.036],[.039,-.008,.019,.025],[.044,-.009,.003,.005]];
 const chin=(y,z)=>{
  const base=blend(copper,brown,ease(y+.36)*.82);
  const pale=max(ease((-y-.35)*3.9),ease((-z-.073)*41)*ease((.41-y)*3));
  return blend(base,cream,pale)
 };
 fur(skull,near?24:ring,chin,.006);
 // Sample the same cheek profile as the head mesh. The dark curved cornea
 // is bounded by the eyelids, whose outer rings sink into the surrounding fur.
 const eyeY=.009,eyeZ=-.039;
 function surface(y,z){
  let i=1;
  while(i<skull.length-1&&skull[i][0]<z)i++;
  const a=skull[i-1],b=skull[i],u=clamp((z-a[0])/(b[0]-a[0]));
  const h=a[1]+u*(b[1]-a[1]),r=a[3]+u*(b[3]-a[3]);
  return (a[2]+u*(b[2]-a[2]))*Math.sqrt(max(.0001,1-((y-h)/r)**2))
 }
 const ink=[.042,.027,.022],iris=[.315,.158,.066];
 begin('eyes');
 for(const side of [-1,1]){
  const levels=far?[[1.2,.0004,dark,0],[.72,.0027,ink,0],[0,.0034,ink,0]]:[
   [1.86,-.0017,brown,.91],[1.57,.0005,[.685,.5,.318],.84],[1.37,.0013,[.821,.665,.472],.85],
   [1.25,.0017,[.406,.242,.157],.36],[1.13,.0022,dark,0],[1,.0013,ink,0],
   [.93,.0016,ink,0],[.79,.0028,iris,0],[.66,.0036,[.172,.082,.035],0],
   [.58,.00395,ink,0],[.28,.00479,[.017,.015,.014],0],[0,.00496,[.014,.013,.014],0]
  ];
  const count=near?24:far?7:10;
  let last;
  for(const [k,bias,c,white] of levels){
   const row=[];
   for(let i=0;i<count;i++){
    const a=2*PI*i/count,x=cos(a),v=sin(a),cornea=k<=.93;
    const a1=x*k*.0103;
    const z=eyeZ+a1,y=eyeY+v*k*(v<0?.0077:.0082)*(1-.2*x*x)+a1*.12;
    const p=[side*(surface(y,z)+bias),y,z];
    const normal=unit([side,.32+v*k*(cornea?.83:.26),-.43+x*k*(cornea?.81:.36)]);
    const shade=cornea?(.95-.36*v+.15*sin(i*11)):(k===1.37?.78+.2*v+.04*cos(a*6):1);
    row.push([p,normal,tint(c,shade),white,cornea?25:0])
   }
   if(last)for(let i=0;i<count;i++){
    const j=(i+1)%count;
    if(k===0){for(const v of [last[i],last[j],row[i]])point(...v)}
    else join(last[i],last[j],row[j],row[i])
   }
   last=row
  }
 }
 begin('muzzle');
 // Paired whisker pads, the philtrum and a dark, slightly damp rhinarium.
 for(const side of [-1,1]){
  oval([side*.0094,-.026,-.086],[.013,.0116,.0106],[.847,.732,.584],.93,23,near?12:6);
  oval([side*.0035,-.0177,-.0956],[.005,.004,.0035],[.241,.146,.114],0,25,near?10:5);
  if(!far){
   oval([side*.004,-.018,-.0984],[.0027,.00105,.0009],ink,0,0,near?9:4);
   const snout=[0,0,-1];
   whisker([[0,-.021,-.0973],[0,-.026,-.0961],[0,-.033,-.0944],
    [side*.008,-.036,-.0927],[side*.016,-.036,-.087],[side*.022,-.034,-.082]],.00074,dark,snout,[1,.8,0]);
   if(near)for(let i=0;i<9;i++){
    const y=-.028+i*.00089,z=-.091+.0033*sin(i*3.8);
    const strand=[];
    for(let j=0;j<6;j++){
     const u=j/5;
     strand.push([side*(.017+u*(.051+.013*cos(i*3.21))),y+.003*u+(i-4)*.0041*u-.011*u*u,
      z-.013*u+.017*u*u+.015*sin(i*2.5)*u])
    }
    whisker(strand,.00021,i%3?brown:cream,snout)
   }
  }
 }
 // The buried root leaves roughly 67 mm from ear notch to the black tip.
 begin('ear');
 const ear=[[0,.008],[.016,.012],[.03,.015],[.044,.016],[.055,.0154],[.064,.0138],
  [.071,.011],[.077,.0073],[.08,.0037],[.081,.0006]];
 const n=far?6:near?20:10;
 function pinna(i,j){
  const [y,w]=ear[i],u=y/.081,a=j*2*PI/n,x=cos(a),z=sin(a),ax=abs(x);
  const tip=ease((u-.8)*9),rim=ease((ax-.65)*4);
  const depth=.002+.004*(1-u),cup=.009*sin(PI*u);
  const p=[x*w,y,.085*y+z*depth-cup*x*x+.0017*cos(6*x)*max(0,-z)*sin(u*PI)];
  const shell=z<0?blend([.582,.367,.273],[.306,.172,.13],ease((u-.26)*3.6)):brown;
  const c=blend(blend(shell,cream,rim),[.108,.081,.064],tip);
  return [p,unit([.51*x+z*x*cup*1.65/w,.08+.48*tip,z]),tint(c,.88+.15*sin(j*3.27+i*.6)),(1-tip)*(z<0?.48+.5*rim:.94)]
 }
 for(let i=1;i<ear.length;i++)for(let j=0;j<n;j++)join(pinna(i-1,j),pinna(i-1,j+1),pinna(i,j+1),pinna(i,j));
 begin('haunch');
 fur([[-.087,-.024,.008,.019],[-.074,-.022,.026,.045],[-.052,-.016,.034,.064],[-.035,-.008,.037,.078],
  [-.012,.003,.039,.087],[.012,.006,.04,.09],[.036,.012,.035,.075],[.061,.014,.022,.055],[.074,.012,.005,.025]],
  far?6:near?14:9,y=>blend(coat(y),copper,.19),.008);
 begin('rearLeg');
 fur([[-.018,.003,.006,.014],[0,-.003,.019,.024],[.03,-.019,.022,.027],[.05,-.031,.017,.022],
  [.072,-.043,.015,.017],[.086,-.044,.006,.009]],far?5:near?10:7,y=>blend(cream,copper,ease(y+.77)),.006);
 begin('foot');
 fur([[-.115,-.002,.01,.007],[-.108,-.002,.019,.012],[-.085,.002,.023,.015],[-.052,.003,.021,.015],
  [-.014,.007,.016,.018],[.006,.01,.017,.02],[.015,.01,.01,.014],[.018,.01,.001,.004]],
  far?5:near?12:8,y=>blend(cream,[.76,.65,.515],max(y,0)),.006);
 if(near)for(const i of [-1.5,-.5,.5,1.5])
  oval([i*.009,-.004,-.11+abs(i)*.003],[.006,.0085,.015],tint(cream,.95+.05*sin(i)),1,23,6);
 begin('foreleg');
 // One tapered surface from shoulder to wrist, with a softer turn at the elbow.
 const fore=[[.052,-.002,.014,.017],[.031,0,.024,.033],[.002,0,.026,.035],
  [-.021,.007,.023,.032],[-.042,.012,.018,.024],[-.057,.008,.014,.018],
  [-.077,0,.013,.015],[-.098,-.006,.012,.013],[-.109,-.008,.01,.01]];
 const step=far?5:near?12:8;
 function wrist(i,j){
  const [y,z,w,r]=fore[i],a=2*PI*j/step,x=cos(a),v=sin(a);
  return [[x*w,y,z+v*r],unit([x,.09+v*.15,v]),blend(copper,cream,ease((-y-.078)*35))]
 }
 for(let i=1;i<fore.length;i++)for(let j=0;j<step;j++)join(wrist(i-1,j),wrist(i-1,j+1),wrist(i,j+1),wrist(i,j));
 fur([[-.055,-.113,.004,.005],[-.049,-.112,.013,.009],[-.032,-.111,.016,.011],[-.014,-.109,.013,.014],
  [0,-.109,.011,.013],[.007,-.108,.005,.009]],far?5:9,y=>blend(cream,[.819,.671,.477],ease(y-.2)),.004);
 if(near)for(const i of [-1,0,1])oval([i*.0078,-.114,-.048+.003*abs(i)],[.0059,.0065,.0105],cream,.97,23,6);
 // Store a local molt offset with each vertex only once. Brown patches
 // shrink on the back and face after the broad hind feet turn white.
 const patches={};
 for(const key of Object.keys(parts)){
  const v=parts[key]=new Float32Array(parts[key]);
  const map=patches[key]=new Float32Array(v.length/11);
  const start=key==='foot'||key==='foreleg'||key==='rearLeg'?.23:key==='head'?-.12:key==='ear'?-.08:0;
  for(let i=0;i<v.length;i+=11){
   const x=v[i],y=v[i+1],z=v[i+2];
   map[i/11]=start+.067*sin(48*x+39*y+sin(85*z))+.061*sin(76*y-58*z+24*x)-(key==='body'?y:0)
  }
 }
 parts.patches=patches;
 cache.set(detail,parts);return parts
}
function drawHare(g,h,m,ghost,time,detail){
 const parts=build(detail),s=h.size;
 // Day-length proxy, independent of today's snowfall and snow melt.
 const season=g.trial.season;
 const molt=season?((season.day??g.trial.day)-8+h.phase*.23)/14:(g.trial.day-10+h.phase*.37)/24;
 const u=h.hop?clamp(h.hop.t/h.hop.duration):0;
 const hop=4*u*(1-u),bound=sin(2*PI*u),fall=ease(h.fall),alive=1-fall;
 const t=time+h.phase;
 const blink=max(ease((cos(t*1.13+.8)-.995)*200),fall);
 const snow=season?.snow||0;
 const ground=(x,z)=>window.Tracking?.ground?.(g,x,z,snow)??g.e.height(x,z);
 const height=ground(h.x,h.z);
 const liftY=h.dead?h.drop*(1-fall):lift(h);
 const dx=sin(h.a)*.14,dz=-cos(h.a)*.14;
 const slope=clamp(atan2(ground(h.x+dx,h.z+dz)-ground(h.x-dx,h.z-dz),.28),-.53,.53);
 const base=frame(null,[h.x,height+s*(.129+.003*sin(5*t)*alive-.047*fall)+liftY,h.z],slope+.122*bound,h.a,fall*1.47);
 const root={p:base.p,X:tint(base.X,s),Y:tint(base.Y,s),Z:tint(base.Z,s)};
 const breath=(.005*sin(5*t)+.012*h.alert-.026*hop)*alive;
 const nibble=ease((sin(1.07*t)-.38)*2.9)*(1-.77*h.alert)*(1-hop)*alive;
 const browse=ease((season?.snow||0)*1.78);
 const head=frame(root,[0,.089+breath-(.04-.046*browse)*nibble,-.133-.018*hop],
  ((-.93+1.06*browse)*nibble+.044*sin(3*t)+.13*h.alert)*alive-.31*fall-.175*bound,
  .19*sin(t)*alive+.08*sin(t*3.7)*alive);
 const snout=frame(head,[0,.0008*sin(19*t)*alive,-.0007*sin(17*t)*alive]);
 const p=[0,0,0],n=[0,0,0],c=[0,0,0],uv=[0,0];
 function place(part,bone){
  const vertices=parts[part],patch=parts.patches[part],{X,Y,Z}=bone;
  const upright=part==='ear'||part==='foreleg',eye=part==='eyes';
  for(let i=0;i<vertices.length;i+=11){
   const w=(molt<=-.45?0:molt>=1.4?1:ease((molt+patch[i/11]-.23)*1.95))*vertices[i+9],kind=vertices[i+10];
   let x=vertices[i],y=vertices[i+1],z=vertices[i+2];
   if(eye&&blink){
    const a=(z+.039)*.1+.009;
    y+=(a-y)*blink*(1-.91*vertices[i+9])
   }
   if(kind===25){uv[0]=eye?.9:.18;uv[1]=0}
   else if(upright){uv[0]=5.8*y;uv[1]=4.84*(x+.34*z)}
   else{
    uv[0]=5.3*z+2.84*x;
    uv[1]=4.87*y+1.17*x+z*(.35+4.6*y)
   }
   for(let k=0;k<3;k++){
    p[k]=bone.p[k]+X[k]*x+Y[k]*y+Z[k]*z;
    n[k]=(X[k]*vertices[i+3]+Y[k]*vertices[i+4]+Z[k]*vertices[i+5])/s;
    c[k]=vertices[i+6+k]*(1-w)+winter[k]*w
   }
   m.v(p,n,c,kind,uv)
  }
 }
 place('body',root);
 place('tail',frame(root,[0,-.012,.185],-.14*hop-.06*alive*sin(t*4.4)));
 place('head',head);place('eyes',head);place('muzzle',snout);
 for(const side of [-1,1]){
  const twitch=.17*max(0,sin(2.26*t+side*2.1))**8*sin(34*t+side);
  place('ear',frame(head,[side*.018,.031,.008],.32+1.02*hop+.73*fall+(.11*sin(t*2)-.15*h.alert+twitch+side*(.138-.108*hop))*alive,
   side*(.74+.16*sin(3*t)*alive),-side*(.28+.088*alive*sin(4*t+side))));
  const stride=u+side*.024*hop;
  const reach=ease(stride/.31)*(1-ease((stride-.32)/.3));
  const tuck=ease((stride-.41)/.26)*(1-ease((stride-.75)/.25));
  const knee=frame(root,[.053*side,-.021,.083],-1.31*reach+.49*tuck+.33*fall);
  place('haunch',knee);
  const ankle=frame(knee,[.004*side,-.043,-.047],.77*reach-.23*tuck-.16*fall);
  place('rearLeg',ankle);
  place('foot',frame(ankle,[0,-.051,.079],-1.98*reach-.22*tuck-.52*fall));
  place('foreleg',frame(root,[.034*side,-.007,-.096],.63*bound+.26*hop+.69*fall))
 }
 // Ground contact stays put while the hare rises, and fades at the apex.
 if(detail){
  const center=[h.x,height+.009,h.z],up=[0,1,0],ink=[.039,.026,.019],alpha=[.54*(1-.85*hop),0],zero=[0,0];
  let last;
  for(let i=0;i<=12;i++){
   const u=sin(i*PI/6)*.146,v=cos(i*PI/6)*.277;
   const x=h.x+u*cos(h.a)-v*sin(h.a),z=h.z+v*cos(h.a)+u*sin(h.a);
   const next=[x,ground(x,z)+.009,z];
   if(last){ghost.v(center,up,ink,11,alpha);ghost.v(last,up,ink,11,zero);ghost.v(next,up,ink,11,zero)}
   last=next
  }
 }
}
Hares.model=m=>drawHare({trial:{day:1},e:{height:()=>0}},{x:0,y:0,z:0,a:0,phase:.41,fall:0,alert:.8,size:1},m,{v(){}},.3,2);
window.Hares=Hares
})();



;// Small saw, shoe-level chips and a single moving crown per expedition.
// Trunks, cut faces and the hand all reference the same seeded tree section.
(()=>{
'use strict';
const {sin,cos,PI,min,max,abs,hypot,sqrt,atan2}=Math;
const {clamp,crossSection,d}=Land;
const TAU=2*PI,Y=[0,1,0];
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
const lerp=(a,b,s)=>add(a,add(b,a,-1),s);
const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>scale(a,1/max(.00001,hypot(...a)));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const rgb=x=>[(x>>16)/255,(x>>8&255)/255,(x&255)/255];
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const black=rgb(0x272a28),metal=rgb(0xb3bdc2),sheen=rgb(0xd4d9d5),iron=rgb(0x5e6565);
const orange=rgb(0xc4551f),brass=rgb(0xb88b48),brown=rgb(0x62412c);
const available=g=>!g.swim&&!g.rod&&!g.plan&&!g.p.climb&&g.p.aboard===null&&!g.shelter?.duck;
const grounded=g=>available(g)&&!g.jumping&&!(g.yvel>0);
function target(g){
 const p=g.p;
 if(!grounded(g)||p.pitch>.46||p.pitch< -1.18)return null;
 let best=null,score=Infinity;
 const sx=sin(p.a),cx=cos(p.a);
 for(const t of g.cove.localTrees||g.cove.trees){
  const x=t.x-p.x,z=t.z-p.z;
  if(abs(x)>2.35||abs(z)>2.35||abs(t.y-g.floorY)>1)continue;
  const r=hypot(x,z),depth=x*sx-z*cx,off=abs(x*cx+z*sx);
  if(r>2.35||depth<=0||off>min(.65,.19+.19*depth))continue;
  const sight=g.cam.eye[1]+(depth+(g.third?3.73*cos(p.pitch):0))*Math.tan(p.pitch)-t.y;
  if(sight<-.45||sight>t.h)continue;
  const weight=r+off*2.4;
  if(weight<score){best=t;score=weight}
 }
 return best
}
function start(g){
 const trial=g.trial;
 if(g.task||trial.end||g.rod||g.plan)return false;
 if(!grounded(g)){UI.toast('站在树旁的地面上再伐木');return false}
 const o=target(g);
 if(!o){UI.toast('靠近白桦或云杉，对准树干');return false}
 const cut=crossSection(o),labor=trial.labor('wood')*3;
 if(trial.energy<labor){UI.toast('伐木还需要 '+labor+' 体力，先休息一下');return false}
 const a=atan2(cut.x-g.p.x,g.p.z-cut.z),folding=trial.has('saw');
 const strokes=(folding?5:8)+(o.h>13?1:0);
 const period=folding?.53:.58,duration=.6+strokes*period+.47;
 g.task={id:'chop',t:0,duration,o,cut,at:[cut.x,cut.y,cut.z],period,strokes,labor,beat:-1,
  side:[cos(a),0,sin(a)],front:[sin(a),0,-cos(a)]};
 g.hudTime=0;return true
}
const focused=q=>smooth(q.t/.48)*smooth((q.duration-q.t)/.43);
function camera(g){
 const q=g.task;
 if(q?.id!=='chop')return;
 const cam=g.cam,u=focused(q);
 const eye=add(add(q.at,q.front,-.71),Y,.37);
 const front=unit(lerp(cam.front,unit(add(q.front,Y,-.41)),u));
 const side=unit(cross(front,Y));
 g.third=false;
 g.cam={...cam,eye:lerp(cam.eye,eye,u),front,side,up:cross(side,front),fov:cam.fov*(1-u)+1.46*u,clearDepth:1.12}
}
function finish(g,q){
 const o=q.o,t=g.trial;
 if(t.end||!grounded(g)||d(o,g.p)>2.4||t.energy<q.labor){
  UI.toast('伐木中止，未消耗体力');return false
 }
 const parts=g.cove.fell(o);if(!parts)return false;
 Quiver.dislodge(g,o,1.2);
 // The fall is cosmetic after this point. Saving here can never duplicate
 // a reward, even if the tab closes before the crown touches the ground.
 t.spend(q.labor);
 const wood=o.h>=12?3:2,twig=o.birch?1:2;
 t.bag.wood+=wood;t.bag.twig+=twig;g.page.found++;
 const msg='伐倒'+(o.birch?'白桦':'云杉')+' · 杆材 +'+wood+'　柴 +'+twig;
 t.note(msg);UI.toast(msg);
 const a=atan2(q.front[0],-q.front[2])+(o.serial%2?1:-1)*.58;
 const nx=sin(a),nz=-cos(a);
 let slope=-.7;
 for(let r=1;r<=o.h*.94;r+=.6){
  const h=g.e.height(o.x+nx*r,o.z+nz*r)-o.y;
  slope=max(slope,(h-q.cut.r*.48)/r)
 }
 g.treeFall={parts,o,nx,nz,cut:q.cut,angle:PI/2-atan2(min(.81,slope),1),age:0,span:1.07+.027*o.h};
 Sounds.effect('fall');UI.save(false);return true
}
function fall(g,dt){
 const f=g.treeFall;
 if(!f)return;
 const {parts,o,nx,nz,cut,angle,span}=f;
 f.age+=dt;
 if(f.landed){
  // Let the landing settle in view. Retire the temporary mesh only when
  // the player has walked away, turned around, or started another tree.
  const p=g.p,behind=(cut.x-p.x)*sin(p.a)-(cut.z-p.z)*cos(p.a);
  if(d(p,o)>19||f.age>span+1&&(behind<-.5&&nx*sin(p.a)-nz*cos(p.a)<0||g.task?.id==='chop')){
   g.treeFall=null;g.cove.clearCrown()
  }
  return
 }
 const u=clamp(f.age/span),bounce=clamp((f.age-span)/.36);
 const tilt=angle*(.125*u+.875*u*u)-.044*sin(PI*bounce)*(1-bounce);
 const s=sin(tilt),c=cos(tilt),slip=smooth((u-.56)/.44),push=slip*(cut.r*2+.12);
 const sink=slip*(cut.y-g.e.height(cut.x+nx*push,cut.z+nz*push)-cut.r*.87);
 for(const {v,original:a} of parts){
  for(let i=0;i<a.length;i+=12){
   const h=a[i+1]-cut.y,r=(a[i]-cut.x)*nx+(a[i+2]-cut.z)*nz;
   const shift=h*s+r*(c-1)+push;
   v[i]=a[i]+nx*shift;v[i+1]=cut.y+h*c-r*s-sink;v[i+2]=a[i+2]+nz*shift;
   // Card normals encode the root for LOD. Only rotate true wood normals.
   if(a[i+11]%32!==4){
    const y=a[i+4],d=a[i+3]*nx+a[i+5]*nz,k=y*s+d*(c-1);
    v[i+3]=a[i+3]+k*nx;v[i+4]=y*c-d*s;v[i+5]=a[i+5]+k*nz
   }
  }
 }
 g.cove.moveCrown();
 if(bounce>=1)f.landed=true;
 if(f.landed||!f.shadow||f.age-f.shadow>.14){g.r.dirty=true;f.shadow=f.age}
}
function update(g,dt){
 if(g.treeFall)fall(g,dt);
 const q=g.task;
 if(q?.id!=='chop')return;
 if(!grounded(g)||d(q.o,g.p)>2.4||g.trial.end){g.task=null;return}
 const n=Math.floor((q.t-.59)/q.period);
 if(n>=0&&n<q.strokes&&q.beat<n){q.beat=n;Sounds.effect('cut')}
}
function saw(m,grip,folding){
 const {at,axis,out}=grip;
 const edge=scale(out,-1),normal=cross(axis,edge);
 const point=(x,y=0,z=0)=>add(add(add(at,axis,x),edge,y),normal,z);
 const band=(x,r,a,s,col,k=18)=>m.pole(point(x),point(a),r,s,col,12,k);
 band(-.113,.019,.112,.02,black,15);
 band(-.118,.025,-.082,.021,folding?orange:brown,15);
 band(-.12,.021,-.116,.024,iron);
 band(.069,.021,.127,.024,folding?orange:brown,15);
 for(const x of [-.081,.062,.112])band(x,.022,x+.004,.022,black);
 const pivot=(y,z)=>point(.115,y,z);
 m.pole(pivot(0,-.023),pivot(0,.023),.012,.012,black,14,18);
 m.pole(pivot(0,-.025),pivot(0,.025),.008,.008,brass,10,18);
 const length=folding?.51:.44;
 const rail=(s,y)=>point(.118+length*s,y*(1-.52*s*s)-.004*sin(s*PI));
 const n=folding?39:32;
 for(let i=0;i<n;i++){
  const a=i/n,b=(i+1)/n;
  m.quad(rail(a,-.029),rail(b,-.029),rail(b,.012),rail(a,.012),metal,18);
  m.quad(rail(a,.012),rail(b,.012),rail(b,.018),rail(a,.018),iron,18);
  m.tri(rail(a,.018),rail(b,.018),rail(a+.76/n,.028),i%2?sheen:metal,18)
 }
}
function chips(m,q,t,progress){
 const {at,side,front}=q,r=q.cut.r;
 const spread=sqrt(max(0,1-(progress*1.77-.94)**2));
 for(let i=0;i<42;i++){
  const delay=i*.069,life=.27+.14*(.5+.5*sin(i*29.67)),a=(t+delay)%life;
  const alpha=min(1,(t-a)*16,1-a/life);
  if(alpha<=0)continue;
  const sign=i%3?1:-1,size=(.004+.006*abs(cos(i*14)))*alpha;
  const x=sign*(r*spread+a*(.17+.66*abs(cos(i*5))));
  const z=r*(progress*1.77-.94)+a*(sin(i*9)*.4-.44);
  const p=add(add(add(at,side,x),front,z),Y,(.41+.57*sin(i*3))*a-4.9*a*a);
  const u=add(scale(side,cos(i+a*21)*size),Y,sin(i+a*21)*size);
  m.tri(add(p,u,-1),add(p,u),add(p,front,size*.84),i%4?[.97,.76,.46]:[.53,.34,.17])
 }
}
function action(g){
 if(!available(g)||g.task)return;
 const at=[.293,.866-.43*(g.crouch||0)+.036*sin(g.gait)*(g.moving||0),-.167-.13*(g.crouch||0)];
 return {arm:s=>s===1?{at,axis:[0,-.6,-.8],out:[0,.8,-.6],radius:.019}:null}
}
function draw(g,m,ghost,opts){
 const q=g.task?.id==='chop'?g.task:null;
 if(!q&&(g.tool!=='saw'||!available(g)||g.task))return;
 const folding=g.trial.has('saw'),cam=g.cam;
 if(g.third&&!q){
  const arm=(opts.action||action(g))?.arm?.(1);
  if(arm){
   saw(m.pose(g.p.x,g.floorY+(g.jumping||0),g.p.z,g.p.a),arm,folding);
   m.pose()
  }
  return
 }
 m.pose();
 const sway=sin(g.gait||0)*(g.moving||0)*.023;
 const view=(x,y,z)=>add(add(scale(cam.side,x),cam.up,y),cam.front,z);
 let at=add(cam.eye,view(.213+sway,-.172+sway+.006*sin(2*g.seconds),.44));
 let axis=unit(view(-.39,.49,.74)),out=unit(view(.37,.68,-.42));
 if(q){
  const reach=focused(q),t=clamp(q.t-.6,0,q.period*q.strokes),progress=t/(q.period*q.strokes);
  const stroke=cos(t*TAU/q.period);
  const moving=add(add(q.at,q.side,max(.374,q.cut.r+.187)+.079*stroke),q.front,q.cut.r*(progress*1.77-.94)-.019);
  at=lerp(at,moving,reach);
  axis=unit(lerp(axis,scale(q.side,-1),reach));out=lerp(out,scale(q.front,-1),reach);
  if(reach>.9)chips(m,q,t,progress)
 }
 out=unit(add(out,axis,-dot(axis,out)));
 Fishing.hand(m,1,at,axis,out,.019,add(cam.eye,view(.4,-.405,.08)),Fishing.coat(opts));
 saw(m,{at,axis,out},folding)
}
window.Lumber={target,start,camera,update,finish,draw,action};
})();



;// The fire, both cuffs, the spit and the food share a single world pose.
// +X runs along the fire, +Z faces the seated player. Distances are metres.
(()=>{
'use strict';
const {cos,sin,atan2,hypot,PI,min,max,abs,sqrt,floor}=Math,TAU=PI*2;
const up=[0,1,0],clamp=x=>min(1,max(x,0)),fract=x=>x-floor(x);
const ease=(x,a,b)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const lerp=(a,b,k)=>a+(b-a)*k;
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const mix=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
const unit=v=>{const r=1/max(.000001,hypot(...v));return [r*v[0],r*v[1],r*v[2]]};
const cross=([x,y,z],[s,t,u])=>[y*u-z*t,z*s-x*u,x*t-y*s];
const turn=(a,b,k)=>a+k*atan2(sin(b-a),cos(b-a));
const shade=(c,q)=>[c[0]*q,c[1]*q,c[2]*q];
const rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
const soot=rgb(0x180f0b),pale=rgb(0xc19761),twine=rgb(0x725039);
const active=t=>t?.o&&(t.id==='cook'||t.id==='grill'||t.id==='sear');
const progress=t=>clamp(t.t/t.duration);
const crouching=u=>ease(u,0,.138)-ease(u,.865,1);
const rotate=(v,a)=>[cos(a)*v[0]-sin(a)*v[2],v[1],sin(a)*v[0]+cos(a)*v[2]];
function direction(g,f){
 const dx=f.x-g.p.x,dz=f.z-g.p.z;
 return hypot(dx,dz)<.025?g.p.a:atan2(dx,-dz)
}

// Keep the simulation view untouched. Zoom in to the hands or orbit into a
// three-quarter view past the fire, then unwind to the live view.
function camera(g,cam){
 const t=g.task;
 if(!active(t))return cam;
 const u=progress(t),k=crouching(u);
 if(k===0)return cam;
 const f=t.o,yaw=direction(g,f),world=v=>add([f.x,f.y,f.z],rotate(v,yaw));
 const third=g.third,inspection=ease(u,.72,.86);
 const close=world(third?[-1.17-.16*u,1.302,-.948+.204*u]:[.008*sin(u*7),1.153+.022*inspection,.922-.044*sin(u*PI)]);
 const eye=mix(cam.eye,close,k);
 if(third&&!g.steady){
  const arc=rotate([-1.68,.19,0],yaw);
  for(let j=0;j<3;j++)eye[j]+=arc[j]*sin(k*PI)
 }
 eye[1]=max(eye[1],g.e.height(eye[0],eye[2])+.18);
 const target=world(third?[0,.728+.076*inspection,.382]:[0,.658+.164*inspection,.205+.205*inspection]);
 const [dx,dy,dz]=third?add(mix(add(cam.eye,cam.front,3.74),target,k),eye,-1):add(target,close,-1);
 const a=turn(atan2(cam.front[0],-cam.front[2]),atan2(dx,-dz),third?1:k);
 const b=lerp(Math.asin(max(-1,min(1,cam.front[1]))),atan2(dy,hypot(dx,dz)),third?1:k);
 const front=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)],side=[cos(a),0,sin(a)];
 const aspect=(window.innerWidth||1280)/(window.innerHeight||720);
 const zoom=third?min(1.91,1.58*aspect):min(2.18-.24*inspection,aspect*1.34);
 return {...cam,eye,front,side,up:cross(side,front),fov:lerp(cam.fov,zoom,k),clearDepth:lerp(cam.clearDepth,1.78,k)}
}

function pose(g,ground){
 const t=g.task,f=t.o,u=progress(t),p=g.p;
 const crouch=crouching(u);
 const a=direction(g,f),origin=mix([p.x,ground,p.z],add([f.x,f.y,f.z],rotate([0,0,.88],a)),crouch);
 const yaw=turn(p.a,a,crouch);
 const lay=ease(u,.105,.245)-ease(u,.715,.868);
 const raise=ease(u,.015,.106)-ease(u,.885,.982);
 const turn1=ease(u,.294,.408),turn2=ease(u,.562,.688);
 const flip=sin(PI*turn1)+sin(PI*turn2);
 const roll=-.54+.105*sin(u*23)+PI*(turn1+turn2);
 const axis=unit([1,.042*sin(u*12)+.074*flip,.17*sin(u*10)-.062*lay]);
 const high=unit(cross([0,0,1],axis)),out=cross(axis,high);
 const lift=add(shade(high,cos(roll)),out,sin(roll)),face=cross(axis,lift);
 const center=[.014*sin(12*u),.807+.063*raise-.19*lay+.068*flip+.011*sin(u*32),-.143-.267*raise-.218*lay+.025*flip];
 const along=x=>add(center,axis,x);
 const twist=.42*sin(TAU*(turn1+turn2));
 const action={
  lean:.12+.39*crouch,hip:[0,.938-(g.third?.316:.526)*crouch,(g.third?.035:.175)*crouch],
  arm:s=>({at:along(.316*s),axis:shade(axis,-s),radius:.014,
    out:[.035*s,1-raise*1.55+twist,.17+.83*raise],
    elbow:g.third?undefined:add(along(.316*s),[.115*s,-.259,.288])})
 };
 return {u,origin,yaw,center,axis,lift,face,along,action,lay}
}

// In first person only draw the two articulated sleeves. Both views use the
// player's actual gloves, colours and armature, without moving the save point.
function player(g,m,opts,ground=g.floorY){
 if(!active(g.task))return false;
 const {origin,yaw,action}=pose(g,ground);
 Models.player(m.pose(...origin,yaw),{...opts,moving:0,action,armsOnly:!g.third});
 m.pose();
 return true
}

function strip(m,a,b,c,d){
 for(const v of [a,b,c,a,c,d])m.v(...v)
}

// The body and the material transition use the same UVs. Heat first
// reaches thin edges; lines are anchored to the surface as the spit turns.
function perch(m,hot){
 const profile=[
  [-.215,-.012,.007,.008],[-.192,-.008,.024,.017],[-.158,-.003,.041,.026],
  [-.124,.003,.058,.034],[-.066,.008,.063,.038],[-.022,.009,.062,.035],
  [.042,.007,.048,.028],[.081,.005,.033,.019],[.119,.003,.017,.013],[.144,.001,.014,.011]
 ];
 let prev;
 for(let i=0;i<=90;i++){
  const j=min(8,floor(i/10)),[x,y,h,w]=profile[j].map((a,n)=>lerp(a,profile[j+1][n],i/10-j));
  const row=[];
  for(let l=0;l<=22;l++){
   const a=l*TAU/22,s=sin(a),c=cos(a);
   const q=sin(x*132+s*1.12+.21*sin(8*s));
   const bar=ease(q,.35,.88)*ease(s,-.61,-.06)*ease(x,-.148,-.11);
   const cut=abs(fract((x+.009)*17.5-.28*s+.023*sin(s*11))-.5);
   const score=(1-ease(cut,.02,.098))*ease(x,-.153,-.098)*(1-ease(x,.081,.12));
   const middle=mix(rgb(0xe0d3b4),rgb(0xaba643),ease(s,-.76,.13));
   let color=mix(middle,rgb(0x364427),ease(s,-.04,.97));
   if(hot){
    color=mix(rgb(0xe9b269),rgb(0x7b3920),ease(s,-.83,1));
    color=mix(color,soot,.88*score+.25*bar+.21*abs(s)**9)
   }else color=mix(color,rgb(0x152b1b),bar*.83);
   const d=.55+.045*sin(190*x+21*s)+.059*cos(x*481+45*s)+.14*max(0,s);
   const depth=w*c*(1-.09*score+.015*sin(x*131+13*s));
   const normal=unit([min(.37,max(-.62,3.5*x)),s*w/h,c]);
   row.push([[x,y+h*s,depth],normal,shade(color,d),15,[x*4,a*.14]]);
   if(l&&prev)strip(m,prev[l-1],prev[l],row[l],row[l-1])
  }
  prev=row
 }
 const fin=(n,start,end,warm)=>{
  let last;
  const color=hot?rgb(0x61311c):warm?rgb(0xaf501a):rgb(0x716e35);
  for(let i=0;i<=n*2;i++){
   const u=i/(n*2),a=start(u),b=end(u),row=[];
   for(let j=0;j<=4;j++){
    const v=j/4,p=mix(a,b,v*(i%2?.934:1));
    p[2]+=.002*sin(21*u+v)*v;
    row.push([p,[0,.4,.91],shade(color,.52+.19*v+.1*cos(6*u)),21,[i*.5,v]]);
    if(i&&j)strip(m,last[j-1],last[j],row[j],row[j-1])
   }
   last=row
  }
 };
 fin(23,u=>[.127,.026*(u-.5),0],u=>[.188+.041*abs(2*u-1)**1.64,.098*(u-.5),.002],false);
 fin(12,u=>[-.114+.107*u,.046,0],u=>[-.106+.121*u,.072+.036*sin(PI*u**.76)-.021*u,0],false);
 fin(11,u=>[.004+.087*u,.027,0],u=>[.012+.091*u,.067+.016*sin(PI*u)-.033*u,0],false);
 fin(9,u=>[.018+.05*u,-.021,0],u=>[.035+.05*u,-.07+.025*u,0],true);
 for(const s of [-1,1]){
  fin(8,u=>[-.105+.032*u,-.038,s*.017],u=>[-.074+.032*u,-.082+.013*u,s*.025],true);
  fin(10,u=>[-.13+.009*u,.008-.021*u,s*.033],u=>[-.055-.017*u,-.013-.032*u,s*.041],true);
  const eye=[-.164,.009,s*.026];
  m.oval(eye,[.011,.011,.004],hot?twine:pale,14,6);
  m.oval(add(eye,[0,0,s*.002]),[.008,.008,.005],hot?rgb(0x695548):rgb(0x101817),12,6);
  m.oval(add(eye,[-.002,.003,s*.007]),[.0016,.0016,.0008],pale,6,3,8);
  let last;
  for(let j=0;j<=10;j++){
   const v=j/10,p=[-.13+.013*sin(v*PI),.039-.078*v,s*(.024+.011*sin(PI*v))];
   if(j)m.pole(last,p,.0016,.001,soot,4);
   last=p
  }
  m.pole([-.211,-.014,.007*s],[-.178,-.011,.022*s],.0016,.001,soot,5)
 }
}

function portions(m,hot){
 const signed=a=>Math.sign(a)*abs(a)**.62;
 for(let b=0;b<4;b++){
  const x=(b-1.5)*.097,r=.052+.011*sin(2*b);
  let prev;
  for(let i=0;i<=24;i++){
   const u=i*PI/24,row=[];
   for(let j=0;j<=24;j++){
    const a=j*TAU/24,s=signed(sin(a)),c=signed(cos(a));
    const l=signed(-cos(u)),swell=signed(sin(u))*(.94+.13*sin(a*3+b+u)+.065*sin(3*u+4*a)+.145*l*cos(4*b));
    const v=swell*r*(hot?.89:1);
    const p=[x+.046*l+v*(.19*s*sin(b*4.2)+.12*c*cos(2*b)),s*v+.008*sin(2*b+u),c*v-.009*cos(3*b+u)];
    const fat=ease(.86*c-.31*s+.23*sin(3*u+b),.84,.99);
    const line=abs(sin(4.11*l+1.84*s+2*b+.14*sin(14*a)));
    const char=(1-ease(line,.056,.48))*(.55+.38*sin(u));
    let col=mix(hot?rgb(0xc56532):rgb(0xbd5254),hot?rgb(0xf4b458):rgb(0xf4d1ab),fat);
    if(hot)col=mix(col,soot,.82*char+.11*abs(c)**6);
    const d=.59+.21*sin(6*a+2*b+u)*cos(11*u)+.085*cos(17*u+4*a)+.11*max(0,s);
    row.push([p,unit([-cos(u),sin(a)*sin(u),cos(a)*sin(u)]),shade(col,d),15,[u*.196,a*.22]]);
    if(j&&prev)strip(m,prev[j-1],prev[j],row[j],row[j-1])
   }
   prev=row
  }
 }
}

const baked={};
function food(m,p,meat,species){
 const key=meat?'meat':species||'perch';
 if(!baked[key])baked[key]=[0,1].map(h=>{
  const model=new Mesh(true);
  if(key==='pike'||key==='bass'){
   Shoals.model(model.pose(0,0,0,-PI/2),key,{length:key==='bass'?.405:.48,close:true,moving:0,cooked:!!h})
  }else (meat?portions:perch)(model,h);
  return model.a.data.slice(0,model.a.length)
 });
 const [raw,cooked]=baked[key],{axis,lift,face,center,u}=p;
 const pt=[],n=[],c=[],uv=[];
 for(let i=0;i<raw.length;i+=12){
  const rate=ease(u+.48*abs(raw[i+1])-.025*sin(raw[i]*123),.215,.79);
  for(let j=0;j<3;j++){
   pt[j]=center[j]+axis[j]*raw[i]+lift[j]*lerp(raw[i+1],cooked[i+1],rate)+face[j]*lerp(raw[i+2],cooked[i+2],rate);
   n[j]=axis[j]*raw[i+3]+lift[j]*raw[i+4]+face[j]*raw[i+5];
   c[j]=lerp(raw[i+6+j],cooked[i+6+j],rate)
  }
  uv[0]=raw[i+9];uv[1]=raw[i+10];
  m.v(pt,n,c,rate<.46?raw[i+11]:cooked[i+11],uv)
 }
}

function vapour(g,m,ghost,p){
 const {u,lay,yaw,origin,center}=p,cam=g.cam;
 const strength=ease(u,.21,.36)-ease(u,.86,.98);
 if(strength<=0)return;
 const world=v=>add(origin,rotate(v,yaw));
 const t=g.task.t,time=g.seconds,wind=g.trial.weather.wind;
 const mote=(point,col,a)=>ghost.v(point,up,col,11,[a,0]);
 const steam=[.94,.884,.784];
 for(let i=0;i<18;i++){
  const f=fract(i*.3367+t*(.94+.07*cos(i))),r=.013+f*.062;
  const base=world(add(center,[.145*sin(i*8.5),.033,0]));
  const c=add(base,[f*(.21*wind+.035*sin(i+7*f)),f*.242,f*.033*cos(i+3*f)]);
  const opacity=strength*sin(f*PI)*(.14-.084*f);
  let last;
  for(let j=0;j<=9;j++){
   const a=j*TAU/9,v=add(add(c,cam.side,r*cos(a)),cam.up,r*sin(a)*1.48);
   if(j){mote(c,steam,opacity);mote(last,steam,0);mote(v,steam,0)}
   last=v
  }
 }
 if(lay<.56)return;
 for(let i=0;i<3;i++){
  const a=fract(t*.92+i*.367),h=.56-a*a*1.93;
  const x=.139*sin(9*i+floor(.92*t+i*.367));
  if(h>.108){
   const v=world(add(center,[x,h-.62,0]));
   m.oval(v,[.003,.005+.019*a,.003],pale,5,3,18)
  }else{
   for(let j=0;j<6;j++){
    const v=(a-.48),b=world([x+.36*v*sin(8*j),.185+v*(1.7+.64*sin(j*4)-4.87*v),-.63+.36*v*cos(j*7)]);
    const c=add(b,[.01*sin(j*8),.033-.12*v,.013*cos(j*7)]);
    const col=[1,.61+.28*sin(time*8+i),.14];
    mote(add(b,cam.side,.003),col,.86);mote(add(b,cam.side,-.003),col,.88);mote(c,col,0)
   }
  }
 }
}

function draw(g,m,ghost,opts){
 if(!active(g.task))return;
 if(!g.third)player(g,m,opts);
 const p=pose(g,g.floorY),{origin,yaw,along}=p;
 m.pose(...origin,yaw);
 // Charring on the exposed branch and twine at the two grips.
 m.pole(along(-.418),along(.409),.012,.014,twine,10);
 m.pole(along(-.261),along(.259),.0127,.0139,rgb(0x492918),11);
 for(const s of [-1,1]){
  m.pole(along(.258*s),along(.37*s),.014,.014,rgb(0x39251c),12,15);
  for(const k of [.26,.265,.27,.37,.375,.38])
   m.pole(along(s*k),along(s*(k+.0037)),.015,.015,pale,10,17);
 }
 food(m,p,g.task.id!=='cook',g.trial.creel?.[0]);
 m.pose();ghost.pose();
 vapour(g,m,ghost,p);
}
window.Roast={camera,player,draw};
})();



;// Skeletal study of a white-tailed buck for the field guide. Coordinates
// belong to the same articulated frames as the hide, including the scaled
// long axis of each limb segment. Only the guide requests this geometry.
(()=>{
'use strict';
const {min,max,sin,cos,hypot,abs,PI}=Math;
const TAU=2*PI;
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>mul(v,1/(hypot(...v)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const ivory=[.815,.74,.598],enamel=[.965,.925,.812],joint=[.646,.542,.406],recess=[.388,.303,.217];
const sides=[-1,1];
function part(m,name,b,s,rear){
 if(!['face','neck','tail','shoulder','haunch','shank','cannon','foot'].includes(name))return;
 const P=(x,y,z)=>add(add(add(b.p,b.X,x),b.Y,y),b.Z,z);
 // Swept sections are [x,y,z,lateral radius,depth,shade]. Tangents are
 // calculated after posing, keeping condyles smooth even on a flexed leg.
 function sweep(sections,n=8,color=ivory,across=b.X,closed=false){
  const l=sections.length,prev=i=>closed?(i+l-1)%l:max(0,i-1),next=i=>closed?(i+1)%l:min(l-1,i+1);
  const centers=sections.map(a=>P(a[0],a[1],a[2]));
  const rows=sections.map((q,i)=>{
   const axis=unit(sub(centers[next(i)],centers[prev(i)]));
   const side=abs(dot(axis,across))>.95?b.Z:across;
   const v=unit(cross(axis,side)),u=unit(cross(v,axis));
   const r=q[3],d=q[4]??r;
   return Array.from({length:n},(_,j)=>{
    const angle=j*TAU/n;
    const p=add(add(centers[i],u,cos(angle)*r),v,sin(angle)*d);
    const uv=[p[2]+p[0]*.71,p[1]+p[0]*.39];
    return [p,null,mul(color,(q[5]??1)*(.978+.035*sin(angle*3+i*.19))),27,uv]
   })
  });
  for(let i=0;i<l;i++)for(let j=0;j<n;j++){
   const circum=sub(rows[i][(j+1)%n][0],rows[i][(j+n-1)%n][0]);
   const along=sub(rows[next(i)][j][0],rows[prev(i)][j][0]);
   rows[i][j][1]=unit(cross(circum,along))
  }
  for(let i=closed?0:1;i<l;i++)for(let j=0;j<n;j++){
   const k=(j+1)%n,a=rows[prev(i)],d=rows[i];
   for(const v of [a[j],a[k],d[k],d[k],d[j],a[j]])m.v(...v)
  }
  if(!closed)for(const i of [0,l-1]){
   const q=sections[i],axis=unit(sub(centers[i],centers[i?i-1:1]));
   const pole=add(centers[i],axis,.37*min(q[3],q[4]??q[3]));
   const row=rows[i],tip=[pole,axis,mul(color,q[5]??1),27,row[0][4]];
   for(let j=0;j<n;j++){
    const k=(j+1)%n;
    m.v(...row[i?j:k]);m.v(...row[i?k:j]);m.v(...tip)
   }
  }
 }
 // Approximate rounded joint surfaces with polar caps, rather than flat ends.
 function knob(x,y,z,r,h,d,color=ivory,n=8){
  const a=[];
  for(let i=0;i<=5;i++){
   const t=(i/5-.5)*PI,k=max(.001,cos(t));
   a.push([x,y+h*sin(t),z,k*r,k*d,.95+.06*sin(t)])
  }
  sweep(a,n,color)
 }
 if(name==='face'){
  // Occiput, rounded braincase and narrow frontal table between the orbits.
  sweep([[0,.005,.088,.001,.001],[0,.005,.08,.024,.018,.78],
   [0,.017,.061,.046,.04],[0,.019,.035,.057,.052],[0,.02,.006,.055,.055],
   [0,.027,-.019,.044,.046],[0,.034,-.043,.029,.027],[0,.032,-.075,.023,.019],
   [0,.026,-.089,.021,.014],[0,.021,-.105,.009,.009]],16);
  sweep([[0,.053,.061,.004],[0,.064,.038,.008],[0,.071,.013,.005],[0,.07,-.02,.001]],7);
  // Palate and the thin septum are visible up inside the nasal aperture.
  sweep([[0,-.016,-.055,.039,.011],[0,-.023,-.082,.034,.009],
   [0,-.026,-.113,.031,.008],[0,-.03,-.138,.022,.005],[0,-.034,-.156,.015,.003]],12);
  sweep([[0,.006,-.086,.004,.021],[0,0,-.117,.003,.026],
   [0,-.007,-.145,.0015,.018],[0,-.004,-.171,.001,.005]],8,joint);
  // Nasal bones end above the open nasal cavity. The paired premaxillae
  // carry no upper incisors. Each half of the lower jaw has four cutting teeth.
  for(const sign of sides){
   const S=(x,y,z,r,d,a)=>[sign*x,y,z,r,d,a];
   // The two beams on the live animal have slightly different pitches.
   const seat=(.03+.05*sign)*.072;
   sweep([S(.019,.049,.008,.014),S(.031,.056,.012,.02),S(.038,.065,.015+seat,.023),
    S(.042,.072,.016+seat,.025,.025,.89),S(.046,.078,.017+seat,.023,.023),
    S(.048,.081,.017+seat,.017,.017)],14);
   sweep([S(.007,.05,-.039,.008,.006),S(.012,.042,-.067,.014,.013),
    S(.013,.033,-.095,.014,.012),S(.011,.022,-.128,.014,.009),
    S(.009,.01,-.166,.011,.006),S(.008,.002,-.187,.008,.004),S(.006,-.003,-.2,.001,.001)],10);
   // A true, open orbital rim backed by the recessed inner wall.
   const orbit=[];
   for(let i=0;i<22;i++){
    const u=cos(i*TAU/22),v=sin(i*TAU/22);
    orbit.push(S(.059+.011*u+.003*v,.014+.029*v+.002*u,-.058+.031*u,
      .006+.003*max(0,v),.005+.004*max(0,v),.96+.1*v))
   }
   sweep(orbit,8,ivory,b.X,true);
   const wall=[];
   for(const [x,h,d,t] of [[.022,.016,.014,.7],[.031,.024,.024,.82],[.039,.03,.029,1.12],[.044,.031,.031,1.39]])
    wall.push(S(x,.014,-.057,h,d,t));
   sweep(wall,18,recess,b.Y);
   sweep([S(.027,.051,-.008,.017),S(.045,.049,-.024,.019,.014),
    S(.055,.045,-.047,.014,.011),S(.046,.037,-.073,.012,.009),
    S(.032,.029,-.087,.01,.009),S(.017,.013,-.102,.007)],12);
   sweep([S(.031,.028,-.064,.009,.016),S(.041,.014,-.08,.008,.02),
    S(.041,-.006,-.087,.009,.021),S(.039,-.021,-.086,.012,.017)],10);
   // The zygomatic arch frames the opening behind the jaw joint.
   sweep([S(.04,-.008,.044,.009),S(.052,-.012,.035,.01,.009),
    S(.063,-.013,.016,.011,.007),S(.069,-.011,-.012,.009,.006),
    S(.068,-.014,-.042,.008,.009),S(.059,-.016,-.066,.01,.012),
    S(.041,-.021,-.086,.012,.015)],10);
   sweep([S(.035,-.018,-.032,.009,.012),S(.041,-.026,-.062,.018,.012),
    S(.037,-.022,-.085,.019,.018),S(.027,-.008,-.105,.017,.028),
    S(.023,-.012,-.124,.014,.024),S(.02,-.018,-.147,.01,.016),
    S(.023,-.025,-.158,.006,.007,.81)],10);
   sweep([S(.024,-.025,-.134,.009,.009),S(.022,-.031,-.158,.008,.006),
    S(.021,-.042,-.186,.007,.005),S(.018,-.051,-.205,.006,.006),
    S(.008,-.055,-.216,.007,.005),S(0,-.055,-.217,.004,.004)],8);
   // Ramus, coronoid process and horizontal body, sweeping down into the chin.
   sweep([S(.046,.028,.006,.001,.002),S(.052,.008,.009,.005,.009),
    S(.052,-.018,.007,.006,.022),S(.05,-.041,.007,.009,.025),
    S(.048,-.062,-.004,.01,.021),S(.044,-.067,-.035,.01,.016),
    S(.039,-.067,-.069,.008,.014),S(.033,-.066,-.101,.007,.013),
    S(.028,-.066,-.134,.007,.013),S(.019,-.071,-.16,.006,.008),
    S(.011,-.073,-.192,.011,.006),S(.009,-.07,-.207,.01,.004),S(.004,-.069,-.211,.004,.003)],10);
   knob(sign*.05,-.018,.025,.009,.007,.013,joint);
   // Three premolars, three molars per quadrant. Paired ridges give
   // the cheek teeth a low, cusped profile and leave the anterior gap open.
   for(let j=0;j<6;j++){
    const z=-.064-.014*j,x=.04-.00245*j,r=.0074-.00037*j;
    for(const top of [-1,1]){
     const y=-.047+.001*cos(j*.83);
     sweep([S(x,y+.021*top,z,r*.71,r*.73,.63),S(x,y+.01*top,z,r,r*1.07),
      S(x,y+.003*top,z,r*1.04,r*1.04),S(x,y+.001*top,z,r*.84,r*.82),
      S(x,y+.0004*top,z,r*.11,r*.18,.75)],8,enamel);
    }
   }
   for(let j=0;j<4;j++){
    const x=.0025+.005*j,z=-.21+.00071*j*j;
    sweep([S(x,-.073,z+.009,.0025,.0022,.58),S(x,-.068,z,.0026,.0025),
     S(x*1.12,-.061,z-.008,.0029,.0017),S(x*1.12,-.06,z-.009,.0022,.0004)],6,enamel);
   }
  }
 }else if(name==='neck'){
  // C7 to Atlas. The first two have a broad atlas wing and a tall axis spine.
  const z=[-.088,-.138,-.194,-.251,-.309,-.364,-.417,-.453];
  const y=[-.041,-.053,-.055,-.046,-.021,.007,.032,.055];
  for(let i=0;i<7;i++){
   const a=z[i],e=z[i+1],h=y[i],d=y[i+1],k=(a+e)/2,r=(d+h)/2;
   const wing=i===6?.049:i===5?.028:.039-i*.0018;
   sweep([[0,h,a,.014,.013,.76],[0,h,a-.006,.021,.018],
    [0,r-.002,k,.014,.014],[0,d,e+.006,.019,.016],[0,d,e,.014,.012,.77]],9);
   for(const sign of sides){
    sweep([[0,r-.006,k,.012],[sign*wing*.61,r,k-.005,.012,.018],
     [sign*wing*.93,r+.006,k+.007,.007,.015],[sign*wing,r+.006,k+.009,.001]],7,ivory,b.Y);
    sweep([[sign*.009,r+.009,k,.008],[sign*.013,r+.023,k,.007,.012],
     [sign*.009,r+.034,k,.007],[0,r+.037,k,.005]],6);
   }
   const crest=i===5?.057:i===6?.033:.037+.019*(1-i/5)**2;
   sweep([[0,r+.021,k,.01,.021],[0,r+.028,k,.008,.02],
    [0,r+crest-.002,k+.001,.005,i===5?.026:.012],
    [0,r+crest,k+.001,.002,.007]],8);
  }
 }else if(name==='tail'){
  for(let j=0;j<11;j++){
   const z=.019*j,r=.01-.00062*j,h=z*z*.38;
   sweep([[0,h,z,r,r,.79],[0,h,z+.004,r],
    [0,h+.001,z+.011,r*.64],[0,h+.002,z+.019,r*.91,r*.9,.75]],6);
  }
 }else if(name==='foot'){
  // Two load-bearing digits, each with proximal, middle and distal phalanges.
  for(const sign of sides){
   const x=sign*.011;
   sweep([[x,.008,.003,.008],[x,0,0,.01],[x,-.014,-.008,.007],
    [x,-.027,-.017,.009],[x,-.029,-.019,.005]],7);
   sweep([[x,-.028,-.018,.007],[x,-.032,-.02,.009],
    [x,-.041,-.024,.007],[x,-.047,-.03,.009]],7);
   sweep([[x,-.059,-.013,.009,.006],[x,-.055,-.026,.011,.013],
    [x,-.056,-.039,.011,.011],[x,-.063,-.057,.008,.006],[x,-.068,-.07,.001]],8);
   knob(x*1.26,-.011,.013,.004,.008,.004,joint,6);
  }
 }else{
  // On each limb the local Y axis spans exactly one pair of live joints.
  const upper=name==='haunch'||name==='shoulder',middle=name==='shank';
  if(name==='shoulder'){
   // Flattened triangular blade, supraspinous ridge and glenoid.
   sweep([[0,.048,0,.01,.012],[.003*s,-.03,0,.014,.023],
    [.009*s,-.22,.038,.008,.034],[.017*s,-.52,.085,.006,.068],
    [.021*s,-.76,.112,.005,.082],[.015*s,-.881,.134,.004,.066],
    [.011*s,-.916,.143,.001,.021]],12);
   sweep([[.012*s,-.06,.007,.005],[.024*s,-.19,.028,.009],
    [.03*s,-.44,.064,.005,.01],[.034*s,-.71,.092,.004,.012],
    [.021*s,-.87,.107,.002]],7);
   knob(0,-.029,0,.019,.054,.022,joint);
  }
  if(upper){
   const sign=rear?-1:1;
   sweep([[0,-.081,0,.004],[.003*s,-.046,0,.018,.019],
    [.002*s,.027,0,.021,.022],[.003*s,.121,-sign*.003,.018,.025],
    [.003*s,.258,-sign*.006,.014,.018],[.002*s,.42,0,.012,.014],
    [0,.594,sign*.005,.011,.013],[0,.78,sign*.006,.013,.015],
    [0,.892,.002,.017,.022],[0,.97,0,.021,.018],[0,1.05,0,.01,.006,.81]],11);
   knob(-s*.01,.024,0,.016,.073,.019);
   knob(s*.015,.065,-sign*.005,.009,.09,.016);
   if(rear)knob(0,.97,-.021,.012,.058,.01,joint);
   for(const dir of sides)knob(dir*.012,.977,.002,.011,.063,.017);
  }else if(middle){
   sweep([[0,-.027,.001,.012],[0,.019,0,.018,.017],[0,.11,-.001,.017,.019],
    [0,.24,-.002,.011,.014],[0,.44,-.005,.009,.011],
    [0,.712,-.002,.01,.011],[0,.86,0,.011,.012],[0,.96,0,.016,.014],
    [0,1,.002,.012,.01,.8]],10);
   if(!rear){
    sweep([[s*.004,-.161,.038,.003],[s*.003,-.145,.038,.009,.011],
     [0,-.042,.024,.007,.013],[0,.083,.019,.008,.011],
     [0,.37,.011,.005],[0,.74,.009,.004],[0,.954,.01,.005]],8);
   }else{
    sweep([[0,.76,.057,.004],[0,.788,.057,.009],[0,.905,.038,.007],
     [0,.95,.021,.011],[0,1,.013,.009]],8);
   }
   for(const dir of sides)knob(dir*.007,1.018,.001,.008,.04,.012,joint,7);
  }else{
   sweep([[0,.003,.001,.009],[0,.035,0,.016,.013],[0,.107,0,.013,.012],
    [0,.273,0,.009,.01],[0,.701,0,.008,.009],[0,.884,0,.009,.01],
    [0,.95,0,.014,.011],[0,.993,-.001,.012,.009,.84]],10);
   for(const dir of sides)knob(dir*.008,.986,0,.007,.05,.01,joint,7);
  }
 }
}
window.Osteology={part}
})();



;// White-tailed deer, superficial muscle study. Each line of stations follows
// one belly, from proximal attachment to its distal aponeurosis. Station
// coordinates are [span %, lateral mm, caudal mm, two half-widths in mm,
// tendon %, shear]. For the neck use a 500 mm span and dorsal offsets.
(()=>{
'use strict';
const {sin,cos,PI,min,max,floor,abs,hypot}=Math;
const rgb=k=>[k>>16,k>>8&255,k&255].map(x=>x/255);
const burgundy=rgb(0x74232a),red=rgb(0x9c3028),deep=rgb(0x872729),warm=rgb(0xbd493e),umber=rgb(0x782722),scarlet=rgb(0xad382f),pale=rgb(0xf2c3a1);
const sub=(a,b)=>a.map((c,i)=>c-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function sample(rows,s){
 const end=rows.length-1,i=min(floor(s*end),end-1),t=s*end-i;
 const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(end,i+2)],result=[];
 for(let j=0;j<7;j++){
  const x=a[j]||0,y=b[j]||0,z=c[j]||0,w=d[j]||0;
  result.push(y+t*.5*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x))))
 }
 return result
}
function part(m,name,b,side,rear){
 const neck=name==='neck';
 const draw=neck?cervical:name==='shoulder'?shoulder:name==='haunch'?pelvic:name==='shank'?(rear?crus:forearm):name==='cannon'?distal:null;
 if(!draw)return false;
 function world(u,x,z){
  const y=neck?z*.001:u*.01;
  z=neck?-u*.005:z*.001;
  return b.p.map((p,i)=>p+b.X[i]*x*.001*side+b.Y[i]*y+b.Z[i]*z)
 }
 function group(base,rows,seam=0){
  const slices=rows.length*2+2,n=seam<0?10:14,rings=[];
  const phase=rows[0][1]*.711+rows[1][0]*2.38;
  for(let i=0;i<=slices;i++){
   const u=i/slices,[a,x,z,r,w,white,tilt]=sample(rows,u),center=world(a,x,z),ring=[];
   for(let j=0;j<n;j++){
    const phi=2*PI*j/n,ca=cos(phi),sa=sin(phi),k=max(0,min(1,white*.01));
    const veer=sin(u*3.7+phase),s=sa+.06*ca*veer;
    const wrinkle=1+.018*cos(5*phi+u*3.4+phase)*sin(PI*u);
    const hull=ca*max(.38,r)*wrinkle*(1+sa*.14*(1-k)),height=sa*max(.38,w)+tilt*hull;
    const p=world(a,x+hull,z+height);
    // Tendinous sheet sweeping obliquely across the exposed surface.
    const gleam=max(0,seam)*max(0,ca)**5*max(0,1-abs(s-.22*veer)*2.2)**3;
    const tendon=min(.99,k+(1-k)*gleam*(.13+.8*u*u));
    const shade=(.69+.31*abs(ca)**.5)*(.95+.035*cos(phi*6+u*6+phase)+.04*sin(3*u+phase+sa));
    const color=base.map((c,h)=>(c+(pale[h]-c)*tendon)*shade);
    const uv=[u+.04*sa,s*.58+.077*veer+.27*(1-sin(PI*u))*sa+phase*.1];
    ring.push({p,out:sub(p,center),color,uv})
   }
   rings.push(ring)
  }
  for(let i=0;i<=slices;i++)for(let j=0;j<n;j++){
   const row=rings[i],v=row[j],f=rings[min(i+1,slices)][j],r=rings[max(0,i-1)][j];
   const q=cross(sub(row[(j+1)%n].p,row[(j+n-1)%n].p),sub(f.p,r.p));
   const length=hypot(...q)*(q.reduce((s,c,h)=>s+c*v.out[h],0)<0?-1:1);
   v.n=q.map(c=>c/(length||1))
  }
  const send=v=>m.v(v.p,v.n,v.color,26,v.uv);
  for(let i=1;i<=slices;i++)for(let j=0;j<n;j++){
   const k=(j+1)%n,a=rings[i-1][j],f=rings[i][j],c=rings[i][k],e=rings[i-1][k];
   send(a);send(f);send(c);send(a);send(c);send(e)
  }
  for(const i of [0,slices]){
   const r=rings[i];
   for(let j=1;j<n-1;j++){send(r[0]);send(r[j]);send(r[j+1])}
  }
 }
 if(neck){for(side of [-1,1])draw(group)}else draw(group,rear);
 return true
}
// Deep cervical mass, splenius, cervical trapezius, brachiocephalicus,
// deep flexors, sternocephalicus and nuchal ligament.
function cervical(g){
 g(burgundy,[[-19,25,-18,42,97],[11,33,-12,70,148],[41,31,-12,61,124],[73,18,-14,53,88],[94,14,-7,43,68],[101,8,-3,24,31]]);
 g(scarlet,[[-10,45,85,48,61,35],[15,52,82,58,81,0,.31],[47,42,53,49,68],[74,25,44,33,42],[95,17,38,21,25,20],[99,13,35,9,9,86]],.58);
 g(red,[[-16,90,66,31,52,44],[0,112,70,46,77],[19,105,51,37,67],[42,89,27,26,44],[65,69,11,13,26,33],[79,53,0,6,14,73]],.39);
 g(warm,[[-15,128,-67,17,22,60],[4,131,-50,31,42],[32,111,-31,26,49,0,-.56],[60,86,-18,19,34],[84,69,-13,14,28,18],[98,44,-12,6,10,82]],.8);
 g(deep,[[-8,82,-95,27,41],[15,86,-95,33,51],[49,72,-66,27,41],[83,57,-40,15,23],[95,47,-28,4,8,72]]);
 g(scarlet,[[-9,44,-169,12,16,69],[8,42,-139,24,44],[36,46,-112,24,37],[71,36,-84,19,23],[89,31,-67,13,17,24],[98,21,-46,6,7,78]],.63);
 g(umber,[[-5,8,144,7,19,86],[17,11,140,13,29,77],[44,9,105,11,24,69],[68,7,76,9,16,74],[94,6,59,6,9,91]],-1)
}
function shoulder(g){
 g(burgundy,[[-38,-15,23,24,53],[-8,-14,5,64,114],[39,-13,-4,59,93],[77,-10,-1,49,66],[100,-8,2,39,42],[109,-4,3,25,27,81]]);
 // Infraspinatus and supraspinatus over the blade.
 g(deep,[[-51,2,110,8,41,58],[-30,23,96,36,74],[-5,31,54,52,85],[13,38,12,45,61],[36,47,-53,17,19,71]],.8);
 g(warm,[[-49,-5,21,14,30,31],[-24,12,-30,39,70],[0,18,-68,43,67],[26,15,-89,32,41],[48,8,-79,18,25,44],[64,1,-67,6,8,81]],.4);
 // Long and lateral heads of triceps, deltoid and brachialis.
 g(red,[[-29,28,113,23,34,39],[3,36,87,37,65],[31,29,72,45,67],[57,17,61,42,58],[87,8,46,26,32,20],[102,3,29,10,16,86]],.51);
 g(scarlet,[[16,55,56,14,26,27],[34,56,23,26,66,0,-.45],[57,43,17,26,55],[81,34,13,22,36,17],[100,27,22,12,12,77]],.83);
 g(warm,[[-19,44,63,10,27,61],[4,63,4,23,61],[26,65,-45,23,46],[42,57,-44,21,41],[61,46,-29,6,9,74]],.63);
 g(deep,[[17,25,-100,11,17,48],[40,28,-73,30,45],[74,21,-49,35,38],[93,13,-29,22,26,16],[103,3,-18,10,14,76]],.48)
}
function pelvic(g){
 g(burgundy,[[-39,-12,14,34,51],[-7,-14,14,69,129],[39,-22,10,68,115],[78,-18,-12,47,85],[104,-5,2,39,54],[112,-4,1,15,19,44]]);
 // Middle gluteus, tensor fasciae latae, vastus lateralis.
 g(red,[[-52,2,9,17,32,41],[-31,16,-14,51,113],[-9,25,-3,63,128],[12,34,-14,56,96],[35,47,-4,16,26,76]],.52);
 g(warm,[[-24,5,-97,11,36,49],[0,17,-102,37,69],[23,31,-93,34,75,6],[45,46,-72,22,62,44],[69,50,-42,8,41,79]],.6);
 g(scarlet,[[5,10,-88,11,15,62],[31,11,-63,48,76],[57,17,-52,53,66],[77,16,-43,48,58],[97,10,-39,30,39,33],[109,5,-30,17,22,89]],.72);
 // Gluteobiceps, semimembranosus, semitendinosus.
 g(red,[[-26,22,87,12,36,35],[-5,43,86,39,83],[25,58,51,41,103,0,.55],[50,57,28,41,105],[74,51,3,32,86],[93,47,-2,16,46,48],[106,32,3,8,26,84]],.88);
 g(deep,[[-21,-2,81,24,43],[15,-18,90,54,80],[56,-25,78,53,79],[86,-19,45,42,50],[104,-12,23,18,20,41]]);
 g(scarlet,[[-25,7,95,9,21,69],[1,22,136,29,41],[27,26,143,36,48],[50,24,129,38,47],[80,21,87,29,43],[99,17,52,19,27,42],[111,12,33,8,10,79]],.61)
}
function forearm(g){
 g(umber,[[-13,-4,0,24,19,40],[9,-6,6,41,59],[34,-6,7,33,43],[70,-1,0,21,30,47],[94,1,0,29,37,60],[106,1,-1,22,27,71]]);
 // Carpal and digital extensors wrap anteriorly around the radius.
 g(scarlet,[[-7,16,-21,7,15,43],[12,13,-36,26,37],[32,11,-39,23,29],[56,9,-34,15,19,16],[74,5,-29,8,10,66],[97,5,-33,7,8,90]],.74);
 g(warm,[[0,24,-4,11,19,37],[19,26,-8,22,28],[42,25,-10,17,21],[64,19,-10,12,15,30],[83,23,-21,7,9,84],[106,13,-23,4,5,96]],.85);
 g(red,[[-5,17,15,13,15,39],[17,24,26,17,28],[45,22,16,15,22],[62,16,9,10,17,37],[95,24,3,6,14,78]],.68);
 g(deep,[[-6,0,30,11,14,41],[13,2,43,24,31],[34,3,39,19,28],[61,2,26,12,17,39],[84,0,29,10,10,70],[99,1,35,10,10,84]],.81)
}
function crus(g){
 g(umber,[[-10,0,-4,27,31,24],[10,-2,0,45,56],[38,-3,-4,37,38],[72,1,-6,23,23,47],[94,0,-1,27,36,70],[104,1,0,19,27,80]]);
 // Tibialis cranialis and long digital extensor.
 g(scarlet,[[-5,13,-26,13,19,22],[15,15,-38,29,31],[39,17,-29,20,22],[64,14,-22,11,12,32],[87,6,-26,7,8,76],[103,7,-27,6,7,85]],.58);
 g(warm,[[3,27,-7,12,16,51],[24,34,-10,15,24],[44,29,-8,12,19,6],[67,20,-6,7,11,47],[95,21,-13,6,11,86]],.72);
 // Paired gastrocnemius bellies converge on the projecting calcaneus.
 g(deep,[[-13,-9,18,18,26,19],[9,-15,41,27,44],[34,-14,45,23,33],[59,-7,38,13,19,33],[75,-3,38,8,10,75],[94,0,40,6,7,89]],.46);
 g(red,[[-13,9,20,17,17,47],[10,17,45,24,39],[31,21,50,21,35],[49,15,45,17,25],[67,9,40,10,15,49],[83,6,40,7,9,88],[97,4,36,8,11,91]],.95)
}
// Distal cannon region. Only supporting fascia, long flexor and extensor
// tendons run below carpus/tarsus, with no extra contractile belly here.
function distal(g,rear){
 const h=rear?5:0;
 g(umber,[[-9,0,0,19,21,59],[3,1,h,26,32,68],[23,1,2,18,20,61],[65,0,0,17,19,54],[89,0,1,23,27,64],[103,0,0,17,19,72]],.65);
 g(scarlet,[[-5,7,-22,6,7,84],[13,4,-23,8,7,91],[59,6,-16,7,6,78],[88,7,-20,7,6,90],[105,4,-15,5,5,86]],-1);
 g(red,[[-3,0,29+h,9,9,80],[17,0,22,10,9,78],[53,2,17,9,7,70],[83,3,22,11,8,80],[104,1,16,9,8,90]],-1)
}
window.Myology={part};
})();



;// White-tail: body-local section. +X is the right flank, +Y the back,
// -Z the chest. Geometry is made on demand; a living animal has no
// anatomy allocations or additional render pass. All dimensions in metres.
(()=>{
'use strict';
const {sin,cos,PI,abs,sqrt,hypot,max,min,floor,pow}=Math,tau=PI*2;
const rgb=h=>[(h>>16)/255,(h>>8&255)/255,(h&255)/255];
const add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
const mix=(a,b,f)=>add(mul(a,1-f),b,f);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const unit=a=>mul(a,1/(hypot(...a)||1));
const clamp=x=>min(1,max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
const bone=0xf0d9ad,joint=0xba946a,cartilage=0xffebc5,tendon=0xf2c3a1,artery=0xac2830,vein=0x49334f;
const bank=new Map();
// Sub-material tags for the optional guide spotlight. The integer part
// remains the same renderer material for ordinary field work.
const keys={'肺':1,'心脏':2,'肝':3,'肠道':4,'脾':5,'瘤胃':6,'肋骨':7};

// Reuse independent vertex rings and 16-bit indices. Transform each point
// once per draw, then append it to the same dynamic actor batch as the fur.
function mesh(make){
 const vertices=[],indices=[];
 let tag=0;
 function surface(rows,sides,fn){
  const first=vertices.length/12;
  for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
   const u=i/rows,v=j/sides,q=fn(u,v,i,j);
   vertices.push(...q[0],...q[1],...q[2],...(q[4]||[u,v]),q[3]+tag/16);
   if(i&&j){
    const a=first+(i-1)*(sides+1)+j-1,b=a+sides+1;
    indices.push(a,b,b+1,a,b+1,a+1)
   }
  }
 }
 // Parallel-transport the profile around curved ribs, folds and vessels.
 function sweep(path,color,material=27,sides=8,aspect=1,ref=[0,1,0]){
  const col=rgb(color);
  let X=ref,Y,T,dr;
  surface(path.length-1,sides,(u,v,i,j)=>{
   const p=path[i],r=p[3],a=tau*v,x=cos(a),y=sin(a);
   if(!j){
    const l=path[max(0,i-1)],n=path[min(i+1,path.length-1)],d=add(n,l,-1);
    T=unit(d);dr=(n[3]-l[3])/max(.0001,hypot(...d));
    if(abs(dot(T,X))>.989)X=abs(T[0])<.9?[1,0,0]:[0,0,1];
    Y=unit(cross(T,X));X=cross(Y,T)
   }
   const w=p[4]||aspect;
   const n=unit(add(add(mul(X,x),Y,y/w),T,-dr));
   return [add(add(p,X,x*r),Y,y*r*w),n,mul(col,(.92+.08*sin(PI*u))*(.955+.045*cos(3*a+.5*u))),material]
  })
 }
 function lobe(pos,r,color,rot=0,taper=0,bend=0,detail=12,mat=28,flute=0){
  const c=cos(rot),s=sin(rot),spin=([x,y,z])=>[x,y*c-z*s,y*s+z*c],pigment=rgb(color);
  surface(max(5,floor(detail*.65)),detail,(u,v)=>{
   const a=(u-.5)*PI,b=v*tau,z=sin(a),f=cos(a),x=cos(b),y=sin(b);
   const w=(1+taper*z)*(1+flute*cos(b*3+a)*f*f);
   const point=spin([r[0]*f*x*w+bend*f*f,r[1]*f*y*w,r[2]*z]);
   const normal=unit(spin([x*f/r[0],y*f/r[1],(z-taper*f*f)/r[2]]));
   return [add(pos,point),normal,mul(pigment,.86+.14*f+.04*cos(a+2*b)),mat]
  })
 }
 make({surface,sweep,lobe,focus:name=>{tag=keys[name]||0}});
 if(vertices.length/12>65534)throw Error('Anatomy section too large');
 return {v:new Float32Array(vertices),idx:new Uint16Array(indices)}
}
// Conform the internal surfaces to the hide, including at the lumbar
// dip. Remap the outer few centimetres smoothly, once at construction.
function profile(H,z){
 let i=1;while(i<H.length-1&&H[i][0]<z)i++;
 const a=H[i-1],b=H[i],t=clamp((z-a[0])/(b[0]-a[0]));
 return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]
}
function enclose({v},H){
 for(let i=0;i<v.length;i+=12){
  const [center,w,h]=profile(H,v[i+2]);
  const x=v[i],y=v[i+1]-center;
  const radius=hypot(x/w,y/h);
  if(radius<.7)continue;
  const shrink=(.7+.203*Math.tanh((radius-.7)/.203))/radius;
  v[i]=x*shrink;v[i+1]=center+y*shrink
 }
}
function get(key,make,H){
 if(!bank.has(key)){
  const group=mesh(make);
  if(H)enclose(group,H);
  bank.set(key,group)
 }
 return bank.get(key)
}
let scratch=new Float32Array(0);
function stamp(m,b,{v,idx}){
 if(scratch.length<v.length/2)scratch=new Float32Array(v.length/2);
 const {p,X,Y,Z}=b;
 for(let i=0,j=0;i<v.length;i+=12,j+=6){
  for(let k=0;k<3;k++){
   scratch[j+k]=p[k]+v[i]*X[k]+v[i+1]*Y[k]+v[i+2]*Z[k];
   scratch[j+3+k]=v[i+3]*X[k]+v[i+4]*Y[k]+v[i+5]*Z[k]
  }
 }
 const t=scratch;
 for(let a=0;a<idx.length;a++){
  const i=idx[a]*12,j=i>>1;
  m.a.push(m.x+m.c*t[j]-m.s*t[j+2],m.y+t[j+1],m.z+m.s*t[j]+m.c*t[j+2],
    m.c*t[j+3]-m.s*t[j+5],t[j+4],m.s*t[j+3]+m.c*t[j+5],
    v[i+6],v[i+7],v[i+8],v[i+9],v[i+10],v[i+11])
 }
}
const archY=z=>.135-.012*cos((z+.14)*8)+.025*sin((z+.15)*5);
function rachis({sweep,lobe},show){
 // Thirteen thoracic and six lumbar segments. Their processes overlap
 // interlocking facets; the last lumbar centrum joins the sacrum.
 for(let i=0;i<19;i++){
  const thorax=i<13,z=thorax?-.392+i*.037:.09+(i-13)*.045,y=archY(z),r=thorax?.0185:.022;
  sweep([[0,y,z-r,.013],[0,y,z-r*.76,.021],[0,y,z,.017],[0,y,z+r*.74,.022],[0,y,z+r,.014]],bone,27,9);
  sweep([[0,y+.007,z,.015],[0,y+.027,z,.013],[0,y+(thorax?.039+.021*sin((i+1)*.31):.043),z+(10-i)*.002,.005]],bone,27,7,.61,[0,0,1]);
  for(const s of [-1,1]){
   sweep([[0,y+.011,z,.013],[s*.019,y+.016,z-.006,.009],[s*(thorax?.031:.065),y+.011,z-.008,.005]],bone,27,6,1.35);
   if(show)lobe([s*.011,y+.019,z+.013],[.011,.007,.014],cartilage,.3,0,0,7,27)
  }
 }
 // Sternum and successive cartilage attachments.
 for(let i=0;i<7;i++)lobe([0,-.172-.026*sin(i*.47),-.4+.047*i],[.021,.012,.031],bone,0,0,0,9,27);
 sweep([[0,.155,.303,.019],[0,.14,.348,.034],[0,.104,.417,.016],[0,.071,.46,.009]],bone,27,9,1.45);
 for(const s of [-1,1]){
  const P=(x,y,z,r)=>[s*x,y,z,r];
  sweep([P(.009,.145,.34,.022),P(.049,.144,.298,.039),P(.093,.124,.262,.04),P(.101,.096,.307,.032),P(.096,.011,.349,.024),P(.088,.004,.399,.02),P(.051,-.011,.437,.016),P(.001,-.015,.431,.016)],bone,27,11,.72);
  sweep([P(.105,.034,.331,.017),P(.066,-.006,.344,.012),P(.041,-.018,.37,.012),P(0,-.015,.431,.018)],bone,27,8);
  lobe(P(.098,.006,.345),[.029,.026,.032],joint,.3,0,0,11,27);
 }
}
function ribcage({sweep,lobe,focus},s,open,detailed){
 if(open&&detailed)focus('肋骨');
 for(let i=0;i<13;i++){
  const u=i/12,z=-.392+.037*i,top=archY(z),bottom=-.175-.029*sin(u*PI)+.105*ease((u-.65)*3);
  const spread=.098+.057*sin(.31+u*2.8);
  const profile=f=>{
   const a=f*PI;
   const x=.014+spread*pow(max(0,sin(a)),.79);
   const y=top+.012-(top+.012-bottom)*(.5-.5*cos(a));
   const d=z+(.018+.115*u)*sin(a*.85)+.032*u*f;
   return [s*x,y,d,.0101-.0029*f+.003*cos(2*a)*cos(2*a)*.36]
  };
  const arc=(a,b,n,shade)=>{
   const path=Array.from({length:n+1},(_,j)=>profile(a+(b-a)*j/n));
   sweep(path,shade,27,detailed?9:6,.61,[0,0,1])
  };
  const end=.861-.16*ease((u-.6)*3);
  if(open&&i>=3){
   // Section plane through the near ribs. Leave the rib heads, ventral
   // arcs and the far side intact, exposing the lung behind them.
   const start=.237+.036*pow(1-u,3)+.031*sin(i*.8);
   arc(0,start,5,bone);
   if(u<.84)arc(end-.066,end,3,bone);
   // Cancellous centres and an ivory cortical lip at both incised ends.
   for(const t of u<.84?[start,end-.066]:[start]){
    const q=profile(t),top=t===start;
    const outer=profile(t+(top?.012:-.012));
    sweep([q,[outer[0],outer[1],outer[2],q[3]*.76]],cartilage,27,detailed?9:6,.63,[0,0,1]);
    lobe(outer,[.0056,.003,.0045],0xb88153,top?.2:-.28,0,0,detailed?9:5,27)
   }
  }else arc(0,end,detailed?19:12,bone);
  if(i<9)arc(end,1,4,cartilage)
 }
}
// Each side of the diaphragm has different geometry. The larger stomach
// sacs are on the animal's left; the right exposes liver and intestinal loops.
function viscera({sweep,lobe,focus},fine){
 if(!fine)focus=()=>{};
 const N=fine?29:14;
 for(const s of [-1,1]){
  const P=(x,y,z,r)=>[s*x,y,z,r];
  focus('肺');
  // Thin, overlapping lobes with tapered margins and broad rounded bases.
  lobe(P(.059,.009,-.162),[.062,.09,.144],0xb9555a,-.25,.15,.007*s,N,28,.045);
  lobe(P(.075,.011,-.287),[.045,.068,.092],0xd67d75,.28,.23,.007*s,N,28,.039);
  lobe(P(.078,-.067,-.125),[.052,.075,.084],0xcf6c62,.63,-.14,0,N,28,.04);
  lobe(P(.057,.026,-.103),[.048,.069,.076],0xc57c78,-.5,-.33,.006*s,N,28,.032);
  if(fine){
   for(let i=0;i<5;i++){
    const y=.042-i*.018;
    sweep([P(.119,-.017,-.206,.002),P(.125,y*.4,-.19,.0017),P(.128,y*.7,-.168,.0011),P(.118,y,-.15,.0006),P(.103,y*1.29,-.131,.0002)],i%2?0x982f33:0xf19284,28,6)
   }
  }
  focus();lobe(P(.054,.093,.124+(s<0?.09:0)),[.032,.029,.058],0x813430,-.39,.18,0,14);
 }
 focus('心脏');
 // Aided readability at field-guide scale: the pericardium is omitted.
 lobe([-.003,-.101,-.231],[.081,.09,.069],0x961520,.46,-.16,0,N,28,.061);
 lobe([.035,-.086,-.258],[.054,.056,.047],0xaf202b,.12,.16,0,N,28,.065);
 lobe([-.042,-.081,-.255],[.049,.056,.046],0xb42338,.4,-.2,0,N);
 sweep([[.028,-.051,-.26,.018],[.029,-.012,-.279,.019],[.018,.028,-.27,.017],[.008,.065,-.24,.015],[.002,.089,-.166,.012],[.002,.095,.016,.008],[.005,.09,.252,.005]],artery,28,10);
 sweep([[.046,-.053,-.28,.014],[.049,.007,-.312,.011],[.044,.052,-.363,.009],[.015,.089,-.406,.004]],vein,28,9);
 for(const s of [-1,1]){
  sweep([[s*.084,-.069,-.267,.004],[s*.092,-.086,-.247,.003],[s*.083,-.098,-.221,.002],[s*.073,-.136,-.215,.001],[s*.043,-.156,-.207,.0004]],0xe18b6f,28,7);
  sweep([[s*.084,-.099,-.221,.0023],[s*.076,-.118,-.218,.0015],[s*.073,-.134,-.234,.0004]],0x6f1b2a,28,6);
 }
 focus('肝');
 // Liver, distinct lobes and gallbladder-free caudal edge.
 lobe([.066,-.033,-.014],[.081,.125,.077],0x78262b,.37,-.19,.01,N,28,.073);
 lobe([.092,-.069,.034],[.057,.088,.054],0x89332d,.6,-.18,.003,N,28,.084);
 lobe([.068,.045,.036],[.059,.055,.074],0x743036,-.29,.17,0,N,28,.046);
 focus('瘤胃');
 lobe([-.062,.015,.13],[.097,.119,.182],0xa48461,-.08,.07,-.004,N,28,.072);
 lobe([-.056,-.083,.119],[.091,.077,.144],0xc29972,-.09,.046,-.007,N,28,.074);
 lobe([-.083,-.103,-.01],[.055,.058,.084],0xb37e58,-.4,-.21,0,N);
 focus('脾');
 lobe([-.135,.054,.067],[.017,.049,.12],0x793239,.23,-.48,.003,N);
 focus();lobe([.03,-.117,.082],[.06,.047,.095],0xc28b63,-.25,-.27,0,N);
 focus('肠道');lobe([.04,.005,.18],[.043,.117,.126],0x884b3c,.1,.15,0,N);
 // Coiled gut, compact continuous sweeps rather than individual beads.
 const spiral=[];
 for(let i=0;i<=128;i+=fine?1:2){
  const a=i*.14+.46,r=.092-.00061*i,theta=a+.06*sin(2*a);
  const x=.122+.01*sin(.57*a)+.009*cos(2.3*a);
  const y=.01+r*(sin(theta)+.098*sin(2*theta-.73))-.013*cos(theta);
  const z=.157+r*(.74*cos(theta)+.05*sin(3*theta))+.014*sin(theta);
  spiral.push([x,y,z,.0121+.0018*sin(a*1.55)])
 }
 spiral.push([.085,.016,.158,.009],[.055,.051,.18,.005]);
 sweep(spiral,0xca8d70,28,fine?10:7);
 const loops=[];
 const steps=fine?208:100;
 for(let i=0;i<=steps;i++){
  const a=tau*i/steps,f=10*a+.4*sin(5*a);
  loops.push([.096+.014*cos(7*a)+.009*sin(f),-.024+.094*sin(a)+.024*sin(f),.155+.09*cos(a)+.019*cos(f),.015+.0026*sin(6*a)])
 }
 sweep(loops,0xae5c4a,28,fine?10:6);
 if(fine){
  focus('瘤胃');
  // Connective tissue and superficial vessels follow the sacs.
  sweep([[-.093,-.028,.008,.005],[-.142,-.038,.059,.0046],[-.155,-.038,.103,.004],[-.16,-.031,.153,.0032],[-.146,-.018,.199,.0021],[-.121,.006,.233,.0003]],0x863837,28,8);
  for(let j=0;j<7;j++){
   const s=j%2?-1:1,z=.072+.014*j;
   const x=-.155+.014*cos(j*.72+.1);
   sweep([[x,-.034,z,.0023],[-.157,-.034+.013*s,z+.018,.0017],[-.15,.03*s-.035,z+.03,.0011],[-.14,.047*s-.038,z+.039,.0002]],s>0?0xe9bc8e:0x933835,28,6)
  }
 }
}

// Build the section rim from the same cross-sections as the intact trunk.
// The hide rolls inward around a band of fat, fascia and cut muscle.
function mantle({surface},H,s,opening,coat,fine){
 const section=z=>profile(H,z);
 const step=z=>{
  const q=abs((z+.037)/(.338*max(.05,opening)));
  return q>=1?0:pow(1-pow(q,3.25),.55)*(1.072+.009*sin(37*z)+.013*cos(52*z))*pow(opening,.54)
 };
 const curve=(z,t,albedo,mat,v,depth=0,edge=0)=>{
  const [h,w,r]=section(z),[a,b,c]=section(z+.004),[d,e,f]=section(z-.004);
  const x=s*cos(t),y=sin(t);
  const q=1-depth;
  const n=unit([x,y*w/r,((e-b)*x*x+(f-c)*y*y*w/r+(d-a)*y*w/r)/.008]);
  if(edge){
   n[0]*=1.64;n[1]-=edge*1.39;n[2]-=(step(z-.004)-step(z+.004))*18;
  }
  const shade=(.84+.14*(1-depth)+.035*cos(z*31+t))* (1-depth*1.56);
  return [[w*x*q,h+r*y*q,z],unit(n),mul(albedo,shade),mat,[z,t*.147+v*.025]]
 };
 const steps=fine?84:42;
 surface(steps,fine?40:22,(u,v)=>{
  const z=-.508+1.028*u,angle=step(z),t=angle+(tau-2*angle)*v,y=sin(t);
  let pigment;
  if(coat){
   pigment=mix(rgb(0xb37e4b),rgb(0x553625),ease(.44+y*.61));
   pigment=mix(pigment,rgb(0x876a54),.24+.3*ease(1.4*y));
   pigment=mix(pigment,rgb(0xf9eed0),ease((-y-.52+z*.24)*3.16));
   pigment=mix(pigment,rgb(0xfffbeb),ease((z/.52-.81)*5.7)*ease((.31-y)*3.1))
  }else pigment=mix(rgb(0x852122),rgb(0xc84b3d),.39+.25*sin(t*14+z*19)+.14*sin(t*31-z*17));
  return curve(z,t,pigment,coat?23:26,v)
 });
 if(opening>0)for(const k of [-1,1]){
  const bands=[0,.024,.057,.071,.089,.201,.278,.37];
  const colors=[0xeaac7a,0xffddae,0xefbd94,0xfdf1cc,0xb95140,0x8c2826,0x63171c,0x391823];
  surface(steps,7,(u,v,i,j)=>{
   const z=-.508+1.028*u,t=step(z),fade=ease(t*3);
   const r=bands[j]*(1+.065*sin(z*135+k)+.04*cos(z*66))*fade;
   const col=mul(rgb(colors[j]),.92+.08*cos(z*156)+.09*sin(z*357+k));
   return curve(z,k*(t+r*.245),col,j>3?26:27,v,r,k*fade)
  })
 }
}
function myofascia({sweep,lobe}){
 for(const s of [-1,1]){
  const P=(x,y,z,r,w)=>[x*s,y,z,r,w];
  // Backstraps widen caudally, then converge beneath the pelvis.
  for(let i=0;i<3;i++){
   const d=.045*i,x=.025+.043*i;
   const path=[P(x*.71,.154-d,-.424,.005),P(x,.185-d*.58,-.326,.03),P(x*1.18,.181-d*.67,-.196,.037),
   P(x*1.18,.172-d*.65,-.035,.038),P(x,.161-d*.52,.137,.037),P(x,.17-d*.54,.279,.038),P(x*.76,.175-d*.75,.374,.019),P(x*.32,.128-d,.432,.003)];
   sweep(path,[0xb93f32,0xa5322d,0x88292b][i],26,15,.86);
   sweep(path.map(([a,b,c,r])=>[a+s*.007,b+r*.95,c,.0023+.0024*sin(c*19)**2]),tendon,26,6)
  }
  // Serrated insertions along the ribs under the fan-shaped latissimus.
  for(let i=0;i<9;i++){
   const z=-.329+i*.045,y=.021*cos(z*7);
   sweep([P(.099,.098+y,z-.036,.004),P(.165,.042+y,z,.018),P(.176,-.032+y,z+.018,.026),P(.15,-.12+y,z+.061,.031),P(.107,-.173+y,z+.088,.004)],i%2?0x99372e:0xb14135,26,10,.62,[0,0,1])
  }
  for(let i=0;i<6;i++){
   const z=-.203+.079*i,y=.12+.011*sin(i*.6);
   sweep([P(.088,y+.027,z,.006),P(.154,y*.78,z*.88-.047,.032),P(.181,y*.46,z*.55-.145,.035),P(.185,.026,z*.32-.214,.026),P(.168,-.018,z*.07-.297,.015)],i%2?0x9c3028:0xb24438,26,12,.58,[0,0,1])
  }
  for(let i=0;i<6;i++){
   const z=.011+i*.045,y=.01*i;
   sweep([P(.144,.081,z,.007),P(.162,.019,z+.012,.028),P(.158,-.044+y*.5,z+.034,.029),P(.121,-.122+y*.6,z+.069,.034),P(.064,-.166+y,z+.075,.006)],i%2?0x8f2c28:0xb9493d,26,12,.58,[0,0,1])
  }
  for(let i=0;i<6;i++){
   const z=-.24+i*.087;
   lobe(P(.045,-.205+ease((z+.21)*3)*.058,z),[.053,.028,.051],0xae4036,-.12,0,0,11,26)
  }
  sweep([P(.187,.026,-.254,.002),P(.179,.059,-.13,.004),P(.169,.092,-.018,.003),P(.139,.131,.185,.006),P(.103,.172,.277,.0004)],tendon,26,7);
  sweep([P(.155,-.12,-.234,.001),P(.158,-.1,-.11,.004),P(.143,-.12,.014,.005),P(.116,-.13,.13,.0035),P(.07,-.132,.222,.0004)],tendon,26,7)
 }
}
function part(m,b,name,side,rear,opt,H){
 const {mode,face=1,fine=false,open=1}=opt;
 const print=(key,make,inside=false)=>stamp(m,b,get(key,make,inside?H:null));
 const boneView=mode==='bones',muscle=mode==='muscle',guide=mode==='section';
 if(name!=='torso'){
  if(boneView){
   if(name==='rack')return false;
   window.Osteology?.part(m,name,b,side,rear);return true
  }
  if(muscle&&fine&&['neck','shoulder','shank','cannon','haunch'].includes(name)){
   return window.Myology?.part(m,name,b,side,rear)||false
  }
  return false
 }
 if(!boneView){
  // Retain one current field dressing aperture, not its whole animation.
  const t=muscle?0:open,key=mode+'/'+face+'/'+t+'/'+fine;
  if(key!==lastShell){
   bank.delete(lastShell);lastShell=key
  }
  print(key,a=>mantle(a,H,face,t,guide,fine));
  if(muscle){print('fascia',myofascia);return true}
 }
 if(boneView||open>.01){
  print('column'+fine+boneView,a=>rachis(a,fine),!boneView);
  for(const s of [-1,1]){
   const cut=!boneView&&s===face;
   print('ribs'+s+cut+fine+boneView,a=>ribcage(a,s,cut,fine),!boneView)
  }
  if(!boneView)print('organs'+fine,a=>viscera(a,fine),true)
 }
 return true
}
let lastShell;
function clear(){
 bank.clear();lastShell=null;scratch=new Float32Array(0)
}
function stats(){
 let bytes=scratch.byteLength,triangles=0;
 for(const {v,idx} of bank.values()){bytes+=v.byteLength+idx.byteLength;triangles+=idx.length/3}
 return {bytes,triangles,groups:bank.size}
}
window.BuckAnatomy={part,clear,stats,keys}
})();



;// White-tailed buck and red fox. Distances are metres. Locally, forward
// points down -Z. World-space observations use the ground under each animal.
(()=>{
'use strict';
const {sin,cos,PI,hypot,atan2,min,max,abs,floor,sqrt}=Math, TAU=2*PI;
const {seedRandom,clamp,d}=Land;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const ang=x=>atan2(sin(x),cos(x));
const routes={
 deer:[[-13,-6],[-25,-5],[-35,14],[-16,22],[4,16],[20,12],[31,7],[17,28],[-16,34]],
 fox:[[17,11],[30,8],[40,26],[13,19],[3,12],[-10,8],[-26,-3],[-37,20],[-13,33]]
};
const bushes={wall:1.33,shelter:1.71,store:.89,fire:.75,deck:1.33,camera:.27,bed:.85};
function voice(g,h,cue){
 if(d(g.p,h)<(cue==='alarm'?52:19))g.fauna?.call?.(h.kind,h,cue)
}
// Tree and rock neighbourhoods remain valid until the next felling.
function obstacles(g){
 const cells=new Map();
 function insert(o,r){
  const key=floor(o.x/4)+256*floor(o.z/4);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push({x:o.x,z:o.z,r})
 }
 for(const t of g.cove.trees)insert(t,.18);
 for(const t of g.cove.rocks)if(t.scale>.29)insert(t,t.scale*.86);
 return cells
}
function open(g,world,x,z,radius){
 if((g.cove.wide?!Basin.within(x,z,3):x< -75||x>75||z>76||z< -35)||g.relics?.reserved({x,z},radius)||g.e.height(x,z)<.09||g.e.depthAt(x,z)>.21)return false;
 for(let i=floor((x-1.75)/4);i<=floor((x+1.75)/4);++i)
  for(let j=floor((z-1.75)/4);j<=floor((z+1.75)/4);++j){
   const set=world.cells.get(i+256*j);
   if(set)for(const o of set)if((x-o.x)**2+(z-o.z)**2<(o.r+radius)**2)return false
  }
 for(const o of g.structures){
  const size=bushes[o.id];
  if(size&&(x-o.x)**2+(z-o.z)**2<(size+radius)**2)return false
 }
 return true
}
// One patrol per occupied territory. Offsets are stable across saves.
const patrols=[
 ['deer',196,27],['deer',-227,174],['deer',61,225],['deer',144,-271],['deer',-189,-38],
 ['fox',116,-266],['fox',283,63],['fox',-261,121],['fox',-159,-29],['fox',171,39]
].map(([kind,x,z])=>({kind,path:routes[kind].map(([u,v])=>[x+u,z+v])}));
function create(kind,g,world,territory=0){
 const path=territory?patrols[territory-1].path:routes[kind];
 const deer=kind==='deer',radius=deer?.31:.166;
 const seed=(g.trial.seed^(deer?3521:9417)^Math.imul(territory,30833))>>>0,rand=seedRandom(seed);
 let [x,z]=path[0],best=Infinity;
 for(let i=0;i<80;i++){
  const [u,v]=path[0],a=u+(rand()-.5)*8,b=v+(rand()-.5)*5;
  if(!open(g,world,a,b,radius+.17))continue;
  const roughness=hypot(g.e.height(a-.5,b)-g.e.height(a+.5,b),g.e.height(a,b+.5)-g.e.height(a,b-.5));
  // Avoid burying the smaller animal in the dense tall grass at the landing.
  let tall=0;
  for(const plant of g.cove.understory)if(plant.s>.32&&(plant.x-a)**2+(plant.z-b)**2<.9)tall+=plant.s;
  const score=roughness+.035*max(0,g.e.height(a,b)-.5)+.055*tall+.036*hypot(a-u,b-v);
  if(score<best){best=score;x=a;z=b}
 }
 return {kind,territory,x,z,y:g.e.height(x,z),a:deer?2.05:-1.35,seed,turns:0,goal:1,clock:rand()*21,
  state:deer?'低头采食':'嗅探草丛',radius,phase:rand(),panic:0,attention:0,alarm:0,
  idle:deer?12:6,feed:deer?.77:.48,flag:0,look:0,run:0,motion:0,speed:0,move:null,
  nextMeal:0,rustle:1+rand()*4,stop:0}
}
function startle(h,x,z){
 if(h.dead||h.harvested)return;
 if(h.panic<=0){h.move=null;h.stop=.24;h.signal=true}
 h.idle=0;h.dangerX=x;h.dangerZ=z;h.panic=max(h.panic,h.kind==='deer'?3.5:2.7)
}
// Gameplay values at full draw: initial damage, loss per second, seconds
// until clotting. Keep a finite loss pool so minor wounds can stabilise.
const injuries={
 '头部':[105,8,5],'颈部':[78,8,7],'胸腔':[64,7.6,8],'腹部':[49,4.8,13],
 '臀部':[36,3,10],'前腿':[22,1.7,10],'后腿':[22,1.7,10]
};
function collapse(h){
 h.dead=true;h.hp=h.bleed=h.loss=h.speed=h.panic=h.fall=0;
 h.signal=false;h.move=null;h.state='倒地'
}
function injuryTick(g,h,dt){
 if(!h.wounded)return;
 h.flinch=max(0,h.flinch-dt*2.6);
 if(h.bleed>0){
  const lost=min(h.loss,h.bleed*dt);
  h.loss-=lost;h.hp-=lost;
  if(h.hp<=1e-6){
   dt=max(0,dt-(lost+h.hp)/h.bleed);collapse(h)
  }else if(h.loss<=1e-6)h.bleed=0
 }
 if(h.dead){
  h.fall=clamp(h.fall+dt/.86);
  h.y=g.e.height(h.x,h.z)
 }
}
// Of the animal's own waypoints, prefer shelter in nearby trees when
// snow is deep. Reuse the collision cells, including any player clearings.
function coverRoute(h,route,world){
 let best=-Infinity,goal=h.goal;
 for(let j=0;j<route.length;j++){
  const [x,z]=route[j];
  if(hypot(x-h.x,z-h.z)<3.5)continue;
  let trees=0;
  const key=floor(x/4)+256*floor(z/4);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   for(const o of world.cells.get(key+a+b*256)||[])if(o.r===.18)trees++
  }
  const weight=min(trees,11)-.115*hypot(x-h.x,z-h.z)+sin(h.seed+j*11.1+h.turns);
  if(weight>best){best=weight;goal=j}
 }
 return goal
}
function target(h,g,rand,world){
 const deer=h.kind==='deer',hour=g.trial.hour,active=hour<9||hour>16.25;
 const route=h.territory?patrols[h.territory-1].path:routes[h.kind];
 if(h.panic>0)return atan2(h.x-h.dangerX,h.dangerZ-h.z);
 if(!deer&&active&&h.nextMeal<=0){
  let closest=13,prey=null;
  for(const u of g.hares?.list||[]){
   if(u.dead)continue;
   const dist=d(h,u);
   if(dist<closest){closest=dist;prey=u}
  }
  if(prey&&d(g.p,prey)>6.1){
   if(closest<2.7){
    // A rush makes a live hare bolt, but never removes one from the player's quota.
    prey.idle=0;prey.panic=1.5;h.nextMeal=14+rand()*15;h.idle=2;h.state='伏身听动静';
    voice(g,h,'rustle');return null
   }
   h.state='跟踪雪鞋兔';return atan2(prey.x-h.x,h.z-prey.z)
  }
 }
 let [x,z]=route[h.goal];
 if(hypot(x-h.x,z-h.z)<3.5||h.turns%34===0){
  h.goal=deer&&g.trial.season?.snow>.34&&rand()<.85?coverRoute(h,route,world):
   active?(h.goal+1)%route.length:rand()<.48?route.length-1:2+floor(rand()*2);
  [x,z]=route[h.goal]
 }
 h.state=deer?(g.trial.season?.snow>.34?'寻找避风林':'穿行林缘'):'沿林边巡游';
 return atan2(x-h.x,h.z-z)+(rand()-.5)*.41
}
function choose(h,g,world){
 const rand=seedRandom(h.seed+22691*(++h.turns)),deer=h.kind==='deer',flee=h.panic>0;
 const dir=target(h,g,rand,world);
 if(dir===null)return;
 const stride=(flee?deer?2.6:1.75:deer?1.9:1.5)*(.74+.3*rand()),bias=rand()<.5?1:-1;
 // If a sprint brought the player inside the clearance radius, allow
 // the first stride to increase that separation instead of pinning us.
 const clearance=min(1.95,d(h,g.p));
 let best=-Infinity;
 for(const shift of [0,.42,-.42,.84,-.84,1.28,-1.28,1.8,-1.8,2.5,-2.5,PI]){
  const a=dir+shift*bias,dx=sin(a),dz=-cos(a);
  let len=0,y=h.y;
  for(let r=.245;r<stride+.245;r+=.245){
   const x=h.x+r*dx,z=h.z+r*dz;
   if(!open(g,world,x,z,h.radius)||hypot(g.p.x-x,g.p.z-z)<clearance)break;
   const ground=g.e.height(x,z);
   if(abs(ground-y)>.177)break;
   len=r;y=ground
  }
  if(len<.47)continue;
  const theta=ang(a-h.a),score=len*(.56+.8*cos(shift))-.17*abs(theta)-.22*abs(y-h.y);
  if(score>best){
   best=score;
   h.move={a,hx:h.x,hz:h.z,dx,dz,len,v:0,turn:abs(theta)/(flee?6.6:3.1),
    gait:flee?2:h.state==='跟踪雪鞋兔'?1:0}
  }
  if(score>=stride*1.22)break
 }
 if(!h.move){h.goal=(h.goal+1)%routes[h.kind].length;h.idle=.57}
 else if(!flee&&!h.move.gait&&rand()<.33)h.idle=(g.trial.hour>=9&&g.trial.hour<=16.25?9:2)+rand()*6
}
function advance(g,h,world,dt){
 if(h.harvested)return;
 injuryTick(g,h,dt);
 if(h.dead)return;
 const deer=h.kind==='deer',player=g.p,snow=g.trial.season?.snow||0;
 h.clock+=dt;h.panic=max(0,h.panic-dt);h.stop=max(0,h.stop-dt);h.alarm=max(0,h.alarm-dt);
 h.nextMeal-=dt;h.rustle-=dt;
 const nearby=d(h,player),noise=g.moving?(g.crouch>.4?3:g.sprint?12:6):2.3;
 const loud=g.task?.id==='chop'&&nearby<19;
 if(nearby<noise+(deer?.9:0)||loud)startle(h,player.x,player.z);
 const bear=g.bear;
 if(bear?.active?.(g)&&d(bear,h)<6)startle(h,bear.x,bear.z);
 if(h.signal){
  if(!h.alarm){voice(g,h,'alarm');h.alarm=16}
  h.signal=false
 }
 const alert=h.panic>0;
 if(!alert&&h.move?.gait===2){h.move=null;h.idle=1.8;h.attention=1.3}
 if(nearby<noise+4)h.attention=1.3;
 else h.attention=max(0,h.attention-dt);
 if(alert)h.state=deer?'竖起白尾逃离':'受惊窜逃';
 if(!h.move&&!h.stop){
  if(h.idle<=0)choose(h,g,world);
  else{
   h.idle-=dt;
   if(!alert){
    if(h.attention)h.state='竖耳警戒';
    else if(h.state!=='伏身听动静')h.state=deer?(snow>.34?'啃食枝芽':'低头采食'):'嗅探草丛'
   }
  }
 }
 let speed=0;
 const m=h.move;
 if(m){
  const delta=ang(m.a-h.a),limit=(m.gait===2?6.6:3.1)*dt;
  h.a=ang(h.a+clamp(delta,-limit,limit));m.turn=max(0,m.turn-dt);
  if(!m.turn){
   speed=m.gait===2?(deer?5.05:3.75):m.gait===1?.73:deer?.88:1.09;
   if(m.gait!==2)speed*=1-snow*(deer?.37:.17);
   if(h.wounded)speed*=(.4+.6*min(1,h.hp/52))*(h.limp?.53:1);
   const length=min(speed*dt,m.len-m.v);
   m.v+=length;
   const x=m.hx+m.dx*m.v,z=m.hz+m.dz*m.v;
   if(open(g,world,x,z,h.radius)){
    h.x=x;h.z=z;
    const old=floor(h.phase*2);
    h.phase+=length/(deer?m.gait===2?2.51:1.17:m.gait===2?1.48:.64);
    if(floor(h.phase*2)!==old)voice(g,h,'step')
   }else h.move=null;
   if(m.v>=m.len-1e-6)h.move=null
  }else if(m.turn<.003)m.turn=0
 }
 if(h.wounded)h.state=h.limp?'跛行':h.bleed?'带伤逃离':alert?'受惊逃离':'带伤警戒';
 const browsing=!m&&!alert&&!h.attention&&!h.wounded;
 if(browsing&&h.rustle<0){h.rustle=5+4*abs(sin(h.clock));voice(g,h,'rustle')}
 const smooth=min(dt*8,1);
 h.speed=speed;h.y=g.e.height(h.x,h.z);
 h.motion+=((speed>0?1:0)-h.motion)*smooth;
 h.run+=((speed>2?1:0)-h.run)*smooth;
 h.flag+=((alert?1:0)-h.flag)*smooth;
 const browse=deer?ease(snow*1.6):0;
 const bite=browsing?.18+(.82-.62*browse)*ease(1.3+1.6*sin(h.clock*.96)):m?.054:0;
 h.feed+=(bite-h.feed)*min(dt*(alert?11:3.3),1);
 const turn=ang(atan2(player.x-h.x,h.z-player.z)-h.a);
 const focus=!alert&&h.attention>0?clamp(turn,-1.16,1.16):sin(h.clock*1.67)*.14+.09*sin(h.clock*.48);
 h.look+=(focus-h.look)*min(dt*5.6,1)
}
class Woodland{
 constructor(g,saved){
  this.size=g.cove.trees.length;this.cells=obstacles(g);
  this.list=saved?.list?.map(h=>({...h,move:h.move&&{...h.move}}))||Object.keys(routes).map(kind=>create(kind,g,this));
  if(!saved?.list&&g.cove.wide)patrols.forEach((p,i)=>this.list.push(create(p.kind,g,this,i+1)))
 }
 save(){return {list:this.list.map(h=>({...h,move:h.move&&{...h.move}}))}}
 hitTest(g,origin,dir,range=Infinity,subject=null){
  let best=null;const ray=unit(dir);
  for(const h of this.list)if((!subject||subject===h)&&h.kind==='deer'&&!h.dead&&!h.harvested){
   const hit=trace(g,h,origin,ray,range);if(hit){best=hit;range=hit.distance}
  }
  return best
 }
 follow(g,hit){
  const h=hit.animal;
  if(!hit.anchor)return hit.point;
  let point=hit.point;
  animal(null,h,0,ground(g,h),(name,b,id)=>{
   if(id===hit.anchor.id)point=toWorld(h,plus(b.p,rot(b,hit.anchor.p)))
  });
  return point
 }
 wound(g,hit,charge){
  const h=hit?.animal,zone=hit?.zone;
  if(!h||h.kind!=='deer'||h.dead||h.harvested||!this.list.includes(h)||!injuries[zone])return null;
  const [impact,rate,span]=injuries[zone],force=.45+.55*clamp(charge);
  const damage=Math.round(impact*force);
  h.wounded=true;h.hp=(h.hp??100)-damage;
  h.bleed=(h.bleed||0)+rate*force;
  h.loss=(h.loss||0)+rate*span*force;
  h.zone=zone;h.flinch=1;
  const side=(g.p.x-h.x)*cos(h.a)+(g.p.z-h.z)*sin(h.a);
  h.side=side<0?-1:1;
  if(hit.anchor)h.wounds=[...(h.wounds||[]),hit.anchor];
  if(zone==='前腿'||zone==='后腿')h.limp={rear:zone==='后腿',side:hit.anchor?.side||h.side};
  if(h.hp<=0)collapse(h);
  else{
   startle(h,g.p.x,g.p.z);
   h.panic=max(6.8,h.panic);h.move=null;h.stop=.19;h.alarm=0;h.signal=true;
   h.state=h.limp?'跛行':'受伤'
  }
  return {zone,damage,hp:h.hp,bleed:h.bleed,dead:!!h.dead,fatal:h.hp<=h.loss}
 }
 scare(x,z,radius){
  for(const h of this.list)if(!h.flinch&&hypot(x-h.x,z-h.z)<radius)startle(h,x,z)
 }
 update(g,dt){
  if(this.size!==g.cove.trees.length){this.size=g.cove.trees.length;this.cells=obstacles(g)}
  // Do not emit a whole night's worth of hooves after a sleep transition.
  if(dt>1){
   for(const h of this.list){
    injuryTick(g,h,dt);
    if(h.dead)continue;
    h.idle=0;h.move=null;h.panic=0;h.signal=false;h.goal=0;h.clock+=dt
   }
   return
  }
  for(const h of this.list)advance(g,h,this,dt)
 }
 draw(g,m,ghost){
  if(g.dissection&&(g.lowBlood||!['skin','butcher'].includes(g.task?.id))){
   BuckAnatomy.clear();g.dissection=false
  }
  const cam=g.cam,record=g.structures.find(o=>o.id==='camera'&&g.seconds-o.last>=22);
  ghost.pose();
  for(const h of this.list){
   if(h.harvested)continue;
   const deer=h.kind==='deer',x=h.x-cam.eye[0],y=h.y+(deer?.8:.3)-cam.eye[1],z=h.z-cam.eye[2];
   const depth=x*cam.front[0]+y*cam.front[1]+z*cam.front[2];
   const range=min(hypot(x,y,z),record?d(h,record):Infinity);
   if(range>(deer?68:45)||depth< -1.2&&!record)continue;
   const scale=range*(g.r?.soft?1.6:1)*(deer?1:1.48);
   draw(g,h,m,ghost,scale<12?2:scale<28?1:0)
  }
  m.pose();ghost.pose()
 }
}

// Build local, tapered anatomical sections once per detail level. Surface
// normals follow both the rings and the longitudinal change in cross section.
const plus=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const times=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const mix=(a,b,k)=>plus(times(a,1-k),b,k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>times(a,1/(hypot(...a)||1));
const winter=[.53,.414,.33],sable=[.333,.211,.147],wheat=[.702,.493,.292],copper=[.901,.432,.161],
 russet=[.57,.201,.068],cream=[.98,.931,.815],milk=[1,.99,.951],ink=[.105,.084,.082],dark=[.054,.042,.043];
const cache=new Map();
function build(deer,level,skinned=false){
 const index=level+(deer?3:0)+(skinned?6:0);if(cache.has(index))return cache.get(index);
 const near=level===2,far=!level,n=near?16:far?6:10,rand=seedRandom(44958),parts={};
 const main=deer?winter:copper,back=deer?sable:russet;
 let part;
 function begin(name){part=parts[name]=[]}
 function push(p,n,c){part.push(...p,...n,...c)}
 function rings(samples,strips,hair,at){
  const mesh=strips.map((_,i)=>Array.from({length:samples},(_,j)=>at(i,j*TAU/samples)));
  for(let i=1;i<mesh.length;i++)for(let j=0;j<samples;++j){
   const k=(j+1)%samples,a=mesh[i-1][j],b=mesh[i-1][k],c=mesh[i][k],e=mesh[i][j];
   for(const v of [a,b,c,a,c,e])push(...v);
   if(!near||!hair||skinned&&(part===parts.torso||part===parts.neck))continue;
   if(part===parts.face&&a[0][2]<(deer?-.029:-.026)&&a[0][2]>(deer?-.119:-.091)&&abs(a[0][1])<(deer?.042:.024))continue;
   // Root each guard hair in a fixed patch of the skin. Point towards
   // the rump on the back, down and away from the jaw on the cheeks.
   for(let j=0;j<(deer?6:9);j++){
    const u=rand(),v=rand(),normal=unit(mix(a[1],c[1],u));
    const base=plus(mix(mix(a[0],b[0],u),mix(e[0],c[0],u),v),normal,.0005);
    const side=unit(cross(normal,[.15*rand()-.075,-.49,1]));
    const l=hair*(.42+.72*rand());
    const tip=plus(plus(base,cross(side,normal),l),normal,l*(.24+.34*rand()));
    const color=times(mix(a[2],c[2],v),.8+rand()*.39);
    push(plus(base,side,l*.065),normal,color);
    push(plus(base,side,-l*.065),normal,color);
    push(tip,normal,times(color,1.17))
   }
  }
 }
 function coat(rows,shade,hair=0,samples=n){
  rings(samples,rows,hair,(i,a)=>{
   const [z,h,w,r]=rows[i],x=cos(a),y=sin(a),L=rows[max(0,i-1)],R=rows[min(i+1,rows.length-1)];
   const normal=unit(cross([-w*y,r*x,0],[x*(R[2]-L[2]),R[1]-L[1]+y*(R[3]-L[3]),R[0]-L[0]]));
   const c=times(shade(x,y,z,i),.939+.124*rand());
   return [[x*w,h+y*r,z],normal,c]
  })
 }
 function ellipsoid([x,y,z],[u,v,w],c,m=near?10:far?5:7){
  const segments=max(3,floor(m*.62));
  rings(m,Array(segments+1).fill(1),0,(i,t)=>{
   const phi=(i/segments-.5)*PI,s=sin(phi),r=cos(phi),dx=cos(t)*r,dy=sin(t)*r;
   return [[x+dx*u,y+dy*v,z+s*w],unit([dx/u,dy/v,s/w]),c]
  })
 }
 const hull=deer?
 [[-.508,.012,.012,.037],[-.49,.007,.069,.121],[-.45,.012,.121,.173],[-.375,.006,.161,.216],
  [-.31,-.002,.174,.229],[-.193,-.018,.177,.222],[-.041,-.013,.181,.215],[.105,-.003,.168,.193],
  [.204,.014,.149,.17],[.282,.026,.158,.178],[.352,.025,.172,.184],[.422,.015,.153,.175],
  [.474,-.01,.116,.141],[.51,-.023,.065,.084],[.52,-.022,.006,.022]]:
 [[-.262,.004,.024,.066],[-.239,.003,.05,.092],[-.193,.006,.085,.108],[-.16,0,.086,.115],[-.097,-.005,.086,.112],
  [-.033,-.004,.085,.107],[.027,.001,.079,.098],[.079,.008,.07,.084],[.107,.015,.071,.085],[.17,.016,.076,.088],
  [.215,.007,.065,.077],[.244,-.002,.047,.062],[.254,0,.007,.018]];
 begin('torso');
 coat(hull,(x,y,z)=>{
  let c=mix(deer?wheat:copper,back,ease(.44+y*.61));
  if(deer)c=mix(c,winter,.24+.3*ease(1.4*y));
  c=mix(c,cream,ease((-y-.52+z*.24)*3.16));
  return mix(c,deer?milk:cream,ease((z/(deer?.52:.26)-.81)*5.7)*ease((.31-y)*3.1))
 },deer?.019:.018);
 begin('neck');
 coat(deer?[[-.519,0,.01,.018],[-.49,0,.074,.07],[-.413,-.012,.081,.093],[-.328,-.015,.087,.107],[-.206,-.011,.125,.151],[-.076,0,.162,.193],[.017,0,.166,.185],[.1,0,.101,.115]]:
  [[-.21,0,.014,.016],[-.162,0,.067,.069],[-.125,-.005,.079,.079],[-.085,0,.093,.097],[-.03,0,.087,.104],[.022,0,.082,.083],[.07,0,.052,.063]],
  (x,y,z)=>mix(mix(main,back,ease(.24+y*.88)),cream,ease((-y-(deer?.4:.22))*2.6)*(deer?ease((-z-.151)*5.2):1)),deer?.02:.022);
 begin('tail');
 coat(deer?[[0,0,.024,.022],[.045,-.005,.056,.044],[.089,0,.071,.048],[.15,.002,.072,.036],[.222,.016,.045,.028],[.258,.03,.021,.015],[.287,.038,.001,.002]]:
  [[0,0,.031,.029],[.044,0,.05,.05],[.10,0,.054,.071],[.19,-.004,.065,.076],[.27,.004,.063,.068],[.305,.01,.054,.06],[.327,.016,.05,.051],[.354,.022,.041,.042],[.398,.036,.026,.022],[.434,.052,.001,.001]],
  (x,y,z)=>deer?mix(milk,sable,ease((y-.33)*2.9)*ease((.255-z)*12)):
  mix(mix(copper,back,ease(y+.25)),milk,ease((z-.292-.012*y)*22)),deer?.026:.033,far?6:near?14:8);
 begin('face');
 // Width at the cheek, below the brow and under the jaw differs. Keep a
 // continuous cross section shared by the muzzle, eye sockets and lip line.
 const skull=deer?
 [[-.244,-.05,.0001,.0001],[-.236,-.049,.031,.022],[-.222,-.044,.042,.037],
  [-.203,-.039,.046,.043],[-.181,-.033,.045,.047],[-.153,-.027,.043,.053],
  [-.121,-.02,.047,.059],[-.097,-.016,.054,.065],[-.082,-.012,.059,.072],
  [-.07,-.009,.066,.08],[-.058,-.006,.073,.086],[-.042,-.002,.079,.091],
  [-.02,.005,.084,.095],[.009,.009,.085,.095],[.037,.012,.081,.091],
  [.065,.012,.067,.079],[.094,.003,.046,.058],[.112,-.001,.002,.012]]:
 [[-.149,-.022,.0001,.0001],[-.14,-.021,.015,.015],[-.126,-.02,.022,.022],
  [-.111,-.019,.024,.025],[-.092,-.015,.026,.028],[-.079,-.011,.029,.033],
  [-.071,-.008,.032,.037],[-.064,-.006,.037,.041],[-.058,-.005,.045,.046],
  [-.051,-.004,.052,.051],[-.041,-.003,.063,.056],[-.026,-.002,.072,.062],
  [-.008,.001,.078,.067],[.014,.002,.08,.069],[.039,.005,.072,.065],
  [.064,.004,.053,.049],[.083,.006,.008,.012]];
 const scale=deer?1:.578,ey=deer?.014:.009,ez=deer?-.061:-.059;
 const brow=deer?[.72,.594,.432]:[.94,.575,.289],jaw=deer?[.786,.721,.63]:[.925,.849,.738];
 function section(z){
  let i=1;while(i<skull.length-1&&z>skull[i][0])i++;
  const a=skull[i-1],b=skull[i],u=clamp((z-a[0])/(b[0]-a[0]));
  return [a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2]),a[3]+u*(b[3]-a[3])]
 }
 function breadth(y,z){
  const [h,w,r]=section(z),dy=clamp((y-h)/r,-.999,.999);
  const browRidge=ease(1-hypot((z-ez)/(.046*scale),(y-ey-.022*scale)/(.021*scale)));
  const cheek=ease(1-hypot((z-ez-.026*scale)/(.066*scale),(y+.019*scale)/(.048*scale)));
  const lip=deer?ease((-.143-z)*25):ease((-.08-z)*44);
  const groove=ease(1-abs(y+(deer?.056:.03))/(scale*.009))*lip;
  const jowl=(deer?1-.125*ease((-dy-.25)*1.7):1-.1*ease((dy-.21)*1.7))-.068*groove;
  return w*sqrt(1-dy*dy)*(jowl+.049*browRidge+.065*cheek)
 }
 function skin(sign,y,z,lift=0){
  const dx=(a,b)=>breadth(y+a,z+b)-breadth(y-a,z-b);
  return [[sign*(breadth(y,z)+lift),y,z],unit([sign*.003,-dx(.0015,0),-dx(0,.0015)])]
 }
 function mask(y,z,v){
  const dx=(z-ez)/scale,dy=(y-ey)/scale;
  const orbit=hypot(dx/.041,(dy-.13*dx)/.029);
  const muzzle=ease(((deer?-.133:-.073)-z)/(.062*scale));
  const forehead=ease((v-.04)*1.35)*ease((.018-z)*13);
  let c=mix(main,back,.53*forehead+.13*ease((v+.25)*3));
  if(deer){
   c=mix(c,[.246,.155,.109],.67*ease((v+.02)*2.4)*ease((-.086-z)*12));
   c=mix(c,jaw,ease((-.34-v)*2.32));
   c=mix(c,cream,ease((muzzle-.16)*2.1)*ease((.42-v)*2.25));
   c=mix(c,ink,ease((-.213-z)*65)*ease((v+.1)*3.75))
  }else{
   // Black whisker pads flow into a swept band of white cheek fur.
   const boundary=-.29+.19*sin(34*z+.87)-.13*ease((z+.018)*25);
   c=mix(c,jaw,ease((boundary-v)*4));
   c=mix(c,cream,muzzle*ease((.21-v)*3.8));
   const stripe=ease(1-hypot((dy-.57*dx+.009)/.022,(dx+.026)/.041));
   c=mix(c,ink,.93*stripe)
  }
  c=mix(c,brow,.96*ease((1.4-orbit)*2.22));
  c=mix(c,ink,.71*ease((.79-orbit)*2.78));
  return times(c,.965+.07*rand())
 }
 const count=near?24:far?8:14;
 rings(count,skull,0,(i,t)=>{
  const [z,h,,r]=skull[i],x=cos(t),v=sin(t),y=h+r*v;
  const [p,n]=skin(x<0?-1:1,y,z);
  // The two centre seams meet exactly, even when a row is nearly flat.
  if(abs(x)<.001){p[0]=0;n[0]=0}
  if(i===0||i===skull.length-1)n[2]=i?1:-1;
  return [p,unit(n),mask(y,z,v)]
 });
 // Tapered guard hairs sweep backwards along the jaw, never across the eye.
 if(near)for(const s of [-1,1])for(let i=0;i<(deer?235:330);i++){
  const z=skull[1][0]+rand()*(deer?.302:.199),v=rand()*1.84-.94,[h,,r]=section(z),y=h+v*r;
  if(hypot((z-ez)/.043,(y-ey)/.031)<scale||z<(deer?-.199:-.115)&&v<-.09)continue;
  const [p,n]=skin(s,y,z,.0001),c=mask(y,z,v);
  const tuft=(deer?.008:.014)*(cheekSize(z,v))*(.46+rand()*.8);
  const tangent=unit(cross(n,[0,-.42+.14*rand(),1]));
  const tip=plus(plus(p,cross(tangent,n),tuft),n,tuft*(.22+.32*rand()));
  push(plus(p,tangent,tuft*.07),n,c);push(plus(p,tangent,-tuft*.07),n,c);
  push(tip,n,times(c,.95+.26*rand()))
 }
 function cheekSize(z,v){return .5+.83*ease((z-ez)*29)*ease((.36-v)*1.7)}
 // A small, recessed seam between the light lower jaw and the dark upper lip.
 for(const s of [-1,1]){
  const rows=near?20:far?5:9;
  let last;
  for(let i=0;i<=rows;i++){
   const u=(i/rows)**1.47,z=deer?-.244+.094*u:-.149+.079*u;
   const y=(deer?-.057+.008*u:-.028+.006*u)-scale*.004*sin(u*PI);
   const radius=(.0015+.0013*sin(u*PI)-.0012*u)*scale;
   const q=[-1,0,.78,1.42].map((k,j)=>{
    const [p,n]=skin(s,y+k*radius,z,[.0002,.0018,.00145,.00035][j]*scale);
    if(i===0)p[0]=0;
    p[2]-=.0028*scale*ease(1-u*6);
    return [p,n,[jaw,dark,ink,main][j]]
   });
   if(i)for(let j=1;j<4;j++)for(const v of [last[j-1],q[j-1],q[j],last[j-1],q[j],last[j]])push(...v);
   last=q
  }
  if(near)for(let i=0;i<(deer?7:10);i++){
   const t=i%5,z=(deer?-.215:-.127)+scale*.009*t,y=(deer?-.046:-.022)+scale*(.009*floor(i/5)+.006*rand());
   const [p,n]=skin(s,y,z),l=(.63+.39*rand())*(deer?.032:.049);
   const slope=-.76+i*.077+.18*rand(),dir=.12+.19*t;
   const mid=plus(p,[s,slope*.75+.14,dir*.72],l*.56),tip=plus(p,[s,slope,dir],l);
   const a=plus(p,[0,.00049,0]),b=plus(p,[0,-.00049,0]),w=plus(mid,[0,.00053,0]);
   const c=i%4?[.376,.322,.247]:jaw;
   for(const point of [a,b,mid,a,mid,w,w,mid,tip])push(point,n,c)
  }
 }
 // Each half of the nose is a fan around a real nostril. Its rolled alar
 // rim turns into a recessed dark opening, rather than a dot on the skin.
 begin('nose');
 for(const s of [-1,1]){
  const levels=far?[0,.28,.45,1,1.2]:[0,.18,.255,.321,.393,.5,.76,1,1.2];
  rings(near?24:far?6:12,levels,0,(i,t)=>{
   // Include both points where the seam meets the outline, with identical
   // positions on the mirrored half even on the coarse mesh.
   const angle=t*3/TAU,A=atan2(.88,-.57),B=atan2(-1.12,-.57)+TAU;
   t=angle<1?angle*A:angle<2?A+(angle-1)*(B-A):B+(angle-2)*(TAU-B);
   const a=cos(t),b=sin(t),q=.57*a+.12*b;
   const end=min(sqrt(q*q+1-.57*.57-.12*.12)-q,a<0?-.57/a:2);
   const u=levels[i],r=u<.4?u:min(end,.4+(end-.4)*(u-.4)/.6);
   const x=max(0,.57+r*a),y=.12+r*b;
   const h=sqrt(max(0,1-x*x-y*y)),k=ease((.32-r)*12);
   const cleft=.048*ease(1-abs(x)*10)*ease(.42-y);
   const depth=h+.109*ease(1-abs(r-.32)*11)-.22*k-cleft-(u>1?.49:0);
   const taper=u>1?.78:1;
   const p=[s*x*(.92+.14*y)*(deer?.042:.017)*taper,y*taper*(deer?.026:.0103)-(deer?.022:.013),
    -(deer?.219:.135)-depth*(deer?.035:.019)];
   const lip=(r>.324?.25:-.38)*ease(1-abs(r-.319)*6);
   const n=unit([s*(x+lip*a),1.3*y+.53*lip*b,-h]);
   const c=mix([.139,.12,.114],[.016,.011,.013],max(k,cleft*10));
   return [p,n,times(c,.94+.1*rand())]
  })
 }
 // Lens and corresponding lids share the same almond-shaped boundary.
 // Offset along the scalp and curve the normals against the orbit's axis.
 const eyeW=deer?.0176:.0086,eyeH=deer?.0116:.0063,slant=deer?.0014:.0024;
 const segments=near?24:far?8:12;
 function eye(s,u,v,lift){
  const z=ez+eyeW*u,y=ey+eyeH*v+slant*u;
  return skin(s,y,z,scale*lift)
 }
 function almond(x){return 1-.46*x*x+.09*x}
 begin('iris');
 for(const s of [-1,1]){
  const levels=far?[0,1]:[0,.25,.43,.47,.69,.89,1.08];
  rings(segments,levels,0,(i,t)=>{
   const x=cos(t),y=sin(t),r=levels[i];
   const px=deer?.75:.278,py=deer?.39:.82;
   const u=r<.45?x*px*r/.43:x*(px+(1.08-px)*(r-.47)/.61);
   const v=(r<.45?y*py*r/.43:y*(py+(1.08*almond(x)-py)*(r-.47)/.61));
   const [p]=eye(s,u,v,.0073-.0049*(u*u+.72*v*v));
   const normal=unit([s*(deer?1+.53*u:.67+.76*u),v*.79+.14,(deer?-.54:-.78)+.86*u]);
   const iris=times(deer?[.408,.231,.102]:[.887,.496,.153],
    (.87+.17*sin(t*7)+.09*cos(t*11))*(1-.55*ease(y+.21)));
   const c=r<.45?[.019,.012,.014]:r>=1?dark:times(iris,r>.8?.49:1);
   return [p,normal,c]
  })
 }
 // Precompute corresponding open and closed eyelids. Closing the eye
 // sweeps the margin over the cornea; the brow and tear furrow stay put.
 for(const shut of [false,true]){
  begin(shut?'lidClosed':'lid');
  for(const s of [-1,1]){
   const levels=far?[0,.1,.33]:[0,.09,.18,.29,.45,.67,1];
   rings(segments,levels,0,(i,t)=>{
    const x=cos(t),y=sin(t),r=levels[i],top=y>0;
    const seam=-.17*(1-x*x);
    const u=x*(1+1.09*r);
    const open=y*almond(x)*(top?1.04:.86);
    const v=open+y*1.12*r-(shut?(open-seam)*(1-r):0);
    const dome=.0073-.0049*(u*u+.72*v*v);
    const roll=ease(1-abs(r-.118)*6)*.0018;
    const lift=(1-ease((r-.52)*2.1))*(max(.0022,dome)+.00175+roll+(shut?.0018:0))-.0023*ease((r-.7)*4);
    const [p,normal]=eye(s,u,v,lift);
    const n=unit(plus(normal,[s*x*.18,y*(r>.13?.37:-.28),x*.22]));
    const rim=deer?mix(brow,cream,top?.61:.43):mix(copper,ink,top?.28:.70);
    const c=r<.16?(i?ink:dark):r<.29?times(sable,.64):
     mix(rim,mask(p[1],p[2],(p[1]-section(p[2])[0])/section(p[2])[2]),ease((r-.44)*1.9));
    return [p,n,c]
   });
   if(near)for(let i=0;i<17;i++){
    const x=-.69+i*.101;
    const y=shut?-.17*(1-x*x):sqrt(1-x*x)*almond(x);
    const lift=(shut?.0105:.0088)-.0049*(x*x+.72*y*y);
    const [p,n]=eye(s,x,y,lift);
    const l=scale*(.004+.005*abs(sin(i*4.83)));
    push(plus(p,[0,0,.00054*scale]),n,dark);push(plus(p,[0,0,-.00054*scale]),n,dark);
    push(plus(p,[s,shut?-.43:.31+.26*x,.37*x],l),n,sable)
   }
  }
 }
 begin('ear');
 const ear=deer?[[-.046,.006,.008],[-.023,.026,.021],[0,.03,.023],[.028,.044,.019],
  [.056,.053,.018],[.087,.055,.016],[.122,.044,.012],[.153,.031,.009],[.179,.015,.007],[.191,.001,.001]]:
  [[-.033,.004,.005],[-.023,.028,.02],[-.01,.039,.023],[.005,.042,.022],[.021,.039,.018],
   [.046,.031,.015],[.068,.021,.012],[.088,.012,.007],[.098,.005,.004],[.103,.001,.001]];
 function auricle(i,t){
  const x=cos(t),z=sin(t),[h,w,r]=ear[i],u=h/ear.at(-1)[0];
  const ridge=ease((abs(x)-.47)*2.97)*ease((.986-abs(x))*16);
  const pocket=(deer?.019:.018)*ease((u+.12)*3.1)*ease((1-u)*2.21);
  const depth=z*r-pocket*(x*x+.44*ridge)+u*(deer?.022:.009);
  const n=unit([x*(z<0?-.43:.82)+x*ease((abs(x)-.84)*8),u*.26,z]);
  const lining=mix([.247,.128,.103],deer?[.83,.692,.551]:[.73,.505,.349],ease(.01+u*.94+.39*abs(x)));
  let c=z<0?mix(lining,cream,ease((abs(x)-.53)*3.83)):deer?main:ink;
  c=mix(c,ink,ease((u-(deer?.85:.79))*8));
  c=mix(main,c,ease((u+.15)*5.3));
  return [[x*w,h,depth],n,times(c,.91+.16*rand())]
 }
 rings(near?22:far?6:12,ear,0,auricle);
 if(near)for(let i=0;i<170;i++){
  const row=1+floor(rand()*8),t=PI+rand()*PI;
  const [p,n,c]=auricle(row,t),[q]=auricle(row-1,t);
  const root=mix(p,q,rand()),l=(.011+.009*rand())*ease((ear.at(-1)[0]-root[1])*48);
  const tip=plus(root,[-.52*cos(t),.81,-.45],l);
  const color=mix(c,cream,(.25+.62*abs(cos(t)))*ease((ear.at(-1)[0]*.94-root[1])*58));
  push(plus(root,[.0007,0,0]),n,c);push(plus(root,[-.0007,0,0]),n,c);push(tip,n,color)
 }
 // Preserve the direction of the bridge, cheek and ear hairs as the
 // animal moves. Flatten the arc around the muzzle in local space.
 if(!far)for(const name of ['face','lid','ear']){
  const uv=parts[name+'UV']=[],v=parts[name],s=deer?1.8:2.45;
  for(let i=0;i<v.length;i+=9){
   const x=v[i],y=v[i+1],z=v[i+2];
   if(name==='ear')uv.push(y*s*1.6,(x-.12*y+.23*z)*s);
   else{
    const h=section(z)[0];
    uv.push((z-.24*abs(x))*s*1.7,(atan2(abs(x),y-h)*.075+.14*z)*s)
   }
  }
 }
 // Each beam curves out and then forward. Tines branch up from it,
 // unlike the branching forks of a mule deer's rack.
 if(deer){
  begin('rack');
  function beam(path){
   rings(near?9:far?4:6,path,0,(i,t)=>{
    const p=path[i],axis=unit(plus(path[min(path.length-1,i+1)],path[max(i-1,0)],-1));
    const a=unit(cross(axis,[1,0,0])),b=cross(axis,a);
    const normal=plus(times(a,cos(t)),b,sin(t));
    const c=times(mix([.418,.264,.145],[.927,.812,.621],ease((p[1]-.122)*3.8)),.89+.12*sin(t*4)+.08*rand());
    return [plus(p,normal,p[3]),normal,c]
   })
  }
  beam([[.038,.063,.015,.019],[.061,.105,.02,.021],[.082,.149,.02,.019],[.145,.205,.016,.016],
   [.207,.255,-.034,.013],[.236,.284,-.112,.012],[.219,.302,-.194,.009],[.165,.328,-.266,.006],[.112,.356,-.287,.001]]);
  beam([[.085,.147,.02,.012],[.086,.184,-.019,.01],[.084,.234,-.033,.006],[.072,.273,-.027,.001]]);
  beam([[.182,.235,-.014,.013],[.184,.286,.003,.012],[.169,.364,.016,.008],[.142,.419,.009,.001]]);
  beam([[.23,.278,-.103,.012],[.222,.334,-.108,.009],[.199,.392,-.121,.004],[.184,.407,-.138,.001]]);
  if(!far)beam([[.213,.303,-.201,.008],[.201,.345,-.206,.005],[.182,.369,-.221,.001]])
 }

 // Long axis is a fraction of shoulder-knee, knee-hock or hock-ankle.
 function leg(name,shape,length,pigment){
  begin(name);
  if(near&&deer){
   // Blend toward the next anatomical landmark without a polygonal corner
   // at the knee or the bulge of the shoulder.
   const row=j=>shape[min(shape.length-1,max(0,j))],dense=[];
   for(let i=0;i<shape.length-1;i++){
    const at=(j,k)=>row(j)[k]||0;
    dense.push(shape[i],[0,1,2,3].map(k=>(9*(at(i,k)+at(i+1,k))-at(i-1,k)-at(i+2,k))/16))
   }
   dense.push(shape.at(-1));shape=dense
  }
  rings(near?(deer?19:12):far?5:7,shape,0,(i,t)=>{
   const [u,r,w,dz=0]=shape[i],x=cos(t),z=sin(t);
   const a=shape[max(0,i-1)],b=shape[min(i+1,shape.length-1)];
   const normal=unit([x,(b[1]-a[1])/(length*(b[0]-a[0])),z*r/w]);
   if(near&&deer&&(name==='shoulder'||name==='haunch')){
    const bury=ease((.6-u)*1.32);
    normal[2]*=1-.52*bury;normal[1]*=1-.39*bury
   }
   return [[x*r*(deer?1.086:1),u,z*w*(deer?1.075:1)+dz],normal,times(pigment(u,x,z),.94+.12*rand())]
  })
 }
 const color=(u,x,z)=>mix(mix(mix(back,main,.54),main,ease((u+.19)*1.4)),deer?wheat:ink,ease((u-.41)*1.73)*.86);
 leg('shoulder',deer?[[-.57,.012,.019],[-.24,.044,.095],[.1,.076,.126],[.42,.077,.12],[.72,.059,.083],[1,.046,.056],[1.17,.024,.026]]:
  [[-.49,.006,.012],[-.21,.031,.05],[.12,.04,.062],[.52,.039,.053],[.79,.033,.042],[.99,.026,.033],[1.12,.016,.02]],deer?.27:.115,color);
 leg('haunch',deer?[[-.53,.014,.021],[-.24,.051,.11],[.08,.085,.153],[.39,.088,.148,.017],[.71,.078,.122,.024],[.92,.062,.087,.016],[1.16,.029,.036]]:
  [[-.48,.012,.014],[-.23,.026,.047],[.1,.041,.07],[.39,.038,.071,.006],[.73,.035,.058,.012],[.95,.029,.038],[1.11,.019,.017]],deer?.3:.11,color);
 leg('shank',deer?[[-.22,.027,.034],[.06,.048,.066],[.29,.043,.061],[.68,.027,.034],[.98,.032,.043],[1.12,.017,.018]]:
  [[-.14,.01,.014],[.1,.023,.032],[.35,.02,.028],[.78,.012,.014],[1,.015,.018],[1.13,.006,.008]],deer?.27:.11,
  (u,x,z)=>deer?mix(wheat,winter,.55+.24*z):mix(russet,ink,ease(.38+u*1.6)));
 leg('cannon',deer?[[-.09,.014,.016],[.02,.029,.036],[.24,.021,.027],[.73,.021,.025],[.91,.026,.03],[1.09,.019,.023]]:
  [[-.11,.007,.009],[.07,.013,.016],[.59,.012,.014],[.97,.013,.014],[1.07,.009,.012]],deer?.21:.08,
  (u,x,z)=>deer?mix(wheat,sable,.36-.3*z):ink);
 begin('foot');
 if(deer){
  ellipsoid([0,-.023,-.016],[.023,.043,.03],winter,far?5:8);
  for(const s of [-1,1]){
   ellipsoid([.016*s,-.059,-.035],[.016,.024,.051],ink,far?4:7);
   if(near)ellipsoid([.014*s,-.012,.014],[.009,.018,.009],ink,5)
  }
 }else{
  ellipsoid([0,-.012,-.008],[.019,.017,.03],ink,far?4:7);
  if(!far)for(let i=-1;i<=1;i++)ellipsoid([.011*i,-.021,-.028],[.008,.01,.014],dark,5)
 }
 for(const key of Object.keys(parts))parts[key]=new Float32Array(parts[key]);
 parts.hull=hull;
 cache.set(index,parts);
 return parts
}
function rot(b,p){
 return plus(plus(times(b.X,p[0]),b.Y,p[1]),b.Z,p[2])
}
function frame(parent,p,pitch=0,yaw=0,roll=0){
 const c=cos(yaw),s=sin(yaw),u=cos(pitch),v=sin(pitch);
 const right=[c,0,s],up=[-s*v,u,c*v],back=[-s*u,-v,c*u];
 const X=plus(times(right,cos(roll)),up,sin(roll)),Y=plus(times(up,cos(roll)),right,-sin(roll));
 if(!parent)return {p,X,Y,Z:back};
 return {p:plus(parent.p,rot(parent,p)),X:rot(parent,X),Y:rot(parent,Y),Z:rot(parent,back)}
}
function ground(g,h){
 const s=sin(h.a),c=cos(h.a);
 return (x,z)=>g.e.height(h.x+x*c-z*s,h.z+z*c+x*s)-h.y
}
const toWorld=(h,[x,y,z])=>[h.x+x*cos(h.a)-z*sin(h.a),h.y+y,h.z+x*sin(h.a)+z*cos(h.a)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Intersect both sides of the skin. No allocation in the triangle loop.
function closest(v,o,d,range){
 let best=range;
 for(let i=0;i<v.length;i+=27){
  const ax=v[i],ay=v[i+1],az=v[i+2];
  const ux=v[i+9]-ax,uy=v[i+10]-ay,uz=v[i+11]-az;
  const vx=v[i+18]-ax,vy=v[i+19]-ay,vz=v[i+20]-az;
  const px=d[1]*vz-d[2]*vy,py=d[2]*vx-d[0]*vz,pz=d[0]*vy-d[1]*vx;
  const det=px*ux+py*uy+pz*uz;
  if(abs(det)<1e-10)continue;
  const x=o[0]-ax,y=o[1]-ay,z=o[2]-az;
  const u=(x*px+y*py+z*pz)/det;
  if(u<0||u>1)continue;
  const qx=y*uz-z*uy,qy=z*ux-x*uz,qz=x*uy-y*ux;
  const w=(d[0]*qx+d[1]*qy+d[2]*qz)/det;
  if(w<0||u+w>1)continue;
  const t=(vx*qx+vy*qy+vz*qz)/det;
  if(t>0&&t<best)best=t
 }
 return best
}
function trace(g,h,origin,dir,range){
 const mid=[h.x,h.y+.81,h.z],offset=plus(mid,origin,-1);
 const along=clamp(dot(offset,dir),0,range);
 if(hypot(...plus(offset,dir,-along))>1.7)return null;
 const s=sin(h.a),c=cos(h.a),local=([x,y,z])=>[x*c+z*s,y,z*c-x*s];
 const o=local(plus(origin,[h.x,h.y,h.z],-1)),d=local(dir);
 const eye=g.cam?.eye||origin,dist=hypot(...plus(eye,mid,-1))*(g.r?.soft?1.6:1);
 let best=null;
 animal(null,h,dist<12?2:dist<28?1:0,ground(g,h),(name,b,id,v,side,rear)=>{
  if(name==='rack'||name==='ear'||name==='tail'||name==='iris'||name==='lid'||name==='nose')return;
  // Limb frames stretch one axis to span two live joints. Invert all
  // three axes, retaining the world-space ray parameter in metres.
  const a=cross(b.Y,b.Z),b1=cross(b.Z,b.X),c=cross(b.X,b.Y),det=dot(a,b.X);
  if(abs(det)<1e-9)return;
  const invert=p=>[dot(a,p)/det,dot(b1,p)/det,dot(c,p)/det];
  const eye=invert(plus(o,b.p,-1)),dirBone=invert(d);
  const distance=closest(v,eye,dirBone,range+1e-8);
  if(distance>range||!Number.isFinite(distance))return;
  const p=plus(eye,dirBone,distance);
  const zone=name==='face'?'头部':name==='neck'?'颈部':
   name==='torso'?(p[2]<-.021?'胸腔':p[2]<.262?'腹部':'臀部'):
   name==='shoulder'&&p[1]<.5?'胸腔':name==='haunch'&&p[1]<.53?'臀部':rear?'后腿':'前腿';
  range=distance;
  best={animal:h,zone,point:plus(origin,dir,distance),distance,anchor:{id,p,axis:times(dirBone,-1),side}}
 });
 return best
}
function animal(m,h,level,terrain,visit,lowBlood=false,peel=h.skinned?1:0,anatomy=null,coat=0){
 const deer=h.kind==='deer',parts=build(deer,level,peel>=.7);
 const p=[0,0,0],n=[0,0,0],color=[0,0,0];
 const eyelid=h.dead?1:1-ease(abs((h.clock+.17*sin(h.clock))%(deer?4.7:3.61)-1.52)/.129);
 function place(name,b,side=0,rear=false){
  const v=parts[name],{X,Y,Z,N=Y}=b;
  if(visit)visit(name,b,name+side+(rear?'r':'f'),v,side,rear);
  if(!m)return;
  if(anatomy&&BuckAnatomy.part(m,b,name,side,rear,anatomy,parts.hull))return;
  const shut=name==='lid'&&eyelid>0?parts.lidClosed:null;
  const wet=name==='iris'||name==='nose';
  const grainUV=parts[name+'UV'];
  const winter=deer&&coat&&!wet&&name!=='rack'&&name!=='foot'&&name!=='lid'?coat:0;
  const dressed=peel>0&&['torso','neck','shoulder','haunch','shank'].includes(name);
  const fur=level>0&&!['foot','rack'].includes(name),uv=[0,0];
  for(let i=0;i<v.length;i+=9){
   for(let j=0;j<3;j++){
    p[j]=b.p[j]+v[i]*X[j]+v[i+1]*Y[j]+v[i+2]*Z[j];
    n[j]=v[i+3]*X[j]+v[i+4]*N[j]+v[i+5]*Z[j];
    if(shut){
     p[j]+=eyelid*((shut[i]-v[i])*X[j]+(shut[i+1]-v[i+1])*Y[j]+(shut[i+2]-v[i+2])*Z[j]);
     n[j]+=eyelid*((shut[i+3]-v[i+3])*X[j]+(shut[i+4]-v[i+4])*N[j]+(shut[i+5]-v[i+5])*Z[j])
    }
    color[j]=v[i+6+j]
   }
   // Grey-brown winter guard hairs. Only warm fur pigments change;
   // preserve the white belly/tail, dark face, rack, hide and wounds.
   if(winter){
    const warm=max(0,color[0]-color[2])*winter;
    color[0]-=.31*warm;color[1]+=.047*warm;color[2]+=.33*warm
   }
   if(wet){uv[0]=name==='iris'?1:.18;m.v(p,n,color,25,uv);continue}
   if(grainUV){
    const j=2*i/9;
    uv[0]=grainUV[j];uv[1]=grainUV[j+1];
    m.v(p,n,color,23,uv);continue
   }
   // A widening strip follows the pull of the hide. Keep progress local
   // to this frame so cancelling can never persist a partial reward.
   const reveal=dressed?(peel===1?1:ease(1+5*(peel-.14-abs(p[2])*.62-abs(p[0])*.35))):0;
   if(reveal){
    const baseR=color[0],baseG=color[1],baseB=color[2];
    // Warm sinew bands follow the limb, with a muted alternative palette.
    const band=abs(sin(v[i+2]*27+v[i+1]*7+v[i]*26));
    const grain=.64+.17*color[0]+.16*band;
    const pale=band**14*.38;
    color[0]=grain*(lowBlood?.61:.555)+pale*.42;
    color[1]=grain*(lowBlood?.452:.112)+pale*.54;
    color[2]=grain*(lowBlood?.315:.098)+pale*.48;
    if(reveal<1){
     color[0]=baseR+(color[0]-baseR)*reveal;
     color[1]=baseG+(color[1]-baseG)*reveal;
     color[2]=baseB+(color[2]-baseB)*reveal
    }
    uv[0]=v[i+2]*1.1+v[i]*.61;
    uv[1]=v[i+1]*.6+v[i]*.15+v[i+2]**2*.34;
    m.v(p,n,color,23,uv)
   }else if(fur){
    // Bind the grain to the untransformed body sections, not world space.
    const vertical=name==='shoulder'||name==='haunch'||name==='shank'||name==='cannon';
    const a=v[i]+v[i+2]*1.22,scale=deer?1:1.42;
    uv[0]=scale*(vertical?v[i+1]*.19:a);
    uv[1]=scale*(vertical?v[i+2]+.34*v[i]+.018*v[i+1]**2:v[i+1]+.23*a+.13*v[i]);
    m.v(p,n,color,23,uv)
   }else m.v(p,n,color)
  }
 }
 function span(name,a,b,side,rear){
  const Y=plus(b,a,-1),N=times(unit(Y),-1),X=fall?root.X:[1,0,0],Z=unit(cross(X,N));
  place(name,{p:a,X,Y,Z,N},side,rear)
 }
 const fall=h.fall||0,rest=ease(fall),side=h.side||1,recoil=sin(PI*(h.flinch||0))*(1-rest);
 const t=h.clock,phase=h.phase,motion=h.motion*(1-rest),run=h.run*(1-rest),feed=h.feed*(1-rest),flag=h.flag*(1-rest);
 const g=phase*TAU,bounce=motion*(.5-.5*cos(2*g))*.016+run*max(0,sin(g))*(deer?.135:.044);
 const limp=h.limp?motion*max(0,h.limp.side*sin(g))*(1-rest):0;
 const base=(deer?.831:.307)+bounce+.004*sin(t*2.61)-.058*limp+.051*recoil;
 const z0=deer?.375:.164;
 const slope=clamp(atan2(terrain(0,-z0)-terrain(0,z0),2*z0),-.46,.46);
 const pitch=slope-.071*run*cos(g)-.047*feed+.011*sin(g)*motion;
 const roll=.027*motion*cos(g)+side*(.15*recoil+1.55*ease((fall-.25)/.74));
 const settle=ease(fall*1.21);
 const root=frame(null,[0,base+(.177-base)*settle,0],pitch-.24*sin(fall*PI)+.1*recoil,0,roll);
 // Mature buck. Scale the trunk independently of the skull, feet and rack.
 // Ray tests, arrow attachments and anatomical layers share these frames.
 const breath=1+(1-rest)*.009*sin(2.61*t+.42);
 const chest=deer?{p:root.p,X:times(root.X,1.128*breath),Y:times(root.Y,1.045),Z:times(root.Z,1.126)}:root;
 place('torso',chest);
 const nibble=sin(t*8)*feed*.02;
 const neckPitch=(deer?1.043:.639)-(deer?1.8:1.51)*feed+.06*flag+.025*sin(t*2.45)-.22*run
  +.29*recoil-.91*rest-.09*limp-(h.wounded?.26*(1-rest):0);
 const headLift=(deer?-.21:-.12)+.08*flag-.87*feed+.04*sin(t*1.98)+nibble+.24*recoil-.16*rest;
 const throat=deer?[0,.063,-.375]:[0,.028,-.166];
 let yaw=h.look*.36*(1-rest)-side*.127*rest;
 let neck=frame(root,throat,neckPitch,yaw);
 if(fall>.48){
  // Rest the cheek on its own patch of ground. At the water's edge the
  // shoulder slope alone can leave the head buried in a rise or floating.
  const q=plus(neck.p,neck.Z,-.49);
  const correction=clamp((terrain(q[0],q[2])+.115-q[1])/.48,-.43,.43);
  yaw+=side*correction*ease((fall-.48)/.52);
  neck=frame(root,throat,neckPitch,yaw)
 }
 const face=frame(neck,[0,0,deer?-.474:-.168],headLift-neckPitch,h.look*.64*(1-rest),.021*sin(2.48*t)-side*.49*rest);
 place('neck',neck);place('face',face);
 place('nose',face);
 if(eyelid<.999)place('iris',face);
 place('lid',face);
 const wag=.15*sin(t*2.7)+.185*motion*sin(g);
 place('tail',frame(root,deer?[0,.072,.515]:[0,.035,.215],
  deer?1.146-2.69*flag+.13*sin(2.7*t):.663-.55*run+.07*sin(2.5*t),wag));
 for(const s of [-1,1]){
  const twitch=.23*max(0,sin(t*1.81+s))**8*sin(21*t);
  place('ear',frame(face,deer?[s*.053,.049,.043]:[s*.045,.04,.016],
   -.22*headLift+.085*sin(t*.69)+.38*run,s*(.61+.132*sin(t*2+s)+twitch),
   -s*((deer?.73:.24)+.08*sin(t*1.4)+twitch-.18*flag)));
  if(deer){
   const rack=frame(face,[0,0,0],.03+.05*s);
   rack.X=times(rack.X,s);place('rack',rack)
  }
  for(const rear of [false,true]){
   const exposed=anatomy?.mode==='section'&&anatomy.face===s;
   const z=(rear?z0:-z0+.011)+(exposed?(rear?.03:-.089):0),x=s*(deer?.118:.045);
   const top=plus(root.p,rot(root,[x,rear?.009:0,z]));
   // Four-beat walk blends into a suspension gallop. During stance the
   // hoof slides backwards in local space by the *travelled* distance.
   let a=phase+(s<0?.5:0)+(rear?.25:0);
   const runAt=phase+(s<0?.096:0)+(rear?.492:0);
   a+=ang(TAU*(runAt-a))*run/TAU;
   const u=a-floor(a),stance=.61-.32*run;
   const swing=clamp((u-stance)/(1-stance));
   const pull=u<stance?u/stance:1-ease(swing);
   const hurt=h.limp?.rear===rear&&h.limp.side===s;
   const length=motion*(deer?.71:.39)*(hurt?.5:1);
   const hockZ=z+s*(deer?.046:.023)*(1-motion)+(pull-.5)*length+(rear?(deer?.035:.02):0);
   const kick=sin(swing*PI)*motion;
   const lift=kick*((deer?.108:.054)+run*(deer?.18:.07))+(hurt?.096:0);
   let foot=[x,terrain(x,hockZ)+lift+(deer?.081:.03),hockZ];
   let hock=mix(foot,top,rear?.324:.339);
   hock[2]+=(rear?(deer?.101:.049):-(deer?.019:.008))+kick*(deer?.06:.04);
   let joint=mix(top,hock,.49);
   joint[2]+=(rear?-1:1)*((deer?rear?.117:.045:rear?.043:.012)+kick*(deer?.084:.03));
   joint[1]+=kick*(rear?.014:.04);
   if(fall){
    // The legs tuck under first, then unfold unequally on the slope.
    const upper=s===side;
    const bend=sin(fall*PI),reach=(upper?.48:.63)-.23*bend;
    const fold=(v,y,d)=>{
     const p=plus(root.p,rot(root,[x,y,z+d]));
     p[1]=max(p[1],terrain(p[0],p[2])+(upper?.088:.036));
     return mix(v,p,ease(fall*1.64))
    };
    joint=fold(joint,-reach*.36,rear?-.18:.122);
    hock=fold(hock,-reach*.67,rear?.07:-.092);
    foot=fold(foot,-reach,rear?(upper?-.088:.19):(upper?-.32:-.164))
   }
   span(rear?'haunch':'shoulder',top,joint,s,rear);
   span('shank',joint,hock,s,rear);
   span('cannon',hock,foot,s,rear);
   place('foot',frame(null,foot,slope*.4-.5*kick*(1-swing),0,roll),s,rear)
  }
 }
}
function draw(g,h,m,ghost,level){
 const deer=h.kind==='deer',terrain=ground(g,h);
 m.pose(h.x,h.y,h.z,h.a);
 // Keep the shaft in the struck bone's frame while the animal turns, limps
 // and falls. A knife task hides it temporarily until the arrow is returned.
 const bind=h.wounds?.length&&!h.skinned?(name,b,id)=>{
  for(const w of h.wounds){
   if(w.id!==id)continue;
   const p=plus(b.p,rot(b,w.p)),axis=unit(rot(b,w.axis));
   if(!g.lowBlood&&level)m.oval(p,[.03,.026,.033],[.315,.051,.041],7,4);
   if(!h.arrows||g.task?.id==='skin')continue;
   const tip=toWorld(h,plus(p,axis,-.08)),tail=toWorld(h,plus(p,axis,.49));
   m.pose();FieldKit.shaft(g,m,tip,tail,1,1,.57);m.pose(h.x,h.y,h.z,h.a)
  }
 }:null;
 const dressing=g.task?.id==='skin'&&g.task.o===h;
 const peel=h.skinned?1:dressing?ease((g.task.t/g.task.duration-.27)/.49):0;
 let anatomy=null;
 if(deer&&level===2&&h.dead&&!g.lowBlood&&g.task?.o===h){
  const u=g.task.t/g.task.duration;
  if(dressing&&u>=.732)anatomy={mode:'muscle',face:h.side||1};
  if(g.task.id==='butcher'){
   const step=Math.round(16*ease((u-.17)/.4));
   anatomy=step?{mode:'field',face:h.side||1,open:step/16}:{mode:'muscle',face:h.side||1}
  }
 }
 if(anatomy)g.dissection=true;
 animal(m,h,level,terrain,bind,g.lowBlood,peel,anatomy,ease(((g.trial.season?.autumn||0)-.13)*1.4));
 if(!level)return;
 ghost.pose(h.x,h.y,h.z,h.a);
 const snow=g.trial.season?.snow||0;
 const shadowY=(x,z)=>window.Tracking?Tracking.ground(g,h.x+x*cos(h.a)-z*sin(h.a),h.z+x*sin(h.a)+z*cos(h.a),snow)-h.y+.012:terrain(x,z)+.012;
 const center=[0,shadowY(0,0),0];
 const down=h.fall||0;
 const up=[0,1,0],shade=[.071,.048,.026],alpha=[.46-.22*h.run*(1-down)+.21*down,0],fade=[0,0];
 let last;
 for(let i=0;i<=16;i++){
  const x=sin(TAU*i/16)*(deer?.436+.13*down:.21),z=cos(TAU*i/16)*(deer?.861+.25*down:.38)-.14*down;
  const p=[x,shadowY(x,z),z];
  if(last){
   ghost.v(center,up,shade,11,alpha);ghost.v(last,up,shade,11,fade);ghost.v(p,up,shade,11,fade)
  }
  last=p
 }
}
Woodland.model=(m,kind,mode='coat',face=1)=>{
 const anatomy=kind==='deer'&&mode!=='coat'?{mode,face,fine:true}:null;
 animal(m,{kind,phase:.09,clock:0,feed:0,look:0,run:0,motion:0,flag:0},2,()=>0,null,false,mode==='muscle'?1:0,anatomy)
};
window.Woodland=Woodland
})();



;// Midland painted turtles, measured in metres. Each moves along its own
// submerged trunk and loops back through the water after a disturbance.
(()=>{
'use strict';
const {sin,cos,min,max,PI,abs,hypot,atan2}=Math,{clamp,d}=Land;
const tau=2*PI,skin=[.129,.155,.116],stripe=[.93,.708,.23],red=[.85,.245,.078],dark=[.042,.051,.038];
const shells=[];
function shell(m,near){
 const key=+near;
 if(!shells[key]){
  const b=new Mesh(true),n=near?88:32,h=near?22:9;
  let prev;
  // Offset the seams on the central and costal plates. The scarlet
  // crescents run around the low rim, leaving the crown nearly black.
  for(let j=0;j<=h;j++){
   const v=j/h*PI*.5,r=cos(v),y=sin(v),row=[];
   for(let i=0;i<=n;i++){
    const a=i*tau/n,x=r*cos(a),z=r*sin(a),w=abs(x);
    const wide=.067*(1+z*.109);
    const lobe=(.5+z*.49)*5+.23*w+.11*sin(w*16)+(w>.30?.5:0);
    const seam=min(abs(w-.30)*5,abs(lobe-Math.round(lobe)));
    const ridge=min(1,seam*8),rim=.5+.5*sin(22*a+.06);
    const pigment=.78+.45*y+.05*cos(z*87+x*22)+.055*sin(x*21-z*19);
    const base=j<2&&rim>.53&&y<.09?red:j===0?[.72,.452,.163]:[.145,.163,.107];
    row.push([[wide*x,.017+.049*y-.005*z*z+.001*ridge,.091*z],[x*1.1,y*1.62,z*.85],base.map(q=>q*pigment*(.57+.43*ridge))]);
    if(i&&j)for(const u of [prev[i-1],row[i-1],row[i],prev[i-1],row[i],prev[i]])b.v(...u)
   }
   prev=row
  }
  b.oval([0,.012,0],[.065,.014,.088],[.69,.443,.14],n/2,5);
  shells[key]=b.a.data.slice(0,b.a.length)
 }
 const a=shells[key],v=[],normal=[],color=[];
 for(let i=0;i<a.length;i+=12){
  for(let j=0;j<3;j++){v[j]=a[i+j];normal[j]=a[i+3+j];color[j]=a[i+6+j]}
  m.v(v,normal,color)
 }
}
function model(m,time=1,swim=0,near=true){
 shell(m,near);
 const nod=.004*sin(time*1.45),ext=-.032*swim+.003*sin(time*.91),h=.044+nod-.027*swim;
 const z=-.121-ext;
 m.pole([0,.018,-.061],[0,h,z],.019,.011,skin,9);
 m.oval([0,h,z],[.016,.015,.026],skin,near?17:7,near?9:4);
 m.pole([0,.012,.079],[0,.006,.116],.009,.0006,skin,6);
 for(const s of [-1,1]){
  for(const f of [-1,1]){
   const beat=swim*sin(time*8.4+s*f*1.64),knee=[s*.059,.013+beat*.007,f*.061],paw=[s*(.072+.015*swim),.002+swim*.01,f*.077+beat*.024];
   m.pole([s*.028,.013,f*.044],knee,.014,.009,skin,6);
   m.pole(knee,paw,.01,.007,skin,7);
   m.oval(paw,[.01,.005,.015],skin,7,4);
   if(near){
    m.pole([s*.061,knee[1]+.009,knee[2]],[paw[0],paw[1]+.006,paw[2]],.002,.001,red,5);
    for(let j=-1;j<=1;j++)m.pole([paw[0]+j*.004,paw[1],paw[2]+f*.009],[paw[0]+j*.006,paw[1]-.002,paw[2]+f*.019],.0012,.0002,stripe,4)
   }
  }
  if(!near)continue;
  for(let j=-1;j<=1;j++){
   let last;
   const end=j===0?.004:j===1?.009:-.019;
   for(let i=0;i<=20;i++){
    const u=i/20,dz=.049+(end-.049)*u,shift=z+dz;
    const t=clamp((shift+.061)/(z+.061)),line=(.006-.002*u)*j-.002*cos(9*u+j);
    const cy=.018+(h-.018)*t;
    const r=max((.019-.008*t)*Math.sqrt(max(0,1-(line/.015)**2)),.016*Math.sqrt(max(0,1-(dz/.026)**2-((cy+line-h)/.015)**2)));
    const p=[s*r,cy+line,shift],size=.0012*(.91+.28*sin(14*u+j));
    if(last)m.pole(last,p,size,size*.96,j<0&&u<.67?red:stripe,5);
    last=p
   }
  }
  m.oval([s*.005,h+.004,z-.023],[.0015,.0011,.0029],dark,6,4);
  m.oval([s*.014,h+.004,z-.01],[.003,.0045,.0045],stripe,8,5);
  m.oval([s*.016,h+.004,z-.011],[.0024,.0032,.003],dark,8,4);
  m.oval([s*.018,h+.005,z-.012],[.0007,.0008,.0006],[1,.96,.79],5,3);
  m.pole([s*.014,h-.004,z-.01],[s*.002,h-.005,z-.026],.0008,.0006,dark,4)
 }
}
function snag(m,detail){
 const sides=detail?34:12,steps=detail?13:5;
 let prev;
 for(let i=0;i<=steps;i++){
  const t=i/steps,row=[];
  for(let j=0;j<=sides;j++){
   const a=tau*j/sides;
   const r=(.128-.049*t)*(.996+.066*sin(5*a+t*3)+.028*cos(12*a+8*t));
   const z=.68-1.3*t+((!i||i===steps)?.061*sin(a*9)+.026*sin(17*a):0);
   const y=.041-.122*t+.018*sin(4.7*t);
   const moss=sin(a)*.35+sin(t*18+3*a)*.16;
   const shade=moss>.42?[.42,.458,.216]:[.523,.411,.284];
   const p=[r*cos(a)+.032*sin(t*4+.94)-.018,y+r*sin(a),z];
   const n=[cos(a+.085*sin(14*a+t*4)),sin(a),-.082];
   row.push([p,n,shade,24,[j/sides+.019*sin(11*t+6*a),t*1.55]]);
   if(j&&i)for(const q of [prev[j-1],row[j-1],row[j],prev[j-1],row[j],prev[j]])m.v(...q);
   if(j&&(!i||i===steps))m.tri([0,y,z],row[j-1][0],p,[.255,.184,.096])
  }
  prev=row
 }
 m.pole([.05,.017,.35],[.218,.146,.53],.04,.018,[.45,.391,.303],7,24);
 if(detail){
  for(let j=0;j<14;j++){
   const x=.105*sin(j*2.4);
   const y=.078+.075*cos(x*12);
   m.pole([x,y-.018,.52+j*.008],[x+.016,y,.674+.047*sin(j*1.53)],.011,.0007,[.49,.352,.181],4)
  }
 }
}
class Painted{
 static model=model;
 constructor(g,s){
  const r=Land.seedRandom(g.trial.seed^0x77191);
  const cold=g.trial.weather.temp<9||g.trial.weather.rain>.16||g.trial.hour<7.7||g.trial.hour>17;
  this.list=s?.map(a=>({...a}))||[-1,1].map((side,i)=>{
   const x=side*(i?17+r()*6:6+r()*3);
   let z=Land.shore(x)-.9;
   while(g.e.height(x,z)>-.23&&z>-78)z-=.12;
   return {kind:'turtle',x,z,hx:x,hz:z,y:.118,a:0,phase:r()*6,time:r()*8,level:cold?1:0,flee:0,state:cold?'水下划行':'晒背'}
  });
  if(!s)this.update(g,0)
 }
 save(){return this.list.map(q=>({...q}))}
 scare(x,z,r){for(const q of this.list)if(d(q,{x,z})<r)q.flee=18}
 update(g,dt){
  const {hour,weather,season}=g.trial;
  for(const q of this.list){
   const dist=d(g.p,q);
   q.flee=max(0,q.flee-dt);
   if(dist<(g.sprint&&g.moving?5:g.crouch>.5?1.25:2.65))q.flee=16;
   const cold=weather.temp<9||weather.rain>.16||hour<7.7||hour>17;
   const winter=season&&((season.day??g.trial.day)>=10||(season.ice||0)>.03);
   q.resting=!!winter;
   if(winter){
    // Overwinter on the lakebed. Keep the same animal in the save,
    // but no surface calls, ripples, sunbathing or paddling.
    q.x=q.hx;q.z=q.hz-2.35;q.y=g.e.height(q.x,q.z)+.018;
    q.level=1;q.state='潜入湖底越冬';q.splash=-10;
    continue
   }
   const swim=q.flee||cold||d(g.p,{x:q.hx,z:q.hz})<2.15;
   const old=q.level;q.time+=dt;
   q.level=clamp(old+(swim?dt*.82:-dt*.27));
   const u=q.level,v=clamp((u-.56)/.44),w=q.time*.68+q.phase;
   q.x=q.hx+.4*v*sin(w);q.z=q.hz-u*.91-v*(.53+.41*cos(w));
   q.a=atan2(v*cos(w),1-v-.85*v*sin(w))+(swim?0:PI*sin(v*PI)**2);
   const along=clamp((.68+u*.91)/1.3);
   const surface=.17-.17*along+.018*sin(4.7*along);
   q.y=max(g.e.height(q.x,q.z)+.018,surface-.02*u-.225*v+.087*v*sin(w-.8));
   q.state=u===0?'晒背':u<1?(swim?'滑进水里':'往木头上爬'):'水下划行';
   if(old<.56&&u>=.56&&dt<1){q.splash=g.seconds;g.fauna.call(q.kind,q,'splash')}
  }
 }
 draw(g,m,ghost){
  for(const q of this.list){
   const dist=d(q,g.p);if(dist>40)continue;
   const {hx:x,hz:z}=q;
   m.pose(x,0,z);
   snag(m,dist<12);
   if(dist<17&&(g.under||!q.resting&&q.y>-.29))model(m.pose(q.x,q.y,q.z,q.a),q.time,q.level,dist<4.5);
   const t=g.seconds-(q.splash??-10);
   if(t>=0&&t<1.52&&!g.under){
    ghost.pose(x,.014,z-.48);
    for(let i=0;i<24;i++){
     const p=(j,r)=>[sin(tau*j/24)*r,0,cos(tau*j/24)*r],r=.08+t*.44;
     for(const [j,off]of [[i,0],[i+1,0],[i,1],[i,1],[i+1,0],[i+1,1]])
      ghost.v(p(j,r+.033*off),[0,1,0],[.8,.89,.96],11,[off?0:.62*(1-t/1.52),0])
    }
   }
  }
  m.pose();ghost.pose()
 }
}
window.Painted=Painted
})();



;// 寒霜湖 · Yellow perch, smallmouth bass, northern pike.
// The eye, scales, fin membranes and gill edges all deform with one spine.
(()=>{
'use strict';
const {min,max,sin,cos,abs,sqrt,PI,atan2,floor,hypot}=Math;
const clamp=(n,a=0,b=1)=>min(max(n,a),b);
const lengths={perch:.31,bass:.37,pike:.52};
const index={perch:0,bass:1,pike:2};
const hue=n=>[(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
const tint=(c,k)=>c.map(v=>v*k);
const mix=(a,b,q)=>a.map((v,i)=>v+(b[i]-v)*q);
// Stations from snout to the caudal peduncle, in fractions of total length.
// [station, half-width, half-height, vertical offset].
const hull={
 perch:[[0,.007,.01,-.024],[.042,.036,.049,-.019],[.117,.056,.087,-.014],[.194,.074,.117,.001],[.27,.079,.133,.012],[.35,.081,.138,.014],[.44,.077,.135,.01],[.52,.073,.128,.009],[.609,.063,.11,.007],[.68,.052,.093,.006],[.738,.043,.07,.004],[.803,.03,.044,0],[.863,.021,.035,0]],
 bass:[[0,.021,.012,.009],[.032,.049,.058,.002],[.096,.068,.1,-.005],[.15,.078,.127,0],[.214,.091,.147,.007],[.295,.101,.159,.013],[.38,.102,.164,.016],[.48,.094,.154,.011],[.595,.077,.125,.007],[.677,.053,.088,0],[.755,.034,.056,-.006],[.818,.025,.046,-.004],[.855,.016,.044,0]],
 pike:[[0,.014,.006,-.016],[.015,.035,.011,-.016],[.043,.041,.017,-.013],[.092,.045,.025,-.014],[.12,.043,.041,-.006],[.161,.049,.054,.002],[.22,.054,.069,.002],[.285,.061,.078,.003],[.39,.065,.082,.005],[.52,.062,.081,.004],[.625,.053,.07,0],[.714,.041,.058,0],[.795,.029,.039,0],[.846,.017,.025,.001],[.881,.012,.023,.001]]
};
const prepared=new Map();
function build(kind,detail,cooked){
 const m=new Mesh(true),pike=kind==='pike',bass=kind==='bass';
 const close=detail===2,far=detail===0,segments=close?20:far?6:10;
 const stations=hull[kind],skin=cooked?0:20,membrane=cooked?0:21;
 const dark=hue(cooked?0x392018:0x181812),lip=hue(cooked?0x94542e:0xd7bb83);
 const amber=hue(cooked?0x9d4c24:pike?0xb16d30:bass?0x83653c:0xdd772b);
 const dorsal=hue(cooked?0x673827:pike?0xad8644:bass?0x82683d:0xa48c40);
 const lateral=hue(cooked?0xac6336:pike?0x648050:bass?0x956a36:0xc4943a);
 const point=(x,y,u)=>[x,y,u-.5];
 function section(u){
  let i=1;while(i<stations.length-1&&u>stations[i][0])i++;
  const a=stations[i-1],b=stations[i];
  return mix(a,b,clamp((u-a[0])/(b[0]-a[0])))
 }
 function side(s,u,h,bump=0){
  const [,w,r,y]=section(u);return point(s*(w*sqrt(max(0,1-h*h))+bump),y+h*r,u)
 }
 let prev;
 for(let i=0;i<stations.length;i++){
  const [u,w,r,y]=stations[i],row=[];
  const a=stations[max(0,i-1)],b=stations[min(stations.length-1,i+1)];
  for(let j=0;j<=segments;j++){
   const angle=j*2*PI/segments,h=sin(angle),x=cos(angle);
   const nx=x,ny=h*w/r,nz=-(nx*x*(b[1]-a[1])+ny*(h*(b[2]-a[2])+b[3]-a[3]))/(b[0]-a[0]);
   const len=hypot(nx,ny,nz);
   row.push([point(x*w,y+r*h,u),[nx/len,ny/len,nz/len],tint(lateral,(1-.25*h)*(cooked?.84+.21*sin(31*u+6*h):1)),skin,[index[kind]+(u-.5)*.28,h]]);
   if(j&&prev)for(const v of [prev[j-1],row[j-1],row[j],prev[j-1],row[j],prev[j]])m.v(...v)
  }
  if(!i||i===stations.length-1)for(let j=1;j<=segments;j++)m.tri(row[j-1][0],point(0,y,u),row[j][0],lip);
  prev=row
 }
 // Bilateral fins are tapered fans; each ray shares the membrane's root.
 function fin(count,root,tip,color,barred=false,s=1){
  const n=far?4:close?count*2:count,segs=close?4:1;
  let prev;
  for(let i=0;i<=n;i++){
   const u=i/n,a=root(u),b=tip(u),row=[];
   for(let j=0;j<=segs;j++){
    const v=j/segs,p=mix(a,b,v*(close&&i%2?.964:1));
    p[0]+=.006*s*sin(v*PI)*sin(8*u);
    const bands=barred?.79+.28*sin(21*v+14*u+sin(37*u))-.18*cos(48*u+v*4):1;
    row.push([p,[s*.908,.41,.045*cos(11*u)],tint(color,bands*(1.24-.5*v)),membrane,[u*count,v]]);
    if(i&&j)for(const q of [prev[j-1],prev[j],row[j],prev[j-1],row[j],row[j-1]])m.v(...q)
   }
   prev=row
  }
 }
 const base=(a,b,h)=>u=>side(0,a+(b-a)*u,h);
 if(pike){
  fin(16,base(.653,.803,.86),u=>point(.002,.046+.077*sin(1.2+u*1.82)+.025*sin(u*5),.706+.126*u),amber,true);
  fin(12,base(.69,.797,-.86),u=>point(-.002,-.062-.068*sin(1.13+u*1.91),.734+.097*u),amber,true)
 }else{
  fin(bass?10:13,base(.24,.49,.93),u=>point(.002,.156+.078*sin(PI*u**.65)-.024*u,.269+.225*u),dorsal);
  fin(13,base(bass?.475:.52,.726,.9),u=>point(-.002,.127+.069*sin(PI*u)-.072*u,(bass?.483:.552)+(bass?.268:.204)*u),dorsal);
  fin(10,base(.56,.727,-.86),u=>point(-.002,-.142+.064*u-.032*sin(u*PI),.625+.118*u),amber)
 }
 fin(19,u=>point(0,(u-.5)*(pike?.047:.068),.812),u=>{
  const v=u*2-1;
  return point(.003*sin(v*4),v*(pike?.098:bass?.12:.107),1-(1-abs(v)**1.57)*(bass?.028:.069)-(pike?.027:.014)*abs(v)**17)
 },dorsal,pike);
 for(const s of [-1,1]){
  const v=pike?.49:.27;
  fin(8,u=>side(s,v+.044*u,-.8),u=>point(s*(pike?.059:.088),(pike?-.115:bass?-.193:-.171)+.023*u-.015*sin(PI*u),v+.051+.056*u),amber,pike,s);
  const g=pike?.249:.26;
  fin(12,u=>side(s,g-.013*u,-.08-.27*u),u=>point(s*(pike?.075:.116),-.028-(pike?.051:.085)*u,g+(pike?.105:.148)-.044*u*u),dorsal,false,s);
  if(far)continue;
  const eye=pike?.141:bass?.133:.111,eh=pike?.32:bass?.34:.36,dia=pike?.014:.027;
  const e=side(s,eye,eh,.001),iris=hue(cooked?0xb18e57:bass?0xb95a25:0xd7a945);
  const lens=(offset,f,c,k=0)=>m.oval([e[0]+offset*dia*s,e[1],e[2]],[.334*dia,dia*f,dia*f],c,close?16:6,close?6:3,k);
  lens(0,1.16,dark);lens(.16,1,iris);lens(.243,.7,dark);
  // Roast interpolates both streams by vertex index. Keep even the eye
  // highlight in both versions, dimming the cooked eye to a matte amber.
  m.oval([e[0]+s*.577*dia,e[1]+.24*dia,e[2]-.25*dia],[dia*.06,dia*.15,dia*.15],hue(cooked?0x9d7645:0xeef7e9),6,3,cooked?0:8);
  // Continuous crescent at the edge of the operculum and a dark jaw seam.
  for(const edge of [false,true]){
   let last;
   for(let j=0;j<=10;j++){
    const u=j/10;
    const at=offset=>edge?side(s,(pike?.188:.197)+.054*sin(u*PI)+offset,.78-1.59*u,.002):
     side(s,.002+u*(pike?.154:bass?.145:.083),.13-u*(pike?.36:.44)+offset*6,.002);
    const row=[at(-.004),at(.003),at(.008)];
    if(last){
     m.quad(last[0],row[0],row[1],last[1],edge?tint(dark,1.57):dark);
     if(close)m.quad(last[1],row[1],row[2],last[2],lip)
    }
    last=row
   }
  }
  const nostril=side(s,eye*.62,.47);
  if(close)m.oval(nostril,[.004,.005,.006],dark,5,3)
 }
 return m.a.data.slice(0,m.a.length)
}
// Store the immutable anatomy per LOD, then transform the cached stream
// directly. No triangle creation or allocation in the per-vertex hot loop.
function model(m,kind='perch',o={}){
 const detail=o.close?2:o.far?0:1,key=index[kind]*6+detail+(o.cooked?3:0);
 let data=prepared.get(key);
 if(!data){data=build(kind,detail,o.cooked);prepared.set(key,data)}
 const L=o.length||lengths[kind],phase=o.phase??(o.time||0)*10.3,swim=clamp(o.moving??.4);
 const force=o.cooked?0:.018+.092*swim;
 const tilt=o.pitch||0,A=cos(tilt),B=sin(tilt);
 const points=[],c=[],n=[],uv=[];
 // Evaluate the lateral displacement and derivative at fixed stations.
 const bends=[],tangents=[];
 for(let i=0;i<=32;i++){
  const t=i/32,a=phase-t*4.4;
  bends.push(sin(a)*force*t*t);
  tangents.push(force*t*(2*sin(a)-4.4*t*cos(a)))
 }
 for(let i=0;i<data.length;i+=12){
  const k=data[i+11],z=data[i+2],slot=clamp(32*(z+.5),0,32),j=min(31,floor(slot)),v=slot-j;
  const q=tangents[j]+v*(tangents[j+1]-tangents[j]),cosine=1/sqrt(1+q*q),sine=cosine*q;
  const x=data[i];
  points[0]=(x*cosine+bends[j]+v*(bends[j+1]-bends[j]))*L;points[1]=data[i+1]*L;points[2]=(z-x*sine)*L;
  n[0]=data[i+3]*cosine+data[i+5]*sine;n[1]=data[i+4];n[2]=data[i+5]*cosine-data[i+3]*sine;
  if(tilt){
   const y=points[1],ny=n[1];
   points[1]=A*y-B*points[2];points[2]=B*y+A*points[2];
   n[1]=A*ny-B*n[2];n[2]=B*ny+A*n[2]
  }
  c[0]=data[i+6];c[1]=data[i+7];c[2]=data[i+8];uv[0]=data[i+9];uv[1]=data[i+10];
  m.v(points,n,c,k,uv)
 }
}

// All fish are backed by the existing nine 22 m stock sectors. A shoal
// circles its own littoral patch, never a patch centred on the camera.
const slotKind=(i,j)=>j===2&&!(i%2)?'pike':j===3||j===7?'bass':'perch';
const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const sector=x=>clamp(floor((x+99)/22),0,8);
function patches(seed){
 const beds=[],shelves=[];
 for(let i=0;i<9;i++){
  const r=Land.seedRandom(seed+i*3141);
  const x=(i-4)*21.3+(i===4?0:r()*4-2);
  const bed={x,z:Land.shore(x)-6.8};
  const edge=x+(i%2===0?4.3:-4.3);
  const shelf={x:edge,z:Land.shore(edge)-9.4};
  beds.push(bed);shelves.push(shelf)
 }
 return {beds,shelves}
}
function newFish(g,school,i,j,kind=slotKind(i,j)){
 const id=i*256+j,rand=Land.seedRandom(g.trial.seed^Math.imul(id+31,35711));
 const home=(kind==='bass'?school.shelves:school.beds)[i];
 const angle=rand()*2*PI,r=kind==='pike'?1.82:.42+rand()*1.13;
 const x=home.x+sin(angle)*r,z=g.config?.basin?home.z+cos(angle)*r:min(home.z+cos(angle)*r,Land.shore(x)-4);
 const depth=kind==='bass'?1.14:kind==='pike'?.94:.48+rand()*.33;
 return {kind,id,i,j,x,z,y:max(g.e.height(x,z)+.28,-depth),depth,a:rand()*2*PI,
  length:lengths[kind]*(kind==='perch'?.71+rand()*.32:.92+rand()*.21),
  speed:.12,phase:rand()*24,angle,panic:0,rest:kind==='pike'?3+rand()*6:0,
  lunge:0,fx:0,fz:0,state:kind==='pike'?'静候猎物':kind==='bass'?'沿石滩巡游':'结群游动'}
}
function bolt(f,x,z){
 f.panic=1.36;
 f.fx=f.x-x;f.fz=f.z-z;f.lunge=0
}
// One member of the school can break the surface during an ambush. The
// same individual is visible from above and below, including mid-air saves.
function leap(g,f,step,d){
 const j=f.jump;
 j.t+=step;
 const y=j.base+j.t*(j.up-4.905*j.t);
 if(j.t<j.end){
  f.y=max(y,g.e.height(f.x,f.z)+.218);
  f.pitch=atan2(j.up-9.81*j.t,max(.36,f.speed))*clamp(1-(j.t-j.end+.21)/.21);
  f.state=y>0?'跃出水面':'躲避追击'
 }else f.pitch=0;
 if(!j.out&&j.t>=j.rise){j.out=[f.x,0,f.z]}
 if(!j.back&&j.t>=j.fall){
  j.back=[f.x,0,f.z];
  if(d<900&&step<.28)g.fauna?.call?.('perch',f,'splash')
 }
 if(j.t>j.fall+.96)delete f.jump
}
function snapshot(f){
 return f.jump?{...f,jump:{...f.jump}}:{...f}
}
// The cover is generated at fixed lake coordinates, with no per-frame search
// for foliage or rocks. Blades sway from the root; the cobbles sit on the bed.
function habitat(g,m,bed,seed,rocks){
 const dist=dist2(g.p,bed);if(dist>196)return;
 const fade=clamp((196-dist)/111);
 const rand=Land.seedRandom(seed+311);
 for(let i=0;i<(rocks?17:28);i++){
  const x=bed.x+(rand()-.5)*3.54,z=bed.z+(rand()-.5)*2.27;
  const y=g.e.height(x,z),r=.082+rand()*.18;
  const color=rocks?[.21+r*.47,.23+r*.51,.23+r*.4]:[.191+r*.37,.303+r*.44,.105+r*.4];
  if(y>-.6)continue;
  if(rocks){m.oval([x,y-(1-fade)*r,z],[r*1.3,r*.72,r],color,6,3,3);continue}
  for(let j=0;j<6;j++){
   const a=i+j*2.396,h=fade*min(-y-.18,r*(2.19+sin(a)*.85)),sway=.105*sin(g.seconds*1.6+z+x);
   let last;
   for(let u=0;u<=1;u+=.25){
    const w=(1.02-u)*.017,H=y+h*u-.03;
    const point=sign=>[x+u*u*(.08*sin(a)+sway)+w*sign*cos(a),H,z+.125*u*u*cos(a)-w*sign*sin(a)];
    const row=[point(-1),point(1)];
    if(last)m.quad(last[0],last[1],row[1],row[0],tint(color,.71+u*.48));
    last=row
   }
  }
 }
}
class Shoals{
 constructor(g,saved){
  Object.assign(this,g.config?.basin?{beds:Basin.beds,shelves:Basin.shelves}:patches(g.trial.seed));
  this.list=saved?.list?.map(snapshot)||[];
  this.sync(g);
 }
 sync(g){
  const stock=g.cove.fish,counts=Array(stock.length).fill(0);
  for(const f of this.list)counts[f.i]++;
  for(let i=0;i<stock.length;i++)if(counts[i]!==stock[i]){
   if(counts[i]>stock[i]){
    let n=0;this.list=this.list.filter(f=>f.i!==i||++n<=stock[i])
   }else{
    const used=new Set(this.list.filter(f=>f.i===i).map(f=>f.j));
    for(let j=0;counts[i]<stock[i];j++)if(!used.has(j)){
     this.list.push(newFish(g,this,i,j));counts[i]++
    }
   }
  }
  this.stock=stock.slice()
 }
 save(){return {list:this.list.map(snapshot)}}
 // At dawn the game redistributes one unit of stock between neighbouring
 // reaches. Transfer an existing fish instead of rolling a new species.
 move(g,i,k){
  this.sync(g);
  const f=this.list.find(a=>a.i===i&&a.kind==='perch')||this.list.find(a=>a.i===i);
  if(!f||k===i)return;
  const used=new Set(this.list.filter(a=>a.i===k).map(a=>a.j));
  let j=0;while(used.has(j))j++;
  const next=newFish(g,this,k,j,f.kind);
  next.length=f.length;
  delete f.jump;f.pitch=0;
  Object.assign(f,next);
  this.stock=null
 }
 pick(g,q,i,rand){
  this.sync(g);
  if(!g.catches&&this.list.some(f=>f.i===i&&f.kind==='perch'))return 'perch';
  const hour=g.trial.hour,dawn=hour<10||hour>=17;
  let score=Infinity,kind='perch';
  for(const f of this.list)if(f.i===i){
   let weight=(f.kind==='pike'?(dawn?3.2:1.4):f.kind==='bass'?2.1:1);
   // Preserve every stocked fish. Cold bass spend less time chasing
   // prey near the surface, but an isolated bass still takes the lure.
   if(f.kind==='bass')weight*=1-.83*(g.trial.season?.ice||0);
   weight*=1+8/(1+dist2(q,f)*.29);
   const draw=-Math.log(max(.0000001,rand()))/weight;
   if(draw<score){kind=f.kind;score=draw}
  }
  return kind
 }
 target(f){
  let nearest=null,best=Infinity;
  for(const a of this.list)if(a.i===f.index&&a.kind===(f.kind||'perch')){
   const d=dist2(a,f.q);
   if(d<best){best=d;nearest=a}
  }
  return nearest
 }
 keep(g,f){
  const caught=this.target(f)||this.list.find(a=>a.i===f.index);
  if(caught)this.list.splice(this.list.indexOf(caught),1);
  this.scare(f.q.x,f.q.z,3);
  this.stock=null
 }
 scare(x,z,radius){
  for(const f of this.list)if((f.x-x)**2+(f.z-z)**2<radius*radius)bolt(f,x,z)
 }
 update(g,dt){
  if(!this.stock||g.cove.fish.some((n,i)=>n!==this.stock[i]))this.sync(g);
  if(!(dt>0))return;
  const t=g.seconds,p=g.p,rod=g.rod,ice=g.trial.season?.ice||0;
  const hooked=rod?.bite?this.target(rod):null;
  const active=g.swim||p.aboard!=null;
  for(const f of this.list){
   const d=dist2(p,f),pike=f.kind==='pike',bass=f.kind==='bass';
   if(f.jump&&ice>.06){delete f.jump;f.pitch=0;f.y=min(-.21,f.y)}
   // Only integrate full-speed when the fish or the bobber is nearby.
   if(d>900&&f!==hooked&&!f.jump){
    f.lag=(f.lag||0)+dt;if(f.lag<.36)continue
   }
   const step=min(.45,dt+(f.lag||0));f.lag=0;
   f.panic=max(0,f.panic-step);f.rest=max(0,f.rest-step);f.lunge=max(0,f.lunge-step);
   const home=(bass?this.shelves:this.beds)[f.i];
   let vx=0,vz=0,goal=f.depth,speed=.35;
   if(f===hooked&&rod.phase==='wait'&&rod.t>rod.wait-2.4){
    vx=rod.q.x-f.x;vz=rod.q.z-f.z;
    speed=min(1.76,hypot(vx,vz)*1.85);goal=.25;f.state='试探鱼饵'
   }else{
    if(active&&d<(g.moving?4.8:1.16)&&f.panic<.3)bolt(f,p.x,p.z);
    if(f.panic>0){
     vx=f.fx;vz=f.fz;speed=.34+1.39*f.panic;goal+=.32;f.state='受惊游离'
    }else if(pike){
     const u=f.angle+t*.22;
     vx=home.x+cos(u)*.82-f.x;vz=home.z+sin(u)*.61-f.z;
     speed=min(.44,.14*hypot(vx,vz));f.state='潜伏在水草边';
     if(f.rest<=0){
      let nearest=null,best=8;
      for(const prey of this.list)if(prey.kind==='perch'&&prey.i===f.i){
       const d=dist2(f,prey);
       if(d<best){best=d;nearest=prey}
      }
      if(nearest){
       f.lunge=.72;f.rest=16+5*cos(f.angle+t);
       f.fx=nearest.x-f.x;f.fz=nearest.z-f.z;
       if(ice<=.06&&nearest!==hooked&&!nearest.jump&&nearest.y>-.98&&g.e.height(nearest.x,nearest.z)<-.96){
        const base=nearest.y,peak=.16+.085*sin(5*f.angle+t)**2;
        const up=sqrt(19.62*(peak-base)),rim=sqrt(19.62*peak);
        nearest.jump={base,t:0,up,rise:(up-rim)/9.81,fall:(up+rim)/9.81,end:2*up/9.81}
       }
       for(const prey of this.list)if(prey.kind==='perch'&&dist2(f,prey)<8.6)bolt(prey,f.x,f.z);
       if(d<196&&(g.under||!ice||!(window.Winter?.state?.(g,f.x,f.z)>0)))g.fauna?.call?.('pike',f,'strike')
      }
     }
     if(f.lunge>0){vx=f.fx;vz=f.fz;speed=2.69;goal=.52;f.state='冲出伏击'}
    }else{
     const u=f.i*4+t*(bass?.23:.307),r=(bass?2.31:1.52)*(1-.53*ice);
     vx=home.x+r*cos(u)+.82*cos(f.angle)-f.x;
     vz=home.z+.69*r*sin(u)+.58*sin(f.angle)-f.z;
     speed=min(bass?.63:.56,.081+hypot(vx,vz)*.42);
     f.state=ice>.42?(bass?'贴底缓游':'冰下结群'):bass?'沿石滩巡游':'结群游动';
     if(!bass&&d<441)for(const other of this.list){
      if(other===f||other.i!==f.i||other.kind!=='perch')continue;
      const sep=dist2(f,other);
      if(sep<.16){
       const force=.21/(.02+sep);
       vx+=(f.x-other.x)*force;vz+=(f.z-other.z)*force
      }
     }
    }
   }
   if(f!==hooked&&ice){
    goal+=ice*(bass?1.52:pike?.46:.83);
    if(!f.panic&&!f.lunge)speed*=1-ice*(bass?.73:pike?.26:.35)
   }
   const heading=atan2(vx,-vz),delta=atan2(sin(heading-f.a),cos(heading-f.a));
   const turn=step*(f.lunge?11:f.panic?7.4:2.4);
   f.a+=clamp(delta,-turn,turn);
   f.speed+=(speed-f.speed)*(1-Math.exp(-6.1*step));
   const travel=f.speed*step*(1-.65*max(0,-cos(delta)));
   const x=f.x+sin(f.a)*travel,z=f.z-cos(f.a)*travel;
   const bottom=g.e.height(x,z);
   if(bottom<-.45&&(g.config?.basin?Basin.sector(x,z)===f.i:sector(x)===f.i&&abs(x)<92&&abs(z)<92)){
    f.x=x;f.z=z;
    const level=clamp(-goal+.072*sin(.91*t+f.angle),bottom+.218,-.181);
    f.y=max(bottom+.218,f.y+clamp(level-f.y,-step*.71,step*.71));
   }else{
    f.panic=0;f.lunge=0;f.speed*=.34;f.a+=step*4
   }
   if(f.jump)leap(g,f,step,d);
   f.phase+=step*(3.5+min(21,f.speed*11));
  }
 }
 draw(g,m,ghost){
  const {eye,front}=g.cam,ice=g.trial.season?.ice||0;
  m.pose();
  if(g.under||g.swim){
   for(let i=0;i<this.beds.length;i++){
    habitat(g,m,this.beds[i],g.trial.seed+i*611,false);
    habitat(g,m,this.shelves[i],g.trial.seed+i*641,true)
   }
  }
  const hooked=g.rod&&['reel','show'].includes(g.rod.phase)?this.target(g.rod):null;
  for(const f of this.list){
   const x=f.x-eye[0],y=f.y-eye[1],z=f.z-eye[2],d=x*x+y*y+z*z;
   if(f===hooked||d>(g.under?210:f.jump?1600:96)||x*front[0]+y*front[1]+z*front[2]<-.31)continue;
   if(!g.under&&ice&&window.Winter?.state?.(g,f.x,f.z)>0)continue;
   if(f.jump&&!g.under){
    const j=f.jump;
    m.pose();ghost.pose();
    if(j.out)Fishing.splash(m,ghost,j.out,j.t-j.rise,.61);
    if(j.back)Fishing.splash(m,ghost,j.back,j.t-j.fall,.88)
   }
   model(m.pose(f.x,f.y,f.z,f.a),f.kind,{phase:f.phase,pitch:f.pitch,moving:min(1,f.speed),length:f.length,
    close:d<2.25,far:d>12.25})
  }
  m.pose()
 }
}
Object.assign(Shoals,{model,lengths});
window.Shoals=Shoals;
})();



;// A shared sighting is tied to one real animal, not a marker on the map.
(()=>{
'use strict';
const {min,max,hypot,abs}=Math;
const catalog={
 deer:['白尾鹿','White-tailed deer','林缘','巡游 1 头','鹿蹄与喷鼻','白尾巴竖起来就要跑了。入冬后毛色泛灰，深雪里常在密林边吃枝芽。中箭后跟着蹄印走，靠近倒下的鹿按 E 剥皮、分肉。',.83,.49,56,'alarm'],
 fox:['赤狐','Red fox','灌丛','巡游 1 只','警吠','黑袜子，白尾尖。它在灌丛前突然站住时，看看它耳朵朝着哪儿，附近可能有兔子。',.3,.25,40,'alarm'],
 hare:['雪鞋兔','Snowshoe hare','林下','7 处活动区','后足落地','后脚又长又宽，耳尖发黑。冬毛从脚边渐渐变白，耳尖仍旧发黑。',.19,.22,28,'step'],
 bear:['美洲黑熊','American black bear','林内','巡游 1 头','鼻息','低处的储物架上要是还有烤鱼，它就有理由再来一趟。深秋进洞越冬后，储物架就安静了。',.64,.48,45,'call'],
 turtle:['中部锦龟','Midland painted turtle','浅湾','2 段浮木各 1 只','滑水','看木头上那一圈红橙色的甲缘，头侧还有黄线。白天暖和时爬上浮木，入冬前沉到水底。',.033,.11,14,'splash'],
 loon:['普通潜鸟','Common loon','湖面','2 只','联络长鸣','尖直的喙贴着水面。它会整个潜下去追鱼，先别转开视线，等一等，附近又会冒出一个脑袋。封湖前会迁走。',.115,.31,48,'call'],
 goose:['加拿大雁','Canada goose','湾口上空','每群 5–9 只','雁群应答','黑脖子，白下巴。清晨听见一声接一声的雁鸣，抬头朝湖心看，后面的雁正排成两列。深冬难见雁群。',0,.57,86,'call'],
 eagle:['白头海雕','Bald eagle','湖心上空','白天至多 1 只','短哨','白头白尾，嘴和脚都是黄色。叫声很细。看它收翼压低，脚爪先碰到水面。结冰后只在高处盘旋。',0,.59,83,'call'],
 perch:['黄鲈','Yellow perch','浅水','开局 61 尾','鱼群散开','黄绿色体侧排着几道深色竖纹，腹鳍带橙色。鱼群突然散开，附近可能伏着一条狗鱼。',0,.16,12,'wake'],
 bass:['小口黑鲈','Smallmouth bass','石滩','开局 18 尾','摆尾','体侧泛铜，眼后有几道深色斜纹。沿岸找水下堆着卵石的地方。结冰后它转到深水，游得慢，也更少咬钩。',0,.19,12,'wake'],
 pike:['白斑狗鱼','Northern pike','水草边','开局 5 尾','突袭','吻扁而长，深色身子上散着一排排浅斑。早晚往草边抛竿，留意小鱼炸开的地方。',0,.26,13,'strike']
};
const name=k=>catalog[k]?.[0]||'黄鲈';
const policy=k=>k==='hare'||k==='deer'?'可狩猎':k in Shoals.lengths?'可垂钓':'赛区禁猎';
const distance={call:112,alarm:45,rustle:12,step:10,splash:30,wake:7,strike:12};
function clear(g,origin,x,y,z){
 const [a,b,c]=origin,dx=x-a,dz=z-c,dy=y-b,l=dx*dx+dz*dz;
 const n=Math.ceil(Math.sqrt(l)*2);
 for(let j=1;j<n;j++){
  const q=j/n;
  if(g.e.height(a+dx*q,c+dz*q)>b+dy*q)return false
 }
 const covers=(o,r,high)=>{
  const u=((o.x-a)*dx+(o.z-c)*dz)/l;
  if(u<=0||u>=1||b+dy*u>o.y+high||b+dy*u<o.y-.16)return false;
  return (o.x-a-dx*u)**2+(o.z-c-dz*u)**2<r*r
 };
 for(const tree of g.cove.localTrees||g.cove.trees)if(covers(tree,.18,tree.h))return false;
 for(const stone of g.cove.localRocks||g.cove.rocks)if(stone.scale>.35&&covers(stone,stone.scale*.83,stone.scale*.46))return false;
 for(const o of g.structures)if(o.id==='wall'||o.id==='shelter'||o.id==='store'){
  if(covers(o,o.id==='shelter'?1.23:o.id==='wall'?1:.7,1.8))return false
 }
 return true
}
class Fauna{
 constructor(g,s={}){
  this.game=g;this.notes=s.notes||{};this.latest=s.latest;
  this.next={};this.hold=0;this.look=null;this.silent=true;
  this.shoals=new Shoals(g,s.shoals);
  this.birds=new Birds(g,s.birds);this.wood=new Woodland(g,s.wood);
  this.turtles=new Painted(g,s.turtles);
  this.groups=[this.shoals,this.birds,this.wood,this.turtles];
  this.silent=false
 }
 save(){
  return {wood:this.wood.save(),birds:this.birds.save(),turtles:this.turtles.save(),shoals:this.shoals.save(),
   notes:JSON.parse(JSON.stringify(this.notes)),latest:this.latest}
 }
 call(kind,o,cue){
  const g=this.game,key=kind+cue;
  if(this.silent||g.seconds<(this.next[key]??0)||!g.cam)return;
  const range=kind==='bear'?21:kind==='hare'?6:distance[cue]||18;
  const {eye,side}=g.cam,x=o.x-eye[0],z=o.z-eye[2],d=hypot(x,(o.y??g.floorY)-eye[1],z);
  if(d>range||g.under&&!['strike','wake','splash'].includes(cue))return;
  const v=(1-d/range)**1.48*(cue==='step'?.64:1)*(cue==='strike'&&!g.under?.42:1);
  this.next[key]=g.seconds+({call:1.4,step:.19,rustle:.37,alarm:1.2,splash:.15,wake:1.35,strike:.6}[cue]||1);
  Sounds.wild(kind,cue,(x*side[0]+z*side[2])/max(d,.1),v)
 }
 scare(x,z,range){
  for(const q of this.groups)q.scare(x,z,range)
 }
 update(g,dt){
  this.silent=dt>1;
  for(const q of this.groups)q.update(g,dt);
  if(g.bear.active(g)&&Land.d(g.bear,g.p)<15&&g.seconds>(this.next.breath||0)){
   this.call('bear',g.bear,'call');this.next.breath=g.seconds+10+6*Math.sin(g.seconds*.78)**2
  }
  if(g.swim&&g.moving&&g.seconds>(this.next.school||0)){
   this.next.school=g.seconds+.55;
   for(const f of this.shoals.list)if(f.panic>0&&Land.d(f,g.p)<2.8){this.call(f.kind,f,'wake');break}
  }
  this.silent=false;
  if(!g.grab||g.task||g.rod||g.hunt||g.plan||dt>1){this.look=null;this.hold=0;this.timer=0;return}
  this.timer=(this.timer||0)-dt;
  if(this.timer>0)return;
  this.timer=.072;
  const focus=this.find(g);
  if(!focus||focus.o!==this.look?.o)this.hold=g.seconds;
  this.look=focus;
  if(focus&&g.seconds-this.hold>=.39)this.record(focus.kind,focus.o,focus.state)
 }
 record(k,o,state,catchFish=false){
  const t=this.game.trial,prev=this.notes[k];
  const spot=this.game.cove?.wide?Basin.region(o.x,o.z).name:o.x<-11?'西湾':o.x>11?'东湾':o.z< -12?'湖心':o.z>12?'林地':'登岸点附近';
  const history={first:prev?.first||t.day,day:t.day,hour:t.hour,spot,state,caught:(prev?.caught||0)+Number(catchFish)};
  if(!prev)t.note('初见'+name(k)+' · '+spot+' · '+state);
  this.notes[k]=history;this.latest=k
 }
 find(g,strict=false){
  const {eye,front}=g.cam;
  let best=null,weight=Infinity;
  function test(kind,o,state,y=o.y){
   const item=catalog[kind],x=o.x-eye[0],z=o.z-eye[2],h=y+item[6],dy=h-eye[1];
   if(!g.under&&y<0&&g.trial.season?.ice&&window.Winter?.state?.(g,o.x,o.z)>0)return;
   const t=x*front[0]+dy*front[1]+z*front[2];
   if(t<.08||t>item[8]||strict&&t>30||!g.under&&h<-.12&&(t>4.4||h<-.86))return;
   const error=max(0,x*x+dy*dy+z*z-t*t)/(item[7]+(strict?.004:.027)*t)**2;
   if(error>=1||error+t*.001>=weight||!clear(g,eye,o.x,h,o.z))return;
   weight=error+t*.001;best={kind,o,state,dist:t}
  }
  for(const group of this.groups)for(const a of group.list)if(!a.dead&&!a.harvested&&(!a.resting||g.under))test(a.kind,a,a.state);
  for(const h of g.hares.list)if(!h.dead)test('hare',h,h.panic?'受惊逃离':h.hop?'跳跃':h.alert>.6?'竖耳警戒':(g.trial.season?.snow||0)>.28?'啃食嫩枝':'觅食');
  const b=g.bear;
  if(b.active(g))test('bear',b,g.trial.season?.autumn>.63?'返回林地':b.stop?'翻找食物':'巡游',g.e.height(b.x,b.z));
  return best
 }
 draw(g,m,ghost){
  for(const q of this.groups){m.pose();ghost.pose();q.draw(g,m,ghost)}
  m.pose();ghost.pose()
 }
}
Object.assign(Fauna,{catalog,nameOf:name,policy,clear});
window.Fauna=Fauna
})();



;// The carcass, lifted flap and both hands use one metre-scale work frame.
// X runs along the flank. +Z points at the kneeling player.
(()=>{
'use strict';
const {min,max,sin,cos,abs,PI,hypot,atan2,pow}=Math;
const rgb=h=>[(h>>16)/255,(h>>8&255)/255,(h&255)/255];
const add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const scale=(v,t)=>[v[0]*t,v[1]*t,v[2]*t];
const mix=(a,b,t)=>add(scale(a,1-t),b,t);
const unit=v=>scale(v,1/(hypot(...v)||1));
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const clamp=x=>max(0,min(1,x));
const ease=(x,a,b)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)};
const active=t=>!!t?.o&&(t.id==='skin'||t.id==='butcher');
const progress=t=>clamp(t.t/t.duration);
const steel=rgb(0xa4b3bc),brass=rgb(0xc08e48),horn=rgb(0x54301f),edge=rgb(0xe4e5df);
const fur=rgb(0x9d693a),wool=rgb(0xd7b98c),linen=rgb(0xcac3a9),cord=rgb(0x5c4529);
const venison=rgb(0x952a23),fat=rgb(0xe2b295),blood=rgb(0x6e1814);

// Lock to the nearer side once. No orbit, head bob, or changes to player
// coordinates, pitch, or the user's saved camera mode.
function angle(g){
 const t=g.task,h=t.o;
 if(t.workYaw===undefined){
  const a=h.a||0,delta=(g.p.x-h.x)*cos(a)+(g.p.z-h.z)*sin(a);
  const broadside=a-(abs(delta)<.04?h.side||1:Math.sign(delta))*PI/2;
  const turn=broadside-g.p.a;
  t.workYaw=g.steady?g.p.a+max(-.18,min(.18,atan2(sin(turn),cos(turn)))):broadside
 }
 return t.workYaw
}
function camera(g){
 const t=g.task;
 if(!active(t))return;
 const u=progress(t);
 // Ease the last metre of the approach over more time in comfort mode.
 // A third-person camera otherwise covers most of that distance in one beat.
 const reach=ease(u,0,.224)-ease(u,.793,1);
 const k=g.steady?reach/(reach+(1-reach)*(g.third?.55:.82)):ease(u,0,.16)-ease(u,.855,1);
 if(!k)return;
 const c=g.cam,h=t.o,yaw=angle(g),close=[h.x-.598*sin(yaw),h.y+1.035,h.z+.598*cos(yaw)];
 const eye=mix(c.eye,close,k);
 eye[1]=max(eye[1],g.e.height(eye[0],eye[2])+.19);
 const a0=atan2(c.front[0],-c.front[2]);
 const a=a0+atan2(sin(yaw-a0),cos(yaw-a0))*k;
 const b0=atan2(c.front[1],hypot(c.front[0],c.front[2]));
 const b=b0+(-.823-b0)*k;
 const front=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)],side=[cos(a),0,sin(a)];
 const zoom=min(g.steady?1.68:2.08,1.42*(window.innerWidth||1280)/(window.innerHeight||720));
 g.cam={...c,eye,front,side,up:cross(side,front),fov:c.fov+(zoom-c.fov)*k,clearDepth:c.clearDepth+(1.58-c.clearDepth)*k};
 if(k>.78)g.third=false
}

// A full tang, riveted walnut scales and a separate, polished cutting bevel.
function knife(m,grip,axis,stain){
 const normal=unit(cross(axis,[.03,-.78,.94])),down=cross(normal,axis);
 const at=(u,v=0,w=0)=>add(add(add(grip,axis,u),down,v),normal,w);
 const stock=[[-.082,.007],[-.078,.015],[-.06,.017],[-.011,.015],[.026,.017],[.055,.014],[.066,.016]];
 for(let i=1;i<stock.length;i++){
  const [a,r]=stock[i-1],[b,s]=stock[i];
  m.pole(at(a),at(b),r,s,scale(horn,.76+.063*i),12,15)
 }
 for(const x of [-.065,.051]){
  m.pole(at(x,0,-.017),at(x,0,.017),.0036,.0036,brass,9,18)
 }
 m.pole(at(.065),at(.074),.017,.019,brass,16,18);
 m.pole(at(.071,-.012),at(.071,.026),.008,.005,brass,10,18);
 const rows=[[.074,-.015,.013],[.095,-.016,.017],[.146,-.017,.017],[.171,-.017,.013],[.192,-.015,.005],[.209,-.011,-.011]];
 let last;
 for(const [x,a,b] of rows){
  const d=clamp((.209-x)/.036),row=[at(x,a,-.002*d),at(x,a,.002*d),at(x,b-.008*d,.0018*d),at(x,b),at(x,b-.008*d,-.0018*d)];
  if(last)for(let i=0;i<5;i++){
   const j=(i+1)%5,bevel=i===2||i===3;
   const color=bevel&&x>.164&&stain?blood:(bevel?edge:steel);
   const n=i===0?scale(down,-1):scale(normal,i<=2?1:-1);
   const gloss=v=>scale(color,bevel?1:.98+.2*cos((v[0]-grip[0])*73));
   for(const v of [last[i],row[i],row[j],last[i],row[j],last[j]])m.v(v,n,gloss(v),18)
  }
  last=row
 }
 for(const side of [-1,1])for(let j=0;j<5;j++){
  const p=.078+j*.0031;
  m.pole(at(p,-.016,side*.002),at(p+.001,-.011,side*.002),.0005,.0004,horn,4)
 }
}

// Each strip has real UVs and soft normals so the existing animal fur and
// woven fabric shaders follow the folds as they are lifted from the flank.
function sheet(m,n,r,point,tint,material){
 let prev;
 for(let j=0;j<=r;j++){
  const v=j/r,row=[];
  for(let i=0;i<=n;i++){
   const u=i/n,p=point(u,v);
   const N=unit(cross(add(point(u,min(1,v+.005)),point(u,max(0,v-.005)),-1),
                      add(point(min(1,u+.005),v),point(max(0,u-.005),v),-1)));
   row.push([p,N,tint(u,v),material,[u,v]]);
   if(j&&i)for(const vertex of [prev[i-1],row[i-1],row[i],prev[i-1],row[i],prev[i]])m.v(...vertex)
  }
  prev=row
 }
}
function pelt(m,hand,tip,pull,fold,low){
 const outer=(u,v)=>{
  const rim=sin(31*u)+.47*sin(73*u)+.22*cos(v*52);
  const p=mix(hand,tip,u);
  const w=sin(PI*u),l=v-.5;
  const loose=[p[0]+.01*rim*l,p[1]-.052*w+.014*sin(14*v+2*u)*w-.063*abs(l),
    p[2]+l*(.029+.32*w*pull)+.009*rim*l];
  const a=3.53*PI*v+u*.27,r=.039+.034*v+.004*sin(a*3+6*u);
  const packed=add(hand,[.234*u+.006*rim,-.036+r*sin(a)-.023*u,.092*u+r*cos(a)]);
  return mix(loose,packed,fold)
 };
 sheet(m,16,fold>0?42:14,outer,
  (u,v)=>scale(v<.09||v>.96?wool:fur,(1-(1-v)*fold*.48)*(.93+.14*cos(v*13+u*4)+.052*sin(u*83))),23);
 if(fold>.1){
  for(const u of [0,1]){
   for(let i=0;i<42;i++)m.pole(outer(u,i/42),outer(u,(i+1)/42),.004*fold,.004*fold,scale(wool,.53+.47*i/42),5)
  }
  const k=ease(fold,.65,1);
  if(k)for(let i=0;i<20;i++){
   const loop=t=>add(hand,[.116,-.048+.081*sin(t*k*2*PI),.048+.083*cos(t*k*2*PI)]);
   m.pole(loop(i/20),loop((i+1)/20),.003,.003,cord,5)
  }
 }
 if(!low&&fold<.8&&pull>.12){
  for(let i=0;i<5;i++){
   const p=outer(.88+.019*i,.31+.08*i);
   m.oval(p,[.005,.003,.005],blood,6,4)
  }
 }
}

// The canvas starts below the cut and curls over it as a parcel. With
// reduced blood enabled the contents remain wrapped for the entire take.
function parcel(m,hand,tip,pull,fold,low){
 const wrap=low?1:fold;
 const center=mix(mix(hand,tip,.51),add(hand,[.103,-.045,-.006]),fold);
 const at=(u,a,w=1)=>{
  const s=sin(PI*u),r=(.34+.66*pow(max(0,s),.38))*(.32+.68*pull);
  const x=cos(a),y=sin(a),curve=q=>Math.sign(q)*pow(abs(q),.73);
  const lump=(1+.064*cos(5*a+8*u)+.029*sin(18*u+a))*w*r;
  return add(center,[(u-.5)*(.12+.116*pull),.057*curve(x)*lump-.043*(1-u)*(1-fold),.086*curve(y)*lump])
 };
 if(!low&&wrap<.98){
  sheet(m,18,24,(u,v)=>at(u,PI*2*v),
   (u,v)=>scale(u>.97?fat:venison,.88+.11*sin(u*24+6*v)+.059*cos(v*31+u*5)),23);
  for(let j=0;j<5;j++){
   const angle=u=>.16*j-.42+.084*sin(u*13+j);
   for(let i=0;i<6;i++){
    const a=.11+j*.059+.049*i,b=a+.049;
    m.pole(at(a,angle(a),1.003),at(b,angle(b),1.003),.0011,.0013,j===1?fat:blood,4)
   }
  }
 }
 const cloth=(u,v)=>at(u,PI+(v-.5)*(2.77+3.77*wrap),1.08+.026*sin(28*u+7*v));
 sheet(m,20,24,cloth,(u,v)=>scale(linen,(v<.07||v>.93?.68:.98)+.068*sin(31*u+13*v)),13);
 for(const u of [0,1]){
  const p=at(u,PI/2,0);
  for(let i=0;i<24;i++)m.tri(p,cloth(u,i/24),cloth(u,(i+1)/24),linen,22)
 }
 const tie=ease(wrap,.74,1);
 if(tie)for(const x of [.24,.74]){
  const loop=t=>at(x+.013*cos(t*4),PI+2*PI*(t-.5)*tie,1.13);
  for(let i=0;i<24;i++)m.pole(loop(i/24),loop((i+1)/24),.0027,.0027,cord,5)
 }
}

const strokes=id=>id==='skin'?3:4;
function sleeve(m,side,at,axis,out,r,elbow,coat){
 Fishing.hand(m,side,at,axis,out,r,elbow,coat);
 // The fishing sleeve ends 43 cm from the wrist. Continue past the frame
 // edges on wide lens settings, using the same wrist and elbow axes.
 const wrist=add(at,unit(cross(cross(axis,out),axis)),.097);
 const dir=unit(add(elbow,wrist,-1));
 m.pole(add(wrist,dir,.419),add(wrist,dir,.73),.096,.11,coat,16,13)
}
function draw(g,m,ghost,opts){
 const t=g.task;
 if(!active(t))return false;
 const u=progress(t),h=t.o,skin=t.id==='skin';
 const reach=ease(u,g.steady?.176:.13,.25)-ease(u,.78,g.steady?.841:.871);
 if(reach<=0)return true;
 const coat=Fishing.coat(opts);
 m.pose(h.x,h.y,h.z,angle(g));
 const cut=clamp((u-.26)/.39),phase=cut*PI*2*strokes(t.id);
 const pull=ease(u,.245,.554),fold=ease(u,.612,.724),lift=ease(u,.642,.758);
 const rest=1-reach,pack=ease(u,.749,.862);
 const hand=[-.108-.063*pull+.04*lift-.23*rest-(skin?0:.208*ease(u,.49,.731)),.411+.122*pull+.106*lift-.15*pack,
   .023-.05*pull+.156*lift+.56*rest+(skin?0:.117*ease(u,.538,.748))];
 const tip=[-.014+.122*cut-.03*sin(phase)+.154*fold+.17*rest,
   .372+.017*cos(phase)+.105*fold+.035*rest,-.055+.11*cut-.059*fold+.59*rest];
 const axis=unit([-.81+.11*sin(phase),-.53+.30*fold,-.47+.065*cos(phase)]);
 const grip=add(tip,axis,-.209);
 const grasp=ease(u,.244,.295);
 if(grasp>0){
  if(skin)pelt(m,hand,tip,pull,fold,g.lowBlood);
  else parcel(m,hand,tip,pull,fold,g.lowBlood)
 }
 knife(m,grip,axis,!g.lowBlood&&cut>.07);
 sleeve(m,1,grip,axis,[.22,-.03,1],.016,add(grip,[.21,-.026,.52]),coat);
 sleeve(m,-1,hand,unit([1,.19,-.07]),[-.13,.09,1],.014,add(hand,[-.231,-.051,.532]),coat);
 m.pose();
 return true
}

// Use the same normalised phase as the blade, even if action duration changes.
function update(g,dt){
 const t=g.task;
 if(!active(t))return;
 const u=progress(t),last=t.lastDress??max(0,u-dt/t.duration);
 const trigger=(at,key)=>{if(last<at&&u>=at)window.Sounds?.dress?.(key)};
 trigger(.176,'draw');
 const n=strokes(t.id);
 for(let i=0;i<n;i++)trigger(.26+.39*(i+.19)/n,t.id);
 trigger(.672,'fold');trigger(.805,'pack');
 t.lastDress=u
}
function sound(cue,t,bus,noise,tone){
 const rub=(dt,hz,end,len,vol,pan)=>noise(bus,t+dt,hz,1.1,len,vol,pan,.024,end);
 if(cue==='draw'){
  rub(0,800,4400,.248,.23,.19);
  tone(bus,t+.089,2440,2250,.155,.014,.19,'triangle')
 }else if(cue==='skin'||cue==='butcher'){
  const k=.89+.22*Math.random();
  rub(0,1320*k,3720*k,.157,.158,.11);rub(.034,950*k,380,.193,.19,-.04);
  if(cue==='butcher')rub(.078,280,118,.154,.29,.06);
  else rub(.069,2680,1410,.128,.103,-.108)
 }else{
  const pack=cue==='pack';
  rub(0,780,1430,.32,.29,-.21);rub(.083,1850,690,.31,.16,-.15);
  if(pack){rub(.138,301,107,.312,.27,-.14);tone(bus,t+.14,138,63,.164,.066,-.12)}
 }
}
window.Dressing={camera,draw,update,sound}
})();



;// The spoor follows actual ground positions, including a change of direction.
// Age in simulated seconds so rain and sleeping affect an interrupted pursuit.
(()=>{
'use strict';
const {sin,cos,min,max,abs,floor,hypot,atan2,PI}=Math;
const {d,clamp}=Land;
const life=330,limit=64;
const bucks=g=>g.fauna.wood.list.filter(h=>h.kind==='deer');
const previous=(list,h)=>list.findLast(o=>(o.territory||0)===(h.territory||0));
const down=h=>h?.dead&&h.fall>=1&&!h.harvested;
const cache=new WeakMap();
function mark(g,h,impact=false){
 const list=g.spoor,prev=previous(list,h);
 const segment=prev&&d(h,prev)>.04;
 const a=segment?atan2(h.x-prev.x,prev.z-h.z):h.a;
 // A hoof points along the next step once it exists, not along the
 // direction the deer happened to face when the shot landed.
 if(segment){prev.a=a;cache.delete(prev)}
 // Close pairs are staggered left/right. Impacts also leave a larger patch.
 const o={x:h.x,z:h.z,territory:h.territory||0,a,age:0,end:!!h.dead,side:prev?.side===1?-1:1,impact,
  stain:impact?1:clamp((h.bleed||0)*.16,0,.9)};
 list.push(o);
 if(list.length>limit)list.shift()
}
function strike(g,hit,charge){
 const h=hit.animal,wound=g.fauna.wood.wound(g,hit,charge);
 if(!wound)return null;
 h.arrows=(h.arrows||0)+1;h.tracking=22;
 mark(g,h,true);
 const msg='白尾鹿 · '+wound.zone+'中箭';
 g.fauna.record('deer',h,wound.dead?'倒地':'受伤');
 g.trial.note(msg);
 UI.toast(msg+'　·　'+(wound.dead?'走近按 E 剥皮':g.marks==='off'?'沿蹄印追踪':'按住 Q 追踪蹄印'));
 return wound
}
function update(g,dt){
 const list=g.spoor;
 const wear=dt*(1+3.5*g.trial.weather.rain);
 for(const o of list)o.age+=wear;
 while(list[0]?.age>=life)list.shift();
 for(const h of g.fauna.wood.list)if(h.kind==='deer'&&h.wounded&&!h.harvested)track(g,h,list,dt)
}
function track(g,h,list,dt){
 if(h.dead){
  if(!h.noted){
   h.noted=true;
   if(dt<=1&&!previous(list,h)?.end)mark(g,h,true);
   g.page.hunt=true;g.fauna.record('deer',h,'倒地');
   g.trial.note('白尾鹿倒下了，找回猎物后可以剥皮和分肉');
  }
  return
 }
 h.tracking=max(0,(h.tracking||0)-dt);
 if(dt>1||!h.tracking)return;
 const prev=previous(list,h);
 if(!prev||d(h,prev)>(h.bleed?1.1:1.8))mark(g,h)
}
function near(g){
 const h=bucks(g).filter(down).sort((a,b)=>d(g.p,a)-d(g.p,b))[0];
 if(!down(h)||g.swim||g.p.aboard!==null||g.p.climb||g.shelter?.duck||g.jumping)return null;
 const dist=d(g.p,h);
 if(dist>2.25||abs(g.floorY-h.y)>1.36||g.p.pitch>.17)return null;
 if(!Fauna.clear(g,[g.p.x,g.floorY+1,g.p.z],h.x,h.y+.35,h.z))return null;
 const {eye,front}=g.cam;
 const x=h.x-eye[0],y=h.y+.32-eye[1],z=h.z-eye[2];
 if(dist>.8&&(x*front[0]+y*front[1]+z*front[2])<.48*hypot(x,y,z))return null;
 return {o:h,id:h.skinned?'butcher':'skin',text:h.skinned?'白尾鹿 · 分肉':'白尾鹿 · 剥皮'+(h.arrows?'并取箭':'')}
}
function start(g,id,h){
 const a=near(g);
 if(!a||a.o!==h||a.id!==id)return UI.toast('靠近倒下的鹿再动手');
 const error=g.check(id);if(error)return UI.toast(error);
 g.grab=false;g.task={id,o:h,t:0,duration:id==='skin'?4.5:5.2};
 g.hudTime=0
}
function finish(g,{id,o:h}){
 if(!bucks(g).includes(h)||!down(h)||d(h,g.p)>2.25||!!h.skinned!==(id==='butcher'))return;
 const t=g.trial,result=t.act(id,g.context());
 if(!result.ok)return UI.toast(result.msg);
 let msg=result.msg;
 if(id==='skin'){
  h.skinned=true;
  if(h.arrows){
   t.bag.arrows+=h.arrows;msg+='　·　箭矢 +'+h.arrows;Sounds.bowPickup('hare');
   h.arrows=0;h.wounds=[]
  }
  msg+='　·　再按 E 分肉'
 }else{
  h.harvested=true;g.page.found++;
  g.fauna.record('deer',h,'已取肉');msg+='　·　靠近火塘按 K 烤熟';
  for(const o of g.spoor)if((o.territory||0)===(h.territory||0))o.age=max(o.age,life-30)
 }
 t.note(msg);g.hudTime=0;UI.toast(msg);UI.save(false)
}
// Sample the two visible triangles of the terrain grid, even near a steep bank.
// The camera sees the triangles between neighbouring height samples.
 // Contact patches use their actual plane, including shoreline snow fade.
function surface(g,x,z,snow=0){
 const e=g.e,y=e.height(x,z);
 if(!snow||y<=.06)return y;
 const u=clamp((y-.06)/.34);
 const dx=e.height(x-1,z)-e.height(x+1,z),dz=e.height(x,z-1)-e.height(x,z+1);
 return y+.044*snow*u*u*(3-2*u)*2/hypot(2,dx,dz)
}
function ground(g,x,z,snow=0){
 const a=floor(x),b=floor(z),u=x-a,v=z-b;
 return (1-max(u,v))*surface(g,a,b,snow)+min(u,v)*surface(g,a+1,b+1,snow)+
  (u>v?(u-v)*surface(g,a+1,b,snow):(v-u)*surface(g,a,b+1,snow))
}
function build(g,o){
 const s=sin(o.a),c=cos(o.a),r=Land.seedRandom(floor((o.x+100)*7137+(o.z+100)*31591));
 const at=(u,v)=>{
  const x=o.x+c*u+s*v,z=o.z+s*u-c*v;
  return [x,ground(g,x,z)+.013,z]
 };
 const parts=[];
 function daub(x,z,w,l,tilt,color,n,rough,wet=false){
  const center=at(x,z),ring=[];
  for(let j=0;j<n;j++){
   const a=2*PI*j/n,k=1+rough*(r()-.5),v=cos(a)*l*k;
   ring.push(at(x+sin(a)*w*k+v*tilt,z+v))
  }
  parts.push({center,ring,color,wet})
 }
 const side=o.side*.087;
 for(const k of [-1,1]){
  daub(side+.024*k,0,.023,.057,-.18*k,[.095,.06,.038],9,.27);
  daub(side+.026*k,-.018,.013,.032,-.18*k,[.26,.19,.108],7,.36);
  daub(side+.031*k,-.076,.009,.011,.06,[.13,.08,.04],6,.27)
 }
 if(o.stain){
  const n=o.impact?13:5;
  for(let i=0;i<n;i++){
   const w=(i===0?.086:.009+r()*.018)*(.5+.5*o.stain);
   const u=i===0?-.06:(r()-.5)*.3,v=i===0?.02:(r()-.45)*.57;
   daub(u,v,w,w*(1.12+r()*.8),r()-.5,[.35+.15*r(),.018,.012],i?7:16,.78,true)
  }
 }
 return {parts,rev:g.e.revision,lift:ground(g,o.x,o.z,1)-ground(g,o.x,o.z)}
}
function draw(g,b){
 if(!g.spoor.length)return;
 b.pose();
 const scan=g.keys.KeyQ&&g.marks!=='off',Y=[0,1,0];
 const snow=g.trial?.season?.snow||0;
 for(const o of g.spoor){
  const dist=d(g.p,o);if(dist>13||g.e.depthAt(o.x,o.z)>.04)continue;
  let geom=cache.get(o);
  if(!geom||geom.rev!==g.e.revision){geom=build(g,o);cache.set(o,geom)}
  // Tracks and blood sit on the displaced snow surface. Offset the
  // cached patch as a unit, so a changing snowpack never rebuilds it.
  if(snow)b.pose(0,snow*geom.lift,0,0);
  const opacity=clamp((life-o.age)/78)*clamp((13-dist)/4);
  const inner=[opacity*.98,0],outer=[opacity*.64,0];
  for(const {center,ring,color,wet} of geom.parts){
   if(wet&&g.lowBlood)continue;
   const tint=scan&&!wet?[.96,.76,.42]:color;
   for(let i=0;i<ring.length;i++){
    b.v(center,Y,tint,11,inner);
    b.v(ring[i],Y,tint,11,outer);
    b.v(ring[(i+1)%ring.length],Y,tint,11,outer)
   }
  }
 }
 b.pose()
}
// Only offer a few local clues. No live map pin attached to a fleeing deer.
function survey(g,scan){
 const out=[];
 for(const h of bucks(g))if(down(h)&&d(g.p,h)<(scan?10:2.9))out.push({x:h.x,y:h.y,z:h.z,id:h.skinned?'butcher':'skin'});
 if(!scan)return out;
 for(let i=g.spoor.length-1;i>=0;i--){
  const o=g.spoor[i],dist=d(g.p,o);
  if(g.fauna.wood.list.some(h=>h.harvested&&h.kind==='deer'&&(h.territory||0)===(o.territory||0)))continue;
  if(dist>(o.impact&&!o.end?25:10)||g.e.depthAt(o.x,o.z)>.04||out.some(q=>d(o,q)<3.2))continue;
  const dir=Math.round(o.a*4/PI+8)%8;
  const text=(o.stain&&!g.lowBlood?'血迹':'蹄印')+(i===g.spoor.length-1?'':' · 往'+['北','东北','东','东南','南','西南','西','西北'][dir]);
  const q={x:o.x,y:ground(g,o.x,o.z)-.22,z:o.z,id:'spoor',text};
  if(g.project(q))out.push(q);
  if(out.length>=3)break
 }
 return out
}
window.Tracking={strike,update,near,start,finish,draw,survey,ground}
})();



;// The game saves one small record per recoverable arrow. Trails, splashes
// and the camera-specific geometry only live for the duration of a shot.
(()=>{
 'use strict';
 const {sin,cos,abs,hypot,max,min}=Math;
 const {d}=Land;
 function init(g,save){
  g.drops=(save?.drops||[]).map(o=>({...o}));
  settle(g)
 }
 function landing(s,g){
  if(!s||s.surface==='air')return null;
  const [x,y,z]=s.end;
  if(g.config?.basin?!Basin.within(x,z):abs(x)>92||abs(z)>92)return null;
  const dx=x-s.start[0],dz=z-s.start[2];
  const tilt=Math.atan2(y-s.start[1]-4*s.lift,hypot(dx,dz));
  return {id:'arrow',x,y,z,surface:s.surface,angle:Math.atan2(dx,dz),tilt}
 }
 function save(g){
  const drops=g.drops.map(o=>({...o}));
  // A save taken between mouse-up and impact has already paid for the shot.
  // Restore its arrow on the ground without awarding an unconfirmed catch.
  const pending=g.hunt?.released&&!g.hunt.done&&landing(g.hunt.shot,g);
  if(pending){
   if(pending.surface==='hare'||pending.surface==='deer')pending.surface='ground';
   drops.push(pending)
  }
  return drops
 }
 function land(g,s,hare){
  const o=landing(s,g);
  if(!o)return null;
  if(hare){
   o.x=hare.x;o.y=hare.y+.07;o.z=hare.z;o.hare=hare.id
  }else if(o.surface==='hare'||o.surface==='deer'){o.surface='ground';o.y=g.e.height(o.x,o.z)}
  g.drops.push(o);return o
 }
 function settle(g){
  for(const o of g.drops){
   if(o.surface==='hare'&&!g.hares.list.some(h=>h.dead&&h.id===o.hare&&d(h,o)<.3)){
    o.surface='ground';delete o.hare
   }
   if(o.surface==='ground'||o.surface==='water'||o.surface==='ice'){
    const y=g.e.height(o.x,o.z),water=g.e.water(o.x,o.z);
    o.surface=water>y?(window.Winter?.hard(g,o.x,o.z)?'ice':'water'):'ground';
    o.y=max(water,y)
   }
  }
 }
 function dislodge(g,source,radius){
  for(const o of g.drops)if(o.surface==='timber'&&d(o,source)<radius){
   o.surface='ground';o.tilt=-.13
  }
  settle(g)
 }
 function near(g){
  let best=null,score=Infinity;
  const p=g.p,cam=g.cam,base=g.swim?g.e.water(p.x,p.z)-p.diving:g.floorY;
  for(const o of g.drops){
   const dist=d(o,p);
   if(o.surface==='hare'||dist>2.15||o.y<base-1.25||o.y>base+2.32)continue;
   const x=o.x-cam.eye[0],y=o.y+.1-cam.eye[1],z=o.z-cam.eye[2];
   const align=(x*cam.front[0]+y*cam.front[1]+z*cam.front[2])/max(.001,hypot(x,y,z));
   // At arm's length let the player pick it up from underfoot, including
   // while swimming. Further away, roughly face the arrow.
   if(dist>.78&&align<.7||dist<=.78&&p.pitch>.25&&o.y<base+.45)continue;
   const weight=dist+2*(1-align);
   if(weight<score){best=o;score=weight}
  }
  return best
 }
 function reclaim(g,o){
  const index=g.drops.indexOf(o);
  if(index<0)return false;
  g.drops.splice(index,1);g.trial.bag.arrows++;
  Sounds.bowPickup(o.surface);g.hudTime=0;return true
 }
 function pickup(g,o){
  if(!o||o!==near(g)||!reclaim(g,o))return;
  UI.toast('拾回箭矢  +1　·　现有 '+g.trial.bag.arrows+' 支');UI.save(false)
 }
 function loot(g,h){
  return reclaim(g,g.drops.find(o=>o.surface==='hare'&&o.hare===h.id&&d(h,o)<.3))
 }
 function draw(g,m,shaft){
  for(const o of g.drops){
   const dist=d(g.p,o);if(dist>32)continue;
   const water=o.surface==='water',ground=o.surface==='ground',rock=o.surface==='rock'||o.surface==='ice';
   let tilt=o.tilt,l=.67,y=o.y;
   if(water){
    y+=.054+.019*sin(g.seconds*3.1+o.x);
    tilt=sin(g.seconds*2.86+o.z)*.034;l=.79
   }else if(ground||rock){
    y+=rock?.025:.006;tilt=min(-.21,tilt)
   }else if(o.surface==='hare'){
    y+=.024;l=.53;tilt=min(-.19,tilt)
   }
   const head=[o.x,y,o.z],dx=sin(o.angle)*cos(tilt),dz=cos(o.angle)*cos(tilt);
   const tail=[o.x-dx*l,y-sin(tilt)*l,o.z-dz*l];
   if(ground||rock)tail[1]=max(tail[1],g.e.height(tail[0],tail[2])+.088);
   shaft(g,m,head,tail,1,1,l)
  }
 }
 window.Quiver={init,land,save,settle,dislodge,near,pickup,loot,draw}
})();



;// Shared controls for the quick slots and the equipped item. A game action
// uses the centre of the current view. No extra WebGL context or frame loop.
(()=>{
 'use strict';
 const {sin,cos,PI,max,min}=Math,{d,clamp}=Land;
 const slots=[
  ['hand','空手',13],['saw','木锯',8],['bow','猎弓',-1],
  ['rod','鱼竿',7],['fire','火塘',4],['dig','土铲',12]
 ];
 const soils=['dig','brace','roof','fill'];
 const resting=g=>!g.plan&&!g.rod&&!g.task&&!g.swim&&g.p.aboard===null&&!g.p.climb&&!g.shelter?.duck;
 const toolId=g=>g.rod?'rod':soils.includes(g.plan)?'dig':g.plan||g.tool;
 const label=(g,k)=>k==='saw'&&g.trial.has('saw')?'折叠锯':slots.find(s=>s[0]===k)?.[1];
 const bowArt='<svg viewBox="0 0 100 100" class="bowart" aria-hidden="true">'+
  '<defs><linearGradient id="yew" x2=".9" y2=".8"><stop stop-color="#936143"/><stop offset=".23" stop-color="#ffe7a1"/><stop offset=".39" stop-color="#95532c"/><stop offset=".55" stop-color="#dba05e"/><stop offset=".71" stop-color="#6b422b"/><stop offset=".92" stop-color="#f3be77"/></linearGradient></defs>'+
  '<path d="M7 23 80 94" stroke="#e4dac0" stroke-width="1.4"/><path d="M6 21C26 32 41 11 64 34S73 77 81 96" stroke="#211f1a" fill="none" stroke-width="9"/>'+
  '<path d="M6 21C26 32 41 11 64 34S73 77 81 96" stroke="url(#yew)" fill="none" stroke-width="6"/>'+
  '<path d="M6 19C26 30 41 9 65 32S75 77 83 94" stroke="#fbe5c6" fill="none" stroke-width="1.6"/>'+
  '<path d="M56 28Q66 33 72 43" stroke="#624938" stroke-width="10"/>'+
  '<path d="M55 33l4-9m-1 11 5-8m0 11 5-7m-2 10 7-6m-4 10 7-5" stroke="#d6ae76" stroke-width="2"/>'+
  '<path d="M15 83 82 16" stroke="#fae2b4" stroke-width="3"/><path d="m72 18 17-9-8 18-2-8" fill="#b8c5c1"/><path d="M13 88l3-14 14-12-2 10 10-2-15 14Z" fill="#d16432"/><path d="m14 85 18-18" stroke="#fee7aa" stroke-width="2"/></svg>';
 function init(g,saved){
  g.hares=new Hares(g,saved?.hares);
  g.tool=['hand','saw','bow','rod'].includes(saved?.tool)?saved.tool:'hand';
  g.hunt=null;g.traces=[];Quiver.init(g,saved);
 }
 function bar(g){
  const el=document.getElementById('belt'),active=toolId(g);
  const state=label(g,'saw');
  if(el.dataset.set!==state){
   el.innerHTML=slots.map(([id,text,i],n)=>{
    const product=i<0?bowArt:'<i class="product" style="background-position:'+(i%4*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></i>';
    return '<button type="button" tabindex="-1" data-slot="'+n+'" title="'+(n+1)+' · '+label(g,id)+'"><b>'+(n+1)+'</b>'+product+'<span>'+label(g,id)+'</span></button>'
   }).join('');
   el.dataset.set=state;el.dataset.active=''
  }
  const bow=el.children[2],count=String(g.trial.bag.arrows);
  if(bow.dataset.count!==count){
   bow.dataset.count=count;
   bow.setAttribute('aria-label','猎弓，剩余 '+count+' 支箭');
   bow.title='3 · 猎弓　'+count+' 支箭';
  }
  if(el.dataset.active!==active){
   el.dataset.active=active;
   for(let i=0;i<slots.length;i++)el.children[i].setAttribute('aria-pressed',String(slots[i][0]===active))
  }
  el.classList.toggle('busy',!!(g.task||g.rod||g.hunt));
  el.classList.toggle('soil',soils.includes(g.plan));
 }
 function equip(g,n){
  if(!slots[n]||g.task)return;
  if(g.hunt?.released){g.hunt.nextTool=n;return}
  cancelHold(g);
  if(g.rod){if(n===3)g.hook();else UI.toast('按 X 收竿后切换工具');return}
  const id=slots[n][0];
  if(id==='fire'||id==='dig'){
   if(g.swim||g.p.aboard!==null||g.p.climb)return UI.toast('回到地面再动工');
   if(toolId(g)===id)g.cancel();else{if(g.plan)g.cancel();g.select(id)}
  }else{
   if(g.plan)g.cancel();
   g.tool=id
  }
  g.grab=false;g.hudTime=0;Sounds.effect('equip')
 }
 function cycle(g,n){
  const i=slots.findIndex(s=>s[0]===toolId(g));
  equip(g,(i+n+slots.length)%slots.length)
 }
 function use(g){
  if(g.rod||g.plan||g.swim||g.p.climb||g.shelter?.duck||g.p.aboard!==null&&g.tool!=='rod')return g.trigger();
  if(g.task||g.hunt)return;
  const deer=Tracking.near(g);if(deer)return g.trigger(deer.id,deer.o);
  const loot=g.hares.near(g);if(loot)return collect(g,loot);
  if(g.tool==='bow')return hunt(g);
  if(g.tool==='rod')return g.cast();
  if(g.tool==='saw')return Lumber.start(g);
  g.trigger()
 }
 const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 function hunt(g,source='key'){
  if(!resting(g)||g.tool!=='bow'||g.hunt||g.trial.end)return false;
  const err=g.check('hunt');if(err){UI.toast(err);return false}
  g.hunt={source,held:0,charge:0,released:false,after:0,hit:false};
  Sounds.bowDraw(0);g.hudTime=0;return true
 }
 function cancelHold(g){
  if(!g.hunt||g.hunt.released)return false;
  Sounds.bowCancel();g.hunt=null;g.hudTime=0;return true
 }
 function focus(g){
  const h=g.hares.focus(g),a=g.hunt;
  return h&&(!a||d(g.p,h)<=8+16*a.charge)?h:null
 }
 // Align hit volumes with the centre sight. On a weak draw, use the
 // arrow's drop at the deer, rather than its drop at maximum range.
 function sight(g,charge=1){
  const wood=g.fauna?.wood;if(!wood)return null;
  const range=8+16*charge,{eye,front}=g.cam,weak=(1-charge)**2;
  const near=g.third?Math.hypot(eye[0]-g.p.x,eye[2]-g.p.z)-.4:0;
  let best=null;
  for(const animal of wood.list){
   if(animal.kind!=='deer'||animal.dead||animal.harvested)continue;
   const dist=d(g.p,animal);if(dist>range+1.4)continue;
   const dir=front.slice(),u=clamp(dist/range);
   dir[1]-=max(0,.025+.83*weak-(.008+.16*weak)*4*(1-u))*u/max(1,dist+(g.third?3.7:0));
   const hit=wood.hitTest(g,eye,normal(dir),best?.distance??(range+(g.third?3.7:0)),animal);
   if(hit&&hit.distance>near)best=hit
  }
  return best
 }
 function release(g,source){
  const a=g.hunt;
  if(!a||a.released||a.source!==source)return;
  if(!resting(g)||g.trial.end){cancelHold(g);return}
  // Resolve protection before the arrow or stamina is spent.
  g.advanceCamera(0);
  const aimed=g.fauna?.find(g,true),hare=focus(g),buck=sight(g,a.charge);
  if(aimed&&Fauna.policy(aimed.kind)==='赛区禁猎'&&
    (!hare||d(g.p,hare)>d(g.p,aimed.o))&&(!buck||buck.distance>aimed.dist)){
   cancelHold(g);UI.toast(Fauna.nameOf(aimed.kind)+' · 赛区禁猎，已收弓');return
  }
  if(!g.trial.act('hunt',g.context()).ok){cancelHold(g);return}
  a.deer=buck&&(!hare||d(g.p,buck.animal)<d(g.p,hare))?buck:null;
  a.target=a.deer?null:hare;a.released=true;
  const shot=a.shot=depart(g,a);
  a.due=shot.duration;
  g.fauna?.scare(g.p.x,g.p.z,12);Sounds.bowRelease(a.charge);g.hudTime=0
 }
 function update(g,dt){
  Lumber.update(g,dt);
  if(g.traces.length)animate(g,dt);
  const a=g.hunt;
  if(g.task?.id==='chop'&&g.task.t>.58&&!g.task.heard){
   g.task.heard=true;g.hares.scare(g,null);g.fauna?.scare(g.p.x,g.p.z,23)
  }
  if(!a)return;
  if(!a.released){
   if(!resting(g)){cancelHold(g);return}
   a.held=min(.9,a.held+dt);
   a.charge=ease(a.held/.9);Sounds.bowDraw(a.charge);
   return
  }
  a.after+=dt;
  if(a.after>=a.due&&!a.done){
   a.done=true;
   const wound=a.deer&&Tracking.strike(g,a.deer,a.charge);
   a.hit=!!wound||!!a.target&&g.hares.take(g,a.target);
   const drop=!wound&&Quiver.land(g,a.shot,a.hit?a.target:null);
   if(a.shot.surface!=='air'){if(a.shot.surface==='ice')Sounds.effect('icepick');else Sounds.bowImpact(a.shot.surface);g.fauna?.scare(a.shot.end[0],a.shot.end[2],8)}
   g.voice.shot(g,a.hit,!!wound);
   if(wound)g.hares.scare(g,null);
   else if(a.hit){
    g.page.hunt=true;g.trial.note('在林缘猎到雪鞋兔');
    UI.toast('猎到雪鞋兔　·　走近按 E 收猎物和箭')
   }else{
    g.hares.scare(g,a.target);
    const hint=drop?(drop.surface==='water'?'箭浮在水上':'箭留在落点')+(g.marks==='off'?'，走近按 E 捡回':'，按住 Q 寻找'):'飞出可回收范围';
    UI.toast('落空了　·　'+hint)
   }
   g.hudTime=0;UI.save(false)
  }
  if(a.after>=.5){
   g.hunt=null;
   if(a.nextTool==='fish')g.trigger('fish');
   else if(Number.isInteger(a.nextTool))equip(g,a.nextTool)
  }
 }
 function collect(g,o){
  if(!o||o!==g.hares.near(g)||!g.hares.collect(g,o))return;
  g.trial.bag.meat++;g.page.hunt=true;g.page.found++;
  const returned=Quiver.loot(g,o);
  g.trial.note('收获一份兔肉');if(!returned)Sounds.effect('pick');g.hudTime=0;
  UI.toast('兔肉 +1'+(returned?'　箭矢 +1':'')+'　·　在火塘旁按 K 烤熟');UI.save(false)
 }
 // Blend idle, held and follow-through off the same normalized animation.
 function flex(g){
  const a=g.hunt;if(!a)return 0;
  return (.26*ease(a.held/.18)+.74*a.charge)*(1-ease(a.after/.27))
 }
 function grip(g){
  const f=flex(g),c=g.crouch||0;
  return [-.35+.22*f,1.08+.34*f-.46*c,-.352-.18*f-.08*c]
 }
 function pose(g,opts){
  if(!resting(g))return;
  if(g.tool==='saw')opts.action=Lumber.action?.(g,opts);
  if(g.tool==='bow'){
   const f=flex(g);
   opts.action={arm:s=>s<0?{at:grip(g),axis:[.27,1,0],out:[-.6,-.21,1],radius:.018}:
    f>.02?{at:[.16,1.27+.13*f-.46*(g.crouch||0),-.29+.14*f],axis:[.15,1,0],out:[1,-.2,.7],radius:.012}:null}
  }
  if(g.tool==='rod')opts.action={arm:s=>s>0?{at:[.34,1.07-.46*(g.crouch||0),-.34],axis:[0,.49,-.87],out:[.6,-1,.18],radius:.019}:null}
 }
 function held(g){
  const {eye,front:Z,side:X,up:Y}=g.cam,f=flex(g),t=g.seconds;
  const a=g.hunt,after=a?.after||0,kick=sin(31*after)*max(0,1-after/.31);
  const handOff=a?ease(a.held/.22)*(1-ease(after/.23)):0;
  const vec=(x,y,z)=>X.map((v,i)=>v*x+Y[i]*y+Z[i]*z);
  const third=g.third,p=g.p;
  const sway=g.steady?0:.007*sin(t*2.2)*(1-f*.88)+.016*sin(g.gait)*g.moving;
  // Keep the first-person silhouette in the lower right, including during zoom.
  // Project only the foreground rig in a stable field of view.
  const origin=third?grip(g):[.324-.144*f,-.312+.127*f+sway+.016*kick,.73+.096*f];
  const tilt=(third?.27-.4*f:.46-.405*f)+.072*kick;
  const scale=third?1:Math.min(1,1.82/g.cam.fov);
  const at=(x,y,z)=>{
   const u=origin[0]+x+y*tilt,v=origin[1]+y;
   if(third)return [u,v,origin[2]-z];
   return vec(u*scale,v*scale,origin[2]+z).map((v,i)=>v+eye[i])
  };
  const tail=third?at(.034+.029*f,.051,-.215-.202*f+.073*kick):at(.054+.012*f,.052-.051*f,-.19-.258*f+.073*kick);
  const tip=third?at(.063+.022*f,.098-.012*f,.453-.202*f):at(-.151+.014*f,.13,.69-.256*f);
  return {a,after,at,vec,tilt,p,f,third,tail,tip,handOff}
 }
 function drawBow(g,m,opts){
  const {a,after,at,vec,tilt,p,f,third,tail,tip,handOff}=held(g);
  if(third)m.pose(p.x,g.floorY+g.jumping,p.z,p.a);
  const gold=[.88,.62,.29],ash=[.56,.273,.13],edge=[.183,.114,.085],leather=[.22,.149,.092],ink=[.115,.123,.12];
  const spine=(v,x=0)=>at(x,v,-(.175+.045*f)*v*v*3.2+.033*sin(v*11)*v);
  m.pole(spine(-.105),spine(.105),.018,.018,leather,12,16);
  for(let j=-6;j<7;j++)m.pole(spine(j*.014),spine(j*.014+.003),.019,.019,j%5===0?gold:ink,10,18);
  const along=u=>tail.map((x,i)=>x+(tip[i]-x)*u);
  for(const sign of [-1,1]){
   for(let i=0;i<19;i++){
    const a=.087+i*.029,b=a+.029,r=.019-.011*i/18;
    const col=i<3?leather:i===3||i===16?gold:i>=17?ink:ash;
    m.pole(spine(sign*a),spine(sign*b),r,r-.00056,col,9,i===3?18:0);
    for(const s of [-1,1]){
     m.pole(spine(sign*a,s*r*.89),spine(sign*b,s*(r-.00056)*.89),.003,.0029,s===1?gold:edge,5)
    }
   }
   m.pole(spine(sign*.638),tail,.0012,.0012,[.68,.54,.356],4)
  }
  if(g.trial.bag.arrows&&(!a?.released||after>.41)){
   m.pole(tail,tip,.0045,.004,[.67,.46,.21],7);
   m.pole(tip,along(1.052),.011,.001,ink,6,18);
   for(let i=0;i<3;i++){
    const X=.018*cos(i*2*PI/3),Y=.018*sin(i*2*PI/3);
    const v=(u,s)=>along(u).map((x,k)=>x+s*(third?[X,Y,0]:vec(X,Y,0))[k]);
    m.quad(v(.025,0),v(.058,1),v(.146,.55),v(.187,0),i===0?[.78,.28,.09]:[.86,.73,.5],0)
   }
  }
  if(!third){
   Fishing.hand(m,-1,at(0,0,0),vec(sin(tilt),cos(tilt),0),vec(-.77,-.26,-.8),.019,at(-.332,-.332,-.421),Fishing.coat(opts));
   if(handOff>0){
    const out=1-handOff;
    Fishing.hand(m,1,at(.074+.013*f+out*.32,.046-.052*f-out*.27,-.18-.251*f),vec(0,1,0),vec(.9,-.47,-.16),.011,at(.378,-.31,-.331),Fishing.coat(opts))
   }
  }
  m.pose()
 }
 // Flight moves from the held mesh to the chosen surface. Apply the
 // result once, when the arrow arrives.
 const add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
 const mix=(a,b,t)=>add(a,add(b,a,-1),t);
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 const normal=v=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l]};
 const Y=[0,1,0],sunlit=[1,.865,.61],foam=[.81,.93,.94];
 function arc(s,t){
  const p=mix(s.start,s.end,t);
  p[1]+=s.lift*4*t*(1-t);return p
 }
 function follow(h){
  const u=h.hop?clamp(h.hop.t/h.hop.duration):0;
  return [h.x,h.y+.19+(h.hop?4*h.hop.high*u*(1-u):0),h.z]
 }
 // Clip a missed animation once at release. Only nearby scenery is examined
 // in detail. The finished trail remains in the world when the camera turns.
 function clip(g,s){
  const [x,,z]=s.start,dx=s.end[0]-x,dz=s.end[2]-z,dd=dx*dx+dz*dz||1;
  const near=o=>{
   const u=clamp(((o.x-x)*dx+(o.z-z)*dz)/dd);
   return (x+dx*u-o.x)**2+(z+dz*u-o.z)**2<4
  };
  // Use the same bent trunk centres and taper as the visible woodland.
  const trees=(g.cove.localTrees||g.cove.trees).filter(near).map(o=>{
   const rnd=Land.seedRandom(Math.floor((o.x+121)*187593+o.z*81));
   return {o,r:o.h*(o.birch?.011:.015)*(.85+.32*rnd()),lean:(rnd()-.5)*.08}
  }),rocks=(g.cove.localRocks||g.cove.rocks).filter(near),camp=g.structures.filter(near);
  function surface([x,y,z]){
   if(y<=g.e.water(x,z))return window.Winter?.hard(g,x,z)?'ice':'water';
   if(y<=g.e.height(x,z))return 'ground';
   if(g.relics?.timber(x,y,z))return 'timber';
   for(const {o,r,lean} of trees){
    const h=y-o.y,k=clamp(h/o.h);
    if(h<-.5||h>o.h)continue;
    const u=x-o.x-h*lean-sin(7*k)*r*.41,v=z-o.z-sin(5*k)*r*.77;
    if(u*u+v*v<=(r*(1.04-k*.975)*(h<.1?1.39:h<.7?1.09:1))**2)return 'timber'
   }
   for(const o of rocks)if((x-o.x)**2+((z-o.z)/.81)**2+((y-o.y+o.scale*.13)/.47)**2<o.scale**2)return 'rock';
   for(const o of camp){
    const u=(x-o.x)*cos(o.a)+(z-o.z)*sin(o.a),v=(z-o.z)*cos(o.a)-(x-o.x)*sin(o.a);
    const h=y-o.y,w=Math.abs(u);
    if(o.id==='wall'&&w<1.12&&Math.abs(v)<.08&&h>=0&&h<1.8)return 'timber';
    if(o.id==='shelter'&&o.tier){if(Lodge.hit(o,u,h,v))return 'timber';continue}
    if(o.id==='shelter'&&w<=1.21&&Math.abs(v)<=1.24&&h>=0&&h<1.94-.48*w&&
       (w>1.10||v< -1.12||v>1.12&&w>.69||h>1.86-.48*w||h<.1))return 'timber';
   }
   return null
  }
  const count=Math.ceil(Math.hypot(...add(s.end,s.start,-1))/.11);
  for(let j=1;j<=count;j++){
   let hi=j/count,lo=(j-1)/count;
   const kind=surface(arc(s,hi));if(!kind)continue;
   for(let k=0;k<5;k++){
    const t=(lo+hi)*.5;if(surface(arc(s,t)))hi=t;else lo=t
   }
   s.surface=kind;s.end=arc(s,hi);
   s.lift*=hi*hi;break
  }
 }
 function depart(g,a){
  const {tail,tip,third,p}=held(g);
  const world=([x,y,z])=>[p.x+cos(p.a)*x-sin(p.a)*z,g.floorY+g.jumping+y,p.z+sin(p.a)*x+cos(p.a)*z];
  // The held prop is offset for framing. Keep that cosmetic offset out of
  // the world path, particularly when looking at a nearby trunk.
  const hand=third?world(tail):tail,head=third?world(tip):tip;
  const start=third?hand:mix(add(g.cam.eye,g.cam.front,.35),hand,.17);
  const range=8+16*a.charge;
  const end=a.deer?a.deer.point.slice():a.target?follow(a.target):add(g.cam.eye,g.cam.front,range+(third?3.7:0));
  const weak=(1-a.charge)**2;
  const s={start,head,hand,first:head,end,age:0,progress:0,phase:'flying',surface:a.target?'hare':'air',
    lift:(.008+.16*weak)*(a.target?clamp(d(g.p,a.target)/8):1)};
  if(a.deer){
   s.lift*=clamp(a.deer.distance/range)**2;
   s.surface='deer';clip(g,s);
   if(s.surface!=='deer')a.deer=null
  }else if(!a.target){
   end[1]-=.025+.83*weak;
   clip(g,s)
  }else if(g.relics){
   clip(g,s);if(s.surface!=='hare')a.target=null
  }
  const span=Math.hypot(...add(s.end,start,-1));
  s.size=min(Math.hypot(...add(head,hand,-1)),span*.85);
  s.lead=s.size/max(.001,span);
  s.duration=.217+.164*clamp(span/22);
  s.life=s.surface==='water'?1.1:.5;
  g.traces.push(s);if(g.traces.length>6)g.traces.shift();
  return s
 }
 function animate(g,dt){
  for(let i=g.traces.length-1;i>=0;i--){
   const s=g.traces[i];s.age+=dt;
   const t=s.age-s.duration;
   if(t>=s.life){g.traces.splice(i,1);continue}
   if(s.phase!=='flying'){if(t>s.life*.83)s.phase='fading';continue}
   if(s.surface==='deer'&&g.hunt?.deer)s.end=g.fauna.wood.follow(g,g.hunt.deer)||s.end;
   if(s.surface==='hare'&&g.hunt?.target)s.end=follow(g.hunt.target);
   const u=s.progress=clamp(s.age/s.duration);
   const here=arc(s,s.lead+(1-s.lead)*u);
   s.head=mix(s.first,here,ease(7*u));
   if(t<0)continue;
   s.phase='landed';s.head=s.end;
   if(s.surface==='water'){
    const a=g.trail;
    a.copyWithin(4,0,44);a[0]=s.end[0];a[1]=s.end[2];a[2]=g.seconds;a[3]=1.18;
    g.wakeCount=min(12,g.wakeCount+1)
   }
  }
 }
 function streak(g,s,b){
  const tail=clamp((s.age-.23)/s.duration),fade=1-ease((s.age-s.duration)/.15);
  if(fade<=0||!s.progress)return;
  const {eye,fov}=g.cam;
  // A thin, softly feathered motion smear, with no emissive rim.
  const vertex=([q,color,a])=>b.v(q,Y,color,11,[a,0]);
  const edge=[.71,.73,.69],core=[.86,.84,.75];
  let prev;
  for(let i=0;i<=18;i++){
   const f=i/18,u=tail+(s.progress-tail)*f*f,center=arc(s,u);
   const ray=add(center,eye,-1),side=normal(cross(ray,add(arc(s,u+.01),center,-1)));
   const w=(.73+.51*f)*Math.hypot(...ray)/(fov*(g.r.h||800));
   const alpha=fade*ease(f*2.3)*.48;
   const row=[[add(center,side,-w*1.75),edge,0],[add(center,side,-w*.36),core,alpha],
              [add(center,side,w*.36),core,alpha],[add(center,side,w*1.75),edge,0]];
   if(i)for(let j=0;j<3;j++){
    const a=prev[j],c=prev[j+1],d=row[j],e=row[j+1];
    for(const v of [a,c,d,c,e,d])vertex(v)
   }
   prev=row
  }
 }
 // The water shader's near-field wake fades beyond the shore. Keep just
 // the first two broken crests readable at longer viewing distances.
 function ripples(s,b,t){
  for(const delay of [0,.13]){
   const age=t-delay;if(age<0||age>.88)continue;
   const radius=.1+age*.95,uv=[.73*(1-ease(age/.88)),0];
   const rim=(i,w)=>{
    const a=i*PI/14,r=radius+w+.012*sin(i*3);
    return add(s.end,[cos(a)*r,.021,sin(a)*r])
   };
   for(let i=0;i<28;i++){
    if(sin(11*i+11*age)<-.72)continue;
    const a=rim(i,0),c=rim(i+1,0),d=rim(i,.046),e=rim(i+1,.027);
    for(const v of [a,c,d,c,e,d])b.v(v,Y,foam,11,uv)
   }
  }
 }
 function drawFlight(g,s,m,b){
  const t=s.age-s.duration,u=s.progress;
  streak(g,s,b);
  if(t>=0){
   if(s.surface==='water'||s.surface==='ground'||s.surface==='rock'||s.surface==='ice'){
    const wet=s.surface==='water',distance=Math.hypot(...add(s.end,g.cam.eye,-1));
    const scale=wet?clamp(.113*distance,1,2.25):1,size=wet?.31*scale:.14;
    if(wet)ripples(s,b,t);
    for(let i=0;i<14;i++){
     const f=t/(.24+.12*cos(i*13));if(f>=1)continue;
     const at=v=>add(s.end,[sin(i*4)*v,4*v*(1-v)*(.5+.24*cos(i*7)),cos(i*4)*v],size);
     m.pole(at(f),at(f+.064),.013*scale*(1-f),.003*scale,wet||s.surface==='ice'?foam:[.58,.42,.27],3,wet?8:0)
    }
   }
   return
  }
  const f=ease(u*7),tangent=normal(add(arc(s,u),arc(s,u-.045),-1));
  const length=s.size;
  const axis=normal(mix(normal(add(s.first,s.hand,-1)),tangent,f));
  const tail=add(s.head,axis,-length);
  shaft(g,m,s.head,tail,t,u,length)
 }
 function shaft(g,m,head,tail,t,u,length){
  const axis=normal(add(head,tail,-1));
  const X=normal(cross(axis,Math.abs(axis[1])>.96?g.cam.side:Y)),Z=cross(axis,X);
  const width=max(.0048,min(.027,1.88*Math.hypot(...add(head,g.cam.eye,-1))/(g.r.h*g.cam.fov)));
  const at=f=>mix(tail,head,f);
  m.pole(tail,head,width,width*.83,[.88,.58,.26],7);
  m.pole(at(.92),head,width*1.72,width*.21,[.18,.19,.19],6,18);
  m.pole(at(.145),at(.177),width*1.31,width*1.3,sunlit,6,8);
  for(let i=0;i<3;i++){
   const a=i*PI*2/3+.73+u*1.46;
   const edge=(t,k)=>add(add(at(t),X,cos(a)*k),Z,sin(a)*k);
   const w=(.022+width*(1+ease(u*4)*1.5*(1-ease(t*7))))*clamp(length*3);
   m.quad(at(.012),edge(.04,w),edge(.123,w*.72),at(.159),i?[1,.9,.63]:[.93,.34,.11],8)
  }
 }
 function draw(g,m,b,opts){
  m.pose();b.pose();
  for(const s of g.traces)drawFlight(g,s,m,b);
  Quiver.draw(g,m,shaft);
  if(Dressing.draw(g,m,b,opts)){m.pose();b.pose();return}
  if(!g.shelter?.duck)Lumber.draw(g,m,b,opts);m.pose();b.pose();
  if(resting(g)&&g.tool==='bow')drawBow(g,m,opts);
  if(resting(g)&&g.tool==='rod'){
   if(!g.third)Fishing.draw(m,b,g.cam,{phase:'idle'},opts);
   else{
    m.pose(g.p.x,g.floorY+g.jumping-.46*(g.crouch||0),g.p.z,g.p.a);
    m.pole([.34,.97,-.16],[.34,1.17,-.52],.022,.018,[.71,.46,.26],10);
    m.pole([.34,1.17,-.52],[.34,1.99,-2.12],.011,.003,[.21,.25,.29],7,18);
    m.oval([.34,1.03,-.46],[.038,.044,.043],[.66,.57,.36],8,6,18)
   }
  }
  m.pose();b.pose();Roast.draw(g,m,b,opts);m.pose();b.pose()
 }
 window.FieldKit={shaft,init,bar,use,equip,cycle,hunt,release,cancelHold,focus,sight,collect,pose,update,draw,resting,flight:g=>g.traces.at(-1)||null}
})();



;// Real objects, collected once per expedition. Static geometry lives in
// the existing annex batch and is only rebuilt after salvage or camp edits.
(()=>{
'use strict';
const {abs,hypot,sin,cos,min,max,PI,ceil}=Math;
const {seedRandom,d,clamp}=Land;
const shade=(c,s)=>c.map(v=>v*s);
const iron=[.189,.185,.164],rust=[.575,.278,.124],dark=[.11,.084,.062];
const timber=[.585,.43,.298],driftwood=[.61,.524,.439],bark=[.689,.601,.503];
const white=[.817,.781,.653],teal=[.163,.358,.348],ochre=[.812,.393,.128],rope=[.56,.435,.259];
const add=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s);
const unit=v=>shade(v,1/(hypot(...v)||1));
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];

// Rectangular timbers have real end grain, darker recesses, and longitudinal UVs.
function beam(m,a,b,width,depth,col,k=9,orient){
 const axis=unit(add(b,a,-1)),up=orient||(abs(axis[1])>.96?[0,0,1]:[0,1,0]);
 const X=unit(cross(axis,up)),Y=cross(X,axis),length=hypot(...add(b,a,-1));
 const corner=(o,x,y)=>add(add(o,X,x*width*.5),Y,y*depth*.5);
 const ring=o=>[corner(o,-1,-1),corner(o,-1,1),corner(o,1,1),corner(o,1,-1)];
 const A=ring(a),B=ring(b);
 const start=.5+.5*sin(a[0]*91+a[1]*63+a[2]*71);
 const sides=[shade(X,-1),Y,X,shade(Y,-1)];
 for(let i=0;i<4;i++){
  const j=(i+1)%4,n=sides[i],c=shade(col,.83+.15*n[1]+.04*sin(i));
  const v=start+(i%2?width:depth)*1.93;
  for(const t of [0,1,2,0,2,3]){
   const r=t<2?A:B;
   m.v(r[t===0||t===3?i:j],n,c,k,[t===0||t===3?start:v,start+(t>=2?length*.58:0)])
  }
 }
 for(const ring of [A,B]){
  const n=ring===A?shade(axis,-1):axis,c=shade(col,.71);
  for(const t of [0,1,2,0,2,3])m.v(ring[t],n,c,k===3?3:0)
 }
}
function box(m,x,y,z,w,h,b,c,k=9){
 beam(m,[x-w*.5,y,z],[x+w*.5,y,z],b,h,c,k)
}
function chest(m,x,y,z,taken){
 const plank=(u,v,w,b,h,l,c)=>box(m,x+u,y+v,z+w,b,h,l,c);
 plank(0,.026,0,.94,.05,.53,dark);
 for(const s of [-1,1]){
  for(let i=0;i<3;i++)plank(0,.105+i*.117,s*.26,.96,.11,.035,shade(timber,.78+.1*i));
  for(const h of [-1,1])plank(s*.435,.216,h*.279,.057,.399,.044,driftwood);
  plank(s*.453,.216,0,.04,.4,.48,timber)
 }
 if(taken){
  beam(m,[x-.478,y+.667,z-.305],[x+.478,y+.667,z-.305],.548,.046,driftwood,9,[0,.12,1]);
  for(const s of [-1,1])beam(m,[x+s*.27,y+.417,z-.26],[x+s*.27,y+.913,z-.316],.053,.037,iron,0)
 }else{
  for(let j=0;j<4;j++)plank(0,.434,(j-1.5)*.14,.987,.053,.138,shade(driftwood,.81+.07*j));
  for(const s of [-1,1])plank(s*.281,.474,0,.055,.032,.558,iron);
  plank(0,.404,.29,.078,.124,.025,rust);
  m.pole([x,y+.377,z+.299],[x,y+.377,z+.317],.018,.021,white,8)
 }
}

// The net is a torn, slack diamond lattice with solid cork floats and a
// hand-laid headline. All slack and tear locations are deterministic.
function net(m,taken){
 for(const s of [-1,1]){
  const foot=[s*.865,-.385,.02],head=[s*.924,s>0?.813:1.016,-.09];
  m.pole(foot,head,.061,.044,bark,8,2);
  for(let i=0;i<4;i++)m.pole([head[0],head[1]-.087-i*.012,-.083],[head[0],head[1]-.098-i*.012,-.083],.052,.052,rope,8)
 }
 const pt=(u,v)=>[1.838*u-.919,.898-.203*u-.26*sin(PI*u)-.608*v*(.86+.11*sin(u*24)),
   -.085+.113*sin(PI*u)+v*.205+.072*sin(2*PI*u+v*1.84)*v];
 for(let x=0;x<21;x++){
  const a=pt(x/21,0),b=pt((x+1)/21,0);
  m.pole(a,b,.013,.013,rope,6);
  if(x%3===1&&(!taken||x>12)){
   const p=pt((x+.5)/21,0);
   m.oval(p,[.067,.047,.047],x%2===0?ochre:white,8,4);
   m.pole(add(p,[-.008,0,0]),add(p,[.005,0,0]),.048,.048,dark,7)
  }
 }
 for(let j=0;j<7;j++)for(let i=j%2;i<=24;i+=2){
  for(const s of [-1,1]){
   if(i+s<0||i+s>24||i>12&&i<17&&j>1||i<5&&j>4||taken&&i<=13)continue;
   const a=pt(i/24,j/7),b=pt((i+s)/24,(j+1)/7);
   if(b[1]<-.005)continue;
   m.pole(a,b,.004,.0035,s===1?[.21,.284,.214]:[.272,.338,.263],3)
  }
 }
 for(let i=0;i<4;i++)m.pole([.3+.21*i,.08,.17],[.25+.19*i,-.016,.37],.012,.004,rope,5)
}

// Corrugated, visibly dented steel with flaked paint, rolled lips and a
// recessed open top. Inside sits a handful of tide-washed wooden slats.
function drum(m,taken,rand){
 const rows=[[-.09,.269],[-.061,.29],[.01,.282],[.023,.273],[.18,.268],[.23,.274],
 [.237,.286],[.258,.285],[.268,.274],[.363,.274],[.39,.276],[.48,.275],[.545,.274],
 [.557,.283],[.579,.281],[.588,.273],[.72,.269],[.769,.27],[.778,.282],[.798,.282],[.808,.263],[.795,.254],[.124,.252]];
 const rustAt=(a,h)=>.42+.25*sin(3*a+8*h)+.24*sin(7.5*h-a)+.09*sin(12*a+23*h);
 const rings=rows.map(([h,r],i)=>Array.from({length:31},(_,j)=>{
  const a=2*PI*j/31,dent=max(0,cos(a*2-3.7))**16*max(0,1-abs(h-.449)*4.86);
  const radius=r-.064*dent+.006*sin(a*4+h),u=cos(a),w=sin(a);
  const H=h+.014*sin(a*2+.6)*h;
  const n=unit(i>20?[-u,0,-w]:[u,i===20?1.6:.12*sin(a*4+h),w]);
  return [[radius*u+.069*h,H,radius*w],n,a]
 }));
 const paint=rand()<.5?teal:[.535,.166,.092];
 for(let i=1;i<rings.length;i++){
  for(let j=0;j<31;j++){
   const t=(j+1)%31,h=rows[i][0],a=rings[i][j][2];
   const rim=[1,2,6,7,8,13,14,15,18,19,20,21].includes(i);
   const faded=rustAt(a,h)+rand()*.21>.83;
   const color=i===22?dark:faded?shade(rust,.57+.42*rand()):rim?iron:i===10?white:paint;
   const c=shade(color,.92+.14*rand());
   for(const v of [rings[i-1][j],rings[i][j],rings[i][t],rings[i-1][j],rings[i][t],rings[i-1][t]])
    m.v(v[0],v[1],c,9,[.6*v[2],v[0][1]*2.6])
  }
 }
 if(!taken)for(let i=0;i<5;i++){
  const x=.051*(i-2),z=.071*sin(i*4.71);
  beam(m,[x,.12,z],[x*1.5+.055,.828+.132*rand(),z*1.45],.089,.032,driftwood)
 }
}
function cabin(m,taken,rand){
 const b=(a,z,w,h,c,k,u)=>beam(m,a,z,w,h,c,k,u);
 const plank=(x,y,z,w,h,l,c,k)=>box(m,x,y,z,w,h,l,c,k);
 const log=(a,t,r,c=bark)=>m.pole(a,t,r,r*.956,c,9,2);
 const darkLog=shade(bark,.54);
 const scuff=c=>shade(c,.796+.28*rand());
 // Posts, joists, crawlspace, porch and stubby wet steps.
 for(const x of [-1.77,0,1.77])for(const z of [-1.43,.33,1.44]){
  log([x,-1.5,z],[x,-.078,z],.15,darkLog);
  m.oval([x,-.43,z],[.37,.225,.34],shade(white,.59),6,4,3)
 }
 for(const z of [-1.58,.04,1.58])plank(0,-.182,z,4.09,.241,.19,darkLog);
 for(let j=0;j<18;j++){
  const x=.219*(j-8.5);
  b([x,-.043,-1.764],[x,-.043,1.713],.216,.086,scuff(shade(driftwood,.7)))
 }
 for(let j=0;j<4;j++)plank(0,-.056-.098*j,1.846+.219*j,1.55,.112,.226,scuff(timber));
 for(const x of [-.625,.625])b([x,-.13,1.755],[x,-.573,2.72],.113,.147,timber);
 // Offset log courses and hand-cut window openings. The front faces +Z.
 for(let i=0;i<12;i++){
  const y=.092+.176*i,end=2.012+.095*rand();
  log([-end,y,-1.603],[end,y,-1.603],.106,scuff(bark));
  for(const s of [-1,1]){
   const e=1.743+.13*rand(),x=s*1.911;
   if(i>=5&&i<=9){
    log([x,y,-e],[x,y,-.472],.104,scuff(bark));
    log([x,y,.45],[x,y,e],.104,scuff(bark))
   }else log([x,y,-e],[x,y,e],.104,scuff(bark));
   if(i===11)continue;
   log([s*.712,y,1.602],[s*end,y,1.602],.105,scuff(bark))
  }
 }
 for(const s of [-1,1]){
  const x=s*1.91;
  b([s*.685,-.04,1.606],[s*.685,2.061,1.606],.143,.241,scuff(driftwood));
  for(const z of [-.46,.44])b([x,.818,z],[x,1.82,z],.087,.244,teal);
  for(const y of [.869,1.766])b([x,y,-.588],[x,y,.565],.272,.074,teal);
  if(s===1){
   b([x,.908,-.05],[x,1.733,-.05],.044,.04,white);
   b([x,1.36,-.436],[x,1.36,.427],.043,.045,white)
  }else{
   b([x-.133,1.277,-.567],[x-.136,.962,.507],.147,.038,driftwood,9,[1,0,0])
  }
 }
 plank(0,2.014,1.609,4.05,.153,.237,driftwood);
 // Door torn off the hinges, propped against the outside wall.
 for(let i=0;i<6;i++){
  const x=-1.804+.167*i;
  b([x-.11,-.288,2.02],[x,1.556+.052*rand(),1.749],.168,.058,scuff(i===4?driftwood:teal))
 }
 b([-1.907,.17,1.993],[-1.028,.207,1.991],.087,.041,timber);
 b([-1.819,1.329,1.817],[-.944,1.363,1.811],.103,.047,timber);
 b([-1.87,.237,2.005],[-.963,1.32,1.85],.09,.046,timber);
 m.oval([-1.702,.84,1.91],[.03,.03,.03],iron,7,4);
 for(const z of [-1.64,1.624])for(let i=0;i<7;i++){
  const w=4.035-i*.538;
  plank(0,2.186+.132*i,z,w,.135,.101,scuff(timber))
 }
 // Roof slats laid down each slope, selected breaks, mossy fascia.
 for(const s of [-1,1]){
  for(const z of [-1.956,-1.075,0,.86,1.931])
   b([0,3.084,z],[s*2.359,1.963,z],.136,.146,scuff(timber));
  for(let i=0;i<24;i++){
   const z=-2.013+.174*i;
   const broken=s===1&&i>15&&i<21;
   const end=broken?.64+rand()*.796:2.315+.096*rand();
   if(s===1&&i>=5&&i<=6)continue;
   const board=scuff(i%7===0?[.349,.371,.239]:[.345,.29,.237]);
   b([0,3.226,z],[s*end,3.226-.475*end,z],.181,.068,board);
   if(broken&&i!==19)b([s*1.782,2.37,z],[s*2.408,2.01,z],.179,.071,board);
   if(rand()<.55)b([s*(end-.228),3.372-.475*end,z],[s*end,3.263-.475*end,z],.126,.013,shade([.33,.402,.152],.82+rand()*.329))
  }
  b([s*2.309,2.046,-2.107],[s*2.309,2.046,2.09],.105,.15,darkLog)
 }
 log([0,3.277,-2.167],[0,3.277,2.131],.089);
 // An old stove with stovepipe, cap and rust seal.
 const ix=1.034,iz=-1.057;
 for(const x of [-.22,.22])for(const z of [-.19,.19])plank(ix+x,.091,iz+z,.071,.182,.068,iron,0);
 plank(ix,.472,iz,.659,.627,.561,iron);
 plank(ix,.794,iz,.709,.049,.587,shade(iron,1.26));
 plank(ix,.473,iz+.295,.512,.433,.038,dark);
 plank(ix,.489,iz+.319,.433,.34,.023,iron);
 m.pole([ix-.06,.58,iz+.35],[ix+.21,.58,iz+.35],.016,.016,driftwood,6);
 m.pole([ix,.8,iz],[ix,3.821,iz],.109,.115,iron,13,9);
 for(const y of [.81,1.64,2.571,3.407,3.762])
  m.pole([ix,y,iz],[ix,y+.041,iz],.136,.136,scuff(rust),13,9);
 b([.02,3.253,iz],[2.33,2.155,iz],.37,.04,shade(iron,1.47));
 m.pole([ix,3.839,iz],[ix,3.979,iz],.229,.017,rust,15,9);
 // Birch pole bunk with missing slats, and an old fisherman's box.
 for(const x of [-1.651,-.937])for(const z of [-1.275,.549])log([x,0,z],[x,.656,z],.068);
 for(const x of [-1.661,-.927])b([x,.412,-1.362],[x,.412,.642],.092,.125,driftwood);
 for(let j=0;j<14;j++)if(j!==4&&j!==8&&j!==11)
  plank(-1.297,.493,-1.263+.136*j,.818,.057,.125,scuff(timber));
 chest(m,0,.012,-1.116,taken);
 // Weathered wall plaque and brackets around the entrance.
 plank(1.238,1.49,1.736,.64,.361,.046,teal);
 for(const x of [-.271,.271])for(const y of [-.134,.134])
  m.oval([1.238+x,1.49+y,1.765],[.016,.016,.01],iron,5,3);
 for(let i=0;i<4;i++)plank(1.201,1.455+.047*i,1.762,.27+rand()*.14,.012,.013,scuff(white),0)
}
// Sites are world coordinates. Fit to the original bank and its complete
// tree/stone sets before nearby shrubs are streamed in. The selected site
// stays in the save even if the player fells a tree or changes terrain.
const kinds={
 cabin:{name:'废弃木屋',label:'搜寻木屋旧箱',wood:1,twig:1,effort:3,time:3.05,range:2.35},
 drum:{name:'搁浅的铁桶',label:'取出桶中木条',wood:1,twig:0,effort:2,time:1.82,range:.51},
 net:{name:'破渔网',label:'拆下木浮子',wood:0,twig:2,effort:3,time:2.5,range:1.07},
 crate:{name:'旧渔箱',label:'撬开漂来的渔箱',wood:1,twig:1,effort:3,time:2.81,range:.732}
};
const sites={birch:'cabin',drift:'net',ledge:'drum',creek:'net',pine:'crate',bog:'drum'};
const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const area=(x,z)=>abs(x)<1.9&&abs(z)<1.625;
function choose(g,site,kind,rnd,placed){
 const house=kind==='cabin',range=kinds[kind].range,r=house?60:59;
 const near=q=>dist2(q,site)<(r+7)**2;
 const trees=(g.cove.grove||g.cove.trees).filter(near);
 const stones=g.cove.rocks.filter(s=>s.scale>.23&&near(s));
 const goods=g.cove.nodes.filter(near);
 const floor=(x,z)=>g.e.height(x,z);
 const legal=(x,z)=>Basin.within(x,z);
 let best,score=Infinity;
 // A few grids avoid re-running trigonometric terrain along every ray.
 const ox=rnd(),oz=rnd(),target=28+rnd()*16;
 const step=house?2:2.5;
 for(let dx=-r+ox;dx<r;dx+=step)for(let dz=-r+oz;dz<r;dz+=step){
  const dist=hypot(dx,dz);
  if(dist>r||dist<19)continue;
  const x=site.x+dx,z=site.z+dz;
  if(!legal(x,z))continue;
  const ground=floor(x,z);
  if(ground<(house?.42:.022))continue;
  let bias=abs(dist-target)*.012+.3*rnd();
  if(!house)bias+=abs(ground-.22)*.867;
  if(bias>=score)continue;
  const q={x,z};
  if(placed.some(o=>dist2(q,o)<15*15)||Basin.sites.some(o=>dist2(q,o)<13*13))continue;
  const clear=house?3.38:range+.39;
  if(trees.some(o=>dist2(o,q)<clear*clear))continue;
  if(goods.some(o=>dist2(o,q)<(range+.44)**2))continue;
  if(stones.some(o=>dist2(o,q)<(range+o.scale)**2))continue;
  if(house&&trees.some(o=>abs(o.x-x)<1.14&&o.z>z&&o.z<z+3.9))continue;
  let lo=ground,hi=ground;
  const wide=house?2:range,deep=house?1.68:range*.51;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const u=x+i*wide,v=z+j*deep;
   if(!legal(u,v)){lo=-Infinity;break}
   const y=floor(u,v);lo=min(lo,y);hi=max(hi,y)
  }
  if(house){
   const entry=floor(x,z+2.68);
   if(!legal(x,z+3.42)||entry<.12||lo<.12||hi-lo>1.15||abs(hi-.32-entry)>.38)continue;
   bias+=1.53*(hi-lo)+abs(hi-.32-entry)*.9;
  }else{
   if(hi-lo>.46||lo<-.13)continue;
   bias+=hi-lo
  }
  if(bias<score){
   score=bias;
   best={x,y:house?hi+.105:ground-.028,z,a:house?0:(rnd()-.5)*1.62}
  }
 }
 return best
}
function obstacles(o){
 const {x,z,kind}=o;
 const rect=(a,b,c,h)=>[x+a,z+b,c,h];
 if(kind==='cabin')return [
  rect(-1.911,0,.12,1.728),rect(1.911,0,.12,1.728),rect(0,-1.61,1.93,.11),
  rect(-1.303,1.602,.692,.12),rect(1.303,1.602,.692,.12),
  rect(-1.38,1.862,.568,.166),rect(-1.287,-.361,.468,1.01),
  rect(0,-1.116,.501,.279),rect(1.034,-1.057,.35,.31)];
 if(kind==='net')return [-1,1].map(s=>rect(s*.86*cos(o.a),s*.86*sin(o.a),.07,.07));
 const edge=kind==='drum'?.279:.414;
 return [rect(0,0,edge,edge)]
}
class Relics{
 constructor(g,save){
  this.list=[];
  const random=seedRandom((g.config.seed||0)^0x41c0c8);
  for(const site of Basin.sites){
   const kind=sites[site.id],seed=random()*0x7fffffff|0;
   if(!kind)continue;
   const old=save?.find(o=>o.site===site.id);
   if(save&&!old)continue;
   const pos=old||choose(g,site,kind,seedRandom(seed),this.list);
   if(!pos||!Basin.within(pos.x,pos.z))continue;
   const o={...pos,id:'salvage',kind,site:site.id,seed,name:kinds[kind].name,seen:!!old?.seen,taken:!!old?.taken};
   o.blocks=obstacles(o);
   this.list.push(o)
  }
  this.cabins=this.list.filter(o=>o.kind==='cabin');
  this.parts=null;
  const c=g.cove;
  c.relics=this;
  this.shadows=[];
  for(const o of this.list){
   if(o.kind==='cabin'){
    for(const a of [-1.48,0,1.48])for(const b of [-1.19,1.19])
     this.shadows.push({x:o.x+a,z:o.z+b,halo:1.69});
    this.shadows.push({x:o.x,z:o.z+2.18,halo:1.24})
   }else for(const [x,z,w] of o.blocks)this.shadows.push({x,z,halo:.35+w*1.4})
  }
  // The first chunk was already built in Cove's constructor.
  if(c.r){
   c.coveShade=c.contactPoints();c.r.contactKey=null;
   c.r.occlusion([...c.coveShade,...c.localNodes.filter(n=>!c.taken.has(n.index))])
  }
 }
 save(){
  return this.list.map(({x,y,z,a,site,seen,taken})=>({x,y,z,a,site,seen,taken}))
 }
 draw(m){
  // No per-frame geometry work or storage in saves. Append the cached
  // triangles to the static annex buffer whenever the latter is rebuilt.
  if(!this.parts){
   const mesh=new Mesh(true);
   for(const o of this.list){
    mesh.pose(o.x,o.y,o.z,o.a);
    const rand=seedRandom(o.seed);
    if(o.kind==='cabin')cabin(mesh,o.taken,rand);
    else if(o.kind==='drum')drum(mesh,o.taken,rand);
    else if(o.kind==='crate')chest(mesh,0,0,0,o.taken);
    else net(mesh,o.taken)
   }
   this.parts=mesh.a.data.slice(0,mesh.a.length)
  }
  const len=m.a.length+this.parts.length;
  if(m.a.data.length<len){
   const buf=new Float32Array(len);
   buf.set(m.a.data.subarray(0,m.a.length));
   m.a.data=buf
  }
  m.a.data.set(this.parts,m.a.length);m.a.length=len
 }
 reserved(q,margin=0){
  for(const o of this.list){
   if(dist2(q,o)<(kinds[o.kind].range+margin)**2)return true
  }
  return false
 }
 interior(p){
  if(p.aboard!=null||p.climb||p.lift)return;
  return this.cabins.find(o=>area(p.x-o.x,p.z-o.z))
 }
 // True only where there is solid timber. The two open windows and the
 // door let arrows through. These samples run only once per released shot.
 timber(x,y,z){
  for(const o of this.cabins){
   const dx=abs(x-o.x),dz=z-o.z,h=y-o.y;
   if(dx>2.42||abs(dz)>2.12||h<-.23)continue;
   const roof=3.226-.475*dx;
   if(abs(h-roof)<.09)return true;
   if(h>roof)continue;
   if(h<.04&&dx<1.98&&abs(dz)<1.74)return true;
   if(abs(abs(dz)-1.61)<.12&&dx<2.06&&(dz<0||dx>.612||h>1.936))return true;
   if(abs(dx-1.91)<.11&&abs(dz)<1.76&&(h<.91||h>1.73||abs(dz)>.402))return true
  }
  return false
 }
 floor(p,terrain){
  if(p.aboard!=null||p.climb||p.lift)return;
  for(const o of this.cabins){
   const x=p.x-o.x,z=p.z-o.z;
   if(area(x,z))return o.y;
   if(abs(x)<.785&&z>1.5&&z<2.843){
    const t=clamp((z-1.63)/1.213);
    return o.y+(terrain-o.y)*t
   }
  }
 }
 // Player sweeps and response use the same local doorway as the mesh.
 // Axis-separated penetration tests let the body slide along a wall.
 move(g,path){
  const p=g.p;
  const steps=max(1,ceil(hypot(path.x-p.x,path.z-p.z)/.075));
  const dx=(path.x-p.x)/steps,dz=(path.z-p.z)/steps;
  let x=p.x,z=p.z;
  for(const o of this.list){
   if(dist2(o,p)>(5+.075*steps)**2||g.floorY>o.y+3.45)continue;
   const radius=.236,hit=(x,z)=>{
    let value=0;
    for(const [a,b,u,v] of o.blocks)value=max(value,min(u+radius-abs(x-a),v+radius-abs(z-b)));
    return value
   };
   for(let j=0;j<steps;j++){
    if(hit(x+dx,z)<=hit(x,z))x+=dx;
    if(hit(x,z+dz)<=hit(x,z))z+=dz
   }
   if(abs(x-p.x)+abs(z-p.z)<1e-6&&!path.err)path.err=o.kind==='cabin'?'从敞开的门口进屋':'前方有旧物';
   path.x=x;path.z=z;break
  }
  return path
 }
 camera(from,to){
  let limit=1;
  for(const o of this.cabins){
   if(abs(o.x-from[0])>8||abs(o.z-from[2])>8)continue;
   for(let i=0;i<48;i++){
    const t=i/48,x=from[0]+(to[0]-from[0])*t-o.x,y=from[1]+(to[1]-from[1])*t-o.y,z=from[2]+(to[2]-from[2])*t-o.z;
    if(abs(x)<2.16&&abs(z)<1.93&&y>-.15&&y<3.5-.45*abs(x)){
     if(!area(x,z)||y>1.98){limit=min(limit,max(0,t-.039));break}
    }
   }
  }
  return limit
 }
 survey(g){
  const p=g.p;
  if(this.interior(p))g.page.shelter=true;
  for(const o of this.list)if(!o.seen&&dist2(p,o)<(o.kind==='cabin'?16:9)**2){
   o.seen=true;
   g.trial.note('在'+Basin.sites.find(site=>site.id===o.site).name+'发现'+o.name);
   UI.toast('发现'+o.name+(o.kind==='cabin'?'　·　从南面进屋，旧箱靠后墙':'　·　已在湖湾图标记'))
  }
 }
 near(g){
  if(g.p.aboard!=null||g.swim||g.p.climb||g.jumping||g.p.pitch>.13)return;
  const {eye,front}=g.cam;
  for(const o of this.list){
   if(o.taken||dist2(g.p,o)>16)continue;
   const house=o.kind==='cabin';
   if(house&&this.interior(g.p)!==o)continue;
   const pos={x:o.x,y:o.y+(o.kind==='drum'?.63:.46),z:o.z-(house?1.116:0)};
   if(abs(g.floorY-o.y)>1.24||d(g.p,pos)>2.24)continue;
   const dx=pos.x-eye[0],dy=pos.y-eye[1],dz=pos.z-eye[2];
   if((front[0]*dx+front[1]*dy+front[2]*dz)<.85*hypot(dx,dy,dz))continue;
   return {o,id:'salvage',text:kinds[o.kind].label}
  }
 }
 start(g,o){
  if(!o||this.near(g)?.o!==o)return;
  const k=kinds[o.kind];
  if(g.trial.energy<k.effort)return UI.toast('体力不足，先休息一会儿');
  g.task={id:'salvage',o,t:0,duration:k.time};g.hudTime=0;
  Sounds.effect('build')
 }
 finish(g,o){
  if(!this.list.includes(o)||o.taken||dist2(g.p,o)>16||g.trial.end)return;
  const k=kinds[o.kind],t=g.trial;
  if(t.energy<k.effort)return UI.toast('体力不足，没能拆下材料');
  const loot=[];
  o.taken=o.seen=true;
  t.spend(k.effort);
  if(k.wood){t.bag.wood+=k.wood;loot.push('杆材 +'+k.wood)}
  if(k.twig){t.bag.twig+=k.twig;loot.push('柴 +'+k.twig)}
  const msg=k.label+'　·　'+loot.join('，');
  t.note(msg);g.page.found++;g.hudTime=0;
  this.parts=null;g.rebuild();
  UI.toast(msg);Sounds.effect('click');UI.save(false)
 }
}
window.Relics=Relics
})();



;// Bodily reactions are local to the expedition. Nothing here advances
// survival time, changes a vital, rotates the view or writes to a save.
(() => {
 'use strict';
 const {sin,cos,max,min,exp,PI}=Math;
 const unit=x=>min(1,max(0,x));
 function ramp(x,a,b){const t=unit((x-a)/(b-a));return t*t*(3-2*t)}
 function free(g){
  return !g.task&&!g.rod&&!g.hunt&&!g.plan&&!g.grab&&!g.p.climb&&g.p.aboard===null&&
   !g.swim&&!g.under&&!g.jumping&&!(g.yvel>0)&&!g.shelter?.duck&&g.tool==='hand'
 }
 function step(g,dt){
  const t=g.trial,p=g.p,s=g.strain??={clock:0,effort:0,rest:0,elapsed:2,slips:0,gesture:0,thirst:0};
  const time=s.clock+=dt;
  const approach=(key,to,rise=.8,fade=1.35)=>{
   const from=s[key]||0, v=to+(from-to)*exp(-dt/(to>from?rise:fade));
   s[key]=v<.001&&to===0?0:v
  };
  approach('cold',ramp(t.warm,44,4));
  approach('hungry',ramp(t.food,32,1));
  approach('dry',ramp(t.drink,30,1));
  approach('weak',ramp(t.energy,24,2),.52,.8);
  approach('hurt',ramp(t.hp,55,8));
  approach('air',g.under?ramp(t.oxygen,45,2):0,.33,.62);
  approach('lonely',ramp(t.mind,24,1));
  const {cold,hungry,dry,weak,hurt,air,lonely}=s;
  const faint=max(.75*hungry,.87*dry,.68*weak,hurt,air,.48*lonely);
  s.intensity=min(1,max(cold,faint)+.07*(weak+cold+hungry+dry));
  s.breath=(s.breath||0)+dt*(1.89+2.45*weak+1.08*air);
  s.pant=sin(s.breath)+.21*sin(2*s.breath);
  s.shiver=cold*(.63+.32*sin(3.42*time))*(.65*sin(45*time)+.35*sin(61*time+.4));
  const land=!g.swim&&!g.under&&p.aboard===null&&!p.climb;
  const available=s.available=free(g);

  // Pushing on at near-zero stamina can buckle a knee. The player keeps
  // control of the heading, and no impulse can shove them down a slope.
  const walk=available&&!p.crouching&&!g.crouch&&!p.lift;
  const push=walk&&g.moving&&t.energy<=7;
  const haste=g.keys?.ShiftLeft||g.keys?.ShiftRight;
  s.rest=max(0,s.rest-dt);
  s.effort=push&&!s.rest?s.effort+dt*((haste?1:.43)+.26*max(cold,dry,hungry)):0;
  if(s.effort>2.15){
   s.elapsed=0;s.effort=0;s.rest=48;s.slips++;
   const ground=g.cove&&g.e?window.Ground?.surface(g,p.x,p.z):null;
   t.recordFall?.(ground);
   window.UI?.toast?.(ground==='stone'?'膝盖擦破了，先缓口气':'腿一软，先停下来缓口气')
  }
  const elapsed=s.elapsed=walk?min(2,s.elapsed+dt):2;
  s.fall=ramp(elapsed,0,.42)*(1-ramp(elapsed,.83,1.82));
  const slow=min(.45,.28*cold+.09*hungry+.14*dry+.12*weak+.115*hurt);
  s.speed=land?(1-slow)*(1-ramp(elapsed,0,.36)*(1-ramp(elapsed,1.08,1.74))):1;
  s.stoop=available?max(.17*cold,.245*weak,.187*hungry,.13*dry,.2*hurt):0;
  s.dip=available&&!g.steady?(.32*s.fall+.16*s.stoop+.006*weak*s.pant+.003*s.shiver):0;

  // Cup both hands for a warm breath, then return them to the player's sides.
  // Only an empty grip can play this gesture, even if a tool is drawn mid-frame.
  s.gesture=available&&cold>.14?(s.gesture+dt)%10.7:0;
  s.cup=ramp(s.gesture,.08,.84)*(1-ramp(s.gesture,2.52,3.27))*ramp(cold,.14,.66)*(1-s.fall);
  // A dry mouth prompts a brief wipe with the back of the right glove.
  // Give the shivering gesture priority and keep the reticle clear.
  s.thirst=available&&dry>.38&&!s.gesture?(s.thirst+dt)%23.6:0;
  s.wipe=ramp(s.thirst,.1,.78)*(1-ramp(s.thirst,1.47,2.15))*ramp(dry,.38,.78)*(1-s.fall);
  s.sweep=ramp(s.thirst,.77,1.6);
  if(typeof document!=='undefined')show(g,s,faint)
 }

 // The gloves and parka use the same materials and eye basis as the rod.
 function hands(g,m,opts){
  const s=g.strain;
  if(!s||g.third||!free(g)||max(s.cup,s.fall,s.wipe)<.015)return;
  const {eye,side:X,up:Y,front:Z}=g.cam;
  const vec=(x,y,z)=>X.map((v,i)=>v*x+Y[i]*y+Z[i]*z);
  const at=(...p)=>vec(...p).map((v,i)=>v+eye[i]);
  const coat=Fishing.coat(opts),brace=s.fall>.01,amount=brace?s.fall:s.cup;
  const shake=s.shiver*(g.steady?.0026:.006);
  m.pose();
  if(!brace&&s.wipe>.015){
   const point=at(-.074+.174*s.sweep,-.12-.266*(1-s.wipe),.326);
   Fishing.hand(m,1,point,vec(.31,.95,.02),vec(1,-.32,.12),.012,at(.35,-.35,.116),coat);
   m.pose();return
  }
  for(const side of [-1,1]){
   const x=side*(brace?.27:.047+.006*cos(s.gesture*5))+.006*sin(s.breath);
   const y=(brace?-.178:-.138)-.342*(1-amount)+side*(shake+.01)+.007*s.pant;
   const point=at(x,y,brace?.53:.396+.016*side*sin(s.gesture*7)+.013*cos(s.gesture*4));
   const axis=brace?vec(-side,0,0):vec(.08*side,.8,-.595);
   const out=brace?vec(.04*side,-.19,-1):vec(.32*side,-.64,-.76);
   Fishing.hand(m,side,point,axis,out,0,at(.334*side,-.442,.086),coat)
  }
  m.pose()
 }

 // Static texture, shared by every run. Local crystal veins branch from
 // the perimeter, without any sampling or copies of the 3D framebuffer.
 function ice(canvas){
  const w=canvas.width=1152,h=canvas.height=648,c=canvas.getContext('2d');
  if(!c)return;
  let seed=45931;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function vein(x,y,a,length,depth){
   const dx=length*cos(a),dy=length*sin(a),thickness=max(.36,length*.017);
   c.globalAlpha=.14+.43*rnd();
   c.beginPath();
   c.moveTo(x-thickness*sin(a),y+thickness*cos(a));
   c.lineTo(x+dx,y+dy);
   c.lineTo(x+thickness*sin(a),y-thickness*cos(a));c.fill();
   if(!depth||length<5)return;
   for(let j=1;j<=6;j++){
    const u=(j+.6*rnd())/7;
    for(const side of [-1,1]){
     if(rnd()<.22)continue;
     vein(x+u*dx,y+u*dy,a+side*(.68+.33*rnd()),length*(.08+.32*rnd())*(1-u*.61),depth-1)
    }
   }
  }
  c.fillStyle='#dcf7ff';
  for(let j=0;j<260;j++){
   const edge=j%4,along=rnd(),a=edge*PI/2+(rnd()-.5)*1.8;
   const x=edge===0?0:edge===2?w:w*along,y=edge===1?0:edge===3?h:h*along;
   vein(x,y,a,(19+75*rnd()**2)*(.62+.85*Math.abs(along-.5)),2)
  }
 }
 let fx;
 function mount(){
  const host=document.getElementById('hud');
  if(!host)return;
  const layer=document.createElement('div'),style=document.createElement('style');
  layer.id='strain';layer.setAttribute('aria-hidden','true');
  style.textContent=`
   #strain,#strain>*{position:absolute;inset:0;pointer-events:none}
   #strain{overflow:hidden;contain:strict}
   #strain .chill{background:radial-gradient(ellipse 61% 66%,transparent 19%,#548ea537 57%,#91c9de92 95%,#d5efffba)}
   #strain .ache{background:radial-gradient(ellipse 67% 60%,transparent 32%,#87673938 68%,#36210ae0)}
   #strain .parched{background:radial-gradient(ellipse 73% 60%,transparent 28%,#ffcd812f 64%,#c27230ab)}
   #strain .bruise{background:radial-gradient(ellipse 68% 70%,transparent 35%,#5c060566 74%,#4c0905f2)}
   #strain .dim{background:radial-gradient(ellipse 59% 57%,transparent 29%,#0b161b63 61%,#040a10ec 99%,#03080a)}
   #strain .lids{background:linear-gradient(#050809f5,#080b0e80 14%,transparent 35% 64%,#0c10179a 87%,#06090aff)}
   #strain .vapour{inset:auto auto -10% 37%;width:22%;height:25%;background:
     radial-gradient(ellipse 32% 39% at 39% 44%,#f0f7ffd9,transparent),
     radial-gradient(ellipse 37% 41% at 60% 37%,#f7feffdb,transparent),
     radial-gradient(ellipse 26% 45% at 53% 62%,#f1fdff,transparent)}
   body.steady #strain .vapour{display:none}`;
  document.head.append(style);
  fx={layer};
  for(const name of ['ache','parched','chill','ice','bruise','dim','lids','vapour']){
   const el=document.createElement(name==='ice'?'canvas':'div');
   el.className=name;layer.append(el);fx[name]=el
  }
  host.prepend(layer)
 }
 function show(g,s,faint){
  if(!s.intensity){
   if(fx&&!fx.layer.hidden)fx.layer.hidden=true;
   return
  }
  if(!fx)mount();
  if(!fx)return;
  const {cold,hungry,dry,hurt,air,weak,fall}=s;
  if(fx.layer.hidden)fx.layer.hidden=false;
  if(cold>.025&&!fx.etched){ice(fx.ice);fx.etched=true}
  const alpha=(key,v)=>{
   const node=fx[key],level=Math.round(unit(v)*120);
   if(node.level!==level){node.style.opacity=String(level/120);node.level=level}
  };
  const wave=g.steady?0:.5+.5*sin(s.clock*1.74);
  alpha('chill',cold*.91);
  alpha('ice',fx.etched?cold:0);
  alpha('ache',hungry*.82);
  alpha('parched',dry*.88);
  alpha('bruise',g.lowBlood?0:hurt*.84);
  alpha('dim',max(faint*(.69+wave*.15),.18*cold,.92*air,.78*fall));
  alpha('lids',max(air*.83,fall*.62,max(hungry,weak,dry,hurt)*(.26+.26*wave)));
  const puff=g.steady||g.third||g.under?0:cold*ramp(s.pant,-.35,.95);
  alpha('vapour',puff*.26);
  if(puff)fx.vapour.style.transform='translate('+(-11*cos(s.breath))+'%,'+(-18*(1-cos(s.breath)))+'%)'
 }
 window.Strain={step,hands}
})();



;// The three stages share one footprint and one persistent structure.
// Keep resource indices stable across saved excavations and tree felling.
(()=>{
'use strict';
const {sin,cos,PI,abs,hypot}=Math;
const gather=id=>id==='bough'||id==='stone'||id==='clay';
function populate(c){
 const ground=c.wide?Basin.height:Land.height;
 const r=Land.seedRandom((c.seed|0)^0x75cb);
 const landings=c.wide?Basin.starts:[{x:0,z:5,a:0}];
 const put=(id,x,z)=>{
  const y=ground(x,z);
  if(y<-.045||!(c.wide?Basin.within(x,z):abs(x)<92&&abs(z)<92))return false;
  c.nodes.push({id,x,y,z,index:c.nodes.length,a:r()*PI*2});return true
 };
 // Work inland from the shallows. Every landing has material for a first cabin.
 for(const site of landings)for(const side of [-1,1]){
  const dir=site.a?-1:1;
  for(const [id,dx,dz] of [['bough',side<0?4.6:3.9,side<0?3.6:1.7],['bough',5.7,4.5],['stone',4,-1.3],['clay',5.45,-3.9]]){
   for(let i=0;i<=14;i++)if(put(id,site.x+side*dx,site.z+dir*(dz+i*.35)))break
  }
 }
 const away=(x,z)=>landings.every(s=>abs(x-s.x)>6||abs(z-s.z)>6);
 for(let i=0;i<c.grove.length;i+=8){
  const {x,z}=c.grove[i];
  if(away(x,z))put('bough',x+.93,z+.42)
 }
 for(let i=0;i<c.rocks.length;i+=8){
  const {x,z,scale}=c.rocks[i];
  if(away(x,z))put('stone',x-.43-scale,z+.18)
 }
 const w=c.wide?796:176,h=c.wide?696:176;
 for(let i=0;i<(c.wide?19500:1350);i++){
  const x=(r()-.5)*w,z=(r()-.5)*h;
  if(ground(x,z)<.44&&away(x,z))put('clay',x,z)
 }
}
function scatter(m,n,index,close){
 const {x,y,z,a,id}=n,r=Land.seedRandom(index*2137+85),prior=m.band;
 m.band=26;
 if(id==='bough'){
  for(let i=0;i<(close?4:2);i++){
   const b=a+i*.42,dx=cos(b),dz=sin(b),l=.29+r()*.15,h=y+.045+i*.026;
   m.stem(x-l*dx,h-.03,z-l*dz,x+l*dx,h+.031,z+l*dz,.015,.003,[.43,.31,.17],5,2);
   for(let j=-3;j<6;j++)for(let s of [-1,1]){
    const t=l*j/6,w=(.19-.021*j)*s,k=t+.115,c=[.19+r()*.14,.31+r()*.12,.105],v=m.n;
    m.pt(x+t*dx,h+t*.1,z+t*dz,c);
    m.pt(x+k*dx-w*dz,h+r()*.08,z+k*dz+w*dx,c);
    m.pt(x+(t+.11)*dx,h+t*.1,z+(t+.11)*dz,c);
    m.tri(v,v+1,v+2)
   }
  }
 }else{
  const clay=id==='clay';
  for(let i=0;i<(close?12:5);i++){
   const b=a+i*2.4,l=i?.13+i*.014:0,u=.47+r()*.23,s=i?(.14+r()*.037)/(1+i*.16):clay?.29:.19;
   m.sphere(x+l*cos(b),y+.021+(clay?.004:.022),z+l*sin(b),s,s*(clay?.26:.64),s*.76,
    clay&&i<8?[u*.96,u*.55,u*.32]:[u*.92,u*.94,u],close?7:5,close?4:3,3)
  }
 }
 m.band=prior
}
function near(g){
 const s=g.closest('shelter',4.5);
 if(!s||abs(g.floorY-s.y)>2.2)return {};
 const tier=s.tier||2,id=tier===1?'fortify':tier===2?'lodge':null;
 if(!id)return {s,tier};
 const err=g.task||g.hunt||g.rod||g.swim||g.jumping||g.p.aboard!==null||g.p.climb?'先回到地面，空出双手':
  g.shelter?.tent||Land.d(g.p,s)<1.85?'走到棚外，离棚心两步再开工':
  g.trial.can(id,{...g.context(),upgradeFrom:tier}).msg;
 return {s,tier,id,err}
}
const active=q=>q?.id==='shelter'||q?.id==='fortify'||q?.id==='lodge';
function stage(q){
 const u=q.t/q.duration;
 if(q.id==='shelter')return u<.45?'撑起三脚架':u<.6?'绑紧脊杆':u<.93?q.o.tarp?'展开防雨布':'交叠铺上枝叶':'扎紧棚脚';
 if(q.id==='fortify')return u<.3?'打入侧柱':u<.64?'编织挡风墙':'加厚枝叶顶';
 return u<.25?'起檐 · 砌石基':u<.77?'逐层架木':'用湿泥封缝'
}
const furnishing=id=>['deck','canopy','fire','bed','store','wall'].includes(id);
// Capture whole parts from the same draw routine as the finished camp.
// Only the current part is in flight. A completed stone/log never deforms.
function assemble(m,q,draw){
 const {o,id}=q;
 if(!q.parts){
  const parts=[];
  draw({pose(){},pole:(...a)=>parts.push(['pole',a]),oval:(...a)=>parts.push(['oval',a])},id,o);
  q.parts=parts
 }
 const end=q.parts.length*Math.min(1,q.t/q.duration*1.035);
 m.pose(o.x,o.y,o.z,o.a);
 for(let i=0;i<end;i++){
  const [type,args]=q.parts[i],v=Math.max(0,1-end+i);
  m.y=o.y+v*v*(id==='bed'?.12:.24);
  if(type==='pole'){
   const [a,b,r,R,c,n]=args;m.pole(a,b,r,R,c,n,24)
  }else{
   const [a,b,c,n,r]=args;m.oval(a,b,c,n,r,0)
  }
 }
 m.pose()
}
function workSound(q){
 if(q.t<(q.contact??.48))return;
 q.contact=(q.contact??.48)+1.08;
 const u=q.t/q.duration;
 Sounds.effect(q.id==='lodge'?(u<.25?'stone':u>.77?'clay':'timberSet'):u<.6?'timberSet':q.id==='shelter'&&q.o.tarp?'tarpFold':'bough')
}
// An offset, stationary view leaves the wrists and the roof visible together.
// Keep the existing chase view where a second building would block the shot.
function camera(g){
 const q=g.task;
 if(!active(q)||!g.third)return;
 const p=g.p,o=q.o,a=p.a,h=g.floorY;
 const from=[p.x,h+1.3,p.z],span=hypot(p.x-o.x,p.z-o.z);
 const target=[(p.x+o.x)*.5,(h+o.y)*.5+1,(p.z+o.z)*.5];
 for(const sign of [1,-1]){
  const side=sign*(3.76+Math.max(0,span-2.6)*.57);
  const eye=[p.x+cos(a)*side-.84*sin(a),h+2.03,p.z+sin(a)*side+.84*cos(a)];
  eye[1]=Math.max(eye[1],g.e.height(eye[0],eye[2])+.64);
  if(Shelter.camera(g,from,eye)<.99||(g.relics?.camera(from,eye)??1)<.99)continue;
  const [x,y,z]=target.map((v,i)=>v-eye[i]),d=hypot(x,y,z),l=hypot(x,z);
  g.cam={eye,front:[x/d,y/d,z/d],side:[-z/l,0,x/l],up:[-x*y/(l*d),l/d,-z*y/(l*d)],fov:1.88,clearDepth:3.24};
  return
 }
}
// Work in the character's local frame. Wrist targets and the held object move
// together. Pitch only changes the foreground pose, never the shelter itself.
function worker(g,m,opts,floor){
 const q=g.task,u=q.t/q.duration,phase=2*PI*(q.t-.48)/1.08;
 const dip=.5+.5*cos(phase),reach=sin(phase),p=g.p;
 const packing=q.id==='lodge'&&(u>.77||u<.25),unroll=q.id==='shelter'&&q.o.tarp&&u>.6&&u<.94;
 const leaves=q.id!=='lodge'&&!unroll&&u>.63&&u<.94;
 const high=g.third?1.06:(g.cam.eye[1]-floor-.265+.5*sin(p.pitch));
 const h=high-dip*(g.third?.29:.102),z=(g.third?-.425:-.514)-.075*dip;
 const axis=[1,.105*reach,.115*sin(phase*.5)];
 const at=x=>[x+.031*reach,h+x*axis[1],z+x*axis[2]];
 const action={lean:.155+.26*dip,hip:[0,.914-.19*dip,.083],arm:s=>({
  at:at(s*(packing?.121:.217)),axis:axis.map(v=>-v*s),out:[s*.27,.78,.62],radius:packing?.045:.028,
  elbow:g.third?undefined:[s*.34,h-.18,z+.324]
 })};
 Models.player(m.pose(p.x,floor,p.z,p.a),{...opts,action,moving:0,armsOnly:!g.third});
 m.pose(p.x,floor,p.z,p.a);
 if(packing){
  m.oval(at(0),[.143,.087,.106],u>.77?[.45,.25,.134]:[.56,.54,.49],10,7,0)
 }else if(unroll){
  const col=[.56,.26,.126],l=.095+.185*(1-dip);
  m.pole(at(-.398),at(.398),.042,.04,col,14,22);
  for(let i=0;i<12;i++){
   const v=j=>at((j-6)*.066),hem=j=>{let [x,y,z]=v(j);return [x,y-l-.018*cos(j*1.9+phase),z-.06-.013*sin(j)]};
   m.quad(v(i),v(i+1),hem(i+1),hem(i),col,22);
   m.pole(hem(i),hem(i+1),.004,.004,[.27,.14,.08],5)
  }
 }else{
  m.pole(at(-.47),at(.49),.038,.027,[.69,.52,.34],11,24);
  if(leaves){
   for(let i=-5;i<=5;i++){
    const x=i*.072,v=at(x),shade=[.21,.325+.052*cos(i),.124];
    m.tri(v,[v[0]-.078,v[1]+.045,v[2]-.13],[v[0]+.06,v[1]+.06,v[2]-.24],shade)
   }
  }else for(let i=-5;i<=5;i++)m.pole(at(i*.009),at(i*.009+.007),.04,.04,[.64,.49,.29],10)
 }
 m.pose()
}
const title=o=>o.tier===1?'三脚棚':o.tier===3?'泥石木屋':'枝木棚';
window.Woodcraft={active,title,camera,assemble,furnishing,populate,gather,scatter,near,stage,worker,workSound}
})();



;// Cold-lake field journal. Only the local view and actual tripod photos
// are sampled. Rivals contribute public status changes, never faux footage.
(()=>{
 'use strict'
 const sessions=new WeakMap(),dbName='oneMore.frost.winter.'+'highlights'
 const maxPictures=9*1024*1024, maxEvents=48, keep=6
 const stamp=t=>({day:t.day,hour:t.hour})
 const pair=n=>String(n).padStart(2,'0')
 const clock=t=>pair(Math.floor(t.hour))+':'+pair(Math.floor(60*t.hour)%60)
 const key=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('')
 const good=id=>typeof id==='string'&&/^[a-z0-9]{3,30}$/.test(id)
 const job=id=>Trial.jobs.find(j=>j.id===id)?.name||'选手'
 const safe=(fn,fallback)=>{try{return fn()}catch{return fallback}}
 const room=g=>g.config.basin&&window.Basin?Basin.region(g.p.x,g.p.z).name:'寒霜湖'
 let dbPromise,last,opened
 // Keep pictures outside localStorage. Even a failed write must not affect
 // gameplay, rewards, or the survival slot. Bound by 6 finals + 1 active.
 function database(){
  return dbPromise??=new Promise((resolve,reject)=>{
   const r=indexedDB.open(dbName,1)
   r.onupgradeneeded=()=>r.result.createObjectStore('reels',{keyPath:'id'}).createIndex('time','updated')
   r.onerror=r.onblocked=()=>reject()
   r.onsuccess=()=>resolve(r.result)
  })
 }
 async function retrieve(id){
  const db=await database()
  return new Promise((resolve,reject)=>{
   const r=db.transaction('reels').objectStore('reels').get(id)
   r.onsuccess=()=>resolve(r.result)
   r.onerror=()=>reject(r.error)
  })
 }
 async function write(s){
  clearTimeout(s.pending);s.pending=0
  if(s.offline||s.loading||!s.dirty)return
  s.dirty=false
  try{
   const db=await database()
   const tx=db.transaction('reels','readwrite'),store=tx.objectStore('reels')
   tx.onabort=()=>s.offline=true
   store.put({...s.book,updated:Date.now(),photos:s.photos})
   if(!s.pruned||s.book.end){
    s.pruned=true
    // Cursor over keys only, so old footage never comes back into memory.
    const index=store.index('time').openKeyCursor(null,'prev')
    let n=0
    index.onsuccess=()=>{
     const cursor=index.result
     if(!cursor)return
     if(++n>keep+(s.book.end?0:1))store.delete(cursor.primaryKey)
     cursor.continue()
    }
   }
  }catch{s.offline=true}
 }
 function changed(s){
  s.dirty=true
  if(!s.pending&&!s.offline&&!s.loading)s.pending=setTimeout(()=>write(s),s.book.end?350:1300)
 }
 function clean(s){
  const clips=s.photos
  const size=x=>typeof x==='string'?x.length:x.size||0
  let bytes=0
  for(const frames of Object.values(clips))for(const item of frames)bytes+=size(item)
  if(bytes<=maxPictures)return
  for(const e of [...s.book.events].sort((a,b)=>a.weight-b.weight)){
   const a=clips[e.id]
   if(!a)continue
   if(a.length>1){
    const best=a[Math.floor(a.length*.58)]
    for(const item of a)if(item!==best)bytes-=size(item)
    clips[e.id]=[best]
   }
   if(bytes<=maxPictures)return
  }
  for(const e of [...s.book.events].sort((a,b)=>a.weight-b.weight)){
   if(!clips[e.id])continue
   bytes-=size(clips[e.id][0]);delete clips[e.id]
   if(bytes<=maxPictures)return
  }
 }
 function insert(s,g,kind,title,detail='',weight=4,group='mine',at=g.trial){
  const list=s.book.events,t=g.trial
  if(list.length>=maxEvents){
   let weakest=list.reduce((l,e)=>l.weight<=e.weight?l:e)
   if(weakest.weight>weight)return null
   list.splice(list.indexOf(weakest),1);delete s.photos[weakest.id]
  }
  const e={...stamp(at),id:++s.book.seq,kind,title,detail,group,weight,place:room(g),
   temp:t.weather.temp,weather:t.weather.name}
  list.push(e);changed(s);return e
 }
 function has(s,kind){return s.book.events.some(e=>e.kind===kind)}
 function attach(g,save){
  const t=g.trial,r=save?.reel,continued=good(r?.id)&&Array.isArray(r.events)
  const book=continued?{...r,events:r.events.map(e=>({...e}))}:
   {id:key(),seq:0,name:t.name,job:job(t.job),live:!!t.live,count:t.players,events:[],start:stamp(t)}
  const m=g.config.live
  if(t.live&&m&&/^[a-f0-9]{32}$/.test(m.id))book.match={id:m.id,seed:t.seed,slot:m.me}
  const s={book,photos:{},loading:continued,saved:!!save,lastPhoto:g.snapshots.at(-1),lastCamp:g.memory.at(-1),
   first:true,sampler:null,lastOut:g.p.aboard,seenCount:g.catches,holes:new WeakSet(g.iceHoles||[]),
   theft:g.voice.history.stolen,loot:g.trial.bag.venison,falls:t.trip?.falls||0,wasFire:g.page.fire}
  sessions.set(g,s)
  if(continued){
   retrieve(book.id).then(old=>{
    if(!old?.photos)return
    for(const e of book.events)if(!s.photos[e.id]&&old.photos[e.id]?.length)s.photos[e.id]=old.photos[e.id]
    clean(s)
   }).catch(()=>s.offline=true).finally(()=>{s.loading=false;if(s.dirty)write(s)})
  }
 }
 function snapshot(s,g){
  // A true tripod picture is copied from the game's off-axis render. Record
  // first frame, changes of station/structure/weather, and a short timelapse.
  const photo=g.snapshots.at(-1),camp=g.memory.at(-1)
  if(photo&&photo!==s.lastPhoto){
   s.lastPhoto=photo
   const e=insert(s,g,'manual','我按下了快门','手动留影',8,'mine',photo)
   if(e&&photo.src){s.photos[e.id]=[photo.src];clean(s)}
  }
  if(camp&&camp!==s.lastCamp){
   s.lastCamp=camp
   const o=g.closest('camera',310)
   if(!o)return
   const station=[o.x,o.z,o.a].map(x=>x.toFixed(2)).join(':')
   const old=s.book.events.filter(v=>v.group==='camp')
   const past=old.at(-1),season=g.trial.season||{}
   const state=[g.structures.length,s.book.tier||0,Math.floor(4*(season.snow||0)),Math.floor(3*(season.ice||0))].join('/')
   const moved=!past||past.station!==station
   if(!moved&&past.day===camp.day&&past.state===state)return
   if(old.length>=8){
    const drop=old[1];s.book.events.splice(s.book.events.indexOf(drop),1);delete s.photos[drop.id]
   }
   const number=(past?.number||0)+(moved?1:0)
   const e=insert(s,g,'tripod','营地机位 '+pair(number),moved?'架好相机':'定点留影',moved?7:4,'camp',camp)
   if(e){
    Object.assign(e,{station,number,state,place:window.Basin&&g.config.basin?Basin.region(o.x,o.z).name:'寒霜湖'})
    s.photos[e.id]=[camp.src];clean(s)
   }
  }
 }
 function save(g){
  const s=sessions.get(g)
  if(!s)return
  snapshot(s,g)
  if(!s.loading&&s.dirty&&!s.sampler)write(s)
  return {...s.book,events:s.book.events.map(e=>({...e}))}
 }
 // No continuous readback. Only selected actions get motion samples. Rates
 // are bounded even if the player pauses, dives or changes time scale.
 function grab(s,g,a,motion=false){
  if(s.encoding||s.blocked)return
  try{
   const el=g.r.el
   if(!el.width||!el.height)return
   const c=s.canvas??=document.createElement('canvas')
   const scale=Math.min((motion?704:1024)/el.width,(motion?460:640)/el.height,1)
   const w=Math.max(1,Math.round(el.width*scale)),h=Math.max(1,Math.round(el.height*scale))
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
   const ctx=c.getContext('2d',{alpha:false})
   ctx.drawImage(el,0,0,w,h)
   s.encoding=true
   c.toBlob(blob=>{
    s.encoding=false
    if(!blob)return
    a.push(blob)
    if(a.length>30)a.shift()
    clean(s);changed(s)
   },'image/jpeg',motion?.77:.86)
  }catch{s.encoding=false;s.blocked=true}
 }
 function capture(s,g,kind,title,detail='',weight=4,duration=0){
  if(has(s,kind))return
  const e=insert(s,g,kind,title,detail,weight)
  if(!e)return
  const a=s.photos[e.id]=[]
  if(!s.sampler||weight>=s.sampler.weight){
   s.sampler={a,next:g.seconds,until:g.seconds+duration,weight}
  }
 }
 function sample(s,g){
  const u=s.sampler
  if(!u||s.encoding||g.seconds<u.next)return
  if(g.seconds>u.until+.25&&u.a.length){s.sampler=null;return}
  grab(s,g,u.a,u.until>g.seconds)
  u.next=g.seconds+.116
  if(g.seconds>=u.until)s.sampler=null
 }
 function places(s,g){
  const t=g.trial
  for(let i=0;i<t.rivals.length;i++){
   const r=t.rivals[i]
   if(r.alive){
    // AI camp and food are simulation state. Never show these in a live match.
    if(!t.live&&r.camp===3&&r.day>1&&r.day===4&&!s.book.campLeader){
     s.book.campLeader=true
     const e=insert(s,g,'campLeader',r.name+' 完成营地加固','营地升至三级',6,'rival',{day:r.day,hour:7})
     if(e)Object.assign(e,{name:r.name,job:job(r.jobId),portrait:r.profile})
    }
    continue
   }
   if(has(s,'out'+i))continue
   const won=r.rank===1
   // For an online rival the timestamp is when the scoreboard updated.
   // Don't infer eliminations or private activities from an opponent's name.
   const at=t.live?t:{day:r.day,hour:7}
   const e=insert(s,g,'out'+i,r.name+(won?' 夺冠':' 离场'),r.reason||(won?'冠军':'已退赛'),12,'rival',at)
   if(e)Object.assign(e,{slot:r.slot,name:r.name,job:job(r.jobId),rank:r.rank||null,won,portrait:t.live?null:r.profile})
  }
 }
 function winter(s,g){
  const q=g.task,hole=g.iceHoles?.at(-1)
  const opened=hole&&!s.holes.has(hole)
  if(opened)s.holes.add(hole)
  // Only sample the short, actual lead-in to a break or a completed cut.
  // A player who steps back to safety or cancels digging earns no fake event.
  const stress=g.stress>0&&!has(s,'breakice'),cut=q?.id==='chip'&&!has(s,'chip')
  if(stress||cut){
   const u=stress?(s.stress??={a:[],next:0}):(s.chip??={a:[],next:0})
   if(g.seconds>=u.next){
    grab(s,g,u.a,true)
    u.next=g.seconds+(stress?.158:q.duration/21)
   }
  }
  if(opened){
   const broken=hole.broken,kind=broken?'breakice':'chip'
   if(!has(s,kind)){
    const title=broken?'脚下的薄冰裂了':'第一次凿开冰面'
    const detail=broken?'落入冰水，温暖 '+Math.ceil(g.trial.warm)+'%':g.rod?.ice?'放下鱼线':'取水口'
    const weight=broken?11:9,e=insert(s,g,kind,title,detail,weight)
    if(e){
     const a=s.photos[e.id]=(broken?s.stress:s.chip)?.a||[]
     s.sampler={a,next:g.seconds,until:g.seconds+(broken?2.05:.75),weight}
     clean(s)
    }
   }
  }
  if(!stress)s.stress=null
  if(!cut)s.chip=null
 }
 function frame(g){
  const s=sessions.get(g),t=g.trial
  if(!s||s.book.end)return
  if(s.first){
   s.first=false
   if(!s.book.events.length){
    capture(s,g,'start',(s.saved?'重返':'登岸 · ')+room(g),t.live?'真人竞赛':t.players>1?t.players+' 人挑战':'独自求生',11)
    sample(s,g)
   }
  }
  snapshot(s,g)
  const h=g.voice.history,season=t.season,rod=g.rod,q=g.task
  winter(s,g)
  if(rod?.ice&&rod.phase==='cast'&&!has(s,'chip'))capture(s,g,'icecast','第一次冰钓','从冰孔放线',8,1.6)
  // Start before the fish enters the pack. Only commit the sequence when
  // the game has awarded a catch, and never turn a cancelled cast into one.
  if(rod?.phase==='reel'||rod?.phase==='show'){
   if(!s.fish)s.fish={a:[],next:g.seconds,dry:rod.dry||h.dry,ice:!!rod.ice}
   if(g.seconds>=s.fish.next&&(rod.phase==='show'||rod.elapsed>.95)&&s.fish.a.length<28){
    grab(s,g,s.fish.a,true);s.fish.next=g.seconds+.137
   }
  }else if(s.fish||s.seenCount!==g.catches){
   if(g.catches>s.seenCount){
    const ice=s.fish?.ice&&!has(s,'icefish'),dry=s.fish?.dry||0
    const kind=ice?'icefish':dry>=2?'dryfish':g.catches===1?'firstfish':'fish'+g.catches
    if(!has(s,kind)&&(ice||dry>=2||g.catches===1||g.catches%10===0)){
     const msg=t.log.at(-1)?.msg||''
     const title=ice?'冰钓，第一尾鱼！':dry>=2?'空军 '+dry+' 天，终于上鱼了':g.catches===1?'第一尾鱼':'第 '+g.catches+' 尾鱼'
     const detail=ice?(dry>=2?'空军 '+dry+' 天，':'')+msg.replace(/^在岸边/,'从冰孔里'):msg
     const e=insert(s,g,kind,title,detail.includes('钓到一尾')?detail:'鱼已收入背包',ice?11:dry>=2?10:g.catches===1?8:3)
     if(e){s.photos[e.id]=s.fish?.a||[];clean(s)}
    }
   }
   s.seenCount=g.catches;s.fish=null
  }
  if(q&&['shelter','fortify','lodge'].includes(q.id)&&!has(s,q.id)){
   if(s.work?.task!==q)s.work={task:q,a:[],next:g.seconds}
   if(g.seconds>=s.work.next){
    grab(s,g,s.work.a,true);s.work.next=g.seconds+q.duration/21
   }
  }
  if(s.work&&s.work.task!==q){
   const {task,a}=s.work,o=task.upgrade||task.o
   if(g.structures.includes(o)&&o.tier===task.o.tier){
    s.book.tier=o.tier
    const e=insert(s,g,task.id,['','三脚棚搭好了','编起挡风墙','木屋封顶'][o.tier],'营地施工 · 延时',8)
    if(e){s.photos[e.id]=a;grab(s,g,a)}
   }
   s.work=null
  }
  if(!g.under&&!s.fish&&!s.work){
   if(q?.id==='cook'&&q.t>1)capture(s,g,'cook','第一顿烤鱼','火塘边',5,2.65)
   if(g.treeFall&&g.treeFall.age<.38)capture(s,g,'tree','林中伐木','',5,1.82)
   if(g.hunt?.hit)capture(s,g,'shot',g.hunt.deer?'命中白尾鹿':'猎获雪鞋兔',g.hunt.deer?.zone||'',7,1.37)
   if(t.bag.venison>s.loot)capture(s,g,'venison','收获鹿肉','',6)
   if(g.p.aboard!==null&&s.lastOut===null)capture(s,g,'paddle','第一次登船','',5,1.42)
   if(g.page.fire&&!s.wasFire)capture(s,g,'fire','点起第一堆火','',5,1.44)
   if(!s.sampler&&!s.encoding&&season){
    if(season.ice>.62&&!has(s,'ice'))capture(s,g,'ice','湖面封冻',season.snow>.43?'湖岸积雪':'',7,1.45)
    else if(season.flakes>.17&&!has(s,'flakes'))capture(s,g,'flakes','雪落下来了','',7,1.96)
    else if(season.snow>.43&&!has(s,'ice'))capture(s,g,'snow','湖岸积雪','',6)
   }
   if(t.warm<19)capture(s,g,'cold','快冻僵了','温暖 '+Math.ceil(t.warm)+'%',6,1.65)
   if(t.food<12)capture(s,g,'food','肚子开始抗议','饱腹 '+Math.ceil(t.food)+'%',5)
   if(t.trip?.falls>s.falls)capture(s,g,'fall','腿一软，倒了下去','体力 '+Math.ceil(t.energy)+'%',8,1.91)
   if(h.stolen>0&&h.stolen!==s.theft)capture(s,g,'stolen','储粮被偷了','',7)
  }
  s.wasFire=g.page.fire;s.lastOut=g.p.aboard;s.loot=t.bag.venison;s.falls=t.trip?.falls||0;s.theft=h.stolen
  places(s,g);sample(s,g)
 }
 function finish(g){
  const s=sessions.get(g),t=g.trial,z=t.end
  if(!s||!z)return
  if(s.book.end)return s.book.id
  snapshot(s,g);places(s,g)
  const title=z.won?'寒霜湖冠军':z.verdict?.title||z.reason
  const e=insert(s,g,'end',title,z.verdict?.detail||z.reason,13,'final')
  s.photos[e.id]=[]
  s.book.end={...stamp(t),name:t.name,won:z.won,reason:z.reason,rank:z.rank,catches:g.catches,remaining:t.rivals.filter(x=>x.alive).length}
  s.book.roster=t.rivals.map(r=>({slot:r.slot,name:r.name,job:job(r.jobId),reason:r.reason,rank:r.rank,alive:!!r.alive}))
  s.work=s.fish=s.sampler=s.stress=s.chip=null
  s.final=e.id;s.filmTime=.55
  last=s;write(s)
  return s.book.id
 }
 function film(g,t,second,third){
  const s=sessions.get(g)
  if(!s?.final||s.encoding||t<s.filmTime)return
  if(Math.abs(t-second)<.22||Math.abs(t-third)<.22||t>third+2.8)return
  const a=s.photos[s.final]
  if(!a||a.length>=28)return
  grab(s,g,a,true);s.filmTime=t+.315
 }
 // The same 16:9 edit is used for the player and optional silent export.
 const brass='#ecc88d',paper='#fff7e7'
 const cutTime=e=>e.kind==='end'?4.6:e.group==='camp'?1.65:e.group==='rival'?3.15:2.9
 const format=sec=>Math.floor(sec/60)+':'+pair(Math.floor(sec)%60)
 function standings(book){
  const z=book.end
  return !z.rank?'独自求生':z.won?'冠军':('第 '+z.rank+' 名')
 }
 function draw(ctx,book,e,images,p,fonts){
  const rival=e.group==='rival',final=e.kind==='end'
  const ending=book.end
  const text=(str,x,y,size,font=fonts.sans,color=paper,width=1150,weight=500)=>{
   ctx.fillStyle=color
   ctx.font=weight+' '+size+'px '+font
   ctx.fillText(str,x,y,width)
  }
  const line=(x,y,w,h=1,color=brass)=>{
   ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
  }
  ctx.save()
  ctx.textAlign='left'
  ctx.fillStyle='#101f24'
  ctx.fillRect(0,0,1280,720)
  const image=images[Math.min(images.length-1,Math.floor(images.length*p))]
  if(image&&!rival){
   const w=image.naturalWidth,h=image.naturalHeight,k=Math.max(1280/w,720/h)
   ctx.drawImage(image,(1280-w*k)/2,(720-h*k)/2,w*k,h*k)
   const shade=ctx.createLinearGradient(0,0,0,720)
   shade.addColorStop(0,'#030d11c0');shade.addColorStop(.27,'#030d1100')
   shade.addColorStop(.51,'#030d1100');shade.addColorStop(1,'#020a0eff')
   ctx.fillStyle=shade;ctx.fillRect(0,0,1280,720)
  }else{
   // A scoreboard, not documentary footage of another player's camp.
   const bg=ctx.createRadialGradient(910,260,0,910,260,1280)
   bg.addColorStop(0,'#2e4341');bg.addColorStop(1,'#071317')
   ctx.fillStyle=bg;ctx.fillRect(0,0,1280,720)
   ctx.save()
   ctx.strokeStyle='#8caa9e27';ctx.lineWidth=1.3
   for(let j=0;j<43;j++){
    ctx.beginPath()
    for(let i=0;i<=240;i++){
     const a=Math.PI*i/120,r=78+j*17+33*Math.sin(a*3.1+j*.115)+16*Math.cos(a*5-j*.13)+7*Math.sin(a*11+j*.3)
     ctx.lineTo(1070+Math.sin(a)*r*1.1,320+Math.cos(a)*r)
    }
    ctx.stroke()
   }
   ctx.restore()
   if(image){
    ctx.drawImage(image,73,222,172,172)
    line(73,394,172,3)
   }
   const x=image?280:73
   text(rival?(book.live?'真人选手':'模拟选手')+'　 /　'+e.job:'生存记录　 /　'+book.job,x,277,26,fonts.sans,brass)
   text(rival?e.name:book.name,x,363,65,fonts.serif,paper,710,800)
   ctx.textAlign='center'
   text('DAY',1045,247,25,fonts.num,brass)
   text(pair(e.day),1045,397,165,fonts.num,paper,300,600)
   ctx.textAlign='left'
   line(74,475,1132,1,'#c8ccc660')
  }
  line(73,68,45,3)
  text('第 '+e.day+' 天　'+clock(e),140,82,31,fonts.sans,paper,485,650)
  ctx.textAlign='right'
  const location=rival?'寒霜湖   /   赛事通报':e.place+'    '+e.weather+'   '+e.temp+'℃'
  text(location,1207,80,26,fonts.sans,paper,520)
  ctx.textAlign='left'
  const tag=rival?(e.rank?'第 '+e.rank+' 名':'赛事动态'):final?book.name+'　/　'+standings(book)+'　/　钓获 '+ending.catches+' 尾':e.group==='camp'?'固定机位   /   '+e.place:book.name+'　 /　'+book.job
  ctx.shadowColor='#020d11d0';ctx.shadowBlur=image?9:0
  text(tag,75,536,24,fonts.sans,brass,1100,650)
  const title=rival?(e.kind==='campLeader'?'营地升至三级':e.won?'寒霜湖冠军':'离开寒霜湖'):e.title
  text(title,72,611,56,fonts.serif,paper,1125,800)
  const detail=final?[ending.reason,e.detail!==ending.reason?e.detail:''].filter(Boolean).join('　·　'):rival&&e.kind==='campLeader'?e.name+' 完成了营地加固':e.detail
  text(detail,76,666,25,fonts.sans,'#e1e5df')
  ctx.shadowBlur=0
  line(0,716,1280*p,4)
  ctx.restore()
 }
 async function decode(src){
  const fromBlob=src instanceof Blob
  if(!fromBlob&&(typeof src!=='string'||!/^data:image\/(jpeg|webp|png);base64,/.test(src)))return
  const url=fromBlob?URL.createObjectURL(src):src
  try{
   const img=new Image()
   img.src=url
   await img.decode()
   return img
  }catch{return null}finally{if(fromBlob)URL.revokeObjectURL(url)}
 }
 // Local exchange format. A small UTF-8 manifest is followed by bounded
 // baseline JPEGs. No credentials, arbitrary URLs, audio or opponent data.
 const manifestLimit=65536
 const enforce=ok=>{if(!ok)throw Error('invalid reel')}
 const exact=(o,keys)=>{
  enforce(o&&typeof o==='object'&&!Array.isArray(o))
  enforce(Object.keys(o).sort().join(' ')===(keys.split(' ').sort().join(' ')))
 }
 const short=(s,n)=>typeof s==='string'&&s.length<=n&&!/[<>\x00-\x1f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s)
 const bounded=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
 const shareable=b=>b.live&&b.match&&/^[a-f0-9]{32}$/.test(b.match.id)&&bounded(b.match.slot,0,b.count-1)
 const jpg=src=>{
  if(src instanceof Blob&&src.type==='image/jpeg')return src
  enforce(typeof src==='string'&&src.startsWith('data:image/jpeg;base64,'))
  return new Blob([Uint8Array.from(atob(src.slice(23)),s=>s.charCodeAt(0))],{type:'image/jpeg'})
 }
 function share(book,photos){
  const parts=[],events=[]
  for(const e of book.events){
   if(e.group==='rival')continue
   const {kind,title,detail,day,hour,place,temp,weather}=e
   const frames=(photos[e.id]||[]).slice(0,30).map(src=>{
    const part=jpg(src)
    if(!bounded(part.size,128,524288))return 0
    parts.push(part)
    return part.size
   }).filter(Boolean)
   events.push({kind,title,detail,day,hour,place,temp,weather,frames})
  }
  const {rank,reason,catches}=book.end
  const data=new TextEncoder().encode(JSON.stringify({...book.match,rank,reason,catches,events}))
  enforce(data.byteLength<=manifestLimit)
  const header=new DataView(new ArrayBuffer(8))
  header.setUint32(0,0x464c5231) // FLR1
  header.setUint32(4,data.byteLength)
  const file=new Blob([header,data,...parts],{type:'application/octet-stream'})
  saveAs(file,'寒霜湖-'+book.match.id.slice(0,6)+'-选手'+pair(book.match.slot+1)+'.frost')
 }
 function saveAs(blob,name){
  const link=document.createElement('a'),url=URL.createObjectURL(blob)
  link.href=url;link.download=name
  link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 function jpegOK(view,start,length){
  // Reject unreasonable dimensions before asking the browser to decode.
  const end=start+length
  if(view.getUint16(start)!==0xffd8||view.getUint16(end-2)!==0xffd9)return false
  for(let i=start+2;i<Math.min(start+4096,end-11);){
   const marker=view.getUint16(i),size=view.getUint16(i+2)
   if(size<2||i+2+size>end)return false
   if(marker===0xffc0){
    const h=view.getUint16(i+5),w=view.getUint16(i+7)
    return size>=11&&w>=32&&h>=32&&w<=1280&&h<=1280&&w*h<=1048576
   }
   if(![0xffe0,0xffe1,0xffe2,0xffdb,0xffc4].includes(marker))return false
   i+=2+size
  }
  return false
 }
 async function readPack(file,book){
  enforce(file.name.toLowerCase().endsWith('.frost')&&file.size>=64&&file.size<=maxPictures+manifestLimit+8)
  const view=new DataView(await file.arrayBuffer()),n=view.getUint32(4)
  enforce(view.getUint32(0)===0x464c5231&&bounded(n,16,manifestLimit)&&file.size-n-8<=maxPictures)
  const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(view.buffer,8,n)))
  exact(p,'id seed slot rank reason catches events')
  enforce(p.id===book.match.id&&p.seed===book.match.seed)
  enforce(bounded(p.slot,0,book.count-1)&&p.slot!==book.match.slot)
  const owner=book.roster.find(r=>r.slot===p.slot)
  enforce(owner&&bounded(p.rank,1,book.count)&&p.rank!==book.end.rank&&(!owner.rank||owner.rank===p.rank))
  enforce(bounded(p.catches,0,1e6)&&short(p.reason,128)&&Array.isArray(p.events)&&bounded(p.events.length,1,maxEvents))
  const events=[],photos={}
  let off=8+n
  for(const [i,item] of p.events.entries()){
   exact(item,'kind title detail day hour place temp weather frames')
   const {kind,title,detail,day,hour,place,temp,weather,frames}=item
   enforce(typeof kind==='string'&&/^(start|manual|tripod|dryfish|firstfish|fish[0-9]+|shelter|fortify|lodge|cook|tree|shot|venison|paddle|fire|flakes|snow|ice|breakice|chip|icecast|icefish|cold|food|fall|stolen|end)$/.test(kind))
   enforce((kind==='end')===(i===p.events.length-1))
   enforce(short(title,96)&&short(detail,196)&&short(place,42)&&short(weather,32))
   enforce(bounded(day,1,1e6)&&Number.isFinite(hour)&&hour>=0&&hour<24&&Number.isFinite(temp)&&Math.abs(temp)<=100)
   enforce(Array.isArray(frames)&&frames.length<=30)
   const id=p.slot+'-'+i,group=kind==='end'?'final':kind==='tripod'?'camp':'peer'
   events.push({kind,title,detail,day,hour,place,temp,weather,id,group})
   photos[id]=frames.map(size=>{
    enforce(bounded(size,128,524288)&&off+size<=file.size&&jpegOK(view,off,size))
    const blob=file.slice(off,off+size,'image/jpeg')
    off+=size
    return blob
   })
  }
  enforce(off===file.size)
  const end={...stamp(events.at(-1)),rank:p.rank,won:p.rank===1,catches:p.catches,reason:p.reason}
  enforce(events.every(e=>e.day<end.day||e.day===end.day&&e.hour<=end.hour))
  return {slot:p.slot,name:owner.name,job:owner.job,end,events,photos}
 }
 function layout(){
  const style=document.createElement('style')
  style.textContent=`
  .hlPlay{color:var(--brass);gap:.65em;white-space:nowrap;padding:.58em 1.15em;border:1px solid #dbbc7e70;background:#e9c8920d;letter-spacing:.13em;margin:.45em 0}
  .hlPlay:hover{background:#ebca91;color:#0d1d21}.hlPlay.compact{border:0;background:none;color:var(--brass);padding:.22em .25em;margin:0 0 0 .75em;font-size:.94em}
  .hlPlay.compact:hover{color:var(--chalk)}
  .hlShow{background:linear-gradient(115deg,#16272a,#0b171c 74%);color:var(--chalk);padding:clamp(14px,2.6vh,32px) clamp(16px,2.1vw,40px);width:min(94vw,1630px,160vh);max-height:96vh;border:1px solid #cfbc8b58;box-shadow:0 2rem 9rem #01090bcc;overflow:auto;scrollbar-width:thin}
  .hlShow::backdrop{background:#010a0fd9}
  .hlShow .hlHead,.hlShow .hlBar,.hlShow .hlTabs,.hlShow .hlFoot{display:flex;align-items:center;gap:1em}
  .hlShow .hlHead,.hlShow .hlFoot{justify-content:space-between}
  .hlHead h2{font-size:clamp(19px,2.7vh,30px);font-weight:750;margin:0}
  .hlHead .cap{font-size:11px;margin-bottom:4px}
  .hlShow .hlDesc{color:#ced6d0;font-size:14px;flex-grow:1;letter-spacing:.07em}
  .hlShow button{font-size:14px;letter-spacing:.05em}
  .hlShow button:hover,.hlShow button[aria-pressed=true]{color:var(--brass)}
  .hlShow .hlClose{font-size:25px;padding:.1em .38em}
  .hlShow .hlTabs{gap:1.7em;margin:1.1vh 0 1.9vh;border-bottom:1px solid var(--line)}
  .hlShow .hlWho{font:14px var(--sans);border:0;background:#18292c;color:var(--brass);padding:.3em;max-width:14em}
  .hlShow .hlShare{display:flex;gap:.95em;white-space:nowrap;margin-left:auto}
  .hlShow .hlShare button{color:var(--brass)}
  .hlShow .hlShare button:hover{color:var(--chalk)}
  .hlTabs button{padding:.4em 0 .65em;position:relative;color:var(--muted)}
  .hlTabs button[aria-pressed=true]::after{content:"";position:absolute;inset:auto 0 -1px;height:2px;background:var(--brass)}
  .hlShow .hlGrid{display:grid;gap:1.4vw;grid-template-columns:minmax(0,1fr) clamp(235px,21vw,360px)}
  .hlShow canvas{width:100%;height:auto;position:static;display:block;background:#0b161a;aspect-ratio:16 / 9;cursor:pointer}
  .hlShow .hlSide{position:relative}
  .hlShow .hlList{position:absolute;inset:0;overflow:auto;scrollbar-width:thin;scrollbar-color:#7f8c82 transparent}
  .hlList button{display:block;text-align:left;gap:0;width:100%;border-bottom:1px solid #d5cda523;padding:.68em .9em .76em 1em;border-left:2px solid transparent}
  .hlList button[aria-pressed=true]{background:linear-gradient(90deg,#e9c58521,#deb57407);border-left-color:var(--brass)}
  .hlList button small,.hlList button span,.hlList button em{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  .hlList button small{font-family:var(--sans);letter-spacing:.065em;font-size:11px;color:#b2c2bb;font-variant-numeric:tabular-nums}
  .hlList button span{font-size:15px;margin-top:3px}
  .hlList button em{color:#d7b991;font-size:12px;margin-top:2px}
  .hlShow .hlBar{gap:.9em;margin:.58vh auto 0}
  .hlBar input[type=range]{width:auto;min-width:28px;flex:1;margin:0;cursor:pointer}
  .hlBar button{padding:.3em .16em}
  .hlBar .hlToggle{min-width:3em;color:var(--brass)}
  .hlBar .hlTime{font-variant-numeric:tabular-nums;font-size:13px;color:#c3d1cb}
  .hlShow .hlFoot{border-top:1px solid var(--line);margin:.8vh 0 0;padding-top:1vh}
  .hlFoot p{font-size:12px;line-height:1.5;color:#a7b7b2}
  .hlFoot button{white-space:nowrap;color:var(--brass)}
  .hlFoot button:hover{color:var(--chalk)}
  .hlShow .hlRest{font-size:12px;color:#c2cfc8;margin:.55em 0 0}
  @media (max-width:840px),(max-height:590px){
   .hlShow{width:97vw;padding:12px 16px}.hlShow .hlHead .cap{display:none}
   .hlShow .hlGrid{grid-template-columns:minmax(0,1fr) 205px}
   .hlShow .hlHead{flex-wrap:wrap;gap:.38em}.hlShow .hlDesc{font-size:12px}
   .hlShow .hlTabs{margin:0 0 1vh;gap:1em}
   .hlShow button,.hlBar .hlTime{font-size:12px}
   .hlShow .hlFoot{padding-top:0}.hlShow .hlBar{gap:.6em}
  }
  @media (max-width:620px){
   .hlShow .hlGrid{grid-template-columns:minmax(0,1fr)}.hlShow .hlSide{height:23vh}
   .hlShow .hlHead .hlDesc{order:1;width:100%}.hlShow .hlFoot{flex-wrap:wrap;gap:0}
  }
  `
  document.head.append(style)
 }
 function show(dialog,book,photos,offline){
  const find=q=>dialog.querySelector(q),all=q=>[...dialog.querySelectorAll(q)]
  find('.hlMain').hidden=false
  const z=book.end
  const count=book.count>1?book.count+' 人'+(book.live?'联机':'挑战'):'独自求生'
  const elapsed=Math.max(0,Math.floor((z.day-1)*24+z.hour-7))
  const days=Math.floor(elapsed/24),hours=elapsed%24
  const span=days?days+' 天 '+hours+' 小时':hours?hours+' 小时':'不足 1 小时'
  find('.hlDesc').textContent=[book.name,count,'坚持 '+span,z.rank?standings(book):''].filter(Boolean).join('　·　')
  const others=book.roster?.filter(r=>r.alive)
  if(others?.length&&!z.won)find('.hlRest').textContent='离场时仍在赛　'+others.map(r=>r.name).join('、')
  const canvas=find('canvas'),ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  const style=getComputedStyle(dialog)
  const fonts=Object.fromEntries(['sans','num','serif'].map(k=>[k,style.getPropertyValue('--'+k)]))
  const list=find('.hlList'),slider=find('.hlBar input'),tabs=all('.hlTabs>button'),toggle=find('.hlToggle')
  const peers=new Map(),who=find('.hlWho'),picker=find('.hlFiles')
  const order=(a,b)=>a.day-b.day||a.hour-b.hour||+(a.kind==='end')-+(b.kind==='end')||
   (a.kind==='end'?(b.owner||book).end.rank-(a.owner||book).end.rank:0)
  let events=book.events.slice().sort(order)
  const shots=e=>e.owner?.photos[e.id]||photos[e.id]||[]
  const status=find('.hlFoot p'),download=find('.hlDownload')
  const hasCamp=events.some(e=>e.group==='camp')
  tabs[1].hidden=book.count===1&&!hasCamp
  tabs[2].hidden=!hasCamp
  const info=(offline?'仅本次可看，请及时导出。':'本机最多保留最近 6 局。')+(shareable(book)?
   '我的包包含个人镜头与照片。把同场 .frost 文件发给一人合并，关闭窗口后移除导入的视角。':
   '关键动作自动抽帧，P 键留影，架相机记录营地变化。'+(book.count>1?'对手只显示赛况。':''))
  status.textContent=info
  let cuts=[],starts=[],idx=-1,duration=0,position=0,playing=true,images=[],raf,lastTime=0,generation=0,pending=0,recording=null
  const repaint=()=>{
   if(!dialog.open||idx<0||pending)return
   const e=cuts[idx]
   draw(ctx,e.owner||book,e,images,Math.max(0,Math.min(1,(position-starts[idx])/cutTime(e))),fonts)
   slider.value=position
   find('.hlTime').textContent=format(position)+' / '+format(duration)
   if(recording){
    recording.track?.requestFrame?.()
    download.textContent='取消导出　'+Math.floor(100*position/duration)+'%'
   }
  }
  const play=v=>{playing=v;lastTime=performance.now();toggle.textContent=v?'暂停':position>=duration?'重播':'播放'}
  async function seek(pos){
   position=Math.max(0,Math.min(duration,pos))
   const i=starts.findLastIndex(v=>v<=position)
   if(i===idx){repaint();return}
   idx=i
   for(const b of list.children)b.setAttribute('aria-pressed',String(+b.dataset.cut===i))
   const button=list.children[idx]
   if(button.offsetTop<list.scrollTop||button.offsetTop+button.offsetHeight>list.scrollTop+list.clientHeight)
    list.scrollTop=button.offsetTop-list.clientHeight*.33
   const ticket=pending=++generation,e=cuts[i]
   const sources=e.group==='rival'?[window.RacePhotos?.[e.portrait]]:shots(e)
   const decoded=[]
   for(let i=0;i<Math.min(30,sources.length);i+=4){
    if(ticket!==pending||!dialog.open)return
    decoded.push(...(await Promise.all(sources.slice(i,i+4).map(decode))).filter(Boolean))
   }
   if(ticket!==pending||!dialog.open)return
   pending=0;images=decoded;lastTime=performance.now();repaint()
  }
  function summary(){
   if(!peers.size||events.length<=60)return events
   const result=new Set(events.filter(e=>e.kind==='end'||e.group==='rival'))
   const priority=e=>e.kind==='start'?10:/^(breakice|icefish)$/.test(e.kind)?11:/^(dryfish|firstfish|lodge|shot|fall|chip)$/.test(e.kind)?9:
    /^(shelter|ice|flakes|venison|stolen)$/.test(e.kind)?8:shots(e).length>1?6:e.group==='camp'?4:3
   const byOwner=[book,...peers.values()].map(person=>events.filter(e=>(e.owner||book)===person&&!result.has(e))
    .sort((a,b)=>priority(b)-priority(a)))
   while(result.size<60){
    const before=result.size
    for(const options of byOwner)if(options.length&&result.size<60)result.add(options.shift())
    if(before===result.size)break
   }
   return events.filter(e=>result.has(e))
  }
  function choose(j){
   if(recording)return
   if(j!==3)who.value=''
   cuts=j===0?summary():events.filter(e=>j===1?!e.owner&&(e.group==='mine'||e.group==='final'):
    j===2?e.group==='camp':e.owner?.slot===Number(who.value))
   tabs[0].textContent=peers.size&&events.length>60?'总篇精选':'赛况总篇'
   if(!cuts.length&&j!==0)return choose(0)
   duration=0;idx=-1
   starts=cuts.map(e=>{const start=duration;duration+=cutTime(e);return start})
   slider.max=duration
   list.replaceChildren()
   tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===j)))
   for(const [i,e] of cuts.entries()){
    const row=document.createElement('button'),date=document.createElement('small'),title=document.createElement('span')
    date.textContent='第 '+e.day+' 天　'+clock(e)+'　·　'+(e.group==='rival'?'赛事':e.group==='camp'?'机位':e.group==='final'?'终局':e.kind==='manual'?'照片':shots(e).length>1?'片段':'记录')
    title.textContent=(peers.size&&e.group!=='rival'?(e.owner?.name||book.name)+' · ':'')+e.title
    row.dataset.cut=i;row.append(date,title)
    if(e.group==='rival'||e.kind==='end'){
     const reason=document.createElement('em')
     reason.textContent=e.kind==='end'?((e.owner||book).end.rank?standings(e.owner||book)+' · ':'')+(e.owner||book).end.reason:e.detail
     row.append(reason)
    }
    row.onclick=()=>seek(starts[i])
    list.append(row)
   }
   list.scrollTop=0;play(true);seek(0)
  }
  function merge(){
   // Replace duplicate scoreboard notifications only when the actual
   // participant's perspective has arrived. Keep every final departure.
   events=book.events.filter(e=>e.group!=='rival'||!peers.has(e.slot))
   for(const peer of peers.values())events.push(...peer.events.map(e=>({...e,owner:peer})))
   events.sort(order)
   who.hidden=false
   tabs[2].hidden=!events.some(e=>e.group==='camp')
   who.replaceChildren(new Option('朋友视角',''))
   for(const p of peers.values())who.add(new Option(pair(p.slot+1)+' · '+p.name,p.slot))
   const roster=[book,...peers.values()].sort((a,b)=>a.end.rank-b.end.rank)
   const lastDay=Math.max(...roster.map(p=>p.end.day)),winner=roster.find(p=>p.end.won)
   find('.hlDesc').textContent=count+'　·　'+roster.length+' 个视角　·　记录至第 '+lastDay+' 天'+(winner?'　·　冠军 '+winner.name:'')
   find('.hlRest').textContent=roster.map(p=>p.name+' 第 '+p.end.rank+' 名').join('　·　')
   choose(0)
  }
  if(shareable(book)){
   find('.hlShare').hidden=false
   find('.hlSend').onclick=()=>{
    try{share(book,photos);status.textContent='个人集锦包已生成。请手动发给同场朋友，文件没有上传。'}
    catch{status.textContent='本局画面无法打包，仍可在这里回看。'}
   }
   who.onchange=()=>choose(who.value?3:0)
   find('.hlJoin').onclick=()=>{play(false);picker.click()}
   picker.onchange=async()=>{
    const files=[...picker.files];picker.value=''
    if(!files.length||recording)return
    if(files.length>book.count-1){status.textContent='文件超过本场可合并的选手数。';return}
    download.disabled=find('.hlJoin').disabled=true
    let imported=0
    for(const file of files){
     if(!dialog.open)return
     try{
      const peer=await readPack(file,book)
      enforce(![...peers.values()].some(p=>p.slot!==peer.slot&&p.end.rank===peer.end.rank))
      peers.set(peer.slot,peer);imported++
     }catch{}
    }
    if(!dialog.open)return
    download.disabled=find('.hlJoin').disabled=false
    if(imported)merge()
    status.textContent='已合并 '+imported+' 份。'+(imported<files.length?
     '跳过 '+(files.length-imported)+' 份，请检查场次、选手和文件格式。':'总篇已按比赛时间排序。关闭前请导出视频，导入的镜头不会写入存档。')
   }
  }
  function tick(time){
   if(!dialog.open)return
   raf=requestAnimationFrame(tick)
   if(recording?.waiting&&!document.hidden){
    if(time-recording.waiting>8000){
     stop();status.textContent='浏览器未能启动视频编码，请重新导出。'
    }else if(time-lastTime>100){lastTime=time;repaint()}
   }
   if(!playing||pending||document.hidden){lastTime=time;return}
   if(time-lastTime<40)return
   const dt=Math.max(0,Math.min(.16,(time-lastTime)/1000))
   lastTime=time
   seek(position+dt)
   if(position>=duration){play(false);stop(true)}
  }
  // Export only on request, entirely on-device. Never touch display capture,
  // camera, microphone, or a remote endpoint. Stop tracks even on cancel.
  const mime=window.MediaRecorder&&canvas.captureStream&&['video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
  download.hidden=!mime
  function stop(save=false){
   const r=recording
   if(!r)return
   recording=null
   r.save=save
   if(r.media&&r.media.state!=='inactive')safe(()=>r.media.stop())
   if(!save)r.stream?.getTracks().forEach(t=>t.stop())
   for(const b of all('.hlBar button,.hlBar input,.hlTabs button,.hlWho,.hlList button'))b.disabled=false
   download.textContent='导出无声视频';status.textContent=info
  }
  download.onclick=async()=>{
   if(recording)return stop()
   const r=recording={parts:[]}
   try{
    for(const b of all('.hlBar button,.hlBar input,.hlTabs button,.hlWho,.hlList button'))b.disabled=true
    status.textContent='正在按当前分组导出无声 WebM，请保持此窗口可见。'
    idx=-1;play(false);await seek(0)
    if(recording!==r)return
    r.stream=canvas.captureStream(24)
    r.track=r.stream.getVideoTracks()[0]
    r.media=new MediaRecorder(r.stream,{mimeType:mime,videoBitsPerSecond:3000000})
    r.media.addEventListener('dataavailable',e=>{
     if(!e.data?.size)return
     r.parts.push(e.data);r.bytes=(r.bytes||0)+e.data.size
     if(r.bytes>96*1024*1024&&r===recording){stop();status.textContent='总篇过长，请分视角导出。'}
    })
    r.media.onerror=e=>{if(r===recording)stop();status.textContent='浏览器无法导出，请在本机回看。'+(e.error?.message||'')}
    r.media.onstop=()=>{
     r.stream.getTracks().forEach(t=>t.stop())
     if(!r.save)return
     if(!r.parts.length){status.textContent='本机没有生成可用视频，请重新尝试。';return}
     saveAs(new Blob(r.parts,{type:'video/webm'}),'再熬一天-寒霜湖-第'+Math.max(...cuts.map(e=>e.day))+'天.webm')
    }
    // Some browsers do not start their encoder until a frame is presented.
    // Wait for that acknowledgement before advancing even a very short cut.
    r.waiting=performance.now()
    r.media.addEventListener('start',()=>{if(r===recording){r.waiting=0;play(true)}})
    r.media.start(1000);repaint()
   }catch(e){stop();status.textContent='浏览器无法导出，请在本机回看。'+e.message}
  }
  const flip=()=>{
   if(recording)return
   if(position>=duration)seek(0)
   play(!playing)
  }
  toggle.onclick=canvas.onclick=flip
  tabs.forEach((tab,i)=>tab.onclick=()=>choose(i))
  find('.hlBack').onclick=()=>seek(starts[Math.max(0,idx-1)])
  find('.hlNext').onclick=()=>seek(starts[Math.min(cuts.length-1,idx+1)])
  slider.oninput=()=>seek(Number(slider.value))
  dialog.onkeydown=e=>{
   e.stopPropagation()
   if(e.code==='Escape')return
   if(recording||e.target===slider)return
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)flip()}
   if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
    e.preventDefault()
    find(e.code==='ArrowLeft'?'.hlBack':'.hlNext').click()
   }
  }
  const visibility=()=>{
   const media=recording?.media
   if(!media)return
   if(document.hidden&&media.state==='recording')safe(()=>media.pause())
   if(!document.hidden&&media.state==='paused'){
    if(recording.waiting)recording.waiting=performance.now()
    safe(()=>media.resume())
   }
  }
  document.addEventListener('visibilitychange',visibility)
  dialog.addEventListener('close',()=>{
   document.removeEventListener('visibilitychange',visibility)
   cancelAnimationFrame(raf);images=[];stop()
  },{once:true})
  choose(0)
  raf=requestAnimationFrame(tick)
 }
 async function open(id){
  if(opened||!good(id))return
  const d=opened=document.createElement('dialog')
  d.className='hlShow'
  d.setAttribute('aria-label','寒霜湖精彩集锦')
  d.innerHTML=`
   <div class="hlHead">
    <div><div class="cap">Frost Lake　/　Replay</div><h2>寒霜湖 · 精彩集锦</h2></div>
    <div class="hlDesc">正在读取本地记录…</div>
    <button class="hlClose" aria-label="关闭回顾">×</button>
   </div>
   <div class="hlMain" hidden>
    <div class="hlTabs"><button>赛况总篇</button><button>我的镜头</button><button>营地机位</button>
     <select class="hlWho" aria-label="朋友视角" hidden></select>
     <div class="hlShare" hidden>
      <button class="hlSend" title="下载自己的实际镜头与留影，手动分享给同场选手">导出我的包</button>
      <button class="hlJoin" title="选择同场朋友的 .frost 文件，可多选">合并朋友的包</button>
      <input type="file" class="hlFiles" accept=".frost" multiple hidden>
     </div>
    </div>
    <div class="hlGrid">
     <div>
      <canvas width="1280" height="720" aria-label="精彩集锦画面"></canvas>
      <div class="hlBar">
       <button class="hlBack" aria-label="上一段">上一段</button>
       <button class="hlToggle">暂停</button>
       <button class="hlNext" aria-label="下一段">下一段</button>
       <input type="range" aria-label="回放进度" step="0.05" value="0" min="0">
       <span class="hlTime"></span>
      </div>
     </div>
     <div class="hlSide"><div class="hlList"></div></div>
    </div>
    <div class="hlRest"></div>
    <div class="hlFoot"><p></p><button class="hlDownload">导出无声视频</button></div>
   </div>`
  d.querySelector('.hlClose').onclick=()=>d.close()
  d.onclose=()=>{d.remove();opened=null}
  d.onkeydown=e=>e.stopPropagation()
  document.body.append(d)
  d.showModal()
  try{
   const fresh=last?.book.id===id
   const book=fresh?last.book:await retrieve(id)
   if(!d.open)return
   if(!book?.end||!book.events?.length)throw Error()
   show(d,book,fresh?last.photos:book.photos||{},fresh&&last.offline)
  }catch{
   d.querySelector('.hlMain').hidden=true
   d.querySelector('.hlDesc').textContent='本机没有保留这场集锦，战绩仍在档案里。'
  }
 }
 function button(game,compact){
  const id=typeof game==='string'?game:sessions.get(game)?.book.id
  return good(id)?'<button class="hlPlay'+(compact?' compact':'')+'" data-reel="'+id+'">▷ '+(compact?'回看':'回看精彩集锦')+'</button>':''
 }
 if(typeof document!=='undefined'){
  layout()
  document.addEventListener('click',e=>{
   const b=e.target.closest('[data-reel]')
   if(b)open(b.dataset.reel)
  })
 }
 // Optional recording must remain independent from simulation and saves.
 window.Highlights={
  attach:(g,data)=>safe(()=>attach(g,data)),
  save:g=>safe(()=>save(g)),
  frame:g=>safe(()=>frame(g)),
  finish:g=>safe(()=>finish(g)),
  film:(...args)=>safe(()=>film(...args)),
  button
 }
})()



;// Runtime for local competition and free survival. Single simulation, independent camera/HUD.
(()=>{
'use strict';
const {sin,cos,min,max,hypot,floor,round,abs,PI,atan2}=Math;
const {d,clamp,Cove,campPart}=Land;
const closeTasks=['shelter','fortify','lodge','chop','cook','grill','sear','skin','butcher'];
const cooking=id=>id==='cook'||id==='grill'||id==='sear';
const names={bough:'枝叶',stone:'石料',clay:'湿泥',fortify:'加固枝木棚',lodge:'砌筑泥石木屋',salvage:'回收旧物',skin:'剥鹿皮',butcher:'分鹿肉',liner:'制作鹿皮垫',sear:'烤鹿肉',arrow:'箭矢',refill:'补箭',chop:'伐木',hare:'雪鞋兔',collect:'拾取雪鞋兔',grill:'烤兔肉',hunt:'狩猎',wood:'落木',berry:'草茱萸',twig:'散枝',water:'备水',fish:'钓鱼',dig:'挖土',fill:'回填',roof:'加顶',brace:'支护',shelter:'三脚棚',fire:'火塘',wall:'挡风墙',bed:'床铺',store:'储物架',boat:'独木舟',camera:'摄像机',deck:'高架地板',canopy:'固定顶',sleep:'过夜',rest:'休息',fuel:'添柴',cook:'烤鱼',eat:'进食',drink:'喝水',board:'上船',exit:'离船',tree:'攀树',back:'下树',getcam:'收起相机',retrieve:'拆除',stairs:'登上平台'};
const material={bough:'枝叶',stone:'石料',clay:'湿泥',arrows:'箭矢',wood:'杆材',twig:'柴',berry:'浆果',fish:'鲜鱼',cooked:'烤鱼',meat:'生兔肉',roast:'烤兔肉',venison:'生鹿肉',steak:'烤鹿肉',hide:'鹿皮',water:'饮用水',ration:'口粮'};
const buildList=['shelter','fire','bed','wall','store','deck','canopy','boat','camera','dig','fill','brace','roof','retrieve'];
const groundActions=['dig','brace','roof','fill'];
const custom={boat:{wood:3,twig:2},camera:{},deck:{wood:2},canopy:{wood:2,twig:1},retrieve:{}};
const durations={bough:1.1,stone:1.3,clay:1.45,fortify:11,lodge:15,sear:5.2,liner:4.5,refill:2.2,wood:1.6,twig:.91,berry:1.1,water:2.1,fire:3.5,shelter:8,boat:10,wall:4,store:4,bed:2.1,deck:4,canopy:4,roof:2.4,brace:2.2,dig:1.2,fill:1.1,camera:.55,cook:5.2,grill:5.2,fuel:.84,rest:7,sleep:1.2,retrieve:1.2};
const note=(s,fx)=>{UI.toast(s);if(fx)Sounds.effect(fx)};
function at(o,n,a=o.a){return {x:o.x+n*sin(a),z:o.z-n*cos(a)}}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function inside(o,p,size=1.1){
 let x=o.x-p.x,z=o.z-p.z;
 return max(abs(x*cos(o.a)+z*sin(o.a)),abs(z*cos(o.a)-x*sin(o.a)))<=size
}
function drawPart(m,id,o,preview=false){
 const tint=preview?[.97,.78,.39]:null;
 m.pose(o.x,o.y,o.z,o.a);
 if(id==='boat'){Models.boat(m,{time:0,aboard:false,moving:0});return}
 if(id==='deck'||id==='canopy'){
  let h=id==='canopy'?2.18:0;
  const pole=(a,b,s)=>m.pole(a,b,s,s*.98,tint||[.88,.7,.53],7,preview?10:2);
  for(let x of [-1,1])for(let z of [-1,1]){
   let lo=id==='canopy'?-.13:-(o.lift||1)-.48;
   pole([x,lo,z],[x,h,z],.089);
   pole([x,max(lo,h-.915),z],[.35*x,h-.156,z],.046)
  }
  for(let i=0;i<=14;i++)pole([-1.18,h-.085,-1.1+i*.157],[1.18,h-.085,-1.1+i*.157],.087);
  return;
 }
 campPart(m,id,tint,o)
}
const hourstr=n=>String(floor(n)%24).padStart(2,'0')+':'+String(floor(n*60)%60).padStart(2,'0');
class Expedition {
 constructor(r,config,save){
  this.r=r;this.config=config;this.bear=new Forage(config.seed,save?.bear);this.trial=new Trial(config,save?.trial);
  this.cove=new Cove(r,config,save?.cove,save?.p);this.e=this.cove.e;
  this.p=save?.p||{x:0,z:5,a:0,pitch:-.114,third:false,climb:0,lift:0,diving:0,aboard:null};
  if(config.basin&&!save?.p){const {x,z,a}=Basin.site(config.basin);Object.assign(this.p,{x,z,a})}
  this.crouch=0;this.crouchTarget=false;this.camReach=1;
  this.headshot=save?.headshot||'';this.seconds=save?.seconds||0;this.catches=save?.catches||0;this.snapshots=save?.snapshots||[];
  this.page=save?.page||{found:0,fire:false,water:false,fish:false,shelter:false,ate:false};
  this.memory=save?.memory||[];this.keys={};this.offset=0;this.range=2.45;this.high=1.8;this.guides=true;
  this.voice=new Voice.Player(save);this.gait=0;this.hudTime=0;this.task=null;this.plan='';this.rod=null;
  this.iceHoles=save?.iceHoles||[];this.fruitSeason();
  this.hulls=new Float32Array(24*4);
  this.fishCycle=save?.fishCycle||0;this.grab=false;this.yvel=0;this.jumping=0;
  this.lastDawn=save?.lastDawn??(this.trial.day-(this.trial.hour<7?1:0));
  this.gust=save?.gust||0;
  this.actorBuffer=new Mesh(true);this.effectsBuffer=new Mesh(true);
  this.trail=new Float32Array(12*4);this.wakeCount=0;
  if(config.basin)this.relics=new Relics(this,save?.relics);
  this.rebuild();this.advanceCamera(0);FieldKit.init(this,save);
  this.fauna=new Fauna(this,save?.fauna);
  this.spoor=(save?.spoor||[]).slice(-64).map(o=>({...o}));
  window.Highlights?.attach(this,save)
 }
 save(){
  return {v:2,iceHoles:this.iceHoles,reel:window.Highlights?.save(this),relics:this.relics?.save(),headshot:this.headshot,fauna:this.fauna.save(),spoor:this.spoor.map(o=>({...o})),drops:Quiver.save(this),tool:this.tool,reactions:this.voice.save(),hares:this.hares.save(),bear:this.bear.save(),config:this.config,trial:this.trial.save(),cove:this.cove.save(),p:this.p,seconds:this.seconds,catches:this.catches,page:this.page,snapshots:this.snapshots,memory:this.memory,fishCycle:this.fishCycle,lastDawn:this.lastDawn,gust:this.gust}
 }
 get structures(){return this.cove.structures}
 rebuild(){
  this.cove.camps();
  let m=new Mesh(!!this.relics);
  this.relics?.draw(m);
  for(let o of this.structures)if(o.id==='deck'||o.id==='canopy')drawPart(m,o.id,o);
  this.r.buffer('annex',m)
 }
 closest(id,range,point=this.p){
  let result;for(let o of this.structures)if(o.id===id&&d(o,point)<=range){range=d(o,point);result=o}
  return result
 }
 deckAt(o){
  return this.structures.find(x=>x.id==='deck'&&inside(x,o,1.18))
 }
 hearth(){
  let best=null,dist=3.8;
  for(const fire of this.structures){
   if(fire.id!=='fire'||fire.life<=0||abs(fire.y-this.floorY)>1.6)continue;
   const range=d(fire,this.p);if(range<dist){dist=range;best=fire}
  }
  return best
 }
 meal(){return this.trial.bag.fish?'cook':this.trial.bag.meat?'grill':this.trial.bag.venison?'sear':null}
 context(){
  let p=this.p,f=this.hearth(),s=this.shelter?.tent||this.relics?.interior(p)||this.structures.find(o=>o.id==='canopy'&&inside(o,p,1.25)&&abs(o.y-this.floorY)<1);
  const site=this.e.inspect(p.x,p.z);
  return {spareTarp:this.hasTarp(),shelterTier:s?.id==='shelter'?s.tier||2:s?.id==='canopy'?1:0,tarp:s?.tarp??true,windExposure:this.config.basin&&Basin.region(p.x,p.z).id==='vale'?.52:1,sheltered:!!s||!!(site.roof&&site.brace&&site.wet<.12),fire:!!f&&f.life>0,bed:!!this.closest('bed',1.8),wall:!!this.closest('wall',2.2),store:!!this.closest('store',4),swim:this.swim,under:this.under,moving:this.moving,sprint:this.sprint,aboard:p.aboard!==null,busy:!!(this.task||this.hunt||this.rod||this.jumping||p.climb)}
 }
 nearest(){
  const p=this.p;let best=null,score=2.48;
  const test=(o,id,text,maxD=2.5)=>{
   let x=o.x-p.x,z=o.z-p.z;
   if(id==='wood'){
    const along=clamp(-cos(o.a)*x-sin(o.a)*z,-1,1);x+=along*cos(o.a);z+=along*sin(o.a)
   }
   let dist=hypot(x,z),proj=(x*sin(p.a)-z*cos(p.a))/max(.1,dist);
   if(dist>maxD||dist>.95&&proj<.05)return;
   // Aim vertically as well as horizontally. A harvest target must be in the picture.
   const harvest=Woodcraft.gather(id)||id==='berry'||id==='wood'||id==='twig';
   if(harvest||id==='fuel'||cooking(id)||id==='getcam'){
    if(harvest&&dist>2.26)return;
    const {eye,front,side,up,fov}=this.cam;
    const v=[p.x+x-eye[0],o.y+(id==='berry'?.25:id==='getcam'?1.15:harvest?.12:.42)-eye[1],p.z+z-eye[2]];
    const dz=dot(front,v);
    if(dz<=.06||p.pitch>.09||harvest&&p.pitch>-.065)return;
    const dy=dot(up,v)*fov/dz,dx=dot(side,v)*fov/dz;
    if(abs(dy)>.81||abs(dx)>min(.91,.89*innerWidth/innerHeight)||hypot(dx,dy)>.98)return;
    const n=hypot(dx,dy)*1.75+dist*.24;
    if(n<score){score=n;best={o,id,text}}return
   }
   const n=dist*.6+(1-proj)*.94;
   if(n<score){score=n;best={o,id,text}}
  };
  const arrow=Quiver.near(this);
  if(arrow)return {o:arrow,id:'arrow',text:arrow.surface==='water'?'捞回箭矢':arrow.surface==='timber'?'拔回箭矢':'捡回箭矢'};
  if(p.aboard!==null)return {id:'exit',text:'离开独木舟'};
  if(p.climb)return {id:'back',text:'回到地面'};
  if(this.swim){
   const boat=this.closest('boat',2.75);
   return boat&&!this.under?{o:boat,id:'board',text:'游回船上'}:null
  }
  if(this.shelter?.tent)return {id:'sleep',text:'睡到次日早晨'};
  const salvage=this.relics?.near(this);if(salvage)return salvage;
  // Save E for the old chest while it is unopened. The bed prompt can
  // otherwise consume the day by mistake when the reticle misses the lid.
  const cabin=this.relics?.interior(p);
  if(cabin)return cabin.taken?{id:'sleep',text:'在木屋过夜'}:null;
  const deer=Tracking.near(this);if(deer)return deer;
  const loot=this.hares.near(this);
  if(loot)return {id:'collect',o:loot,text:this.drops.some(o=>o.hare===loot.id)?'拾取雪鞋兔和箭':'拾取雪鞋兔'};
  if(this.tool==='saw'){
   const tree=Lumber.target(this);if(tree)return {id:'chop',o:tree,text:'伐木 · '+(tree.birch?'白桦':'云杉')}
  }
  if(this.tool==='bow'&&this.trial.bag.arrows&&FieldKit.resting(this)){
   const hit=FieldKit.sight(this);if(hit&&Fauna.clear(this,this.cam.eye,...hit.point))return {id:'hunt',o:hit.animal,text:'狩猎 · 白尾鹿'};
   const prey=FieldKit.focus(this);if(prey)return {id:'hunt',o:prey,text:'狩猎 · 雪鞋兔'}
  }
  for(let o of this.cove.localNodes||this.cove.nodes)if(!o.spent&&!this.cove.taken.has(o.index)&&abs(o.y-this.floorY)<1.55)test(o,o.id,({bough:'收拢枝叶',stone:'拾取石料',clay:'挖取湿泥',wood:'收集杆材',twig:'捡起散枝',berry:'采摘草茱萸'})[o.id]);
  for(let o of this.structures){
   if(o.id==='fire'){
    const meal=o.life>0&&this.meal();
    test(o,meal||'fuel',meal?names[meal]:o.life>0?'添柴':'重新点燃')
   }
   if(o.id==='boat')test(o,'board','登船',3.4);
   if(o.id==='camera')test(o,'getcam','取回相机');
   if(o.id==='deck'&&!p.lift)test(o,'stairs','登上平台',2.55)
  }
  if(best)return best;
  if(this.nearWater())return {id:'water',text:this.onIce?'冰面取水':'准备饮用水'};
  if(this.context().sheltered)return {id:'sleep',text:'睡到次日早晨'};
  for(let o of this.cove.localTrees||this.cove.trees)test(o,'tree',o.birch?'爬上白桦':'爬上云杉',2.27);
  return best
 }
 nearWater(){
  for(let i=0;i<12;i++){
   const q=at(this.p,2.2,i*PI/6);if(this.e.water(q.x,q.z)>-1&&this.e.height(q.x,q.z)<-.014)return true
  }return false
 }
 hasTarp(){return this.trial.has('tarp')&&!this.structures.some(s=>s.id==='shelter'&&s.tarp)}
 cost(id){return custom[id]||this.trial.cost(id,id==='shelter'?{spareTarp:this.hasTarp()}:undefined)}
 costText(id){
  return Object.entries(this.cost(id)).map(([k,v])=>material[k]+' ×'+v).join('  ·  ')||({retrieve:'回收部分材料',camera:'随赛附送',fill:'分层回填',dig:'每次约 0.6 米'}[id]||'随身用品')
 }
 check(id){
  if(custom[id]){
   for(let [k,v] of Object.entries(custom[id]))if(this.trial.bag[k]<v)return '还缺 '+(v-this.trial.bag[k])+' 份'+material[k];
   if(id==='camera'&&this.closest('camera',300))return '相机已经架在营地，先收回来';
   return ''
  }
  let pass=this.trial.can(id,this.context());return pass.ok?'':pass.msg
 }
 planAt(){
  let p=this.p,id=this.plan,sub=groundActions.includes(id);
  let reach=sub?clamp(1.56/Math.tan(max(.01,-p.pitch)),.74,3.25):this.range;
  let q=at(p,reach);if(sub){q.x=round(q.x);q.z=round(q.z)}
  let y=this.e.height(q.x,q.z),a=p.a+this.offset,deck=this.deckAt(q);
  let o={x:q.x,y,z:q.z,a,id};
  let err='';
  if(this.cove.wide?!Basin.within(q.x,q.z):abs(q.x)>92||abs(q.z)>92)err='超出本次赛区';
  else if(id==='retrieve'){
   let t;for(let b of this.structures)if(d(b,q)<1.45&&(!t||d(b,q)<d(t,q)))t=b;
   if(!t)err='对准要拆除的构件';else o=t
  }else if(sub){
   if(this.structures.some(b=>d(b,q)<.9))err='先移开地面的建筑'
   else if(id==='dig'&&(this.cove.localTrees||this.cove.trees).some(b=>d(b,q)<.93))err='这里的树根太密，换个位置'
  }else if(id==='boat'){
   if(Winter.state(this,q.x,q.z)>0)err='冰面上无法放船';else if(y>-.23)err='船身需要放在湖水里';
   o.y=0;
  }else if(id==='deck'){
   o.lift=this.high+max(-y,0);o.y=y+o.lift;
   if(o.lift>5.6)err='这里太深，换一处浅滩';
   if(deck)err='这里已经有地板';
  }else{
   if(deck)o.y=deck.y;
   if(id==='shelter'){
    o.tier=1;o.tarp=this.hasTarp();
    if(!deck&&(this.cove.localTrees||this.cove.trees).some(t=>d(t,q)<1.84))err='树干会顶破棚顶，换块空地';
    if(this.structures.some(b=>d(b,q)<(b.id==='shelter'?3.7:b.id==='fire'?2.05:0)))err='给屋檐和火塘留点距离'
   }
   if(id==='shelter'&&!deck){
    let top=y,low=y;
    for(let dx of [-1.23,0,1.23])for(let dz of [-1.23,0,1.23]){
     const ground=this.e.height(q.x+dx*cos(a)-dz*sin(a),q.z+dx*sin(a)+dz*cos(a));
     top=max(ground,top);low=min(ground,low)
    }
    if(low<-.06)err='棚脚会泡在水里，再往岸上挪一点';
    if(top-low>.82)err='坡度太大，先垫地板或换块平地';
    o.y=top+.03;o.lift=top-low
   }
   if(['fire','bed','store'].includes(id)){
    let shelter=this.structures.find(s=>s.id==='shelter'&&inside(s,q));
    if(shelter)o.y=shelter.y+.12
   }
   if(y<-.012&&!deck)err='需要干燥地面或高架地板';
   if(!deck&&abs(this.e.height(q.x+1,q.z)-y)>.93)err='地面起伏太大';
   if(this.structures.some(b=>b.id===id&&d(b,o)<(id==='wall'?.64:1.1)))err='离已有构件太近';
  }
  if(id==='shelter'&&!err&&reach<1.85)err='退后一些，给棚口留出空间';
  if(!err&&id!=='retrieve'&&this.relics?.reserved(q,sub?.72:id==='shelter'||id==='deck'?1.87:1.08))err='离旧物太近，请换个位置';
  return {o,err}
 }
 select(id){
  this.rod=null;this.tool='hand';this.plan=id;this.offset=0;this.range=id==='boat'?3.6:2.45;
  if(groundActions.includes(id)){
   this.beforeDig??=this.p.pitch;
   this.p.pitch=min(-.63,this.p.pitch)
  }else this.beforeDig=null
 }
 cancel(){
  if(this.hunt)return FieldKit.cancelHold(this);
  if(this.task){if(this.task.id==='chip')this.p.pitch=this.task.pitch;if(this.task.upgrade)this.rebuild();this.task=null;note('动作已停下，未消耗材料');return true}
  if(this.rod){
   if(this.rod.phase==='cast')this.rod.retract=true;
   else if(this.rod.phase==='wait')this.reel(false,'已收线');
   return true
  }
  if(this.plan){
   if(this.beforeDig!=null&&this.p.pitch===-.63)this.p.pitch=this.beforeDig;
   this.beforeDig=null;this.plan='';return true
  }
  return false
 }
 improve(){
  const {s,id,err}=Woodcraft.near(this);
  if(err||!id)return note(err||'先靠近三脚棚或枝木棚');
  const prev=s.tier||2;
  this.select('');this.p.a=atan2(s.x-this.p.x,this.p.z-s.z);
  this.task={id,upgrade:s,o:{...s,tier:prev+1,tarp:s.tarp??true},t:0,duration:durations[id]};
  this.cove.camps(false,s);Sounds.effect('build')
 }
 trigger(id,o){
  if(this.trial.end||this.task||this.hunt)return;
  const p=this.p,t=this.trial;
  if(this.rod)return this.hook();
  if(!id&&this.plan){
   let prev=this.planAt();if(prev.err)return note(prev.err);
   o=prev.o;id=this.plan
  }
  if(!id){
   const target=this.nearest();
   if(!target)return note('靠近落木、散枝或湖岸，按 Q 观察四周');
   id=target.id;o=target.o
  }
  if(this.shelter?.tent&&['cook','grill','sear','chop','fuel','water','fish'].includes(id))return note('先从棚口出去');
  if(id==='salvage')return this.relics?.start(this,o);
  if(id==='arrow')return Quiver.pickup(this,o);
  if(id==='hunt')return FieldKit.hunt(this);
  if(id==='chop')return Lumber.start(this);
  if(id==='collect')return FieldKit.collect(this,o);
  if(id==='skin'||id==='butcher')return Tracking.start(this,id,o);
  if(id==='board'){if(Winter.state(this,o.x,o.z)>0)return note('船被冰困住了');this.tool='hand';p.aboard=this.structures.indexOf(o);p.x=o.x;p.z=o.z;p.a=o.a;p.lift=0;p.diving=0;Sounds.effect('splash');return}
  if(id==='exit'){let next=at(p,1.35,p.a+PI*.5);const w=this.cove.wide?400:92,h=this.cove.wide?350:92;p.x=clamp(next.x,-w,w);p.z=clamp(next.z,-h,h);p.aboard=null;Sounds.effect('splash');return}
  if(id==='stairs'){
   let spot=o;
   for(let i=0;i<16;i++){let a=at(o,.81,i*PI/8);if(!(this.cove.localTrees||this.cove.trees).some(t=>d(a,t)<.38)&&(this.cove.wide?Basin.within(a.x,a.z):abs(a.x)<92&&abs(a.z)<92)){spot=a;break}}
   p.x=spot.x;p.z=spot.z;p.lift=o.y;return
  }
  if(id==='tree'){p.crouching=false;p.climb=min(6.3,o.h*.48);Sounds.effect('pick');return}
  if(id==='back'){p.climb=0;return}
  if(id==='getcam'){
   this.structures.splice(this.structures.indexOf(o),1);this.rebuild();note('收回相机 · 在手记查看营地照片','shutter');return
  }
  if(id==='fish')return this.cast();
  if(id==='water'&&!this.nearWater()&&p.aboard===null)return note('到岸边备水');
  if(cooking(id)){
   if(p.aboard!==null)return note('先离船再烤制');
   if(!o)o=this.hearth();
   if(!o||o.life<=0||abs(o.y-this.floorY)>1.6||d(o,p)>3.8)return note('先靠近点燃的火塘');
   if(o.life<=durations[id])return note('火快灭了，先添点柴')
  }
  if(id==='fuel'&&!this.closest('fire',3.8))return note('靠近火塘再添柴');
  if(p.climb&&!['rest','eat','drink'].includes(id))return note('先下树再操作');
  if(this.swim||p.aboard!==null&&buildList.includes(id))return note('先回到岸边');
  let err=this.check(id);if(err)return note(err);
  if(id==='water'&&!o){const spot=Winter.spot(this,'water');if(spot&&!spot.ready)return Winter.chip(this,'water',spot)}
  if(id==='retrieve'&&o.id==='store'&&o.portions)return note('先在背包中取出存粮');
  if(id==='retrieve'&&o.id==='deck'&&this.structures.some(b=>b!==o&&inside(o,b)))return note('地板上还有构件，先拆上面的部分');
  if(id==='retrieve'&&p.aboard!==null)return;
  const duration=(durations[id]||.15)*(id==='dig'&&t.has('shovel')?.55:1);
  this.task={id,o,t:0,duration,wake:t.day+(t.hour>=7?1:0)};Sounds.effect(groundActions.includes(id)?'dig':buildList.includes(id)?'build':id==='wood'?'chop':'click');
 }
 finish(task){
  const {id,o,wake}=task;
  if(id==='chip')return Winter.finish(this,task);
  if(task.upgrade){
   const s=task.upgrade,from=s.tier||2;
   if(!this.structures.includes(s)||d(s,this.p)>4.6||from+1!==o.tier){this.rebuild();return note('已离开工地，施工停止')}
   const result=this.trial.act(id,{...this.context(),upgradeFrom:from});
   if(result.ok){
    const paid={...(s.paid||this.cost('shelter'))};
    for(const [k,v] of Object.entries(this.cost(id)))paid[k]=(paid[k]||0)+v;
    Object.assign(s,{tier:o.tier,tarp:o.tarp,paid});
   }
   this.rebuild();note(result.msg,result.ok?'build':'warn');
   if(result.ok&&!this.trial.end)UI.save(false);
   return
  }
  if(id==='salvage')return this.relics?.finish(this,o);
  if(id==='chop')return Lumber.finish(this,task);
  if(id==='skin'||id==='butcher')return Tracking.finish(this,task);
  if(cooking(id)&&(!o||o.life<=0||d(o,this.p)>3.8))return note('火熄了，食材已收回');
  const t=this.trial,c=this.context(),p=this.p;
  let error=this.check(id),result;
  if(error)return note(error);
  if(groundActions.includes(id)){
   result=this.e.action(id,o.x,o.z);if(!result.ok)return note(result.msg);
   this.rebuild();this.cove.items();this.cove.ground()
  }
  if(id==='sleep'&&t.day>=wake&&t.hour>=7){UI.save(false);return note('已经天亮，晨检结束')}
  let oldTime=t.hour;
  if(custom[id]){
   for(let [k,v] of Object.entries(custom[id]))t.bag[k]-=v;
   result={msg:names[id]+'已完成',effect:'build',ok:true}
  }else{
   let a=t.act(id,c);if(!a.ok)return note(a.msg);result=result||a
  }
  if(Woodcraft.gather(id)||['wood','twig','berry'].includes(id)){
   this.cove.taken.add(o.index);this.cove.items();this.page.found++
  }
  if(id==='water')this.page.water=true;
  if(id==='eat'){this.page.ate=true;this.voice.say(this,'eat',1.55,3)}
  if(cooking(id)){this.page.meal=true;t.note(result.msg)}
  if(id==='fuel'){const f=this.closest('fire',3.8);if(f)f.life+=152}
  if(id==='sleep'){
   if(t.live&&!t.end){FrostLive.rest();return}
   let dur=(oldTime<7?7-oldTime:31-oldTime)*37;this.passTime(dur);
   UI.fade();this.dawn();
  }
  if(buildList.includes(id)&&!groundActions.includes(id)){
   if(id==='retrieve'){
    let i=this.structures.indexOf(o);if(i<0)return;
    this.structures.splice(i,1);
    if(o.id==='wall'||o.id==='shelter')Quiver.dislodge(this,o,o.id==='wall'?1.2:1.85);
    let cost=o.paid||this.cost(o.id);for(let[k,v] of Object.entries(cost))t.bag[k]+=Math.floor(v*.75);
    result.msg='已拆除'+(o.id==='shelter'?Woodcraft.title(o):names[o.id])+'，收回可用材料';
   }else{
    o.paid=this.cost(id);if(id==='fire'){o.life=222;this.page.fire=true;this.voice.say(this,'fire',100,2)}
    if(id==='shelter'||id==='canopy')this.page.shelter=true;
    if(id==='camera'){o.a+=PI;o.last=this.seconds-23}
    this.structures.push(o);if(custom[id])t.note(result.msg)
   }
   this.rebuild();this.plan=''
  }
  if(id==='roof'&&this.e.inspect(o.x,o.z).brace)this.page.shelter=true;
  note(result.msg,groundActions.includes(id)?'dig':result.effect||'pick');
  if(!t.end)UI.save(false)
 }
 dawn(){
  const t=this.trial,c=this.cove;
  if(t.hour<7||t.day===this.lastDawn)return;
  this.lastDawn=t.day;
  this.voice.morning(this);
  let spoiled=0;
  for(const o of this.structures){
   if(o.id!=='store'||!o.stock)continue;
   while(o.stock.length&&o.stock[0]<=t.day){o.stock.shift();o.portions--;spoiled++}
  }
  if(spoiled)t.note('储物架上有 '+spoiled+' 份烤鱼变质了');
  let more=0;
  if(this.gust>.5)for(const i of c.taken){
   const n=c.nodes[i];
   if(!n||n.id!=='twig'||c.shed.has(i)||this.e.depthAt(n.x,n.z)>.12)continue;
   if(Land.seedRandom(c.seed+t.day*1337+239*i)()>.54||!c.trees.some(o=>d(o,n)<5))continue;
   if(this.structures.some(o=>d(o,n)<1.5))continue;
   c.shed.add(i);c.taken.delete(i);more++
  }
  this.gust=0;
  if(more){c.items();t.note('风吹落了一些枯枝，林下又有柴可捡')}
  const f=this.cove.fish;
  for(let i=0;i<f.length;i++){let k=c.wide?Basin.neighbor[i]:(i+1)%f.length;if(f[i]>f[k]+2){this.fauna.shoals.move(this,i,k);f[i]--;f[k]++}}
 }
 fruitSeason(){
  const day=this.trial.season.day;
  if(day===this.fruitDay)return;
  this.fruitDay=day;
  let changed=false;
  for(const n of this.cove.nodes)if(n.id==='berry'){
   const spent=day>=7+(Math.imul(n.index+1,2654435761)>>>0)%15;
   if(spent!==!!n.spent){changed=true;n.spent=spent}
  }
  if(changed){this.cove.itemParts.clear();this.cove.items()}
 }
 passTime(dt){
  this.fruitSeason();
  this.hares.update(this,dt);
  this.fauna.update(this,dt);
  Tracking.update(this,dt);
  if(this.drops.length&&this.seconds>=(this.dropCheck||0)){this.dropCheck=this.seconds+.36;Quiver.settle(this)}
  for(let o of this.structures)if(o.id==='fire')o.life=max(0,o.life-dt);
  const sign=this.bear.step(dt,this);if(sign){note(sign);this.voice.theft(this)}
  let event=this.e.step(dt,this.trial.weather.temp<=0?0:this.trial.weather.rain);
  if(event){
   if(event.type==='collapse'){if(d(this.p,event)<8)this.voice.say(this,'danger',16,5);this.rebuild();this.cove.items();this.cove.ground();this.trial.note(event.msg)}
   if(d(this.p,event)<14)note(event.msg,event.type==='collapse'?'collapse':'splash')
  }
 }
 cast(hole){
  if(this.rod||this.hunt||this.task||this.swim||this.p.climb||this.jumping>0)return;
  if(this.shelter?.duck)return note('从棚口出去，再到岸边钓鱼');
  let t=this.trial,p=this.p;let check=this.check('fish');if(check)return note(check);
  const ice=hole||Winter.spot(this,'fish');
  if(ice&&!hole&&!ice.ready)return Winter.chip(this,'fish',ice);
  let dist=ice?d(p,ice):7.8,q=ice;
  while(!ice&&dist>2){q=at(p,dist);if(this.e.height(q.x,q.z)<-.42)break;dist-=.5}
  if((!ice&&dist<=2)||(this.cove.wide?!Basin.within(q.x,q.z):abs(q.x)>92||abs(q.z)>92))return note('面向开阔水面再抛竿');
  if(!ice&&Winter.hard(this,q.x,q.z))return note('远处已经结冰，到水边再按 F 凿冰');
  let index=this.cove.wide?Basin.sector(q.x,q.z):clamp(floor((q.x+99)/22),0,8),fish=this.cove.fish[index];
  let rand=Land.seedRandom(this.config.seed+this.fishCycle++),wait=2.75+rand()*4.2+(t.has('tackle')?0:2.3);
  if(ice)wait+=2.4;
  let bite=fish>0&&(!this.catches||rand()<.49+.047*fish+(t.job==='angler'?.12:0));
  this.tool='rod';this.moving=0;this.rod={ice:!!ice,dist,q,index,wait,bite,kind:this.fauna.shoals.pick(this,q,index,rand),t:0,phase:'cast',elapsed:0,duration:1.18,ready:false,pitch:p.pitch};this.page.fish=true;this.plan='';p.pitch=ice?-.68:-.205;Sounds.effect(ice?'equip':'cast')
 }
 hook(){
  const f=this.rod;
  if(f?.phase==='wait')this.reel(f.ready,'提早收了线')
 }
 reel(hit,msg){
  Object.assign(this.rod,{phase:hit?'reel':'miss',ready:false,elapsed:0,duration:hit?2.6:.9,msg});
  Sounds.effect(hit?'reel':'miss')
 }
 fishing(dt){
  const f=this.rod;f.t+=dt;f.elapsed+=dt;
  if(f.phase==='cast'&&f.elapsed>=f.duration){
   f.phase='wait';f.elapsed=0;
   if(f.retract)return this.reel(false,'已收线')
  }
  if(f.phase==='wait'){
   if(f.t>=f.wait&&f.bite&&!f.ready){f.ready=true;Sounds.effect('bite')}
   if(f.t>f.wait+(f.bite?2.75:1.3)){
    this.reel(false,f.bite?'晚了一步，鱼跑了':'这一竿没动静，试试换一段岸线');
    this.voice.emptyLine(this,f.bite)
   }
   return
  }
  if(f.phase==='reel'&&!f.heard&&f.elapsed>=1.89){
   f.heard=true;Sounds.effect('land');this.voice.catchFish(this,f)
  }
  if(f.phase==='show'&&f.elapsed>=1.08&&f.elapsed<2.18)this.voice.showFish(this,f);
  if(f.elapsed<f.duration)return;
  if(f.phase==='reel'){
   Object.assign(f,{phase:'show',elapsed:0,duration:2.95});
   return
  }
  this.rod=null;this.tool='hand';this.p.pitch=f.pitch;this.advanceCamera(0);
  if(f.phase!=='show')return note(f.msg);
  const a=this.trial.act('fish',{...this.context(),species:f.kind});
  if(!a.ok)return note(a.msg);
  this.cove.fish[f.index]=max(0,this.cove.fish[f.index]-1);
  this.fauna.shoals.keep(this,f);
  f.species=Fauna.nameOf(f.kind);this.catches++;this.voice.keepFish(this,f);
  this.fauna.record(f.kind,f.q,'钓获',true);
  this.trial.note((f.ice?'在冰洞里':this.p.aboard===null?'在岸边':'在独木舟上')+'钓到一尾'+f.species);
  note(f.species+'  +1    ·    靠近火塘可烤鱼','click');UI.save(false)
 }
 advanceCamera(dt,dx,dz){
  const p=this.p,terrain=this.e.height(p.x,p.z),water=this.e.water(p.x,p.z);
  let deck=this.deckAt(p);if(!deck)p.lift=0;
  if(deck&&abs(terrain-deck.y)<.4)p.lift=deck.y;
  this.shelter=Shelter.state(this);
  this.iceStrength=Winter.state(this,p.x,p.z);
  this.onIce=this.iceStrength>0&&!p.lift&&p.aboard===null&&!p.climb;
  this.swim=!this.onIce&&water-terrain>1.21&&!p.lift&&p.aboard===null&&!p.climb;
  if(!this.swim)p.diving=0;
  if(this.swim)p.diving=clamp(p.diving+(this.keys.KeyC?1:this.keys.Space?-1:-.16)*dt*1.6,0,max(0,water-terrain-.21));
  this.under=this.swim&&p.diving>.24;
  this.floorY=p.aboard!==null?0:this.onIce?water+.012:(this.shelter.floor??this.relics?.floor(p,terrain)??(p.lift||terrain))+p.climb;
  const land=!this.swim&&p.aboard===null&&!p.climb;
  if(!land)p.crouching=false;
  this.crouchTarget=land&&!!(p.crouching||this.shelter.duck);
  const first=this.camY===undefined;
  const target=+this.crouchTarget;
  const step=dt*(target?3.9:3.1);
  this.crouch=first||!land?target:this.crouch+clamp(target-this.crouch,-step,step);
  const c=this.crouch,duck=c*c*(3-2*c);
  const targetY=this.swim?water+.21-p.diving:p.aboard!==null?1.06:this.floorY+1.64;
  this.camY=first?targetY:this.camY+(targetY-this.camY)*min(1,dt*11);
  if(dx!==undefined)Ground.advance(this,dt,dx,dz);
  let a=p.a,b=p.pitch;
  const breath=this.steady?0:p.aboard===null?.022*sin(this.gait*2)*this.moving*(1-.63*duck):.015*sin(this.seconds*2);
  let y=this.camY+this.jumping+breath-.63*duck-(this.strain?.dip||0);
  if(this.shelter.tent)y=min(y,this.floorY+1.09);
  if(!Number.isFinite(y))y=targetY;
  const eye=[p.x,y,p.z],front=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)],up=[-sin(a)*sin(b),cos(b),cos(a)*sin(b)],side=[cos(a),0,sin(a)];
  this.third=p.third&&!this.rod&&!this.under&&this.task?.id!=='chip';
  let reach=0;
  if(this.third){
   const r=p.aboard===null?3.73:5.75;
   const shoulder=this.tool==='bow'&&land?.46:0;
   const to=[eye[0]-front[0]*r+side[0]*shoulder,eye[1]-front[1]*r+.58,eye[2]-front[2]*r+side[2]*shoulder];
   to[1]=max(to[1],this.e.height(to[0],to[2])+.4);
   const clear=min(Shelter.camera(this,eye,to),this.relics?.camera(eye,to)??1);
   this.camReach=first?clear:min(clear,this.camReach+dt*3.1);
   reach=r*this.camReach;
   if(reach<.93)this.third=false;
   else for(let i=0;i<3;i++)eye[i]+=(to[i]-eye[i])*this.camReach
  }else this.camReach=1;
  const charge=this.hunt&&!this.hunt.released?this.hunt.charge:0;
  const zoom=this.grab&&!this.rod?1.19:this.steady?0:charge*.24;
  this.zoom=first?zoom:(this.zoom||0)+(zoom-(this.zoom||0))*min(1,dt*13);
  this.cam={eye,front,side,up,fov:1.56+this.zoom,clearDepth:this.third?reach+.2:1.12};
  Lumber.camera(this);this.cam=Roast.camera(this,this.cam);Dressing.camera(this);Woodcraft.camera(this)
 }
 move(dt){
  let k=this.keys,p=this.p;
  const oldX=p.x,oldZ=p.z;
  if(!this.rod&&!closeTasks.includes(this.task?.id)){
   p.a+=((+!!k.ArrowRight)-(+!!k.ArrowLeft))*1.7*dt;
   p.pitch=clamp(p.pitch+((+!!k.ArrowUp)-(+!!k.ArrowDown))*dt,-1.34,1.22)
  }
  let f=(+!!k.KeyW)-(+!!k.KeyS),s=(+!!k.KeyD)-(+!!k.KeyA);
  if(p.aboard!==null)this.structures[p.aboard].a=p.a;
  this.moving=0;this.sprint=p.aboard===null&&!this.crouchTarget&&this.crouch<.05&&!this.hunt&&!!(k.ShiftLeft||k.ShiftRight)&&this.trial.energy>5;
  if(!p.climb&&!this.rod&&!this.task&&(f||s)){
   let speed=(this.sprint?4.05:2.06-1.04*this.crouch)*(this.swim?.62:this.hunt?.released===false?.6:1);
   if(p.aboard!==null)speed=3;
   else if(!this.swim)speed*=Ground.pace(f,s,this.sprint);
   speed*=this.strain?.speed??1;
   if(p.aboard===null&&!this.swim)speed*=this.onIce?.86:1-.09*this.trial.season.snow;
   let scale=speed*dt/hypot(f,s);
   let x=p.x+(sin(p.a)*f+cos(p.a)*s)*scale,z=p.z+(-cos(p.a)*f+sin(p.a)*s)*scale;
   const path=Shelter.move(this,x,z);
   this.relics?.move(this,path);
   x=path.x;z=path.z;
   let err=path.err;
   if(this.cove.wide?!Basin.within(x,z):abs(x)>92||abs(z)>92)err='赛界 · 请往湾内走';
   else if(p.aboard!==null&&Winter.state(this,x,z)>0)err='冰封水道，按 E 离船';
   else if(p.aboard!==null&&this.e.height(x,z)>-.21)err='水太浅，按 E 离船';
   else if((this.cove.localTrees||this.cove.trees).some(o=>abs(o.x-x)<.33&&hypot(x-o.x,z-o.z)<min(.255,d(o,p))))err='靠近树干可攀爬';
   else if(this.structures.some(o=>o.id==='wall'&&abs(o.y-this.floorY)<1&&abs((x-o.x)*sin(o.a)-(z-o.z)*cos(o.a))<.15&&d(o,{x,z})<1.16&&abs((x-o.x)*sin(o.a)-(z-o.z)*cos(o.a))<abs((p.x-o.x)*sin(o.a)-(p.z-o.z)*cos(o.a))))err='挡风墙';
   if(!err){
    const travelled=hypot(x-p.x,z-p.z);
    this.moving=travelled<1e-6?0:p.aboard!==null||this.sprint?1:.6-.18*this.crouch;
    p.x=x;p.z=z;
    if(p.aboard!==null)Object.assign(this.structures[p.aboard],{x,z,a:p.a})
   }else if(err!=='低头进棚'&&this.seconds>(this.blocked||0)){this.blocked=this.seconds+2;note(err)}
  }
  if(this.jumping>0||this.yvel>0){this.yvel-=dt*8.8;this.jumping=max(0,this.jumping+dt*this.yvel)}
  this.advanceCamera(dt,p.x-oldX,p.z-oldZ);
  this.advanceWake()
 }
 advanceWake(){
  const p=this.p,t=this.seconds,aboard=p.aboard!==null;
  if(!(aboard||this.swim)||this.under||(!this.moving&&this.onSurface)) {
   this.onSurface=(this.swim||aboard)&&!this.under;
   return
  }
  let path=this.trail;
  if(this.onSurface&&t-path[2]<.155)return;
  path.copyWithin(4,0,44);
  path[0]=p.x;path[1]=p.z;path[2]=t;path[3]=this.onSurface?(aboard?1.36:.82):1.65;
  this.wakeCount=min(12,this.wakeCount+1);this.onSurface=true;
 }
 frame(dt){
  const t=this.trial,p=this.p;this.seconds+=dt;window.Strain?.step(this,dt);this.move(dt);Winter.step(this,dt);
  this.gust=max(this.gust,t.weather.wind);
  let ev=t.step(dt,this.context());this.passTime(dt);
  if(t.day!==this.lastDawn&&t.hour>=7)this.dawn();
  if(ev&&ev.msg)note(ev.msg);
  if(!t.end){
   if(this.task)this.task.t+=dt;
   FieldKit.update(this,dt);
   const task=this.task;
   if(task){
    Dressing.update(this,dt);
    if(Woodcraft.active(task))Woodcraft.workSound(task);
    else if(Woodcraft.furnishing(task.id)&&task.t>(task.contact??.6)){
     task.contact=task.t+.57;Sounds.effect(task.id==='bed'?'bough':task.id==='fire'&&task.t<task.duration*.58?'stone':'timberSet')
    }
    if(cooking(task.id)&&task.t>=(task.nextSizzle??.6)&&task.t<task.duration-.55){
     Sounds.effect('sizzle');task.nextSizzle=task.t+.83
    }
    if(task.t>=task.duration){this.task=null;this.finish(task)}
   }
  }
  if(this.rod&&!t.end)this.fishing(dt);
  if(t.end){UI.result();return}
  if(this.cove.revision!==this.e.revision)this.cove.updateWater();
  this.render();window.Highlights?.frame(this);
  let ctx=this.context(),water=clamp(1-this.floorY*.31);
  Sounds.update({scene:'game',strain:this.strain,rain:t.weather.temp<=0?0:t.weather.rain,wind:t.weather.wind,night:t.hour<6.7||t.hour>18.8?1:0,water:water*(1-t.season.ice),fire:+ctx.fire,aboard:p.aboard!==null,paddling:this.moving,strokePhase:this.seconds*3.95,walking:p.aboard===null?this.moving:0,swim:this.swim,under:this.under,paused:false,...Ground.sound(this,dt)});
  this.voice.step(this,dt,ctx);
  if(this.seconds>(this.nextSave||9)){UI.save(false);this.nextSave=this.seconds+12}
  this.hudTime-=dt;if(this.hudTime<=0){this.hudTime=.075;this.hud()}
 }
 photo(){
  let canvas=document.createElement('canvas');canvas.width=800;canvas.height=round(this.r.h/this.r.w*800);
  canvas.getContext('2d').drawImage(this.r.el,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.78)
 }
 render(){
  let m=this.actorBuffer,ghost=this.effectsBuffer,p=this.p,t=this.trial,time=this.seconds,lightAt=[0,0,0],fire=0;
  m.a.length=0;ghost.a.length=0;m.pose();ghost.pose();
  this.cove.vegetation?.(p.x,p.z);
  let opts={time,strain:this.strain,gait:this.gait,stride:this.stride,sprint:this.sprint,jump:this.jumping,crouch:this.crouch,moving:this.moving||0,swim:this.swim,aboard:p.aboard!==null,job:t.job,stats:t.stats,pitch:p.pitch,look:this.config.look};
  if(!this.onIce&&!this.swim&&!p.lift&&!p.climb&&p.aboard===null&&!this.shelter?.tent&&!this.shelter?.duck&&!this.relics?.interior(p)&&!this.jumping){
   const c=cos(p.a),s=sin(p.a);
   opts.footHeight=(x,z)=>this.e.height(p.x+c*x-s*z,p.z+s*x+c*z)-this.floorY
  }
  const actorY=p.aboard!==null?.015*sin(time*2):this.swim?this.e.water(p.x,p.z)-1.61-p.diving:this.floorY+this.jumping;
  if(Woodcraft.active(this.task))Woodcraft.worker(this,m,opts,actorY);
  else if(this.third){
   FieldKit.pose(this,opts);
   if(!Roast.player(this,m,opts,actorY))Models.player(m.pose(p.x,actorY,p.z,p.a),opts)
  }
  else if(opts.aboard&&!this.rod)Models.player(m.pose(p.x,actorY,p.z,p.a),{...opts,armsOnly:true});
  if(this.rod){
   m.pose();ghost.pose();
   Fishing.draw(m,ghost,this.cam,this.rod,opts);
   m.pose();ghost.pose()
  }
  if(this.task?.id==='chip'){m.pose();Winter.draw(this,m)}
  let closest=100,hullCount=0;
  for(let o of this.structures){
   if(o.id==='boat'){
    Models.boat(m.pose(o.x,.015*sin(time*2),o.z,o.a),{...opts,aboard:!this.rod&&o===this.structures[p.aboard],moving:!this.rod&&o===this.structures[p.aboard]?opts.moving:0});
    if(hullCount<24&&d(p,o)<56)this.hulls.set([o.x,o.z,cos(o.a),sin(o.a)],4*hullCount++)
   }
   if(o.id==='fire'&&o.life>0&&d(p,o)<closest){closest=d(p,o);lightAt=[o.x,o.y+.36,o.z];fire=.71+.063*sin(time*15)+.027*cos(time*32)}
  }
  this.fauna.draw(this,m,ghost);
  this.bear.draw(m,this);
  for(let s of this.structures)if(s.id==='store'&&d(s,p)<24){
   if(s.portions>0)for(let i=0;i<s.portions;i++){let gap=(i%3-1)*.33;m.oval([s.x+gap*cos(s.a),s.y+(i>=3?.925:.413),s.z+gap*sin(s.a)],[.148,.065,.092],[.64,.35,.17],6,4)}
  }
  window.Wild?.draw(m,ghost,this.cove,{...this.cam,time,season:t.season,wind:t.weather.wind,rain:t.weather.rain,day:t.day,hour:t.hour,seed:t.seed});
  const camera=this.closest('camera',310);
  const capture=camera&&time-camera.last>=22&&!this.rod&&!this.hunt&&!closeTasks.includes(this.task?.id);
  this.hares.draw(this,m,ghost,opts);
  Tracking.draw(this,ghost);
  if(!capture||this.third)FieldKit.draw(this,m,ghost,opts);
  if(Woodcraft.active(this.task)){
   const {o,t,duration}=this.task;
   Lodge.build(m.pose(o.x,o.y,o.z,o.a),o,t/duration);m.pose()
  }else if(Woodcraft.furnishing(this.task?.id))Woodcraft.assemble(m,this.task,drawPart);
  else if(this.plan||this.task&&buildList.includes(this.task.id)){
   let {o,err}=this.task?{o:this.task.o}:this.planAt();
   if(o){
    let id=o.id;
    if(!groundActions.includes(id)&&this.plan!=='retrieve')drawPart(ghost,id,o,true);
    else{
     let q=[o.x,o.y+.06,o.z],c=err||this.plan==='retrieve'?[1,.39,.19]:[1,.82,.48];
     for(let j=0;j<4;j++){
      const v=t=>{
       let u=(t-.5)*1.02,x=o.x+[u,.51,-u,-.51][j],z=o.z+[-.51,u,.51,-u][j];
       return [x,max(this.e.height(x,z),this.e.water(x,z),this.e.water(o.x,o.z))+.095,z]
      };
      let start=v(0);
      for(let i=1;i<=6;i++){let end=v(i/6);ghost.pose().pole(start,end,.014,.014,c,5,8);start=end}
     }
     if(id==='brace'||id==='roof')campPart(ghost.pose(...q),id,c)
    }
   }
  }
  if(!capture)window.Strain?.hands(this,m,opts);
  this.r.buffer('actors',m,true);this.r.buffer('ghost',ghost,true);
  const env={time,season:t.season,indoors:!!(this.shelter?.tent||this.relics?.interior(p)||this.e.inspect(p.x,p.z).roof),crouch:this.crouch,hour:t.hour,rain:t.weather.rain,wind:t.weather.wind,fire,lightAt,under:this.under};
  if(this.wakeCount&&time-this.trail[2]>2.35)this.wakeCount=0;
  env.iceHoles=this.iceHoles;env.structures=this.structures;env.hulls=this.hulls;env.hullCount=hullCount;
  env.rings=this.trail;env.ringCount=this.wakeCount;
  if(!this.swim&&p.aboard===null&&!p.climb)env.hiker=[p.x,actorY,p.z];
  if(capture){
   camera.last=time;const actorLength=m.a.length;
   const a=camera.a;
   if(!this.third){
    Models.player(m.pose(p.x,actorY,p.z,p.a),opts);
    this.r.buffer('actors',m,true)
   }
   this.r.draw({eye:[camera.x+sin(a)*.32,camera.y+1.4,camera.z-cos(a)*.32],front:[sin(a),0,-cos(a)],up:[0,1,0],side:[cos(a),0,sin(a)],fov:1.27},env);
   if(!this.third){
    m.a.length=actorLength;FieldKit.draw(this,m,ghost,opts);
    this.r.buffer('actors',m,true);this.r.buffer('ghost',ghost,true)
   }
   this.memory.push({src:this.photo(),day:t.day,hour:t.hour});if(this.memory.length>6)this.memory.splice(1,1)
  }
  this.r.draw(this.cam,env)
 }
 project(o){
  let {eye,front,side,up,fov}=this.cam,v=[o.x-eye[0],o.y+.42-eye[1],o.z-eye[2]],z=dot(front,v);
  if(z<.2)return null;
  let x=.5+dot(side,v)*fov*.5*innerHeight/innerWidth/z,y=.5-dot(up,v)*fov*.5/z;
  if(x<.065||x>.935||y<.08||y>.88)return null;
  return {x:x*innerWidth,y:y*innerHeight,node:o}
 }
 hud(){
  let t=this.trial,p=this.p,ctx=this.context();
  const html=(id,text)=>{let el=document.getElementById(id);if(el._val!==text){el.innerHTML=text;el._val=text}};
  html('daytime','<div><span class="date">第 '+t.day+' 天</span><span class="clock">'+hourstr(t.hour)+'</span></div><div>'+icon(t.weather.temp<=0?'wind':t.weather.rain?'rain':t.hour>19||t.hour<6?'moon':'sun',20)+t.weather.name+'　'+t.weather.temp+'°C · '+(this.cove.wide?Basin.region(this.p.x,this.p.z).name:'寒霜湖')+(this.onIce?(this.iceStrength<.14?' · 薄冰！':' · 冰面'):t.season.stage?' · '+t.season.stage:'')+'</div>');
  let angle=(p.a*180/PI%360+360)%360,compass='',labels=['北','东北','东','东南','南','西南','西','西北'];
  for(let j=-4;j<=4;j++){let value=round(angle/15)+j,index=(value+24)%24;compass+='<i style="left:'+(50+(value*15-angle)*.86)+'%">'+(index%3===0?labels[index/3]:'·')+'</i>'}
  html('bearings',compass);
  let stats=[['hp','健康'],['energy','体力'],['food','饱腹'],['drink','水分'],['warm','温暖']];if(t.oxygen<100||this.under)stats.push(['oxygen','氧气']);
  html('stats',stats.map(([id,label])=>'<div class="gauge '+(t[id]<25?'danger':'')+'"><i style="--level:'+round(t[id])+'%">'+icon(id,20)+'</i>'+label+'</div>').join(''));
  FieldKit.bar(this);
  let goal=!this.page.shelter?(t.bag.wood<3?'按 2 伐木，或拾取落木':this.check('shelter')?this.check('shelter')+' · 按住 Q 寻找':'按 B 选三脚棚，找平地放下'):!this.page.water?'到岸边按 G，备好饮水':!this.page.fire?'收集散枝，用 B 建火塘':this.meal()?'到火塘旁按 K '+names[this.meal()]:!this.page.meal&&!this.page.fish&&!this.page.hunt?'按 3 狩猎或按 4 钓鱼':!this.page.ate?'按 I 吃顿晚饭，恢复体力':'回棚下按 N，睡到晨检';
  html('tasks',(t.mode==='race'?'<div class="matchCount">在赛 '+(1+t.rivals.filter(x=>x.alive).length)+' / '+t.players+'　<kbd>Tab</kbd></div>':'')+(this.guides?'<strong>'+(t.day===1?'入夜之前':'第 '+t.day+' 天')+'</strong><div>'+(t.day===1?goal:this.structures.some(s=>s.id==='shelter'&&s.tier!==3&&d(s,p)<5)?'在棚外按 B，原址加固住处':'每天早上 7 点体检')+'</div><div>杆材 '+t.bag.wood+'　柴 '+t.bag.twig+'　饮水 '+t.bag.water+'</div>':''));
  const h=(k,s)=>'<span><kbd>'+k+'</kbd>'+s+'</span>';
  let hints=this.rod||this.plan||this.task?h('X','取消')+h('Esc','暂停'):(this.marks==='off'?'':h('Q','寻物'))+h('L','动物志')+h('B','建造')+h('I','背包')+h('M','地图')+h('V','视角')+h('H','帮助');
  if(this.hunt&&!this.hunt.released)hints=h('X','取消蓄力');
  if(this.rod)hints=(['cast','wait'].includes(this.rod.phase)?h('X','收线'):'')+h('Esc','暂停');
  document.getElementById('hud').classList.toggle('fishing',!!this.rod);
  html('hints',hints);
  let near=this.nearest(),title='',line='',extra='';document.getElementById('hud').classList.toggle('third',!!this.third);
  const aiming=FieldKit.resting(this)&&this.tool==='bow';
  document.getElementById('hud').classList.toggle('aiming',aiming);
  this.relics?.survey(this);
  const posture=this.relics?.interior(p)?'旧木屋 · 可过夜':this.shelter?.tent?(ctx.shelterTier===3?'泥石木屋 · 隔潮保暖':ctx.shelterTier===1?(ctx.tarp?'三脚棚 · 遮雨，四面透风':'枝叶棚 · 久雨会漏'):'枝木棚 · 避风挡雨'):this.shelter?.entry?'低头进棚':this.crouchTarget?'蹲行':'';
  html('posture',(this.shelter?.duck?icon('shelter',18):'')+posture);
  const meter=document.getElementById('charge');
  meter.hidden=!this.hunt||this.hunt.released;
  if(!meter.hidden){
   meter.style.setProperty('--draw',Math.round(this.hunt.charge*360)+'deg');
   meter.classList.toggle('ready',this.hunt.charge>=1)
  }
  const working=!!this.task;
  const hud=document.getElementById('hud');
  if(working&&!hud.classList.contains('working'))document.getElementById('toast').classList.remove('up');
  hud.classList.toggle('working',working);
  hud.classList.toggle('closeup',closeTasks.includes(this.task?.id));
  if(this.task){
   const q=this.task,u=q.t/q.duration;
   title=q.id==='chip'?'凿开冰面':Woodcraft.active(q)?Woodcraft.stage(q):names[q.id]+'中';
   if(cooking(q.id))title=u<.2?'架上火塘':u>.81?'收起'+names[q.id]:u>.29&&u<.41||u>.56&&u<.69?'翻面':title;
   line='<div class="track"><i style="width:'+(100*u)+'%"></i></div>'
  }
  else if(this.hunt){
   title=this.hunt.hit?(this.hunt.deer?'命中 · '+this.hunt.deer.zone:'猎获 · 雪鞋兔'):'';
   if(!this.hunt.released)line=(this.hunt.charge===1?'已蓄满':'蓄力中')+'　·　松开'+(this.hunt.source==='key'?' E ':'左键')+'释放';
  }
  else if(this.rod){
   const f=this.rod;
   title=f.ready?'浮漂下沉了！':({cast:'抛竿',wait:'等鱼咬钩',reel:'收线',show:Fauna.nameOf(f.kind),miss:'收竿'})[f.phase];
   if(f.ready)line=h('E / F','提竿')
  }
  else if(this.plan){
   let {o,err}=this.planAt();title=names[this.plan]+(this.plan==='retrieve'&&o.id!=='retrieve'?' · '+(o.id==='shelter'?Woodcraft.title(o):names[o.id]):'');
   let soil=groundActions.includes(this.plan);
   if(soil){let info=this.e.inspect(o.x,o.z);extra=info.label+'　挖深 '+info.depth.toFixed(2)+' m　水深 '+info.wet.toFixed(2)+' m';if(info.risk>.69)extra='<span class="danger">'+extra+'</span>'}
   line=err||this.check(this.plan)||h('E','确认')+(soil?h('1','挖土')+h('2','支护')+h('3','加顶')+h('4','回填'):h('滚轮','旋转')+h('R','距离')+(this.plan==='deck'?h('T','高度 '+this.high.toFixed(1)+' m'):''))
  }else{
   if(near)line=h('E',near.text);
   if(['arrow','collect','skin','butcher','salvage'].includes(near?.id)){
    if(this.swim)title=this.under?'水下 · 氧气 '+round(t.oxygen)+'%':'游泳'
   }
   else if(aiming&&!t.bag.arrows)line=(this.marks==='off'?'':h('Q','找箭'))+h('I','补箭 · 已用完');
   else if(aiming)line=near?.id==='hunt'?h('按住左键 / E',(near.o.kind==='deer'?'白尾鹿':'雪鞋兔')+' · 松开释放'):h('按住左键','蓄力')+h('右键','细看')+(this.marks==='off'?'':h('Q','寻踪'));
   else if(FieldKit.resting(this)&&this.tool==='saw')line=near?.id==='chop'?h('左键 / E',near.text):h('左键','靠近树干伐木');
   else if(FieldKit.resting(this)&&this.tool==='rod')line=h('左键 / F','面向水面抛竿');
   else if(this.swim){line+=h('C','下潜')+h('空格','上浮');title=this.under?'水下 · 氧气 '+round(t.oxygen)+'%':'游泳'}
   else if(p.aboard!==null||this.nearWater()){line+=h('F',this.onIce?'冰钓':'钓鱼');if(near?.id!=='water')line+=h('G','备水')}
   if(!near&&!this.swim&&p.aboard===null&&this.structures.some(o=>o.id==='shelter'&&o.tier!==3&&d(o,p)<4.5))line+=h('B','原址加固');
   if(ctx.store)line+=h('I','存取烤鱼');
   if(ctx.sheltered&&near?.id!=='sleep')line+=h('N','过夜');
   if(ctx.fire&&!this.shelter.tent&&this.meal()&&near?.id!==this.meal())line+=h('K',names[this.meal()])
  }
  if(this.grab&&this.fauna.look&&!this.hunt&&!this.rod&&!this.task){
   const {kind,state}=this.fauna.look,seen=this.seconds-this.fauna.hold>=.39;
   title=Fauna.nameOf(kind)+'　·　'+state;
   line=Fauna.policy(kind)+(seen?h('L','已记入动物志'):'　·　观察中');
   extra=''
  }
  html('focus',(title?'<strong>'+title+'</strong>':'')+(line?'<div class="hintline">'+line+'</div>':'')+extra);
  document.getElementById('reticle').classList.toggle('hot',aiming?['hunt','arrow','collect','skin','butcher','salvage'].includes(near?.id):!!near||!!this.plan);
  let risk='';for(let c of this.e.cells.values())if(c.strain>0&&d(c,p)<6){risk='土壁正在松动 · 加支护或离开';break}
  html('notice',risk?'<span class="danger">'+risk+'</span>':(this.guides&&this.seconds<10&&!this.plan&&!this.rod&&!this.hunt&&!this.shelter.duck&&this.tool==='hand'?'W A S D 移动　·　C 下蹲　·　滚轮切工具'+(this.marks==='off'?'':'　·　按住 Q 寻找物资　·　右键观察动物'):''));
  let markers='';
  const scanning=!!this.keys.KeyQ;
  if(this.marks!=='off'&&(scanning||this.marks==='close')&&!this.plan&&!this.task&&!this.rod){
   let seen=[];
   const priority=o=>o.id==='skin'||o.id==='butcher'?3:o.id==='spoor'?2:o.id==='arrow'||o.id==='salvage'?1:0;
   const survey=this.hares.list.filter(o=>o.dead||aiming&&scanning).map(o=>({x:o.x,y:o.y,z:o.z,id:o.dead?'collect':'hare'}));
   survey.push(...Tracking.survey(this,scanning));
   if(this.relics&&scanning)survey.push(...this.relics.list.filter(o=>!o.taken));
   survey.push(...this.drops.filter(o=>o.surface!=='hare'));
   if(!aiming)survey.push(...(this.cove.localNodes||this.cove.nodes),...this.structures);
   for(let n of survey.filter(n=>!n.spent&&!this.cove.taken.has(n.index)&&d(p,n)<(scanning?(n.id==='arrow'||n.id==='spoor'?27:14):2.9)).sort((a,b)=>priority(b)-priority(a)||d(p,a)-d(p,b))){
    if(near?.o===n&&!scanning)continue;
    const pos=this.project(n);
    if(!pos||seen.some(last=>d(last.node,n)<1.3||abs(last.x-pos.x)<112&&abs(last.y-pos.y)<30))continue;
    const hoof=n.id==='spoor';
    const detail=hoof&&!seen.some(p=>p.node.id==='spoor');
    seen.push(pos);
    markers+='<div class="spot'+(hoof?' hoof':'')+'" style="left:'+pos.x+'px;top:'+pos.y+'px">'+
     (hoof?icon('hoof',detail?19:14):'<b>◇</b>')+
     (hoof&&!detail?'':(hoof?n.text:n.id==='salvage'?n.name:n.id==='shelter'?Woodcraft.title(n):names[n.id])+' · '+max(1,round(d(p,n)))+' m')+'</div>';
    if(seen.length===(scanning?4:1))break
   }
  }
  html('markers',markers)
 }
}
window.Expedition=Expedition;
window.Field={names,material,buildList,hourstr,groundActions};
})();



;// English voice-over for the entrance sequence. See 美术与声音来源.md.
window.EntranceLines={"pledge0":["再熬一天。一天就够了。",
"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",
2.35],
"pledge1":["天黑以前，我得有个屋顶。",
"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u6JLNHZvjKASKwGkLmhUKUcjZ05bhTNFFQhbUsqNG5H1yFzRlUhZfIDyBJGsMy4pe1tCJHMXVMtsoLaQkIWIWCr3LNkpVFMyOEsqISVMQU1FMy4xMDCqqqqqqgBnGUstVFQRJQqZWeQi//OUxP84xDnwUnsS2JEQaXJULkSIVRCqh9lFfIU2ASfW0iEQpZQ4moTK2Fl2E3NUiVKnkSIm8wqys9DFCUDAJdMkaRBUaNeN5oTkiiIKGBtOLR5YBw3gqi0SiUnaKHdcmIXdZ+S5UUs1qqFCFUTyElFLtg2KtImiI1BohuRUzNnWSJJdQmRNimis3JkvQwTQkTUYoYTJcWfGKRqJEaTg+DRDCyznsyiRTOGmoywibcVDMiJERIkU2UWbl4iTJVRU1KKz0jThTAqSkLlzKKRV1qGmdIYCpAJ5obFkShxFQmEssI1Ly06SnUD8/jJO4Tc0//OUxPE1NDnptEmTiISIQh4ojMGkKIhGi5cwaQolUl2HNKpLqNsoiIqURsPZREJUojYfGV1k9m88cnSZOsfUKiaIQpGkeCeWEE1EoJQWGocyYboBaJo5Ckgkg/URuvMtQX75quZQoF7kak+JI9EEvmCtSfGJKKpSLh+iPlp0lQk7cS5mDaRustQsPxPLWmm6R9auTPZuXdMjkupDtYrRFoQQ6FQ9mBbNDYmiEHI0jgTywgqTIkj0QiueK4vratcmeeWnRdQzhWiVHpKHEaiASywgqTIkj0J5DMEFSfLTpKkqTEFNRTMuMTAwqqqqqqqq//OUxP871DlcAGJYvKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqq//OUxBwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
1.65],
"pledge2":["瞧见那片湖湾没？晚饭就在那儿。",
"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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
1.99],
"pledge3":["别急着派船来接我。",
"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HSVIVEyYIsIRSoGmwqSkQJJMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqoI//OUxPg27DnRjEmSmAybcUE6DqwUECqGMyggdRyZWsjoasstRyFKGByORq1lpGTWVCMpZczKWUjJWscjVmsdDWSqqSajbmlVlk1EbDSFZVU4ugeyiVWLHVEZ4mQlipUouwfJRUVLFi5ATjpMQljp0oRmDQpIipw4XQGzIqISx06ojPEwpIjpRRGwfJSIqcXXYbZRIVl1INuaVWTUnuSVWThPIyVSThPJSVWTUbc0hISx0gRnjSEiIhkYIzBolIiEQh4bFA+JRUQiIRB8QCscEwpEQzVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxOQx3DkENhjS3FVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
1.51],
"pledge4":["一百天？怎么不行？",
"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YgCPMPh4uMp2dnZ5a43P//+7O27mzRpwkCFAZR5hZRZRRZTsacBiCiynZ2uM3/s7O7Xm5/2dn/7tU1NGnAYEKAyjyiygMCKLKtnKLMVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxN8wpDkxbMJM3FVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUu3JH/7MaEGxvl7bR60kJmhbs5FQxzxG9k938C//OUxBwAAANIAAAAANP377v1M3jA8TjpD917Dk0aMGVZweJ0bJZEcOAgBMtr0yhYdxtn9uuVArTCQeQrz8uFgQFIJm54wJCUt6sheUEs6Ki4GyBNZguGwUFgAEorJ0mOIxcAaIkiRicoYmgVFaxhuCb0cmMTC5oUMShaORAwIxPOBcnUYRyixOrIycoSXGfyaRIXaJyBCbChCJyDNUcRrElqIRIRtqMIywYigTJ1EDp1Bvz80hQYnCHnqmeGoIit6BiETBGbKOb69N11ydZBkNQOD3llZWuWaxshZyMpsbJzUx5Dxm0JkSJaYwQaPIB1//OUxP845CIIXHsS3VCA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8qsxWLLCuEdBTrIhyzaJErNKLIvrmyi1BUuij2raYiRUdWmy09Lyaiqmpnx5OAz5kjPnfzVGiYZPD11hqzReqJKltG+3/z9jjUBUBAJpY82dca0jIGfOh2MNPWbhKnhBsy1DygIIyQGiXUzpYRXT9pEo+scbZ9WEq6d9esvd13aS7F5us8UNOElUgOkLOomw2GGXRmrN3qSrWmLT+0Lswmy5T9P0mejZoBPNEkeHeQIg6JhMiqhe0mjCe7j6djl5zZAyy0SMjzvacEa7lJqvELKWSSZjs0o2duNdaJgdGK8U//OUxIMv8+okAMGHdUg6e2SzJ15Z5d4BoJTCjJhyigJBoaRHawUG6QMHtLrqCGFVfYnFBmNZNAx9gL3aSE+bGRoHKiPm6E4SVoYhQzaoDckvK/LWlNX1eZe2mAr9hmV4VbsrRgyAwJLPgPilGoaFTWCpcnFaaiaA1CS8UmsaQua7U7VUmmoVaNEKqgy8PMoUSqKZ9FppKiUujS4RMcGKcsAksp8KL1UvwlJTyo438OijhwE0oxSVox3ehTm0jCfbxZMb6sjrNlvLbBbIybEnS+VZan7f3VYz+cc4i+PT7pGXznbyM/KnY1dkuyO7mf/v//OUxKYs7AIk0sJMvbltLfHdvmvmJfT+hdctcKmFzGAYQmajzjvQ70NULssFo4ZiMg3dh2WynkpsUM7KbMMyjKLU0s8lVoUrmSxMiWeKaQkRqVyaZIQ8fQwWRCqeBZeQVmQgZPCo6ea8YoXYi1XvERsUmViZUhbxJvPJWDKyL0inwqiJqmhhscQsokU8Wf/eSOvKJR6siolZtkQCU/yjm30x6q74+NWSDRtJNZQUSo6qOSojj5v5S53ZzcO2e6q2Zx0ZLKJJqLj5pVV//RHDqryURhJoqqEEbFZKCAWDGwX0AiYMWqS3MwWcLtVtYqW6//OUxNUv3AIECMJNHWPP6uVzXaElwyVY9VkSS6WSqTAAi+eF8DIFSIrUASIZFVElDLNr0MkNSzdkxOGknhV0bFJw1B4pOJLnpeUlWdshMkTcHgFD469kiPkqyc2UR08TbIq1YpYkWPhVRI65r3/JJEqzFIVLil6FCyRPjHLxbUOURHdWRhlbSIuGZoY4iXMouqcNIYskRpC1JUlIm4PFJ08ivpskT5InqkqSKRDPFWVpsrWqoa6rKLBUND5lohOHwyIg8jPEybMVkTIWbZTJSxMQppIzKJWlSykzj0MYrIpMQU1FMy4xMDCqqqqqqqqq//OUxPg59Dm4AsMStKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
2.21],
"pledge5":["最后一公里，我最喜欢了。",
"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RL6KSyrRGilKTRGi0zgqHjJFpwu0RlXxhQWDJM0galImt7svWNkWgcRGCSKcViZFoVFbZpqwe1kANI1wFgU8n27FBy0hZpVb3Q7EYhIi+SQJTCiGmoIVTEFNRTMuMTAwVQZqWVG4NUAw//OUxP87JDIUAMJNeZYi3EKNI4l2k1No4p3UJygRKtk73bDROtcF8zXU4MSQAMwusKTRMWqRtJS4+AkpSwdnyEP30ZgSk1LxeXHJNyNYWYD9Y2cHy8gHsRytiaPtOb6oba+GMx2liUrWstmtbWJxJddo+HJ43RNbUTcaZdCuofQrKJo3UE6DSBhxrFFqIgvuMFjmfZCnMzhcUXVhai0Wb7wUiLJIqfAsIImdVqhhfEzeMF6iR6UuScOx1DHlQ5WTeLowanalKgs2McgMURbg+FBhqNVBCDkiECm6GskXMrqAaduhZZcapXlT0+G6dFC3//OUxOszk+oUVHsRHQDl4CQGipQffbyqsJ3jyFLBkIQjNwKisWmYHz1i4gn3nJNilo+QzJta71oYiUiOvx7rkk91o+utr0zpihPmLDZNLwkntF0Lh8csdtaLi6DUxMb0eqhE5cuZjrS1cvx1EdHzRlGmVcclmD4GxJKRaTIzl2tWXc7SSoJRaQ0RkhCM+Y1KpNyH52AyeZOT0qiKYres0ZEoxcuYsGVz2xWVLUxObdaPjotVOicZPTCdGR9vNPLl0AhFqssnJNggjqtMTE9nFsXrclMJUe0eZd+qYnJMQUmCGhtCfiwCtDpEKGCMoZQ7//OUxP867DnYAMPYhMbg6xeiZCujuIGYZfDLNofxBSRFSYB2H+hiXRqHKVeY37pmVpEMlEZglIipwjJD5lERFSgXEg8GQsCoCg8D4UDZ40hRFipRdh7MoxlGUUk0k01JuaQkQyHhobIBOOhoKjQfGyAnFg0CILAeMFC6BsyiVSTTUm5qNXDNjJ2vNqWuNmpkouLzZ//+M7f/Nk40ossxNQUCgwkCAhYIFjQoFFAYGIBxg4AgwkCAhZAeNCiJxZ8WpI04sQlK0//q1V0iXf//6aocElZMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqq//OUxPQ184D4CnpNOaqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
1.29],
"pledge6":["下就下吧，正好钓鱼。",
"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zNxE/wJhoGjrKFZtJWOtAiywqTZJohFLnkvlaGKcEyV11mKsotjiaEVIlm1WD5KiVFLmYooI2ETJMw2kKiINIYsrLFzy2yWesrAmTQJMQU1FMy4xMDCqqqqqqmRxq2/1mlWDRCcRmVVG//OUxPs3rDnsCmMSvJCk2ZIhlcys2Slm2ZLIzJFMhgiIV3NKqHxSWRvZSmyRHTIqUNKwnBoUjSj4ahSNEKyR1Q+Srek1gpg43LwkDEwkG2UadyrRrXwkUtGjRA8AgsQGkKy54VHXRyV+4NEM2fTxScmkk9CwKjplFOcNQqIlTIWUNRkqk9DBWCJcyiuRCXMyRJmUTaGMipAJgqgJiGbpISzyFgVFm2ditMlImEU0NbJPLQljYpLN4rcYlkYlIm2ckQlDRDBEnOE2SJGSrbFZslWfElVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxPE1HDHE9EmTpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVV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ChE4gZg/SNgisiQjgzpCyw0tqFlYTahZJF9JSGZqasJEYpTi2nSM+QjIBUBVCdZJUK5weUJnyZcQkJX9M6i9JWw0+L0qxdCwnlPTqpJRQEki8zyzpOGh7V111yjSF15aGTLDTyZtPEjc8aWyrVYS9LSL4hgyc1AaXMzxvFmlESjaa0auGVAokysib5bWWbUWRoYSmzVMQU1FMy4xMDBVVVVVVVVV//OUxPI4XDoACsMS6FVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBGGtzWyNxjQYufqJ9yUXmTpHoVSU/bqY3TcIotuAyZVbV4pTHWV4eHp0QZYmi0YP1g0FYikhFJKSvU82VuhKoUmJpH2ZISaVI4KkjZCpNEsdVGia1YEq02YLPtyrDSLWZQRKdrxWlqyj/uLNpXebB8aLbHJsuSofmWprWY8faMoaMBXjFW+/wUWrM3msNcqxwUjqmQtQjmFR7Pqhjc4LKUMcEsYx1JlMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxMMptCohnjJHkQQpgJatfrNilCFSVhEQnQMntIWfAiJYNWhiqhISZE0mKQqKSVDsa1VDloZxqWy3ERwVIkSJpMUilr1JE+KpDuImiFxE1+qhgRBptDUJbcaaEJKRTo6GUnxIX09CkTJilySUkYJbJ2AwUWjW5TVMEiRKtOCktdyJgCgk8sS3KnzzYJAwCymBkjSJyRyyLbzUZdFrRp4JS1ElkcJbRZEoBJfuSS/zzAMAVHJHJepkS4IuauiJrqs0iXFKiJDBclhJZpVEmhrUOYpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqq//OUxOMxrDHlnEmT7aqqqqqqqqqqqqqqqgGapNyCMmn/TCRmRgaf86co4sy1JInGmlFs7Ozu1oJESQkCFAZh8Xm/7lScaBAYGYegtE40op2diyiyij4WiSNKLLKuLz93a8SNOLKKPjcp/+7a5pVZNNJeD4yv5Vw1lZVYsdURsPZld15RWVWKlThdAbMolVlk0k0k0kzhwugNmRUFREMjIeGyAnYfm7jTJMQiIPh4aGyAnPExCWKlVlVlSx0oXOlEZ4mFIiGRg4XUXhOF1U2HkpEQnC9MQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxNcuvDkcVgmTHFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
2.47],
"pledge7":["我肯定会想我家那条狗。",
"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",
1.44],
"pledge8":["我家孩子都押我输。",
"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",
1.61],
"pledge9":["最后那班船，给我留着。",
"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",
1.37],
"pledge10":["火别灭，就有戏。",
"SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMQAAAAAAAAAAAAAA//OUxAAtpCGQ1UlAAYIARCO+HmjFbZQEw29RBFGj1dGjnSiBiwaB4ZTi4ueQDcG58JU2gufBCSLi9uLi7wHANBELAUBYZIdg3D+xQBcG56CifvcJTi4u8uLi9kBwjhwKVLvcEC58IlO9i5+ie7puLvpRYNAaGVLvBANxdkSSz7Le+XF3gXF30RKLFBRJfhBQXeBQynfLPd7hKlE/QhHBoKVL3CI+iZYueQDcP3ipc+3f/90RPd8gG4vCJIueQDcP7AMw9YJAAAQBJfBuI1JGXSdHKypMKUL4stI+X80RCZEboZV7KRn6RxUZHSYzWOU2//OUxCw3PDoM649gAGBKiOS2w8U0Acj9+8V8K4hkspiWuAiQgDCKWABvpz9/lsrn5wdxDoUzUvByJMJlM78rHOMyRsDKaZKhWL7vVzD4niUv+lJ9hy9/uw6jo003q+trmTKYncwqgWrjJn5fn5Ycfv+39Y4h/A4jPIHz588hXS35ZLzKjZoVxKOSGvMNh6/TN/plO+krFjj/0zfcgceUn8r16M/Qjyq213nMUYtahOdZLhzY+EpXVNUvdlbQumVnZIZ4VIQ2RKVCmRUajkd6uLkmlgpZCFIPcxNJJ338Vwzs+HEBx6FyhZBCaM+Umfpf//OUxDI/jAbPH5h5AwuoQcnhoMrnAerKtL6kSxua7OM90ueSEYL+jGU4DLeItCzdLEFZuJt24IfDnXUOOXYQBzUCUjKg2lm2ax38NSMG9qc6TRdshqNJ0HhGUCxhXotdOL2d+9lhq3O3udYPscAvELeOL5QIx/TDt+3ws3u/mvHzqOyRbb3qeHfDeqy9wVHHlZ2OPRR77hd/h3NhbeUnibxNfcSDJJE3AX82kpGeR3CFRxdsiEeJdsUFP37+O5+O7ee+fd/JE3Am1f5v/9az97f376JmfBT8RlWDAEKVcnyBPSabaSsLx9RhhzxJ3Jwv//OUxBY0fC6uwc94AFiw82l8Ge2PJV5qt4mqT5nxjNKUxSmvnP3vV92o/jt0VwVR1RVqIraXu/tZrtd8oHjZDbdKRocX6/Ay5tVFtUSWiKRckelSDwmBDFSxqRrbqwor5jkhMOaSxKz5gv2dgdMTAwLD9LsrlCvjLzD+fMlZPeBAifDbEvGh9/a+qwIG4jyDS71n1BgPK6YMxId1Jumocjpy0yvItIc9Y9dP8x6Syw97pe175zrEH6/pbWt//Pzm2vLXe6/eb4mQAW0CGVwTgd4dZuHugzQgNra5s+qwIbjt9Fxq2b/51WkHEffvLBiU//OUxCc1O7apiHpH7Y+407ySNPujrV3U7xs1HtFhQVY02ay6G8WAvrKywk+20iszKyN8dzfQ50KUV52SGeqz1a91VzUqKJClUUiifvko8Q24AkIFIQSOCMgoJlzBVNhZICWGnojA2SiRnVjbQqQoIl4p5JKUVSXG1B5EBwPhQTEA4qjMKEKbRGL6oKmJoz3hjM2yZqo5qiFqMpXbN2sJm90uelAugVSShUp61Y3QJjpMkD38WJnEjjfK15veAmYaMnEyjFCwgbWVnCDRipgZebsrIgEYD3adJVC5m7LayzOL1IJz/dN3+fGP7Kd6pO5R//OUxDU7O56dgNsNzL3Vyt/I/g1rEadJq15qrdKR6nMvOw48As+nfXytd2B0DTXgVeiA+HmFwM7LWlqTjT4g4KIBfBubqPLBsX+X0lbifU1n1tUKhllC8wajwVDMLRxjU4WTNISx4OSqz68wo00eNIGIMcAljds0OV0IuVo4WvhJ8B4gnpmsfMoKm8C0qMGi6poJCYtkOEeHEJKT7g3LTpXTHKtMuWVMMDgiB7+Nakknmknb3rqnlSvX4RHtQTSEBco1m5IACjMgZRElHSI9QRkMuCjFeIMD2oyRrCUbpw9j12pbH34lWH7llPf+d+kv//OUxCszu6KmQNsFzevpvqX8OZd3Vrbu3bdLdiDvOiydgtWPNPkVC40Nxxs7by1H551cw3BroN9abLCYctRSNMbhEVWunw01a0qlEZwqV95z0/OVrjVmG1DjyZslKiybMP2mN1m963rrFZgtigvJkrzkDi6CLuZdYmFZGhGglLmM5ShHRu3fq2X6kPkiGV1/jc6HFgiPoKYu0URusAihhVnevv+i/erMHLEe7fYWXfW7AN5AAtR8sLUWH0O4QTDQ9MOAcVW6BXxcaRUDuym9lOWomrSVlh/Mf7jUzef5xAl8dgu5IxDTrP4hJ0MwtS5O//OUxD8ue7qhhNPQ3JHW4hopJ0XKziXKOrVd8btFhxVDFVzFYnsBkF1LywkJfQY2pr4njjiuJthsC1qklPDTFXR1TUbU3GwtbCxWSKxSsLMo4PjVVeeoKKaJkWbgkkdJY+RQOw9BaHsCrgtLHEqh1nrU9f///////ftMWVZNA0SPCh02Gs7b1ADwa+bBsEJzN+z2RjatAxWLJTOKTCCQEVUtd2zXpI1erX61qtTZax+tTX9WquOWcpjNLSyR3qaGZZLoZfBFZy2apzL4TWiMGP0slBWISu3LZp3q+F+zcwu2KavZ12zVqUbkzEvXa6vL//OUxGgum9p4BNDLyZaqy2tluGzMzATN2MzGpNGsPlQKXYxtcv/WFDCk2UjBSbPrMftKYzs4iRwFOKgMPDqKwkQPHIHsaAI8qOX///qbqVHmM/UrKIlBf4CuCv4cNhS1ZIBYA5hwBmDDAc5fRmNcnCA8a/LRg42mABAYxKRgcYmNAS/USYkoC2r7KQnTk0LCtlmrGjsPjqWa0GFVZ1GYYtswWVl3Ay9ZCDMCvFtMVRKUvo9Jkq7cf+0fTF76tLaRiOoRDzQwJyaVihoVoVKelu1WX6OrfhhCD5xkQJkKjYVG0wqbRJVCzPxEzz3ztc+q//OUxJAuMqIwJOPQvbOpPvRrzVWltjW6UEow6+F/kgmTpLxuOvb9f19Xot/jHXGmvJeKcpfJLBQEEDDWzgU3M0TOQtDjpiB7XSoFVuYs4z3z0lvUkFVoeuR2WU8DS8yVDGlh3tE4oUTLsaTqtxtkqymKmT4ficYZiydGCcbVSKGlm21EONGV8WgVTXd1JlblGWvmRn14/Sp7GYtUzKaKiDVyKsjLZx6U5dm7nvqqmzWVccuC19Wpxy5LZLPUJ7O5vVSXxjfSJZebSj1UClYn5Slq+z2UlfcK2+3sLgwvkryPyGa3SikcyXbyDGQr+GKZ//OUxLowk/ogKVpIAdmlCcAHgJD5FQAWWQobZcdn5ZhkAg4rXOOc2goSccuumAySWMygBhjZgsBtSFcSfaRxtgC/FTgwQ8JKtCgRiNLCyTEkU5O1+T3EgkSmkv2w1lURp3akDoM4dQFDRTgcusi4mgkIVGA0j6x5AVEaRgVO0ttyzCYDTJ4aCZhqVo0kBSqFd0NMSh6JQpmM3DEOILsHjdPEHch8FSWMn0mQo4vBUiO5bCC4Bis6yrFpSQ0xP8ct24HZw7kUp6fOvQjylbVK7Kw8PqwsmWg3BMR2rtBH2UxGGaWbmGBSqnn1iNcilSUX//OUxNpUlDpJgZjAAJy4fn7HNOxLEoV5iQFZ0b42uJ4HXQwQkNnSsTMZe4DDljOE60E5QDaZy8rKnRfmCpmE3s/5G6e3nXtu5GL3aScldPbh+31vGpswdiRSBqUmYW77qr7iMPONCXXbI2SD4YhyOQC5OuTVyJSd4ZJD1LnN5w7KbEmsydV25bJ6TldvIUCAUBgICs0gGgYhFgYTgGGL4xVKxAGZwTnBPUiqMHtmHDiTFJL67KCzgcAt01sSnVpYCi666aKLHS4ZSi6dEU9l9aR/Vrz7htPh+Il7UL22YLSzsuj0ppnbh/Jrb95QpStO//OUxGpMxDKCX5vAAbgOOxHtNJquvpn/f+X1bVh33Lkruuu48Drnt559yzyq9l+o3fpJprDLEr15vHYoIci7wMgZJavSmj/PVW/jT500stxB+Gn0EUn4g/ELRYQpVSXJKHkW47qCjJGKLv/uWViltU9Hjb7Uzz4+jiKDsvi8zF/uxCWQP9JTShrMOuKgqukuIg4yU0IRUfBJBoFBEXR/vM963vLDG1zet/+efOzmesMKSWU9SWP33Cnp+2MOaqWI/FIROTuVHD87egSrGZQ6j80EZhmWC4jQq3W6nrY3Go4223JGQIitgERpIshN1JOu//OUxBo5lAbiX5h4AssAAACtYihrTZcppVFOIuIpG2AoUPOhiH4AGQM9mNLPTSEIJBCDwTU2h1FEun6lV0UtqCMtSKCVOkwOZ96tyU1fdU+fznPEbn8buZ2RJMwITgr9blnY1WzbZo1aONu2s2/nFf6RdX1fF6ZrFq3RYmpVbek+Y+7OD++t5t/PmeBAvfe6a8z6WDFhsJyqVUvfre9fWIeo1I2aZr643f5xExSPqem8Y1XflbYV9q6O9lZYld11bevfW/GzTcsW1df319//x90iX+NQH1OPgRUAIAm7yrBcKvV2gqZZauQDLk0QqZA4//OUxBYqdBqxVdpYAcGgyRdZ0XKfqy21Z9ZjN/3dmw1H8CwD84Qw2wO7KrtVjjc7B3UmmOjPuNciAVFE8O5yKzHtO+61Gsp5SO8mIF6J1pqdi/+qu3TKD3q0cNHdOcnP8zXzUzVSxy/1uvbcumZe/mp5bTpvnlWt1/U931/y2L+bl/d37t7trphvVdW2+vr//X+vj//4+77us90/NWhNb80JOSM1W90FBA5EFQBjRSJQMTm+nm4CsCcNMWHWYrpWlDzDmDMqaFqJMCRNWKg6013a7Ksni3p5kXTdEjwHzUnJYOJW2O5vFCysZop1Go0Z//OUxE9BLDqMCtPZEK9Ycv5NSsESjY4QKl9LavjBCoMQZHxz8eyYMOd3QUEA+PyuhJFKwC5fMyR4J0PjArLhHYSn2XWw2Vqyerl4sHncZwIbxgzQ0xtIDQcB8MDwzlevmkZ4fltDWLSuHA5icHit4uIiurKiIomhAMRKNMSRSdg0NGxMBh5+02YO2HAmKTsrnaiFGYUO1imh2SyoSDklr1FXNbvc8hXn8OU6X1kS88321lenLVufydiW1Q4ZO1yirzL6AIEkCrECaPJuVRoLphEoPuqgshzd0nOknvnwYtZeY9ktxRMUTP1dPtxIku5Z//OUxC023DaiIHmYOOWWvY5hQIIU30yayk1uq32adHxuYH7Dih+teWLGm+91YmSVOFx6hFdgxY6NwmWVJ7MEx5suOraXPu37FvzjqsHbC9WepFsTp+7TXUFhmIloVtxYsKp6ZFgsvjgVU5eWsxnB2MkF51Wy0dL0C0BgatnbBduhKmzletVGQ+G5ViVDgDQzGHwJbPFQvmgNE11rVdXNPspFK1HOspqHSg6iun9XBxYOz9ehJXz9fZxO27U4QwN0MkOQwIweMLCKHB4pSZqXF5rGjSbTMGcpZaSh8WfkUqw13tdDXt7zrNW4PvyPeckw//OUxDQurDqqwEGTrFCtznJEEGQq8Mw7PyqORN3kkSRpQQ2Mkm6llEb7t7lqH3Tc0k2qbmApq+hrwkGPqD2PKYgmYtTPlblkw8yXNAwqrAwwyu/JtvIyoM2gIxIgYVIDRlCGCQGRN2TIqmWJWkR8RkZAgKGG183rmotYUKLYwUlNBJqNtGHpqJNIl3NqGzkbQRVaeodSV3Q8hpfUNSV5+AqMKojVz6cYPXmVlIuxlYxj5LrJUaNzdZijT/JGtlsfBTtd/KbwdpSE8wSKipw6+HdaMM3OC27mJECOK2pu15I8wuaPPdtGnYe9g6dpG9C0//OUxFwwVCqmwEoY/ZanfrjbYHLuwZQyhq9jOpWI3bvmjTigkj4fHJKLHGBNP3SmWrPn9aoJwSCm8meeJp63azPHSoupkpjRqqIpusHCMqB9srzJDW+w71C8JMOw5R5t6WWKw8VFy59vO27jt/hw5qCiavIk/EnQKdIGnA5kmwYafZYw85RGIMLb+NZCiA+0jzf3TaEIjJrMu/tKm87IJ17crpz1K05Y88vLzLry++sUfOXZa+DHV1zyh+sjWn6qO3vLEcL/LEmLW7sLV8bTF7YcM+2v9Zy+zDqzfvVlLAw01Tcjp6ZEpnkCyN9IWoVk//OUxH0xBC6iIDMNtUYHhyctXYGpBLDSMvlVQ+hqVShUW1BJUHt0zRTPSqhlSB9MKB7eP42VzZ5qXWX4xMOmxTNDNSZg2kBVpWLw0FAhZkOU9Wil3pqsl0NOUVgMCQjMKj0N2mmMyjROM7ZO5nTQzA2pcOTQRUqK1w3t5HoIxoCNajDSCM0E1MmPjYDQwgCCp6Y6LiEMMUFAcEKovbT36lPIq8MTFeDJDOHhycEojjgnBuPMy7FBooKKWewqHQiPlrz88OWI45KPN1HkkWv2altxUdEwXXW09NV1jzWu47h1iIpb1q6Zv2dLi9eLX12m//OUxJwxGsq7EO7QPbFnp12n1KDfdiSXqSminEjgUBpBtlQtyLqH/UYYe67sjuN/jCfb8XTVykRXyAEA44BQaIgpMt4MNsR/MaSaMZDZMeAkaSm4YJDuYPASLAaYBFgaThgYUAiYKDYblFsYBgaBR2DhuLglgHzGALG2gMwXANPOAkD6wuEKv1D2pnlohttoj96zbXEOE1K5uTwuatiDoWO/h7rNvU9b21pVsKdJSqmFMqO2Kf2/t/fyvNZQTyXDIwNDkEKYtUZiEudb75DUQ3RbuQjCSKda6cqUq+/+7f/9qO0lztPpZXnRCB5ewcZE//OUxLov86Ku7uvE+Gs/9M5caUxBTUUzLjEwMFVVVVVVVVVVVYAAA65WdhH8rPut0JBaSMio1DBQNSgZ2Wtg7lpA4UNDQCjo6jHk3icBsS0Iqz6L+/ui7UXrbXEaHJWlVdC0+tEboMydjwSQHkn4Tt9d3izmWpksmlBcND8IBYsebdRzN/PddenffKxyOHVLpvQlEEkQhw7qF6avSKpXaKbi5+5o8ZUT3RkXRcS9z3//d///////+98zHX/fpSJRRGNLZiTiqU4uzTxeBHPhYxq7SOvGAhlKBoUXTvO2IX804ySmLviMwWTuKVKoCQq6//OUxMsrxAKp5svQ8ADeDq0iBqoyoNNYdUHjRhUMBCJkcQcoXiSGB4A6YiAMEh6CXIpGBO5StihdmJq8gSVtWlkfYLKZYKgC6hcww4gQAGqT8P0sVlD+OlIrIcOzU3KCIZSIwLiwv0C1zWiZeR38lqQrUrF3uLW1aQ4l7sjtEHA/J+xPkSwsKtQKdiKNS0XapeJFA0gK+jv/dzcPUX0lMH6y/XUvOk309Vfpx8XzX///P825FDUayGsqd/pGKmECEUBoHAR2WQKDAWDioQkUoVERxpoBUs0KTEFNRTMuMTAwqhBw35okJEmIYaqBsH9m//OUxP85m/KMANPRjABBU1IYAld7hRd44ABlQlU0MLCDTzvJbp/SVhJhlgpVvRodFhSA7CGMRf3Hoh425W1a3JO7ecXiE8ZXgR8dDE0ihezyS7bYa5vZlbxtzACLJAmCJUaDiqSP46fR+EslPwqNzbulS8UZAKVgTSnjMCW0EvJiRBqRlBdaWdsPPb33n9ImHeArxDXhDwjNIq1hCQYs7YfNi+E82vD76///9/Kyof+5QlWff8zI+jaoiJyMuKQywqTIjkRLAkamos6DUpbSVVXcFVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVYQDI7ya//OUxPE1LBKgDsvTDU0ScHE3AXmHHfJq1XfDDxhyAQRqbcDSqfeIkIq56V5sVml94SprgAmLBWWZyqAN2U9DrAzbRh+HJOwKRzhofEeJxjkOQQ14oCpUqnYm+G+npncPblmG4vNs71RninKseo+LelsZ+/OZndI9eLJpWyEhI8KOCxJG5EPa0UWJ7RJSR+HdMvc602mb3fZnik0LJmWgWjdUa54GinCbJ/M7vjfP8iG/9TcM3hnnaNaHpV9tiZzpWEKbIqLy8wrK2zaOLy1k+pUZHcjXUyAkTAQEuDxF8Qq1KHLhg1iEVhCZOu3NIFU0//OUxOgy+/KpRsPNMRWMZIOlwQiEkWzkomNvYFgjqtxEQJdSuh0akgFg5WCMm2EnRj1ZjDBbkODs3LmMViCtjJWDqBqvYYwxOliLkGIFGFADgRN+RLDsYk7fq2XliMMZjWkkkX0VVAaBMiYE9TztWE6t22SkaNNJV9l9EzGUD92hahF3RisPdnUqIYYMiFbN5meztsBXRqLiG+nxFXLC8ZbsHS5Gdr5nqm8vt1PnP/W/u37mzDvHo1ckkIT+Q1H9nWR8nIQNCICKJFoyQst6yOYXpIa5ROOgbUMc8VAIp0tGyFUwZUo+YfGYCZpVBpoU//OUxP88S6qMANPNjCxMYDAgsNAHoxADTKLHNXpISK5mWPix5FgaLAowYAwUCy1ZhIBqMAAAAIBFQABUBhABBwAMBA8rAzemAQEHAcZAphQBhUBEoPMSCcwiJzAocMYJUQC0Lg4w2AyY3CwKJhOYjCYJNCqYUIMNdf4ageE5jNhcYIWHQCEFqBECgKcpdjtIiNBCgjQnKT1Y0lUTCJlgJAmCVGViFrkHWuRZeT1xFzZ6GqeVS6XRCPvpGoAcKTLnSAnBUBmK/WaRh8ZZFZ+rSvUqPeeTl2pkZDibtjAQ0wFz+hHSrDI+Hk7PVVvysSx7//OUxPBTVDp4BOZZUNmyEXTlYSTGE5PCap6Zr0F7MXyKePzhcjKwhk8eTsoMJSoV3qI0iyhcrZaeOHQ0F0sDif2ffuzgkHRPWG57BHEueX7ITDy4TrY1GdN65eC2ZM5PzOUmepmzv2fbyFUw44h+Fq8gAREWH7DYKKRRMN6CzDTI/qTDmMxE0ZxITRClByVKEwAlDFFQEAXlEBRVy8gUUYim2Ciz9g0HXwCocGBSUMbAQIT5vUJrh6A4zPcBDR0onAHOjb1QwGloCGpokICkGEBg4cgeg6XUkYpIE6OIxhXCrVJcIK2ijGDqN6ILYJsG//OUxIVMjDp4BN6efBG4RRJ2ZvMgynORbVTpxjMLCzKhAXTyUgn6q0kYqoJ4pFIcOH8Rw21KmaDJOxZmbz12ornVeAtpk0S95Qt63samHKnmUsTqIpojixTXiVzq0bd48ldY/+9+n3inpFkV+m5crk8IsrPH0q06eKWbWWZ0q2Z4k3jUfMh3pydE4jyyxol5Xe4em60Zr8I6ct6rmfagzR8RbSyXY90c+yRIMaz1zgSqNj2yuTEst6OiqkVXeMqQhoCMAYCqEogmel5EcGJjZ/bMlkaKwhEKAAYMQZsGgafSyy8TYkGFC6dFaDEq2ePA//OUxDU5I6KEAtsRpo+qVLMVwgiAQCAjAyIyM6I0gzTg4xEkMbCTAwYkEDFUEYAkBZfQuMYGAItLpeSBI44suic5PSaVYWZbK6WninwDavQOzGhY7QSCf9xlu9+c9po+jYaZPmxPFwlgsfKTvh3OHlf/jV7/VbvUvEUgVsShE0/JwociFDChrSlI2nMrp////7acbMLMMOyYm2GJDGrZZCKUho0RZQxLsYMG0Szww6m7C0tCanPom/IoO3Eqk81PxARuUDi4rAwQPPW9HWY0XCgABmVOBQFCai4JtGelp1aptR/vFwzkBRJYRUIjacyJ//OUxDMtM6KcDtYQlShhkAmrLVMwcxlQpf1U8DLLX6Hd4oxp5tCxCrDLF5M1J5ww0aIQgiosI5FkTKOy6/1KrXYZGjDrSpH8/cLxfEPeINCEU5quP4s2bUaXwa4uph03Jd3K///////P3/cXcqz8RJTSYjJAvA4eUsQtOq8evV4iedFe0PCuPDX3x0U/VHJM6U/YKElBDg4iqwGHZ6byQsEY3glXJ0A8meqQ3XI6/j9MjdqGl4WX0VysAOjpEgiVmKPgGRWUIC3lBoalrkORFoxPYurVApgsETeRQTAu8NxJCRAOgegO2//n/oQkwFAM//OUxGEms66gDsjFWMeNbP8/nKVWnmZ4g75Gq5EyrbkPQYtZI2X////+3X/uwQMKBGdUcEiMpuXfDmYUgKgUu5V6dtaIEFKz9/L+i0cYAriIEjDHAE4/pwDSovUz+OVo7Zg2BbkPad2W1qWYbjYIQKilpaJp8MOyzBdTlq5vS+dk01nyDp/FV/ba7Wmb+dahnRhBNGhazXek+/Xa5FYFmZrSuf8z577ht1GHipSqcacxTns72pXyslmt0///9Uu3+6BShkQBhmCkuVXlX9Q3kdgxYsq54ZAZqmKHEIumNSHGCoxmElLmG4LGD6MAAczP//OUxKkkY6KkFsIFVOXc1nAouUAAtBwBF8AoCJABjT5QBADWIW2hSVReJR8OBa8AVh5ozJw8U39jvEBhpsKjRIALBTMrTpJQjPIVGgNUChxia6ZbB1q/cf7K1V1lV+rjnrLuVr+71l3VNnVmIUrc76YrkInJrPrUiNLhjrXao5YZihYWa2+JnwW1t3JJvBIqvDNIq0rs6M9/9Uv1+MtrY616WV+JlYvr/iOp+Y+e/kOQ9qUFR1hyC0wWBsfZQdCzMIIehydNZILa22v//okVUoGx0Eiqr23FFTlHOrXhgTAkGEkFsZIwuZgDglGSQnEY//OUxPo5nDJUAu5Q3eKDWYV4nhj2AlGHwGwYpoQxgoAwmBuDk6IEB4CoCA4A8HAAtwBwDzt/F3TcyxPOgXy8NZdH0TEOo+iShHESFXCVCXBbR0Jc1FgS4VUzEoHkZDyC7iWkoajlTMTB2U70TqBvddNFFnPqTJEkDJE6gS11mtkTynUunumqSTrRMD5PNpgmxYhSRWtNSlIqqtsl0kklaKV0XSMUrLRmNS0VJqVW5lRRPGCJgXWZS3WySVTrda2VtW2j2Uqp1XS5+tSLtb72S1Pp5wRNeb51mxj8uEHDbLKZXK/JuHX5GTEkSacBzZ1M//OUxPY3ZAo8A15oAwPpjTjLmlUxWY6IqBiVkbmTUEcYaAdpgvANmPWC8YEoD5ifglhgHRhYAQugtFEodF5xLGBFxrkCfIYDLuGNERMaLJvAgAa48paOEDKDoMQRFkVWJ9teVG4wVAjBFGu8UFkJCPIOKI1JdPW1F6oJdOCmss5agUGF4TiwjwMUhqUMmc2MO/EqzSoJglYagX8CjCaL/pRoqLdMgAcGgaivV3GvyFezxPK2F4XkgNtn4UIiBCPMyBNGFL6O7ArqXXTjc/Tfjzna1vkeitNDVvmOGvz1UbOriHIJaG28MRSMXqaC79/O//OUxPtchDocCZ7QAL0lnuLcn2r6vT+qlqRSqGKGXYR63Dj3TERg2WxRuRfgOOA0Cr9HNFwSCNBRPZ0XLZUrQySXUsipbNW/Zsw7T8p7trOtKc4Hr27lixdxk8dnJ5yJHKeVqu60v3doqOvSMUYHTNPjDiRSXu+1+JPxRUk7IInbalcwAAyZgQAlR8dQpWZqOaRkC4zfFhUZBMqRV7aDQgGrDrx8p7mWLvuKxN4HBBwhhigACAhAjGoAjiAEzTw4ctXBjdQw0SKhyGVO35N0Y4iDBAGgQEWDtFNEynuaC+Vq1KKdWdSbLGiKWR96n2hN//OUxGxMvAKd35nIAWiklU/G7k9axlLwMsbo7q6wuHftxaXSB25fvU5QTE1USCAxA8uhIex1HTgeou1n9LYoK2ruMct9vWeZWvcCdkM/DjfyyNp8Q3k7Eltxujn+ZwG3ealTdqt+7dpb2eGNFFq8Ap1rhfuMPhAq616q7uRZyLK6IzGKWktR+NWs7V+0+9PTSTVJnazq/z/q0v/y5m0962JyNwIRL5l/8pI1yzKWtxeG6aHJ69br28rkon7edWzZpZi5R1ct5/hzLmOerlqpGV9qeTYO0JpgESAI5Ls0gEqozPAAKQOplBfoxRQcCMEa//OUxBw1jCqUA9qAAf0qPeGDV8WD0q720dtTQrCUxPYA+ZBfsZkUgGVIsMwRYnBtk6LGTpIlYzG+YEkRES0MUGAfmT5uaF02TQQL8xMkTJjA8dKxoWER0HBFAuSRAVZdH2OAqizDMji+NUni4MkWEC01FaCaDKSenXoejZ0KzRkFHDAyNVOmYHTJjM4cOnCCnzQiRNOpUnjzHltWj/b//psgtRmsxczLjKW5staaHXektt9FfrOe39S601qqczUxhZBlqNJ7DVUNdWQzIpQbM+gxIXEBqZ0BlAabWrGTgRpX4bedpJCyWo+j1DhADMuY//OUxCg5TDqMAt5M3CqDTYYq1sRjpeoDQEUYlaszSsZE0uXPakFm4j7O2+Uw4NNCLbhwJQKAuKYI4NCbqjUylurKHylcXlGNLR7szFmpyURGbiS8i1CKy/2UoUOO+sqiL2VYBp6s9OzFWltHWg/KKV6+NnZHuzQyw4WiziK1MkSa15T0+U7EgYKpODrOaNHHxf/3///////9v/vamZJNZ2HVpAKoxtub1iEHps9S7///40BLZ/37d6zczCzUUOxZE2VYWgRRI5e2xSoLxyl/hrOqkYj0l8VWpE4C4Y1wJhBx6AQMMqCO6JZIJLWyGBFv//OUxCUzxDKUDNPRFTMyQHtYQSrmFCClJhwkscph8glau0ebtVQVO8y5sDHDUfb3JkYYTQSoL4H+LSA6HOba52qIsWzuXyMzYtNahPUOoVwnhFoFRXbXB5u/pW+meNlXQQDw/NLaKVZK3ECpZoUoqTBogRZ6TFRXM3ETz8qQcHINbCBA+GjLihNH/+k///8RdW6slcq8c/+ytS1F8xf8//z4nus8YrnwNscsxetccXrFqsqsMSSLRSlZVEsgvk9b1LRmtdKY4OxbIbzqEgzoAd0IhIBYAnJCkXm7Awh75UGM3SUuDPF22XYJ1PBU8z+S//OUxDkqu8acBsvG+Dt08vb4z+NuO65pHkc49I+9v3zJZkXLxWsWn9NsjgojkPJVKHDvEsXP+q+PvOcjxcMZ2Z+jjqYt4IMr6s1pnVn5T//+u5nG8qSQ68y89UzzpmlOE+HiqSpZ5f/tJS58WzP/yJMQtUox2Cg8nPqxag+fKyS5mwAMerCHcPO8LLUzyQiNDSQ0LN2JkYZEcePMMCwxH22NERgkZICs0DAZNBJkt+x6cElQnOjF8lmPk1YyuWJr/f7qNcgPR4FZcCO5qsQ6vrLc+oiIqckn5Z+uKRSB187VQv6ZrImWwIMUdXAqZwFn//OUxHEqJDqYBtMG9JJ/5fT//up/FaeatzqqpKX/50p5GQE7NKfnn5T/51flKkZeVyz24H945tJ/C47eZwzzu1ItTUFVTEFNRSlQpxyZPhDyNAJfCKahHFgH0igYhejZfNzidZwrxLVg3XGZuYrQXskxCnNwzCVOpZM8jytYVAzoWdmrHHZvvncmvlqprztLCodnVhGeRUIajkd6f7csrnPkUWGChBjrVlepC9tLdJmIPE0MUpS1oy1V2mRpJ3diNb+WyrAbp/m21nYL+9ENhdltMIVcoFGgZGjJIzP4mYxSdzMw8MDFQ0kczMSYOjEk//OUxKcio6K4VnjLG8SrYzmTQSBTGJKMKAIygPTEJGM1AcwMJTGg5LgGFwtLW7tcdJ7GfN+rK5EnqT0vgp14BfKPOtL52MRSchu1AGPxuIP2sBZY7E0t18AEBQ6zKXSFrT7zlpXzYWhNJZpArs3Kme+jaIhCoKxtlLBphG1NJSJyS+fIhkFTwqCpgmODqByVuZSbVN5nh8llThU3ZcmyajVYqZeafp0/Vf7Wr+oaM0Ojw9KE4xw4IYkwoajmxF1Q9WGwxI5rp0p7n06/CGp5wEsz/zy3FEQgkLQlQTpMQU1FMy4xMDCqqqqqqqqqqqqq//OUxP86+6JsAOJRqaqqqqqqqqqqqqqqqqqqAoH5S5TMoMqECKgmaMfVMYJMaqIAwHFDg8xeIy4owQVEUrBphlsEi14M+asFJshROrGX0bkTCtl9Dsxt+YfSMt5OWpReZFAHIAlZO7e9FL9FDBKJBBB0IhOKmLtjaZGP7LNIHytfvOxuXRqtB8jWqBHt3bHI80+Igq/csRYpVi49JeK+Ch898XN/////987KOi4cVqI5OViN9HUf3VPdaxC3f/z4nvn/mob6rSnhJcqiELekHOPU2apMQU1FAmwokFiQaFjtVwkKTFwAxQVGgcxM3MYP//OUxNUuFCqIVtMQ1c4AIM4XTglIVBjDgprw1kwATkAzjtceGRVB3y2bE0r2SNo+jgSGYtTU5DUpuZyzVSkypqW5bnaSGHAdyPl91YWsNwZdA8v3es9s1EQQBODc4QgoWD4+0SMXu3olcWg6yKtShw64KIp5HklUNFhc4GpTlDwcgWHlQhcVFnwaOOBYJwnDxA+Gg0OQQxszy7nuQKOh0f///za8sbXHUcEFU1ilsQ1KX1H3utNe62//PJmiXVTHUPdXIpw8jRwcGKLji6EARPPNQhYU4YKIJansC5iSSbQBAYMDD8eaFSmGhJkJ0YwV//OUxPs3tDp4FN4QnIklA5ZEBCj8X/BhyJimKywdERDOB5aXMMg4USgDkm0qaSgpcdFNCll7JIIWo8c61+JQBAb6MLgJVF2iwVW4im5hFsZFGVaonCofhExVi963AU1KJe3WuyWUwl679V1SvrJUnGBZ89NkkRGoVWJVj068pqVK5eGZLclJuaC5bB0LuM4q0pbDEyBzrpnzTfvUvfl//1D7k/BAx6na5G20gJEE14ILJE1jKpM4VYguaNyjCOsICRiTL4PyTEoXl8vt3dXC63f9qVZV+EJsNzsi1Vpeo2yGVUxBTUVVVVUfBVUX5g54//OUxP88DDJ0CN4SvULkGoDrkKAY6aVrCgCVjy9lZMBmI8sphmqpuN6ZRRGViZzeLcc6hZRJSZCcgJARsFIAzjGIQnSbp+CyHuxHAZo/z5TQLApyInBJdJdsm7EdtRGyiNJkYYEZNEkRliDYePkxLpbDJxaXPggVE5RkzK2895H7kfXinn2E02nLxJFR8YJQkkSnJCuRSsKtv/NqMVGbH9////q7l/KjG8kagnlJSbhFeD633plNZfGdlLZOk/ayf/9wy5dRhBl3SLYNf/k2aFnw5CxMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqq//OUxOoze7KIDNPSmaqqqqrAAsAS4kTMXVTeDYRgR81AIuW3Zk/LWVvLzmX2hqiiVyzZd/KE0kueCNTdLQTGWeNDchp/sodxWi9E5Xge7GI5cSAgBXKj1kWolhutS1dqX1U1B9EyHiERgNCJu06o1GGLHzRrhvG0RykEqyak81UpS1bfS3U9/9bGp3nDk1xCho0lk81HeS1CRSd9nZefhldfwqZ5+WcS5kTmCxQoSNXbGQQDFsAI7qDPiE5q7a1pTvCVnAZKQrnYu5/0q+iKHTl7kK6AiEcWLhu05Y9CEmCowgEmHOGxONJNOoLcBwZH//OUxN8wtBKVnsrHddo1hWxQJCmwPnDMkay0pw4Zjj/yl76WgtTkzfju6Wy8UWYa60akrOUhQwQxsgPDwsEB0AkrAcncLRSH6Ky1bbarWol1lyU1CYSgqK4eiEZsQOXL5q2fnxTLCqkkpKt67Fd/Oam20j3dvlZ3rW61mXeYXa7i1xorD8OJ1GVSy9xKbcda1CXiSmOzgfRCKqxvLaz7NYj5O4+enp0hsR0fPWuOVh9R4SWC0dGzBfNF6xd0roVsT2HxjXGcjZxmbdZmiqfT0wRwhxDsO7OFQ7qYMcnFhWkkyVqDmPXR2pcZUkj0Ka+K//OUxP87fB5wANMFfZnoEaCMAEhB2GZqTiELJg0rAF+v/B6+WZuHp2HVaqsDYU1cFsOahiExnFPD8Uf9749KoarWredM7TxNiaEtMYAUnSyhWBFwWRwuNQxJoFl83LJRY01KHrdrstHck/mTIpuZCM80TE0neEp7HPc6LgHC5OoSFqJBQKII20/7VaGBRAnDZHTRu5lFGHIkZmUTS9bcv8tpNRNl4Z22gES/81X3xl3t2yMlHHGomEgElTdqrvMoy11v/127zmer7/Mz/0zz5Io5JE0ijEEgoFBQWeugNQaQLMLDGNA3iOgV6M9KuMwT//OUxPQ4pDJkDtpNjdDScLjIkZTNhVzUcFzTsxB0HBY6TEgTwAATGnFMUBVSNjGBEwAXJg8aFgwHS6AAmhPYKX4MEFzCAQAiqTJi4UnKYWBwyQgxMKGDAwiAkuFMGbJuJPiwCW+FhcwsKFlIxQTIlk2UYDwszMgB2EkAViKH6KD0IA2uuzqVYbXqveTSxbsOsQaKSMW03EEiCHl/PYSBLNpFrmRyhQH682sCReUPUfUc8gjo3QBCEcECJsIyyqouSiY9PV9qcsxowmxjFzJWbC8jl8/WuLBkVGHj51NhyzOZjxlNDCNPKCXGBPVyXbJG//OUxPRSBDo8BO7enHkNuz6SMWY0R/aWWI+Y6xkgn0ITzxVuCQPGIxo9/BYVOmDdTiTW3NXw4kZghNa5R1W6BNtszix6rhjiK2Ll7bDNXWcW/+NataWat8Qq99Hg009fQwXToHRce6/h7kgmYk6dCQxiVHGeRwY9hhvYpGRTIa3BhkwhjREMbAMyhcBJFUDACTHCy6TsmNGBUACBwXEGGKjAozYgLkQEFAE84hctOEKDIggsKWrLwUjZ6ECk3U6EXS8SwANGCgEhDkh8wh8ItAEaFDgyuMacNsRMoJN8NS6AxxgTEI2rQ8FCooys8Len//OUxI9P9Do8BOaenK9iv3KMwqlQIQiFXZYFYsMSjnQ+dHwLN0Br2rlw99FZIrDiLEaJrCOoxSHedJfka2Tn69RUJdIUnmdDiTm8vqFhcH1uyNq8rYtV5SpxiVytePnzEhT+qiXBPTeZ5GZUvJlXHjv3NXsb/crDeHO/e+tfuKfqnVyvyyx0ISCsdOF5G2aExsUGSFL5l1ddOUCVnvea2mK0/3At821rWNUgQWBrjzR3OWBR/uA68R6+j6e1nQlBSs0sgxp+MimVVjBxQQALBQsFluW4pWCwHGXhX5In8fyDW14/EWlUXe2vBNLuMSKM//OUxDI01DpkFtpNhD6q9gdY8JizwQHFl9v3HIvGI61l45xWFZBd4WAkf0jXiT0W/D0ZmcrtLtJ8O9iLkc6wmWZkMoAMOIDIbOMvVJuyk9fz4bSv73Ssnbf1f9TnfzPc6v9iFKDvsD4SY8vUPkY/p68PjS8fe8aha52ScUEYT6ZAYURK8Hcih41pv5ZPD7ROqtLusv7qu2anJMLXfd2dmSfNA1n0qEitJkgDTyWvVQClu0jqRrDZjlfgwCj4PBnQeFTGGbLIINSKpRp5mkyMhutkqaamXvZm7GcHs8SZfS9DRMQmY3ydPD/MlrcTikPZ//OUxEEt+9pkFNPQncjSVq+gCVDlDRM8WlyYoONpExPT1dMehyCcJAXCOHF0NNEEdL0t0rFKuVDCpwv2XsmqrVX3DeqtY5xUoo4eUj1RZCXcuanXxf/8df/1t/5MZqDTXomn72hovXHTUFRZ1dT1cLvUD6mCSjlhethZmgoKmWZU64K2IRFuwCn4beAtylSfS9p3B0XFh2UvlAdE/r+smVK3kZmYz9Stlr7V3VLGqkokUUqMFXUzVa1O/1fkmyYlKAlMhkkXMAOJDQwXYmzGyL76hg4ZgaBhYCIFHtVKqUn8on2ZuGKJcmjbacirQok///OUxGwoI+JcLsJHRWWCgpTY6sUul5/PspUsvtUpxuGec2hsOzLGnuX9Y78tKr0L//kZrVL5+suFU3kGhKuPcJlqCCTwrgTXLQr+XyGFlMCvsWST6WkCRIbKVZG8u2hIG+aKtIKjYjiup3qleNJcS7G6OEboH0ByN4UptHpUStZSfKJrQ2RyZkOTKhYDSdp07kq5K1WqEIBkMBlncgWOo4iNtAKW1URLZdmJNUx7kSh0UkZ3fcmz2hlkZcolLnJJSi2bOFnb+cSx5ykt/ZLHeZzXjTcOfWf1rHZDqr7s7n51VhGyKO/D3aZRqzqrJ8t5//OUxK4v+5IkEsPMnaH5sqALra5yzjgp+vPl2bf9N0xBTUUzLjEwMAoVyRRleT5BJQvxlQgXcNEIMuXZEopDJ4jMwlRaUkVRK4dYXFKEuFWZuUEqa6rSlIsFkw16aKPEgpGSLmOU8lHdLT5EFLXwMiaFAybmumkFJHyARypQDZA4eBCiyzCbqglRKtaTq3de0ep4Xb1fzmqbSNaknbWj6rdyrJpYdKDNtOpGT6IkktJmoWqdeHbbfa+/3/PbLnafO/dtzKYp6GvtelJkZC4NF7mJEYqcegsWiZEPMoIcghdQXRjs7eolYbymVh/jsHUO//OUxMgq66YYMnpMXcmnNkwkJ3YiSBtkucEwiK6x7kMrGakyIRXLCcsMj6uJMDgNlSo5MQRW2EJk8V+3F7kLNEyktLVzZNaRrSdGmHo3vUVJWyKTbwmLJizqwciWescpsY3aWRlXUxOMkxbodQcufhZZoSmuxtTHdlSnJJdGK6Dvjokx5bY9JJNLrR6dJmzE41CVVgaPUp7DBdo+P3Hk131Jz7QhDsfFSMvHz2JvjEqFY8qUstLUtZQrHRVSuLXNvxkZVa+1z7Tls4euwdNGJSO1hbZOXVq0nP1PT0CwTEFNRTMuMTAwqqqqqqqqqqol//OUxP87RCnwAHpYyRldVcqkTIgsaIRSKV3ItVFKHEWFTMlkVImkJY/GXkmKZf0aQw2RE2FRS7Y1JXJbSJE0q0sTWQhlQVE3ihZSRJoYna2sdpqJYKElBRZFQMRKASXeWd4JLIotVc0JKBkjSJGiVkUWJJPsyRIwSJLBgreckWAVG5WkSJRKnIwSJWAVP2eCVaxJEqu8uaAbRmEnhK96YZYRLItjAVNoWZSmRNURPVQuInNEIZZpq2YxlJEiaVQyKsyuNpCpQmRPQoVULNqoYSlJYipMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqq//OUxOQx5DnkdEmTsKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqq//OUxBwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
1.49],
"pledge11":["我惦记的，可都是大鱼。",
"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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUUFuYVcqU2jEPTlmBdrpOqJGoM4EIUbBLuBLGc//OUxBwAAANIAAAAABkh4/xXetbiR4EsJ67c2RjXC5P46S9FIUhYzoT7ZL9xIkeme0pKUnFw9Zfessw1JQZNC4tu87HtpSUpNC83KRUPIHmFnBI8eEEzC6RWpAmYa07GiVxxPMtHJOIovF4+Ftz2T41H8fyYSyoUysJI/DAWB+JB2xDaZn6NpC6Sh1DMMwYCOYN88pI5RIg/kwzKhTMkAsGZUL5eMS0RSOP46GdMZXFkjj+TDNIhpjFUiND9ZecZVIkBWeL0iG0tRqzxfAzaKNzvnNaWqlAplGBwgQlzc0Tt0TajREAITpxapxzojTm1//OUxP85fDlUAnmZjGJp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lx0JTi4yPrnJi4Sj1pd+WZWrbWZMSa4ShKPlTEFNRTMuMTAwVVVVVVVVVVVV//OUxP87JDnUKHsYgFVVVVVVVVVVVVWANVtyQCCgrLLJZ9ln/rLP7urq6tJNVJNScLSTVSTq0k0k00rqKyqSaak4Tq6nuf/+5LKpThvuSyqV0qsdOFjqSaRUsHw8NHSi6i6S6iSdXUUk1Ib8lFZOGbGUZRWVKlk0k0kzhUZOF1Eahc4dKljqSpYZDw2HziaSpYZDw2dKLqThOGyilcLqKxEVOLqTgmsWKrKrFRoPh4HhkPHThUaA8DgeD4wRqLlC5RJNK1lSxdSE/klVk4ZKMorFSxVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxNkvRDk01hgS4FVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVV//OUxBwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
1.91],
"pledge12":["等湖面结了冰再见。",
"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",
1.7]};



;// Model presets for each named contestant. IDs are the permanent roster order.
(()=>{
 const profiles=[
  [84,59,29,77,2,2,1,2,2,1], [21,35,67,38,0,0,3,0,4,0],
  [77,85,21,80,1,4,2,2,1,3], [35,25,81,34,3,1,0,0,5,2],
  [98,54,78,98,4,0,2,0,3,1], [69,89,48,58,2,1,0,2,2,3],
  [13,29,37,22,1,3,1,0,3,0], [90,55,37,80,0,4,3,1,5,2],
  [43,65,90,66,2,0,2,1,4,0], [82,84,36,81,4,1,1,1,0,2],
  [28,21,46,26,0,2,3,0,1,3], [76,60,88,68,3,4,0,1,3,1]
 ].map(([jaw,nose,brow,build,skin,hair,hat,beard,coat,gesture],i)=>({
  look:{jaw,nose,brow,build,skin,hair,hat,beard,coat},gesture,
  job:Trial.jobs[Trial.specialties[i]].id,stats:[2,2,2],name:Trial.roster[i]
 }));
 const num=i=>String(i+1).padStart(2,'0');
 function photo(studio,canvas,who,id){
  studio.build(who.look,who.job,who.stats,{time:.6,headYaw:id%2===0?-.055:.065,headPitch:.025,action:{lean:.068}});
  studio.draw(id%2===0?.245:-.26,.952,.021,[320,320]);
  const target=document.createElement('canvas');target.width=target.height=164;
  const ctx=target.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(canvas,0,0,164,164);
  return target.toDataURL('image/webp',.92)
 }
 function cast(g){
  const t=g.trial,look=g.config.look,custom=g.config.pledge?.trim();
  return [{me:true,name:t.name,job:t.job,look,stats:t.stats,gesture:g.config.gesture||0,
    key:custom?null:'pledge0',line:custom||EntranceLines.pledge0[0],photo:g.headshot},
    ...t.rivals.map((r,i)=>{
     const id=r.profile??Math.max(0,Trial.roster.indexOf(r.name)),key='pledge'+(id+1);
     return {...profiles[id],name:r.name,job:r.jobId,key,line:EntranceLines[key][0],photo:window.RacePhotos?.[id],rival:r}
    })].map((who,i)=>({...who,number:num(i),profession:Trial.jobs.find(j=>j.id===who.job).name}))
 }
 window.Entrants={profiles,photo,cast}
})();



;// Pre-rendered from the in-game character studio.
window.RacePhotos=["data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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"];



;// Broadcast presentation over the arrival view. No simulation time elapses here.
(()=>{
 'use strict';
 const {sin,cos,PI,min,max}=Math;
 const safe=x=>String(x??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
 const ease=x=>.5-.5*cos(PI*min(1,max(0,x)));
 const mix=(a,b,w)=>a.map((x,i)=>x+(b[i]-x)*w);
 const id=k=>document.getElementById(k);
 const pair=n=>String(n).padStart(2,'0');
 const moves=['挥手','拍胸','致意','回望'];
 let state=null;
 function thumb(c){
  return '<span class="race-photo">'+(c.photo?'<img src="'+safe(c.photo)+'" alt="">':safe(c.name.slice(0,1)))+'</span>'
 }
 function board(g,ended=false){
  const t=g.trial,rows=Entrants.cast(g);
  return '<div class="standings">'+rows.map(who=>{
   const out=who.me?!!t.end&&!t.end.won:!who.rival.alive;
   const info=who.me?(t.end?t.end.won?'冠军':'第 '+t.end.rank+' 名':'在赛'):out?'第 '+who.rival.day+' 天 · '+safe(who.rival.reason):ended?'仍在赛':'在赛';
   return '<div class="standing '+(who.me?'mine':out?'left':'')+'">'+thumb(who)+'<div><strong>'+safe(who.name)+'</strong>'+(who.me?'　你':'')+'<p>'+who.profession+' · '+(who.me?'选手':'AI')+'</p></div><span>'+info+'</span></div>'
  }).join('')+'</div>'
 }
 function markup(g){
  const team=Entrants.cast(g),t=g.trial;
  return '<section id="broadcast" class="phase-queue">'+
   '<div class="spotlight"></div><div class="bignum" aria-hidden="true">01</div>'+
   '<div class="model"><canvas id="arrival"></canvas></div>'+
   '<header><div class="wordmark"><svg class="crest" aria-hidden="true"><use href="#crest"/></svg><div>寒霜湖　<span>生存竞赛</span><small>ONTARIO　 /　 SEASON 01</small></div></div>'+
   '<div class="queue-status"><i></i><span id="meetStatus">正在匹配 AI 选手</span><b id="count">01 / '+pair(team.length)+'</b></div></header>'+
   '<div id="meetDetails"></div>'+
   '<footer><div class="roster" style="--count:'+team.length+'">'+team.map((c,i)=>
    '<button class="entry '+(i===0?'you':'')+'" data-do="replay-'+i+'" aria-label="查看'+safe(c.name)+'的开场" disabled>'+
     '<span class="order">'+c.number+'</span>'+thumb(c)+'<span class="sign">'+(c.me?'你':safe(c.name))+'</span></button>').join('')+'</div>'+
    '<div class="race-controls"><div><button data-do="setup">←　调整行装</button><button data-do="skip" id="skip">跳至集结</button></div>'+
     '<div><button data-do="advance" id="more" hidden>下一位　›</button><button class="go" data-do="start" id="landNow">跳过并登岸　→</button></div></div></footer>'+
  '</section>'
 }
 // The arm target is relative to the shoulder. Lower and raise the wrist
 // along an arc, then let the two-bone solver fold the elbow.
 function pose(who,age,perform){
  const move=who.gesture,k=perform?ease((age-.16)/.65)*(1-ease((age-2.02)/.89)):0;
  const sign=move===2?-1:1,turn=perform?1-ease(age/1.34):0;
  const side=who.me?1:who.number%2===0?-1:1;
  const nod=sin(PI*ease((age-.85)/.74))*k;
  const look=move===3?-.48*k:.01;
  const arm=(s,A)=>{
   if(s!==sign||k<=.002||move===3)return;
   const home=[s*.042,-.505,-.12],wave=sin(8.3*age);
   const target=move===0?[.195+.067*wave,.236+.029*wave,-.18]:
     move===1?[-.072,-.10,-.239+.034*sin(12*age)]:[.017,.175,-.218];
   const delta=mix(home,target,k);
   delta[0]+=.112*sin(PI*k);delta[2]-=.217*sin(PI*k);
   const wrist=A.map((x,i)=>x+(i===0?s*delta[i]:delta[i]));
   const elbow=move===0?[A[0]+s*(.043+.15*k),A[1]-.26+.204*k,A[2]-.126*k]:
     move===2?[A[0]+s*(.057+.113*k),A[1]-.262+.19*k,A[2]-.096*k-.15*sin(PI*k)]:undefined;
   return {wrist,elbow,palm:move===0?[0,.06,-1]:move===1?[0,.13,1]:[0,-1,.19]}
  };
  const yaw=side*(.27+.89*turn+.056*sin(age*.84))+.34*look;
  const opts={time:age,headYaw:-yaw*.68+look+.023*sin(age*2.31),
   headPitch:.055-.15*nod+.027*sin(age*2.05)-.089*turn,headRoll:side*.046*k,
   action:{lean:.057+.017*sin(age*1.75)+.042*nod,arm}};
  return {opts,yaw,zoom:perform?.455+.164*ease(age/3.36):.56+.04*sin(age*.35)}
 }
 function render(a,age){
  if(!a.studio)return;
  const c=a.team[a.index],v=pose(c,age,a.phase==='intro');
  if(!a.game.headshot&&a.studio.ready){
   a.game.headshot=a.team[0].photo=Entrants.photo(a.studio,a.canvas,a.team[0],0);
   const pic=a.cells[0].querySelector('.race-photo');
   pic.outerHTML=thumb(a.team[0])
  }
  a.studio.build(c.look,c.job,c.stats,v.opts);
  a.studio.draw(v.yaw,v.zoom,.015)
 }
 function arrival(a,index,playSound=true){
  const cell=a.cells[index];
  if(!cell)return;
  cell.disabled=false;cell.classList.add('joined');
  if(playSound)Sounds.competitor(index===0);
  a.joined=index+1;
  id('count').textContent=pair(a.joined)+' / '+pair(a.team.length);
  if(a.phase==='queue'&&id('waiting')){
   const left=a.team.length-a.joined;
   id('waiting').textContent=left?'等待 '+left+' 位 AI 对手就位。':'参赛选手已到齐。';
   if(!left)id('meetStatus').textContent='匹配完成'
  }
 }
 function startPhase(phase,index=0){
  const a=state;if(!a)return;
  const prev=a.phase,changed=prev!==phase;
  Voice.stop();
  a.phase=phase;a.index=index;a.age=0;a.paint=-1;a.spoken=false;
  const c=a.team[index],intro=phase==='intro',ready=phase==='ready',t=a.game.trial;
  if(changed)Sounds.competition(phase);
  if(phase!=='queue')while(a.joined<a.team.length)arrival(a,a.joined,false);
  a.el.className='phase-'+phase;
  a.el.querySelector('.bignum').textContent=c.number;
  id('meetStatus').textContent=intro?'选手亮相':ready?'全员就位':'正在匹配 AI 选手';
  id('more').hidden=!intro;
  id('more').textContent=index===a.team.length-1?'集结　›':'下一位　›';
  id('landNow').textContent=ready?'登岸开赛　→':'跳过并登岸　→';
  id('skip').textContent=ready?'重播开场':'跳至集结';
  for(let j=0;j<a.cells.length;j++){
   a.cells[j].setAttribute('aria-pressed',String(j===index));
  }
  const pill=c.me?'本人':'AI 选手';
  const caption='<div class="cap">'+(intro?'CHALLENGER　/　'+c.number:ready?'FROST LAKE　/　ROUND 01':'MATCHMAKING　/　PVE')+'</div>';
  const label=intro?c.name:ready?'寒霜湖':'选手集结';
  const details=intro?'<p class="jobstrip">'+c.profession+'<span>'+pill+'</span></p>'+
    '<p class="boldquote">'+safe(c.line)+'</p><div class="interval"><i></i></div>':
    '<p class="jobstrip">'+(ready?'多云　'+t.weather.temp+'°C　·　午后有雨':'安大略　·　九月下旬')+'</p>'+
    '<p class="race-copy">'+(ready?'每人十件物资，分区独自求生。<br>每天早上七点体检，坚持到最后的人获胜。':'<span id="waiting">等待 '+(a.team.length-1)+' 位 AI 对手就位。</span><br>分区独自求生，最后一人夺冠。')+'</p>';
  id('meetDetails').innerHTML=caption+'<h1 class="who '+(label.length>4?'long':'')+'">'+safe(label)+'</h1>'+details;
  if(intro){
   Sounds.competitor(!!c.me);
   a.duration=max(3.32,(window.EntranceLines[c.key]?.[2]||c.line.length*.165)+1.03);
   a.el.querySelector('.interval i').style.animationDuration=a.duration+'s';
   a.canvas.parentElement.animate([{opacity:.05,transform:'translateX(32px)'},{opacity:1,transform:'translateX(0)'}],{duration:353,easing:'ease-out'})
  }
  if(!a.studio&&c.photo)a.canvas.parentElement.style.background='url("'+encodeURI(c.photo)+'") center / contain no-repeat';
 }

 function begin(g){
  const canvas=id('arrival');
  state={el:id('broadcast'),team:Entrants.cast(g),cells:[...document.querySelectorAll('.entry')],canvas,
    game:g,clock:0,age:0,joined:0,index:0,phase:'',paint:-1,studio:null};
  try{
   state.studio=Avatar.studio(canvas,()=>{},true);
   canvas.addEventListener('webglcontextlost',()=>{
    if(state?.canvas!==canvas)return;
    state.studio=null;
    const url=state.team[state.index].photo;
    if(url)canvas.parentElement.style.background='url("'+url+'") center / contain no-repeat'
   })
  }catch(e){console.warn('人物特写暂不可用',e.message)}
  startPhase('queue');arrival(state,0);
 }
 function next(){
  if(state)state.index+1===state.team.length?startPhase('ready'):startPhase('intro',state.index+1)
 }
 function tick(now){
  const a=state;if(!a)return;
  if(document.hidden){a.clock=0;return}
  a.age+=a.clock?min(.20,(now-a.clock)*.001):0;a.clock=now;
  if(a.phase==='queue'){
   const gap=.15+1.4/a.team.length;
   if(a.age>.17+gap*a.joined&&a.joined<a.team.length)arrival(a,a.joined);
   if(a.age>1+gap*a.team.length)startPhase('intro')
  }else if(a.phase==='intro'){
   if(!a.spoken&&a.age>.44){
    a.spoken=true;
    const c=a.team[a.index];if(c.key)Sounds.voice(c.key,0)
   }
   if(a.age>=a.duration)next()
  }
  if(a.age-a.paint<(a.game.r.soft?.11:a.phase==='intro'?.034:.06))return;
  a.paint=a.age;
  try{render(a,a.age)}
  catch(e){console.warn('出场动作已停用',e.message);a.studio?.destroy();a.studio=null}
 }
 function close(launch=false){
  if(!state)return;
  const a=state;state=null;
  if(launch&&!a.game.headshot&&a.studio?.ready){
   try{a.game.headshot=Entrants.photo(a.studio,a.canvas,a.team[0],0)}catch{}
  }
  Voice.stop();Sounds.competition(launch?'start':'off');
  a.studio?.destroy();document.body.classList.remove('showcast')
 }
 function control(key,n){
  if(!state)return;
  if(key==='advance')return state.phase==='queue'?startPhase('intro'):next();
  if(key==='previous')return startPhase('intro',max(0,state.index-1));
  if(key==='skip')return startPhase(state.phase==='ready'?'intro':'ready');
  if(key==='replay'&&state.team[n])startPhase('intro',Number(n))
 }
 window.Meet={tick,begin,close,control,markup,board,moves,get phase(){return state?.phase},get index(){return state?.index}}
})();



;// Deer plates in the field guide. Orbiting only changes the camera.
// Reuse the paused world's WebGL renderer, including its antialiasing.
(()=>{
'use strict';
const {sin,cos,PI,max,min,abs}=Math;
const clamp=(n,a,b)=>max(a,min(b,n));
const modes={coat:'外观',section:'局部剖视',muscle:'肌肉',bones:'骨骼'};
const btn=(id,t)=>'<button data-plate="'+id+'">'+t+'</button>';
let v;
function markup(standalone=false){
 return '<article id="study" aria-label="白尾鹿三维解剖图">'+
  '<header><div><div class="cap">Odocoileus virginianus</div><h2>白尾鹿</h2><span>成年雄鹿　 /　 肩高约 1.07 m</span></div>'+
  (standalone?'<button data-plate="home">回到外观　<kbd>Esc</kbd></button>':'<button data-do="fauna-deer">返回动物志　<kbd>Esc</kbd></button>')+'</header>'+
  '<svg aria-hidden="true" class="pointers"></svg><div id="organNames"></div>'+
  '<footer><nav aria-label="选择展示层">'+Object.entries(modes).map(([k,n])=>btn(k,n)).join('')+'</nav>'+
  '<div class="plateTools">'+btn('side','换侧')+btn('names','标注')+btn('scale','全身')+btn('reset','复位')+'</div>'+
  '<p>拖动旋转　 ·　 滚轮缩放　 ·　 右键拖动平移　 ·　 双击复位<span>　 ·　 点名称高亮</span></p></footer></article>'
}
function mount(game,mode='section'){
 const el=document.getElementById('study');
 v={el,r:game.r,mode,face:1,names:true,wide:true};
 let p,q;
 const distance=()=>max(12,Math.hypot(p.x-q.x,p.y-q.y));
 el.oncontextmenu=e=>e.preventDefault();
 el.onpointerdown=e=>{
  if(q||e.target.closest('button'))return;
  const finger={x:e.clientX,y:e.clientY,id:e.pointerId,pan:e.button!==0||e.shiftKey};
  if(p)q=finger;else p=finger;
  el.setPointerCapture(e.pointerId)
 };
 el.onpointerup=el.onlostpointercapture=el.onpointercancel=e=>{
  if(p?.id===e.pointerId){p=q;q=null}
  else if(q?.id===e.pointerId)q=null
 };
 el.onpointermove=e=>{
  if(!v||!p)return;
  const pointer=p.id===e.pointerId?p:q?.id===e.pointerId?q:null;
  if(!pointer)return;
  const previous=q?distance():0;
  let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  pointer.x=e.clientX;pointer.y=e.clientY;
  if(q){
   v.zoom=clamp(v.zoom*previous/distance(),.32/v.homeSpan,2.1);dx*=.5;dy*=.5
  }
  if(q||p.pan){
   v.dx=clamp(v.dx-dx*v.span/innerHeight,-1.08,1.08);
   v.dy=clamp(v.dy+dy*v.span/innerHeight,-.96,.96)
  }else{
   v.a-=dx*.008;
   v.b=clamp(v.b+dy*.006,-1.56,1.56)
  }
  schedule()
 };
 el.onwheel=e=>{
  e.preventDefault();
  v.zoom=clamp(v.zoom*Math.exp(.00125*e.deltaY),.32/v.homeSpan,2.1);
  schedule()
 };
 el.ondblclick=e=>{if(!e.target.closest('button')){v.wide=true;reset()}};
 el.onclick=e=>{
  const organ=e.target.closest('button')?.dataset.organ;
  if(organ){v.focus=v.focus===organ?'':organ;paint();return}
  const k=e.target.closest('button')?.dataset.plate;
  if(!k)return;
  window.Sounds?.effect('click');
  if(k==='home'){const change=v.mode!=='coat';v.mode='coat';v.wide=true;reset(change);return}
  if(k in modes){
   if(k===v.mode)return;
   v.mode=k;reset(true)
  }else if(k==='names'){v.names=!v.names;v.focus='';paint()}
  else if(k==='scale'){v.wide=!v.wide;reset()}
  else if(k==='side'){v.face*=-1;reset(v.mode==='section')}
  else if(k==='reset'){v.wide=true;reset()}
 };
 reset(true)
}
// Weld repeated triangle vertices in place. A position alone cannot identify
// a vertex: normals, material and UV seams all need to survive the weld.
function prepare(m){
 const data=m.a.data,n=m.a.length/12,idx=new Uint32Array(n),bits=new Uint32Array(data.buffer,data.byteOffset,m.a.length);
 const table=new Int32Array(2**Math.ceil(Math.log2(n))),mask=table.length-1;
 let used=0;
 for(let i=0;i<n;i++){
  const s=i*12;
  let hash=(Math.imul(bits[s],73856093)^Math.imul(bits[s+1],19349663)^Math.imul(bits[s+2],83492791)^bits[s+9]);
  let slot=(hash^(hash>>>16))&mask;
  while(table[slot]){
   const j=table[slot]-1;
   let k=0;while(k<12&&bits[j*12+k]===bits[s+k])k++;
   if(k===12)break;
   slot=(slot+1)&mask
  }
  if(!table[slot]){
   for(let k=0;k<12;k++)bits[used*12+k]=bits[s+k];
   table[slot]=++used
  }
  idx[i]=table[slot]-1
 }
 const a=data.subarray(0,used*12);
 shadeCavities(a,idx);
 return {v:a,idx}
}
// Bake soft contact shading once when a layer is selected. Each orthographic
// depth map is reused for the next lighting direction, then released.
function shadeCavities(a,idx){
 const n=a.length/12,S=224,scale=84,passes=16;
 const depth=new Float32Array(S*S),light=new Float32Array(n),proj=new Float32Array(n*3);
 for(let d=0;d<passes;d++){
  depth.fill(-100);
  const phi=d*2.39996323,Y=(2*d+1)/passes-1,R=Math.sqrt(1-Y*Y),A=cos(phi),B=sin(phi);
  for(let i=0;i<n;i++){
   const j=i*12,x=a[j],y=a[j+1]-.826,z=a[j+2]+.13,u=x*A+z*B;
   proj[3*i]=S*.5+scale*(z*A-x*B);
   proj[3*i+1]=S*.5+scale*(y*R-u*Y);
   proj[3*i+2]=y*Y+u*R
  }
  for(let k=0;k<idx.length;k+=3){
   const i=3*idx[k],j=3*idx[k+1],l=3*idx[k+2];
   const x=proj[i],y=proj[i+1],z=proj[i+2];
   const u=proj[j]-x,h=proj[j+1]-y,p=proj[l]-x,q=proj[l+1]-y,det=u*q-p*h;
   if(abs(det)<.18)continue;
   const x1=Math.ceil(x+min(0,u,p)),x2=x+max(0,u,p);
   const y1=Math.ceil(y+min(0,h,q)),y2=y+max(0,h,q);
   for(let sy=y1;sy<=y2;sy++)for(let sx=x1;sx<=x2;sx++){
    const r=((sx-x)*q-(sy-y)*p)/det,t=((sy-y)*u-(sx-x)*h)/det;
    if(r<0||t<0||r+t>1)continue;
    const f=z+(proj[j+2]-z)*r+(proj[l+2]-z)*t;
    const at=sy*S+sx;
    if(f>depth[at])depth[at]=f
   }
  }
  for(let i=0;i<n;i++){
   const j=12*i,k=3*i;
   const cosine=(a[j+3]*A+a[j+5]*B)*R+a[j+4]*Y;
   if(cosine<=0)continue;
   const delta=depth[Math.round(proj[k+1])*S+Math.round(proj[k])]-proj[k+2];
   if(delta>.009)light[i]+=min(1,cosine)*min(1,(delta-.009)*70)*min(1,.32/delta)
  }
 }
 for(let i=0;i<n;i++){
  const k=12*i,loss=min(.75,light[i]*(a[k+11]===23?.154:.214));
  a[k+6]*=1-loss*.93;a[k+7]*=1-loss;a[k+8]*=1-loss
 }
}
function fit(){
 const ratio=innerHeight/innerWidth;
 v.homeSpan=v.wide?max(2.11,2.13*ratio):max(1.265,1.34*ratio)
}
function resize(){
 if(!v)return;
 fit();paint()
}
function reset(rebuild=false){
 v.focus='';v.a=-v.face*(PI/2+(v.wide?.144:.036));v.b=v.wide?.054:.024;v.dx=0;v.dy=0;
 v.zoom=1;fit();
 if(rebuild){
  const m=new Mesh(true);
  Woodland.model(m,'deer',v.mode,v.face);
  const plate=prepare(m);
  // Use the nearest actual point on the rim of a cut rib. No persistent
  // copy of the mesh is needed for orbiting or for label projection.
  if(v.mode==='section'){
   let best=Infinity;
   for(let i=0;i<plate.v.length;i+=12){
    if(plate.v[i+11]!==27+BuckAnatomy.keys['肋骨']/16)continue;
    const x=plate.v[i]*v.face,y=plate.v[i+1],z=plate.v[i+2];
    const d=(x-.102)**2+(y-.939)**2+(z+.08)**2;
    if(d<best){best=d;v.rib=[x/1.128,(y-.831)/1.045,z/1.126]}
   }
  }
  v.r.buffer('exhibit',plate);
  if(v.mode==='coat')BuckAnatomy.clear()
 }
 paint()
}
function schedule(){
 if(!v.frame)v.frame=requestAnimationFrame(()=>{if(v){v.frame=0;paint()}})
}
function paint(){
 if(!v||v.r.g.isContextLost())return;
 v.span=max(.32,v.homeSpan*v.zoom);
 const {r,el,mode,a,b,wide,dx,dy,span,face}=v;
 const front=[sin(a)*cos(b),-sin(b),-cos(a)*cos(b)],side=[cos(a),0,sin(a)],up=[sin(a)*sin(b),cos(b),-cos(a)*sin(b)];
 const fov=4.8,mid=wide?[0,.839,-.136]:[0,.862,-.091];
 const eye=mid.map((x,i)=>x-front[i]*span*fov*.5+dx*side[i]+dy*up[i]);
 const key=front.map((x,i)=>-.65*x-.36*side[i]+.66*up[i]);
 r.draw({eye,front,side,up,fov},{time:0,wind:0,hour:11,rain:0,fire:0,lightAt:[0,-50,0],under:false,key,study:[.00001,-2-(-face*front[0]>.78?BuckAnatomy.keys[v.focus]||0:0)]});
 if(el.dataset.mode!==mode||el.dataset.wide!==String(wide)||el.dataset.face!==String(face)||el.dataset.names!==String(v.names)){
  Object.assign(el.dataset,{mode,wide,face,names:v.names});
  const button=k=>el.querySelector('[data-plate="'+k+'"]');
  for(const k of Object.keys(modes))button(k).setAttribute('aria-pressed',mode===k);
  button('side').textContent=face>0?'切到左侧':'切到右侧';
  button('names').disabled=mode==='coat';
  button('names').setAttribute('aria-pressed',v.names&&mode!=='coat');
  button('scale').textContent=wide?'看近景':'看全身'
 }
 labels(eye,front,side,up,fov)
}
// Positions in local thorax space. Keep leaders out of the open chest.
// Labels on a hidden flank would project onto the uncut coat, so hide them.
function labels(eye,front,side,up,fov){
 const {el,mode,face:s,names,wide}=v,w=innerWidth,h=innerHeight;
 const ink=el.querySelector('.pointers'),notes=el.querySelector('#organNames');
 let paths='',words='';
 if(names&&mode!=='coat'&&-s*front[0]>.78){
  const points=mode==='section'?[
    ['肺',.126,.012,-.166,1,1],['心脏',.084,-.113,-.23,1,-1],
    ['肋骨',...v.rib,0,1],
    ...(s>0?[['肝',.143,-.042,.005,0,-1],['肠道',.132,.019,.147,-1,1]]:
       [['脾',.138,.058,.043,-1,1],['瘤胃',.15,.006,.143,-1,-1]])
   ]:mode==='bones'?[
    ['胸椎',.014,.158,-.086,0,1],['骨盆',.102,.075,.32,-1,1],
    ['肋骨',.157,-.005,-.14,0,-1],['肩胛骨',.16,.068,-.319,1,1]
   ]:[
    ['背最长肌',.092,.163,.026,0,1],['臀肌',.16,.083,.37,-1,1],
    ['腹外斜肌',.168,-.053,.066,-1,-1],['肩部肌群',.18,.021,-.324,1,1]
   ];
  for(const [name,x,y,z,col,row] of points){
   const rel=[x*1.128*s-eye[0],.831+y*1.045-eye[1],z*1.126-eye[2]];
   const dot=t=>t[0]*rel[0]+t[1]*rel[1]+t[2]*rel[2];
   const factor=fov*h*.5/dot(front);
   const px=w*.5+dot(side)*factor,py=h*.5-dot(up)*factor;
   const wideHead=wide&&row===1&&col===1&&w>=h;
   const tx=w*.5+col*s*min(w*(w<h?.336:.252),h*(wide?.423:.47)),ty=h*.5-row*h*(wideHead?.14:wide?.232:.303);
   if(factor<0||px<6||px>w-6||py<6||py>h-6||(py-ty)*row<16)continue;
   const dir=col?s*col:(px<tx?1:-1);
   const edge=tx-dir*(name.length>2?48:30);
   paths+='<path d="M'+px+' '+py+' L'+(edge-dir*22)+' '+ty+' H'+edge+'"/><circle cx="'+px+'" cy="'+py+'" r="3.6"/>';
   const style=' style="left:'+tx+'px;top:'+ty+'px"';
   words+=mode==='section'?'<button data-organ="'+name+'" aria-pressed="'+(v.focus===name)+'"'+style+'>'+name+'</button>':'<span'+style+'>'+name+'</span>'
  }
 }
 ink.innerHTML=paths;
 if(v.words!==words){notes.innerHTML=words;v.words=words}
}
function close(){
 if(!v)return;
 if(v.frame)cancelAnimationFrame(v.frame);
 const {r}=v,b=r.buffers.exhibit;
 if(b){
  if(b.elem)r.g.deleteBuffer(b.elem);
  r.g.deleteBuffer(b.b);r.g.deleteVertexArray(b.v);delete r.buffers.exhibit
 }
 BuckAnatomy.clear();r.dirty=true;v=null
}
window.Specimen={markup,mount,paint,resize,close,get active(){return !!v}}
})();



;// Inspect the same meshes on the game's existing GPU. No new canvas,
// second WebGL context, cloned terrain or independent frame loop.
(()=>{
 'use strict';
 const {cos,sin,max,min,hypot,PI}=Math,taxa=Object.keys(Fauna.catalog);
 const sets={0:'林间',4:'湖岸与天空',8:'水下'};
 let v=null;
 function markup(g,id){
  if(!taxa.includes(id))id=taxa.includes(g.fauna.latest)?g.fauna.latest:taxa[0];
  const notes=g.fauna.notes,count=taxa.filter(k=>notes[k]).length,q=Fauna.catalog[id],n=notes[id];
  const status=n?'第 '+n.first+' 天初见　·　上次在'+n.spot+'　'+Field.hourstr(n.hour)+'　'+n.state+(n.caught?'　累计 '+n.caught+' 尾':''):'尚未记录　·　回到湖区，按住右键对准动物';
  const deer=id==='deer'&&g.fauna.wood.list.find(h=>h.kind==='deer');
  let population=deer?.harvested?'本局已猎取':deer?.dead?'已倒地':q[3];
  if(g.cove.wide){
   if(id==='deer'||id==='fox')population='巡游 '+g.fauna.wood.list.filter(h=>h.kind===id&&!h.dead).length+(id==='fox'?' 只':' 头');
   if(id==='hare')population=g.hares.sites.length+' 处活动区';
   if(id in Shoals.lengths)population='湖中 '+g.fauna.shoals.list.filter(o=>o.kind===id).length+' 尾'
  }
  const list=taxa.map((k,i)=>(sets[i]?'<h4>'+sets[i]+'</h4>':'')+
    '<button data-do="fauna-'+k+'" aria-pressed="'+(id===k)+'"><small>'+String(i+1).padStart(2,'0')+'</small>'+Fauna.nameOf(k)+(notes[k]?'<span aria-label="已观察">◆</span>':'')+'</button>').join('');
  const bars=[5,11,17,8,21,12,6,10,4].map(h=>'<i style="height:'+h+'px"></i>').join('');
  return '<article id="book" data-kind="'+id+'"><aside><div class="cap">Ontario　/　Field guide</div><h2>寒霜湖动物志</h2><div class="tally">本局观察　<b>'+count+'</b> / '+taxa.length+'</div><nav>'+list+'</nav></aside>'+
    '<section><header class="between"><small>拖动旋转　·　滚轮缩放</small>'+
    (id!=='deer'?'':g.lowBlood?'<small>低血腥模式 · 剖面已隐藏</small>':'<button class="inspectBuck" data-do="anatomy">查看 3D 剖面　↗</button>')+
    '<button data-do="resume">返回荒野　<kbd>L</kbd></button></header>'+
    '<div id="orbit" aria-label="拖动查看模型"></div>'+
    '<footer><div class="cap">'+q[1]+'</div><div class="between"><h2>'+q[0]+'</h2>'+
    '<button data-do="listen-'+id+'"><span class="waves">'+bars+'</span>听'+q[4]+'</button></div>'+
    '<div class="spec">'+q[2]+'　 /　 '+population+'　 /　 '+Fauna.policy(id)+'</div><p>'+q[5]+'</p><div class="sighting">'+status+'</div></footer></section></article>'
 }
 function mount(game){
  const el=document.querySelector('#orbit'),k=document.querySelector('#book').dataset.kind,r=game.r;
  const m=new Mesh(true),bird=['eagle','goose','loon'].includes(k),fish=k in Shoals.lengths;
  if(bird)Birds.model(m,k);
  else if(fish)Shoals.model(m,k,{close:true,phase:.3,moving:0});
  else if(k==='hare')Hares.model(m);
  else if(k==='bear')Models.bear(m,{moving:0,time:1,forage:0});
  else if(k==='turtle')Painted.model(m);
  else Woodland.model(m,k);
  const a=m.a.data,lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(let i=0;i<m.a.length;i+=12)for(let j=0;j<3;j++){
   lo[j]=min(a[i+j],lo[j]);hi[j]=max(a[i+j],hi[j])
  }
  const ext=hi.map((x,i)=>x-lo[i]),mid=hi.map((x,i)=>(x+lo[i])/2);
  r.buffer('exhibit',m,true);
  const wing=bird&&k!=='loon',start=wing?-1.0:bird?-.29:fish?-1.77:k==='turtle'?-2.22:-2.18;
  v={r,k,ext,mid,yaw:start,pitch:wing?.46:k==='turtle'?.46:fish?.04:.125,zoom:1,fish};
  // Orbit only on demand. No draw calls are issued while reading.
  let p;
  el.onpointerdown=e=>{p=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)};
  el.onpointerup=el.onlostpointercapture=()=>{p=null};
  el.onpointermove=e=>{
   if(!v||!p)return;
   v.yaw-=(e.clientX-p[0])*.009;v.pitch=max(-1.1,min(1.3,v.pitch+(e.clientY-p[1])*.006));
   p=[e.clientX,e.clientY];paint()
  };
  el.onwheel=e=>{e.preventDefault();v.zoom=min(1.95,max(.64,v.zoom*Math.exp(-.001*e.deltaY)));paint()};
  paint()
 }
 function paint(){
  if(Specimen.active)return Specimen.paint();
  if(!v)return;
  const {r,k,ext,mid,yaw:a,pitch:b,zoom,fish}=v;
  if(r.g.isContextLost())return;
  const w=r.w/r.h,front=[sin(a)*cos(b),-sin(b),-cos(a)*cos(b)],side=[cos(a),0,sin(a)],up=[sin(a)*sin(b),cos(b),-cos(a)*sin(b)];
  const fov=4.1,shift=document.querySelector('#book aside').offsetWidth/innerWidth;
  const span=hypot(ext[0],ext[2]);
  const size=max(ext[1]*1.025,span/(w*(1-shift)*1.42),span*(fish?.43:.48));
  const distance=max(.19,size*fov/zoom);
  const eye=mid.map((x,i)=>x-front[i]*distance);
  const key=front.map((x,i)=>-.55*x-.49*side[i]+.678*up[i]);
  const grounded=!fish&&!['eagle','goose','loon'].includes(k);
  r.draw({eye,front,side,up,fov},{time:0,wind:0,hour:11,rain:0,fire:0,lightAt:[0,-50,0],under:false,
    key,study:[shift,fish?-1:grounded?ext[1]*.5*fov/distance:0]})
 }
 function close(){
  Specimen.close();
  Sounds.stopWild();
  if(v)v.r.dirty=true;
  v=null
 }
 function listen(id){
  if(v&&v.k===id){
   Sounds.wild(id,Fauna.catalog[id][9],0,1,true);
   const b=document.querySelector('#book .waves');
   b.classList.remove('echo');void b.offsetWidth;b.classList.add('echo')
  }
 }
 window.Atlas={mount,markup,paint,close,listen}
})();



;// These preferences belong to the player, including when loading an older run.
window.Comfort=(()=>{
'use strict';
const options=[
 ['steady','舒适模式','减轻镜头晃动与眩晕，放慢转向。实景大厅使用固定机位。'],
 ['lowBlood','低血腥模式','隐藏血迹和内部结构，保留追踪用的蹄印。']
];
function controls(prefs,btn){
 return '<div class="comfortControls">'+options.map(([key,name,desc])=>
  btn(key,'<span>'+name+(key==='steady'?'<em>推荐</em>':'')+'<small>'+desc+'</small></span>'+
   '<i aria-hidden="true">'+(prefs[key]?'已开启':'已关闭')+'</i>','','comfortChoice','aria-pressed="'+prefs[key]+'"')
 ).join('')+'</div>'
}
function notice(prefs,{btn,go,logo}){
 return '<section id="advisory" aria-labelledby="advisoryTitle"><div>'+
  '<header>'+logo+'<div class="cap">One More Day　/　寒霜湖</div></header>'+
  '<h2 id="advisoryTitle">出发前须知</h2>'+
  '<div class="advisoryText"><h3>狩猎与血腥内容</h3>'+
  '<p>游戏中会出现动物受伤、流血和死亡的画面。<br>你可以沿血迹追踪猎物，剥皮和分肉时可见肌肉、骨骼和内脏。</p>'+
  '<h3>3D 眩晕提醒</h3>'+
  '<p>行走时的镜头晃动和快速转向可能引起眩晕或恶心。<br>如果感到不适，请暂停游戏，离开屏幕休息。</p></div>'+
  controls(prefs,btn)+
  '<footer>'+go('enter','进入大厅')+'<p>可随时在「游戏设置」中调整</p></footer>'+
  '</div></section>'
}
function apply(prefs,run){
 document.body.classList.toggle('steady',prefs.steady);
 if(run){run.steady=prefs.steady;run.lowBlood=prefs.lowBlood}
}
function toggle(prefs,key,root,game){
 prefs[key]=!prefs[key];
 apply(prefs,game);
 const control=root.querySelector('[data-do="'+key+'"]');
 control.setAttribute('aria-pressed',prefs[key]);
 control.querySelector('i').textContent=prefs[key]?'已开启':'已关闭'
}
return {notice,controls,apply,toggle}
})();



;// Live endurance matches are isolated survival runs. The server owns seat order,
// weather seed, start, disconnects and rankings. Never simulate a live opponent.
(()=>{
 'use strict';
 if(location.hash.startsWith('#invite=')||location.search==='?join')history.replaceState(null,'',location.pathname);
 const el=id=>document.getElementById(id);
 const literal=x=>String(x??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const http=/^https?:$/.test(location.protocol),session=token(),visitor=(()=>{
  const key='oneMore.frost.winter.visitor';
  try{
   let value=localStorage.getItem(key);
   if(!/^[a-f0-9]{32}$/.test(value||'')){value=token();localStorage.setItem(key,value)}
   return value
  }catch{return token()}
 })();
 const style=document.createElement('style');
 style.textContent=`
 #liveDoor{gap:.7em;padding:.62em 1em;background:#081416a8;border:1px solid #c7b58769;letter-spacing:.095em;color:var(--brass);font-size:clamp(13px,1.12vw,19px)}
 #liveDoor:hover{color:var(--pale);background:#102327db;border-color:var(--brass)}
 #liveDoor small{color:var(--chalk);letter-spacing:.06em;font-size:.87em}
 .lakeSignal{display:inline-block;height:.54em;width:.54em;border-radius:50%;background:#b6b9b7;vertical-align:middle}
 .lakeSignal.linked{background:#a7dda7;box-shadow:0 0 9px #88ed9959}
 .liveInfo{color:var(--brass);font-size:14px;line-height:1.6}
 .liveTotal{font:500 clamp(30px,6vh,68px)/1.35 var(--num);color:var(--brass);letter-spacing:.04em}
 .liveCrew .slot{width:2em;text-align:center;color:var(--brass);font:500 16px var(--num)}
 .liveCrew .standing strong{overflow-wrap:anywhere}
 .liveCrew .standing span:last-child{white-space:nowrap}
 .liveCrew .standing p{margin:0}
 #liveLink{position:absolute;top:9vh;left:50%;max-width:88vw;transform:translateX(-50%);color:var(--brass);background:#081618dc;padding:8px 22px;z-index:24;pointer-events:none}
 @media(max-width:680px){#liveDoor small{display:none}#liveDoor{letter-spacing:.04em;gap:.35em}#home header .flex{gap:4px}}
 `;
 document.head.append(style);
 const warning=document.createElement('div');
 warning.id='liveLink';warning.setAttribute('role','status');warning.hidden=true;document.body.append(warning);
 let ui,phase='idle',joinBody,connection=null,match=null,run=null,lastOK=0,offset=0,restUntil=0;
 let pending=false,timer,retry=false,fault='',startedQueue=0;
 const now=()=>performance.now()+offset;
 const version=()=>phase==='idle'?'在线':phase==='queue'?'排队':phase==='joining'?'连接中':'联机';
 function update(){
  const online=connection?.online;
  const text=!http?'需联机版':!connection?(fault?'暂时离线':'正在连接'):version()+' '+online;
  if(el('liveCount')){
   el('liveCount').textContent=text;
   el('liveCount').previousElementSibling?.classList.toggle('linked',!!connection)
  }
  if(el('livePool')){
   const n=Number(el('livePool').dataset.size);
   el('livePool').textContent=connection?'在线 '+online+'　·　'+n+' 人组排队 '+connection.waiting[n]+' 人':'匹配服务暂时不可用'
  }
  if(el('liveRatio')){
   const n=joinBody.size;
   el('liveRatio').textContent=phase==='queue'&&connection?(connection.waiting[n]||0)+' / '+n:'— / '+n;
   el('liveQueueInfo').textContent=fault||'只匹配真人　·　已等 '+Math.floor((performance.now()-startedQueue)/1000)+' 秒'
  }
  if(el('liveStart')&&match){
   el('liveStart').textContent=match.start?'距登岸 '+Math.max(0,Math.ceil((match.start-now())/1000))+' 秒':
    '已就绪 '+match.players.filter(p=>p.ready).length+' / '+match.players.length+'　·　等待其余选手加载';
   const cancel=el('liveCancel');if(cancel)cancel.hidden=!!match.start
  }
  if(el('liveTable')&&match)el('liveTable').innerHTML=board();
  if(el('liveWait'))el('liveWait').textContent=fault||'等待服务器确认名次…';
  warning.hidden=!fault||!['loading','ready','playing','reporting','cancel'].includes(phase);
  if(!warning.hidden)warning.textContent=fault
 }
 function board(){
  const rows=match?.players||[];
  return '<div class="standings liveCrew">'+rows.map((p,i)=>{
   const mine=i===match.me;
   const state=p.rank?p.rank===1?'冠军':'第 '+p.rank+' 名 · '+literal(p.reason):(!match.start||match.start>now())?p.ready?'已就绪':'载入中':'在赛';
   const job=Trial.jobs.find(j=>j.id===p.job)?.name||'选手';
   return '<div class="standing '+(mine?'mine':p.rank?'left':'')+'"><b class="slot">'+String(i+1).padStart(2,'0')+'</b><div><strong>'+literal(p.name)+'</strong>'+(mine?'　你':'')+'<p>'+job+' · 真人</p></div><span>'+state+'</span></div>'
  }).join('')+'</div>'
 }
 function panel(title,content){
  ui.show('live',ui.sheet(ui.heading('Frost Lake　/　Live',title)+content,true))
 }
 function unavailable(){
  const message=http?'<p>当前网络无法连接匹配服。请回大厅选「独自求生」或「生存竞赛」与电脑选手对战。</p>':
   '<p>当前为离线文件，独自求生和模拟竞赛可照常游玩。</p><p>真人匹配需要由联机服打开游戏。与朋友一起测试时，可按游戏文件夹里的《联机说明》启动同一台服务器。</p>';
  ui.show('offline',ui.sheet(ui.heading('Frost Lake　/　Live','真人匹配')+message+ui.action(ui.back('home','返回大厅'))))
 }
 function schedule(delay=0){
  clearTimeout(timer);
  if(pending){retry=true;return}
  timer=setTimeout(request,delay)
 }
 function reset(reason){
  const before=phase;
  phase='idle';run=null;match=null;restUntil=0;warning.hidden=true;
  if(before!=='release'&&before!=='idle')ui.exit(reason)
 }
 function syncPlayers(){
  if(!run||!match)return;
  const t=run.trial;
  for(const rival of t.rivals){
   const p=match.players[rival.slot];
   if(p.rank&&rival.alive){
    const msg=rival.name+' · '+p.reason;
    t.note(msg);if(ui.view()==='world'&&p.rank!==1)ui.toast(msg);
    run.hudTime=0
   }
   rival.alive=!p.rank;rival.reason=p.reason;rival.rank=p.rank
  }
 }
 function apply(data,action){
  connection=data;fault='';
  if(phase==='idle')return;
  if(phase==='joining'&&action!=='join'){retry=true;return}
  if(phase==='cancel'&&action!=='cancel'||phase==='release'&&action!=='release'){retry=true;return}
  if(phase==='release')return reset();
  if(phase==='cancel'){
   if(data.match?.players[data.match.me]?.rank){match=data.match;phase='release';ui.exit();retry=true;return}
   return reset()
  }
  if(data.busy)return reset('同一浏览器已有参赛窗口');
  if(!data.match){
   if(data.queue){phase='queue';return}
   return reset('场次已取消或连接已过期，本局未计入战绩')
  }
  if(match&&match.id!==data.match.id)return reset('原场次已结束');
  match=data.match;
  syncPlayers();
  const me=match.players[match.me];
  if(me.rank&&run){
   if(ui.view()==='recovery')return;
   const t=run.trial,reason=me.rank===1?'你是本场最后一名在赛选手':me.reason==='断线超时'?me.reason:t.end?.reason||me.reason;
   if(!t.end)t.finish(reason,me.rank===1,me.rank);
   else{
    // Recalculate the place bonus from the official order without duplicating the log.
    if(t.log.at(-1)?.msg===t.end.reason)t.log.pop();
    t.finish(reason,me.rank===1,me.rank)
   }
   phase='release';warning.hidden=true;ui.final();retry=true;return
  }
  if(phase==='joining'||phase==='queue'){
   phase='loading';
   ui.load(match);return
  }
  if(phase==='ready'&&match.start&&now()>=match.start)start()
 }
 async function request(){
  if(!http)return;
  if(phase==='playing'&&ui.view()==='recovery'){schedule(1000);return}
  if(pending){retry=true;return}
  const action=({joining:'join',ready:'ready',cancel:'cancel',reporting:'report',release:'release'})[phase]||'ping';
  const details=action==='join'?joinBody:action==='report'?{retired:run?.trial.end?.reason==='主动呼叫撤离'}:{};
  const control=new AbortController(),limit=setTimeout(()=>control.abort(),6500);
  const start=performance.now();
  pending=true;
  try{
   const response=await fetch('https://frostlake-survival.alexanderleung4.chatgpt.site/api/frost',{method:'POST',cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json'},signal:control.signal,
    body:JSON.stringify({visitor,session,action,id:match?.id,...details})});
   const data=await response.json();
   if(!response.ok){
    if([400,409].includes(response.status)){reset(data.error);return}
    throw Error('offline')
   }
   if(!Number.isFinite(data.now)||!data.waiting||!Number.isInteger(data.online))throw Error('unexpected response');
   lastOK=performance.now();offset=data.now-(start+lastOK)/2;
   try{apply(data,action)}catch(error){console.error(error);reset('联机状态更新失败，请重新匹配')}
  }catch(error){
   connection=null;
   const seconds=lastOK?Math.floor((performance.now()-lastOK)/1000):0;
   const grace=phase==='queue'||phase==='joining'?18:45;
   fault=phase==='idle'?'暂时离线':'正在重连　·　断线 '+seconds+' 秒，超过 '+grace+' 秒将退出';
   if(phase==='release'||(phase==='cancel'&&seconds>7))reset();
   else if(phase!=='idle'&&seconds>=grace+3)reset('联机服务中断，未能确认本局名次')
  }finally{
   clearTimeout(limit);pending=false;
   update();
   const ms=retry?0:phase==='idle'?(fault?55000:el('livePool')?5500:12500):phase==='playing'?5500:phase==='ready'?950:1500;
   retry=false;schedule(ms)
  }
 }
 function connect(hooks){
  ui=hooks;
  if(http){
   schedule();
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()})
  }
 }
 function open(){
  if(!http||!connection){if(http)schedule();unavailable();return false}
  if(phase!=='idle'||connection.busy){ui.toast('此浏览器已有场次，稍后再试');return false}
  return true
 }
 function join(cfg){
  if(!open())return;
  joinBody={size:cfg.players,name:cfg.name.trim()||'林野',job:cfg.job};
  phase='joining';startedQueue=performance.now();
  panel('正在匹配真人','<div class="liveTotal" id="liveRatio"></div><p id="liveQueueInfo"></p><p>满员后一起加载。每位选手的湖湾互相隔离。</p>'+ui.action(ui.back('cancelmatch','取消匹配')));
  update();schedule()
 }
 function cancel(force=false){
  if(!['joining','queue','loading','ready'].includes(phase)||!force&&match?.start)return;
  phase='cancel';schedule()
 }
 function ready(g){
  if(phase!=='loading')return;
  run=g;phase='ready';
  panel('选手集结','<p id="liveStart" class="liveInfo"></p><div id="liveTable"></div><p>全员到齐后自动登岸。对局期间时间持续流逝，23 时集体过夜。</p><div id="liveCancel">'+ui.action(ui.back('cancelmatch','取消本场'))+'</div>');
  update();schedule()
 }
 function start(){
  if(phase!=='ready'||!run||ui.view()==='recovery')return;
  phase='playing';ui.start()
 }
 function out(){
  if(phase!=='playing')return;
  phase='reporting';
  panel('赛会结算','<p id="liveWait">等待服务器确认名次…</p>');schedule()
 }
 function config(cfg,m){
  return {...cfg,name:m.players[m.me].name,seed:m.seed,mode:'race',players:m.players.length,live:m}
 }
 function rest(){
  if(phase!=='playing')return;
  const t=run.trial;
  restUntil=t.day+(t.hour<7?0:1);
  ui.show('resting',ui.sheet(ui.heading('Frost Lake　/　Night','在营地歇下')+'<p id="liveRest"></p><p>其他选手仍可活动。23 时统一快进，次日 7 时晨检。</p>'+ui.action(ui.back('waken','提前醒来'))))
 }
 function wake(){restUntil=0;ui.resume()}
 function tick(game,dt,view){
  if(phase==='ready'&&match.start){
   if(now()>=match.start)start();
   else if(el('liveStart'))el('liveStart').textContent='距登岸 '+Math.ceil((match.start-now())/1000)+' 秒'
  }
  if(phase!=='playing'||game!==run||!game)return dt;
  const t=game.trial;
  if(t.end){out();return 0}
  // The real clock, not per-tab frame rate, advances every participant.
  // A 10-minute match day has 592 active seconds and 8 night seconds.
  if(performance.now()-lastOK>=45000)return 0;
  const elapsed=Math.max(0,(now()-match.start)/1000),second=elapsed%600;
  const target=Math.floor(elapsed/600)*888+Math.min(592,second)+Math.max(0,second-592)*37;
  const behind=Math.max(0,target-((t.day-1)*24+t.hour-7)*37);
  const night=second>=592;
  const input=view==='world'&&!night?Math.min(dt,behind):0;
  const extra=behind-input;
  if(extra>.002){
   const ctx=game.context();
   game.gust=Math.max(game.gust,t.weather.wind);
   t.step(extra,{...ctx,moving:false,sprint:false,sleeping:!!restUntil||night&&ctx.sheltered});
   game.seconds+=extra;game.passTime(extra);
   if(t.day!==game.lastDawn&&t.hour>=7)game.dawn();
   if(t.end){out();return 0}
  }
  if(view==='resting'){
   if(t.day>=restUntil&&t.hour>=7)wake();
   else if(el('liveRest'))el('liveRest').textContent='第 '+t.day+' 天　'+Field.hourstr(t.hour)+'　·　距晨检 '+Math.ceil(600-second)+' 秒'
  }
  if(view==='world'&&night){
   ui.show('night',ui.sheet(ui.heading('Frost Lake　/　23:00','湖区入夜')+'<p>全员过夜，晨检后恢复行动。</p>'))
  }else if(view==='night'&&!night)ui.resume();
  return input
 }
 window.FrostLive={connect,open,update,join,cancel,ready,config,board,tick,out,rest,wake,
  get sizes(){return connection?Object.keys(connection.waiting).map(Number):[]},
  get active(){return phase!=='idle'&&phase!=='release'},get current(){return match}}
})();



;// The official result belongs to Trial / the match server. This is the
// local closing caption, evaluated once after the official place is known.
(()=>{
 'use strict';
 const line=(title,detail)=>({title,detail});
 function verdict(g){
  const t=g.trial,z=t.end;
  if(!z||z.won||z.reason==='断线超时')return null;
  const b=t.bag,h=g.voice?.history||{},r=t.trip||{},hours=t.hoursOut;
  const nights=Math.floor(hours/24),total=g.catches||0;
  const since=at=>Math.max(0,Math.floor(hours-(at??r.since??hours)));
  const recent=(at,limit)=>at!=null&&hours>=at&&hours-at<limit;
  const meal=since(r.lastMeal),meat=since(r.lastMeat);
  const raw=b.fish+b.meat+b.venison;
  const stored=g.structures.reduce((n,s)=>n+(s.id==='store'?s.portions||0:0),0);
  const hot=b.cooked+b.roast+b.steak+stored;
  const cabin=g.structures.some(s=>s.id==='shelter'&&s.tier===3);
  const lowFood=t.food<=20,empty=t.food<=9;
  const energy=Math.ceil(t.energy),health=Math.ceil(t.hp);
  const shelf=hot+' 份熟食';
  const thinIce=()=>line('冻透了',t.wet>=35?'衣服还没干，体温又掉了下去。':'冷得手直打颤。再不走，怕是连电台都握不住了。');
  const parched=()=>line('渴得冒烟',b.water?'水壶里还剩 '+b.water+' 份水，这一口到底没喝上。':'守着一整座湖，水壶里一滴水也没剩。');
  const exhausted=()=>line('极度劳累',recent(r.lastFall,3)?'刚才走着走着，腿就软了。先让人坐一会儿吧。':'体力只剩 '+energy+'%。连收拾背包都得分几趟。');
  const hunger=()=>{
   if(hot)return line('饿着走的',stored?'架子上还留着 '+stored+' 份烤鱼。人上船了，鱼没动。':'包里还有'+shelf+'，偏偏空着肚子上了船。');
   if(raw)return line('差一把火',b.fish?'鱼已经钓上来了。可惜到走也没烤熟。':'生肉就在包里。还没等它上火，人先上了船。');
   if(meat>=36)return line('没肉吃',meat+' 小时没开荤。回去第一顿，先点个硬菜。');
   if(!b.ration&&!b.berry&&meal>=24)return line('断粮了','已经 '+meal+' 小时没吃东西，翻遍背包也没找到一口吃的。');
   if(b.ration||b.berry)return line('饿过头了',b.ration?'应急口粮还在。到底多急才舍得拆啊？':'包里倒是还有浆果。可惜肚子已经开始打鼓了。');
   return line('弹尽粮绝','包里没吃的了。下一顿，只能指望岸上那口锅了。')
  };
  // A medical evacuation must always describe the actual trigger.
  if(!z.reason.startsWith('主动')){
   if(z.reason.includes('缺氧'))return line('水下缺氧','氧气耗尽，救援队紧急出动。');
   if(z.reason.includes('缺水'))return line('严重脱水','饮水耗尽，身体已经撑不住了。');
   if(z.reason.includes('体温'))return line('失温撤离',t.wet>25?'衣服还湿着，体温已经跌到了危险线。':'体温跌到了危险线，救援队叫停了比赛。');
   if(z.reason.includes('储备'))return line('饿到透支','最后一点身体储备也耗尽了。');
   if(z.reason.includes('精神'))return line('心气耗尽','清晨七点。人还在湖边，心早就回家了。');
   if(z.reason.includes('晨检'))return line('晨检未过','健康只剩 '+health+'%，低于 20% 的留赛线。');
   return line('医疗撤离',z.reason)
  }
  // Look for immediate danger before making fun of a short stay.
  if(t.oxygen<30||recent(r.lastHypoxia,2)&&t.hp<50)return line('差点没上来','水下那一口气，差点就没续上。');
  if(t.warm<=14)return thinIce();
  if(t.drink<=10)return parched();
  if(t.hp<25)return line('身体告急','健康只剩 '+health+'%。先撤，别等下一次晨检了。');
  if(recent(r.scrape,6))return line('摔伤退赛','脚下一软，膝盖磕上了石头。今天就走到这儿吧。');
  if(t.energy<=7||recent(r.lastFall,2)&&t.energy<=26)return exhausted();
  if(t.mind<=12)return line('想家了','电台那头问还缺什么。这回，只想听听家里人的声音。');
  if(lowFood&&!hot&&!raw){
   if(h.stolen>0&&h.stolen===Math.floor(hours/24)+1)return line('熊先开饭了','今天黑熊来过一趟，储物架上的鱼没保住。');
   if(h.dry>=2)return line('连日空军','连续 '+h.dry+' 天出竿，一条鱼也没带回来。');
   if(h.missed>=3)return line('箭比肉多','连着射空 '+h.missed+' 次。猎物跑了，肚子还在叫。');
   if(meat>=36)return hunger();
  }
  if(empty||lowFood&&meal>=18)return hunger();
  if(t.warm<29)return thinIce();
  if(t.drink<21)return parched();
  if(t.energy<17)return exhausted();
  if(t.hp<45)return line('见好就撤','健康只剩 '+health+'%。趁还能自己走，先上船。');
  if(t.mind<25)return line('孤独难熬','湖边什么声音都有，唯独少了个接话的人。');
  if(hot>=4&&t.food>40)return line('王朝谢幕','走的时候还剩 '+shelf+'。下一位选手能直接开席。');
  if(cabin)return line('新房退租','石基打了，木墙也封好了。房子留下，人先走了。');
  if(hours<48)return line('纯菜',hours<1?'接驳艇还没开远，回头又接了一趟。':hours<16?'第一晚还没到，返程的船已经叫好了。':nights?'在湖边住了一晚。第二晚，还是想睡自己的床。':'天还没亮，已经开始惦记回程的船了。');
  if(meat>=48&&!raw&&!hot&&t.food<35)return hunger();
  if(h.dry>=2)return line('鱼赢了','连续 '+h.dry+' 天出竿，最后收上来的只有鱼线。');
  if(total>=6)return line('收竿回家','一共钓了 '+total+' 条鱼。今天换鱼歇一歇。');
  if(nights>=14)return line('熬够了','守了 '+nights+' 个夜晚。今天这班船，自己选的。');
  return line('就到这儿吧','在湖边熬过 '+nights+' 个夜晚。今晚的水，不用自己烧了。')
 }
 window.Departure={verdict};
})();



;// Three end-of-run sequences, drawn through the current lake renderer. No
// independent simulation, profile writes, new GL context or animation loop.
(()=>{
'use strict';
const {sin,cos,PI,hypot,max,min,atan2}=Math;
const clamp=x=>max(0,min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
const sides=[-1,1],coal=[.083,.106,.11],steel=[.61,.63,.61],orange=[1.16,.32,.074],gold=[1.08,.69,.182],
 ivory=[.945,.939,.856],navy=[.089,.161,.191],black=[.04,.048,.051],glass=[.136,.247,.289];
const point=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z],dim=(c,x)=>c.map(v=>v*x);
const id=n=>document.getElementById(n);
let cut=null;
function camera(eye,p,fov){
 const dx=p[0]-eye[0],dy=p[1]-eye[1],dz=p[2]-eye[2],a=atan2(dx,-dz),b=atan2(dy,hypot(dx,dz));
 return {eye,front:[sin(a)*cos(b),sin(b),-cos(a)*cos(b)],side:[cos(a),0,sin(a)],
  up:[-sin(a)*sin(b),cos(b),cos(a)*sin(b)],fov:fov*min(1,innerWidth/innerHeight*.96)}
}
function block(m,o,x,y,z,c,k=0){
 const [u,h,w]=o;
 const corners=(v)=>[[u-x,v,w+z],[u+x,v,w+z],[u+x,v,w-z],[u-x,v,w-z]];
 const a=corners(h-y),b=corners(h+y);
 m.quad(...a,c,k);m.quad(...b,c,k);
 for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(a[i],a[j],b[j],b[i],c,k)}
}
function rod(m,a,b,r,color){m.pole(a,b,r,r,color,7)}
function radio(m,p){
 const at=(...q)=>point(p,...q);
 block(m,at(0,.013,0),.031,.078,.022,coal);
 block(m,at(0,.069,0),.036,.042,.03,black);
 block(m,at(0,.084,-.03),.025,.012,.002,[.3,.57,.47],8);
 for(let j=0;j<4;j++)rod(m,at(-.023,.042+j*.006,-.031),at(.023,.042+j*.006,-.031),.0019,steel);
 rod(m,at(-.022,.108,0),at(-.024,.154,0),.0085,black);
 rod(m,at(-.024,.153,0),at(-.033,.258,0),.0036,coal);
 for(let x of [.004,.021])rod(m,at(x,.108,0),at(x,.122,0),.007,x>.01?orange:steel);
 block(m,at(.035,.073,-.001),.006,.014,.013,orange)
}
// A coast crew's rigid inflatable launch. The sponsons rise and taper at
// the bow. Fenders, grab lines, outboard, steering wheel, and signal pennant.
function launch(m,t){
 const stations=[[2.08,.704,.276],[1.88,.705,.282],[1.68,.704,.283],[.5,.705,.29],[-.77,.691,.319],
  [-1.23,.655,.352],[-1.58,.573,.411],[-1.95,.413,.494],[-2.19,.234,.56],[-2.31,.018,.568]];
 for(let s of sides){
  let prev=null;
  for(const [z,x,y] of stations){
   const now=[s*x,y,z];
   if(prev){
    const hook=(a,h,dx)=>[a[0]+s*dx,a[1]+h,a[2]];
    const b=hook(now,-.255,-.093),a=hook(prev,-.255,-.093);
    m.quad(prev,now,b,a,coal);m.quad(a,b,[0,-.17,z],[0,-.17,prev[2]],navy);
    m.quad(hook(prev,-.103,0),hook(now,-.103,0),[0,.147,z],[0,.147,prev[2]],steel);
    const band=z===1.68||z===-1.23;
    m.pole(prev,now,.201,.201,band?navy:dim(orange,.9),14,27);
    m.oval(now,[.2,.2,.2],band?navy:dim(orange,.9),12,8,27);
    rod(m,hook(prev,-.026,.201),hook(now,-.026,.201),.019,black);
    for(let u of [prev,now])rod(m,hook(u,.181,.078),hook(u,.23,.082),.02,coal);
    rod(m,hook(prev,.221,.08),hook(now,.221,.08),.012,navy);
    prev=now
   }else{prev=now;m.oval(now,[.206,.209,.24],navy,12,7,22)}
  }
  // Chafe strips, lifelines and reflective patches along the tubes.
  for(const z of [-.77,-.22,.5,1.08,1.65]){
   const eye=[s*.856,.438,z];
   rod(m,[s*.838,.392,z],eye,.029,black);
   rod(m,eye,[s*.875,.455,z],.016,steel);
   if(z===1.65)continue;
   for(let i=0;i<7;i++){
    const rope=u=>[s*(.872+.059*sin(PI*u)),.447-.156*sin(PI*u),z+u*(z===-.22?.72:.567)];
    rod(m,rope(i/7),rope((i+1)/7),.008,navy)
   }
  }
  for(const z of [-.5,-.336,1.32,1.484])rod(m,[s*.891,.355,z],[s*.891,.355,z+.113],.018,ivory);
  for(let z of [-.92,.37,1.56]){
   rod(m,[s*.707,.29,z],[s*.707,.515,z],.022,coal);
   rod(m,[s*.707,.506,z],[s*.707,.524,z+.095],.021,steel)
  }
  rod(m,[s*.47,.18,1.86],[s*.47,1.68,1.79],.031,steel);
  rod(m,[s*.47,.18,1.39],[s*.47,1.46,1.8],.029,steel);
  block(m,[s*.47,1.72,1.79],.072,.04,.048,s===1?[.25,.79,.46]:[1,.23,.09],8);
  rod(m,[s*.18,.2,-.95],[s*.18,.743,-.95],.022,steel)
 }
 rod(m,[-.47,1.68,1.79],[.47,1.68,1.79],.038,steel);
 rod(m,[-.35,1.68,1.79],[-.35,2.27,1.79],.016,steel);
 let last;
 for(let i=0;i<=9;i++){
  const p=[-.35+.054*sin(7*t-i*.79),2.23-.026*sin(i+t*6),1.8+i*.058],q=point(p,0,-.29,0);
  if(i)m.quad(last.p,p,q,last.q,i===1||i===9?gold:orange,22);
  last={p,q}
 }
 block(m,[0,.19,1.88],.64,.19,.08,coal);
 block(m,[0,.165,2.26],.127,.45,.189,navy);
 m.oval([0,.534,2.256],[.247,.29,.311],coal,13,10);
 m.oval([0,.539,2.255],[.252,.064,.318],steel,14,5);
 for(let j=0;j<3;j++)rod(m,[-.115,.612+j*.033,2.54],[.115,.612+j*.033,2.54],.011,black);
 for(let z of [-.44,1.19]){
  block(m,[0,.295,z],.29,.144,.162,coal);
  m.oval([0,.39,z],[.351,.067,.266],navy,10,6,22)
 }
 rod(m,[-.18,.75,-.95],[.18,.75,-.95],.03,coal);
 block(m,[0,.5,.57],.257,.342,.174,navy);
 block(m,[0,.85,.57],.273,.021,.195,steel);
 for(let i=-1;i<=1;i++)m.oval([i*.134,.879,.685],[.053,.029,.051],black,8,4);
 const wheel=a=>[.18*cos(a),.96+.16*sin(a),.81-.077*sin(a)];
 for(let i=0;i<16;i++)rod(m,wheel(i*PI/8),wheel((i+1)*PI/8),.016,black);
 for(let a of [0,2,4])rod(m,wheel(a),[0,.918,.758],.011,steel)
}
// Longitudinal cross sections of the air ambulance. The window edges,
// rescue stripe and belly plates follow the curved cabin, not a flat decal.
function ambulance(m,ghost,t){
 const hull=[[-2.96,.12,.11,-.28],[-2.83,.46,.34,-.245],[-2.62,.69,.53,-.19],[-2.24,.87,.753,-.104],
 [-1.65,.98,.94,.004],[-1.22,1,.985,.008],[-.48,1.046,1.02,.01],[.74,1.012,.96,.04],
 [1.32,.919,.844,.09],[1.8,.727,.665,.21],[2.38,.455,.445,.309],[2.9,.296,.29,.395],
 [4.3,.226,.217,.55],[4.58,.219,.21,.59],[5.12,.203,.194,.654],[6.53,.17,.161,.842],[6.81,.14,.15,.878],[7.18,.11,.106,.911]];
 const section=(i,a,s,r=1)=>{const [z,w,h,y]=hull[i];return [s*w*cos(a)*r,y+h*sin(a)*r,z]};
 const angles=[-1.571,-1.26,-1.072,-.76,-.51,-.41,-.265,-.19,.083,.366,.628,.81,.96,1.2,1.571];
 for(const s of sides){
  for(let i=1;i<hull.length;i++){
   for(let j=1;j<angles.length;j++){
    const a=angles[j-1],b=angles[j];
    const windshield=i>=2&&i<=5&&a>=-.19&&b<=1.2;
    const window=i>=6&&i<=7&&a>=-.19&&b<=.81;
    let c=window||windshield?dim(glass,.58+.65*sin(b)):i>=12?(i===13||i===16?coal:orange):b<=-1.072?navy:b<=-.51?orange:b<=-.41?gold:b<=-.265?navy:b<=-.19?ivory:i>8||a>=.81?orange:ivory;
    const panel=[section(i-1,a,s),section(i-1,b,s),section(i,b,s),section(i,a,s)];
    if(window||windshield){
     // Convex window normals let the glass pick up moving sky reflections.
     for(const k of [0,1,2,0,2,3]){
      const u=k===0||k===3?a:b;
      const angle=i<=5?(.58-.12*(i-2)):0;
      m.v(panel[k],[s*cos(u)*cos(angle),sin(u),-sin(angle)*cos(u)],c,25,[.73,0])
     }
    }else m.quad(...panel,c,27)
   }
  }
  for(const i of [2,5,6,7,8]){
   let p;
   for(const a of angles)if(a>=-.51&&a<=(i<=5?1.2:.81)){
    const q=section(i,a,s,1.005);if(p)rod(m,p,q,.03,coal);p=q
   }
  }
  for(let i=2;i<=8;i++)for(let a of [-.19,i<=5?1.2:.81])rod(m,section(i,a,s,1.002),section(i-1,a,s,1.003),.025,coal);
  for(let i=2;i<5;i++)rod(m,section(i,.08,s,1.01),section(i+1,.08,s,1.01),.009,steel);
  // Tail-side winch, boom and the six-spoke blue medical emblem.
  const badge=[s*.998,.215,.985];
  m.pole(point(badge,-s*.065,0,0),point(badge,s*.009,0,0),.241,.239,ivory,17);
  for(let j=0;j<3;j++){
   const a=j*PI/3,p=d=>point(badge,.033*s,cos(a)*d,sin(a)*d);
   rod(m,p(-.154),p(.154),.045,[.052,.25,.525])
  }
  for(let z of [-.84,.36])rod(m,[s*1.011,-.252,z],[s*1.018,-.252,z+.217],.028,steel);
  for(let z of [-1.06,1.034]){
   rod(m,[.544*s,-.63,z],[1.024*s,-1.403,z+.102],.058,navy);
   rod(m,[.93*s,-1.03,z],[1.233*s,-.96,z],.032,steel)
  }
  rod(m,[s*1.23,-.96,-1.06],[s*1.23,-.96,1.034],.04,steel);
  rod(m,[s*1.025,-1.386,-1.48],[s*1.025,-1.386,1.66],.067,coal);
  rod(m,[s*1.025,-1.386,-1.48],[s*1.025,-1.257,-1.81],.062,coal);
  m.oval([s*.358,.874,.347],[.432,.369,1.29],orange,14,7);
  m.pole([s*.404,.923,1],[s*.405,.947,1.777],.19,.143,coal,12);
  m.pole([s*.403,.947,1.78],[s*.403,.947,1.79],.119,.119,black,12);
  m.oval([.43*s,.91,-.572],[.246,.155,.227],black,8,5);
  // Identification panels and search-and-rescue chevrons.
  for(let j=0;j<3;j++)rod(m,[s*.144,.788,6.32-j*.188],[s*.163,.996,6.236-j*.188],.036,ivory);
  const wing=[[0,.719,5.73],[s*1.35,.792,5.733],[s*1.35,.798,6.046],[0,.756,6.225]];
  m.quad(...wing,orange);
  rod(m,wing[1],wing[2],.028,coal);
  rod(m,[s*.12,.447,3.74],[s*.124,.768,3.67],.038,coal)
 }
 rod(m,[.843,.69,-.328],[1.316,.878,-.29],.049,steel);
 m.pole([1.239,.87,-.656],[1.239,.87,-.173],.102,.113,coal,11);
 rod(m,[1.239,.865,-.355],[1.239,.527,-.354],.011,steel);
 m.oval([1.239,.532,-.354],[.048,.078,.047],gold,7,5);
 m.quad([0,.73,6.229],[0,2.28,6.781],[0,2.28,7.165],[0,.81,7.194],orange);
 m.quad([0,1.925,6.661],[0,2.036,6.701],[0,2.036,7.178],[0,1.925,7.178],ivory);
 rod(m,[0,2.26,6.78],[0,2.26,7.16],.047,coal);
 m.oval([0,2.33,6.937],[.068,.068,.068],[1,.31,.09],8,4,8);
 rod(m,[.348,1.221,6.793],[-.36,1.221,6.793],.07,coal);
 rod(m,[0,.947,-.05],[0,1.541,-.05],.089,steel);
 m.oval([0,1.554,-.05],[.312,.109,.312],coal,12,5);
 for(let a=0;a<4;a++){
  const blade=(r,w)=>[r*cos(u)-w*sin(u),1.55+r*.027,-.05+r*sin(u)+w*cos(u)];
  const u=t*33.3+a*PI*.5;
  rod(m,blade(0,0),blade(.85,0),.053,steel);
  m.quad(blade(.7,-.142),blade(5.59,-.128),blade(5.55,.093),blade(.7,.116),coal);
  m.quad(blade(5.28,-.13),blade(5.43,-.13),blade(5.43,.098),blade(5.28,.098),gold);
  const tail=(d,r)=>[.379,1.221+d*sin(t*131+a*PI/2)+r*cos(t*131+a*PI/2),6.793+d*cos(t*131+a*PI/2)-r*sin(t*131+a*PI/2)];
  m.quad(tail(.067,-.063),tail(.82,-.063),tail(.85,.052),tail(.067,.074),navy);
  m.quad(tail(.76,-.061),tail(.818,-.061),tail(.818,.052),tail(.76,.052),ivory);
  // Exposure trails soften rotor strobing against the sky.
  for(let j=0;j<7;j++){
   const q=(r,k)=>[r*cos(u-.065*k),1.57+r*.027,-.05+r*sin(u-.065*k)];
   const col=[.17,.19,.21],alpha=.185-j*.023;
   for(let [r,k] of [[1,j],[5.57,j],[5.57,j+1],[1,j],[5.57,j+1],[1,j+1]])ghost.v(q(r,k),[0,1,0],col,11,[alpha,0])
  }
 }
 m.oval([0,-.706,-2.324],[.149,.14,.184],coal,11,6);
 m.oval([0,-.761,-2.44],[.113,.103,.071],[1,.93,.74],9,5,8)
}

// Everything in a shot is defined in landing coordinates, looking out to
// the lake. Reset the heading for the opposite shore (North Creek).
function landing(g){
 const o=g.config.basin?Basin.site(g.config.basin):{x:0,z:5,a:0,name:'倒木湾'},k=o.a?-1:1;
 const P=(x,y,z)=>[o.x+k*x,y,o.z+k*z];
 let best=-Infinity,spot;
 // A player can dig or build at the drop point. Prefer the nearest open
 // patch, and allow some space for both camera positions.
 for(const z of [-1,-2,0,-3])for(const x of [0,1,-1,2,-2,3,-3]){
  const [u,,v]=P(x,0,z),h=g.e.height(u,v);
  let score=-hypot(x,z+1)-(h<.035?20:0);
  for(const b of g.structures){
   if(hypot(u-b.x,v-b.z)<2.7)score-=12
  }
  if(score>best){best=score;spot=[x,h,z]}
 }
 return {o,P,spot}
}
function onShore(m,f,shot){
 const {g,t,med,win,spot:[x,y,z],P,o}=f;
 const close=shot===0,up=win?smooth((t-2.77)/.84)*(1-.94*smooth((t-6.63)/2.06)):0;
 const call=f.tap?smooth((t-.04)/.57)*(1-smooth((t-2.82)/.57)):smooth((t-.04)/.96)*(1-smooth((t-1.86)/.88));
 const slump=med?smooth((t-.25)/1.8):0;
 const lean=med?.28+.23*slump+.024*sin(6*t):.16+.02*sin(2*t)-up*.22;
 let device;
 const arm=(s,A)=>{
  if(close&&s===1){
   device=point(A,-.041*call,-.376+.368*call,-.284-.027*sin(call*PI)-.044*call);
   return {at:device,axis:[0,1,0],out:[.63,0,.75],radius:.033}
  }
  if(med)return {wrist:point(A,.048*s,-.459,-.144),palm:[.25,0,-1]};
  if(!close&&win){
   const arc=sin(up*PI);
   return {wrist:point(A,s*(.073+.19*up+.15*arc),-.48+.896*up,-.134-.235*arc),
    elbow:point(A,s*(.071+.147*up+.086*arc),-.255+.423*up,-.055-.233*arc),palm:[0,.12,-1]}
  }
 };
 const base=P(x,y,z);
 m.pose(...base,o.a+(close?.087:-.24));
 Models.player(m,{...f.hero,time:t,preview:close,crouch:med?.3+.52*slump:0,
  headYaw:close?.24*call-.05:sin(t*1.7)*.165,headPitch:med?-.145:.055-.098*call+.32*up,
  headRoll:med?.095:.02*sin(3*t),action:{arm,lean}});
 if(device)radio(m,device);
 return base
}
function pickup(m,ghost,f,env,z){
 const {P,o,t}=f,heave=.024*sin(t*4.04),a=o.a;
 const seat=(dz,pilot)=>{
  const grip=pilot?[.17,.843,-.38]:[.12,.639,-.51];
  const opts=pilot?{job:'athlete',look:{coat:3,skin:2,hat:1,hair:4,beard:2}}:f.hero;
  Models.player(m.pose(...P(0,.113+heave,z+dz),a),{...opts,time:t,headYaw:pilot?.05*sin(t*2):.7-.56*smooth((t-3.67)/1.61),headPitch:.1,
   action:{hip:[0,.465,0],lean:.17+.024*sin(t*4),arm:s=>({
    at:[s*grip[0],grip[1],grip[2]],axis:pilot?[0,1,-.46]:[1,0,0],out:[0,.68,.69],radius:.022
   })}})
 };
 launch(m.pose(...P(0,heave,z),a),t);
 seat(1.19,true);seat(-.44,false);
 const trail=f.rings;
 for(let i=0;i<12;i++){
  const age=(i+t*5.25)%12/5.25;
  const [x,,v]=P(0,0,z+1.34+age*2.2);
  trail.set([x,v,env.time-age,1.1],i*4)
 }
 env.rings=trail;env.ringCount=12;
 ghost.pose(...P(0,0,z),a);
 // A broken feather of spray, not straight opaque rails. Each patch
 // consists of four triangles with opacity falling off to its perimeter.
 const foam=[.83,.91,.913],normal=[0,1,0];
 function fleck(x,y,d,w,r,a){
  const p=[x,y,d],q=[[x-w,y,d],[x,.007,d-r],[x+w,y,d],[x,.007,d+r]];
  for(let j=0;j<4;j++){
   ghost.v(p,normal,foam,11,[a,0]);ghost.v(q[j],normal,foam,11,[0,0]);
   ghost.v(q[(j+1)%4],normal,foam,11,[0,0])
  }
 }
 for(let j=0;j<193;j++){
  const b=(j*.618+t*.414)%1,v=1-b;
  for(let s of sides){
   const n=sin(j*13+s*6),d=.053+.132*b+.025*cos(j*111);
   const u=.78+b*1.92+(.094+b*.53)*n+.073*cos(b*34+s);
   fleck(s*u,.016+.086*v*v*(.5+.5*cos(j*43)),-1.25+6.3*b,d,d*1.5,.54*v);
   fleck((.09+1.22*b)*n,.031+.042*v*v,2.44+5*b,d*2.6,d*2.34,v*.53)
  }
 }
}
function frame(f){
 const {second,third}=f;
 const {g,t,med,win,P,o,spot:[x,h,z]}=f,m=g.actorBuffer,ghost=g.effectsBuffer;
 const shot=t<second?0:t<third?1:2;
 const pan=g.steady?0:(t-[0,second,third][shot])/3;
 const env={season:g.trial.season,structures:g.structures,time:g.seconds+t,wind:med?.64:.22,rain:med?.28:.03,hour:med?8.5:win?7.73:17.4,under:false,fire:0,lightAt:[0,-10,0]};
 let cam;
 m.a.length=0;ghost.a.length=0;m.pose();ghost.pose();
 if(shot===0||win){
  env.hiker=onShore(m,f,shot);
  const eye=(dx,dy,dz)=>P(x+dx,h+dy,z+dz);
  if(shot===0){
   env.lightAt=eye(.41,1.47,-.92);env.fire=med?.38:o.a?.29:.18;
   cam=camera(eye(.693-.29*pan,med?1.39:1.55,-1.92),eye(.015,med?1.227:1.427,-.194),2.42+.18*pan)
  }
  else if(shot===1)cam=camera(eye(-1.68+.73*pan,.975,-3.92),eye(.08,1.153,0),2.3);
  else cam=camera(eye(1.23+.59*pan,1.267+.453*pan,3.48+.76*pan),eye(-1.07,1.15,-.28),1.86);
 }else if(med||f.air){
  const dt=t-second,rot=1.28-.68*smooth((t-4.7)/4);
  const X=-2+dt*1.8,Y=4.42+.23*dt+.082*dt*dt,Z=-15-.24*dt*dt;
  const origin=P(X,Y,Z);
  ambulance(m.pose(...origin,o.a+rot),ghost.pose(...origin,o.a+rot),t);
  cam=shot===1?camera(P(4.12,5.12+pan,-4.35),P(-1.45,5.16,-15),1.81):
   camera(P(4.44,2,-3.29),P(-2.03,8,-16),1.42);
 }else{
  const v=-10.95-(t-second)*2.2;
  pickup(m,ghost,f,env,v);
  cam=shot===1?camera(P(4.84,1.55+.59*pan,v-3.26),P(0,.846,v+.21),2.23):
   camera(P(7.79,3.335+.31*pan,-7.49),P(-4.29,.582,v+.9),1.76)
 }
 m.pose();ghost.pose();
 window.Wild?.draw(m,ghost,g.cove,{...cam,...env,day:g.trial.day,seed:g.trial.seed});
 g.r.buffer('actors',m,true);g.r.buffer('ghost',ghost,true);
 g.r.draw(cam,env)
}
// Route music and effects through the user's existing level controls.
// Keep the whole cue cancellable, including notes that haven't started yet.
function sound(f){
 const bus=Sounds.film?.();
 if(!bus)return;
 const {ac,actions,score}=bus,now=ac.currentTime,all=[];
 const channel=target=>{const n=ac.createGain();n.connect(target);return n};
 const music=channel(score),fx=channel(actions);
 f.stop=()=>{
  const t=ac.currentTime;
  fx.gain.setTargetAtTime(0,t,.014);music.gain.setTargetAtTime(0,t,.024);
  for(const src of all)src.stop(t+.117);
  setTimeout(()=>{fx.disconnect();music.disconnect()},145)
 };
 const staticNoise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
 const buf=staticNoise.getChannelData(0);
 for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1;
 function swell(out,start,d,hz,level,attack=.027,type='sine'){
  const a=now+start,gain=channel(out),g=gain.gain;
  let n;
  if(type==='static'){
   n=ac.createBufferSource();n.buffer=staticNoise;n.loop=true;
   const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=hz;filter.Q.value=.84;
   n.connect(filter).connect(gain)
  }else{
   n=ac.createOscillator();n.type=type;n.frequency.value=hz;n.connect(gain)
  }
  g.setValueAtTime(0,a);g.linearRampToValueAtTime(level,a+attack);
  g.exponentialRampToValueAtTime(.0001,a+d);
  n.start(a);n.stop(a+d+.03);all.push(n);
  return gain
 }
 for(const t of f.tap?[.23,3.06]:[.5,2.36]){
  swell(fx,t,.31,2630,.061,.03,'static');swell(fx,t,.142,881,.025,.009);
  swell(fx,t+.08,.124,t<2?1175:659,.021,.01)
 }
 if(f.med){
  for(let i=0;i<6;i++){
   const t=.09+i*.375+.016*i*i;
   swell(fx,t,.42,58,.106,.049);swell(fx,t+.18,.21,71,.069,.031)
  }
 }
 const notes=f.med?[[55,110,165,233],[49,73,147,196],[73,110,146,220]]:
  f.win?[[73,146,220,330],[98,146,247,294,392],[110,165,220,330,440],[146,220,293,370,440,587]]:
  [[73,146,220,277],[49,98,146,196],[55,110,165,220],[73,146,220,294]];
 const when=[0,f.second-.19,f.second+1.43,f.third+.09];
 notes.forEach((chord,j)=>chord.forEach((hz,i)=>{
  const t=when[j]+i*(j===3?.113:.066),level=.128/(1+i*.39);
  swell(music,t,3.825,hz,level,.49,'triangle');
  swell(music,t+.01,3.13,hz*2.003,level*.35,.23)
 }));
 if(!f.win){
  const engine=channel(fx),g=engine.gain;
  g.setValueAtTime(0,now);g.linearRampToValueAtTime(1,now+f.second+.01);g.linearRampToValueAtTime(.55,now+f.third-.12);g.linearRampToValueAtTime(0,now+f.duration-.5);
  for(const [hz,vol] of [[(f.med||f.air)?44:63,.072],[(f.med||f.air)?87:127,.027],[(f.med||f.air)?132:258,.013]])swell(engine,0,f.duration-.2,hz,vol,4.86,'triangle');
  swell(engine,0,f.duration-.2,520,.107,4.4,'static');
  if(f.med||f.air){
   const blades=ac.createOscillator(),depth=ac.createGain();
   depth.gain.value=.65;blades.frequency.value=15.93;
   blades.connect(depth).connect(g);blades.start(now+2.04);blades.stop(now+5.84);all.push(blades)
  }
 }else{
  for(let i=0;i<3;i++){
   const t=2.63+i*1.47;
   swell(fx,t,1.63,54,.112,.059);swell(fx,t,1.33,171,.134,.045,'static')
  }
 }
}
const slate=`<style>
#endFilm{position:absolute;inset:0;overflow:hidden;color:#fcf6e7;background:linear-gradient(180deg,#06101766,transparent 36%,transparent 58%,#03111aac),radial-gradient(ellipse at center,transparent 54%,#04131b70);--letter:8.5vh}
#endFilm::before,#endFilm::after{content:"";position:absolute;left:0;right:0;background:#050c0f;height:var(--letter);z-index:2}
#endFilm::after{bottom:0}
#endFilm .slate,#endFilm .endCard,#endFilm .track{position:absolute;left:var(--pad);z-index:3;color:#d9c292;font:600 clamp(12px,1.7vh,19px)/1.35 var(--num);letter-spacing:.19em}
#endFilm .slate{top:0;height:var(--letter);display:flex;align-items:center;gap:1.4em}
#endFilm .slate b{color:#f8f2e0;font:500 1em var(--sans);letter-spacing:.13em}
#endFilm .slate i{height:1px;width:3.5em;background:#d9c292}
#endFilm .endCard{top:33%;max-width:min(44vw,38em);z-index:0;text-shadow:0 2px 19px #0008}
#endFilm .endCard strong{display:block;color:#fff7e5;font:900 clamp(36px,7.8vh,108px)/1.19 var(--serif);letter-spacing:.07em;margin:.33em 0 .3em}
#endFilm .endCard span{display:block;color:#efebdf;font:400 clamp(15px,2.03vh,27px)/1.65 var(--sans);letter-spacing:.08em}
#endFilm .endCard span+span{margin-top:.45em;max-width:22em;text-wrap:pretty}
#endFilm .endCard em{display:block;color:#dcc187;letter-spacing:.16em;font:500 clamp(13px,1.92vh,24px) var(--sans)}
#endFilm .signal .english{font:500 clamp(15px,2.12vh,24px)/1.45 var(--sans);letter-spacing:.02em;color:#fff7df}
#endFilm .shade,#endFilm .cut{position:absolute;inset:0;background:linear-gradient(90deg,#020d13de,#04101880 32%,transparent 67%)}
#endFilm .cut{background:#040b0f}
#endFilm .signal{position:absolute;bottom:15%;text-shadow:0 1px 7px #001018,0 1px 2px #001018;left:0;right:0;text-align:center;font:500 clamp(16px,2.48vh,30px)/1.46 var(--sans);letter-spacing:.099em}
#endFilm .signal small{display:block;margin-bottom:.46em;font:600 .67em/1 var(--sans);letter-spacing:.28em;color:#ffda94}
#endFilm .track{right:calc(var(--pad) + 10em);bottom:calc(var(--letter)*.5);background:#a8beb442;height:1px}
#endFilm .track i{display:block;width:100%;height:1px;background:var(--brass);transform-origin:left}
#skipFilm{position:absolute;z-index:3;right:var(--pad);bottom:0;height:var(--letter);padding:0;letter-spacing:.14em;font:500 clamp(13px,1.96vh,22px) var(--sans)}
#skipFilm kbd{font:500 .77em var(--sans);border:1px solid #ffffff75;padding:.17em .75em .23em;border-radius:.23em}
@media(max-aspect-ratio:6/5){#endFilm .endCard{top:56%;left:7vw;max-width:86vw}#endFilm .endCard strong{font-size:7.6vw}#endFilm .endCard span{font-size:3.1vw}#endFilm .shade{background:linear-gradient(0deg,#041018ed,transparent 56%)}#endFilm .slate i{width:1em}#endFilm .slate{font-size:2.8vw}}
</style>
<section id="endFilm">
 <div class="slate">FROST LAKE <i></i><b></b></div>
 <div class="shade"></div>
 <div class="endCard"><div></div><strong></strong><span></span><span></span></div>
 <div class="signal"><small></small><div class="english"></div><div class="reply"></div></div>
 <div class="cut"></div>
 <div class="track"><i></i></div>
 <button id="skipFilm">跳过 <kbd>空格</kbd></button>
</section>`;
function caption(f){
 const {t,med,win,dc,g,el,second,third,duration,tap}=f,first=t<second;
 const a=smooth((t-third)/.76),msg=first?0:1;
 el.panel.style.opacity=el.shade.style.opacity=a;
 el.track.style.transform='scaleX('+t/duration+')';
 const fade=max(1-smooth(t/.43),1-smooth(Math.abs(t-second)/.23),1-smooth(Math.abs(t-third)/.29),smooth((t-duration+.61)/.61));
 el.cut.style.opacity=fade;
 el.signal.style.opacity=(1-fade)*smooth((t-.33)/.34)*(1-smooth((t-third+.5)/.4));
 if(!f.spoken&&((tap&&first&&t>=.54)||(win&&t>=second))){
  f.spoken=true;
  Sounds.voice(tap?'tapout':'relief',0)
 }
 el.signal.hidden=window.Voice?.captions===false;
 el.english.hidden=!(tap&&first&&f.spoken);
 const line=med?['已收到定位，请留在原地。','看到你了。我们这就接你回去。']:
  win?['最后一位对手已撤离。你赢了！',id('dialogue').textContent]:
  dc?['失去联络，已中止比赛。','接驳艇已返航。']:
  [f.spoken?FrostLines.tapout[0]:'',f.air?'收到。直升机已经出发了。':'收到。接驳艇已经出发了。'];
 const by=med?'救援队':(tap?first:win&&!first)?g.trial.name:'赛事电台';
 if(el.speaker.textContent!==(line[msg]?by:''))el.speaker.textContent=line[msg]?by:'';
 if(el.line.textContent!==line[msg])el.line.textContent=line[msg]
}
function overlay(f){
 const {g,win,med,dc,o}=f,b=g.trial,z=b.end;
 id('ui').innerHTML=slate;
 const root=id('endFilm'),get=q=>root.querySelector(q);
 f.el={panel:get('.endCard'),shade:get('.shade'),signal:get('.signal'),speaker:get('small'),line:get('.reply'),english:get('.english'),track:get('.track i'),cut:get('.cut')};
 f.el.english.textContent='I am officially tapping out.';
 f.el.english.hidden=true;
 get('.slate b').textContent=o.name+'　/　第 '+b.day+' 天';
 const review=z.verdict;
 const label=get('.endCard div');
 if(review){
  const heading=document.createElement('em');
  heading.textContent=med?'赛事评估　/　医疗撤离':'赛事评估　/　主动退赛';
  label.append(heading)
 }else label.textContent=win?'01　/　LAST STANDING':'SIGNAL LOST';
 get('strong').textContent=win?'最后的留守者':dc?'比赛中止':review?.title||(med?'紧急撤离':'主动退赛');
 const [person,memory]=root.querySelectorAll('span');
 person.textContent=b.name+(z.rank?'　·　第 '+z.rank+' 名':'　·　独自求生');
 const nights=b.day-1;
 memory.textContent=review?review.detail:med?z.reason:dc?'失去联络超时':nights?'在湖边度过了 '+nights+' 个夜晚'+(g.catches?'，钓起 '+g.catches+' 条鱼。':'。'):win?'今天，寒霜湖只剩我一个人。':g.catches?'还记得今天上钩的第一条鱼。':'下次，我想留下来看一回日出。';
 id('skipFilm').onclick=skip
}
function skip(){
 const current=cut;if(!current)return;
 cut=null;
 try{window.Voice?.stop();current.stop?.()}finally{current.done()}
}
function tick(dt){
 if(!cut)return;
 cut.t+=dt;
 if(cut.t>=cut.duration)return skip();
 frame(cut);caption(cut);window.Highlights?.film(cut.g,cut.t,cut.second,cut.third)
}
function start(g,done){
 if(cut)return;
 const {won:win,reason}=g.trial.end;
 const dc=reason==='断线超时',med=!win&&!dc&&!reason.startsWith('主动');
 const tap=!win&&!dc&&!med,second=tap?3.36:2.64,third=second+2.88;
 const duration=third+(g.trial.end.verdict?4.95:3.68);
 const f=cut={g,done,air:g.trial.season?.ice>.24,t:0,med,win,dc,tap,second,third,duration,rings:new Float32Array(48),hero:{job:g.trial.job,stats:g.trial.stats,look:g.config.look},...landing(g)};
 try{
  id('weather').className='';
  id('toast').classList.remove('up');
  g.cove.vegetation?.(f.o.x,f.o.z,true);
  g.r.refView=null;g.r.dirty=true;
  overlay(f);
  tick(0);
  try{sound(f);if(med)Sounds.voice('pant',0)}catch(e){console.warn('撤离音效暂不可用',e)}
 }catch(e){console.error('结尾镜头无法播放',e);skip()}
}
window.Finale={start,tick,skip,get active(){return !!cut}};
})();



;(()=>{
'use strict';
const $=s=>document.getElementById(s),root=$('ui'),canvas=$('lake'),hud=$('hud'),{names,material,buildList,hourstr,groundActions}=Field;
const size=innerWidth;
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt()+';');
const key='oneMore.frost.winter.',get=(k,v=null)=>{try{return JSON.parse(localStorage.getItem(key+k))??v}catch{return v}};
function put(k,v){try{if(v==null)localStorage.removeItem(key+k);else localStorage.setItem(key+k,JSON.stringify(v));return true}catch{return false}}
const prefs=get('prefs',{volume:.73,music:.55,quality:1,speed:1,hints:true});
prefs.marks??='scan';
prefs.voice??=.88;prefs.subtitles??=true;
prefs.live??=true;
prefs.steady??=true;prefs.lowBlood??=false;
// Lower the rendering load for this page only. Never overwrite the player's
// quality preference, and keep a failed load separate from the survival slot.
const priorFailure=get('lastError');
let safeGraphics=!!(priorFailure&&Date.now()-Date.parse(priorFailure.at)<30*60*1000&&
 (priorFailure.graphics||/图形上下文|图形设备/.test(priorFailure.reason)));
const quality=()=>safeGraphics?0:prefs.quality;
let data=get('profile',{days:0,champ:0,rank:0,coins:0,xp:0,history:[]});
let cfg=get('setup',{name:'林野',mode:'race',players:4,job:'carpenter',stats:[2,2,2],gear:Trial.gear.slice(0,10).map(o=>o.id)});
cfg.look=get('look',cfg.look);
let game=null,r=null,view='home',pending=null,backTo='home',timer=0,prev=performance.now(),active=false,album=0,launching=false;
const btn=(id,title,ico='',cls='',attrs='')=>'<button type="button" class="'+cls+'" data-do="'+id+'" '+attrs+'>'+(ico?icon(ico,22):'')+title+'</button>';
const go=(id,title)=>btn(id,title+icon('arrow',23),'','go');
const back=(id='back',title='返回')=>btn(id,title,'back');
const logo='<svg class="crest" aria-hidden="true"><use href="#crest"/></svg>';
// Always link directly. Never pass a playtest URL, query string or referrer to Bilibili.
const creatorLink='<a class="creatorLink" href="https://space.bilibili.com/1175933148" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" aria-label="在新标签页打开鱼鳍学妹的 B 站主页">'+
 '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 2l4 4m8-4-4 4"/><rect x="2" y="6" width="20" height="15" rx="4"/><path d="M8 12v3m8-3v3"/></svg>'+
 '<span>鱼鳍学妹</span><small>B 站主页</small><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3 13 13 3M4 3h9v9"/></svg></a>';
const heading=(en,zh)=>'<div class="cap">'+en+'</div><h2>'+zh+'</h2>';
const row=(label,value)=>'<div class="row"><strong>'+label+'</strong><div>'+value+'</div></div>';
const action=(inner)=>'<div class="actions">'+inner+'</div>';
const sheet=(inner,wide=false)=>'<div class="panel"><div class="sheet'+(wide?' wide':'')+'">'+inner+'</div></div>';
function toast(s){
 clearTimeout(timer);$('toast').textContent=s;$('toast').classList.add('up');
 timer=setTimeout(()=>$('toast').classList.remove('up'),2550)
}
function fade(){const el=$('screen');el.classList.add('black');setTimeout(()=>el.classList.remove('black'),430)}
function sound(){Sounds.setVolume(prefs.volume);Sounds.setMusic(prefs.music);Sounds.setVoice(prefs.voice);Voice.subtitles(prefs.subtitles)}
function unlock(){if(document.pointerLockElement)document.exitPointerLock()}
// Keep the original interruption even if the browser rejects subsequent
// context requests. Only store failures, locally, apart from the save slot.
function recordFailure(info){
 const run=game||pending;
 if(run){
  info.frame=run.r?.frame;
  info.scene=run.rod?'钓鱼':run.p?.aboard!=null?'乘船':run.under?'潜水':run.swim?'游泳':run.third?'陆地 · 第三人称':'陆地 · 第一人称';
 }
 put('lastError',info);
 const list=get('interruptions',[]);
 if(!Array.isArray(list))return;
 if(!list.length&&priorFailure?.at)list.push(priorFailure);
 if(list.at(-1)?.detail&&list.at(-1).detail===info.detail)list.pop();
 put('interruptions',list.slice(-5).concat(info))
}
function failureHistory(){
 const list=get('interruptions',[]);
 if(!Array.isArray(list)||!list.length)return '';
 const lines=list.slice().reverse().map(o=>{
  const where=o.day?'第 '+o.day+' 天 '+hourstr(o.hour):'场景加载';
  const line=[new Date(o.at).toLocaleString(),where,o.scene,o.frame?'第 '+o.frame+' 帧':'',o.detail||o.reason].filter(Boolean).join(' · ');
  return '<p style="overflow-wrap:anywhere">'+esc(line)+'</p>'
 });
 return '<details><summary>最近的中断记录 · 仅保存在此浏览器</summary>'+lines.join('')+'</details>'
}
// The optional title tour borrows the main renderer. It has no Trial, clock, save slot or input.
let tour=null,menuTicket=0;
function stopTour(){
 ++menuTicket;tour=null;document.body.classList.remove('live');
 document.body.style.removeProperty('--curtain')
}
function tourFallback(){
 stopTour();safeGraphics=true;toast('实景暂时不可用，本次切回原画')
}
async function graphics(){
 const instance=r??=new Renderer(canvas,safeGraphics);
 if(instance.fallback)safeGraphics=true;
 try{await instance.ready}
 catch(error){if(r===instance)r=null;throw error}
 if(instance!==r||instance.g.isContextLost())throw Error('图形环境中断，请重试。');
 return instance
}
async function startTour(){
 const ticket=++menuTicket;
 await new Promise(f=>setTimeout(f,r?50:650));
 if(ticket!==menuTicket||view!=='home')return;
 try{
  await graphics();
  if(ticket!==menuTicket||view!=='home')return;
  if(r.g.isContextLost())return tourFallback();
  r.resize(quality());
  const sea=new Land.Cove(r,{seed:73933});
  const empty=new Mesh();
  for(const name of ['actors','ghost','annex'])r.buffer(name,empty);
  tour={sea,birds:new Birds({trial:{seed:73933,hour:8,weather:{rain:0}},p:{x:0,z:5},e:sea.e}),index:Math.floor(Math.random()*4),clock:0,elapsed:0,last:0,sprites:new Mesh(true),mist:new Mesh(true)};
 }catch(e){if(ticket===menuTicket)tourFallback()}
}
const angles=[
 // x, z, eye height, yaw, pitch, pan, time, lateral travel
 [0,4.55,1.56,-.16,-.106,.235,7.1,1.02],
 [-8,-18,1.08,-.61,-.071,.29,17.93,2.96],
 [2.36,3.5,.81,-.78,-.083,-.255,7.46,.44],
 [2.11,-10.1,6.5,-.11,-.24,.36,17.51,3.6]
];
function lobbyFrame(now){
 const t=tour;
 if(!t||document.hidden||document.body.dataset.editing||now-t.last<(r.soft?96:42))return;
 const dt=t.last?Math.min(.25,(now-t.last)/1000):0;t.last=now;t.clock+=dt;t.elapsed+=dt;
 if(t.elapsed>=13){
  t.index=(t.index+1+Math.floor(Math.random()*3))%4;t.elapsed=0;r.refView=null;r.dirty=true
 }
 const [x,z,h,yaw,b,pan,hour,drift]=angles[t.index],v=prefs.steady?0:t.elapsed/13-.5,a=yaw+v*pan;
 const px=x+v*drift*Math.cos(yaw),pz=z+v*drift*Math.sin(yaw);
 const cam={eye:[px,Math.max(t.sea.e.height(px,pz),0)+h,pz],
  front:[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)],
  side:[Math.cos(a),0,Math.sin(a)],up:[-Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)],fov:1.64};
 t.sea.vegetation(px,pz);
 const m=t.sprites,f=t.mist;m.a.length=f.a.length=0;m.pose();f.pose();
 window.Wild?.draw(m,f,t.sea,{...cam,time:t.clock,wind:.24,rain:0,day:1,hour,seed:73933});
 const wildlife={cam,p:{x:px,z:pz},trial:{seed:73933,hour,day:1,weather:{rain:0}},e:t.sea.e};
 t.birds.update(wildlife,dt);t.birds.draw(wildlife,m,f);
 r.buffer('actors',m,true);r.buffer('ghost',f,true);
 r.draw(cam,{time:t.clock,hour,wind:.24,rain:0,fire:0,lightAt:[0,-10,0],under:false});
 document.body.classList.add('live');
 document.body.style.setProperty('--curtain',String(Math.max(0,1-Math.min(t.elapsed,13-t.elapsed)/.93)))
}
function show(id,content){
 if(id==='build')$('toast').classList.remove('up');
 if(view==='fauna')Atlas.close();
 if(Meet.phase)Meet.close();
 if(id!=='home')stopTour();
 if(id==='home'||id==='brief'||id==='setup')$('weather').className='';
 view=id;hud.hidden=id!=='world';document.body.classList.toggle('playing',!!game&&id!=='home'&&id!=='setup'&&id!=='brief');
 if(id!=='world'){
  unlock();
  if(game){game.keys={};game.grab=false;FieldKit.cancelHold(game);if(game.hunt)delete game.hunt.nextTool;dragging=false;drawing=false}
  Sounds.update({scene:id==='result'?'result':game?'game':'menu',paused:!!game})
 }
 root.innerHTML=content;root.scrollTop=0
}
const live=window.FrostLive;
function home(){
 game=null;pending=null;launching=false;
 const sv=get('saved'),items=[
 ...(sv?[['load','继续生存','DAY '+String(sv.trial.day).padStart(2,'0')+' · '+hourstr(sv.trial.hour)]]:[]),
 ['race','生存竞赛','CHALLENGE'],['solo','独自求生','SOLO'],['avatar','选手外观','CHARACTER'],['history','生存档案','JOURNAL'],['settings','游戏设置','SETTINGS']
 ];
 show('home','<div id="home"><div class="haze"></div><header class="between"><div class="wordmark">'+logo+'<div>荒野生存竞赛<small>WILDERNESS SERIES</small></div></div><div class="flex">'+(live?btn('online','<i class="lakeSignal"></i>真人匹配 <small id="liveCount"></small>','','','id="liveDoor"'):'')+btn('mute','','volume','round','aria-label="切换音量"')+btn('fullscreen','','eye','round','aria-label="切换全屏" title="全屏"')+'</div></header>'+
 '<div class="intro"><h1>再熬一天<span class="seal">荒野</span></h1><div class="subbrand">ONE MORE DAY</div>'+
 '<nav class="menu">'+items.map(([id,n,en],i)=>btn(id,n+'<small>'+en+'</small>','',i===0?'on':'')).join('')+'</nav></div>'+
 '<footer><div class="corner">'+icon('compass',29)+'<span>第 一 季</span><small>01　/　北方林海</small></div>'+creatorLink+'<div class="location">加拿大　·　寒霜湖<small>FROST LAKE　/　ONTARIO</small></div></footer></div>');
 live?.update();
 if(prefs.live&&!safeGraphics)startTour();
 if(prefs.volume===0)root.querySelector('[data-do=mute]').innerHTML=icon('mute')
}
function tabs(id,list,selected){
 return '<div class="tabs">'+list.map(([v,n])=>btn(id+'-'+v,n,'',v===selected?'chosen':'','aria-pressed="'+(v===selected)+'"')).join('')+'</div>'
}
function recommended(g){
 const winter=cfg.mode==='solo'&&cfg.climate;
 if(!winter)return g.recommended;
 if(g.id==='blanket')return true;
 if(g.id==='bottle')return false;
 if(winter===2&&['rope','shovel'].includes(g.id))return g.id==='shovel';
 return g.recommended
}
const departureHint=()=>['九月下旬 · 午后有雨','初雪 · 备好干柴与毛毯','封湖 · 带折叠铲凿冰更快'][cfg.climate||0];
function syncLoadout(){
 if(cfg.mode==='solo'&&$('departureHint'))$('departureHint').textContent=departureHint();
 const total=cfg.stats.reduce((a,b)=>a+b,0);
 $('balance').textContent='剩余 '+(6-total)+' 点';
 $('kitCount').textContent=String(cfg.gear.length).padStart(2,'0')+' / 10';
 $('jobHelp').textContent=Trial.jobs.find(j=>j.id===cfg.job).desc;
 if($('livePool')){
  $('livePool').dataset.size=cfg.players;
  $('partyCount').textContent=cfg.players+' 人';
  $('lessPlayers').disabled=cfg.players<=2;$('morePlayers').disabled=cfg.players>=12;
  live.update()
 }
 if($('opponents'))$('opponents').textContent=cfg.players-1;
 for(const b of root.querySelectorAll('.tabs button, .kit button')){
  const [id,k]=b.dataset.do.split('-'),equipped=id==='gear';
  const on=equipped?cfg.gear.includes(k):id==='players'?cfg.players===+k:id==='gesture'?(cfg.gesture||0)===+k:id==='climate'?(cfg.climate||0)===+k:cfg.job===k;
  if(equipped)b.querySelector('em').hidden=!recommended(Trial.gear.find(o=>o.id===k));
  b.classList.toggle(equipped?'in':'chosen',on);b.setAttribute('aria-pressed',String(on))
 }
 root.querySelectorAll('.squares').forEach((bar,i)=>{
  const minus=bar.nextElementSibling;
  Array.from(bar.children).forEach((dot,j)=>dot.classList.toggle('yes',j<cfg.stats[i]));
  minus.disabled=!cfg.stats[i];minus.nextElementSibling.textContent=cfg.stats[i];
  minus.nextElementSibling.nextElementSibling.disabled=total>=6||cfg.stats[i]>=3
 })
}
function setup(){
 let chosen=Trial.jobs.find(j=>j.id===cfg.job),race=cfg.mode==='race',online=cfg.mode==='online',count=cfg.gear.length,total=cfg.stats.reduce((a,b)=>a+b,0);
 show('setup','<div class="prepare"><header class="between"><div>'+heading(online?'Frost Lake　/　Online':race?'Competition　/　PvE':'Free survival　/　Solo',online?'真人匹配':race?'生存竞赛':'独自求生')+'</div>'+'<div class="flex">'+btn('avatar','选手外观')+back('home','大厅')+'</div></header>'+
 '<div class="prepgrid"><section><div class="between"><h3>寒霜湖</h3><small class="gold">安大略 · <span id="departureHint">'+(race||online?'九月下旬':departureHint())+'</span></small></div>'+
 (online?row('参赛人数（含自己）','<div class="flex partySize">'+
  btn('seats-less','−','','','id="lessPlayers" aria-label="减少一人" '+(cfg.players<=2?'disabled':''))+
  '<output id="partyCount" aria-live="polite">'+cfg.players+' 人</output>'+
  btn('seats-more','＋','','','id="morePlayers" aria-label="增加一人" '+(cfg.players>=12?'disabled':''))+'</div>')+'<p class="liveInfo" id="livePool" data-size="'+cfg.players+'"></p>':race?row('参赛人数',tabs('players',[[4,'4 人'],[8,'8 人'],[12,'12 人']],cfg.players))+'<p>与 <span id="opponents">'+(cfg.players-1)+'</span> 名模拟选手比拼。坚持到最后的人获胜。</p>':row('出发时节',tabs('climate',[[0,'深秋'],[1,'初雪'],[2,'封湖']],cfg.climate||0)))+
 '<p class="issued">随赛配发　猎弓与 '+Trial.issuedArrows+' 支箭 · 基础木锯 · 简易鱼竿 · 土铲</p>'+ 
 '<div class="row"><label for="name" style="min-width:5em">选手姓名</label><input id="name" maxlength="10" value="'+esc(cfg.name)+'" autocomplete="off"></div>'+
 (race?'<div class="entrancePrefs">'+row('登场动作',tabs('gesture',Meet.moves.map((x,i)=>[i,x]),cfg.gesture||0))+'<div class="row"><label for="pledge">赛前宣言</label><input id="pledge" maxlength="26" value="'+esc(cfg.pledge)+'" placeholder="留空用默认配音，填写后展示文字" autocomplete="off"></div></div>':'')+
 '<div style="margin-top:12px">'+tabs('job',Trial.jobs.map(j=>[j.id,j.name]),cfg.job)+'</div><p id="jobHelp">'+chosen.desc+'</p>'+
 '<div class="between"><h3>赛前状态</h3><small class="gold" id="balance">剩余 '+(6-total)+' 点</small></div>'+
 ['储备','力量','耐力'].map((n,i)=>'<div class="row">'+n+'<div class="squares">'+[1,2,3].map(x=>'<i class="'+(cfg.stats[i]>=x?'yes':'')+'"></i>').join('')+'</div>'+btn('less-'+i,'−','','num',cfg.stats[i]?'':'disabled')+'<span class="mono">'+cfg.stats[i]+'</span>'+btn('more-'+i,'+','','num',total===6||cfg.stats[i]===3?'disabled':'')+'</div>').join('')+
 '<p style="margin-top:10px">储备能延缓饥饿带来的损伤。力量影响劳动消耗，耐力影响行进消耗。</p></section>'+
 '<section><div class="between"><h3>随身物资　<span class="gold mono" id="kitCount">'+String(count).padStart(2,'0')+' / 10</span></h3>'+btn('recommend','按推荐装包','star')+'</div><div class="kit">'+
 Trial.gear.map((g,i)=>btn('gear-'+g.id,'<i class="product" aria-hidden="true" style="--item:'+i+'"></i>'+g.name+'<span aria-hidden="true">✓</span>'+'<em'+(recommended(g)?'':' hidden')+'>荐</em>','',cfg.gear.includes(g.id)?'in':'','aria-pressed="'+cfg.gear.includes(g.id)+'"')).join('')+
 '</div><div class="kitFoot"><i id="kitZoom" class="product" aria-hidden="true"></i><p id="kitHelp"></p></div></section></div>'+ 
 '<footer class="between">'+(online?'<div><small class="gold">真人测试　·　昵称与职业向同场选手展示</small><p>约 10 分钟一天，23 时统一过夜。无暂停和读档，断线 45 秒撤离，不占本机存档。</p></div>':'<div><small class="gold">每小时 37 秒　·　可提前入睡</small><p>按每天约 10 分钟估算，18 天约 3 小时，可存档。</p></div>')+go('confirm',online?'开始真人匹配':race?'确认行装并匹配':'确认行装')+'</footer></div>')
 for(const [i,el] of [...root.querySelectorAll('.kit .product')].entries())product(el,i);
 if(online)live.update();
 kitHelp('tackle')
}
function product(el,i){
 el.style.backgroundPosition=(i%4*100/3)+'% '+(Math.floor(i/4)*100/3)+'%'
}
function kitHelp(id){
 const i=Trial.gear.findIndex(e=>e.id===id),g=Trial.gear[i];
 if(!g||!$('kitHelp'))return;
 product($('kitZoom'),i);
 $('kitHelp').innerHTML='<strong>'+g.name+'</strong><br>'+g.desc
}
function settings(){
 const scroll=view==='settings'?root.scrollTop:0;
 let content=heading('Preferences','游戏设置')+Comfort.controls(prefs,btn);
 for(let [k,label,scale] of [['volume','总音量',100],['music','配乐',100],['voice','角色语音',100],['speed','视角灵敏度',180]]){
  content+='<label class="row">'+label+'<input data-slider="'+k+'" type="range" min="'+(k==='speed'?20:0)+'" max="'+scale+'" value="'+Math.round(prefs[k]*100)+'"><span class="mono">'+Math.round(prefs[k]*100)+'%</span></label>'
 }
 show('settings',sheet(content+row('画面精度',tabs('quality',[[0,'流畅'],[1,'均衡'],[2,'精细']],quality()))+
 row('中文字幕',tabs('subtitles',[[1,'开启'],[0,'关闭']],+prefs.subtitles))+
 row('大厅背景'+(safeGraphics?' · 保护模式':''),tabs('live',[[0,'原画'],[1,'湖区实景']],+!!(prefs.live&&!safeGraphics)))+
 row('采集标记',tabs('marks',[['scan','按住 Q'],['close','近距离'],['off','关闭']],prefs.marks))+
 row('首日指引',tabs('hints',[[1,'开启'],[0,'关闭']],+prefs.hints))+
 '<p style="margin-top:16px">画面精度影响场景分辨率、倒影和树影。若浏览器未使用独立显卡，请先试流畅档。</p>'+
 failureHistory()+
 action(back()+btn('fullscreen','切换全屏','eye')+btn('help','按键与生存','book'))))
 root.scrollTop=scroll;
}
function journal(){
 let sv=get('saved');
 show('history',sheet(heading('Field journal','生存档案')+
 '<div class="records">'+[['最佳天数',data.days],['冠军',data.champ],['经验',data.xp],['奖金',data.coins]].map(([l,n])=>'<span><b>'+n+'</b>'+l+'</span>').join('')+'</div>'+
 row('寒霜湖 · 最佳名次',data.rank?'第 '+data.rank+' 名':'暂无战绩')+
 (sv?row('当前存档 · '+esc(sv.config.name),btn('load','第 '+sv.trial.day+' 天　继续','play')):'')+
 '<div class="log">'+data.history.map(k=>row(esc(k.name)+' · '+(k.rank?'第 '+k.rank+' 名':'独自求生')+(k.verdict?'<span class="exitNote"><b>'+esc(k.verdict.title)+'</b>　'+esc(k.verdict.detail)+'</span>':''),k.day+' 天 · '+k.coins+' 金'+(k.reel?window.Highlights?.button(k.reel,true)||'':''))).join('')+'</div><p>比赛结束后记入档案。手动存档和自动存档保存在此浏览器。</p>'+action(back('home'))))
}
function help(){
 const list=[['WASD / Shift','移动 / 加速'],['拖动 / 方向键','环顾四周'],['单击画面','锁定鼠标视角'],['Q / 右键','按住显示标记 / 细看'],['E','采集、登船、攀树、确认'],['G / F','备水 / 抛竿，漂沉后按 F 或 E 提竿'],['B / X','建造 / 取消当前动作'],['滚轮 / R','旋转 / 调整摆放距离'],['1–6 / 滚轮','切换快捷工具，按 1 空手'],['2','木锯 · 靠近树干按左键或 E 伐木'],['3','猎弓 · 按住左键蓄力，松开释放，X 取消'],['Q / E','找箭、追踪蹄印 / 拾箭、剥鹿皮、分肉'],['4 / 5','鱼竿 / 放置火塘'],['6 或 Z','挖土模式 · 1–4 切换工序，X 退出'],['C / 空格','陆地蹲起 / 跳跃，水中下潜 / 上浮'],['I / K','背包 / 火边烤鱼、兔肉或鹿肉'],['N / V','过夜 / 切换视角'],['M / J','手绘地图 / 荒野手记'],['右键 / L','按住观察动物 / 查看动物志'],['Tab','竞赛中查看选手和退赛情况'],['P / Esc','拍照 / 暂停与存档']];
 show('help',sheet(heading('Field guide','野外手册')+'<div class="guide">'+list.map(([a,b])=>row('<kbd>'+a+'</kbd>',b)).join('')+'</div><p style="margin-top:14px">从棚口进去会自动低头。防雨布只能搭一座棚，拆掉可取回。靠近棚外按 B 可原址加固。停步能恢复体力，棚内更快。清晨 7 点体检，健康低于 20 或心情耗尽会撤离。用 I 查看状态、喝水或休息。</p><p>低于湖面的土沟和湖接通才会进水。地穴可以先挖深，再支护、加顶。土壁松动时尽快处理。</p>'+action(back(backTo)) ,true))
}
function save(showTip=true){
 if(!game||game.trial.end||game.trial.live)return false;
 const copy=game.save();
 let ok=put('saved',copy),trimmed=false;
 if(!ok){
  copy.memory=copy.memory.slice();copy.snapshots=copy.snapshots.slice();
  while(!ok&&(copy.memory.length||copy.snapshots.length)){
   if(copy.memory.length)copy.memory.shift();else copy.snapshots.shift();
   ok=put('saved',copy);trimmed=true;
  }
 }
 if(!ok)toast('未能保存，请检查浏览器存储权限和剩余空间');
 else if(trimmed&&!game.trimWarning){game.trimWarning=true;toast('存储空间有限，存档保留进度和最近的照片')}
 else if(showTip)toast('已保存 · 第 '+game.trial.day+' 天 '+hourstr(game.trial.hour));
 return ok
}
async function prepare(isLoad=false,match=null){
 if(launching)return;launching=true;
 const sv=isLoad?get('saved'):null;
 if(!sv){
   if(!cfg.name.trim())cfg.name='林野';
   if(cfg.gear.length!==10||cfg.stats.reduce((a,b)=>a+b,0)!==6){launching=false;return toast('请选满十件物资，分配六点赛前状态')}
   if(!match)put('setup',cfg)
 }
 const config=sv?sv.config:match?live.config(cfg,match):{...cfg,seed:Date.now()|0};
 show('brief',sheet(heading('Northern Ontario · 01','寒霜湖')+'<p>正在生成湖岸与林地…</p>'));await new Promise(f=>setTimeout(f,50));
 try{
  await graphics();
  if(view==='recovery')return;
  if(r.g.isContextLost()){interrupt('图形设备暂时不可用。',true);return}
  r.resize(quality());
  if(!sv)Basin.assign(config);
  pending=new Expedition(r,config,sv);pending.guides=prefs.hints;pending.marks=prefs.marks;
  Comfort.apply(prefs,pending);
  let t=pending.trial;
  if(match){pending.render();live.ready(pending);return}
  if(t.mode==='race'&&!isLoad){
   pending.render();
   show('brief',Meet.markup(pending));
   document.body.classList.add('showcast');Meet.begin(pending);return
  }
  const crew=[{name:t.name,job:Trial.jobs.find(o=>o.id===t.job).name},...t.rivals];
  let party=crew.map((j,i)=>'<span class="'+(!i?'gold':'')+'">'+esc(j.name)+'<small>'+j.job+'</small></span>').join('');
  show('brief',sheet('<div class="introcard">'+heading('Boreal forest　/　Ontario','寒霜湖')+
  (config.basin?'<div class="gold">'+Basin.site(config.basin).name+'　 ·　 '+Basin.site(config.basin).hint+'　 M 查看全湖</div>':'<div class="gold">安大略北方林带　 ·　 九月下旬　 ·　 难度　中等</div>')+'<div class="sep"></div>'+
  (safeGraphics?'<p>本次用流畅画质载入，可在设置中切换。</p>':'')+
  '<h3>第 '+t.day+' 天　'+hourstr(t.hour)+'　'+t.weather.temp+'°C</h3>'+
  '<p style="margin-top:10px">'+(isLoad?'读档后会回到上次离开的位置。':t.calendarOffset?'天冷了，尽快找柴生火，选背风处搭棚。':'午后会下雨。先在水边收集三根杆材，再找块平地搭棚。')+(t.season.ice>.08?' 冰上按 F 凿洞钓鱼，按 G 取水。听见冰裂声就往回走。':' 你可以走到林中、划船去小岛，也可以在岸边挖一条通向湖水的沟。')+'</p>'+
  (t.mode==='race'?Meet.board(pending):'<div class="avatars">'+party+'</div>')+'<p>1–6 切换工具　 ·　 2 伐木　 ·　 3 狩猎　 ·　 4 钓鱼　 ·　 Q 观察　 ·　 E 互动</p>'+
  action(go('start',isLoad?'继续生存':'登岸')+back(isLoad?'home':'setup'))+'</div>'))
 }catch(err){
  if(view==='recovery')return;
  pending=null;
  if(match){live.cancel();toast('地图加载未完成，已取消本场。'+err.message);return}
  if(err.code==='NO_WEBGL2'){
   safeGraphics=true;
   recordFailure({at:new Date().toISOString(),where:'brief',graphics:true,reason:err.message,detail:err.detail});
   const detail=err.detail?'<details><summary>浏览器诊断</summary><p style="overflow-wrap:anywhere">'+esc(err.detail)+'</p></details>':'';
   const blocked=/caused context loss and was blocked/i.test(err.detail||'');
   const help=blocked?
    '上次绘制中断后，浏览器暂时限制了此页的 3D 绘制。请按 Ctrl + R 刷新当前标签页，或点浏览器工具栏的刷新按钮。如果仍受限，等两分钟再试。请保留原路径和浏览器数据。':
    '稍等片刻再重试。如果仍然失败，请重新启动同一浏览器，用原路径打开游戏。请勿清除浏览器数据。';
   show('brief',sheet(heading('Frost Lake','暂时无法绘制场景')+
    '<p>'+esc(err.message)+(get('saved')?'已有存档未被覆盖。':'')+'</p>'+
    '<p>'+help+'</p>'+detail+
    action((blocked?'':go(isLoad?'load':'new','重试加载'))+back('home'))))
  }else{
   console.error(err);show('brief',sheet(heading('Frost Lake','场景加载失败')+'<p>'+esc(err.message)+'</p>'+action(back('home'))))
  }
 }finally{launching=false}
}
function resume(){
 show('world','');prev=performance.now();game.hudTime=0;canvas.focus()
}
function pause(){
 if(!game)return;backTo='pause';save(false);
 if(game.trial.live){
  show('pause',sheet(heading('Frost Lake　/　Live','比赛进行中')+'<p>第 '+game.trial.day+' 天　'+hourstr(game.trial.hour)+'　·　菜单打开时也会消耗食水。按 Tab 查看实时排名。</p><div class="sep"></div>'+[['resume','返回荒野','play'],['settings','游戏设置','settings'],['fauna','寒霜湖动物志','book'],['help','野外手册','book'],['retire','呼叫撤离，结束比赛','boat']].map(([id,n,ic])=>btn(id,n+icon(ic,23),'','row')).join('')));return
 }
 show('pause',sheet(heading('Camp　/　'+hourstr(game.trial.hour),'暂歇')+
 '<p>寒霜湖　·　第 '+game.trial.day+' 天　·　暂停时世界时间停止</p><div class="sep"></div>'+
 [['resume','返回荒野','play'],['save','保存进度','save'],['settings','游戏设置','settings'],['fauna','寒霜湖动物志','book'],['help','野外手册','book'],['leave','存档并返回大厅','back'],['retire','呼叫撤离，结束本局','boat']].map(([id,n,ic])=>btn(id,n+icon(ic,23),'','row')).join('')))
}
function homeWork(){
 const {s,tier,id,err}=Woodcraft.near(game),bag=game.trial.bag;
 const ladder=['三脚棚','枝木棚','泥石木屋'].map((n,i)=>'<span class="'+(i<tier?'ready':i===(tier||0)?'next':'')+'">'+['Ⅰ','Ⅱ','Ⅲ'][i]+' '+n+'</span>').join(' <i>›</i> ');
 const hint=!s?(game.structures.some(o=>o.id==='shelter')?'回到住处旁按 B，可原址加固。':game.hasTarp()?'防雨布能遮雨，敞口处仍会灌风。':'用枝叶铺顶，雨久了会漏。'):
  tier===1?'编后墙挡风，加厚屋顶防雨。':tier===2?'砌石基隔潮，叠木封泥保暖。':'石基隔潮，屋顶和泥封木墙能挡风保暖。';
 const needs=id||!s?' <span class="needs">'+Object.entries(game.cost(id||'shelter')).map(([k,n])=>
  '<span class="'+(bag[k]<n?'missing':'')+'">'+material[k]+' '+bag[k]+'/'+n+'</span>').join('')+'</span>':'';
 return '<div class="homeWork"><div><div class="ladder">'+ladder+'</div><p>'+hint+needs+'</p></div>'+
 (id?btn('upgrade',err||names[id],id,'',err?'disabled':''):'')+'</div>'
}
function build(){
 const t=game.trial;
 show('build',sheet(heading('Construction','营地建造')+homeWork()+'<div class="between stock"><p>杆材 '+t.bag.wood+'　柴 '+t.bag.twig+'　枝叶 '+t.bag.bough+'　石料 '+t.bag.stone+'　湿泥 '+t.bag.clay+'</p><small>滚轮旋转　R 调距　E 确认</small></div><div class="builds">'+
 buildList.map((id,i)=>btn('plan-'+id,icon(({deck:'store',canopy:'roof',retrieve:'back'})[id]||id,26)+'<div>'+names[id]+'<p>'+game.costText(id)+'</p></div>'+(groundActions.includes(id)?'<kbd>'+(groundActions.indexOf(id)+1)+'</kbd>':''),'',game.plan===id?'active':'')).join('')+'</div>'+
 '<p style="margin-top:12px">按住 Q 寻物。林下捡枝叶，湖岸找石料和湿泥。按 X 停工，完工才扣材料。挖坑后先支护，再铺顶。</p>'+action(back('resume','回到营地')),true))
}
function bag(){
 let t=game.trial,s=game.closest('store',4);
 const storage=s?row((s.traces?'发现兽迹 · ':'')+'架上烤鱼 '+(s.portions||0)+' / 6',btn('deposit','存一份','store')+btn('take','取一份','bag'))+'<p>'+(s.stock?.length?'最早存入的烤鱼将在第 '+s.stock[0]+' 天清晨变质。':'烤鱼可在架上存两晚。')+'</p>':'';
 show('bag',sheet(heading('Supplies','背包与状态')+
 '<div class="flex" style="flex-wrap:wrap">'+[['hp','健康'],['warm','温暖'],['food','饱腹'],['drink','水分'],['mind','心情'],['energy','体力']].map(([k,n])=>'<span class="'+(t[k]<25?'danger':'')+'">'+n+' <b>'+Math.round(t[k])+'</b></span>').join('')+'</div>'+
 '<div class="sep"></div><div class="bagitems">'+Object.entries(material).map(([id,n])=>row('<span class="flex">'+icon(id,23)+n+'</span>',t.bag[id])).join('')+'</div>'+
 (t.creel.length?'<p class="gold">鲜鱼　'+Object.entries(t.creel.reduce((a,k)=>{a[k]=(a[k]||0)+1;return a},{})).map(([k,n])=>Fauna.nameOf(k)+' × '+n).join('　')+'　·　先烤'+Fauna.nameOf(t.creel[0])+'</p>':'')+
 row('补箭 · 1 份杆材换 2 支',btn('act-refill',t.bag.arrows>Trial.issuedArrows-2?'箭矢充足':t.bag.wood?'补 2 支':'缺少杆材','arrows','',t.bag.arrows>Trial.issuedArrows-2||!t.bag.wood?'disabled':''))+
 (t.bag.hide?row('鹿皮垫 · 在棚下制作，过夜更暖',btn('act-liner','制作鹿皮垫','hide')):t.lined?'<p class="gold">鹿皮垫 · 过夜时自动铺好</p>':'')+
 storage+'<p style="margin:17px 0">随身　'+Trial.gear.filter(o=>t.has(o.id)).map(o=>o.name).join(' · ')+'</p>'+
 '<p>靠近火塘按 K 烤熟食材。进食时先吃烤鱼和烤肉，再吃浆果、口粮。</p>'+
 action(btn('act-eat','进食','eat')+btn('act-drink','喝水','drink')+btn('act-rest','休息','rest')+btn('act-cook','烤鱼','cook')+btn('act-grill','烤兔肉','grill')+(t.bag.venison?btn('act-sear','烤鹿肉','steak'):'')+btn('act-fuel','添柴','fuel')+back('resume')),true))
}

function map(){
 if(game.config.basin){
  const p=game.p,here=Basin.region(p.x,p.z);
  show('map',sheet(heading('Frost Lake　/　800 × 700 m','寒霜湖 · '+here.name)+
   '<canvas id="mapCanvas" class="map" width="1600" height="1400" style="aspect-ratio:8/7;width:min(100%,61vh)" aria-label="寒霜湖全图"></canvas>'+
   '<p class="gold">'+here.hint+'</p><p>橙色箭头是你，白点是营地和船，金色标出已发现的旧物。</p>'+action(back('resume'))));
  Basin.chart(game,$('mapCanvas'));return
 }
 show('map',sheet(heading('Frost Lake　/　01','湖湾图')+'<canvas class="map" id="mapCanvas" width="590" height="590"></canvas><p>北朝上　·　橙色为当前位置，浅色标记为营地和船。每格 20 米。</p>'+action(back('resume'))));
 let c=$('mapCanvas'),g=c.getContext('2d');g.scale(2.95,2.95);g.translate(100,100);
 for(let x=-100;x<100;x++)for(let z=-100;z<100;z++){
  let y=game.e.height(x,z);
  g.fillStyle=y<0?(y<-2?'#1d414b':'#2b535b'):y<.86?'#a29870':y%2<.14?'#445344':y<5?'#586d52':y<9?'#647857':'#84895d';g.fillRect(x,z,1.045,1.045)
 }
 g.beginPath();for(let x=-100;x<=100;x+=20){g.moveTo(x,-100);g.lineTo(x,100);g.moveTo(-100,x);g.lineTo(100,x)}
 g.lineWidth=.22;g.strokeStyle='#eee5bd5e';g.stroke();
 g.fillStyle='#f3e3b0';g.font='4.2px Microsoft YaHei';g.fillText('北',-2,-92);g.fillText('松 岛',-35,-44);
 for(let o of game.structures){g.fillStyle='#ffdfa4';g.beginPath();g.arc(o.x,o.z,1.7,0,6.29);g.fill()}
 g.translate(game.p.x,game.p.z);g.rotate(game.p.a);g.fillStyle='#ff9356';g.strokeStyle='#fff';g.lineWidth=.4;
 g.beginPath();g.moveTo(0,-3.7);g.lineTo(-2.2,2.6);g.lineTo(0,1.5);g.lineTo(2.2,2.6);g.closePath();g.fill();g.stroke()
}
function standings(){
 const t=game.trial;
 if(t.live){
  show('standings',sheet(heading('Frost Lake　/　Live','在赛选手')+'<p>实时更新　·　比赛计时中</p><div id="liveTable">'+live.board()+'</div>'+action(back('resume','返回比赛')),true));return
 }
 show('standings',sheet(heading('Frost Lake　/　Day '+t.day,'参赛选手')+'<p>仍在赛 '+(1+t.rivals.filter(a=>a.alive).length)+' / '+t.players+'　·　每日 07:00 晨检后更新</p>'+Meet.board(game)+action(back('resume','返回比赛')),true))
}
function diary(ended=false){
 const t=game.trial,shots=[...game.memory,...game.snapshots];
 let i=shots[album%shots.length],slide=i?'<img class="print" src="'+i.src+'" alt="寒霜湖留影"><div class="between"><small>第 '+i.day+' 天　'+hourstr(i.hour)+'</small>'+btn('photo','保存照片','camera')+btn('next','换一张','arrow')+'</div>':'';
 const verdict=t.end?.verdict;
 show(ended?'result':'diary',sheet(heading(ended?'Debrief　/　Frost Lake':'Field notes',ended?(t.end.won?'寒霜湖冠军':'离开寒霜湖'):'荒野手记')+
 (ended?'<h3>第 '+t.day+' 天　'+(t.end.rank?'第 '+t.end.rank+' 名':'独自求生')+'</h3>'+(verdict?'<div class="exitReview"><small>赛事评估</small><b>'+esc(verdict.title)+'</b><p>'+esc(verdict.detail)+'</p></div>':'')+'<p>'+esc(t.end.reason)+'　·　奖金 '+t.end.coins+'　·　经验 '+t.end.xp+'</p>'+(window.Highlights?.button(game)||''):'<p>按 P 拍照，或架起摄像机保留营地变化。随身和固定机位各保存六张。</p>'+btn('fauna','寒霜湖动物志　'+Object.keys(game.fauna.notes).length+' / '+Object.keys(Fauna.catalog).length,'book','gold'))+slide+(ended&&t.mode==='race'?t.live?game.liveBoard:Meet.board(game,true):'')+
 '<div class="log" style="max-height:'+(i?20:43)+'vh">'+[...t.log].reverse().map(k=>'<div class="row"><span class="logtime mono">D'+k.day+'　'+hourstr(k.hour)+'</span>'+esc(k.msg)+'</div>').join('')+'</div>'+
 action(ended?go('home','返回大厅'):back('resume'))))
}
function result(confirmed=false){
 let t=game.trial,z=t.end;
 if(!z||game.settled)return;
 if(t.live&&!confirmed)return live.out();
 game.settled=true;
 if(t.live)game.liveBoard=live.board();
 z.verdict=Departure.verdict(game);
 const reel=window.Highlights?.finish(game);
 data.days=Math.max(t.day,data.days);if(z.rank)data.rank=Math.min(z.rank,data.rank||99);data.xp+=z.xp;data.coins+=z.coins;data.champ+=+z.won;
 data.history.unshift({name:t.name,day:t.day,rank:z.rank,coins:z.coins,verdict:z.verdict,reel});data.history=data.history.slice(0,30);
 if(put('profile',data)){if(!t.live)put('saved',null)}else toast('战绩写入失败');album=0;
 const finished=game;
 const done=()=>{if(finished!==game||view==='result')return;diary(true);Sounds.effect(z.won?'win':'fail')};
 if(!window.Finale||r?.g.isContextLost())return done();
 try{
  if(game.task?.upgrade)game.rebuild();
  game.task=null;game.plan='';game.rod=null;game.hunt=null;
  show('finale','');Finale.start(game,done)
 }catch(e){console.error('End film',e);done()}
}
function handle(cmd){
 if(!cmd||launching||view==='recovery'&&cmd!=='reload')return;
 const [id,k]=cmd.split('-');
 switch(id){
 case 'enter':home();break;
 case 'steady':case 'lowBlood':
  Comfort.toggle(prefs,id,root,game);
  if(!put('prefs',prefs))toast('本次调整已生效，浏览器未能保存偏好');
  break;
 case 'reload':location.reload();break;
 case 'online':if(live.open()){cfg.mode='online';cfg.players=2;setup()}break;
 case 'cancelmatch':live.cancel();break;
 case 'waken':live.wake();break;
 case 'race':case 'solo':cfg.mode=id;if(![4,8,12].includes(cfg.players))cfg.players=4;setup();break;
 case 'avatar':{
  if(!window.Avatar)return toast('正在准备选手模型');
  document.body.dataset.editing='1';
  window.Avatar.open({look:cfg.look,job:cfg.job,stats:cfg.stats.slice(),onSave(look){
   delete document.body.dataset.editing;cfg.look=look;put('look',look);toast('已保存外观，下次登岸时生效')
  },onClose(){delete document.body.dataset.editing}});
  break
 }
 case 'advance':case 'skip':case 'replay':Meet.control(id,k);break;
 case 'gesture':cfg.gesture=+k;syncLoadout();break;
 case 'seats':{
  if(cfg.mode!=='online')break;
  const counts=live.sizes,idx=counts.indexOf(cfg.players);
  if(idx>=0){cfg.players=counts[idx+(k==='more'?1:-1)]??cfg.players;syncLoadout()}
  break
 }
 case 'players':cfg.players=+k;syncLoadout();break;
 case 'climate':cfg.climate=+k;syncLoadout();break;
 case 'job':cfg.job=k;syncLoadout();break;
 case 'less':case 'more':cfg.stats[+k]+=id==='less'?-1:1;syncLoadout();break;
 case 'gear':
  if(cfg.gear.includes(k))cfg.gear=cfg.gear.filter(v=>v!==k);
  else if(cfg.gear.length<10)cfg.gear.push(k);else return toast('背包已满，先取下一件物资');
  syncLoadout();kitHelp(k);break;
 case 'recommend':cfg.gear=Trial.gear.filter(recommended).map(g=>g.id);syncLoadout();break;
 case 'mute':prefs.volume=prefs.volume>0?0:.72;sound();put('prefs',prefs);root.querySelector('[data-do=mute]').innerHTML=icon(prefs.volume?'volume':'mute');break;
 case 'fullscreen':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('浏览器未允许全屏，可使用 F11'));break;
 case 'help':backTo=view==='settings'?'settings':game?'resume':'home';help();break;
 case 'back':game?pause():home();break;
 case 'setup':pending=null;setup();break;
 case 'home':home();break;
 case 'history':journal();break;
 case 'settings':settings();break;
 case 'quality':safeGraphics=false;prefs.quality=+k;put('prefs',prefs);if(r)r.resize(quality());settings();break;
 case 'live':prefs.live=!!+k;if(prefs.live)safeGraphics=false;put('prefs',prefs);settings();break;
 case 'marks':prefs.marks=k;if(game)game.marks=k;put('prefs',prefs);settings();break;
 case 'subtitles':prefs.subtitles=!!+k;Voice.subtitles(prefs.subtitles);put('prefs',prefs);settings();break;
 case 'hints':prefs.hints=!!+k;if(game)game.guides=prefs.hints;put('prefs',prefs);settings();break;
 case 'confirm':
  if(cfg.gear.length!==10||cfg.stats.reduce((a,b)=>a+b,0)!==6)return toast('请选满十件物资，分配六点赛前状态');
  if(cfg.mode==='online'){live.join(cfg);break}
  if(get('saved'))show('replace',sheet(heading('New expedition','重新出发？')+'<p>登岸后会覆盖当前生存存档。已结束的比赛记录会保留。</p>'+action(go('new','准备新一局')+back('setup'))));
  else prepare();break;
 case 'new':prepare();break;
 case 'load':prepare(true);break;
 case 'start':
  if(!pending||pending.r.g.isContextLost())return;
  if(get('lastError')?.graphics||safeGraphics)put('lastError',null);
  if(Meet.phase)Meet.close(true);else Sounds.effect('confirm');
  game=pending;pending=null;album=0;fade();resume();save(false);break;
 case 'fauna':
  if(game){show('fauna',Atlas.markup(game,k));$('weather').className='';Atlas.mount(game)}
  break;
 case 'anatomy':
  if(view==='fauna'&&game&&!game.lowBlood&&document.querySelector('#book[data-kind="deer"]')){
   show('fauna',Specimen.markup());Specimen.mount(game)
  }
  break;
 case 'listen':Atlas.listen(k);break;
 case 'resume':resume();break;
 case 'pause':pause();break;
 case 'save':save();break;
 case 'leave':if(save(false))home();break;
 case 'retire':show('retire',sheet(heading('Extraction','呼叫撤离？')+'<p>救援船会接你离开。当前比赛将结算，无法从存档继续。</p>'+action(go('end','确认撤离')+back('pause','再熬一天'))));break;
 case 'end':game.trial.act('retire');result();break;
 case 'upgrade':resume();game.improve();break;
 case 'plan':game.select(k);resume();break;
 case 'deposit':case 'take':{
  let s=game.closest('store',4),t=game.trial;if(!s)break;s.portions??=0;
  s.stock??=Array(s.portions).fill(game.lastDawn+3);
  if(id==='deposit'){
   if(s.portions>=6)return toast('储物架已满');
   if(!t.bag.cooked)return toast('背包里没有烤鱼');
   s.stock.push(game.lastDawn+(t.overnight.cooked?2:3));s.stock.sort((a,b)=>a-b);
   t.use('cooked');s.portions++
  }else{
   if(!s.portions)return toast('架上没有存粮');
   if(s.stock.shift()<=game.lastDawn+2)t.overnight.cooked++;
   s.portions--;t.bag.cooked++
  }
  s.traces=false;bag();save(false);break
 }
 case 'act':game.plan='';resume();game.trigger(k);break;
 case 'next':album++;diary(view==='result');break;
 case 'photo':{
   let shots=[...game.memory,...game.snapshots],shot=shots[album%shots.length];if(!shot)break;
   let a=document.createElement('a');a.href=shot.src;a.download='寒霜湖-第'+shot.day+'天-'+hourstr(shot.hour).replace(':','')+'.jpg';a.click();break
 }
 }
}
function init(){if(!active){active=true;Sounds.start();sound()}}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.creatorLink'))init()},{once:true});
root.addEventListener('click',e=>{let b=e.target.closest('[data-do]');if(!b||b.disabled)return;init();Sounds.effect('click');handle(b.dataset.do)});
root.addEventListener('mouseover',e=>{let b=e.target.closest('[data-do]');if(!b||b.contains(e.relatedTarget))return;
 if(b.parentElement.matches('.menu')){for(let t of b.parentElement.children)t.classList.toggle('on',t===b)}
 if(b.dataset.do.startsWith('gear-'))kitHelp(b.dataset.do.slice(5));if(active)Sounds.effect('hover')
});
root.addEventListener('focusin',e=>{if(e.target.dataset.do?.startsWith('gear-'))kitHelp(e.target.dataset.do.slice(5))});
root.addEventListener('input',e=>{let b=e.target;if(b.id==='name')cfg.name=b.value;if(b.id==='pledge')cfg.pledge=b.value;
 if(b.dataset.slider){prefs[b.dataset.slider]=+b.value/100;b.nextElementSibling.textContent=b.value+'%';put('prefs',prefs);sound()}});
$('pauseButton').onclick=pause;
document.addEventListener('keydown',e=>{
 if(view==='warning'||view==='recovery'||document.body.dataset.editing)return;
 if(view==='finale'){
  if(['Escape','Space','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)Finale.skip()}
  return
 }
 if(view==='live'||view==='resting'||view==='night'){
  if(e.code==='Escape'&&!e.repeat){if(view==='live')live.cancel();if(view==='resting')live.wake()}
  return
 }
 let k=e.code;if(e.target.matches('input')&&k!=='Escape')return;
 if(view==='fauna'&&Specimen.active&&(k==='Escape'||k==='KeyL')){
  e.preventDefault();if(!e.repeat)handle('fauna-deer');return
 }
 if(Meet.phase&&['Escape','Space','ArrowRight','ArrowLeft','Enter'].includes(k)){
  if(e.target.matches('button')&&k==='Enter')return;
  e.preventDefault();if(e.repeat)return;
  if(k==='Escape'){handle('setup');return}
  if(k==='Enter'||k==='Space'&&Meet.phase==='ready')return handle('start');
  Meet.control(k==='ArrowLeft'?'previous':'advance');return
 }
 if(k==='Tab'&&game?.trial.mode==='race'&&['world','standings'].includes(view)){
  e.preventDefault();if(!e.repeat)view==='world'?standings():resume();return
 }
 if(k==='Escape'){
  e.preventDefault();if(e.repeat)return;
  if(view==='world'){if(game.rod||!game.cancel())pause()}
  else if(view==='pause'||['bag','build','map','diary','standings','fauna'].includes(view))resume();
  else if(view==='help')handle(backTo);else if(view==='settings'||view==='retire')handle('back');else if(view==='replace')setup();else if(view==='brief'&&!launching)home();else if(view!=='brief')home();
  return
 }
 if(view==='home'&&k==='Enter'&&e.target.matches('#liveDoor,.creatorLink'))return;
 if(view==='home'&&['ArrowUp','ArrowDown','Enter'].includes(k)){
  e.preventDefault();init();let buttons=Array.from(root.querySelectorAll('nav button')),i=buttons.findIndex(b=>b.classList.contains('on'));
  if(k==='Enter')return buttons[i].click();
  buttons[i].classList.remove('on');buttons[(i+buttons.length+(k==='ArrowUp'?-1:1))%buttons.length].classList.add('on');Sounds.effect('hover');return
 }
 if(view==='fauna'&&k==='KeyL'){if(!e.repeat)resume();return}
 if(view!=='world'){
  if((view==='build'&&k==='KeyB'||view==='bag'&&k==='KeyI'||view==='map'&&k==='KeyM'||view==='diary'&&k==='KeyJ'||view==='help'&&k==='KeyH')&&!e.repeat)return handle(view==='help'?backTo:'resume');
  return
 }
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 let x=game,p=x.p;x.keys[k]=true;e.preventDefault();if(e.repeat)return;
 if(k==='KeyX'){if(!x.cancel())FieldKit.equip(x,0);return}
 if(k==='KeyP'){
  x.snapshots.push({src:x.photo(),day:x.trial.day,hour:x.trial.hour});if(x.snapshots.length>6)x.snapshots.shift();
  Sounds.effect('shutter');toast('已拍下 · 按 J 查看相册');save(false);return
 }
 if(k==='KeyV'){p.third=!p.third;return}
 if(k==='KeyC'&&!x.swim&&!x.task&&!x.rod&&!p.climb&&p.aboard===null&&!x.jumping&&!x.yvel){
  if(x.shelter.duck){p.crouching=false;toast('棚顶较低，出门后自动起身')}
  else p.crouching=!p.crouching;
  x.hudTime=0;return
 }
 if(k==='Space'&&!x.shelter.duck&&!p.crouching&&x.crouch<.08&&!x.task&&!x.hunt&&!x.rod&&!x.swim&&!p.climb&&!x.jumping&&p.aboard===null)x.yvel=3.73;
 if(k==='KeyL')return handle('fauna');
 if(k==='KeyM')return map();if(k==='KeyJ')return diary();if(k==='KeyH')return handle('help');
 if(x.hunt?.released&&k==='KeyF'){x.hunt.nextTool='fish';return}
 if(x.hunt&&/^(Digit|Numpad)[1-6]$/.test(k))return FieldKit.equip(x,Number(k.at(-1))-1);
 if(x.task||x.hunt)return;
 if(k==='KeyE')return x.trigger();if(k==='KeyF')return x.trigger('fish');
 if(x.rod)return;
 if(k==='KeyI')return bag();if(k==='KeyB')return build();
 if(k==='KeyN')return x.trigger('sleep');if(k==='KeyK')return x.trigger(x.meal()||'cook');if(k==='KeyG')return x.trigger('water');
 if(k==='KeyZ')x.select('dig');
 if(/^(Digit|Numpad)[1-6]$/.test(k)){
  const n=Number(k.at(-1))-1;
  if(n<4&&groundActions.includes(x.plan))x.select(groundActions[n]);
  else FieldKit.equip(x,n)
 }
 if(k==='KeyR'&&x.plan)x.range=x.range>3.85?1.25:x.range+.55;
 if(k==='KeyT'&&x.plan==='deck')x.high=x.high>3.6?.55:x.high+.65;
});
document.addEventListener('keyup',e=>{
 if(!game)return;
 game.keys[e.code]=false;
 if(view==='world'&&e.code==='KeyE')FieldKit.release(game,'key')
});
let dragging=false,rotated=false,drawing=false;
const belt=$('belt');
belt.addEventListener('click',e=>{
 const button=e.target.closest('[data-slot]');if(!button||view!=='world')return;
 FieldKit.equip(game,+button.dataset.slot);canvas.focus()
});
const wheel=e=>{
 if(view!=='world'||!e.deltaY)return;
 e.preventDefault();
 if(game.task||game.rod)return;
 if(game.plan&&!groundActions.includes(game.plan)&&game.plan!=='fire'){
  game.offset+=Math.sign(e.deltaY)*Math.PI/12;return
 }
 if(e.timeStamp-(game.lastWheel??-100)<85)return;
 game.lastWheel=e.timeStamp;FieldKit.cycle(game,Math.sign(e.deltaY))
};
belt.addEventListener('wheel',wheel,{passive:false});
canvas.oncontextmenu=e=>e.preventDefault();
function down(e){
 if(view!=='world')return;
 if(e.button===2){game.grab=true;return}
 if(e.button!==0)return;
 const locked=document.pointerLockElement===canvas;
 drawing=game.tool==='bow'&&FieldKit.resting(game)&&!game.hares.near(game)&&!Tracking.near(game);
 if(drawing)FieldKit.hunt(game,'pointer');
 else if(locked){FieldKit.use(game);return}
 dragging=!locked;rotated=false;
 if(!locked&&e.pointerId!=null)canvas.setPointerCapture(e.pointerId)
}
function up(e){
 if(!game)return;
 if(e.button===2){game.grab=false;return}
 if(e.button!==0)return;
 if(drawing){
  if(view==='world')FieldKit.release(game,'pointer');
  drawing=dragging=false;return
 }
 if(dragging&&!rotated&&view==='world'){
  if(game.tool!=='hand'||game.rod||game.plan)FieldKit.use(game);
  else try{canvas.requestPointerLock()?.catch(()=>toast('拖动鼠标也能环顾四周'))}catch{}
 }
 dragging=false
}
// Mouse up/down also report changes to the second button while the first
// is held. Only using pointerup leaves a held action stuck during zoom.
canvas.addEventListener('mousedown',down);
document.addEventListener('mouseup',up);
canvas.onpointerdown=e=>{if(e.pointerType!=='mouse')down(e)};
canvas.onpointerup=e=>{if(e.pointerType!=='mouse')up(e)};
canvas.onpointercancel=()=>{
 if(!game)return;
 if(drawing)FieldKit.cancelHold(game);
 game.grab=drawing=dragging=false
};
document.addEventListener('pointermove',e=>{
 if(view!=='world'||game.rod||Woodcraft.active(game.task)||['cook','grill','sear','chop','skin','butcher'].includes(game.task?.id)||(!dragging&&document.pointerLockElement!==canvas))return;
 if(Math.abs(e.movementX)+Math.abs(e.movementY)>0)rotated=true;
 const p=game.p,turnRate=.003*prefs.speed*(game.steady ? .72 : 1);
 p.a+=e.movementX*turnRate;p.pitch=Land.clamp(p.pitch-e.movementY*turnRate,-1.34,1.22)
});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&view==='world'){if(game.rod||!game.cancel())pause()}});
canvas.addEventListener('wheel',wheel,{passive:false});
window.addEventListener('blur',()=>{dragging=drawing=false;if(view==='world')pause()});
window.addEventListener('resize',()=>{if(r&&view!=='recovery')r.resize(quality());if(view==='fauna')Specimen.active?Specimen.resize():Atlas.paint()});
let recovering=false,restoring=false,lossGeneration=0;
function interrupt(reason,graphicsLost=false){
 if(recovering)return;
 recovering=true;launching=false;
 if(graphicsLost)safeGraphics=true;
 if(!game&&live?.active)live.cancel(true);
 let ok=false;
 try{if(game&&!game.trial.end)ok=save(false)}catch{}
 const info={at:new Date().toISOString(),reason:String(reason).slice(0,190),day:game?.trial.day,hour:game?.trial.hour,quality:r?.quality??quality(),where:view,graphics:graphicsLost};
 recordFailure(info);
 const line=game?.trial.live?'联机赛仍在计时。断线超过 45 秒将撤离。':ok?'游戏已暂停，进度已保存在当前浏览器。':get('saved')?'可以从上一次成功保存的位置继续。':'没有可用的本地存档。';
 const wait=graphicsLost?'正在等待浏览器恢复图形环境。'+(game?.trial.live?'':'恢复后游戏会保持暂停。'):'';
 const next=!game?.trial.live&&get('saved')?'重新载入后，可在大厅选择「继续生存」。':'';
 show('recovery',sheet(heading('Renderer interrupted','画面中断')+
  '<p>'+line+'</p><div class="sep"></div><p id="restoreState">'+esc(info.reason)+' '+wait+'</p><p>'+next+'</p>'+action(go('reload','重新载入游戏'))))
}
canvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault();lossGeneration++;
 if(view==='finale'){safeGraphics=true;r=null;Finale.skip();return}
 interrupt('浏览器暂时中断了 3D 绘制。',true)
});
canvas.addEventListener('webglcontextrestored',async()=>{
 if(!recovering||restoring||view!=='recovery')return;
 const generation=lossGeneration;
 restoring=true;safeGraphics=true;r=null;
 $('restoreState').textContent='浏览器已恢复。正在用流畅画质重建湖岸与林地…';
 try{
  if(game?.trial.live&&game.trial.end&&live.active){
   recovering=false;show('live',sheet(heading('Frost Lake　/　Live','赛会结算')+'<p id="liveWait">等待服务器确认名次…</p>'));return
  }
  if(!game||game.trial.end){
   recovering=false;home();toast('图形环境已恢复，可重新进入场景');return
  }
  const next=await graphics();
  if(generation!==lossGeneration||next.g.isContextLost())throw Error('图形连接再次中断。');
  next.resize(0);
  // Keep the current simulation, including in-flight casts and construction.
  game.r=next;
  game.cove.restoreGraphics(next,game.p.x,game.p.z);
  game.rebuild();if(game.task?.upgrade)game.cove.camps(false,game.task.upgrade);game.render();
  if(next.g.isContextLost()||next.g.getError()!==next.g.NO_ERROR)throw Error('浏览器未能完成场景绘制。');
  recovering=false;put('lastError',null);pause();
  toast('画面已恢复 · 本次使用流畅画质，准备好后再继续')
 }catch(err){
  console.warn('Graphics recovery',err);
  if($('restoreState'))$('restoreState').textContent='自动恢复未完成。游戏仍暂停，请重新载入。'+err.message
 }finally{restoring=false}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&view==='world')pause()});
window.addEventListener('pagehide',()=>save(false));
function frame(now){
 let dt=Math.max(0,Math.min(.33,(now-prev)/1000));prev=now;
 if(tour&&view==='home'){try{lobbyFrame(now)}catch{tourFallback()}}
 if(Meet.phase)Meet.tick(now);
 if(live?.active&&!recovering){
  try{dt=live.tick(game,dt,view)}
  catch(err){console.error(err);interrupt('联机状态更新中断 · '+err.message)}
 }
 if(view==='finale'&&game&&!recovering){
  try{Finale.tick(dt)}catch(err){console.error('End film',err);Finale.skip()}
 }
 if(view==='world'&&game&&!recovering){
  try{
   if(game.r.g.isContextLost()){interrupt('图形设备暂时不可用。',true);requestAnimationFrame(frame);return}
   if(!game.trial.live||dt>0)game.frame(dt);
   let weather=game.trial.weather;
   $('weather').className=weather.rain>.1&&weather.temp>0&&!game.under&&!game.context().sheltered?'rain':'';
   }catch(err){if(game.r.g.isContextLost())interrupt('浏览器暂时中断了 3D 绘制。',true);else{console.error(err);interrupt('场景更新出错 · '+err.message)}}
 }
 requestAnimationFrame(frame)
}
window.UI={save,toast,fade,result,get current(){return game},get view(){return view}};
live?.connect({show,sheet,heading,action,back,toast,view:()=>view,load:m=>prepare(false,m),resume,
 start:()=>handle('start'),final:()=>result(true),exit:msg=>{
  pending=null;
  game=null;
  if(view!=='recovery'){if(msg)home();else setup()}
  if(msg)toast(msg)
 }});
sound();Comfort.apply(prefs);show('warning',Comfort.notice(prefs,{btn,go,logo}));
if(matchMedia('(pointer: coarse) and (hover: none)').matches){
 $('advisoryTitle').insertAdjacentHTML('afterend','<aside class="touchNotice">这版暂不支持触屏操作，请用电脑和键鼠游玩。'+creatorLink+'</aside>')
}
requestAnimationFrame(frame)
})();


