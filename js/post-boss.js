{
// 厂长：总览、收购定价、签字、今日抽查、看各岗位；“全部岗位”的总览也在这里
const Y=self.yard,{$,app,still,close,later,hold,buzz,f1}=Y,F=Y.flow,{PAGE,ACT,ui}=Y,{ask,safe,grp,job,line,need,refresh,go,row,face,shot}=ui,{f2,when,sum}=F,{money,yuan,big,invs,key,lack,docPaper,slipPaper}=Y.office;
const todoOf={kiln:()=>{const n=F.waiting().length,d=F.s().lines.filter(F.isDue).length,b=F.s().dry.filter(x=>x.st==='back').length;return[b?`${b} 批等核对重量`:'',n?`${n} 车等进线`:'',d?`${d} 条线可以出料`:''].filter(Boolean).join('，')},wh:()=>{const w=F.s().dry.filter(x=>x.st==='way').length,o=F.s().orders.length;return[w?`${w} 批等签收`:'',o?`${o} 单等装车`:''].filter(Boolean).join('，')},sale:()=>{const n=F.s().ships.filter(x=>x.st==='way').length;return n?`${n} 张出库单等验收`:''},cash:()=>{const u=F.uncut().filter(t=>F.payOk(t.name)).length,o=F.s().pays.filter(b=>b.st!=='paid').length;return[u?`${u} 车等截单`:'',o?`${o} 笔没付清`:''].filter(Boolean).join('，')},acct:()=>{const n=invs().filter(x=>!x.inv).length;return n?`差 ${n} 个发票号`:''},scale:()=>{const n=Y.onsite().length;return n?`${n} 辆车在场`:''}};
const badPay=()=>F.uncut().filter(t=>!F.payOk(t.name));
// 需要关注：只列现在有的
const watch=()=>{const s=F.s(),today=F.tickets(Y.today()),n=(t,v,u,to,bad)=>v?[t,v,u,to,bad]:null;return[
 n('在场还没过磅的车',Y.onsite().filter(c=>c.st!=='unsigned').length,'辆','yardlog'),n('过了磅还没签确认',Y.cars().filter(c=>c.st==='unsigned').length,'辆','yardlog'),n('签了确认，等定价',F.unpriced().length,'车','price'),
 n('定了价还没付款',new Set(F.tickets().filter(t=>t.price&&!F.isPaid(t)).map(t=>t.name)).size,'人','cash'),n('回单金额对不上',s.pays.filter(b=>b.st==='check').length,'笔','cash',1),n('收款户名不是本人，已拦下',new Set(badPay().map(t=>t.name)).size,'人','cash',1),
 n('抽查有疑问，还没查清',doubts().length,'张','audit',1),n('抽查过又改了价，要重新抽查',again().length,'张','audit',1),n('没有手写签名，按的手印',today.filter(t=>t.sig.print).length,'车','yardlog'),n('皮重用预置，没有实称',today.filter(t=>t.preset).length,'车','yardlog'),n('磅单缺号没说明',F.gaps().length,'处','yardlog',1),
 n('过了磅还没进线',F.waiting().length,'车','prod'),n('到时间还没出料的线',s.lines.filter(F.isDue).length,'条','prod',1),n('干果仓退回，等班长核对重量',s.dry.filter(x=>x.st==='back').length,'批','prod',1),n('出了料，干果仓还没签收',s.dry.filter(x=>x.st==='way').length,'批','store'),n('等装车的销售单',s.orders.length,'张','store'),
 n('出库单还没登记验收',s.ships.filter(x=>x.st==='way').length,'张','sale'),n('客户全部不收，等处理',s.ships.filter(x=>x.st==='hold').length,'张','sale',1),n('验收了还没开发票',s.ships.filter(x=>x.st==='ok'&&!x.inv).length,'张','inv')].filter(Boolean)};
// 异常排前面，正常在办的排后面。哪些算异常是演示暂定
const wrow=([t,v,u,to])=>`<li><button type="button" class="job thin" data-do="look:${to}"><div><b>${t}</b></div><em class="n">${v}<small>${u}</small></em></button></li>`;
PAGE.watch={role:'boss',scene:'plant',sub:true,view:()=>{const w=watch(),bad=w.filter(x=>x[4]),rest=w.filter(x=>!x[4]);return{h:bad.length?`${bad.length} 件异常`:w.length?'没有异常':'没有要留意的事',sub:rest.length?`另有 ${rest.length} 件在办`:'只列现在有的',html:grp('异常',bad.map(wrow).join(''),'bad')+grp('在办',rest.map(wrow).join(''))}}};
// 价按天定：prior 是前一个有收购的日子，用来照填和比对；still_ 是定了价、还能改的日子
const priceAt=d=>F.s().prices[d],prior=d=>Y.history.days().filter(x=>x.d<d&&x.mx).at(-1),sumJin=ts=>F.d1(sum(ts,t=>t.jin)),unDays=()=>[...new Set(F.unpriced().map(t=>t.d))].sort();
const canRe=d=>{const k=F.locked(d);return !!priceAt(d)&&!k.cut&&!k.paid},still_=()=>Object.keys(F.s().prices).filter(d=>canRe(d)&&(F.tickets(d).length||d===Y.today())).sort().reverse();
// 全流程一条：货到了哪一步，每一段一个数，点一段去那个岗位
const wan=n=>n>=1e4?`${(n/1e4).toFixed(1)}万`:f1(Math.round(n));
const band=()=>{const s=F.s(),c=(to,name,v,u)=>`<button type="button" data-do="look:${to}" aria-label="${name}，${v} ${u}"><span>${name}</span><b>${v}</b><small>${u}</small></button>`;
 return `<div class="band" role="group" aria-label="全流程进度">${c('yardlog','地磅',Y.onsite().length,'车在场')+c('prod','生产',s.lines.filter(l=>F.stat(l)==='run').length,'线在产')+c('store','干果仓',wan(F.stock()),'斤库存')+c('sale','销售',s.ships.filter(x=>x.st==='way').length,'单在途')+c('cash','付款',new Set(F.tickets().filter(t=>t.price&&!F.isPaid(t)).map(t=>t.name)).size,'人待付')}</div>`};
const kpi=xs=>`<dl class="kpi k4">${xs.map(([t,v,u,s])=>`<div><dt>${t}</dt><dd>${v}<small>${u}</small></dd><dd class="s">${s}</dd></div>`).join('')}</dl>`;
PAGE.boss={role:'boss',scene:'plant',view:()=>{const ts=F.received(Y.today()),due=F.s().lines.filter(F.isDue).length,un=F.unpriced(),ud=unDays(),re=still_(),fs=F.unsigned(),pr=ts.filter(t=>t.price),dp=priceAt(Y.today()),pp=prior(Y.today()),w=watch(),bad=w.filter(x=>x[4]).length,H=Y.history,out=F.d1(sum(F.s().dry.filter(x=>Y.iso(x.at)===Y.today()),x=>x.jin)),owe=F.tickets().filter(t=>t.price&&!F.isPaid(t)),yd=H.total(H.days().filter(x=>x.d===Y.shift(Y.today(),-1)));
 return{h:un.length?ud.length>1?`${ud.length} 天的价还没定`:`${Y.dayName(ud[0])}还没定价`:fs.length?`${fs.length} 张单等签字`:'今天的都办完了',sub:un.length?`${un.length} 车在等${fs.length?`，还有 ${fs.length} 张单等签字`:''}`:fs.length?'办完就没有了':'可以看看各岗位',
 html:band()+kpi([['今天收了青果',f1(sum(ts,t=>t.jin)),'斤',`昨天 ${f1(yd.jin)}`],['今天的收购价',dp?f2(dp.p):'未定',dp?'元/斤':'',dp?`${pr.length} 车，${big(sum(pr,F.amt))} 元`:pp?`${Y.dayName(pp.d)} ${f2(pp.mx)}`:''],['今天出料',f1(out),'斤',due?`另有 ${due} 条线可以出料`:`昨天 ${f1(yd.dry)}`],['待付货款',big(sum(owe,F.amt)),'元',owe.length?`${new Set(owe.map(t=>t.name)).size} 人，${owe.length} 车`:un.length?`另有 ${un.length} 车待定价`:'已全部付清']])
 +grp('等您办',[un.length?job('price','收购定价',`${ud.map(Y.dayName).join('、')}的货，${f1(sumJin(un))} 斤`,`${un.length} 车`):'',fs.length?job('fsign','单据签字','干果入库单、销售出库单',`${fs.length} 张`):''].join(''))
 +grp('看和查',(un.length?'':(dp?'':job('price','收购定价','今天的价还没定，车没来也能先定','去定'))+(re.length?job('price','改价',`${Y.dayName(re[0])}每斤 ${f2(priceAt(re[0]).p)} 元，出纳还没截单`,'看'):dp?job('price','收购价',`今天每斤 ${f2(dp.p)} 元，已截单或已付款`,'看'):''))+job('open:report','报表','日报、月报、年报','看')+job('open:watch','需要关注',w.length?`${bad?`<i class="warn">异常 ${bad} 件</i>`:'没有异常'}${w.length-bad?`，在办 ${w.length-bad} 件`:''}`:'现在没有','看')+job('open:audit','今日抽查','随机抽几张，对照片','去抽')+job('open:trace','追溯','从出库单查到是哪几车','查')+(fs.length?'':job('fsign','签过的单据','入库单、出库单都签完了','看')))
 +grp('看各岗位',Object.entries(Y.people).filter(([k])=>k!=='boss').map(([k,p])=>job(`look:${k==='scale'?'yardlog':Y.HOME[k]}`,p.r,`${p.n}，${todoOf[k]()||'没有等办的'}`,'看')).join('')),dock:un.length?[...(fs.length?[['alt','@fsign','去签字']]:[]),['go','@price','去定价']]:fs.length?[['go','@fsign','去签字']]:[]}}};
// 全部岗位：按货走的顺序排，点哪个岗位就去哪个岗位办
PAGE.hub={role:'all',scene:'plant',view:()=>({h:'全部岗位',sub:'一个人把流程走完',html:grp('按货走的顺序',Object.entries(Y.people).map(([k,p])=>job(k==='scale'?'yard':`open:${Y.HOME[k]}`,p.r,(k==='boss'?bossTodo():todoOf[k]())||'没有等办的','去办')).join('')),dock:[['alt','@routeOpen','演示路线'],['go','@yard','从地磅开始']]})};
const bossTodo=()=>{const u=F.unpriced().length,f=F.unsigned().length;return[u?`${u} 车等定价`:'',f?`${f} 张单等签字`:''].filter(Boolean).join('，')};
ACT.yard=()=>{Y.toYard();return Y.yardHome()};ACT.routeOpen=()=>Y.DO.route();
PAGE.yardlog={role:'scale',scene:'plant',view:()=>{const d=Y.today(),n=Y.closing.count(d),v=F.s().voids,on=Y.onsite();return{h:'地磅今天的车',sub:'',html:`${grp(`在场 ${on.length} 车`,on.map(c=>line(c.s.name,`${c.s.veh}，${Y.ago(c.at)}到场`,Y.stage(c))).join(''))}${grp('收工',Y.closing.shut(d)?line('今天收工了',`第 ${Y.closing.packs(d).length} 版附件包`,'')
 :`<li><button type="button" class="job" data-a="closing"><div><b>收工检查</b><p>${n?`还有 ${n} 件事要先办`:'可以收工'}</p></div><em>看</em></button></li>`)}${grp('已登记作废的磅单',v.map(x=>line(F.no7(x.from)+(x.to>x.from?` 到 ${F.no7(x.to)}`:''),x.why,'')).join(''))}<div class="log">${$('#rows').innerHTML}</div>`}}};
// ---- 一车的单子：各岗位都能看，价格按岗位给 ----
PAGE.slip={role:'scale',see:Object.keys(Y.people),free:true,scene:'tray',sub:true,view:d=>{const t=F.received().find(t=>t.no===d.no);return{h:`${t.name}这车`,sub:F.state(t),html:`<div class="slip rise">${slipPaper(t)}</div>${grp('照片',`<li class="shots">${['车货','磅单','抽样'].filter(k=>t.pics?.[k]||(k==='抽样'?t.pct:1)).map(k=>`<figure>${face(picOf(t,k))}<figcaption>${k}</figcaption></figure>`).join('')}</li>`)}`,dock:[['go','@up','返回']]}}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-slip]');if(b&&$('#end').disabled&&app.dataset.view==='home')return later('车正在上磅','等读数稳了再看单子。');if(b)go('slip',{no:b.dataset.slip})});
// 开场数据没有真的照片，用画出来的示例
const picOf=(t,k)=>t.pics?.[k]||(k==='车货'?`${Y.IMG}${F.sel(t.sid).kind}-photo-day.webp`:k==='磅单'?shot('过磅单',[['磅单号',t.no],['毛重',`${f1(t.gross)} 公斤`],['皮重',`${f1(t.tare)} 公斤`]]):`${Y.IMG}sample.webp`);
// ---- 今日抽查：随机抽，抽过的不再抽 ----
const N=3,aud=(d=Y.today())=>F.s().audit[d]||{ids:[],res:{}},setAud=(d,a)=>F.up({audit:{...F.s().audit,[d]:a}});
// 抽查过又改了价的，不论哪天的，排在最前面重新抽
const again=()=>F.tickets().filter(t=>t.again),seen=no=>{const t=F.tickets().find(t=>t.no===no);return !t||(!!aud(t.d).res[no]&&!t.again)},pool_=()=>[...again(),...F.tickets(Y.today()).filter(t=>!t.again&&!seen(t.no))];
const pull=()=>{const d=Y.today(),a=aud(d),pool=pool_().map(t=>({no:t.no,o:(t.again?-9:a.ids.includes(t.no)?1:0)+Math.random()})).sort((x,y)=>x.o-y.o);setAud(d,{...a,ids:pool.slice(0,N).map(x=>x.no)})};
function doubts(){return Object.entries(F.s().audit).flatMap(([d,a])=>Object.entries(a.res).filter(([,r])=>r.r==='bad'&&!r.fixed).map(([no])=>({d,no})))}
PAGE.audit={role:'boss',scene:'plant',sub:true,before:()=>{(!aud().ids.length||again().some(t=>!aud().ids.includes(t.no)))&&pull()},view:()=>{const d=Y.today(),a=aud(d),T=no=>F.tickets().find(t=>t.no===no),cur=a.ids.filter(no=>!seen(no)),done=[...Object.entries(a.res).filter(([no])=>T(no)&&!T(no).again).map(([no,r])=>({d,no,...r})),...doubts().filter(x=>x.d!==d).map(x=>({...x,r:'bad'}))].reverse();
 return{h:cur.length?`抽到 ${cur.length} 张`:'这一批看完了',sub:cur.length?'单子和照片对一遍':done.length?'可以再换一批':'今天还没有签过字的车',
 html:cur.map(no=>{const t=T(no);return `<div class="card aud"><div class="hd"><p class="k">${t.name}<small>磅单 ${no}，${t.time}</small></p><p class="v">${f1(t.jin)}<small>斤</small></p></div><p class="fine">毛重 ${f1(t.gross)}、皮重 ${f1(t.tare)} 公斤${t.preset?'（预置）':''}，${t.price?`每斤 ${f2(t.price)}，${yuan(F.amt(t))}`:'还没定价'}</p>${t.again?`<p class="hint">抽查以后改过价，原来每斤 ${f2(t.pw.at(-1).p)}，${t.pw.at(-1).why}。</p>`:''}<div class="shots"><figure>${face(picOf(t,'磅单'))}<figcaption>磅单</figcaption></figure><figure>${face(picOf(t,'车货'))}<figcaption>车货</figcaption></figure></div><div class="pair"><button type="button" data-do="mark:${no},bad">有疑问</button><button type="button" class="ok" data-do="mark:${no},ok">对得上</button></div></div>`}).join('')
 +grp('看过的',done.map(x=>{const t=T(x.no);return `<li><div>${t.name}<p>磅单 ${x.no}，${x.r==='ok'?'对得上':x.fixed?`有疑问，${when(x.fixed)}查清`:'有疑问'}</p></div>${x.r==='bad'&&!x.fixed?`<button type="button" class="lnk" data-do="clear:${x.d},${x.no}">查清了</button>`:''}</li>`}).join(''))+'<p class="fine">系统随机抽，称重的人不知道哪张会被抽到。</p>',
 dock:[['go'+(cur.length?' todo':''),'@pull','换一批']]}}};
ACT.pull=()=>{if(!pool_().length)return later('今天的都抽过了','等有新签字的车再抽。');pull();refresh();scrollTo(0,0)};
ACT.mark=a=>{const [no,r]=a.split(',');if(seen(no))return;const d=F.tickets().find(t=>t.no===no).d,x=aud(d);setAud(d,{...x,res:{...x.res,[no]:{r,at:Date.now()}}});F.up({tickets:F.s().tickets.map(t=>t.no===no?{...t,again:false}:t)});buzz();refresh()};
ACT.clear=a=>{const [d,no]=a.split(','),x=aud(d);setAud(d,{...x,res:{...x.res,[no]:{...x.res[no],fixed:Date.now()}}});refresh()};
Y.audit=aud;
ACT.slip=no=>go('slip',{no});ACT.price=()=>go('price',{p:{}});ACT.fsign=()=>go('fsign',{off:new Set()});
let sure='',sureAt=0;const priceOf=v=>{const p=money(v);return p>0&&p<100?p:NaN};
// 和前一天比；没有前一天就不比
const far=(d,p)=>{const l=prior(d)?.mx;return l>0&&Math.abs(p-l)/l>.3+1e-9},BADP='单价要大于 0、小于 100，最多两位小数。';
// 要定价的日子：有签了字还没价的车的，一天一格，没有规定哪天前要定。今天车还没来也能先定：一天都没有时直接列今天，前几天还没定完时点“先定今天的价”再加上
// d.now 记的是加的哪一天：填到一半过了零点，定的还是那一天
const early=()=>!priceAt(Y.today())&&!unDays().includes(Y.today()),dueDays=d=>{const u=unDays(),n=d.now;return n&&!priceAt(n)&&!u.includes(n)&&(n===Y.today()||d.p?.[n])?[...u,n].sort():u},of=d=>F.unpriced().filter(t=>t.d===d).reverse();
const carRow=t=>`<li><button type="button" class="see cp" data-do="slip:${t.no}"><img src="${picOf(t,'车货')}" alt=""><div>${t.name}<p>磅单 ${t.no}</p><p>${t.pct?`扣杂 ${f1(t.cut)} 斤`:'没有扣杂'}</p></div><div class="r">${f1(t.jin)}<small>斤</small><p data-ca="${t.no}"></p></div></button></li>`;
const dayCard=(d,v,fold,open)=>{const ts=of(d),l=prior(d);return `<div class="card pr dp" data-w="${d}"><div class="hd"><p class="k">${Y.dayName(d)}的价<small>${ts.length?`${ts.length} 车，${f1(sumJin(ts))} 斤`:'还没有签完字的车'}</small></p><div class="num box"><input data-p="${d}" aria-label="${Y.dayName(d)}的收购价（元每斤）" inputmode="decimal" maxlength="6" autocomplete="off" placeholder="填单价" value="${safe(v||'')}"><small>元/斤</small></div></div><div class="hd ft">${l?`<button type="button" class="lnk" data-do="same:${d}">照${Y.dayName(l.d)} ${f2(l.mx)}</button>`:'<span></span>'}<span class="amt" data-am="${d}"></span></div><p class="hint" data-h="${d}"></p>${ts.length?(fold?`<details class="fold" data-f="${d}"${open?' open':''}><summary>看这 ${ts.length} 车</summary>`:'')+`<ul class="cars">${ts.map(carRow).join('')}</ul>`+(fold?'</details>':''):''}</div>`};
// 前几天的价，定价时参考
const recent=()=>{const xs=Y.history.days().filter(x=>x.d<Y.today()&&x.mx).slice(-5);return xs.length?`<div class="grp"><h3>前几天的收购价，元每斤</h3><ol class="px">${xs.map(x=>`<li><span>${Y.dayName(x.d)==='昨天'?'昨天':`${+x.d.slice(5,7)}/${+x.d.slice(8)}`}</span><b>${f2(x.mx)}</b></li>`).join('')}</ol></div>`:''};
const setRow=d=>{const q=priceAt(d),ts=F.tickets(d),k=F.locked(d),w=q.was.at(-1);return `<li class="pair2"><div>${Y.dayName(d)}　每斤 ${f2(q.p)} 元<p>${ts.length} 车，${yuan(sum(ts,F.amt))}</p><p>${q.by.n} ${Y.ago(q.by.t)}${w?`改的价，原来 ${f2(w.p)}，${w.why}`:'定的价'}</p>${k.paid?`<p>已付款 ${k.paid} 车，不能再改</p>`:k.cut?`<p>出纳已截单 ${k.cut} 车，撤出批次才能改</p>`:''}</div>${canRe(d)?`<div><button type="button" class="lnk" data-do="reprice:${d}" aria-label="改价，${Y.dayName(d)}">改价</button></div>`:''}</li>`};
PAGE.price={role:'boss',scene:'plant',view:d=>{if(early()&&!unDays().length&&!d.p?.[d.now])d.now=Y.today();const un=F.unpriced(),due=dueDays(d),ud=unDays().length,on=Y.onsite(),us=on.filter(c=>c.st==='unsigned').length,os=on.length-us,q=priceAt(Y.today());d.p??={};
 return{h:un.length?'收购定价':due.length?'没有待定价的':'今天的价定好了',sub:un.length?ud>1?`${ud} 天的价没定，一共 ${un.length} 车`:`一天一个价，${un.length} 车在等`:due.length?'可以先定今天的价':`每斤 ${f2(q.p)} 元，当天同价`,
 html:due.map(x=>dayCard(x,d.p[x],due.length>1,d.open?.[x])).join('')+(early()&&!due.includes(Y.today())?'<button type="button" class="lnk add" data-do="priceNow">先定今天的价</button>':'')+(os+us?`<p class="fine">另有${[os?` ${os} 辆车还没称完重`:'',us?` ${us} 辆车还没签过磅确认`:''].filter(Boolean).join('、')}，签完字自动按当天的价算。</p>`:'')
 +recent()+grp('已经定的价',Object.keys(F.s().prices).sort().reverse().slice(0,3).map(setRow).join('')),dock:due.length?[...(un.length?[]:[['alt','@up','回首页']]),['go','@priceOk','']]:[['go','@up','回首页']]}},
 after:d=>{dueDays(d).length&&PAGE.price.live(d)},enter:()=>{const x=ui.box.querySelectorAll('[data-p]');if(x.length===1&&unDays().length&&!x[0].value&&!document.body.classList.contains('touring'))x[0].focus({preventScroll:true})},
 // 开着过了零点会多出新的一天，还没画出来的先不管，下一次重画就有
 live:d=>{const due=dueDays(d).filter(x=>ui.box.querySelector(`[data-w="${x}"]`)),ok=due.filter(x=>priceOf(d.p[x])),n=sum(ok,x=>of(x).length);
  for(const x of due){const p=priceOf(d.p[x]),ts=of(x);ui.box.querySelector(`[data-am="${x}"]`).textContent=p&&ts.length?`一共 ${yuan(F.cents(sum(ts,t=>F.amt({...t,price:p}))))}`:'';for(const t of ts)ui.box.querySelector(`[data-ca="${t.no}"]`).textContent=p?yuan(F.amt({...t,price:p})):'';
   ui.box.querySelector(`[data-h="${x}"]`).textContent=d.p[x]&&!p?BADP:p&&far(x,p)?`和${Y.dayName(prior(x).d)}的 ${f2(prior(x).mx)} 差了三成以上，对一遍。`:''}
  const b=$('#dock .go');b.classList.toggle('todo',!ok.length);b.textContent=!ok.length?'还差单价':n?`定价，${n} 车`:`定${Y.dayName(ok[0])}的价`}};
$('#post').addEventListener('input',e=>{const n=e.target.dataset.p;if(!n)return;ui.D().p[n]=e.target.value;PAGE.price.live(ui.D())});
// 展开看车的那几天，重画和看完单子回来都还开着
$('#post').addEventListener('toggle',e=>{const f=e.target.dataset?.f;if(f)ui.D().open={...ui.D().open,[f]:e.target.open}},true);
ACT.priceNow=()=>{ui.D().now=Y.today();refresh();$(`[data-p="${Y.today()}"]`)?.focus()};
ACT.same=d=>{ui.D().p[d]=f2(prior(d).mx);refresh()};
ACT.priceOk=()=>{const d=ui.D(),due=dueDays(d),bad=due.find(x=>d.p[x]&&!priceOf(d.p[x])),ok=due.filter(x=>priceOf(d.p[x]));if(bad||!ok.length)return need(bad||due[0]);const f=ok.filter(x=>far(x,priceOf(d.p[x])));
 f.length?ask('单价差得有点多',`${f.map(x=>`${Y.dayName(x)}填的 ${f2(priceOf(d.p[x]))} 元，和${Y.dayName(prior(x).d)}的 ${f2(prior(x).mx)} 元差了三成以上`).join('；')}。`,'',[['alt','close','回去改'],['go','@priceGo','按此单价']]):ACT.priceGo()};
ACT.priceGo=()=>{const d=ui.D();close();dueDays(d).filter(x=>priceOf(d.p[x])).forEach(x=>F.setPrice(x,priceOf(d.p[x])));d.p={};d.now='';buzz();refresh();scrollTo(0,0)};
const RE=['行情变动','单价录错','重新核定'];let re_='';
ACT.reprice=d=>{sure=re_='';if(!canRe(d))return refresh();const n=F.tickets(d).length;ask(`改${Y.dayName(d)}的收购价`,`现在每斤 ${f2(priceAt(d).p)} 元。${n?`${Y.dayName(d)}的 ${n} 车一起按新价算。`:''}改前的价和原因会留在单据上。`,`<div class="ln"><label for="rp">新单价</label><div class="num box"><input id="rp" inputmode="decimal" maxlength="6" autocomplete="off" placeholder="填单价"><small>元/斤</small></div></div><div class="opts row3" role="group" aria-label="改价原因">${RE.map(w=>`<button type="button" data-re="${w}" aria-pressed="false">${w}</button>`).join('')}</div><p class="hint" id="rh" role="alert"></p>`,[['alt','close','不改'],['go',`@repriceOk:${d}`,'改价']]);$('#rp').focus()};
$('#sheet').addEventListener('click',e=>{const b=e.target.closest('[data-re]');if(!b)return;re_=b.dataset.re;$('#rh').textContent='';$('#sheet').querySelectorAll('[data-re]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
ACT.repriceOk=d=>{const p=priceOf($('#rp').value),no=t=>{$('#rh').textContent=t};if(!p){no(BADP);return $('#rp').focus()}if(p===priceAt(d).p){no('和现在的单价一样。');return $('#rp').focus()}if(!re_)return no('还差改价原因。');
 if(far(d,p)&&(sure!==d+p||Date.now()-sureAt<500)){if(sure!==d+p){sure=d+p;sureAt=Date.now()}return no(`和${Y.dayName(prior(d).d)}的 ${f2(prior(d).mx)} 差了三成以上。没错就再点一次改价。`)}
 sure='';F.setPrice(d,p,re_);close();buzz();refresh()};
PAGE.fsign={role:'boss',scene:'plant',view:d=>{d.off??=new Set();const xs=F.docs().filter(lack),done=F.docs().filter(x=>x.o.boss),n=xs.filter(x=>!d.off.has(key(x))).length;return{h:xs.length?`${xs.length} 张单据待签字`:'单据都签完了',sub:xs.length?'有疑问的先不签':'会计现在打印，签名就在上面',html:`<div class="slips">${xs.map(x=>`<div class="slip">${docPaper(x,'')}<label class="chk"><input type="checkbox" data-off="${key(x)}"${d.off.has(key(x))?'':' checked'}>${d.off.has(key(x))?'先不签':'签这张'}</label></div>`).join('')}</div>${done.length?`<details class="fold"${xs.length?'':' open'}><summary>签过的 ${done.length} 张</summary><div class="slips">${done.map(x=>`<div class="slip">${docPaper(x)}</div>`).join('')}</div></details>`:''}`,dock:xs.length?[['go'+(n?'':' todo'),'@signAll',n?`签字，${n} 张`:'一张都没勾']]:[['go','@up','回首页']]}}};
$('#post').addEventListener('change',e=>{const k=e.target.dataset.off;if(!k)return;const o=ui.D().off;e.target.checked?o.delete(k):o.add(k);refresh();$(`[data-off="${k}"]`)?.focus({preventScroll:true})});
ACT.signAll=hold(async()=>{const d=ui.D(),xs=F.docs().filter(lack).filter(x=>!d.off.has(key(x)));if(!xs.length)return;F.bossSign(xs.map(x=>x.id));buzz();const left=F.docs().filter(lack).length;
 // 签完先让人看到签名落在单据上，再收起来
 const by=Y.sigOf('boss');$('#dock').innerHTML='';for(const x of xs){const el=[...ui.box.querySelectorAll('.slip')].find(s=>s.querySelector(`[data-off="${key(x)}"]`));[...el.querySelectorAll('.ws')].at(-1).innerHTML=Y.sigRow(by,'厂长');el.classList.add('signed')}
 if(!still)await new Promise(r=>setTimeout(r,1300));refresh();scrollTo(0,0)});
Y.onClear(()=>{sure=''});
}
