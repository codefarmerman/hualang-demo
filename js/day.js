{
// 收工检查：先办完四样（没过完磅、没签字、没定价、磅单缺号）才能收工，其余只提醒。地磅员和出纳能收工，厂长只看
const Y=self.yard,{$,app,still,T,DO,VIEW,set,say,show,view,buzz,open,close,move,f1,hold}=Y,F=Y.flow,{no7}=F,s=()=>F.s();
let on=Y.today(),pick=null,why=''; // on：正在看哪一天。页面开着过了零点，收的仍然是这一天
const isNow=()=>on===Y.today(),range=g=>no7(g.from)+(g.to>g.from?` 到 ${no7(g.to)}`:''),D=()=>isNow()?'今天':Y.dayName(on);
const unsignedOf=d=>Y.cars().filter(c=>c.st==='unsigned'&&c.t.d===d),carsOf=d=>d===Y.today()?Y.onsite().filter(c=>c.st!=='unsigned'||c.t.d===d):unsignedOf(d);
const todo=d=>[...carsOf(d).map(c=>({c})),...F.gaps(d).map(g=>({g}))],unpriced=d=>F.unpriced().filter(t=>t.d===d),count=(d=on)=>todo(d).length+(unpriced(d).length?1:0); // 价一天定一次，几车没价都只算一件事
const unpaid=d=>new Set(F.tickets(d).filter(t=>t.price&&!F.isPaid(t)).map(t=>t.name)).size,voids=d=>s().voids.filter(v=>v.d===d);
const waiting=d=>F.waiting().filter(t=>t.d<=d).length,dryAt=(st,d)=>s().dry.filter(x=>x.st===st&&Y.iso(x.at)<=d).length,docs=d=>F.unsigned().filter(([,x])=>Y.iso(x.rat||x.at)<=d).length;
const noInv=d=>s().pays.filter(b=>b.d===d&&b.st==='paid'&&!b.inv).length,odd=d=>s().pays.filter(b=>b.d===d&&b.st==='check').length,paid=d=>s().pays.filter(b=>b.d===d&&b.st==='paid').length;
// 收工时记下当时的状况；之后车次、定价、付款、缺号有变化，旧附件包就过期，要重新收工出新版
const mark=d=>JSON.stringify([carsOf(d).map(c=>[c.s.id,c.at]),F.tickets(d).map(t=>[t.no,t.price,F.isPaid(t),t.batch]),voids(d).map(v=>[v.from,v.to,v.why]),s().pays.filter(b=>b.d===d).map(b=>[b.id,b.st,b.got])]);
const packs=(d=on)=>s().packs[d]||[],last=d=>packs(d).at(-1),shut=(d=on)=>!!last(d)&&last(d).mark===mark(d),stale=(d=on)=>packs(d).length>0&&!shut(d);
// 以前有业务、还没收工的日子。收过工、只是后来又付了款的不算没收工，单列为附件包要更新
const open_=d=>!packs(d).length||count(d)>0;
const lateDays=()=>[...new Set([...s().tickets.map(t=>t.d),...Y.cars().filter(c=>c.st==='unsigned').map(c=>c.t.d),...F.gaps().map(g=>g.d)])].filter(d=>d<Y.today()&&open_(d)).sort(),staleDays=()=>Object.keys(s().packs).filter(d=>d<Y.today()&&stale(d)&&!open_(d)).sort();
// 能翻看的日子：今天，和前面有过业务的，最多三天
const openDays=()=>[...new Set([...s().tickets.map(t=>t.d),...Object.keys(s().packs),Y.today()])].sort().slice(-3);
Y.closing={count,shut,stale,lateDays,packs};

const WORK={wait:['还没过磅','去过磅'],read:['在磅上，还没录完','接着录'],unload:['还没录完','接着录'],unsigned:['还没签过磅确认','去签字']};
const SLIP='<svg class="slipi" viewBox="0 0 48 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M13 5h22v30l-3.700-2.600-3.600 2.600-3.700-2.600-3.700 2.600-3.600-2.600L13 35z" stroke-dasharray="4 3"/><path d="M18.500 14h11M18.500 20h7" stroke-linecap="round"/></svg>';
const canCar=()=>Y.is('scale'),canShut=()=>Y.is('scale','cash');
const job=(i,face,name,sub,act,off)=>`<li><button type="button" class="job" data-job="${i}"${off?' disabled':''}>${face}<div><b>${name}</b><p>${sub}</p></div><em>${act}</em></button></li>`;
const soft=(t,p,n,u,to,say='去看')=>!n?'':`<li><div>${t}<p>${p}</p></div><div class="r">${n}<small>${u}</small>${Y.ui.maySee(to)?`<button type="button" class="lnk" data-go="${to}" aria-label="${say}：${t}">${say}</button>`:''}</div></li>`;
const list=()=>{const y=todo(on),p=unpriced(on),onScale=Y.car().st==='read'?Y.car():null,late=lateDays().filter(d=>d!==on),olds=staleDays().filter(d=>d!==on),
 rest=olds.map(d=>`<li><div>${Y.dayName(d)}的附件包要更新<p>收工以后又有付款或改动</p></div><div class="r"><button type="button" class="lnk" data-late="${d}" aria-label="去更新${Y.dayName(d)}的附件包">去更新</button></div></li>`).join('')+soft('还没进生产线','明天接着显示',waiting(on),'车','prod')+soft('出了料，干果仓还没签收','仓管签收才进库存',dryAt('way',on),'批','store')+soft('干果仓退回，等班长核对重量','核对以后重新送干果仓',dryAt('back',on),'批','prod')+soft('定了价还没付款','附件包封面标红',unpaid(on),'人','cash',Y.is('cash')?'去付款':'去看')+soft('回单金额对不上','附件包封面标红',odd(on),'笔','cash',Y.is('cash')?'去核对':'去看')+soft('付了款，还没填发票号','会计回填',noInv(on),'笔','inv')+soft('厂长还没签字的单据','单据上标“待厂长签字”',docs(on),'张','fsign',Y.is('boss')?'去签字':'去看');
 const row=({c,g},i)=>c?job(i,Y.thumb(c,c.st==='wait'||c.st==='read'),c.s.name,WORK[c.st][0],!canCar()?'地磅员办':onScale&&c!==onScale?'先办磅上的':WORK[c.st][1],!canCar()||(onScale&&c!==onScale)):job(i,SLIP,range(g),g.to>g.from?`这 ${g.to-g.from+1} 张磅单没登记`:'这张磅单没登记',canShut()?'说明原因':'没说明',!canShut());
 $('#jobs').innerHTML=(late.length?`<div class="grp"><h3 aria-level="2">前面还没收工</h3><ul class="duty">${late.map(d=>`<li><button type="button" class="job" data-late="${d}"><div><b>${Y.dayName(d)}</b><p>${count(d)?`还有 ${count(d)} 件事要先办`:'可以收工了'}</p></div><em>去收工</em></button></li>`).join('')}</ul></div>`:'')
 +(stale()?`<p class="note">第 ${packs().length} 版附件包过期了：收工以后又有变化。办完再收一次工，生成第 ${packs().length+1} 版，旧的留着备查。</p>`:'')
 +(y.length?`<div class="grp"><h3 aria-level="2">${canCar()?'您来办':'要先办完'}</h3><ul class="duty">${y.map(row).join('')}</ul></div>`:'')
 +(p.length?`<div class="grp" id="boss"><h3 aria-level="2">等厂长定价</h3><ul><li><div>${D()}的收购价<p>${p.length} 车在等</p></div><div class="r">${f1(F.sum(p,t=>t.jin))}<small>斤</small></div></li></ul><button type="button" class="lnk" data-a="toPrice">去定价</button></div>`:'')
 +(rest?`<div class="grp"><h3 aria-level="2">不拦收工</h3><ul class="soft">${rest}</ul></div>`:'')
 +(voids(on).length?`<div class="grp"><h3 aria-level="2">已登记作废</h3><ul>${voids(on).map(v=>`<li><div>${range(v)}<p>${v.name?`${v.name}，`:''}${v.why}，${Y.ago(v.at)}${v.name?'作废':'登记'}</p></div>${canShut()&&!v.name?`<button type="button" class="lnk" data-unvoid="${v.from}">撤销</button>`:''}</li>`).join('')}</ul></div>`:'')};
const paper=()=>{const k=last(),n=packs().length,row=(a,b,v,u,f)=>`<div><dt>${a}</dt><dd class="why${f?' flag':''}">${b}</dd><dd class="v">${v}<small>${u}</small></dd></div>`;
 $('#pv').textContent=`${isNow()?'':on+'，'}第 ${n} 版`;$('#pn').textContent=k.n;
 $('#pcalc').innerHTML=row('结算重量','',f1(k.jin),'斤')+row('过磅确认单','都签过字',k.n,'张')+row('作废磅单',k.voids?'原因已写':'没有缺号',k.voids,'张')+row('已付批次','',k.paid,'笔')+row('没付款',k.unpaid?'封面标红':'',k.unpaid,'人',k.unpaid)+row('回单不符',k.odd?'封面标红':'',k.odd,'笔',k.odd);
 $('#pold').textContent=n>1?`前面 ${n-1} 版留着备查：${packs().slice(0,-1).map((p,i)=>`第 ${i+1} 版 ${Y.ago(p.at)}`).join('，')}。`:''};
const title=now=>{const n=count(),m=todo(on).length;say(...(shut()?[`${D()}收工了`,`<span>${last().by}${Y.ago(last().at)}收工</span>`]:!n?[`${D()}可以收工了`,`<span>剩下的不拦，${isNow()?'明天接着办':'接着办就行'}</span>`]:m?[`${isNow()?'':D()}还有 ${n} 件事`,'<span>办完才能收工</span>']:['等厂长定价','<span>别的都办完了</span>']),now)};
// 底下的按钮直接去办第一件；只剩定价时，指给他看还差哪天的价
// 磅上一次只能停一辆：有车在磅上就先办它，哪怕翻看的是前一天
const first=()=>{const y=todo(on).filter(x=>x.g||canCar()),r=Y.onsite().find(c=>c.st==='read');return r&&y.some(x=>x.c)?{c:r}:y[0]};
const next=()=>{const t=first();return t?`<button class="btn go" data-a="dayNext">${t.c?`先办${t.c.s.name}这车`:`说明 ${no7(t.g.from)}`}</button>`:unpriced(on).length?'<button class="btn go todo" data-a="dayBoss">厂长定完价才能收工</button>':'<button class="btn go todo" data-a="dayCars">等地磅员办完这几车</button>'};
const dock=()=>{app.dataset.dock='day';const n=count();$('#dock').innerHTML=shut()||!canShut()?`<button class="btn go" data-a="dayHome">${from&&from[0]!==Y.me().home?'返回':'回首页'}</button>`:n?next():`<button class="btn go" data-a="shutDay">${packs().length?'重新收工':'收工'}</button>`};
const tabs=()=>{const ds=openDays(),e=$('#days');e.hidden=ds.length<2;e.innerHTML=e.hidden?'':ds.map(d=>`<button type="button" data-day="${d}" aria-pressed="${d===on}">${Y.dayName(d)}</button>`).join('')};
const face=now=>{const x=shut();tabs();$('#jobs').hidden=x;$('#pack').hidden=!x;x?paper():list();title(now);dock();tally()};
// 首页那一行，和灯要不要关
const tally=()=>{const d=Y.today(),x=shut(d),n=count(d),late=lateDays();$('#blk').textContent=x?'已收工':n?`${n} 项要先处理`:stale(d)?'有新业务，要重新收工':'可以收工';app.classList.toggle('shut',x&&isNow());$('#late').hidden=!late.length;if(late.length)$('#late').innerHTML=`${Y.dayName(late[0])}还没收工<span>去收工</span>`};
Y.tally=tally;Y.dayFace=()=>{if(app.dataset.view==='day')face(1)};
for(const k of['done','gone']){const f=VIEW[k];VIEW[k]=c=>shut(Y.today())?['今天收工了',k==='gone'?c.void?f(c)[1]:`<span>${c.s.name}未成交离场</span><button class="lnk" data-a="undo">撤销</button>`:`<span>第 ${packs(Y.today()).length} 版附件包已生成</span>`,[['alt','new','新来一车'],['go','closing','看附件包']]]:f(c)}

// 离开首页去别的屏。未成交离场的车是往外退的，先藏起来，别让它倒穿过地磅
Y.visit=async(v,to)=>{if(Y.car().st==='gone'&&T.s<14){await Y.fade(true);T.s=18;await Promise.all([view(v),move({s:18,c:1,dip:0,...to},480)]);return Y.fade(false)}
 await Promise.all([view(v),move({...Y.spot(Y.car()),dip:0,...to},480)])};
// 从哪一页点进来的，返回就回哪一页；地磅员回地磅首页
let from=null;const enter=hold(async d=>{if(app.dataset.view!=='day')from=app.dataset.view==='post'&&!Y.is('scale')?Y.ui.here():null;on=d;app.dataset.dock='';$('#dock').innerHTML='';Y.toYard();face();if(Y.car().st!=='read')show(0); // 车不在磅上了，屏上归零
 await Y.visit('day',{z:1})});
DO.closing=()=>enter(Y.today());DO.closingLate=()=>enter(lateDays()[0]||Y.today());
const home=hold(async()=>{const c=Y.car();app.dataset.dock='';set(c.st);await Promise.all([view('home'),move({...Y.spot(c),z:0,dip:0},480)])});
Y.yardHome=home;DO.dayHome=()=>Y.is('scale')?home():from?Y.ui.go(from[0],from[1],true):Y.goHome();Y.onBack('day',()=>DO.dayHome());
// 去办这辆车：没过磅的回首页，录了一半的接着录，没签字的直接签
const go=hold(async c=>{app.dataset.dock='';$('#dock').innerHTML='';if(c!==Y.car())await Y.change(c,true);if(c.st==='unload')return DO.resume();if(c.st==='unsigned')return DO.sign();await home()});
const point=b=>{if(!b)return;b.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});b.classList.remove('need');void b.offsetWidth;b.classList.add('need');b.querySelector('button:not([disabled])')?.focus({preventScroll:true})};
DO.dayBoss=()=>point($('#boss'));DO.dayCars=()=>point($('#jobs .duty'));
DO.toPrice=()=>Y.is('boss')?Y.post('price',{p:{}}):open('定价由郑文海来办','只有厂长能定价。要接着演示，可以换成厂长，定完再换回来收工。','',[['alt','close','知道了'],['go','asBoss','换成厂长']]);
DO.asBoss=()=>{close();Y.as('boss',()=>Y.post('price',{p:{}}))};
// 收工后按钮马上换了用处，停半秒多再接受点击，免得连点误触
DO.shutDay=hold(async()=>{if(count()||shut()||!canShut())return;const ts=F.tickets(on),p=Y.me(),who=p.k==='all'?Y.people.scale.n:p.n,k={n:ts.length,jin:F.d1(F.sum(ts,t=>t.jin)),voids:F.sum(voids(on),v=>v.to-v.from+1),paid:paid(on),unpaid:unpaid(on),odd:odd(on),mark:mark(on),at:Date.now(),by:who};F.up({packs:{...s().packs,[on]:[...packs(),k]}});buzz();face();$('#day').classList.add('stamped');scrollTo({top:0,behavior:still?'auto':'smooth'});$('#dock .go').focus({preventScroll:true});setTimeout(()=>$('#day').classList.remove('stamped'),1400);await new Promise(r=>setTimeout(r,still?0:700))});

// 缺号说明
DO.dayNext=()=>{const t=first();t&&(t.c?go(t.c):ask(t.g))};
const WHY=['打印错误已作废','卖货人取消过磅'];
const ask=g=>{pick=g;why='';open(`磅单 ${range(g)}`,'纸质磅单真的作废了，才在这里登记。单子还在的，回去补录称重，缺号会自动消掉。',`<div class="opts" role="group" aria-label="缺号原因">${WHY.map(w=>`<button type="button" data-why="${w}" aria-pressed="false">${w}</button>`).join('')}</div>`,[['alt','close','先不登记'],['go','voidOk','登记作废']])};
DO.voidOk=()=>{if(!pick||!canShut())return;if(!why){const o=$('#sheet .opts');o.classList.remove('need');void o.offsetWidth;o.classList.add('need');o.firstChild.focus();return}F.up({voids:[...s().voids,{...pick,why,at:Date.now()}].sort((a,b)=>a.from-b.from)});pick=null;close();face();$('#dock .btn').focus({preventScroll:true})};
$('#sheet').addEventListener('click',e=>{const b=e.target.closest('[data-why]');if(!b)return;why=b.dataset.why;$('#sheet').querySelectorAll('[data-why]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
$('#day').addEventListener('click',e=>{const j=e.target.closest('[data-job]'),v=e.target.closest('[data-unvoid]'),l=e.target.closest('[data-late],[data-day]'),g=e.target.closest('[data-go]');if(l){on=l.dataset.late||l.dataset.day;face();scrollTo(0,0)}else if(g)Y.post(g.dataset.go,g.dataset.go==='fsign'?{off:new Set()}:{});else if(j){const {c,g}=todo(on)[j.dataset.job]||{};c?go(c):g&&ask(g)}else if(v){F.up({voids:s().voids.filter(x=>x.from!==+v.dataset.unvoid)});face();$('#dock .btn').focus({preventScroll:true})}});
let night=app.classList.contains('night');new MutationObserver(()=>{const n=app.classList.contains('night');if(n!==night){night=n;if(app.dataset.view==='day'&&!shut())list()}}).observe(app,{attributes:true,attributeFilter:['class']});
const fresh=Y.fresh;Y.fresh=()=>{fresh();on=Y.today();pick=null;app.dataset.dock=''};
}
