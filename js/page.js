{
const $=s=>document.querySelector(s),app=$('#app'),still=matchMedia('(prefers-reduced-motion:reduce)').matches,Y=self.yard,{KIND,pack,unpack}=self.yardCars,IMG='img/';
// 场景坐标：1 个单位等于 CSS 变量 --u，由渲染时的正交相机换算
const AX=[.8279,-.2341],TRAVEL=6.75,PAN=[4.86,-1.2],GEO={"frames":{"bg":[[-3.85,1.7],[15.8,12.6]],"palm":[[-3.85,1.7],[15.8,12.6]],"empty":[[0.0,1.15],[6.6,4.6]],"shadow":[[1.5,0.75],[10,5.6]],"truck":[[0.0,1.15],[6.6,4.6]],"wheels":[[0.0,0.4],[6.6,3.4]],"test":[[-0.6,0.9],[8.2,7]]},"led":[-2.7494910955429077,2.934257537126541],"ledw":2.2,"ledh":0.7087943601608276,"hubs":[[-1.221046507358551,-0.4727914035320282],[2.040952980518341,0.4496135115623474]],"hubw":0.68};
const u=n=>`calc(var(--u)*${n})`,put=(el,[[cx,cy],[w,h]])=>{el.style.cssText+=`;left:${u(cx-w/2)};top:${u(-(cy+h/2))};width:${u(w)};height:${u(h)}`};
for(const k of['bg','palm'])put($('#'+k),GEO.frames[k]);put($('#led'),[GEO.led,[GEO.ledw,GEO.ledh]]);
const hubs=[...document.querySelectorAll('.hub')];
// 背景图到了，场景才一起显出来，读数牌不会先悬在空白里
for(const ev of['load','error'])$('#bg').addEventListener(ev,()=>$('#yard').classList.add('lit'),{once:true});
// cars：今天登记的车；car：首页正在办的这辆；on：画面上画的这辆（登记时先画新车，登记完才算数）
// 两个厂各有各的车，yards 是架子，切厂的时候换一格
const shelf=()=>Y.seedCars().map(cars=>({cars,at:0}));
let yards=shelf(),spotEnt=Y.me().ent,cars=yards[spotEnt].cars,car=cars[0],on=car,full=true;
const stow=()=>{yards=yards.map((y,i)=>i===spotEnt?{cars,at:Math.max(0,cars.indexOf(car))}:y)},take=e=>{spotEnt=e;cars=yards[e].cars;car=cars[yards[e].at]||cars[0]};
const src=(id,f)=>{const e=$(id);e.hidden=!f;f?e.getAttribute('src')!==IMG+f&&(e.src=IMG+f):e.removeAttribute('src')};
const draw=()=>{const k=on.k,m='-'+(app.classList.contains('night')?'night':'day')+'.webp',b=full?k.img:k.bare;
 src('#body',b+m);src('#shadow',k.sh+m);src('#wheels',k.wheels&&'wheels'+m);hubs.forEach(h=>h.src=IMG+'hub'+m)};
const mount=(c,f=true)=>{on=c;full=f;const k=c.k,g=k.wheels?GEO.frames:null;put($('#shadow'),GEO.frames.shadow);put($('#body'),g?g.truck:k.frame);put($('#wheels'),GEO.frames.wheels);
 hubs.forEach((h,i)=>put(h,g?[GEO.hubs[i],[GEO.hubw,GEO.hubw]]:[k.hubs[i],[k.hubw,k.hubw]]));put($('#beam'),[[-3.95,-.95],[3.6,1.5]]);draw()};
const ready=()=>Promise.race([Promise.all([...document.querySelectorAll('#truck img[src]')].map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,4000))]);

// 七段显示屏
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg',' ':''};
const P={a:'5,0 35,0 30,6 10,6',b:'36,2 36,30 30,27 30,8',c:'36,34 36,62 30,56 30,37',d:'5,64 35,64 30,58 10,58',e:'4,34 4,62 10,56 10,37',f:'4,2 4,30 10,27 10,8',g:'6,32 11,29 29,29 34,32 29,35 11,35'};
const led=$('#led');const cells=[0,1,2,3,4].map(i=>24+i*56+(i===4?14:0));
led.innerHTML='<g transform="translate(0 18) skewX(-5)">'+cells.map((x,i)=>`<g transform="translate(${x+4} 0)" data-c="${i}">${Object.entries(P).map(([k,p])=>`<polygon data-s="${k}" points="${p}"/>`).join('')}</g>`).join('')+'<rect x="244" y="56" width="8" height="8" fill="#ff5533"/></g>';
const show=v=>{const s=(Number.isFinite(v)?v:0).toFixed(1).replace('.','').padStart(5,' ');led.querySelectorAll('[data-c]').forEach((g,i)=>{for(const p of g.children){const on=SEG[s[i]].includes(p.dataset.s);p.setAttribute('fill',on?'#ff5533':'#260e0a')}})};

// 车的位置 s（已开出的单位数）、镜头 c（0 到 1）、车身俯仰
const T={s:0,c:0,dip:0,z:0};
const paint=()=>{const m=(a,b)=>`translate3d(${u(a)},${u(b)},0)`;
 $('#truck').style.transform=m(-T.s*AX[0],-T.s*AX[1]);$('#world').style.transform=m(PAN[0]*T.c,PAN[1]*T.c);
 $('#body').style.transform=`translateY(${u(T.dip*.02)}) rotate(${-T.dip*.35}deg)`;
 $('#cam').style.transform=`translate(${26*Math.min(1,T.z)-18*Math.max(0,T.z-1)}px,${-70*T.z}px) scale(${1-.2*T.z})`;
 const deg=-T.s/(on.k.r||.47)*57.2958;for(const h of hubs)h.style.transform=`matrix(.8279,-.2341,0,.9087,0,0) rotate(${deg}deg)`};
let run=0;const anim=(ms,f)=>new Promise(ok=>{const id=++run;if(still){f(1);paint();return ok(true)}let t0;const step=t=>{if(id!==run)return ok(false);t0??=t;const k=Math.min(1,(t-t0)/ms);f(k);paint();k<1?requestAnimationFrame(step):ok(true)};requestAnimationFrame(step)});
const glide=k=>smooth(k**.92);
const ease=k=>1-(1-k)**3,smooth=k=>k*k*(3-2*k);
const move=(to,ms,e=smooth)=>{const a={...T};return anim(ms,k=>{for(const p in to)T[p]=a[p]+(to[p]-a[p])*e(k)})};
const settle=()=>anim(700,k=>{T.dip=Math.cos(k*11)*Math.exp(-4.5*k)*(1-k)});

let state='wait';
const f1=n=>(Math.round(n*10)/10).toLocaleString('zh-CN',{maximumFractionDigits:1});
const fx=n=>n.toLocaleString('zh-CN',{minimumFractionDigits:1}),off=c=>c.st==='done'||c.st==='gone',onsite=()=>cars.filter(c=>!off(c));
const NAMES={wait:'等过磅',read:'在磅上',unload:'在卸货',unsigned:'待签字'};
// 在场的车办到哪一步了
const stage=c=>c.st==='unload'&&Y.halfOf(c)?'没录完':NAMES[c.st];Y.stage=stage;
const thumb=(c,f=true)=>{const k=c.k,m=app.classList.contains('night')?'night':'day';return `<i class="th${k.wheels?'':' fit'}" aria-hidden="true"><img alt="" src="${IMG}${f?k.img:k.bare}-${m}.webp">${k.wheels?`<img alt="" src="${IMG}wheels-${m}.webp">`:''}</i>`};
// 在场不止一辆时，首页排成一排，点哪辆办哪辆；磅上正在称的时候不能换
const queue=()=>{const q=onsite(),lock=state==='drive'||state==='read';$('#onsite').hidden=!q.length||(q.length===1&&q[0]===car);$('#onsite').classList.toggle('lock',lock);
 const had=$('#onsite').contains(document.activeElement)?document.activeElement.dataset.car:null;$('#onsite').innerHTML=`<h2>在场 ${q.length} 车</h2><div class="q">${[...q].sort((a,b)=>(b===car)-(a===car)).map(c=>`<button data-car="${cars.indexOf(c)}" aria-pressed="${c===car}"${lock?' disabled':''}>${thumb(c,c.st==='wait'||c.st==='read')}<b>${c.s.name}</b><span>${stage(c)}</span></button>`).join('')}</div>`;if(had!=null)$(`[data-car="${had}"]`)?.focus({preventScroll:true});const row=$('#onsite .q');if(row)row.scrollLeft=0};
const ledger=()=>{const F=Y.flow;if(!F)return;const all=F.received(Y.today()).map(t=>({...t,st:F.state(t)})),lines=[...new Set(all.map(t=>t.line))].sort((x,y)=>x-y);
 $('#cnt').textContent=all.length;$('#tot').textContent=f1(all.reduce((a,t)=>a+t.jin,0));
 const row=t=>`<div>${t.name}<span>${t.plot}</span><p>${t.time}，磅单 ${t.no}</p></div><div class="r">${f1(t.jin)}<p${['待定价','待签字','回单待核对'].includes(t.st)?' class="hot"':''}>${t.st}</p></div>`;
 $('#rows').innerHTML=lines.map(l=>`<div class="grp"><h3>${l?`进了 ${l}号线`:'等进生产线'}</h3><ul>${all.filter(t=>t.line===l).map(t=>`<li><button type="button" class="see" data-slip="${t.no}">${row(t)}</button></li>`).join('')}</ul></div>`).join('')||'<p class="fine none">今天还没有收货。</p>'};
const NEW=['alt','new','新来一车'],more=()=>{const n=onsite()[0];return n?[NEW,['go','next',`接着办${n.s.name}`]]:[['alt','closing','收工检查'],['go','new','新来一车']]};
const AWAY='<button class="lnk" data-a="leave">未成交离场</button>';
const VIEW={
 wait:c=>[`${c.s.name}在等过磅`,`<span>${c.s.veh}，${Y.ago(c.at)}到场</span>${AWAY}`,[NEW,['go','weigh','录称重']]],
 drive:c=>[`${c.s.name}正在上磅`,`<span>车停稳后自动读数</span>`,[['go','','等读数稳定',1]]],
 read:c=>[`${fx(c.gross)} 公斤`,`<span>${c.s.name}的毛重</span>${AWAY}`,[['alt','again','重新读'],['go','use','用这个读数']]],
 unload:c=>Y.halfOf(c)?[`${c.s.name}这车没录完`,`<span>${Y.halfOf(c)}</span>${AWAY}`,[NEW,['go','resume','接着录这车']]]:[`${c.s.name}在卸货`,`<span>毛重 ${fx(c.gross)} 公斤</span>${AWAY}`,[NEW,['go','resume','接着录皮重']]],
 unsigned:c=>[`${c.s.name}还没签字`,`<span>${f1(c.t.jin)} 斤，等${c.s.name}签过磅确认</span>`,[NEW,['go','sign',`请${c.s.name}签字`]]],
 done:c=>['磅上没有车',`<span>${c.s.name} ${f1(c.t.jin)} 斤，已签字离场</span>`,more()],
 gone:c=>['磅上没有车',`<span>${c.s.name} ${Y.ago(c.at)}到场，${c.void?'磅单已作废，离场':'未成交离场'}</span>${c.void?'':'<button class="lnk" data-a="undo">撤销</button>'}`,more()]};
const say=(h,sub,now)=>{const a=$('h1'),c=$('#sub'),fill=()=>{a.textContent=h;a.classList.toggle('long',h.length>16);c.innerHTML=sub;a.classList.remove('out');c.classList.remove('out')};
 clearTimeout(say.t);if(now||still)fill();else{a.classList.add('out');c.classList.add('out');say.t=setTimeout(fill,180)}};
const set=(s,now)=>{state=s;if(s!=='drive')car.st=s;const [h,sub,b]=VIEW[s](car);say(h,sub,now);
 $('#dock').innerHTML=b.map(([k,act,t,off])=>`<button class="btn ${k}" data-a="${act}"${off?' disabled':''}>${t}</button>`).join('');$('#end').disabled=s==='drive';Y.tally();queue();now||refocus();Y.save()};
const buzz=()=>{try{navigator.vibrate?.(12)}catch{}};

// 车轴压上磅，读数才起来
const axle=(s,i)=>Math.min(1,Math.max(0,(s-(i?on.k.ax?.[1]??1.72:on.k.ax?.[0]??-2.22)-3.42)/.5));
async function rollOn(w0,from,ms,fr){let last=0;const tick=(k,v)=>{if(performance.now()-last>75||k===1){last=performance.now();show(v())}};
 if(!await anim(ms,k=>{const g=glide(k);T.s=from+(TRAVEL-from)*g;T.c=Math.max(T.c,smooth(k));T.dip=k<.3?-.5*Math.sin(k/.3*Math.PI):0;tick(k,()=>{const w=w0*(fr*axle(T.s,0)+(1-fr)*axle(T.s,1));return w?Math.max(0,w+(Math.random()-.5)*26):0})}))return false;
 if(!await anim(1500,k=>{T.dip=Math.cos(k*22)*Math.exp(-7*k);tick(k,()=>k===1?w0:Math.round((w0+Math.cos(k*19)*24*(1-k)**2)*2)/2)}))return false;show(w0);buzz();return true}
async function weigh(){set('drive');scrollTo({top:0,behavior:still?'auto':'smooth'});if(await rollOn(car.gross,T.s,3400,.42))set('read')}
async function again(){const w=car.gross;set('drive');if(await anim(1100,k=>show(k===1?w:w+Math.round(Math.cos(k*23)*9*(1-k))/2))){show(w);buzz();set('read')}}
// 换车厢：装满的和卸空的
const load=v=>{full=v;draw()};
// 车在哪：等过磅的停在磅前，在磅上的停在磅上，其余已经开走
const spot=c=>c.st==='wait'?{s:c.k.wait||0,c:0}:c.st==='read'?{s:TRAVEL,c:1}:{s:18,c:1};
const fade=async v=>{$('#truck').classList.toggle('off',v);if(!still)await new Promise(r=>setTimeout(r,v?170:0))};
// 换车、换屏没完成前不接受点击，否则手快时会把一辆车的数记到另一辆名下
// 手快连点：同一个地方三分之一秒内又点一下、这中间画面已经换了，多出来的不算；停一下再点、或者点别处，马上就接受
// 只量间隔，不看钟点：设备时间被调过也照常能点
const FAST=350,NEAR=48;let holds=0,tap={at:-1e4,x:0,y:0},moved=false,dockKey='';
const hold=f=>async(...a)=>{holds++;moved=true;try{return await f(...a)}finally{holds--}};
document.addEventListener('click',e=>{const real=e.isTrusted&&e.detail>0,at=performance.now(),again=real&&at-tap.at<FAST&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<NEAR;if(!again)moved=false;if(real)tap={at,x:e.clientX,y:e.clientY};
 if(holds||(again&&moved&&!e.target.closest('input,label'))){e.preventDefault();e.stopImmediatePropagation()}},true);
new MutationObserver(()=>{const k=[...document.querySelectorAll('#dock button')].map(b=>b.dataset.a).join();if(k!==dockKey){dockKey=k;moved=true}}).observe($('#dock'),{childList:true,subtree:true});
// 图片没取到：场景和车的位置空着，不露白框；照片和签名留着文字说明
document.addEventListener('error',e=>{if(e.target.matches?.('#yard img,.th img'))e.target.classList.add('lost')},true);document.addEventListener('load',e=>{e.target.classList?.remove('lost')},true);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const swap=async c=>{await change(c);const w=c.st==='wait';if(await move({...spot(c),z:0},w?1100:500,w?ease:smooth)&&w)settle()};
const change=hold(async(c,quiet)=>{await fade(true);car=c;const p=spot(c);mount(c,c.st==='wait'||c.st==='read');show(c.st==='read'?c.gross:0);T.dip=0;T.s=c.st==='wait'?-4.5:p.s;paint();quiet||set(c.st);scrollTo({top:0,behavior:still?'auto':'smooth'});await Promise.race([ready(),wait(1200)]);fade(false)});
async function reset(){ledger();mount(car);set('wait');show(0);T.s=-1.5;$('#truck').classList.remove('off');if(await anim(1000,(c=>k=>{T.s=-1.5*(1-ease(k));T.c=c*(1-smooth(k));T.dip=0})(T.c)))settle()}
// 首页和录称重两屏切换，场景一直在
// 换了一屏，原来的焦点没了：落到这一屏的标题上，键盘和读屏从这里往下走
const refocus=()=>{const a=document.activeElement;if(a&&a!==document.body&&a.isConnected&&a.getClientRects().length)return;$('h1').focus({preventScroll:true})};
const view=async v=>{const was=app.dataset.view;if(v===was)return;app.classList.add('swapping');if(!still)await new Promise(r=>setTimeout(r,170));app.dataset.view=v;for(const [id,k] of Object.entries({book:'home',form:'settle',sign:'sign',arrive:'arrive',day:'day',mine:'mine',staff:'staff',post:'post'}))$('#'+id).hidden=v!==k;head();refocus();scrollTo(0,0);requestAnimationFrame(()=>app.classList.remove('swapping'))};

const sheet=$('#sheet'),veil=$('#veil');let back;
const open=(h,p,extra,acts)=>{back=document.activeElement;sheet.innerHTML=`<h2 id="st">${h}</h2>${p?`<p>${p}</p>`:''}${extra||''}<div class="acts">${acts.map(([k,a,t])=>`<button class="btn ${k}" data-a="${a}">${t}</button>`).join('')}</div>`;sheet.classList.add('on');veil.classList.add('on');sheet.querySelector('.acts button:last-child').focus({preventScroll:true})};
const close=()=>{if(!sheet.classList.contains('on'))return;sheet.classList.remove('on');veil.classList.remove('on');back?.isConnected&&back.focus({preventScroll:true});refocus()};
const LOOK='yard-look';let look='auto';try{look=localStorage.getItem(LOOK)||'auto'}catch{}
const dress=()=>{const h=new Date().getHours(),n=look==='night'||(look==='auto'&&(h>=18||h<6));app.classList.toggle('night',n);document.documentElement.classList.toggle('night',n);const m=n?'night':'day';
 $('#bg').src=`${IMG}bg-${m}.webp`;draw();queue();$('#palm').src=IMG+'palm-day.webp';$('#palm').style.display=n?'none':''};
const account=()=>{const p=Y.me();open(p.n,p.at,`<div class="seg" role="group" aria-label="画面">${[['auto','跟着时间'],['day','白天'],['night','夜里']].map(([k,t])=>`<button data-look="${k}" aria-pressed="${look===k}">${t}</button>`).join('')}</div><div class="opts more">${p.sign?'<button type="button" data-a="signature">我的签名</button>':''}<button type="button" data-a="restart">从头再看，换回初始数据</button></div>`,[['alt','close','关掉']]);const s=sheet.querySelector('.seg'),o=sheet.querySelector('.opts');s.insertAdjacentHTML('beforebegin','<button type="button" class="btn go sw" data-a="switch">换岗位</button>');o.insertAdjacentHTML('afterend','<h3 class="lk">画面</h3>');sheet.querySelector('.lk').after(s)};
const zoom=to=>{const z=T.z;return anim(480,k=>{T.z=z+(to-z)*smooth(k)})};
const later=(h,p)=>open(h,p,'',[['go','close','知道了']]);
const DO={weigh,again,close,leave:()=>open(`${car.s.name}未成交离场？`,`车会从在场名单里移除${car.st==='wait'?'':'，称过的数不算'}。正式系统要写原因。`,'',[['alt','close','再等等'],['go','left','确认离场']]),
 // 等过磅的往后退；上过磅的往前开走；撤销以后回到原来那一步，录过的还在
 left:async()=>{close();const was=car.was=car.st,s0=T.s,w=was==='read'?car.gross:car.d?.read?car.tare:0;car.st='gone';buzz();if(app.dataset.view==='settle')await Y.leave('gone');else set('gone');
  if(was==='wait')return anim(1500,k=>{T.s=s0-9*k*k;T.dip=0});if(s0<14&&await anim(1500,k=>{T.s=s0+11.5*k*k;T.dip=0;show(k<.25?w*(1-k*4):0)}))show(0)},
 undo:async()=>{if(car.void)return;const was=car.was||'wait';if(was!=='wait'){car.st=was;return swap(car)}set('wait');if(await move(spot(car),1300,ease))settle()},next:()=>{const n=onsite()[0];n&&swap(n)},
 restart:()=>$('#end').disabled?later('车正在上磅','等读数稳了，再从头看。'):open('从头再看？','您刚才录的都会清掉，换回初始数据。','',[['alt','close','不用'],['go','restartOk','清掉重来']]),
 restartOk:()=>{close();Y.fresh();Y.forget();hold(()=>Promise.all([view('home'),zoom(0)]))().then(reset)},
};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.look){look=b.dataset.look;try{localStorage.setItem(LOOK,look)}catch{}dress();sheet.querySelectorAll('[data-look]').forEach(x=>x.setAttribute('aria-pressed',x===b));return}if(b.dataset.car){const c=cars[b.dataset.car];if(c&&c!==car)swap(c);return}DO[b.dataset.a]?.()});
veil.addEventListener('click',close);document.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='Tab'&&sheet.classList.contains('on')){const f=[...sheet.querySelectorAll('button:not([disabled]),input')],i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}}});
$('#who1').addEventListener('click',account);

app.style.setProperty('--top',`calc(env(safe-area-inset-top,0px) + ${u(5.75)} + 62px)`);
// 首页右上角是账号，别的页左上角是返回；“全部岗位”在地磅首页也能退回总览
// 左上角返回：各屏登记自己的退法，点一次只退一层
const backs={};Y.onBack=(v,f)=>{backs[v]=f};$('#back').addEventListener('click',()=>backs[app.dataset.view]?.());Y.goBack=()=>backs[app.dataset.view]?.();DO.back=Y.goBack;
// 首页才能换岗位、开账号；二级页上姓名只是文字
const meOn=x=>{$('#me').hidden=!x;$('#who1').disabled=!x};
const head=()=>{const v=app.dataset.view,top=v==='home';$('#back').hidden=!(!top||Y.me().k==='all');meOn(top)};
Y.start=()=>{take(Y.me().ent);mount(car,car.st==='wait'||car.st==='read');dress();Object.assign(T,spot(car));show(car.st==='read'?car.gross:0);ledger();set(car.st,1);const roll=car.st==='wait'&&!still&&Y.me().k==='scale';if(roll)T.s=-1.5;paint();
 if(roll)ready().then(()=>{if(state==='wait'&&T.s<0&&app.dataset.view==='home'){const to=spot(car).s;anim(1100,k=>{T.s=-1.5+(to+1.5)*ease(k)}).then(ok=>ok&&settle())}})};
Object.assign(Y,{refocus,meOn,IMG,$,app,still,T,VIEW,DO,anim,smooth,ease,settle,glide,show,say,set,view,zoom,load,buzz,open,close,later,f1,fx,move,mount,ready,fade,rollOn,swap,change,spot,thumb,paint,hold,ledger,tally(){},
 car:()=>car,cars:()=>cars,onsite,idle:()=>!holds,
 add:c=>{cars.push(c);car=c},
 head,dress,clearDay:d=>{cars=cars.filter(c=>!off(c)||c===car||Y.iso(c.at)===d)},
 // 提交过磅就进账，生产马上能看到；单号和日子按提交那一刻
 book:old=>{const {s,t}=car;if(old)return Y.flow.amend(old.no,{...t,pics:{车货:car.pic,...t.pics}});car.st='unsigned';Y.flow.addTicket({...t,sid:s.id,name:s.name,plot:s.plot||'收购商',type:s.type,pics:{车货:car.pic,...t.pics}});ledger()},
 // 签完字才能定价、付款；签字时间照实写
 signed:sig=>{car.st='done';Y.flow.confirm(car.t.no,sig);ledger()},
 // 换到哪个厂，就把哪个厂的车摆出来
 useEnt:e=>{if(e===spotEnt)return;stow();take(e);mount(car,car.st==='wait'||car.st==='read');Object.assign(T,spot(car),{dip:0});paint();show(car.st==='read'?car.gross:0);state=car.st;ledger();set(car.st,1)}});
Y.part('cars',()=>{stow();return yards.map(y=>({at:y.at,cars:y.cars.map(pack)}))},v=>{if(v.length!==2||!v.every(y=>y.cars?.length))throw Error('车不对');yards=v.map(y=>({at:y.at,cars:y.cars.map(unpack)}));take(Y.me().ent)});
const fresh=Y.fresh;Y.fresh=()=>{fresh?.();yards=shelf();take(0)};
}
