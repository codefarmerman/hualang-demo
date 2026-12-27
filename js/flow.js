{
// 两个厂各一本账，各岗位共用：地磅的车 → 定价 → 截单付款；进线 → 出料 → 签收入库 → 销售开单 → 装车 → 验收 → 发票
const Y=self.yard,{iso,shift,today,when,ago,hm,f1}=Y,H=36e5,cents=n=>Math.round(+(n*100).toFixed(6))/100,d1=n=>Math.round(n*10+1e-6)/10,sum=(a,f=x=>x)=>a.reduce((n,x)=>n+f(x),0);
const f2=n=>n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}),{sel}=self.yardCars;
// 几个数分别取整后加起来要等于总数：先都舍掉零头，差的几格补给零头最大的几个
const parts=(xs,step=.1,total)=>{const u=1/step,T=Math.round((total??sum(xs))*u+1e-6),lo=xs.map(x=>Math.floor(x*u+1e-6)),n=T-sum(lo),up=xs.map((x,i)=>[x*u-lo[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,Math.max(0,n)).map(x=>x[1]);return lo.map((v,i)=>(v+(up.includes(i)?1:0))/u)};
const span=ms=>{const h=Math.floor(ms/H),d=Math.floor(h/24);return d?`${d} 天${h%24?` ${h%24} 小时`:''}`:h?`${h} 小时`:`${Math.max(1,Math.floor(ms/6e4))} 分钟`};
const RUN=84*H,TOL=.02,no7=n=>String(n).padStart(7,'0');
const GRADES=[['白上',['白上']],['中条',['中条1','中条2']],['优果',['优3','优4','优5']],['三开',['三开','小三开']],['泡果',['泡果']],['小米',['小米']],['大条',['大条']],['货头',['货头']]],catOf=g=>GRADES.find(([,s])=>s.includes(g))?.[0]||'其他';
let L=Y.seed();
const S=()=>L[Y.me().ent],write=o=>{const e=Y.me().ent;L=L.map((s,i)=>i===e?{...s,...o}:s);Y.save()};
// 每天零点的结存单独记一笔。账上的加减和实物各算各的，对不平才看得出来。账要变以前先补记，记下的就是零点的数
const roll=()=>{const o=S().open,t=today();if(o[t])return;const b={green:d1(sum(S().tickets.filter(x=>!x.line),x=>x.jin)),dry:d1(sum(S().lots,l=>l.left))},add={};for(let d=Object.keys(o).sort().at(-1);d<t;)add[d=shift(d,1)]=b;write({open:{...o,...add}})};
const up=o=>{roll();write(o)};
const put=(k,x)=>up({[k]:S()[k].map(o=>(o.id??o.k)===(x.id??x.k)?{...o,...x}:o)}),putT=(no,x)=>up({tickets:S().tickets.map(t=>t.no===no?{...t,...x}:t)});
// 单号：厂-单据种类-日期-当天第几张。退回、撤掉的号不再用第二次
const ids=()=>{const s=S();return[...s.tickets.flatMap(t=>[t.id,t.jx?.id]),...s.dry.map(x=>x.id),...s.orders.map(x=>x.id),...s.ships.flatMap(x=>[x.id,x.xs]),...s.pays.map(x=>x.id),...s.log.map(x=>x.id),...(s.gone||[])].filter(Boolean)};
const nid=(k,d=today())=>{const pre=`${S().ent}-${k}-${d.replace(/-/g,'')}-`,n=Math.max(S().seq?.[pre]||0,...ids().filter(x=>x.startsWith(pre)).map(x=>+x.slice(-3)))+1;up({seq:{...S().seq,[pre]:n}});return pre+String(n).padStart(3,'0')};
// 屏幕上的短单号：今天的只写最后三位，别的日子带上月和日，免得和今天的同号混在一起
const sn=id=>{const [,,d,n]=id.split('-');return d===today().replace(/-/g,'')?n:`${d.slice(4,6)}-${d.slice(6)}-${n}`};
const log=(k,id,x)=>up({log:[{at:Date.now(),k,id,x},...S().log]});
const sign=k=>({...Y.sigOf(k),k,t:Date.now()});
// 过磅单：提交就进账，生产马上能看到（received）；签过过磅确认的才能定价、付款、出结算单（tickets）。新的在前
// 收购价按天定：一天一个价，当天签了字的车都按它算，不按车定。签字以后才改的，单据上带出改前的价
const priced=t=>{const q=t.sig&&S().prices[t.d];if(!q)return{...t,price:0,ps:null};const pw=q.was.filter(w=>w.at>=t.sig.t);return{...t,price:q.p,ps:q.by,...(pw.length?{pw}:{})}};
const received=d=>S().tickets.filter(t=>!d||t.d===d).sort((a,b)=>b.at-a.at||b.no-a.no).map(t=>({...priced(t),time:ago(t.at),fs:t.jx?.by})),tickets=d=>received(d).filter(t=>t.sig);
// 那天的车进了付款批次的，价就不能改了：截了单的要先撤出来，付过的改不了
const locked=d=>{const b=tickets(d).filter(t=>t.batch),paid=b.filter(t=>S().pays.find(q=>q.id===t.batch)?.st!=='open').length;return{cut:b.length-paid,paid}};
const amt=t=>cents(t.jin*t.price),waiting=()=>received().filter(t=>!t.line).reverse(),unpriced=()=>tickets().filter(t=>!t.price).reverse(),payOk=n=>{const s=self.yardCars.SELLERS.find(s=>s.name===n);return s.card===s.name};
const isPaid=t=>S().pays.some(b=>b.id===t.batch&&b.st==='paid'),uncut=()=>tickets().filter(t=>t.price&&!t.batch).reverse();
// 一车走到哪一步
const state=t=>{if(!t.sig)return'待签字';if(!t.price)return'待定价';const b=S().pays.find(b=>b.id===t.batch);return!b?'已定价待付':{paid:'已付款',check:'回单待核对',open:'已截单待付'}[b.st]};
const lineIn=l=>d1(sum(l.src,s=>s.jin)),isDue=l=>l.st==='run'&&Date.now()>=l.ts+RUN,stat=l=>isDue(l)?'due':l.st,line=k=>S().lines.find(l=>l.k===k);
const group=src=>[...src.reduce((m,x)=>{const g=m.get(x.name)||{name:x.name,jin:0,n:0};return m.set(x.name,{...g,jin:d1(g.jin+x.jin),n:g.n+(x.n||1)})},new Map()).values()];
const stock=()=>d1(sum(S().lots,l=>l.left)),soJin=o=>d1(sum(o.items,i=>i.jin)),soAmt=o=>cents(sum(o.items,i=>cents(i.jin*i.p))),booked=skip=>d1(sum(S().orders.filter(o=>o.id!==skip),soJin)),canSell=id=>Math.max(0,d1(stock()-booked(id)));
const netOf=s=>d1(s.net-(s.cut||0)),shipAmt=s=>cents(soAmt(s)*netOf(s)/soJin(s));
// 按结算数量折算到各等级：客户扣重、装车差额按各等级的占比分摊
const byGrade=ships=>{const m=GRADES.map(([c])=>({c,jin:0,amt:0}));for(const s of ships){const k=netOf(s)/soJin(s);for(const i of s.items){const r=m.find(x=>x.c===catOf(i.g));r.jin+=i.jin*k;r.amt+=i.jin*i.p*k}}return m.filter(r=>r.jin>0)};
// ---- 磅单号 ----
const slips=()=>[...S().tickets.map(t=>({from:+t.no,to:+t.no,d:t.d})),...S().voids],voided=n=>S().voids.some(v=>n>=v.from&&n<=v.to);
const NOMAX=9999999,free=(n,used)=>{if(n<=NOMAX)return n;for(let i=1;i<=NOMAX;i++)if(!used(i))return i};
const nextNo=()=>free(Math.max(S().no0,...slips().map(r=>r.to))+1,n=>n<=S().no0||slips().some(r=>n>=r.from&&n<=r.to));
// 缺号：从第一张到用过的最大号，中间没录过、也没登记作废的。算在跳过它的那张磅单当天
const gaps=d=>{const out=[];let at=S().no0+1;for(const r of slips().sort((a,b)=>a.from-b.from)){if(r.from>at)out.push({from:at,to:r.from-1,d:r.d});at=Math.max(at,r.to+1)}return d?out.filter(g=>g.d===d):out};
// ---- 两本数量账 ----
const isDay=(t,d)=>iso(t)===d;
// 青果：昨天剩的 ＋ 今天过磅 ＋ 以前进的今天退回 ± 以前过磅的今天更正 － 今天进线 ＝ 还没进线的
const opening=d=>{roll();return S().open[d]||{green:0,dry:0}};
const green=(d=today())=>{const open=opening(d).green,inn=d1(sum(received(d),t=>t.jin)),all=S().flog.filter(x=>isDay(x.at,d)),fix=d1(sum(all.filter(x=>x.fix),x=>x.jin)),fl=all.filter(x=>!x.fix),back=d1(sum(fl.filter(x=>x.back),x=>x.jin)),fed=fl.filter(x=>!x.back),out=d1(sum(fed,x=>x.jin));return{open,inn,back,fix,out,end:d1(open+inn+back+fix-out),real:d1(sum(waiting(),t=>t.jin)),fed}};
// 干果：期初 ＋ 入库 － 出库（装车实重） ＝ 期末
const dryDay=(d=today())=>{const open=opening(d).dry,inn=d1(sum(S().dry.filter(x=>x.st==='in'&&isDay(x.rat,d)),x=>x.jin)),out=d1(sum(S().ships.filter(s=>isDay(s.at,d)),s=>s.net));return{open,inn,out,end:d1(open+inn-out),real:stock()}};

// 卖货人签字以前，过磅的数可以改、磅单可以作废（方案 5.2、5.4）。已经出料的那批定了，不能再动
const amendable=t=>!!t&&!t.sig&&(!t.line||line(t.line).src.some(x=>x.no===t.no)),voidable=t=>amendable(t)&&(!t.line||line(t.line).st==='load');
// 以前过磅、零点还没进线的车，结存里记的是老数，差额另记一笔
const refix=(t,jin)=>t.d<today()&&(!t.line||isDay(t.jx.at,today()))&&jin?up({flog:[...S().flog,{no:t.no,jin:d1(jin),at:Date.now(),fix:true}]}):0;

// 过磅更正前后哪几项不一样：只写改过的，原来是多少
const PART=[['no','磅单号',v=>v],['gross','毛重',v=>`${f1(v)} 公斤`],['tare','皮重',v=>`${f1(v)} 公斤`],['pct','扣杂',(v,t)=>t.byJin?`${f1(t.cut)} 斤`:`${f1(v||0)}%`],['jin','结算重量',v=>`${f1(v)} 斤`]];
// 扣杂比写出来的字：按斤扣的，毛重一改比例跟着变，扣的斤数其实没动
const diff=(a,b)=>PART.filter(([k,,f])=>k==='pct'?f(a[k],a)!==f(b[k],b):(a[k]||0)!==(b[k]||0)),wasOf=t=>(t.was||[]).map((w,i)=>({...w,txt:diff(w,t.was[i+1]||t).map(([k,h,f])=>`${h} ${f(w[k],w)}`).join('，')}));

// 扣杂是按斤扣的还是按比例扣的：按斤的不写百分比，数小的时候会写成 0%
Y.dedHow=t=>t.byJin?'按斤扣':`${f1(t.pct)}%`;
Y.flow={parts,wasOf,amendable,voidable,GRADES,catOf,RUN,TOL,cents,d1,f1,f2,hm,when,ago,span,sum,sign,no7,nid,sn,sel,group,s:S,received,tickets,state,amt,waiting,unpriced,payOk,isPaid,uncut,locked,lineIn,isDue,stat,line,stock,booked,soJin,soAmt,canSell,netOf,shipAmt,byGrade,nextNo,slips,voided,gaps,green,dryDay,log,
 seller:n=>self.yardCars.SELLERS.find(s=>s.name===n),up,
 // 过磅提交就进账；卖货人签字时补上签名
 addTicket:t=>{if(S().tickets.some(x=>x.no===t.no))return false;up({tickets:[...S().tickets,{batch:'',line:0,jx:null,sig:null,...t}]});return true},
 amend:(no,x)=>{const t=S().tickets.find(t=>t.no===no);if(!amendable(t)||(x.no!==no&&S().tickets.some(q=>q.no===x.no)))return false;const was=(({gross,tare,pct,cut,byJin,jin,no})=>({gross,tare,pct,cut,byJin,jin,no,at:Date.now(),by:{n:sign('scale').n}}))(t);
  const ch=diff(t,x);if(!ch.length){putT(no,x);return true}
  refix(t,x.jin-t.jin);up({tickets:S().tickets.map(q=>q.no===no?{...q,...x,was:[...(t.was||[]),was]}:q),lines:S().lines.map(l=>({...l,src:l.src.map(s=>s.no===no?{...s,no:x.no,jin:x.jin}:s)})),flog:S().flog.map(q=>q.no===no?{...q,no:x.no,...(q.fix||q.back?{}:{jin:x.jin})}:q)});
  log('过磅更正',t.id,`${t.name}，磅单 ${x.no}，${ch.map(([k,h,f])=>`${h} ${f(t[k],t)}改为 ${f(x[k],x)}`).join('，')}`);Y.ledger();return true},
 // 作废：磅单号登记作废，不再用；进了线还没开始生产的先退回
 scrap:(no,why)=>{let t=S().tickets.find(t=>t.no===no);if(!voidable(t))return false;if(t.line){Y.flow.unfeed(no,t.line);t=S().tickets.find(t=>t.no===no)}refix(t,-t.jin);
  up({tickets:S().tickets.filter(q=>q.no!==no),voids:[...S().voids,{from:+no,to:+no,d:t.d,why,at:Date.now(),name:t.name}].sort((a,b)=>a.from-b.from)});log('磅单作废',t.id,`${t.name}，磅单 ${no}，${f1(t.jin)} 斤，${why}`);Y.ledger();return true},
 confirm:(no,sig)=>{const t=S().tickets.find(t=>t.no===no);if(!t||t.sig)return false;putT(no,{sig});return true},
 // 进线：一车只进一条线，不拆；空闲和进料中的线才能进
 feed:(no,k)=>{const t=waiting().find(t=>t.no===no),l=line(k);if(!t||!l||l.st==='run')return false;const id=nid('JX'),at=Date.now();putT(no,{line:k,jx:{id,at,by:sign('kiln')}});put('lines',{k,st:'load',src:[...l.src,{no,name:t.name,jin:t.jin,n:1}]});up({flog:[...S().flog,{no,k,jin:t.jin,at}]});log('进线',id,`${t.name} ${f1(t.jin)} 斤，进 ${k}号线`);Y.ledger();return true},
 unfeed:(no,k)=>{const l=line(k),t=S().tickets.find(t=>t.no===no);if(l?.st!=='load'||t?.line!==k)return false;const src=l.src.filter(s=>s.no!==no),old=!isDay(t.jx.at,today());log('进线退回',t.jx.id,`${t.name} ${f1(t.jin)} 斤，从 ${k}号线退回`);up({flog:old?[...S().flog,{no,k,jin:t.jin,at:Date.now(),back:true}]:S().flog.filter(x=>!(x.no===no&&!x.back&&!x.fix&&isDay(x.at,today())))});putT(no,{line:0,jx:null});put('lines',{k,src,st:src.length?'load':'idle'});Y.ledger();return true},
 start:k=>{const l=line(k);if(l?.st!=='load')return;put('lines',{k,st:'run',ts:Date.now()});log('开始生产','',`${k}号线，入料 ${f1(lineIn(l))} 斤，${l.src.length} 车`)},
 output:(k,jin)=>{const l=line(k);if(l?.st!=='run'||!(jin>0&&jin<lineIn(l)))return;const x={id:nid('RK'),line:k,load:lineIn(l),jin,srcs:group(l.src),at:Date.now(),st:'way',from:sign('kiln')};up({dry:[x,...S().dry]});put('lines',{k,st:'idle',src:[],ts:0});log('出料',x.id,`${k}号线出料 ${f1(jin)} 斤，入料 ${f1(x.load)} 斤`);return x},
 // 出料重量：仓管签收以前，班长可以改；仓管数不对就退回给班长核对
 fixOutput:(id,jin)=>{const x=S().dry.find(d=>d.id===id);if(!x||x.st==='in'||!(jin>0&&jin<x.load))return;const re=jin!==x.jin;put('dry',{id,jin,st:'way',back:null,...(re?{was:[...(x.was||[]),{jin:x.jin,at:Date.now()}]}:{}),from:sign('kiln')});if(re||x.st==='back')log(re?'出料更正':'出料核对',id,`${x.line}号线 ${f1(x.jin)} 斤${re?`改为 ${f1(jin)} 斤`:'，核对无误，重新送干果仓'}`);return S().dry.find(d=>d.id===id)},
 reject:(id,why)=>{const x=S().dry.find(d=>d.id===id);if(x?.st!=='way')return false;put('dry',{id,st:'back',back:{why,at:Date.now(),n:Y.sigOf('wh').n}});log('干果退回',id,`${x.line}号线 ${f1(x.jin)} 斤，${why}`);return true},
 receive:n=>{const x=S().dry.find(d=>d.id===n);if(x?.st!=='way')return;const at=Date.now();put('dry',{id:n,st:'in',rat:at,to:sign('wh')});up({lots:[...S().lots,{id:n,line:x.line,load:x.load,jin:x.jin,left:x.jin,at,out:x.at,srcs:x.srcs}]});log('干果入库',n,`${x.line}号线 ${f1(x.jin)} 斤，统货入库`);return S().dry.find(d=>d.id===n)},
 saveOrder:o=>{if(o.id){put('orders',{...o,by:sign('sale')});return o}const x={...o,id:nid('XS'),at:Date.now(),by:sign('sale')};up({orders:[...S().orders,x]});return x},
 dropOrder:n=>{const {[n]:_,...drafts}=S().drafts;up({orders:S().orders.filter(o=>o.id!==n),drafts,gone:[...(S().gone||[]),n]})},
 // 装车：不能占掉别的销售单订的货；按装车实重扣库存，从最早的一批开始；单据和库存一起变
 ship:(o,x)=>{if(!S().orders.some(q=>q.id===o.id)||x.net>canSell(o.id)+.05)return;let need=x.net;const picks=[],lots=S().lots.map(l=>{const j=d1(Math.min(l.left,need));if(j<=.001)return l;need=d1(need-j);picks.push({line:l.line,id:l.id,jin:j,at:l.at,out:l.out,load:l.load,srcs:l.srcs});return{...l,left:d1(l.left-j)}}).filter(l=>l.left>.05);if(need>.05)return;
  const {[o.id]:_,...drafts}=S().drafts,s={id:nid('CK'),xs:o.id,cust:o.cust,items:o.items,sale:o.by,...x,picks,at:Date.now(),st:'way',wh:sign('wh')};up({lots,drafts,orders:S().orders.filter(q=>q.id!==o.id),ships:[s,...S().ships],out:free(Math.max(S().out,x.no+1),n=>n===x.no||S().ships.some(s=>s.no===n))});log('销售出库',s.id,`${s.cust} ${f1(s.net)} 斤`);return s},
 // 发票号填了以前，验收可以更正；验收的日子不变
 accept:(n,cut,photo)=>{const s=S().ships.find(s=>s.id===n),fix=s?.st==='ok'&&!s.inv;if(!(s?.st==='way'||fix)||!(cut>=0&&cut<=s.net))return;const all=cut>=s.net;put('ships',{id:n,photo,...(fix&&(all||cut!==s.cut)?{was:[...(s.was||[]),{cut:s.cut,at:Date.now()}]}:{}),...(all?{st:'hold',cut:0,okAt:0}:{st:'ok',cut,okAt:s.okAt||Date.now()})});
  if(!all&&!fix||fix&&(all||cut!==s.cut))log(fix?'验收更正':'到货验收',n,`${s.cust}，${all?'客户全部不收':`结算 ${f1(s.net-cut)} 斤${cut?`，扣重 ${f1(cut)} 斤`:''}`}`)},
 unhold:n=>put('ships',{id:n,st:'way'}),receipt:(n,photo)=>put('ships',{id:n,photo}),
 // 定当天的价，或者改价。改价留下改前的价和原因；抽查过“对得上”的，改了价要重新抽查
 setPrice:(d,p,why='')=>{const q=S().prices[d],k=locked(d);if(!/^\d{4}-\d\d-\d\d$/.test(d)||!(p>0&&p<100)||q?.p===p||(q&&(k.cut||k.paid)))return false;const res=S().audit[d]?.res||{},redo=t=>q&&t.d===d&&res[t.no]&&(res[t.no].r==='ok'||res[t.no].fixed);
  up({prices:{...S().prices,[d]:{p,by:sign('boss'),was:q?[...q.was,{p:q.p,at:Date.now(),why}]:[]}},tickets:S().tickets.map(t=>redo(t)?{...t,again:true}:t)});log(q?'改价':'定价','',`${Y.dayName(d)}（${d}）的收购价，每斤 ${q?`${f2(q.p)} 改为 `:''}${f2(p)}${why?`，${why}`:''}`);Y.ledger();return true},
 // 截了单还没付款的，可以把一车撤出批次：回到“等截单”，厂长能改价。批次撤空了就取消，号不再用
 pullOut:no=>{const t=S().tickets.find(t=>t.no===no),b=S().pays.find(b=>b.id===t?.batch);if(b?.st!=='open')return false;const nos=b.nos.filter(n=>n!==no),amts=nos.map(n=>amt(tickets().find(t=>t.no===n)));
  up({pays:nos.length?S().pays.map(q=>q.id===b.id?{...q,nos,amt:cents(sum(amts))}:q):S().pays.filter(q=>q.id!==b.id),gone:nos.length?S().gone||[]:[...(S().gone||[]),b.id]});putT(no,{batch:''});log('撤出批次',b.id,`${t.name}，磅单 ${no}`);Y.ledger();return true},
 // 截单：同一个卖货人同一天定了价、没付款的车合成一批。收款户名不是本人的不进批次
 cutOff:()=>{const g=new Map();for(const t of uncut().filter(t=>payOk(t.name)))g.set(t.name+t.d,[...(g.get(t.name+t.d)||[]),t]);const made=[...g.values()].map(ts=>{const {name,sid,d}=ts[0],b={id:nid('FK'),sid,name,d,n:Math.max(0,...S().pays.filter(p=>p.name===name&&p.d===d).map(p=>p.n))+1,nos:ts.map(t=>t.no),amt:cents(sum(ts,amt)),st:'open',cut:Date.now(),at:Date.now(),got:0,inv:''};up({pays:[b,...S().pays],tickets:S().tickets.map(t=>b.nos.includes(t.no)?{...t,batch:b.id}:t)});return b});Y.ledger();return made},
 pay:(n,got,photo)=>{const b=S().pays.find(b=>b.id===n);if(!b||b.st==='paid'||!(got>0))return;put('pays',{id:n,got,photo,at:Date.now(),st:Math.round(got*100)===Math.round(b.amt*100)?'paid':'check'});Y.ledger()},
 invoice:(k,n,inv)=>{const x=S()[k].find(x=>x.id===n);if(!x||x.inv===inv)return;put(k,{id:n,inv,...(x.inv?{iw:[...(x.iw||[]),{inv:x.inv,at:Date.now()}]}:{})});if(x.inv)log('发票号更正',n,`${x.inv} 改为 ${inv}`)},
 // 单据：定了价的结算单、进了线的、签收了的入库单、出库单。d 是哪一天，at 用来排先后
 docs:()=>[...tickets().filter(t=>t.price).map(t=>({k:'qg',id:t.id,d:t.d,at:t.at,h:`${t.name}，${f1(t.jin)} 斤`,p:`${t.time}，¥ ${f2(amt(t))}`,o:t})),...received().filter(t=>t.line).sort((a,b)=>b.jx.at-a.jx.at).map(t=>({k:'jx',id:t.jx.id,d:iso(t.jx.at),at:t.jx.at,h:`${t.name}进 ${t.line}号线`,p:`${ago(t.jx.at)}，${f1(t.jin)} 斤`,o:t})),...S().dry.filter(d=>d.st==='in').map(d=>({k:'rk',id:d.id,d:iso(d.rat),at:d.rat,h:`${d.line}号线，${f1(d.jin)} 斤`,p:`${when(d.rat)} 签收`,o:d})),...S().ships.map(s=>({k:'ck',id:s.id,d:iso(s.at),at:s.at,h:s.cust,p:`${when(s.at)} 发出，${f1(s.net)} 斤`,o:s}))],
 unsigned:()=>[...S().dry.filter(d=>d.st==='in'&&!d.boss).map(d=>['dry',d]),...S().ships.filter(s=>!s.boss).map(s=>['ships',s])],
 bossSign:ids=>{const by=sign('boss');for(const [k,x] of Y.flow.unsigned())ids.includes(x.id)&&put(k,{id:x.id,boss:Date.now(),by})}};
Y.part('flow',()=>L,v=>{if(v?.length!==2||!v.every(s=>s.tickets&&s.prices&&s.lines?.length===8))throw Error('账本不对');L=v});
const fresh=Y.fresh;Y.fresh=()=>{fresh?.();L=Y.seed()};
}
