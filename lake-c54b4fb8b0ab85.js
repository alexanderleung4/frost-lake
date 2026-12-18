
;// Original, wordless vocal sounds for the lake. Only the first playback of
// each take synthesizes PCM. No Web Audio graph or timers run in the field.
(()=>{
 'use strict';
 const SR=24000, TAU=2*Math.PI, cache=new Map();
 const {sin,cos,min,max,round,exp}=Math;
 // Time, vocal fold frequency, voicing, aspiration, jaw opening. The quiet
 // voiced onset of the out-breath is separate from the intake of air.
 const takes={
  pant:[
   [[0,106,0,0,.52],[.075,113,0,.63,.82],[.23,123,0,.75,.91],[.41,120,0,.04,.48],
    [.48,136,.03,.1,.45],[.54,128,.28,.92,.94],[.66,113,.12,1,1],[.85,94,0,.42,.6],[1.02,85,0,.02,.32],
    [1.18,105,0,.5,.63],[1.34,120,0,.46,.74],[1.47,118,0,.02,.4],[1.56,124,.15,.64,.82],
    [1.73,104,.07,.8,.78],[1.88,97,0,.44,.55],[2.22,80,0,0,.24]],
   [[0,132,0,0,.42],[.065,121,.18,.94,.91],[.18,113,.16,.71,.86],[.39,94,0,.27,.39],
    [.53,90,0,.016,.24],[.65,102,0,.63,.61],[.87,121,0,.72,.81],[1.06,119,0,.025,.55],
    [1.13,133,.05,.38,.61],[1.2,125,.27,.95,1],[1.45,102,.1,.64,.72],[1.66,88,0,.33,.49],[2.04,78,0,0,.28]],
   [[0,108,0,0,.43],[.13,112,0,.47,.7],[.35,121,0,.8,.86],[.54,126,0,.05,.48],
    [.62,113,.025,.19,.57],[.73,120,.33,.86,.97],[.84,108,.21,.95,.94],[1.1,94,.046,.72,.79],
    [1.27,85,0,.48,.57],[1.64,80,0,0,.26]]
  ],
  eat:[
   [[.33,114,0,0,.05],[.53,108,0,.12,.14],[.65,106,0,.02,0],[.74,120,.56,.06,0],
    [.88,139,.9,.12,.06],[1.03,132,.63,.07,.016],[1.26,99,.46,.08,.02],[1.4,82,0,.18,.28],[1.72,74,0,0,.3]],
   [[.5,104,0,0,.17],[.7,99,0,.19,.05],[.75,95,.05,.04,.01],[.84,115,.75,.06,.024],
    [.98,108,.23,.16,.1],[1.06,125,.61,.07,.02],[1.25,116,.78,.12,.081],[1.48,85,.19,.15,.2],
    [1.55,81,0,.26,.44],[1.97,77,0,0,.29]],
   [[.41,92,0,0,.1],[.5,93,0,.15,.18],[.61,107,.67,.13,.055],[.82,112,.92,.15,.078],
    [.99,104,.49,.11,.043],[1.12,80,.08,.14,.18],[1.22,75,0,.31,.47],[1.61,74,0,0,.23]]
  ],
  hum:[
   [[0,106,0,0,.18],[.21,111,0,.17,.22],[.35,110,0,.025,.04],[.46,120,.58,.052,.02],
    [.66,124,.42,.032,.04],[.72,128,.19,.14,.056],[.81,143,.67,.06,.063],[.98,146,.52,.036,.02],
    [1.09,136,.25,.1,0],[1.2,110,.76,.075,.032],[1.57,108,.62,.11,.022],[1.78,92,.29,.12,.04],
    [1.89,82,0,.19,.24],[2.17,78,0,0,.25]],
   [[0,98,0,0,.08],[.11,105,.37,.16,.024],[.24,110,.74,.036,.013],[.42,106,.27,.06,.017],
    [.54,122,.59,.039,.044],[.83,124,.46,.061,.068],[.91,120,.17,.091,.046],
    [1.01,109,.7,.042,.022],[1.24,103,.24,.083,.059],[1.34,94,.6,.097,.033],[1.67,93,.31,.11,.054],
    [1.81,81,0,.16,.26],[2.12,77,0,0,.22]],
   [[0,99,0,0,.24],[.16,103,0,.16,.32],[.34,110,0,.031,.11],[.42,108,.43,.09,.055],
    [.53,112,.51,.13,.091],[.66,106,.32,.22,.21],[.78,98,.18,.28,.3],[1.04,84,.061,.29,.46],
    [1.24,81,0,.16,.38],[1.52,76,0,0,.19]]
  ]
 };

 // One cycle of the derivative of a smooth, asymmetric glottal pulse.
 const pulse=Float32Array.from({length:1024},(_,i)=>{
  const t=i/1024;
  return t<.43 ? .54*sin(Math.PI*t/.43) : t<.66 ? -sin(Math.PI*(t-.43)/.23) : 0
 });
 function resonance(bandwidth){
  const r=exp(-Math.PI*bandwidth/SR);
  let a=0,b=0,c=0;
  return {
   tune(f){c=2*r*cos(TAU*f/SR)},
   tick(x){
    const y=x*(1-r)+a*c-b*(r*r);
    b=a;a=y;return y
   }
  }
 }
 function voice(pcm,line,random,pant){
  const low=resonance(pant?221:132),mid=resonance(282),high=resonance(549),air=resonance(1391);
  let phase=0,pitch=1,gain=1,wander=0,volume=1,prev=0,prev2=0;
  let j=1,intake=0,inhale=false;
  for(let i=round(line[0][0]*SR);i<pcm.length;i++){
   const t=i/SR;
   if(t>line[j][0]&&j+1<line.length)j++;
   const from=line[j-1],to=line[j],u=(t-from[0])/(to[0]-from[0]),s=u*u*(3-2*u);
   const hz=from[1]+(to[1]-from[1])*s,level=from[2]+(to[2]-from[2])*s;
   const hiss=from[3]+(to[3]-from[3])*s,jaw=from[4]+(to[4]-from[4])*s;
   if(!(i&31)){
    wander=.91*wander+.026*random();
    volume=.86*volume+.14+.061*random();
    // A narrower mouth on the intake of air makes a lighter, higher sound.
    if(from[2]||to[2])inhale=false;
    else if(from[3]<.06&&to[3]>from[3])inhale=true;
    intake+=.061*((inhale?1:0)-intake);
    const drift=1+wander*.34;
    low.tune((241+(473-300*intake)*jaw)*drift);
    mid.tune((1040+(224+584*intake)*jaw)*drift);
    high.tune((2240+(329+341*intake)*jaw)*drift);
    air.tune((3420+617*jaw+661*intake)*drift)
   }
   phase+=hz*(pitch+wander*.13+.011*sin(t*29+sin(t*9)))/SR;
   if(phase>=1){
    phase-=1;
    // Increasing irregularity as a phrase runs out of breath.
    const fry=max(0,(104-hz)/30);
    pitch=1+random()*(.013+.128*fry);
    gain=1+random()*(.092+.28*fry)
   }
   const voiced=pulse[phase*1024|0]*level*gain*(pant?1.94:1);
   const noise=random()*hiss*(pant?.88:.62)*(1-intake*.18)*(1.06+.7*level*sin(phase*TAU));
   const x=voiced+noise,dx=x-prev2;
   prev2=prev;prev=x;
   pcm[i]=volume*(low.tick(dx)*(.83+.24*jaw-.47*intake)+mid.tick(dx)*(.17+.49*jaw)
      +high.tick(dx)*(.08+(.19+.17*intake)*jaw)+air.tick(dx)*(.026+.11*jaw+.061*intake)+.099*voiced+.074*noise)
  }
 }

 // Irregular clusters of tiny breaks inside two bites. A short, lower
 // resonance carries the jaw contact, the much lighter one the texture.
 function chew(pcm,v,random){
  const low=resonance(171),mid=resonance(430),high=resonance(1790);
  for(const start of [.018,.304+.029*v,.63+.015*v]){
   const length=.228+random()*.041;
   const amp=start<.1?1:start<.5?.69:.39;
   low.tune(258+random()*81);
   mid.tune(854+random()*213);
   high.tune(2985+random()*919);
   let hit=0,prev=0,prev2=0;
   for(let i=0;i<length*SR;i++){
    const t=i/SR/length;
    if(random()>.986)hit=.32+.251*random();
    hit*=.846;
    const x=random()*(.024+hit)*min(1,t*13)*(1-t);
    pcm[round(start*SR)+i]+=amp*(low.tick(x-prev2)*2.64+mid.tick(x-prev2)*1.65+high.tick(x-prev2)*1.12);
    prev2=prev;prev=x
   }
  }
 }
 function clip(ac,name,variation=0){
  if(!Object.hasOwn(takes,name))return null;
  const v=Math.abs(variation|0)%takes[name].length,key=name+v;
  if(cache.has(key))return cache.get(key);
  const line=takes[name][v],length=round(SR*line[line.length-1][0]);
  const buffer=ac.createBuffer(1,length,SR),pcm=buffer.getChannelData(0);
  let seed=length*17+v;
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed/2147483648};
  voice(pcm,line,random,name==='pant');
  if(name==='eat')chew(pcm,v,random);
  // Very close, uneven reflections from coat, shoulder and ground.
  for(let i=449;i<length;i++)pcm[i]+=.082*pcm[i-53]-.057*pcm[i-172]+.036*pcm[i-449];
  let peak=0,power=0;
  for(let i=0;i<length;i++){
   pcm[i]*=min(1,i/90,(length-1-i)/520);
   peak=max(peak,Math.abs(pcm[i]));power+=pcm[i]*pcm[i]
  }
  const gain=min(.78/peak,(name==='pant'?.07:name==='eat'?.08:.085)*Math.sqrt(length/power));
  for(let i=0;i<length;i++)pcm[i]*=gain;
  cache.set(key,buffer);
  return buffer
 }
 window.Exertion={clip}
})();



;// Local English dialogue and breathing share the game's existing audio context.
// In-game time, not wall time, drives needs, rests and gaps between remarks.
(() => {
 'use strict';
 const variants=Object.create(null);
 for(const id of Object.keys(window.FrostLines)){
  const group=id.replace(/\d+$/,'');
  (variants[group]??=[]).push(id)
 }
 const scores={relief:'relief',plenty:'plenty',slip:'lost',supper:'fish',wide:'miss',miss:'miss',fish:'fish',bear:'danger',danger:'danger',theft:'danger',lost:'lost',home:'home',feast:'feast',hungry:'hungry',starve:'hungry'};
 const thresholds=[['starve',12,30],['hungry',35,47],['thirst',24,38],['cold',27,45]];
 // A fishing day follows the same 07:00 boundary as camp supplies.
 const lakeDay=t=>t.day-(t.hour<7?1:0);
 const mealsAt=(g,site)=>{
  const b=g.trial.bag;
  let count=b.cooked+b.roast+(b.steak||0);
  if(site)for(const s of g.structures)if(s.id==='store'&&Math.hypot(s.x-site.x,s.z-site.z)<5)count+=s.portions||0;
  return count
 };
 const levels={eat:.72,pant:.50,hum:.51};
 let enabled=true,active,captionTimer,serial=0;
 const cache=new Map();
 function clear(){
  clearTimeout(captionTimer);
  const el=document.getElementById('dialogue');
  if(el?.textContent)el.textContent='';
 }
 function stop(){
  serial++;
  if(active){
   const {source,fade}=active,now=source.context.currentTime;
   fade.gain.setTargetAtTime(0,now,.013);
   source.stop(now+.07);active=null
  }
  clear()
 }
 function load(ac,key){
  if(!cache.has(key)){
   if(cache.size>=14)cache.delete(cache.keys().next().value);
   const raw=atob((window.FrostLines[key]||window.EntranceLines?.[key])[1]);
   const data=Uint8Array.from(raw,c=>c.charCodeAt(0));
   cache.set(key,ac.decodeAudioData(data.buffer).catch(()=>null))
  }
  return cache.get(key)
 }
 async function play(ac,bus,key,variant){
  stop();
  const id=serial,spoken=window.FrostLines[key]||window.EntranceLines?.[key],text=window.FrostLines[key]?.[0];
  let buffer;
  if(ac&&bus){
   try{
    buffer=spoken?await load(ac,key):window.Exertion.clip(ac,key,variant);
   }catch(e){console.warn('无法播放角色语音',key,e)}
  }
  if(id!==serial)return;
  if(buffer){
   const source=ac.createBufferSource(),fade=ac.createGain();
   source.buffer=buffer;fade.gain.value=levels[key]??1.04;
   if(!spoken)source.playbackRate.value=[.966,1.02,.992][variant%3];
   source.connect(fade);fade.connect(bus);
   active={source,fade};
   source.onended=()=>{source.disconnect();fade.disconnect();if(active?.source===source)active=null};
   source.start()
  }
  if(text&&enabled){
   const el=document.getElementById('dialogue');
   el.textContent=text;
   captionTimer=setTimeout(clear,Math.max(1900,(buffer?.duration||1.9)*1000+400))
  }
 }
 class Player {
  constructor(saved){
   const old=saved?.reactions||{};
   this.arrived=!!saved;this.until=0;this.priority=0;
   this.last={...old.last};this.n={...old.n};
   this.draws={...old.draws};this.needs=new Set(old.needs||[]);
   this.night=old.night??-1;this.feastDay=old.feastDay??-1;
   this.rich=!!old.rich;this.empty=old.empty||0;
   this.camp=old.camp||null;
   this.history={day:0,tried:false,caught:false,dry:0,missed:0,slips:0,stolen:-9,...old.history};
   this.trail=0;this.run=0;this.nextHum=34+Math.random()*21;
   this.inside=!!saved;this.nearBear=false;this.quiet=0;this.survey=0;
  }
  save(){
   return {last:this.last,n:this.n,draws:this.draws,needs:[...this.needs],
    night:this.night,feastDay:this.feastDay,rich:this.rich,empty:this.empty,camp:this.camp,history:{...this.history}}
  }
  // A shuffled bag per situation survives a reload. The first big catch and
  // first miss keep their signature reaction, then every take gets a turn.
  choose(key,n){
   const ids=variants[key];if(!ids)return key;
   const prev=this.draws[key];
   const bag=prev?.bag.filter(id=>ids.includes(id))||[];
   if(!bag.length){
    bag.push(...ids);
    for(let i=bag.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));[bag[j],bag[i]]=[bag[i],bag[j]]
    }
    if(bag.length>1&&bag.at(-1)===prev?.id)[bag[0],bag[bag.length-1]]=[bag.at(-1),bag[0]];
    if(!n&&['fish','miss','hungry','relief','thirdDay','plenty','stash'].includes(key))bag.push(...bag.splice(bag.indexOf(key),1))
   }
   const id=bag.pop();this.draws[key]={id,bag};
   return id
  }
  say(g,key,gap=0,priority=1,kind){
   const t=g.seconds;
   if(g.under||g.trial.end||t-(this.last[key]??-Infinity)<gap)return false;
   if(t<this.until&&priority<=this.priority)return false;
   const n=this.n[key]??0;
   let pick=this.choose(key,n);
   if(pick==='plenty4'&&kind&&kind!=='perch')pick=this.choose(key,n+1);
   this.last[key]=t;this.n[key]=n+1;
   this.priority=priority;
   const duration=window.FrostLines[pick]?.[2]||2.23;
   this.until=t+Math.max(priority>1?2.6:3.6,duration+.43);
   if(scores[key]){
    Sounds.cue(scores[key]);
    // Keep incidental dialogue out of a close encounter, even after the line ends.
    if(scores[key]==='danger')this.alarmUntil=t+6.25
   }
   Sounds.voice(pick,n%3);
   return true
  }
  morning(g){
   const h=this.history,day=lakeDay(g.trial);
   if(day===h.day)return;
   const blank=h.day===day-1&&h.tried&&!h.caught;
   h.dry=blank?h.dry+1:0;
   if(blank)g.trial.note(h.dry===1?'昨天一条鱼也没钓上来。':'接连 '+h.dry+' 天收了空竿。');
   if(!blank){h.slips=0;this.empty=0}
   h.day=day;h.tried=false;h.caught=false
  }
  theft(g){
   this.history.stolen=lakeDay(g.trial);
   this.say(g,'theft',20,5)
  }
  shot(g,hit,wound=false){
   const h=this.history;
   if(hit){
    if(h.missed>=2&&!wound){
     g.trial.note('连着射空 '+h.missed+' 次，这回总算有肉吃了。');
     this.shotReply={at:g.seconds+.26,key:'landed',gap:8,priority:4}
    }
    h.missed=0
   }else{
    h.missed++;
    if(h.missed===1||g.seconds-(this.last.miss??-99)>=4)
     this.shotReply={at:g.seconds+.26,key:h.missed>=2&&h.missed%3!==0?'wide':'miss',gap:5,priority:3}
   }
  }
  catchFish(g,f){
   this.morning(g);
   const h=this.history,t=g.trial;
   const stolen=h.day-h.stolen<=2;
   const stocked=this.rich&&t.food>35&&mealsAt(g,this.camp||g.p)>=3;
   const hungry=t.food<23&&!t.bag.cooked&&!t.bag.roast&&!t.bag.steak&&!t.bag.ration;
   // Read the history at the splash. Only commit it after the catch is
   // in the pack, in case the player reloads or the action cannot complete.
   const key=f.reaction=h.dry>=2?'relief':hungry?'supper':stocked&&!stolen?'plenty':'fish';
   f.dry=h.dry;
   if(g.seconds<this.alarmUntil||!this.say(g,key,3,3,f.kind))return;
   f.splashed=g.seconds;
   if(key==='relief')f.remark=h.dry===3?'thirdDay':'drought';
   else if(stolen)f.remark='stash';
   else if(key==='fish'&&(!g.catches||this.empty>=2||g.catches%3===0&&Math.random()<.55))f.remark='show'
  }
  showFish(g,f){
   if(!f.remark)return;
   const key=f.remark,elapsed=g.seconds-f.splashed;
   if(elapsed<1.65)return;
   f.remark=false;
   if(this.priority===3&&elapsed<3.8&&this.last[f.reaction]===f.splashed){
    this.until=g.seconds;
    if(this.say(g,key,key==='show'?10:0,2)&&key==='stash')this.history.stolen=-9
   }
  }
  keepFish(g,f){
   this.morning(g);
   const h=this.history;
   if(f.dry>=2)g.trial.note('空军 '+f.dry+' 天后，终于等到了这条'+(f.species||'黄鲈')+'。');
   h.tried=true;h.caught=true;h.dry=0;h.slips=0;this.empty=0
  }
  emptyLine(g,lost){
   this.morning(g);
   const h=this.history;
   h.tried=true;this.empty++;
   if(lost)this.say(g,++h.slips>=2&&h.slips%3!==0?'slip':'lost',8,3);
   else if(this.empty%2===0)this.say(g,'blank',39,2)
  }
  step(g,dt,ctx){
   const t=g.trial,p=g.p,walking=g.moving&&!g.swim&&p.aboard===null&&!g.jumping;
   const entered=g.shelter.tent&&!this.inside;
   this.inside=!!g.shelter.tent;
   this.run=walking&&g.sprint?Math.min(13,this.run+dt):Math.max(0,this.run-2*dt);
   const busy=g.under||g.swim||g.hunt||g.task||g.rod||g.plan||p.climb;
   this.quiet=busy||g.moving||g.jumping||g.grab?0:this.quiet+dt;
   if(g.under){if(t.oxygen<=24)this.shortAir=true;return}
   if(this.shortAir){this.shortAir=false;this.say(g,'danger',25,5)}
   // Respond to a close visible animal, not a bear on the other side of the forest.
   if(g.seconds>=this.survey){
    this.survey=g.seconds+.22;
    const b=g.bear,x=b.x-p.x,z=b.z-p.z,d=Math.hypot(x,z);
    const facing=x*Math.sin(p.a)-z*Math.cos(p.a);
    if(d>15)this.nearBear=false;
    if(!this.nearBear&&!this.inside&&!g.swim&&(b.active?.(g)??(t.day<=18&&t.weather.temp>=-7))&&
        d<10.5&&(d<4.5||facing>.62*d)&&Math.abs(p.pitch)<.85){
     this.nearBear=this.say(g,'bear',45,5)
    }
   }
   // Let the landing sound finish its attack before the player speaks.
   if(this.shotReply&&g.seconds>=this.shotReply.at){
    const {at,key,gap,priority}=this.shotReply;
    this.shotReply=null;
    if(g.seconds-at<1&&!(g.seconds<this.alarmUntil))this.say(g,key,gap,priority)
   }
   if(busy||this.shotReply||g.seconds<1.45)return;
   if(!this.arrived){
    this.arrived=true;
    if(g.seconds<4&&g.tool==='hand'&&!this.inside)this.say(g,'land')
   }
   if(walking&&!g.sprint&&!g.crouchTarget&&g.tool==='hand')this.trail+=dt;
   if(g.seconds<this.until||g.seconds<this.alarmUntil)return;
   if((this.run>8||t.energy<24&&(walking||t.catchBreath>0))&&this.say(g,'pant',t.energy<15?8:14))return;
   for(const [key,low,high] of thresholds){
    const value=key==='thirst'?t.drink:key==='cold'?t.warm:t.food;
    if(value>high)this.needs.delete(key);
    if(value>low||this.needs.has(key)||key==='hungry'&&t.food<20)continue;
    if(this.say(g,key,120)){
     this.needs.add(key);
     if(key==='starve')this.needs.add('hungry');
     return
    }
   }
   const night=t.hour<7?t.day-1:t.day;
   const late=t.hour>=18.5||t.hour<5;
   const homeSoon=late&&this.night!==night&&(ctx.sheltered||ctx.fire||t.mind<45);
   if(entered&&g.seconds>4&&!homeSoon&&this.say(g,t.weather.rain>.1?'rain':'tent',115))return;
   // A stocked camp is a milestone. Credit food stored at this camp only.
   if(this.quiet>1.5&&g.seconds>=(this.campCheck||0)){
    this.campCheck=g.seconds+.55;
    const bag=t.bag;
    const here=g.closest('shelter',5)||g.closest('canopy',5)||ctx.sheltered;
    if(here){
     const meals=mealsAt(g,p);
     if(meals<2)this.rich=false;
     if(!this.rich&&meals>=3&&bag.water&&ctx.fire&&t.food>35&&t.day!==this.feastDay&&
        g.seconds-(this.last.fish??-99)>6&&this.say(g,'feast',160,2)){
      this.rich=true;this.feastDay=t.day;this.camp={x:p.x,z:p.z};
      t.note('小王朝 · 火没灭，还有饮水和 '+meals+' 份熟食');
      return
     }
    }
   }
   if(homeSoon&&this.quiet>=(t.mind<45?3.5:7)&&g.seconds-(this.last.feast??-99)>28&&
      g.seconds-(this.last.fish??-99)>12&&this.say(g,'home',90)){
    this.night=night;t.note('夜深了，忽然有点想家');
    return
   }
   if(walking&&this.trail>=this.nextHum&&!g.crouchTarget&&!g.sprint&&g.tool==='hand'&&t.food>27&&t.energy>44&&t.warm>32){
    this.say(g,'hum');this.trail=0;this.nextHum=53+Math.random()*42
   }
  }
 }
 window.Voice={Player,play,stop,get captions(){return enabled},subtitles(on){enabled=on;if(!on)clear()}}
})();



;// National Park Service, Public Domain. Bald Eagle, Canada Geese. 16k mono PCM. See 美术与声音来源.md
window.ParkCalls={"goose":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////AAAAAP////8AAAAAAQABAAEAAQAAAAAAAAABAAEAAAAAAAAAAAAAAAAAAAAAAAAA//////7//v///wAA////////AAABAAIAAgACAAAAAAAAAAAA//8AAAEAAAD/////AAAAAAAAAAD///7//v///wEAAgAAAP3///8CAAMAAwADAAAA/f/9////AQADAAIAAQAAAP///v/9////AQABAAAA/v/9//7///8AAAEAAgADAAIAAAD+/wAAAQD//wAABAADAAAAAQACAAAA/v///wAAAAAAAP7//P/9/wAAAAAAAAAAAQADAAMA/v/7//7/AAD//wAAAgAAAP7/AwAJAAgABAAEAAUAAgD9//v//P///////v/+//3//P/+/wAA///7//r/+////wIAAgAAAAAABQAFAP7/+v/7//7//v/+/////////wEAAwADAAMABAAFAAQAAwAFAAcABgAAAPz//f8AAAUACQAFAPv/9f/7/wUACgAGAP//+//9/wIABgAFAAEAAQACAAAAAAABAP3/+f/6//n/9f/4/////f/2//P/9P/3/wAABAABAAAAAgABAAEAAwABAPz//v8DAAcACQAGAP3/+f///wUABwAKAAwABwADAAgADgAMAAUAAAD9//f/9P/4//3/+//+/wYABgD8//j/+v/4//b/+P/9/wAA///6//v/AQACAAAAAwAEAP7//P8FAAkABgAEAAUABgAHAAYAAAD+/wUACwAHAP///f8BAAMAAAAAAAMAAwD+//r/9//x/+3/9P8AAAYAAgD5//b//P8DAAUAAAD6//v/BAAJAAUAAQAFAAsACwAFAAIABAAHAAgABQAAAPv/+P/3//f/+/8BAAQAAgABAAQAAQD6//f//P8CAAQABAACAP7/+v/5//z/AgAIABAAEQAJAAAAAAABAPr/8v/z//v//f/3//X//v8IAAgABQAGAAYABAD///b/8//8/wQAAQACAAwADgAFAP3/9v/x//H/8v/x//L/9//6////BQAEAP///v/9//v/AgAKAAgABQAMABMADwAFAP//BAAQABIACAD8//v/AgAJAAcA/f/8/wEA/P/z//P/9f/3//7/BQAEAAAA///8//n//P/8//v///8EAAwAGAAbAA8ACQAMAAcA9//y//f//P///wAA/v8BAAUA/v/x/+7/9v/4//L/7f/y//3/AAD9/wIADgASAA0ABgD8//T/8v/3//v//f8AAAEA/v/3//X//f8FAAUABAAJAAoAAwD9//v//P/8/wEACAAPABAADQAGAAMACQAPAAkA/v/9/wUABAD4//D/8//9/wMAAAD1//L/+/8JAA4ABAD1//T/+/8AAAMADQATAA0ACQAKAAoAAQD7/wIADgAKAPr/9P/7//7/+//6//f/9v/+////8f/s//b/+//4//7/AgD5//X//P8EAAUAAQD7//3/AgD/////EAAbABEACwAPAAkA9//y//r///8DABAAGQARAAEA/P8DAAQA/f/6//P/4v/d/+3//P8CAAAA9//t//T///8BAAIABQACAAMADwASAAUA+f/y//P/BAATAAoA/f8CAAkABwALABUAFAAPAA8ADAAHAAgACwAFAPj/7P/o//L/BQAKAPf/3P/W/+z/AQADAPz/9P/s/+////8LAAkAAwADAAYABgAEAAMABQACAPv/+v/+//////8EAAEA9f/2/w0AHwAZAA8AEAAVABIABQD6//j///8HAAYA///9/wAAAQABAAMAAAD0//H/AAAOAAoAAwALABcADQD0/+7/9v/z/+z/8v/0/+j/5v/3/wIA///7//n/+P/9//3/9v/3/wAABwAKAAYA//8DAA4ACgABAAwAHAASAP7//f8CAPz/9P/6/wQABgD///3////8//X/9//+/wYADAAHAPb/8//+/wUABwAOABMAEQALAPn/5v/t/wUADAALABIACQDv/+3/BgAQAAIA8v/s//L/+v/6//n/AAABAPr//v8JAAYA/P/9/wAA/P/+/woAEwATAAwABQD8//L/8f/6//z/9v/4/wMABwAEAAUABQAAAP//AQD9//r/BAASABUACAD4//X//f8CAAIABQAIAAcAAwD4/+z/7f/z//D/7P/y//T/7//z/wcAGQAbABYAGAAeABcA/f/q//H/BAASABQACwD9//X/8//z//X/+v/6//H/7v/4/wUABwAFAA8AGwAXAAsABQD8//L/+P8IAAkA/v/7//3/+P/1//j/+//8//7/AQAGAAsABQD4//n/CAAQAAYA+f/1//n//P/6//f/+f////3/8v/m/+b/9v8NABMA/f/p//L/BAAAAPr/BAAKAAMAAQAAAPf//f8YACIAFAAIAAAA9v///xsAKAAcAAwABwANABMADwAEAPr/8P/o/+///f8AAPz/AgAJAAQA9f/j/9v/5P/v/+//9v8JAA8A///w/+7/7//r/+r/9v8DAP7/7f/u/wgAHgAlACcAIwAUAAwAGwAnABwAEwAcABcA/P/v//3/CAAEAP7/+f/z/+7/6f/c/83/xf/O/+r/CgATAAcA9v/y/woANABBACMACAAFAP//9v/6//j/7//2//z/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NQBbAEQA8/+P/yX/u/5t/kz+Y/7E/k3/uv/8/xYA7v+k/6T/BABkAH0AZABFADUAJwASAAUADwA2AH0AvwCwAEUA1P+U/4P/lf+0/8b/2f/8/wkA7P/Y//b/NQB2AK8A1gDJAHUAFgAKAE8AowDsAB0BBQGqAF0AQAAyABwA9//G/5j/c/9I/yP/H/85/1L/Vf9H/0j/bP+Z/7//+f9OAKAA0QDFAJUAmwDvACAB7ACRADoA4v+0/8z/8//z/9z/0f/Q/7r/gf9G/yn/IP8v/3H/yP/8/wYA6v+u/4f/jf+S/5z/4/9KAG8AQwADAOL/5P/s//D/EwBYAJQArwCgAGEAEQDm/9b/zP/l/xoAOQBEAFIASQAVANj/xP/o/yIAOQA2AEYASwAcAOv/6P/w//D/BwA4AFQAOwAIAPX/DAAQAOn/yv+8/6r/rv/U//L/+f8CAAkABAAHABIACADo/9H/8v9dANEA8wC6AFkA+v+r/1z/G/8v/5T/u/9k/yH/Uf+U/57/nf+4/9n/7P/5/wkAIQA4AEsAVwBSAD0AMwA0ACwAKgA1ADsAOgBAAEUAPAAxACEADAAKABsAGwAOAAwADgAGAAIADgAXAAsA+v/4/wUACQABAAIACAD9/+z/5v/r//n/BwAHAP//+//v/9z/4v/8/wIA+P/7/wAA+v/8/wkADwALAAcABAAAAPr/9P/2/wAAAADx/+L/3f/l//r/BgD8//D/9P/6//z/AAAFAAQA///3//D/+P8KABIADgAOABYAGQARAAYABQAOAAoA+P/x//7/BQD5//D/9/8AAP7/+P/0/+//6v/w//r/AAADAAgABwABAAYACAD6//b/DAAdABcADQAKAAYAAgAEAAQAAAAAAAEA///8//n/+f/9//////8CAAIA+v/2//7/BgAKAAkAAwABAAgADAACAPn/+f/z/+b/6P/2/////v/5//P/8f/2//z/AQAIAA8ADQACAP3/AgAHAAgABgACAP//AQADAAAA/f///wEAAwAHAAsACAABAPv/+/8BAAcABgADAAIAAQD///7//f/9///////6//n/AQAJAAoABwADAAAAAgAEAAEAAgAMABMACwD///r//P///wEA///8//z/+v/z/+3/7//1//n//f/9//z//P/7//n/9v/6/wIABwAGAAMA///8//r/+////wUACAAHAAYABwAFAAIAAgACAAEAAwADAAEAAQADAAMAAQACAAIAAAAAAP///v8AAAUABgACAAIAAwACAP///P/7//z//v8BAAQABQAFAAEA/P/6//r/+//8//7///8BAAIAAQD////////+//7///8AAAEAAQD//wAABAAFAAIA////////AAABAAIAAwAFAAMA/f/5//n/+v/8//3///8BAAIAAgD///3/AAACAAIAAQABAAIAAwADAAIAAgACAAEA///+////AAABAAIAAgACAAEAAAD9//z//P/9////AAACAAIAAgABAP////8AAP///v///wEAAQABAAIAAQABAAEAAAD/////AAAAAP//AAABAAEAAQABAAAAAAAAAP////8AAAEAAgACAAEAAQAAAP7//f/+/wAAAAAAAAAA/////////v///wAAAQABAAEAAAAAAAAA//8AAAAAAQABAAEAAAD//wAAAAABAAEAAQACAAEAAQABAAAAAQABAAEAAQABAAEAAAAAAAAA////////////////AAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==","eagle":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAP//AAAAAAAAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAABAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAABAAAAAQABAAAA//8AAAAAAQABAAAAAAD+//////8AAAAAAQABAAAAAAD//wAA/////wAAAQAAAAAA//8CAAIAAAACAAIA/v/9/wAAAAD/////AQD////////+/wEAAQD//wAAAAABAP7/AQAAAP3/AAD+////AgAAAP//AwAEAAMAAQAEAAEA/v/+//7//P8AAAQAAAACAAIAAgADAP7//f/8/wAA/////wUAAQD+/wIAAQACAAUABgD+/wEAAwD9////AQD8//T//f////7//v8HAP//AwAGAAYAAgADAAAA+/8BAAYA/f8AAP7/+v/2//n/AAAAAAAAAAADAAgAAQD7//3/+//7////DAADAOv/CwAHAP//BgASAPj//f/r/xEA///s/+L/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MQBGADkAPQAbABwAMwAdADAAHwAMABQALAAlACkAFwAWAPv/8P/w//L/6P/a/8H/xP+8/7T/x//O/+P/CgALAAcADAAWAPj/+P/z/+L/3v/V/+v/CQAQAAwACwAWABMACgAGAPv/CAD8//X/BgAiACgAEgAKAP//6//0/wAAEQARAAcADwAbAC0AIwAZABEAGQAKAPn/9v/+/wgACwAFAPv/+v8FABAA/v/5//D/5P/a//f/+f8BAAIA3v/e/9z/7//2/+z/7//m/+H/0f/k/+n/9P8CAPT/BwAQACEAHAALAP///P/2/wgAGgAcACQAHwAWABEABwAGAP7///8IAAEA+/8BAAAABgAQAP//9v8CAP3/AQDt/+3/+v/k/93/+v8KABIA///3//z/AgALABQADgAGAB8ADgAfACYAEQAbABsACwAQAAoABgAOAAQA7P/x//P/7v/w/+//8f/6//P/9//4//f//P8DAPv/+P/2//X/+//u//P/8P/1/wEA/f/9//n/9f/7//P/8//0//P//v/5//3/BAD3/wAA/v8AAAUACQAXABMAEgANABMACQD7//7/DAAPAA8AEAAOAA8ABwADAAMABwD+//j/9//3//j/+v/+//z/+f8DAAAACAAEAP3/9v/4/////////wAABAD6//3/AwABAAYABQABAP7//f/+//v/9//9/wAA+P/9/wgACgAGAAEABgAGAPT/+P/y//T//f/4//X/8P/x//D/+f/2//r//v/6//r/+v8EABAADAALAAYA//8DAA0ADwAOAAsACQAEAAcACQAJAAcA/v/6//r/9//+/wEAAwAGAAAA/v8HAAoADQAIAAQAAQD9/wAA+v/6//X/8//1//n/+P/9/wQAAAAAAPv/+//8//v/+v/7//f/9//5////AAD///7//f8CAAQAAQAAAP//AQD6//v///8BAAIAAwACAAIABAAGAAYACAADAAEAAgABAAQABgAFAAEAAQAAAAAA//8AAAAAAgD+/wEABgAFAAQAAgD///7///8AAAAA/v/9//z/+//+/////////wAA/P/6//z//P/6//r/+v/7//z/AQACAAMABAAEAAUABAAFAAYAAwADAAMAAwADAAMAAQABAAEAAAAAAAAAAAD+//7//f/8//3//f/+//7///8AAAEA/////////////wAAAQAAAAEAAQABAAEAAQACAAEAAQABAAEAAQABAAIAAAD//wAAAAAAAAEAAAAAAAAA/////wAA/////wAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=="};



;// Synthesized Foley. A phrase has a continuous glottal phase,
// harmonic mix, breath, and a pitch break. Two bird calls use NPS PCM.
(()=>{
'use strict';
function recording(ac,k){
 const clip=atob(window.ParkCalls[k]),b=ac.createBuffer(1,clip.length/2,16000),d=b.getChannelData(0);
 let peak=.01;
 for(let i=0;i<d.length;i++){
  const j=i*2;
  d[i]=(clip.charCodeAt(j)+(clip.charCodeAt(j+1)<<24>>16))/32768;
  peak=Math.max(peak,Math.abs(d[i]))
 }
 for(let i=0;i<d.length;i++)d[i]*=.89/peak;
 return b
}
const {sin,min,max,PI,exp,floor}=Math;
const libraries=new WeakMap();
const clamp=x=>min(1,max(0,x)),sr=24000;
function render(ac,k,variant){
 let seed=1073+variant*139;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 if(k==='goose'||k==='eagle')return recording(ac,k);
 const samples=new Float32Array(sr*3);
 function pipe(at,duration,hz,gain,curve,partials,air,flutter,vibrato=6.4){
  let p=0,fuzz=0,lo=0;
  const detune=1+(rnd()-.5)*.082;
  for(let j=0;j<sr*duration;j++){
   const u=j/(sr*duration),t=j/sr,x=u*(curve.length-1),i=floor(x),a=x-i;
   const f=detune*hz*(curve[i]+a*(curve[i+1]-curve[i]));
   const breath=rnd()*2-1;
   fuzz+=.047*(breath-fuzz);
   lo+=.4*(breath-lo);
   p+=2*PI/sr*f*(1+flutter*(fuzz+.047*sin(2*PI*vibrato*t)+.036*sin(57*t)));
   const env=clamp(u*10)**.82*clamp((1-u)*3.6)**1.5;
   let y=(lo-fuzz)*air;
   for(let n=0;n<partials.length;n++)y+=sin((n+1)*p+.17*n)*partials[n];
   samples[floor(at*sr)+j]+=gain*env*y*(.91+.09*sin(t*26)+.037*sin(t*64))
  }
 }
 // Damped moving resonances for hoof strikes, huffs, leaves and water.
 function rush(at,duration,f,end,q,gain,rise=.13){
  let a=0,b=0;
  for(let j=0;j<sr*duration;j++){
   const u=j/(sr*duration),v=u<rise?u/rise:(1-u)/(1-rise);
   const w=2*sin(PI*(f+(end-f)*u)/sr);
   a+=w*b;b+=w*(rnd()*2-1-a-q*b);
   samples[floor(at*sr)+j]+=gain*v*v*b
  }
 }
 if(k==='loon'){
  const notes=[.77,.83,.97,1,1.01,1.02,1.008,1.004,1.01,1,.971,.84];
  pipe(.02,1.49,625,.32,notes,[1,.18,.06,.027],.041,.109,4.3);
  pipe(.37,1.61,609,.048,notes,[1,.12],.021,.085);
  rush(.01,.32,530,610,.16,.083,.42)
 }else if(k==='fox'){
  for(const [t,v]of [[0,1],[.43,.65]]){
   pipe(t,.244,501,.12*v,[.41,.91,1.39,1.31,1.15,.96,.86,.64],[.65,.66,.41,.24,.11,.083],.71,1.35,36);
   pipe(t+.009,.278,705,.092*v,[.55,1,1.32,1.05,.91,.69,.52],[.73,.18,.13],.52,1.2,44);
   rush(t,.29,2240,610,.46,.22*v)
  }
 }else if(k==='deer'){
  rush(.012,.69,1430,780,.53,.45,.20);rush(.02,.51,4600,1850,.65,.14,.18);
  rush(.08,.6,330,150,.84,.37,.18);rush(.28,.42,2800,900,.82,.12,.31);
  pipe(.021,.31,167,.124,[.8,1.1,.94,.64],[.6,.3,.24],1.16,1.37,23)
 }else if(k==='bear'){
  for(const t of [0,.73]){
   rush(t,.56,430,210,.41,.58,.27);
   rush(t+.011,.63,1790,620,.69,.28,.23);
   for(let j=0;j<11;j++)rush(t+.095+.023*j,.097,141+rnd()*66,90,.41,.56);
   pipe(t+.09,.47,88,.059,[.78,1.08,.84,.81,.71,.62],[1,.52,.38,.12],.73,1.47,28)
  }
 }else if(k==='rustle'){
  for(let i=0;i<15;i++)rush(.35*rnd(),.07+.18*rnd(),1750+rnd()*2500,1470,.82,.17)
 }else if(k.endsWith('step')){
  const deer=k==='deerstep';
  for(let j=0;j<(deer?1:2);j++){
   let t=j*.085;
   rush(t,.17,deer?470:310,138,.52,.51);
   for(let i=0;i<9;i++)rush(t+rnd()*.117,.07+rnd()*.1,690+rnd()*3160,1200,.79,.065);
   rush(t,.127,2650,1400,.75,.23);
   if(deer)rush(.028,.13,1150,530,.41,.37)
  }
 }else{
  const fast=k==='pike',light=k==='perch'||k==='turtle';
  const w=fast?.41:light?.39:.68;
  rush(0,w,fast?225:497,121,.61,.47,.22);
  rush(.016,w,fast?520:1510,361,.85,.37,.19);
  if(k==='turtle')rush(.003,.07,980,510,.44,.39);
  const amount=fast?47:light?82:133;
  for(let j=0;j<amount;j++){
   const t=rnd()**2*w*1.47,len=.009+rnd()*.034;
   const f=(244+2335*rnd()**2)*(fast?.54:1);
   pipe(t,len,f,.009+.029*rnd(),[.86,.978,1,1.07],[1,.068],.073,.16);
   rush(t,len,1200+rnd()*2500,690,.55,.091)
  }
  if(!fast)rush(.05,w*1.2,3390,1300,.73,.19,.32)
 }
 // Short and diffuse reflections, strongest for calls over open water.
 const source=samples.slice();
 for(let j=0;j<22;j++){
  const off=floor(sr*(.024+.017*j+rnd()*.016)),scale=(rnd()-.5)*.30*exp(-.10*j);
  for(let i=off;i<samples.length;i++)samples[i]+=source[i-off]*scale
 }
 let size=samples.length;while(size>10&&abs(samples[size-1])<.00002)size--;
 const b=ac.createBuffer(1,size,sr),arr=b.getChannelData(0);
 let peak=.08;
 for(let i=0;i<size;i++)peak=max(peak,abs(samples[i]));
 for(let i=0;i<size;i++)arr[i]=Math.tanh(samples[i]*1.45/peak);
 return b
}
const {abs}=Math;
function play(ac,bus,kind,cue,pan,v,when=ac.currentTime){
 let bank=libraries.get(ac);if(!bank){bank=new Map();libraries.set(ac,bank)}
 const k=cue==='step'?kind+'step':cue==='rustle'?'rustle':cue==='splash'&&kind!=='turtle'?'splash':kind;
 const variant=k==='goose'||k==='eagle'?0:floor(Math.random()*3),key=k+variant;
 if(!bank.has(key))bank.set(key,render(ac,k,variant));
 const b=ac.createBufferSource(),amp=ac.createGain(),pos=ac.createStereoPanner();
 b.buffer=bank.get(key);b.playbackRate.value=.97+Math.random()*.06;
 pos.pan.value=min(.96,max(-.96,pan));amp.gain.value=v*(k==='loon'?.10:k==='goose'||k==='eagle'?.32:.222);
 b.connect(amp);amp.connect(pos);pos.connect(bus);
 b.start(when);return b
}
window.Wildsound={play,render}
})();



;// 再熬一天 · 寒霜湖
// 原创乐谱和程序合成音色。离线运行，台词内嵌，无网络请求。
(() => {
  'use strict';

  const TAU = 2 * Math.PI, SR = 24000;
  const rnd = (a, b) => a + (b - a) * Math.random();
  const unit = value => Math.max(0, Math.min(1, Number(value) || 0));
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  const piano = new Map(), lastSound = new Map(), targets = new WeakMap();
  let ac, vocals, voiceLevel=.88, master, score, space, room, world, actions, ui, listener, bow, white;
  let level = .78, music = .72, scene = '', result = '';
  let state = {}, lastTick = -1, nextBar, bar, nextStroke = 0, strokeSide = 1;
  let nextBird = 0, nextLap = 0, nextPop = 0, nextDrop = 0, nextBubble = 0;
  let previousStroke = null, lastCatch = -1, lastLift = -1;
  const beds = {};
  let submerged=false;

  function bus(dest, gain = 1) {
    const n = ac.createGain();
    n.gain.value = gain;
    n.connect(dest);
    return n;
  }
  function filter(type, frequency, q, dest) {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    f.connect(dest);
    return f;
  }
  function place(dest, pan) {
    if (!pan || !ac.createStereoPanner) return dest;
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    return p;
  }
  function glide(param, value, duration = .09) {
    if (targets.get(param) === value) return;
    targets.set(param, value);
    param.setTargetAtTime(value, ac.currentTime, duration);
  }
  function envelope(dest, pan, t, volume, rise, length) {
    const n = bus(place(dest, pan), 0);
    n.gain.setValueAtTime(0, t);
    n.gain.linearRampToValueAtTime(volume, t + rise);
    n.gain.exponentialRampToValueAtTime(.00001, t + length);
    n.gain.linearRampToValueAtTime(0, t + length + .005);
    return n;
  }
  function tone(dest, t, a, b, len, gain, pan = 0, wave = 'sine', rise = .004) {
    const osc = ac.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(a, t);
    osc.frequency.exponentialRampToValueAtTime(b, t + len * .76);
    osc.connect(envelope(dest, pan, t, gain, rise, len));
    osc.start(t);
    osc.stop(t + len + .01);
  }
  function noise(dest, t, freq, q, len, gain, pan = 0, rise = .004, endFreq) {
    const src = ac.createBufferSource();
    src.buffer = white;
    const f = filter('bandpass', freq, q, envelope(dest, pan, t, gain, rise, len));
    if (endFreq) {
      f.frequency.setValueAtTime(freq, t);
      f.frequency.exponentialRampToValueAtTime(endFreq, t + len);
    }
    src.connect(f);
    src.start(t, rnd(0, white.duration - len - .02), len + .01);
  }

  // Hand, wood and string foley. Short grains with absolute audio deadlines
  // keep a held pose quiet and never leave a loop running after a missed frame.
  let bowFx, pull;
  function bowBus() {
    if(!level || ac?.state!=='running' || state.scene!=='game' || state.paused || state.under)return null;
    return bowFx ??= bus(actions);
  }
  function quietBow() {
    if(bowFx)glide(bowFx.gain,0,.013);
    pull=bowFx=null;
  }
  function looseString() {
    if(!pull)return;
    glide(pull.out.gain,0,.012);
    pull=null
  }
  function creak(out,t,flex,strength,pan) {
    const f=(294+362*flex)*rnd(.93,1.08);
    noise(out,t,f*.77,6.4,.195,.169*strength,pan,.026,f*1.09);
    noise(out,t+.014,f*2.42,12.4,.16,.072*strength,pan,.016,f*2.88);
    // Uneven fibre clicks. Their spacing and pitch vary under tension.
    const n=Math.floor(rnd(3,8));
    for(let i=0;i<n;i++){
      t+=rnd(.004,.024);
      const a=rnd(.48,1.13)*strength;
      noise(out,t,rnd(1.43,1.83)*f,3.6,.042,.18*a,pan,.003);
      tone(out,t,f*(.68+.02*i),f*.61,.034,.017*a,pan,'triangle')
    }
    if(flex>.57)noise(out,t-.013,f*1.9,13,.15,.162*strength,pan,.012,f*1.45)
  }
  function bowDraw(progress) {
    const dest=bowBus();
    if(!dest)return false;
    const t=ac.currentTime+.009, p=unit(progress);
    if(!pull){
      const out=bus(dest);
      pull={out,p,next:t+.095};
      noise(out,t,760,.88,.43,.142,.19,.031,2360);
      noise(out,t+.018,2280,1.7,.21,.065,.1,.033,745);
      noise(out,t+.041,435,1.5,1.41,.083,-.04,.42,1920);
      noise(out,t+.114,1100,4.8,1.12,.048,.09,.62,3150);
      tone(out,t+.035,237,142,.12,.039,.13,'triangle');
      return true
    }
    if(t<pull.next)return true;
    const moving=p>pull.p+.002;
    const out=pull.out;
    if(moving){
      const pan=.19-.38*p;
      creak(out,t+.012,p,rnd(.63,.91)+.43*p,pan);
      pull.next=t+rnd(.105,.214)
    }else{
      creak(out,t,p,rnd(.44,.72)*(.55+.43*p),rnd(-.14,.15));
      pull.next=t+rnd(.74,1.65)
    }
    pull.p=p;
    return true
  }
  function bowCancel() {
    if(!pull)return false;
    const p=pull.p,out=bowBus();
    looseString();
    if(!out)return false;
    const t=ac.currentTime+.008;
    noise(out,t,1460+p*860,.82,.435,.141,.16,.041,350);
    if(p>.16)creak(out,t+.019,p*.4,.54,-.11);
    noise(out,t+.13,482,.8,.17,.124,.14,.013,251);
    return true
  }
  function bowRelease(power) {
    looseString();
    const out=bowBus();
    if(!out)return false;
    const t=ac.currentTime+.009,p=unit(power);
    const v=.64+.36*p, f=(106+p*48)*rnd(.95,1.04);
    // Initial finger slip, bright crack, then several short irregular modes.
    noise(out,t,3160,.72,.117,.273*v,.25,.002,1490);
    noise(out,t+.009,650,1.16,.244,.274*v,.13,.005,196);
    tone(out,t+.006,208,79,.182,.101*v,.11,'triangle',.002);
    for(const [ratio,amp,len] of [[1,.135,.45],[2.03,.108,.45],[2.09,.054,.38],[3.16,.053,.33],[5.14,.046,.278],[7.2,.027,.185]]){
      const h=f*ratio;
      tone(out,t+.011,h*1.19,h*.58,len,.93*v*amp,.18,'sine',.003)
    }
    // A foreground rush into the centre, then a much fainter brush of air.
    noise(out,t+.017,1810,1.11,.254,.191*v,.25,.046,821);
    noise(out,t+.054,2730,2.11,.308,.231*v,.028,.064,595);
    noise(out,t+.079,861,1.7,.34,.153*v,-.13,.073,292);
    noise(out,t+.041,2810,14,.33,.133*v,.07,.084,741);
    return true
  }
  function bowImpact(surface) {
    const out=bowBus();
    if(!out||surface==='air')return false;
    const t=ac.currentTime+.007,pan=rnd(-.091,.091);
    switch(surface){
      case 'water':
        splash(out,t,.85,pan);
        noise(out,t,3800,.8,.187,.19,pan,.004,750);
        tone(out,t,241,83,.23,.074,pan);
        for(const dt of [.24,.36,.57]){
          const f=rnd(390,810);
          tone(out,t+dt,f,f*2.4,.092,.015,pan+rnd(-.21,.21))
        }
        break;
      case 'timber': case 'wood': case 'tree':
        noise(out,t,2130,.92,.101,.37,pan,.002,694);
        noise(out,t+.007,476,1.53,.245,.32,pan,.004,195);
        tone(out,t,296,169,.196,.119,pan,'triangle',.002);
        tone(out,t+.003,753,699,.169,.05,pan);
        tone(out,t+.053,163,123,.384,.044,pan);
        noise(out,t+.026,983,4.7,.196,.163,pan,.003,462);
        break;
      case 'rock': case 'stone':
        noise(out,t,3290,.73,.123,.272,pan,.002,1130);
        tone(out,t,1614,1510,.25,.055,pan);
        tone(out,t,2975,2915,.138,.026,pan);
        for(const dt of [.049,.142,.224])noise(out,t+dt,rnd(1440,3190),2.3,.116,.122,pan+.13);
        break;
      case 'deer': case 'hare': case 'hit': case 'animal':
        noise(out,t,736,.87,.168,.369,pan,.005,270);
        tone(out,t,151,57,.254,.184,pan,'sine',.008);
        noise(out,t+.023,170,.71,.254,.45,pan,.013,107);
        noise(out,t+.07,1420,.61,.46,.116,-.085,.022,441);
        break;
      default:
        noise(out,t,597,.94,.213,.42,pan,.004,199);
        tone(out,t+.004,163,72,.172,.112,pan,'triangle');
        for(let i=0;i<6;i++)
          noise(out,t+rnd(.008,.19),rnd(821,3800),.72,.116,rnd(.084,.156),pan+rnd(-.19,.19));
    }
    return true
  }
  function bowPickup(surface) {
    const out=bowBus();
    if(!out)return false;
    const t=ac.currentTime+.009,pan=.14;
    if(surface==='wood'||surface==='tree'||surface==='timber')creak(out,t,.48,.82,-.16);
    else if(surface==='water')splash(out,t,.37,-.14);
    else noise(out,t,414,.9,.259,.159,-.17,.042,1410);
    noise(out,t+.067,701,1.6,.22,.17,.04,.027,2300);
    tone(out,t+.116,202,141,.139,.068,.05,'triangle');
    noise(out,t+.154,2710,.67,.368,.126,pan,.083,568);
    for(const dt of [.305,.352]){
      noise(out,t+dt,1470,1.5,.115,.158,pan);
      tone(out,t+dt,rnd(477,559),354,.094,.042,pan,'triangle')
    }
    return true
  }

  // A short stereo reflection field gives the piano a distant, slightly dark tail.
  function makeRoom(dest) {
    const ir = ac.createBuffer(2, Math.floor(ac.sampleRate * 2.9), ac.sampleRate);
    for (let c = 0; c < 2; ++c) {
      const a = ir.getChannelData(c);
      let v = 0, sum = 0;
      for (let i = Math.floor(ac.sampleRate * .033); i < a.length; ++i) {
        v = .67 * v + rnd(-1, 1);
        a[i] = v * (1 - i / a.length) ** 5;
        sum += a[i] * a[i];
      }
      const norm = .54 / Math.sqrt(sum);
      for (let i = 0; i < a.length; ++i) a[i] *= norm;
    }
    const reverb = ac.createConvolver();
    reverb.normalize = false;
    reverb.buffer = ir;
    reverb.connect(dest);
    const dry = bus(dest);
    dry.connect(reverb);
    return dry;
  }

  // Felt piano. Generate one sample per major third on demand. A damped
  // oscillator recurrence keeps synthesis off the hot path during playback.
  function sample(root) {
    if (piano.has(root)) return piano.get(root);
    const len = Math.floor(SR * (root < 55 ? 6.3 : 4.8));
    const buffer = ac.createBuffer(1, len, SR), a = buffer.getChannelData(0);
    const base = hz(root), life = 1.55 * (220 / base) ** .38;
    const partial = (f, v, tau) => {
      const r = Math.exp(-1 / (SR * tau));
      const phase = TAU * f / SR;
      const p = 2 * Math.cos(phase) * r, q = r * r;
      let x = 0, y = Math.sin(phase) * v;
      const stop = Math.min(len, Math.floor(tau * SR * 8));
      for (let i = 0; i < stop; ++i) {
        a[i] += y;
        const z = p * y - q * x;
        x = y;
        y = z;
      }
    };
    [.43, .218, .103, .054, .025, .018, .009, .004].forEach((amp, j) => {
      const k = j + 1, f = base * k * Math.sqrt(1 + .00022 * k * k);
      const decay = life / (1 + .35 * j + .13 * j * j);
      partial(f, amp, decay);
      if (j < 3) partial(f * 1.0018, amp * .4, decay * .78);
    });
    let v = 0;
    for (let i = 0; i < len; ++i) {
      if (i < 1800) {
        v = .82 * v + rnd(-.012, .012);
        a[i] += v * (1 - i / 1800) ** 3;
      }
      a[i] *= Math.min(1, i / 135, (len - i) / 4400);
    }
    piano.set(root, buffer);
    return buffer;
  }
  function key(t, pitch, gain, dest = room) {
    const root = 4 * Math.round(pitch / 4);
    const src = ac.createBufferSource();
    src.buffer = sample(root);
    src.playbackRate.value = 2 ** ((pitch - root) / 12);
    src.connect(bus(place(dest, (pitch - 60) * .012), gain));
    src.start(t);
  }
  function string(t, pitch, duration, gain, pan, dest = room) {
    const osc = ac.createOscillator(), v = bus(place(dest, pan), 0);
    osc.setPeriodicWave(bow);
    osc.frequency.value = hz(pitch);
    osc.detune.setValueAtTime(rnd(-6, 6), t);
    for (let i = 1; i < 6; ++i) {
      osc.detune.linearRampToValueAtTime(rnd(-6, 6), t + i * duration / 5);
    }
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(gain, t + duration * .36);
    v.gain.linearRampToValueAtTime(gain * .72, t + duration * .72);
    v.gain.linearRampToValueAtTime(0, t + duration);
    osc.connect(v);
    osc.start(t);
    osc.stop(t + duration + .01);
  }

  // 《湖那边还有光》, D major / B minor. Bass, inner voices, then
  // melody as beat/pitch pairs. The latter half is a quieter answer.
  const theme = [
    [38, 57, 66,  .5,69, 1.5,73, 2,74, 3.5,69],
    [45, 57, 64,  0,76, 2.5,73, 3,69],
    [47, 59, 66,  .5,71, 1,73, 1.5,74, 3,78],
    [43, 59, 62,  0,76, 1.5,74, 2,69],
    [40, 55, 64,  .5,67, 1.5,71, 2,76, 3.5,78],
    [42, 57, 62,  0,74, 2,69, 3,66],
    [43, 55, 62,  0,71, 1,69, 2.5,67],
    [45, 57, 64,  0,62, 1.5,61],
    [47, 54, 62,  1,66, 2.5,69, 3,71],
    [42, 57, 61,  .5,73, 1.5,69],
    [43, 55, 62,  0,71, 1,74, 2.5,78],
    [38, 54, 57,  0,76, 1.5,74],
    [40, 55, 59,  .5,67, 2,66, 2.5,64],
    [45, 52, 61,  0,69, 2.5,73],
    [38, 57, 64,  0,74, 1.5,69, 2.5,66],
    [38, 54, 57,  .5,62]
  ];
  const coda = {
    win: [[43,59,62, .5,71, 1,74, 1.5,78, 2,81], [45,57,64, 0,76, 1.5,73, 2,69], theme[14], theme[15]],
    fail: [[47,54,62, .5,69, 1.5,66], [43,55,62, 0,67, 2,62], [40,55,59, 1,64], [47,54,62, 0,66]]
  };
  function playBar(t) {
    const field = scene === 'game', ending = scene === 'result';
    const dark = unit(state.night) > .52;
    const beat = field ? 1.07 : ending && result === 'win' ? .74 : .9;
    const phrase = ending ? coda[result] || coda.fail : theme;
    const i = bar % phrase.length;
    const [bass, mid, high, ...lead] = phrase[i];
    const volume = field ? .56 : 1;
    const transpose = field && dark ? -3 : 0;
    const strike = (b, k, v) => key(t + b * beat + rnd(0, .024), k + transpose, v * volume * rnd(.92, 1.03));
    strike(0, bass, .131);
    strike(.108, mid, .082);
    if (!field || i % 2) strike(1.04, high, .064);
    if (!field && i % 4 !== 3) strike(2.73, mid, .045);
    for (let n = 0; n < lead.length; n += 2) {
      if (field && n === 2 && lead.length > 4) continue;
      strike(lead[n], lead[n + 1], n ? .134 : .156);
    }
    if (!field || dark || i % 2 === 0) {
      string(t, bass + transpose, 5.2 * beat, .054 * volume, -.36);
      string(t + .12, high + transpose, 4.7 * beat, .026 * volume, .33);
    }
    if (!field && (i >= 8 || ending)) string(t + .24, mid, 4.2 * beat, .032, .06);
    ++bar;
    nextBar = t + beat * 4;
    if (ending && bar === phrase.length) nextBar = Infinity;
    else if (field && bar % 4 === 0) nextBar += rnd(23, 49);
    else if (!field && bar === phrase.length) {
      nextBar += 2.3;
      bar = 0;
    }
  }

  // 《迎风列队》. An eight-bar call and answer over a 3 + 3 + 2
  // pulse. The low drum, upper strings and answer join in stages.
  const arenaChart = [
    // bass, inner, upper, then the call on eighth notes 0 / 3 / 5 / 6
    [35,54,62, 59,66,69,66],
    [31,55,62, 67,66,62,59],
    [38,57,66, 62,69,73,74],
    [33,52,64, 69,64,61,57],
    [35,54,62, 59,66,69,71],
    [40,55,64, 67,71,74,76],
    [31,55,62, 74,71,67,66],
    [30,54,61, 66,61,64,66]
  ];
  let arena, drumSkin;
  function arenaDrum(dest,t,rate,gain,pan) {
    // Cache one struck hide. Inharmonic modes settle at different rates
    // and only the first few milliseconds have a bright stick attack.
    if(!drumSkin) {
      drumSkin=ac.createBuffer(1,Math.ceil(SR*1.75),SR);
      const data=drumSkin.getChannelData(0);
      let skin=0;
      for(let i=0;i<data.length;i++){
        const dt=i/SR,phase=TAU*(59*dt+.84*(1-Math.exp(-dt*58)));
        skin=skin*.87+rnd(-.13,.13);
        const low=.53*Math.sin(phase)*Math.exp(-3.6*dt);
        const ring=(.24*Math.sin(phase*1.51)+.14*Math.sin(phase*2.28))*Math.exp(-7.7*dt);
        const tap=(.09*Math.sin(phase*3.49)+skin)*Math.exp(-21*dt)+rnd(-.11,.11)*Math.exp(-119*dt);
        data[i]=(low+ring+tap)*Math.min(1,i/35,(data.length-i)/480)
      }
    }
    const src=ac.createBufferSource();
    src.buffer=drumSkin;
    src.playbackRate.value=rate*rnd(.987,1.013);
    src.connect(bus(place(dest,pan),gain));
    src.start(t);
  }
  const arenaForm = {
    queue:{bpm:84,bar:0},intro:{bpm:102,bar:4},ready:{bpm:114,bar:2}
  };
  function arenaBeat(a,t,n) {
    const s=n%8,b=Math.floor(n/8),i=b%8,pass=Math.floor(b/8);
    const [bass,inner,top,...call]=arenaChart[i],beat=a.step*2;
    const queue=a.phase==='queue',ready=a.phase==='ready';
    const rest=pass%2===1&&i<2, lift=ready||(!queue&&i>=4);
    const g=(queue ? .74 : ready ? 1.07 : .94)*(rest ? .67 : 1), out=a.music;
    const hit=(rate,v,pan=0,dt=0)=>arenaDrum(out,t+dt,rate,v*g,pan);
    const pad=(dt,note,len,v,pan)=>string(t+dt,note,beat*len,v*g,pan,out);
    const pick=(note,v,pan,len=.68)=>pluck(out,t+.009,note,v*g,pan,len);
    if(s===0){
      hit(1,.57,-.04);
      pad(.009,bass,4.86,.067,-.21);
      pad(.043,inner,4.15,.029,.39);
      if(!queue||i%2===0)pad(.121,top,4.36,.024,-.42);
      if(lift){
        pad(.12,bass+12,2.93,.033,.13);
        pad(.13,top+.05,3.17,.021,-.24);
      }
      if(i===0||i===4)noise(out,t,430,.8,1.7,.093,.15,.09,118);
    }
    if(s===3&&!rest)hit(1.51,.36,.2);
    if(s===6&&(!queue||b%2===0))hit(1.18,.41,-.15);
    if(!queue && !rest){
      if(s===2||s===5)hit(2.19,.116,.26);
      if(s===7&&i%2)hit(1.71,.27,.21);
      if(s%2===1)noise(out,t+.012,3740,1.3,.138,s===3?.087:.043,-.36,.012,1120);
      if(s===4||s===7)pick(bass+12,.057,.27,.39)
    }
    if(s===7&&i%4===3){
      noise(out,t,215,1.4,beat*1.34,.082,.27,beat*.48,3070);
      if(!queue)hit(1.85,.165,-.29,beat*.265);
    }
    // The counterline drops out on alternate passes to leave a breath.
    const j=[0,3,5,6].indexOf(s);
    if(j>=0){
      if(queue && (i%2||rest)){
        if(!j)key(t+.018,call[j],.085,out);
      }else{
        const note=call[j],last=j===3;
        pick(note,last ? .108 : .093,j%2 ? .23 : -.18,beat*(last?2:1.49));
        if(!queue)pad(.02,note-12,last?1.39:.82,.048,.14);
        if(lift&&j!==2)pad(.045,note,last?1.71:1.04,.041,-.19);
        if(!rest&&i%2===0&&(j===0||last))key(t+.02,note+12,last ? .087 : .067,out);
      }
    }
    if(ready&&!rest){
      if(s===2||s===4||s===6)pad(.013,inner,.69,.032,.32);
      if(s===4)hit(.84,.29,-.17)
    }
  }
  function competitor(isMe=false) {
    if(!arena||arena.phase==='start'||!level||ac.state==='closed')return false;
    const a=arena,t=ac.currentTime+.009;
    if(t-a.lastArrival<(isMe ? .069 : .127))return false;
    a.lastArrival=t;
    const queue=a.phase==='queue',out=a.fx,pan=isMe ? 0 : ++a.turn%2 ? .26 : -.26;
    const f=isMe?660:[392,494,440,587][a.turn%4];
    // A leather snap and short wood resonance for a seat taken, and
    // a broader coat sweep as the portrait fills the screen.
    if(!queue) {
      noise(out,t,438,1.31,.42,.129,pan,.083,2470);
      noise(out,t+.059,2470,1,.327,.083,-pan,.07,431);
      arenaDrum(out,t+.087,1.74,isMe ? .193 : .129,-pan)
    }
    const at=t+(queue ? .008 : .103);
    noise(out,at,1790,.94,.074,.144,pan);
    tone(out,at,254,184,.106,.053,pan,'triangle');
    tone(out,at+.018,f*1.028,f,.35,isMe ? .06 : .038,pan);
    if(isMe)tone(out,at+.118,988,986,.459,.046,0);
    return true
  }
  function stopCompetition(restore) {
    if(!arena)return;
    glide(arena.music.gain,0,.072);
    glide(arena.fx.gain,0,.034);
    arena=null;
    if(restore&&room){
      // A fresh bus prevents scheduled menu notes from returning mid-bar.
      room=bus(space);
      if(scene==='menu'){bar=0;nextBar=ac.currentTime+.28}
    }
  }
  function competition(phase) {
    if(phase==='off'){stopCompetition(true);return true}
    if(!ac||ac.state==='closed'||!['queue','intro','ready','start'].includes(phase))return false;
    if(arena?.phase===phase)return true;
    stopCompetition(false);
    endCue();speechEnd=0;
    if(room)glide(room.gain,0,.071);
    const t=ac.currentTime+.023, out=bus(score,.76), fx=bus(ui);
    // Close percussion with a small amount of the existing forest reflection.
    out.connect(bus(space,.32));
    // Different entry bars let a rapid skip finish the statement rather
    // than repeating the same opening phrase on each screen.
    const form=arenaForm[phase]||arenaForm.ready;
    arena={phase,music:out,fx,step:30/form.bpm,
      next:t,n:8*form.bar,turn:0,lastArrival:-1,until:t+1.85};
    if(phase==='start'){
      // Pick up the invitation from the low drum and close on D / A.
      noise(fx,t,370,.72,.62,.137,0,.108,2450);
      tone(fx,t+.163,230,126,.31,.096,0,'triangle');
      noise(fx,t+.156,1190,1.17,.249,.231,.03,.012,253);
      if(level&&music){
        arenaDrum(out,t,1.93,.24,-.23);
        arenaDrum(out,t+.081,1.42,.31,.19);
        arenaDrum(out,t+.17,.96,.72,0);
        for(const [pitch,v,pan] of [[38,.079,-.21],[57,.049,.2],[66,.046,-.33],[74,.046,.27]])
          string(t+.15,pitch,1.42,v,pan,out);
        [62,69,74].forEach((p,i)=>key(t+.16+i*.074,p,.133,out))
      }
    }else{
      if(phase==='ready'){
        noise(fx,t,469,.85,.63,.136,-.17,.09,2410);
        tone(fx,t+.11,493,493,.34,.041,-.16);
        tone(fx,t+.246,740,740,.46,.048,.17);
        if(level&&music)arenaDrum(out,t+.154,1.74,.31,.21);
      }
      queueArena(ac.currentTime)
    }
    return true;
  }
  function queueArena(now) {
    const a=arena;
    if(!a)return;
    if(a.phase==='start'){
      if(now>=a.until)stopCompetition(true);
      return
    }
    if(now>a.next+.1){
      // A background tab may wake after minutes. Keep phase without
      // scheduling all the missed eighth notes at once.
      const skipped=Math.ceil((now-a.next)/a.step);
      a.next+=skipped*a.step;a.n+=skipped
    }
    while(a.next<=now+.27){
      if(music&&level)arenaBeat(a,Math.max(now+.008,a.next),a.n);
      a.next+=a.step;a.n++
    }
  }

  // 《只有湖知道》. Short variations on the D / Bm theme. One scene can
  // own the room at a time. All timing, even rests, uses the audio clock.
  const cues = {
    //                duration, priority, minimum repeat interval
    fish:   [4.9, 3, 5],
    relief: [7.6, 3, 8],
    plenty: [3.2, 3, 4],
    danger: [5.8, 5, 6.5],
    feast:  [8.3, 4, 32],
    hungry: [5.1, 1, 35],
    home:  [12.6, 1, 55],
    miss:   [2.1, 2, 5],
    lost:   [2.8, 2, 6]
  };
  const previous = new Map();
  let phrase, pickWave, speechEnd = 0;

  // Two short courses with a tiny timing / tuning spread. The pick and
  // body decay first, then a quieter fundamental through the same room.
  function pluck(dest, t, note, strength, pan, sustain) {
    pickWave ??= ac.createPeriodicWave(new Float32Array(12),
      Float32Array.of(0, 1, .65, .29, .035, -.14, -.18, -.08, -.013, .05, .062, .035));
    const f = hz(note);
    const out = place(dest, pan);
    const top = filter('lowpass', 5400, -.4, out);
    top.frequency.setValueAtTime(Math.min(7500,f*11+1500), t);
    top.frequency.exponentialRampToValueAtTime(f*1.6, t + sustain*.26);
    for(let i=0;i<2;i++){
      const s=ac.createOscillator(), g=bus(top,0), at=t+i*.007;
      s.setPeriodicWave(pickWave);
      s.frequency.value=f*(i?1.002:1);
      s.detune.setValueAtTime(14,at);
      s.detune.setTargetAtTime(0,at,.013);
      const a=strength*(i?.51:1);
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(a,at+.006);
      g.gain.exponentialRampToValueAtTime(a*.34,at+sustain*.128);
      g.gain.exponentialRampToValueAtTime(.0001,at+sustain);
      s.connect(g);s.start(at);s.stop(at+sustain+.01)
    }
    noise(out,t,2200,1,.087,strength*.53,0,.003,729);
    tone(out,t,173,154,.18,strength*.22);
  }

  function cueNotes(name, dest, variation, events) {
    const push=(time,fn)=>events.push({time,fn});
    const piano=(dt,p,v)=>push(dt,t=>key(t,p,v,dest));
    const pad=(dt,p,len,v,pan)=>push(dt,t=>string(t,p,len,v,pan,dest));
    const pick=(dt,p,v,len=1.4,pan=.2)=>push(dt,t=>pluck(dest,t,p,v,pan,len));
    const thump=(dt,f,v)=>push(dt,t=>{
      tone(dest,t,f*2.03,f,.73,v,0,'sine',.014);
      tone(dest,t,f*3.2,f*2,.35,v*.33,-.12,'triangle',.007);
      noise(dest,t,408,.8,.67,v*1.34,.15,.01,95);
    });
    const roll=(dt,notes,spacing,v)=>notes.forEach((p,j)=>
      pick(dt+j*spacing+rnd(0,.014),p,v*rnd(.83,1.03),1.45,j%2?.27:-.29));
    const v=variation;
    switch(name){
      case 'relief': {
        // After the first breath, a minor chord opens into a warm D6.
        // The answering melody starts well clear of the first exclamation.
        const lead=[[66,69,71,74,78,76,74],[62,66,69,74,76,73,74],[59,62,66,69,74,78,74]][v];
        for(const [dt,bass,inner,top] of [[1.51,47,54,62],[3.02,43,59,66],[4.66,38,57,66]]){
          pad(dt,bass,2.97,.061,-.28);
          pad(dt+.11,inner,2.84,.039,.34);
          pad(dt+.2,top,2.56,.03,-.09);
          piano(dt+.17,bass,.126);piano(dt+.24,inner,.078)
        }
        [1.78,2.48,3.26,3.93,4.93,5.45,6.02].forEach((at,i)=>
          piano(at+rnd(0,.031),lead[i],i===4?.158:.123));
        pad(4.74,62,2.69,.039,.19);
        piano(6.33,69,.071);piano(6.58,66,.054);
        break
      }
      case 'plenty': {
        // An off-beat reply to the familiar catch motif.
        const riff=[[62,74,71,69,78],[57,69,74,71,69],[59,71,74,78,74]][v];
        [1.54,1.68,1.99,2.13,2.52].forEach((at,i)=>
          pick(at+rnd(0,.018),riff[i],i===4?.102:.088,i===4?.72:.41,i%2?.24:-.18));
        pick(2.47,50,.085,.67,.11);
        break
      }
      case 'fish': {
        // The splash and the player's voice land first. A lifted sixth
        // over the open fifth answers a fraction of a beat later.
        const beat=rnd(.21,.245);
        const melody=[[69,74,78,81,78,74],[66,69,74,78,76,74],[69,71,74,78,81,78]][v];
        pad(.98,50,3.28,.034,-.23);
        piano(1.34,38,.095);
        [0,1,2,3.5,4.5,6].forEach((b,i)=>
          pick(1.28+b*beat+rnd(0,.013),melody[i],i===3?.119:.087,1.7,i%2?.24:-.18));
        roll(2.11,[54,57,64],.042,.042);
        roll(3.07,[50,57,66,74],.069,.072);
        pad(1.64,66,2.69,.028,.29);
        break
      }
      case 'feast': {
        // The same figure opens out into G add9, A sus, D6.
        const high=[[71,74,78,81],[67,69,74,78],[74,78,81,83]][v];
        for(const [at,bass,inner,top] of [[0,43,55,62],[2.15,45,57,64],[4.43,38,54,62]]){
          pad(at,bass,3.74,.056,-.24);
          pad(at+.11,top,3.08,.033,.25);
          pad(at+.23,inner,2.72,.029,.03);
          thump(at+.085,hz(bass)*.79,.095);
          piano(at+.12,bass,.143);
          roll(at+.17,[inner,top,inner+12],.084,.052);
        }
        high.forEach((p,j)=>piano(.85+.32*j,p,.134));
        roll(2.81,[69,74,76],.235,.089);
        piano(3.73,73,.113);
        roll(4.69,[66,69,74,78,81],.172,.072);
        piano(5.94,78,.115);piano(6.4,74,.103);
        break
      }
      case 'danger': {
        // An irregular double pulse accelerates under a close dissonance.
        const low=[35,33,30][v];
        push(0,t=>noise(dest,t,580,.88,1.38,.29,-.21,.084,74));
        pad(0,low,5.4,.082,-.22);pad(.11,low+12,4.26,.059,.24);
        pad(.38,low+19,4.27,.044,.32);pad(1.21,low+20,3.39,.04,-.29);
        pad(.01,low+31,1.59,.044,.17);
        piano(.05,low+12,.15);piano(.13,low+13,.122);
        [0,1.32,2.39,3.24,3.96].forEach((at,i)=>{
          const vol=.157-i*.009;
          thump(at,52+2*v,vol);thump(at+.193,63,vol*.52);
          if(i>0)pick(at-.06,low+12,.081,.54,-.13)
        });
        push(2.53,t=>noise(dest,t,266,1.7,2.27,.09,.39,1.26,1510));
        break
      }
      case 'hungry': {
        const bass=[35,40,42][v];
        // Uneven, hollow rubbing low in the mix. A three-note sigh
        // deliberately ends on the fifth rather than resolving.
        push(0,t=>{
          noise(dest,t,195,1.17,1.26,.23,0,.26,86);
          noise(dest,t+.43,117,1.78,1.28,.26,0,.17,221)
        });
        pad(.11,bass,4.71,.046,-.13);
        piano(.36,bass+12,.097);
        const notes=[[62,61,54],[67,66,59],[69,67,61]][v];
        notes.forEach((p,i)=>piano([1.14,1.89,2.91][i],p,.12-.014*i));
        pad(1.07,bass+19,3.15,.024,.24);
        break
      }
      case 'home': {
        // Faint opening notes, a breath of silence, and a slower answer.
        const lead=[[66,69,71,69,66,62],[62,66,69,66,64,62],[69,71,74,69,66,62]][v];
        for(const [at,bass,inner,top] of [[0,47,54,62],[3.34,43,55,59],[6.92,38,50,57]]){
          piano(at+.08,bass,.096);
          piano(at+.41,inner,.069);
          piano(at+1.19,top,.064);
          pad(at+.15,bass,5.24,.039,-.33);
          pad(at+.51,inner,4.62,.018,.28);
        }
        [1.83,2.77,3.53,5.41,7.47,8.94].forEach((at,i)=>{
          piano(at+rnd(0,.063),lead[i],i===2?.147:.117);
          if(i===2||i===4)pad(at-.24,lead[i]-12,2.66,.021,.28);
        });
        pad(2.33,73,4.08,.009,.51);
        pick(9.3,69,.032,2.4,-.31);piano(9.56,74,.054);
        piano(10.18,78,.028);
        break
      }
      case 'miss': {
        const [p,q]=[[59,54],[62,57],[57,50]][v];
        pick(.27,p,.093,.64,-.24);
        pick(.59,q,.089,.93,.22);
        piano(.63,q-12,.086);
        break
      }
      case 'lost': {
        const [a,b,c]=[[71,69,66],[74,71,69],[69,67,62]][v];
        piano(.23,a,.092);piano(.49,b,.082);
        pick(.91,c,.078,1.27,-.23);
        pad(.16,47,2.33,.041,.24);
        break
      }
    }
  }
  function endCue(fade=.087) {
    if (!phrase) return;
    glide(phrase.out.gain,0,fade);
    phrase=null;
    if (room) glide(room.gain,1,.68);
  }
  function queueCue(now) {
    const p=phrase;
    if (!p) return;
    if (now>=p.end) return endCue(.29);
    while (p.index<p.notes.length && p.start+p.notes[p.index].time<=now+.27){
      const note=p.notes[p.index++], at=p.start+note.time;
      // On a long stall, don't fire all the overdue notes together.
      if (at>=now-.07) note.fn(Math.max(now+.006,at));
    }
  }
  function cue(name) {
    if (!Object.hasOwn(cues,name)||!ac||ac.state!=='running'||!music||!level||
        state.scene!=='game'||state.paused||state.under) return false;
    const now=ac.currentTime, [duration,priority,cooldown]=cues[name];
    const last=previous.get(name);
    if (last && now-last.at<cooldown) return false;
    if (phrase && now<phrase.end && priority<=phrase.priority) return false;
    const variation=last?(last.v+1+Math.floor(Math.random()*2))%3:Math.floor(Math.random()*3);
    previous.set(name,{at:now,v:variation});
    endCue();
    const start=now+.018,out=bus(space,name==='danger'?1.12:1.36),notes=[];
    cueNotes(name,out,variation,notes);
    notes.sort((a,b)=>a.time-b.time);
    phrase={name,start,end:start+duration,priority,out,notes,index:0};
    if (room) glide(room.gain,0,.17);
    nextBar=Math.max(nextBar,phrase.end+1.7);
    queueCue(now);
    return true;
  }

  function bed(name, freq, q, pan, speed) {
    const src = ac.createBufferSource();
    src.buffer = white;
    src.loop = true;
    src.playbackRate.value = speed;
    const amp = bus(place(world, pan), 0);
    const f = filter('bandpass', freq, q, amp);
    src.connect(f);
    src.start(0, rnd(0, white.duration));
    beds[name] = { amp: amp.gain, freq: f.frequency };
  }
  function bird(t, dark, v) {
    const pan = rnd(-.81, .81);
    const whistle = (offset, len, base, contour, amp) => {
      const at = t + offset;
      const src = ac.createOscillator();
      const g = bus(place(world, pan), 0);
      const pitch = src.frequency;
      pitch.setValueAtTime(base * contour[0], at);
      for (let i = 1; i < contour.length; ++i) {
        pitch.linearRampToValueAtTime(base * contour[i], at + len * i / (contour.length - 1));
      }
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(amp * v, at + len * .22);
      g.gain.linearRampToValueAtTime(amp * v * .8, at + len * .65);
      g.gain.linearRampToValueAtTime(0, at + len);
      src.connect(g);
      src.start(at);
      src.stop(at + len + .01);
    };
    if (dark) {
      const f = rnd(605, 725);
      const call = [.76, .83, .97, 1, 1.02, 1.013, 1.021, 1.01, .96, .76];
      whistle(0, 1.6, f, call, .024);
      whistle(.06, 1.53, f * 2.01, call, .003);
      whistle(.36, 1.85, f * .991, call, .005);
    } else if (Math.random() < .48) {
      const f = rnd(1850, 2880);
      whistle(0, .18, f, [.88, 1.13, 1.19, 1.1], .009);
      whistle(.24, .24, f, [1.04, .99, .98, 1, .85], .012);
      const n = Math.floor(rnd(0, 4));
      for (let j = 0; j < n; ++j) whistle(.55 + j * .138, .116, f, [1.1, .82, .96], .008);
    } else {
      const f = rnd(2120, 2930);
      whistle(0, .42, f, [1,1.08,1.085,1.07,1.05,1.045,1.035], .012);
      whistle(.58, .32, f, [.9,.935,.93,.928,.922], .01);
      whistle(.925, .23, f, [.919,.928,.93,.91], .01);
    }
  }
  function splash(dest, t, v, pan) {
    noise(dest, t, 530, .65, .91, .27 * v, pan, .046, 145);
    noise(dest, t + .028, 3600, .85, .73, .087 * v, pan, .061, 740);
    for (let i = 0; i < 7; ++i) {
      const a = rnd(180, 920), dt = rnd(.04, .39);
      tone(dest, t + dt, a, a * 2.2, .196, v * rnd(.017,.04), pan + rnd(-.2,.2), 'sine', .008);
    }
  }
  // The blade in Models.boat stays to the paddler's right. The hull wash
  // continues briefly as the paddle leaves the water and the canoe coasts.
  function canoe(t) {
    const afloat = scene === 'game' && state.aboard && !state.paused && !state.under;
    if (!beds.hull) {
      if (!afloat) return;
      bed('hull', 260, .82, -.29, .64);
      bed('blade', 880, .75, .44, .85);
    }
    const speed = afloat ? unit(state.paddling ?? state.walking) : 0;
    const phase = Number.isFinite(state.strokePhase) ? state.strokePhase : t * 3.95;
    const pull = Math.max(0, Math.cos(phase)) * speed;
    glide(beds.hull.amp, afloat ? .019 + speed * .066 + .037 * pull : 0, speed ? .18 : .24);
    glide(beds.hull.freq, 206 + 121 * speed + 56 * Math.sin(t * 2.18), .17);
    glide(beds.blade.amp, pull * (.121 + .019 * Math.sin(t * 13.7)), .069);
    glide(beds.blade.freq, 462 + 690 * pull + 151 * Math.sin(t * 7.6), .074);
    if (speed < .04) { previousStroke = null; return; }

    // Follow the simulated phase instead of a wall-clock timer. Detect
    // crossings even when one slow frame skips the whole recovery arc.
    const edge = Math.acos(-Math.min(1, .25 / (.43 * speed)));
    const old = previousStroke;
    previousStroke = phase;
    const crossed = angle => old !== null && Math.floor((phase - angle) / TAU) > Math.floor((old - angle) / TAU);
    const pan = rnd(.31, .43), strength = rnd(.85, 1.07) * Math.sqrt(speed);
    if (crossed(-edge) && t - lastCatch > .38) {
      lastCatch = t;
      // A soft wooden resonance, the pressure at entry, then a short hiss.
      tone(world, t, 174, 149, .25, .024 * strength, pan, 'sine', .015);
      noise(world, t, rnd(458, 628), .8, .93, .29 * strength, pan, .06, 170);
      noise(world, t + .015, rnd(2680, 3420), .69, .59, .077 * strength, pan, .035, 720);
      for (let i = 0; i < 4; ++i) {
        const f = rnd(216, 585);
        tone(world, t + rnd(.041, .186), f, f * 1.58, .111, .022 * strength, pan, 'sine', .005);
      }
    }
    if (crossed(edge) && t - lastLift > .38) {
      lastLift = t;
      noise(world, t, rnd(1410, 1910), .67, .65, .078 * strength, pan, .035, 480);
      for (let i = 0; i < 3; ++i) {
        const f = rnd(610, 1310);
        tone(world, t + .07 * i + rnd(.042, .129), f, f * 1.72, .085,
          .015 * strength / (i + 1), pan + .14, 'sine', .004);
      }
    }
  }
  // Bake each sole strike into a short mono buffer on first use. Crackling
  // stems, grit and splashes share a single source node per foot contact.
  const soles = new Map();
  function print(material) {
    const b = ac.createBuffer(1, SR * .52, SR);
    const out = b.getChannelData(0), src = white.getChannelData(0);
    // A burst of band-limited noise with an independent attack and tail.
    // Normalise by filter bandwidth, so the low thump isn't lost in the hiss.
    function grain(at, rise, length, f, width, gain) {
      const w = TAU * f / SR, k = Math.sin(w) * width / (2 * f);
      const a = 2 * Math.cos(w) / (1+k), c = (k-1)/(1+k);
      const level = gain * Math.sqrt(3*k/(1+k));
      const n = Math.max(1,Math.round(rise*SR)), stop = Math.floor(length*SR);
      const fall = Math.pow(.001,1/(stop-n));
      let j = Math.floor(rnd(2,src.length-stop)), left = 0, right = 0, amp = 0;
      for (let i=0,p=Math.floor(at*SR);i<stop && p<out.length;i++,p++,j++) {
        const y = src[j]-src[j-2]+a*left+c*right;
        right = left; left = y;
        amp = i<n ? (i+1)/n : amp*fall;
        out[p] += level*amp*y;
      }
    }
    function mode(at, length, f, end, gain) {
      const n = Math.floor(length*SR), d = Math.pow(.001,1/n);
      let phase = 0;
      for(let i=0,p=Math.floor(at*SR);i<n && p<out.length;i++,p++){
        phase += TAU/SR * (f + (end-f)*i/n);
        out[p] += gain*Math.min(1,i/44)*Math.sin(phase);
        gain *= d;
      }
    }
    const toe = rnd(.046,.095), body = rnd(.92,1.1);
    const hard = material==='stone'||material==='wood', wet = material==='wade'||material==='mud';
    // Boot leather, heel and the softer roll toward the toes.
    grain(.001,hard?.009:.017,.26,137*body,139,wet?.019:.033);
    grain(.008,.019,.19,420*body,361,hard?.022:.014);
    mode(.006,.196,92*body,58,wet?.012:.027);
    grain(toe,.033,.25,223*body,195,wet?.013:.016);
    grain(.009,.114,.405,1160*body,1650,rnd(.002,.004));
    if(material==='snow'){
      grain(.012,.029,.26,2130,1980,.019);
      grain(toe,.042,.215,4160,2600,.015);
      for(let j=0;j<23;j++)grain(rnd(.009,.185),.002,rnd(.01,.061),rnd(720,3020),385,rnd(.006,.013));
    }else if(material==='ice'){
      mode(.005,.265,185*body,96,.039);
      grain(.002,.003,.09,2380,1320,.024);
      grain(toe,.024,.23,3740,2600,.011);
      for(let k=0;k<5;k++)grain(rnd(.003,.104),.001,.054,rnd(3010,4900),512,.011);
    }else if(material==='stone'){
      // Brief rubber slap, then chips skipping across exposed rock.
      grain(0,.003,.082,1430,1100,.027);
      grain(.002,.002,.062,3270,2490,.016);
      grain(toe,.004,.132,810,595,.025);
      for(let i=0;i<12;i++){
        const delay=rnd(.012,.16), f=rnd(957,4080);
        grain(delay,.0005,rnd(.018,.052),f,f*.26,rnd(.008,.024));
        if(i<4)mode(delay,.037,f*.71,f*.67,.009);
      }
    } else if(material==='grass'){
      grain(.001,.035,.34,2440,2620,.009);
      grain(toe,.062,.36,3620,2750,.009);
      for(let i=0;i<46;i++){
        const f=rnd(1290,6850);
        grain(rnd(.005,.256),.001,rnd(.017,.073),f,f*.66,rnd(.002,.009));
      }
      for(let i=0;i<3;i++)grain(rnd(.012,.092),.001,.047,rnd(710,1780),610,rnd(.01,.024));
    } else if(material==='wood'){
      const f=rnd(93,127);
      grain(0,.002,.1,1040,730,.026);
      mode(.002,.344,f,f*.97,.045);
      mode(.008,.24,f*2.67,f*2.62,.024);
      mode(.002,.13,f*5.7,f*5.6,.012);
      grain(toe,.008,.189,645,360,.018);
      if(Math.random()<.55)for(let i=0;i<7;i++)
        grain(.1+i*.011,.001,.064,620-33*i,102,.013);
    } else if(wet) {
      const lake=material==='wade';
      grain(.003,.028,.39,lake?492:316,380,lake?.033:.028);
      grain(.016,.032,.34,lake?1710:931,1240,lake?.018:.011);
      // Water fans out on impact. Mud releases with a delayed suction.
      const lift=lake?toe:toe+.057;
      grain(lift,.038,lake?.39:.26,lake?2760:561,1090,lake?.013:.015);
      if(!lake){
        grain(lift+.032,.009,.116,1290,1220,.011);
        // A wet seal breaks at toe-off, with a few staggered low pops.
        for(let k=0;k<4;k++){
          const f=rnd(172,316), dt=lift+.018+k*rnd(.017,.038);
          grain(dt,.002,.066,f,184,.018);
          mode(dt,.123,f,f*3.4,.026);
        }
      }
      for(let i=0;i<(lake?42:19);i++){
        const dt=rnd(0,lake?.352:.19), at=lake?dt:lift*.62+dt;
        const f=lake?rnd(260,1640):rnd(139,740);
        const amp=(1-1.82*dt)*rnd(.007,lake?.024:.022);
        mode(at,rnd(.045,lake?.147:.1),f,f*rnd(1.55,2.81),amp);
        grain(at,.002,.05,f*1.2,f*.73,amp*.59);
      }
    } else {
      grain(.026,.036,.251,678,712,.013);
      grain(toe,.046,.267,1018,1100,.008);
      for(let i=0;i<18;i++)grain(rnd(.014,.123),.002,rnd(.025,.085),rnd(700,3740),970,rnd(.005,.014));
    }
    return b;
  }
  function foot(step) {
    let bank=soles.get(step.material);
    if(!bank){bank={clips:[],prev:0};soles.set(step.material,bank)}
    const clips=bank.clips;
    const i=clips.length<6?clips.length:(bank.prev+1+Math.floor(rnd(0,5)))%6;
    bank.prev=i;
    const src=ac.createBufferSource();
    src.buffer=clips[i]??=print(step.material);
    src.playbackRate.value=step.rate*rnd(.938,1.069);
    const pan=step.side*.16+rnd(-.033,.033);
    src.connect(bus(place(world,pan),step.strength*rnd(.84,1.07)));
    const t=ac.currentTime+.006;
    src.start(t);
    if(step.landing){
      // The second heel follows the first on a heavy landing.
      noise(world,t+.036,170,.69,.37,.39*step.strength,-.16,.013,104);
      noise(world,t+.044,860,.78,.198,.12*step.strength,-.12,.009,380);
    }
  }
  function terrain(t, wind, rain, water, fire, night, walk) {
    const gust = .65 + .19 * Math.sin(t * .47) + .11 * Math.sin(t * 1.079) + .05 * Math.sin(t * 2.351);
    const tent = state.inTent && scene==='game';
    const blowing = wind * gust * (tent?.28:1);
    glide(beds.air.amp, (tent?.018:.04) + blowing * .26, .34);
    glide(beds.air.freq, 106 + 250 * blowing, .63);
    glide(beds.pine.amp, .005 + blowing * .057, .49);
    glide(beds.pine.freq, 800 + 1350 * blowing, .7);
    glide(beds.rain.amp, rain * (tent?.026:.086), .39);
    glide(beds.rainLow.amp, rain * (tent?.063:.109), .39);
    glide(beds.water.amp, water * (.033 + .012 * Math.sin(t * 1.6)), .39);
    glide(beds.fire.amp, fire * .12, .34);
    glide(beds.deep.amp, state.under ? .34 : 0, .12);
    if (t >= nextBird && (scene!=='game'||night<.45) && rain < .63 && !state.under && phrase?.name!=='danger') {
      const dark = night > .45;
      bird(t, dark, rnd(.58, 1) * (1 - rain));
      nextBird = t + (dark ? rnd(22, 49) : rnd(6, 16));
    }
    if (t >= nextLap && water > .025 && !state.under) {
      const pan = rnd(-.69, .68);
      const v = water * rnd(.6, 1);
      noise(world, t, rnd(365,635), .76, 3.39, .107 * v, pan, rnd(.29,.78), 165);
      noise(world, t + .13, rnd(1680,2400), .6, 2.5, .027 * v, pan, .41, 800);
      for (let j = 0; j < 4; ++j) {
        const f = rnd(210,680);
        tone(world, t + rnd(.29,.94), f, f * 2, .17, .013 * v, pan);
      }
      nextLap = t + rnd(1.45, 3.6);
    }
    if (t >= nextDrop && rain > .03) {
      const pan = rnd(-.93, .94);
      if(tent){
        // Stretched canvas softens the treble, with a short resonant tail.
        noise(world,t,rnd(760,1440),1.04,.104,rain*rnd(.06,.118),pan);
        tone(world,t,228,179,.133,rain*rnd(.01,.023),pan);
      }else{
        noise(world, t, rnd(1200, 6200), 2.3, .135, rain * rnd(.04, .1), pan);
        tone(world, t, 625, 325, .082, .013 * rain, pan);
      }
      nextDrop = t + rnd(.04, .26) / Math.sqrt(rain);
    }
    if (t >= nextPop && fire > .03) {
      const pan = rnd(-.4, .4);
      noise(world, t, rnd(2800, 5400), .8, .092, .095 * fire, pan, .002);
      noise(world, t + .012, rnd(440, 1200), 1.8, .17, .17 * fire, pan);
      nextPop = t + rnd(.12, .75) / Math.sqrt(fire);
    }
    if (state.under && t >= nextBubble) {
      const f = rnd(150, 480);
      tone(world, t, f, f * 2, .18, .057, rnd(-.42, .42), 'sine', .009);
      nextBubble = t + rnd(.16, .68);
    }
    canoe(t);
    if (!state.aboard && (state.swim || state.under) && walk > .04 && t >= nextStroke && !state.paused) {
      splash(world, t, Math.sqrt(walk)*rnd(.28,.44), strokeSide*.18);
      strokeSide *= -1;
      nextStroke = t + .78 - walk * .22;
    }
  }

  // 《余温》. Descending cello, a bowed suspension and occasional, brittle
  // harmonics. The heartbeat lives on the dry action bus, independent of music.
  let pressure;
  const undertow=[[35,54,59],[35,55,62],[33,52,57],[31,50,59],
    [35,54,62],[38,57,64],[36,55,60],[35,53,59]];
  function pressureScore(t,s) {
    const u=s.scene==='game'&&!s.paused&&!arena?s.strain:null;
    const depth=unit(u?.intensity);
    if(depth<(pressure ? .065 : .16)){
      if(pressure){
        glide(pressure.music.gain,0,u?.65:.096);
        glide(pressure.close.gain,0,u?.29:.047);
        if(scene==='game'&&!phrase&&!arena)glide(room.gain,1,.85);
        pressure=null;
      }
      return false
    }
    const a=pressure??={music:bus(space,0),close:bus(actions,0),
       beat:t,line:t,bar:0,rattle:t+.9,stomach:t+1.8,impact:0};
    const beat=.986-depth*.46;
    glide(room.gain,0,.68);
    glide(a.music.gain,phrase?.22*depth:Math.sqrt(depth),.39);
    glide(a.close.gain,depth,.26);
    if(music&&level&&t>=a.line){
      const [bass,mid,high]=undertow[a.bar%8],span=beat*6;
      a.line=t+span;a.bar++;
      string(t,bass,span*1.58,.069,-.18,a.music);
      string(t+.17,mid,span*1.25,.032,.23,a.music);
      if(a.bar%3!==0)string(t+.32,high+(u.cold>.46?12:0),span*.93,.017,-.42,a.music);
      if(a.bar%2===1)pluck(a.music,t+.09,high+12,.049,.38,span*.73)
    }
    if(level&&t>=a.beat){
      a.beat=t+beat;
      if(depth>.37){
        const hit=.105*unit((depth-.37)*2.4);
        tone(a.close,t,106,49,.27,hit,0,'sine',.02);
        tone(a.close,t+.134,121,54,.176,hit*.68,0,'sine',.013);
        noise(a.close,t,223,1.17,.216,hit*.69,0,.018,106)
      }
    }
    if(level&&!s.under&&u.cold>.34&&t>=a.rattle){
      a.rattle=t+rnd(6.8,12.2);
      for(let j=0;j<4;j++){
        const at=t+.087*j,amp=u.cold*rnd(.6,1);
        noise(a.close,at,1760,1.3,.069,.056*amp,.065);
        tone(a.close,at,504,348,.058,.012*amp)
      }
    }
    if(level&&u.hungry>.33&&t>=a.stomach){
      a.stomach=t+rnd(19,31);
      noise(a.close,t,147,3,1.56,.47*u.hungry,0,.22,58);
      noise(a.close,t+.26,82,5,.58,.41*u.hungry,0,.14,219)
    }
    if(level&&u.fall>.58&&a.impact!==u.slips){
      a.impact=u.slips;
      tone(a.close,t,128,44,.41,.23);
      noise(a.close,t,271,1.3,.54,.73,.14,.012,124);
      noise(a.close,t+.064,1720,1.1,.56,.24,-.14,.053,484)
    }
    return true
  }

  function tick() {
    if (!ac || ac.state !== 'running') return;
    const time = ac.currentTime;
    if (time - lastTick < .048) return;
    lastTick = time;
    const s = state, t = time + .018;
    const target = s.scene || 'menu';
    if (target !== scene) {
      if (target !== 'game') { endCue(); previous.clear(); speechEnd=0; }
      // Fade previously scheduled notes as a group without cutting off their reverb.
      if (room) glide(room.gain, 0, .33);
      room = bus(space);
      if (phrase||arena) room.gain.value=0;
      scene = target;
      bar = scene === 'game' && unit(s.night) > .52 ? 8 : 0;
      nextBar = t + (scene === 'game' ? 10 : scene === 'result' ? .62 : .08);
      if (scene !== 'result') result = '';
      nextBird = t + rnd(2.8, 6);
    }
    const menu = scene === 'menu';
    glide(listener.frequency, s.under ? 630 : Math.min(16800, ac.sampleRate * .44), .075);
    // Leave the steps, splashes and close sounds intact while the wind recedes.
    const spotlight=phrase&&music>0?Math.min(.43,music*.69):0;
    glide(world.gain, s.paused ? .16 : arena ? .33 : menu ? .67 : scene === 'result' ? .4 : 1-spotlight, .27);
    const speaking=time<speechEnd;
    glide(score.gain, music * (s.paused ? .42 : s.under ? .58 : speaking ? .69 : 1), speaking ? .052 : .27);
    queueCue(time);
    queueArena(time);
    if (pressureScore(t,s)||s.paused) nextBar = Math.max(nextBar, t + .36);
    else if (!phrase&&!arena&&nextBar < time + .21) playBar(Math.max(nextBar, t));
    terrain(t, menu ? .37 : unit(s.wind), menu ? 0 : unit(s.rain), menu ? .73 : unit(s.water),
      menu ? 0 : unit(s.fire), menu ? .19 : unit(s.night), scene === 'game' ? unit(s.walking) : 0);
  }

  function effect(name) {
    if (!ac || ac.state === 'closed') return;
    const t = ac.currentTime + .012;
    const last = lastSound.get(name) ?? -1;
    if (t - last < (name === 'hover' ? .115 : name === 'click' ? .055 : .15)) return;
    lastSound.set(name, t);
    const tap = (dt, f, g) => {
      tone(ui, t + dt, f, f * .995, .46, g);
      tone(ui, t + dt, f * 2.02, f * 2, .18, g * .26);
    };
    const wood = (dt, f, g) => {
      tone(actions, t + dt, f, f * .75, .44, g * .17, 0, 'triangle');
      tone(actions, t + dt, f * 2.76, f * 2.69, .23, g * .081);
      noise(actions, t + dt, 1750, .8, .31, .34 * g);
      noise(actions, t + dt, 460, 1.4, .51, .42 * g);
    };
    switch (name) {
      case 'icecrack':case 'icepick':{
        const loud=name==='icecrack';
        tone(actions,t,loud?98:218,loud?32:135,loud?.96:.18,.14);
        for(let j=0;j<(loud?10:5);j++){
          const a=t+j*j*.004;
          noise(actions,a,1220+243*j,1.8,.07,.22/(1+j*.32));
          tone(actions,a,2130-j*181,240+j*34,.12,.031);
        }
        break
      }
      case 'equip':
        noise(actions,t,860,.74,.21,.12,-.15,.033,2640);
        wood(.068,246,.29);
        break;
      case 'cut':
        for(let j=0;j<2;j++){
          const at=t+j*.24;
          noise(actions,at,rnd(860,1250),1.13,.24,.32,j?.12:-.14,.036,j?530:2650);
          noise(actions,at+.018,rnd(2600,4100),.75,.19,.19,.11,.014,j?1340:3950);
          for(let i=0;i<6;i++)noise(actions,at+i*.024,1800+i*195,1.67,.046,.087);
        }
        break;
      case 'fall':
        for(let i=0;i<6;i++)wood(i*.046,rnd(87,178),.82-i*.085);
        noise(actions,t+.14,2200,.77,1.3,.24,.18,.38,240);
        noise(actions,t+.94,162,.68,1.05,.61,.22,.11,70);
        wood(1.22,69,1.2);
        break;
      case 'sizzle':
        noise(actions,t,3650,.61,.93,.151,.12,.157,2050);
        for(let j=0;j<14;j++)noise(actions,t+rnd(.01,.67),rnd(1940,5880),1.6,rnd(.018,.072),rnd(.029,.095),rnd(-.25,.25));
        break;
      case 'flex':
        noise(actions,t,420,.82,.33,.15,-.15,.046,1750);
        tone(actions,t,142,255,.36,.05,-.3,'triangle',.13);
        break;
      case 'snap':
        noise(actions,t,930,.86,.18,.32,.1,.009,3350);
        tone(actions,t,318,93,.35,.123,0,'triangle');
        noise(actions,t+.07,2530,1.65,.26,.108,0,.008,730);
        break;
      case 'hover':
        tone(ui, t, 755, 684, .096, .022);
        break;
      case 'click':
        tone(ui, t, 425, 190, .16, .084);
        noise(ui, t, 2200, 1, .11, .117);
        break;
      case 'confirm':
        tap(0, 440, .057); tap(.084, 659, .052); tap(.166, 880, .033);
        break;
      case 'pick':
        noise(actions, t, 2400, .69, .31, .11, -.12, .033, 790);
        tone(actions, t + .056, 366, 578, .206, .047);
        break;
      case 'chop':
        noise(actions, t, 410, .63, .29, .18, -.12, .113, 1600);
        wood(.128, rnd(127, 156), 1);
        noise(actions, t + .155, 3100, .73, .32, .124, .24);
        break;
      case 'timberSet':
        wood(0,rnd(106,166),.53);
        noise(actions,t+.037,520,.8,.24,.092,.13,.03,190);
        break;
      case 'bough': case 'tarpFold': {
        const cloth=name==='tarpFold';
        for(let j=0;j<4;j++)noise(actions,t+j*.077,rnd(1210,2750),.76,.26,.048,-.27+j*.15,.052,cloth?460:930);
        if(cloth)noise(actions,t+.087,325,1.3,.36,.135,.06,.042,161);
        break;
      }
      case 'stone':
        for(let j=0;j<3;j++){
          const now=t+j*.072,k=.87-j*.21;
          noise(actions,now,735,1.35,.108,.21*k,.16,.003,1830);
          tone(actions,now,rnd(752,1117),492,.064,.041*k,-.2,'triangle')
        }
        break;
      case 'clay':
        noise(actions,t,431,1.31,.25,.21,-.12,.03,115);
        noise(actions,t+.064,1800,.84,.18,.08,.07,.066,620);
        break;
      case 'shelter': case 'build':
        wood(0, 155, .72); wood(.186, 189, .62); wood(.455, 121, .83);
        break;
      case 'dig':
        noise(actions, t, 285, .64, .62, .62, -.1, .03, 124);
        noise(actions, t + .023, 1550, .62, .53, .193, .1, .07, 345);
        noise(actions, t + .31, 720, .8, .56, .19, .19, .058, 2190);
        break;
      case 'splash':
        splash(actions, t, 1, 0);
        break;
      case 'collapse':
        wood(0, 109, .91); wood(.31, 87, .79); wood(.54, 128, .65);
        noise(actions, t, 165, .75, 2.4, .82, 0, .28, 69);
        noise(actions, t + .28, 1300, .64, 1.85, .28, .13, .19, 228);
        break;
      case 'cast':
        noise(actions, t, 430, .72, .27, .083, .34, .07, 1250);
        noise(actions, t + .21, 360, .69, .45, .23, .24, .1, 2850);
        noise(actions, t + .34, 2700, 4, .66, .085, .16, .09, 650);
        splash(actions, t + .97, .36, .02);
        break;
      case 'reel':
      case 'miss': {
        // Short, uneven clutch ticks on a lighter whir. Two turns per second.
        const hit = name === 'reel', turns = hit ? 4 : 1;
        noise(actions, t, 510, .89, .33, .15, .27, .057, 2200);
        for(let i = 0; i < turns; i++) {
          const start = t + .09 + .5*i;
          noise(actions,start,1850,3,.52,.063,-.1,.12,810);
          for(let j = 0; j < 6; j++) {
            const tick = start + j/12 + rnd(0,.005);
            noise(actions,tick,rnd(3000,4100),1.2,.034,j===0?.072:.037,-.11);
            tone(actions,tick,930,480,.031,.007,-.11,'triangle');
          }
        }
        if(hit){
          splash(actions,t + .72,.56,-.15);
          splash(actions,t + 1.47,.77,.17);
          splash(actions,t + 1.85,.52,-.09);
        }else splash(actions,t+.12,.24,.07);
        break;
      }
      case 'land':
        // Two wet tail slaps and a few stray drops. The musical response
        // lives on the score bus so muting music keeps the physical sound.
        splash(actions,t,.52,-.18);
        for(const dt of [0,rnd(.24,.32)]){
          const g=dt?.7:1,pan=dt?.14:-.13;
          noise(actions,t+dt,740,.77,.26,.31*g,pan,.008,173);
          noise(actions,t+dt+.01,3500,1,.15,.107*g,pan,.015,580);
          tone(actions,t+dt,157,78,.24,.053*g,pan,'triangle',.006)
        }
        for(const dt of [.49,.73,1.07,1.48]){
          const f=rnd(520,920);
          tone(actions,t+dt,f,f*1.79,.089,rnd(.015,.024),rnd(-.23,.22))
        }
        break;
      case 'bite':
        tone(actions, t, 610, 1020, .21, .062);
        tone(actions, t + .14, 630, 1120, .29, .053);
        splash(actions, t, .47, -.17);
        break;
      case 'catch':
        splash(actions, t, .88, .16); splash(actions, t + .29, .56, -.23);
        tap(.24, hz(69), .06); tap(.36, hz(74), .065);
        break;
      case 'fire':
        noise(actions, t, 2800, 1.6, .29, .23, 0, .017, 5450);
        noise(actions, t + .16, 320, .66, 1.97, .52, 0, .21, 123);
        noise(actions, t + .26, 1540, .77, 1.28, .136, -.15, .08, 370);
        break;
      case 'eat':
        if(window.Exertion)break;
        for (const dt of [0, .115, .32]) {
          noise(actions, t + dt, rnd(1650, 2930), 1.3, .21, .135);
          tone(actions, t + dt, 218, 91, .23, .079, 0, 'triangle', .016);
        }
        break;
      case 'shutter':
        for (const dt of [0, .087]) {
          noise(ui, t + dt, 2750, .64, .148, .188);
          tone(ui, t + dt, dt ? 232 : 357, 147, .13, .094);
        }
        break;
      case 'sleep':
        endCue(.23);
        noise(actions, t, 1360, .72, 1.67, .09, .14, .26, 188);
        for (const [i, f] of [440, 330, 294].entries()) {
          tone(actions, t + i * .24, f, f * .996, 2.3, .044, 0, 'sine', .16);
        }
        break;
      case 'win':
      case 'fail':
        result = name;
        if (scene === 'result') { bar = 0; nextBar = t + .45; }
        if (name === 'win') { tap(0, hz(74), .056); tap(.15, hz(81), .048); }
        else tone(ui, t, 147, 123.5, 1.8, .086, 0, 'sine', .082);
        break;
    }
  }

  function start() {
    if (!ac) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try { ac = new Audio(); } catch { return; }
      master = bus(ac.destination, 0);
      const clip = ac.createWaveShaper();
      clip.curve = Float32Array.from({length: 2049}, (_, i) => .86 * Math.tanh((i / 1024 - 1) / .86));
      clip.connect(master);
      const limit = ac.createDynamicsCompressor();
      limit.threshold.value = -12;
      limit.knee.value = 7;
      limit.ratio.value = 10;
      limit.attack.value = .003;
      limit.release.value = .21;
      limit.connect(clip);
      const mix = filter('highpass', 29, -.5, limit);
      ui = bus(mix);
      listener = filter('lowpass', Math.min(16800, ac.sampleRate * .44), -2.5, mix);
      world = bus(listener);
      actions = bus(listener);
      vocals = bus(listener,voiceLevel);
      score = bus(listener, music);
      space = makeRoom(score);
      bow = ac.createPeriodicWave(new Float32Array(9), Float32Array.of(0, 1, .38, .24, .15, .08, .056, .021, .015));
      white = ac.createBuffer(1, SR * 8, SR);
      const a = white.getChannelData(0);
      for (let i = 0; i < a.length; ++i) a[i] = rnd(-1, 1);
      bed('air', 194, .87, -.28, .72);
      bed('pine', 970, .78, .55, .93);
      bed('rain', 3950, .69, -.57, 1.17);
      bed('rainLow', 1460, .72, .42, 1.01);
      bed('water', 804, .65, .27, .68);
      bed('fire', 377, .77, -.1, .81);
      bed('deep', 130, 1.07, 0, .52);
      glide(master.gain, level, .087);
      window.setInterval(tick, 71);
    }
    if (ac.state !== 'running') ac.resume().then(tick).catch(() => {});
    else tick();
  }
  let audition=null;
  function stopWild(){
    if(!audition)return;
    audition.stop();audition=null
  }
  function wild(kind,cue,pan,v,preview=false){
    if(!ac||ac.state!=='running'||!level||!window.Wildsound)return;
    if(preview){
      stopWild();audition=Wildsound.play(ac,ui,kind,cue,0,1);
      if(kind==='deer')Wildsound.play(ac,ui,kind,'step',-.15,.75,ac.currentTime+.43)
    }else if(!state.paused&&state.scene==='game'&&v>.015)Wildsound.play(ac,world,kind,cue,pan,v)
  }
  window.Sounds = {
    film(){return ac?.state==='running' ? {ac,actions,score} : null},
    wild,stopWild,
    start, effect, cue,
    competition, competitor,
    bowDraw, bowCancel, bowRelease, bowImpact, bowPickup,
    dress(cue){if(ac?.state==='running')Dressing.sound(cue,ac.currentTime+.01,actions,noise,tone)},
    voice(key,variant){
      const line=window.FrostLines?.[key]||window.EntranceLines?.[key];
      if(ac && voiceLevel>.05 && line) speechEnd=ac.currentTime+(line[2]||1.67);
      window.Voice?.play(ac,vocals,key,variant).catch(e=>console.warn('角色声音暂不可用',e))
    },
    setVoice(n){voiceLevel=unit(n);if(vocals)glide(vocals.gain,voiceLevel,.032)},
    update(opts) {
      if (opts) state = opts;
      if(arena&&opts&&(opts.paused||opts.scene==='result'||opts.scene==='game'&&arena.phase!=='start'))stopCompetition(true);
      if(opts && (opts.paused||opts.under&&!submerged||opts.scene!=='game')){
        quietBow();
        endCue(.053);speechEnd=0;window.Voice?.stop();
      }
      submerged=!!opts?.under;
      // Process one-frame contacts immediately, before the ambience timer
      // can skip a frame or repeat the last event while paused.
      if(opts?.footstep && opts.scene==='game' && !opts.paused && !opts.aboard &&
          !opts.swim && !opts.under && ac?.state==='running')foot(opts.footstep);
      tick();
    },
    setVolume(n) { level = unit(n); if (!level) quietBow(); if (master) glide(master.gain, level, .032); },
    setMusic(n) { music = unit(n); if (score) glide(score.gain, music, .049); }
  };
})();



;// 寒霜湖的赛时规则。世界负责交互距离、资源点和动作耗时，规则只在动作完成时扣料。
(() => {
  'use strict';
  const HOUR = 37;
  const ISSUED_ARROWS = 8;
  const clamp = (n, max = 100) => Math.max(0, Math.min(max, n));
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const perishable = ['fish', 'cooked', 'berry', 'meat', 'roast', 'venison', 'steak'];
  const names = { bough:'枝叶', stone:'石料', clay:'湿泥', arrows: '箭矢', wood: '杆材', twig: '柴', berry: '浆果', fish: '生鱼', cooked: '烤鱼', meat:'兔肉', roast:'烤兔肉', venison:'生鹿肉', steak:'烤鹿肉', hide:'鹿皮', water: '饮用水', ration: '应急口粮' };
  const effort = {
    bough:2, stone:3, clay:3, fortify:14, lodge:20,
    wood: 5, twig: 1, berry: 1, fish: 7, water: 1, fire: 3, fuel: 0, cook: 1,
    shelter: 11, store: 7, wall: 6, bed: 4, dig: 5, brace: 4, roof: 5, fill: 3,
    eat: 0, drink: 0, sleep: 0, rest: 0, retire: 0, grill: 1, sear: 1, skin: 3, butcher: 4, liner: 2, hunt: 5, refill: 1
  };
  const built = {
    fire: '火升起来了，靠近火堆能回暖', fuel: '添了一捆柴', shelter: '三脚棚搭好了，能遮雨，夜里还得防风',
    fortify:'枝木棚加固完成，后墙挡风，厚顶挡雨', lodge:'泥石木屋建好了，泥封墙缝，石基隔潮',
    store: '储物架搭好了，留在附近能多存一晚食物', wall: '挡雨墙搭好了', bed: '铺好了，今晚能睡得暖和些',
    dig: '挖开了一层土', brace: '支撑已立好', roof: '顶板已铺好', fill: '填回了一层土'
  };
  // 每场的天气和每位对手使用不同序列，玩家的操作次数与存取档都不改变结果。
  function roll(seed, day, stream = 0) {
    let n = seed ^ Math.imul(day, 0x9e3779b1) ^ Math.imul(stream, 0x85ebca6b);
    n = Math.imul(n ^ n >>> 16, 0x7feb352d);
    n = Math.imul(n ^ n >>> 15, 0x846ca68b);
    return ((n ^ n >>> 16) >>> 0) / 4294967296;
  }
  function forecast(seed, day, hour) {
    const phase = hour < 7 || hour >= 23 ? 3 : hour < 13 ? 0 : hour < 19 ? 1 : 2;
    if (hour < 7) day--;
    const wet = day === 1 ? [0, .42, .08, 0][phase] : roll(seed, day, phase) * 1.7 - .74;
    const rain = wet > .12 ? clamp(wet, 1) : 0;
    const wind = clamp(.1 + .49 * rain + .39 * roll(seed, day, phase + 4), 1);
    const base = day === 1 ? 11 : 12 - Math.min(day * .85, 23) + roll(seed, day, 8) * 6 - 3;
    const temp = Math.round(base + [0, 3, -3, -6][phase] - rain * 4) || 0;
    const name = rain > .12 ? (temp <= 0 ? (rain > .6 ? '大雪' : '小雪') : (rain > .6 ? '大雨' : '细雨'))
      : day === 1 && phase === 0 ? '多云' : wind > .34 ? '多云' : '晴朗';
    return { name, wind, rain, temp };
  }

  // Integrate past weather once per seeded hour. Sliding 6-week window keeps
  // long trials bounded. Both reservoirs saturate in sustained midwinter.
  const climates=new Map();
  function climate(seed,day,hour){
    const age=Math.max(0,(day-1)*24+hour-7),n=Math.floor(age),q=age-n;
    let h=climates.get(seed);
    if(!h||n<h.first||n>h.first+1200){
      if(climates.size>=6)climates.delete(climates.keys().next().value);
      h={first:Math.max(0,n-1008),rows:[[0,0,0]]};climates.set(seed,h);
    }
    const r=h.rows;
    while(r.length<=n-h.first+1){
      const i=h.first+r.length-1,hr=(7+i)%24,w=forecast(seed,1+Math.floor((i+7)/24),hr);
      const [s,c]=r.at(-1),t=w.temp,fall=t<=0?w.rain:0;
      r.push([clamp(s+fall*.062-Math.max(0,t)*.014-(t>0?.03*w.rain:.0005),1),
        clamp(c+Math.max(0,-t-.25)*(.87-.22*s)-Math.max(0,t+.12)*1.5,820),fall]);
    }
    const a=r[n-h.first],b=r[n-h.first+1],mix=k=>a[k]+(b[k]-a[k])*q;
    const x=clamp(age/496,1),ice=clamp(Math.sqrt(mix(1)/800),1),snow=mix(0);
    return {day,hour,autumn:x*x*(3-2*x),ice,snow,flakes:a[2]+(b[2]-a[2])*Math.min(1,q*5),
      stage:ice>=.87?'封湖':ice>.34?'结冰':snow>.06?'积雪':x>.38?'霜降':''};
  }
  function entryDay(seed,choice){
    let candidate=0,best=-Infinity;
    for(let d=choice===1?10:24;d<=52;d++){
      const w=forecast(seed,d,7),s=climate(seed,d,7);
      if(choice===2){if(s.snow>.54&&s.ice>.92&&!w.rain)return d;continue}
      if(w.temp>0||!w.rain)continue;
      const score=w.rain*.68-1.7*Math.abs(s.ice-.32)-.45*Math.abs(s.snow-.22);
      if(score>best){best=score;candidate=d}
      if(score>.43||s.ice>.81&&candidate)break;
    }
    return candidate||(choice===1?17:30);
  }

  class Trial {
    static forecast=forecast;
    static climate=climate;
    get season(){
      const s=climate(this.seed,this.day+(this.calendarOffset||0),this.hour);
      if(this.calendarOffset&&this.day===1&&this.hour<7.2)s.flakes=this.weather.temp<=0?this.weather.rain:0;
      return s
    }
    static issuedArrows = ISSUED_ARROWS;
    static specialties = [0,1,4,2,3,1,2,0,3,4,1,0];
    static roster = ['顾岚', '林澈', '贺远', '苏夏', '岑野', '钟禾', '许宁', '余珂', '周桐', '罗棠', '姜泉', '程松'];
    static jobs = [
      ['carpenter', '木工', '搭棚、铺床和加固时少消耗四成体力'],
      ['angler', '渔民', '善用整条鱼，一餐烤鱼额外恢复 10 饱腹'],
      ['biologist', '生物学家', '识得熟果，每次采集多收一份浆果'],
      ['athlete', '运动员', '短休时额外恢复 12 体力'],
      ['guide', '荒野向导', '懂得借地形避风，露天时风雨带来的寒意减少三成']
    ].map(([id, name, desc]) => ({id, name, desc}));

    static gear = [
      ['tarp', '防雨布', '直接搭防水顶，省 3 份枝叶，雨天更干燥'],
      ['rope', '绳索', '绑扎三脚架，省 1 捆散柴'],
      ['sleepbag', '睡袋', '睡眠时大幅减少热量流失'],
      ['mat', '隔潮垫', '隔开湿冷地面，睡眠时回暖更快'],
      ['flint', '打火棒', '点火少用 1 捆柴'],
      ['pot', '带盖锅', '每次能备 2 份饮用水'],
      ['bottle', '水壶', '饮用水携带上限从 2 份增至 4 份'],
      ['tackle', '鱼竿与钓具', '面向水面按 F 抛竿，再按 F 收线。带上这套钓具，咬钩等待更短，收鱼体力消耗减半。'],
      ['saw', '折叠锯', '加快伐木，采集落木时体力消耗减半。登岸后按 2 切换木锯。'],
      ['ration', '应急口粮', '自带一份能恢复 52 饱腹的口粮'],
      ['blanket', '毛毯', '留在棚里就能额外保暖'],
      ['basket', '采集篮', '每次多捡一捆柴'],
      ['shovel', '折叠铲', '挖土和回填时体力消耗减半，凿冰从 3.6 秒缩短到 2.4 秒'],
      ['gloves', '手套', '捡柴、采果和收集杆材少耗三成体力'],
      ['kit', '急救包', '健康首次降至 25 以下，自动恢复 20 点'],
      ['tea', '热茶', '在火边喝水时额外恢复 15 温暖和 4 心情']
    ].map(([id, name, desc], i) => ({id, name, desc, recommended: i < 10}));

    constructor(config = {}, save = null) {
      if (save) {
        Object.assign(this, clone(save));
        this.catchBreath ??= 0;
        // An older save only gives reliable meal history from this moment on.
        this.trip ??= {since:this.hoursOut, falls:0};
        this.creel ??= Array(this.bag.fish).fill('perch');
        this.bag.arrows ??= ISSUED_ARROWS;
        this.bag.hide ??= 0;
        for(const k of ['bough','stone','clay'])this.bag[k]??=0;
        for (const k of ['meat','roast','venison','steak']) {
          this.bag[k] ??= 0;
          this.overnight[k] ??= 0;
        }
        return;
      }
      this.name = config.name || '选手';
      this.job = Trial.jobs.find(j => j.id === config.job)?.id || 'carpenter';
      this.gear = Trial.gear.filter(g => config.gear ? config.gear.includes(g.id) : g.recommended).slice(0, 10).map(g => g.id);
      this.stats = config.stats?.length === 3 && config.stats.every(n => Number.isInteger(n) && n >= 0 && n <= 3)
        && config.stats.reduce((a, b) => a + b) === 6 ? [...config.stats] : [2, 2, 2];
      this.mode = config.mode === 'race' ? 'race' : 'solo';
      this.players = this.mode === 'solo' ? 1 : [4, 8, 12].includes(config.players) ? config.players : 4;
      this.seed = config.seed ?? Date.now();
      this.day = 1;
      this.hour = 7;
      this.calendarOffset=this.mode==='solo'&&!config.live&&[1,2].includes(config.climate)?entryDay(this.seed,config.climate)-1:0;
      this.weather = forecast(this.seed, 1+this.calendarOffset, 7);
      this.hp = this.energy = this.oxygen = 100;
      this.catchBreath = 0;
      this.food = 78;
      this.drink = 76;
      this.warm = this.mind = 88;
      this.reserve = 24 + this.stats[0] * 17;
      this.wet = 0;
      this.trip = {since:0, falls:0};
      this.usedKit = false;
      this.bag = { bough:0, stone:0, clay:0, arrows: ISSUED_ARROWS, wood: 0, twig: 0, berry: 0, fish: 0, cooked: 0, meat: 0, roast: 0, venison: 0, steak: 0, hide: 0, water: 0, ration: +this.has('ration') };
      this.creel = [];
      this.overnight = { fish: 0, cooked: 0, berry: 0, meat: 0, roast: 0, venison: 0, steak: 0 };
      this.end = null;
      this.log = [];
      this.note(this.calendarOffset?'抵达寒霜湖 · '+this.weather.name+' '+this.weather.temp+'℃，留意薄冰':'抵达寒霜湖，午后有雨');
      if(config.live){
        const {players,me}=config.live;
        this.live=true;
        this.players=players.length;
        this.rivals=players.flatMap((p,i)=>i===me?[]:[{slot:i,name:p.name,jobId:p.job,alive:!p.rank}]);
        return;
      }
      const roster = Trial.roster.map((name,id)=>({name,id}));
      // Drawing without replacement keeps a competitor's identity stable
      // while varying the field and the order of appearances each match.
      for(let i=roster.length-1;i>0;i--){
        const j=Math.floor(roll(this.seed,0,160+i)*(i+1));
        [roster[i],roster[j]]=[roster[j],roster[i]]
      }
      this.rivals = roster.filter(o => o.name !== this.name.trim()).slice(0, this.players - 1).map(({name,id}, i) => {
        const job = Trial.jobs[Trial.specialties[id]];
        return { name, profile:id, job: job.name, jobId: job.id, alive: true, day: 1, hp: 100, food: 2,
          fuel: 1, camp: 0, morale: 95, skill: .5 + roll(this.seed, 0, 30 + i) * .5 };
      });
    }

    get hoursOut() { return Math.max(0,(this.day-1)*24+this.hour-7); }
    recordFall(surface) {
      const trip=this.trip;
      trip.falls++;
      trip.lastFall=this.hoursOut;
      if(surface==='stone'){
        trip.scrape=this.hoursOut;
        this.note('腿一软，膝盖在石头上擦破了皮。');
      }
    }
    save() { return clone(this); }
    has(id) { return this.gear.includes(id); }
    note(msg, effect = 'info') {
      this.log.push({day: this.day, hour: this.hour, msg});
      if (this.log.length > 240) this.log.shift();
      return {msg, effect};
    }

    cost(id, c = {}) {
      switch (id) {
        case 'hunt': return { arrows: 1 };
        case 'refill': return { wood: 1 };
        case 'fire': return { twig: this.has('flint') ? 2 : 3 };
        case 'fuel': return { twig: 1 };
        case 'shelter': return { wood: 3, ...(!this.has('rope') ? { twig: 1 } : {}), ...(!this.has('tarp') || c.spareTarp===false ? { bough: 3 } : {}) };
        case 'fortify': return { wood:4, bough:4, twig:2 };
        case 'lodge': return { wood:6, stone:4, clay:3 };
        case 'store': return { wood: 2 };
        case 'wall': return { wood: 1, twig: 2 };
        case 'bed': return { twig: 2 };
        case 'brace': case 'roof': return { wood: 1 };
        case 'cook': return { fish: 1 };
        case 'grill': return { meat: 1 };
        case 'sear': return { venison: 1 };
        case 'liner': return { hide: 1 };
        case 'drink': return { water: 1 };
        default: return {};
      }
    }

    labor(id) {
      let n = effort[id];
      if (['wood','stone','clay','shelter','fortify','lodge','wall','store','brace','roof','fill','dig','bed'].includes(id)) n *= 1 - this.stats[1] * .09;
      if (this.job === 'carpenter' && ['shelter','fortify','lodge','wall','store','brace','roof','bed'].includes(id)) n *= .6;
      if (this.has('gloves') && ['wood','twig','berry','stone','bough','clay'].includes(id)) n *= .7;
      if ((this.has('saw') && id === 'wood') || (this.has('shovel') && ['dig','fill'].includes(id)) ||
          (this.has('tackle') && id === 'fish')) n *= .5;
      return Math.max(effort[id] ? 1 : 0, Math.round(n));
    }

    can(id, c = {}) {
      const no = msg => ({ok: false, msg});
      if (this.end) return no('本局已结束');
      if (!Object.hasOwn(effort, id)) return no('无法进行这项操作');
      if ((c.swim || c.under) && id !== 'retire') return no('先回到岸上');
      if (id === 'hunt' && !this.bag.arrows) return no('没有箭了，走近落箭按 E 捡回，或按 I 补箭');
      if (id === 'refill' && this.bag.arrows > ISSUED_ARROWS-2) return no('箭袋还有 ' + this.bag.arrows + ' 支，暂时不用补箭');
      if ((id === 'fortify' && c.upgradeFrom!==1) || (id === 'lodge' && c.upgradeFrom!==2)) return no('请靠近需要升级的住处');
      if (id === 'sleep' && !c.sheltered) return no('到棚下才能过夜');
      if (id === 'cook' && !c.fire) return no('到点燃的火堆旁烤鱼');
      if (id === 'grill' && !c.fire) return no('到点燃的火堆旁烤兔肉');
      if (id === 'sear' && !c.fire) return no('到点燃的火堆旁烤鹿肉');
      if (id === 'liner' && !c.sheltered) return no('回到棚下再做鹿皮垫');
      if (id === 'liner' && this.lined) return no('已备好鹿皮垫');
      if (id === 'water' && this.bag.water >= (this.has('bottle') ? 4 : 2)) return no('饮用水已装满');
      if (id === 'drink' && this.drink >= 99) return no('暂时不渴');
      if (id === 'eat') {
        if (this.food >= 99) return no('已经吃饱了');
        if (!this.bag.cooked && !this.bag.roast && !this.bag.steak && !this.bag.berry && !this.bag.ration) return no(this.bag.fish||this.bag.meat||this.bag.venison ? '先去火边烤熟食物' : '没有能吃的食物');
      }
      if (id === 'rest' && this.energy >= 99) return no('体力已经恢复了');
      for (const [k,n] of Object.entries(this.cost(id,c))) {
        if (this.bag[k] < n) return no(k === 'water' ? '先到湖边备水' : '还缺 ' + (n - this.bag[k]) + ' 份' + names[k]);
      }
      if (this.energy < this.labor(id)) return no('体力不足，先休息一会儿');
      return {ok: true, msg: ''};
    }

    use(k, n = 1) {
      this.bag[k] -= n;
      if (k === 'fish') this.creel.splice(0,n);
      if (k in this.overnight) this.overnight[k] = Math.max(0, this.overnight[k] - n);
    }

    spend(n) {
      if (n <= 0) return;
      this.energy = clamp(this.energy - n);
      this.catchBreath = 2;
    }

    act(id, c = {}) {
      const check = this.can(id, c);
      if (!check.ok) return {...check, effect: 'warn'};
      for (const [k,n] of Object.entries(this.cost(id,c))) this.use(k, n);
      this.spend(this.labor(id));
      let msg = built[id];
      switch (id) {
        case 'wood': case 'fish': case 'twig': case 'berry': case 'water': case 'bough': case 'stone': case 'clay': {
          let n = 1;
          if (id === 'stone' || id === 'clay') n=2;
          if (id === 'bough') n=this.has('basket')?4:3;
          if (id === 'berry') n = this.job === 'biologist' ? 3 : 2;
          if (id === 'twig') n = this.has('basket') ? 3 : 2;
          if (id === 'water') n = Math.min(this.has('pot') ? 2 : 1, (this.has('bottle') ? 4 : 2) - this.bag.water);
          if (id === 'fish') {
            this.mind = clamp(this.mind + 3);
            this.creel.push(c.species || 'perch');
          }
          this.bag[id] += n;
          msg = names[id] + ' +' + n;
          break;
        }
        case 'cook':
          this.bag.cooked++;
          msg = '烤鱼 +1';
          break;
        case 'grill':
          this.bag.roast++;
          msg = '烤兔肉 +1';
          break;
        case 'skin':
          this.bag.hide++;
          msg = '鹿皮 +1';
          break;
        case 'butcher':
          this.bag.venison+=6;
          msg = '生鹿肉 +6';
          break;
        case 'sear':
          this.bag.steak++;
          msg = '烤鹿肉 +1';
          break;
        case 'liner':
          this.lined=true;
          msg = '做好了鹿皮垫，过夜时更暖和';
          this.note(msg);
          break;
        case 'refill':
          this.bag.arrows += 2;
          msg = '箭矢 +2　·　余下 ' + this.bag.arrows + ' 支';
          break;
        case 'hunt':
          msg = '狩猎';
          break;
        case 'eat': {
          const k = this.bag.cooked ? 'cooked' : this.bag.roast ? 'roast' : this.bag.steak ? 'steak' : this.bag.berry ? 'berry' : 'ration';
          this.use(k);
          this.trip.lastMeal=this.hoursOut;
          if(k==='cooked'||k==='roast'||k==='steak')this.trip.lastMeat=this.hoursOut;
          const gain = k === 'berry' ? 9 : k === 'ration' ? 52 : k === 'roast' ? 42 : k === 'steak' ? 44 : this.job === 'angler' ? 46 : 36;
          this.food = clamp(this.food + gain);
          this.mind = clamp(this.mind + (k === 'cooked'||k === 'roast'||k === 'steak' ? 6 : 1));
          msg = '吃了' + names[k];
          break;
        }
        case 'drink': {
          const hot = c.fire && this.has('tea');
          this.drink = clamp(this.drink + 38);
          if (hot) {
            this.warm = clamp(this.warm + 15);
            this.mind = clamp(this.mind + 4);
          }
          msg = hot ? '靠着火喝了杯热茶' : '喝了一份水';
          break;
        }
        case 'rest':
          this.energy = clamp(this.energy + (this.job === 'athlete' ? 36 : 24));
          msg = '歇了一会儿，缓过来了';
          break;
        case 'sleep': {
          if (this.live) return {ok:true,msg:'已在营地歇下',effect:'sleep'};
          const hours = this.hour < 7 ? 7 - this.hour : 31 - this.hour;
          // 提前歇下仍会消耗当日食水。火只能暖一阵，床和墙能用一整晚。
          this.step(hours * HOUR, {...c, moving: false, sprint: false, sleeping: true});
          if (this.end) return {ok: true, msg: this.end.reason, effect: 'end'};
          return {ok: true, msg: this.log.at(-1).msg, effect: 'sleep'};
        }
        case 'retire': return {ok: true, ...this.finish('主动呼叫撤离')};
      }
      if (id === 'fish' || built[id] && !['fill','dig','fuel','roof','brace'].includes(id)) this.note(msg);
      return {ok: true, msg, effect: id};
    }

    step(dt, c = {}) {
      if (this.end || !Number.isFinite(dt) || dt <= 0) return null;
      let event = null, elapsed = 0;
      // 大步快进也要经过整点、天气转折和体检。水下按秒计，其他消耗按游戏小时计。
      while (dt > 1e-9 && !this.end) {
        const next = Math.floor(this.hour) + 1;
        const sec = Math.min(dt, 1, (next - this.hour) * HOUR);
        const onHour = this.hour + sec / HOUR > next - 1e-10;
        this.hour = onHour ? next : this.hour + sec / HOUR;
        if (this.hour === 24) { this.hour = 0; this.day++; }
        event = this.metabolism(sec, c, c.fire && (!c.sleeping || elapsed < 2 * HOUR)) ?? event;
        elapsed += sec;
        dt -= sec;
        if (!onHour || this.end || ![7, 13, 19, 23].includes(this.hour)) continue;
        const prev = this.weather;
        this.weather = forecast(this.seed, this.day+(this.calendarOffset||0), this.hour);
        if (this.hour === 7) event = this.dawn(c);
        else if (prev.name !== this.weather.name) event = this.note(this.weather.name + ' · ' + this.weather.temp + '℃', 'weather');
      }
      return event;
    }

    metabolism(sec, c, fire) {
      const h = sec / HOUR, {rain, wind, temp} = this.weather;
      const {sleeping, sheltered, under} = c;
      const swim = c.swim || under;
      const exertion = swim ? 2 : c.moving && c.sprint ? 1 : c.moving ? .25 : 0;
      let warning;
      const foodCost = h * ((sleeping ? 1.5 : 2.15) + exertion * .9);
      if (this.food < foodCost) this.reserve = clamp(this.reserve - (foodCost - this.food));
      if (this.food > 20 && this.food - foodCost <= 20) warning = '饿了，记得吃点东西';
      this.food = clamp(this.food - foodCost);
      const thirst = h * ((sleeping ? 1.85 : 2.7) + exertion * 1.7);
      if (this.drink > 20 && this.drink - thirst <= 20) warning = '口渴了，记得备水';
      this.drink = clamp(this.drink - thirst);

      // Day-scale needs and short-term exertion use separate clocks.
      // Don't passively repay work in the middle of an action.
      if (sleeping) {
        this.energy = clamp(this.energy + h * (c.bed ? 14 : 10));
        this.catchBreath = 0;
      } else if (swim || c.moving && (c.sprint || c.aboard)) {
        this.spend(h * (swim ? 14 : c.aboard ? 2.2 : 7.5) * (1 - this.stats[2] * .1));
      } else if (!c.busy) {
        const recovering = Math.max(0, sec - this.catchBreath);
        this.catchBreath = Math.max(0, this.catchBreath - sec);
        const limit = c.moving ? 65 : 100;
        if (this.energy < limit) {
          const rate = c.moving ? .18 : sheltered ? 1.55 : 1.15;
          const strain = (this.food < 15 ? .55 : 1) * (this.drink < 15 ? .45 : 1) * (this.warm < 20 ? .55 : 1);
          this.energy = clamp(this.energy + recovering * rate * strain, limit);
        }
      }
      const noAir = under ? Math.max(0, sec - this.oxygen / 5) : 0;
      this.oxygen = clamp(this.oxygen + sec * (under ? -5 : 18));
      if (under && this.oxygen <= 30 && this.oxygen + 5 * sec > 30) warning = '快浮出水面换气';

      // An open tripod sheds rain, but has little insulation or wind protection.
      const tier=sheltered?c.shelterTier||0:0;
      const exposure = this.job === 'guide' ? .7 : 1;
      const leak=sheltered?(tier===1&&!c.tarp?.45:0):exposure;
      const gust=sheltered?(c.wall||tier===3?0:tier===1?.82:.25):exposure;
      this.wet = clamp(this.wet + h * (swim ? 120 : fire ? -75 : (temp<0?12:40)*rain*leak - (tier===3?31:sheltered&&tier!==1?22:9)));
      const windChill = 2*wind*(c.windExposure??1)*gust+4*rain*leak;
      const chill = Math.max(0, 14 - temp) * .32 + windChill + this.wet * .055 + (swim ? 22 : 0);
      const camp = sheltered ? (tier===3?3.4:tier===1?.1:1) + (c.wall ? 1.5 : 0) + (this.has('blanket') ? 1 : 0) : 0;
      const bedding = sleeping ? (this.has('sleepbag') ? 3 : 0) + (this.has('mat') ? 1.5 : 0) + (c.bed ? 2 : 0) + (this.lined ? 1.25 : 0) : 0;
      const heat = h * (1.1 + camp + bedding + (fire ? 21 : 0) - chill);
      if (this.warm > 20 && this.warm + heat <= 20) warning = '快冻僵了，到火堆边暖一暖';
      this.warm = clamp(this.warm + heat);
      const stress = +(this.food < 15) + (this.drink < 15 ? 2 : 0) + (this.warm < 20 ? 2 : 0);
      this.mind = clamp(this.mind + h * ((sleeping && c.bed ? .6 : -.22) - stress));

      const harm = (!this.drink ? 8 : 0) + (!this.food && !this.reserve ? 4 : 0) + (!this.warm ? 7 : 0);
      const rest = sleeping && !stress ? 1 : 0;
      if(noAir>0)this.trip.lastHypoxia=this.hoursOut;
      this.hp = clamp(this.hp + h * (rest - harm) - noAir * 9);
      if (this.hp <= 25 && this.has('kit') && !this.usedKit) {
        this.hp += 20;
        this.usedKit = true;
        warning = '已用掉急救包，健康恢复 20 点';
      }
      if (!this.hp) return this.finish(!this.oxygen ? '水下缺氧，紧急撤离' : !this.drink ? '严重缺水，医疗撤离'
        : !this.warm ? '体温过低，医疗撤离' : '身体储备耗尽，医疗撤离');
      if (warning) return this.note(warning, 'warn');
    }

    dawn(c) {
      let loss = 0;
      for (const k of perishable) {
        const spoiled = Math.ceil((c.store ? this.overnight[k] : this.bag[k]) / 2);
        this.bag[k] -= spoiled;
        if (k === 'fish') this.creel.splice(0,spoiled);
        loss += spoiled;
        this.overnight[k] = this.bag[k];
      }
      if (loss) this.note('隔夜损失了 ' + loss + ' 份食物');
      if (this.hp < 20 || !this.mind) return this.finish(this.hp < 20 ? '晨检未通过，医疗撤离' : '精神耗尽，晨检后撤离');
      if (!this.live) this.rivals.forEach((r, i) => { if (r.alive) this.simulate(r, i); });
      const left = this.rivals.filter(r => r.alive).length;
      if (!this.live && this.rivals.length && !left) return this.finish('最后一名对手撤离，你是寒霜湖冠军', true);
      let msg = '第 ' + this.day + ' 天 · ' + this.weather.name + ' ' + this.weather.temp + '℃';
      if (left) msg += ' · 剩 ' + (left + 1) + ' 人';
      if (loss) msg += ' · 食物损失 ' + loss + ' 份';
      if (this.hp < 40 || this.mind < 20) msg += ' · 晨检预警';
      return this.note(msg, 'dawn');
    }

    // 07:00 结算上一日。模拟对手在有限的可用工时里取舍修营地、攒柴和找吃的。
    simulate(r, i) {
      const d = this.day - 1;
      const noon = forecast(this.seed, d, 13), night = forecast(this.seed, d, 23);
      const storm = (noon.rain + night.rain) / 2;
      const cold = Math.max(0, 7 - night.temp) / 10;
      const luck = roll(this.seed, d, i + 50);
      let hours = (12 - 4 * storm) * r.skill * (.65 + .35 * r.hp / 100);
      if (r.camp < 3 && (r.food > .5 || !r.camp)) {
        hours -= r.jobId === 'carpenter' ? 2 : 3.5;
        r.camp++;
      }
      const burn = Math.max(.4, .8 + cold + storm - r.camp * .35);
      const gather = Math.min(Math.max(0, hours * .5), Math.max(0, burn + .6 - r.fuel) * 2.8);
      hours -= gather;
      r.fuel += gather / 2.8 - burn;
      const harvest = Math.max(0, hours) * (.06 + .17 * luck) * (r.jobId === 'angler' ? 1.2 : 1);
      r.food = Math.min(3, r.food + harvest - 1);
      const short = Math.max(0, -r.food), chill = Math.max(0, -r.fuel);
      r.food = Math.max(0, r.food);
      r.fuel = Math.max(0, r.fuel);
      const exposure = cold * (.35 + 1.3 * roll(this.seed, d, i + 70));
      r.hp = clamp(r.hp + 1 - 36 * short - 16 * chill - 3.8 * exposure);
      r.morale = clamp(r.morale + (harvest > 1 ? 1 : -4) - 3 * storm - 5 * chill);
      r.day = this.day;
      if (r.hp < 20 || !r.morale) {
        r.alive = false;
        r.reason = !r.morale ? '主动撤离' : 16 * chill + 3.8 * exposure > 36 * short ? '营地失温' : '食物不足';
      }
    }

    finish(reason, won = false, confirmedRank = null) {
      const count = this.rivals.length;
      const rank = confirmedRank ?? (count ? this.rivals.filter(r => r.alive).length + 1 : null);
      const bonus = count ? .35 * (this.players - rank) / count + (won ? .25 : 0) : 0;
      const xp = Math.floor(10 * (this.day - 1 + (this.hour - 7) / 24) + 1e-8);
      this.end = {rank, reason, coins: Math.round(xp * (1 + bonus)), xp, won};
      return this.note(reason, 'end');
    }
  }
  window.Trial = Trial;
})();



;// Local heightfield edits, surface water and cut-bank stability. Metres, seconds.
// The uninterrupted lake is a reservoir at y=0. Only disturbed land exchanges water.
(() => {
  'use strict';
  function forRadius(R){
  const W = 2 * R + 1, COUNT = W * W, DRY = -99, TICK = .2;
  const StorageArray=R>116?Float32Array:Float64Array;
  const SIDES = [-1, 1, -W, W];
  const CORNERS = [-W-1, -W+1, W-1, W+1];
  const index = (x, z) => (z + R) * W + x + R;
  const inside = (x, z, r) => x >= -r && x <= r && z >= -r && z <= r;
  const fail = msg => ({ok:false, msg});
  const cm = v => Math.round(v * 100) / 100;

  // Sand and loam give way to gravel, then bedrock. A smooth, fixed rock profile
  // makes nearby sites related. Action cost and timing stay in the survival layer.
  function rock(x, z, y) {
    const layer = .58 * Math.sin(x*.14 + z*.11) + .42 * Math.cos(z*.17 - x*.08);
    return y > 10 ? 1.2 : layer < -.32 ? 1.8 : layer > .62 ? 3 : 2.4;
  }

  class Earth {
    constructor(base, save=null) {
      this.base = base;
      this.revision = 0;
      this.clock = 0;
      this.announce = false;
      this.cooldown = 0;
      this.cells = new Map();
      // Mesh reads are constant-time and allocation free. Cache procedural
      // heights on demand, even at untouched vertices used by the water pass.
      this.original = new StorageArray(COUNT).fill(NaN);
      this.cut = new StorageArray(COUNT);
      this.surface = new StorageArray(COUNT).fill(DRY);
      if (save && save.v === 1) {
        this.clock = save.clock;
        this.cooldown = save.cooldown;
        this.announce = save.announce;
        for (const [x,z,depth,wet,brace,roof,strain] of save.cells) {
          if (!inside(x,z,R-1) || !(depth>0)) continue;
          const c = this._cell(x,z);
          this.cut[c.i] = depth;
          c.wet = wet;
          c.brace = brace;
          c.roof = roof;
          c.strain = strain;
        }
        this._connect();
      }
    }

    _natural(i,x,z) {
      const b = this.original[i];
      if (!Number.isNaN(b)) return b;
      const y = this.base(x,z);
      if (y < 0) this.surface[i] = 0;
      return this.original[i] = y;
    }

    depthAt(x,z) {
      if (!inside(x,z,R-1)) return 0;
      const a = Math.floor(x), b = Math.floor(z), i = index(a,b), d = this.cut;
      if (x === a && z === b) return d[i];
      // Same diagonal as the indexed ground mesh. Bilinear blending would
      // leave boots floating above sharp cuts at the centres of some faces.
      const u = x-a, v = z-b;
      return u>=v ? (1-u)*d[i]+(u-v)*d[i+1]+v*d[i+W+1]
                  : (1-v)*d[i]+(v-u)*d[i+W]+u*d[i+W+1];
    }

    height(x,z) {
      if (!inside(x,z,R-1)) return this.base(x,z);
      if (Number.isInteger(x) && Number.isInteger(z)) {
        const i=index(x,z);
        return this._natural(i,x,z)-this.cut[i];
      }
      return this.base(x,z) - this.depthAt(x,z);
    }

    water(x,z) {
      if (!inside(x,z,R-1)) return this.base(x,z)<0 ? 0 : DRY;
      const a = Math.floor(x), b = Math.floor(z), i = index(a,b), s = this.surface;
      if (x === a && z === b) {
        this._natural(i,a,b);
        return s[i];
      }
      if (this.base(x,z)<0) return 0;
      const d = this.cut;
      if (!(d[i] || d[i+1] || d[i+W] || d[i+W+1])) return DRY;
      // Interpolate only wet corners; never interpolate the dry sentinel.
      const u = x-a, v = z-b;
      let sum = 0, weight = 0;
      for (let n=0;n<4;n++) {
        const dx=n&1, dz=n>>1, k=i+dx+dz*W;
        this._natural(k,a+dx,b+dz);
        if (s[k] === DRY) continue;
        const w = dx===dz ? (dx?Math.min(u,v):1-Math.max(u,v))
                          : Math.max(0,dx?u-v:v-u);
        sum += s[k]*w;
        weight += w;
      }
      return weight>0 && sum/weight > this.height(x,z) ? sum/weight : DRY;
    }

    _cell(x,z) {
      const i = index(x,z);
      let c = this.cells.get(i);
      if (!c) {
        const y = this._natural(i,x,z);
        c = {i,x,z,original:y,bed:y,limit:rock(x,z,y),wet:Math.max(0,-y),
             brace:false,roof:false,strain:0,near:[],lake:0,spill:Infinity,
             linked:false,next:0,drawn:this.surface[i]};
        this.cells.set(i,c);
      }
      return c;
    }

    _set(c, depth) {
      const d = Math.max(0, Math.min(c.limit,cm(depth)));
      // Raising the bed displaces the covered water. Lowering it creates space,
      // not extra water. A disconnected depression cannot fill itself.
      c.wet = Math.max(0,c.wet - Math.max(0,this.cut[c.i]-d));
      this.cut[c.i] = d;
      if (!d) {
        this.cells.delete(c.i);
        this.surface[c.i] = c.original<0 ? 0 : DRY;
      }
    }

    // Rebuild the sparse hydraulic graph only on terrain edits. Below-lake
    // sites must share an open edge, not just a diagonal corner, to be linked.
    _connect() {
      const queue = [];
      for (const c of this.cells.values()) {
        c.bed = c.original - this.cut[c.i];
        c.near.length = 0;
        c.lake = 0;
        c.spill = Infinity;
        for (const k of SIDES) {
          const j = c.i+k, n = this.cells.get(j);
          const ground = this._natural(j, j%W-R, Math.floor(j/W)-R);
          if (ground<0) c.lake++;
          else if (n) c.near.push(n);
          else c.spill = Math.min(c.spill,ground);
        }
        if (c.original<0) c.wet = -c.bed;
        c.linked = c.bed<0 && (c.original<0 || c.lake>0);
        if (c.linked) queue.push(c);
        c.drawn = this.surface[c.i] = c.original<0 ? 0 : c.wet>0 ? c.bed+c.wet : DRY;
      }
      for (let j=0;j<queue.length;j++) {
        for (const n of queue[j].near) {
          if (n.linked || n.bed>=0) continue;
          n.linked = true;
          queue.push(n);
        }
      }
    }

    _risk(c) {
      const load = .31*this.cut[c.i] + (c.roof ? .26 : 0) + .2*Math.min(1,c.wet/.4);
      return c.brace ? Math.min(.15,load*.13) : Math.min(1,load);
    }

    inspect(x,z) {
      x=Math.round(x); z=Math.round(z);
      const c=inside(x,z,R-1) ? this.cells.get(index(x,z)) : null;
      const depth=c?cm(this.cut[c.i]):0, risk=c?this._risk(c):0;
      const y=c?c.original:this.base(x,z);
      const wet=c?c.wet:Math.max(0,-y);
      let label = y<0 ? '湖底' : y<.6 ? '岸边沙土' : y>10 ? '浅岩层' : '林地壤土';
      if (c) {
        if (risk>=.70) label = c.strain>.65 ? '裂缝扩大 · 即将塌方' : c.roof ? '顶盖下沉 · 需支护' : '坑壁松动 · 需支护';
        else if (c.roof) label = wet>.03 ? '地穴积水' : '加固地穴';
        else if (c.brace) label = wet>.03 ? '支护坑积水' : '已支护';
        else if (wet>.01) label = c.linked ? '湖水相通' : '低洼积水';
        else if (depth>=c.limit) label = '坚硬基岩';
        else if (depth>=1.8) label = '地穴坑底';
        else if (depth>=.6) label = '新挖土沟';
      }
      return {label,risk,depth,wet,brace:!!c?.brace,roof:!!c?.roof};
    }

    action(kind,x,z) {
      x=Math.round(x); z=Math.round(z);
      if (!inside(x,z,R-2)) return fail('已到施工范围边缘');
      // The large lake stores metres as Float32. Test the actual centimetre
      // grid: a three-scoop 1.80 m pit otherwise reads as 1.79999995 m.
      const i=index(x,z), d=cm(this.cut[i]);
      let c=this.cells.get(i), msg;
      if (kind==='dig') {
        if (c?.brace || c?.roof) return fail('这里已有构件，先回填拆除');
        if (this._natural(i,x,z)<-1.2) return fail('水太深，换到岸边试试');
        c=this._cell(x,z);
        if (d>=c.limit) return fail('已经挖到基岩');
        const amount=Math.min(.6,c.limit-d);
        this._set(c,d+amount);
        for (let dz=-1;dz<=1;dz++) for (let dx=-1;dx<=1;dx++) {
          if (!dx && !dz) continue;
          const n=this._cell(x+dx,z+dz);
          if (n.roof || n.brace) continue;
          this._set(n,this.cut[n.i]+amount*(dx && dz ? 1/15 : .2));
        }
        this._connect();
        this.announce = true;
        msg = this._risk(c)>=.7 ? '坑壁落土，尽快加支护' :
              c.linked ? '挖通了湖岸' : cm(this.cut[i])>=1.8 ? '深度足够，能加支护和顶盖' :
              '挖深 '+this.cut[i].toFixed(2)+' 米';
      } else if (kind==='fill') {
        if (!d) return fail('这里没有挖坑');
        c.brace=false; c.roof=false; c.strain=0;
        this._set(c,d-.6);
        for (const k of [...SIDES,...CORNERS]) {
          const n=this.cells.get(i+k);
          if (!n || n.brace || n.roof || this.cut[n.i]>=.6) continue;
          this._set(n,this.cut[n.i]-(Math.abs(k)===1 || Math.abs(k)===W ? .12 : .04));
        }
        this._connect();
        msg=this.cut[i] ? '回填了一层土' : '坑口已填平';
      } else if (kind==='brace') {
        if (d<1.2) return fail('先挖到 1.2 米深');
        if (c.brace) return fail('这里已有支护');
        c.brace=true; c.strain=0;
        msg='支柱已立稳';
      } else if (kind==='roof') {
        if (d<1.8) return fail('覆土顶需要 1.8 米净深');
        if (c.roof) return fail('这里已有顶盖');
        c.roof=true;
        msg=c.brace ? '覆土顶已架好' : '顶盖开始下沉，尽快加支护';
      } else return fail('未知施工操作');
      this.revision++;
      return {ok:true,msg};
    }

    // Simultaneous fluxes conserve water between modified neighbours. At most
    // 22% of a column can leave through each of its four faces per substep.
    _flow() {
      for (const c of this.cells.values()) {
        if (c.original<0) continue;
        const level=c.bed+c.wet;
        let q=c.lake*Math.min(.30,Math.max(-c.wet,-level));
        if (level>c.spill) q-=Math.min(c.wet,level-c.spill);
        for (const n of c.near) {
          const diff=n.bed+n.wet-level;
          q+=Math.max(-c.wet,Math.min(n.wet,diff));
        }
        c.next=Math.max(0,c.wet+q*.22);
      }
      for (const c of this.cells.values()) if (c.original>=0) c.wet=c.next;
    }

    step(dt,rain=0) {
      if (!(dt>0 && Number.isFinite(dt))) return null;
      if (!this.cells.size) {this.cooldown=0;return null;}
      this.clock+=dt;
      let event=null, changed=false;
      while (this.clock+1e-9>=TICK) {
        this.clock-=TICK;
        this.cooldown=Math.max(0,this.cooldown-TICK);
        for (const c of this.cells.values()) {
          if (c.original<0) continue;
          const inflow=c.roof ? 0 : rain*.00030;
          c.wet=Math.max(0,c.wet+inflow-(c.linked?0:.00006));
        }
        this._flow(); this._flow(); this._flow();
        let failed=false;
        for (const c of this.cells.values()) {
          const prev=this.surface[c.i];
          if (c.wet<1e-7) c.wet=0;
          const y=c.wet>0 ? c.bed+c.wet : DRY;
          this.surface[c.i]=y;
          if (Math.abs(y-c.drawn)>.012 || (c.linked && Math.abs(y)<.001 && Math.abs(c.drawn)>.001)) {
            c.drawn=y;
            changed=true;
          }
          if (this.announce && c.linked && prev===DRY && c.wet>0) {
            this.announce=false;
            if (!event && !this.cooldown) {
              event={type:'flood',msg:'湖水正沿着沟流进来',x:c.x,z:c.z};
              this.cooldown=3;
            }
          }
          const risk=this._risk(c);
          if (risk<.70) { c.strain=0; continue; }
          c.strain+=TICK/(18-8*(risk-.70)/.30);
          if (c.strain<1) continue;
          const msg=c.roof ? '顶盖塌落，地穴被碎土掩埋' : '坑壁滑塌，碎土堵住了坑底';
          event={type:'collapse',msg,x:c.x,z:c.z};
          c.roof=false; c.strain=0;
          this._set(c,Math.min(1.2,this.cut[c.i]-.9));
          failed=changed=true;
        }
        if (failed) this._connect();
      }
      if (changed) this.revision++;
      return event;
    }

    pieces() {
      const out=[];
      for (const c of this.cells.values()) {
        if (c.brace || c.roof) out.push({x:c.x,z:c.z,y:c.bed,top:c.original+.08,brace:c.brace,roof:c.roof});
      }
      return out;
    }

    save() {
      return {v:1,clock:this.clock,cooldown:this.cooldown,announce:this.announce,
        cells:Array.from(this.cells.values(),c=>[c.x,c.z,this.cut[c.i],c.wet,c.brace,c.roof,c.strain])};
    }
  }
  return Earth
  }
  window.Earth=forRadius(116);
  window.LakeEarth=forRadius(420);
})();



;// Shared by the fitting room and the lake. UVs are attached to the model,
// including on the articulated sleeves and gloves.
window.tailorGLSL=`
uniform sampler2D portrait,dermis;
uniform float coatPowder;
float fleck(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
float lint(vec2 p){
 vec2 cell=floor(p),t=fract(p); t=t*t*(3.-2.*t);
 return mix(mix(fleck(cell),fleck(cell+vec2(1,0)),t.x),mix(fleck(cell+vec2(0,1)),fleck(cell+1.),t.x),t.y);
}
vec3 tailoring(int k,vec2 st,vec3 pos,inout vec3 N,vec3 dye){
 if(k==12){
   vec3 skin=texture(portrait,st).rgb;
   vec3 nm=texture(dermis,st).rgb*2.-1.;
   vec2 a=dFdx(st),b=dFdy(st);
   vec3 x=cross(dFdy(pos),N),y=cross(N,dFdx(pos));
   vec3 T=x*a.x+y*b.x,B=x*a.y+y*b.y;
   float factor=inversesqrt(max(1.e-18,max(dot(T,T),dot(B,B))));
   N=normalize(N+.64*(T*nm.x+B*nm.y)*factor);
   // The iris and sclera are part of the scan. Preserve their cool highlights.
   float warm=smoothstep(.035,.14,skin.r-skin.b);
   return skin*mix(mix(dye,vec3(1.),.58),dye,warm);
 }
 vec2 footprint=fwidth(st);
 if(k==19){
   float f=st.x*26.+sin(st.y*7.)*.44;
   float detail=1.-smoothstep(.25,1.4,footprint.x*26.);
   float strand=lint(vec2(f*2.,st.y*2.));
   float tone=mix(1.,.53+.99*strand,detail);
   return dye*tone*(.75+.30*smoothstep(0.,.32,st.y));
 }
 if(k==18)return dye;
 float rate=k==17?34.:k==15?96.:k==14?125.:k==16?174.:205.;
 vec2 cloth=st*rate;
 float resolved=1.-smoothstep(.22,.86,max(footprint.x,footprint.y)*rate);
 float grit=lint(st*46.)-.5;
 float patina=lint(st*6.)-.5;
 float nap=lint(cloth*1.76)-.5;
 float weave=sin(6.283*cloth.x)*cos(6.283*cloth.y);
 if(k==17){
   float cord=cos(6.283*cloth.x);
   weave=.59*cord+.41*cos(cloth.y*15.+4.*abs(fract(cloth.x)-.5));
 }else if(k==15)weave=nap+grit;
 else if(k==13)weave+=.44*(sin(3.14159*cloth.x*.2)+sin(3.14159*cloth.y*.2));
 else if(k==14)weave+=.41*cos(dot(cloth,vec2(1.95,-1.95)));
 float relief=resolved*((k==17?.27:.12)*weave+.24*nap);
 float faded=patina*(k==15?.24:.13)+grit*.13+relief;
 vec3 fabric=dye*(1.+faded)+vec3(.052,.044,.035)*max(faded,0.);
 if(coatPowder>.001){
  // Use the cloth UV, not world noise, so the individual flecks stay on
  // the sleeves and pack as the player turns. Raised seams collect first.
  float exposed=smoothstep(.28,.92,N.y-.12*N.x);
  float dust=smoothstep(.095,.44,grit+.39*patina+.17*nap);
  float clump=smoothstep(.06,.48,patina+.18*grit);
  float snow=coatPowder*exposed*(.082+.48*dust+.31*clump);
  fabric=mix(fabric,vec3(.89,.945,1.)*(.96+.38*grit),snow);
 }
 return fabric;
}
float glint(int k,vec3 N,vec3 light,vec3 view){
 float angle=max(0.,dot(N,normalize(light+view)));
 if(k==18)return pow(angle,96.)*.72+.08;
 if(k==19)return pow(angle,21.)*.052;
 if(k==15)return pow(angle,32.)*.058;
 if(k==13)return pow(angle,19.)*.031;
 if(k==12)return pow(angle,44.)*.027;
 return pow(angle,9.)*.009;
}
`;



;// Mint, CC0. Generated by tools/portrait.cjs.
window.HeadMesh={count:7748,data:new Int16Array(Uint8Array.from(atob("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JQAjABcAJQAlABcAJgAXACcAJgAnACgAJgAmACgAKQAoACoAKQApACoAKwArACoALAAIAAkALQAJAAsALQALAAwALQAtAAwALgAMAC8ALgAwAC4AMQAyADMANAA1ADYANwA4ADkAOgA7ADwAPQA+AD0APwA9ADwAPwA3AEAAQQBAAEIAQQBBAEIAQwBDAEIARAA8ADsARQBGAEcARABEAEcASABHADoASABJAEgASgBIADoASgA6ADkASgBKADkASwBMAE0ATgBPAEsAUABLADkAUAA5ADgAUABQADgAUQBRADgAUgBTAFQAVQBVAFQAVgBWAFQAVwBUAFIAVwBSADgAVwBXADgAWAA4ADoAWAA6AEcAWABYAEcAWQBaAFsAXABbADsAXAA7AD0AXABcAD0AXQA9AD4AXQBdAD4AXgBfAGAAYQBgAF4AYQBeAD4AYQBiAGMAZABlAEAAZgBAADcAZgBmADcAZwBnADcAaAA3ADYAaABpAGgAagBqAGgAawBoADYAawBrADYAbAA2ADUAbABsADUAbQBtADUAbgA1ADcAbgA3AEEAbgBBAEMAbgBuAEMAbwBDAEQAbwBEAEgAbwBIAEkAbwBvAEkAcABwAEkAcQBxAEkAcgBJAEoAcgBzAHIAdAByAEoAdABKAEsAdABLAE8AdAB1AHYAdwB4AE0AeQBNAEwAeQB6AHkAewB5AEwAewB7AEwAfABMAE4AfABOAH0AfAB8AH0AfgBRAFIAfwBSAFQAfwCAAIEAggCBAIMAggCCAIMAhACFAFMAhgCGAFMAhwBTAFUAhwCHAFUAiABVAFYAiACIAFYAiQCJAFYAigBWAFcAigBXAFgAigCKAFgAiwBYAFkAiwCLAFkAjABaAFwAjQBcAF0AjQBdAF4AjQCNAF4AjgBeAGAAjgBgAF8AjgCOAF8AjwCPAF8AkABfAGEAkABiAGQAkQBmAGcAkgCTAGcAlABnAGgAlABoAGkAlACUAGkAlQCVAGkAlgCWAJcAmACYAJcAmQCZAJcAmgCaAJcAmwCbAJcAnACXAJYAnACWAGkAnABpAGoAnACcAGoAnQBqAGsAnQCdAGsAngBrAGwAngCeAGwAnwBsAG0AnwCfAG0AoABtAG4AoABuAG8AoABvAHAAoABwAHEAoACgAHEAoQCiAKEAowChAHEAowBxAHIAowByAHMAowCjAHMApAClAKYApwCmAHUApwCnAHUAqAB1AHcAqACpAHgAqgB4AHkAqgB5AHoAqgCqAHoAqwCrAHoArAB6AHsArACsAHsArQB7AHwArQB8AH4ArQB+AK4ArQCtAK4ArwCvAK4AsACuALEAsACyALMAtACzALUAtAC0ALUAtgC1ALcAtgC4ALkAugC6ALkAuwC8AL0AvgC9AL8AvgC+AMAAwQDAAMIAwQDDAMQAxQDFAMQAxgDHAMgAyQDKAMsAzADNAM4AzwDQANEA0gDSANEA0wDUANMA1QDTANEA1QDWANcA2ADYANcA2QDZANcA2gDbANwA3QDcAN4A3QDdAN4A3wDgAOEA4gDhAN8A4gDfAN4A4gDjAOIA5ADiAN4A5ADlAN4A5gDmAN4A5wDeANwA5wDnANwA6ADcANsA6ADbANoA6ADaANcA6ADoANcA6QDXANYA6QDqANUA6wDVANEA6wDrANEA7ADRANAA7ADsANAA7QDtANAA7gDQANIA7gDvAPAA8QDwAPIA8QDyAPMA8QDxAPMA9AD1APYA9wD2APgA9wD3APgA+QD5APgA+gD4APsA+gD6APsA/ADVAOoA/QDqAP4A/QD9AP4A/wAAAdgAAQHYANkAAQEBAdkAAgECAdkAAwHZANoAAwEDAdoABAHaANsABAEEAdsABQHbAN0ABQHdAN8ABQEFAd8ABgHfAOEABgHhAOAABgEGAeAABwEHAeAAzwDPAOAACAHgAOIACAEIAeIACQHiAOMACQEJAeMACgELAQwBDQHjAOQADgEPARABEQEQAeYAEQERAeYAEgHmAOcAEgESAecAEwHnAOgAEwHoAOkAEwETAekAFAHpABUBFAEWAewAFwHsAO0AFwEXAe0AGAEYAe0AGQHtAO4AGQEaARsBHAHyAPAAHQEdAfAAHgHwAO8AHgHMAB4BHwEeAe8AHwEfAe8AIAEgAe8AIQHvAPEAIQHxAPQAIQH0ACIBIQEhASIBIwEjASIBJAH5APoAJQElAfoAJgEmAfoAJwH6APwAJwH8ACgBJwEnASgBKQEoASoBKQEpASoBKwEBAQIBLAEtAS4BLwEwAQIBMQExAQIBMgECAQMBMgEyAQMBMwEDAQQBMwEzAQQBNAE0AQQBNQEEAQUBNQE1AQUBNgEFAQYBNgE2AQYBNwEGAQcBNwE3AQcBOAEHAc8AOAHPAM4AOAE4Ac4AOQE5Ac4AOgHOAM0AOgE6Ac0AOwE7Ac0APAHNAM8APAHPAAgBPAE8AQgBPQE9AQgBPgEIAQkBPgE/AUABQQFCAUMBRAFEAUMBRQFDAUYBRQFHAUUBSAFFAUYBSAFIAUYBSQFGAUoBSQFKAUsBSQFJAUsBTAFLAU0BTAFOARIBTwESARMBTwETARQBTwFPARQBUAEUAVEBUAFSARcBUwEXARgBUwFTARgBVAEYARkBVAFVARoBVgEaARwBVgFXAR0BWAEdAR4BWAEeAcwAWAFYAcwAWQHMAMsAWQFZAcsAWgFbAVwBXQFeAV8BYAFhAWIBYwFkAWUBZgFlAWcBZgFmAWcBaAFoAWcBaQFqAWsBbAFtAW4BbwFwAXEBcgFyAXMBdAFzAXUBdAF0AXUBdgF2AXUBdwF1AXgBdwF3AXgBeQF6AXkBewF7AXkBfAF8AXkBfQF5AXgBfQF9AXgBfgF4AXUBfgF1AXMBfgF+AXMBfwFzAXIBfwFyAXEBfwF/AXEBgAGBAYABggGAAXEBggGDAYIBhAGCAXEBhAFxAXABhAGEAXABhQGFAXABhgFwAXIBhgGGAXIBhwFyAXQBhwGHAXQBiAF0AXYBiAGIAXYBiQF2AXcBiQGJAXcBigF3AXkBigF5AXoBigGKAXoBiwGLAXoBjAF6AXsBjAGMAXsBjQGOAY0BjwGNAXsBjwGQAY8BkQGPAXsBkQF7AXwBkQGRAXwBkgGTAZIBlAGSAXwBlAF8AX0BlAGUAX0BlQF9AX4BlQGVAX4BlgF+AX8BlgGWAX8BlwF/AYABlwGAAYEBlwGXAYEBmAGYAYEBmQGBAYIBmQGCAYMBmQGZAYMBmgGaAYMBmwGDAZwBmwGdAW8BngFvAZsBngGeAZsBnwGbAZwBnwGfAZwBoAGcAYMBoAGDAYQBoAGEAYUBoAGgAYUBoQGhAYUBogGiAYUBowGFAYYBowGjAYYBpAGGAYcBpAGHAYgBpAGIAaUBpAGkAaUBpgGnAaYBqAGmAaUBqAGlAYgBqAGIAYkBqAGpAagBqgGoAYkBqgGJAYoBqgGKAYsBqgGqAYsBqwGrAYsBrAGLAYwBrAGMAY0BrAGsAY0BrQGtAY0BrgGNAY4BrgGuAY4BrwGOAY8BrwGPAZABrwGvAZABsAGxAbABsgGwAZABsgGQAZEBsgGyAZEBswGRAZIBswGzAZIBtAGSAZMBtAG1AbQBtgG2AbQBtwG0AZMBtwG3AZMBuAG4AZMBuQGTAZQBuQGUAZUBuQG5AZUBugGVAZYBugGWAZcBugG6AZcBuwGXAZgBuwG7AZgBvAG8AZgBvQG9AZgBvgGYAZkBvgG+AZkBvwGZAZoBvwG/AZoBwAGaAZsBwAHAAZsBwQGbAW8BwQFvAW4BwQHBAW4BwgHCAW4BwwHDAW4BxAFuAW0BxAHEAW0BxQFtAW8BxQFvAZ0BxQHFAZ0BxgHGAZ0BxwGdAZ4BxwHHAZ4ByAGeAZ8ByAGfAaAByAGgAaEByAHIAaEByQHJAaEBygGhAaIBygHKAaIBywHLAaIBzAGiAaMBzAGjAaQBzAHMAaQBzQGkAaYBzQHNAaYBzgHOAaYBzwGmAacBzwGnAagBzwHPAagB0AGoAakB0AHRAdAB0gHQAakB0gHSAakB0wGpAaoB0wGqAasB0wHTAasB1AHUAasB1QGrAawB1QHVAawB1gGsAa0B1gHWAa0B1wHXAa0B2AGtAa4B2AHZAdgB2gHYAa4B2gHbAdoB3AHaAa4B3AGuAa8B3AGvAbAB3AHcAbAB3QGwAbEB3QHeAd0B3wHgAd8B4QHfAd0B4QHdAbEB4QGxAbIB4QHiAeEB4wHhAbIB4wGyAbMB4wGzAbQB4wG0AbUB4wHjAbUB5AHkAbUB5QG1AbYB5QHlAbYB5gG2AbcB5gHmAbcB5wHnAbcB6AG3AbgB6AHoAbgB6QG4AbkB6QG5AboB6QHpAboB6gG6AbsB6gG7AbwB6gHqAbwB6wHrAbwB7AHsAbwB7QG8Ab0B7QHtAb0B7gG9Ab4B7gHuAb4B7wG+Ab8B7wHvAb8B8AG/AcAB8AHAAcEB8AHwAcEB8QHBAcIB8QHxAcIB8gHyAcIB8wHCAcMB8wHzAcMB9AH0AcMB9QH2AfUB9wH3AfUB+AH1AcMB+AHDAcQB+AH4AcQB+QHEAcUB+QH5AcUB+gHFAcYB+gH6AcYB+wHGAccB+wH8AfsB/QH7AccB/QH9AccB/gHHAcgB/gHIAckB/gH+AckB/wH/AckBAALJAcoBAAIAAsoBAQLKAcsBAQLLAcwBAQICAgECAwIBAswBAwLMAc0BAwIDAs0BBALNAc4BBAIEAs4BBQLOAc8BBQLPAdABBQLQAdEBBQIGAgUCBwIFAtEBBwIHAtEBCALRAdIBCAIJAggCCgIIAtIBCgLSAdMBCgLTAdQBCgLUAdUBCgIKAtUBCwLVAdYBCwLWAdcBCwILAtcBDAIMAtcBDQLXAdgBDQINAtgBDgLYAdkBDgIOAtkBDwLZAdoBDwLaAdsBDwIPAtsBEAIRAhACEgIQAtsBEgLbAdwBEgISAtwBEwLcAd0BEwLdAd4BEwITAt4BFAIUAt4BFQLeAd8BFQLfAeABFQIVAuABFgIWAuABFwIXAuABGALgAeEBGALhAeIBGAIYAuIBGQIaAhkCGwIZAuIBGwLiAeMBGwLjAeQBGwIbAuQBHALkAeUBHAIdAh4CHwIcAuUBIALlAeYBIAIgAuYBIQLmAecBIQLnAegBIQIhAugBIgLoAekBIgLpAeoBIgLqAesBIgIiAusBIwLrAewBIwIjAuwBJAIkAuwBJQLsAe0BJQIlAu0BJgLtAe4BJgImAu4BJwLuAe8BJwInAu8BKAIoAu8BKQLvAfABKQLwAfEBKQLxAfIBKQIpAvIBKgIqAvIBKwLyAfMBKwIrAvMBLALzAfQBLAIsAvQBLQL0AfUBLQL1AfYBLQIuAi8CMAIwAi8CMQL2AfcBMgL3ATMCMgIzAjQCMgIxAjUCNgI1AjcCNgI2AjcCOAI4AjcCOQI5AjoCOwI8AjsCPQI7AjoCPQI9AjoCPgI+AjoCPwI6AjkCPwI5AjcCPwI/AjcCQAI3AjUCQAJBAjQCQgI0AjMCQgJCAjMCQwIzAvcBQwL3AfgBQwL4AfkBQwJDAvkBRAJFAkQCRgJEAvkBRgL5AfoBRgJGAvoBRwL6AfsBRwJHAvsBSAL7AfwBSAJJAkgCSgJIAvwBSgL8Af0BSgJLAkoCTAJKAv0BTAL9Af4BTAL+Af8BTAJMAv8BTQL/AQACTQJNAgACTgIAAgECTgJOAgECTwIBAgICTwJPAgICUAICAgMCUAIDAgQCUAJQAgQCUQIEAgUCUQIFAgYCUQJRAgYCUgIGAgcCUgJSAgcCUwJTAgcCVAIHAggCVAIIAgkCVAJVAlQCVgJUAgkCVgJWAgkCVwIJAgoCVwIKAgsCVwILAgwCVwJXAgwCWAJYAgwCWQIMAg0CWQJZAg0CWgINAg4CWgJbAloCXAJaAg4CXAJcAg4CXQIOAg8CXQJdAg8CXgIPAhACXgJeAhACXwIQAhECXwJgAmECYgJjAhECZAIRAhICZAISAhMCZAITAhQCZAJkAhQCZQJmAmcCaAJnAmkCaAJoAmkCagIUAhUCawJrAhUCbAIVAhYCbAJsAhYCbQIWAhcCbQJtAhcCbgIXAhgCbgIYAhkCbgIZAhoCbgJuAhoCbwJwAnECcgJyAnECcwIaAhsCdAIbAhwCdAIeAh0CcwJ1AnMCdgJzAh0CdgJ2Ah0CdwIdAh8CdwJ3Ah8CeAIgAiECeQJ5AiECegIhAiICegIiAiMCegJ6AiMCewIjAiQCewJ7AiQCfAIkAiUCfAJ8AiUCfQIlAiYCfQImAicCfQJ9AicCfgJ+AicCfwInAigCfwKAAn8CgQJ/AigCgQIoAikCgQIpAioCgQIqAisCgQKBAisCggKCAisCgwIrAiwCgwKDAiwChAIsAi0ChAKFAi4ChgIuAjAChgKGAjAChwIwAjEChwIxAjYChwI2AjgChwKHAjgCiAKIAjgCiQI4AjkCiQI5AjsCiQKJAjsCigI7AjwCigKKAjwCiwJsAYwCjQKMAosCjQKLAjwCjQKNAjwCjgKOAjwCjwI8Aj0CjwI9Aj4CjwKQApECkgKSApECkwKTApEClAKUApEClQKRApYClQKWApcClQKVApcCmAJBAkICmQKZAkICmgKaAkICmwJCAkMCmwJDAkQCmwJEAkUCmwKbAkUCnAJFAkYCnAKcAkYCnQJGAkcCnQJHAkgCnQKdAkgCngJIAkkCngKeAkkCnwKfAkkCoAJJAkoCoAJKAksCoAKgAksCoQKhAksCogKiAksCowJLAkwCowJMAk0CowKjAk0CpAKkAk0CpQJNAk4CpQJOAk8CpQKlAk8CpgKmAk8CpwJPAlACpwKnAlACqAKoAlACqQJQAlECqQJRAlICqQKpAlICqgKqAlICqwJSAlMCqwKsAqsCrQKrAlMCrQKtAlMCrgJTAlQCrgJUAlUCrgKuAlUCrwJVAlYCrwKvAlYCsAJWAlcCsAJXAlgCsAKwAlgCsQKxAlgCsgJYAlkCsgKyAlkCswJZAloCswJaAlsCswKzAlsCtAJbAlwCtAK1ArQCtgK0AlwCtgJcAl0CtgJdAl4CtgK2Al4CtwJeAl8CtwK4AmACuQJgAmICuQJiAroCuQK5AroCuwK7AroCvAK8AroCvQK6AmICvQJjAmQCvgJkAmUCvgJnAmYCvQK9AmYCvwK/AmYCwALAAmYCwQJmAmgCwQLBAmgCwgJoAmoCwgJrAmwCwwLDAmwCxALEAmwCxQJsAm0CxQLGAscCyALIAscCyQLJAscCygJtAm4CywJuAm8CywLKAnACzAJwAnICzALMAnICzQJyAnMCzQJzAnUCzQLNAnUCzgJ1AnYCzgLOAnYCzwLPAnYC0AJ2AncC0ALQAncC0QLRAncC0gJ3AngC0gLSAngC0wLTAngC1AJ5AnoC1QLVAnoC1gJ6AnsC1gLXAtgC2QLZAtgC2gJ7AnwC2wLbAnwC3AJ8An0C3ALcAn0C3QJ9An4C3QLdAn4C3gJ+An8C3gJ/AoAC3gLeAoAC3wLfAoAC4AKAAoEC4AKBAoIC4ALhAuIC4wLiAuQC4wLjAuQC5QLkAoUC5QKFAoYC5QLlAoYC5gLmAoYC5wKGAocC5wKHAogC5wLnAogC6ALoAogC6QKIAokC6QLpAokC6gKJAooC6gLqAooC6wLrAooC7AKKAosC7AKLAowC7ALsAowC7QKMAmwB7QJsAWsB7QLuAu0C7wLtAmsB7wLvAmsB8AJrAWoB8ALxAvIC8wLzAvIC9AL0AvIC9QJqAWwB9gJsAY0C9gL2Ao0C9wKNAo4C9wL4AvkC+gL6AvkC+wL5ApAC+wKQApIC+wL7ApIC/AKSApMC/AL8ApMC/QKTApQC/QL9ApQC/gKUApUC/gKVApgC/gL+ApgC/wKZApoCAAMAA5oCAQOaApsCAQObApwCAQMBA5wCAgOcAp0CAgOdAp4CAgMCA54CAwMDA54CBAOeAp8CBAMEA58CBQOfAqACBQMFA6ACBgOgAqECBgMGA6ECBwOhAqICBwMHA6ICCAOiAqMCCAOjAqQCCAMIA6QCCQMJA6QCCgOkAqUCCgMKA6UCCwOlAqYCCwMLA6YCDAOmAqcCDAMMA6cCDQOnAqgCDQMNA6gCDgMOA6gCDwOoAqkCDwOpAqoCDwMPA6oCEAMQA6oCEQOqAqsCEQOrAqwCEQMSAxEDEwMRA6wCEwMTA6wCFAOsAq0CFAMUA60CFQOtAq4CFQOuAq8CFQMVA68CFgMXAxYDGAMYAxYDGQMWA68CGQMZA68CGgOvArACGgMaA7ACGwOwArECGwMbA7ECHAMcA7ECHQOxArICHQOyArMCHQMeAx0DHwMdA7MCHwOzArQCHwMgAyEDIgMhAyMDIgMiAyMDJAMkAyMDJQO1ArYCJgO2ArcCJgMlA7gCJwO4ArkCJwO5ArsCJwMoAycDKQMnA7sCKQMpA7sCKgO7ArwCKgMqA7wCKwO8Ar0CKwO9Ar8CKwO/AsACKwMrA8ACLAMsA8ACLQMtA8ACLgPAAsECLgMuA8ECLwPBAsICLwPCAjADLwMwAzEDLwMvAzEDMgMyAzEDMwMzAzEDNAMxAzADNAMwAzUDNAM2A8YCNwPGAsgCNwM3A8gCOAPIAskCOAM4A8kCOQPJAsoCOQPKAswCOQM5A8wCOgM6A8wCOwPMAs0COwM7A80CPAPNAs4CPAM8A84CPQPOAs8CPQM9A88CPgPPAtACPgPQAtECPgM+A9ECPwM/A9ECQAPRAtICQAPSAtMCQANAA9MCQQPTAtQCQQPUAtcCQQPXAtkCQQNBA9kCQgNCA9kCQwNEA0MDRQNDA9kCRQPZAtoCRQPaAkYDRQNFA0YDRwNGA0gDRwNIA0kDRwNHA0kDSgNKA0kDSwNJA0wDSwNLA0wDTQNOA08DUANPA+ECUAPhAuMCUANQA+MCUQNRA+MCUgPjAuUCUgPlAuYCUgNSA+YCUwNTA+YCVANUA+YCVQPmAucCVQPnAugCVQNVA+gCVgPoAukCVgNWA+kCVwNXA+kCWAPpAuoCWAPqAusCWANYA+sCWQPrAuwCWQNZA+wCWgPsAu0CWgNaA+0CWwPtAu4CWwNbA+4CXANcA+4CXQPuAu8CXQNdA+8CXgNfA2ADYQNgA/ECYQPxAvMCYQNhA/MCYgNiA/MCYwNjA/MCZAPzAvQCZANkA/QCZQNlA/QCZgP0AvUCZgP1AvgCZgP4AvoCZgNmA/oCZwP6AvsCZwP7AvwCZwNnA/wCaANoA/wCaQNpA/wCagP8Av0CagNqA/0CawP9Av4CawNrA/4CbAP+Av8CbANtAwADbgMAAwEDbgMBAwIDbgNuAwIDbwMCAwMDbwMDAwQDbwMEA3ADbwNxA3IDcwNzA3IDdAN0A3IDdQNwAwQDdgMEAwUDdgN2AwUDdwMFAwYDdwN3AwYDeAMGAwcDeAN4AwcDeQN5AwcDegMHAwgDegN6AwgDewMIAwkDewMJAwoDewN7AwoDfAMKAwsDfAMLAwwDfAN8AwwDfQMMAw0DfQN9Aw0DfgMNAw4DfgN+Aw4DfwOAA38DgQN/Aw4DgQMOAw8DgQOBAw8DggOCAw8DgwMPAxADgwMQAxEDgwMRAxIDgwODAxIDhAMSAxMDhAOEAxMDhQOFAxMDhgMTAxQDhgOGAxQDhwMUAxUDhwMVAxYDhwMWAxcDhwOHAxcDiAOIAxcDiQMXAxgDiQOJAxgDigMYAxkDigOLA4oDjAOKAxkDjAMZAxoDjAMaAxsDjAMbAxwDjAOMAxwDjQONAxwDjgOOAxwDjwMcAx0DjwMdAx4DjwOQA5EDkgOSA5EDkwORAyADkwMgAyIDkwOTAyIDlAMiAyQDlAOUAyQDlQMkAyUDlQMlAycDlQMnAygDlQOWA5UDlwOVAygDlwOXAygDmAMoAykDmAOYAykDmQMpAyoDmQOZAyoDmgMqAysDmgObA5oDnAOaAysDnAMrAywDnAOcAywDnQOdAywDngMsAy0DngMtAy4DngOeAy4DnwMuAy8DnwMvAzIDnwOfAzIDoAOgAzIDoQMyAzMDoQOiA6MDpAOjAzYDpAM2AzcDpAOkAzcDpQM3AzgDpQOmA6UDpwOlAzgDpwOnAzgDqAM4AzkDqAM5AzoDqAOoAzoDqQM6AzsDqQOpAzsDqgM7AzwDqgOqAzwDqwM8Az0DqwOrAz0DrAM9Az4DrAM+Az8DrAOsAz8DrQOtAz8DrgM/A0ADrgOuA0ADrwNAA0EDrwOvA0EDsANBA0IDsAOwA0IDsQNCA0MDsQNDA0QDsQOxA0QDsgOyA0QDswNEA0UDswNFA0cDswOzA0cDtANHA0oDtAO0A0oDtQNKA0sDtQO1A0sDtgNLA00DtgO2A00DtwNOA1ADuANQA1EDuAO4A1EDuQNRA1IDuQNSA1MDuQO5A1MDugO6A1MDuwNTA1QDuwO7A1QDvANUA1UDvANVA1YDvAO8A1YDvQNWA1cDvQO9A1cDvgNXA1gDvgO/A74DwAO+A1gDwANYA1kDwAPAA1kDwQNZA1oDwQNaA1sDwQPCA8EDwwPBA1sDwwNbA1wDwwPDA1wDxANcA10DxANdA8UDxAPEA8UDxgPFA10DxgPHA8gDyQPIA8YDyQPJA8YDygPGA10DygNdA14DygPLA8wDzQPMA18DzQNfA2EDzQPNA2EDzgNhA2IDzgPOA2IDzwPPA2ID0ANiA2MD0APRA9AD0gPQA2MD0gNjA2QD0gPSA2QD0wNkA2UD0wPTA2UD1ANlA2YD1ANmA2cD1APUA2cD1QNnA2gD1QPVA2gD1gNoA2kD1gPWA2kD1wNpA2oD1wPXA2oD2ANqA2sD2APYA2sD2QNrA2wD2QNsA9oD2QPaA3ED2QPZA3ED2wNxA3MD2wPbA3MD3APcA3MD3QNzA3QD3QPdA3QD3gPeA3QD3wN0A3UD3wPfA3UD4AN2A3cD4QPhA3cD4gN3A3gD4gN4A3kD4gPiA3kD4wPkA+MD5QPjA3kD5QN5A3oD5QPlA3oD5gN6A3sD5gN7A3wD5gN8A30D5gPmA30D5wPnA30D6AN9A34D6APoA34D6QN+A38D6QPpA38D6gN/A4AD6gPqA4AD6wPrA4AD7AOAA4ED7AOBA4ID7APsA4ID7QOCA4MD7QODA4QD7QPtA4QD7gOEA4UD7gPuA4UD7wPvA4UD8AOFA4YD8APwA4YD8QOGA4cD8QOHA4gD8QPxA4gD8gOIA4kD8gPyA4kD8wOJA4oD8wP0A/MD9QPzA4oD9QOKA4sD9QP1A4sD9gP2A4sD9wOLA4wD9wOMA40D9wP3A40D+AONA44D+AP5A/oD+wP6A5AD+wOQA5ID+wP7A5ID/AP8A5ID/QOSA5MD/QOTA5QD/QP9A5QD/gOUA5UD/gOVA5YD/gP+A5YD/wP/A5YDAASWA5cDAAQABJcDAQSXA5gDAQQBBJgDAgSYA5kDAgQCBJkDAwSZA5oDAwSaA5sDAwQDBJsDBAQEBJsDBQSbA5wDBQScA50DBQQGBAUEBwQFBJ0DBwSdA54DBwQHBJ4DCAQIBJ4DCQSeA58DCQSfA6ADCQQJBKADCgQKBKADCwSgA6EDCwSiAwwEDQQOBA0EDwQNBAwEDwQPBAwEEAQMBKIDEASiA6QDEAQQBKQDEQSkA6UDEQSlA6YDEQQRBKYDEgQSBKYDEwQTBKYDFASmA6cDFAQUBKcDFQSnA6gDFQQVBKgDFgSoA6kDFgSpA6oDFgQWBKoDFwQXBKoDGASqA6sDGAQZBBgEGgQYBKsDGgQaBKsDGwSrA6wDGwQbBKwDHASsA60DHAQcBK0DHQQdBK0DHgStA64DHgSuA68DHgQeBK8DHwSvA7ADHwQfBLADIASwA7EDIAQgBLEDIQSxA7IDIQQhBLIDIgQjBCIEJAQkBCIEJQQiBLIDJQSyA7MDJQSzA7QDJQS0A7UDJQQlBLUDJgS1A7YDJgQmBLYDJwS2A7cDJwQoBLgDKQS4A7kDKQQpBLkDKgS5A7oDKgQqBLoDKwQrBLoDLAS6A7sDLAS7A7wDLAQsBLwDLQQtBLwDLgS8A70DLgQuBL0DLwS9A74DLwQvBL4DMAS+A78DMAQwBL8DMQQxBL8DMgS/A8ADMgTAA8EDMgTBA8IDMgQyBMIDMwQzBMIDNATCA8MDNAQ0BMMDNQTDA8QDNQQ1BMQDNgTEA8YDNgQ2BMYDNwQ3BMYDOATGA8gDOATIA8cDOAQ4BMcDOQQ6BDkEOwQ5BMcDOwQ7BMcDPATHA8kDPAQ8BMkDPQQ+BMwDPwTMA8sDPwQ/BMsDQATLA80DQARABM0DQQTNA84DQQRCBEEEQwRBBM4DQwTOA88DQwRDBM8DRATPA9ADRAREBNADRQTQA9EDRQRGBEUERwRFBNEDRwRHBNEDSATRA9IDSARIBNIDSQTSA9MDSQRJBNMDSgRKBNMDSwTTA9QDSwTUA9UDSwRLBNUDTATVA9YDTARMBNYDTQRNBNYDTgTWA9cDTgROBNcDTwTXA9gDTwRPBNgDUATYA9kDUATZA9sDUATbA9wDUARQBNwDUQTcA90DUQRRBN0DUgTdA94DUgRSBN4DUwRTBN4DVARUBN4DVQTeA98DVQTfA+ADVQRWBFcEWARYBFcEWQRXBFoEWQThA+IDWwTiA+MDWwRZBFwEXQRcBF4EXQRfBGAEYQRiBOQDYwRjBOQDZATkA+UDZATlA+YDZATmA+cDZARkBOcDZQTnA+gDZQRlBOgDZgToA+kDZgTpA+oDZgRnBGYEaARmBOoDaARoBOoDaQTqA+sDaQRpBOsDagRqBOsDawTrA+wDawTsA+0DawTtA+4DawRrBO4DbARsBO4DbQTuA+8DbQRtBO8DbgTvA/ADbgTwA/EDbgRuBPEDbwRvBPEDcATxA/IDcATyA/MDcATzA/QDcARwBPQDcQRxBPQDcgT0A/UDcgRyBPUDcwT1A/YDcwR0BHUEdgR2BHUEdwR1BHgEdwR4BPkDdwR3BPkDeQT5A/sDeQT7A/wDeQR6BHkEewR5BPwDewR7BPwDfAT8A/0DfAR8BP0DfQT9A/4DfQT+A/8DfQR9BP8DfgT/AwAEfgR+BAAEfwR/BAAEgAQABAEEgAQBBAIEgASABAIEgQSBBAIEggQCBAMEggQDBAQEggSDBIIEhASCBAQEhASFBIQEhgSEBAQEhgQEBAUEhgSGBAUEhwQFBAYEhwSHBAYEiASJBIgEigSIBAYEigQGBAcEigQHBAgEigSKBAgEiwQIBAkEiwQJBAoEiwSMBIsEjQSLBAoEjQSNBAoEjgQKBAsEjgQLBI8EjgSOBI8EkASRBA4EkgQOBA8EkgSSBA8EkwSTBA8ElASUBA8ElQQPBBAElQQQBBEElQQRBBIElQQSBBMElQSVBBMElgSWBBMElwQTBBQElwSYBJcEmQSXBBQEmQQUBBUEmQQVBBYEmQQWBBcEmQSZBBcEmgQXBBgEmgQYBBkEmgSaBBkEmwScBJsEnQSbBBkEnQQZBBoEnQSdBBoEngSeBBoEnwQaBBsEnwQbBBwEnwSfBBwEoASgBBwEoQQcBB0EoQShBB0EogQdBB4EogSiBB4EowSjBB4EpAQeBB8EpAQfBCAEpASkBCAEpQSlBCAEpgQgBCEEpgQhBCIEpgQiBCMEpgSnBKYEqASmBCMEqASoBCMEqQQjBCQEqQSpBCQEqgQkBCUEqgQlBCYEqgSqBCYEqwQmBCcEqwSrBCcErAQoBCkErQStBCkErgQpBCoErgQqBCsErgSvBK4EsASuBCsEsASwBCsEsQQrBCwEsQQsBC0EsQSxBC0EsgSyBC0EswSzBC0EtAQtBC4EtAQuBC8EtAQvBDAEtAS0BDAEtQQwBDEEtQS1BDEEtgS2BDEEtwQxBDIEtwQyBDMEtwS3BDMEuAQzBDQEuAQ0BDUEuAS4BDUEuQQ1BDYEuQS5BDYEugQ2BDcEugS6BDcEuwQ3BDgEuwS7BDgEvAQ4BDkEvAQ5BDoEvAS8BDoEvQQ6BL4EvQS9BL4EvwTABL8EwQS/BL4EwQTCBMEEwwTBBL4EwwS+BDoEwwQ6BDsEwwTDBDsExAQ7BDwExATEBDwExQQ8BD0ExQQ/BEAExgTGBEAExwTHBEAEyARABEEEyARBBEIEyATIBEIEyQTJBEIEygRCBEMEygTKBEMEywRDBEQEywTLBEQEzAREBEUEzARFBEYEzATMBEYEzQTNBEYEzgRGBEcEzgTOBEcEzwTPBEcE0ARHBEgE0ATRBNAE0gTQBEgE0gRIBEkE0gTSBEkE0wTTBEkE1ARJBEoE1ARKBEsE1ATUBEsE1QRLBEwE1QTVBEwE1gRMBE0E1gTWBE0E1wRNBE4E1wTXBE4E2ATYBE4E2QROBE8E2QRPBFAE2QRQBFEE2QTZBFEE2gRRBFIE2gTbBNoE3ATaBFIE3ARSBFME3ARTBFQE3ATcBFQE3QTdBFQE3gTfBOAE4QTiBOME5ATlBOYE5wTmBFYE5wRWBFgE5wTnBFgE6ARYBFkE6ARZBF0E6ATpBOgE6gToBF0E6gRfBGEE6wTrBGEE7ATtBO4E7wTvBO4E8ARjBGQE8QRkBGUE8QRlBGYE8QTxBGYE8gRmBGcE8gTyBGcE8wT0BPUE9gT1BPcE9gT3BPgE9gT5BPYE+gT2BPgE+gT4BPsE+gT6BPsE/AT9BGoE/gRqBGsE/gRrBGwE/gT+BGwE/wT/BGwEAAVsBG0EAAUABW0EAQVtBG4EAQUBBW4EAgVuBG8EAgUCBW8EAwVvBHAEAwVwBHEEAwUDBXEEBAUEBXEEBQVxBHIEBQUFBXIEBgUGBXIEBwVyBHMEBwV0BHYECAUIBXYECQV2BHcECQUJBXcECgV3BHkECgV5BHoECgUKBXoECwULBXoEDAV6BHsEDAUMBXsEDQV7BHwEDQUNBXwEDgV8BH0EDgV9BH4EDgUOBX4EDwUQBQ8FEQUPBX4EEQV+BH8EEQURBX8EEgUSBX8EEwV/BIAEEwUTBYAEFAWABIEEFAUUBYEEFQWBBIIEFQWCBIMEFQUVBYMEFgWDBIQEFgUWBYQEFwWEBIUEFwUXBYUEGAUYBYUEGQWFBIYEGQWGBIcEGQUaBRkFGwUZBYcEGwWHBIgEGwUbBYgEHAWIBIkEHAUcBYkEHQWJBIoEHQWKBIsEHQWLBIwEHQUdBYwEHgUeBYwEHwWMBI0EHwWNBI4EHwUfBY4EIAWOBJAEIAUhBZEEIgWRBJIEIgUjBSIFJAUiBZIEJAWSBJMEJAUkBZMEJQWTBJQEJQUlBZQEJgWUBJUEJgWVBJYEJgUmBZYEJwWWBJcEJwWXBJgEJwUnBZgEKAUoBZgEKQWYBJkEKQWZBJoEKQUpBZoEKgWaBJsEKgUqBZsEKwWbBJwEKwUrBZwELAUtBSwFLgUuBSwFLwUsBZwELwWcBJ0ELwWdBJ4ELwUvBZ4EMAWeBJ8EMAWfBKAEMAUwBaAEMQWgBKEEMQUxBaEEMgWhBKIEMgUyBaIEMwUzBaIENAWiBKMENAWjBKQENAWkBKUENAU0BaUENQWlBKYENQWmBKcENQU1BacENgU2BacENwWnBKgENwU3BagEOAWoBKkEOAU4BakEOQU5BakEOgWpBKoEOgWqBKsEOgU6BasEOwWrBKwEOwWsBDwFOwU8BT0FOwU7BT0FPgU/BT4FQAU+BT0FQAWvBLAEQQVBBbAEQgWwBLEEQgWxBLIEQgVCBbIEQwVDBbIERAWyBLMERAWzBLQERAVEBbQERQW0BLUERQW1BLYERQVFBbYERgVGBbYERwW2BLcERwW3BLgERwVHBbgESAVIBbgESQVJBbgESgW4BLkESgW5BLoESgVKBboESwVLBboETAW6BLsETAW7BLwETAW8BL0ETAVMBb0ETQVNBb0ETgW9BL8ETgVOBb8ETwW/BMAETwVQBU8FUQVPBcAEUQVRBcAEUgVSBcAEUwXABMEEUwVTBcEEVAXBBMIEVAVUBcIEVQVVBcIEVgXCBMMEVgVWBcMEVwXDBMQEVwXEBMUEVwVYBcYEWQXGBMcEWQVaBccEWwXHBMgEWwXIBMkEWwVbBckEXAXJBMoEXAVcBcoEXQVdBcoEXgVfBcsEYAXLBMwEYAVgBcwEYQXMBM0EYQVhBc0EYgViBc0EYwXNBM4EYwVjBc4EZAXOBM8EZAVkBc8EZQXPBNAEZQXQBNEEZQVlBdEEZgVmBdEEZwXRBNIEZwXSBNMEZwVnBdMEaAXTBNQEaAXUBNUEaAXVBNYEaAVoBdYEaQVpBdYEagXWBNcEagVqBdcEawVrBdcEbAXXBNgEbAXYBNkEbAXZBNoEbAXaBNsEbAVsBdsEbQXbBNwEbQVtBdwEbgXcBN0EbgVvBXAFcQVwBeYEcQXmBOUEcQVxBeUEcgVyBeUEcwXlBOcEcwXnBOgEcwXoBOkEcwVzBekEdAXpBOoEdAV0BeoEdQV1BeoEdgV3BesEeAXrBOwEeAXvBPAEeQXwBHoFeQV5BXoFewV7BXoFfAV6BfQEfAX0BPYEfAV9BXwFfgV8BfYEfgX2BPkEfgV+BfkEfwV/BfkEgAX5BPoEgAX6BPwEgAWABfwEgQWCBYMFhAX9BP4EhQX+BP8EhQWGBYcFiAWIBYcFiQWHBYoFiQWJBYoFiwWKBYwFiwWLBYwFjQWMBY4FjQWNBY4FjwWOBZAFjwWQBZEFjwWPBZEFkgWRBZMFkgWTBZQFkgWSBZQFlQWVBZQFlgWUBZcFlgWWBZcFmAWYBZcFmQUIBQkFmgWaBQkFmwUJBQoFmwWbBQoFnAUKBQsFnAWcBQsFnQWdBQsFngULBQwFngUMBQ0FngUNBQ4FngUOBQ8FngWeBQ8FnwUPBRAFnwWfBRAFoAWgBRAFoQUQBREFoQURBRIFoQWhBRIFogWiBRIFowUSBRMFowUTBRQFowUUBRUFowWjBRUFpAUVBRYFpAWkBRYFpQWlBRYFpgUWBRcFpgWmBRcFpwUXBRgFpwWnBRgFqAUYBRkFqAUZBRoFqAWoBRoFqQWpBRoFqgUaBRsFqgUbBRwFqgWqBRwFqwWrBRwFrAUcBR0FrAUdBR4FrAWsBR4FrQUeBR8FrQUfBSAFrQWtBSAFrgWuBSAFrwUhBSIFsAUiBSMFsAWwBSMFsQWxBSMFsgUjBSQFsgWyBSQFswUkBSUFswWzBSUFtAW0BSUFtQUlBSYFtQUmBScFtQW1BScFtgUnBSgFtgW2BSgFtwUoBSkFtwUpBSoFtwW3BSoFuAUqBSsFuAW4BSsFuQW5BSsFugUrBSwFugUsBS0FugUtBbsFugW8BboFvQW6BbsFvQW9BbsFvgW7BS0FvgW+BS0FvwW/BS0FwAUtBS4FwAXABS4FwQUuBS8FwQUvBTAFwQUwBTEFwQXBBTEFwgXCBTEFwwUxBTIFwwXDBTIFxAUyBTMFxAXEBTMFxQXFBTMFxgUzBTQFxgU0BTUFxgU1BTYFxgXGBTYFxwU2BTcFxwXHBTcFyAU3BTgFyAXIBTgFyQU4BTkFyQXJBTkFygXKBTkFywU5BToFywU6BTsFywU7BT4FywU+BT8FywXLBT8FzAXMBT8FzQXNBT8FzgU/BUAFzgVBBUIFzwXPBUIF0AVCBUMF0AXQBUMF0QXRBUMF0gVDBUQF0gVEBUUF0gVFBUYF0gXSBUYF0wXTBUYF1AVGBUcF1AVHBUgF1AXUBUgF1QXVBUgF1gVIBUkF1gXWBUkF1wVJBUoF1wVKBUsF1wXXBUsF2AXYBUsF2QVLBUwF2QVMBU0F2QXZBU0F2gVNBU4F2gXaBU4F2wVOBU8F2wVPBVAF2wXbBVAF3AXdBd4F3wXfBd4F4AXeBdwF4QXgBeIF4wXcBVAF5AXkBVAF5QVQBVEF5QVRBVIF5QXlBVIF5gXnBeYF6AXmBVIF6AVSBVMF6AVTBVQF6AXoBVQF6QXqBekF6wXpBVQF6wVUBVUF6wXrBVUF7AXsBVUF7QVVBVYF7QVWBVcF7QXtBVcF7gVXBe8F7gVaBVsF8AVbBVwF8AXwBVwF8QXxBVwF8gVcBV0F8gXyBV0F8wX0BfUF9gX1BWAF9gVgBWEF9gVhBWIF9gX2BWIF9wX3BWIF+AX4BWIF+QViBWMF+QVjBfoF+QX5BfoF+wX7BfoF/AX9Bf4F/wX+BfwF/wX/BfwFAAb8BfoFAAYABvoFAQb6BWMFAQZjBWQFAQYBBmQFAgZkBWUFAgZlBWYFAgYCBmYFAwYDBmYFBAZmBWcFBAYEBmcFBQZnBWgFBQZoBWkFBQYFBmkFBgYGBmkFBwZpBWoFBwYIBgcGCQYHBmoFCQZqBWsFCQYJBmsFCgZrBWwFCgZsBW0FCgYKBm0FCwZtBW4FCwYMBg0GDgYNBm8FDgYOBm8FDwZvBXEFDwYPBnEFEAZxBXIFEAYQBnIFEQYSBhEGEwYRBnIFEwYTBnIFFAZyBXMFFAZzBXQFFAYUBnQFFQYVBnQFFgZ0BXUFFgYWBnUFFwZ1BXYFFwYXBnYFGAZ2BXkFGAZ5BXsFGAZ7BXwFGAZ8BX0FGAYYBn0FGQZ9BX4FGQYaBhsGHAZ+BX8FHQYeBh0GHwYdBn8FHwYfBn8FIAZ/BYAFIAaABYEFIAYgBoEFIQaBBSIGIQYhBiIGIwYiBiQGIwYlBogFJgaIBYkFJgaJBYsFJgYmBosFJwaLBY0FJwYnBo0FKAaNBY8FKAaPBZIFKAYoBpIFKQYpBpIFKgaSBZUFKgYqBpUFKwaVBZYFKwYrBpYFLAaWBZgFLAYtBiwGLgYsBpgFLgYuBpgFLwaYBZkFLwaaBZsFMAYwBpsFMQYxBpsFMgabBZwFMgYyBpwFMwacBZ0FMwYzBp0FNAadBZ4FNAaeBZ8FNAY0Bp8FNQafBaAFNQY1BqAFNgY2BqAFNwagBaEFNwY3BqEFOAahBaIFOAY5BjgGOgY4BqIFOgY6BqIFOwaiBaMFOwajBaQFOwY7BqQFPAakBaUFPAY8BqUFPQalBaYFPQamBacFPQY+Bj0GPwY9BqcFPwanBagFPwY/BqgFQAaoBakFQAZABqkFQQZBBqkFQgapBaoFQgaqBasFQgZDBkIGRAZCBqsFRAZEBqsFRQarBawFRQasBa0FRQZFBq0FRgatBa4FRgZGBq4FRwZHBq4FSAauBa8FSAZJBkoGSwZMBkgGTQZIBq8FTQZLBrAFTgawBbEFTgZOBrEFTwZQBk8GUQZPBrEFUQaxBbIFUQZRBrIFUgayBbMFUgazBbQFUgZTBlIGVAZSBrQFVAa0BbUFVAa1BbYFVAZUBrYFVQZVBrYFVga2BbcFVga3BbgFVgZWBrgFVwa4BbkFVwZXBrkFWAa5BboFWAa6BbwFWAZYBrwFWQa8Bb0FWQZZBr0FWgZaBr0FWwa9Bb4FWwZbBr4FXAa+Bb8FXAZcBr8FXQa/BcAFXQZdBsAFXgbABcEFXgZeBsEFXwbBBcIFXwZfBsIFYAbCBcMFYAbDBcQFYAZgBsQFYQbEBcUFYQZhBsUFYgbFBcYFYgbGBccFYgZiBscFYwZjBscFZAZkBscFZQbHBcgFZQbIBckFZQZlBskFZgbJBcoFZgZmBsoFZwZnBsoFaAbKBcsFaAbLBcwFaAZoBswFaQbMBc0FaQZpBs0FagZqBs0FawbNBc4FawbOBWwGawbQBdEFbQZtBtEFbgZuBtEFbwbRBdIFbwbSBdMFbwZvBtMFcAbTBdQFcAbUBdUFcAZwBtUFcQZxBtUFcgbVBdYFcgbWBdcFcgbXBdgFcgZyBtgFcwZzBtgFdAbYBdkFdAbZBdoFdAZ0BtoFdQbaBdsFdQbbBdwFdQZ2BnUGdwZ1BtwFdwbcBd4FdwZ3Bt4FeAbeBd0FeAZ4Bt0FeQZ5Bt0FegbdBd8FegZ6Bt8FewbfBeAFewZ7BuAFfAbgBeMFfAZ8BuMFfQbkBeUFfgZ+BuUFfwblBeYFfwbmBecFfwZ/BucFgAaABucFgQaBBucFggbnBegFggboBekFggaCBukFgwaDBukFhAbpBeoFhAZpAWcBhQaFBmcBhgZnAWUBhgaGBmUBhwaHBmUBiAZlAWQBiAaIBmQBiQaJBmQBigZkAWYBigaKBmYBiwZmAWgBiwaLBmgBjAZoAWkBjAbqBesFjQbrBewFjQaNBuwFjgbsBe0FjgbtBe4FjgbuBY8GjgaQBvEFkQaRBvEFkgbxBfIFkgbyBfMFkwb0BfYFkgb2BfcFkgaSBvcFlAb3BfgFlAaUBvgFlQaVBvgFlgb4BfkFlgb5BfsFlgb7BfwFlgaXBpYGmAaWBvwFmAb8Bf4FmAaYBv4FmQb+Bf0FmQaaBpkGmwaZBv0FmwabBv0FnAb9Bf8FnAacBv8FnQb/BQAGnQadBgAGngYABgEGngYBBgIGngaeBgIGnwYCBgMGnwafBgMGoAagBgMGoQYDBgQGoQYEBgUGoQYFBgYGoQahBgYGogYGBgcGogYHBggGogaiBggGowajBggGpAYIBgkGpAYJBgoGpAYKBgsGpAYNBgwGpQalBgwGpgamBgwGpwaoBqkGqgapBqsGqgarBqwGqgasBq0GqgYQBhEGrgauBhEGrwavBhEGsAYRBhIGsAawBhIGsQYSBhMGsQYTBhQGsQayBrMGtAazBrUGtAYVBhYGtga2BhYGtwa3BhYGuAYWBhcGuAYXBhgGuAa4BhgGuQYYBhkGuQa5BhkGugYaBhwGuwYdBh4Guga6Bh4GvAa8Bh4GvQa9Bh4GvgYeBh8GvgYfBiAGvga+BiAGvwYgBiEGvwa/BiEGwAYhBiMGwAYlBiYGwQbBBiYGwgbCBiYGwwYmBicGwwbDBicGxAYnBigGxAYoBikGxAbFBsQGxgbEBikGxgYpBioGxgbGBioGxwYqBisGxwbHBisGyAYrBiwGyAbIBiwGyQYsBi0GyQbJBi0GygYtBi4GygbKBi4GywYuBi8GywYvBswGywbLBswGzQbOBjEGzwYxBjIGzwYyBjMGzwbPBjMG0AYzBjQG0AY0BjUG0AbQBjUG0QY1BjYG0QbRBjYG0gbSBjYG0wY2BjcG0wbTBjcG1AY3BjgG1AY4BjkG1AbUBjkG1QY5BjoG1QbVBjoG1gY6BjsG1gY7BjwG1gbWBjwG1wbXBjwG2AY8Bj0G2AY9Bj4G2AbYBj4G2QbZBj4G2gY+Bj8G2gY/BkAG2gbaBkAG2wZABkEG2wbbBkEG3AZBBkIG3AZCBkMG3AbcBkMG3QZDBkQG3QbdBkQG3gZEBkUG3gZFBkYG3gbfBt4G4AbeBkYG4AZGBkcG4AbgBkcG4QZHBkgG4QZIBkwG4QbhBkwG4gbiBkwG4wZKBkkG5AblBuQG5gbmBuQG5wbkBkkG5wbnBkkG6AZJBksG6AZLBk4G6AZOBk8G6AboBk8G6QZPBlAG6QbpBlAG6gbqBlAG6wZQBlEG6wZRBlIG6wZSBlMG6wbrBlMG7AbsBlMG7QZTBlQG7QZUBlUG7QbtBlUG7gZVBlYG7gbvBu4G8AbuBlYG8AZWBlcG8AZXBlgG8AbwBlgG8QZYBlkG8QbxBlkG8gZZBloG8gbyBloG8wb0BvMG9QbzBloG9QZaBlsG9Qb1BlsG9gZbBlwG9gb2BlwG9wb3BlwG+AZcBl0G+Ab4Bl0G+Qb5Bl0G+gZdBl4G+gZeBl8G+gZfBmAG+gb6BmAG+wZgBmEG+wb7BmEG/Ab8BmEG/QZhBmIG/QZiBmMG/Qb9BmMG/gZjBmQG/gb/Bv4GAAf+BmQGAAdkBmUGAAdlBmYGAAcAB2YGAQdmBmcGAQcCBwEHAwcBB2cGAwdnBmgGAwdoBmkGAwcDB2kGBAdpBmoGBAcEB2oGBQcFB2oGBgdqBmsGBgdrBgcHBgcGBwcHCAcHBwkHCAcIBwkHCgdvBnAGCwcLB3AGDAdwBnEGDAcMB3EGDQcNB3EGDgdxBnIGDgdyBnMGDgcOB3MGDwdzBnQGDwd0BnUGDwd1BnYGDwcPB3YGEAd2BncGEAd3BngGEAcQB3gGEQd4BnkGEQcRB3kGEgd5BnoGEgcTBxIHFAcSB3oGFAcUBxUHFgcXB3sGGAd7BnwGGAcZBxoHGwd8Bn0GHAcbBx0HHgd+Bn8GHwd/BiAHHwchByAHIgcjByQHJQciByAHJQcgB38GJQd/BoAGJQclB4AGJgeABoEGJgcmB4EGJweBBoIGJweCBoMGJwcoBykHKgcpB4UGKgeFBoYGKgcqB4YGKweGBocGKwcrB4cGLAcsB4cGLQeHBogGLQctB4gGLgcuB4gGLweIBokGLwcwBzEHMgcxBzMHMgczBzQHMgcyBzQHNQc0BzYHNQc1BzYHNwc2BzgHNwc3BzgHOQc4B40GOQeNBo4GOQeQBpEGOgc6B5EGOwc7B5EGPAeRBpIGPAc8B5IGPQeSBpQGPQc9B5QGPgeUBpUGPgc+B5UGPweVBpYGPweWBpcGPwdABz8HQQc/B5cGQQdBB5cGQgeXBpgGQgeYBpkGQgdCB5kGQwdDB5kGRAeZBpoGRAeaBkUHRAdEB0UHRgdGB0UHRwdHB0UHSAdIB0UHSQdFB5oGSQeaBpsGSQdJB5sGSgebBpwGSgdKB5wGSwecBp0GSwedBp4GSwdLB54GTAeeBp8GTAdMB58GTQefBqAGTQdNB6AGTgdPB04HUAdOB6AGUAegBqEGUAehBqIGUAeiBqMGUAdQB6MGUQdRB6MGUgejBqQGUgelBqYGUwdTB6YGVAemBqcGVAdVB1QHVgdUB6cGVgdWB6cGVweoBqoGWAeuBq8GVwdXB68GWQevBrAGWQdZB7AGWgdaB7AGWwdbB7AGXAewBrEGXAeyBrQGXQe2BrcGXgdeB7cGXwdfB7cGYAe3BrgGYAdgB7gGYQe4BrkGYQdhB7kGYge5BroGYgdiB7oGYwe6BrwGYwdkB2UHZgdnB2gHaQdoB2oHaQdqB2sHaQdsB20HbgdtB28HbgduB28HcAdwB28HcQe+Br8GcgdyB78Gcwe/BsAGcwd0B8EGdQfBBsIGdQd1B8IGdgfCBsMGdgd2B8MGdwfDBsQGdwfEBsUGdwd3B8UGeAd4B8UGeQfFBsYGeQfGBscGeQd5B8cGegd6B8cGewfHBsgGewd7B8gGfAfIBskGfAd8B8kGfQfJBsoGfQd9B8oGfgd+B8oGfwfKBssGfwd/B8sGgAfLBs0GgAfOBs8GgQfPBtAGgQeBB9AGggfQBtEGggfRBtIGggeCB9IGgweDB9IGhAfSBtMGhAeEB9MGhQeFB9MGhgeGB9MGhwfTBtQGhwfUBtUGhweHB9UGiAfVBtYGiAfWBtcGiAeIB9cGiQeJB9cGigfXBtgGigfYBtkGigeLB4oHjAeKB9kGjAeMB9kGjQfZBtoGjQeNB9oGjgfaBtsGjgeOB9sGjwfbBtwGjwePB9wGkAfcBt0GkAeRB5AHkgeQB90GkgfdBt4GkgfeBt8GkgeSB98GkweTB98GlAffBuAGlAfgBuEGlAfhBuIGlAeUB+IGlQfiBuMGlQfjBpYHlQeVB5YHlweXB5YHmAeYB5YHmQeaB+UGmwflBuYGmwebB+YGnAfmBucGnAecB+cGnQfnBugGnQedB+gGngfoBukGngfpBuoGngeeB+oGnwfqBusGnwefB+sGoAfrBuwGoAegB+wGoQfsBu0GoQehB+0GogftBu4GogfuBu8GogeiB+8GowfvBvAGowfwBvEGowfxBvIGowejB/IGpAfyBvMGpAekB/MGpQfzBvQGpQelB/QGpgf0BqcHpgenB6gHpgemB6gHqQeqB6sHrAerB60HrAeuB8oArwfKAMwArwfMAB8BrwcfASABrwevByABsAewByABsQcgASEBsQchASMBsQexByMBsgcjASQBsgckAbMHsgeyB7MHtAe0B7MHtQezB7YHtQe2B7cHtQe1B7cHuAcpASsBuQe5BysBugctAS8Buwe8B7sHvQe7By8BvQcvAb4HvQe9B74HvwfABzEBwQcxATIBwQcyATMBwQfBBzMBwgczATQBwgfCBzQBwwc0ATUBwwfDBzUBxAc1ATYBxAc2ATcBxAfEBzcBxQc3ATgBxQfFBzgBxgc4ATkBxgfGBzkBxwfHBzkByAc5AToByAfIBzoByQc6ATsByQfKB8kHywfJBzsBywc7ATwBywc8AcwHywfNB84HzwfOB9AHzwfPB9AH0QfQB0AB0QdAAT8B0QfRBz8B0gfSBz8B0wc/AUEB0wdBAUUB0wdFAUcB0wfTB0cB1AdHAUgB1AdIAUkB1AdJAUwB1AfVB04B1gdOAU8B1gdPAVAB1gdQAdcH1gfWB9cH2AfZB1MB2gdTAVQB2gfaB1QB2wdVAVYB3AfcB1YB3QdXAVgB3gdYAVkB3gfeB1kB3wfgB+EH4gdZAVoB4wfkB+IH5QfiB1sB5QdbAV0B5QdhAWMB5gfnB6cH6AenB/QG6AfoB/QG6Qf0BvUG6QfpB/UG6gf1BvYG6gf2BvcG6gfqB/cG6wf3BvgG6wfsB+sH7QfrB/gG7Qf4BvkG7QftB/kG7gf5BvoG7gf6BvsG7gf7BvwG7gfuB/wG7wf8Bv0G7wfvB/0G8Af9Bv4G8Af+Bv8G8AfwB/8G8QfxB/8G8gf/BgAH8gcABwEH8gcBBwIH8gfyBwIH8wf0B/MH9QfzBwIH9QcCBwMH9QcDBwQH9Qf1BwQH9gcEBwUH9gf2BwUH9wcFBwYH9wcGBwgH9wf3BwgH+Af4BwgH+QcIBwoH+Qf5BwoH+gcLBwwH+wf7BwwH/AcMBw0H/Af8Bw0H/Qf9Bw0H/gcNBw4H/gcOBw8H/gf+Bw8H/wcPBxAH/wcQBwAI/wf/BwAIAQgBCAAIAggCCAAIAwgACBAHAwgQBxEHAwgDCBEHBAgECAUIBggFCBIHBggSBxMHBggHCAYICAgGCBMHCAgICBMHCQgTBxQHCQgUBxYHCQgKCAsIDAgNCBkHDggZBxsHDggbBx4HDggeByQHDggkByMHDggOCCMHDwgQCCMHEQgjByUHEQgRCCUHEgglByYHEggSCCYHEwgUCCgHFQgVCCgHFggoByoHFggqBysHFggWCCsHFwgXCCsHGAgrBywHGAgYCCwHGQgsBy0HGQgZCC0HGggaCC0HGwgtBy4HGwguBy8HGwgvBxwIGwgbCBwIHQgeCB8IIAggCB8IIQghCB8IIggiCB8IIwgkCCMIJQgjCB8IJQgfCB4IJQgeCCYIJQgnCCgIKQgoCCoIKQgrCCkILAgpCCoILAgsCCoILQguCC8IMAgvCDEIMAgxCDIIMAgwCDIIMwgzCDIINAg1CDYINwg3CDYIOAg4CDYIOQgnCCkIOggpCCsIOggrCCUIOgglCCYIOgg5CDsIPAg8CDsIPQgmCB4IPggeCCAIPgg+CCAIPwg/CCAIQAggCCEIQAghCEEIQAhCCEMIRAhECEMIRQhDCEYIRQhGCDEHRQgxBzAHRQhHCEgISQhJCEgISghKCEgISwgwBzIHTAgyBzUHTAhLCE0ITghOCE0ITwhNCFAITwhQCFEITwhSCFMITwhPCFMIVAhUCFMIVQg7BzwHVghWCDwHVwg8Bz0HVwhXCD0HWAg9Bz4HWAg+Bz8HWAg/B0AHWAhYCEAHWQhZCEAHWghAB0EHWghBB0IHWghaCEIHWwhCB0MHWwhbCEMHXAhDB0QHXAhdCEYHXgheCEYHXwhfCEYHYAhGB0cHYAhgCEcHYQhHB0gHYQhhCEgHYghiCEgHYwhIB0kHYwhjCEkHZAhJB0oHZAhkCEoHZQhKB0sHZQhlCEsHZghmCEsHZwhLB0wHZwhnCEwHaAhMB00HaAhNB04HaAhoCE4HaQhOB08HaQhpCE8HaghqCE8HawhPB1AHawhQB1EHawhsCG0IbghuCG0IbwhtCHAIbwhxCHIIcwhyCHQIcwhzCHQIdQh0CHYIdQh1CHYIdwhWB1cHeAh4CFcHeQhXB1kHeQh5CFkHeghZB1oHegh6CFoHewh7CFoHfAhaB1sHfAh8CFsHfQhbB1wHfQh9CFwHfgh/CIAIgQiACIIIgQiBCIIIgwhgB2EHhAiECGEHhQhhB2IHhQhiB2MHhQiFCGMHhghkB2YHhwiICGoHiQiJCGoHighqB2gHighoB2cHigiKCGcHiwiLCGcHjAhnB2kHjAhpB40IjAiMCI0IjghwB3EHjwiPCHEHkAhyB3MHkQiSCJMIlAiVCHQHlgh0B3UHlgh1B3YHlgiWCHYHlwh2B3cHlwiYCJcImQiXCHcHmQh3B3gHmQiZCHgHmgh4B3kHmgiaCHkHmwh5B3oHmwibCHoHnAicCHoHnQh6B3sHnQh7B3wHnQidCHwHngh8B30HngieCH0Hnwh9B34HnwifCH4HoAigCH4HoQh+B38HoQihCH8Hogh/B4AHogijCKQIpQikCIEHpQiBB4IHpQilCIIHpgiCB4MHpgimCIMHpwiDB4QHpwinCIQHqAiEB4UHqAiFB4YHqAioCIYHqQipCIYHqgiGB4cHqgiqCIcHqwiHB4gHqwirCIgHrAisCIgHrQiIB4kHrQitCIkHrgiJB4oHrgiKB4sHrgiuCIsHrwivCIsHsAixCLAIsgiwCIsHsgiLB4wHsgiyCIwHswiMB40HswiNB44HswizCI4HtAiOB48HtAi0CI8HtQiPB5AHtQiQB5EHtQi1CJEHtgi2CJEHtwi3CJEHuAiRB5IHuAiSB5MHuAi4CJMHuQiTB5QHuQiUB5UHuQiVB5cHuQi5CJcHugi6CJcHuwiXB5gHuwi8CLsIvQi7CJgHvQiYB5kHvQi9CJkHvgi+CJkHvwiaB5sHwAjACJsHwQjBCJsHwgibB5wHwgjCCJwHwwicB50HwwjDCJ0HxAidB54HxAieB58HxAjECJ8HxQjFCJ8HxgifB6AHxgjGCKAHxwigB6EHxwjHCKEHyAihB6IHyAiiB6MHyAjICKMHyQijB6QHyQjJCKQHygikB6UHygjKCKUHywjLCKUHzAilB6YHzAimB6kHzAjMCKkHzQiqB6wHzgjOCKwHzwisB9AIzwivB7AH0QjRCLAH0gjSCLAH0wiwB7EH0wixB7IH0wiyB7QH0wjTCLQH1Ai0B7UH1AjUCLUH1Qi1B7gH1QjVCLgH1gi4B9cI1gjWCNcI2Ai7B7wH2QjZCLwH2gjaCLwH2wi8B70H2wi9B78H2wjbCL8H3AjcCL8H3QjdCL8H3gjAB8EH3wjgCOEI4gjBB8IH4wjjCMIH5AjCB8MH5AjkCMMH5QjDB8QH5QjlCMQH5gjEB8UH5gjmCMUH5wjFB8YH5wjnCMYH6AjGB8cH6AjoCMcH6QjpCMcH6gjHB8gH6gjIB8kH6gjqCMkH6wjJB8oH6wjsCO0I7gjuCO0I7wjwCPEI8gjxCPMI8gjvCO0I9Aj0CO0I9Qj1CO0I9gjtCOwI9gj3CM4H9gjOB80H9gj2CM0H+AjNB88H+Aj4CM8H+QjPB9EH+QjRB9IH+Qj5CNIH+gjSB9MH+gj6CNMH+wjTB9QH+wjVB9YH/Aj9CP4I/wj/CP4IAAkACf4IAQnZB9oHAgkCCdoHAwnaB9sHAwkDCdsHBAncB90HBQndB+AHBQngB+IHBQniB+QHBQkECQYJBwkHCQYJCAkJCecHCgnnB+gHCgnoB+kHCgkKCekHCwnpB+oHCwnqB+sHCwnrB+wHCwkLCewHDAkMCewHDQkNCewHDgkOCewHDwnsB+0HDwntB+4HDwnuB+8HDwkPCe8HEAnvB/AHEAkQCfAHEQnwB/EHEQkRCfEHEgkSCfEHEwnxB/IHEwnyB/MHEwkTCfMHFAnzB/QHFAkUCfQHFQn0B/UHFQn1B/YHFQkVCfYHFgn2B/cHFgn3B/gHFgkXCRYJGAkWCfgHGAn4B/kHGAn5B/oHGAkYCfoHGQkaCRkJGwkZCfoHGwn6BxwJGwn8B/0HHQkdCf0HHgkeCf0HHwn9B/4HHwn+B/8HHwn/BwEIHwkfCQEIIAkBCAIIIAkgCQIIIQkCCAMIIQkDCAQIIQkhCQQIIgkECAYIIgkGCAcIIgkHCCMJIgkiCSMJJAkkCSMJJQkmCScJKAknCSkJKAkoCSkJKgkqCSkJKwkpCQgIKwkrCQgILAkICAkILAksCQkILQktCQkILgkJCC8JLgkuCS8JMAkNCA4IMQkOCA8IMQkyCTAJMwkwCTQJMwkzCTQJNQk0CREINQk1CREINgkRCBIINgkSCBMINgk2CRMINwkVCBYIOAk4CRYIOQkWCBcIOQkXCBgIOQk5CRgIOgkYCBkIOgk6CRkIOwkZCBoIOwk7CRoIPAkaCBsIPAkbCB0IPAk8CR0IPQkdCEEIPQk9CUEIPglBCCEIPgk+CSEIPwkhCCIIPwk/CSIIQAlBCUAJQglACSIIQgkiCCMIQgkjCCQIQglCCSQIQwlDCSQIRAkkCCUIRAklCCsIRAkrCCwIRAlECSwIRQksCC0IRQnGAEYJRwlGCUgJRwlICS8IRwkvCC4IRwlHCS4ISQlKCUkJSwlJCS4ISwkuCDAISwlLCTAITAkwCDMITAlMCTMITQlOCU8JUAlPCVEJUAlRCVIJUAlQCVIJUwk3CDgIVAlUCTgIVQlVCTgIVgk4CDkIVgk5CDwIVglWCTwIVwk8CD0IVwlYCVcJWQlXCT0IWQk9CFoJWQlZCVoJWwlaCVwJWwlcCV0JWwlbCV0JXgldCUcIXglHCEkIXgleCUkIXwlJCEoIXwlfCUoIYAlgCUoIYQlKCEsIYQlLCE4IYQlhCU4IYglOCE8IYglPCFQIYgliCVQIYwljCVQIZAlUCFUIZAlVCGUJZAlkCWUJZglXCFgIZwlnCVgIaAlYCFkIaAloCVkIaQlZCFoIaQlpCVoIaglqCVoIawlaCFsIawlbCFwIawlrCVwIbAleCF8IbQltCV8IbgluCV8IbwlfCHAJbwlvCXAJcQlwCXIJcQlxCXMJdAlzCXUJdAl0CXUJdgliCGMIdwl4CXcJeQl3CWMIeQljCGQIeQl5CWQIeglkCGUIegl7CXoJfAl6CWUIfAllCGYIfAl8CWYIfQl9CWYIfglmCGcIfglnCGgIfgloCGkIfgl/CYAJgQmACYIJgQmBCYIJgwmCCWwIgwlsCG4IgwmDCW4IhAluCG8IhAmFCXMIhglzCHUIhgmHCYgJiQmICYoJiQmJCYoJiwmKCXgIiwmLCXgIjAl4CHkIjAl5CHoIjAl6CHsIjAmMCXsIjQmOCY0JjwmNCXsIjwl7CHwIjwmPCXwIkAl8CH0IkAmQCX0IkQl9CH4IkQmRCX4Ikgl+CJMJkgmUCZUJlgmVCZcJlgmSCYgImAmICIkImAmYCYkImQmaCZsJnAmdCZ4JnwmeCaAJnwmhCaIJowmiCaQJowmjCaQJpQmmCYsIpwmLCIwIpwmnCYwIqAmMCI4IqAmOCKkJqAmSCJQIqgmoCasJrAmtCZUIrgmVCJYIrgmWCJcIrgmXCJgIrgmuCZgIrwmvCZgIsAmYCJkIsAmZCJoIsAmwCZoIsQmxCZoIsgmaCJsIsgmyCZsIswmbCJwIswmzCZwItAmcCJ0ItAm1CbQJtgm0CZ0ItgmdCJ4Itgm2CZ4ItwmeCJ8Itwm3CZ8IuAm4CZ8IuQmfCKAIuQm5CaAIugmgCKEIugmhCKIIugmiCLsJugm8CboJvQm6CbsJvQm+CaMIvwmjCKUIvwmlCKYIvwm/CaYIwAmmCKcIwAnACacIwQmnCKgIwQnBCagIwgmoCKkIwgnCCakIwwnDCakIxAmpCKoIxAnECaoIxQmqCKsIxQmrCKwIxQnFCawIxgnHCcYJyAnGCawIyAmsCK0IyAmtCK4IyAmuCK8IyAnICa8IyQmvCLAIyQnJCbAIygnKCbAIywmwCLEIywnLCbEIzAmxCLIIzAnMCbIIzQnNCbIIzgmyCLMIzgmzCLQIzgnOCbQIzwm0CLUIzwm1CLYIzwnPCbYI0AnQCbYI0Qm2CLcI0QnRCbcI0gm3CLgI0gm4CLkI0gm5CLoI0gnSCboI0wm6CLsI0wm7CLwI0wnTCbwI1AnUCbwI1QnVCbwI1gm8CL0I1gnWCb0I1wm9CL4I1wnXCb4I2Am+CL8I2AnZCcAI2gnACMEI2gnBCMII2gnbCdoJ3AnaCcII3AncCcII3QnCCMMI3QndCcMI3gnDCMQI3gneCcQI3wnfCcQI4AnECMUI4AnFCMYI4AngCcYI4QnGCMcI4QniCeEJ4wnhCccI4wnHCMgI4wnjCcgI5AnICMkI5AnkCckI5QnJCMoI5QnlCcoI5gnKCMsI5gnmCcsI5wnLCMwI5wnMCM0I5wnOCM8I6AnoCc8I6QnPCOoJ6QnpCeoJ6wnSCNMI7AnTCNQI7AnsCdQI7QntCdQI7gnUCNUI7gnVCNYI7gnWCNgI7gnuCdgI7wnwCdkI8QnZCNoI8QnxCdoI8gnaCNsI8gnbCNwI8gnyCdwI8wnzCdwI9AncCN0I9An0Cd0I9QndCN4I9QngCOII9gn2CeII9wnjCOQI+An4CeQI+QnkCOUI+Qn5CeUI+gnlCOYI+gn6CeYI+wnmCOcI+wn7CecI/AnnCOgI/An9CfwJ/gn8CegI/gn+CegI/wnoCOkI/wn/CekIAArpCOoIAArqCOsIAAruCO8IAQoBCu8IAgrzCPEIAwoDCvEIBArxCPAIBAoECvAIBQoFCvAIBgoGCvAIBwrwCPIIBwoICgkKCgoJCgsKCgoKCgsKDAoMCgsKDQr1CPYIDgr2CPgIDgr4CPkIDgoOCvkIDwr5CPoIDwr6CPsIDwr/CAAJEAoQCgAJEQoRCgAJEgoTCgIJFAoUCgIJFQoCCQMJFQoDCQQJFQoECQcJFQoVCgcJFgoXChgKGQoHCQgJGgoZCgoJGwoKCQsJGwoLCQwJGwobCgwJHAoMCQ0JHAocCg0JHQoNCQ4JHQodCg4JHgoOCQ8JHgoPCRAJHgoQCREJHgoRCRIJHgoeChIJHwofChIJIAoSCRMJIAoTCRQJIAogChQJIQohChQJIgoUCRUJIgoiChUJIwoVCRYJIwoWCRcJIwojChcJJAokChcJJQoXCRgJJQoYCRkJJQolChkJJgoZCRoJJgomChoJJwooCh0JKQodCR4JKQopCh4JKgoeCR8JKgoqCh8JKwofCSAJKworCiAJLAogCSEJLAohCSIJLQotCiIJLgoiCSQJLwovCiQJMAoxCiQJMgokCSUJMgozCjQKNQo2CigJNwooCSoJNwo3CioJOAoqCSsJOAo4CisJOQorCSwJOQosCS0JOQo5Ci0JOgotCS4JOgo6Ci4JOwouCTAJOwowCTIJOwo8Cj0KPgo/CkAKQQpCCkMKRApFCjUJQQo1CTYJQQpBCjYJRgo2CTcJRgo3CUcKRgpGCkcKSApJCkgKSgpICkcKSgo5CToJSwpLCjoJTAo6CTsJTApMCjsJTQo7CTwJTQo8CT0JTQo9CT4JTQpNCj4JTgo+CT8JTgo/CUAJTgpOCkAJTwpACUEJTwpPCkEJUApQCkEJUQpBCUIJUQpCCUMJUQpRCkMJUgpDCUQJUgpECUUJUgpSCkUJUwpICUYJVApUCkYJVQpGCcYAVQrGAMQAVQpVCsQAVgrCAMAAVwpXCsAAWArAAL4AWAq+AL8AWApYCr8AWQpZCr8AWgpaCr8AWwq/AL0AWwpbCr0AXApcCr0AXQpeCl8KYAphCmIKYwpjCmIKZAq8AL4AZQq+AMEAZQpmCmcKaApnCsUAaApoCsUAaQrFAMYAaQrGAEcJaQpHCUkJaQppCkkJagpJCUoJagpqCkoJawprCkoJbApKCUsJbApLCUwJbApsCkwJbQpMCU0JbQpPCU4JbgpuCk4JbwpvCk4JcApxCnIKcwp0CnAKdQpwCk4JdQp1Ck4JdgpOCVAJdgp2ClAJdwpQCVMJdwpUCVUJeAp4ClUJeQp5ClUJegpVCVYJegpWCVcJegpXCVgJegp6ClgJewp7ClgJfApYCVkJfAp9CnwKfgp8ClkJfgpZCVsJfgp+ClsJfwpbCV4Jfwp/Cl4JgApeCV8JgAqACl8JgQpfCWAJgQqBCmAJggpgCWEJggqCCmEJgwphCWIJgwqDCmIJhApiCWMJhAqFCoQKhgqECmMJhgpjCWQJhgqGCmQJhwpkCWYJhwpmCYgKhwqHCogKiQpoCWkJigqKCmkJiwqLCmkJjAqMCmkJjQppCWoJjQqNCmoJjgpqCWsJjgqOCmsJjwprCWwJjwqQCpEKkgqTCm4JlAqUCm4JlQpuCW8JlQqWCpUKlwqVCm8JlwpvCXEJmApxCXQJmAqYCnQJmQqZCnQJmgp0CXYJmgp2CZsKmgqaCpsKnAp4CXkJnQqeCnkJnwp5CXoJnwp6CXsJnwqfCnsJoAqhCqIKowqjCqIKpAqiCqUKpAqlCqYKpAqkCqYKpwqmCn8Jpwp/CYEJpwqnCoEJqAqoCoEJqQqBCYMJqQqpCoMJqgqDCYQJqgqqCoQJqwqFCYYJrAqrCogJrQqICYcJrQqtCocJrgquCocJrwqHCYkJrwqJCYsJrwqvCosJsAqLCYwJsAqwCowJsQqMCY0JsQqNCY4JsQqxCo4JsgqyCo4JswqOCY8JswqzCo8JtAqPCZAJtAq0CpAJtQqQCZEJtQqRCZIJtQqSCZgJtQq1CpgJtgq2CpgJtwqYCZkJtwq3CpkJuAq4CpkJuQqaCZwJugqeCZ0JuQqdCbsKuQq5CrsKvAq8CrsKvQq9CrsKvgq7Cp0JvgqdCZ8Jvgq+Cp8JvwqjCaUJwAq/CqYJwQrBCqYJwgqmCacJwgrCCqcJwwqnCagJwwqoCawJwwrDCqwJxAqtCa4JxQquCa8JxQrFCq8JxgrGCq8JxwqvCbAJxwqwCbEJxwrICscKyQrHCrEJyQqxCbIJyQrJCrIJygrKCrIJywqyCbMJywqzCbQJywq0CbUJywrLCrUJzAq1CbYJzArMCrYJzQq2CbcJzQq3CbgJzQrNCrgJzgrOCrgJzwq4CbkJzwrPCrkJ0Aq5CboJ0Aq6CbwJ0ArQCrwJ0QrRCrwJ0grSCrwJ0wq8Cb0J0wq+Cb8J1ArUCr8J1Qq/CcAJ1QrVCsAJ1grWCsAJ1wrACcEJ1wrXCsEJ2ArBCcIJ2ArYCsIJ2QrCCcMJ2QrZCsMJ2grDCcQJ2grECcUJ2grFCcYJ2graCsYJ2wrbCsYJ3ArGCccJ3ArcCscJ3QrdCscJ3grHCcgJ3grICckJ3grJCcoJ3greCsoJ3wrfCsoJ4ArKCcsJ4ArLCcwJ4ArgCswJ4QrhCswJ4grMCc0J4griCs0J4wrNCc4J4wrOCc8J4wrPCdAJ4wrjCtAJ5ArkCtAJ5QrQCdEJ5QrlCtEJ5grRCdIJ5grSCdMJ5grTCdQJ5grmCtQJ5wrUCdUJ5wrnCtUJ6ArVCdYJ6AroCtYJ6QrpCtYJ6grWCdcJ6grXCdgJ6grrCuwK7QrsCtkJ7QrZCdoJ7QraCdsJ7QrtCtsJ7gruCtsJ7wrbCdwJ7wrvCtwJ8ArwCtwJ8QrcCd0J8QrxCt0J8grdCd4J8greCd8J8gryCt8J8wrzCt8J9ArfCeAJ9ArgCeEJ9ArhCeIJ9Ar0CuIJ9Qr1CuIJ9griCeMJ9grjCeQJ9grkCeUJ9gr2CuUJ9wrlCeYJ9wr3CuYJ+ArmCecJ+AroCekJ+Qr4CvoK+wrpCesJ/Ar8CusJ/QrrCf4K/Qr9Cv4K/woACwELAgvtCe4JAwvuCe8JAwsEC/AJBQsFC/AJBgvwCfEJBgsGC/EJBwvxCfIJBwvyCfMJBwsHC/MJCAsIC/MJCQvzCfQJCQsKCwkLCwsJC/QJCwsLC/QJDAv0CfUJDAv2CfcJDQsNC/cJDgsPC/gJEAv4CfkJEAsQC/kJEQv5CfoJEQsRC/oJEgv6CfsJEgsSC/sJEwv7CfwJEwv8Cf0JEwsTC/0JFAsUC/0JFQsVC/0JFgv9Cf4JFgv+Cf8JFgsWC/8JFwv/CQAKFwsAChgLFwsXCxgLGQsZCxgLGgsbCwMKHAsDCgQKHAscCwQKHQsECgUKHQseCx0LHwsdCwUKHwsFCgYKHwsgCyELIgsiCyELIwshCwgKIwsICgoKIwsjCwoKJAskCwoKJQsKCgwKJQslCwwKJgsmCwwKJwsMCg0KJwsNChAKJwsQChEKJwsnCxEKKAsRChIKKAsoCxIKKQsUChUKKgspCysLLAsVChYKLQssCxcKLgsXChkKLgsZChsKLgsuCxsKLwsbChwKLwsvCxwKMAscCh0KMAswCx0KMQsxCx0KMgsdCh4KMgsyCx4KMwseCh8KMwszCx8KNAsfCiAKNAsgCiEKNAs0CyEKNQs1CyEKNgshCiIKNgs2CyIKNws3CyIKOAsiCiMKOAs4CyMKOQsjCiQKOQs5CyQKOgskCiUKOgslCiYKOgs6CyYKOwsmCicKOws8CykKPQspCioKPQsqCisKPQs9CysKPgs+CysKPwsrCiwKPwtAC0ELPws/C0ELQgtDC0ILRAtCC0ELRAtFC0YLRwtIC0kLSgtJC0sLSgtMCzMKTQszCjUKTQtNCzUKTgtOCzUKTwtQC1ELTwtPC1ELUgtTC1QLVQtSC1YLVwtXC1YLWAtZCzoKWgs6CjsKWgtbC1wLXQtdC1wLXgtcCz8KXgtfC14LYAteCz8KYAs/CkEKYAtgC0EKYQtBCkYKYQtGCkgKYQthC0gKYgtICkkKYgtiC0kKYwtjC0kKZAtJCkoKZAtLCkwKZQtlC0wKZgtMCk0KZgtmC00KZwtNCk4KZwtOCk8KZwtnC08KaAtPClAKaAtpC2gLagtoC1AKagtqC1AKawtQClEKawtrC1EKbAtRClIKbAtsC1IKbQtSClMKbQtuC1QKbwtUClUKbwtvC1UKcAtVClYKcAtxC1cKcgtXClgKcgtYClkKcgtyC1kKcwtZCloKcwtzC1oKdAtaClsKdAtbClwKdAt1C3YLdwt4C3kLegt5C2EKegt6C2EKewthCmMKewt7C2MKfAt8C2MKfQt+C2YKfwtmCmgKfwt/C2gKgAuAC2gKgQtoCmkKgQtpCmoKgQtqCmsKgQuBC2sKgguCC2sKgwuDC2sKhAtrCmwKhAtsCm0KhAuEC20KhQtuCm8KhguGC28KhwtvCnAKhwuHC3AKiAtwCokLiAuIC4kLiguJC4sLiguKC4sLjAu7ALkAjQuNC7kAjguOC7kAjwu5ALgAjwuPC7gAkAuQC7gAkQu4ALoAkQuRC7oAkgu6ALsAkgu7AJMLkgtxCnMKlAuUC3MKlQuVC3MKlgt0CnUKlwuXC3UKmAt1CnYKmAt2CncKmAuYC3cKmQt4CnkKmguaC3kKmwt5CnoKmwt6CnsKmwubC3sKnAt7CnwKnAucC3wKnQt8Cn0KnQudC30KngufC54LoAueC30KoAt9Cn4KoAt+Cn8KoAt/CoAKoAugC4AKoQuACoEKoQuhC4EKoguiC4EKowuBCoIKowuCCoMKowujC4MKpAuDCoQKpAuECoUKpAukC4UKpQumC6ULpwulC4UKpwuFCoYKpwuGCocKpwuHCokKpwuJCqgLpwunC6gLqQuoC6oLqQupC6oLqwuMCo0KrAusC40KrQuNCo4KrQuOCo8KrQutC5MKrguTCpQKrguuC5QKrwuwC7ELsguxC7MLsguzC7QLsgu1C5UKtgu2C5UKtwuVCpYKtwu3C5YKuAuWCpcKuAuXCrkLuAu4C7kLugu7C7oLvAu6C7kLvAuZCpoKvQu9C5oKvgu+C5oKvwuaCpwKvwu/C5wKwAueCp8KwQufCqAKwQvCC6EKwwuhCqMKwwvDC6MKxAujCqQKxAvEC6QKxQvFC6QKxgukCqcKxgunCqgKxgvGC6gKxwuoCqkKxwvHC6kKyAupCqoKyAuqCqsKyAurCq0KyAvIC60KyQvJC60KygutCq4KygvKC64KywvLC64KzAuuCq8KzAuvCrAKzAuwCrEKzAvMC7EKzQuxCrIKzQvNC7IKzguyCrMKzgvOC7MKzwvPC7MK0AuzCrQK0Au0CrUK0Au1CrYK0AvQC7YK0Qu2CrcK0Qu3CrgK0QvRC7gK0gvSC7gK0wu4CrkK0wu5CrwK0wvTC7wK1AvUC7wK1Qu8Cr0K1QvVC70K1gu9Cr4K1gu+Cr8K1gvWC78K1wu/CsEK1wvXC8EK2AvYC8EK2QvBCsIK2QvCCsMK2QvZC8MK2gvDCsQK2gvFCsYK2wvcC9sL3QvbC8YK3QvGCscK3QvHCsgK3QvdC8gK3gveC8gK3wvICskK3wvJCsoK3wvfC8oK4AvgC8oK4QvKCssK4QvhC8sK4gvLCswK4gvMCs0K4gviC80K4wvNCs4K4wvjC84K5AvkC84K5QvlC84K5gvOCs8K5gvPCtAK5gvQCtEK5gvmC9EK5wvnC9EK6AvRCtIK6AvoC9IK6QvSCtMK6QvTCuoL6QvqC+sL6QvpC+sL7AvWCtcK7QvtC9cK7gvXCtgK7gvuC9gK7wvYCtkK7wvvC9kK8AvZCtoK8AvaCtsK8AvwC9sK8QvbCtwK8QvcCt0K8QvxC90K8gvyC90K8wvzC90K9AvdCt4K9AveCt8K9Av0C98K9Qv1C98K9gvfCuAK9gv2C+AK9wvgCuEK9wv3C+EK+AvhCuIK+Av4C+IK+Qv5C+IK+gviCuMK+gvjCuQK+gv6C+QK+wvkCuUK+wv7C+UK/AvlCuYK/AvmCucK/Av8C+cK/Qv9C+cK/gvnCugK/gv+C+gK/wv/C+gKAAzoCukKAAwADOkKAQzpCuoKAQzqCgIMAQwBDAIMAwwDDAIMBAwFDOsKBgzrCu0KBgztCu4KBgwGDO4KBwwHDO4KCAzuCu8KCAwJDAoMCwwKDAgMCwwIDO8KCwzvCvAKCwwLDPAKDAzwCvEKDAwMDPEKDQzxCvIKDQzyCvMKDQwNDPMKDgwODPMKDwzzCvQKDwz0CvUKDwwPDPUKEAwQDPUKEQz1CvYKEQwRDPYKEgz2CvcKEgz3CvgKEgwSDPgKEwz4CvsKEwz8Cv0KFAwVDBYMFwwXDBYMGAwYDBYMGQwWDBoMGQwZDBoMGwwECwULHAwcDAULHQwdDAULHgwFCwYLHgwGCwcLHgwHCwgLHgweDAgLHwwfDAgLIAwICwkLIAwgDAkLIQwJCwoLIQwhDAoLIgwKCwsLIgwjDCQMJQwlDCQMJgwNCw4LJwwnDA4LKAwPCxALKQwpDBALKgwQCxELKgwqDBELKwwRCxILKwwSCywMKwwtDCsMLgwrDCwMLgwuDCwMLwwsDBILLwwSCxMLLwwTCxQLLwwvDBQLMAwwDBQLMQwUCxULMQwxDBULMgwyDBULMwwVCxYLMwwWCxcLMwwXCxkLMwwzDBkLNAw1DDYMNww4DDkMOgw7DBsLPAwbCxwLPAwcCx0LPAwdCx4LPAw9DD4MPww/DD4MQAw+DEEMQAwgCyILQgxCDCILQwxDDCILRAwiCyMLRAwjCyQLRAxEDCQLRQxFDCQLRgwkCyULRgwlCyYLRgxGDCYLRwwmCycLRwwnCygLRwxHDCgLSAwoCykLSAwpCywLSAxIDCwLSQwsCy4LSQwuCy8LSQxJDC8LSgxKDC8LSwwvCzALSwwwCzELSwxLDDELTAxMDDELTQwxCzILTQwyCzMLTQxNDDMLTgwzCzQLTgxODDQLTwxPDDQLUAw0CzULUAxQDDULUQw1CzYLUQw2CzcLUQxRDDcLUgxSDDcLUww3CzgLUww4CzkLUwxTDDkLVAxUDDkLVQw5CzoLVQxVDDoLVgw6CzsLVgxXDDwLWAw8Cz0LWAw9Cz4LWAxYDD4LWQw+Cz8LWQw/C0ILWQxZDEILWgxCC0MLWwxaDFwMXQxdDFwMXgxcDEgLXgxIC0oLXgxeDEoLXwxfDEoLYAxKC00LYAxNC04LYAxgDE4LYQxOC08LYQxhDE8LYgxPC1ILYgxiDFILYwxSC1cLYwxjDFcLZAxXC1sLZAxbC10LZAxkDF0LZQxdC14LZQxeC18LZQxlDF8LZgxmDF8LZwxfC2ALZwxgC2ELZwxhC2ILZwxnDGILaAxiC2MLaAxoDGMLaQxpDGMLagxjC2QLagxlC2YLawxrDGYLbAxmC2cLbAxnC2gLbAxoC2kLbAxsDGkLbQxtDGkLbgxpC2oLbgxuDGoLbwxqC2sLbwxvDGsLcAxrC2wLcAxsC20LcAxwDG0LcQxuC28LcgxyDG8LcwxzDG8LdAxvC3ALdAxxC3ILdQxyC3MLdQx1DHMLdgx2DHMLdwxzC3QLeAx5DHoMewx6DHwMewx7DHwMfQx8DHoLfQx6C3sLfQx9DHsLfgx7C3wLfgx+DHwLfwx8C30Lfwx9C4AMfwyAC4ELgQyBC4ILgQx/DIIMgwyEDIILhQyCC4MLhQyFDIMLhgyDC4QLhgyGDIQLhwyEC4ULhwyIDIYLiQyJDIYLigyGC4cLigyKDIcLiwyHC4gLiwyIC4oLiwyLDIoLjAyKC4wLjAyMDIwLjQyMC44MjQyNDI4MjwyOC48LkAyQDI8LkQyPC5ALkQyRDJALkgySDJALkwyQC5ELkwyTDJELlAyRC5ILlAySC5UMlAyWDJULlwyXDJULmAyVC5YLmAyXC5gLmQyaDJkMmwyZDJgLmwyYC5kLmwycDJoLnQyaC5sLnQybC5wLnQydDJwLngyeDJwLnwycC50LnwydC54LnwyfDJ4LoAyeC58LoAygDJ8LoQyiDKEMowyhDJ8LowyfC6ALowygC6ELowyjDKELpAyhC6ILpAykDKILpQyiC6MLpQylDKMLpgyjC6QLpgykC6ULpgymDKULpwylC6YLpwynDKYLqAyoDKYLqQymC6cLqQynC6kLqQypDKkLqgypC6sLqgyqDKsLqwysC60LrAytC64LrAysDK4LrQyuC68LrQyxC7ALrgytDK8MsAyxDLIMswyyDLULswy1C7YLswyzDLYLtAy2C7cLtAy0DLcLtQy3C7gLtQy1DLgLtgy4C7oLtgy2DLoLtwy6C7sLtwy3DLsLuAy4DLsLuQy7C7wLuQy6DLsMuQy5DLsMvAy+C78LvQy9DL8Lvgy/C8ALvgy/DL4MwAy+DMALwAzBDMIMwwzEDMMLxQzDC8QLxQzFDMQLxgzEC8ULxgzGDMULxwzFC8YLxwzHDMYLyAzGC8cLyAzIDMcLyQzHC8gLyQzIC8kLyQzKDMkMywzJDMkLywzJC8oLywzLDMoLzAzKC8sLzAzMDMsLzQzLC8wLzQzMC80LzQzNDM0LzgzODM0LzwzNC84LzwzOC88LzwzPDM8L0AzPC9AL0AzQC9EL0AzQDNEL0QzRDNEL0gzRC9IL0gzSDNIL0wzSC9ML0wzTC9QL0wzTDNQL1AzUC9UL1AzUDNUL1QzWDNUM1wzVDNUL1wzVC9YL1wzWC9cL1wzXDNcL2AzXC9gL2AzYDNgL2QzYC9kL2QzZC9oL2QzbC9wL2gzaDNwL2wzbDNwL3AzcC90L3AzdC94L3AzcDN4L3QzeC98L3QzfC+AL3QzdDOAL3gzeDOAL3wzfDOAL4AzgC+EL4AzgDOEL4QzhC+IL4QziC+ML4QzhDOML4gzjC+QL4gziDOQL4wzjDOQL5AzkC+UL5AzkDOUL5QzlDOUL5gzlC+YL5gzmC+cL5gzmDOcL5wznC+gL5wzoDOcM6QznDOgL6QzoC+kL6QzpC+wL6QzpDOwL6gztC+4L6wzrDO4L7AzuC+8L7AzsDO8L7QzvC/AL7QzuDO0M7wztDPAL7wzwC/EL7wzxC/IL7wzvDPIL8AzyC/ML8AzxDPAM8gzwDPML8gzzC/QL8gz0C/UL8gzyDPUL8wzzDPUL9Az1C/YL9Az0DPYL9Qz2C/cL9Qz3C/gL9Qz1DPgL9gz2DPgL9wz4C/kL9wz3DPkL+Az5C/oL+Az6C/sL+Az4DPsL+Qz7C/wL+Qz8C/0L+Qz5DP0L+gz6DP0L+wz9C/4L+wz+C/8L+wz7DP8L/Az/CwAM/Az8DAAM/QwADAEM/QwBDAMM/Qz9DAMM/gwDDAQM/gwEDP8M/gz+DP8MAA0ADf8MAQ0CDQMNBA0DDQUMBA0FDAYMBA0GDAcMBA0EDQcMBQ0FDQcMBg0HDAgMBg0IDAoMBg0GDQoMBw0KDAkMBw0HDQkMCA0IDQkMCQ0JDAsMCQ0JDQsMCg0LDAwMCg0KDQwMCw0MDA0MCw0NDA4MCw0LDQ4MDA0ODA8MDA0PDBAMDA0MDRAMDQ0QDBEMDQ0NDREMDg0RDBIMDg0ODRIMDw0SDBMMDw0TDBANDw0PDRANEQ0YDBkMEg0SDRkMEw0ZDBsMEw0TDRsMFA0bDBUNFA0UDRUNFg0dDB4MFw0eDB8MFw0XDR8MGA0YDR8MGQ0fDCAMGQ0ZDSAMGg0gDCEMGg0aDSEMGw0hDCIMGw0bDSIMHA0lDCYMHQ0dDSYMHg0eDSYMHw0nDCgMIA0pDCoMIQ0hDSoMIg0qDCsMIg0rDC0MIg0iDS0MIw0jDS0MJA0kDS0MJQ0tDC4MJQ0uDC8MJQ0lDS8MJg0vDDAMJg0nDSgNKQ0oDSoNKQ0pDSoNKw0qDSwNKw0rDSwNLQ0uDTEMLw0xDDIMLw0yDDMMLw0vDTMMMA0zDDQMMA0xDTANMg0wDTQMMg04DDoMMw0zDToMNA00DToMNQ06DD0MNQ09DD8MNQ02DTUNNw01DT8MNw03DT8MOA0/DEAMOA1CDEMMOQ05DUMMOg1DDEQMOg06DUQMOw1EDEUMOw07DUUMPA1FDEYMPA08DUYMPQ09DUYMPg1GDEcMPg1HDEgMPg1IDEkMPg0+DUkMPw1JDEoMPw1KDEsMPw0/DUsMQA1ADUsMQQ1LDEwMQQ1BDUwMQg1CDUwMQw1MDE0MQw1NDE4MQw1ODE8MQw1DDU8MRA1PDFAMRA1QDFEMRA1RDFIMRA1EDVIMRQ1FDVIMRg1GDVIMRw1SDFMMRw1HDVMMSA1TDFQMSA1IDVQMSQ1UDFUMSQ1VDFYMSQ1XDFgMSg1KDVgMSw1LDVgMTA1YDFkMTA1ZDFoMTA1MDVoMTQ1aDF0MTQ1NDV0MTg1ODV0MTw1dDF4MTw1PDV4MUA1eDF8MUA1fDGAMUA1QDWAMUQ1gDGEMUQ1RDWEMUg1hDGIMUg1SDWIMUw1iDGMMUw1TDWMMVA1jDGQMVA1UDWQMVQ1kDGUMVQ1lDGYMVQ1VDWYMVg1WDWYMVw1mDGcMVw1nDGgMVw1oDGkMVw1XDWkMWA1YDWkMWQ1pDGoMWQ1rDGwMWg1sDG0MWg1aDW0MWw1tDG4MWw1bDW4MXA1uDG8MXA1vDHAMXA1wDHEMXA1cDXEMXQ1yDHMMXg1eDXMMXw1zDHQMXw10DGANXw1hDWINYw12DHcMZA1jDXkMZQ15DHsMZQ1lDXsMZg17DH0MZg1mDX0MZw19DH4MZw1+DH8MZw1/DIMMZw1nDYMMaA2DDGkNaA1qDWsNbA1oDWkNbQ1sDW4Nbw1wDXENcg1yDXENcw2GDIcMdA2IDIkMdQ11DYkMdg2JDIoMdg12DYoMdw2KDIsMdw13DYsMeA2LDIwMeA2MDI0MeA14DY0MeQ2NDHoNeQ17DXwNfQ18DX4NfQ2QDJEMfw2RDJIMfw1/DZIMgA2SDJMMgA2ADZMMgQ2TDJQMgQ2WDJcMgg2CDZcMgw2XDJgMgw2ZDJoMhA2FDYQNhg2EDZoMhg2GDZoMhw2HDZoMiA2JDZwMig2cDJ0Mig2dDJ4Mig2eDIsNig2KDYsNjA2MDYsNjQ2LDZ4MjQ2eDJ8MjQ2fDKAMjQ2gDKEMjQ2NDaEMjg2ODaEMjw2hDKIMjw2PDaIMkA2iDKMMkA2jDKQMkA2QDaQMkQ2kDKUMkQ2lDKYMkQ2mDKcMkQ2RDacMkg2SDacMkw2nDKgMkw2TDagMlA2oDKkMlA2pDKoMlA2qDKsMlA2VDawMlg2sDK0Mlg2tDLAMlg2WDbAMlw2XDbAMmA2wDJkNmA2aDZsNnA2YDZ0Nng2fDaANoQ2eDaINow2jDaINpA2lDbYMpg22DLcMpg2nDbcMqA23DLgMqA2oDbgMqQ2pDbgMqg24DLkMqg25DLwMqg29DL4Mqw2rDb4MrA2sDb4MrQ2+DL8MrQ2/DMAMrQ2tDcAMrg3EDMUMrw2vDcUMsA2wDcUMsQ3FDMYMsQ2xDcYMsg3GDMcMsg2yDccMsw3HDMgMsw20DbUNtg21DbcNtg22DbcNuA3KDMsMuQ25DcsMug3LDMwMug26DcwMuw3MDM0Muw27Dc0MvA3NDM4MvA29DbwNvg28Dc4Mvg3ODM8Mvg2+Dc8Mvw3PDNAMvw3QDNEMvw3RDNIMvw2/DdIMwA3ADdIMwQ3SDNMMwQ3BDdMMwg3TDNQMwg3CDdQMww3UDNUMww3DDdUMxA3FDcQNxg3EDdUMxg3VDNYMxg3GDdYMxw3WDNcMxw3XDNgMxw3HDdgMyA3IDdgMyQ3YDNkMyQ3aDNsMyg3KDdsMyw3LDdsMzA3bDNwMzA3MDdwMzQ3cDN0MzQ3dDN4MzQ3NDd4Mzg3PDc4N0A3ODd4M0A3eDN8M0A3QDd8M0Q3fDOAM0Q3gDOEM0Q3hDOIM0Q3RDeIM0g3iDOMM0g3SDeMM0w3jDOQM0w3kDOUM0w3TDeUM1A3UDeUM1Q3lDOYM1Q3mDOcM1Q3VDecM1g3nDOgM1g3WDegM1w3oDOkM1w3XDekM2A3pDOoM2A3YDeoM2Q3ZDeoM2g3qDNsN2g3sDO0M3A3cDe0M3Q3tDO4M3Q3dDe4M3g3fDd4N4A3eDe4M4A3uDO8M4A3vDPAM4A3gDfAM4Q3wDPEM4Q3hDfEM4g3iDfEM4w3xDPIM4w3jDfIM5A3yDPMM5A3zDPQM5A3kDfQM5Q3lDfQM5g30DPUM5g31DPYM5g3mDfYM5w3nDfYM6A32DPcM6A3pDegN6g3oDfcM6g33DPgM6g34DPkM6g3qDfkM6w35DPoM6w36DPsM6w3rDfsM7A3sDfsM7Q3tDfsM7g37DPwM7g3uDfwM7w3vDfwM8A38DP0M8A39DP4M8A3wDf4M8Q3+DAAN8Q3xDQAN8g0ADQEN8g3yDQEN8w30DQIN9Q31DQIN9g0CDQQN9g0EDQUN9g32DQUN9w0FDQYN9w0GDQcN9w34DfcN+Q33DQcN+Q0HDQgN+Q35DQgN+g36DQgN+w0IDQkN+w37DQkN/A0JDQoN/A38DQoN/Q0KDQsN/Q0LDQwN/Q39DQwN/g0MDQ0N/g3+DQ0N/w0NDQ4N/w0ODQ8N/w0PDREN/w3/DRENAA4SDRMNAQ4ADgIOAw4TDRQNBA4EDhQNBQ4UDRYNBQ4WDQYOBQ4FDgYOBw4HDgYOCA4YDRkNCQ4JDhkNCg4ZDRoNCg4KDhoNCw4aDRsNCw4LDhsNDA4MDhsNDQ4bDRwNDQ4dDR4NDg4ODh4NDw4PDh4NEA4eDR8NEA4hDSINEQ4iDSMNEQ4RDiMNEg4SDiMNEw4TDiMNFA4jDSQNFA4UDiQNFQ4VDiQNFg4kDSUNFg4lDSYNFg4mDRcOFg4WDhcOGA4YDhkOGg4bDhwOHQ4cDicNHQ4dDicNHg4nDSkNHg4pDSsNHg4rDS0NHg4eDi0NHw4fDi0NIA4uDS8NIQ4vDTANIQ4wDTENIQ4hDjENIg4iDjENIw4xDTINIw4kDiUOJg4nDjQNKA40DTUNKA41DTYNKA4oDjYNKQ4pDjYNKg42DTcNKg4rDjkNLA45DToNLA4sDjoNLQ4tDjoNLg46DTsNLg4uDjsNLw47DTwNLw4vDjwNMA4wDjwNMQ48DT0NMQ4xDj0NMg49DT4NMg4+DT8NMg4yDj8NMw4/DUANMw4zDkANNA5ADUENNA40DkENNQ5BDUINNQ41DkINNg5CDUMNNg5DDUQNNg42DkQNNw5EDUUNNw43DkUNOA5FDUYNOA45DjgOOg46DjgOOw44DkYNOw47DkYNPA5GDUcNPA5HDUgNPA48DkgNPQ5IDUkNPQ5JDT4OPQ49Dj4OPw5ADksNQQ5LDUwNQQ5MDU0NQQ5BDk0NQg5NDU4NQg5DDkIORA5CDk4NRA5ODU8NRA5EDk8NRQ5PDVANRQ5FDlANRg5QDVENRg5RDVINRg5GDlINRw5HDlINSA5SDVMNSA5TDVQNSA5UDVUNSA5IDlUNSQ5VDVYNSQ5JDlYNSg5KDlYNSw5WDVcNSw5XDVgNSw5LDlgNTA5YDVkNTA5MDlkNTQ5ZDU4OTQ5NDk4OTw5bDVwNUA5PDlEOUg5RDlMOUg5TDmENUg5SDmENVA5hDWMNVA5jDWUNVA5UDmUNVQ5lDWYNVQ5WDlUOVw5VDmYNVw5mDWcNVw5nDWgNVw5oDVgOVw5XDlgOWQ5ZDlgOWg5bDlwOXQ5cDmoNXQ5qDWwNXQ5dDmwNXg5eDmwNXw5sDW8NXw5fDm8NYA5vDWEOYA5gDmEOYg5hDmMOYg5iDmMOZA5kDmMOZQ52DXcNZg5mDncNZw53DXgNZw5oDnwNaQ5pDnwNag58DXsNag5qDnsNaw57DX0Naw59DWwOaw5rDmwObQ5uDm8OcA6ADYENcQ5wDoINcg6CDYMNcg6EDYUNcw5zDoUNdA50DoUNdQ6FDYYNdQ6GDYcNdQ52DncOeA55DooNeg6KDYwNeg56DowNew6MDY0New6NDY4New57Do4NfA6ODY8NfA58Do8NfQ6PDZANfQ59DpANfg6QDZENfg6RDZINfg5/DoAOgQ6BDoAOgg6ADoMOgg6DDpUNgg6VDZYNgg6CDpYNhA6WDZcNhA6EDpcNhQ6FDpcNhg6XDZgNhg6YDZ4Nhg6GDp4Nhw6eDaMNhw6HDqMNiA6jDacNiA6JDogOig6IDqcNig6KDqcNiw6nDagNiw6MDosOjQ6LDqgNjQ6oDakNjQ6NDqkNjg6pDaoNjg6qDY8Ojg6ODo8OkA6PDpEOkA6QDpEOkg6SDpMOlA6tDa4NlQ6WDrANlw6XDrANmA6YDrANmQ6wDbENmQ6xDbINmQ6ZDrINmg6aDrINmw6yDbMNmw6bDrMNnA6zDbkNnA65DboNnA6cDroNnQ66DbsNnQ6dDrsNng67DbwNng6eDrwNnw68Db0Nnw6fDr0NoA69Db4NoA6+Db8NoA6/DcANoA6gDsANoQ6hDsANog7ADcENog6iDsENow7BDcINow7CDcMNow6kDqUOpg6lDqcOpg7DDcQNqA7EDcUNqA7FDbYAqA6oDrYAqQ6pDrYAqg6rDocArA6HAIgArA6sDogArQ6IAIkArQ6tDokArg6uDokArw6JAIoArw6KAIsArw6vDosAsA6LAIwAsA6NAI4AsQ6xDo4Asg6OAI8Asg6yDo8Asw60DrUOtg61DrcOtg64DrkOug67DpUAvA68DpUAvQ6VAJYAvQ6WAJgAvQ6+Dr8OwA7BDsIOww7DDsIOxA7FDsAOxg7ADr8Oxw7HDr8OyA6YAJkAyQ7JDpkAyg7KDpkAyw6ZAJoAyw7LDpoAzA7MDpoAzQ6aAJsAzQ7ODs0Ozw7NDpsAzw6bAJwAzw6cAJ0Azw7PDp0A0A6dAJ4A0A6eAJ8A0A7QDp8A0Q7RDp8A0g7SDp8A0w6fAKAA0w6gAKEA0w7TDqEA1A7UDqEA1Q6hAKIA1Q7VDqIA1g7WDqIA1w6iAKMA1w6jAKQA1w7YDqUA2Q7aDtsO3A7ZDqUA3Q6lAKcA3Q7dDqcA3g6nAKgA3g6pAKoA3w7fDqoA4A6qAKsA4A7gDqsA4Q7hDqsA4g6rAKwA4g7iDqwA4w6sAK0A4w6tAK8A4w7jDq8A5A6vALAA5A7lDrIA5g6yALQA5g7mDrQA5w60ALYA5w62AMUN5w7FDcYN5w7nDsYN6A7GDccN6A7pDuoO6w7oDscN7A7HDcgN7A7sDsgN7Q7IDckN7Q7tDskN7g7KDcsN7w7vDssN8A7LDcwN8A7MDc0N8A7NDc4N8A7wDs4N8Q7ODc8N8Q7xDs8N8g7yDs8N8w7PDdAN8w7zDtAN9A7QDdEN9A70DtEN9Q7RDdIN9Q71DtIN9g7SDdMN9g7TDdQN9g72DtQN9w74DvcO+Q73DtQN+Q75DtQN+g7UDdUN+g7VDdYN+g76DtYN+w77DtYN/A7WDdcN/A7XDdgN/A78DtgN/Q7YDdkN/Q79DtkN/g7ZDdoN/g7+DtoN/w7cDd0NAA8AD90NAQ/dDd4NAQ/eDd8NAQ8BD98NAg8CD98NAw/fDeANAw/gDeENAw/hDeINAw8DD+INBA/iDeMNBA8ED+MNBQ/jDeQNBQ/kDeUNBQ8FD+UNBg8GD+UNBw/lDeYNBw8HD+YNCA/mDecNCA8ID+cNCQ/nDegNCQ/oDekNCQ8JD+kNCg8KD+kNCw/pDeoNCw/qDesNCw/rDewNCw8LD+wNDA/sDe0NDA8MD+0NDQ/tDe4NDQ/uDe8NDQ/vDfANDQ8ND/ANDg/wDfENDg8OD/ENDw/xDfINDw8PD/INEA8QD/INEQ8RD/INEg/yDfMNEg8TDxIPFA8SD/MNFA8VD/QNFg/0DfUNFg8WD/UNFw/1DfYNFw/2DfcNFw/3DfgNFw8XD/gNGA8YD/gNGQ/4DfkNGQ8ZD/kNGg/5DfoNGg8aD/oNGw/6DfsNGw8bD/sNHA/7DfwNHA8cD/wNHQ/8Df0NHQ/9Df4NHQ8dD/4NHg/+Df8NHg//DQAOHg8eDwAOHw8ADgMOHw8fDwMOIA8EDgUOIQ8FDgcOIQ8hDwcOIg8iDwcOIw8HDggOIw8jDwgOJA8JDgoOJQ8lDwoOJg8mDwoOJw8KDgsOJw8LDgwOJw8nDwwOKA8oDwwOKQ8MDg0OKQ8NDioPKQ8pDyoPKw8PDhAOLA8QDi0PLA8rDy4PLw8uDzAPLw8vDzAPMQ8yDzMPNA8TDhQONQ81DxQONg8UDhUONg82DxUONw8VDhYONw8WDhgONw83DxgOOA8YDhoOOA84DxoOOQ86DzsPOQ85DzsPPA89DxsOPg8+DxsOPw8bDh0OPw8dDh4OPw8eDh8OPw8/Dx8OQA8fDkEPQA9AD0EPQg8hDiIOQw9ED0UPRg9FD0cPRg8nDigORg9GDygOSA8oDikOSA9IDykOSQ9KD0sPTA9LDywOTA8sDi0OTA9MDy0OTQ8tDi4OTQ9NDy4OTg8uDi8OTg8vDjAOTg9ODzAOTw8wDjEOTw8xDjIOTw8yDjMOTw9PDzMOUA9QDzMOUQ8zDjQOUQ9RDzQOUg80DjUOUg9SDzUOUw9TDzUOVA81DjYOVA82DjcOVA83DjgOVA9UDzgOVQ84DjkOVQ9VDzkOVg9XD1YPWA9WDzkOWA85DjoOWA9YDzoOWQ86DjsOWQ9ZDzsOWg87DjwOWg88Dj0OWg89Dj8OWg9aDz8OWw9ADkEOXA9cD0EOXQ9dD0EOXg9BDkIOXg9CDkMOXg9eD0MOXw9fD0MOYA9DDkQOYA9EDkUOYA9gD0UOYQ9FDkYOYQ9GDkcOYQ9hD0cOYg9HDkgOYg9IDkkOYg9jD2IPZA9iD0kOZA9JDkoOZA9kD0oOZQ9KDksOZQ9LDkwOZQ9lD0wOZg9mD0wOZw9MDk0OZw9nD00OaA9NDk8OaA9PDlIOaA9SDlQOaA9oD1QOaQ9UDlUOaQ9VDlYOaQ9pD1YOag9qD1YOaw9rD1YObA9WDlcObA9XDlkObA9tD2wPbg9sD1kObg9ZDloObg9cDlsObw9wD24PcQ9vD1sOcg9yD1sOcw9zD1sOdA9bDl0OdA9dDl4OdA90D14OdQ9eDl8OdQ91D18Odg9fDmAOdg92D2AOdw9gDmIOdw93D2IOeA9iDmQOeA94D2QOeQ9kDmUOeQ9lDmkOeQ9pDmoOeQ95D2oOeg9qDmsOeg96D2sOew9rDm0Oew97D20OfA9uDnAOfQ9wDnIOfQ9+D3MOfw9zDnQOfw9/D3QOgA+BD4IPgw+CD3YOgw92DngOgw+DD3gOhA94DoUPhA+FD4YPhA+ED4YPhw+HD4YPiA98Dn0OiQ+JD30Oig99Dn4Oig9/DoEOiw+LD4EOjA+BDoIOjA+CDoQOjA+EDoUOjA+MD4UOjQ+ND4UOjg+FDoYOjg+GDocOjg+OD4cOjw+PD4cOkA+HDogOkA+IDokOkA+QD4kOkQ+RD4kOkg+JDooOkg+KDosOkg+LDowOkg+SD4wOkw+TD4wOlA+MDo0OlA+NDo4OlA+ODpAOlA+UD5AOlQ+VD5AOlg+QDpIOlg+XD5YPmA+WD5IOmA+SDpQOmA+XDpgOmQ+ZD5gOmg+YDpkOmg+aD5kOmw+bD5kOnA+ZDpoOnA+cD5oOnQ+aDpsOnQ+dD5sOng+bDpwOng+cDp0Ong+eD50Onw+fD50OoA+gD50OoQ+dDp4OoQ+eDp8OoQ+hD58Oog+iD58Oow+fDqAOow+kD6UPpg+lD6cPpg+nD6gPpg+mD6gPqQ+hDqIOqg+iDqMOqg+jDqsPqg+qD6sPrA+kDqYOrQ+mDq4PrQ+tD64Prw+wD6kOsQ+pDqoOsQ+xD6oOsg+sDq0Osw+tDq4Osw+zD64OtA+0D64OtQ+1D64Otg+uDq8Otg+2D68Otw+vDrAOtw+wDrgPtw+3D7gPuQ+yDrMOug+6D7MOuw+0DrYOvA+9D74OvA++DsAOvA++D7sPvw+8D8AOwA/ADsUOwA/AD8UOwQ/FDsIPwQ/BD8IPww/ED8EOxQ/BDsMOxQ/DDsYPxQ/FD8YPxw/ID8cPyQ/HD8YPyQ/JD8YPyg/GD8MOyg/DDssPyg/MD80Pzg/ND88Pzg/PD9APzg/JDsoO0Q/RD8oO0g/SD8oO0w/KDssO0w/TD8sO1A/LDswO1A/UD8wO1Q/VD8wO1g/MDs0O1g/WD80O1w/NDs4O1w/XD84O2A/ODs8O2A/PDtAO2A/QDtEO2A/YD9EO2Q/ZD9EO2g/RDtIO2g/bD9oP3A/aD9IO3A/SDtMO3A/TDtQO3A/cD9QO3Q/UDtUO3Q/dD9UO3g/VDtYO3g/fD+AP4Q/hD+AP4g/WDtcO4w/YDtkO5A/lD9sO5g/bDtoO5g/mD9oO5w/aDtwO5w/cDt8O5w/nD98O6A/fDuAO6A/gDuEO6A/oD+EO6Q/pD+EO6g/qD+EO6w/hDuIO6w/rD+IO7A/iDuMO7A/sD+MO7Q/jDu4P7Q/vD/AP8Q/wD/IP8Q/zD+YO9A/mDucO9A/nDugO9A/qDukO9Q/0D/YP9w/4D/cP+Q/3D/YP+Q/2D+wO+Q/sDu0O+Q/tDu4O+Q/5D+4O+g/7D+8O/A/vDvAO/A/wDvEO/A/xDvIO/A/8D/IO/Q/9D/IO/g/+D/IO/w/yDvMO/w//D/MOABAAEPMOARDzDvQOARD0DvUOARABEPUOAhD1DvYOAhACEPYOAxD2DvcOAxD3DvgOAxADEPgOBBAEEPgOBRAFEPgOBhD4DvkOBhD5DvoOBhAGEPoOBxD6DvsOBxAHEPsOCBAIEPsOCRD7DvwOCRD8Dv0OCRAJEP0OChD9Dv4OChD+Dv8OChAKEP8OCxD/DgwQCxALEAwQDRAMEA4QDRANEA4QDxACDwMPEBADDwQPEBAQEAQPERAREAQPEhAEDwUPEhASEAUPExAFDwYPExATEAYPFBAUEAYPFRAGDwcPFRAHDwgPFRAVEAgPFhAIDwkPFhAWEAkPFxAXEAkPGBAJDwoPGBAKDwsPGBAYEAsPGRAZEAsPGhALDwwPGhAaEAwPGxAMDw0PGxAcEBsQHRAbEA0PHRANDw4PHRAODw8PHRAPDxAPHRAdEBAPHhAeEBAPHxAfEBAPIBAQDxEPIBARDxIPIBAgEBIPIRASDxMPIRAhEBMPIhATDyMQIhAkECIQJRAiECMQJRAmECcQKBApECgQKhAoECcQKhAnECsQKhArEBUPKhAVDxYPKhAqEBYPLBAsEBYPLRAWDxcPLRAXDxgPLRAtEBgPLhAYDxkPLhAuEBkPLxAZDxoPLxAvEBoPMBAaDxsPMBAwEBsPMRAxEBsPMhAbDxwPMhAyEBwPMxAcDx0PMxAdDx4PMxAeDx8PMxAzEB8PNBAfDyAPNBAgDzUQNBA0EDUQNhA2EDUQNxAiDyMPOBAjDyQPOBA4ECQPORA5ECQPOhAlDyYPOxA7ECYPPBAmDycPPBAnDygPPBA8ECgPPRAoDykPPRA9ECkPPhApDysPPhArDy8PPhA+EC8PPxAvDzEPPxA/EDEPQBBAEDEPQRAyDzQPQhBCEDQPQxBEEDUPRRA1DzYPRRBFEDYPRhA2DzcPRhBGEDcPRxA3DzgPRxBHEDgPSBA4DzkPSBA5DzwPSBBIEDwPSRA8D0oQSRBJEEoQSxBMED4PTRA+Dz8PTRA/D0APTRBNEEAPThBAD0IPThBPEEQPUBBED0YPUBBGD0gPUBBID0kPUBBQEEkPURBSEEoPUxBKD0wPUxBMD00PUxBND04PUxBTEE4PVBBOD08PVBBUEE8PVRBPD1APVRBVEFAPVhBQD1EPVhBWEFEPVxBRD1IPVxBSD1MPVxBXEFMPWBBTD1QPWBBUD1UPWBBYEFUPWRBVD1YPWRBWD1oQWRBZEFoQWxBbEFoQXBBaEFYPXBBWD1cPXBBcEFcPXRBeEF0QXxBdEFcPXxBXD1gPXxBfEFgPYBBYD1kPYBBgEFkPYRBZD1oPYRBaD1sPYRBbD2IQYRBhEGIQYxBdD14PZBBkEF4PZRBeD18PZRBlEF8PZhBmEF8PZxBfD2APZxBnEGAPaBBgD2EPaBBoEGEPaRBhD2IPaRBiD2MPaRBpEGMPahBqEGMPaxBjD2QPaxBkD2UPaxBsEGsQbRBrEGUPbRBlD2YPbRBtEGYPbhBmD2cPbhBuEGcPbxBnD2gPbxBvEGgPcBBoD2kPcBBpD2oPcBBwEGoPcRBxEGoPchBzEHIQdBByEGoPdBBqD2sPdBB0EGsPdRBrD2wPdRBsD20PdRBtD24PdRBuD3APdRB1EHAPdhB2EHAPdxBwD3gQdxB5EHoQexB7EHoQfBB6EHcQfBB8EHcQfRB3EHgQfRB+EHIPfxByD3MPfxB/EHMPgBBzD3QPgBB0D3UPgBCAEHUPgRB1D3YPgRCBEHYPghB2D3cPghB3D3gPghCCEHgPgxCDEHgPhBB4D3kPhBB5D3oPhBB6D3sPhBCEEHsPhRB7D3wPhRB8D4YQhRCGEIcQhRCFEIcQiBCIEIcQiRCBD4MPihCDD4QPihCED4cPihCLEIwQjRCMEI4QjRCNEI4QjxCOEIsPjxCQEI8QkRCPEIsPkRCLD4wPkRCMD40PkRCREI0PkhCND44PkhCOD48PkhCSEI8PkxCPD5APkxCQD5EPkxCTEJEPlBCUEJEPlRCRD5IPlRCSD5MPlRCVEJMPlhCTD5QPlhCUD5UPlhCWEJUPlxCVD5YPlxCWD5cPlxCYEJcQmRCXEJcPmRCZEJcPmhCaEJcPmxCXD5gPmxCZD5oPnBCcEJoPnRCaD5sPnRCdEJsPnhCbD5wPnhCeEJwPnxCfEJwPoBCcD50PoBCdD54PoBCeD58PoBCgEJ8PoRCfD6APoRChEKAPohCgD6EPohChD6IPohCjEKIQpBCiEKIPpBCiD6MPpBCkEKMPpRClD6QPphClEKcQqBCoEKcQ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3BLdEtwS3hLcEtsS3hLfEt4S4BLeEtsS4BLbEhMA4BITABQA4BLgEhQA4RIUABUA4RLhEhUA4hIVABYA4hIWABwA4hLiEhwA4xIcAB0A4xLjEh0A5BIdAB8A5BIfAOUS5BLkEuUS5hLnEugS6RLqEusS7BLrEugS7BLsEugS7RLoEucS7RLnEu4S7RLuEu8S7RLwEu0S8RLtEu8S8RLvEiEA8RIhACIA8RLxEiIA8hLyEiIA8xIiACMA8xIjACQA8xLzEiQA9BL0EiQA9RIkACUA9RL1EiUA9hIlACYA9hL2EiYA9xImACkA9xL3EikA+BIpACsA+BL4EisA+RIrACwA+RItAC4A+hIuADAA+hL5EvsS/BL8EvsS/RL7Ev4S/RL+Ev8S/RL/EvgR/RL9EvgRABP4EfoRABMAE/oRARP6Ef0RARP9Ef8RARMBE/8RAhP/EQASAhMCEwASAxMAEgESAxMBEgISAxMDEwISBBMCEgMSBBMDEgQSBBMEEwQSBRMEEgUSBRMGEwcTCBMHEwkTCBMJEwYSCBMIEwYSChMGEgcSChMHEggSChMKEwgSCxMLEwgSDBMIEgkSDBMJEgoSDBMNEwwTDhMMEwoSDhMKEgsSDhMOEwsSDxMPEwsSEBMQEwsSERMLEgwSERMREwwSEhMMEg0SEhMSEw0SExMNEg4SExMOEg8SExMTEw8SFBMPEhASFBMUExASFRMQEhESFRMREhISFRMSEhQSFRMVExQSFhMWExQSFxMVEhYSGBMWEhcSGBMYExcSGRMXEhgSGRMYEhkSGRMZExkSGhMbExwTHRMZEhoSHhMbEhwSHxMfExwSIBMcEh0SIBMgEx0SIRMeEh8SIhMjEyESJBMkEyESJRMhEiISJRMiEiMSJRMlEyMSJhMmEyMSJxMjEiQSJxMnEyQSKBMkEiUSKBMlEiYSKBMpEygTKhMoEyYSKhMmEicSKhMqEycSKxMrEycSLBMnEigSLBMoEikSLBMsEykSLRMtEykSLhMpEioSLhMuEyoSLxMqEisSLxMrEiwSLxMsEi8SLxMvEy8SMBMwEy8SMRMvEjASMRMxEzASMhMyEzASMxMxEjISNBMyEjMSNBMzEjQSNBM0EzQSNRM1EzQSNhM0EjUSNhM2EzUSNxM1EjYSNxM2EjcSNxM3EjgSNxM3EzgSOBM4EjkSOBM4EzkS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uBTTE9QTuBS4FNQTuRTUE9UTuRTVE9YTuRS5FNYTuhTWE9cTuhS6FNcTuxTXE9gTuxS7FNgTvBTYE9kTvBTZE9oTvBS8FNoTvRTaE9sTvRTbE9wTvRS9FNwTvhTcE90TvhS+FN0TvxTdE94TvxS/FN4TwBTeE98TwBTAFN8TwRTfE+ATwRTBFOATwhTCFOATwxTgE+ETwxThE+ITwxTDFOITxBTiE+MTxBTjE+QTxBTkE+UTxBTEFOUTxRTFFOUTxhTlE+YTxhTmE+cTxhTGFOcTxxTnE+gTxxToE8gUxxTHFMgUyRTJFMgUyhTKFMgUyxTIFOgTyxToE+kTyxTsE+0TzBTtE+4TzBTuE+8TzBTNFPETzhTxE/ITzhTOFPITzxTyE/MTzxTzE/QTzxTPFPQT0BT0E/UT0BTQFPUT0RTRFPUT0hT1E/YT0hTSFPYT0xT2E/cT0xT3E/gT0xTUFNMU1RTTFPgT1RTVFPgT1hT4E/kT1hT5E/oT1hTWFPoT1xT6E/sT1xTXFPsT2BTYFPsT2RT7E/wT2RT8E/0T2RT9E/4T2RTZFP4T2hTaFP4T2xT+E/8T2xT/EwAU2xTbFAAU3BTcFAAU3RQAFAEU3RQBFAIU3RTdFAIU3hQCFAMU3hTeFAMU3xQDFAQU3xQEFAUU3xTfFAUU4BQFFAcU4BThFAgU4hQIFAkU4hTiFAkU4xQJFAoU4xTjFAoU5BQKFAsU5BTkFAsU5RQLFAwU5RQMFA0U5RTlFA0U5hQNFA4U5hTmFA4U5xQOFA8U5xTnFA8U6BToFA8U6RQPFBAU6RTpFBAU6hQQFBEU6hQRFBIU6hTqFBIU6xTrFBIU7BQSFBMU7BQTFBQU7BTsFBQU7RQUFBUU7RQVFBYU7RTtFBYU7hTuFBYU7xQWFBgU7xQYFB0U7xTvFB0U8BTwFB0U8RTxFB0U8hQdFB4U8hQeFCAU8hTyFCAU8xQgFCEU8xQhFCIU8xTzFCIU9BT0FCIU9RQiFCMU9RQjFCQU9RT1FCQU9hT2FCQU9xQkFCUU9xT3FCUU+BQlFCYU+BT4FCYU+RQmFCcU+RT6FPkU+xT5FCcU+xQnFCgU+xT7FCgU/BQoFCkU/BQpFCoU/BQqFCsU/BT8FCsU/RT9FCsU/hQrFCwU/hQsFC0U/hT+FC0U/xT/FC0UABUtFC8UABUAFS8UARUvFAIVARUDFTEUBBUxFDIUBBUyFDMUBBUEFTMUBRUzFDQUBRUGFQUVBxUFFTQUBxU0FDUUBxUHFTUUCBU1FDYUCBUIFTYUCRU2FDgUCRUJFTgUChU4FDkUChU5FDoUChUKFToUCxU6FDsUCxU7FDwUCxU8FD0UCxULFT0UDBUMFT0UDRU9FD4UDRUNFT4UDhU+FD8UDhUOFT8UDxU/FEAUDxVCFEQUEBUQFUQUERURFUQUEhVEFEUUEhVFFEYUEhVGFEcUEhUSFUcUExUTFUcUFBUUFUcUFRVHFEgUFRUVFUgUFhVIFEkUFhVJFEoUFhUWFUoUFxUXFUoUGBUYFUoUGRVKFEsUGRVOFE8UGhVPFFAUGhUaFVAUGxVQFFEUGxUbFVEUHBVRFFIUHBUcFVIUHRVSFFMUHRUdFVMUHhVTFFQUHhUeFVQUHxVUFFUUHxUfFVUUIBVVFFYUIBVWFFcUIBVZFFsUIRUiFV0UIxUjFV0UJBVdFFwUJBVcFCUVJBUkFSUVJhUnFSYVKBUmFSUVKBUoFSUVKRUlFVwUKRVcFF4UKRUqFSsVLBUsFSsVLRUuFWEULxVhFGIULxViFGMULxUvFWMUMBVjFGQUMBUxFTIVMxU0FWcUNRVnFGgUNRU1FWgUNhU2FWgUNxVoFGkUNxU3FWkUOBVpFGoUOBVqFGsUOBU4FWsUORU5FWsUOhVrFGwUOhVsFG0UOhU6FW0UOxU7FW0UPBVtFG8UPBVvFHAUPBVwFHEUPBU8FXEUPRVzFHQUPhV0FHUUPhU+FXUUPxV1FHYUPxVAFXgUQRV4FHkUQRV5FHoUQRV6FHsUQRVCFXwUQxVDFXwURBV8FH4URBVEFX4URRV+FEYVRRVFFUYVRxWAFIEUSBVIFYEUSRWBFIIUSRWCFIMUSRVJFYMUShWDFIQUShWEFEsVShVKFUsVTBVNFU4VTxVQFVEVUhVLFYQUUxWEFIUUUxWGFIcUUhVSFYcUVBWHFIgUVBVVFVYVVxVYFVcVWRVXFVYVWRVWFVoVWRVZFVoVWxVaFVwVWxVbFVwVXRVcFV4VXRVdFV4VXxVeFY0UXxWNFI8UXxVfFY8UYBWPFJAUYBWQFJEUYBWRFJIUYBVgFZIUYRViFZMUYxVjFZMUZBWTFJUUZBVlFWYVZxVmFZkUZxVnFZkUaBWZFJoUaBWaFJsUaBWbFJwUaBVoFZwUaRWcFJ0UaRVpFZ0UahWdFJ4UahVqFZ4UaxVrFZ4UbBWeFJ8UbBWfFKAUbBWgFKEUbBVtFWwVbhVsFaEUbhVuFaEUbxWhFKIUbxWiFKMUbxVvFaMUcBWjFKQUcBWkFKUUcBVwFaUUcRVxFaUUchWlFKYUchVyFaYUcxWmFKcUcxWnFKkUcxVzFakUdBWpFKgUdBV0FagUdRV1FagUdhWoFKoUdhWqFKwUdhWsFHcVdhV2FXcVeBV3FXkVeBV6Fa8UexWvFLAUexV7FbAUfBWwFLEUfBV8FbEUfRV9FbEUfhWxFLIUfhV+FbIUfxWyFLMUfxWzFLQUfxWAFX8VgRV/FbQUgRW0FLUUgRWBFbUUghW1FLYUghW2FLcUghWCFbcUgxW3FLgUgxWDFbgUhBWEFbgUhRW4FLkUhRW5FLoUhRWFFboUhhW6FLsUhhW7FLwUhhWHFYYViBWGFbwUiBW8FL0UiBWJFYgVihWIFb0UihW9FL4UihWKFb4UixW+FL8UixW/FMAUixWLFcAUjBXAFMEUjBWMFcEUjRXBFMIUjRWNFcIUjhXCFMMUjhWOFcMUjxXDFMQUjxXEFMUUjxWPFcUUkBWQFcUUkRXFFMYUkhWSFcYUkxXGFMcUkxWTFccUlBXHFMkUlBWUFckUlRWWFZcVmBWYFZcVmRWZFc0UmhXNFM4UmhXOFM8UmhWaFc8UmxXPFNAUmxWcFZsVnRWbFdAUnRXQFNEUnRWdFdEUnhXRFNIUnhWeFdIUnxXSFNMUnxXTFNQUnxWfFdQUoBWgFdQUoRXUFNUUoRWhFdUUohXVFNYUohWiFdYUoxXWFNcUoxWjFdcUpBXXFNgUpBXYFNkUpBXZFNoUpBWkFdoUpRWlFdoUphXaFNsUphXbFNwUphWmFdwUpxWoFacVqRWnFdwUqRXcFN0UqRWpFd0UqhXdFN4UqhWqFd4UqxXeFN8UqxXfFOAUqxWrFeAUrBWtFeEUrhXhFOIUrhWuFeIUrxXiFOMUrxWvFeMUsBXjFOQUsBWwFeQUsRWxFeQUshXkFOUUshXlFOYUshWzFbIVtBWyFeYUtBXmFOcUtBXnFOgUtBW0FegUtRW1FegUthXoFOkUthW2FekUtxXpFOoUtxW3FeoUuBXqFOsUuBXrFOwUuBW4FewUuRW5FewUuhXsFO0UuhXtFO4UuhW7FboVvBW6Fe4UvBXuFO8UvBXvFPAUvBW8FfAUvRXwFPEUvRW9FfEUvhW+FfEUvxXxFPIUvxXyFPMUvxW/FfMUwBXzFPQUwBXAFfQUwRXBFfQUwhX0FPUUwhX1FPYUwhXCFfYUwxXDFfYUxBX2FPcUxBX3FPgUxBXEFfgUxRX4FPkUxRXFFfkUxhX5FPoUxhXGFfoUxxXHFfoUyBX6FPsUyBX7FPwUyBX8FP0UyBXIFf0UyRX9FP4UyRX+FP8UyRXJFf8UyhX/FAAVyhXKFQAVyxUAFQEVyxXLFQEVzBUDFQQVzRUEFQUVzRUFFQYVzRXNFQYVzhXOFQYVzxXPFQYV0BUGFQcV0BXQFQcV0RUHFQgV0RXRFQgV0hUIFQkV0hXSFQkV0xUJFQoV0xXTFQoV1BUKFQsV1BULFQwV1BXUFQwV1RXVFQwV1hUMFQ0V1hXWFQ0V1xUNFQ4V1xXXFQ4V2BUOFQ8V2BXZFdgV2hXYFQ8V2xUQFREV3BXcFREV3RXeFd0V3xXfFd0V4BXdFREV4BURFRIV4BUSFRMV4BXgFRMV4RUTFRQV4RXhFRQV4hXiFRQV4xUUFRUV4xUVFRYV4xXjFRYV5BUWFRcV5BXkFRcV5RUXFRgV5RXlFRgV5hXmFRgV5xUYFRkV5xUaFRsV6BXoFRsV6RXqFekV6xXpFRsV6xUbFRwV6xUcFR0V6xUdFR4V6xXrFR4V7BUeFR8V7BXsFR8V7RUfFSAV7RUiFSMV7hXvFe4V8BXuFSMV8BUjFSQV8BUkFSYV8BXwFSYV8RXxFSYV8hUmFScV8hXyFScV8xX0FfMV9RXzFScV9RUnFSgV9RX1FSgV9hUoFSkV9hUsFS0V9xX4FfkV+hX3FS0V+xUuFS8V/BX9Ff4V/xX+FQAW/xU0FTUVARYBFjUVAhY1FTYVAhYCFjYVAxYDFjYVBBY2FTcVBBYEFjcVBRY3FTgVBRY4FTkVBRYFFjkVBhYGFjkVBxY5FToVBxY6FTsVBxYHFjsVCBY7FTwVCBY8FT0VCBY9FQkWCBYIFgkWChYJFkIVChZCFUMVChYKFkMVCxYLFkMVDBZDFUQVDBZEFUUVDBZFFUcVDBYMFkcVDRZIFUkVDhYOFkkVDxZJFUoVDxZKFUwVDxYQFk0VERYRFk0VEhZNFU8VEhYTFhQWFRZQFVIVFhZSFVQVFhYVFlUVFxZVFVcVFxZXFVgVFxYXFlgVGBYYFlgVGRYZFlgVGhZYFVkVGhZZFVsVGhYaFlsVGxZbFV0VGxYbFl0VHBYcFl0VHRZdFV8VHRZfFWAVHRYdFmAVHhZgFWEVHhYfFmIVIBZiFWMVIBYgFmMVIRYhFmMVIhYjFmUVJBYkFmUVJRZlFWcVJRYlFmcVJhZnFWgVJhZoFWkVJhYmFmkVJxYnFmkVKBZpFWoVKBZqFWsVKBYoFmsVKRZrFWwVKRZsFW0VKRYpFm0VKhZtFW4VKhYqFm4VKxZuFW8VKxYrFm8VLBZvFXAVLBYsFnAVLRZwFXEVLRYtFnEVLhZxFXIVLhYuFnIVLxZyFXMVLxZzFXQVLxYvFnQVMBYwFnQVMRZ0FXUVMRYxFnUVMhZ1FXYVMhZ2FXgVMhYyFngVMxYzFngVNBZ6FXsVNRY1FnsVNhZ7FXwVNhY2FnwVNxZ8FX0VNxZ9FX4VNxY3Fn4VOBZ+FX8VOBZ/FYAVOBY4FoAVORY5FoAVOhaAFYEVOhaBFYIVOhY6FoIVOxaCFYMVOxY7FoMVPBaDFYQVPBY8FoQVPRaEFYUVPRY9FoUVPhaFFYYVPhaGFYcVPhY+FocVPxaHFYgVPxaIFYkVPxY/FokVQBZAFokVQRaJFYoVQRZBFooVQhaKFYsVQhZDFkIWRBZCFosVRBaLFYwVRBZEFowVRRaMFY0VRRZGFkUWRxZFFo0VRxaNFY4VRxZHFo4VSBaOFY8VSBaPFZAVSBZIFpAVSRZJFpAVShaQFZEVShZKFpEVSxZMFpIVTRaSFZMVTRaTFZQVTRZNFpQVThZOFpQVTxaUFZUVTxaVFVAWTxZPFlAWURZSFpYVUxaWFZgVUxZTFpgVVBZUFpgVVRaYFZkVVRaZFZoVVRaaFZsVVRabFZwVVRZVFpwVVhZWFpwVVxacFZ0VVxadFZ4VVxZXFp4VWBaeFZ8VWBZYFp8VWRafFaAVWRZZFqAVWhagFaEVWhZaFqEVWxahFaIVWxZbFqIVXBaiFaMVXBZcFqMVXRajFaQVXRakFaUVXRZdFqUVXhalFaYVXhamFacVXhZeFqcVXxZfFqcVYBanFagVYBZgFqgVYRaoFakVYRapFaoVYRZhFqoVYhaqFasVYharFawVYhZjFmIWZBZiFqwVZBatFa4VZRZlFq4VZhauFa8VZhZmFq8VZxavFbAVZxZnFrAVaBawFbEVaBZoFrEVaRaxFbIVaRayFbMVaRZpFrMVahZqFrMVaxZrFrMVbBazFbQVbBa0FbUVbBZsFrUVbRZtFrUVbha1FbYVbha2FbcVbha3FbgVbhZuFrgVbxZvFrgVcBa4FbkVcBa5FboVcBa6FbsVcBZwFrsVcRZxFrsVchZyFrsVcxZzFrsVdBa7FbwVdBZ0FrwVdRa8Fb0VdRa9Fb4VdRZ1Fr4Vdha+Fb8VdhZ2Fr8Vdxa/FcAVdxZ3FsAVeBbAFcEVeBZ4FsEVeRbBFcIVeRZ5FsIVehbCFcMVehZ6FsMVexbDFcQVexZ7FsQVfBbEFcUVfBZ9FnwWfhZ8FsUVfhbFFcYVfhZ+FsYVfxbGFccVfxZ/FscVgBaAFscVgRbHFcgVgRbIFckVgRbJFcoVgRaBFsoVghaCFsoVgxbKFcsVgxbLFcwVgxbMFYQWgxaDFoQWhRaFFoQWhhaGFoQWhxaEFogWhxbPFdAViRaJFtAVihaKFtAVixbQFdEVixbRFdIVixaLFtIVjBaMFtIVjRbSFdMVjRaNFtMVjhbTFdQVjhbUFdUVjhaOFtUVjxbVFdYVjxaPFtYVkBbWFdcVkBaRFpAWkhaQFtcVkhbXFdgVkhbYFdkVkhaSFtkVkxbZFZQWkxaTFpQWlRaVFpQWlhaUFtkVlhaWFtkVlxbZFdoVlxaYFt0VmRbdFd4VmRaZFt4VmhaaFt4VmxbeFd8VmxabFt8VnBbfFeAVnBbgFeEVnBacFuEVnRadFuEVnhbhFeIVnhaeFuIVnxbiFeMVnxafFuMVoBbjFeQVoBbkFeUVoBagFuUVoRahFuUVohblFeYVohbmFecVohbnFekVohbpFeoVohaiFuoVoxajFuoVpBbqFesVpBakFusVpRbrFewVpRbsFe0VpRbuFe8VphamFu8VpxanFu8VqBbvFfAVqBbwFfEVqBaoFvEVqRapFvEVqhbxFfIVqhbyFfMVqhaqFvMVqxbzFfQVqxarFvQVrBasFvQVrRb0FfUVrRauFq8WsBavFrEWsBb5FfgVshayFvgVsxazFvgVtBb4FfoVtBb6FQEWtBYBFgIWtBa0FgIWtRYCFgMWtRa1FgMWtha2FgMWtxYDFgQWtxYEFgUWtxa3FgUWuBa5FroWuxa7FroWvBa9FgYWvhYGFgcWvha+FgcWvxYHFggWvxa/FggWwBYIFgoWwBYKFgsWwBbAFgsWwRYLFgwWwRYMFg0WwRbBFg0WwhYNFhAWwhbCFhAWwxYQFhEWwxbDFhEWxBbFFsYWxxbGFhMWxxYTFhUWxxbHFhUWyBYVFhcWyBbIFhcWyRYXFhgWyRbJFhgWyhYYFhkWyhbKFhkWyxYZFhoWyxYaFhsWyxbLFhsWzBYbFhwWzBbMFhwWzRYcFh0WzRYdFh4WzRYfFiAWzhbOFiAWzxYgFiEWzxbQFtEW0hbSFtEW0xbRFiQW0xYkFiUW0xbUFtMW1RbTFiUW1RYlFiYW1RYmFicW1RbVFicW1hYnFigW1hYoFikW1hbWFikW1xbXFikW2BYpFioW2BbYFioW2RbZFioW2hYqFisW2hYrFiwW2hYsFi0W2hbaFi0W2xYtFi4W2xbbFi4W3BbcFi4W3RbdFi4W3hYuFi8W3hYvFjAW3hbeFjAW3xYwFjEW3xbfFjEW4BYxFjIW4BYyFjMW4BbgFjMW4RbhFjMW4hYzFjQW4hbiFjQW4xbkFjUW5RY1FjYW5RY2FjcW5RblFjcW5hY3FjgW5hbmFjgW5xY4FjkW5xboFucW6RbnFjkW6RY5FjoW6RY6FjsW6RbpFjsW6hY7FjwW6hY8Fj0W6hbqFj0W6xY9Fj4W6xY+Fj8W6xbrFj8W7BY/FkAW7BbtFuwW7hbsFkAW7hZAFkEW7hbvFu4W8BbuFkEW8BZBFkIW8BZCFkMW8BbwFkMW8RbxFkMW8hZDFkQW8hZEFkUW8hbyFkUW8xZFFkYW8xbzFkYW9BZGFkcW9Bb0FkcW9RZHFkgW9RZIFkkW9Rb1FkkW9hb3FvYW+Bb2FkkW+BZJFkoW+BZKFksW+Bb4FksW+Rb5FksW+hZMFk0W+hZNFk4W+hZOFk8W+hb6Fk8W+xZPFlEW+xb7FlEW/Bb8FlEW/Rb+Fv8WABcAF/8WARf/FlIWARdSFlMWARdTFlQWARcBF1QWAhcCF1QWAxdUFlUWAxdVFlYWAxcDF1YWBBcEF1YWBRdWFlcWBRcFF1cWBhdXFlgWBhcGF1gWBxdYFlkWBxcHF1kWCBdZFloWCBcJFwgXChcIF1oWChcKF1oWCxdaFlsWCxcLF1sWDBdbFlwWDBcMF1wWDRdcFl0WDRddFl4WDRdeFl8WDRcNF18WDhcOF18WDxdfFmAWDxcQFw8XERcPF2AWERdgFmEWERdhFmIWERdiFmMWERcSFxMXFBcUFxMXFRcTF2UWFRcVF2UWFhdlFmYWFhcWF2YWFxdmFmcWFxcXF2cWGBdnFmgWGBdoFmkWGBdpFmoWGBcZFxgXGhcYF2oWGhcaF2oWGxdqFmsWGxcbF2sWHBccF2sWHRdrFmwWHRdsFm0WHRcdF20WHhdtFm4WHhduFm8WHhceF28WHxdvFnAWHxdwFnEWHxdxFnIWHxcfF3IWIBcgF3IWIRchF3IWIhdyFnMWIhciF3MWIxdzFnQWIxd0FnUWIxcjF3UWJBd1FnYWJBckF3YWJRd2FncWJRd3FngWJRclF3gWJhd4FnkWJhcmF3kWJxcnF3kWKBd5FnoWKBd6FnsWKBd7FnwWKBd8Fn0WKBd9FikXKBcoFykXKhcqFykXKxcpF30WKxcrF30WLBd9Fn4WLBd+Fn8WLBcsF38WLRctF38WLhd/FoAWLhcuF4AWLxeAFoEWLxeBFoIWLxcvF4IWMBeCFoMWMBeDFoUWMBcwF4UWMRcxF4UWMheFFoYWMhcyF4YWMxczF4YWNBeGFocWNBeJFooWNRc1F4oWNheKFosWNheLFowWNhc2F4wWNxc3F4wWOBeMFo0WOBeNFo4WOBc4F44WORc5F44WOhc6F44WOxeOFo8WOxePFpAWOxeQFpEWOxc7F5EWPBeRFpIWPBeSFpMWPBeTFpUWPBc8F5UWPRc9F5UWPheVFpYWPhc+F5YWPxdAF0EXQhdBF5kWQheZFpoWQhdCF5oWQxdDF5oWRBeaFpsWRBdEF5sWRRebFpwWRRecFp0WRRdGF0UXRxdFF50WRxedFp4WRxdHF54WSBdJF0gXShdIF54WSheeFp8WShdKF58WSxefFqAWSxegFqEWSxdLF6EWTBdMF6EWTRehFqIWTReiFqMWTRdNF6MWThejFqQWThekFqUWThemFqcWTxdQF08XURdPF6cWURenFqgWUReoFqkWURdRF6kWUhdTF1QXVRdVF1QXVhdWF1QXVxdUF1gXVxdYF1kXVxdaF1sXXBdcF1sXXRdeF18XYBdfF2EXYBdiF2MXZBdjF7IWZBeyFrMWZBdkF7MWZRdlF7MWZhezFrQWZhe0FrUWZhdmF7UWZxdoF2cXaRdqF2sXbBdrF20XbBdtF24XbBe3FrgWaRdpF7gWbxdvF7gWcBe4FnEXcBdwF3EXchdzF3QXdRd1F3QXdhd2F3QXdxe+Fr8WeBe/FsAWeBfAFsEWeBd4F8EWeRfBFsIWeRd5F8IWehfCFsMWehfDFsQWehd7F8UWfBd8F8UWfRfFFscWfRfHFsgWfRd9F8gWfhfIFskWfhd/F34XgBd+F8kWgBfJFsoWgBeAF8oWgRfKFssWgReBF8sWghfLFswWgheCF8wWgxeEF84WhRfOFs8WhReGF9AWhxfQFtIWhxeHF9IWiBfSFtMWiBfTFtQWiBeIF9QWiReJF9QWihfUFtUWihfVFtYWihfWFtcWiheKF9cWixfXFtgWixeLF9gWjBeMF9gWjRfYFtkWjReNF9kWjhfZFtoWjhfaFtsWjheOF9sWjxfbFtwWjxeQF48XkRePF9wWkRfcFt0WkReRF90WkhfdFt4WkhfeFt8WkheSF98WkxffFuAWkxeTF+AWlBfgFuEWlBeUF+EWlRfhFuIWlReVF+IWlhfiFuMWlhfjFpcXlheWF5cXmBeYF5cXmReaF5sXnBebF+QWnBfkFuUWnBflFuYWnBecF+YWnRedF+YWnhfmFucWnhfnFugWnheeF+gWnxefF+gWoBfoFukWoBfpFuoWoBegF+oWoRfqFusWoRehF+sWohfrFuwWohfsFu0WoheiF+0WoxejF+0WpBftFu4WpBfuFu8WpBekF+8WpRelF+8WphfvFvAWphfwFvEWphemF/EWpxfxFvIWpxfyFvMWpxeoF6cXqRenF/MWqRfzFvQWqRepF/QWqhf0FvUWqhf1FvYWqheqF/YWqxf2FvcWqxerF/cWrBetF6wXrhesF/cWrheuF/cWrxevF/cWsBf3FvgWsBf4FvkWsBf5FvoWsBewF/oWsRf6FvsWsRexF/sWshf7FvwWsheyF/wWsxezF/wWtBf8Fv0WtBf+FgAXtRe1FwAXthe2FwAXtxcAFwEXtxcBFwIXtxe3FwIXuBcCFwMXuBcDFwQXuBe4FwQXuRcEFwUXuRcFFwYXuRcGFwcXuRe5FwcXuhcHF7sXuhe7F7wXuhe6F7wXvRe9FwkXvhcJFwoXvhe+FwoXvxe/FwoXwBcKFwsXwBfAFwsXwRcLFwwXwRcMFw0XwRcNFw4XwRfBFw4XwhcOFw8XwhfCFw8XwxcPFxAXwxfDFxAXxBfFF8YXxxfGFxIXxxcSFxQXxxfHFxQXyBcUFxUXyBcVFxYXyBfIFxYXyRcWFxcXyRcXFxgXyRcYFxkXyRfJFxkXyhcZFxoXyhfKFxoXyxcaFxsXyxfLFxsXzBfMFxsXzRcbFxwXzRfNFxwXzhfOFxwXzxccFx0XzxcdFx4XzxceFx8XzxfPFx8X0BcfFyAX0BfQFyAX0RcgFyEX0RfRFyEX0hchFyIX0hfSFyIX0xciFyMX0xfTFyMX1BcjFyQX1BfUFyQX1RckFyUX1RclFyYX1RfVFyYX1hfWFyYX1xcmFycX1xcnFygX1xcoFyoX1xfXFyoX2BfYFyoX2RcqFysX2RfZFysX2hcrFywX2hfaFywX2xcsFy0X2xfcF9sX3RfbFy0X3RctFy4X3RfdFy4X3hcuFy8X3hcvFzAX3hcwFzEX3hfeFzEX3xfgF98X4RffFzEX4RcxFzIX4RcyFzMX4RfhFzMX4hczFzQX4hfiFzQX4xfjFzQX5Bc1FzYX5RflFzYX5hc2FzcX5hfmFzcX5xc3FzgX5xc4FzkX5xfnFzkX6BfoFzkX6Rc5FzoX6RfpFzoX6hc6FzsX6hfqFzsX6xc7FzwX6xc8Fz0X6xfrFz0X7BfsFz0X7RftFz0X7hc9Fz4X7hfuFz4X7xc+Fz8X7xfwF0AX8RdAF0IX8RdCF0MX8RfxF0MX8hfyF0MX8xdDF0QX8xdEF0UX8xdFF0YX8xfzF0YX9Bf0F0YX9RdGF0cX9RdHF0gX9Rf1F0gX9hdIF0kX9hf2F0kX9xf3F0kX+BdJF0oX+BdKF0sX+Bf4F0sX+RdLF0wX+Rf5F0wX+hdMF00X+hf6F00X+xdNF04X+xdPF1AX/Bf9F/wX/hf8F1AX/hdQF1EX/hdRF1IX/hf+F1IX/xcAGP8XARj/F1IXARhSFwIYARgCGFoXARgBGFoXAxhaF1wXAxgDGFwXBBgEGFwXBRhcF10XBRgFGF0XBhhdF2IXBhhiF2QXBhgGGGQXBxhkF2UXBxgHGGUXCBhlF2YXCBhmF2cXCBhnF2gXCBgIGGgXCRgJGGgXChhoF2kXChhpF28XChgKGG8XCxhvF3AXCxgLGHAXDBhwF3IXDBhyFw0YDBgMGA0YDhgOGA0YDxh2F3cXEBh3FxEYEBgSGBMYFBgUGBMYFRh5F3oXFhh6FxcYFhgYGHwXGRh8F30XGRh9F34XGRh+F38XGRgaGBsYHBgdGB4YHxh/F4AXIBghGCIYIxgkGCUYJhglGCcYJhgmGCcYKBgnGCkYKBgpGCoYKBgrGIcXLBgsGIcXLRiHF4gXLRgtGIgXLhiIF4kXLhguGIkXLxiJF4oXLxiKF4sXLxgvGIsXMBiLF4wXMBgwGIwXMRiMF40XMRgxGI0XMhiNF44XMhiOF48XMhiPF5AXMhgyGJAXMxgzGJAXNBg0GJAXNRiQF5EXNRiRF5IXNRg1GJIXNhiSF5MXNhg2GJMXNxiTF5QXNxg3GJQXOBiUF5UXOBg4GJUXORiVF5YXORiWF5gXORg5GJgXOhg6GJgXOxiYF5kXOxg8GJoXPRg9GJoXPhiaF5wXPhicF50XPhg+GJ0XPxidF54XPxieF58XPxg/GJ8XQBhAGJ8XQRifF6AXQRigF6EXQRihF6IXQRiiF6MXQRhBGKMXQhhCGKMXQxijF6QXQxikF6UXQxhDGKUXRBhEGKUXRRilF6YXRRhFGKYXRhimF6cXRhinF6gXRhhGGKgXRxhHGKgXSBioF6kXSBhIGKkXSRipF6oXSRiqF6sXSRirF6wXSRhJGKwXShisF60XShhKGK0XSxhMGEsYTRhLGK0XTRitF64XTRhNGK4XThiuF68XThivF7AXThiwF7EXThixF7IXThhOGLIXTxiyF7MXTxhPGLMXUBhRGFAYUhhQGLMXUhizF7QXUhhSGLQXUxhUGLUXVRhVGLUXVhi1F7YXVhi2F7cXVhhXGFYYWBhWGLcXWBi3F7gXWBhYGLgXWRi4F7kXWRi5F7oXWRi6F70XWRhZGL0XWhhbGFwYXRhcGF4YXRheGF8YXRhgGL4XYRi+F78XYRhhGL8XYhhiGL8XYxi/F8AXYxhjGMAXZBhkGMAXZRjAF8EXZRjBF8IXZRhlGMIXZhhmGMIXZxjCF8MXZxjDF8QXZxhoGMUXaRhpGMUXahjFF8cXahhqGMcXaxjHF8gXaxhsGGsYbRhrGMgXbRjIF8kXbRhtGMkXbhjJF8oXbhhuGMoXbxhvGMoXcBjKF8sXcBhwGMsXcRjLF8wXcRhxGMwXchhyGMwXcxjMF80XcxhzGM0XdBjNF84XdBh0GM4XdRjOF88XdRjPF9AXdRh1GNAXdhjQF9EXdhh2GNEXdxh3GNEXeBjRF9IXeBh4GNIXeRh5GNIXehjSF9MXehh6GNMXexjTF9QXexjUF9UXexh7GNUXfBjVF9YXfBh8GNYXfRjWF9cXfRjXF9gXfRh9GNgXfhh+GNgXfxjYF9kXfxh/GNkXgBjZF9oXgBjaF9sXgBiAGNsXgRjbF9wXgRiBGNwXghiCGNwXgxjcF90XgxjdF94XgxiDGN4XhBjeF98XhBjfF+AXhBiEGOAXhRiFGOAXhhiGGOAXhxjgF+EXhxjhF+IXhxiHGOIXiBjiF+MXiBiIGOMXiRjjF+QXiRiJGOQXihjlF+YXixiLGOYXjBiMGOYXjRjmF+cXjRjnF+gXjRiNGOgXjhiOGOgXjxjoF+kXjxiPGOkXkBjpF+oXkBjqF+sXkBjrF+wXkBiQGOwXkRjsF+0XkRiRGO0XkhiSGO0XkxjtF+4XkxiUGJMYlRiTGO4XlRjuF+8XlRiWGJcYmBjwF/EXmRjxF/IXmRiZGPIXmhiaGPIXmxjyF/MXmxjzF/QXmxicGJsYnRibGPQXnRj0F/UXnRidGPUXnhj1F/YXnhieGPYXnxifGPYXoBj2F/cXoBigGPcXoRj3F/gXoRihGPgXohj4F/kXohj5F/oXohijGKQYpRikGKYYpRimGPwXpRj8F/0XpRilGP0Xpxj9F/4XpxinGP4XqBj+F/8XqBioGP8XqRj/FwAYqRipGAAYqhgAGAEYqhiqGAEYqxgBGAMYqxisGKsYrRirGAMYrRgDGAQYrRitGAQYrhgEGAUYrhiuGAUYrxiwGK8YsRivGAUYsRgFGAYYsRgGGAcYsRixGAcYshgHGAgYshgIGAkYshiyGAkYsxgJGAoYsxizGAoYtBi0GAoYtRgKGAsYtRi1GAsYthgLGAwYthgMGA4Ythi2GA4Ytxi4GLkYuhi5GBIYuhi6GBIYuxgSGBQYuxi7GBQYvBi8GBQYvRgUGBUYvRi9GBUYvhgVGL8Yvhi+GL8YwBi/GMEYwBjAGMEYwhjBGMMYwhjDGMQYwhjCGMQYxRjEGCsYxRgrGCwYxRjFGCwYxhjGGCwYxxgsGC0YxxjIGMcYyRjHGC0YyRgtGC4YyRjKGMkYyxjJGC4YyxguGC8YyxgvGDAYyxjLGDAYzBgwGDEYzBgxGDIYzBjMGDIYzRgyGDMYzRjNGDMYzhgzGDQYzhjOGDQYzxg0GDUYzxjPGDUY0Bg1GDYY0BjQGDYY0Rg2GDcY0Rg3GDgY0RjRGDgY0hjSGDgY0xjTGDgY1Bg4GDkY1Bg5GDoY1BjUGDoY1RjVGDoY1hg6GDsY1hjXGDwY2Bg8GD0Y2BjYGD0Y2Rg9GD4Y2Rg+GD8Y2Rg/GEAY2RjZGEAY2hhAGEEY2hhBGEIY2hjaGEIY2xhCGEMY2xhDGEQY2xjbGEQY3BhEGEUY3BjcGEUY3RjdGEUY3hhFGEYY3hhGGEcY3hjeGEcY3xjfGEcY4BjgGEcY4RhHGEgY4RhIGEkY4RhJGEoY4RjhGEoY4hhKGEsY4hjiGEsY4xhLGEwY4xjjGEwY5BjkGEwY5RhMGE0Y5RhNGE4Y5RhOGE8Y5RhPGFAY5RhQGFEY5RjlGFEY5hjmGFEY5xjnGFEY6BhRGFIY6BhSGFMY6BhTGOkY6BjpGOoY6BjoGOoY6xhUGFUY7BjsGFUY7RhVGFYY7RhWGFcY7RjtGFcY7hhXGFgY7hhYGFkY7hhZGFoY7hhaGO8Y7hjuGO8Y8BjxGFsY8hhbGF0Y8hjyGF0Y8xj0GPUY9hj1GPcY9hj3GPgY9hj4GPkY9hj2GPkY+hj6GPkY+xhiGGMY/BhjGGQY/BhkGGUY/Bj8GGUY/RhlGGYY/Rj9GGYY/hhmGGcY/hhoGGkY/xj/GGkYABkAGWkYARlpGGoYARlqGGsYARlrGGwYARkBGWwYAhkDGQIZBBkCGWwYBBlsGG0YBBltGG4YBBkEGW4YBRkFGW4YBhluGG8YBhkGGW8YBxlvGHAYBxlwGHEYBxkHGXEYCBkIGXEYCRlxGHIYCRkJGXIYChlyGHMYChkKGXMYCxlzGHQYCxl0GHUYCxl1GHYYCxl2GHcYCxkLGXcYDBkMGXcYDRl3GHgYDRl4GHkYDRkNGXkYDhkOGXkYDxl5GHoYDxkPGXoYEBl6GHsYEBl7GHwYEBkQGXwYERl8GH0YERkRGX0YEhl9GH4YEhkSGX4YExl+GH8YExkTGX8YFBl/GIAYFBmAGIEYFBkUGYEYFRmBGIIYFRkVGYIYFhmCGIMYFhmDGIQYFhmEGIUYFhkWGYUYFxmFGIYYFxkXGYYYGBkYGYYYGRmGGIcYGRmHGIgYGRkZGYgYGhmIGIkYGhkbGRoZHBkaGYkYHBmJGIoYHBmLGIwYHRkdGYwYHhkeGYwYHxmMGI0YHxmNGI4YHxkfGY4YIBkgGY4YIRmOGI8YIRmPGJAYIRmQGJEYIRkhGZEYIhmRGJIYIhkiGZIYIxmSGJMYIxkjGZMYJBmTGJQYJBklGSYZJxknGSYZKBkmGSkZKBkoGSkZKhkpGZYYKhkqGZYYKxmWGJgYKxmYGCwZKxkrGSwZLRktGSwZLhkuGSwZLxksGTAZLxkwGTEZLxkvGTEZMhkxGTMZMhk0GTIZNRkyGTMZNRmdGJ4YNhmeGJ8YNhk1GTcZOBmfGKAYORk5GaAYOhmgGKEYOhk6GaEYOxmhGKIYOxmkGKMYPBk8GaMYPRk9GaMYPhmjGKUYPhmlGKcYPhk+GacYPxmnGKgYPxmoGKkYPxlAGT8ZQRk/GakYQRlBGakYQhmpGKoYQhmqGKsYQhlCGasYQxmrGKwYQxlDGawYRBlEGawYRRmsGK0YRRmtGK4YRRlFGa4YRhmuGK8YRhmvGLAYRhlHGUYZSBlGGbAYSBlIGbAYSRmwGLEYSRmxGLIYSRmyGLMYSRmzGLQYSRlJGbQYShlKGbQYSxm0GLUYSxlLGbUYTBm1GLYYTBlMGbYYTRm2GLcYTRlNGbcYThm4GLoYTxlQGU8ZURlPGboYURm6GLsYURlRGbsYUhm7GLwYUhlSGbwYUxlTGbwYVBm8GL0YVBm9GL4YVBlUGb4YVRm+GMAYVRlWGVcZWBnAGMIYWRnCGMUYWRnFGMYYWRlYGVoZWxlcGVsZXRlbGVoZXRnGGMcYXhnHGMgYXhleGcgYXxlfGcgYYBnIGMkYYBnJGMoYYBlgGcoYYRnKGMsYYRnLGMwYYRlhGcwYYhnMGM0YYhliGc0YYxnNGM4YYxljGc4YZBlkGc4YZRnOGM8YZRllGc8YZhnPGNAYZhnQGNEYZhnRGNIYZhlmGdIYZxnSGNMYZxlnGdMYaBnTGNQYaBnUGNUYaBloGdUYaRlpGdUYahnVGNYYahlqGdYYaxnXGNgYbBlsGdgYbRnYGNkYbRnZGNoYbRnaGNsYbRltGdsYbhnbGNwYbhluGdwYbxlvGdwYcBncGN0YcBlxGXAZchlwGd0YchndGN4YchneGN8YchlzGXIZdBlyGd8YdBnfGOAYdBl0GeAYdRngGOEYdRnhGOIYdRl1GeIYdhniGOMYdhl2GeMYdxnjGOQYdxl3GeQYeBnkGOUYeBnlGOYYeBl4GeYYeRnmGOcYeRl5GecYehl6GecYexnnGOgYexl7GegYfBnoGOsYfBl8GesYfRl+GX8ZgBmAGX8ZgRnsGO0YghntGO4YghnuGPAYghmBGfEYgxnxGPIYgxmDGfIYhBnyGPMYhBmFGfQYhhmHGYQZiBmGGfQYiRmJGfQYihn0GPYYihn2GPoYihmKGfoYixmLGfoYjBmMGfoYjRn6GPsYjRn8GP0YjhmNGY8ZkBmRGZIZkxmSGf8Ykxn/GAAZkxmTGQAZlBmVGZQZlhmUGQAZlhkAGQEZlhkBGQIZlhmWGQIZlxkCGQMZlxmXGQMZmBmZGZgZmhmYGQMZmhmaGQMZmxkDGQQZmxkEGQUZmxmbGQUZnBkFGQYZnBmdGZwZnhmcGQYZnhkGGQcZnhkHGQgZnhmeGQgZnxmfGQgZoBkIGQkZoBmgGQkZoRkJGQoZoRmhGQoZohkKGQsZohkLGQwZohmiGQwZoxkMGQ0ZoxmjGQ0ZpBkNGQ4ZpBmkGQ4ZpRmlGQ4ZphkOGQ8ZphkPGRAZphkQGREZphmmGREZpxkRGRIZpxkSGRMZpxmnGRMZqBkTGRQZqBmoGRQZqRkUGRUZqRmpGRUZqhkVGRYZqhkWGRcZqhmqGRcZqxkXGRgZqxmrGRgZrBmsGRgZrRkYGRkZrRkZGRoZrRmtGRoZrhkaGRsZrhmuGRsZrxmvGRsZsBkbGRwZsBkcGbEZsBmwGbEZshmxGbMZshmyGbMZtBkfGSAZtRm1GSAZthm2GSAZtxkgGSEZtxkhGSIZtxm3GSIZuBkiGSMZuBm5GSYZuhkmGSUZuhm6GSUZuxm7GSUZvBklGScZvBm8GScZvRm9GScZvhknGSgZvhm+GSgZvxkoGSoZvxkqGSsZvxkrGS0ZvxktGS4Zvxm/GS4ZwBnAGS4ZwRkuGS8ZwRkvGTIZwRnBGTIZwhkyGTQZwhnCGTQZwxk0GTUZwxnDGTUZxBnEGTUZxRk1GTgZxRnFGTgZxhk5GToZxxnIGckZyhnJGcsZyhnLGTwZyhk8GT0ZyhnKGT0ZzBnMGT0ZzRk9GT4ZzRk+GT8ZzRk/GUAZzRnNGUAZzhnOGUAZzxlAGUEZzxlBGUIZzxnPGUIZ0BnQGUIZ0RlCGUMZ0RnSGdMZ1BnUGdMZ1RnWGUQZ1xnXGUQZ2BlEGUUZ2BlFGUYZ2BnYGUYZ2RlGGUcZ2RnZGUcZ2hnbGdoZ3BnaGUcZ3BlHGUgZ3BlIGUkZ3BlJGUoZ3BncGUoZ3RlKGUsZ3RndGUsZ3hlLGUwZ3hneGUwZ3xlMGU0Z3xlNGU4Z3xngGU8Z4RlPGVAZ4RnhGVAZ4hniGVAZ4xnjGVAZ5BlQGVEZ5BlRGVIZ5BnkGVIZ5RlSGVMZ5RnlGVMZ5hlTGVQZ5hlUGVUZ5hnnGVYZ6BlWGVgZ6BlYGVsZ6BlbGVwZ6BnoGVwZ6RnpGVwZ6hnqGVwZ6xlcGV0Z6xleGV8Z7BnsGV8Z7RlfGWAZ7RntGWAZ7hnuGWAZ7xlgGWEZ7xlhGWIZ7xnvGWIZ8BliGWMZ8BnxGfAZ8hnwGWMZ8hljGWQZ8hnyGWQZ8xnzGWQZ9BlkGWUZ9Bn1GfQZ9hn0GWUZ9hllGWYZ9hlmGWcZ9hn2GWcZ9xlnGWgZ9xn4GfcZ+Rn5GfcZ+hn3GWgZ+hloGWkZ+hn6GWkZ+xn7GWkZ/BlpGWoZ/Bn8GWoZ/RlqGWsZ/Rn9GWsZ/hn/GWwZABpsGW0ZABptGW4ZABoAGm4ZARpuGW8ZARpvGXAZARoBGnAZAhpwGXEZAhoCGnEZAxoEGgUaBhpxGXIZBxpyGXMZBxoGGggaCRoJGggaChpzGXQZCxp0GXUZCxp1GXYZCxoLGnYZDBoMGnYZDRp2GXcZDRoOGg8aEBoQGg8aERoPGhIaERoSGhMaERoRGhMaFBoTGhUaFBoUGhUaFhp6GXsZFxoYGhcaGRoXGnsZGRp7GXwZGRp8GX0ZGRp9GRoaGRobGhwaHRodGhwaHhofGoAZIBqAGYEZIBqBGYMZIBqDGYQZIBogGoQZIRqEGYcZIRohGocZIhqHGYkZIhoiGokZIxqJGYoZIxojGooZJBqKGYsZJBokGosZJRqLGYwZJRolGowZJhqMGY0ZJhqNGZAZJhomGpAZJxqRGZMZKBooGpMZKRqTGZQZKRqUGZUZKRopGpUZKhoqGpUZKxqVGZYZKxqWGZcZKxqXGZgZKxorGpgZLBosGpgZLRqYGZkZLRotGpkZLhouGpkZLxqZGZoZLxqaGZsZLxqbGZwZLxqcGZ0ZLxovGp0ZMBowGp0ZMRqdGZ4ZMRqeGZ8ZMRqfGaAZMRoyGjEaMxoxGqAZMxozGqAZNBqgGaEZNBo0GqEZNRqhGaIZNRqiGaMZNRo1GqMZNhqjGaQZNho3GjYaOBo2GqQZOBqkGaUZOBo4GqUZORo5GqUZOhqlGaYZOhqmGacZOho6GqcZOxqnGagZOxo7GqgZPBo8GqgZPRqoGakZPRqpGaoZPRqqGasZPRo9GqsZPhqrGawZPho/Gj4aQBo+GqwZQBqsGa0ZQBpAGq0ZQRqtGa4ZQRpBGq4ZQhquGa8ZQhpCGq8ZQxqvGbAZQxpDGrAZRBqwGbIZRBpEGrIZRRqyGbQZRRpGGkcaSBpIGkcaSRpHGkoaSRpKGroZSRq6GbsZSRpJGrsZSxq7GbwZSxpLGrwZTBpMGrwZTRq8Gb0ZTRpNGr0ZThpOGr0ZTxq9Gb4ZTxq+Gb8ZTxq/GcAZTxpPGsAZUBpQGsAZURrAGcEZURrBGcIZURpRGsIZUhpSGsIZUxrCGcMZUxpTGsMZVBrDGcQZVBrEGcUZVBpUGsUZVRrFGcYZVRpVGsYZVhrGGVcaVhpWGlcaWBrIGcoZWRrKGcwZWRpZGswZWhpaGswZWxrMGc0ZWxrNGc4ZWxpbGs4ZXBrOGc8ZXBpdGlwaXhpcGs8ZXhrPGdAZXhpeGtAZXxrQGdEZXxpfGtEZYBrUGdUZYRrWGdcZYBrXGWIaYBpjGmAaZBpgGmIaZBpkGmIaZRpiGtcZZRrXGdgZZRrYGdkZZRrZGdoZZRpmGmcaaBraGdsZaRppGtsZahrbGdwZahrcGd0ZahrdGd4ZahpqGt4ZaxpsGm0abhrgGeEZbxrhGeIZbxpvGuIZcBpwGuIZcRpxGuIZchriGeMZchpyGuMZcxpzGuMZdBrjGeQZdBp0GuQZdRrkGeUZdRp1GuUZdhp3GngaeRp4GucZeRrnGegZeRroGekZeRp5GukZehp6GukZexrpGeoZexp7GuoZfBp9Gn4afxrsGe0ZgBqAGu0ZgRrtGe4ZgRqBGu4ZghruGe8ZghrvGfAZghrwGfEZghqCGvEZgxqDGvEZhBqEGvEZhRrxGfIZhRryGfMZhRqFGvMZhhrzGfQZhhr0GfUZhhqHGoYaiBqGGvUZiBr1GfYZiBr2GfcZiBr3GfgZiBqIGvgZiRqJGvgZihr4GfkZihqKGvkZixr5GfoZixr6GfsZixqLGvsZjBr7GfwZjBqMGvwZjRr8Gf0ZjRqNGv0Zjhr9Gf4Zjhr/GQAajxoAGgEajxqPGgEakBoBGgIakBoCGgMakBqRGgQakhqSGgQakxoEGgYakxoGGgkakxqTGgkalBoJGgoalBoKGpUalBqUGpUalhqWGpUalxqVGg4alxoOGhAalxoQGhEalxqXGhEamBoRGhQamBqYGhQamRoUGhYamRoWGpoamRqZGpoamxqbGpoanBqaGhsanBobGh0anBqcGh0anRqdGh0anhodGh4anhofGiAanxogGiEanxqfGiEaoBohGiIaoBqgGiIaoRoiGiMaoRqhGiMaohojGiQaohqiGiQaoxokGiUaoxqjGiUapBolGiYapBqkGiYapRomGicapRqlGicaphooGikapxopGioapxqnGioaqBqoGioaqRoqGisaqRorGiwaqRqpGiwaqhosGi0aqhqrGqoarBqqGi0arBotGi4arBqsGi4arRqtGi4arhouGi8arhovGjAarhquGjAarxowGjEarxoxGjIarxqvGjIasBoyGjMasBqwGjMasRozGjQasRqxGjQasho0GjUasho1GjYashqyGjYasxo2GjcasxqzGjcatBq0GjcatRo3GjgatRq1Gjgatho4Gjkathq2Gjkatxo5Gjoatxo6Gjsatxq3GjsauBq5Grgauhq4Gjsauho7Gjwauhq6Gjwauxo8Gj0auxo9Gj4auxo+Gj8auxq7Gj8avBo/GkAavBq8GkAavRpAGkEavRq9GkEavhpBGkIavhq+GkIavxpCGkMavxq/GkMawBpDGkQawBrBGsIawxrCGkgawxrDGkgaxBpIGkkaxBpJGksaxBrFGsQaxhrEGksaxhrGGksaxxpLGkwaxxrHGkwayBrIGkwayRpMGk0ayRrJGk0ayhpNGk4ayhrKGk4ayxpOGk8ayxpPGlAayxrLGlAazBrMGlAazRpQGlEazRpRGlIazRrNGlIazhrPGtAa0RrQGs4a0RrOGlIa0RpSGlMa0RpTGlQa0RrRGlQa0hrSGlQa0xpUGlUa0xpVGlYa0xrTGlYa1BrUGlYa1RpWGlga1RrVGlga1hpYGtca1hrWGtca2BrYGtca2RpaGlsa2hpbGlwa2hrZGtsa3BrbGt0a3BrcGt0a3hreGt0a3xpdGl4a4BpeGl8a4BrgGl8a4RpfGmAa4RpgGmMa4RriGuMa5BrjGuUa5BrlGuYa5BrkGuYa5xroGuka6hrqGuka6xrpGmYa6xpmGmga6xrsGmka7RrtGmka7hppGmoa7hpqGmsa7hpvGnAa7xrvGnAa8BpwGnEa8BrwGnEa8RryGvEa8xrxGnEa8xpxGnIa8xpyGnMa8xrzGnMa9Br0GnMa9RpzGnQa9Rp0GnUa9Rr1GnUa9hp1GnYa9hr3Gvga+Rp3Gnka+hp5Gnoa+hr6Gnoa+xp6Gnsa+xr7Gnsa/Br8Gnsa/Rp7Gnwa/Rr+GoAa/xr/GoAaABuAGoEaABuBGoIaABuCGoMaABsAG4MaARuDGoQaARsBG4QaAhuEGoUaAhsCG4UaAxuFGoYaAxuGGocaAxsDG4caBBsEG4caBRuHGogaBRuIGokaBRsGGwUbBxsFG4kaBxuJGooaBxsHG4oaCBsIG4oaCRuKGosaCRuLGowaCRsJG4waChsKG4waCxuMGo0aCxsLG40aDBuNGo4aDBsNGw4bDxsOG5EaDxuRGpIaDxsPG5IaEBsQG5IaERuSGpMaERsRG5MaEhuTGpQaEhsSG5QaExuUGpYaExsTG5YaFBsUG5YaFRsVG5YaFhuWGpcaFhsWG5caFxuXGpgaFxuYGpkaFxsXG5kaGBsYG5kaGRuZGpsaGRsZG5saGhubGpwaGhucGp0aGhsaG50aGxsbG50aHBudGp4aHBujGqQaHRsdG6QaHhukGqUaHhulGqYaHhumGh8bHhseGx8bIBshG6gaIhsiG6gaIxuoGqkaIxupGqoaIxsjG6oaJBuqGqsaJBskG6saJRurGqwaJRusGq0aJRslG60aJhsmG60aJxutGq4aJxuuGq8aJxsnG68aKBuvGrAaKBsoG7AaKRuwGrEaKRspG7EaKhuxGrIaKhuyGrMaKhsqG7MaKxuzGrQaKxsrG7QaLBu0GrUaLBssG7UaLRu1GrYaLRstG7YaLhu2GrcaLhsuG7caLxu3GrgaLxu4GrkaLxsvG7kaMBswG7kaMRu5GroaMRu6GrsaMRu7GrwaMRsxG7waMhsyG7waMxu8Gr0aMxu9Gr4aMxszG74aNBu+Gr8aNBs0G78aNRs2GzcbOBs3G8EaOBvBGsMaOBvDGsQaOBvEGsUaOBs4G8UaORs5G8UaOhvFGsYaOhvGGscaOhvHGsgaOhs6G8gaOxs7G8gaPBvIGskaPBvJGsoaPBs8G8oaPRs9G8oaPhvKGssaPhvLGswaPhs+G8waPxvMGs0aPxvNGs4aPxvOGtAaPxs/G9AaQBtAG9AaQRvQGs8aQRtBG88aQhtCG88aQxvPGtEaQxvRGtIaQxvSGtMaQxvTGtQaQxtDG9QaRBvUGtUaRBtEG9UaRRvVGtYaRRvWGtgaRRtFG9gaRhtGG9gaRxvYGtkaRxvZGtwaRxvcGt4aRxtHG94aSBtIG94aSRveGt8aSRvfGuMaSRvjGuIaSRtJG+IaShtKG+IaSxviGuQaSxtLG+QaTBvkGucaTBvoGuoaTRtNG+oaThtPG+waUBvsGu0aUBtRG1AbUhtQG+0aUhvtGu4aUhvvGvAaUxvwGvEaUxtTG/EaVBvxGvIaVBtUG/IaVRvyGvMaVRvzGvQaVRtWG1cbWBtYG1cbWRtXG1obWRtaG1sbWRtZG1sbXBtbG/oaXBv6GvsaXBtcG/saXRv7GvwaXRtdG/waXhv8Gv0aXhv+Gv8aXxtfG/8aYBtgG/8aYRthG/8aYhv/GgAbYhsAGwEbYhtiGwEbYxsBGwIbYxtjGwIbZBsCGwMbZBsDGwQbZBtkGwQbZRtlGwQbZhsEGwUbZhtmGwUbZxsFGwYbZxtnGwYbaBtoGwYbaRsGGwcbaRsHGwgbaRtpGwgbahsIGwkbahtrG2obbBtqGwkbbBsJGwobbBtsGwobbRsKGwsbbRttGwsbbhsLGwwbbhsNGw8bbxsPGxAbbxtvGxAbcBsQGxEbcBtwGxEbcRsRGxIbcRtxGxIbchsSGxMbchtyGxMbcxsTGxQbcxtzGxQbdBsUGxUbdBt0GxUbdRsVGxYbdRt1GxYbdhsWGxcbdhsXGxgbdht2Gxgbdxt3GxgbeBsYGxkbeBt4GxkbeRsZGxobeRt6G3kbext5GxobexsaGxsbext7GxsbfBt8GxsbfRsbGxwbfRscG34bfRt9G34bfxshGyIbgBuAGyIbgRsiGyMbgRsjGyQbgRskGyUbghuDG4IbhBuCGyUbhBslGyYbhBuEGyYbhRuFGyYbhhsmGycbhhsnGygbhhuGGygbhxuIG4cbiRuHGygbiRsoGykbiRuJGykbihspGyobihsqGysbihuKGysbixsrGywbixuLGywbjBssGy0bjBstGy4bjBuNG4wbjhuMGy4bjhuOGy4bjxsuGy8bjxsvGzAbjxuPGzAbkBswGzEbkBsxGzIbkBuQGzIbkRuRGzIbkhuSGzIbkxsyGzMbkxszGzQbkxs0GzUbkxuTGzUblBuVGzYblhs2Gzgblhs4GzkblhuWGzkblxuXGzkbmBs5GzobmBs6GzsbmBuYGzsbmRuZGzsbmhs7Gzwbmhs8Gz0bmhuaGz0bmxubGz0bnBs9Gz4bnBs+Gz8bnBucGz8bnRs/G0AbnRudG0AbnhtAG0EbnhueG0EbnxtBG0IbnxufG0IboBtCG0MboBtDG0QboBugG0QboRtEG0UboRtFG0YboRuhG0YbohuiG0YboxtGG0cboxujG0cbpBtHG0gbpBukG0gbpRtIG0kbpRtJG0obpRulG0obphtKG0sbphumG0sbpxtLG0wbpxuoG6kbqhtNG04bqxusG6obrRurG04brhutG1AbrxtQG1EbrxuvG1EbsBtRG1IbsBtTG1QbsRuwG7IbsxuyG1YbsxuzG1YbtBtWG1gbtBu0G1gbtRu1G1gbthtYG1kbthtZG1wbthu2G1wbtxtcG10btxu3G10buBtdG14buBteG7kbuBu4G7kbuhtgG2Ebuxu7G2EbvBthG2IbvBtiG2MbvBu8G2MbvRtjG2QbvRtkG2UbvRu9G2UbvhtlG2Ybvhu+G2YbvxtmG2cbvxtnG2gbvxu/G2gbwBvAG2gbwRtoG2kbwRvBG2kbwhvDG8IbxBvCG2kbxBtpG2obxBtqG2sbxBvEG2sbxRtrG2wbxRtsG20bxRvGG8cbyBvHG28byBtvG3AbyBvIG3AbyRvJG3AbyhtwG3EbyhtxG3IbyhvKG3IbyxtyG3MbyxvLG3MbzBvNG8wbzhvMG3MbzhtzG3Qbzht0G3UbzhvOG3Ubzxt1G3Ybzxt2G3cbzxvPG3cb0BvQG3cb0Rt3G3gb0RvRG3gb0ht4G3kb0ht5G3ob0hvSG3ob0xvTG3ob1Bt6G3sb1Bt7G3wb1BvVG9Qb1hvUG3wb1ht8G30b1ht9G38b1hvWG38b1xvXG38b2BvZG4Mb2huDG4Qb2huEG4Ub2hvaG4Ub2xvbG4Ub3BuFG4Yb3BuGG4cb3BvcG4cb3RuHG4gb3RvdG4gb3hveG4gb3xuIG4kb3xuJG4ob3xvfG4ob4BuKG4sb4BvgG4sb4RvhG4sb4huLG4wb4huMG40b4hviG40b4xuNG44b4xvjG44b5BuOG48b5BvkG48b5RuPG5Ab5RuQG5Eb5RvlG5Eb5huRG5Ib5hvmG5Ib5xuSG5Mb5xuTG5Qb5xvnG5Qb6BvpG5Ub6huVG5Yb6huWG5cb6hvqG5cb6xuXG5gb6xvrG5gb7BuYG5kb7BvsG5kb7RvtG5kb7huZG5ob7huaG5sb7hvuG5sb7xvvG5sb8BubG5wb8BucG50b8BvwG50b8RudG54b8RvxG54b8hueG58b8hvyG58b8xvzG58b9BufG6Ab9BugG6Eb9BuhG6Ib9Bv0G6Ib9Rv1G6Ib9huiG6Mb9hv2G6Mb9xujG6Qb9xv3G6Qb+BukG6Ub+Bv4G6Ub+RulG6Yb+Rv6G/kb+xv5G6Yb+xv7G6Yb/BumG6cb/Bv8G6cb/RuoG6ob/huqG6wb/hv+G6wb/xv/G6wbABysG60bABytG68bABwAHK8bARyvG7AbARywG7MbARwBHLMbAhyzG7QbAhwCHLQbAxy0G7UbAxwDHLUbBBy1G7YbBBy2G7cbBBwEHLcbBRwFHLcbBhy3G7gbBhwGHLgbBxy4G7obBxwHHLobCBwJHLsbChy7G7wbChy8G70bChy9G74bChwKHL4bCxwLHL4bDBy+G78bDBwMHL8bDRy/G8AbDRwNHMAbDhzAG8EbDhwOHMEbDxwPHMEbEBzBG8IbEBzCG8MbEBwRHBAcEhwQHMMbEhzDG8QbEhzEG8UbEhwTHMYbFBzGG8gbFBzIG8kbFBwUHMkbFRwVHMkbFhzJG8obFhwWHMobFxzKG8sbFxwXHMsbGBzLG8wbGBwYHMwbGRzMG80bGRwZHM0bGhwaHM0bGxzNG84bGxzOG88bGxzPG9AbGxwbHNAbHBzQG9EbHBwcHNEbHRzRG9IbHRzSG9MbHRwdHNMbHhweHNMbHxzTG9QbHxzUG9UbHxwfHNUbIBwgHNUbIRzVG9YbIRzWG9cbIRwhHNcbIhzXG9gbIhzZG9obIxwjHNobJBzaG9sbJBwkHNsbJRzbG9wbJRzcG90bJRwmHCUcJxwlHN0bJxzdG94bJxwnHN4bKBzeG98bKBwoHN8bKRzfG+AbKRzgG+EbKRwpHOEbKhzhG+IbKhziG+MbKhwqHOMbKxwrHOMbLBwsHOMbLRzjG+QbLRwtHOQbLhzkG+UbLhzlG+YbLhwuHOYbLxwvHOYbMBzmG+cbMBznG+gbMBwwHOgbMRwyHOkbMxzpG+obMxwzHOobNBzqG+sbNBzrG+wbNBw0HOwbNRzsG+0bNRw1HO0bNhw2HO0bNxztG+4bNxzuG+8bNxw3HO8bOBzvG/AbOBzwG/EbOBw4HPEbORzxG/IbORw6HDkcOxw5HPIbOxzyG/MbOxw7HPMbPBzzG/QbPBz0G/UbPBz1G/YbPBw9HDwcPhw8HPYbPhz2G/cbPhz3G/gbPhw+HPgbPxz4G/kbPxz5G/obPxw/HPobQBxAHPobQRz6G/sbQRxBHPsbQhz7G/wbQhxCHPwbQxxEHP4bRRxFHP4bRhz+G/8bRhxGHP8bRxxHHP8bSBz/GwAcSBxIHAAcSRwAHAEcSRwBHAIcSRwCHAMcSRxKHEscTBxMHEscTRxNHEscThwDHAQcTxxPHAQcUBwEHAUcUBxQHAUcURwFHAYcURwGHAccURwHHAgcURxRHAgcUhxSHAgcUxwJHAocVBwKHAscVBxUHAscVRwLHAwcVRwMHA0cVRwNHA4cVRxVHA4cVhxWHA4cVxwOHA8cVxxYHFkcWhxaHFkcWxwPHBAcXBwQHBEcXBxdHF4cXxxfHF4cYBxeHBMcYBwTHBQcYBwUHBUcYBxgHBUcYRxhHBUcYhwVHBYcYhwWHBccYhwXHBgcYhxiHBgcYxwYHBkcYxxjHBkcZBwZHBocZBxkHBocZRxlHBocZhxmHBocZxwaHBscZxwbHBwcZxxnHBwcaBxoHBwcaRwcHB0caRxpHB0cahwdHB4cahxqHB4caxweHB8caxwfHCAcaxxrHCAcbBxsHCAcbRwgHCEcbRxtHCEcbhwhHCIcbhxuHCIcbxwjHCQccBxwHCQccRxyHHEccxxxHCQccxwkHCUccxwlHCYccxxzHCYcdBx0HCYcdRwmHCccdRx1HCccdhx2HCccdxwnHCgcdxwoHCkcdxx4HHcceRx3HCkceRwpHCoceRwqHCsceRx5HCscehx6HCscexwrHCwcexwsHC0cexx7HC0cfBwtHC4cfBwuHC8cfBx8HC8cfRwvHDAcfRwwHDEcfRx+HDIcfxx/HDIcgBwyHDMcgBwzHDQcgByAHDQcgRw0HDUcgRyBHDUcghw1HDYcghw2HDccghyCHDccgxyDHDcchBw3HDgchBw4HDkchByEHDkchRw5HDochRyFHDochhyGHDochxw6HDschxw7HDwchxw8HD0chxyHHD0ciByIHD0ciRw9HD4ciRw+HD8ciRw/HEAciRyJHEAcihyKHEAcixxAHEEcixxBHEIcixyLHEIcjByMHEIcjRyOHEUcjxyPHEUckBxFHEYckByQHEYckRyRHEYckhxGHEcckhySHEcckxyTHEcclBxHHEgclByUHEgclRxIHEkclRxJHJYclRyVHJYclxyWHJgclxyXHJgcmRyYHE8cmRxPHFAcmRyZHFAcmhyaHFAcmxxQHFEcmxxRHFIcmxycHJscnRybHFIcnRxSHFMcnRydHFMcnhxUHFUcnxyfHFUcoBxVHFYcoByhHKIcoxyiHKQcoxyjHKQcpRykHKYcpRynHFgcqBxYHFocqByoHFocqRxaHFscqRypHFscqhxdHF8cqxyrHF8crBxfHGAcrBxgHGEcrBysHGEcrRytHGEcrhxhHGIcrhxiHGMcrhyuHGMcrxyvHGMcsBxjHGQcsBxkHGUcsBywHGUcsRxlHGYcsRyxHGYcshyzHLQctRy0HLIctRyyHGYctRy1HGYcthxmHGccthxnHGgcthy2HGgctxxoHGkctxy4HGkcuRxpHGocuRxqHGscuRy5HGscuhy6HGscuxxrHGwcuxy7HGwcvBxsHG0cvBy9HLwcvhy8HG0cvhxtHG4cvhy+HG4cvxxuHG8cvxzAHHIcwRzBHHIcwhxyHHMcwhxzHHQcwhzCHHQcwxx0HHUcwxx1HHYcwxzDHHYcxBx2HHccxBx3HHgcxBzEHHgcxRzFHHgcxhx4HHkcxhx5HHocxhzGHHocxxx6HHscxxzHHHscyBx7HHwcyBzIHHwcyRx8HH0cyRzKHH4cyxx+HH8cyxzLHH8czBzMHH8czRx/HIAczRyAHIEczRzNHIEczhyBHIIczhzOHIIczxyCHIMczxzPHIMc0ByDHIQc0ByEHIUc0BzQHIUc0RzRHIUc0hyFHIYc0hzSHIYc0xyGHIcc0xyHHIgc0xzTHIgc1BzUHIgc1RyIHIkc1RyJHIoc1RzVHIoc1hzWHIoc1xyKHIsc1xyLHIwc1xzXHIwc2ByMHI0c2BzZHI8c2hyPHJAc2hzaHJAc2xyQHJEc2xzbHJEc3ByRHJIc3BySHJMc3BzdHN4c3xzgHJMc4RyTHJQc4RyUHJUc4RyVHJcc4RzhHJcc4hziHJcc4xyXHJkc4xzkHOUc5hyZHJoc5xyaHJsc5xybHJwc5xzmHOgc6RzqHJwc6xycHJ0c6xydHJ4c6xyeHKIc6xyiHKEc6xzrHKEc7ByhHKMc7ByjHKUc7BztHOwc7hzsHKUc7hzuHKUc7xzvHKUc8BynHKgc8RzxHKgc8hyoHKkc8hzyHKkc8xypHKoc8xz0HPMc9RzzHKoc9Rz1HKoc9hyrHKwc9xysHK0c9xz3HK0c+BytHK4c+ByuHK8c+Bz4HK8c+RyvHLAc+RywHLEc+Rz5HLEc+hz6HLEc+xyxHLIc+xyyHLQc+xz7HLQc/Bz8HLQc/Ry0HLMc/Rz9HLMc/hz+HLMc/xyzHLUc/xy1HLYc/xy2HLcc/xwAHQEdAh24HLkcAh25HLocAh0CHbocAx26HLscAx0EHQMdBR0DHbscBR27HLwcBR28HL0cBR0FHb0cBh0GHb0cBx29HL4cBx0HHb4cCB2+HL8cCB2/HAkdCB0IHQkdCh0LHQwdDR0MHQ4dDR3CHMMcDx0PHcMcEB3DHMQcEB3EHMUcEB0RHRAdEh0QHcUcEh3FHMYcEh0SHcYcEx3GHMccEx0UHRMdFR0THcccFR0VHcccFh3HHMgcFh3IHMkcFh0XHcocGB0YHcocGR3KHMscGR3LHMwcGR0ZHcwcGh3MHM0cGh0aHc0cGx3NHM4cGx0bHc4cHB3OHM8cHB0dHRwdHh0cHc8cHh3PHNAcHh0eHdAcHx3QHNEcHx0fHdEcIB3RHNIcIB0gHdIcIR3SHNMcIR3THNQcIR0hHdQcIh3UHNUcIh0iHdUcIx3VHNYcIx0jHdYcJB3WHNccJB0kHdccJR3XHNgcJR0lHdgcJh0nHdkcKB3ZHNocKB3aHNscKB0oHdscKR3bHNwcKR0pHdwcKh0qHdwcKx3dHN8cLB0tHeAcLh0uHeAcLx3gHOEcLx3hHOIcLx0vHeIcMB0wHeIcMR3iHOMcMR3kHOYcMh3mHOkcMh0yHekcMx3qHOscNB3rHOwcNB3sHO0cNB00He0cNR01He0cNh3tHO4cNh3uHO8cNh02He8cNx3vHPAcNx04HfEcOR3xHPIcOR05HfIcOh3yHPMcOh06HfMcOx3zHPQcOx08HT0dPh30HPUcPx0+HUAdQR1CHfccQx1DHfccRB33HPgcRB1EHfgcRR34HPkcRR35HPocRR1FHfocRh36HPscRh1GHfscRx1HHfscSB37HPwcSB1IHfwcSR38HP0cSR1JHf0cSh39HP4cSh1LHf4cTB3+HP8cTB0AHQIdTR1NHQIdTh0CHQMdTh0DHQQdTh1OHQQdTx1PHQQdUB0EHQUdUB0FHQYdUB1QHQYdUR0GHQcdUR1RHQcdUh0HHQgdUh0IHQodUh0LHQ0dUx0PHRAdVB0QHREdVB1UHREdVR1WHVUdVx1VHREdVx0RHRIdVx1XHRIdWB0SHRMdWB0THRQdWB1YHRQdWR1aHVsdXB1bHV0dXB1dHRcdXB0XHRgdXB1cHRgdXh0YHRkdXh0ZHRodXh1eHRodXx1fHRodYB0aHRsdYB1gHRsdYR0bHRwdYR0cHR0dYR1hHR0dYh1iHR0dYx0dHR4dYx0eHR8dYx1jHR8dZB0fHSAdZB1kHSAdZR1lHSAdZh0gHSEdZh1mHSEdZx0hHSIdZx1nHSIdaB0iHSMdaB0jHSQdaB1oHSQdaR0kHSUdaR1pHSUdah0lHSYdah1qHSYdax0mHWwdax1rHWwdbR0oHSkdbh1uHSkdbx0pHSodbx1vHSodcB1wHSodcR0qHSsdcR1yHXMddB0tHS4ddR11HS4ddh0uHS8ddh12HS8ddx0vHTAddx14HXkdeh15HTIdeh0yHTMdeh00HTUdex17HTUdfB18HTUdfR01HTYdfR19HTYdfh02HTcdfh1/HTgdgB04HTkdgB2AHTkdgR05HTodgR2CHYMdhB2EHYMdhR2FHYMdhh08HT4dhx2HHT4diB0+HUEdiB2IHUEdiR1DHUQdih1EHUUdih1FHUYdih2KHUYdix1GHUcdix2LHUcdjB1HHUgdjB2MHUgdjR1IHUkdjR2NHUkdjh1JHUodjh2PHZAdkR2RHZIdkx2SHZQdkx2UHZUdkx1OHU8dlh2WHU8dlx1PHVAdlx2XHVAdmB2YHVAdmR1QHVEdmR2ZHVEdmh1RHVIdmh1VHVYdmx2cHZ0dnh2eHZ0dnx2fHZ0doB1WHVcdoR1XHVgdoR1YHVkdoR2gHVodoh1aHVwdoh1cHV4doh1eHV8doh2iHV8dox1fHWAdox2jHWAdpB2kHWAdpR1gHWEdpR1hHWIdpR2lHWIdph2mHWIdpx1iHWMdpx1jHWQdpx2nHWQdqB2oHWQdqR1kHWUdqR1lHWYdqR1mHWcdqR2pHWcdqh1nHWgdqh2qHWgdqx1oHWkdqx1pHWodqx2rHWodrB1qHWsdrB2sHWsdrR2tHWsdrh1rHW0drh1uHW8drx2vHW8dsB1vHXAdsB2wHXAdsR1wHXEdsR2xHXEdsh1yHXQdsx2yHXUdtB11HXYdtB20HXYdtR21HXYdth12HXcdth22HXcdtx13HXsdtx17HXwdtx23HXwduB18HX0duB19HX4duB24HX4duR1+HboduR25Hbodux26Hbwdux29HYQdvh2EHYUdvh2+HYUdvx2FHYYdvx2HHYgdwB3AHYgdwR2IHYkdwR2JHcIdwR3BHcIdwx3EHcUdxh3GHcUdxx3FHcgdxx3HHcgdyR3IHcodyR3LHY8dzB2PHZEdzB3MHZEdzR2RHZMdzR2THc4dzR3NHc4dzx2XHZgd0B3QHZgd0R2YHZkd0R2ZHZod0R3RHZod0h2aHdMd0h2fHaAd1B2gHaId1B2iHaMd1B3UHaMd1R2jHaQd1R3VHaQd1h2kHaUd1h3WHaUd1x2lHaYd1x3XHaYd2B3YHaYd2R2mHacd2R2nHagd2R3ZHagd2h2oHakd2h3aHakd2x2pHaod2x3bHaod3B2qHasd3B2rHawd3B3cHawd3R3dHawd3h2sHa0d3h3eHa0d3x2tHa4d3x3gHa8d4R2vHbAd4R3hHbAd4h2wHbEd4h3jHeQd5R3lHeQd5h2xHbId5x2yHbQd5x3nHbQd6B20HbUd6B3oHbUd6R21HbYd6R22Hbcd6R3pHbcd6h23Hbgd6h3qHbgd6x24Hbkd6x3rHbkd7B3sHbkd7R25Hbsd7R3uHb0d7x29Hb4d7x3vHb4d8B3wHb4d8R3yHcAd8x3zHcAd9B30HcAd9R3AHcEd9R3BHcMd9R32HcYd9x3GHccd9x33Hccd+B34Hccd+R3HHckd+R35Hckd+h37Hcwd/B39Hfwd/h38Hcwd/h3MHc0d/h3NHc8d/h3+Hc8d/x3PHQAe/x3/HQAeAR4AHgIeAR7XHdgdAx4DHtgdBB4EHtgdBR7YHdkdBR4FHtkdBh7ZHdodBh4GHtodBx7aHdsdBx7bHdwdBx4HHtwdCB7cHd0dCB4IHt0dCR7dHd4dCR7eHd8dCR4JHt8dCh7gHeEdCx4LHuEdDB7hHeIdDB4MHuIdDR4OHg8eEB4RHhIeEx4THhIeFB4UHhIeFR4SHhYeFR4VHhYeFx4YHhkeGh4aHhkeGx4cHugdHR7oHekdHR7pHeodHR4dHuodHh7qHesdHh7rHewdHh4eHuwdHx4fHuwdIB7sHe0dIB4hHu4dIh7uHe8dIh7vHfAdIh4iHvAdIx7wHfEdIx7zHfQdJB4kHvQdJR4mHiceKB4nHvYdKB72HfcdKB73HfgdKB4oHvgdKR74HfkdKR4pHvkdKh4rHvwdKh78Hf0dKh4qHv0dLB4sHv0dLR79Hf4dLR7+Hf8dLR7/HQEeLR4FHgYeLh4uHgYeLx4GHgceLx4HHggeLx4vHggeMB4IHgkeMB4wHgkeMR4xHgkeMh4JHgoeMh4yHgoeMx4LHgweNB4MHg0eNB40Hg0eNR41Hg0eNh4OHhAeNx44HhMeOR4THhQeOR45HhQeOh4UHhUeOh4VHhceOh46HhceOx47HhcePB4aHhsePR4cHh0ePh4dHh4ePh4eHh8ePh4/HiQeQB4kHiUeQB4uHi8eQR4vHjAeQR4wHjEeQR5BHjEeQh4xHjIeQh5CHjIeQx4yHjMeQx4="),c=>c.charCodeAt(0)).buffer)};



;// Lake surface in metres. Keep strength() and freezeMargin in phase.
// The values here tune play, they are not a real ice safety calculation.
(()=>{
'use strict';
const {sin,cos,hypot,max,min}=Math;
const glsl=`
uniform vec4 iceHoles[8];
uniform int holeCount;
float freezeMargin(vec2 q,float depth){
 return season.w-(.044+.535*smoothstep(.04,4.2,depth)+.038*sin(q.x*.31+q.y*.21)
  +.03*sin(q.y*.43)+.017*sin(q.x*.84-q.y*.53)+.45*(1.-smoothstep(2.,9.,length(q-vec2(133.,-204.)))));
}
float iceVeins(vec2 w) {
 vec2 cell=floor(w),f=fract(w);
 vec2 edge=vec2(10.);
 for(int iy=-1;iy<=1;iy++)for(int ix=-1;ix<=1;ix++){
   vec2 offset=vec2(ix,iy),s=cell+offset;
   vec2 rnd=fract(sin(vec2(dot(s,vec2(41.13,73.78)),dot(s,vec2(53.72,11.58))))*4163.31);
   vec2 d=offset+.08+.84*rnd-f;
   float t=dot(d,d);
   edge=vec2(min(t,edge.x),min(max(t,edge.x),edge.y));
 }
 return edge.y-edge.x;
}
float driftNoise(vec2 pos){
 vec2 i=floor(pos),f=fract(pos);f=f*f*(3.-2.*f);
 vec4 n=fract(sin(dot(i,vec2(71.,193.))+vec4(0.,71.,193.,264.))*4782.137);
 return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
}
vec4 lakeIce(vec3 p,float depth,vec3 v,vec4 water) {
 vec2 q=p.xz;
 float margin=freezeMargin(q,depth),r=length(eye-p);
 if(margin<-.035)return water;
 float rockN=texture(rock,q*.57).g;
 float speck=N(q*.56);
 float field=N(q*.023);
 float dist=100.;
 for(int i=0;i<8;i++){
  if(i>=holeCount)break;
  vec4 h=iceHoles[i];dist=min(dist,length(q-h.xy)-h.z);
 }
 dist+=.08*(speck-.5)+.04*(rockN-.5);
 float solid=smoothstep(-.006,.018,margin+.022*(speck-.5)+.023*(field-.5))*smoothstep(-.012,.012,dist);
 if(solid<.001)return water;
 float thin=1.-smoothstep(.0,.19,margin);
 float rim=1.-smoothstep(.0,.064,dist);
 vec2 b=texture(noiseMap,q*.19).gb-.5;
 float fleck=texture(rock,q*2.).g;
 vec2 drift=vec2(q.x+.48*q.y,q.y-.48*q.x);
 float eddy=driftNoise(q*.18);
 float windrow=driftNoise(drift*vec2(.09,.42)+eddy*1.65+b*.084);
 float dune=field*.14+windrow*.27+speck*.11+rockN*.14+eddy*.34;
 float powder=smoothstep(.49,.63,dune+.058*season.x-.18*thin)*smoothstep(.015,.54,season.x);
 vec2 fault=vec2(driftNoise(q*.63),driftNoise(q*.83+51.))-vec2(.5);
 vec2 st=q*vec2(.204,.267)+b*.042+.011*(rockN-.5)+fault*.054+vec2(.09*sin(q.y*.7),.07*sin(q.x*1.2));
 float line=iceVeins(st);
 float aa=clamp(.0015*r,.003,.067);
 float intact=smoothstep(.26,.75,driftNoise(q*.31+12.));
 float vein=(1.-smoothstep(.001,aa+.002,line))*.007/(aa+.007)*intact;
 float seam=(1.-smoothstep(.002,.042,line))*.068*intact;
 float hairline=abs(sin(dot(q,vec2(.72,1.179))+eddy*1.95+speck*.086));
 seam+=smoothstep(.48,.68,windrow)*(1.-smoothstep(.001,.019+aa,hairline))*.26;
 float inclusion=smoothstep(.53,.74,fleck+.15*speck)*(1.-smoothstep(2.,10.,r));
 vec2 uvMirror=gl_FragCoord.xy/viewport;
 vec3 land=texture(mirror,clamp(uvMirror+b*.002,.001,.999)).rgb;
 float light=.27+.73*day;
 float shadow=r<42.?getShadow(p):1.;
 float face=clamp(v.y,0.,1.);
 float fres=.11+.48*pow(1.-face,3.);
 vec3 blue=mix(vec3(.08,.207,.246),vec3(.435,.613,.67),clamp(.85*field+.31*rockN-.18*thin,0.,1.));
 blue+=vec3(.94,.99,1.)*(vein*.72+seam+inclusion*.18+.12*(fleck-.5));
 blue=mix(blue*light,land,fres*(1.-vein));
 float sunbeam=max(0.,dot(reflect(-v,normalize(vec3(b.x*.033,1.,b.y*.033))),sun));
 blue+=vec3(1.,.86,.7)*pow(sunbeam,324.)*day*(1.-rain)*.84;
 vec3 snow=mix(vec3(.785,.852,.917),vec3(.995,.792,.578),dusk*(1.-rain)*.61)*light*(.88+.19*rockN+.11*speck+.09*fleck);
 #ifdef HAS_BOOTPRINT
 if(r<17.&&season.x>.03){vec2 printMark=bootPrint(p);snow*=1.-printMark.x*.38+printMark.y*.22;}
 #endif
 vec3 c=mix(blue,snow,max(powder,rim*.94))*(.55+.45*shadow);
 c=mix(c,fogTint,1.-exp(-max(0.,r-6.)*(.0053+.009*rain+.013*season.y+.0016*season.x)));
 if(under>.5)c*=vec3(.39,.61,.72);
 return mix(water,vec4(c,1.-.25*thin),solid);
}
`;
const data=new Float32Array(32);
window.LakeIce={glsl,bind(g,l,o){
 const holes=o.iceHoles||[],n=Math.min(holes.length,8);
 g.uniform1i(l.holeCount,n);
 for(let j=0;j<n;j++){const h=holes[j];data[4*j]=h.x;data[4*j+1]=h.z;data[4*j+2]=h.r}
 if(n)g.uniform4fv(l['iceHoles[0]'],data)
}};
function strength(g,x,z){
 const ice=g.trial.season.ice;
 if(!ice)return -1;
 const depth=g.e.water(x,z)-g.e.height(x,z);
 if(depth<.015)return -1;
 const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x);
 return ice-(.044+.535*smooth((depth-.04)/4.16)+.038*sin(x*.31+z*.21)+.03*sin(z*.43)+.017*sin(x*.84-z*.53)+.45*(1-smooth((hypot(x-133,z+204)-2)/7)));
}
function state(g,x,z){
 const s=strength(g,x,z);
 return s>0&&g.iceHoles.some(h=>h.broken&&hypot(x-h.x,z-h.z)<h.r)?-1:s
}
function hard(g,x,z){
 return strength(g,x,z)>0&&!g.iceHoles.some(h=>hypot(x-h.x,z-h.z)<h.r)
}
function open(g,o,broken=false){
 const r=broken?1.46:.365;
 g.iceHoles.push({x:o.x,z:o.z,r,initial:r,broken,start:g.trial.hoursOut});
 if(g.iceHoles.length>8)g.iceHoles.shift();
 Sounds.effect('icecrack')
}
function spot(g,kind){
 const p=g.p,fish=kind==='fish';
 if(!g.trial.season.ice||p.aboard!==null||g.swim)return null;
 let nearest;
 for(let n=1.75;n<=3.26;n+=.15){
  const x=p.x+n*sin(p.a),z=p.z-n*cos(p.a);
  if(g.e.water(x,z)-g.e.height(x,z)<(fish?.44:.055))continue;
  if(strength(g,x,z)<=0)return null;
  nearest={x,z};break
 }
 if(!nearest&&!fish){
  for(let i=0;i<12;i++){
   const a=p.a+i*Math.PI/6,x=p.x+2.2*sin(a),z=p.z-2.2*cos(a);
   if(g.e.water(x,z)-g.e.height(x,z)>.025){
    if(strength(g,x,z)<=0)return null;
    nearest??={x,z}
   }
  }
 }
 if(!nearest)return g.onIce?{error:'这里水太浅，往深水方向走几步'}:null;
 const hole=g.iceHoles.find(h=>h.r>.23&&hypot(h.x-nearest.x,h.z-nearest.z)<.9);
 return hole?{x:hole.x,z:hole.z,ready:true}:nearest
}
function chip(g,kind,o){
 const p=g.p;
 if(o.error)return UI.toast(o.error);
 if(g.onIce&&g.iceStrength<.14)return UI.toast('冰层太薄，往岸边退');
 if(g.trial.energy<4)return UI.toast('体力不足，先休息再凿冰');
 g.task={id:'chip',kind,o,t:0,duration:g.trial.has('shovel')?2.4:3.6,pitch:p.pitch};
 g.plan='';g.tool='hand';p.a=Math.atan2(o.x-p.x,p.z-o.z);p.pitch=-.7;
}
function finish(g,task){
 const {o,pitch,kind}=task;g.p.pitch=pitch;
 open(g,o);g.trial.energy=max(0,g.trial.energy-3);
 g.trial.note('凿开冰面 · '+(kind==='fish'?'放下鱼线':'准备取水'));
 if(kind==='fish')g.cast(o);else g.trigger('water',o)
}
function step(g,dt){
 const t=g.trial,s=t.season;
 for(let i=g.iceHoles.length-1;i>=0;i--){
  const h=g.iceHoles[i];
  if(g.rod?.ice&&hypot(g.rod.q.x-h.x,g.rod.q.z-h.z)<.2)h.start=t.hoursOut;
  h.r=h.initial*min(1,max(0,(h.broken?5:3)-(t.hoursOut-h.start)));
  if(h.r<=.01||!s.ice)g.iceHoles.splice(i,1)
 }
 if(g.task?.id==='chip'&&g.task.t>=(g.task.hit??.29)){
  g.task.hit=(g.task.hit??.29)+.6;Sounds.effect('icepick')
 }
 if(g.jumping)return;
 if(!g.onIce||g.iceStrength>=.14||g.e.water(g.p.x,g.p.z)-g.e.height(g.p.x,g.p.z)<.55){g.stress=0;return}
 if(!g.stress&&(!g.warnIce||g.seconds>g.warnIce)){
  UI.toast('脚下是薄冰！退回岸边');Sounds.effect('icecrack');g.warnIce=g.seconds+3
 }
 g.stress=(g.stress||0)+dt*(g.sprint?1.7:1);
 if(g.stress<2.2)return;
 open(g,g.p,true);g.stress=0;
 if(g.task?.id==='chip'){g.p.pitch=g.task.pitch;g.task=null}
 if(g.rod){g.p.pitch=g.rod.pitch;g.rod=null;g.tool='hand'}
 t.wet=min(100,t.wet+43);t.warm=max(0,t.warm-9);
 Sounds.effect('splash');g.advanceCamera(0);UI.toast(t.note('薄冰破裂，尽快上岸烤火','warn').msg)
}
function draw(g,m){
 const q=g.task.o,p=g.p,st=g.task.t,u=.5-.5*cos(st*Math.PI/.3);
 const f=(x,y,d)=>[p.x+x*cos(p.a)+d*sin(p.a),y,p.z+x*sin(p.a)-d*cos(p.a)];
 const dist=hypot(q.x-p.x,q.z-p.z),y=g.e.water(q.x,q.z),end=f(0,y+.085+.89*(1-u),dist);
 const hand=f(.205,g.cam.eye[1]-.27-.26*u,.455);
 const arm=end.map((n,i)=>n-hand[i]),len=hypot(...arm),axis=arm.map(n=>n/len);
 const butt=hand.map((n,i)=>n-axis[i]*.135),collar=hand.map((n,i)=>n+axis[i]*.15);
 Fishing.hand(m,1,hand,axis,[cos(p.a),-.62,sin(p.a)],.023,f(.44,g.cam.eye[1]-.63-.24*u,.017),Fishing.coat({look:g.config.look,job:g.trial.job}));
 m.pole(butt,collar,.024,.023,[.135,.104,.094],11,18);
 m.pole(collar,end,.022,.017,[.36,.205,.094],11,18);
 m.pole(end,[end[0],end[1]-.103,end[2]],.049,.081,[.32,.36,.39],8,18);
 if(u>.71)for(let i=0;i<12;i++){
  const v=(st%.6-.192)*3.3;
  let a=f(sin(i*17)*v*.6,y+.025+max(0,v*(.86-v)),dist+cos(i*17)*v*.6);
  m.pole(a,[a[0]+.028,a[1]+.012,a[2]],.016,.008,[.74,.88,.95],4,18)
 }
}
window.Winter={strength,state,hard,spot,chip,finish,step,draw}
})();



;// One moving world-space volume of flurries. The three strata repeat in
// metres, not screen coordinates, so even a stationary camera sees the same
// flakes pass the far bank and then the near trees. No CPU particle buffers.
(() => {
'use strict';
// Local coordinates match the ridge and front threshold in lodge.js.
// The raised wall changes the pitch but not the ridge line.
const shelter=`
uniform vec4 ridges[8]; // x, y, z, angle
uniform float eaves[8];
uniform int roofCount;
float shelterCover(vec3 p){
 float mask=0.;
 for(int i=0;i<roofCount;i++){
  vec4 ridge=ridges[i];
  vec3 d=p-ridge.xyz;
  if(dot(d.xz,d.xz)>5.||d.y>2.19)continue;
  vec2 axis=vec2(cos(ridge.w),sin(ridge.w));
  vec2 local=abs(vec2(dot(d.xz,axis),dot(d.xz,vec2(-axis.y,axis.x))));
  float top=2.092-local.x*eaves[i];
  float inside=1.-smoothstep(1.08,1.36,max(local.x,local.y));
  mask=max(mask,inside*(1.-smoothstep(top-.27,top-.06,d.y)));
 }
 return mask;
}
`;
const vert=shelter+`
uniform vec2 flurry; // accumulated wind travel in metres, indoor clearance
out vec4 shadeFlake;
out vec3 tilt;
vec3 flakeSeed(uint i){
 uvec3 s=i*uvec3(747796405u,2891336453u,277803737u)+uvec3(198491317u,6542989u,357239u);
 s=((s>>((s>>28u)+4u))^s)*277803737u;
 return vec3((s>>22u)^s)/4294967296.;
}
void main(){
 // Interleave the strata. Changing density retains existing trajectories.
 int zone=gl_VertexID%8;
 float span=zone==0?10.5:zone<4?26.:55.;
 vec3 tile=vec3(span,min(20.,span),span);
 vec3 u=flakeSeed(uint(gl_VertexID)),j=flakeSeed(uint(gl_VertexID)+175655u);
 float spin=j.x*6.283185+clock*(.94+.69*u.y);
 float drift=.8+.36*j.z;
 vec3 r=u*tile-eye;
 r+=vec3(flurry.x*drift+.21*sin(spin),-clock*(.62+.62*j.y)+.055*cos(spin),flurry.x*.31+.32*cos(spin*.77));
 r=mod(r+tile*.5,tile)-tile*.5;
 float z=dot(r,front),dist=length(r);
 float cover=smoothstep(.36+flurry.y,1.16+flurry.y,dist)*smoothstep(.0,.13,eye.y+r.y);
 cover*=1.-smoothstep(.33,.49,max(max(abs(r.x),abs(r.z))/span,abs(r.y)/tile.y));
 cover*=1.-smoothstep(.72,1.,j.z+.48*(1.-season.y));
 if(cover<=.001||z<=.05){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
 gl_Position=vec4(dot(r,side)*fov/ratio,dot(r,up)*fov,z*1.00014-.114,z);
 float size=(.005+.014*j.x)*viewport.y*fov*.5/z;
 float blur=1.-smoothstep(.55,2.6,z);
 if(roofCount>0)cover*=1.-shelterCover(eye+r);
 vec3 velocity=vec3(wind*1.54*drift+.26*cos(spin),-.62-.62*j.y,wind*.48-.28*sin(spin*.77));
 vec2 flow=vec2(dot(velocity,side),-dot(velocity,up));
 float stretch=.83+.34*length(flow)+.36*u.y;
 tilt=vec3(normalize(flow+vec2(.00001)),mix(stretch,1.,blur));
 gl_PointSize=clamp(size*tilt.z+1.98+blur*4.,1.6,viewport.y*.028);
 float flicker=.77+.22*cos(spin*1.6);
 float alpha=(.59+.36*smoothstep(.3,2.,size))*(1.-blur*.8)*flicker;
 float warm=fire*max(0.,1.-length(eye+r-lightAt)*.23);
 vec3 color=mix(vec3(.42,.53,.66),vec3(.965,.982,1.),day);
 color=mix(color,vec3(1.,.76,.47),max(warm,dusk*.3));
 shadeFlake=vec4(color,cover*alpha);
}
`;
const frag=`#version 300 es
precision mediump float;
in vec4 shadeFlake;
in vec3 tilt;
out vec4 color;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 vec2 a=vec2(dot(q,tilt.xy),dot(q,vec2(-tilt.y,tilt.x))*tilt.z);
 float f=1.-smoothstep(.02,.98,dot(a,a));
 color=vec4(shadeFlake.rgb,shadeFlake.a*f);
}
`;

// Track centre and forward unit vector. The age is encoded in the latter's
// magnitude. Keep this per Renderer, including the independent lobby viewer.
const maxTracks=20;
class Drift {
 constructor(){
  this.tracks=new Float32Array(maxTracks*4);
  this.stepTimes=new Float64Array(maxTracks);
  this.ridges=new Float32Array(32);this.eaves=new Float32Array(8);this.roofCount=0;
  this.count=0;this.travel=0;this.next=0;this.powder=0;
 }
 advance(o,s){
  const dt=o.time-this.time,h=o.hiker;
  this.roofCount=0;
  if((s.snow||s.flakes)&&o.structures)for(const t of o.structures){
   if(t.id!=='shelter')continue;
   if(h&&Math.hypot(t.x-h[0],t.z-h[2])>64)continue;
   this.ridges.set([t.x,t.y,t.z,t.a||0],this.roofCount*4);
   this.eaves[this.roofCount++]=t.tier===3?.486:1.15;
   if(this.roofCount===8)break
  }
  if(dt===0)return;
  this.time=o.time;
  const nearFire=h&&o.fire&&Math.hypot(o.lightAt[0]-h[0],o.lightAt[2]-h[2])<2.25;
  const warm=o.indoors||nearFire;
  const load=warm?0:(s.flakes||0)*.85+.145*(s.snow||0);
  if(!(dt>0)||dt>2||o.under)this.powder=o.under?0:load;
  else this.powder+=(load-this.powder)*(1-Math.exp(-dt*(warm?.62:.135)));
  if(!(dt>0)||dt>2){
   this.travel=0;this.count=this.next=0;this.last=null;
  }else this.travel+=dt*o.wind*1.54;
  if(!(s.snow>.06)||!h||o.under||o.indoors){
   this.last=null;
   if(!(s.snow>.06))this.count=this.next=0;
   return;
  }
  const x=h[0],z=h[2];
  if(!this.last){this.last=[x,z];return}
  const dx=x-this.last[0],dz=z-this.last[1],d=Math.hypot(dx,dz);
  if(d>2.5){this.last=[x,z];return}
  if(d<.63-.24*(o.crouch||0))return;
  const i=this.next,b=(i%2?.12:-.12)/d;
  this.tracks.set([x+dz*b,z-dx*b,dx/d,dz/d],4*i);
  this.stepTimes[i]=o.time;
  this.next=(i+1)%maxTracks;this.count=Math.min(this.count+1,maxTracks);
  this.last=[x,z]
 }
 bind(g,l,o,s){
  if(l.flurry)g.uniform2f(l.flurry,this.travel,o.indoors?2.4:0);
  if(l.roofCount){
   g.uniform1i(l.roofCount,this.roofCount);
   if(this.roofCount){
    g.uniform4fv(l['ridges[0]'],this.ridges);g.uniform1fv(l['eaves[0]'],this.eaves)
   }
  }
  if(!l.bootCount)return;
  for(let i=0;i<this.count;i++){
   const j=i*4+2,w=Math.hypot(this.tracks[j],this.tracks[j+1]);
   if(w<=.001)continue;
   const a=Math.min(w,Math.max(0,1.2-(o.time-this.stepTimes[i])*(.018+.08*(s.flakes||0))))/w;
   this.tracks[j]*=a;this.tracks[j+1]*=a;
  }
  g.uniform1i(l.bootCount,this.count);
  if(this.count)g.uniform4fv(l['boots[0]'],this.tracks);
 }
}
const surface=shelter+`
#define HAS_BOOTPRINT 1
uniform vec4 boots[${maxTracks}];
uniform int bootCount;
vec2 bootPrint(vec3 point){
 vec2 track=vec2(.0);
 vec2 offset=point.xz-hiker.xz;
 if(dot(offset,offset)>272.)return track;
 for(int i=0;i<bootCount;i++){
   vec4 boot=boots[i];
   vec2 p=point.xz-boot.xy;
   if(dot(p,p)>.052)continue;
   float a=length(boot.zw);
   if(a<.001)continue;
   vec2 q=vec2(dot(p,vec2(boot.w,-boot.z)),dot(p,boot.zw))/a;
   // Heel, instep, chevron tread and the rolled lip of compressed snow.
   float instep=exp(-pow(abs(q.y+.04)*39.,2.));
   float tread=.85+.15*sin((q.y-.34*abs(q.x))*217.)*(1.-smoothstep(2.,4.,length(point-eye)));
   q.x*=1.+.17*smoothstep(.038,.098,-q.y)+.39*instep;
   q.y-=clamp(q.y,-.082,.084);
   float b=length(q);
   float sole=(1.-smoothstep(.05,.078,b))*(1.-.55*instep)*tread;
   track=max(track,a*vec2(sole,1.-smoothstep(.001,.023,abs(b-.079))));
 }
 return track;
}
// Accumulation follows exposed normals. Fine spindrift follows a different
// frequency from the banks, to keep moss, litter and grit visible at thaw.
vec3 winterLight(vec3 light,vec3 normal,float ao,float shadow,float dist,float glow){
 if(season.x<=.0||p.y<-.025)return light;
 vec2 q=p.xz+vec2(.32,.71)*p.y;
 float drift=N(q*.037);
 float grain=N(q*.39);
 float rime=season.x+.49*(drift-.5)+.24*(grain-.5)-.62*glow*glow;
 // The distant terrain consists of successive rings. Decode each
 // skyline's elevation from uv.y (zero on the skirts, one on the rim)
 // to phase the snow line, put folds in the valleys and catch grazing light.
 if(plantLayer==5){
  vec2 st=vec2(atan(p.x,p.z)*length(p.xz)*.023,p.y*.025);
  float crag=N(st*vec2(.7,.35)+.014*grain);
  float vein=N(st*vec2(2.71,.91)+crag*.13);
  float strata=.48*crag+.38*vein+.14*grain;
  if(k==4){
   float crown=smoothstep(.49,.72,strata+lum(light)*.42);
   vec3 pine=vec3(.072,.122,.145)+vec3(.187,.212,.226)*crown;
   return mix(light,pine*(.22+.78*day),season.x);
  }
  float below=(p.y+18.)*(1./max(.05,uv.y)-1.);
  float shoulder=smoothstep(1.,39.,p.y+.3*below);
  float dust=season.x*(.24+.76*shoulder);
  float crest=1.-smoothstep(.0,5.,below);
  float folds=smoothstep(.23,.76,strata);
  float line=smoothstep(.4,.62,folds+.21*crest+.15*shoulder);
  vec3 blue=mix(vec3(.058,.142,.183),vec3(.216,.354,.425),folds);
  vec3 pink=mix(vec3(.578,.673,.746),vec3(1.,.661,.377),dusk*(1.-rain));
  vec3 rock=mix(blue,pink*(.62+.38*folds),line*dust);
  return mix(light,rock*(.21+.79*day),smoothstep(.0,.34,season.x));
 }
 float mask=0.,ridge=.0;
 vec3 slope=normal;
 if(k==1){
   // Soil and rocky slopes collect at different rates. Steep cuts retain
   // their exposed faces, and open water keeps its damp margin.
   float shelf=smoothstep(.29,.88,normalize(n).y);
   float tide=1.-smoothstep(-.015,.18,p.y+season.w*.19);
   float melt=texture(rock,q*.64).r-.42;
   mask=smoothstep(.165,.548,rime-.58*(1.-shelf)-.34*tide+.33*melt);
   if(mask<.001)return light;
   float grit=texture(rock,q*1.64).g;
   vec2 b=vec2(q.x+.29*q.y,q.y-.29*q.x);
   float ripple=N(b*vec2(.083,.346)+drift*.018);
   float h=.082*drift+.023*ripple+.004*grain+.0015*grit;
   if(dist<38.){
    vec3 a=cross(dFdy(p),normal),b=cross(normal,dFdx(p));
    vec3 grad=(dFdx(h)*a+dFdy(h)*b)/max(.0000004,abs(dot(dFdx(p),a)));
    slope=normalize(mix(normal,normalize(n),.7)-grad*sign(dot(dFdx(p),a)));
   }
   vec2 boot=bootPrint(p);
   ridge=.34*(drift-.5)+.19*(grain-.5)+.19*(ripple-.5)+.16*(grit-.43)-.29*boot.x+.045*boot.y;
   ridge+=.23*step(.989,hash(floor(q*171.)))*shadow*(1.-rain)*(1.-smoothstep(1.8,5.8,dist));
 }else if(k==3||k==2||k==9||k==22||k==0){
   // Frost can cling to windward bark. A stone or a roof collects on top.
   float shelf=normal.y;
   if(k==2||k==9){
    shelf=max(shelf,.37*max(.0,-normal.x)*smoothstep(.26,.66,grain));
    shelf-=.23;
    if(plantLayer==1&&k==2){
     float dust=smoothstep(.38,.63,grain)*smoothstep(.0,.74,-normal.x);
     shelf+=.38*dust*texture(bark,uv*vec2(1.,1.68)).r;
    }
   }
   if(k==22)shelf=abs(shelf);
   if(plantLayer==2)shelf=.37*shelf+.15;
   mask=smoothstep(.26,.57,shelf+.63*(rime-.73)+.32*(grain-.5))*smoothstep(.055,.43,rime);
   if(plantLayer==3)mask*=smoothstep(.12,.78,shelf);
   if(plantLayer==4){
    // Keep wood fibres and fruit visible through fragile surface hoar.
    mask*=.55*smoothstep(.33,.65,grain)+.2;
    if(c.g>c.r&&c.b<c.r)light=mix(light,vec3(1.14,.87,.64)*lum(light),season.z*.74);
    if(c.r>c.g*2.)mask*=.23;
   }
   ridge=.28*(grain-.5);
 }else if(k==4){
   mask=season.x*.52;
 }else return light;
 mask*=smoothstep(.0,.15,season.x);
 vec3 fill=mix(vec3(.14,.205,.31),mix(vec3(.445,.564,.693),vec3(.616,.704,.783),rain),day);
 vec3 direct=mix(vec3(.728,.612,.443),vec3(.82,.462,.211),dusk);
 float bounce=.52+.48*ao;
 vec3 snow=(fill*bounce+direct*shadow*max(.0,dot(slope,sun))*day*(1.-rain*.77))*(.937+ridge);
 if(roofCount>0&&(k==1||plantLayer==3))mask*=1.-shelterCover(p);
 return mix(light,snow,mask);
}
`;
window.Snowfall={vert,frag,surface,Drift};
})();



;// 寒霜湖 / WebGL 2.0. All distances in metres. Flat buffers are shared by the lake, shadow and main passes.
(()=>{
'use strict';
const {sin,cos,PI,min,max,abs,hypot,sqrt}=Math, tau=PI*2;
const header=`#version 300 es
precision highp float;
precision highp int;
uniform vec3 eye,front,side,up,sun,fogTint,lightAt,hiker;
uniform float fov,ratio,clock,rain,wind,day,dusk,fire,under,reflectY;
uniform vec2 viewport,center,contactOrigin;
uniform vec4 season; // accumulation, precipitation as snow, leaf fall, lake ice
uniform vec2 exhibit;
uniform vec2 lodCenter;
// The low five bits name the material. The optional upper bits give the
// transition radius in metres. Distant crowns use the complementary mask.
float lodFade(float kind,vec2 xz){
 if(kind<32.)return 1.;
 float band=floor((kind+.2)/32.);
 float edge=mod(band,128.);
 float t=smoothstep(edge-min(8.,edge*.54),edge,length(xz-lodCenter));
 return band>=128.?-1.-t:1.-t;
}
uniform sampler2D contact;
uniform sampler2D grass,bark,rock,earth,leaves,sprites,sky,noiseMap,mirror,shade;
vec3 projectLight(vec3 p){
 vec3 q=p-vec3(center.x,0.,center.y);
 return vec3((q.xz-sun.xz*q.y/max(.27,sun.y))/42.,-q.y*.023);
}
`;
const lodMask=`
in highp float visibility;
void lodClip(){
 if(visibility>=1.||visibility<=-2.)return;
 highp float test=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(visibility < 0.0 ? test < 2.0+visibility : test >= visibility)discard;
}
`;
// Camera-independent contact with feet and shoulders. brush.xy trails the
// body by a fraction of a second so stems behind the player ease upright.
// The original vertex is always the rest pose, including after an LOD swap.
const touchPlants=`
uniform vec3 brush;
vec3 bendPlant(vec3 v,float tip,bool grassBlade){
 vec3 r=v-hiker;
 if(tip<=0.||r.y<-.23||r.y>brush.z+.21||dot(r.xz,r.xz)>4.)return v;
 float along=clamp(-dot(r.xz,brush.xy)/(.05+dot(brush.xy,brush.xy)),0.,1.);
 vec2 q=r.xz+along*brush.xy;
 float f=1.-smoothstep(.018,grassBlade ? .84 : 1.64,dot(q,q));
 float height=grassBlade?min(1.23,brush.z):brush.z;
 f*=tip*smoothstep(-.19,.15,r.y)*(1.-smoothstep(height-.17,height+.21,r.y));
 // Springier blades yield at the tip. Stiff twigs displace much less.
 f*=grassBlade ? .25+.75*smoothstep(.04,.47,r.y) : .39;
 v.xz+=f*(.45*q+brush.xy*(.41-.24*along));
 v.y-=f*(grassBlade ? .105 : .07);
 return v;
}
`;
const vert=header+touchPlants+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 tint;
layout(location=3) in vec2 tex;
layout(location=4) in float kind;
out float visibility;
out vec3 p,n,c;
out vec2 uv;
flat out int k;
uniform int shadowPass,plantLayer;
void main(){
 k=int(kind+.2)%32;p=pos;n=normal;c=tint;uv=tex;
 // The study's negative vertical offset selects an organ without changing
 // the actor pipeline, transient geometry or number of draw calls.
 if(exhibit.y< -2.5){
  bool focus=abs(fract(kind)*16.+exhibit.y+2.)<.1;
  c=focus?tint*1.19+vec3(.12,.051,.007):mix(tint,vec3(dot(tint,vec3(.3,.6,.1))),.52)*.45;
 }
 visibility=lodFade(kind,k==4&&normal.y==0.?normal.xz:pos.xz);
 if(k==4){
  if(normal.y==0.&&(visibility==0.||visibility==-1.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  float a=sin(dot(p.xz,vec2(.61,.4))+clock*1.52)+.55*sin(3.4*clock+p.z*2.2);
  p.x+=a*(.012+.046*wind)*(1.+min(2.,p.y*.12))*(1.-fract(2.*tex.y));
 }
 if(shadowPass==1){gl_Position=vec4(projectLight(p),1.);return;}
 if(k==1)p.y+=season.x*.044*smoothstep(.06,.40,p.y)*max(.0,normalize(n).y);
 if(plantLayer==5&&k==0)uv.y=step(-17.,p.y);
 if(plantLayer==4)p.y+=season.x*.014*smoothstep(.03,.17,p.y);
 if(plantLayer!=0&&k==0){
  // Only the end of a fine woody branch can bend. The trunk, roots and
  // stumps never enter this branch. Meadow band 4 is loose leaf litter.
  float band=kind/32.;
  if(plantLayer==1&&(band==6.||band==5.)&&tex.y>0.)p=bendPlant(p,1.,false);
  if(plantLayer==2&&band!=4.){
   float tip=tex.y>0.?1.:smoothstep(.12,1.,normal.y);
   p=bendPlant(p,tip,true);
   p.y-=season.x*(.047+.081*tip);
   c=mix(c,vec3(.87,.68,.48)*dot(c,vec3(.34,.58,.21)),season.z);
  }
 }
 vec3 r=p*vec3(1.,reflectY,1.)-eye;
 float d=dot(r,front);
 gl_Position=vec4(dot(r,side)*fov/ratio,dot(r,up)*fov,d*1.00014-.114,d);
 if(exhibit.x>0.)gl_Position.xy+=vec2(exhibit.x,exhibit.y< -1.5?0.:.202)*d;
}
`;
const skyVert=`#version 300 es
void main(){vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(a*2.-1.,.999999,1.);}`;
// Luma-directed subpixel smoothing. Keep the UI native and preserve low contrast grain.
const resolveFrag=`#version 300 es
precision highp float;
uniform sampler2D source;
out vec4 outputColor;
float y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec2 s=1./vec2(textureSize(source,0)),uv=gl_FragCoord.xy*s;
 vec3 center=texture(source,uv).rgb;
 vec3 a=textureOffset(source,uv,ivec2(-1,0)).rgb;
 vec3 b=textureOffset(source,uv,ivec2(1,0)).rgb;
 vec3 c=textureOffset(source,uv,ivec2(0,1)).rgb;
 vec3 d=textureOffset(source,uv,ivec2(0,-1)).rgb;
 float mid=y(center),l=y(a),r=y(b),u=y(c),v=y(d);
 float hi=max(mid,max(max(l,r),max(u,v))),lo=min(mid,min(min(l,r),min(u,v)));
 float range=hi-lo;
 vec3 outRgb=center;
 if(range>max(.041,.112*hi)){
   vec2 dir=vec2(v-u,r-l);
   dir=s*dir/(max(abs(dir.x),abs(dir.y))+.015);
   vec3 pair=.5*(texture(source,uv+.58*dir).rgb+texture(source,uv-.58*dir).rgb);
   vec3 level=(a+b+c+d)*.25;
   float blend=smoothstep(.14,.87,abs(y(level)-mid)/range);
   outRgb=mix(center,mix(pair,level,blend*.5),.6);
 }else outRgb=clamp(center*1.11-(a+b+c+d)*.0275,.0,1.);
 outputColor=vec4(outRgb,1.);
}
`;
const funcs=`
float lum(vec3 v){return dot(v,vec3(.23,.63,.14));}
float hash(vec2 q){return fract(52.982*fract(dot(q,vec2(.06711056,.00583715))));}
vec3 grade(vec3 v){
 v=mix(v,vec3(lum(v)),.097+rain*.26);
 float l=lum(v);
 v+=vec3(-.005,.005,.013)*(1.-smoothstep(.0,.38,l));
 v=v*vec3(1.065,1.054,1.036)-vec3(.012,.014,.014);
 v=mix(v,1.-.24*exp(-max(v-.76,vec3(.0))/.24),smoothstep(.74,.95,v));
 return v+vec3(hash(gl_FragCoord.xy)-.5)*.013;
}
float N(vec2 uv){return texture(noiseMap,uv).r;}
vec3 canopy(vec2 uv){
 vec4 s=texture(sprites,uv);
 // Reject paper fringe before lighting. The atlas contains both needles and thin grasses.
 if(s.a<.24)discard;
 return s.rgb/max(.16,s.a);
}
`;
const skyFrag=header+funcs+`
out vec4 col;
void main(){
 vec2 t=(gl_FragCoord.xy/viewport*2.-1.)*vec2(ratio,1.);
 if(exhibit.x>0.){
   vec2 q=t-vec2(exhibit.x*ratio,exhibit.y< -1.5?0.:.20);
   float s=dot(q*vec2(.74,1.06),q*vec2(.74,1.06));
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   float haze=.68+.2*N(t*1.6)+.09*N(t*4.3)+.03*N(t*18.);
   vec3 hue=exhibit.y< -1.5?vec3(.24,.315,.31):exhibit.y<0.?vec3(.18,.45,.46):vec3(.56,.535,.419);
   vec3 tint=mix(vec3(.026,.066,.077),hue,exp(-1.1*s)*haze);
   float rim=exp(-dot(q+vec2(.3,-.32),q+vec2(.3,-.32))*3.8);
   tint+=hue*rim*.29;
   if(exhibit.y>0.){
    float a=q.y+exhibit.y;
    tint*=1.-.47*exp(-8.*q.x*q.x-360.*a*a);
   }
   col=vec4(tint+(grain-.5)*.022,1.);return;
 }
 vec3 v=normalize(front*fov+up*t.y+side*t.x);v.y*=reflectY;
 vec2 uv=vec2(atan(v.x,-v.z)*.159155+.535,.5-asin(clamp(v.y,-1.,1.))*.31831);
 vec3 b=texture(sky,uv).rgb;
 if(b.r>.84&&v.y>.39)b=mix(b,vec3(.55,.705,.85),smoothstep(.84,.98,b.r));
 float y=max(v.y,.005);vec2 q=v.xz/(y+.02)*.053;
 float clouds=smoothstep(.38,.72,N(q+clock*.0004)+.28*(N(q*2.9)-.5));
 float s=max(0.,dot(v,sun));float edge=pow(1.-y,4.);
 vec3 lightSky=mix(b*vec3(.66,.79,.82),vec3(.98,.935,.84),clouds*.73);
 lightSky=mix(lightSky,vec3(.95,.63,.39),dusk*edge*.87);
 lightSky=mix(lightSky,vec3(.34,.425,.46)+clouds*.185,rain);
 lightSky=mix(lightSky,vec3(.584,.651,.735)+clouds*.205,season.y*.84);
 vec3 o=mix(vec3(.048,.091,.166)+vec3(.18,.24,.32)*edge+step(.9985,hash(floor(uv*vec2(2700.,1300.))))*.73,lightSky,day);
 o=mix(o,fogTint,smoothstep(0.,1.,1.-y*9.));
 float warm=day*dusk*(1.-rain);
 vec2 uvCloud=v.xz/max(.08,v.y+.055)*.033;
 float deck=N(uvCloud+clock*.00033)*.63+.24*N(uvCloud*3.3)+.13*N(uvCloud*12.5);
 o=mix(o,mix(vec3(.181,.26,.35),vec3(1.,.652,.348),pow(s,11.)*.8+.12),warm*smoothstep(.25,.65,deck)*.82);
 o+=vec3(1.,.595,.265)*warm*pow(s,39.)*(.61-deck*.6);
 o+=vec3(1.,.68,.338)*(pow(s,18.)*.13+pow(s,180.)*.36+pow(s,2550.)*.76)*day*(1.-rain);
 o+=vec3(1.2,.97,.58)*smoothstep(.99978,.99992,s)*day*(1.-rain);
 if(under>.5)o=vec3(.072,.245,.248);
 col=vec4(grade(o),1.);
}
`;
// Keep the close-up materials off the terrain and water fragment path.
const fragment=actor=>header+funcs+lodMask+(actor?'\n#define ACTOR\n'+window.tailorGLSL:'')+`
in vec3 p,n,c;in vec2 uv;flat in int k;
uniform int shadowPass,ringCount,plantLayer;
uniform vec4 rings[12];
uniform vec4 hulls[24];
uniform int hullCount;
// Intersect the canoe's rib profile at the same heave and height as the lake.
bool inHull(vec4 hull){
 vec2 d=p.xz-hull.xy;
 if(dot(d,d)>4.1)return false;
 float x=abs(dot(d,hull.zw)),u=dot(d,vec2(-hull.w,hull.z))*.5;
 if(x>.46||abs(u)>1.)return false;
 float u2=u*u,u6=u2*u2*u2,u8=u6*u2;
 float bottom=-.116+.034*u2+.252*u8,rail=.263+.074*u2+.17*u6+.077*u8*u8*u2*u2;
 float level=(p.y-.015*sin(2.*clock)-bottom)/(rail-bottom);
 if(level<0.||level>1.)return false;
 float beam=.447*(1.-u2)+.007;
 return x<beam*sin(1.03756*acos(1.-level));
}
out vec4 col;
float getShadow(vec3 p){
 vec3 q=projectLight(p)*.5+.5;
 vec2 edge=abs(q.xy-.5);
 if(max(edge.x,edge.y)>.498)return 1.;
 vec2 px=1./vec2(textureSize(shade,0));
 vec4 dz=vec4(texture(shade,q.xy+px*vec2(.5,.5)).r,texture(shade,q.xy+px*vec2(-.5,-.5)).r,texture(shade,q.xy+px*vec2(.5,-.5)).r,texture(shade,q.xy+px*vec2(-.5,.5)).r);
 // Bilinear PCF across the same four depth taps avoids the large square
 // steps that become particularly obvious on a white slope.
 vec2 weight=fract(q.xy/px-.5);
 dz=step(vec4(q.z-.0015),dz);
 float lit=mix(mix(dz.y,dz.z,weight.x),mix(dz.w,dz.x,weight.x),weight.y);
 return mix(.27+.73*lit,1.,smoothstep(.39,.495,max(edge.x,edge.y)));
}
#ifndef ACTOR
${!actor&&window.Snowfall?.surface||''}
${!actor&&window.LakeIce?.glsl||''}
#endif
void main(){
 lodClip();
 if(shadowPass==1){
  if(k==4){
   vec3 leaf=canopy(uv);
   if(leaf.r<0.)discard;
   if(uv.x>.5&&uv.y<.5&&season.z>.02){
    if(leaf.r-leaf.b>.74-.65*season.z)discard;
    if(season.z>.83&&visibility>0.&&leaf.r-leaf.b>.028)discard;
   }
  }
  col=vec4(1.);return;
 }
 if(reflectY<0.&&p.y<-.02)discard;
 vec3 normal=normalize(n);vec3 base=c;
 vec3 delta=eye-p;float distance=length(delta);vec3 v=delta/distance;
 float glow=fire*max(0.,1.-length(p-lightAt)*.19);
 float grain=N(p.xz*.15);
 float shadow=1.;
#ifndef ACTOR
 if(k==4){
   base*=canopy(uv);
   if(uv.x<.5)base=base*vec3(.67,.75,.735)+vec3(.0,.019,.034);
   else base*=vec3(.94,.90,.85);
   if(distance<.62&&uv.y<.5)discard;
 }else if(k==1){
   vec2 st=p.xz*.29+p.y*.076;
   vec3 floorA=texture(grass,st).rgb;
   vec3 floorB=texture(earth,st*1.34).rgb;
   vec3 litter=texture(leaves,st*1.27).rgb;
   vec3 gravel=texture(rock,st*1.57).rgb;
   float cover=smoothstep(.16,.73,N(st*.057)+.35*(grain-.5));
   base=mix(floorA*vec3(1.,.97,.86),floorB,cover);
   base=mix(base,litter*.82,smoothstep(.51,.77,N(st*.18))*.75);
   base=mix(gravel*.96,base,smoothstep(.21,1.08,p.y+grain*.53-.25));
   base=mix(base,gravel*vec3(.67,.51,.39),clamp(uv.x*2.,0.,1.));
   base*=c*(.85+.26*grain);
   if(distance<29.){
    // A surface gradient in world space preserves the grain over sloping banks.
    vec2 detail=st*1.57;
    float rockWet=1.-smoothstep(.05,.88,p.y);
    vec3 grit=texture(rock,detail*2.46).rgb;
    vec3 film=texture(leaves,st*2.72).rgb;
    base=mix(base,base*(.52+grit*1.18),.42+rockWet*.27);
    float h=lum(grit)*.7+lum(film)*.31;
    vec3 r1=cross(dFdy(p),normal),r2=cross(normal,dFdx(p));
    float det=dot(dFdx(p),r1);
    vec3 gradient=(dFdx(h)*r1+dFdy(h)*r2)*sign(det)/max(.0000005,abs(det));
    normal=normalize(normal-gradient*.0045);
    base=mix(base,base*vec3(.62,.75,.79),max(rain*.62,rockWet));
   }
   if(p.y<.19)base=mix(base,vec3(.035,.118,.122)+base*.14,1.-exp(-max(0.,.19-p.y)*2.5));
 }else if(k==2||k==9){
   vec3 b=texture(bark,uv).rgb;
   b*=.73+.57*texture(bark,uv*vec2(2.3,1.9)).r;
   base*=k==2?b*1.62:vec3(.94,.918,.86)*(.69+.46*b.g-.5*smoothstep(.72,.875,N(uv.yx*vec2(3.6,.42))));
 }else if(k==3){
   vec2 st=(p.xz+vec2(p.y*.6,p.y))*.43;
   vec3 r=texture(rock,st).rgb;
   r=mix(r,texture(rock,vec2(p.y,p.x+p.z)*.7).rgb,1.-abs(normal.y));
   base*=r*1.38+.085;
   base=mix(base,base*vec3(.65,.82,.36),.91*smoothstep(.49,.77,N(st*.64))*smoothstep(.15,.88,normal.y));
 }else if(k==6){
   // FXC on D3D11 can fail at draw time if a dynamic loop discards a
   // fragment after indexing a uniform array. Accumulate the same union
   // first and do a single discard outside the loop.
   float dry=0.;
   for(int i=0;i<hullCount;i++){
    if(inHull(hulls[i]))dry=1.;
   }
   if(dry>.5)discard;
   // Wind-driven capillary ripples, with a second small wave train crossing at a different angle.
   float tm=clock*.035;
   vec2 st=p.xz;
   vec2 a=texture(noiseMap,st*vec2(.072,.253)+vec2(tm*.39,tm)).gb-.497;
   vec2 b=texture(noiseMap,mat2(.8,-.6,.6,.8)*st*vec2(.169,.316)-vec2(tm,.48*tm)).bg-.497;
   vec2 tiny=texture(noiseMap,st*vec2(.51,1.65)+vec2(tm*1.2,tm*2.5)).gb-.497;
   tiny+=.55*(texture(noiseMap,st*vec2(1.61,4.1)+vec2(tm*2.8,tm*5.)).gb-.497);
   a=(a*.71+b*.67+tiny*.63)*(.76+.72*wind+.5*rain);
   a+=vec2(.03,.042)*sin(st.x*.97+st.y*3.7+clock*.76+b.x*4.);
   vec2 drift=vec2(0.);float foam=0.;
   if(ringCount>0&&distance<17.){
    for(int i=0;i<12;i++){
     if(i>=ringCount)break;
     vec4 wake=rings[i];
     float age=clock-wake.z;if(age<0.||age>2.35)continue;
     vec2 away=p.xz-wake.xy;
     float rad=length(away),strength=(1.-smoothstep(.06,2.35,age))*wake.w;
     float edge=rad-(.23+age*.71)+a.x*.135;
     float crest=strength*(1.-smoothstep(.0,.18+age*.126,abs(edge)));
     drift+=away/(rad+.001)*sin(edge*21.+.4)*crest;
     foam+=crest*.085+(1.-smoothstep(.0,.39+age*.13,rad))*strength*.18;
    }
   }
   a+=drift*.42;
   float shimmer=.5+wind*.5+rain*.36;
   vec2 smear=a*vec2(.032,.075)*shimmer;
   vec2 sampleUv=clamp(gl_FragCoord.xy/viewport+smear,.001,.999);
   vec3 mirrored=texture(mirror,sampleUv).rgb;
   float fres=pow(1.-clamp(v.y,0.,1.),3.);
   float depth=smoothstep(.01,1.36,uv.x);
   vec3 waterColor=mix(vec3(.104,.178,.158),vec3(.026,.103,.131),depth)*mix(.35,1.,day);
   vec3 w=mix(waterColor,mirrored*vec3(.95,.974,1.),.19+fres*.69);
   vec3 W=normalize(vec3(a.x*.28,1.,a.y*.31));
   float sf=max(0.,dot(reflect(-v,W),sun));
   float spec=(pow(sf,105.)*.178+pow(sf,1250.)*1.21)*day;
   w+=spec*(1.-rain)*mix(vec3(1.,.94,.84),vec3(1.,.68,.32),dusk);
   if(foam>.0){
    float froth=texture(rock,p.xz*1.8+drift*.05-clock*.027).g;
    w=mix(w,vec3(.81,.878,.852)*(.25+.75*day),min(.65,foam*(.065+smoothstep(.32,.59,froth)*1.35)));
   }
   w+=glow*glow*vec3(.4,.14,.02);
   if(under>.5)w=mix(vec3(.069,.31,.36),vec3(.44,.76,.71),max(0.,-v.y))*(.33+day*.62)+tiny.x*.12;
   vec4 lake=vec4(w,clamp(.23+smoothstep(.0,.84,uv.x)*.76+fres*.34,0.,1.));
   ${!actor&&window.LakeIce?.glsl?'if(season.w>0.)lake=lakeIce(p,uv.x,v,lake);':''}
   col=vec4(grade(lake.rgb),lake.a);return;
 }else
#endif
 if(k==8){col=vec4(base,1.);return;}
 else if(k==10){col=vec4(base,.48);return;}
 else if(k==11){col=vec4(base,uv.x);return;}
#ifdef ACTOR
 else if(k==20){
   // Signed longitudinal coordinates in a narrow strip around a species
   // index. The whole pattern follows the skin as the tail flexes.
   float species=floor(uv.x+.5);
   float z=uv.x-species,y=uv.y;
   vec2 q=vec2(z*280.,y*11.);
   float scuff=lint(q*2.6)-.5;
   float band=z*36.7+.16*y*y+.019*sin(z*283.+y*5.)+.16*scuff;
   float width=.1+.132*smoothstep(-.35,.83,y)+.019*cos(z*455.);
   float stripe=(1.-smoothstep(width-.065,width+.084,abs(fract(band+.4)-.5)))
               *smoothstep(-.58,-.14,y+.16*cos(211.*z)+scuff*.25)
               *smoothstep(-.09,-.068,z)*(1.-smoothstep(.068,.096,z));
   vec3 flank=mix(vec3(.91,.853,.679),vec3(.775,.616,.223),smoothstep(-.74,.09,y));
   flank=mix(flank,vec3(.226,.269,.119),smoothstep(.07,.96,y));
   vec3 cheek=mix(vec3(.842,.675,.364),vec3(.292,.316,.126),smoothstep(-.77,.73,y));
   flank=mix(cheek,flank,smoothstep(-.12,-.078,z));
   vec3 pigment=vec3(.103,.161,.098);
   if(species>1.5){
     // Northern pike. Staggered, elongated ivory spots on a green flank.
     flank=mix(vec3(.944,.895,.745),vec3(.412,.492,.237),smoothstep(-.9,-.18,y));
     flank=mix(flank,vec3(.101,.214,.157),smoothstep(-.16,1.,y));
     vec2 spot=vec2(z*72.,y*3.1+sin(66.*z)*.16)+.24*scuff;
     spot.x+=.5*mod(floor(spot.y),2.);
     float seed=fleck(floor(spot));
     vec2 d=fract(spot)-.5+.28*(seed-.5);
     stripe=(1.-smoothstep(.16,.32,length(d*vec2(.91,1.29))-.12*(seed-.5)))
           *smoothstep(-.073,-.055,z)*(1.-smoothstep(.57,.92,abs(y)));
     pigment=vec3(.958,.898,.55);
     q*=1.68;
   }else if(species>.5){
     // Bronze smallmouth, broken flank bars and a fan of cheek streaks.
     flank=mix(vec3(.914,.833,.615),vec3(.651,.488,.234),smoothstep(-.8,-.17,y));
     flank=mix(flank,vec3(.26,.273,.116),smoothstep(-.19,.94,y));
     float b=z*58.-y*.22+.037*sin(z*424.+y*8.)+.22*scuff;
     float gaps=lint(vec2(z*64.,y*3.7));
     stripe=(1.-smoothstep(.04,.31,abs(fract(b)-.5)))*(.34+.45*gaps)
           *smoothstep(-.6,-.08,y+gaps*.27)*smoothstep(-.079,-.062,z);
     float line=(y-.25)+.13*sin(z*65.)+.06*scuff;
     float rays=abs(fract(atan(line,(z+.102)*24.)*2.73)-.5);
     stripe+=.8*(1.-smoothstep(.03,.21,rays))*smoothstep(-.11,-.097,z)
            *(1.-smoothstep(-.082,-.064,z))*(1.-smoothstep(.43,.72,abs(y)));
     pigment=vec3(.137,.12,.067);
   }
   vec2 cell=vec2(q.x+.5*mod(floor(q.y),2.),q.y);
   float scale=length(vec2(1.,.93)*(fract(cell)-.5));
   float shimmer=smoothstep(.26,.51,scale)*.15+.33*scuff+.25*(fleck(floor(cell))-.5);
   base=mix(flank,pigment,.86*stripe)*(.96+shimmer);
   base+=.04*sin(y*108.+z*40.)*smoothstep(.7,.98,y);
   base*=1.-.19*(1.-smoothstep(.018,.064,abs(y-.109+.08*sin(z*20.))));
   normal=normalize(normal+vec3(.095*scuff,.057*shimmer,.048*scuff));
 }else if(k==21){
   base*=.73+.25*sqrt(uv.y)+.173*cos(uv.x*6.283)+.132*lint(uv*vec2(8.,5.));
 }
 else if(k==24){
   vec3 wood=texture(bark,uv).rgb;
   float wet=1.-smoothstep(-.01,.078,p.y);
   float barkRidge=texture(bark,uv*vec2(3.2,2.7)).r;
   base*=wood*(1.15+1.22*barkRidge)*(.99-.37*wet);
   normal=normalize(normal+vec3(.56,-.17,.22)*(barkRidge-.36));
 }
 else if(k==23){
   // Different lengths share the same root coordinates on a moving hide.
   vec2 s=uv*vec2(94.,819.);
   s.y+=1.8*lint(uv*vec2(12.,24.))+.095*s.x;
   float fade=1.-smoothstep(.75,2.3,fwidth(s.y));
   float hairs=(lint(s)-.5)*fade;
   float tufts=(lint(uv*vec2(34.,155.))-.5)*(1.-smoothstep(1.,4.,fwidth(s.y)*.31));
   float flecks=(lint(s*1.91)-.5)*(1.-smoothstep(.7,2.5,fwidth(s.y)*1.91));
   base*=.95+.43*hairs+.16*tufts+.24*flecks+.135*(lint(uv*28.)-.5);
   normal=normalize(normal+vec3(hairs,tufts,-hairs)*.118);
 }
 else if(k==26){
   // Striations follow each muscle's long axis. Keep them out of distant mips.
   vec2 fiber=uv*vec2(8.,124.);
   fiber.y+=2.8*lint(uv*vec2(3.,11.));
   float sinew=(lint(fiber)-.5)*(1.-smoothstep(.75,2.8,fwidth(fiber.y)));
   float bands=lint(uv*vec2(4.,28.))-.5;
   base*=.97+.37*sinew+.21*bands;
   normal=normalize(normal+vec3(bands,-sinew,sinew)*.13);
 }
 else if(k==27||k==28){
   float pits=lint(uv*vec2(27.,56.))-.5;
   float mottling=lint(uv*vec2(6.,12.))-.5;
   base*=1.+.095*pits+(k==27?.105:.192)*mottling;
   normal=normalize(normal+vec3(pits,-mottling,pits)*(k==27?.067:.031));
 }
 else if(k>=12&&k<=19){base=tailoring(k,uv,p,normal,base);}
#endif
 else if(k==22){
  vec2 fabric=vec2(p.x+.67*p.z,p.y+.23*p.z);
  vec2 threads=fabric*vec2(515.,603.);
  vec2 visibility=1.-smoothstep(vec2(1.3),vec2(3.1),fwidth(threads));
  base*=.82+.18*N(fabric*2.4)+.17*texture(rock,fabric*3.).r+.039*dot(visibility,cos(threads));
 }
 else if(k==0){
  vec2 cloth=vec2(p.x+.6*p.z,p.y+.28*p.z);
  base*=.85+.22*N(cloth*3.)+.1*texture(rock,cloth*3.).r;
 }
 if(distance<64.&&exhibit.x==0.)shadow=getShadow(p);
 float ndl=max(0.,dot(normal,sun));
 if(k==22){ndl=.36+.28*abs(dot(normal,sun));shadow=mix(.65,1.,shadow);}
 if(k==4)ndl=.72+.15*normal.y;
 float ao=.78+.22*max(0.,normal.y);
 if(k==1||k==3||k==4&&uv.y>.5&&uv.x>.5){
  vec2 co=(p.xz-contactOrigin)/200.+.5;float contactShade=mix(texture(contact,co).r,1.,smoothstep(.455,.5,max(abs(co.x-.5),abs(co.y-.5))));
  ao*=k==1?contactShade:mix(1.,contactShade,.49);
  shadow*=mix(.38,1.,contactShade);
 }
 vec3 direct=mix(vec3(.99,.915,.711),vec3(1.,.645,.336),dusk)*.93*shadow*ndl*(1.-rain*.77);
 vec3 lit=base*mix(vec3(.21,.292,.4)*ao,vec3(.41,.546,.636)*ao+direct,day);
 lit+=day*vec3(.0,.013,.021);
 if(k==1||k==3)lit*=.89+.135*smoothstep(.23,.68,N(p.xz*.051));
 ${!actor&&window.Snowfall?.surface?'if(season.x>.0)lit=winterLight(lit,normal,ao,shadow,distance,glow);':''}
 if(k==1&&abs(p.y-hiker.y)<1.6){
  vec2 q=p.xz-hiker.xz;
  vec2 beam=-sun.xz/max(.31,sun.y);
  float limb=clamp(dot(q,beam)/max(.01,dot(beam,beam)),0.,1.79);
  float penumbra=smoothstep(.11,.69,length(q-beam*limb));
  float density=(1.-penumbra)*day*(1.-rain)*.34;
  float boot=.59*exp(-dot(q,q)*7.5-abs(p.y-hiker.y)*3.);
  lit*=1.-max(boot,density);
 }
 float back=pow(max(0.,1.-abs(dot(normal,v))),3.);
 float facing=pow(max(0.,dot(-v,sun)),5.);
 if(k==1||k==3)lit+=vec3(.94,.8,.60)*pow(max(0.,dot(normal,normalize(v+sun))),24.)*day*shadow*(.016+.095*rain+.13*(1.-smoothstep(0.,.5,p.y)));
 if(k==0||k==2||k==9||k==12||k==23)lit+=vec3(.95,.68,.39)*day*shadow*back*(.039+.26*facing);
#ifdef ACTOR
 if(k==20){
   float wet=pow(max(0.,dot(normal,normalize(v+sun))),38.);
   float skyStrip=pow(max(0.,1.-abs(reflect(-v,normal).y-.42)),9.);
   lit+=day*(.22*base+vec3(.86,.95,1.)*(.195*skyStrip+.36*wet+.094*back));
 }
 if(k==21)lit+=day*base*.22;
 if(k==25){
   // Eye domes reflect the sky, with a separate small key-light glint.
   vec3 reflected=reflect(-v,normal);
   float glintEye=pow(max(0.,dot(normal,normalize(sun+v))),145.);
   float skyArc=smoothstep(.045,.48,reflected.y)*(1.-smoothstep(.57,.89,reflected.y));
   float wet=clamp(uv.x,.06,1.);
   lit+=wet*day*(vec3(.15,.206,.25)*skyArc*(.64+.36*shadow)+vec3(1.,.99,.9)*glintEye*shadow*1.4+vec3(.08,.13,.17)*back);
 }
 if(k>=26&&k<=28){
   float sheen=pow(max(0.,dot(normal,normalize(v+sun))),k==28?58.:k==27?12.:29.);
   float spec=k==28?.39:k==26?.182:.076;
   lit+=day*((.09+.065*back)*base+spec*shadow*sheen*vec3(1.,.922,.823)+back*vec3(.048,.026,.02));
 }
 if(k>=12&&k<=19)lit+=day*shadow*(glint(k,normal,sun,v)*vec3(1.,.92,.78)+back*(k==19?.076:.031));
#endif
 if(k==4)lit+=base*pow(max(0.,dot(-v,sun)),5.)*.46*shadow*day;
 lit+=vec3(1.,.455,.12)*glow*glow*(.14+base*1.14);
 float fog=1.-exp(-max(0.,distance-6.)*(.0053+.009*rain+.013*season.y+.0016*season.x)*mix(1.13,.56,smoothstep(3.,21.,p.y)));
 float haze=(1.-smoothstep(0.,8.,abs(p.y-1.3)))*smoothstep(24.,86.,distance)*(.13+.38*dusk)*day;
 fog+=haze*(1.-fog)*smoothstep(.19,.84,N(p.xz*.012+clock*.00066));
 if(under>.5){fog=1.-exp(-distance*.16);lit=mix(lit*vec3(.43,.87,.81),vec3(.035,.184,.192),fog);}
 else {lit=mix(lit,fogTint,fog);lit+=vec3(1.,.624,.325)*(.083+.22*dusk)*pow(max(0.,dot(-v,sun)),19.)*day*smoothstep(3.,80.,distance);}
 if(exhibit.x>0.){
   float rim=pow(1.-clamp(abs(dot(normal,v)),0.,1.),2.4);
   lit+=rim*vec3(.32,.27,.19)*(.31+max(0.,normal.y))*(exhibit.y< -1.5?.52:1.);
   lit+=base*(.04+.145*max(dot(v,normal),0.));
   lit*=.86;
 }
 col=vec4(grade(lit),1.);
}
`;

// Alpha-tested foliage can cover many layers in the same pixel. Compute the lighting per vertex.
const leafVert=header+touchPlants+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 anchor;
layout(location=4) in float kind;
out float visibility;
layout(location=2) in vec3 tint;
layout(location=3) in vec2 tex;
out vec2 uv;
out vec3 lit,mist;
out vec3 site;
out float farTree;
void main(){
 visibility=lodFade(kind,anchor.y==0.?anchor.xz:pos.xz);
 if(anchor.y==0.&&(visibility==0.||visibility==-1.)){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 uv=tex;
 vec3 p=pos;
 farTree=step(4096.,kind);
 if(tex.x>.5&&tex.y>.5)p.y-=season.x*(.061+.134*(1.-fract(2.*tex.y)));
 else if(tex.x<.5&&tex.y>.5)p.y-=season.x*.076*(1.-fract(2.*tex.y));
 // The lower atlas edge is the attached end of each spray or grass fan.
 // Complementary far-tree cards must remain rigid even on low ground.
 if(brush.z>0.&&kind<4096.)p=bendPlant(p,clamp((.982-fract(2.*tex.y))/.964,0.,1.),anchor.y!=0.);
 site=p;
 vec3 r=p*vec3(1.,reflectY,1.)-eye;
 float dist=length(r);
 float wave=sin(dot(p.xz,vec2(.61,.4))+clock*1.52)+.55*sin(3.4*clock+p.z*2.2);
 r.x+=wave*(1.-.56*season.x)*(.01+.038*wind)*(1.+min(2.,p.y*.12))*(1.-fract(2.*tex.y));
 float d=dot(r,front);
 gl_Position=vec4(dot(r,side)*fov/ratio,dot(r,up)*fov,d*1.00014-.114,d);
 vec3 sp=projectLight(p)*.5+.5;
 float shadow=1.;
 if(max(abs(sp.x-.5),abs(sp.y-.5))<.48)shadow=mix(.48,1.,step(sp.z-.002,textureLod(shade,sp.xy,0.).r));
 float lambert=(1.-rain*.78)*shadow;
 float glow=fire*max(0.,1.-length(lightAt-p)*.22);
 vec3 fill=mix(vec3(.18,.24,.35),vec3(.41,.52,.58)+mix(vec3(.58,.53,.414),vec3(.646,.428,.255),dusk)*lambert,day);
 float fog=1.-exp(-max(0.,dist-6.)*(.0053+.009*rain+.013*season.y+.0016*season.x)*mix(1.13,.59,smoothstep(0.,19.,p.y)));
 float facing=max(.0,dot(sun,normalize(r)));
 fill+=day*shadow*vec3(.52,.31,.119)*pow(facing,6.)*(.26+fract(uv.y*2.)*.74);
 if(uv.x>.5&&uv.y>.5)fill*=.56+.51*(1.-fract(uv.y*2.));
 fog+=.12*dusk*(1.-fog)*smoothstep(23.,86.,dist)*(1.-smoothstep(2.,9.,p.y));
 if(under>.5)fog=1.-exp(-dist*.18);
 lit=(fill+glow*glow*vec3(.87,.427,.14))*tint*(uv.x<.5?vec3(.77,.78,.69):vec3(.98,.93,.88))*(1.-fog);
 mist=mix(vec3(.0,.013,.026)*day,under>.5?vec3(.035,.184,.192):fogTint,fog);
 mist+=vec3(1.,.624,.325)*(.074+.21*dusk)*pow(facing,19.)*day*smoothstep(3.,80.,dist);
}`;
const leafFrag=`#version 300 es
precision mediump float;
${lodMask}
in vec2 uv;
in vec3 lit,mist;
in highp vec3 site;
in highp float farTree;
uniform highp vec4 season;
uniform highp vec2 lodCenter;
uniform sampler2D noiseMap;
uniform float clearDepth;
uniform sampler2D sprites;
out vec4 col;
void main(){
 // Retain the complementary crown transition at the outer LOD. The fine
 // sprays closer to the camera thin along their needles instead of drawing
 // a moving grid of empty pixels against a white snow bank.
 if(visibility==0.)discard;
 bool thin=visibility>0.&&visibility<1.&&distance(site.xz,lodCenter)<18.;
 if(!thin)lodClip();
 vec4 s=texture(sprites,uv);
 // Keep twigs out of the lens. In a chase view also clear the path to the hiker.
 float threshold=(uv.x>.5&&uv.y>.5)?.20:clearDepth;
 float proximity=1.-smoothstep(threshold,threshold+.72,1./gl_FragCoord.w);
 float nearDetail=1.-smoothstep(6.,32.,1./gl_FragCoord.w);
 float mask=uv.x>.5&&uv.y>.5?.245:mix(.23,.49,nearDetail);
 if(s.a<mask+.81*proximity)discard;
 if(thin){
  highp vec2 tuft=site.xz+site.y*vec2(-.63,1.24);
  float split=textureLod(noiseMap,tuft*1.19,0.).g;
  if(visibility<smoothstep(.17,.79,split*.88+(1.-s.a)*.29))discard;
 }
 vec3 material=s.rgb/s.a;
 vec3 color=material*lit;
 if(season.z>0.||season.x>0.){
  highp vec2 at=site.xz+site.y*vec2(.21,1.77);
  float fleck=textureLod(noiseMap,at*.139,0.).r;
  if(1./gl_FragCoord.w<18.)fleck+=.31*(textureLod(noiseMap,at*.894,0.).g-.5);
  float l=dot(material,vec3(.23,.65,.12));
  // Snow reflects the blue sky or the setting sun, never the underlying
  // yellow/green species tint baked into these vertices.
  vec3 snowLight=mix(vec3(1.),vec3(.945,1.,1.13),1.-smoothstep(.27,.84,lit.g));
  snowLight*=dot(lit,vec3(.34,.48,.18))*1.25;
  if(uv.x>.5&&uv.y<.5){
   // Detached sprays thin first. On distant birches keep the actual bark
   // and forks in the atlas even after the last ochre leaves have fallen.
   float ochre=material.r-material.b;
   float fallen=smoothstep(.13,.98,season.z);
   if(farTree<.5){
    if(fleck<fallen*(.88+.14*smoothstep(.01,.105,ochre)))discard;
   }else if(ochre>.91-.812*fallen+(.5-fleck)*.21)discard;
   color=mix(color,vec3(1.04,.92,.82)*l*lit,season.z*.84);
   color=mix(color,snowLight,season.x*.64*smoothstep(.34,.78,l));
  }else if(uv.x>.5){
   float tip=1.-fract(2.*uv.y);
   color=mix(color,lit*vec3(1.16,.93,.72)*l,season.z*.87);
   color=mix(color,snowLight*.82,smoothstep(.55,.92,tip*.5+fleck*.38+l*.29)*season.x);
  }else{
   // Fine needles remain beneath broken shelves of fresh snow.
   float surface=l*.94+.78*(fleck-.5)+(farTree>.5?.016:.06);
   float clump=smoothstep(.69,1.02,surface+.55*season.x)*smoothstep(.01,.28,season.x);
   vec3 needles=mix(material,vec3(.52,.78,.83)*l,.52*season.x);
   vec3 rime=snowLight*(.68+.59*l+.18*(fleck-.5));
   color=mix(lit*needles,rime,clump*(.87+.10*fleck));
  }
 }
 col=vec4(color+mist,1.);
}
`;
const unit=a=>{let l=hypot(...a)||1;return a.map(v=>v/l)},sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=([x,y,z],[i,j,k])=>[y*k-j*z,z*i-x*k,x*j-y*i];
const Y=[0,1,0], X=[1,0,0], W=[1,1,1], U=[0,0];
// Reuse one typed vertex stream per dynamic pass. No conversion to a second CPU array per frame.
class VertexStream{
 constructor(){this.data=new Float32Array(12288);this.length=0}
 push(x,y,z,a,b,c,r,g,h,u,v,k){
  const i=this.length;
  let d=this.data;
  if(i+12>d.length){this.data=new Float32Array(d.length*2);this.data.set(d);d=this.data}
  d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=a;d[i+4]=b;d[i+5]=c;d[i+6]=r;d[i+7]=g;d[i+8]=h;d[i+9]=u;d[i+10]=v;d[i+11]=k;
  this.length=i+12
 }
}
class Mesh{
 constructor(stream=false){this.a=stream?new VertexStream():[];this.pose()}
 pose(x=0,y=0,z=0,yaw=0){this.x=x;this.y=y;this.z=z;this.s=sin(yaw);this.c=cos(yaw);return this}
 v(p,n,c,k=0,t=U){
  this.a.push(this.x+this.c*p[0]-this.s*p[2],this.y+p[1],this.z+this.s*p[0]+this.c*p[2],this.c*n[0]-this.s*n[2],n[1],this.s*n[0]+this.c*n[2],c[0],c[1],c[2],t[0],t[1],k)
 }
 tri(a,b,d,c=W,k=0){let n=unit(cross(sub(b,a),sub(d,a)));if(n[1]<0)n=n.map(x=>-x);for(let p of [a,b,d])this.v(p,n,c,k)}
 quad(a,b,d,e,c=W,k=0){this.tri(a,b,d,c,k);this.tri(a,d,e,c,k)}
 pole(a,b,r,R,c=W,S=7,k=0){
  const v=sub(b,a),l=hypot(...v),t=unit(v),j=unit(cross(t,abs(t[1])<.9?Y:X)),q=cross(t,j);
  let A,B,N;
  for(let i=0;i<=S;i++){
   let w=i/S*tau,n=j.map((x,u)=>x*cos(w)+q[u]*sin(w)),f=n.map((x,u)=>a[u]+x*r),g=n.map((x,u)=>b[u]+x*R);
   if(i){
    let dx=i/S, xx=(i-1)/S;
    this.v(A,N,c,k,[xx,0]);this.v(f,n,c,k,[dx,0]);this.v(B,N,c,k,[xx,l*.54]);
    this.v(B,N,c,k,[xx,l*.54]);this.v(f,n,c,k,[dx,0]);this.v(g,n,c,k,[dx,l*.54]);
    if(r>.013&&r>l*.012)this.tri(a,A,f,c,k===2?0:k);
    if(R>.012&&R>l*.012)this.tri(b,B,g,c,k===2?0:k)
   }
   A=f;B=g;N=n
  }
 }
 oval(o,r,c=W,s=8,rings=5,k=0){
  let prev;
  for(let j=0;j<=rings;j++){
   let row=[],v=PI*(j/rings-.5);
   for(let i=0;i<=s;i++){
    let u=tau*i/s,n=[cos(u)*cos(v),sin(v),sin(u)*cos(v)];
    let jig=k===3?.91+.16*sin(n[0]*27+n[2]*6+o[0])*cos(n[1]*5+o[2]):1;
    row.push([n.map((x,d)=>o[d]+x*r[d]*jig),unit(n.map((x,d)=>x/max(.001,r[d]))),c,k,[i/s,j/rings]]);
    if(i&&j){for(let a of [prev[i-1],row[i-1],row[i],prev[i-1],row[i],prev[i]])this.v(...a)}
   }prev=row;
  }
 }
 card(a,b,c,d,slot,tint=W,n=Y){
  const x=(slot%2)*.5,y=slot>=2?.5:0,margin=.009;
  const t0=[x+margin,y+.5-margin],t1=[x+.5-margin,y+.5-margin],t2=[x+.5-margin,y+margin],t3=[x+margin,y+margin];
  for(let [p,t] of [[a,t0],[b,t1],[c,t2],[a,t0],[c,t2],[d,t3]])this.v(p,n,tint,4,t)
 }
}
function noise(){
 const b=new Uint8Array(256*256*4);
 for(let j=0;j<3;j++)for(let s of [4,8,16,32,64,128]){
  const v=Array.from({length:s*s},()=>Math.random()),w=256/s,amp= [4,8,16,32,64,128].includes(s)?(j===0?320/s:300/s)*1.5:0;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   let a=x/w|0,d=y/w|0,u=x/w-a,t=y/w-d,i=a+d*s,ii=(a+1)%s+d*s;
   u=u*u*(3-2*u);t=t*t*(3-2*t);
   let val=(v[i]*(1-u)+v[ii]*u)*(1-t)+(v[(i+s)%(s*s)]*(1-u)+v[(ii+s)%(s*s)]*u)*t;
   b[(x+y*256)*4+j]+=floor(val*amp);
  }
 }
 return b
}
const floor=Math.floor;
class Renderer{
 constructor(canvas,conservative=false,studyOnly=false){
  this.studyOnly=studyOnly;
  this.el=canvas;
  // A GPU preference is a hint. A failed request does not tell us if
  // acceleration is enabled, so retain the browser's actual diagnostic.
  let g,detail='';
  const diagnostic=e=>{if(e.statusMessage)detail=e.statusMessage.slice(0,240)};
  canvas.addEventListener('webglcontextcreationerror',diagnostic);
  try{
   for(const powerPreference of conservative?['default']:['high-performance','default']){
    g=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference});
    if(g){this.fallback=powerPreference==='default';break}
   }
  }finally{canvas.removeEventListener('webglcontextcreationerror',diagnostic)}
  if(!g){
   const err=new Error('浏览器暂时无法创建 WebGL 2 图形环境。');
   err.code='NO_WEBGL2';err.detail=detail;throw err
  }
  if(g.isContextLost())throw Error('浏览器尚未恢复图形环境。');
  this.g=g;
  this.aniso=g.getExtension('EXT_texture_filter_anisotropic');
  this.time=0;this.buffers={};this.textures={};this.targets={};this.frame=0;
  let ext=g.getExtension('WEBGL_debug_renderer_info');this.soft=ext&&/swiftshader|llvmpipe|software/i.test(g.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const compile=(type,src)=>{
   const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);
   if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));return sh
  };
  const program=(v,f)=>{
   const p=g.createProgram();
   const vs=compile(g.VERTEX_SHADER,v),fs=compile(g.FRAGMENT_SHADER,f);g.attachShader(p,vs);g.attachShader(p,fs);g.linkProgram(p);g.deleteShader(vs);g.deleteShader(fs);
   if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
   p.loc={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
    let name=g.getActiveUniform(p,i).name;p.loc[name]=g.getUniformLocation(p,name)
   }return p
  };
  this.resolve=program(skyVert,resolveFrag);
  if(!studyOnly){
   this.foliage=program(leafVert,leafFrag);this.world=program(vert,fragment(false));
   if(window.Snowfall){
    this.snow=program(header+Snowfall.vert,Snowfall.frag);
    this.drift=new Snowfall.Drift()
   }
  }
  this.actor=program(vert,fragment(true));this.sky=program(skyVert,skyFrag);
  this.ready=studyOnly?Promise.resolve():(async()=>{for(const [key,name] of Object.entries({rock:'rock_ground',bark:'bark_brown_01',grass:'forrest_ground_01',earth:'brown_mud_leaves_01',leaves:'forest_floor',sprites:'boreal',sky:'sky',portrait:'portrait',dermis:'dermis'})){
   const img=new Image();img.src=window.LakeImages[name];await img.decode();
   if(g.isContextLost())throw new Error('渲染设备暂不可用');
   if(key==='portrait'||key==='dermis'){
    // The in-world face covers only a small part of the frame. The avatar
    // editor owns a separate context and uploads the full 2K maps itself.
    const small=document.createElement('canvas');small.width=small.height=512;
    const ctx=small.getContext('2d');ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,512,512);this.texture(key,small);
    small.width=small.height=1
   }else this.texture(key,img);
   img.removeAttribute('src')
  }})();
  this.texture('noiseMap',noise());
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
 }
 occlusion(points){
  const c=this.contactMap??=document.createElement('canvas');
  if(!this.contactBase){this.contactBase=document.createElement('canvas');this.contactBase.width=this.contactBase.height=c.width=c.height=1024}
  const base=this.contactBase;
  const stable=points[0]===this.contactKey&&this.contactKey;
  let g=c.getContext('2d');
  g.resetTransform();
  if(stable)g.drawImage(base,0,0);
  else{g.fillStyle='white';g.fillRect(0,0,1024,1024)}
  g.translate(512,512);g.scale(5.12,5.12);if(this.contactOrigin)g.translate(-this.contactOrigin[0],-this.contactOrigin[1]);
  let baked=false;
  for(let o of points){
   if(stable&&!o.id)continue;
   if(!stable&&!baked&&o.id){
    base.getContext('2d').drawImage(c,0,0);this.contactKey=points[0];baked=true
   }
   let r=o.scale?o.scale*1.57:o.h?o.h*.17:o.id==='wood'?1.43:o.id==='berry'?.27:o.id==='twig'?.49:o.halo||1.5;
   g.save();g.translate(o.x,o.z);g.rotate(o.a||0);
   if(o.id==='wood')g.scale(1,.163);
   if(o.id==='twig')g.scale(1,.48);
   let v=g.createRadialGradient(0,0,0,0,0,r),alpha=o.h?.64:o.scale?.81:.628;
   v.addColorStop(0,'rgba(0,0,0,'+alpha+')');v.addColorStop(.43,'rgba(0,0,0,'+(alpha*.7)+')');v.addColorStop(1,'rgba(0,0,0,0)');
   g.fillStyle=v;g.fillRect(-r,-r,2*r,2*r);g.restore()
  }
  if(this.textures.contact){
   const gl=this.g;gl.bindTexture(gl.TEXTURE_2D,this.textures.contact);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D)
  }else this.texture('contact',c)
 }
 texture(key,img){
  let g=this.g,t=this.textures[key]=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);
  if(img instanceof Uint8Array)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,256,0,g.RGBA,g.UNSIGNED_BYTE,img);
  else if(key==='sprites'){
   // Alpha-test foliage before mip generation, so distant leaves don't sample the atlas matte.
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const data=ctx.getImageData(0,0,c.width,c.height).data;
   for(let i=0;i<data.length;i+=4){
    const alpha=data[i+3]/255;
    const f=min(1,max(0,(alpha-.14)*1.25));
    data[i]*=f;data[i+1]*=f;data[i+2]*=f;data[i+3]=255*f
   }
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,c.width,c.height,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(data.buffer))
  }else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);
  g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
  if(this.aniso&&!this.soft&&['earth','bark','grass','rock','leaves'].includes(key))
   g.texParameterf(g.TEXTURE_2D,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,g.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 }
 buffer(key,m,stream=false){
  let g=this.g, b=this.buffers[key];
  if(!b){
   b=this.buffers[key]={v:g.createVertexArray(),b:g.createBuffer()};
   g.bindVertexArray(b.v);g.bindBuffer(g.ARRAY_BUFFER,b.b);
   let sizes=[3,3,3,2,1],off=0;
   sizes.forEach((n,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,48,off);off+=n*4});
  }
  const a=m.a instanceof VertexStream?m.a.data.subarray(0,m.a.length):m.v instanceof Float32Array?m.v:(m.a||m);
  b.count=a.length/12;
  if(!b.count){g.bindVertexArray(null);return}
  let indices=m.idx;
  if(['stones','forest','foliage','cover','debris','ground','lake','annex'].includes(key)){
   // Two compact passes. The previous code duplicated all indices as growable arrays of JS numbers.
   const groups=new Map(),src=indices,n=src?src.length:b.count;
   const buckets=new Int32Array(Math.ceil(n/3));
   for(let i=0;i<n;i+=3){
    const f=src?src[i]:i,off=f*12,x=floor(a[off]/18),z=floor(a[off+2]/18),id=x+z*128;
    let q=groups.get(id);
    if(!q){q={x:x*18+9,z:z*18+9,n:0};groups.set(id,q)}
    buckets[i/3]=id;q.n+=3
   }
   let offset=0;b.groups=Array.from(groups.values());
   for(const q of b.groups){q.offset=offset*4;q.cursor=offset;offset+=q.n}
   indices=new Uint32Array(n);
   for(let i=0;i<n;i+=3){
    const q=groups.get(buckets[i/3]),j=q.cursor;q.cursor+=3;
    indices[j]=src?src[i]:i;indices[j+1]=src?src[i+1]:i+1;indices[j+2]=src?src[i+2]:i+2
   }
  }
  if(indices){
   g.bindVertexArray(b.v);b.elem??=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,b.elem);
   g.bufferData(g.ELEMENT_ARRAY_BUFFER,indices,g.STATIC_DRAW);b.count=indices.length
  }
  g.bindBuffer(g.ARRAY_BUFFER,b.b);
  if(stream){
   if(!b.capacity||b.capacity<a.byteLength){
    b.capacity=2**Math.ceil(Math.log2(a.byteLength));g.bufferData(g.ARRAY_BUFFER,b.capacity,g.DYNAMIC_DRAW)
   }
   g.bufferSubData(g.ARRAY_BUFFER,0,a)
  }else g.bufferData(g.ARRAY_BUFFER,a instanceof Float32Array?a:new Float32Array(a),g.STATIC_DRAW);
  g.bindVertexArray(null)
 }
 target(name,w,h){
  let g=this.g,b=this.targets[name];
  w=max(1,w);h=max(1,h);
  if(b?.w===w&&b.h===h)return;
  if(b){g.deleteTexture(b.tex);g.deleteFramebuffer(b.fb);g.deleteTexture(b.z)}
  b=this.targets[name]={w,h,fb:g.createFramebuffer(),z:g.createTexture(),tex:g.createTexture()};
  g.bindFramebuffer(g.FRAMEBUFFER,b.fb);
  for(let dep of [false,true]){
   let t=dep?b.z:b.tex;g.bindTexture(g.TEXTURE_2D,t);
   g.texImage2D(g.TEXTURE_2D,0,dep?g.DEPTH_COMPONENT24:g.RGBA,w,h,0,dep?g.DEPTH_COMPONENT:g.RGBA,dep?g.UNSIGNED_INT:g.UNSIGNED_BYTE,null);
   for(let q of [g.TEXTURE_MAG_FILTER,g.TEXTURE_MIN_FILTER])g.texParameteri(g.TEXTURE_2D,q,dep?g.NEAREST:g.LINEAR);
   for(let q of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,q,g.CLAMP_TO_EDGE);
   g.framebufferTexture2D(g.FRAMEBUFFER,dep?g.DEPTH_ATTACHMENT:g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0)
  }
  this.textures[name]=name==='shade'?b.z:b.tex;
  g.bindFramebuffer(g.FRAMEBUFFER,null)
 }
 resize(quality=1){
  let w=max(1,innerWidth),h=max(1,innerHeight),r=min(devicePixelRatio,([1120,1920,2650][quality]||1510)/max(w,h));
  if(this.soft)r=min(r,([500,740,1040][quality])/max(w,h));
  w=max(1,floor(w*r));h=max(1,floor(h*r));if(this.el.width!==w||this.el.height!==h){this.el.width=w;this.el.height=h}
  this.w=w;this.h=h;this.quality=quality;
  if(!this.studyOnly){
   const scale=quality===2?.6:.4;this.target('mirror',floor(w*scale),floor(h*scale));
   const n=[768,1536,2048][quality];this.target('shade',n,n)
  }
  this.dirty=true;this.refView=null;
  this.smooth=quality===2||quality===1&&!this.soft;
  if(this.smooth)this.target('smooth',w,h);
  else if(this.targets.smooth){
   let g=this.g,b=this.targets.smooth;g.deleteTexture(b.tex);g.deleteFramebuffer(b.fb);g.deleteTexture(b.z);
   delete this.targets.smooth;delete this.textures.smooth
  }
 }
 draw(cam,o){
  let g=this.g;
  const s=(!o.study&&o.season)||{snow:0,flakes:0,autumn:0,ice:0};
  const winter=s.autumn||0;
  const morning=6+.63*winter,span=13-1.86*winter;
  let day=min(1,max(.08,(sin((o.hour-morning)*PI/span)+.08)*2.8)),dusk=max(0,1-abs(o.hour-(morning+span-1))/2,1-abs(o.hour-morning-1)/2.5);
  let dir=unit([.435+.24*winter,.245+max(0,sin(PI*(o.hour-7)/12))*(.88-.33*winter),-.86]);
  let fog=[.55,.666,.747].map((v,i)=>v*(.24+.76*day)*(1.-o.rain*.26)*[1.+.03*dusk,.99-.071*dusk,1.03-.13*dusk][i]);
  if(!o.study)this.drift?.advance(o,s);
  if(s.snow||s.flakes)fog=fog.map((v,i)=>v+([.745,.799,.851][i]*(.26+.74*day)-v)*min(.85,.38*s.snow+.63*s.flakes));
  let {eye,front,side,up,fov}=cam;
  if(this.dirty||!this.center||abs((this.shadowAutumn||0)-(s.autumn||0))>.085||hypot(eye[0]-this.center[0],eye[2]-this.center[1])>12||abs(dir[1]-this.sun[1])>.054||abs(dir[0]-this.sun[0])>.06){
   this.dirty=true;this.center=[eye[0],eye[2]];this.sun=dir;this.shadowAutumn=s.autumn||0
  }
  const vals={contactOrigin:this.contactOrigin||[0,0],eye,front,side,up,fov,exhibit:o.study||[0,0],ratio:this.w/this.h,center:this.center,sun:this.sun,fogTint:fog,day,dusk,clock:o.time,rain:o.rain,wind:o.wind,lightAt:o.lightAt,fire:o.fire,under:+o.under};
  if(o.study)vals.sun=o.key;
  vals.hiker=o.hiker||[0,-100,0];
  // A second draw from the camp camera at the same game time must not
  // advance the trail. Clear it across teleports, reloads and water entry.
  const dx=vals.hiker[0]-(this.brushX??0),dz=vals.hiker[2]-(this.brushZ??0),dt=o.time-this.brushTime;
  const retain=o.hiker&&dt>=0&&dt<.4&&dx*dx+dz*dz<1.44?Math.exp(-6.6*dt):0;
  this.brushTime=o.hiker?o.time:undefined;
  this.brushX=vals.hiker[0]-dx*retain;this.brushZ=vals.hiker[2]-dz*retain;
  vals.brush=[dx*retain,dz*retain,o.hiker?1.82-.63*(o.crouch||0):0];
  vals.lodCenter=this.lodCenter||[eye[0],eye[2]];
  const use=(p,pass,w,h)=>{
   g.useProgram(p);let l=p.loc,i=0;
   for(let name in this.textures)if(l[name]){
    g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,(pass===name)?this.textures.noiseMap:this.textures[name]);g.uniform1i(l[name],i++)
   }
   for(let key in vals)if(l[key]){
    let v=vals[key];if(typeof v==='number')g.uniform1f(l[key],v);else if(v.length===3)g.uniform3fv(l[key],v);else g.uniform2fv(l[key],v)
   }
   if(l.shadowPass)g.uniform1i(l.shadowPass,+(pass==='shade'));g.uniform1f(l.reflectY,pass==='mirror'?-1:1);
   if(l.viewport)g.uniform2f(l.viewport,w,h);
   if(l.coatPowder)g.uniform1f(l.coatPowder,o.study?0:this.drift?.powder||0);
   if(l.season)g.uniform4f(l.season,s.snow||0,s.flakes||0,s.autumn||0,s.ice||0);
   if(p===this.world||p===this.snow)this.drift?.bind(g,l,o,s);
   if(p===this.world&&window.LakeIce?.bind)LakeIce.bind(g,l,o);
   if(l.ringCount){
    g.uniform1i(l.ringCount,o.ringCount||0);
    if(o.ringCount)g.uniform4fv(l['rings[0]'],o.rings)
   }
   if(l.hullCount){
    g.uniform1i(l.hullCount,o.hullCount||0);
    if(o.hullCount)g.uniform4fv(l['hulls[0]'],o.hulls)
   }
   if(l.clearDepth)g.uniform1f(l.clearDepth,pass?-1.:(cam.clearDepth||1.12));
  }
  let currentPass='';
  const mesh=name=>{
   let b=this.buffers[name];if(!b?.count)return;g.bindVertexArray(b.v);
   if(b.groups){
    let radius=({ground:560,lake:560,annex:132,stones:42,cover:this.soft?27:46,debris:32})[name]||260;
    if(currentPass==='mirror'&&name!=='forest'&&name!=='foliage'&&name!=='ground')radius=19;
    let tangent=this.w/(this.h*fov);
    for(let q of b.groups){
     let dx=q.x-eye[0],dz=q.z-eye[2],dist=dx*dx+dz*dz;
     if(dist>(radius+13)**2)continue;
     if(currentPass!=='shade'){
      let depth=(dx*front[0]+dz*front[2])/max(.1,hypot(front[0],front[2]));
      if(abs(front[1])<.74&&(depth< -17||abs(dx*side[0]+dz*side[2])>tangent*(depth+16)+25))continue;
     }else if(dist>92*92)continue;
     g.drawElements(g.TRIANGLES,q.n,g.UNSIGNED_INT,q.offset)
    }
   }else if(b.elem)g.drawElements(g.TRIANGLES,b.count,g.UNSIGNED_INT,0);else g.drawArrays(g.TRIANGLES,0,b.count)
  }
  let pass=(id)=>{
   currentPass=id;
   let target=this.targets[id||'smooth'],w=target?.w||this.w,h=target?.h||this.h;g.bindFramebuffer(g.FRAMEBUFFER,target?.fb||null);g.viewport(0,0,w,h);
   g.clear(g.DEPTH_BUFFER_BIT|g.COLOR_BUFFER_BIT);
   if(id!=='shade'){
    use(this.sky,id,w,h);g.bindVertexArray(null);g.depthMask(false);g.drawArrays(g.TRIANGLES,0,3);g.depthMask(true)
   }
   if(o.study){use(this.actor,id,w,h);mesh('exhibit');return}
   use(this.world,id,w,h);
   const layer=this.world.loc.plantLayer;
   if(id!=='shade'){
    mesh('ground');g.uniform1i(layer,5);mesh('distant');g.uniform1i(layer,0);
   }
   if(id!=='shade')g.uniform1i(layer,1);
   mesh('forest');
   if(id!=='shade')g.uniform1i(layer,0);
   mesh('stones');g.uniform1i(layer,4);mesh('debris');
   g.uniform1i(layer,3);mesh('camp');mesh('annex');g.uniform1i(layer,0);
   if(id==='shade'){mesh('foliage');return}
   if(!id){
    g.uniform1i(layer,2);
    mesh('blades');
    g.uniform1i(layer,0)
   }
   if(this.buffers.actors?.count){use(this.actor,id,w,h);mesh('actors')}
   use(this.foliage,id,w,h);mesh('foliage');if(!id)mesh('cover');
   use(this.world,id,w,h);
   if(!id){
    g.enable(g.BLEND);mesh('lake');g.depthMask(false);mesh('ghost');
    if(this.snow&&s.flakes>.001&&!o.under){
     use(this.snow,id,w,h);
     g.bindVertexArray(null);
     g.drawArrays(g.POINTS,0,Math.ceil((this.soft?9500:32000)*Math.sqrt(s.flakes)));
    }
    g.depthMask(true);g.disable(g.BLEND);
   }
  };
  if(!o.study){
  if(this.dirty){pass('shade');this.dirty=false;this.refView=null}
  // Only the reflected scene is cached. Waves, wakes and the dry hull
  // mask still render every frame. Also invalidate for the trail camera.
  const last=this.refView,inland=eye[2]>5&&front[2]>.62&&abs(front[1])<.65;
  const changed=!last||last.fov!==fov||last.under!==o.under||o.time<last.time||
   front.some((v,i)=>abs(v-last.front[i])>(this.soft?.004:.0015))||
   eye.some((v,i)=>abs(v-last.eye[i])>(this.soft?.24:.015));
  if(changed||(this.soft?this.frame%(inland?18:3)===0:o.time-last.time>=1/(inland?8:30)-1e-6)){
   pass('mirror');this.refView={eye,front,fov,under:o.under,time:o.time}
  }
  }
  pass(null);
  if(this.smooth){
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.useProgram(this.resolve);g.bindVertexArray(null);
   g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.textures.smooth);
   g.uniform1i(this.resolve.loc.source,0);g.disable(g.DEPTH_TEST);g.drawArrays(g.TRIANGLES,0,3);g.enable(g.DEPTH_TEST)
  }
  this.frame++
 }
}
window.Mesh=Mesh;window.Renderer=Renderer;
})();



;// A ridge tied between a fork and a pair of splayed poles. All courses use
// the same local axes as Shelter.move and the same 1.24 m front threshold.
(()=>{
'use strict';
const {abs,sin,cos,PI,max,min,hypot}=Math;
const mix=(a,b,u)=>a+(b-a)*u;
const clamp=t=>min(1,max(0,t)),ease=t=>(t=clamp(t),t*t*(3-2*t));
const tint=(c,h)=>c.map(v=>v*h),both=[-1,1];
const spruce=[.92,.76,.57],peeled=[.68,.47,.29],reed=[.56,.365,.181];
const dark=[.22,.154,.087],cord=[.716,.583,.341],tan=[.865,.624,.352],mud=[.61,.404,.24];
const scale=.91,span=1.38,edge=.53;
const unfinished=new WeakMap();
const frontFoot=1.258,frontTie=1.373,backTie=-1.421;
function compile(s){
 const m=new Mesh(true),ops=[],tier=s.tier,slope=min(.85,max(0,s.lift||0));
 const base=s.lift==null?-.06:-slope-.185;
 let stage=1;
 const op=(start,end,make,mode='drop',origin=null)=>{
  const first=m.a.length;
  make();
  ops.push({first,last:m.a.length,start,end,mode,origin,stage})
 };
 const stick=(a,b,r=.049,h=r*.84,c=spruce,k=2,n=7)=>m.pole(a,b,r,h,c,n,k);
 const thin=(a,b,r=.009,c=cord)=>stick(a,b,r,r,c,0,3);
 const strip=(a,b,c,d,col,k=0)=>m.quad(a,b,c,d,col,k);
 // The lashings cross in front of the wood and loop underneath it.
 function bind(x,y,z,w,h,d,n=3){
  for(let i=0;i<n;i++){
   const a=y+.014*(i-(n-1)*.5),b=a+.014;
   const v=[[x-w,a,z-d],[x+w,b,z-d],[x+w,b,z+d],[x-w,a,z+d]];
   for(let j=0;j<4;j++)thin(v[j],v[(j+1)%4],.009,i===0?reed:cord)
  }
  thin([x-w,y-h,z+d],[x+w,y+h,z+d],.011,cord);
  thin([x+w,y-h,z+d],[x-w,y+h,z+d],.011,cord);
  thin([x+.014,y,z+d],[x+.047,y-.105,z+d+.012],.006,reed)
 }
 // A bough has a central stem and tapering, drooping sprays along both sides.
 // Solid leaves avoid the cutout-card halos when the camera is inside a roof.
 function spray(at,rand,pale=false){
  const tint0=rand(),color=pale?[.399,.319,.156]:[.144+.13*tint0,.215+.11*tint0,.128+.056*tint0];
  const stem=at(0,.95,.022),end=at(0,0,.007);
  stick(end,stem,.009,.004,reed,0,3);
  for(let sign of both){
   for(let i=0;i<5;i++){
    const u=i*.158+.055*rand(),wd=sign*(.63+rand()*.42)*(1-.54*u);
    const a=at(0,u,.013),b=at(wd*.55,u+.035,.025);
    const tip=at(wd,u+.29+.14*rand(),.024+.057*rand());
    const d=at(.13*wd,u+.183,.045);
    const c=tint(color,.75+.42*rand());
    m.tri(a,b,tip,c);m.tri(a,tip,d,tint(c,1.08));
    m.tri(b,at(wd*1.157,u+.252+.12*rand(),.054),at(wd*.666,u+.159,.046),tint(c,1.28))
    if(i<3)m.tri(d,at(wd*.674,u+.441,.103),at(.419*wd,u+.185,.069),tint(c,1.43))
   }
  }
  m.tri(at(-.18,.71,.018),at(.18,.75,.011),at(.05,1.07,.021),tint(color,1.26))
 }
 const soil=Land.seedRandom(73412);
 const sa=sin(s.a||0),ca=cos(s.a||0);
 // Scatter sits on the actual forest floor. Raised platforms instead carry
 // the brush on the cross sticks. Clamp altered ground to the saved grade.
 function duff(x,z,h){
  if(slope>.22)return [x,min(.096,h),z];
  const ground=s.lift==null?0:Land.height(s.x+x*ca-z*sa,s.z+x*sa+z*ca)-s.y;
  return [x,min(0,max(-slope-.042,ground))+h-.045,z]
 }
 // Only the elevated version needs sleepers; a level camp has a sparse brush mat.
 op(0,.119,()=>{
  if(slope>.22){
   for(let side of both){
    stick([side*.873,-.073,-1.19],[side*.873,-.073,1.19],.083,.073);
    for(let z of [-1,0,1]){
     stick([side*.87,base,z],[side*.87,-.061,z],.087,.081);
     stick([side*.87,base+.06,z],[side*.87,-.074,z+(z>0?-.4:.4)],.034)
    }
   }
   for(let j=0;j<7;j++){
    const z=-.91+j*.28,x=1.009+soil()*.13;
    stick([-x,-.011,z],[x-.068*soil(),-.012,z+.064*soil()],.076,.054,tint(spruce,.71+.28*soil()),2,5)
   }
  }
  // Twigs and dead needles on a shadowed, uneven forest duff base.
  if(slope>.22)for(let j=0;j<9;j++){
   const z=-.965+j*.184,x=.81+soil()*.222;
   const y=.048+soil()*.011;
   strip([-x,y,z],[x,y,z-.034],[x,y+.006,z+.24],[-x,y+.01,z+.23],tint(dark,.75+.51*soil()))
  }
  for(let i=0;i<129;i++){
   const x=(soil()-.5)*1.82,z=(soil()-.5)*1.78-.17,r=.096+soil()*.21,a=soil()*4;
   m.tri(duff(x-.052,z,.071),duff(x+r*sin(a),z+r*cos(a),.076+soil()*.018),duff(x+.072,z+.04,.068),tint(reed,.43+.61*soil()))
  }
  for(let side of both)for(let i=0;i<5;i++){
   spray((u,v,h)=>duff(side*(.924-.715*v),-.93+.32*i+.236*u+.24*v,.051+h*.74),soil,soil()<.59)
  }
 },'settle');
 // Each foot stays planted while the top of the pole is swung upright.
 for(let i=0;i<3;i++){
  const left=i===1?-1:1;
  const foot=i?[left*1.36,.023,frontFoot]:[-.115,0,-1.242];
  const crown=i?[left*.106,2.258,frontTie]:[.035,2.205,backTie];
  op(.067+i*.126,.214+i*.126,()=>{
   stick(foot,crown,.068,.044,i===2?tint(spruce,1.19):spruce,2,9);
   stick([foot[0],base,foot[2]],foot,.079,.07);
   if(!i)stick([.016,1.875,backTie],[-.16,2.209,backTie],.042,.017);
   else{
    stick([left*.336,1.858,1.355],[-left*.017,2.114,frontTie],.037,.027,tan,9);
    stick([left*1.085,.50,1.285],[left*1.218,.61,1.345],.025,.012);
    stick([left*1.335,.044,frontFoot],[left*1.161,.051,1.21],.035,.026,peeled,9)
   }
  },'pivot',foot)
 }
 op(.41,.527,()=>{
  stick([0,2.004,-1.547],[0,2.014,1.558],.064,.056,spruce,2,9);
  stick([0,2.014,1.555],[0,2.014,1.561],.043,.043,peeled,9,9)
 });
 op(.5,.593,()=>{
  bind(-.019,1.985,backTie,.105,.068,.079);
  bind(0,1.954,frontTie,.235,.071,.077);
  for(let side of both)thin([side*.29,1.933,frontTie+.05],[0,2.056,frontTie+.12],.011)
 },'knot');
 // A low leg brace and pegged eaves mark the narrow crawl space.
 op(.47,.605,()=>{
  for(let side of both){
   stick([side*1.12,-.09,-1.264],[side*1.27,.531,-1.249],.052,.044);
   stick([side*1.24,.482,-1.31],[side*1.27,.516,1.23],.04,.031);
   stick([side*1.21,.075,-1.23],[side*1.21,.075,1.17],.054,.045)
  }
  stick([-1.12,.15,-1.235],[1.12,.16,-1.225],.051,.037)
 });
 // Cloth and boughs share the same ridge. The upgrade hoists the two
 // eaves, leaving the seam along the top exactly where it was tied.
 const roof=(side,w,z,h=0)=>{
  const crease=sin(PI*w),lip=abs(z)/1.4;
  const y=2.114-(2.114-edge)*w+(.018*cos(8*z-4*w)+.015*sin(15*z+w)-.061)*crease
   +(.036*lip*lip-.025)*w+.012*cos(5*z+w*7)*w*w;
  return [side*span*w,y+h,z*(z>0?.884:.944)]
 };
 for(let side of both){
  const cloth=Land.seedRandom(27129+side);
  op(.538,.918,()=>{
   if(s.tarp){
    const base=[.697,.326,.14],border=[.265,.145,.091];
    const at=(w,t)=>roof(side,w,1.388*t,.008*sin(t*9+w*2)+.042*sin(t*21+w*8)*w*w*Math.pow(abs(t),3));
    for(let j=0;j<20;j++){
     const a=j*.1-1,b=a+.1;
     for(let k=0;k<9;k++){
      const u=k/9,v=(k+1)/9;
      strip(at(u,a),at(v,a),at(v,b),at(u,b),tint(base,(j<10?1.06:.94)*(.985+.034*sin(j*1.9+k*.44))),22)
     }
     const hem=(u,v,col)=>strip(at(u,a),at(v,a),at(v,b),at(u,b),col,22);
     hem(1,1.026,border);
     // The narrow ridgeline is reinforced with a second, folded layer.
     thin(at(.017,a),at(.017,b),.011,border)
    }
    for(let z of [-1,0,1]){
     for(let k=0;k<12;k++){
      const a=at(k/12,z),b=at((k+1)/12,z);
      thin(a,b,z?.012:.006,z?border:[.895,.514,.261])
     }
    }
    for(let t of [-1,0,1]){
     const p=at(1,t),l=at(.86,t===0?-.057:t),r=at(1,t===0?.07:t*.86);
     const up=a=>[a[0]+side*.012,a[1]+.019,a[2]];
     m.tri(up(p),up(l),up(r),border,22);
     const q=up(at(.983,t*.985));
     m.oval(q,[.025,.022,.025],tan,6,3,0);
     m.oval([q[0]+side*.011,q[1]+.007,q[2]],[.018,.017,.017],dark,5,3,0)
    }
   }else{
    // An uneven lattice carries the first layer of evergreen cuttings.
    for(let j=0;j<6;j++)stick(roof(side,.012,-1.24+.49*j,-.046),roof(side,.99,-1.24+.49*j,-.047),.038,.024);
    for(let k=1;k<=4;k++)stick(roof(side,k*.239,-1.33,-.024),roof(side,k*.239,1.34,-.024),.021,.015,peeled,9,5);
    // Short overlapping sections leave the end rafters and a few slits of sky visible.
    for(let k=0;k<4;k++)for(let j=0;j<7;j++){
     const w=k*.224,z=-1.18+j*.327;
     const a=(q,v)=>roof(side,w+.288*v,z+q*.31,.015*sin(j)+.035*v);
     strip(a(0,0),a(1,0),a(1,1),a(0,1),tint([.137,.165,.089],.84+.39*cloth()))
    }
    for(let j=0;j<6;j++)for(let k=0;k<3;k++){
     const z=(j-2.5)*.387+.065*cloth(),w=k*.308+.014*cloth();
     spray((u,v,h)=>roof(side,w+.385*v,z+.295*u,.065+h+.023*v),cloth,cloth()<.32)
    }
    for(let z of [-1.185,.058,1.167]){
     stick(roof(side,.012,z,.103),roof(side,.985,z-.081,.115),.028,.017,spruce,2,5)
    }
   }
  },'unroll')
 }
 // Stakes hold the lower hem clear of pooled water.
 for(let side of both)for(let z of [-1,1]){
  op(.86,.997,()=>{
   const peg=[side*1.566,.178,z*1.493];
   stick([peg[0]-.072*side,base,peg[2]-.054*z],peg,.035,.023,peeled,9,6);
   thin([peg[0],.13,peg[2]],roof(side,1,1.373*z),.011);
   thin([peg[0],.122,peg[2]],roof(side,1,1.326*z),.005)
  },'guy')
 }
 if(tier>=2){
  stage=2;
  // Willow wattle: a split rod weaves to opposite sides of the stakes
  // in alternating courses and the tips protrude beyond the last upright.
  const weave=Land.seedRandom(241372);
  for(let k=0;k<3;k++){
   const side=k===1?1:-1,rear=k===2;
   const pt=(u,y,r)=>rear?[u,y,-1.176-r]:[side*(1.162+r),y,u];
   const n=rear?13:5;
   for(let j=0;j<6;j++){
    let u=-1.17+j*.46,top=rear?1.966-abs(u)*1.14:.484;
    const foot=pt(u,0,.004);
    op(j*.038,.115+j*.038,()=>{
     stick(pt(u,base,.003),pt(u,top,.008),.042,.028,tint(spruce,.85),2,6)
    },'pivot',foot)
   }
   for(let j=0;j<n;j++){
    const y=.133+j*.074;
    op(.23+.358*j/n,.315+.358*j/n,()=>{
     const c=tint(peeled,.58+.38*weave());
     const p=i=>pt(-1.295+i*.368,y+.018*sin(j+i*2),.052*cos(i*2+j*PI));
     for(let i=0;i<7;i++){
      const a=p(i),b=p(i+1);
      if(rear&&abs(a[0])>1.15 && y>.57 || rear&&abs(b[0])>1.15&&y>.57)continue;
      stick(a,b,.036,.032,c,9,3)
     }
    },'settle')
   }
  }
  op(.38,.532,()=>{
   for(let s of both)stick([s*1.182,.4,-1.245],[.049*s,2.032,-1.246],.056,.048);
  });
  op(.38,.532,()=>{
   for(let z of [-.68,.265,.91])for(let s of both){
    const p=roof(s,.03,z,-.1),q=roof(s,.91,z,-.108);
    stick(p,q,.051,.048,tint(spruce,.9));
    thin([p[0],p[1]+.047,p[2]+.06],[q[0],q[1]+.047,q[2]+.06],.012)
   }
  },'roof');
  op(.54,.72,()=>{
   // A wind backing inside the wattle closes the open fork.
   for(let i=-8;i<8;i++){
    const at=(j,t)=>[j*.139,.032+(1.902-abs(j)*.146)*t,-1.222+.008*sin(i*4+t)];
    strip(at(i,0),at(i+1,0),at(i+1,1),at(i,1),tint([.174,.201,.096],.76+.3*weave()))
   }
   for(let i=-3;i<=3;i++){
    const x=i*.283;
    for(let j=0;j<3;j++){
     const y=(1-.5*abs(x))*(1.92-.52*j);
     spray((u,v,h)=>[x+.252*u,y-.723*v,-1.29-h],weave,j===2&&i===1)
    }
   }
  });
  // Courses run from the bottom to the ridge. The next row lies on
  // the previous cut ends, following the fall of water.
  const green=Land.seedRandom(601731);
  for(let side of both)for(let j=0;j<4;j++){
   for(let i=0;i<8;i++){
    const z=-1.247+.352*i,w=.674-j*.225,t=.585+.082*j+i*.006;
    op(t,t+.106,()=>{
     const at=(u,v,h)=>roof(side,w+v*.345,z+.305*u,.116+h+.079*v+.018*sin(12*z));
     const under=(u,v)=>at(u,v,.002);
     strip(under(-.61,.023),under(.61,.039),under(.61,.88),under(-.59,.85),tint([.166,.204,.095],.75+.27*green()));
     spray(at,green,green()<.17)
    },'bundle')
   }
  }
  op(.912,1,()=>{
   stick([0,2.315,-1.52],[0,2.307,1.487],.045,.038,tint(spruce,.87));
   for(let s of both)for(let z of [-1.015,.871]){
    stick(roof(s,.027,z,.204),roof(s,1.047,z-.09,.192),.032,.021,spruce,2,6)
   }
  },'roof')
 }
 if(tier>=3){
  stage=3;
  const stone=Land.seedRandom(183163);
  // End-grain caps under the bark. Offset knots and butt ends keep
  // individual logs recognisable at the corners of the cabin.
  function trunk(a,b,r,bark,frontCaps=true){
   stick(a,b,r,r*.944,bark,2,8);
   for(let i=1;i<=(frontCaps?2:1);i++){
    const o=i===1?b:a,dir=i===1?1:-1;
    const len=hypot(b[0]-a[0],b[2]-a[2])||1;
    const nx=(b[0]-a[0])*dir/len,nz=(b[2]-a[2])*dir/len;
    const ring=(j,scale,off)=>[o[0]-sin(j*PI/4)*scale*nz+nx*off,o[1]+cos(j*PI/4)*scale,o[2]+sin(j*PI/4)*scale*nx+nz*off];
    const h=ring(0,0,.005),c=tint(tan,.855+.26*stone()),n=[nx,0,nz];
    const grain=tint(c,.796),split=stone()*8;
    // Keep a stable outward normal on the cut face, including vertical cuts.
    for(let j=0;j<8;j++){
     const a=ring(j,r*.856,.004),b=ring(j+1,r*.856,.004);
     for(let p of [h,a,b])m.v(p,n,p===h?grain:c)
    }
    for(let p of [ring(split,r*.861,.006),ring(split-.68,r*.29,.006),ring(split+.18,r*.859,.006)])m.v(p,n,dark)
   }
  }
  for(let s of both)for(let z of [-1,1]){
   const foot=[s*1.177,0,z*1.117];
   op(.052,.264,()=>{
    stick([foot[0],base,foot[2]],[s*1.177,1.445,z*1.121],.092,.076,spruce,2,8);
    stick([s*1.173,1.341,z*1.121],[s*.09,2.012,z*1.121],.062,.051,spruce,2,8)
   },'pivot',foot)
  }
  for(let k=0;k<4;k++){
   const pt=(w,y,r)=>k===0?[w,y,-1.182-r]:k===3?[w,y,1.147+r]:[(k===1?-1:1)*(1.197+r),y,w];
   // Masonry is laid in staggered runs with a lighter stone at the corner.
   const rows=slope>.255?3:2;
   if(slope>.087)for(let i=0;i<5;i++){
    const x=(i-2)*.537;
    if(k===3&&abs(x)<.904)continue;
    const height=(slope+.11)*.52;
    op(.003+.005*i,.096+.005*i,()=>{
     const pos=pt(x,-height+.018,-.023);
     m.oval(pos,k===0||k===3?[.34,height+.047,.168]:[.168,height+.047,.34],[.424,.396,.355],6,3,3)
    },'settle')
   }
   for(let j=0;j<rows;j++)for(let i=0;i<8;i++){
    const u=-1.153+.317*i+(j%2?.106:0);
    if(k===3&&abs(u)<.84)continue;
    const y=.198-j*.146;
    op(.012+.092*(rows-j-1)+.004*i,.096+.086*(rows-j-1)+.006*i,()=>{
     m.oval(pt(u,y+.028*stone(),.027),[.188+stone()*.055,.101+stone()*.027,.187+stone()*.04],tint([.71,.669,.592],.55+stone()*.47),6,3,3)
    },'settle')
   }
   const intervals=k===3?[[-1.326,-.675],[.675,1.347]]:[[-1.287,1.286]];
   for(let [lo,hi] of intervals)for(let j=0;j<7;j++){
    const h=.304+.16*j+(k===0||k===3?.07:0),r=.078+.012*stone();
    const a=pt(lo-.112*stone(),h,-.022),b=pt(hi+.1*stone(),h+.033*stone()-.017,-.022);
    const time=.235+.069*j+k*.022;
    op(time,time+.092,()=>trunk(a,b,r,tint(spruce,.668+.365*stone()),k===3||k===0));
    // Raised fillets of clay close the daylight between stacked poles.
    op(.731+j*.022,.799+j*.022,()=>{
     const dw=(hi-lo)/5;
     for(let i=0;i<5;i++){
      const x=lo+dw*i,v=x+dw,offset=h-.086;
      const root=t=>pt(t,offset-.032,.013),top=t=>pt(t,offset+.031+.009*sin(t*13),.019);
      const mid=t=>pt(t,offset+.019*cos(t*6),.038+.009*sin(17*t+j));
      strip(root(x),mid(x),mid(v),root(v),tint(mud,.51+.19*stone()));
      strip(mid(x),top(x),top(v),mid(v),tint(mud,.69+.18*stone()))
     }
    },'settle')
   }
  }
  op(.69,.817,()=>{
   for(let side of both){
    stick([side*.71,.076,1.242],[side*.71,1.569,1.235],.074,.068,peeled,9,9);
    bind(side*.71,1.428,1.241,.083,.065,.08);
    trunk([side*1.178,1.344,-1.403],[side*1.178,1.367,1.396],.079,tint(spruce,.85));
    stick([side*1.179,1.335,1.183],[side*.059,2.057,1.181],.069,.059);
    stick([side*.068,1.969,-1.207],[side*1.164,1.334,-1.211],.064,.049);
   }
   // Dark bark gable infill above the mud and timber courses.
   for(let z of [-1.185,1.137]){
    for(let j=0;j<7;j++){
     const y=1.405+.089*j,w=1.078-.152*j;
     if(z>0&&j<2)continue;
     stick([-w,y,z],[w,y,z],.055,.051,tint(spruce,.77+.177*stone()))
    }
   }
   trunk([-.904,1.557,1.231],[.89,1.555,1.231],.077,tint(spruce,1.07));
   stick([-1.155,.047,1.173],[1.144,.044,1.173],.065,.061,peeled,9)
  });
  op(.901,1,()=>{
   // A rolled reed draught screen sits over the entrance, leaving it usable.
   for(let j=0;j<8;j++){
    const y=1.571+.063*sin(j*PI/4),z=1.346+.052*cos(j*PI/4);
    stick([-.703,y,z],[.694,y+.003,z],.021,.018,tint(reed,.94+.34*stone()),9,5)
   }
   for(let x of [-.491,.469])bind(x,1.573,1.338,.028,.066,.082,2);
   for(let i=0;i<15;i++){
    const z=-1.063+i*.143;
    stick([-.964,.076,z],[.957,.077,z],.029,.027,tint(peeled,.71+stone()*.23),9,6);
    strip([-.988,.102,z-.07],[.983,.103,z-.07],[.976,.11,z+.071],[-.978,.11,z+.071],tint(peeled,.56+stone()*.24),9)
   }
  })
 }
 return {ops,data:m.a.data.subarray(0,m.a.length)}
}
// Geometry is prepared once for the target site. The only per-frame work
// during construction is a rigid lift for the active piece, the cloth roll,
// or the eave raise. Completed pieces are always emitted at their final pose.
function materialize(m,s,p,actor){
 const tier=s.tier;
 let bundle=unfinished.get(s);
 const code=tier+'-'+Number(!!s.tarp)+'-'+s.lift;
 if(bundle?.key!==code){bundle={key:code,...compile(s)};if(actor)unfinished.set(s,bundle)}
 if(!actor)unfinished.delete(s);
 const {ops,data}=bundle,v=[0,0,0],n=[0,0,0],c=[0,0,0],uv=[0,0];
 const raise=tier===3?ease((p-.073)/.19):0;
 for(const op of ops){
  const {stage,start,end,first,last,mode,origin}=op;
  if(stage===tier&&p<=start)continue;
  const k=stage<tier?1:ease((p-start)/(end-start));
  const a=mode==='pivot'?(1-k)*1.18:0,ca=cos(a),sa=sin(a);
  const drop=(mode==='settle'?.089:mode==='bundle'?.203:.38)*(1-k);
  const lift=raise&&['roof','unroll','bundle','guy'].includes(mode);
  const brace=raise&&stage===1&&(mode==='pivot'||mode==='knot');
  const slope=lift?.53*raise:0,sn=sin(slope),cs=cos(slope);
  for(let j=first;j<last;j+=12){
   v[0]=data[j];v[1]=data[j+1];v[2]=data[j+2];
   n[0]=data[j+3];n[1]=data[j+4];n[2]=data[j+5];
   let kind=data[j+11],shade=1;
   if(lift){
    let factor=abs(v[0])/span;
    if(mode==='guy')factor=v[1]>.34?1:0;
    v[1]+=raise*scale*factor;
    if(mode!=='guy'&&v[2]>0)v[2]*=1+raise*.119;
    const q=v[0]>0?sn:-sn,x=n[0];
    n[0]=x*cs-n[1]*q;n[1]=x*q+n[1]*cs
   }
   if(brace){
    v[2]+=(v[2]>0?-.187:.158*clamp(v[1]/2))*raise;
    if(v[1]>2)v[1]-=raise*(v[1]-2)*.884
   }
   if(k<1){
    if(mode==='pivot'){
     const y=v[1]-origin[1],z=v[2]-origin[2],nx=n[1],dir=origin[2]>0?sa:-sa;
     v[1]=origin[1]+ca*y+dir*z;v[2]=origin[2]+ca*z-dir*y;
     n[1]=ca*nx+dir*n[2];n[2]=ca*n[2]-dir*nx
    }else if(mode==='unroll'){
     const w=abs(v[0])/span,over=max(0,w-1.16*k);
     v[0]-=Math.sign(v[0])*over*span*.943;
     v[1]+=over*(2.114-edge)*.94+.043*sin(over*36)
    }else{
     v[1]+=drop;v[2]+=drop*.236
    }
   }
   // The moving actor pass has a separate material table from static world meshes.
   if(actor){
    if(kind===2)kind=24;
    else if(kind===9||kind===3){shade=kind===9?.81:.64;kind=0}
   }
   c[0]=data[j+6]*shade;c[1]=data[j+7]*shade;c[2]=data[j+8]*shade;
   uv[0]=data[j+9];uv[1]=data[j+10];
   m.v(v,n,c,kind,uv)
  }
 }
}
// Lightweight placement ghost with the same ridge, walls and entrance.
function preview(m,s,c){
 const t=s.tier,wall=t===3?edge+scale:edge;
 const pole=(a,b)=>m.pole(a,b,.043,.039,c,5,10);
 for(let side of both){
  pole([side*1.36,0,frontFoot],[side*.106,2.258,frontTie]);
  const x=side*span;
  m.quad([0,2.11,-1.388],[0,2.11,1.388],[x,wall,1.388],[x,wall,-1.388],c,10);
  if(t>1)m.quad([x,0,-1.18],[x,0,1.18],[x,wall,1.18],[x,wall,-1.18],c,10)
 }
 pole([-.115,0,-1.242],[.035,2.205,backTie]);
 pole([0,2.004,-1.547],[0,2.014,1.558]);
 pole([-1.16,0,-1.155],[-1.16,0,1.155]);
 pole([1.16,0,-1.155],[1.16,0,1.155]);
 if(t>1)m.quad([-1.211,0,-1.18],[1.211,0,-1.18],[1.211,wall,-1.18],[-1.211,wall,-1.18],c,10)
}
function hit(o,u,h,v){
 const w=abs(u),tier=o.tier;
 if(w>1.5||abs(v)>1.51||h<-.08||h>2.38)return false;
 const top=2.093-(1.58-(tier===3?scale:0))*w/span;
 if((tier===3||o.lift==null||o.lift>.22)&&h<.092&&w<1.168&&abs(v)<1.18)return true;
 if(h>top-.096&&h<top+(tier>1?.223:.08)&&abs(v)<(tier===1?1.302:1.409))return true;
 if(abs(v+1.204)<.116&&(tier>1?h<top:h<.198))return true;
 if(tier===1&&abs(v+1.242+.081*h)<.093&&abs(u+.115-.068*h)<.085&&h<2.225)return true;
 if(w>1.104&&w<1.29&&abs(v)<1.205&&h<(tier===3?1.439:tier===2?.52:.107))return true;
 if(abs(v-(tier===3?1.16:frontFoot+.05*h))<.113){
  if(abs(w-(1.38-h*.562))<.082)return true;
  if(tier===3&&h<top&&(w>.63||h>1.49))return true
 }
 return false
}
window.Lodge={
 hit,
 draw(m,s,col){if(col)preview(m,s,col);else materialize(m,s,1,false)},
 build(m,s,p){materialize(m,s,clamp(p),true)}
};
})();




;// Tent-local +Z points back to the person placing the floor. Distances in metres.
(()=>{
'use strict';
const {sin,cos,abs,hypot,min,max,ceil,PI}=Math;
const side=1.21,back=-1.23,front=1.24,post=.695,peak=1.94,eave=1.36;
// Include room for the pack when turning, and the hood under the sloping roof.
const edge=side+.39,rear=back-.4,face=front+.4,room=side-.50,gate=post-.35;
const low=back+.49,high=front-.47;
// The body (and backpack when turning) must fit under the low tarp.
// Lifting the eaves onto log walls makes the whole floor usable.
const narrow=o=>o.tier===1||o.tier===2;
const roomFor=o=>narrow(o)?.345:room;
function floorOf(g,o){
 if(!narrow(o))return o.y+.105;
 if(o.lift==null)return o.y+.018;
 if(o.lift>.22)return o.y+.068;
 return min(o.y+.052,max(o.y-o.lift-.025,g.e.height(g.p.x,g.p.z)+.025))
}
const flatFrame=o=>({c:cos(o.a||0),s:sin(o.a||0)});
const local=(o,b,x,z)=>[(x-o.x)*b.c+(z-o.z)*b.s,(z-o.z)*b.c-(x-o.x)*b.s];
function raised(g,o){
 // The same X/Z may have a platform overhead and the lake beneath it.
 // A low platform within stepping distance can also be reached from land.
 if(g.p.lift&&abs(g.p.lift-o.y)<.45)return false;
 if(o.lift!=null)return false;
 return o.y-g.e.height(o.x,o.z)>.44&&abs((g.deckAt?.(o)?.y??-99)-o.y)<.08
}
function state(g){
 const p=g.p;
 const out={tent:null,duck:false,entry:false,floor:null};
 if(p.climb||p.aboard!=null)return out;
 for(const o of g.structures){
  if(o.id!=='shelter'||abs(o.x-p.x)>3||abs(o.z-p.z)>3||raised(g,o))continue;
  const [x,z]=local(o,flatFrame(o),p.x,p.z);
  if(abs(x)<=side&&z>=back&&z<=front){
   out.tent=o;out.floor=floorOf(g,o);out.duck=true;out.entry=z>high;return out
  }
  if(abs(x)<=gate+.24&&z>front&&z<2.10){
   out.duck=true;out.entry=true;
   if(o.lift!=null){
    const k=max(0,1-(z-front)/.77),floor=g.e.height(p.x,p.z);
    out.floor=floor+(floorOf(g,o)-floor)*k*k*(3-2*k)
   }
  }
 }
 return out
}
function depth(x,z,closed,roomWidth){
 // Free area is the union of outdoors, cabin interior and a narrow doorway.
 // Penetration rather than a boolean lets old saves in a wall walk free.
 const a=abs(x),out=min(edge-a,face-z,z-rear);
 if(out<=0)return 0;
 const inside=max(a-roomWidth,low-z,z-high);
 const entrance=max(a-gate,-z);
 return max(0,min(out,inside,closed?Infinity:entrance))
}
function move(g,x,z){
 const p=g.p;
 let err='';
 for(const o of g.structures){
  if(o.id!=='shelter'||max(abs(o.x-p.x),abs(o.z-p.z))>2.5+hypot(x-p.x,z-p.z))continue;
  const b=flatFrame(o);
  let [a,h]=local(o,b,p.x,p.z);
  const [endA,endH]=local(o,b,x,z);
  const under=raised(g,o),width=roomFor(o);
  if(under&&o.y-(g.floorY??g.e.height(p.x,p.z))>1.98+(g.jumping||0))continue;
  if(p.climb||g.floorY>o.y+2.1)continue;
  // Subdivide sprint frames so a slow computer cannot skip across a wall.
  const steps=max(1,ceil(max(abs(a-endA),abs(h-endH))/.0625));
  const dx=(endA-a)/steps,dz=(endH-h)/steps;
  let contact=false;
  for(let i=0;i<steps;i++){
   // Coming from outdoors, let the body fold down *before* crossing the lintel.
   // A loaded save already at the threshold may always retreat.
   const closed=under||p.aboard!=null||g.jumping>.02||g.yvel>0||
    (h>=face&&(g.crouch??0)<.67);
   const limit=depth(a,h,closed,width);
   let ax=a+dx;
   const hz=h+dz;
   // Nudge a shoulder past the tied-back flaps when walking straight at the
   // opening. Lateral input and contact with the broad walls stay unassisted.
   if(!closed&&abs(a)<gate+.19&&abs(a)>gate-.035&&abs(dx)<abs(dz)*.2&&
      (dz<0&&h>front&&h<2.1||dz>0&&h<front&&h>.35)){
    ax=Math.sign(a)*max(gate-.035,abs(ax)-abs(dz)*.55);
    contact=true
   }
   if(depth(ax,hz,closed,width)<=limit){a=ax;h=hz;continue}
   contact=true;
   if(abs(ax-a)>1e-7&&depth(ax,h,closed,width)<=limit)a=ax;
   if(abs(dz)>1e-7&&depth(a,hz,closed,width)<=limit)h=hz
  }
  if(contact){
   x=o.x+a*b.c-h*b.s;z=o.z+a*b.s+h*b.c;
   if(hypot(x-p.x,z-p.z)<1e-6){
    err=abs(a)<=gate+.01&&h>high?
     (under?'先登上平台':g.jumping>.02||g.yvel>0?'落地后再进棚':'低头进棚'):
     h<front&&h>back&&abs(a)<side?'棚内空间有限':'从敞开的棚口进入'
   }
  }
 }
 return {x,z,err}
}
function camera(g,from,to){
 // Clip the whole chase segment, not just its end. The camera can be on
 // the far side of a tent even when both ends are outside the fabric.
 let far=1;
 for(const o of g.structures){
  if(o.id!=='shelter'||abs(o.x-from[0])>7||abs(o.z-from[2])>7)continue;
  const b=flatFrame(o),[x,z]=local(o,b,from[0],from[2]),[u,v]=local(o,b,to[0],to[2]);
  if(z>=front&&z<2.12&&abs(from[1]-o.y)<2.1){
   const k=min(1,max(0,z-1.49,abs(x)-gate-.1)/.63);
   far=min(far,k*k*(3-2*k))
  }
  let near=0,end=far;
  const margin=o.tier?.32:.18,top=o.tier?2.46:peak+.18;
  for(const [a,dir,lo,hi] of [[x,u-x,-side-margin,side+margin],[z,v-z,back-margin,front+margin],[from[1]-o.y,to[1]-from[1],-.18,top]]){
   if(abs(dir)<1e-7){if(a<lo||a>hi){end=-1;break}}
   else{
    const l=(lo-a)/dir,r=(hi-a)/dir;
    near=max(near,min(l,r));end=min(end,max(l,r));
    if(near>end)break
   }
  }
  if(near<=end)far=min(far,near)
 }
 return far
}
function draw(m,tint){
 const rgb=n=>[n>>16,n>>8&255,n&255].map(c=>c/255);
 const stain=(c,f)=>[c[0]*f,c[1]*f,c[2]*f];
 const spruce=rgb(0xdab38b),peeled=rgb(0xb78c62),canvas=rgb(0xa86942),trim=rgb(0x573b29);
 const linen=rgb(0xb7aa81),cord=rgb(0xdfba80),green=rgb(0x68694c),dark=rgb(0x322a21);
 const beam=(a,b,r=.038,c=spruce,k=2,n=7)=>m.pole(a,b,r,r*.97,tint||c,n,tint?10:k);
 const patch=(a,b,c,d,color)=>m.quad(a,b,c,d,tint||color,tint?10:22);
 const rope=(a,b,r=.008,c=cord)=>beam(a,b,r,c,0,4);
 const hem=(a,b,r=.014)=>rope(a,b,r,trim);
 // A raised gable keeps the crouched shoulders clear of the sides. There
 // is no centre pole across the path through the doorway.
 for(const s of [-1,1]){
  const wall=s*side;
  for(const z of [back,front]){
   beam([wall,-.18,z],[wall,eave+.01,z],.057);
   beam([wall,eave-.025,z],[0,peak-.044,z],.051);
   beam([s*post,-.12,z],[s*post,1.55,z],.044,peeled,9);
   const peg=[s*(side+.21),.1,z*1.17];
   beam([peg[0],-.25,peg[2]],peg,.023,peeled,9,5);
   rope([wall,.35,z],peg)
  }
  beam([wall,eave-.028,back],[wall,eave-.028,front],.043);
  beam([wall,.098,back],[wall,.098,front],.046);
  // Draped sidewalls and roof with broad sun-faded panels and a reinforced hem.
  const rows=tint?4:14;
  const v=(z,w)=>[wall+s*(.029+.014*sin(9*z+2*w)+.02*cos(14*z+w))*sin(PI*w),
      .037+(eave-.037)*w,z];
  const top=(z,w)=>[s*(side+.072)*w,peak+.028-.592*w-.055*sin(PI*w)-
    (.012+.024*sin(PI*w))*cos(PI*z*.35)+.011*sin(13*z+3*w)*sin(PI*w),z];
  for(let j=0;j<rows;j++){
   const a=back+(front-back)*j/rows,b=back+(front-back)*(j+1)/rows;
   const c=back-.12+(front-back+.29)*j/rows,d=back-.12+(front-back+.29)*(j+1)/rows;
   for(let i=0;i<5;i++){
    const u=i/5,w=u+.2;
    patch(v(a,u),v(a,w),v(b,w),v(b,u),i?stain(canvas,.61+.073*i+.042*cos(7*j+i)):trim);
    patch(top(c,u),top(c,w),top(d,w),top(d,u),stain(canvas,.93+.045*cos(j*3+i)+.05*sin(j)))
   }
   hem(top(c,1),top(d,1));
  }
  for(const z of [back-.12,front+.17,0]){
   for(let i=0;i<5;i++)hem(top(z,i/5),top(z,(i+1)/5),z?.017:.008)
  }
  // Front flaps are tied back to opposite posts; the folded selvage
  // highlights the actual opening even from across a clearing.
  const lip=t=>post+.074*sin(PI*t)+.016*sin(9*t);
  const flap=(u,w)=>[s*(lip(w)+(side-lip(w))*u),.075+(1.465-.208*u)*w,
    front+.044+.023*sin(w*5+u*24)+.029*sin(PI*w)];
  for(let j=0;j<7;j++){
   const a=j/7,b=(j+1)/7;
   for(let i=0;i<5;i++){
    const l=i/5,r=l+.2;
    patch(flap(l,a),flap(l,b),flap(r,b),flap(r,a),stain(canvas,.78+.125*cos(i*4+j*.19)))
   }
   beam(flap(0,a),flap(0,b),.037,linen,0);
  }
  const backTop=x=>1.926-.57*x;
  for(const z of [back-.027,front+.032]){
   const rear=z<0;
   for(let i=0;i<9;i++){
    const at=(u,w)=>{
     const lo=rear?.055:1.533-.218*u;
     return [s*u*side,lo+(backTop(u)-lo)*w,z+(rear?-.016:.015)*sin(u*26+1.2*w)]
    };
    const a=i/9,b=(i+1)/9;
    patch(at(a,0),at(b,0),at(b,1),at(a,1),stain(canvas,(rear?.83:.99)+.082*sin(i*3.1)));
    if(!rear)hem(at(a,0),at(b,0),.017)
   }
  }
  if(!tint){
   for(let j=-1;j<=1;j++){
    const a=flap(0,.47+j*.011),b=flap(.72,.47+j*.011);
    a[2]+=.048;b[2]+=.049;
    rope(a,b,.009,j?cord:trim)
   }
   for(const z of [back,front])for(const t of [-.025,0,.025]){
    const x=s*post;
    rope([x-.066,1.456+t,z+.035],[x+.066,1.487+t,z+.035],.009)
   }
   // A diagonal bracing strap, rear storage pouch and flap buttons.
   rope([wall*.946,.43,back],[wall*.946,eave-.056,.11],.015,trim);
   const l=s*.27,r=s*.69;
   patch([l,.48,back+.05],[r,.488,back+.05],[r,.758,back+.08],[l,.75,back+.08],green);
   patch([l,.764,back+.09],[r,.773,back+.09],[r,.671,back+.122],[l,.66,back+.122],stain(green,1.27));
   hem([l,.66,back+.122],[r,.671,back+.122],.008);
   beam([(l+r)*.5,.697,back+.12],[(l+r)*.5,.697,back+.135],.015,cord,0);
  }
 }
 beam([0,peak-.055,back-.17],[0,peak-.055,front+.21],.047);
 beam([0,-.12,back],[0,peak-.076,back],.058);
 beam([-.755,1.473,front],[.755,1.473,front],.041,peeled,9);
 beam([-side,.024,front],[side,.024,front],.069,peeled,9,9);
 if(tint){
  patch([-side,.105,back],[side,.105,back],[side,.105,front],[-side,.105,front],peeled);
  return
 }
 // Split floor poles sit just below the feet. Alternating the end point
 // offsets the longitudinal grain from one pole to the next.
 for(let j=0;j<17;j++){
  const a=back+.079+j*.1427;
  beam([-1.172,.035,a],[1.17+.015*sin(j*25),.035,a],.074,stain(peeled,.90+.1*cos(9*j)),9,8)
 }
 // The fabric groundsheet is low enough for separately placed beds.
 const rug=(x,z)=>[x,.118+.003*cos(15*z+2*x),z];
 const stripe=(a,b,c)=>patch(rug(-.88,a),rug(.88,a),rug(.88,b),rug(-.88,b),c);
 const bands=[-1.095,-1.054,-1.034,-.95,-.921,-.882,.298,.323,.39,.414,.466];
 for(let i=1;i<bands.length;i++)stripe(bands[i-1],bands[i],i===6?green:i%2?trim:linen);
 for(const s of [-1,1]){
  hem(rug(s*.88,bands[0]),rug(s*.88,bands.at(-1)),.009);
  for(let i=0;i<8;i++){
   const x=s*(.038+i*.107);
   rope(rug(x,.466),[x+.023*sin(i*78),.114,.52+.015*cos(17*i)],.004,linen)
  }
 }
}
window.Shelter={state,move,camera,draw};
})();



;// The shoreline is fixed. Each expedition rolls the berries, deadfall and beach finds again.
(()=>{
'use strict';
const {max,min,sin,cos,abs,hypot,PI,floor}=Math;
const sites=[
 ['drift','倒木湾',0,5,0,'浅滩多倒木，沿岸容易找柴。'],
 ['ledge','白石岬',-193,-67,0,'裸岩伸入深水，鱼多，林木稀疏。'],
 ['creek','北溪口',133,-217,PI,'溪流汇入湖面，溪口鱼群密集。'],
 ['birch','金桦林',175,3,0,'桦林多浆果，林缘有鹿道。'],
 ['pine','孤松岛',-91,-101,PI,'岛上柴少，四面有鱼。带上船再来。'],
 ['bog','芦苇滩',301,3,0,'低洼浅水，草丛里常有野兔。'],
 ['ridge','黑松岭',52,222,null,'针叶林密，杆材充足。留意较远的水源。'],
 ['vale','避风谷',-233,167,null,'谷底风小，林间空地有鹿群出没。']
].map(([id,name,x,z,a,hint])=>({id,name,x,z,a,hint}));
const starts=[0,1,2,3,5].map(i=>sites[i]);
function site(id){return sites.find(o=>o.id===id)||sites[0]}
function within(x,z,pad=0){return abs(x)<=400-pad&&abs(z)<=350-pad}
function region(x,z,list=sites){
 let best=Infinity,r;
 for(let o of list){let d=(o.x-x)**2+(o.z-z)**2;if(d<best){best=d;r=o}}
 return r
}
function assign(c){
 if(c.basin)return;
 let pick=starts.length-1-floor(Land.seedRandom(c.seed)()*starts.length);
 // Shared seeds stay reproducible across all competitors.
 if(!c.live)try{
  if(starts[pick].id===localStorage.getItem('frost-winter-last-shore'))pick=(pick+1)%starts.length;
  localStorage.setItem('frost-winter-last-shore',starts[pick].id)
 }catch{}
 c.basin=starts[pick].id
}
const clamp=x=>min(1,max(0,x)),fade=t=>(t=clamp(t),t*t*(3-2*t));
function height(x,z){
 const center=x*x+z*z;
 if(center<33*33)return Land.height(x,z);
 const ledge=max(0,1-((x+193)/77)**2),east=fade((x-210)/85);
 const south=17*sin(.017*x)+11*sin(.041*x)+4*sin(.089*x)+2*sin(.234*x)-68*ledge*ledge+ledge*(4*sin(.28*x)+1.5*sin(.49*x));
 const north=-215+18*sin(.031*x)+8*cos(.058*x)+3*sin(.13*x);
 let shore=max(z-south,north-z,abs(x+3)-340+.0023*(z+100)**2+7*sin(z*.081)+3*sin(z*.236));
 if(z<-178)shore=min(shore,abs(x-110-11*sin(z*.062)-4*cos(z*.12))-4.5-max(0,(z+239)*.36));
 if(x>227&&z>-125)shore=min(shore,abs(z-15-18*sin(x*.076))-7+7*cos(x*.11)+max(0,x-364));
 const pine=1-((x+91)/49)**2-((z+130)/34)**2;
 shore=max(shore,pine*15+2.7*sin(x*.28+z*.19)+2*cos(z*.36),12-hypot(x+30,(z+45)*1.33));
 const rough=sin(x*.12+z*.104)+.69*cos(z*.18-x*.065)+.37*sin(.28*x+.47*z)+.24*cos(.38*x-.22*z);
 const ridge=max(0,1-((x-53)/157)**2-((z-221)/69)**2);
 const vale=fade((hypot((x+233)*.82,z-167)-40)/84);
 const marsh=east*fade((140-abs(z))/80);
 let h=min(32,max(0,shore)*.137)*(1-.91*marsh)*(.39+.61*vale)
  +max(-11,min(0,shore)*(.24+.18*ledge-.125*marsh))
  +.085*sin(.81*x+.4*z)+.09*sin(z*.72-x*.44)
  +fade(shore/13)*((1.38-marsh)*rough+ledge*(5+sin(z*.6)))
  +fade(shore/67)*((5.2*sin(.024*x+.037*z)+3.2*cos(.065*x-.049*z))*vale*(1-marsh)+36*ridge*ridge);
 // Small, dependable shoreline landings. Keep the original cove and tutorial bench intact.
 if(center<63*63)h+=(Land.height(x,z)-h)*fade((63-Math.sqrt(center))/30);
 for(let i=1;i<6;i++){
  const o=sites[i],dx=x-o.x,dz=z-o.z;if(abs(dx)>40||abs(dz)>40)continue;
  const d=hypot(dx,dz);
  let bank=4+(o.a?-dz:dz)+.055*dx+.35*sin(.53*dx);
  h+=(bank*(bank<0?.24:.145)+.045*sin(x+z)-h)*fade((37-d)/26)
 }
 return h
}
const beds=sites.slice(0,6).map(o=>({x:o.x,z:o.z+(o.a?10:-10)}));
const stock=[9,13,14,8,11,7];
for(let [x,z] of [[-285,-110],[-284,-181],[-192,-174],[-72,-192],[15,-146],[70,-65],[222,-148],[300,-105],[248,-47],[-120,-61],[56,-165],[186,-51]]){
 if(height(x,z)<-1){stock.push(7);beds.push({x,z})}
}
const shelves=beds.map(({x,z})=>({x:x+3,z}));
const sector=(x,z)=>beds.indexOf(region(x,z,beds));
const neighbor=beds.map(o=>beds.indexOf(region(o.x,o.z,beds.filter(q=>q!==o))));
function populate(c){
 const rand=Land.seedRandom(73882),r=Land.seedRandom(c.seed);
 const landing=(x,z,d)=>starts.some(o=>abs(x-o.x)<d&&abs(z-o.z)<d);
 const tree=(x,z,h,birch)=>{
  const serial=c.grove.length,t={x,z,h,birch,serial,y:height(x,z),terrain:height};
  c.grove.push(t);if(!c.felled.has(serial))c.trees.push(t)
 };
 // Fixed forest IDs are independent of the rolls for loose resources.
 for(let i=0;i<37200;i++){
  let x=864*rand()-432,z=762*rand()-381,y=height(x,z);
  if(y<.5||landing(x,z,4.4)||sites.slice(5).some(o=>(x-o.x)**2+(z-o.z)**2<16))continue;
  const id=region(x,z).id;
  if(rand()>(id==='bog'?.23:id==='ledge'?.35:id==='vale'?.52:id==='ridge'?.98:.76)*(y<1.7?.59:1))continue;
  tree(x,z,(id==='ridge'?10:6)+rand()*10,rand()<(id==='birch'?.84:id==='ridge'?.04:.21))
 }
 for(let o of starts){
  const k=o.a?-1:1;
  for(let [x,z] of [[-5.4,0],[-6.1,1],[5.1,2],[7,3]])tree(o.x+x,o.z+z*k,10+rand()*5,o.id==='birch'||x===7)
 }
 // The capes share a lakeshore but read differently from the landing itself.
 for(const [x,z,h,b] of [[171,.3,15,1],[170,.5,12,1],[172.9,-.3,13,1],[178.25,.1,17,1],[180,1.3,13,1],[137,-213.9,14,0],[126,-213.3,16,0],[297,1,10,0]]){
  if(height(x,z)>.03)tree(x,z,h,!!b)
 }
 const stone=Land.seedRandom(7821);
 for(const [x,z,size] of [[-197,-72,1.88],[-188,-73,2.6],[-186,-76,1.85],[-183,-78,2.43],[-201,-77,1.13],[-178,-69,2.29],[130,-211,1.18],[141,-212,1.55]]){
  for(let j=0;j<19;j++){
   const X=x+(stone()-.5)*4,Z=z+(stone()-.5)*4;
   c.rocks.push({x:X,y:height(X,Z),z:Z,scale:j?size*(.11+.6*stone()**2):size,tint:.87+stone()*.26})
  }
 }
 for(let i=0;i<22200;i++){
  let x=r()*820-410,z=r()*720-360,y=height(x,z);
  if(y<-.6||landing(x,z,3.5))continue;
  const id=region(x,z).id,scale=(.11+r()**4*.93)*(id==='ledge'?1.76:y<1.8?1.22:1);
  c.rocks.push({x,z,y,scale,tint:(id==='ledge'?.67:.42)+r()*.35})
 }
 const node=(x,z,id)=>c.nodes.push({x,z,id,a:r()*2*PI,y:height(x,z),index:c.nodes.length});
 for(let i=0;i<13200;i++){
  const x=r()*796-398,z=r()*696-348,y=height(x,z);
  if(y<.31||landing(x,z,4))continue;
  const id=region(x,z).id;
  if(y>2&&r()>.66||id==='pine'&&r()<.67)continue;
  const b=r(),berry=id==='birch'?.61:id==='ridge'?.08:.24;
  node(x,z,b<berry?'berry':b<berry+(1-berry)*(id==='ridge'?.25:.54)?'twig':'wood')
 }
 for(let o of starts)for(let [id,x,z] of [['wood',-1.7,-1],['wood',-3,0],['twig',1,-1.2],['twig',2.4,.7],['berry',-2.9,.7],['wood',1.7,2.7],['twig',-1.1,2.3],['berry',3.6,2.3]]){
  node(o.x+x,o.z+z*(o.a?-1:1),id)
 }
 // Only the rings around the current observer need dense foliage and collision queries.
 c.coverTiles=new Map();c.reeds=[];
 const root=Land.seedRandom(1795);
 for(let [x,z,count] of [[296,-1,147],[305,-3,158],[288,-2,100],[312,-1,112],[129,-213,59],[138,-211,90],[171,-1,27]])for(let i=0;i<count;i++){
  const X=x+5*(root()-.5),Z=z+3.6*(root()-.5),y=height(X,Z);
  if(y<-.46||y>.27||abs(X-301)<1.95||abs(X-133)<2.2)continue;
  c.reeds.push({x:X,z:Z,y,s:.83+root()*.86,a:root()*PI*2,reed:true})
 }
}
function cover(c,cx,cz){
 const tiles=new Map();c.understory=[];
 for(let a=floor((cx-52)/16);a<=floor((cx+52)/16);a++)
 for(let b=floor((cz-52)/16);b<=floor((cz+52)/16);b++){
  const key=a+b*128;
  let tile=c.coverTiles.get(key);
  if(!tile){
   const r=Land.seedRandom(c.seed+key*15731),zone=region(a*16+8,b*16+8).id;
   tile=[];
   const n=zone==='ledge'?96:zone==='bog'?407:267;
   for(let i=0;i<n;i++){
    const x=16*(a+r()),z=16*(b+r()),y=height(x,z);
    if(y<.08||starts.some(o=>(o.x-x)**2+(o.z-z)**2<3))continue;
    tile.push({x,y,z,terrain:height,s:(zone==='bog'?.32:.18)+.49*r()**2,brightness:(zone==='birch'?.6:.48)+.32*r(),a:r()*2*PI})
   }
  }
  tiles.set(key,tile);c.understory.push(...tile)
 }
 c.coverTiles=tiles;c.understory.push(...c.reeds.filter(o=>(o.x-cx)**2+(o.z-cz)**2<54**2))
}
// A cached hypsometric relief plate. Position, cuts, structures and discoveries
// are inked separately so opening the chart never reveals unseen salvage.
let relief;
function drawRelief(){
 const m=document.createElement('canvas');m.width=800;m.height=700;
 const g=m.getContext('2d'),img=g.createImageData(800,700),a=img.data,prev=new Float32Array(800);
 for(let z=-350,i=0;z<350;z++){
  let left=height(-401,z);
  for(let x=-400;x<400;x++,i+=4){
   const y=height(x,z),up=prev[x+400],grain=sin((x*x*9.89+z*z*4.03+x*z*.18))*3;
   const light=grain+max(-23,min(21,(y-left+y-up)*(y<0?3:12)));
   const terr=y<0?max(0,18+y*6):min(1,y/49);
   const iso=y>1&&floor(y/5)!==floor(left/5)?-.22:0;
   const k=light+iso*100;
   let r,b,c;
   if(y<0){r=22+terr;c=54+1.7*terr;b=65+1.45*terr}
   else if(y<.43){r=197;c=177;b=127}
   else{r=75+84*terr;c=101+48*terr;b=80+36*terr}
   a[i]=r+k;a[i+1]=c+k;a[i+2]=b+k;a[i+3]=255;
   prev[x+400]=left=y
  }
 }
 g.putImageData(img,0,0);return m
}
function chart(game,canvas){
 const g=canvas.getContext('2d'),p=game.p;
 g.drawImage(relief??=drawRelief(),0,0,1600,1400);
 g.scale(2,2);g.translate(400,350);
 g.beginPath();for(let x=-400;x<=400;x+=100){g.moveTo(x,-350);g.lineTo(x,350)}
 for(let z=-300;z<=300;z+=100){g.moveTo(-400,z);g.lineTo(400,z)}
 g.lineWidth=1;g.strokeStyle='#f2e4ba36';g.stroke();
 g.textAlign='center';g.lineJoin='round';g.lineWidth=5;g.strokeStyle='#152a2ae6';
 const label=(t,x,z,c='#f5eccd')=>{g.fillStyle=c;g.strokeText(t,x,z);g.fillText(t,x,z)};
 g.font='600 24px "Microsoft YaHei",sans-serif';
 for(let o of sites)label(o.name,o.x,o.z-29);
 g.font='600 19px "Microsoft YaHei",sans-serif';
 label('北 ↑',350,-306);label('100 m',-326,308);
 g.fillStyle='#ebd59d';g.fillRect(-376,319,100,3);
 for(let o of game.relics?.list||[])if(o.seen&&(!o.taken||o.kind==='cabin'))label(o.kind==='cabin'?'⌂ 木屋':'◆',o.x,o.z+11,'#ffd989');
 for(let o of game.structures){
  g.beginPath();g.arc(o.x,o.z,5,0,2*PI);g.stroke();g.fillStyle='#fff8da';g.fill()
 }
 g.translate(p.x,p.z);g.rotate(p.a);g.strokeStyle='#fff8db';g.lineWidth=2;g.fillStyle='#ff7631';
 g.beginPath();g.moveTo(0,-17);g.lineTo(-11,11);g.lineTo(0,6);g.lineTo(11,11);g.closePath();g.stroke();g.fill()
}
window.Basin={chart,height,within,site,sites,starts,region,assign,populate,cover,sector,stock,neighbor,beds,shelves};
})();



;// 固定湖岸线、种子控制的林下资源。地表、接触判断和水面共用同一高度场。
(()=>{
'use strict';
const {sin,cos,floor,min,max,PI,abs,hypot,sqrt}=Math,T=PI*2;
function seedRandom(seed){return ()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
const clamp=(x,a=0,b=1)=>max(a,min(b,x)), d=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const timber=[.76,.57,.36];
function shore(x){return 3*sin(.17*x)+6*sin(.075*x)-.007*x*x+1.1*sin(.57*x)}
function height(x,z){
 let s=z-shore(x),r=clamp(s*.1),b=clamp((s-10)*.038);
 const island=4.4-hypot((x+30)*.25,(z+45)*.4);
 const far= (hypot(.74*x,(z+27)*.6)-84)*.4+2.7*sin(x*.11+z*.084);
 const natural=max(island,far,-7,s*(s>0?.135:.22)+.095*sin(.81*x+.4*z)+.11*sin(z*.72-x*.44)
    +r*(.66*sin(x*.31+z*.14)+.51*cos(z*.45-x*.12)+.16*sin(.66*x+z*.92))
    +b*(3.5+3*sin(x*.14+z*.053)+2*sin(x*.09+z*.22)+2.7*sin(z*.09-x*.055)));
 // Slightly raised glacial bench inland of the landing. Shore remains untouched.
 const bench=clamp((4.85-hypot(x*.82,z-7.86))/2.75)*clamp((z-4)*.55);
 return natural*(1-bench)+(.817+.018*z-.023*x+.023*sin(x+z))*bench;
}

// Indexed static meshes. Reuse staging arrays for terrain edits and local LOD changes.
const tone=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
class Pack{
 constructor(n){
  this.v=new Float32Array(n*12);this.i=new Uint32Array(n*3);this.reset()
 }
 reset(){this.n=this.count=this.band=0;this.anchor=null;return this}
 data(){return {v:this.v.subarray(0,this.n*12),idx:this.i.subarray(0,this.count)}}
 // Compact surviving spans in place. Traversal order guarantees that
 // destinations never overwrite a later, unread span.
 retain(span){
  const delta=this.n-span.start;
  if(delta)this.v.copyWithin(this.n*12,span.start*12,(span.start+span.size)*12);
  if(delta||span.index!==this.count){
   for(let i=0;i<span.length;i++)this.i[this.count+i]=this.i[span.index+i]+delta;
  }
  span.start=this.n;span.index=this.count;
  this.n+=span.size;this.count+=span.length
 }
 mark(){return {start:this.n,index:this.count}}
 end(span){span.size=this.n-span.start;span.length=this.count-span.index}
 append(part){
  const count=part.v.length/12;
  if(this.v.length<(this.n+count)*12){
   const v=new Float32Array((this.n+count)*24);v.set(this.v);this.v=v
  }
  this.v.set(part.v,this.n*12);
  if(this.i.length<this.count+part.idx.length){
   const i=new Uint32Array((this.count+part.idx.length)*2);i.set(this.i);this.i=i
  }
  for(const i of part.idx)this.i[this.count++]=i+this.n;
  this.n+=count
 }
 pt(x,y,z,c,nx=0,ny=1,nz=0,k=0,u=0,v=0){
  let a=this.v,j=this.n*12;
  if(j===a.length){this.v=new Float32Array(j*2);this.v.set(a);a=this.v}
  a[j]=x;a[j+1]=y;a[j+2]=z;a[j+3]=nx;a[j+4]=ny;a[j+5]=nz;
  // Foliage cards have no lighting normal. Its XZ stores the tree root, so
  // every needle and both distant planes share one continuous transition.
  if(this.anchor){a[j+3]=this.anchor.x;a[j+4]=0;a[j+5]=this.anchor.z}
  a[j+6]=c[0];a[j+7]=c[1];a[j+8]=c[2];a[j+9]=u;a[j+10]=v;a[j+11]=k+this.band*32;
  return this.n++
 }
 tri(a,b,c){
  let i=this.i,j=this.count;
  if(j>=i.length){this.i=new Uint32Array(j*2);this.i.set(i);i=this.i}
  i[j]=a;i[j+1]=b;i[j+2]=c;this.count+=3
 }
 quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
 strip(n,sides){for(let i=n;i<n+sides;i++)this.quad(i,i+1,i+sides+2,i+sides+1)}
 // Widening branch or root. Caps are only needed on an exposed broken end.
 stem(x,y,z,X,H,Z,R,s,c,sides=4,k=0,cap=false){
  const dx=X-x,dy=H-y,dz=Z-z,l=hypot(dx,dy,dz)||.001,d=hypot(dx,dz);
  const ax=d?dz/d:1,az=d?-dx/d:0,bx=az*dy/l,by=d/l,bz=-ax*dy/l;
  const n=this.n;
  for(let i=0;i<=sides;i++){
   const p=cos(T*i/sides),q=sin(T*i/sides),a=ax*p+bx*q,b=by*q,g=az*p+bz*q;
   this.pt(x+R*a,y+R*b,z+R*g,c,a,b,g,k,i/sides,0);
   this.pt(X+s*a,H+s*b,Z+s*g,c,a,b,g,k,i/sides,l*.78);
   if(i){const j=n+(i-1)*2;this.quad(j,j+1,j+3,j+2)}
  }
  if(cap){
   const p=this.pt(X,H,Z,[.61,.46,.25],dx/l,dy/l,dz/l);
   for(let i=0;i<sides;i++)this.tri(p,n+i*2+1,n+i*2+3)
  }
 }
 // Slot 2 contains one needled fan. Mips do not cross cell borders.
 fan(x,y,z,X,H,Z,u,v,w,slot,c){
  let l=slot%2*.5+.009,b=slot>=2?.991:.491,r=l+.482,t=b-.482,n=this.n;
  const root=tone(c,slot>=2?.55:.86);
  this.pt(x-u*.74,y-v*.74,z-w*.74,root,0,1,0,4,l,b);
  this.pt(x+u*.74,y+v*.74,z+w*.74,root,0,1,0,4,r,b);
  this.pt(X+u,H+v,Z+w,c,0,1,0,4,r,t);
  this.pt(X-u,H-v,Z-w,c,0,1,0,4,l,t);
  this.quad(n,n+1,n+2,n+3)
 }
 sphere(x,y,z,rx,ry,rz,c,s,rows,k){
  let n=this.n;
  for(let j=0;j<=rows;j++){
   let v=PI*(j/rows-.5),cv=cos(v),b=sin(v);
   for(let i=0;i<s;i++){
    const a=cos(i*T/s)*cv,g=sin(i*T/s)*cv;
    const q=k===3?.91+.16*sin(a*27+g*6+x)*cos(b*5+z):1;
    this.pt(x+a*rx*q,y+b*ry*q,z+g*rz*q,c,a,b*rx/ry,g*rx/rz,k);
    if(j){
     const next=n+(j-1)*s+(i+1)%s,p=n+(j-1)*s+i;
     if(j>1)this.tri(p,p+s,next);
     if(j<rows)this.tri(next,p+s,next+s)
    }
   }
  }
 }
}
// One record per resident tree, grass clump or resource. Only the strips
// entering / leaving a detail band require procedural regeneration.
function refresh(parts,items,m,L,level,generate){
 m.reset();L?.reset();
 for(const [item,p] of parts){
  if(level(item)!==p.level){parts.delete(item);continue}
  m.retain(p.solid);if(L)L.retain(p.cards)
 }
 for(const item of items){
  if(parts.has(item))continue;
  const detail=level(item);if(!detail)continue;
  const solid=m.mark(),cards=L?.mark();
  generate(item,detail);
  m.end(solid);if(L)L.end(cards);
  parts.set(item,{level:detail,solid,cards})
 }
}
const seedAt=(x,z)=>floor((x+121)*187593+z*81);
function distantTree(m,t,r){
 const {x,y,z,h,birch}=t;
 const angle=r()*PI,scale=h*(birch?.345:.392)*(.87+.32*r());
 const c=birch?tone([1.03,.83,.62],.84+.31*r()):tone([.72,.87,.81],.77+.35*r());
 for(let i=0;i<2;i++){
  const a=angle+i*PI*.5;
  m.fan(x,y-.39,z,x+.18,h+y,z-.13,cos(a)*scale,0,sin(a)*scale,+birch,c);
 }
}
// The saw, end grain and falling trunk all use the same cross-section.
const cutHeight=.62;
function crossSection(t){
 const r=seedRandom(seedAt(t.x,t.z)),k=cutHeight/t.h;
 const radius=t.h*(t.birch?.011:.015)*(.85+.32*r());
 return {x:t.x+cutHeight*(r()-.5)*.08+sin(7*k)*radius*.41,
  y:t.y+cutHeight,z:t.z+sin(5*k)*radius*.77,r:radius*(1.04-k*.975)*1.09}
}
function endGrain(m,t,start,sides,top){
 const cut=crossSection(t),n=top?1:-1,wood=t.birch?[.96,.81,.59]:[.85,.63,.38];
 const rings=top?[.17,.2,.37,.39,.58,.61,.76,.79,.91,.96,1]:[.92,1];
 let row=[m.pt(cut.x,cut.y,cut.z,tone(wood,.72),0,n)];
 for(let j=0;j<rings.length;j++){
  const s=rings[j],next=[],c=tone(wood,s===1?.51:j%2?.89:1.05);
  for(let i=0;i<=sides;i++){
   const k=(start+i)*12,x=m.v[k]-cut.x,z=m.v[k+2]-cut.z;
   const f=s+.021*(1-s)*sin(i*4*PI/sides+s*18);
   next.push(m.pt(cut.x+x*f,cut.y,cut.z+z*f,c,0,n));
   if(i){
    if(j)m.quad(row[i-1],row[i],next[i],next[i-1]);
    else m.tri(row[0],next[i],next[i-1])
   }
  }
  row=next
 }
}
function plants(m,L,t,level,soft,part='tree'){
 const height=t.terrain||Land.height;
 const {x,y,z,h,birch}=t,key=seedAt(x,z),r=seedRandom(key);
 const stump=part==='stump',crown=part==='crown';
 // Each stage is a strict subset of the previous one. Mesh generation
 // includes a margin beyond the shader's last visible metre.
 const outer=soft?24:28,near=level>=4,mid=level>=3;
 L.anchor=t;
 if(!stump&&level<5){
  L.band=128+outer;
  distantTree(L,t,seedRandom(key))
 }
 if(level===1)return;
 m.band=outer;
 const radius=h*(birch?.011:.015)*(.85+.32*r()),kind=birch?9:2;
 const stem=birch?[.98,.95,.91]:[.79,.71,.64],lean=(r()-.5)*.08*h;
 const sides=10;
 const px=k=>x+k*lean+sin(7*k)*radius*.41,pz=k=>z+sin(5*k)*radius*.77;
 let prev,cutRing;
 for(let u of [-.5,.08,cutHeight,h*.22,h*.55,h*.81,h]){
  if(crown&&u<cutHeight)continue;
  const k=max(u/h,0),rad=radius*(1.04-k*.975)*(u<.1?1.39:u<.7?1.09:1);
  const n=m.n;
  for(let j=0;j<=sides;j++){
   const a=T*j/sides,q=.982+.08*sin(a*5+k*2)+.046*cos(3*a+k),dx=cos(a),dz=sin(a);
   m.pt(px(k)+dx*rad*q,y+u,pz(k)+dz*rad*q,tone(stem,(u<.12?.67:1)*q),dx,.02,dz,kind,j/sides,u*.77)
  }
  if(prev!=null)m.strip(prev,sides);prev=n;
  if(u===cutHeight&&stump){
   endGrain(m,t,n,sides,true);break
  }
  if(u===cutHeight)cutRing=n
 }
 if(crown)endGrain(m,t,cutRing,sides,false);
 if(near){
  m.band=8;
  for(let i=0;i<6;i++){
   const a=i*1.046+r()*.38,span=radius*(2.8+r()*2.35),D=cos(a),S=sin(a);
   const u=x+D*span,v=z+S*span,fx=x+span*.51*D,fz=z+span*.51*S;
   const base=height(fx,fz)-.019;
   const rootY=y+.028+r()*.096;
   if(crown)continue;
   m.stem(x,rootY,z,fx,base,fz,radius*.86,radius*.46,[.43,.39,.33],6,2);
   m.stem(fx,base,fz,u,height(u,v)-.076,v,radius*.46,radius*.14,[.41,.38,.31],5,2)
  }
  if(stump)return;
  for(let i=0;i<(birch?2:6);i++){
   const a=i*2.38+r(),v=.58+i*.241+r()*.3,k=v/h,dx=cos(a),dz=sin(a);
   const X=px(k),Z=pz(k),len=radius+.04+r()**2*.21;
   const u=X+dx*len,w=Z+dz*len,q=y+v+.14*r()-.096;
   m.stem(X,y+v,Z,u,q,w,.053,.02,[.71,.63,.56],5,kind,true);
   if(i%2)m.stem(u,q,w,u+dx*.148,q+.17*r()-.129,w+dz*.117,.016,.004,[.45,.36,.27],4);
  }
 }
 if(birch){
  const branch=24;
  // Cream-coloured forks and separate sprays, with warm outer leaf whorls.
  for(let j=0;j<branch;j++){
   const edge=j%4===3?8:j%4===1?15:outer;
   if(edge===8&&!near||edge===15&&!mid)continue;
   m.band=edge===outer?edge:edge-2;
   const r=seedRandom(key+1031*j+8401);
   const k=.18+.74*(j+r()*.74)/branch,a=j*2.4+r()*.45;
   const width=h*(.106+.104*r())*sin((k+.035)*PI),dx=cos(a),dz=sin(a);
   const H=y+h*min(1,k+.14+.14*r()),X=px(k)+width*dx,Z=pz(k)+width*dz;
   const u=(X+px(k))*.5,v=(H+y+h*k)*.5-.15,w=(Z+pz(k))*.5;
   m.stem(px(k),y+k*h,pz(k),u,v,w,radius*.48,.029,[.78,.75,.68],4,9);
   m.stem(u,v,w,X,H,Z,.031,.006,[.36,.31,.23],3);
   const groups=near?5:mid?4:3;
   m.band=5;
   for(let f=0;f<groups;f++){
    const r=seedRandom(key+1031*j+f*719+563);
    const b=a+f*2.4,span=(.027+.054*r())*h,xx=X+cos(b)*span,zz=Z+sin(b)*span,yy=H+(r()-.56)*span;
    if(near)m.stem(X,H,Z,xx,yy,zz,.012,.004,[.38,.31,.23],3);
    const tint=tone([.94,.86+.19*r(),.62],.71+r()*.55),d=.44;
    for(let i=0;i<(near?8:mid?5:4);i++){
     L.band=min(edge,f===4||i>=5?8:f===3||i===4?15:outer);
     const a=i*2.41+f,cx=xx+r()*.53-.26,cz=zz+r()*.53-.26,cy=yy+r()*.46-.23,dx=cos(a)*d*r(),dz=sin(a)*d*r(),e=d*.19,n=L.n;
     // A clipped portion of the birch crown gives each spray its own serrated edge.
     const l=.65+.095*sin(a),b=.23+.087*cos(a);
     L.pt(cx-e,cy,cz,tint,0,1,0,4,l,b);L.pt(cx+e,cy,cz+.09,tint,0,1,0,4,l+.126,b);
     L.pt(cx+dx+e,cy+.21,cz+dz,tint,0,1,0,4,l+.126,b-.122);
     L.pt(cx+dx-e,cy+.21,cz+dz-.09,tint,0,1,0,4,l,b-.122);
     L.quad(n,n+1,n+2,n+3)
    }
   }
  }
  return
 }
 // Whorls follow a phyllotactic spiral. Inner limbs droop, tips grow upward.
 const leader=seedRandom(key+531),n=70,low=.105+.084*leader(),sway=leader()*.49;
 const fresh=.92+leader()*.16;
 for(let i=0;i<n;i++){
  const edge=i%4===3?8:i%4===1?15:outer;
  if(edge===8&&!near||edge===15&&!mid)continue;
  const r=seedRandom(key+919*i);
  const k=low+(1-low)*(i+r()*.68)/n,a=i*2.39996+r()*.5;
  let span=(.086+.075*r())*h*(1.15-k*.958),dx=cos(a),dz=sin(a);
  const ox=px(k),oy=y+k*h,oz=pz(k);
  const drop=(.08+.35*r()+sway*.3-.48*k*k)*span;
  const X=ox+span*dx,H=oy-drop,Z=oz+span*dz;
  const u=ox+span*.56*dx,w=oz+span*.56*dz,v=oy-drop*.64-span*.073;
  const c=tone([.86,1,.92],fresh*(.63+.18*k+r()*.42));
  if(near||mid&&i%2===0){
   m.band=i%2===0?15:7;
   m.stem(ox,oy,oz,u,v,w,.028*(1.3-k),.011,[.36,.29,.23],3);
   m.band=6;
   if(near)m.stem(u,v,w,X,H,Z,.011,.003,[.29,.25,.19],3);
  }
  const width=span*.55;
  L.band=edge;
  L.fan(ox,oy,oz,X,H,Z,dz*width,(r()-.5)*width,-dx*width,2,c);
  L.band=min(edge,i%4===0?outer:15);
  if(mid||i%4===0)L.fan(ox,oy,oz,X,H,Z,dz*width*.21,width*.68,-dx*width*.21,2,c);
  if(near){
   L.band=8;
   for(let side of [-1,1]){
    const ex=u+dx*span*.13+side*dz*width*.95,ez=w+dz*span*.13-side*dx*width*.95;
    const ey=v-span*(.055+r()*.28);
    L.fan(ox*.41+u*.59,oy*.41+v*.59,oz*.41+w*.59,ex,ey,ez,width*.59*dx,width*.37,width*.59*dz,2,tone(c,.91));
    if(!soft||i%2===1)L.fan(u,v,w,ex,ey-.12,ez,dx*width*.41,-width*.25,dz*width*.41,2,c);
   }
  }
 }
}

function log(m,n,id,e,rich){
 const {x,z,a,y}=n,r=seedRandom(id*131+598),dx=cos(a),dz=sin(a);
 const R=.087+.049*r(),sides=12,sections=8;
 m.band=26;
 const bend=(r()-.5)*.37,drift=r()*.13;
 const point=s=>{
  const b=bend*(1-s*s)+drift*.15*sin(6*s);
  const xx=x+s*dx-b*dz,zz=z+s*dz+b*dx;
  const yy=e.height(xx,zz)+R*(.57-.16*s)+.017*sin(5*s);
  return [xx,yy,zz]
 };
 const bark=tone([.73,.66,.59],.78+r()*.42),heart=[.72,.49,.28];
 const phase=r()*T;
 let last;
 for(let i=0;i<=sections;i++){
  const s=i*2/sections-1,sign=i===0?-1:i===sections?1:0,[xx,yy,zz]=point(s);
  const f=R*(1-.26*s+.073*sin(7.43*s+phase)),base=m.n,ring=[];
  let first;
  for(let j=0;j<=sides;j++){
   const q=T*j/sides+phase+.095*sin(6*s),c=cos(q),h=sin(q);
   const profile=1+.052*sin(q*4+s)+.059*cos(9*q)+.05*sin(q*5+3*s);
   const cut=sign*(j===sides?first:.092*r()**3);if(!j)first=cut*sign;
   const u=xx-dz*f*c*profile+cut*dx,v=yy+f*h*profile,w=zz+dx*f*c*profile+cut*dz;
   let shade=(.75+.32*h)*profile;
   const moss=h>.18&&sin(4*q+s*1.2)+cos(6*s+q)>.85;
   m.pt(u,v,w,tone(moss?[.52,.72,.36]:bark,shade*.9),-dz*c,h,dx*c,2,j/sides,1.34*s+drift);
   if(sign)ring.push([u,v,w])
  }
  if(i)m.strip(last,sides);
  last=base;
  if(!sign)continue;
  const center=m.pt(xx-.026*dx*sign,yy,zz-.026*dz*sign,tone(heart,.63),dx*sign,.07,dz*sign);
  const starts=[];
  for(const q of [.42,.49,.78,.87,1]){
   starts.push(m.n);
   for(const p of ring){
    const c=q===1?[.25,.17,.098]:q===.49?[.48,.31,.14]:tone(heart,.76+.39*r());
    m.pt(xx+(p[0]-xx)*q,yy+(p[1]-yy)*q,zz+(p[2]-zz)*q,c,dx*sign,.06,dz*sign)
   }
   for(let j=0;j<sides;j++){
    const b=starts.at(-1)+j;
    if(starts.length===1)m.tri(center,b,b+1);
    else{const p=starts.at(-2)+j;m.quad(p,p+1,b+1,b)}
   }
  }
 }
 for(let i=0;i<(rich?5:2);i++){
  const s=r()*1.68-.75,[xx,yy,zz]=point(s),q=PI*(r()*.94+.03),u=-dz*cos(q),v=sin(q),w=dx*cos(q);
  const l=R*(1.23+r()**2*1.75),d=l*(r()-.26),xx1=xx+u*l+dx*d,yy1=yy+v*l,zz1=zz+w*l+dz*d;
  m.band=i<2?26:6;
  m.stem(xx,yy,zz,xx1,yy1,zz1,.046,.017,bark,6,2,true);
  if(rich){
   m.band=6;
   m.stem(xx,yy,zz,xx+u*R*1.22+dx*d*.42,yy+v*R*1.22,zz+w*R*1.22+dz*d*.42,.09,.038,tone(bark,.88),7,2);
   m.stem(xx1,yy1,zz1,xx1+u*.022,yy1+.038,zz1+w*.033,.015,.001,heart,4)
  }
 }
}
function pile(m,n,i,e,near){
 const {x,z,a}=n,r=seedRandom(i*14179);
 for(let j=0;j<(near?8:5);j++){
  m.band=j<5?26:5;
  const q=a+r()*1.09-.45,dx=cos(q),dz=sin(q),h=.215+r()*.32,b=.28*(r()-.5),w=.34*(r()-.5);
  const wood=tone([.52,.41,.29],.57+.65*r()),R=.01+r()*.018;
  const point=(t,c)=>{const X=x+b+dx*t-dz*c,Z=z+w+dz*t+dx*c;return [X,e.height(X,Z)+.026+j*.008,Z]};
  const v=point(-h,0),p=point(0,.076*(r()-.5)),u=point(h,.11*(r()-.5));
  m.stem(...v,...p,R,R*.74,wood,4,0,true);m.stem(...p,...u,R*.74,.006,wood,4);
  const side=.29*(r()-.5);
  if(j%2)m.band=5;
  if(near||j%2===0)m.stem(...p,...point(h*.45,side),R*.54,.004,tone(wood,.76),3)
 }
}
function patch(m,n,i,near){
 const {x,z,y}=n,r=seedRandom(i*9749);
 for(let j=0;j<(near?5:3);j++){
  m.band=j<3?26:7;
  const b=j*2.4,u=x+.16*cos(b),v=z+.16*sin(b),H=y+.15+r()*.143;
  m.stem(u,y-.1,v,u,H,v,.01,.005,[.27,.37,.16],3);
  for(let k=0;k<6;k++){
   const a=k*T/6+j,dx=cos(a),dz=sin(a),h=.106+.089*r(),w=.028+.023*r();
   const c=tone(n.spent?[.355,.238,.116]:[.268,.343,.13],.77+r()*.59),tip=tone(c,1.47);
   let q=m.n;
   m.pt(u,H,v,tone(c,.54));m.pt(u+.62*h*dx-w*dz,H+.034,v+.62*h*dz+w*dx,c,.2,.95,0);
   m.pt(u+h*dx,H+.034+(r()-.5)*.11,v+h*dz,tip);
   m.pt(u+.62*h*dx+w*dz,H+.023,v+.62*h*dz-w*dx,c,-.23,.96,.1);
   m.quad(q,q+1,q+2,q+3)
  }
  for(let k=0;k<6;k++){
   if(n.spent)break;
   const h=H+.038+.025*r();
   if(k>=3){if(!near)continue;m.band=7}
   m.sphere(u+.023*cos(k*2.4),h,v+.023*sin(k*2.4),.019,.022,.019,[.93,.095,.032],5,3,0)
  }
 }
}
// Streamside narrow leaves bend under their own weight. Retain the seed
// heads above the leaves in the middle distance so the thickets read in silhouette.
function bulrush(m,o,level){
 const {x,z,y,s,a}=o,r=seedRandom(seedAt(x,z)),h=s+y,H=h*.96;
 const dx=.12*cos(a),dz=.12*sin(a),stem=[.37,.34,.13];
 m.band=24;
 if(r()<.52){
  m.stem(x,y-.06,z,x+dx,H,z+dz,.009,.005,stem,4);
  m.stem(x+dx,H,z+dz,x+dx*1.12,H+.165,z+dz*1.12,.02,.015,[.27,.13,.059],6,0,true)
 }
 for(let i=0;i<(level>1?5:2);i++){
  const u=a+i*2.4,b=cos(u),c=sin(u),k=.45+.49*r(),L=.24+.41*r(),w=.014+r()*.014;
  const color=tone(r()<.48?[.63,.47,.21]:[.39,.42,.19],.74+r()*.58);
  const n=m.n,steps=level>1?5:2;
  for(let j=0;j<=steps;j++){
   const t=j/steps,f=L*t*t,d=w*(1-t**4);
   for(let side of [-1,1])m.pt(x+b*f+side*c*d,y-.05+s*k*(1.32*t-.52*t**3),z+c*f-side*b*d,tone(color,.49+.62*t),-b,t,-c,0,0,t)
   if(j){const q=n+2*j;m.quad(q-2,q-1,q+1,q)}
  }
 }
 m.band=0
}
function meadow(m,L,o,level,soft){
 if(o.reed)return bulrush(m,o,level);
 const height=o.terrain||Land.height;
 const {x,y,z,s,a}=o,r=seedRandom(seedAt(x,z));
 const green=sin(.76*x+.36*z)+.8*cos(z*1.27-x*.54);
 const c=tone(green>.8?[.62,.77,.39]:green<-.7?[.91,.67,.41]:[.79,.79,.48],(.74+r()*.44)*(.76+o.brightness*.39));
 {
  const count=level<2?1:level<4?2:3;
  for(let j=0;j<count;j++){
   L.band=j===0?(soft?24:40):j===1?14:5;
   const d=a+j*1.862,size=s*(.86+r()*.26),w=size*(.72+r()*.24);
   const bx=x+s*.076*cos(d+.38),bz=z+s*.076*sin(d+.38);
   L.fan(bx,y-.066,bz,bx+.19*s*sin(d),y+size,bz-.25*s*cos(d),w*cos(d),0,w*sin(d),3,tone(c,.9+r()*.26))
  }
 }

 // Build shallow tussocks around isolated stems. Bleached leaves accumulate on sheltered ground.
 if(level>=3){
  L.band=soft?9:13;
  const g=seedRandom(seedAt(x,z)+1253),density=sin(.96*x+.28*z)+.72*sin(.84*z)+.48*sin(3.24*x-z);
  const count=density>.3?(soft?5:8):(soft?2:3);
  for(let i=0;i<count;i++){
   const a=g()*T,r=.18+g()*.55,bx=x+cos(a)*r,bz=z+sin(a)*r;
   const by=height(bx,bz)-.039;
   if(by<.019)continue;
   const u=.12+g()*.17+(density>.3?.068:0),d=g()*PI,w=u*(.79+g()*.46);
   L.fan(bx,by,bz,bx+.16*u,by+u,bz,w*cos(d),0,w*sin(d),3,tone(c,.59+g()*.56))
  }
  if(level>=5){
   m.band=4;
   for(let i=0;i<(density>.3?7:4);i++){
    const a=g()*T,r=.43+g()*.79,u=x+cos(a)*r,v=z+sin(a)*r;
    const p=floor(u),q=floor(v),s=u-p,t=v-q;
    const yy=(s>t?(1-s)*height(p,q)+(s-t)*height(p+1,q):(1-t)*height(p,q)+(t-s)*height(p,q+1))+min(s,t)*height(p+1,q+1)+.016;
    if(yy<.027)continue;
    const size=.014+g()*.039,dx=cos(a)*size,dz=sin(a)*size;
    const shade=tone(g()<.61?[.56,.31,.127]:[.75,.5,.115],.49+.59*g()),o=m.n;
    m.pt(u-dx,yy-.004,v-dz,tone(shade,.54));
    m.pt(u+dz*.61,yy+.007,v-dx*.61,shade);
    m.pt(u+dx,yy+.004,v+dz,shade);
    m.pt(u-dz*.51,yy-.004,v+dx*.51,tone(shade,.79));
    m.quad(o,o+1,o+2,o+3)
   }
  }
 }
 if(level<5)return
 // Curved, rooted blades with a dark base, bent midrib and fine luminous tip.
 const blades=level===5?(soft?2:4):soft?10:16;
 for(let j=0;j<blades;j++){
  m.band=j<(soft?2:4)?5:3;
  const d=a+j*2.4+r()*.61,dx=cos(d),dz=sin(d);
  const h=s*(.46+r()*.55),w=(.005+r()*.008)*min(1,.54+s);
  const reach=s*(.11+.62*r()),X=x+dx*reach*.24,Z=z+dz*reach*.24;
  const color=tone(c,.52+r()*.27),root=tone(color,.24),tip=tone(color,.95);
  const nx=sin(d),nz=-cos(d),n=m.n;
  const H=y-.046;
  for(let j=0;j<4;j++){
   const t=j*.25,k=w*(1.01-t*.92),u=reach*(.09*t+.91*t*t),v=H+h*t-reach*.48*t*t*t;
   const q=j?tone(color,.47+.53*t):root;
   m.pt(X+dx*u-nx*k,v,Z+dz*u-nz*k,q,dx,.12+t,dz);
   m.pt(X+dx*u+nx*k,v,Z+dz*u+nz*k,q,dx,.12+t,dz);
   if(j){const i=n+j*2;m.quad(i-2,i-1,i+1,i)}
  }
  m.pt(X+dx*reach,H+h-reach*.48,Z+dz*reach,tip,dx,1,dz);
  m.tri(n+6,n+7,n+8)
 }
 if(level>=6&&green<.66&&r()<.49){
  m.band=3;
  const dx=cos(a),dz=sin(a),u=x+s*.17*dx,v=z+s*.17*dz;
  m.stem(x,y-.025,z,u,y+s*.99,v,.004,.002,[.54,.47,.25],3);
  for(let j=0;j<7;j++){
   const k=j*.011,b=a+j*2.4;
   m.stem(u+dx*k*.44,y+s*.99+k,v+dz*k*.44,u+.02*cos(b)+dx*k*.44,y+s+ k+.024,v+.02*sin(b)+dz*k*.44,.006,.002,[.65,.51,.28],3)
  }
 }
}

// Axes share vertices between resolutions, even at the corners of the detailed square.
function grid(extent,c){
 const a=[];
 for(let v=-extent;v<=extent;v+=c==null||abs(v-c)<64||v===c-64?1:8)a.push(v);
 return a
}
function sampleTerrain(e,cx,cz){
 // Indexed grid, with untouched land suppressed from the water pass.
 const xs=grid(cx==null?110:448,cx),zs=grid(cz==null?110:400,cz),S=xs.length,N=S*zs.length,verts=new Float32Array(N*12),water=new Float32Array(N*12);
 const land=new Uint32Array((S-1)*(zs.length-1)*6),lake=new Uint32Array(land.length),wet=new Uint8Array(N);
 let l=0,f=0;
 let i=-1;for(let z of zs)for(let x of xs){
  i++;
  let h=e.height(x,z),a=e.water(x,z),isWet=a>h?1:0;
  wet[i]=isWet||e.depthAt(x,z)>0?1:0;
  let steepX=e.height(x-1,z)-e.height(x+1,z),steepZ=e.height(x,z-1)-e.height(x,z+1);
  let green=.98-.1*cos(x*.4+z*.24);
  verts.set([x,h,z,steepX,2,steepZ,green,green,.985,e.depthAt(x,z),0,1],i*12);
  water.set([x,isWet?a:h-.065,z,0,1,0,1,1,1,isWet?a-h:0,0,6],i*12);
  if(x===xs[0]||z===zs[0])continue;
  let j=i-S;
  land[l++]=j-1;land[l++]=i-1;land[l++]=i;land[l++]=j-1;land[l++]=i;land[l++]=j;
  if(wet[i]||wet[j]||wet[i-1]||wet[j-1]){
   lake[f++]=j-1;lake[f++]=i-1;lake[f++]=i;lake[f++]=j-1;lake[f++]=i;lake[f++]=j
  }
 }
 return [{v:verts,idx:land},{v:water,idx:lake.subarray(0,f)}]
}
function campPart(m,id,col,site){
 const r=seedRandom(721),wood=col||[.94,.84,.76];
 const pole=(a,b,s=.052)=>m.pole(a,b,s,s*.86,wood,7,col?10:2);
 if(id==='shelter'){
  if(site?.tier&&window.Lodge)Lodge.draw(m,site,col);
  else Shelter.draw(m,col)
 }else if(id==='wall'){
  for(let x of [-.99,.99])pole([x,-.43,0],[x,1.77,0],.085);
  for(let j=0;j<11;j++)pole([-1.15,j*.149+.059,.09],[1.15,j*.149+.059,.09],.088);
  pole([-.99,.18,.175],[.99,1.47,.175]);
 }else if(id==='fire'){
  for(let i=0;i<13;i++){let a=i*T/13;m.oval([cos(a)*.49,.066,sin(a)*.49],[.132,.091+r()*.08,.13],col||[.43,.37,.34],6,4,col?10:3)}
  for(let i=0;i<9;i++){let a=i*T/9;pole([.37*cos(a),.062,.37*sin(a)],[.1*cos(a+.6),.35+r()*.123,.1*sin(a+.6)],.063)}
 }else if(id==='bed'){
  for(let i=0;i<12;i++)m.oval([0,.135,.159*i-.89],[.397-i*.004,.109,.14],col||[.3,.386,.302],9,5,col?10:0);
  m.oval([0,.251,-.79],[.34,.106,.23],col||[.69,.61,.5],9,4,col?10:0)
 }else if(id==='store'){
  for(let x of [-.66,.66])for(let z of [-.25,.25])pole([x,-.27,z],[x,1.47,z]);
  for(let y of [.3,.8,1.29])for(let z=-.3;z<.34;z+=.099)pole([-.74,y,z],[.74,y,z],.053);
  pole([-.66,.15,-.28],[.66,1.32,-.28]);
 }else if(id==='brace'||id==='roof'){
  if(id==='brace'){for(let x of [-.54,.54])pole([x,-.11,0],[x,1.57,0],.088);pole([-.8,1.62,0],[.8,1.62,0],.073)}
  else for(let i=-5;i<=5;i++)pole([-.78,1.72,.143*i],[.78,1.72,.143*i],.086);
 }else if(id==='camera'){
  for(let a of [0,2,4])m.pole([cos(a)*.48,0,sin(a)*.48],[0,1.31,0],.022,.02,col||[.1,.13,.14]);
  m.oval([0,1.41,0],[.14,.109,.108],col||[.09,.09,.095],7,4);
  m.pole([0,1.41,0],[0,1.41,-.17],.08,.069,col||[.16,.18,.18])
 }
}
class Cove{
 constructor(r,config,save,player){
  this.wide=!!config.basin;
  this.seed=config.seed;this.e=this.wide?new LakeEarth(Basin.height,save?.earth):new Earth(height,save?.earth);
  this.structures=save?.structures||[];this.taken=new Set(save?.taken||[]);this.shed=new Set(save?.shed||[]);
  this.fish=save?.fish||(this.wide?Basin.stock.slice():[8,10,8,11,10,9,8,9,11]);this.trees=[];this.nodes=[];this.rocks=[];
  this.felled=new Set(save?.felled||[]);this.grove=[];
  this.woodland=new Pack(74000);this.leaves=new Pack(82000);this.sedges=new Pack(86000);this.debris=new Pack(63000);this.understory=[];
  this.blades=new Pack(76000);
  this.treeParts=new Map();this.grassParts=new Map();this.itemParts=new Map();
  this.world();window.Woodcraft?.populate(this);const home=player||(this.wide?Basin.site(config.basin):{x:0,z:5});this.restoreGraphics(r,home.x,home.z)
 }
 // A restored context has no buffers. Keep the terrain, resource identities,
 // structures and simulation intact, including any edits since the last save.
 restoreGraphics(r,x,z){
  this.r=r;r.contactOrigin=[0,0];r.contactKey=null;
  if(this.wide)this.focus(x,z);
  this.distant();
  r.buffer('stones',this.stoneMesh);
  this.ground();
  // The replacement device can use different detail ranges. Regenerate in
  // the existing staging arrays, finishing even the deferred layers now.
  this.treeParts.clear();this.grassParts.clear();this.itemParts.clear();
  this.vegetation(x,z,true);this.camps(true);
  r.occlusion([...this.coveShade,...(this.localNodes||this.nodes).filter(n=>!this.taken.has(n.index))])
 }
 save(){return {earth:this.e.save(),structures:this.structures,taken:[...this.taken],shed:[...this.shed],fish:this.fish,felled:[...this.felled]}}
 focus(x,z){
  const cx=this.gx=Math.round(x/32)*32,cz=this.gz=Math.round(z/32)*32;
  const near=o=>abs(o.x-cx)<100&&abs(o.z-cz)<100;
  this.r.contactKey=null;this.r.contactOrigin=[cx,cz];
  this.localRocks=this.rocks.filter(near);
  this.localTrees=this.trees.filter(near);
  this.localNodes=this.nodes.filter(near);
  this.localGrove=this.grove.filter(t=>(t.x-cx)**2+(t.z-cz)**2<198**2);
  const m=new Pack(76000);
  for(let o of this.localRocks){
   const {x,z,scale:s,tint:c}=o;o.y=this.e.height(x,z);o.first=m.n*12;
   m.sphere(x,o.y-.13*s,z,s,.47*s,.81*s,[c,c*.99,c*.94],s>.6?8:5,s>.6?5:3,3);
   o.last=m.n*12
  }
  this.stoneMesh=m.data();this.coveShade=this.contactPoints()
 }
 ground(){
  let [a,b]=sampleTerrain(this.e,this.gx,this.gz);this.r.buffer('ground',a);this.r.buffer('lake',b);this.waterGrid=b.v;this.revision=this.e.revision;
  if(this.wide){
   this.xIndex=new Map(grid(448,this.gx).map((x,i)=>[x,i]));
   this.zIndex=new Map(grid(400,this.gz).map((z,i)=>[z,i]))
  }
  // Move only stones on edited ground, preserving the original mesh and index ranges.
  const g=this.r.g,verts=this.stoneMesh.v;
  g.bindBuffer(g.ARRAY_BUFFER,this.r.buffers.stones.b);
  for(const o of this.localRocks||this.rocks){
   const y=this.e.height(o.x,o.z),dy=y-o.y;
   if(Math.abs(dy)<.001)continue;
   for(let i=o.first+1;i<o.last;i+=12)verts[i]+=dy;
   o.y=y;
   g.bufferSubData(g.ARRAY_BUFFER,4*o.first,verts,o.first,o.last-o.first)
  }
 }
 updateWater(){
  // Only a moving waterline changed. Preserve all terrain and shoreline indices.
  let buf=this.waterGrid,g=this.r.g;
  const rows=new Map();
  for(let c of this.e.cells.values()){
   const {x,z}=c;
   if(this.wide?(!this.xIndex.has(x)||!this.zIndex.has(z)):abs(x)>110||abs(z)>110)continue;
   let idx=(this.wide?this.zIndex.get(z)*this.xIndex.size+this.xIndex.get(x):(z+110)*221+x+110)*12;
   const level=this.e.water(x,z),h=this.e.height(x,z);
   let y=level>h?level:h-.065;if(Math.abs(y-buf[idx+1])<.0001)continue;
   buf[idx+1]=y;buf[idx+9]=Math.max(0,level-h);
   const old=rows.get(z)||[idx,idx+12];rows.set(z,[Math.min(old[0],idx),Math.max(old[1],idx+12)])
  }
  g.bindBuffer(g.ARRAY_BUFFER,this.r.buffers.lake.b);
  for(let [start,end] of rows.values())g.bufferSubData(g.ARRAY_BUFFER,start*4,buf,start,end-start);
  this.revision=this.e.revision;
 }
 distant(){
  const m=new Mesh(),r=seedRandom(73454);
  // Three rings of high relief behind the far shore, with layered conifer silhouettes.
  for(let j=0;j<4;j++){
   const R=this.wide?[556,614,703,775][j]:[109,150,221,306][j];
   function ridge(a){
    let h=([3,14,32,48][j]+[3,9,17,23][j]*cos(a*5+j*31)+sin(a*11+.2*j)*4+cos(a*18+j*7)*3+sin(41*a)*1.4+.9*cos(87*a));
    return [cos(a)*R,h,sin(a)*R]
   }
   let prev=ridge(0);
   for(let i=1;i<=798;i++){
    let a=T*i/798,p=ridge(a);
    m.pose().quad([prev[0],-18,prev[2]],prev,p,[p[0],-18,p[2]],[.15+.02*j,.22+.025*j,.22+.026*j]);
    if(j<2){
     let h=3+r()*8,tint=[.39,.54,.53],w=4.3;
     let tangent=[-sin(a)*w,cos(a)*w];
     for(let t=0;t<2;t++){
      let [x,y,z]=p,u=tangent[0],v=tangent[1];x+=t*u*.51;z+=t*v*.51;y-=r()*2.7;
      m.card([x-u,y-1,z-v],[x+u,y-1,z+v],[x+u,y+h,z+v],[x-u,y+h,z-v],0,tint);h*=.79
     }
    }
    prev=p
   }
  }
  this.r.buffer('distant',m)
 }
 world(){
  if(this.wide)return Basin.populate(this);
  let r=seedRandom(73882);
  const add=(x,z,h,birch)=>{
   const y=height(x,z),serial=this.grove.length,t={x,z,h,birch,y,serial};
   this.grove.push(t);
   if(!this.felled.has(serial))this.trees.push(t)
  };
  for(let i=0;i<2450;i++){
   let x=(r()-.5)*202,z=-92+r()*195,y=height(x,z);
   if(y<.52||hypot(x,z-5)<6.7||y<1.7&&r()<.55)continue;
   add(x,z,(y<1?5:7)+r()*10.5,r()<.21)
  }
  add(-5.4,4.9,13,false);add(-6.1,6.12,10,true);add(5.1,6.8,15,false);add(7.3,7.8,13,true);
  const m=new Pack(110000);r=seedRandom(this.seed);
  for(let i=0;i<3400;i++){
   let x=(r()-.5)*148,z=shore(x)+r()*74-5,y=height(x,z);
   if(y<-.53||hypot(x,z-5)<2.2)continue;
   let scale=(.11+r()**4*.96)*(y<1.8?1.13:1);if(hypot(x,z-4)<8)scale*=.44;
   let c=.43+r()*.42;
   const first=m.n*12;
   m.sphere(x,y-.13*scale,z,scale,.47*scale,.81*scale,[c,c*.99,c*.94],scale>.6?8:5,scale>.6?5:3,3);
   this.rocks.push({x,y,z,scale,first,last:m.n*12})
  }
  this.stoneMesh=m.data();this.coveShade=this.contactPoints();
  for(let i=0;i<7800;i++){
   let x=(r()-.5)*109,z=shore(x)+r()*58,y=height(x,z);
   if(y<.18||hypot(x,z-5)<2||r()<.17)continue;
   const s=.18+.46*r()**2,brightness=.46+.26*r();this.understory.push({x,y,z,s,brightness,a:r()*T})
  }
  for(let i=0;i<1650;i++){
   let x=r()*42-21,z=shore(x)+r()*27,y=height(x,z);
   if(y<.07||hypot(x,z-5)<1.7)continue;
   const brightness=.58+r()*.44;
   this.understory.push({x,y,z,brightness,s:(.18+.7*r())*(.83+.46*sin(x+z)),a:r()*T})
  }
  for(let i=0;i<460;i++){
   let x=(r()-.5)*104,z=shore(x)+r()*42,y=height(x,z);if(y<.34||hypot(x,z-4)<3)continue;
   this.nodes.push({x,z,y,id:['twig','berry','wood'][i%3],a:r()*T})
  }
  for(let [id,x,z] of [['wood',-1.7,2.1],['wood',-3,4.6],['twig',1,3.3],['twig',2.4,5.7],['berry',-2.9,5.7],['wood',1.7,7.7],['twig',-1.1,7.3],['berry',3.6,7.3]]){
   this.nodes.push({id,x,z,y:height(x,z),a:.46})
  }
 }
 contactPoints(){
  return [...(this.localGrove||this.grove).map(t=>this.felled.has(t.serial)?{x:t.x,z:t.z,halo:t.h*.045}:t),...(this.localRocks||this.rocks),...(this.relics?.shadows||[])]
 }
 fell(t){
  const index=this.trees.indexOf(t);
  if(index<0)return null;
  // Draw just this tree in motion. Keep the root in the static batch;
  // the serial is the only new world data needed in the save.
  const m=new Pack(2000),L=new Pack(4000);
  plants(m,L,t,5,this.r.soft,'crown');
  this.trees.splice(index,1);if(this.localTrees)this.localTrees=this.localTrees.filter(o=>o!==t);this.felled.add(t.serial);
  this.coveShade=this.contactPoints();this.r.contactKey=null;
  this.r.occlusion([...this.coveShade,...(this.localNodes||this.nodes).filter(n=>!this.taken.has(n.index))]);
  const parts=[m.data(),L.data()];
  // Keep one transient crown in the usual opaque and alpha-tested forest
  // passes. Only these two vertex ranges move while the tree falls.
  this.falling=parts.map(p=>({...p,original:p.v.slice()}));
  this.forest(this.vx,this.vz);this.r.dirty=true;
  return this.falling
 }
 moveCrown(){
  if(!this.falling)return;
  const gl=this.r.g;
  for(const [i,key] of ['forest','foliage'].entries()){
   const pack=i?this.leaves:this.woodland,v=this.falling[i].v;
   gl.bindBuffer(gl.ARRAY_BUFFER,this.r.buffers[key].b);
   gl.bufferSubData(gl.ARRAY_BUFFER,4*(pack.n*12-v.length),v)
  }
 }
 clearCrown(){
  if(!this.falling)return;
  this.falling=null;this.forest(this.vx,this.vz);this.r.dirty=true
 }
 vegetation(x,z,force=false){
  const center=this.r.lodCenter??=[0,0];
  center[0]=x;center[1]=z;
  if(this.wide&&(abs(x-this.gx)>27||abs(z-this.gz)>27)){
   this.focus(x,z);this.r.buffer('stones',this.stoneMesh);this.ground();force=true;
   this.r.occlusion([...this.coveShade,...this.localNodes.filter(n=>!this.taken.has(n.index))])
  }
  const moved=force?Infinity:hypot(x-this.vx,z-this.vz);
  if(moved<4.6){
   // Stagger local geometry uploads over three frames while walking.
   if(this.pendingCover){this.trimCover();this.r.dirty=true}
   else if(this.pendingDebris)this.items(false);
   return
  }
  this.vx=x;this.vz=z;
  if(this.wide)Basin.cover(this,x,z);
  this.forest(x,z);
  if(moved<9.5){
   this.pendingCover=this.pendingDebris=true
  }else{
   // Landing, teleport or restore needs every layer before rendering.
   this.r.dirty=true;this.trimCover();this.items(false)
  }
 }
 forest(x,z){
  const m=this.woodland,L=this.leaves,soft=this.r.soft,outer=soft?24:28;
  refresh(this.treeParts,this.localGrove||this.grove,m,L,t=>{
   if(this.wide&&(t.x-x)**2+(t.z-z)**2>163**2)return 0;
   const d=hypot(t.x-x,t.z-z);
   if(this.felled.has(t.serial))return d>outer+7?0:-1;
   return d>outer+7+.22*t.h?1:d>=23?2:d>=15?3:d>outer-15?4:5
  },(t,level)=>level<0?plants(m,L,t,5,soft,'stump'):plants(m,L,t,level,soft));
  if(this.falling){m.append(this.falling[0]);L.append(this.falling[1])}
  this.r.buffer('forest',m.data());this.r.buffer('foliage',L.data())
 }
 trimCover(){
  this.pendingCover=false;
  const cuts=[];
  for(const c of this.e.cells.values())if(this.e.depthAt(c.x,c.z)>.14)cuts.push(c);
  const buildings=this.structures.filter(s=>s.id!=='boat'&&s.id!=='deck');
  const m=this.blades,L=this.sedges,soft=this.r.soft;
  refresh(this.grassParts,this.understory,m,L,t=>{
   const x=t.x,z=t.z,d=hypot(x-this.vx,z-this.vz);
   if(d>(soft?32:49)||this.relics?.reserved(t,.6))return 0;
   if(cuts.some(c=>abs(x-c.x)<1&&abs(z-c.z)<1)||buildings.some(s=>hypot(x-s.x,z-s.z)<(s.id==='shelter'?1.8:s.id==='fire'?1.38:.71)))return 0;
   return d>22?1:d>=(soft?16:20)?2:d>13?3:d>12?4:d>9?5:6
  },(o,level)=>meadow(m,L,o,level,soft));
  this.r.buffer('blades',m.data());this.r.buffer('cover',L.data())
 }
 items(shade=true){
  this.pendingDebris=false;
  const m=this.debris;
  if(this.itemRevision!==this.e.revision){
   this.itemParts.clear();this.itemRevision=this.e.revision;
   this.nodes.forEach((n,i)=>n.index=i)
  }
  refresh(this.itemParts,this.localNodes||this.nodes,m,null,n=>{
   if(this.taken.has(n.index))return 0;
   const d=hypot(n.x-this.vx,n.z-this.vz);
   return d>34?0:d<14?2:1
  },(n,level)=>{
   const {x,z,id,index}=n;
   n.y=this.e.height(x,z);
   if(id==='wood')log(m,n,index,this.e,level===2);
   else if(id==='twig')pile(m,n,index,this.e,level===2);
   else if(window.Woodcraft?.gather(n.id))Woodcraft.scatter(m,n,index,level===2);
   else patch(m,n,index,level===2)
  });
  this.r.buffer('debris',m.data());
  if(shade)this.r.occlusion([...this.coveShade,...(this.localNodes||this.nodes).filter(n=>!this.taken.has(n.index))])
 }
 camps(initial=false,hidden=null){
  let m=new Mesh(true);
  for(let o of this.structures)if(o.id!=='boat'&&o!==hidden){
   m.pose(o.x,o.y,o.z,o.a);campPart(m,o.id,null,o);
   if(o.id==='shelter'&&!o.tier&&o.lift)for(let x of [-1,1])for(let z of [-1,1])m.pole([x,-o.lift-.24,z],[x,.06,z],.078,.067,timber,7,2)
  }
  for(let a of this.e.pieces()){
   if(a.brace){m.pose(a.x,a.top-1.7,a.z);campPart(m,'brace');if(a.y<a.top-1.7)for(let x of [-.54,.54])m.pole([x,a.y-a.top+1.7,0],[x,.08,0],.084,.081,timber,7,2)}
   if(a.roof){m.pose(a.x,a.top-1.72,a.z);campPart(m,'roof')}
  }
  this.r.buffer('camp',m);if(!initial)this.trimCover();this.r.dirty=true
 }
}
window.Land={Cove,height,shore,seedRandom,clamp,d,campPart,crossSection};
})();



;// Contact events follow the feet, independently of the audio clock.
// The static shoreline props are queried only on contact, never per frame.
(()=>{
 'use strict';
 const {sin,cos,min,max,floor,PI,hypot}=Math;
 const grids=new WeakMap(),walkers=new WeakMap();
 const inside=Object.freeze({inTent:true}),outside=Object.freeze({inTent:false});
 function gridFor(cove){
  const cached=grids.get(cove);
  if(cached&&cached.cover===cove.understory&&cached.rocks===cove.localRocks)return cached.cells;
  const cells=new Map();
  // 4 m tiles. Rock and grass coordinates stay fixed across terrain edits.
  for(const layer of [cove.localRocks||cove.rocks,cove.understory])for(const node of layer){
   const key=256*floor(node.x/4)+floor(node.z/4);
   let cell=cells.get(key);
   if(!cell){cell=[];cells.set(key,cell)}
   cell.push(node)
  }
  grids.set(cove,{cover:cove.understory,rocks:cove.localRocks,cells});return cells
 }
 function surface(g,x,z){
  if(g.p.lift||g.shelter?.tent||g.relics?.floor({x,z},0)!=null)return 'wood';
  const e=g.e,y=e.height(x,z),depth=e.water(x,z)-y;
  if(g.onIce)return 'ice';
  if(depth>.023)return 'wade';
  if(g.trial.season?.snow>.14)return 'snow';
  const wet=g.trial.weather.rain,cut=e.depthAt(x,z);
  if(cut>.14)return depth>=0||wet>.13?'mud':'dirt';
  const cells=gridFor(g.cove);
  let grass=false;
  for(let i=floor((x-1.3)/4);i<=floor((x+1.3)/4);i++){
   for(let j=floor((z-1.3)/4);j<=floor((z+1.3)/4);j++){
    const cell=cells.get(256*i+j);if(!cell)continue;
    for(const o of cell){
     const dx=o.x-x,dz=o.z-z;
     if(o.scale!==undefined){
      // Same elliptical footprint as Cove.world, with a boot-width margin.
      if(dx*dx+dz*dz*1.52<(o.scale+.09)**2)return 'stone'
     }else if(!grass&&dx*dx+dz*dz<(.3+o.s*.63)**2&&g.cove.grassParts.has(o))grass=true
    }
   }
  }
  if(y<.14||depth>=0||wet>.33&&(!grass||wet>.62))return 'mud';
  return grass?'grass':y<.66?'stone':'dirt'
 }
 // Preserve the forward speed. A lateral shuffle or a backwards step
 // covers less ground, particularly at a run. Diagonals use both limits.
 function pace(forward,side,sprint){
  const x=side*side,z=forward*forward;
  return x+z?1-((sprint?.28:.23)*x+(forward<0?.12*z:0))/(x+z):1
 }
 function contact(g,w,side,x,z,landing=0){
  const b=g.stride,c=g.crouch||0;
  const run=b.run;
  if(!landing){
   // Sample the boot at heel strike, not the player centre one frame
   // later. This also keeps the same footprint on a slow frame at shore.
   const phase=side>0?PI/2:PI*1.5;
   const {heel}=Garment.foot(side,phase,c,b.weight,b);
   const s=sin(g.p.a),a=cos(g.p.a);
   x+=heel[0]*a-heel[2]*s;
   z+=heel[0]*s+heel[2]*a
  }
  const material=surface(g,x,z);
  const strength=landing?.96+.49*min(1,landing):(1+.21*run)*(1-c*.59);
  const rate=landing?.94:1+.09*run-.1*c;
  w.hit={material,side,strength,rate,landing:!!landing};
  w.elapsed=0
 }
 // Advance only from resolved horizontal displacement, after water and
 // shelter checks. One unit of phase is one step; the model uses radians.
 function advance(g,dt,dx,dz){
  let w=walkers.get(g);
  if(!w){
   w={phase:0,up:0,elapsed:1,hit:null};
   walkers.set(g,w);
   g.stride={length:.76,stance:.56,forward:1,side:0,run:0,weight:0}
  }
  const b=g.stride,p=g.p;
  w.hit=null;w.elapsed+=dt;
  const free=p.aboard!=null||g.swim||g.under||p.climb;
  const airborne=g.jumping>0||g.yvel>0;
  const d=hypot(dx,dz);
  if(free||airborne||dt<=0||d<=max(1e-6,.018*dt)){
   b.weight=free?0:max(0,b.weight-7*dt);
   if(!b.weight)w.phase=floor(w.phase+.5);
   if(free)w.up=0;
   else if(airborne)w.up=max(w.up,g.jumping||0);
   else if(w.up){
    contact(g,w,0,p.x,p.z,w.up);w.up=0
   }
   g.gait=w.phase*PI;
   return
  }
  const c=g.crouch||0,run=g.sprint?1:0;
  const s=sin(p.a),a=cos(p.a);
  const forward=(dx*s-dz*a)/d,side=(dx*a+dz*s)/d;
  const blend=b.weight?1-Math.exp(-dt*15):1;
  b.forward+=(forward-b.forward)*blend;
  b.side+=(side-b.side)*blend;
  b.run+=(run-b.run)*blend;
  b.weight=min(1,b.weight+dt*9);
  b.stance=.56-.20*b.run+.06*c;
  const lateral=side*side;
  // Walking, running and crouching use 76, 118 and 52 cm steps.
  // Shorten the contact arc when shuffling sideways or moving carefully.
  let length=(.76+.42*run-.24*c)*(1-(.275+.045*run)*lateral-(forward<0?.12*forward*forward:0));
  if(g.hunt?.released===false)length*=.78;
  // Blend the size of the arc as well as the run pose; an instant length
  // change would pull a planted boot forward when Shift is pressed.
  b.length+=(length-b.length)*blend;
  if(w.up){
   contact(g,w,0,p.x,p.z,w.up);w.up=0;
   w.phase=floor(w.phase+.5)+.5
  }else{
   const step=d/b.length,start=w.phase;
   w.phase+=step;
   const beat=floor(w.phase+.5);
   // +1 right heel at π/2, -1 left at 3π/2. No synthetic step when
   // stopping, changing material or resuming after a movement block.
   if(beat>floor(start+.5)&&w.elapsed>.13){
    const rest=(w.phase-beat+.5)/step;
    contact(g,w,beat%2?1:-1,p.x-dx*rest,p.z-dz*rest)
   }
  }
  g.gait=w.phase*PI
 }
 function sound(g){
  const quiet=g.shelter?.tent||g.relics?.interior(g.p)?inside:outside,w=walkers.get(g);
  if(!w?.hit)return quiet;
  const footstep=w.hit;w.hit=null;
  return {inTent:quiet.inTent,footstep}
 }
 window.Ground={advance,pace,sound,surface}
})();



;// Expedition clothing. Local units are metres. Fabric coordinates repeat every 25 cm.
// Cache the patterns in bind pose, then deform their vertices with the animated avatar.
(()=>{
 'use strict';
 const {sin,cos,abs,min,max,pow,hypot,PI}=Math,TAU=2*PI,L=[-1,1];
 const cloth=13,canvas=14,leather=15,tape=16,knit=17,metal=18;
 const rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
 const ink=rgb(0x1a2021),charcoal=rgb(0x303537),velcro=rgb(0x404239),hemp=rgb(0x898067);
 const oak=rgb(0x65442f),foil=rgb(0x88918d),brass=rgb(0xb48349);
 const moss=rgb(0x666344),lichen=rgb(0x817959),slate=rgb(0x424746),bark=rgb(0x5d5847);
 const tint=(c,f)=>[c[0]*f,c[1]*f,c[2]*f];
 const at=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 const unit=p=>tint(p,1/max(.000001,hypot(...p)));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const clamp=x=>max(0,min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),sq=x=>x*x,gauss=x=>Math.exp(-x*x);
 const signed=(x,p)=>Math.sign(x)*pow(abs(x),p);
 // Warped loft between soft rectangular sections. Tangents are evaluated on the
 // *deformed* surface. This keeps the back and the inside curve of a fold distinct.
 class Pattern {
  constructor(fine){this.fine=fine;this.data=[]}
  finish(){const a=new Float32Array(this.data);this.data=null;return a}
  vert(p,n,c,k,u,v){this.data.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],u*4,v*4,k)}
  grid(n,m,p,c,k,us,vs,closed=true){
   const rows=[];
   for(let j=0;j<=m;j++){
    let row=[];
    for(let i=0;i<=n;i++)row.push(p(i/n,j/m,i,j));
    rows.push(row)
   }
   for(let j=0;j<=m;j++){
    let row=rows[j],down=rows[max(j-1,0)],up=rows[min(m,j+1)];
    for(let i=0;i<=n;i++){
     const l=i?i-1:closed?n-1:0,r=i<n?i+1:closed?1:n;
     const normal=unit(cross(sub(up[i],down[i]),sub(row[r],row[l])));
     if(hypot(...normal)<.5)normal[1]=1;
     const point=row[i];
     const base=typeof c==='function'?c(i/n,j/m,point,i,j):c;
     point.normal=normal;point.color=point[3]===undefined?base:tint(base,point[3]);
     point.u=us*i/n;point.v=typeof vs==='function'?vs(j,point):vs*j/m;
    }
   }
   const send=p=>this.vert(p,p.normal,p.color,k,p.u,p.v);
   for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=rows[j][i],b=rows[j+1][i],c=rows[j+1][i+1],d=rows[j][i+1];
    send(a);send(b);send(c);send(a);send(c);send(d)
   }
  }
  loft(sections,c,k=canvas,n=12,squareness=.91,warp,orient){
   const count=this.fine?n:max(6,2*Math.round(n*.32));
   const circumference=PI*max(...sections.map(r=>r[3]+r[4]));
   this.grid(count,sections.length-1,(u,v,i,j)=>{
    const [x,y,z,w,d,shade=1]=sections[j],a=TAU*u;
    const p=[x+w*signed(sin(a),squareness),y,z-d*signed(cos(a),squareness),shade];
    if(warp)warp(p,a,j,x,y,z,w,d);
    return orient?orient(p):p
   },c,k,circumference,j=>sections[j][1])
  }
  // Contoured width across the surface, measured arc length along the edge.
  ribbon(points,width,c,k=tape,axis=[1,0,0],crown=0){
   const arc=[0],n=points.length-1;
   for(let i=1;i<=n;i++)arc.push(arc[i-1]+hypot(...sub(points[i],points[i-1])));
   this.grid(crown&&this.fine?4:1,n,(u,v,i,j)=>{
    const mid=points[j],a=typeof axis==='function'?axis(v,j):axis;
    const w=width*(u-.5),lift=crown*sin(PI*u);
    return at(mid,w*a[0],w*a[1],w*a[2]+lift)
   },c,k,width,j=>arc[j],false)
  }
  pipe(path,r,c,k=tape,s=5){
   let len=0,ns=[],ts=[],arc=[],ref;
   for(let i=0;i<path.length;i++){
    const t=unit(sub(path[min(i+1,path.length-1)],path[max(0,i-1)]));
    if(i)len+=hypot(...sub(path[i],path[i-1]));
    if(!ref)ref=abs(t[0])<.79?[1,0,0]:[0,1,0];
    const n=unit(cross(t,ref));ref=cross(n,t);
    ns.push(n);ts.push(ref);arc.push(len)
   }
   this.grid(s,path.length-1,(u,v,i,j)=>{
    const a=u*TAU,x=r*cos(a),y=-r*sin(a),n=ns[j],t=ts[j];
    return at(path[j],t[0]*x+n[0]*y,t[1]*x+n[1]*y,t[2]*x+n[2]*y)
   },c,k,r*TAU,j=>arc[j])
  }
  patch([x,y,z],w,h,d,c,k=tape){
   const shape=[[-1,.9],[-.84,1],[.84,1],[1,.9],[1,-.9],[.84,-1],[-.84,-1],[-1,-.9]];
   const rows=[[-.5,.83],[-.38,.98],[.32,1],[.5,.89],[.5,.005]];
   this.grid(8,4,(u,v,i,j)=>{
    let [dx,dy]=shape[(8-i)%8],[dz,b]=rows[j];
    return [x+dx*w*.5*b,y-dy*h*.5*b,z+dz*d]
   },c,k,w*2+h*2,d)
  }
  fitting(p,w,sgn,hook=false){
   const [x,y,z]=p,h=w*.72;
   const dark=tint(ink,.78);
   this.patch(p,w,h,.009,dark);
   for(const side of L)this.patch(at(p,side*w*.41,0,sgn*.006),w*.16,h,.009,velcro);
   for(const j of [-1,1])this.patch(at(p,0,j*h*.39,sgn*.005),w*.89,h*.21,.009,charcoal);
   this.patch(at(p,0,0,sgn*.008),w*.69,h*.2,.007,hook?brass:foil,metal);
  }
 }
 // Prepare frame matrices once per pose and linearly skin between adjacent
 // sections. The pivot stays at the elbow or knee while the cuff follows the wrist.
 const matrix=(p,x,y,z)=>[x[0],y[0],z[0],p[0],x[1],y[1],z[1],p[1],x[2],y[2],z[2],p[2]];
 function bone(a,b,y,length){
  const d=tint(sub(b,a),1/length),f=unit(d);
  const z=unit(cross(abs(f[0])<.95?[1,0,0]:[0,0,-1],f)),x=cross(f,z);
  return matrix(at(a,-d[0]*y,-d[1]*y,-d[2]*y),x,d,z)
 }
 function skin(mesh,src,A,B=A,pivot=0,padding=.06){
  const M=new Float64Array(12),p=[0,0,0],n=[0,0,0],c=[0,0,0],uv=[0,0];let last=-1;
  for(let i=0;i<src.length;i+=12){
   const x=src[i],y=src[i+1],z=src[i+2],a=src[i+3],b=src[i+4],d=src[i+5];
   const weight=A===B?0:smooth(.5+(y-pivot)*(.5/padding));
   if(weight!==last){
    for(let j=0;j<12;j++)M[j]=A[j]+weight*(B[j]-A[j]);
    last=weight
   }
   p[0]=M[0]*x+M[1]*y+M[2]*z+M[3];
   p[1]=M[4]*x+M[5]*y+M[6]*z+M[7];
   p[2]=M[8]*x+M[9]*y+M[10]*z+M[11];
   n[0]=M[0]*a+M[1]*b+M[2]*d;
   n[1]=M[4]*a+M[5]*b+M[6]*d;
   n[2]=M[8]*a+M[9]*b+M[10]*d;
   c[0]=src[i+6];c[1]=src[i+7];c[2]=src[i+8];uv[0]=src[i+9];uv[1]=src[i+10];
   mesh.v(p,n,c,src[i+11],uv)
  }
 }

 // Cut leather palm and separately articulated knuckles. For a closed grip
 // the local X-axis follows the shaft from the little finger toward the thumb.
 const hide=rgb(0x704c2d),grain=rgb(0x996338),lining=rgb(0x332b23),welt=rgb(0xbb8a57);
 function glove(p,s,closed,r=.019){
  const cuff=closed?.097:0,d=closed?r+.018:.004;
  const palm=(y,w,h,x,z,shade=1)=>[x,cuff+y,s*z,w,h,shade];
  p.loft([
   palm(-.108,.032,.011,-.003,d,.66),palm(-.098,.042,.02,-.003,d),
   palm(-.081,.046,.022,0,d),palm(-.064,.047,.023,.0005,d),
   palm(-.037,.043,.02,.001,d*.56),palm(-.015,.039,.022,0,d*.28),
   palm(.01,.036,.026,0,.002,.79),palm(.032,.036,.029,0,0,.57)
  ],hide,leather,16,.69);
  p.loft([palm(-.016,.036,.022,0,d*.31),palm(-.014,.042,.028,0,d*.3),
    palm(-.006,.043,.029,0,d*.23),palm(.009,.043,.031,0,.003,.85),palm(.023,.043,.034,0,.002)],ink,knit,14,.8);
  // Overlay panels following the back of the hand.
  p.grid(6,4,(u,v)=>{
   const x=s*(u-.5)*.077;
   return [x,cuff-.032-v*(.055+.004*sin(u*PI)),s*(d*(.54+.46*smooth(v*1.95))+.0245-.0058*(u*2-1)**4)]
  },(u,v)=>v<.4?bark:grain,leather,.08,.055,false);
  for(let i=0;i<4;i++){
   const x=(1.5-i)*.0212,rad=.0107-.00054*abs(i-1),len=[.077,.084,.078,.064][i];
   const curl=.011+.005*(i-1),cx=(1.5-i)*.0017,start=cuff-.085+abs(i-1)*.002;
   const tube=[];
   const count=p.fine?12:7;
   for(let j=0;j<=count;j++){
    const t=j/count,a=t*3.15-.24;
    const h=t>.92?.13:t>.83?.87:1;
    const y=closed?-(r+rad+.001)*sin(a):start-len*t+curl*t**4*.47;
    const z=closed?s*(r+rad+.001)*cos(a):s*(d+.004-curl*t*t*2.06);
    const joint=1+.065*gauss((t-.41)*13)-.09*gauss((t-.49)*19)+.05*gauss((t-.65)*15);
    tube.push([x+t*cx,y,z,rad*joint*h])
   }
   const n=p.fine?9:6;
   p.grid(n,count,(u,v,a,j)=>{
    const [x,y,z,w]=tube[j],angle=TAU*u*s,theta=closed?v*3.15-.24:.51*v;
    return [x+w*sin(angle),y-w*sin(theta)*cos(angle),z+s*w*cos(theta)*cos(angle),.94+.06*cos(angle)-.11*gauss((v-.51)*17)]
   },(u,v)=>v>.78?lining:grain,leather,.063,len);
   if(p.fine){
    p.pipe(tube.slice(0,-1).map(([x,y,z,w],j)=>{
     const a=closed?j/count*3.15-.24:.51*j/count;
     return [x+.84*w,y-w*sin(a)*.51,z+s*w*cos(a)*.56]
    }),.00066,welt,leather,3)
   }
  }
  // The thumb crosses at the side of the palm, on the other side of the handle.
  const thumb=closed?[
   [.024,.053,s*.017,.023],[.038,.05,s*.004,.021],[.048,r+.016,-s*.004,.018],
   [.048,r+.005,-s*.019,.016],[.044,.014,-s*(r+.013),.014],[.033,-.003,-s*(r+.015),.012],[.027,-.008,-s*(r+.014),.003]
  ]:[
   [.025,-.026,-s*.001,.022],[.037,-.046,-s*.01,.019],[.047,-.064,-s*.019,.017],
   [.049,-.079,-s*.029,.016],[.044,-.089,-s*.038,.014],[.041,-.096,-s*.041,.003]
  ];
  p.grid(p.fine?12:7,thumb.length-1,(u,v,i,j)=>{
   const [x,y,z,w]=thumb[j],a=u*TAU*s;
   return [x+w*sin(a),y-w*cos(a)*sin(1.55*v),z+s*w*cos(a)*cos(1.55*v)]
  },(u,v)=>v>.8?lining:hide,leather,.089,.096);
  const S=p.fine?14:8;
  p.loft([palm(-.015,.043,.029,0,d*.33),palm(-.01,.045,.032,0,d*.26),palm(.002,.046,.032,0,.004)],charcoal,tape,S,.84);
  if(p.fine){
   for(const x of [-.028,.029]){
    p.pipe([ [x,cuff-.035,s*(.022+.54*d)], [x,cuff-.055,s*(.0235+.85*d)], [x,cuff-.086,s*(.0237+d)] ],.00094,welt,leather,4)
   }
   p.patch([.012,cuff-.007,s*(.033+.25*d)],.029,.011,.005,bark)
  }
 }
 const gloves=new Map();
 function grip(m,{at,axis,out,side=1,radius=.019,fine=true}){
  // Zero-radius grips leave the fingers open. The target is still at
  // the knuckles, while an open glove is authored from the cuff.
  const open=radius===0;
  const key=[side,radius,fine].join('/');
  if(!gloves.has(key)){
   const p=new Pattern(fine);glove(p,side,!open,radius);
   if(gloves.size>10)gloves.clear();
   gloves.set(key,p.finish())
  }
  const x=unit(axis),z=unit(cross(x,out)),y=cross(z,x);
  skin(m,gloves.get(key),matrix(open?at.map((v,i)=>v+y[i]*.097):at,x,y,z))
 }

 const widths=[
 // y, half width, depth, offset and local shade.
 [-.058,.143,.122,.003,.5],[-.055,.204,.157,.003,.8],[-.042,.216,.16,.004,.96],
 [-.028,.215,.156,.004,.95],[-.008,.204,.158,0,1.02],[.016,.218,.16,0,1],[.04,.211,.15,0,.9],
 [.065,.197,.14,0,.6],[.09,.187,.135,0,.6],[.128,.186,.131,0,.8],[.146,.187,.134,0,.8],
 [.159,.192,.145,.001,.96],[.18,.186,.138,.002,1],[.21,.187,.14,.002,1],
 [.242,.185,.143,0,1],[.279,.196,.143,0,1],[.321,.201,.149,0,1.02],
 [.358,.209,.151,0,1],[.395,.211,.149,0,.98],[.43,.224,.147,0,.97],
 [.456,.237,.139,0,.98],[.479,.238,.133,.003,1],[.503,.222,.121,.005,1],
 [.523,.192,.109,.004,1],[.535,.155,.097,.001,1],[.539,.106,.083,0,.71],[.542,.053,.065,0,.6]
 ];
 function patternShell(p,color,spread,strong,swim){
  const w=spread*.57+.43;
  // Close the waist under the jacket. The thighs rotate separately here,
  // so a deep crouch would otherwise expose the inside of the coat.
  p.loft([[0,-.112,.023,0,0,.53],[0,-.107,.024,.116*w,.082*w,.69],
   [0,-.071,.017,.171*w,.127*w,.83],[0,-.029,.009,.184*w,.137*w,.88],
   [0,.024,.009,.172*w,.125*w,.64]],rgb(0x3a3c39),canvas,18,.81);
  const torso=widths.map(([y,x,d,z,shade])=>[0,y,z,(x+strong*gauss((y-.472)*18))*spread,d*w,shade]);
  const front=(x,y,bias=0)=>{
   let j=1;while(j<torso.length-1&&torso[j][1]<y)j++;
   const a=torso[j-1],b=torso[j],n=clamp((y-a[1])/(b[1]-a[1]));
   const width=a[3]+n*(b[3]-a[3]),depth=a[4]+n*(b[4]-a[4]);
   return [x,y,a[2]+n*(b[2]-a[2])-depth*pow(max(0,1-pow(abs(x/width),2.56)),1/2.56)-bias]
  };
  p.loft(torso,(u,v,a,i,j)=>j<=2? tint(color,.72):color,cloth,38,.78,(pt,a,j,x,y)=>{
   const s=sin(a),c=cos(a),away=min(1.0,abs(s)*4.5);
   const lower=gauss((y-.042)*9),arm=gauss((y-.389)*9);
   const pinch=.0061*sin(y*69+5*s)*gauss((y-.188)*11)+.0098*lower*sin(84*y+11*s);
   const tension=sin(7*a+2*y)*.0024+sin(15*a+y*8)*.0026+
      arm*.0053*sin(11*a+32*y)+.0034*cos(53*y+6*a)*(.5+.5*sin(7*a+3*y));
   const depth=away*(pinch+tension);
   pt[0]+=s*depth;pt[2]-=c*depth;
   pt[1]+=away*(lower*.010*sin(3*a+y*4)+.0054*cos(4*a+y*11))-.009*sq(c<0?c:0);
   pt[3]*=1+depth*10-.057*sq(s);
  });
  // Raised storm flap. The zip and its seam lines sit on the real profile.
  const path=(x,bias,lo=-.056,hi=.527)=>torso.filter(r=>r[1]>=lo&&r[1]<=hi).map(r=>front(x,r[1],bias));
  p.ribbon(path(0,.007),.035,tint(color,.77),cloth,[1,0,0],-.0045);
  p.ribbon(path(0,.013),.013,ink,tape);
  p.pipe(path(0,.0145),.0026,slate,tape);
  if(p.fine)for(let j=0;j<74;j++){
   const y=j*.0072-.025;
   if(y<.074||y>.139){const a=front(0,y,.0165);p.pipe([at(a,-.002,0,0),at(a,.002,.0002,0)],.00092,bark,metal,3)}
  }
  const slider=front(0,.47,.018);
  p.patch(slider,.013,.021,.009,foil,metal);
  p.pipe([at(slider,0,.003,-.004),at(slider,-.005,.003,-.013),at(slider,-.015,-.032,-.013)],.002,ink);
  p.pipe([at(slider,-.014,-.025,-.013),at(slider,-.021,-.048,-.012)],.0048,ink,tape,6);
  // Faced collar over a ribbed base layer, the rear stand is slightly higher.
  const neck=(y,x,d,k=1)=>[0,y,0,x,d,k];
  p.loft([[0,.473,.021,.102,.09,.7],[0,.52,.021,.09,.083],
    [0,.561,.019,.103,.096,.84],[0,.572,.019,.103,.093],
    [0,.574,.019,.094,.088,.93],[0,.569,.019,.046,.041,.61]],charcoal,knit,36,.93,
    (pt,a,j)=>{pt[1]+=(.012*(1-cos(a))+.0017*sin(3*a+j*.7))*min(1,j*.4)});
  const collar=[neck(.48,.145,.122,.72),neck(.494,.157,.13),neck(.512,.149,.128),
    neck(.519,.146,.128),neck(.532,.141,.126),neck(.541,.138,.121),neck(.551,.133,.117,.88),
    neck(.556,.126,.114,.83),neck(.553,.111,.107,.72),neck(.54,.086,.076,.56)];
  p.loft(collar,color,cloth,32,.86,(pt,a,j)=>{const b=min(1,j*.2),back=1-cos(a);
    pt[1]+=back*(.022+.008*sin(a)**2)*b-.003*cos(3*a)*b;
    pt[2]+=.014*back*b+.002*sin(a*6+j*.7)});
  for(const sign of L){
   p.pipe(path(.016*sign,.007),.0019,tint(color,1.14),cloth,4);
   const draw=[front(sign*.051,.518,.02),front(sign*.054,.497,.019),front(sign*.059,.451,.025),front(sign*.056,.424,.023)];
   p.pipe(draw,.0027,ink,tape);p.pipe(draw.slice(-2),.0042,charcoal,tape);
   // Darts along the collarbone and a weather-sealed breast pocket.
   const seam=[.068,.092,.117,.142,.165,.189,.21].map((x,i)=>front(x*sign*spread,.502-i*.014,.007));
   p.pipe(seam,.0019,tint(color,.71),cloth,4);
   const zip=[.172,.18,.21,.242,.281,.323].map((y,i)=>front((.045+.0077*i)*sign*spread,y,.012));
   p.pipe(zip,.0053,tint(color,.59),tape);p.pipe(zip.map(a=>at(a,0,0,-.004)),.0025,ink);
   const end=zip[5];p.patch(at(end,0,0,-.005),.009,.016,.006,foil,metal);
   p.pipe([at(end,0,0,-.006),at(end,-.006*sign,-.031,-.014)],.0019,ink);
   if(p.fine)p.pipe(zip.map(a=>at(a,.008*sign,0,0)),.0009,tint(color,1.2),cloth,4);
  }
  if(swim)return;
  // Hip belt and two compression wings.
  p.loft([[0,.069,0,.207*spread,.149*w,.66],[0,.073,0,.215*spread,.157*w,.93],
   [0,.11,0,.213*spread,.156*w],[0,.137,0,.205*spread,.153*w,.92],[0,.141,0,.193*spread,.142*w,.71]],bark,canvas,26,.82);
  p.ribbon([[-.095,.104,-.16*w],[0,.104,-.168*w],[.095,.104,-.16*w]],.038,ink,tape,[0,-1,0]);
  p.fitting([0,.104,-.174*w],.062,-1);
  for(const sign of L){
   const x=.139*spread*sign;
   p.loft([[x,.064,-.113*w,.038,.019,.7],[x,.069,-.119*w,.056,.035,.83],
    [x,.089,-.119*w,.061,.04],[x,.123,-.119*w,.06,.039],[x,.144,-.115*w,.054,.035],
    [x,.149,-.114*w,.039,.022]],moss,canvas,12,.61);
   p.pipe([at([x,.123,-.159*w],-.05,0,.011),[x,.124,-.162*w],[x+.05,.123,-.159*w+.011]],.0027,ink);
   // Compression harness hugs the outside of the shell. The transverse
   // slope follows the local chest tangent so larger builds cannot cover it.
   const frontStrap=(x,y)=>front(sign*x*spread,y,.022);
   const side=.16*sign*(.83+.17*spread);
   const tuck=(spread-1)*.019;
   const strap=[[sign*.116,.425,.185],[side*.94,.492+tuck,.119],[side,.529+tuck,.077],
    [side,.545+tuck,.042],[side,.55+tuck,0],[side,.542+tuck,-.051],
    [side*.965,.524+tuck,-.089],mix([side*.92,.492,-.114],frontStrap(.135,.49),.56),frontStrap(.135,.451),frontStrap(.123,.411),
    frontStrap(.118,.38),frontStrap(.118,.351),frontStrap(.125,.31),frontStrap(.14,.255),frontStrap(.161,.181),frontStrap(.18,.142)];
   const axis=(v,j)=>[-1,j<8?.19*sign:0,j<6?0:-sign*(j<13?.39:.68)];
   p.ribbon(strap,.061,ink,canvas,axis,-.005);
   const under=strap.slice(0,8).map((a,j)=>at(a,0,j<7?-.013:0,(j-3)*.002));
   p.ribbon(under,.061,ink,canvas,axis);
   for(const d of [-.031,.031]){
    p.grid(1,7,(u,v,i,j)=>{
     const a=(i?under:strap)[j],ax=axis(0,j);
     return at(a,d*ax[0],d*ax[1],d*ax[2])
    },charcoal,canvas,.012,.22,false)
   }
   for(const delta of [-.026,.026]){
    const seam=strap.map((a,j)=>at(a,-delta,delta*axis(0,j)[1],delta*axis(0,j)[2]-.002));
    p.pipe(seam,.00265,bark,canvas,4);
    if(p.fine)p.pipe(seam.map(a=>at(a,.002,0,-.002)),.00085,tint(hemp,.75),tape,3)
   }
   p.ribbon(strap.slice(6).map(a=>at(a,0,0,-.007)),.026,bark,tape,(v,j)=>axis(v,j+6));
   p.fitting(at(strap[12],0,0,-.012),.037,-1);
   const tail=strap.slice(12).map((a,i)=>at(a,.004*i*sign,0,-.021-.002*i));
   p.ribbon(tail,.021,velcro,tape,[-1,0,-sign*.39]);
  }
 }

 // Multi-panel canvas bag with a rounded lid, side gussets and a strapped bedroll.
 function pack(p,spread){
  const z=.246+(spread-1)*.066;
  const pouch=(x,z0,y0,w,d,h,c)=>{
   const r=(v,s,a=1)=>[x,y0+v*h,z0,w*s,d*s,a];
   p.loft([r(0,.12,.47),r(.03,.78,.71),r(.1,.94,.87),r(.23,.97),r(.33,1.01),
    r(.46,.974),r(.59,1),r(.73,.973),r(.87,.95,.83),r(.95,.88),r(1,.15)],
    c,canvas,w>.15?24:14,.56,(pt,a,j,x,y)=>{
     const fold=.052*sin(7*a+y*19)+.016*sin(4*a-y*45);
     pt[2]+=d*fold;pt[1]+=h*.008*cos(3*a+y*9);pt[3]+=fold
    });
  };
  pouch(0,z,.005,.17,.139,.457,moss);
  pouch(0,z+.045,.315,.189,.14,.149,lichen);
  p.pipe([[-.166,.363,z+.141],[-.145,.35,z+.173],[-.071,.342,z+.182],[0,.331,z+.187],
    [.072,.339,z+.184],[.141,.351,z+.169],[.167,.363,z+.14]],.0057,bark,canvas);
  const pole=(x,r,shade=1)=>[0,x,0,r,r,shade];
  const turn=([x,y,d,c])=>[y,.493-x,z+d+.014,c];
  p.loft([pole(-.235,.006,.59),pole(-.234,.062),pole(-.229,.075),pole(-.219,.082),pole(-.172,.081),
    pole(-.143,.076),pole(-.112,.074,.83),pole(-.088,.08),pole(-.018,.081),pole(.051,.084),
    pole(.085,.08),pole(.119,.074,.81),pole(.146,.078),pole(.192,.083),pole(.225,.081),
    pole(.231,.075),pole(.234,.071),pole(.236,.004,.73)],slate,canvas,22,1,
    (pt,a,j)=>{pt[0]+=.0023*sin(a*5+j*.55);pt[2]+=.0027*sin(a*6+j*.37)},turn);
  for(const s of L){
   const x=s*.112;
   const flap=[[x,.445,z+.124],[x,.427,z+.17],[x,.388,z+.191],[x,.353,z+.184],[x,.335,z+.18],[x,.321,z+.18],[x,.288,z+.166],
               [x,.256,z+.161],[x,.231,z+.207],[x,.202,z+.212]];
   p.ribbon(flap,.029,bark,tape,[1,0,-s*.28],.002);
   p.fitting(at(flap[5],0,.002,.009),.042,1,true);
   const slug=[[x,.43,z+.117],[x,.47,z+.097],[x,.512,z+.094],[x,.544,z+.08],
    [x,.568,z+.047],[x,.574,z+.006],[x,.56,z-.035],[x,.53,z-.059],[x,.49,z-.065],[x,.407,z-.109]];
   p.ribbon(slug,.031,bark,tape,[-1,0,0]);
   if(p.fine){
    for(const j of L)p.pipe(slug.map(a=>at(a,.013*j,.001,0)),.00088,hemp,canvas,3);
    const side=[];
    for(let i=0;i<56;i++){
     const a=i*.48,r=.013+i*.00113;
     side.push([s*.236,.493+r*sin(a),z+.014+r*cos(a)])
    }
    p.pipe(side,.0034,ink,canvas);
   }
   pouch(s*.082,z+.159,.033,.076,.042,.178,moss);
   pouch(s*.082,z+.165,.172,.079,.047,.074,lichen);
   p.ribbon([[s*.083,.229,z+.204],[s*.083,.207,z+.216],[s*.083,.178,z+.216],[s*.082,.144,z+.209],[s*.082,.065,z+.206],[s*.082,.043,z+.197]],.021,velcro,tape);
   p.pipe([[s*.018,.194,z+.195],[s*.034,.181,z+.212],[s*.076,.175,z+.216],[s*.13,.183,z+.21],[s*.15,.194,z+.198]],.0029,bark);
   p.pipe([[s*.014,.165,z+.181],[s*.034,.121,z+.205],[s*.032,.066,z+.199],[s*.052,.047,z+.196],[s*.119,.048,z+.198],[s*.138,.079,z+.201],[s*.143,.161,z+.196]],.0027,bark);
   p.fitting([s*.082,.145,z+.216],.031,1);
   p.ribbon([[s*.082,.142,z+.222],[s*.086,.114,z+.222],[s*.086,.092,z+.226]],.017,bark,tape);
   pouch(s*.174,z,.056,.046,.095,.204,velcro);
   if(s>0){
    const flask=(y,r)=>[s*.177,y,z+.006,r,r];
    p.loft([flask(.224,.041),flask(.289,.043),flask(.303,.039),flask(.311,.025)],foil,metal,16);
    p.loft([flask(.31,.026),flask(.33,.028),flask(.332,.001)],ink,tape,16);
   }
   const cord=[[s*.166,.28,z+.115],[s*.187,.224,z+.051],[s*.217,.207,z-.011],[s*.191,.256,z-.081],[s*.141,.305,z-.12]];
   p.ribbon(cord,.021,ink,tape,[0,s,0]);
   p.pipe([[s*.135,.038,z+.104],[s*.162,.086,z+.093],[s*.17,.204,z+.083],[s*.156,.313,z+.106]],.005,bark,canvas)
  }
  p.patch([0,.39,z+.188],.076,.043,.008,oak,leather);
  for(let i=0;i<2;i++){
   let x=i*.021-.012;
   p.pipe([[x-.016,.38,z+.194],[x,.4-i*.005,z+.195],[x+.017,.38,z+.194]],.0024,hemp,canvas)
  }
 }

 // Cloth gathers around the wrist and on the inside of a bent elbow. Offset
 // the creases with the grain so the sleeves don't look like accordion tubing.
 function sleeve(p,s,color,strong){
  const rows=[
    [0,.039,.6],[.015,.051,.87],[.035,.057],[.048,.054,.88],[.063,.06],[.082,.066],
    [.096,.061,.89],[.115,.066],[.148,.069],[.178,.068],[.202,.067],[.221,.068],
    [.236,.073],[.252,.07,.86],[.268,.072],[.282,.07,.85],[.299,.078],[.316,.072,.91],
    [.334,.078],[.36,.081],[.394,.081],[.424,.083],[.461,.088],[.505,.094],
    [.536,.094],[.557,.091],[.577,.078],[.593,.065],[.611,.052],[.621,.017]
  ].map(([y,r,a])=>{
    const cap=smooth((y-.51)*8);
    const w=r+strong*smooth(y*1.91);
    return [-s*cap*.052,y,cap*.003,w,w*1.1,a]
  });
  const shape=(pt,a,j,x,y)=>{
   const elbow=gauss((y-.271)*13),ankle=gauss((y-.093)*15);
   const f=.0019*sin(a*6+y*11)+.0014*cos(a*4-y*21)+
     elbow*.0043*cos(5*sin(a)-y*121+s*.7)+ankle*.0045*sin(y*127+s*5.4*sin(a));
   pt[0]+=f*sin(a);pt[2]-=f*cos(a);
   pt[1]+=(.006*sin(a*2+15*y)+.002*cos(a*4-y*27))*smooth(y*14);
   pt[3]*=1+f*15-.11*max(0,-s*sin(a))
  };
  // Split the long wrinkles once more for a smooth contour in close-up.
  if(p.fine)for(let i=rows.length-1;i>3;i--){
   const a=rows[i-1],b=rows[i];
   rows.splice(i,0,[...mix(a,b,.5),(a[3]+b[3])*.5,(a[4]+b[4])*.5,((a[5]??1)+(b[5]??1))*.5])
  }
  p.loft(rows,color,cloth,24,.885,shape);
  // Reinforced cuff, adjustable tab and upper-arm sleeve seam.
  p.loft([[0,-.007,0,.04,.044],[0,.005,0,.046,.049],[0,.031,0,.056,.059],[0,.037,0,.052,.055]],charcoal,knit,16);
  p.loft([[0,.019,0,.054,.057],[0,.021,0,.058,.059],[0,.045,0,.059,.061],
    [0,.049,0,.056,.058]],tint(color,.81),cloth,16);
  p.pipe([[s*.06,.031,0],[s*.053,.031,-.027],[s*.029,.031,-.052],[s*.012,.031,-.059]],.0074,ink,tape,6);
  if(p.fine){
   const seam=[];
   for(let j=6;j<rows.length-2;j++){if(rows[j][1]>.498)break;
    const [x,y,z,w,d]=rows[j],a=s*PI/3;
    const pt=[x+signed(sin(a),.885)*(w+.0007),y,z-signed(cos(a),.885)*(d+.0007),1];
    shape(pt,a,j,x,y);seam.push(pt)
   }
   p.pipe(seam,.0016,tint(color,.72),cloth,4);
   p.pipe(seam.map(a=>at(a,s*.003,0,.004)),.00077,tint(color,1.2),tape,3)
  }
  const seam=[];
  for(let j=0;j<=16;j++){
   const a=j*TAU/16;
   const pt=[-.004*s+.094*signed(sin(a),.885),.505,-.103*signed(cos(a),.885),1];
   shape(pt,a,0,0,.505);seam.push(pt)
  }
  p.pipe(seam,.00174,tint(color,.69),cloth,4)
 }
 function trouser(p,s,spread){
  const scale=.62+.38*spread;
  const rows=[
   [.039,.058,.66],[.067,.067,.74],[.077,.071],[.1,.074],[.118,.067,.87],
   [.134,.073],[.154,.068],[.18,.074],[.224,.077],[.28,.081],[.32,.079],
   [.36,.078],[.384,.081],[.409,.084],[.436,.084],[.454,.081],[.472,.086,.88],
   [.495,.092],[.529,.092],[.57,.094],[.626,.103],[.681,.105],[.75,.109],[.81,.112],[.878,.114],[.91,.104]
  ].map(([y,r,a])=>[0,y,.01*gauss((y-.31)*11),r*scale*(1-.175*smooth((y-.713)/.136)),r*1.159*scale*(1-.22*smooth((y-.708)/.137)),a]);
  const fabric=rgb(0x3a3c39);
  p.loft(rows,(u,v,pt,i,j)=>j<12||j>17||abs(u-.5)<.217?fabric:charcoal,canvas,18,.83,(pt,a,j,x,y)=>{
   const r=.004*sin(a*6+y*13)+(.0054*cos(y*87+s*5*sin(a))+.004*sin(y*109+3*a))*
     (gauss((y-.126)*10)+gauss((y-.45)*13));
   pt[0]+=r*sin(a);pt[1]+=.011*sin(2*a+12*y);pt[2]-=r*cos(a);pt[3]*=1+r*11
  });
  const pocket=(y,w,d,a)=>[s*.091*scale,y,0,w,d,a];
  p.loft([pocket(.556,.018,.05,.7),pocket(.573,.031,.082),pocket(.645,.034,.086),
   pocket(.684,.03,.087,.7),pocket(.691,.038,.089),pocket(.723,.032,.088),pocket(.732,.019,.075)],slate,canvas,12,.56);
  p.pipe([[s*.112*scale,.691,-.062],[s*.132*scale,.684,0],[s*.112*scale,.691,.062]],.003,ink,tape)
 }
 function boot(p){
  const sole=(y,w,l,a=1)=>[0,y,-.061,w,l,a];
  const shape=(pt,a)=>{pt[0]*=1-.1*cos(PI-a)};
  p.loft([sole(-.101,0,0,.51),sole(-.102,.056,.134,.62),sole(-.093,.07,.151,.81),sole(-.078,.072,.155),
    sole(-.071,.072,.153),sole(-.068,.062,.145)],ink,tape,18,.61,shape);
  p.loft([sole(-.07,.067,.149),sole(-.056,.071,.151),sole(-.04,.067,.144),sole(-.029,.066,.136),
    [0,-.014,-.033,.064,.112],[0,.013,-.013,.06,.085],[0,.04,0,.057,.075],
    [0,.063,0,.064,.077],[0,.084,0,.065,.079],[0,.089,0,.051,.059,.6]],oak,leather,18,.74,shape);
  p.loft([[0,.056,0,.065,.079],[0,.084,0,.067,.08],[0,.089,0,.056,.07]],ink,leather,16);
  const lace=[[.033,-.031,-.177],[.032,-.018,-.139],[.031,.002,-.109],[.032,.022,-.087],[.034,.043,-.073]];
  for(const s of L){
   p.pipe(lace.map(([x,y,z],i)=>[x*s*(i%2?1:-1),y,z-.012]),.0037,hemp,tape);
   if(p.fine)for(const [x,y,z] of lace){
    p.patch([s*x,y,z],.012,.011,.01,brass,metal);
   }
  }
 }

 const cache=new Map();
 function outfit(preview,color,spread,strong,swim){
  const key=[preview,color,spread,strong,!!swim].join('/');
  const saved=cache.get(key);
  if(saved)return saved;
  const cut=fn=>{const p=new Pattern(preview);fn(p);return p.finish()};
  const body=cut(p=>{patternShell(p,color,spread,strong,swim);if(!swim)pack(p,spread)});
  const arms=L.map(s=>cut(p=>sleeve(p,s,color,strong)));
  const hands=L.map(s=>cut(p=>glove(p,s,false)));
  const legs=L.map(s=>cut(p=>trouser(p,s,spread)));
  const shoes=cut(boot);
  const result={body,arms,hands,legs,shoes};
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result
 }
 // Solve a pair of 27.4 cm bones through the wrist. Bend away from the
 // ribs, even when both hands are holding the same object.
 function bend(a,c,side){
   const d=sub(c,a),axis=unit(d),pole=[side*.71,-1,.28];
   const b=unit(cross(cross(axis,pole),axis));
   const h=Math.sqrt(max(0,.274**2-(d[0]**2+d[1]**2+d[2]**2)/4));
   return at(mix(a,c,.5),...tint(b,h))
 }
 // One cycle per foot. The same phase as Ground.sound places the right
 // boot on the ground at PI/2 and the left one at 3*PI/2. During support
 // the boot moves back by the distance covered by the model. Recovery is
 // a smooth return with a raised toe and an earlier heel lift at a run.
 function foot(s,phase,crouch,stride,gait){
  const {run,jump=0,length,forward,side,height}=gait;
  const phase0=phase/TAU-(s>0?.25:.75),u=phase0-Math.floor(phase0);
  const lateral=abs(side);
  const stance=gait.stance*(1-(.435-.12*run)*lateral);
  const swing=clamp((u-stance)/(1-stance));
  const recovery=smooth(swing);
  const offset=length*stride*(.84*stance-2*u+2*recovery);
  const lift=sin(PI*swing)**1.26*(1+.24*sin(TAU*swing));
  const reach=clamp(1-u/stance),toe=smooth((.32-reach)/.32)*(1-smooth(swing/.67));
  const strike=smooth((reach-.79)/.21)+smooth((swing-.62)/.32);
  const tilt=forward*stride*((.17-.08*run)*strike-(.56+.4*run)*toe)*(1-.45*crouch)-.32*jump;
  const a=sin(tilt),b=cos(tilt);
  // The boot is offset from its ankle. Roll over its heel and toe contact
  // points instead of rotating a flat sole through the ground plane.
  const sole=max(.102*b+(a>0?.073:-.195)*a,.093*b+(a>0?.09:-.212)*a);
  // Recover with less overshoot sideways to keep boots from crossing.
  // The correction is zero throughout stance, preserving planted feet.
  const width=.128+.038*crouch+stride*((.17-.034*crouch-.008*run)*lateral-.025);
  const x=s*width+side*(offset+1.9*length*stride*(1-stance)*(swing-recovery));
  const z=-forward*offset+.075*crouch*s*(1-stride)+side*forward*stride*s*.095+
    .102*a+(1-b)*(a>0?.073:-.195)+jump*s*.135;
  const ground=height?max(-.16,min(.16,height(x,z))):0;
  const y=.001+sole+ground+stride*lift*(.106+.224*run-.035*crouch)*(1-.47*lateral)+jump*(.09+.053*s);
  return {heel:[x,y,z],tilt}
 }
 function draw(m,{q,t,move,phase,seat,swim,pace,bulk,spread,strong,color,stroke,preview,hip,stride,gait,armsOnly=false,action,crouch=0,strain}){
  const {body,arms,hands,legs,shoes}=outfit(preview,color,spread,strong,swim);
  const O=q(0,0,0);
  if(!armsOnly)skin(m,body,matrix(O,sub(q(1,0,0),O),sub(q(0,1,0),O),sub(q(0,0,1),O)));
  for(let i=0;i<2;i++){
   const s=L[i];
   const A=q(s*(.208*spread+strong),.454,.008);
   let B,C;
   // Optional tool grip, expressed in the same frame as q (forward = -Z).
   const hand=action?.arm?.(s,A);
   const wrist=hand?.wrist||action?.wrist?.(s,A);
   if(wrist){
    C=wrist;B=hand?.elbow||bend(A,C,s)
   }else if(hand){
    const axis=unit(hand.axis),out=unit(cross(cross(axis,hand.out),axis));
    C=at(hand.at,...tint(out,.097));
    B=hand.elbow||bend(A,C,s);
    grip(m,{...hand,axis,out,side:s,fine:preview||armsOnly})
   }else if(seat){
    const [top,tip]=stroke(t,move),bar=s<0?at(top,0,.018,0):mix(top,tip,.46);
    B=q(s*.306,s<0?.39:.20,-.101);
    const axis=s<0?unit([.057,.031,0]):unit(sub(top,tip)),out=unit(cross(cross(axis,sub(B,bar)),axis));
    C=at(bar,...tint(out,.097));
    grip(m,{at:bar,axis,out,side:s,radius:s<0?.023:.018,fine:preview||armsOnly})
   }else if(swim){
    C=q(s*(.36+.2*cos(phase)),.55+s*.525*sin(phase),-.147);
    B=mix(A,C,.55);B[0]+=.108*s
   }else{
    // Opposite arm leads. A flexed runner's elbow rotates at the
    // shoulder while both sleeves retain their tailored length.
    const {forward,side,run,jump}=gait;
    const wave=stride*sin(phase+.075)*s*(forward+.23*abs(side));
    const angle=.117-.53*crouch+.29*run*stride+wave*(.455+.374*run-.23*crouch)-.21*jump;
    const flex=.413+.83*run*stride+.88*crouch+.44*jump+.065*wave;
    const out=.061+(.024*abs(side)+.013*run)*stride+.046*jump+bulk*.04;
    B=at(A,s*out,-.268*cos(angle),.268*sin(angle));
    C=at(B,-s*(.008+.038*run*stride+.015*jump),-.268*cos(angle-flex),.268*sin(angle-flex));
    if(strain&&(strain.cold||strain.fall||s>0&&(strain.hungry||strain.wipe))){
     // Brace the stomach, hug the chest, then cup a breath. Retain the
     // shoulder and both sleeve lengths as control passes between poses.
     const {hungry,cold,shiver,fall,cup,wipe,sweep}=strain;
     if(s>0)C=mix(C,q(.126,.045,-.221),hungry);
     C=mix(C,q(-s*.042,.271+s*.04,-.221),cold);
     C=mix(C,q(s*.124,.493+s*.008+.009*shiver,-.246),cup);
     if(s>0&&wipe)C=mix(C,q(.063+.15*sweep,.526,-.222),wipe);
     C=mix(C,s>0?[.341,.162,-.446]:[-.219,.32,-.211],fall);
     B=bend(A,C,s)
    }
   }
   const fore=bone(C,B,0,.27);
   skin(m,arms[i],fore,bone(B,A,.27,.278),.27,.068);
   if(!seat&&(!hand||wrist)){
    const y=unit(sub(B,C)),sideAxis=hand?.palm?cross(y,tint(hand.palm,-s)):null;
    const x=sideAxis&&hypot(...sideAxis)>.001?unit(sideAxis):unit([-fore[2],-fore[6],-fore[10]]);
    skin(m,hands[i],matrix(C,x,y,cross(x,y)))
   }
   if(armsOnly)continue;
   const {heel,tilt}=seat?{heel:[s*.128,.078,-.744],tilt:.98}:
    swim?{heel:[s*(.128-.032*stride),.103+.135*stride*max(0,cos(phase)*s),-.319*s*pace],
     tilt:-.3*stride*max(0,s*cos(phase))}:foot(s,phase,crouch,stride,gait);
   const joint=at(hip,.094*s,0,seat||swim?0:-s*.021*pace*gait.forward);
   const axis=sub(joint,heel),len=hypot(...axis),h=Math.sqrt(max(.0002,.435**2-len*len/4));
   const pole=[s*(.096+.155*crouch),0,-1];
   const knee=seat?[s*.157,.372,-.424]:at(mix(heel,joint,.5),...tint(unit(cross(cross(axis,pole),axis)),h));
   skin(m,legs[i],bone(heel,knee,0,.433),bone(knee,joint,.433,.437),.433,.1);
   skin(m,shoes,matrix(heel,[1,0,0],[0,cos(tilt),sin(tilt)],[0,-sin(tilt),cos(tilt)]))
  }
 }
 window.Garment={draw,grip,foot};
})();



;// First-person tackle. All positions in metres, in the world's eye frame.
(() => {
 'use strict';
 const {PI,sin,cos,min,max,hypot}=Math, tau=PI*2;
 const rgb=v=>[(v>>16)/255,((v>>8)&255)/255,(v&255)/255];
 const dark=rgb(0x222628),silver=rgb(0xa7b0ac),gold=rgb(0xd09a50),
   cork=rgb(0xb98a56),mono=rgb(0xbfcbbf),red=rgb(0xea481e),carbon=rgb(0x263136);
 const coats={carpenter:0xb84a20,angler:0xc6872d,guide:0x993e2a,athlete:0x516a84,biologist:0x62765a};
 const shells=[0xb84621,0xd78929,0x425e5c,0x485a70,0x7d2931,0xc9bca4];
 const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
 const mix=(a,b,t)=>add(a,add(b,a,-1),t);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 const unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
 const clamp=x=>min(1,max(0,x));
 function ease(t,a,b){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}

 // The sleeve follows the actual wrist of the glove, even when the crank turns.
 function hand(m,side,at,axis,direction,radius,elbow,coat){
   const out=unit(add(direction,axis,-dot(direction,axis)));
   Garment.grip(m,{at,axis,out,radius,side});
   const wrist=add(at,out,.097),D=unit(add(elbow,wrist,-1));
   const X=unit(cross(D,axis)),Y=cross(D,X);
   let prev;
   for(const [d,w,col,k] of [
     [-.011,.032,dark,17],[.008,.043,dark,17],[.026,.044,dark,17],
     [.028,.058,coat,13],[.036,.06,coat,13],[.041,.058,dark,16],[.052,.058,dark,16],
     [.057,.062,coat,13],[.07,.067,coat,13],[.083,.064,coat,13],
     [.102,.073,coat,13],[.141,.071,coat,13],[.21,.081,coat,13],[.43,.098,coat,13]
   ]){
     const row=[];
     for(let j=0;j<=16;j++){
       const a=tau*j/16,n=add(add([0,0,0],X,cos(a)),Y,sin(a));
       const fold=k===13?sin(5*a+11*d)*sin(72*d+a):0;
       row.push([add(add(wrist,D,d+.005*fold),n,w+.004*fold),n,col,k,[j/16,d]]);
       if(prev&&j){
         const a=prev[j-1],b=prev[j],c=row[j],e=row[j-1];
         for(const v of [a,b,c,a,c,e])m.v(...v)
       }
     }
     prev=row
   }
 }

 // Brief water crowns, ballistic spray and expanding broken wavelets.
 function splash(m,g,o,age,size){
   if(age<0||age>.91)return;
   const p=(a,d,h)=>[o[0]+d*cos(a),h,o[2]+d*sin(a)];
   for(let j=0;j<23;j++){
     const angle=2.39996*j,t=age-.005*(j%6);
     const h=t*((1.43+sin(7*j)*.84)*size-4.9*t);
     if(h<0||t<0)continue;
     const v=.52+.27*cos(4*j),q=p(angle,.04+v*t*size,h+.01);
     m.pole(q,p(angle,.04+v*(t-.024)*size,h+.012-.021*(1.43*size-9.8*t)),.007*size,.002,mono,4,8)
   }
   if(!g)return;
   for(const delay of [0,.13]){
     const t=age-delay;if(t<0)continue;
     const r=.05+t*.69*size,alpha=.66*(1-ease(t,.05,.8));
     const n=[0,1,0],col=[.89,.92,.84],uv=[alpha,0];
     for(let i=0;i<32;i++){
       const a=tau*i/32,b=tau*(i+1)/32;
       if(sin(i*11+r*5)<-.77)continue;
       const A=p(a,r,.017),B=p(b,r,.017),C=p(b,r+.008,.017),D=p(a,r+.022*size,.017);
       for(const v of [A,B,C,A,C,D])g.v(v,n,col,11,uv)
     }
   }
 }

 // Reuse the same animated fish mesh in the water and in hand. The model's
 // local +Z runs from the snout to the tail, +Y points to the dorsal fin.
 function present(m,center,tail,dorsal,t,strength,close,kind){
   const x=unit(cross(dorsal,tail)),y=cross(tail,x);
   const rotate=([a,b,c])=>[a*x[0]+b*y[0]+c*tail[0],a*x[1]+b*y[1]+c*tail[1],a*x[2]+b*y[2]+c*tail[2]];
   const fish=Object.create(m);
   fish.v=(p,n,c,k,uv)=>{
     // Wet skin catches the sky even on the shaded side of the lake.
     if(k!==8){
       const rim=max(0,n[1])**4,gloss=max(0,.94*-n[0]+.341*n[1])**18;
       const light=.108*rim+.096*gloss;
       c=[1.26*c[0]+light,1.17*c[1]+light,1.08*c[2]+light];
     }
     m.v(add(center,rotate(p)),rotate(n),c,k,uv)
   };
   const length=Shoals.lengths[kind];
   Shoals.model(fish,kind,{time:t,moving:strength,close});
   return add(add(center,tail,-.5*length),y,(kind==='bass'?.009:-.02)*length)
 }


 function draw(m,ghost,camera,rod,opts={}){
   const {eye,side:X,up:Y,front:Z}=camera;
   const vector=(x,y,z)=>[X[0]*x+Y[0]*y+Z[0]*z,X[1]*x+Y[1]*y+Z[1]*z,X[2]*x+Y[2]*y+Z[2]*z];
   const cam=(x,y,z)=>add(eye,vector(x,y,z));
   // Face the filament to the eye. Subpixel cylinders turn into a dashed
   // line at distance, particularly on the lower render scales.
   const half=1/((window.innerHeight||900)*(camera.fov||1.56));
   function filament(a,b,alpha){
     if(!ghost)return m.pole(a,b,.00066,.00066,mono,4);
     const axis=unit(cross(add(a,eye,-1),add(b,a,-1)));
     const ra=max(.00052,half*dot(add(a,eye,-1),Z)*2);
     const rb=max(.00052,half*dot(add(b,eye,-1),Z)*2);
     const A=add(a,axis,ra),B=add(b,axis,rb),C=add(b,axis,-rb),D=add(a,axis,-ra),uv=[alpha,0];
     for(const v of [A,B,C,A,C,D])ghost.v(v,Y,mono,11,uv)
   }
   const t=opts.time||0,s=rod.elapsed||0,phase=rod.phase;
   const cast=phase==='cast',reel=phase==='reel',show=phase==='show',miss=phase==='miss';
   const ready=phase==='wait'&&rod.ready,coat=rgb(shells[opts.look?.coat]||coats[opts.job]||coats.carpenter);
   const back=cast&&!rod.ice?ease(s,0,.23)-ease(s,.23,.46):0;
   const flick=cast&&!rod.ice?ease(s,.28,.51)-ease(s,.52,1.12):0;
   const hook=reel||miss?ease(s,0,.17)-ease(s,.18,.59):0;
   const pull=reel?ease(s,0,.25)-ease(s,1.72,2.39):0;
   const lift=show?1:reel?ease(s,1.7,2.6):0;
   const drawIn=cast?1-ease(s,0,.26):0;
   const exit=show?ease(s,2.47,2.95):miss?ease(s,.62,.9):0;
   const jerk=ready?.5+.5*sin(23*t):pull*(.55+.3*sin(19*t)+.15*sin(11*t));
   const wind=miss?clamp((s-.09)*2):reel?min(4,max(0,(s-.09)*2)):0;
   const origin=cam(.156+.148*lift+.066*back,-.118+.01*sin(2*t)+.106*hook+.07*back-.077*flick-.44*exit-.46*drawIn,
                    .465-.081*back+.138*flick+.02*lift);
   const angle=.363+1.12*back-.41*flick+.51*hook+.191*pull+.35*lift-.41*exit-.39*drawIn;
   const axis=unit(vector(-.065+.13*lift,sin(angle),cos(angle)));
   const U=unit(cross(X,axis)),R=unit(cross(axis,U));
   const at=(x,y,z)=>add(add(add(origin,R,x),U,y),axis,z);
   const bend=.048+.17*flick+.13*jerk+.24*pull+.14*hook+.12*sin(t*21)*flick;
   const shaft=u=>at(.039*jerk*u*u,-bend*u*u*u,(rod.ice?1.19:1.82)*u);
   function spindle(x,y,z,a,r,h,c,k=18,n=12){m.pole(at(x,y,z),at(x,y,a),r,h,c,n,k)}
   spindle(0,0,-.233,.105,.022,.017,cork,15);
   spindle(0,0,-.244,-.23,.021,.024,dark,15);
   for(const z of [-.219,-.111,-.102,-.094,.062,.09])spindle(0,0,z,z+.004,.022,.022,z===.09?gold:dark);
   spindle(0,0,.103,.154,.018,.011,dark,16);
   spindle(0,0,.143,.15,.013,.013,gold);
   // Spinning reel with a moving bail wire, oscillating spool and left crank.
   const axle=at(0,-.102,.071),angleR=wind*tau+1.12;
   m.pole(at(0,-.01,.069),axle,.006,.012,silver,8,18);
   spindle(0,-.102,.038,.107,.019,.033,carbon);
   spindle(0,-.102,.048,.053,.023,.024,gold);
   spindle(0,-.102,.095,.11,.035,.035,dark);
   const spool=.114+.004*sin(angleR*1.5);
   spindle(0,-.102,.108,spool+.034,.024,.024,mono,16);
   for(const z of [spool,spool+.028,spool+.034])spindle(0,-.102,z,z+.004,.03,.03,gold);
   spindle(0,-.102,spool+.038,spool+.049,.017,.009,dark);
   const a=angleR*3;
   const bail=u=>at(.038*cos(u)*cos(a),-.102+.038*cos(u)*sin(a),.104+.065*sin(u));
   for(let i=1;i<=12;i++)m.pole(bail((i-1)*PI/12),bail(i*PI/12),.0019,.0019,silver,5,18);
   const crank=at(-.045,-.102,.071),handle=at(-.069,-.102+.049*sin(angleR),.071-.049*cos(angleR));
   m.pole(add(axle,R,.028),crank,.018,.011,gold,10,18);
   m.pole(crank,handle,.008,.006,silver,8,18);
   const knob=add(handle,R,-.054);
   m.pole(handle,add(handle,R,-.107),.013,.016,dark,12,15);
   hand(m,1,origin,axis,vector(.81,-.57,-.35),.019,cam(.385,-.38,.053),coat);

   let prev=bail(PI/2);
   for(let i=1;i<=20;i++){
     const u=i/20,r=.0096-.0074*u,pt=shaft(u);
     m.pole(shaft(u-.05),pt,r+.00037,r,carbon,7,18);
     if([4,8,11,14,16,18,20].includes(i)){
       const l=.018-.014*u;
       for(const d of [.002,.01])m.pole(shaft(u-d),shaft(u-d+.002),r+.0008,r+.0008,d<.005?gold:red,7,18);
       const guide=add(pt,U,-1.54*l),loop=b=>add(add(guide,R,l*cos(b)),U,l*sin(b));
       m.pole(pt,loop(PI/2),.0015,.0015,silver,4,18);
       for(let j=1;j<=7;j++)m.pole(loop(tau*(j-1)/7),loop(tau*j/7),.0012,.0012,silver,4,18);
       filament(prev,guide,.35);prev=guide
     }
   }
   if(phase==='idle')return;
   const q=[rod.q.x,0,rod.q.z],tip=prev;
   let bob=add(q,[0,1,0],.026+.018*sin(t*5)-.084*jerk);
   if(cast){
     const u=clamp((s-.35)/.62);
     bob=mix(add(tip,[0,-.41,0]),bob,u);
     bob[1]+=(rod.ice?.06:.79)*4*u*(1-u)
   }
   if(cast||phase==='wait')splash(m,ghost,q,(rod.t??s)-.97,.75);
   if(ready)splash(m,ghost,q,rod.t-rod.wait,.49);
   if(miss){
     const u=ease(s,.02,.71);
     bob=mix(bob,add(tip,[0,-.52,0]),u);
     bob[1]+=.54*sin(PI*u);
     splash(m,ghost,q,s-.12,.64)
   }
   let left=knob,leftAxis=add([0,0,0],R,-1),leftOut=vector(0,-.95,.25+.18*sin(angleR)),radius=.015;
   if(reel||show){
     const elapsed=show?2.6+s:s;
     const near=cam(-.1,0,2.42);
     near[1]=0;
     const drag=u=>rod.ice?q.slice():add(mix(q,near,ease(u,0,1.91)),X,.24*sin(8*u)*sin(PI*clamp(u/1.91)));
     const leap=u=>sin(PI*clamp((elapsed-u)/.48));
     const jumping=rod.ice?-.11+.19*leap(1.54):.35*leap(.24)+.43*leap(.99);
     let center=drag(elapsed);
     center[1]+=.026+jumping+.034*sin(20*t);
     for(const start of [.24,.72,.99,1.47,1.85])splash(m,ghost,drag(start),elapsed-start,start===1.47?1.1:.83);
     const landing=ease(elapsed,1.78,2.6);
     const kind=rod.kind||'perch';
     const presented=cam(.01+.008*sin(t*2),-.009+.009*sin(t*2.6)-.54*exit,(kind==='pike'?.534:.436)+.025*cos(t*2));
     center=mix(center,presented,landing);
     center[1]+=.295*sin(PI*landing);
     const tail=unit(vector(1,-.08+.076*sin(t*4)+.49*jumping,.11*sin(t*3.5)+.52*(1-landing)));
     const lip=present(m,center,tail,Y,t,1-.9*landing+.18*sin(t*8),landing>.09,kind);
     const reach=ease(elapsed,2.14,2.58);
     left=mix(left,add(add(center,tail,kind==='pike'?-.013:-.006),Y,kind==='bass'?-.05:-.037),reach);
     left=add(left,Y,-.093*sin(reach*PI));
     leftAxis=unit(mix(leftAxis,add([0,0,0],tail,-1),reach));
     leftOut=mix(leftOut,vector(0,-.85,.53),reach);
     radius=.015+.003*Math.round(4*reach);
     bob=lip;
   }else{
     m.oval(bob,[.032,.052,.032],red,10,6,8);
     m.pole(add(bob,[0,.015,0]),add(bob,[0,.025,0]),.032,.03,mono,10,8);
     m.pole(add(bob,[0,.04,0]),add(bob,[0,.094,0]),.008,.007,red,7,8);
   }
   hand(m,-1,left,leftAxis,leftOut,radius,cam(-.273,-.42,.084),coat);
   // The monofilament stays taut during retrieval, then goes slack in hand.
   const slack=.064+.16*lift+(ready||reel?0:.14);
   for(let i=1;i<=15;i++){
     const u=i/15,pt=mix(tip,bob,u);
     pt[1]-=slack*4*u*(1-u);
     filament(prev,pt,.29-.16*lift);
     prev=pt
   }
 }
 window.Fishing={draw,hand,splash,coat:opts=>rgb(shells[opts.look?.coat]||coats[opts.job]||coats.carpenter)};
})();



;// All layers use the same local space in the studio, canoe and walk cycles.
(()=>{
 'use strict';
 const {sin,cos,abs,pow,exp,min,max,PI,hypot}=Math;
 const clamp=v=>min(1,max(0,v));
 const soft=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
 const gaussian=x=>exp(-x*x);
 const tint=(a,s)=>a.map(x=>x*s);
 const lerp=(a,b,v)=>a.map((x,i)=>x+(b[i]-x)*v);
 const plus=(p,n,k)=>p.map((x,i)=>x+n[i]*k);
 const unit=a=>tint(a,1/max(.00001,hypot(...a)));
 const tones=[[1.08,1.09,1.07],[.99,.935,.894],[.874,.785,.708],[.72,.575,.518],[.506,.418,.381]];
 function draw(m,look,hair,fine){
  let seed=3917;
  function rand(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  const {count,data}=window.HeadMesh,hat=look.hat??0,beard=look.beard??1,skin=tones[look.skin??1]||tones[1];
  const jaw=((look.jaw??50)-50)*.02,nose=((look.nose??50)-50)*.02,brow=((look.brow??50)-50)*.02;
  const verts=[],stubble=beard===1,roots=[],forehead=[];
  const emit=a=>m.v(a.p,a.n,a.c,a.k,a.uv);
  function grid(rows,cols,make,kind){
   let prev;
   for(let j=0;j<=rows;j++){
    const row=[];
    for(let i=0;i<=cols;i++){
     const [p,n,c,u,v]=make(i/cols,j/rows,j);
     const pt={p,n,c,k:kind,uv:[u,v]};row.push(pt);
     if(i&&j){
      emit(prev[i-1]);emit(prev[i]);emit(pt);
      emit(prev[i-1]);emit(pt);emit(row[i-1])
     }
    }
    prev=row
   }
  }
  for(let i=0;i<count;i++){
   const j=i*8,x=data[j]/32767,y=data[j+1]/32767,z=data[j+2]/32767,w=abs(x);
   const jawWeight=gaussian((y+.188)/.204)*soft(z,.03,.34);
   const bridge=gaussian(x/.106)*gaussian((y-.103)/.141)*soft(z,.46,.59);
   const eyes=gaussian((y-.32)/.119)*gaussian((w-.195)/.115)*soft(z,.28,.46);
   const p=[-.193*x*(1+.194*jawWeight*jaw),.643+.186*y+.0091*brow*eyes*(w-.13)*7,.014-.19*z-.0104*nose*bridge];
   const n=[-data[j+3]/32767,data[j+4]/32767,-data[j+5]/32767];
   const uv=[data[j+6]/32767,data[j+7]/32767];
   const sides=soft(y,-.03,.236)*soft(w,.269,.346)*soft(z,.08,.164)*soft(z,.37,.18);
   const whiskers=soft(y,.019,-.011)*soft(y,-.065,-.04)*soft(w,.173,.108)*soft(w,.001,.023);
   const edge=-.192+.095*soft(w,.025,.178)+.244*soft(w,.135,.348);
   const mask=beard?max(sides,soft(z,.15,.286)*max(whiskers,soft(y,edge+.027,edge-.026))):0;
   const ao=.71+.29*soft(y,-.41,-.132);
   let c=tint(skin,ao);
   if(mask>.001)c=lerp(c,tint(hair,1.31),mask*(stubble?.46:.93));
   const pt={p,n,c,k:12,uv,mask};
   verts.push(pt)
  }
  for(let j=count*8;j<data.length;j+=3){
   const a=verts[data[j]],b=verts[data[j+1]],c=verts[data[j+2]];
   if(!fine&&hat===0&&a.p[2]>.048&&b.p[2]>.048&&c.p[2]>.048)continue;
   emit(a);emit(b);emit(c);
   if(fine&&a.p[1]>.68&&a.p[1]<.74&&a.p[2]<-.039)forehead.push([a.p,b.p,c.p]);
   if(beard&&a.mask>.12&&fine)for(let z=0;z<(stubble?2:6);z++){
    const u=rand(),v=rand()*(1-u),base=a.p.map((x,i)=>x*(1-u-v)+b.p[i]*u+c.p[i]*v);
    roots.push([base,a.n,a.mask])
   }
  }
  // Hair ribbons have a curved profile and taper at the end. Their U axis
  // follows the width, so anisotropic highlights stay put during rotation.
  function lock(path,width,colour,steps){
   grid(steps,1,(u,t)=>{
    const [center,direction,n]=path(t);
    const w=width*(1-.96*pow(t,1.86))*(steps>3?.12+.88*soft(t,0,.25):1);
    return [plus(center,direction,(u-.5)*w),unit(plus(n,direction,(u-.5)*.65)),colour,u,t]
   },19)
  }
  if(fine){
   // Project brows and highlights onto the deformed surface so they follow
   // the eye tilt slider, even around the temples.
   function surface(x,y){
    let z=0;
    for(const [a,b,c] of forehead){
     const dx=x-a[0],dy=y-a[1],u=b[0]-a[0],v=b[1]-a[1],r=c[0]-a[0],s=c[1]-a[1];
     const d=u*s-r*v;if(abs(d)<1e-10)continue;
     const f=(dx*s-dy*r)/d,g=(dy*u-dx*v)/d;
     if(f>=0&&g>=0&&f+g<=1)z=min(z,a[2]+(b[2]-a[2])*f+(c[2]-a[2])*g)
    }
    return [x,y,z-.00024]
   }
   for(const s of [-1,1]){
    for(let i=0;i<158;i++){
     const t=rand(),x=.014+.037*t;
     const y=.706+.0048*sin(t*3.12)-.001*t+.0039*brow*(t-.36)+(.005-.0029*t)*(rand()-.5);
     const p=surface(s*x,y),q=surface(s*(x+.003+rand()*.003),y+.003*(1-1.5*t)+.001*rand());
     const color=tint(lerp(hair,[.303,.19,.127],.43),.74+.48*rand());
     lock(u=>[plus(lerp(p,q,u),[0,1,-1],.00054*sin(u*PI)),[0,1,0],[0,0,-1]],.00054,color,2)
    }
    const x=s*.0355+.0015,y=.6972+.0028*brow;
    const p=surface(x,y);
    m.oval(p,[.00077,.00059,.00039],[1.48,1.35,1.14],8,4);
    m.oval(surface(x-.0026,y-.0021),[.00045,.0003,.00023],[.72,.84,.95],6,3);
   }
  }
  for(const [base,n,w] of roots){
   const s=base[0]<0?-1:1,mustache=base[1]>.631&&abs(base[0])<.031;
   const len=(stubble?.0026:mustache?.009:.016)*(.42+.79*rand())*w;
   const dir=unit([-n[2],0,n[0]]),dx=(mustache?s*.58:-s*.13)+.42*(rand()-.5);
   const shade=tint(hair,.74+rand()*.85);
   lock(t=>{
    const p=plus(base,n,len*(.43*t+.16*sin(t*PI))-.0002);
    p[0]+=len*dx*t;p[1]-=len*t*(mustache?.54:1);
    return [p,dir,n]
   },stubble?.00038:.00088,shade,stubble?1:3)
  }
  const wool=hat===1,long=hat===3;
  const scalp=(a,b,depth=0)=>{
   const d=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)],n=unit([d[0]*1.15,d[1],d[2]*.87]);
   const r=.004*max(0,cos(a)*sin(2*b))+.0013*cos(a*7+2*b)+.006*soft(cos(a),0,-.79);
   const p=[.083*d[0],.724+(hat<2?.095:.1)*d[1],.006+.106*d[2]];
   if(hat>=2)p[1]+=.0037*soft(d[1],.61,1);
   // The crown is compressed under the hood. Side locks remain visible.
   const loft=hat===0?min(.006,depth+r):depth+r;
   return [plus(p,n,loft),n]
  };
  const hairline=a=>{
    const f=cos(a);
    return -.53+.894*soft(f,.24,.93)-.28*soft(f,.13,-.55)+.19*gaussian((f+.05)/.24)+.046*cos(5*a+.6)+.032*sin(8*a)+.016*sin(19*a)
  };
  grid(fine?12:7,fine?60:28,(u,t)=>{
   const a=u*2*PI,b=hairline(a)*(1-t)+1.571*t;
   const [p,n]=scalp(a,b,(wool?-.001:.002)-.007*max(0,1-9*t));
   return [p,n,tint(hair,.74+.20*t),u*18,1-t]
  },19);
  const locks=fine?315:94;
  for(let i=0;i<locks;i++){
   const a=2*PI*i/locks+rand()*.03,start=hairline(a);
   const front=soft(cos(a),.24,.95),part=sin(a+.32)>0?1:-1;
   if(wool&&start>-.25)continue;
   const b=start+rand()*(i%3===0?.92:.11),length=(.38+rand()*.73)*(1+.52*front);
   const depth=(.002+rand()*.005)*(wool?.52:1);
   const shift=(.14+.34*rand())*(long?part:1);
   const flyaway=fine&&i%5===0;
   const rootsink=.011+rand()*.008;
   lock(t=>{
    const f=a+shift*t,lat=b-.073+length*t;
    const lift=.0015+depth+(.004+.009*front)*sin(PI*t)*(flyaway?1.58:1);
    const [p,n]=scalp(f,lat,wool?-.002:lift-rootsink*max(0,1-5*t));
    return [p,[cos(f),0,sin(f)],n]
   },flyaway?.0011:(fine?.0054:.013)*(.61+rand()),tint(hair,.7+rand()*.71),fine?7:4)
  }
  if(!wool){
   // Short side-swept locks break up the hairline against the temples.
   const nrows=fine?325:69;
   for(let i=0;i<nrows;i++){
    const a=2.53*(i/nrows-.5),b=hairline(a);
    const tail=(.026+rand()*.178)*(long?.55:1);
    const drift=(.077+.231*rand())*(long?(a<-.3?-1:1):1);
    const height=.002+rand()*.0055;
    lock(t=>{
      const f=a+drift*t;
      const [p,n]=scalp(f,b+.24*(1-t)-tail*t,height+.004*sin(PI*t)-.003*t*t);
      return [p,[cos(f),0,sin(f)],n]
    },(i%3?.0014:.0036)*(.61+rand()),tint(hair,.67+.61*rand()),fine?5:3)
   }
  }
  if(long){
   const N=fine?315:79;
   for(let i=0;i<N;i++){
    const a=1.13+4.02*i/N,b=.66+rand()*.31,s=sin(a),c=cos(a);
    const len=.198+.082*rand(),thick=.006+.017*rand(),wave=rand()*5;
    lock(t=>{
     const f=min(1,t*2.0),y=b*(1-f);
     const [p]=scalp(a,y,thick*(.22+f));
     const fall=soft(t,.25,1);
     p[0]+=fall*(s*.038+.014*sin(9*t+wave));
     p[1]-=fall*len*.69;
     p[2]+=fall*(-.022-.043*c)+.009*sin(t*7+wave)*f;
     return [p,[c,0,s],unit([s,-.19+cos(t*3)*.21,-c])]
    },i%5?(fine?.0055:.01)+rand()*.01:.0009,tint(hair,.66+.74*rand()),fine?12:7)
   }
  }
  if(wool){
   const rows=[[.713,.094,.119,.61],[.717,.101,.125,1],[.726,.103,.127,1.14],[.762,.102,.126,.91],[.766,.099,.124,1.02],[.769,.095,.119,.66],[.776,.095,.116,.91],[.795,.086,.107,1],[.817,.072,.087,.97],[.835,.046,.061,.91],[.843,.024,.04,.82],[.841,.001,.001,.69]];
   grid(rows.length-1,fine?88:38,(u,t,j)=>{
    const a=u*PI*2,[y,x,z,tone]=rows[j],f=.0015*sin(11*a+2*t)+.001*cos(8*a-6*t);
    const p=[(x+f)*sin(a),y+.009*cos(a)*(1-t)+f,.008+.014*t-(z+f)*cos(a)];
    return [p,unit([sin(a),j===0?-.7:j<6?.02:pow(t,4)*3,-cos(a)]),tint([.252,.269,.232],tone),2.68*u,y*4]
   },17);
   m.quad([.009,.732,-.121],[.043,.732,-.113],[.043,.753,-.113],[.009,.753,-.121],[.46,.266,.15],15);
   m.tri([.014,.737,-.121],[.038,.737,-.116],[.026,.749,-.119],[.78,.58,.38])
  }
 }
 window.Portrait={draw}
})();



;// Authored in metres, looking towards local -Z. Shared between both camera
// positions and the reflection pass. Time is continuous, including at rest.
(() => {
  'use strict';
  const {cos,sin,PI,hypot,min,max,abs,sqrt}=Math;
  const TAU=2*PI, sides=[-1,1];
  const hex=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
  const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const at=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const coal=hex(0x252622), black=hex(0x171c1d), web=hex(0x494538), leather=hex(0x735138);
  const trousers=hex(0x424348), duck=hex(0x686145), brass=hex(0xd69d50), steel=hex(0x9ca9a2);
  const cedar=hex(0x9e5c35), ash=hex(0xc88d54), line=hex(0xcebc92), rubber=hex(0x292727);
  const visor=hex(0x312c29), mitt=hex(0x583e30), canvas=hex(0x786e50);
  const parka={carpenter:hex(0xb84a20),angler:hex(0xc6872d),guide:hex(0x993e2a),
    athlete:hex(0x516a84),biologist:hex(0x62765a)};
  const circles=new Map();
  function ring(n) {
    if (!circles.has(n)) circles.set(n,Array.from({length:n},(_,i)=>[cos(TAU*i/n),sin(TAU*i/n)]));
    return circles.get(n);
  }

  function stroke(time,moving) {
    const cycle=time*3.95,pull=moving*sin(cycle);
    const top=[-.082+.075*pull,.887+.083*moving*cos(cycle),-.417+.072*pull];
    const tip=[.727+.23*moving*max(0,-cos(cycle)),-.213+.392*moving*max(0,-cos(cycle)),-.34+.465*pull];
    return [top,tip];
  }
  // Static high-detail forms get built once per loadout. Pose them as a unit
  // with the breathing and torso sway without rebuilding every ring per frame.
  const pieces=new Map();
  function bodyPart(key,m,q,create){
    if(!m.v){create(m,q);return}
    let a=pieces.get(key);
    if(!a){
      const part=new Mesh();create(part,(x,y,z)=>[x,y,z]);
      a=new Float32Array(part.a.length);
      for(let i=0;i<a.length;i++)a[i]=part.a[i];
      if(pieces.size>=4)pieces.delete(pieces.keys().next().value);
      pieces.set(key,a)
    }
    const zero=q(0,0,0),X=q(1,0,0),Y=q(0,1,0),Z=q(0,0,1);
    for(let k=0;k<3;k++){X[k]-=zero[k];Y[k]-=zero[k];Z[k]-=zero[k]}
    const pos=[0,0,0],normal=[0,0,0],col=[0,0,0],uv=[0,0];
    for(let i=0;i<a.length;i+=12){
      const x=a[i],y=a[i+1],z=a[i+2];
      for(let k=0;k<3;k++){
        pos[k]=zero[k]+x*X[k]+y*Y[k]+z*Z[k];
        normal[k]=a[i+3]*X[k]+a[i+4]*Y[k]+a[i+5]*Z[k];col[k]=a[i+k+6]
      }
      uv[0]=a[i+9];uv[1]=a[i+10];m.v(pos,normal,col,a[i+11],uv)
    }
  }
  const locks=[0x29221d,0x5f3925,0x864226,0xb78a52,0x837c74].map(hex);
  const shells=[0xb84621,0xd78929,0x425e5c,0x485a70,0x7d2931,0xc9bca4].map(hex);
  const norm=(x,y,z)=>{let a=1/max(.000001,hypot(x,y,z));return[x*a,y*a,z*a]};
  function trail(m,pts,r,col,n=4){
    for(let i=1;i<pts.length;i++)m.pole(pts[i-1],pts[i],r,r,col,n)
  }
  function face(m,q,coat,look,fine){
    Portrait.draw(m,look,locks[look.hair??0]||locks[0],fine);
    if((look.hat??0)!==0)return;
    const model=(x,y,z)=>q(x,y,z+(y-.68)*.1+.021);
    // Hood is open at the front, never a solid ellipsoid across the face.
    const hood=[
      [.516,.147,.151,.003,.19],[.558,.141,.159,.004,.30],[.612,.125,.157,.001,.61],
      [.682,.114,.157,-.002,.77],[.727,.11,.158,-.004,.71],[.767,.108,.171,-.008,.58],
      [.783,.102,.169,-.01,.001],[.814,.092,.14,-.007,0],[.844,.062,.086,0,0],[.859,.00001,.00001,0,0]
    ];
    let prev,prevNorm;
    const edge=[],seam=[],count=fine?46:22;
    for(let j=0;j<hood.length;j++){
      let [y,w,r,z,angle]=hood[j],row=[],N=[];
      for(let i=0;i<=count;i++){
        let a=angle+(TAU-2*angle)*i/count,fold=(.0036*sin(a*7+j*.8)+.0016*cos(13*a+j*1.7))*(j===9?0:1);
        const v=model((w+fold)*sin(a),y-(j===9?0:.0036)*cos(4*a+j*.7),z-(r+fold)*cos(a));
        row.push(v);
        const slope=[.18,.14,.27,.04,.02,.23,.38,.75,1.69,8][j]+.13*sin(a*7+j*.8);
        N.push(norm(sin(a),slope,-cos(a)));
        if(i&&prev){
          const color=tint(coat,.94+.035*sin(i*1.36+j*1.45));
          const pt=(p,n,ix,jy)=>m.v(p,n,color,13,[ix/count*2.7,jy*.18]);
          pt(prev[i-1],prevNorm[i-1],i-1,j-1);pt(prev[i],prevNorm[i],i,j-1);pt(v,N[i],i,j);
          pt(prev[i-1],prevNorm[i-1],i-1,j-1);pt(v,N[i],i,j);pt(row[i-1],N[i-1],i-1,j);

        }
      }
      if(j<=6)edge.push([row[0],row[count]]);
      seam.push(at(row[count/2],0,0,.001));prev=row;prevNorm=N
    }
    for(let i=0;i<2;i++){
      const path=edge.map(e=>e[i]);
      for(let j=1;j<path.length;j++){
        let a=path[j-1],b=path[j];
        const deep=j=>model(i?-.057:.057,edge[j][i][1]-q(0,0,0)[1],.041);
        m.quad(a,b,deep(j),deep(j-1),tint(coat,.16));
      }
      trail(m,path,.008,tint(coat,.53),6);
      trail(m,path.map(a=>at(a,0,.001,-.007)),.0035,tint(coat,1.09),5)
    }
    trail(m,seam,.0027,tint(coat,.73))
  }
  // Orthonormal frames keep the coat, shoulder straps and pack rigid through
  // a stride. Projecting the three axes also lets cached normals turn with it.
  function frame(anchor,yaw,lean,roll,pivot=0){
    const c=cos(yaw),s=sin(yaw),u=cos(lean),v=sin(lean),a=cos(roll),b=sin(roll);
    return (x,y,z)=>{
      const right=a*x-b*(y-pivot),up=b*x+a*(y-pivot),back=u*z-v*up;
      return anchor(c*right-s*back,pivot+u*up+v*z,s*right+c*back)
    }
  }
  function player(mesh,o={}) {
    const t=o.time||0, move=min(1,o.moving||0),seat=!!o.aboard, swim=o.swim&&!seat;
    const strain=!seat&&!swim&&!o.action&&o.strain?.available?o.strain:null;
    const fall=strain?.fall||0,chill=strain?.shiver||0;
    const crouch=seat||swim||o.action?.hip?0:max(o.crouch||0,fall);
    const phase=swim?t*4.8:(o.gait??t*10.25),step=o.stride||{};
    const ground=!seat&&!swim&&!o.action?.hip;
    const run=ground?min(1,max(0,step.run??+!!o.sprint)):0;
    const jump=ground?min(1,max(0,(o.jump||0)*2.25)):0;
    const stride=seat?0:swim?move:ground?min(1,step.weight??(move>0?1:0))*(1-jump):0;
    const forward=step.forward??1,side=step.side||0,pace=sin(phase)*stride;
    const gait={run,jump,forward,side,stance:step.stance??(.56-.20*run+.06*crouch),
      length:step.length??(.76+.42*run-.24*crouch),height:ground?o.footHeight:null};
    const look=o.look||{},color=shells[look.coat]||parka[o.job]||parka.carpenter;
    const bulk=((look.build??50)-50)*.0028;
    const spread=.942+bulk+((o.stats?.[0]??2)-2)*.042;
    const strong=.007*((o.stats?.[1]??2)-2)+bulk*.042;
    const action=!swim&&!seat&&o.action;
    // Walking peaks at mid-stance. Running compresses on support and lifts
    // between contacts. Both are driven by distance, not animation time.
    const support=-cos(phase)*stride;
    const walkY=-.023+.024*cos(2*phase-.34);
    const runY=-.055+.061*cos(2*phase-1.96);
    const bob=stride*((walkY+(runY-walkY)*run)*(1-crouch)+.011*cos(2*phase)*crouch);
    const hip=action?.hip||[support*(.029-.013*run)+.057*fall,seat?.338:.938-.432*crouch+bob-.107*fall,.135*crouch];
    const lift=.0026*sin(t*2.32)+.001*cos(t*1.48)+.006*chill+(strain?.weak||0)*.007*(strain?.pant||0);
    const lean=action?.lean??(seat?.09:.126+.43*crouch+.122*stride*run*forward+.06*jump+
      (strain?.stoop||0)*(1-fall)+.46*fall+.014*chill);
    const yaw=pace*forward*(.118+.052*run)*(1-.52*crouch);
    const roll=support*(.031+.009*run)-side*stride*(.076+.064*run)+.006*sin(t*1.2)+.019*chill-.15*fall;
    const q=frame((x,y,z)=>[x+hip[0],y+hip[1]+lift,z+hip[2]],yaw,lean,roll);
    let m=mesh;
    if(swim) {
      const turn=p=>[p[0],1.64+.04*sin(phase)+(p[1]-1.64)*.15+(p[2]+.10)*.989,-(p[1]-1.64)*.989+(p[2]+.10)*.15];
      m={quad:(a,b,c,d,col)=>mesh.quad(turn(a),turn(b),turn(c),turn(d),col),
         tri:(a,b,c,col)=>mesh.tri(turn(a),turn(b),turn(c),col),
         oval:(p,r,c,s,j)=>mesh.oval(turn(p),[r[0],r[2],r[1]],c,s,j),
         pole:(a,b,...args)=>mesh.pole(turn(a),turn(b),...args)};
      if(mesh.v)m.v=(p,n,c,k,uv)=>mesh.v(turn(p),[n[0],.15*n[1]+.989*n[2],.15*n[2]-.989*n[1]],c,k,uv);
    }
    Garment.draw(m,{q,t,move,phase,seat,swim,pace,bulk,spread,strong,color,stroke,preview:!!o.preview,hip,stride,gait,armsOnly:o.armsOnly,action,crouch,strain});
    if(o.armsOnly)return;
    const identity=JSON.stringify([look,color,!!o.preview]);
    // Stabilise the gaze around the collar. Studio gestures can override the
    // gaze independently of shoulder movement and the two hand targets.
    const pitch=(o.headPitch||0)+.39*crouch+.088*stride*run*forward-.094*fall+.015*chill;
    const head=frame(q,(o.headYaw||0)-.84*yaw,-pitch,(o.headRoll||0)-.71*roll,.505);
    bodyPart(identity,m,head,(t,f)=>face(t,f,color,look,!!o.preview));
  }

  function paddle(m,top,tip) {
    const throat=mix(top,tip,.723), grip=at(top,0,.018,0);
    m.pole(grip,throat,.021,.016,ash,9);
    m.pole(at(grip,-.057,-.031,0),at(grip,.057,.031,0),.024,.022,cedar,8);
    const pts=[[.681,.017],[.78,.057],[.95,.078],[.991,.062],[1,.017]];
    for(const s of sides){
      let rim,spine;
      for(const [t,w] of pts){
        const p=mix(top,tip,t),r=at(p,w*s,.61*w*s,0),b=at(p,0,0,.012*(1-t));
        if(rim)m.quad(spine,rim,r,b,s>0?cedar:ash);
        rim=r;spine=b;
      }
    }
    m.pole(throat,tip,.011,.0035,ash,6);
    for(let i=0;i<3;i++) m.pole(mix(top,tip,.728+i*.013),mix(top,tip,.735+i*.013),.02,.02,web,6);
  }
  function boat(m,o={}) {
    // Rockered centreline, curved clinker planks, pale ash rails, steam-bent
    // ribs and two thwarts. No straight rectangular box under the occupant.
    const shape=(u,h)=> {
      const beam=.447*(1-u*u)+.007;
      const keel=-.116+.034*u*u+.252*u**8;
      const gunwale=.263+.074*u*u+.17*u**6+.077*u**20;
      return [beam*sin(1.63*h),keel+(gunwale-keel)*(1-cos(h*1.571)),u*2];
    };
    const planks=[.93,.87,.98,1.02,.91,.97,1.06,1.04,.95,.84].map(k=>tint(cedar,k));
    for(const s of sides) {
      let prev,rail,cove;
      for(let j=0;j<=26;j++) {
        const u=sin((j/26-.5)*PI);
        const row=Array.from({length:11},(_,i)=>shape(u,s*i*.1));
        const edge=row[10], inwale=at(edge,-s*.036,0,0), stripe=shape(u,s*.91);
        if(prev) {
          for(let k=0;k<10;k++) m.quad(prev[k],row[k],row[k+1],prev[k+1],planks[k]);
          m.quad(prev[10],rail,inwale,edge,ash);
          m.quad(prev[10],edge,at(edge,s*.004,-.019,0),at(prev[10],s*.004,-.019,0),leather);
          m.quad(rail,inwale,at(inwale,0,-.019,0),at(rail,0,-.019,0),leather);
          m.quad(at(cove,s*.002,0,0),at(stripe,s*.002,0,0),at(stripe,s*.003,-.012,0),at(cove,s*.003,-.012,0),brass);
        }
        prev=row;rail=inwale;cove=stripe;
      }
      for(let j=-5;j<=5;j++) {
        const u=j*.16;
        let prev;
        for(let k=0;k<=7;k++) {
          const edge=at(shape(u,s*k/7),-s*k*.002,.018-k*.002,0);
          const a=at(edge,0,0,-.019),b=at(edge,0,0,.019);
          if(prev)m.quad(prev[0],prev[1],b,a,ash);
          prev=[a,b];
        }
      }
      // Raised breast hooks and lashed stems at bow and stern.
      const end=shape(s,1);
      for(let j=0;j<6;j++) {
        const u=s*(.81+.03*j),v=s*(.84+.03*j);
        m.quad(shape(u,1),shape(v,1),shape(v,-1),shape(u,-1),j%2?cedar:ash);
      }
      m.pole(at(end,-.008,.016,0),at(end,-.008,-.411,0),.021,.016,leather,7);
      for(let j=0;j<7;j++) {
        const u=s*(.866+j*.013);
        m.pole(at(shape(u,-1),0,.013,0),at(shape(u,1),0,.013,0),.008,.008,line,5);
      }
    }
    // Reed seat, braces, wood slats over the keel, a sealed canvas roll.
    for(let i=-3;i<=3;i++) {
      const x=i*.071,y=-.064+.007*i*i;
      m.quad([x-.032,y,-1.1],[x+.032,y,-1.1],[x+.032,y,1.1],[x-.032,y,1.1],i%2?cedar:ash);
    }
    for(const z of [-1.08,.62,1.17]){
      const p=shape(z/2,1);
      m.pole([-p[0],p[1]-.014,z],[p[0],p[1]-.014,z],.025,.025,ash,7);
    }
    for(let j=0;j<5;j++){
      const z=(j-2)*.047;
      m.quad([-.436,.226,z-.022],[.436,.226,z-.022],[.436,.226,z+.022],[-.436,.226,z+.022],j%2?ash:cedar);
    }
    for(const z of [-.142,.142])m.pole([-.427,.216,z],[.427,.216,z],.024,.024,leather,7);
    m.oval([0,.138,1.335],[.154,.146,.251],duck,10,6);
    for(const z of [1.259,1.482]) {
      const p=shape(z*.5,1);
      m.pole([-p[0],p[1],z],[p[0],p[1],z],.012,.012,web,6);
    }
    if(o.aboard || o.moving) paddle(m,...stroke(o.time||0,o.moving||0));
    else paddle(m,[.33,.216,.563],[-.26,.281,-1.33]);
  }

  const flank=hex(0xad9b42),belly=hex(0xe0cd8b),bars=hex(0x464d2f),fin=hex(0xb96026);
  // Perca flavescens. Two distinct dorsal fins, interrupted vertical bars,
  // reddish pelvic/anal fins and a forked tail. The tail bends around its root.
  function fish(m,o={}) {
    const t=(o.time||0)*10.3,strength=.006+.017*(o.moving||0);
    const backbone=z=>sin(t-z*8)*strength*((z+.14)/.28)**2;
    const P=(x,y,z)=>[x+backbone(z),y,z];
    const sections=[[-.14,.001,.003,-.008],[-.126,.01,.014,-.006],[-.105,.015,.024,-.004],
      [-.085,.021,.033,.001],[-.064,.022,.037,.003],[-.041,.023,.039,.004],
      [-.018,.022,.038,.003],[.005,.021,.036,.003],[.027,.017,.031,.002],
      [.047,.014,.026,.002],[.064,.012,.02,.001],[.082,.008,.012,0],[.102,.006,.01,0]];
    const row=sections.map(([z,w,h,y])=>ring(12).map(([x,v])=>P(w*x,v*h+y,z)));
    const scaleShades=[flank,tint(flank,.84),hex(0x69703a),hex(0x656739),tint(flank,.88),flank,
      tint(flank,1.12),belly,belly,belly,belly,tint(flank,1.08)];
    function scale(i,j){
      const [x,v]=ring(12)[j],z=i<4?(i-4)*.176:i>.7*sections.length?.29:0;
      const k=1/hypot(x,v*.65,z),c=scaleShades[j];
      if(o.close)m.v(row[i][j],[x*k,v*.65*k,z*k],c,20,[sections[i][0],v]);
      else m.v(row[i][j],[x*k,v*.65*k,z*k],i<3?tint(c,.81):c);
    }
    for(let i=1;i<row.length;i++)for(let j=0;j<12;j++){
      const k=(j+1)%12;
      if(m.v) {
        scale(i-1,j);scale(i,j);scale(i,k);
        scale(i-1,j);scale(i,k);scale(i-1,k);
      } else m.quad(row[i-1][j],row[i][j],row[i][k],row[i-1][k],i<=3?tint(scaleShades[j],.82):scaleShades[j]);
    }
    for(const s of sides) {
      if(!o.close)for(let i=4;i<11;i++){
        const [z,w,h,y]=sections[i];
        const p=(k,u)=>P(s*(w*sqrt(1-k*k)+.0017),y+h*k,z+u*(.0046+.001*cos(i))+.0019*sin(i+3*k));
        const levels=[.95,.64,.28,0,-.29,-.55+.09*(i%3)];
        for(let j=1;j<levels.length;j++){
          const a=levels[j-1],b=levels[j];
          m.quad(p(a,-1),p(a,1),p(b,j===5?.1:1),p(b,-1),bars);
        }
      }
      const e=P(s*.015,.004,-.109);
      m.oval(e,[.0028,.0065,.0065],brass,8,4);
      m.oval(at(e,s*.002,-.0005,-.0004),[.002,.004,.004],black,8,3);
      m.oval(at(e,s*.0036,.0015,-.0013),[.0006,.001,.001],line,4,3,8);
      m.tri(P(s*.002,-.007,-.14),P(s*.006,-.011,-.134),P(s*.011,-.006,-.124),bars);
      if(o.close)continue;
      m.tri(P(s*.018,-.002,-.086),P(s*.037,-.019,-.038),P(s*.022,-.016,-.076),flank);
      m.tri(P(s*.008,-.029,-.068),P(s*.016,-.053,-.038),P(s*.01,-.028,-.044),fin);
      m.tri(P(0,0,.088),P(0,s*.03,.141),P(0,0,.124),tint(flank,1.04));
      for(let i=0;i<4;i++)m.tri(P(0,0,.091),P(.0003,s*(.008+i*.005),.126+i*.004),P(.0008,s*(.01+i*.005),.128+i*.004),tint(flank,.8));
      const operculum=P(s*.022,-.003,-.083);
      m.tri(at(operculum,0,.017,.004),at(operculum,0,-.011,.004),at(operculum,-s*.003,-.017,-.002),bars);
    }
    if(o.close)return;
    for(let i=0;i<11;i++) {
      const z=-.071+i*.006;
      const a=P(0,.037,z),b=P(0,.056+.01*sin(.5+i*.34),z+.011),d=P(0,.036,z+.008);
      m.tri(a,b,d,flank);
      m.tri(b,d,P(0,b[1]-.007,z+.019),bars);
    }
    m.quad(P(0,.028,.004),P(0,.05,.017),P(0,.037,.062),P(0,.016,.052),flank);
    m.quad(P(0,-.025,.024),P(0,-.041,.039),P(0,-.029,.072),P(0,-.012,.052),fin);
  }

  // Adult American black bear. Straight nose bridge, tall rounded ears,
  // small eyes and a high rump. Fur is rooted in the same articulated mesh
  // as the body, so it follows the animal instead of sliding in world space.
  const bearDark=hex(0x252222),bearBack=hex(0x45403c),bearFlank=hex(0x37322f);
  const beard=hex(0x886044),muzzle=hex(0xba8d65),snout=hex(0x161416);
  const pawTip=hex(0x49413a),eyeRing=hex(0x201819),pupil=hex(0x100b09);
  const sat=n=>min(1,max(0,n)),soft=n=>sat(n)**2*(3-2*sat(n));
  const vec=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const plus=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
  function crossNorm(a,b) {
    const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];
    const f=1/(hypot(x,y,z)||1);
    return [f*x,f*y,f*z];
  }
  const guardHair = new Float32Array(2048);
  { let seed=78;
    for(let i=0;i<guardHair.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      guardHair[i]=seed/4294967296;
    }
  }
  // Sections sampled in p[i][j], circling around j. Use adjacent sections to
  // carry a smooth normal across both the joints and the animated neck bend.
  function coat(m,p,c,fur,detail,offset=0){
    const L=p.length,S=p[0].length,N=[],uv=[];
    let seed=offset;
    function random(){return guardHair[++seed&2047];}
    for(let i=0;i<L;i++){
      const a=p[max(0,i-1)],b=p[min(L-1,i+1)],r=p[i],n=[];
      for(let j=0;j<S;j++){
        let normal=crossNorm(vec(b[j],a[j]),vec(r[(j+1)%S],r[(j+S-1)%S]));
        if(offset && i>6) {
          const [x,y,z]=r[j];
          const body=[x*4,(y-.59)*3.55,(z-(z>0?.366:-.296))*1.22];
          normal=mix(normal,body,min(.97,(i-6)*.26));
        }
        n.push(normal);
      }
      N.push(n);
      // Texture follows longitudinal and radial coordinates in rest space.
      // Front and rear legs carry the grain vertically, independent of stride.
      const z=offset?i*.07:bearProfile[i][0];
      uv.push(ring(S).map(([u,v],j)=>offset?[z,.12*u+.1*v]:[1.48*z-.056*v,((j/S+.25)%1)*1.32+.26*u*z]));
    }
    for(let i=1;i<L;i++)for(let j=0;j<S;j++){
      const k=(j+1)%S;
      const a=p[i-1][j],b=p[i][j],d=p[i][k],e=p[i-1][k];
      const na=N[i-1][j],nb=N[i][j],nd=N[i][k],ne=N[i-1][k];
      const ca=c[i-1][j],cb=c[i][j],cd=c[i][k],ce=c[i-1][k];
      const ua=uv[i-1][j],ub=uv[i][j];
      let ud=uv[i][k],ue=uv[i-1][k];
      if(!offset&&ub[1]-ud[1]>.7){
        ud=[ud[0],ud[1]+1.32];ue=[ue[0],ue[1]+1.32]
      }
      m.v(a,na,ca,23,ua);m.v(b,nb,cb,23,ub);m.v(d,nd,cd,23,ud);
      m.v(a,na,ca,23,ua);m.v(d,nd,cd,23,ud);m.v(e,ne,ce,23,ue);
      const len=fur[i];
      if(!len||!detail||!offset&&i>=20)continue;
      const count=detail===2?(offset?2:5):1;
      for(let f=0;f<count;f++){
        // Barycentric surface anchoring. The two sides of the clump lay flat
        // against the coat, the finer tips curl down and back.
        const u=.18+.58*random(),v=.1+.79*random();
        const root=mix(mix(a,d,u),f%2?e:b,v),n=mix(mix(na,nd,u),f%2?ne:nb,v);
        const comb=[(random()-.5)*.44,-.82,offset===0?.82+random()*.32:.19];
        const tangent=crossNorm(n,comb),down=crossNorm(tangent,n);
        const width=len*(.03+random()*.053),reach=len*(.56+random()*.55);
        const center=plus(root,n,.0011);
        const left=plus(center,tangent,-width),right=plus(center,tangent,width);
        const end=plus(plus(center,down,reach),n,len*(.092+random()*.174));
        const base=tint(mix(ca,cd,u),.926+.158*random());
        m.v(left,n,base,23,ua);m.v(right,n,base,23,ue);
        m.v(end,plus(n,tangent,.082),tint(base,.78+.52*random()),23,ub);
      }
    }
  }
  // Each section is [z, centre height, width radius, height radius, guard length].
  // The last sections narrow continuously into the muzzle. Local z is negative
  // towards the nose. The pivot is inside the chest instead of at the jaw.
  const bearProfile=[
    [.629,.608,.003,.008,0],[.616,.606,.090,.115,.032],
    [.576,.604,.165,.184,.04],[.506,.602,.224,.241,.04],
    [.406,.601,.253,.279,.042],[.305,.602,.262,.289,.041],
    [.199,.60,.254,.269,.04],[.080,.592,.245,.261,.038],
    [-.047,.578,.241,.27,.042],[-.156,.572,.241,.274,.04],
    [-.265,.577,.242,.277,.045],[-.347,.587,.231,.255,.044],
    [-.421,.599,.213,.222,.048],[-.484,.602,.187,.195,.051],
    [-.544,.608,.169,.17,.044],[-.61,.627,.151,.149,.041],
    [-.676,.644,.158,.155,.035],[-.728,.659,.158,.163,.025],
    [-.776,.661,.151,.163,.019],[-.814,.648,.138,.146,.016],
    [-.841,.637,.124,.123,.012],[-.863,.626,.111,.108,.008],
    [-.898,.610,.092,.094,.006],[-.937,.588,.081,.087,.006],
    [-.974,.575,.077,.075,.005],[-1.005,.569,.069,.064,0],
    [-1.030,.568,.045,.048,0],[-1.039,.567,.006,.003,0]
  ];
  const guardLength=bearProfile.map(a=>a[4]);
  function bear(m,o={}) {
    const t=o.time||0, moving=max(0,min(1,o.moving||0)), forage=max(0,min(1,o.forage||0));
    const detail=o.distance>24?0:o.distance>11?1:2;
    const near=detail===2,ground=o.ground||(()=>0);
    const rise=ground(0,-.4),slope=(ground(0,.4)-rise)/.8;
    const cycle=t*.985, phase=cycle*TAU;
    const gait=moving*sin(phase);
    const breath=.004*sin(t*1.78);
    const drops=forage*(.966+.034*cos(t*3.06));
    const bow=1.092*drops+.018*sin(t*1.84)+.023*moving*sin(phase*2);
    const yaw=(.056+.176*drops)*sin(t*1.36)+.047*sin(t*.47)+.046*gait;
    const cp=cos(bow),sp=sin(bow),cy=cos(yaw),sy=sin(yaw);
    const ox=.023*gait,oy=.628-.037*drops+breath+.01*moving*sin(phase*2)
      +max(-.15,min(.26,(1-drops)*rise+drops*ground(0,-.66)));
    function head(x,y,z){
      if(z<-.867) z+=(-z-.867)*.234;
      const h=y-.628,v=z+.418,u=v*cp-h*sp;
      return [ox+x*cy-u*sy,oy+h*cp+v*sp,-.418+x*sy+u*cy];
    }
    function headNormal(x,y,z){
      const u=z*cp-y*sp;
      return norm(x*cy-u*sy,y*cp+z*sp,x*sy+u*cy)
    }
    // Intersect a horizontal cut through the same skull rings as the shell.
    // Lid margins and whisker roots then stay planted through every head turn.
    function cheek(y,z){
      let i=18;
      while(i<bearProfile.length-1&&bearProfile[i][0]>z)i++;
      const [a,b,w,r]=bearProfile[i-1],[c,d,v,h]=bearProfile[i],k=sat((z-a)/(c-a));
      const lat=(y-b-(d-b)*k)/(r+(h-r)*k);
      return (w+(v-w)*k)*sqrt(max(0,1-lat*lat))
    }
    // Nested rings with a common seam give curved ears, eyes and nose rims.
    function inset(res,steps,vertex){
      let prev;
      for(let i=0;i<steps;i++){
        const row=ring(res).map(([x,y])=>vertex(i,x,y));
        if(i)for(let j=0;j<res;j++){
          const k=(j+1)%res;
          for(const v of [prev[j],prev[k],row[k],row[k],row[j],prev[j]])m.v(...v)
        }
        prev=row
      }
    }
    function skin(x,y,z){
      const blend=max(0,min(1,(-z-.35)/.328));
      const px=x-.013*gait*sin(z*4.58);
      const py=y+breath+.012*moving*sin(phase*2+.93*z)+x*gait*.052+max(-.13,min(.13,rise+(z+.4)*slope));
      return blend ? mix([px,py,z],head(x,y,z),blend*blend*(3-2*blend)) : [px,py,z];
    }
    const coatPts=[],colors=[],n=near?32:detail?16:10;
    for(let i=0;i<bearProfile.length;i++){
      const [z,y,w,h]=bearProfile[i],row=[],col=[];
      for(let j=0;j<n;j++){
        const [u,v]=ring(n)[j];
        const fuzz=(guardHair[(i*37+j)&2047]-.5)*(i<17?.025:.004);
        const scapula=i>=8&&i<=12?max(0,1-abs(10-i+.67*gait*u)*.42)*abs(u):0;
        const bloat=1+fuzz+.095*scapula+(i>=5&&i<12?breath*2.2:0);
        row.push(skin(w*u*bloat,y+h*v*(1+fuzz)+scapula*gait*u*.017,z));
        let dye=v<0?mix(bearFlank,bearDark,-v):mix(bearFlank,bearBack,v);
        if(i<17)dye=tint(dye,1-.115*scapula+.082*cos(z*24+v*6.4)*abs(u));
        if(i>=19){
          const warm=soft((i-20.54)*.352+.09*v-.18*sin(3*v)-.18*u*u);
          dye=mix(dye,mix(beard,muzzle,.62+.26*v),warm);
          if(i>=23&&v<-.78)dye=tint(dye,1.29);
        }
        col.push(tint(dye,.94+guardHair[(i*211+j*9)&2047]*.12));
      }
      coatPts.push(row);colors.push(col);
    }
    coat(m,coatPts,colors,guardLength,detail);
    // Short furred tail, mostly tucked against the croup.
    const tail=skin(0,.689,.57);
    m.oval(at(tail,.009*sin(t*1.56),-.024,.046),[.049,.065,.048],bearFlank,7,4);
    for(let j=0;j<11;j++){
      const x=(j-5)*.007;
      m.tri(at(tail,x-.009,-.039,.085),at(tail,x+.009,-.034,.084),at(tail,.7*x,-.093-.009*cos(j*4),.073),bearDark);
    }
    for(const s of sides) {
      for(const rear of [false,true]){
        // Four-beat lateral sequence. The hind paw starts just ahead of the
        // forepaw on its side. The planted part covers 63% of a full stride.
        const phase=(cycle+(s>0?.5:0)+(rear?.207:0))%1;
        const airborne=max(0,(phase-.63)/.37);
        const swing=moving*sin(PI*airborne);
        const travel=(.832*.63/.985*.5)*moving*(airborne?cos(PI*airborne):2*phase/.63-1);
        const footX=s*(.131+.017*swing);
        const footZ=(rear?.341:-.341)+travel;
        const floor=ground(footX,footZ),footY=floor+.105*swing;
        const hip=skin(s*(rear?.147:.15),rear?.625:.609,rear?.332:-.326);
        const elbow=rear?.279:-.268;
        const joints=[
          [footX,footY+.002,footZ-.011,.055,rear?.108:.097],
          [footX,footY+.020,footZ-.012,.074,rear?.123:.114],
          [footX,footY+.045,footZ-.013,.078,rear?.121:.109],
          [footX,footY+.075,footZ+.001,.077,rear?.103:.087],
          [footX,footY+.126,footZ+(rear?.024:.018),.077,.083],
          [footX,footY*.8+hip[1]*.2+.074,(rear?.374:-.316)+travel*.79+.023*swing,.082,rear?.105:.102],
          [footX+s*.005,footY*.58+hip[1]*.42+.013,(rear?.348:-.302)+travel*.66,.092,rear?.133:.121],
          [footX+s*.013,footY*.38+hip[1]*.62-.01,elbow+travel*.47+.032*swing,.109,rear?.176:.144],
          [hip[0],hip[1]-.159,hip[2]+travel*.37+(rear?-.023:.028),.125,rear?.202:.168],
          [hip[0],hip[1]-.05,hip[2]+travel*.226,.125,rear?.218:.17],
          [hip[0],hip[1]+.026,hip[2]+travel*.115,.113,rear?.186:.149],
          [hip[0]*.72,hip[1]+.138,hip[2],.072,.096]
        ];
        const pts=[],dyes=[];
        for(let i=0;i<joints.length;i++){
          const [x,y,z,w,d]=joints[i],p=[],cols=[];
          for(const [u,v] of ring(near?14:detail?10:6)){
            p.push([x+w*u,y,z+d*v]);
            const occlusion=.84+.14*u*s+.042*i/12+.176*max(0,i-8)/3;
            cols.push(tint(mix(bearDark,bearFlank,min(1,.048*i*i)),occlusion));
          }
          pts.push(p);dyes.push(cols);
        }
        coat(m,pts,dyes,[0,0,0,0,.018,.021,.032,.037,.034,.032,.030,0],detail,(rear?900:420)+s*170);
        // Five toes, short recurved nail tips. Fore feet have a rounder sole.
        for(let k=-2;k<=2;k++){
          const x=footX+.026*k,y=footY+.028,z=footZ-(rear?.131:.116)+k*k*.006;
          const toe=[x,y,z],tip=[x-.005*s,y-.024,z-.022];
          if(near){
            m.oval(at(toe,0,.006,.01),[.017,.023,.022],tint(bearDark,.9+.035*k),6,4,23);
            const bend=at(toe,-.002*s,.002,-.012);
            m.pole(at(toe,0,.007,.004),bend,.007,.0048,pawTip,6);
            m.pole(bend,tip,.0048,.0007,tint(pawTip,1.26),6);
            continue
          }
          const a=at(toe,-.012,.006,.013),b=at(toe,.012,.006,.013),c=at(toe,0,.024,.019);
          m.tri(a,b,c,bearFlank);m.tri(a,b,toe,bearDark);
          m.tri(a,toe,tip,pawTip);m.tri(b,toe,tip,web);
        }
      }
      const swivel=.49+.083*sin(t*1.19+s)+.22*max(0,sin(t*.93+s*3.4))**24;
      const ex=cos(swivel),ez=sin(swivel);
      const ear=(u,v,j)=>head(s*(.106+.054*u*ex+.021*v+j*ez),.804+.075*v-.006*u,-.733+.054*u*ez-j*ex+.013*v*v);
      const shell=[[0,-.041,0,1,bearDark],[.67,-.032,.66,.85,bearFlank],[.94,-.017,.94,.38,bearBack],
        [1,-.003,1,-.13,bearFlank],[.92,.009,.48,-.72,bearBack],[.76,.014,-.24,-.93,bearBack],
        [.61,.006,-.79,-.72,bearDark],[.51,-.011,-.73,-.47,hex(0x352621)],[0,-.024,0,-1,hex(0x201b1d)]];
      inset(near?24:detail?13:7,shell.length,(i,u,v)=>{
        const [r,h,k,l,color]=shell[i],x=r*u,y=r*v;
        const curl=.009*max(0,v)*max(0,1-r)*sin(2.1*u);
        const n=headNormal(s*(k*u*ex-l*ez),k*v*.76,k*u*ez+l*ex);
        return [ear(x,y,h+curl),n,tint(color,.92+.15*v),23,[y*.081,x*.058]]
      });
      if(near)for(let k=0;k<76;k++){
        const a=k*2.4,u=cos(a),v=sin(a),r=k%2?.77:.931,l=.055+.066*guardHair[k];
        const n=headNormal(s*(u*.62+.36),v*.52,-.8),q=k%2?.014:.004;
        const dye=tint(bearBack,.84+guardHair[k+11]*.43);
        const p=ear((r+(k%2?-l:l))*u,r*v+l*v,q+.003*guardHair[k+3]);
        for(const pt of [ear(r*u-.023*v,r*v+.018*u,q),ear(r*u+.023*v,r*v-.018*u,q),p])m.v(pt,n,dye)
      }
      if(!detail)continue;
      // An almond opening in a shallow socket. The top ridge projects over the
      // cornea, with a separate lower lid, amber iris and curved wet surface.
      const blink=1-.985*soft((cos(t*1.36+.21)-.988)/.012);
      const eyeRows=[
       [.030,.022,-.002,bearFlank],[.023,.017,.002,bearFlank],
       [.017,.011,.005,hex(0x4a3328)],[.014,.009,.004,eyeRing],
       [.011,.007,.003,hex(0x191414)],[.008,.0065,.005,hex(0x512d17)],
       [.006,.0056,.006,hex(0x482309)],[.005,.0052,.0066,pupil],[0,0,.0075,pupil]];
      inset(near?22:10,eyeRows.length,(i,u,v)=>{
        const [r,h,f,dye]=eyeRows[i],open=i<2?1:i===2?.5+.5*blink:blink;
        const z=-.87+u*r,y=.682+h*v*open*(1-.35*u*u)+.25*u*r;
        const lift=f+(i===2?.003*max(0,v):0),x=cheek(y,z);
        const normal=headNormal(s*(.55+.72*u*r/.017),.09+.93*v*h/.014,-.74+.54*u*r/.017);
        return [head(s*(x+lift*.83),y,z-.6*lift),normal,tint(dye,1-.16*v),i>=4?25:23,i>=4?[.82,0]:[z,y]]
      });
      // The tapered black lip follows both sides of the muzzle.
      let prev;
      for(let i=0;i<=16;i++){
        const u=i/16,z=-1.034+.128*u*u,y=.536-.004*sin(u*PI*1.17)+.012*u*u;
        const w=.0027*(1-u**3);
        const lip=dy=>head(i?s*(cheek(y+dy,z)+.0015):0,y+dy,z-.0015);
        const a=lip(w),b=lip(-w);
        if(i)m.quad(...prev,b,a,snout);
        prev=[a,b];
      }
      if(near)for(let j=0;j<12;j++){
        const z=-.997+.012*(j%4)+.005*guardHair[j],y=.569-.008*(j%3)+.004*sin(j*4),x=cheek(y,z);
        const a=head(s*x,y,z),b=head(s*(x+.002),y+.001,z-.002);
        const tip=head(s*(x+.014+.016*guardHair[21+j]),y-.009*guardHair[31+j],z+.034);
        const dye=tint(beard,.43+.45*guardHair[j+25]);
        for(const p of [a,b,tip])m.v(p,headNormal(s,0,0),dye,23,[z,y]);
      }
    }
    // The leather nose follows skull pitch exactly. Position each nostril
    // and its wet upper catchlight on the same curved surface as the bridge.
    const nosePoint=(x,y,z)=>head(x*.054*(1+.22*y),.591+.032*y+.006*abs(x),-1.032+.047*z);
    const steps=near?14:7;
    inset(near?28:12,steps,(i,u,v)=>{
      const a=(i/(steps-1)-.5)*PI;
      const x=u*cos(a),y=sin(a),z=v*cos(a);
      return [nosePoint(x,y,z),headNormal(x*.69,y,z*.94),tint(snout,1+.21*y),25,[.18,0]]
    });
    if(!detail)return;
    const ridges=[[1.45,-.023,snout],[1.15,.045,hex(0x30292a)],[.96,.065,hex(0x242222)],
      [.80,.04,pupil],[.52,.014,hex(0x080709)],[0,.008,hex(0x080709)]];
    for(const s of sides)inset(near?16:9,ridges.length,(i,u,v)=>{
      const [r,h,color]=ridges[i],x=s*(.54+.222*u*r),y=.258*v*r+.167*u*r-.106;
      const n=headNormal(x*.61+s*u*(i<3?.32:-.59),y+v*(i<3?.38:-.62),-1);
      const z=-sqrt(max(0,1-x*x-y*y))-h;
      return [nosePoint(x,y,z),n,color,25,[i<3?.19:0,0]]
    });
  }
  window.Models={player,boat,fish,bear};
})();



;// Same model as the in-game camera. One demand-rendered WebGL turntable.
// The preview owns its context, depth maps and event listeners until close.
(()=>{
  'use strict';
  const {cos,sin,max,min,PI}=Math;
  const clamp=(n,l,h)=>max(l,min(n,h));
  const vertex=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 color;
  layout(location=3) in float surface;
  layout(location=4) in vec2 tex;
  out vec2 uv;
  uniform mat3 spin;
  uniform float centerY,dim,ratio,tilt;
  uniform int pass;
  out vec3 tint,norm,localPos,point,mainCoord,rimCoord;
  flat out float face;
  vec3 orth(vec3 p,vec3 f){
    vec3 side=normalize(cross(vec3(0.,1.,0.),f)),up=cross(f,side);
    return vec3(dot(p,side),dot(p,up),-dot(p,f))*.905;
  }
  void main(){
    localPos=position;
    norm=spin*normal;
    tint=color;
    face=surface;
    uv=tex;
    point=spin*position;
    vec3 rel=point-vec3(0.,.91,0.);
    vec3 A=orth(rel,normalize(vec3(.78,.94,-.59)));
    vec3 B=orth(rel,normalize(vec3(-.72,.56,1.)));
    mainCoord=A*.5+.5;
    rimCoord=B*.5+.5;
    if(pass==1){gl_Position=vec4(A,1.);return;}
    if(pass==2){gl_Position=vec4(B,1.);return;}
    vec3 p=point-vec3(0.,centerY,0.);
    float y=p.y*cos(tilt)+p.z*sin(tilt);
    float z=p.z*cos(tilt)-p.y*sin(tilt);
    float d=1.+z/(3.65*dim+1.);
    gl_Position=vec4(-p.x/(ratio*dim),y/dim,z*.62,d);
  }`;
  const fragment=`#version 300 es
  precision highp float;
  in vec3 tint,norm,localPos,point,mainCoord,rimCoord;
  flat in float face;
  in vec2 uv;
  ${window.tailorGLSL}
  uniform sampler2D key,edge;
  out vec4 frag;
  float contact(sampler2D tex,vec3 uv,float nd){
    float d=0.;
    float off=.00125+.0024*(1.-abs(nd));
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      float depth=texture(tex,uv.xy+vec2(i,j)/1536.).r;
      d+=smoothstep(-.0003,.00036,depth-uv.z+off);
    }
    return d/9.;
  }
  float grain(vec3 p){
    vec3 a=fract(p*.1031);a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec3 p){
    vec3 f=fract(p),u=f*f*(3.-2.*f),i=floor(p);
    return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),u.x),mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),u.x),u.y),
      mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),u.x),mix(grain(i+vec3(0,1,1)),grain(i+vec3(1,1,1)),u.x),u.y),u.z);
  }
  void main(){
    vec3 p=localPos;
    vec3 K=normalize(vec3(.78,.94,-.59)),B=normalize(vec3(-.72,.56,1.));
    vec3 N=normalize(norm),V=normalize(vec3(0.,1.36,-3.5)-point);
    int kind=int(face+.2);
    vec3 colour=kind<12?tint:tailoring(kind,uv,point,N,tint);
    float nd=dot(N,K),bd=dot(N,B),fres=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.);
    float skin=kind==12?1.:0.;
    float keylight=mix(.18,1.,contact(key,mainCoord,nd)),backlight=contact(edge,rimCoord,bd);
    keylight=mix(keylight,.18+.62*keylight,skin);
    backlight*=1.-.59*skin;
    float ridge=1.-abs(dot(N,V));
    vec3 wrap=vec3(.19,.235,.26)+vec3(.11,.126,.151)*N.y;
    float light=max(0.,(nd+.21)/1.21)*keylight;
    float edgeLight=max(bd,0.)*backlight;
    vec3 lightColor=vec3(1.0,.835,.637)*1.12;
    vec3 cold=vec3(.455,.623,.762);
    vec3 bounce=vec3(.168,.108,.069)*max(0.,-N.y);
    vec3 albedo=pow(max(colour,vec3(.0)),vec3(1.73));
    float weave=sin((p.x+p.z)*1900.)*cos((p.y-.2*p.z)*2160.);
    float fibre=noise(p*330.);
    float stain=noise(p*48.+4.)*.45+noise(p*8.)*.55;
    float detail=.79+.21*stain+.16*fibre+.058*weave;
    float pore=grain(vec3(gl_FragCoord.xy,0.));
    albedo*=mix(detail+.105*(pore-.5),.95+.08*fibre+.045*(pore-.5),skin);
    vec3 environment=(wrap+.189*cold+bounce)*(.74+.13*(keylight+backlight))+skin*vec3(.166,.148,.135)*max(0.,-N.z);
    vec3 direct=lightColor*light+vec3(1.,.61,.28)*edgeLight*1.78;
    vec3 radiance=albedo*(environment+direct);
    float spec=pow(max(0.,dot(reflect(-K,N),V)),18.)*keylight;
    radiance+=lightColor*(kind>=12?glint(kind,N,K,V)*keylight:.014*spec);
    radiance+=fres*(.027*cold+edgeLight*vec3(.48,.29,.135));
    radiance+=skin*(light*.012+edgeLight*.019)*vec3(1.,.23,.10);
    radiance*=.65+.35*smoothstep(.0,.32,p.y);
    vec3 graded=pow(max(radiance,vec3(0.)),vec3(.58));
    graded=(graded-.28)*1.09+.264;
    frag=vec4(graded,1.);
  }`;
  function studio(canvas,redraw,stage=false){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});
    if(!gl)throw new Error('WebGL 2');
    const program=gl.createProgram(),mask=gl.createProgram();
    const add=(type,code)=>{
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);if(type===gl.VERTEX_SHADER)gl.attachShader(mask,shader);gl.deleteShader(shader)
    };
    add(gl.VERTEX_SHADER,vertex);add(gl.FRAGMENT_SHADER,fragment);
    const f=gl.createShader(gl.FRAGMENT_SHADER);gl.shaderSource(f,'#version 300 es\nprecision mediump float;void main(){}');gl.compileShader(f);
    gl.attachShader(mask,f);gl.deleteShader(f);gl.linkProgram(mask);
    if(!gl.getProgramParameter(mask,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(mask));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
    const uniform=name=>gl.getUniformLocation(program,name);
    const mesh=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,48,i===3?44:i*12)
    }
    const size=stage?896:1536;
    const depth=()=>{
      const tex=gl.createTexture(),fb=gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.NEAREST);
      for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      return {fb,tex}
    };
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4,2,gl.FLOAT,false,48,36);
    const maps=[depth(),depth()];
    let disposed=false;
    const images=[];
    const layers=['portrait','dermis'].map((key,i)=>{
      const tex=gl.createTexture(),image=new Image(),unit=i+2;
      gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(uniform(key),unit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(i?[128,128,255,255]:[215,164,139,255]));
      image.onload=()=>{
        if(disposed)return;
        gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.generateMipmap(gl.TEXTURE_2D);redraw()
      };
      images.push(image);image.src=window.LakeImages[key];return tex
    });
    gl.uniform1i(uniform('key'),0);
    gl.uniform1i(uniform('edge'),1);
    let count=0,angle=null;
    const model=new Mesh(true);
    return {
      get ready(){return images.every(i=>i.complete&&i.naturalWidth>0)},
      build(look,job,stats,pose){
        model.a.length=0;model.pose();
        Models.player(model,{look,job,stats,preview:true,time:.7,...pose});
        count=model.a.length/12;
        gl.bufferData(gl.ARRAY_BUFFER,model.a.data.subarray(0,model.a.length),gl.DYNAMIC_DRAW);angle=null
      },
      draw(yaw,zoom,tilt,fixed){ 
        let rect=canvas.getBoundingClientRect(),s=min(1.85,max(1.2,devicePixelRatio),1440/max(rect.width,rect.height,1));
        const w=fixed?.[0]||max(1,Math.round(rect.width*s)),h=fixed?.[1]||max(1,Math.round(rect.height*s));
        if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
        const co=cos(yaw),si=sin(yaw);
        gl.uniformMatrix3fv(uniform('spin'),false,[co,0,si, 0,1,0, -si,0,co]);
        const close=zoom>.625;
        const dim=close?.53-(zoom-.625)*.746:1.095-(zoom*.904);
        const y=close?1.409+(zoom-.625)*.49:.91+zoom*.7984;
        gl.uniform1f(uniform('centerY'),y);
        gl.uniform1f(uniform('dim'),max(dim,(.258+(1-zoom)*.19)*h/w));
        gl.uniform1f(uniform('ratio'),w/h);
        gl.uniform1f(uniform('tilt'),tilt);
        gl.clearColor(0,0,0,0);
        if(angle!==yaw){
          for(let i=0;i<2;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,null)}
          gl.useProgram(mask);gl.uniformMatrix3fv(gl.getUniformLocation(mask,'spin'),false,[co,0,si, 0,1,0, -si,0,co]);
          gl.viewport(0,0,size,size);
          for(let i=0;i<2;i++){
            gl.bindFramebuffer(gl.FRAMEBUFFER,maps[i].fb);gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.uniform1i(gl.getUniformLocation(mask,'pass'),i+1);gl.drawArrays(gl.TRIANGLES,0,count)
          }
          for(let i=0;i<2;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,maps[i].tex)}
          gl.useProgram(program);angle=yaw
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1i(uniform('pass'),0);
        gl.drawArrays(gl.TRIANGLES,0,count)
      },
      destroy(){
        disposed=true;for(const tex of layers)gl.deleteTexture(tex);
        for(const m of maps){gl.deleteFramebuffer(m.fb);gl.deleteTexture(m.tex)}
        gl.deleteBuffer(mesh);gl.deleteProgram(program);gl.deleteProgram(mask);
        gl.getExtension('WEBGL_lose_context')?.loseContext()
      }
    }
  }
  const css=`
  #avatar{position:fixed;inset:0;z-index:81;isolation:isolate;display:grid;grid-template-columns:minmax(355px,40%) 1fr;overflow:hidden;background:linear-gradient(96deg,#071519f7 10%,#08171cf1 39%,#152125b5 65%,#0b1b2294),radial-gradient(ellipse at 80% 20%,#94765480,transparent 70%);backdrop-filter:blur(14px);color:var(--chalk)}
  #avatar .studio{position:relative;min-width:0;background:radial-gradient(ellipse at 53% 41%,#c5b79864,#6b7e852c 43%,transparent 65%);overflow:hidden}
  #avatar .studio:before{content:"";position:absolute;left:27%;right:27%;bottom:5%;height:6%;background:radial-gradient(ellipse,#071216db,transparent 69%);opacity:var(--foot)}
  #avatar .studio:after{pointer-events:none;content:"";position:absolute;inset:0;background:linear-gradient(0deg,#071317b8 0%,transparent 16%);z-index:0}
  #avatar canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;z-index:0}
  #avatar canvas:active{cursor:grabbing}
  #avatar .custom{position:relative;z-index:2;padding:5.7vh 0 4.8vh var(--pad);display:flex;flex-direction:column;min-height:0;gap:2.5vh}
  #avatar .custom h2{margin-top:6px}
  #avatar .values{overflow-y:auto;scrollbar-width:thin;scrollbar-color:#bfad8a33 transparent;padding-right:9px;padding-bottom:10px;flex:1}
  #avatar .avRow{border-bottom:1px solid var(--line);display:flex;align-items:center;min-height:clamp(42px,5.98vh,73px);gap:13px;justify-content:space-between;font-size:clamp(13px,1.05vw,17px)}
  #avatar .avRow label{white-space:nowrap;letter-spacing:.12em;color:#dce2df}
  #avatar .avRow .num{min-width:22px;text-align:right;color:var(--brass);font:14px var(--num)}
  #avatar .avRow input{flex:1;width:100%;margin:0}
  #avatar .avRow .chip{position:relative;height:clamp(23px,3.35vh,38px);width:clamp(23px,3.35vh,38px);background:linear-gradient(135deg,#fffcdd3b,transparent 55%,#0004),var(--ch);border-radius:50%;box-shadow:inset 0 0 0 1px #ece4cf30}
  #avatar .chip:hover{transform:scale(1.1)}
  #avatar .chip[aria-pressed=true]:before{content:"";position:absolute;inset:-4px;border:1px solid var(--brass);border-radius:50%}
  #avatar .options{display:flex;align-items:center;justify-content:end;flex:1;gap:clamp(8px,1vw,18px);padding:6px}
  #avatar .options button:not(.chip){padding:7px 0;letter-spacing:.04em;border-bottom:1px solid transparent;color:#c7cecb}
  #avatar .options button[aria-pressed=true]:not(.chip){border-color:var(--brass);color:var(--brass)}
  #avatar .options button:not(.chip):hover{color:#fff5dc}
  #avatar .custom footer{display:flex;gap:19px;align-items:center;justify-content:space-between}
  #avatar .apply{background:linear-gradient(110deg,#eed2a4,#d0a96d);padding:.68em 2.6em;font-weight:700;display:flex;color:#1b2222;letter-spacing:.13em;clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)}
  #avatar .apply:hover{filter:brightness(1.12)}
  #avatar .viewButtons{position:absolute;left:50%;bottom:2.8vh;transform:translateX(-50%);z-index:2;display:flex;gap:24px;color:#d1d7d4;align-items:center;white-space:nowrap}
  #avatar .viewButtons button{padding:4px 1px;border-bottom:1px solid transparent;font-size:14px}
  #avatar .viewButtons [aria-pressed=true]{color:var(--brass);border-color:var(--brass)}
  #avatar .studio .rotate{position:absolute;top:5vh;right:var(--pad);font-size:13px;color:#e7e2d4;display:flex;gap:12px;align-items:center;pointer-events:none;letter-spacing:.14em}
  #avatar .studio .rotate span{font-size:24px;line-height:1;color:var(--brass)}
  #avatar .notes{font-size:13px;color:#a4b4b5;line-height:1.7;letter-spacing:.03em}
  #avatar .headTools{display:flex;align-items:flex-end;justify-content:space-between;gap:14px}
  #avatar .headTools button{color:var(--brass);font-size:14px}
  #avatar .presets button{flex:1}
  #avatar .presets{display:flex;gap:15px}
  #avatar .presets button{border-bottom:1px solid #eee5c727;color:var(--muted)}
  #avatar .presets button[aria-pressed=true]{border-bottom:1px solid var(--brass);color:var(--brass)}
  #avatar .presets button:hover{color:#fff}
  #avatar .fallback{position:absolute;inset:45% 10%;text-align:center;z-index:5;color:var(--brass)}
  @media(max-width:1100px){#avatar{grid-template-columns:43% 1fr}#avatar .custom{padding-left:4vw}#avatar .avRow{gap:6px}#avatar .options{gap:10px}}
  @media(max-height:740px){#avatar .custom{gap:1.5vh;padding-top:3.5vh;padding-bottom:3.5vh}#avatar .avRow{min-height:42px}#avatar .custom h2{font-size:31px}#avatar .notes{font-size:12px}#avatar .presets button{padding:4px}#avatar .apply{padding:.5em 2.1em}}
  @media(max-width:790px){#avatar{grid-template-columns:minmax(330px,49%) 1fr}#avatar .custom{padding-left:18px}#avatar .studio .rotate{font-size:11px;right:8vw}#avatar .viewButtons{gap:13px}#avatar .viewButtons button{font-size:12px}}
  @media(max-width:610px){#avatar{grid-template-columns:1fr;grid-template-rows:44% 56%}#avatar .studio{grid-row:1}#avatar .custom{padding:0 18px 12px;grid-row:2}#avatar .studio .rotate{display:none}#avatar .custom .cap,#avatar .notes{display:none}#avatar .custom h2{font-size:23px}}
  `;
  const presets=[
    {jaw:52,nose:50,brow:50,build:50,skin:1,hair:0,hat:0,beard:1,coat:-1},
    {jaw:21,nose:27,brow:24,build:29,skin:2,hair:0,hat:3,beard:0,coat:2},
    {jaw:81,nose:64,brow:62,build:78,skin:1,hair:4,hat:1,beard:2,coat:1},
    {jaw:44,nose:74,brow:83,build:43,skin:4,hair:0,hat:2,beard:0,coat:3}
  ];
  const names=['林间','溪涧','松岩','长风'];
  const chips={
    skin:['e7b693','d39d7a','b17b55','8c553c','623923'],
    hair:['29221d','5f3925','864226','b78a52','837c74'],
    coat:['b84621','d78929','425e5c','485a70','7d2931','c9bca4']
  };
  const groups=[
    ['hat','发型与帽饰',['风帽','毛帽','短发','长发']],
    ['hair','发色',['墨黑','栗棕','红棕','麦金','灰白']],
    ['beard','面部',['净面','胡茬','络腮胡']],
    ['skin','肤色',['浅杏','暖杏','小麦','赤褐','深棕']],
    ['jaw','下颌宽度'],['nose','鼻尖高度'],['brow','眉眼倾角'],['build','体格'],
    ['coat','外衣',['铁锈','秋叶','云杉','深蓝','红木','亚麻']]
  ];
  let active=null;
  function open({look,job,stats,onSave,onClose}={}){
    if(active)return;
    const root=document.createElement('div'),before=document.activeElement;
    active=root;root.id='avatar';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','lookTitle');
    let selected={...presets[0]};
    for(const [key,,opts] of groups)if(Number.isInteger(look?.[key]))selected[key]=clamp(look[key],key==='coat'?-1:0,opts?opts.length-1:100);
    const option=(key,i,label,tone)=>'<button type="button" data-part="'+key+'" data-pick="'+i+'" title="'+label+'" aria-label="'+label+'" '+(tone?'class="chip" style="--ch:#'+tone+'"':'')+'>'+(tone?'':label)+'</button>';
    function row([key,title,opts]){
      const val=opts?(key==='coat'?option(key,-1,'职业色'):'')+opts.map((label,i)=>option(key,i,label,chips[key]?.[i])).join('')
      :'<input aria-label="'+title+'" id="look-'+key+'" type="range" min="0" max="100" step="1" data-prop="'+key+'"><span class="num" data-val="'+key+'"></span>';
      return '<div class="avRow"><label '+(opts?'':'for="look-'+key+'"')+'>'+title+'</label><div class="options">'+val+'</div></div>'
    }
    root.innerHTML='<style>'+css+'</style><div class="custom"><div class="headTools"><div><div class="cap">Expedition　/　Portrait</div><h2 id="lookTitle">选手形象</h2></div><button data-reset>恢复默认</button></div>'+
      '<div class="presets">'+names.map((v,i)=>option('preset',i,v)).join('')+'</div>'+
      '<div class="values">'+groups.map(row).join('')+'</div><div class="notes">外观只影响造型。比赛中的身体状态由赛前配点决定。</div>'+
      '<footer><button data-exit>←　返回</button><button class="apply" data-apply>保存形象</button></footer></div>'+
      '<div class="studio"><canvas aria-label="拖动旋转选手，滚轮缩放"></canvas><div class="rotate"><span>⟲</span>拖动旋转　·　滚轮缩放</div><div class="viewButtons">'+
      ['全身','半身','面部','背面'].map((v,i)=>'<button data-camera="'+i+'">'+v+'</button>').join('')+'</div></div>';
    const ui=document.getElementById('ui'),wasInert=ui?.inert;
    if(ui)ui.inert=true;
    document.body.append(root);
    const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],canvas=$('canvas');
    let view=null,ticket=0,dirty=true,angle=-.35,tilt=.028,zoom=.61,camera=1,last=null;
    const cameras=[0,.61,1,.51];
    function invalidate(build=false){
      if(build)dirty=true;
      if(ticket||!view||active!==root)return;
      ticket=requestAnimationFrame(()=>{
        ticket=0;
        if(dirty){view.build(selected,job,stats);dirty=false}
        view.draw(angle,zoom,tilt)
      })
    }
    function controls(){
      root.style.setProperty('--foot',max(0,1-zoom*20));
      for(const el of all('[data-camera]'))el.setAttribute('aria-pressed',+el.dataset.camera===camera);
      invalidate()
    }
    function update(){
      for(const el of all('[data-part]')){
        const {part,pick}=el.dataset;
        const match=part==='preset'?Object.keys(selected).every(k=>selected[k]===presets[+pick][k]):selected[part]===+pick;
        el.setAttribute('aria-pressed',match)
      }
      for(const el of all('[data-prop]')){
        el.value=selected[el.dataset.prop];
        $('[data-val="'+el.dataset.prop+'"]').textContent=el.value
      }
      invalidate(true)
    }
    function initialize(){
      try{view=studio(canvas,()=>invalidate());invalidate(true)}
      catch(error){console.warn('Avatar',error.message);root.querySelector('.studio').insertAdjacentHTML('beforeend','<p class="fallback">预览需要 WebGL 2，开启硬件加速后再试。</p>')}
    }
    let delay=0;
    if(performance.now()<670)delay=setTimeout(()=>{if(active===root)initialize()},680-performance.now());
    else initialize();
    update();controls();
    $('button[data-apply]').focus({preventScroll:true});
    const observer=new ResizeObserver(()=>invalidate());
    observer.observe(canvas);
    const close=save=>{
      if(active!==root)return;
      active=null;clearTimeout(delay);observer.disconnect();cancelAnimationFrame(ticket);
      window.removeEventListener('keydown',keys,true);
      view?.destroy();view=null;root.remove();if(ui)ui.inert=wasInert;
      before?.focus({preventScroll:true});
      if(save)onSave?.({...selected});else onClose?.()
    };
    function keys(e){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(false);return}
      if(e.key==='Enter'||e.key.startsWith('Arrow'))e.stopPropagation();
      if(e.key==='Tab'){
        const nodes=all('button,input');
        const i=nodes.indexOf(document.activeElement);
        if(i===0&&e.shiftKey){e.preventDefault();nodes.at(-1).focus()}
        else if(i===nodes.length-1&&!e.shiftKey){e.preventDefault();nodes[0].focus()}
      }
    }
    window.addEventListener('keydown',keys,true);
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      const {part,pick,camera:mode}=b.dataset;
      if('apply' in b.dataset||'exit' in b.dataset)return close('apply' in b.dataset);
      if('reset' in b.dataset){selected={...presets[0]};update();return}
      if(part){if(part==='preset')selected={...presets[+pick]};else selected[part]=+pick;update();return}
      if(mode!==undefined){camera=+mode;zoom=cameras[camera];angle=+mode===3?PI+.18:-.32;tilt=.028;controls()}
    };
    root.oninput=e=>{const key=e.target.dataset.prop;if(key){selected[key]=+e.target.value;update()}};
    canvas.onpointerdown=e=>{last=e;canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{
      if(!last||e.pointerId!==last.pointerId)return;
      angle+=(e.clientX-last.clientX)*.012;tilt=clamp(tilt+(e.clientY-last.clientY)*.005,-.34,.48);last=e;invalidate()
    };
    canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>{last=null};
    canvas.onwheel=e=>{e.preventDefault();camera=-1;zoom=clamp(zoom-e.deltaY*.001,0,1);controls()};
    canvas.addEventListener("webglcontextlost",e=>{if(active===root){e.preventDefault();view=null}});
    canvas.addEventListener("webglcontextrestored",()=>{if(active===root)initialize()});
  }
  window.Avatar={open,studio}
})();



;// 寒霜湖 · 动态火场与水鸟。所有轨迹按游戏时钟推进，暂停或改变帧率不会加速。
(() => {
'use strict';
const {sin,cos,sqrt,hypot,min,max,PI,floor,abs,atan2}=Math, T=PI*2;
const Y=[0,1,0], amber=[1,.37,.042], coal=[1,.108,.008], glow=[1,.63,.16];
const clamp=x=>min(1,max(0,x)), fract=x=>x-floor(x);
const hash=x=>fract(sin(x*31.27+1.53)*8019.337);
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const rings=Array.from({length:25},(_,i)=>[cos(T*i/24),sin(T*i/24)]);
const ahead=(o,x,y,z)=>(x-o.eye[0])*o.front[0]+(y-o.eye[1])*o.front[1]+(z-o.eye[2])*o.front[2];
function vertex(g,p,c,a){g.v(p,Y,c,11,[a,0])}
function quad(g,a,b,c,d,col,inner,outer){
  vertex(g,a,col,inner);vertex(g,b,col,outer);vertex(g,c,col,outer);
  vertex(g,a,col,inner);vertex(g,c,col,outer);vertex(g,d,col,inner);
}
function puff(g,o,x,y,z,w,h,col,a,jitter=0){
  const p=[x,y,z],s=o.side,u=o.up;
  let prev;
  for(let i=0;i<=24;i+=3){
    const [dx,dy]=rings[i], j=1+.18*dx*sin(jitter+dy*4);
    const r=dx*w*j,v=dy*h*j;
    const b=[x+s[0]*r+u[0]*v,y+s[1]*r+u[1]*v,z+s[2]*r+u[2]*v];
    if(i){vertex(g,p,col,a);vertex(g,prev,col,0);vertex(g,b,col,0)}
    prev=b;
  }
}
function blaze(g,f,o,d,detail,ground){
  const t=o.time, wind=o.wind, wet=o.rain, s=o.side;
  const ph=f.x*2.31+f.z*3.97;
  const draft=wind*(.41+.08*sin(t*2.1+ph))+.031;
  const power=1-.22*wet;
  const light=clamp(.08+2.8*(sin((o.hour-6)*PI/13)+.08));
  const alpha=1-smooth((d-42)/54);
  g.pose(f.x,f.y,f.z);
  if(detail<0){
    puff(g,o,.06,.41,0,.4,.46,amber,.79*alpha);
    puff(g,o,draft*.58,.65,0,.17,.33+.064*sin(t*8.2+ph),glow,.83*alpha);
    puff(g,o,draft*1.2,1.36,0,.36,.85,[.53,.55,.56],.1*alpha);
    return;
  }
  // Wind carries older smoke farther downwind. The near-white base fades to cool grey.
  const n=detail===2?22:detail===1?12:5;
  const smoke=[.42*light+.14,.45*light+.134,.49*light+.133];
  for(let i=n-1;i>=0;--i){
    const a=fract((t+ph)*.244+i/n), k=i*3.9+ph;
    const y=.46+a*(3.72-wind*.92);
    const x=a*(draft*5.2+.34*sin(t*.74-4*a)+.34*cos(k));
    const z=a*(.48*sin(k+t*.38)-draft*1.4);
    const r=(.137+.55*a)*(1+.25*sin(k));
    puff(g,o,x,y,z,r*1.26,r,smoke,alpha*(.143+wet*.079)*sin(a*PI)**.74*(1-.55*a),k+t);
  }
  const heat=power*(.93+.072*sin(t*13.4+ph)+.04*sin(t*8.3+ph));
  puff(g,o,.06,.45,0,.66,.64,amber,.24*alpha*heat);
  puff(g,o,0,.274,0,.42,.32,coal,.62*alpha*heat);
  if(detail===2){
    const ash=[.111,.066,.05],gray=[.24,.177,.117];
    let outer,inner;
    for(let j=0;j<=24;++j){
      const [vx,vz]=rings[j],u=vx*.47,v=vz*.47;
      const h=ground.height(f.x+u,f.z+v)-f.y;
      const rim=[u,.047+(abs(h)<.18?h:0),v], of=[u*.57,.073,v*.57];
      if(j){
        vertex(g,[0,.085,0],coal,.78);vertex(g,inner,ash,.95);vertex(g,of,ash,.94);
        quad(g,inner,outer,rim,of,j%3===0?gray:ash,.81,.62);
      }
      outer=rim;inner=of;
    }
    for(let i=0;i<33;++i){
      const a=i*2.399,r=.08+.28*hash(i+ph);
      const x=r*cos(a),z=r*sin(a),y=.09+.019*sin(i*11);
      const size=.012+.035*hash(a);
      const c=[.78+.19*cos(i+t*2.6),.18+.12*sin(i*3+t*4),.017];
      quad(g,[x-size,y,z],[x-.012,y+.031,z-size],[x+size,y,z],[x,y+.009,z+size],c,.85,.68);
      if(i%3===0)puff(g,o,x,y+.011,z,.083,.056,c,.39);
    }
  }
  // Ribbons bend independently. Their hollow red edges surround a narrow white-hot centre.
  const count=detail===2?13:detail===1?7:4,steps=detail===2?8:detail===1?5:3;
  for(let i=0;i<count;++i){
    const angle=2.4*i+ph, rad=.23*sqrt(i/count), k=t*(8.1+hash(angle)*3)+i*4;
    const base=.124+hash(i+2)*.076;
    const height=heat*(.855-.99*rad)*(.95+.19*sin(k)+.112*sin(k*.63));
    const width=(.098+.045*hash(i+ph))*(1-.97*rad);
    let A,B,C,P,V;
    for(let j=0;j<=steps;++j){
      const a=j/steps, cur=k-8.5*a;
      const x=rad*cos(angle)*(1-.5*a)+draft*a*a*height+a*.064*sin(cur);
      const z=rad*sin(angle)*(1-.6*a)-.25*draft*a*a+a*.068*cos(cur*.78);
      const y=base+a*height;
      const w=width*(1.04-a**1.6)*(.88+.21*sin(cur*1.1));
      const u=[x-s[0]*w,y,z-s[2]*w],v=[x,y,z],w2=[x+s[0]*w,y,z+s[2]*w];
      const p=[1,.28+.69*(1-a**1.55),.041+.48*(1-a)**2];
      const opacity=alpha*clamp((1-a)*1.57)*(.77+.19*sin(cur*.8));
      if(j){
        vertex(g,A,coal,0);vertex(g,B,P,V);vertex(g,v,p,opacity);
        vertex(g,A,coal,0);vertex(g,v,p,opacity);vertex(g,u,coal,0);
        vertex(g,B,P,V);vertex(g,C,coal,0);vertex(g,w2,coal,0);
        vertex(g,B,P,V);vertex(g,w2,coal,0);vertex(g,v,p,opacity);
      }
      A=u;B=v;C=w2;P=p;V=opacity;
    }
  }
  if(!detail)return;
  for(let i=0;i<(detail===2?21:8);++i){
    const k=hash(i+ph),a=fract(t*(.57+.55*k)+i*.618+ph),j=i*5.2+t*4.2;
    const x=.118*sin(i*3.9)+.056*sin(j)+a*draft*(.67+.63*k),z=.15*cos(i*1.48)+.079*cos(j)-draft*a*.34;
    const y=.3+a*(.53+1.48*k),w=(.002+.005*k)*(1-.59*a);
    const h=w*(3.2+4*k);
    const q=sin(PI*a)**1.6*(.6+.4*cos(j*2.3));
    vertex(g,[x-draft*h,y-h,z],coal,0);
    vertex(g,[x-s[0]*w,y,z-s[2]*w],glow,q);
    vertex(g,[x+s[0]*w,y,z+s[2]*w],amber,q);
    if(i%4===0) puff(g,o,x,y,z,.023,.033,amber,q*.29);
  }
}

function ripple(g,x,z,r,fade,day,stretch=1){
  if(fade<=0)return;
  const color=[.18+.62*day,.25+.6*day,.28+.63*day];
  const w=.024+.025*r;
  let a,b;
  for(let i=0;i<=24;++i){
    const [u,v]=rings[i],rad=r*(1+.017*sin(i*T/6+r*4));
    const c=[x+u*rad*stretch,.019,z+v*rad],d=[x+u*(rad+w)*stretch,.019,z+v*(rad+w)];
    if(i)quad(g,a,b,d,c,color,fade*(.69+.29*cos(i*3.89)),0);
    a=c;b=d;
  }
}
// A streamlined, countershaded back, with normals that vary smoothly around the flanks.
function body(m,profile,top,bottom,n,map){
  let prev;
  for(let i=0;i<profile.length;++i){
    const [x,y,r,w]=profile[i],row=[];
    const a=profile[max(i-1,0)],b=profile[min(i+1,profile.length-1)];
    const slope=(a[2]-b[2])/(b[0]-a[0]);
    for(let j=0;j<=n;++j){
      const [u,v]=rings[j*24/n],pt=[x,y+u*r,v*w];
      const l=1/sqrt(1+slope*slope);
      row.push([map?map(...pt):pt,[slope*l,u*l,v*l],u<-.3?bottom:top]);
      if(i&&j){
        m.v(...prev[j-1]);m.v(...row[j-1]);m.v(...row[j]);
        m.v(...prev[j-1]);m.v(...row[j]);m.v(...prev[j]);
      }
    }
    prev=row;
  }
}
// Curved silhouettes, individually splayed primaries and flexible wrists.
// The model looks along +X, right wing +Z. Preserve the caller's world pose.
const pen=[.09,.087,.092],ink=[.082,.094,.113],ivory=[.965,.948,.873];
const white=[.91,.91,.863],ash=[.306,.314,.305],silver=[.74,.77,.725];
const gold=[1,.658,.129],ochre=[.735,.38,.052],brown=[.27,.191,.146];
const earth=[.417,.361,.30],sand=[.76,.716,.61];
const tone=(rgb,v)=>[rgb[0]*v,rgb[1]*v,rgb[2]*v];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function rotate(m,pitch,bank){
 if(!pitch&&!bank)return m;
 const u=cos(pitch),v=sin(pitch),s=sin(bank),c=cos(bank);
 const rot=([x,y,z])=>[u*x-v*(c*y-s*z),v*x+u*(c*y-s*z),s*y+c*z];
 const mesh=Object.create(m);
 mesh.v=(a,n,...rest)=>m.v(rot(a),rot(n),...rest);
 return mesh
}
const gooseBody=[[-.45,.02,.025,.061],[-.34,.016,.073,.095],[-.205,.037,.113,.136],[-.053,.046,.136,.147],[.116,.023,.139,.129],[.2,.02,.095,.101],[.23,.013,.065,.068],[.25,.018,.029,.032]];
const gooseNeck=[[.161,.007,.078,.081],[.244,.015,.066,.064],[.329,.029,.052,.053],[.418,.045,.043,.047],[.52,.088,.041,.041],[.591,.103,.046,.051],[.623,.117,.055,.055],[.654,.117,.042,.04],[.672,.106,.018,.024]];
const eagleBody=[[-.313,.019,.036,.042],[-.224,.025,.07,.09],[-.14,.029,.102,.119],[-.022,.024,.127,.138],[.089,.019,.118,.123],[.18,.033,.082,.088],[.23,.05,.059,.055]];
const eagleHead=[[.104,.037,.094,.108],[.183,.059,.092,.097],[.225,.087,.081,.088],[.283,.102,.066,.069],[.324,.095,.043,.037],[.339,.093,.027,.024]];
const torso=[[-.41,.072,.003,.008],[-.289,.041,.072,.089],[-.143,.033,.107,.112],[-.055,.027,.117,.118],[.068,.033,.116,.119],[.162,.046,.112,.097],[.212,.046,.066,.069],[.242,.043,.006,.019]];
function face(m,x,y,z,r,iris,n){
 for(const s of [-1,1]){
  m.oval([x,y,z*s],[r,r,.74*r],pen,n,4);
  m.oval([x+.12*r,y,(z+.37*r)*s],[.79*r,.79*r,.53*r],iris,n,4);
  m.oval([x+.23*r,y,(z+.72*r)*s],[.44*r,.49*r,.22*r],ink,n,3);
  m.oval([x+.4*r,y+.3*r,(z+.87*r)*s],[.17*r,.16*r,.13*r],ivory,4,2)
 }
}
function wings(m,b,level){
 const eagle=b.kind==='eagle',t=b.beat,amp=b.amp,wide=eagle?1.078:.888;
 const upper=(eagle?.076:.12)+amp*.69*sin(t),outer=(eagle?.03:.062)+amp*.84*sin(t-.81);
 const c1=cos(upper),s1=sin(upper),c2=cos(outer),s2=sin(outer);
 const base=eagle?brown:earth;
 for(const side of [-1,1]){
  // Preserve bone lengths during flaps. The wrist and remiges trail on recovery.
  function pt(a,lift,z){
    const u=min(z,.52),v=max(0,z-.52);
    return [a-.128*v*amp*cos(t-.4),.049+wide*(s1*u+s2*v)+lift-.08*v*v,side*wide*(c1*u+c2*v)]
  }
  // Leading edge, overlapping lesser/greater coverts, dark trailing flight feathers.
  const rows=eagle?[[.045,.12,-.154],[.274,.139,-.195],[.477,.159,-.196],[.61,.147,-.189],[.753,.136,-.147],[.84,.077,-.067]]:[[.064,.111,-.221],[.266,.105,-.244],[.481,.161,-.157],[.567,.149,-.134],[.704,.086,-.087],[.824,-.014,-.041]];
  let prev;
  for(const [z,leading,trailing] of rows){
    const w=leading-trailing,seg=[pt(leading,.003,z),pt(leading-w*.33,.034,z),pt(leading-w*.64,.016,z),pt(trailing,-.006,z)];
    if(prev){
     if(level===0)m.quad(prev[0],seg[0],seg[3],prev[3],base);
     else for(let i=0;i<3;i++)m.quad(prev[i],seg[i],seg[i+1],prev[i+1],tone(base,[.88,1.024,.78][i]))
    }
    prev=seg
  }
  const primaries=eagle?8:6;
  for(let i=0;i<primaries;i++){
   const u=i/(primaries-1),z0=.762-.24*u;
   const l=eagle?.93+.087*sin(5.1*u)-.093*u:.993-.26*u;
   const p=pt((eagle?.124:.028)-u*(eagle?.213:.13),.011,z0),q=pt((eagle?.081:-.019)-u*(eagle?.229:.13),-.002,z0-.015);
   const h=.058*amp*sin(t-1.15-u*.47)+.036*(1-u);
   const x=eagle?.127-u*.458:-.116-.179*u;
   const end=pt(x,h,l),edge=pt(x-.025,h-.006,l-.019);
   const color=tone(eagle?[.166,.123,.099]:[.164,.159,.141],.81+.19*sin(2.9*i));
   const arc=mix(p,end,.54);arc[0]+=.016;arc[1]+=.014;
   const v=mix(q,edge,.61);v[0]-=.021;
   if(level){
    m.quad(p,arc,v,q,color);m.quad(arc,end,edge,v,tone(color,.89));
    if(level===2)m.tri(p,arc,end,tone(color,1.28))
   }else m.quad(p,end,edge,q,color)
  }
  if(level)for(let i=0;i<11;i++){
   const z=.091+i*.045,r=.006*sin(i*1.4),x=(eagle?-.25:-.28)+.066*(z-.29)**2+(eagle?-.02:.04)*sin(z*7-PI);
   const tip=pt(x+r,-.018,z+.047);
   const a=pt(-.015,.026,z),d=pt(-.022,.026,z+.049),b=pt(x+.016,-.013,z+.018),c=pt(x+.01,-.011,z+.076);
   const col=tone(base,.56+.065*cos(i*2));
   m.quad(a,b,c,d,col);m.tri(b,c,tip,col);
   if(level===2){
    m.tri(a,mix(a,tip,.96),mix(b,tip,.95),tone(base,1.1));
    const root=pt(.082,.027,z+.004),mid=pt(-.123+.008*sin(i*5),.02,z+.048);
    m.tri(root,pt(.068,.026,z+.069),mid,tone(base,1.05+.12*cos(i*3)))
   }
  }
 }
 const n=level===2?12:6;
 for(let i=0;i<n;i++){
  const u=2*(i+.5)/n-1,z=(eagle?.162:.12)*u;
  const x=(eagle?-.495:-.519)+.035*u*u;
  const root=[-.17,.024,z*.28],h=.027-.018*u*u;
  const color=tone(eagle?white:pen,.965+.055*sin(i*2.3));
  const a=[x+.016,h,z-.22/n],d=[x+.016,h,z+.22/n];
  m.tri(root,a,d,color);m.tri(a,[x,h+.002,z],d,color);
  if(!eagle)m.tri([-.28,.124,z*.66],[-.464+.062*abs(u),.043,z-.22/n],[-.464+.062*abs(u),.043,z+.22/n],ivory)
 }
}
function soar(m,b,level){
 m=rotate(m,b.pitch,b.bank);
 wings(m,b,level);
 const n=[4,6,12][level];
 if(b.kind==='goose'){
  body(m,gooseBody,earth,sand,n);
  body(m,gooseNeck,ink,pen,n);
  m.pole([.64,.104,0],[.73,.09,0],.027,.012,pen,level?6:4);
  if(level){
   m.oval([.604,.089,0],[.045,.034,.056],ivory,8,5);
   for(const s of [-1,1])m.quad([.556,.109,.044*s],[.591,.127,.056*s],[.624,.098,.057*s],[.598,.059,.046*s],ivory);
   if(level===2)face(m,.626,.129,.052,.008,earth,7)
  }
  return
 }
 body(m,eagleBody,brown,tone(brown,.76),n);
 body(m,eagleHead,ivory,white,n);
 m.pole([.309,.094,0],[.38,.076,0],.039,.018,gold,6);
 m.pole([.379,.078,0],[.381,.041,0],.019,.003,ochre,5);
 if(level===2){
  face(m,.282,.113,.063,.012,gold,7);
  for(const s of [-1,1]){
   m.pole([.227,.147,s*.06],[.318,.122,s*.051],.013,.006,white,6);
   m.pole([.31,.067,0],[.37,.056,0],.023,.006,ochre,7);
   m.oval([.337,.092,s*.029],[.008,.004,.005],brown,6,3);
   for(let i=0;i<10;i++){
    const a=i*.272-1.21,z=s*.108*cos(a);
    m.tri([.171,.043+.097*sin(a),z],[.182,.043+.097*sin(a+.27),s*.11*cos(a+.27)],[.061+.028*sin(i*2),.026+.124*sin(a+.115),s*.132*cos(a+.115)],tone(white,.8+.12*sin(i*3)))
   }
  }
 }
 if(level>0)for(const s of [-1,1]){
  const reach=b.reach||0,x=-.192+.24*reach,h=-.09-.19*reach;
  const heel=[x,h,.075*s];
  m.pole([-.069,-.016,s*.074],[x-.025,h+.052,s*.074],.04,.026,brown,6);
  m.pole([x-.025,h+.052,s*.074],heel,.023,.013,gold,5);
  if(level===2)for(let j=-1;j<=2;j++){
   const toe=[x+(j===2?-.048:.049),h-.023,.075*s+.026*(j===2?0:j)];
   m.pole(heel,toe,.009,.006,gold,5);
   m.pole(toe,[toe[0]-.007,h-.048,toe[2]],.006,.001,pen,4)
  }
 }
}
// September's grey hood, white throat and pale-edged scapulars. A trace
// of summer checks remains at the start of this late-September expedition.
function swim(m,b,level){
 const k=b.dip||0,n=[6,8,12][level],s=b.beat||0;
 m=rotate(m,b.pitch,0);
 body(m,torso,ash,white,n);
 const x=.199+.022*sin(s*.22)+.149*k,y=.296+.008*cos(s*.34)-.28*k;
 // Tilt the throat surface with the neck. Joining elliptical cross sections
 // keeps the chin continuous even when the bird is looking straight down.
 const angle=k*1.46,c=cos(angle),d=sin(angle);
 const path=[[.132,.037,.105,.093],[.157+.028*k,.096-.045*k,.091,.084],
  [.154+.067*k,.143-.07*k,.079,.067],[x-.026-.042*k,y-.094+.063*k,.066,.061],
  [x-.015-.016*k,y-.052+.042*k,.068,.063],[x-.004,y,.086,.065]];
 let prev;
 for(let i=0;i<path.length;i++){
  const [a,b,r,w]=path[i],row=[];
  for(let j=0;j<=n;++j){
   const [u,v]=rings[j*24/n],ny=(.037-.14*(i<2?1:0));
   const p=[a+r*u*c,b-r*u*d,w*v];
   row.push([p,[u*c,ny-u*d,v],u>.39-.058*i?white:u>0?silver:ash]);
   if(i&&j){
    m.v(...prev[j-1]);m.v(...row[j-1]);m.v(...row[j]);
    m.v(...prev[j-1]);m.v(...row[j]);m.v(...prev[j])
   }
  }
  prev=row
 }
 m.oval([x,y+.009,0],[.092,.074,.067],ash,n,n/2+1);
 m.oval([x+.029,y-.028,0],[.057,.044,.052],white,n,n/2);
 const end=[x+.214,y-.115*k+.003,0];
 m.pole([x+.068,y-.012,0],end,.024,.001,pen,6);
 if(!level)return;
 m.pole([x+.069,y-.024,0],end,.016,.001,silver,6);
 face(m,x+.042,y+.011,.055,.01,[.696,.128,.063],level===2?8:4);
 for(const a of [-1,1]){
  const f=sin(s+a*PI/2),kick=.07*f;
  const foot=[-.32,-.046+kick,.084*a];
  m.pole([-.167,-.014,.062*a],foot,.019,.008,ash,5);
  for(let j=-1;j<=1;j++){
   const toe=[-.401+.013*abs(j),-.082+kick*1.5,(.094+j*.037)*a];
   m.pole(foot,toe,.005,.003,ash,4);
   if(j<1)m.tri(foot,toe,[-.401+.013*abs(j+1),-.082+kick*1.5,(.094+(j+1)*.037)*a],ink)
  }
  // Scalloped marginal coverts rather than flat painted rectangles.
  const rows=level===2?5:2;
  for(let j=0;j<rows;j++)for(let i=0;i<10;i++){
   const u=(.13+j/rows)*1.39,v=.113-.035*i-.017*(j%2);
   const feather=(x,t,lift)=>{
    const r=max(.26,1-(x+.033)**2*4.97);
    return [x,.036+.116*(r+lift)*cos(t),a*.122*(r+lift)*sin(t)]
   };
   const l=feather(v,u,.091),r=feather(v,u+.29,.091),tip=feather(v-.053,u+.14,.114);
   const inner=mix(l,tip,.69),outer=mix(r,tip,.69);
   m.quad(l,r,outer,inner,tone(ash,.68+.14*sin(i+j)));
   m.tri(inner,outer,tip,tone(b.day<8&&j%2===0?white:silver,.72+.116*sin(i*4)))
  }
 }
}
function ring(g,q,t){
 const age=t-q.time;
 if(age<0||age>1.4)return;
 g.pose(q.x,0,q.z);
 ripple(g,0,0,.082+.71*age,.95*(1-age/1.4),1);
 if(age>.13)ripple(g,0,0,.091+.48*(age-.13),.79*(1-age/1.4),.87);
 if(age>.45)return;
 for(let i=0;i<15;++i){
  const a=i*2.4,r=age*(.47+.69*hash(i));
  const h=age*(1.09+1.1*hash(i+.37)-4.9*age);
  if(h<0)continue;
  const x=r*cos(a),z=r*sin(a);
  vertex(g,[x-.013,h,z],white,.66);vertex(g,[x+.013,h,z],white,.66);
  vertex(g,[x,h-.043,z+.01],white,.07)
 }
}
function announce(g,b,cue){
 g.fauna?.call?.(b.kind,b,cue);
 if(cue==='splash')g.fauna?.shoals?.scare?.(b.x,b.z,b.kind==='eagle'?4:2)
}
function bird(kind,i){
 return {kind,i,x:0,y:0,z:0,a:0,state:'',bank:0,pitch:0,beat:0,amp:0,fear:0}
}
class Birds{
 constructor(g,saved){
  this.seed=g.trial.seed%976;
  this.t=saved?.t??0;
  this.loons=saved?.loons?.map(q=>({...q}))||[0,1].map(i=>({...bird('loon',i),
   phase:hash(this.seed+i)*.58-.34+i*2.2,dive:0,dip:0,due:12+i*12+hash(this.seed-i)*7,
   call:6+i*29,depth:0}));
  this.eagle={...bird('eagle',0),...saved?.eagle};
  this.flock=Array.from({length:9},(_,i)=>bird('goose',i));
  this.list=[];this.rings=[];this.update(g,0)
 }
 save(){
  return {t:this.t,loons:this.loons.map(q=>({...q})),eagle:{...this.eagle}}
 }
 scare(x,z,r){
  for(const b of this.list)if(hypot(b.x-x,b.z-z,b.y)<r){
   if(b.kind==='loon')b.fear=4.5;
   if(b.kind==='eagle')b.fear=5
  }
 }
 static model(m,kind){
  if(kind==='loon')swim(m,{day:1},2);
  else soar(m,{kind,beat:1.55,amp:.27,pitch:.037,bank:.033,reach:.17},2)
 }
 splash(g,b){
  this.rings.push({x:b.x,z:b.z,time:this.t});announce(g,b,'splash')
 }
 update(g,dt){
  const t=this.t+=dt,h=g.trial.hour,rain=g.trial.weather.rain;
  const season=g.trial.season,ice=season?.ice||0,day=season?.day??g.trial.day;
  this.list.length=0;
  while(this.rings.length&&this.rings[0].time<t-1.4)this.rings.shift();
  for(const b of this.loons){
   const i=b.i,r=6.9+4.4*i;
   // Migrants leave while the lake is still open. Use season days so
   // a midwinter thaw cannot cause a second autumn flight.
   if(season&&(day>=12+i*2||ice>.26||ice&&g.iceHoles&&window.Winter?.state?.(g,b.x,b.z)>0))continue;
   b.fear=max(0,b.fear-dt);
   if(hypot(g.p.x-b.x,g.p.z-b.z)<(g.p.aboard!=null?6.7:4.8)&&dt)b.fear=4;
   // A slow peek precedes a dive; sudden disturbance skips the peek.
   b.dip=b.dive?max(0,b.dip-dt*1.85):smooth(1-(b.due-t)/1.37)*(1-smooth(b.depth*1.43));
   if((t>=b.due||b.fear&&b.depth<.15)&&b.dive<=0&&dt){
    b.dive=4.7+hash(t+i)*2.1;b.due=t+26+hash(t-i)*17;
    this.splash(g,b)
   }
   b.dive=max(0,b.dive-dt);
   const old=b.depth;
   b.depth=clamp(b.depth+dt*((b.dive||b.fear)?1.43:-.9));
   const deep=smooth(b.depth);
   b.phase+=dt*(.46+deep*(b.fear?2.19:1.49))/r;
   const a=b.phase;
   b.x=3.9+8*i+r*sin(a);b.z=-13-4*i+(5+i)*cos(a);
   b.a=atan2(-(5+i)*sin(a),r*cos(a));
   b.y=.008*sin(t*3.9+i)-min(1.49,max(.29,-g.e.height(b.x,b.z)-.31))*deep;
   b.pitch=(b.dive?-.69:.46)*sin(deep*PI);
   b.beat+=dt*(4+8*deep);b.day=day;
   if(old>.15&&b.depth<=.15)this.rings.push({x:b.x,z:b.z,time:t});
   b.state=b.fear?'受惊下潜':b.dive?'潜水追鱼':b.depth?'浮出水面':b.dip>.1?'探头寻鱼':'浮游';
   if(t>b.call&&dt&&b.depth===0&&b.dip<.1&&rain<.68){
    if(h<9.6||h>16.5||hash(t+i)>.71)announce(g,b,'call');
    b.call=t+85+hash(t)*73
   }
   this.list.push(b)
  }
  if(h<6||h>19.8)return;
  // The next flight begins beyond the far shore. Route and size vary
  // per crossing. A second group of honks answers the leading bird.
  const n=floor((t+12)/136),age=t-136*n,seed=this.seed+54*n;
  if((!season||day<16)&&age<32&&(n===0||hash(seed+.83)>.19)){
   const sign=hash(seed)>.5?1:-1,lead=(age-5.65)*11.7;
   const count=5+floor(hash(seed+.1)*5),alert=rain>.65;
   const ang=.256+.137*sin(seed)+(season?.autumn||0)*.72;
   const u=cos(ang),v=sin(ang);
   for(let i=0;i<count;++i){
    const b=this.flock[i],rank=(i+1)>>1,side=i%2?1:-1;
    const part=rank*side*2.23+.31*sin(i+t*.97),along=lead-rank*1.72+.23*cos(t*1.7+i);
    b.x=sign*(along*u-part*v);
    b.z=-26-9*hash(seed+.13)+part*u+along*v;
    if(abs(b.x)>154)continue;
    b.a=atan2(v,u*sign);
    const glide=smooth(.59+.75*sin(age*1.3+i*.47));
    b.beat=t*(17.42+.38*sin(i*2))+i*1.54;b.amp=.14+.86*glide;
    b.pitch=.022*sin(b.beat-.56);
    b.bank=.063*sin(.92*t+i);
    b.y=10.1+rank*.25+.24*cos(i+t*.8)-.068*sin(b.beat)*glide+21*smooth((abs(b.x)-16)/43);
    b.state=alert?'穿雨过境':!i?'领飞':glide<.3?'滑翔':'列队迁飞';
    if(dt&&i<2&&age>=2.36+2.43*i&&age-dt<2.36+2.43*i)announce(g,b,'call');
    this.list.push(b)
   }
  }
  // Sweep over open water with feet first, then climb back to a broad
  // circuit. A canoe under the approach or a shot aborts a low pass.
  const b=this.eagle,cycle=floor(t/157),elapsed=t-cycle*157;
  if(elapsed>104||cycle>0&&hash(cycle+this.seed)>.7-.42*ice)return;
  const f=elapsed-17.4,angle=f*T/13.8,retreat=smooth((elapsed-79)/25);
  const arrival=cycle?smooth(1-elapsed/15):0;
  b.x=8+17*sin(angle)+161*retreat-149*arrival;
  b.z=-27+15*cos(angle)-87*retreat-82*arrival;
  const strike=f-41.4*Math.round(f/41.4);
  const dusk=rain>.68||elapsed>76;
  b.fear=max(0,b.fear-dt);
  if(hypot(g.p.x-b.x,g.p.z-b.z)<4.1&&abs(strike)<1.8)b.fear=3;
  b.evade=clamp((b.evade||0)+dt*(b.fear||dusk?.98:-.31));
  const drop=Math.exp(-strike*strike*.253)*(1-smooth(b.evade))*(1-smooth(ice*4))*(ice&&g.iceHoles&&window.Winter?.state?.(g,8,-12)>0?0:1);
  const high=12.5+1.81*sin(angle*.5)+ice*9;
  b.y=high*(1-drop)+.327*drop+24*(retreat+arrival);
  b.a=atan2(-15*sin(angle)-51*retreat+72*arrival,17*cos(angle)+76*retreat+136*arrival);
  b.reach=smooth((drop-.63)*3.3);
  b.pitch=.037+.45*strike*drop;
  b.bank=.388-.345*drop-.21*retreat;
  b.beat=t*14.44;
  b.amp=(.08+.72*smooth(sin(t*1.54)-.27))*(1-drop)+.82*smooth(strike*2)*drop;
  b.state=b.evade>.21?'拉高避让':drop>.93?'伸爪掠水':drop>.09?(strike<0?'俯冲捕鱼':'振翅爬升'):'盘旋巡视';
  if(dt&&strike>=0&&strike-dt<0&&drop>.99)this.splash(g,b);
  if(dt&&elapsed>=11&&elapsed-dt<11)announce(g,b,'call');
  this.list.push(b)
 }
 draw(g,m,ghost){
  const o=g.cam,day=clamp((sin((g.trial.hour-6)*PI/13)+.08)*2.8);
  for(const b of this.list){
   const {x,y,z,a}=b,d=hypot(x-o.eye[0],y-o.eye[1],z-o.eye[2]);
   if(d>139||ahead(o,x,y,z)<-2.1)continue;
   m.pose(x,y,z,a);
   if(b.kind==='loon'){
    if(d>59||y<-.56&&o.eye[1]>0)continue;
    if(day>.05&&b.depth<.38){
     ghost.pose(x,0,z,a);
     for(let i=0;i<2;i++){
      const r=fract(this.t*.62+b.i+.5*i);
      ripple(ghost,-.14-r*.87,0,.124+r*.56,(.47-.41*r)*(1-smooth(b.depth/.38)),day,1.22)
     }
    }
    swim(m,b,d<9?2:d<18?1:0)
   }else soar(m,b,d<11?2:d<(b.kind==='eagle'?32:24)?1:0)
  }
  for(const q of this.rings)if(ahead(o,q.x,0,q.z)>-2)ring(ghost,q,this.t);
  ghost.pose();m.pose()
 }
}
window.Birds=Birds;
function draw(m,g,cove,o){
  m.pose();g.pose();

  const fires=[];
  for(const f of cove.structures){
    if(f.id!=='fire'||!(f.life>0))continue;
    const d=hypot(f.x-o.eye[0],f.y-o.eye[1],f.z-o.eye[2]);
    if(d<96&&ahead(o,f.x,f.y+1.62,f.z)>-3.3)fires.push({f,d});
  }
  fires.sort((a,b)=>b.d-a.d);
  for(let i=0;i<fires.length;++i){
    const {f,d}=fires[i],rank=fires.length-i;
    const detail=d<13&&rank===1?2:d<36&&rank<=3?1:d<67&&rank<=7?0:-1;
    blaze(g,f,o,d,detail,cove.e);
  }
  m.pose();g.pose();
}
window.Wild={draw};
})();


