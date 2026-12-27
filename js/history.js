{
// 报表用的数。以前的日子是虚构的，按厂和日期固定生成，每次打开都一样；打开演示以来的日子取自实际操作
const Y=self.yard,{iso,shift}=Y,F=Y.flow,{cents,sum}=F,{SELLERS,sel}=self.yardCars;
const SEASON=9,LEVEL={9:.5,10:.9,11:1.2,12:1,1:.45}; // 9 月开收，各月来货多少，其余月份不收
// 收购均价：开收时高、越往后越低，近三个收购季逐季回落，都落在每斤 10～40 元
const PRICE=[19,24,31],DRIFT={9:1.15,10:1.06,11:1,12:.94,1:.9},season=d=>+d.slice(0,4)-(+d.slice(5,7)<SEASON?1:0);
const SIZE={1:760,2:840,3:1900,4:700,5:590,6:730},CUST=['湖南某食品厂','广东某商贸行'],SHARE={白上:.82,中条:.04,优果:.06,三开:.04,泡果:.02,小米:.005,大条:.005,货头:.01};
const rnd=seed=>{let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);h^=h>>>16;return(h>>>0)/4294967296}};
const blank=d=>({d,n:0,jin:0,amt:0,pj:0,mn:0,mx:0,farm:0,btk:0,bno:0,bwait:0,pre:0,thumb:0,au:0,bad:0,gap:0,unpaid:0,load:0,dry:0,out:0,sold:0,stock:0,sellers:{},cust:{},gr:{}});
const add=(o,k,v)=>{o[k]=(o[k]||0)+v},who=(x,sid,jin,amt)=>{const e=x.sellers[sid]||{jin:0,amt:0};x.sellers[sid]={jin:e.jin+jin,amt:cents(e.amt+amt)}};
const first=()=>`${+Y.day0().slice(0,4)-2}-0${SEASON}-01`,memo={};
const past=()=>{const e=Y.me().ent,day0=Y.day0(),id=e+day0,was=memo[id],{dry,ships}=F.s();if(was?.dry===dry&&was.ships===ships)return was.out;const pool=e?[6,2,6,3]:[1,2,3,4,5,1],out=[],near=shift(day0,-30);
 for(let d=first();d<day0;d=shift(d,1)){const r=rnd(`S${e+1}${d}`),mo=+d.slice(5,7),lv=LEVEL[mo]||0,n=lv&&(r()>.06||shift(d,1)===day0)?Math.max(1,Math.round((e?3:6.5)*lv*(.6+r()*.8))):0,x={...blank(d),n,au:Math.min(5,n),bad:n&&r()<.03?1:0,gap:n&&r()<.05?1:0};
  const p=Math.round(PRICE[Math.min(2,season(day0)-season(d))]*(DRIFT[mo]||1)*(.95+r()*.1)*10)/10; // 一天一个价
  for(let i=0;i<n;i++){const s=sel(pool[Math.floor(r()*pool.length)]),jin=Math.round(SIZE[s.id]*(.75+r()*.5)),amt=cents(jin*p);r(); // 空取一个数，来货量和以前一样
   x.jin+=jin;x.pj+=jin;x.amt=cents(x.amt+amt);x.mn=x.mn?Math.min(x.mn,p):p;x.mx=Math.max(x.mx,p);who(x,s.id,jin,amt);
   const k=s.type==='A'?'farm':r()<.8?'btk':d>=near?'bwait':'bno';x[k]=cents(x[k]+amt);if(r()<.12)x.pre++;if(r()<.05)x.thumb++}
  out.push(x)}
 // 青果第 4 天出料变成干果；每 7 天发一次货，库存正好接上演示今天的期初数
 // 最近几天有真的单据（入库单、出库单、验收）：从今天的期初数往回倒推，再往前才按规律编，两头接得上
 const s=F.s(),on=(t,d)=>iso(t)===d,docs=[...s.dry.flatMap(x=>[x.at,x.rat].filter(Boolean).map(iso)),...s.ships.map(x=>iso(x.at))].filter(d=>d<day0).sort(),from=docs[0]||day0;let end=F.dryDay(day0).open;
 for(let i=out.length-1;i>=0&&out[i].d>=from;i--){const x=out[i],made=s.dry.filter(o=>on(o.at,x.d)),ins=s.dry.filter(o=>o.rat&&on(o.rat,x.d)),ck=s.ships.filter(o=>on(o.at,x.d));x.dry=sum(made,o=>o.jin);x.load=sum(made,o=>o.load);x.out=sum(ck,o=>o.net);x.stock=end;x.doc=true;end=F.d1(end-sum(ins,o=>o.jin)+x.out)}
 const floor=end,gen=out.filter(x=>!x.doc),N=gen.length;let st=floor;gen.forEach((x,i)=>{const g=i>3?gen[i-4].jin:0;x.load=g;x.dry=Math.round(g*(.24+rnd(`S${e+1}y${x.d}`)()*.025));st+=x.dry;
  if((N-1-i)%7===0&&st>floor){const o=st-floor;st=floor;x.out=o;x.sold=Math.round(o*.99);x.cust[CUST[Math.floor(i/7)%2]]=x.sold;for(const c in SHARE)x.gr[c]=x.sold*SHARE[c]}x.stock=st});
 memo[id]={dry,ships,out};return out};
const buy=(x,d)=>{const s=F.s();for(const t of F.received(d)){const a=t.price?F.amt(t):0;x.n++;x.jin+=t.jin;if(t.preset)x.pre++;if(t.sig?.print)x.thumb++;who(x,t.sid,t.jin,a);if(!t.price)continue;
  x.pj+=t.jin;x.amt=cents(x.amt+a);x.mn=x.mn?Math.min(x.mn,t.price):t.price;x.mx=Math.max(x.mx,t.price);const b=s.pays.find(b=>b.id===t.batch),k=t.type==='A'?'farm':b?.inv?'btk':'bwait';x[k]=cents(x[k]+a);if(!F.isPaid(t))x.unpaid=cents(x.unpaid+a)}return x};
// 有真单据的日子，抽查和缺号也按真的记录算
const checks=(x,d)=>{const res=Object.values(Y.audit(d).res);return Object.assign(x,{au:res.length,bad:res.filter(r=>r.r==='bad').length,gap:F.gaps(d).length+F.s().voids.filter(v=>v.d===d&&!v.name).length})};
const live=d=>{const x=checks(buy(blank(d),d),d),s=F.s(),on=t=>iso(t)===d;
 for(const o of s.dry.filter(o=>on(o.at))){x.dry+=o.jin;x.load+=o.load}
 sales(x,d);x.out=F.dryDay(d).out;x.stock=F.dryDay(d).end;return x};
// 以前验收的销售按现在的单据算，更正过扣重的也跟着变
const sales=(x,d)=>{const ok=F.s().ships.filter(o=>o.st==='ok'&&iso(o.okAt)===d);for(const o of ok){x.sold+=F.netOf(o);add(x.cust,o.cust,F.netOf(o))}for(const g of F.byGrade(ok))add(x.gr,g.c,g.jin);return x};
const days=()=>{const real=new Set(F.s().tickets.map(t=>t.d)),NEW=(({n,jin,amt,pj,mn,mx,farm,btk,bno,bwait,pre,thumb,bad,gap,unpaid})=>({n,jin,amt,pj,mn,mx,farm,btk,bno,bwait,pre,thumb,bad,gap,unpaid}))(blank('')),out=past().map(x=>{const y=x.doc?sales({...x,cust:{},gr:{}},x.d):x;return real.has(x.d)?checks(buy({...y,...NEW,sellers:{}},x.d),x.d):y});for(let d=Y.day0();d<=Y.today();d=shift(d,1))out.push(live(d));return out};
const total=xs=>{const t=blank('');for(const x of xs){for(const k of['n','jin','amt','pj','farm','btk','bno','bwait','pre','thumb','au','bad','gap','unpaid','load','dry','out','sold'])t[k]+=x[k];if(x.mn)t.mn=t.mn?Math.min(t.mn,x.mn):x.mn;t.mx=Math.max(t.mx,x.mx);for(const k in x.sellers)who(t,k,x.sellers[k].jin,x.sellers[k].amt);for(const k in x.cust)add(t.cust,k,x.cust[k]);for(const k in x.gr)add(t.gr,k,x.gr[k])}
 t.stock=xs.at(-1)?.stock||0;t.avg=t.pj?t.amt/t.pj:0;return t};
Y.history={SEASON,first,days,total};
}
