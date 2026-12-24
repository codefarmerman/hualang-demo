{
// 账和追溯：青果账、干果收发存、各批进出料、从出库单倒查到车。都只是看，不办事
const Y=self.yard,{f1}=Y,F=Y.flow,{PAGE,ACT,ui}=Y,{grp,line,refresh}=ui,{when,sum}=F;
const pct=(a,b)=>`${(a/b*100).toFixed(1)}%`;
// 一本账：几行加减，最后一行是结果
const eq=(h,rows,real,what)=>{const ok=Math.abs(rows.at(-1)[2]-real)<.05;return `<div class="card eq"><h3>${h}</h3><dl>${rows.map(([s,t,v],i)=>`<div${i===rows.length-1?' class="tot"':''}><dt><i>${s}</i>${t}</dt><dd>${f1(v)}</dd></div>`).join('')}</dl><p class="tick${ok?'':' no'}">${ok?`对得平，和${what}一致`:`对不平：${what}是 ${f1(real)} 斤，请核查`}</p></div>`};
const log=(h,ks)=>{const xs=F.s().log.filter(x=>ks.includes(x.k)).slice(0,10);return grp(h,xs.map(x=>line(x.k,x.id?`${x.x}，单号 ${F.sn(x.id)}`:x.x,Y.ago(x.at))).join(''),'flowlog')};
PAGE.green={role:'kiln',free:true,sub:true,scene:'hall',view:()=>{const g=F.green(),by=F.s().lines.map(l=>{const xs=g.fed.filter(x=>x.k===l.k);return{k:l.k,n:xs.length,jin:sum(xs,x=>x.jin)}}).filter(x=>x.n);
 return{h:'青果账',sub:'过了磅、还没进线的货',html:eq('今天，单位斤',[['','昨天剩下没进线的',g.open],['＋','今天过磅的',g.inn],...(g.back?[['＋','以前进的线，今天退回',g.back]]:[]),['－','今天进线的',g.out],['＝','还没进线的',g.end]],g.real,'等进线的车加起来')
 +grp('今天各条线进料',by.map(x=>line(`${x.k}号线`,`${x.n} 车`,f1(x.jin),'斤')).join('')||'<li><div class="mut">今天还没有进线</div></li>')+log('生产流水',['进线','进线退回','开始生产','出料'])+'<p class="fine">青果没有实际的仓库，过了磅就等着进线，这里只记账。</p>',dock:[['go','@up','返回']]}}};
PAGE.drybook={role:'wh',free:true,sub:true,scene:'store',view:()=>{const d=F.dryDay();
 return{h:'干果收发存',sub:'统货，不分级',html:eq('今天，单位斤',[['','早上开工时',d.open],['＋','出料入库',d.inn],['－','销售出库，按装车实重',d.out],['＝','现在库里',d.end]],d.real,'逐批库存加起来')
 +grp('现在库里是哪几批',F.s().lots.map(l=>line(`${l.line}号线`,`${when(l.at)} 入库 ${f1(l.jin)} 斤`,f1(l.left),'斤')).join('')||'<li><div class="mut">现在是空的</div></li>')+log('干果流水',['干果入库','销售出库','到货验收'])+'<p class="fine">装车时从最早的一批开始扣。等级和价格在卖的时候由销售填。</p>',dock:[['go','@up','返回']]}}};
PAGE.runs={role:'kiln',free:true,sub:true,scene:'hall',view:()=>{const xs=F.s().dry;
 return{h:'各批进出料',sub:'出干率是出料除以入料',html:`<div class="card"><table class="tb"><thead><tr><th>线</th><th>出料</th><th class="n">入料</th><th class="n">出料</th><th class="n">出干率</th></tr></thead><tbody>${xs.slice(0,16).map(x=>`<tr><td>${x.line}号</td><td>${Y.dayName(Y.iso(x.at))}</td><td class="n">${f1(x.load)}</td><td class="n">${f1(x.jin)}</td><td class="n"><b>${pct(x.jin,x.load)}</b></td></tr>`).join('')}</tbody></table></div><p class="fine">重量单位斤。平常在 15% 到 40% 之间。</p>`,dock:[['go','@up','返回']]}}};
// ---- 追溯 ----
PAGE.trace={role:'wh',see:['sale','acct'],free:true,sub:true,scene:'store',view:d=>{const xs=F.s().ships,s=xs.find(x=>x.id===d.id)||xs[0];
 if(!s)return{h:'追溯',sub:'还没有出库单',html:'<p class="fine">销售开单、干果仓装车以后，这里就能从出库单查到是哪几车。</p>',dock:[['go','@up','返回']]};
 const people=[...new Set(s.picks.flatMap(p=>p.srcs.map(r=>r.name)))].map(F.seller),step=(h,b)=>`<li><b>${h}</b>${b}</li>`;
 return{h:s.cust,sub:`出库单 ${F.sn(s.id)}，${f1(s.net)} 斤`,html:`${xs.length>1?`<div class="chips kinds" role="group" aria-label="查哪张出库单">${xs.map(x=>`<button type="button" data-do="tr:${x.id}" aria-pressed="${x===s}">${F.sn(x.id)}　${x.cust}</button>`).join('')}</div>`:''}<ol class="chain">
 ${step('这一车卖给客户',`<p>${when(s.at)} 发出，${s.plate}，${s.driver}</p><p>${s.items.map(i=>`${i.g} ${f1(i.jin)} 斤`).join('，')}</p>`)}
 ${step(`用了 ${s.picks.length} 批干果`,s.picks.map(p=>`<p>入库单 ${F.sn(p.id)}，这次用 ${f1(p.jin)} 斤</p>`).join(''))}
 ${step('从哪条线出来',s.picks.map(p=>`<p>${p.line}号线，${when(p.out)} 出料，入料 ${f1(p.load)} 斤</p>`).join(''))}
 ${step('线里是谁的青果',s.picks.map(p=>`<p>${p.line}号线：${p.srcs.map(r=>`${r.name} ${r.n} 车 ${f1(r.jin)} 斤`).join('，')}</p>`).join(''))}
 ${step('卖货人和地块',`<p>${people.map(p=>`${p.name}，${p.plot||'收购商'}`).join('；')}</p>`)}</ol><p class="fine">一车只进一条线，一批干果只来自一条线，所以查得到。</p>`,dock:[['go','@up','返回']]}}};
ACT.tr=id=>{ui.D().id=id;refresh()};
}
