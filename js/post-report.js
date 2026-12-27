{
// 报表：日报、月报、年报。一张图只放一个量，点到哪一格就写出哪一格的数；下面另有每天的表
const Y=self.yard,{$,f1,iso,shift}=Y,F=Y.flow,{PAGE,ACT,ui}=Y,{grp,refresh,line}=ui,{f2}=F,{SEASON,first,days,total}=Y.history,{gradeTb}=Y.office;
const two=n=>String(n).padStart(2,'0'),last=(y,m)=>new Date(y,m,0).getDate(),day=(y,m,d)=>`${y}-${two(m)}-${two(Math.min(d,last(y,m)))}`;
// 上了千万就不写小数，窄屏的表格放得下
const big=n=>Math.abs(n)>=1e7?`${f1(Math.round(n/1e4))}万`:Math.abs(n)>=1e5?`${f2(n/1e4)}万`:f1(Math.abs(n)>=1e4?Math.round(n):n),chg=(a,b,w='多少')=>!(b>0)?'—':Math.abs(a/b-1)<.0005?'持平':`${w[a>=b?0:1]} ${Math.abs((a/b-1)*100).toFixed(1)}%`;
// ---- 选哪一段 ----
const ymd=d=>d.split('-').map(Number),season=d=>{const [y,m]=ymd(d);return m>=SEASON?y:y-1};
const keys=R=>{const t=Y.today(),[y0,m0]=ymd(first()),[y1,m1]=ymd(t),o=[];if(R.m==='month'){for(let y=y0,m=m0;y<y1||(y===y1&&m<=m1);m===12?(y++,m=1):m++)o.push(`${y}-${two(m)}`)}else for(let y=y0;y<=(R.basis==='year'?y1:season(t));y++)o.push(String(y));return o};
const keyOf=R=>{const k=keys(R);return k.includes(R.k)?R.k:k.at(-1)};
const name=(R,k)=>R.m==='month'?`${k.slice(0,4)}年${+k.slice(5)}月`:R.basis==='year'?`${k}年${k===first().slice(0,4)?`，${SEASON}月起`:''}`:`${k} 到 ${+k+1} 收购季`;
const spanOf=(R,k,back=0)=>{if(R.m==='month'){let [y,m]=k.split('-').map(Number);m-=back;if(m<1){y--;m+=12}return[day(y,m,1),day(y,m,31)]}const y=+k-back;return R.basis==='year'?[day(y,1,1),day(y,12,31)]:[day(y,SEASON,1),day(y+1,SEASON-1,31)]};
const cut=(a,b)=>days().filter(x=>x.d>=a&&x.d<=b);
// 和上期比：这一期还没过完，上期也只取到同一天
const prev=(R,k)=>{const [,b]=spanOf(R,k),[a,e]=spanOf(R,k,1),t=Y.today(),half=b>t;if(a<first())return null;const [y,m,d]=ymd(t),to=!half?e:R.m==='month'?day(+a.slice(0,4),+a.slice(5,7),d):day(y-1,m,d);return{t:total(cut(a,to)),name:(R.m==='month'?'上月':R.basis==='year'?'去年':'上一季')+(half?'同期':'')}};
// ---- 图 ----
const nice=v=>{if(!(v>0))return 1;const p=10**Math.floor(Math.log10(v));return[1,2,4,5,10].map(k=>k*p).find(k=>k>=v)},ax=v=>v>=1e4?`${f1(v/1e4)}万`:f1(v);
const chart=(id,label,items,kind,unit,note='每一格的数在下面的表里')=>{const W=326,H=158,l=38,r=4,t=10,b=22,iw=W-l-r,ih=H-t-b,vs=items.map(i=>i.v).filter(v=>v>0),st=iw/items.length;if(!vs.length)return '<p class="fine">这段时间没有收购。</p>';
 let lo=0,hi=nice(Math.max(...vs));if(kind==='line'){lo=Math.floor((Math.min(...vs)-.05)*2)/2;hi=Math.ceil((Math.max(...vs)+.05)*2)/2}
 const y=v=>t+ih-(v-lo)/(hi-lo)*ih,cx=i=>l+st*(i+.5),bw=Math.max(2,Math.min(22,st-2)),grid=[lo,(lo+hi)/2,hi].map(v=>`<line class="gx" x1="${l}" x2="${W-r}" y1="${y(v)}" y2="${y(v)}"/><text x="${l-6}" y="${y(v)+4}" text-anchor="end">${kind==='line'?v.toFixed(2):ax(v)}</text>`).join('');
 let marks='';if(kind==='bar')marks=items.map((it,i)=>{if(!(it.v>0))return '';const h=y(0)-y(it.v),q=Math.min(4,bw/2,h),x=cx(i)-bw/2,v=y(it.v);return `<path class="mk${it.dim?' dim':''}" d="M${x} ${y(0)}V${v+q}Q${x} ${v} ${x+q} ${v}H${x+bw-q}Q${x+bw} ${v} ${x+bw} ${v+q}V${y(0)}Z"/>`}).join('');
 else{let d='',on=false;items.forEach((it,i)=>{if(it.v>0){d+=`${on?'L':'M'}${cx(i)} ${y(it.v)}`;on=true}else on=false});marks=`<path class="lnp" d="${d}"/>${items.map((it,i)=>it.v>0&&(items.length<=12||(!(items[i-1]?.v>0)&&!(items[i+1]?.v>0)))?`<circle class="dot" cx="${cx(i)}" cy="${y(it.v)}" r="4"/>`:'').join('')}`}
 const hit=items.map((it,i)=>`<rect class="hit" data-c="${id}" data-v="${it.v>0?`${kind==='line'?f2(it.v):f1(it.v)} ${unit}`:it.un?'还没到':'没有收购'}" data-t="${it.full}" x="${l+st*i}" y="${t}" width="${st}" height="${ih}"/>`).join('');
 return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}，${note}">${grid}${marks}${items.map((it,i)=>it.lab?`<text x="${cx(i)}" y="${H-5}" text-anchor="middle">${it.lab}</text>`:'').join('')}<line class="xh" y1="${t}" y2="${t+ih}" hidden/>${hit}</svg>`};
const point=e=>{const h=e.target.closest?.('.hit');if(!h)return;const o=$(`#rd-${h.dataset.c}`),x=h.parentNode.querySelector('.xh'),c=+h.getAttribute('x')+h.getAttribute('width')/2;o.innerHTML='<b></b> <span></span>';o.firstChild.textContent=h.dataset.v;o.lastChild.textContent=h.dataset.t;x.setAttribute('x1',c);x.setAttribute('x2',c);x.removeAttribute('hidden')};
ui.box.addEventListener('pointermove',point);ui.box.addEventListener('pointerdown',point);
// ---- 页面 ----
const kpi=xs=>`<dl class="kpi">${xs.map(([t,v,u,s])=>`<div><dt>${t}</dt><dd>${v}<small>${u}</small></dd>${s?`<dd class="s">${s}</dd>`:''}</div>`).join('')}</dl>`;
// 和上一期比：多了少了写在数字底下，带箭头
const dlt=(a,b,name,w)=>{if(!(b>0)||!(a>0))return '';const c=chg(a,b,w);return c==='持平'?`和${name}持平`:`<i class="${a>=b?'up':'dn'}"></i>比${name}${c}`};
const li=(t,v,u='')=>`<li><div>${t}</div><div class="r">${v}${u?`<small>${u}</small>`:''}</div></li>`;
const check=t=>grp('监督',li('抽查过的',t.au,'张')+li('抽查有疑问',t.bad,'张')+li('磅单缺号',t.gap,'次')+li('皮重用预置的车',t.n?(t.pre/t.n*100).toFixed(0):0,'%')+li('按手印的车',t.n?(t.thumb/t.n*100).toFixed(0):0,'%'));
const gradeRows=t=>{const cs=F.GRADES.map(([c])=>c).filter(c=>t.gr[c]),v=cs.map(c=>t.gr[c]),js=F.parts(v,t.sold>=1e4?1:.1,t.sold),ps=F.parts(v.map(x=>x/t.sold*100),.1,100);return cs.map((c,i)=>[c,js[i],ps[i]])};
const grades=t=>t.sold>0?`<div class="card"><h3 aria-level="2">卖了什么等级</h3><table class="tb"><thead><tr><th>等级</th><th class="n">斤</th><th class="n">占比</th></tr></thead><tbody>${gradeRows(t).map(([c,j,p])=>`<tr><td>${c}</td><td class="n">${big(j)}</td><td class="n">${p.toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>`:'';
const dayRep=d=>{const by=new Map(days().map(x=>[x.d,x])),x=by.get(d),t=total(x?[x]:[]),now=d===Y.today(),p=total(by.has(shift(d,-1))?[by.get(shift(d,-1))]:[]),pn=now?'昨天':'前一天',wk=[];
 for(let i=6;i>=0;i--){const k=shift(d,-i),s=total(by.has(k)?[by.get(k)]:[]);wk.push({lab:`${+k.slice(5,7)}/${+k.slice(8)}`,full:`${+k.slice(5,7)}月${+k.slice(8)}日${k===Y.today()?'，今天':''}`,v:k<first()?0:s.jin,dim:i>0})}
 // 当天没有的事合成一行，不一行一个 0
 const rows=[['出料',t.dry,'斤'],['出库，按装车实重',t.out,'斤'],...(now?[['当天的货还没付款',t.unpaid,'元']]:[])],none=rows.filter(r=>!(r[1]>0)).map(r=>r[0].split('，')[0].replace('当天的货还没付款','待付款'));
 // 一天的数不大，全写出来，大数和对照用同一种写法
 // 今天还没过完：只写昨天多少，不算多了少了；过去的日子才和前一天比
 const cmp=(f,show,w)=>now?(p[f]>0?`昨天 ${show(p[f])}`:''):dlt(t[f],p[f],pn,w);
 return kpi([['收了青果',f1(t.jin),'斤',cmp('jin',f1)],['收购金额',t.n&&!t.amt?'未定':f1(Math.round(t.amt)),t.n&&!t.amt?'':'元',cmp('amt',v=>f1(Math.round(v)))],['车次',t.n,'车',cmp('n',String)],['收购价',t.avg?f2(t.avg):t.n?'未定':'—',t.avg?'元/斤':'',cmp('avg',f2,'高低')],['客户验收后的销售',f1(t.sold),'斤'],[now?'现在干果库存':'当天末干果库存',f1(t.stock),'斤']])
 +`<div class="card"><div class="hd rdh"><h3 aria-level="2">近 7 天收购量，斤</h3><p class="rd" id="rd-wk" aria-live="polite">${t.jin>0?`<b>${f1(t.jin)} 斤</b> <span>${now?'今天':`${+d.slice(5,7)}月${+d.slice(8)}日`}</span>`:'点图看数'}</p></div>${chart('wk','近 7 天收购量',wk,'bar','斤','点一格看那天的数')}</div>`
 +(t.n?'':'<p class="fine">这一天没有收购。</p>')+grp('当天',rows.filter(r=>r[1]>0).map(r=>li(r[0],big(r[1]),r[2])).join('')+(none.length?`<li><div class="mut">${now?'今天':'当天'}没有${none.join('、')}</div></li>`:''))+(d>=Y.day0()?gradeTb('当天验收的销售，按等级',F.s().ships.filter(s=>s.st==='ok'&&iso(s.okAt)===d)):grades(t))+(t.n?check(t):'')};
const sumRep=R=>{const k=keyOf(R),[a,b]=spanOf(R,k),xs=cut(a,b),t=total(xs),done=total(xs.filter(x=>x.d<Y.today())),pv=prev(R,k),mon=R.m==='month',now=Y.today(),items=[];
 if(mon){const by=new Map(xs.map(x=>[x.d,x]));for(let d=a;d<=b;d=shift(d,1)){const n=+d.slice(8);items.push({lab:n===1||n%5===0?n:'',full:`${+d.slice(5,7)}月${n}日${d===now?'，今天':''}`,key:d,un:d>now,s:total(by.has(d)?[by.get(d)]:[])})}}
 else{let [y,m]=ymd(a);for(let i=0;i<12;i++){const key=`${y}-${two(m)}`;items.push({lab:i%2?'':`${m}月`,full:`${y}年${m}月`,key,un:key>now.slice(0,7),s:total(xs.filter(x=>x.d.startsWith(key)))});m===12?(y++,m=1):m++}}
 // 还没定价的日子：重量算进去，金额和均价先不算，写明有几天
 const off=xs.filter(x=>x.n&&!x.mx),u=mon?'每天':'每月',card=(id,h,kind,unit,f)=>`<div class="card"><div class="hd rdh"><h3 aria-level="2">${h}</h3><p class="rd" id="rd-${id}" aria-live="polite">点图看数</p></div>${chart(id,h,items.map(i=>({lab:i.lab,full:i.full,un:i.un,v:f(i.s)})),kind,unit)}</div>`;
 const top=(h,o,sub)=>{const all=F.sum(Object.values(o),v=>v.jin??v)||1;return grp(h,Object.entries(o).map(([n,v])=>[n,v.jin??v,v]).sort((x,y)=>y[1]-x[1]).slice(0,5).map(([n,j,v])=>line(sub?F.sel(+n).name:n,`占 ${(j/all*100).toFixed(0)}%${sub?`，${big(Math.round(v.amt))} 元`:''}`,big(j),'斤')).join(''))};
 const dv=(f,w)=>pv?dlt(t[f],pv.t[f],pv.name,w):'';
 return kpi([['收了青果',big(t.jin),'斤',dv('jin')],['收购金额',big(Math.round(t.amt)),'元',dv('amt')],['车次',f1(t.n),'车',dv('n')],['均价',t.avg?f2(t.avg):'—',t.avg?'元':'',dv('avg','高低')],['客户验收后的销售',big(t.sold),'斤',dv('sold')],[b>=now?'现在干果库存':'期末干果库存',big(t.stock),'斤']])
 +(off.length?`<p class="fine">有 ${off.length} 天还没定价，${f1(F.d1(F.sum(off,x=>x.jin)))} 斤没有算进金额和均价。</p>`:'')
 +(pv?`<div class="card"><h3 aria-level="2">和${pv.name}比</h3><table class="tb"><thead><tr><th>项目</th><th class="n">这一期</th><th class="n">${pv.name}</th><th class="n">变化</th></tr></thead><tbody>${[['车次','n',f1],['青果，斤','jin',big],['金额，元','amt',v=>big(Math.round(v))],['均价，元','avg',v=>v?f2(v):'—'],['销售，斤','sold',big]].map(([h,f,fm])=>`<tr><td>${h}</td><td class="n">${fm(t[f])}</td><td class="n">${fm(pv.t[f])}</td><td class="n">${f==='avg'&&!t.avg?'—':chg(t[f],pv.t[f],f==='avg'?'高低':undefined)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="fine">上一期的数据不全，不做对比。</p>')
 +card('jin',`${u}收购量，斤`,'bar','斤',s=>s.jin)+card('avg',`${u}均价，元每斤`,'line','元每斤',s=>s.avg)
 +`<details class="card fold"><summary>${u}的数字</summary><table class="tb"><thead><tr><th>${mon?'日期':'月份'}</th><th class="n">车</th><th class="n">斤</th><th class="n">均价</th><th class="n">金额</th></tr></thead><tbody>${items.filter(i=>i.s.n||i.s.sold).map(i=>`<tr><td><button type="button" class="lnk" data-do="into:${i.key}">${mon?i.key.slice(5):+i.key.slice(5)+'月'}</button></td><td class="n">${i.s.n}</td><td class="n">${f1(i.s.jin)}</td><td class="n">${i.s.avg?f2(i.s.avg):'—'}</td><td class="n">${big(Math.round(i.s.amt))}</td></tr>`).join('')}</tbody><tfoot><tr><td>合计</td><td class="n">${f1(t.n)}</td><td class="n">${f1(t.jin)}</td><td class="n">${t.avg?f2(t.avg):'—'}</td><td class="n">${big(Math.round(t.amt))}</td></tr></tfoot></table></details>`
 +grp(b>=now?'加工，不含今天':'加工',li('出料',big(done.dry),'斤')+li('对应的入料',big(done.load),'斤')+li('出干率',done.load?(done.dry/done.load*100).toFixed(1):'—',done.load?'%':''))+grades(t)
 +grp('付款和发票',li('还没付款',big(t.unpaid),'元')+li('农户，厂里开收购发票',big(t.farm),'元')+li('收购商，有票',big(t.btk),'元')+li('收购商，等收票',big(t.bwait),'元')+li('收购商，没有票',big(t.bno),'元'))
 +(mon?'':top('主要卖货人',t.sellers,true)+top('主要客户，按销售数量',t.cust))+check(t)};
const ARW=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const seg=(cmd,xs,on,label)=>`<div class="seg tabs" role="group" aria-label="${label}">${xs.map(([k,t])=>`<button type="button" data-do="${cmd}:${k}" aria-pressed="${on===k}">${t}</button>`).join('')}</div>`;
PAGE.report={role:'boss',sub:true,scene:'plant',view:R=>{R.m??='day';R.basis??='year';const t=Y.today(),d=R.d||t,ks=R.m==='day'?null:keys(R),k=ks&&keyOf(R),i=ks?.indexOf(k),no=ks?[i<=0,i>=ks.length-1]:[d<=first(),d>=t];
 return{h:R.m==='day'?`${d===t?'今天':`${ymd(d)[1]}月${ymd(d)[2]}日`}的日报`:R.m==='month'?`${+k.slice(5)}月月报`:R.basis==='year'?`${k}年年报`:`${k} 收购季`,sub:`${Y.entName()}${R.m==='day'?`，${d}`:R.m==='month'?`，${k.slice(0,4)}年`:''}`,
 html:`<div class="rep">${seg('period',[['day','日报'],['month','月报'],['year','年报']],R.m,'报表周期')}${R.m==='year'?seg('basis',[['year','按自然年'],['season','按收购季']],R.basis,'年报口径'):''}
 <div class="nav"><button type="button" data-do="rgo:-1" aria-label="往前"${no[0]?' disabled':''}>${ARW('M15 5l-7 7 7 7')}</button>${ks?`<select data-rep="k" aria-label="选${R.m==='month'?'月份':'年份'}">${[...ks].reverse().map(x=>`<option value="${x}"${x===k?' selected':''}>${name(R,x)}</option>`).join('')}</select>`:`<input type="date" data-rep="d" aria-label="选日期" min="${first()}" max="${t}" value="${d}">`}<button type="button" data-do="rgo:1" aria-label="往后"${no[1]?' disabled':''}>${ARW('M9 5l7 7-7 7')}</button></div>
 ${R.m==='day'?dayRep(d):sumRep(R)}</div><p class="fine">以前的数据是虚构的；今天的数和演示里的操作连着。库存取最后一天的，不累加。</p>`,dock:[['go','@up','返回']]}}};
const set=o=>{Object.assign(ui.D(),o);refresh()};
ACT.period=k=>set({m:k,k:null});ACT.basis=k=>set({basis:k,k:null});
ACT.rgo=n=>{const R=ui.D();if(R.m==='day'){const d=shift(R.d||Y.today(),+n);if(d>=first()&&d<=Y.today())set({d})}else{const ks=keys(R),k=ks[ks.indexOf(keyOf(R))+ +n];k&&set({k})}};
ACT.into=k=>{set(k.length===10?{m:'day',d:k}:{m:'month',k});scrollTo(0,0)};
ui.box.addEventListener('change',e=>{const f=e.target.dataset.rep;if(!f)return;const v=e.target.value;if(f==='d'&&!(v>=first()&&v<=Y.today()))return refresh();set({[f]:v});$(`[data-rep="${f}"]`)?.focus({preventScroll:true})});
}
