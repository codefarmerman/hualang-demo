{
// 凭证：财务要打出来的四种单据，240 × 140 毫米一页。版式沿用原来给客户看过的那一版
const Y=self.yard,{$,f1,later}=Y,F=Y.flow,{f2,cents,sum}=F,{safe}=Y.ui;
const upper=n=>{const D='零壹贰叁肆伍陆柒捌玖',U='分角元拾佰仟万拾佰仟亿',s=String(Math.round(n*100));if(s==='0')return'零元整';let o='';for(let i=0;i<s.length;i++)o+=D[s[i]]+U[s.length-1-i];
 o=o.replace(/零[拾佰仟]/g,'零').replace(/零+/g,'零').replace(/零(万|亿|元)/g,'$1').replace(/亿万/,'亿').replace(/零角零分$/,'整').replace(/零分$/,'').replace(/零角/,'零').replace(/^元/,'');return/[角分整]$/.test(o)?o:o+'整'};
Y.upper=upper;
// 二维码只是示意，扫不出来，图下写明
const qr=seed=>{let h=0;for(const ch of seed)h=(h*31+ch.charCodeAt(0))>>>0;const n=21,c=3.4,sq=(x,y,s,f)=>`<rect x="${x*c}" y="${y*c}" width="${s*c}" height="${s*c}" fill="${f}"/>`,eye=(x,y)=>sq(x,y,7,'#111')+sq(x+1,y+1,5,'#fff')+sq(x+2,y+2,3,'#111');let r='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){if((x<8&&y<8)||(x>12&&y<8)||(x<8&&y>12))continue;h=(h*1103515245+12345)>>>0;if(h&65536)r+=sq(x,y,1,'#111')}
 return `<svg width="${n*c}" height="${n*c}" viewBox="0 0 ${n*c} ${n*c}" aria-hidden="true"><rect width="100%" height="100%" fill="#fff"/>${r}${eye(0,0)}${eye(14,0)}${eye(0,14)}</svg>`};
const stamp=t=>`${Y.iso(t)} ${Y.hm(t)}`,kg=n=>(Math.round(n*100)/100).toLocaleString('zh-CN',{maximumFractionDigits:2}),left='style="text-align:left"';
const box=(l,g,none='')=>`<div>${l}${g?(Y.sigPic(g)?`<img src="${Y.sigPic(g)}" alt="${safe(g.n)}的签名">`:g.print?'<div class="flag">按手印，照片存档<br>没有手写签名</div>':`<div class="hand">${safe(g.n)}</div>`)+`${safe(g.n)}${Y.sigPic(g)&&!g.at?'（示例）':''} ${g.t?stamp(g.t).slice(5):''}`:`<div class="flag">${none}</div>`}</div>`;
const frame=(id,h,mid,at,table,signs)=>`<h4>${Y.entFull()} ${h}</h4><div class="m"><span>单号 ${id}</span>${mid.map(x=>`<span>${x}</span>`).join('')}<span>${at}</span></div><table>${table}</table><div class="sg">${signs.join('')}<div class="gap"></div></div><div class="qr">${qr(id)}<br>扫码查看原始记录（示意）</div>`;
const ded=t=>t.pct&&!t.byJin?`${f1(t.pct)}%（${f1(t.cut)} 斤）`:t.cut?`${f1(t.cut)} 斤`:'无',WAIT='待厂长签字';
const V={
 qg:t=>{const s=F.sel(t.sid),b=Y.seeBuy(),a=F.amt(t);return frame(t.id,'青果收购结算单',[`磅单号 ${t.no}`],stamp(t.at),
  `<tr><th>卖货人</th><td>${s.name}（${s.type==='A'?'农户本人':'收购商'}）</td><th>身份证</th><td>${s.idno}</td><th>地块</th><td>${s.plot||'收购商'}</td></tr>
  <tr><th>毛重</th><td>${f1(t.gross)} 公斤<br>${(t.handG??t.hand)?'手工录入':'地磅读取'}</td><th>皮重</th><td>${f1(t.tare)} 公斤${t.preset?'<br><span class="flag">皮重未实称</span>':t.handT?'<br>手工录入':'<br>地磅读取'}</td><th>扣杂</th><td>${ded(t)}${t.by?`<br>抽检 ${safe(t.by)}`:''}</td></tr>
  <tr><th>结算重量</th><td colspan="2">${f1(t.jin)} 斤（${kg(t.jin/2)} 公斤）${F.wasOf(t).map(w=>`<br>更正前${w.txt}，${stamp(w.at).slice(5)}${w.by?.n?` ${safe(w.by.n)}改`:'改'}`).join('')}</td><th>单价</th><td colspan="2">${b?`${f2(t.price)} 元/斤${t.pw?`<br>${t.pw.map(w=>`原 ${f2(w.p)}，${w.why||'改价'}`).join('；')}`:''}`:Y.HID}</td></tr>
  <tr><th>金额</th><td colspan="5" ${left}>${b?`¥ ${f2(a)}　大写：${upper(a)}`:Y.HID}</td></tr><tr><th>金额确认</th><td colspan="5" ${left}>以付到本人账户的银行回单为准（卖货人已签字确认重量）</td></tr>
  <tr><th>收款</th><td colspan="3" ${left}>${s.bank}　户名：${s.card}</td><th>进线</th><td>${t.line?`${t.line}号线`:'等进线'}</td></tr>`,[box('卖货人（确认重量）',t.sig),box('地磅员（过磅）',t.ws),box('厂长（定价）',t.ps)])},
 jx:t=>frame(t.jx.id,'青果进线单',[`虚拟青果仓到 ${t.line}号线`],stamp(t.jx.at),`<tr><th>来源车次</th><th>磅单号</th><th>卖货人</th><th>扣杂</th><th>重量（斤）</th></tr><tr><td>${t.id}</td><td>${t.no}</td><td>${t.name}</td><td>${ded(t)}</td><td>${f1(t.jin)}</td></tr>
  <tr><th>进的生产线</th><td colspan="4" ${left}>${t.line}号线，${f1(t.jin)} 斤（${kg(t.jin/2)} 公斤）。按过磅时的结算重量，整车只进这一条线</td></tr>`,[box('地磅员（过磅）',t.ws),box('生产班长（进线）',t.jx.by)]),
 rk:x=>frame(x.id,'干果入库单（统货）',[`${x.line}号线到干果仓`],`${stamp(x.rat)} 签收`,`<tr><th>生产线</th><th>入料（斤）</th><th>出料（斤）</th><th>出料（公斤）</th><th>出干率</th></tr><tr><td>${x.line}号线</td><td>${f1(x.load)}</td><td>${f1(x.jin)}</td><td>${kg(x.jin/2)}</td><td>${(x.jin/x.load*100).toFixed(1)}%（${(x.load/x.jin).toFixed(2)} 斤出 1 斤）</td></tr>
  <tr><th>用的青果</th><td colspan="4" ${left}>${x.srcs.map(r=>`${r.name} ${r.n} 车 ${f1(r.jin)} 斤`).join('、')}</td></tr><tr><th>说明</th><td colspan="4" ${left}>统货入库，不分级；等级和价格在销售时填。${(x.was||[]).map(w=>`更正前 ${f1(w.jin)} 斤，${stamp(w.at).slice(5)} 改。`).join('')}项目：初加工</td></tr>`,[box('生产班长（出料）',x.from),box('仓管（签收）',x.to),box('厂长',x.boss?x.by:null,WAIT)]),
 ck:s=>{const p=Y.seeSale(),m=v=>p?f2(v):Y.HID;return frame(s.id,'干果销售出库单',[`磅单号 ${F.no7(s.no)}`,`销售单 ${F.sn(s.xs)}`],stamp(s.at),`<tr><th>客户</th><td colspan="2">${safe(s.cust)}</td><th>车牌、司机</th><td>${safe(s.plate)} ${safe(s.driver)}</td></tr><tr><th>大类</th><th>等级</th><th>重量（斤）</th><th>单价（元/斤）</th><th>金额（元）</th></tr>
  ${s.items.map(i=>`<tr><td>${F.catOf(i.g)}</td><td>${i.g}</td><td>${f1(i.jin)}</td><td>${m(i.p)}</td><td>${m(cents(i.jin*i.p))}</td></tr>`).join('')}<tr><th>销售合计</th><td></td><td>${f1(F.soJin(s))}</td><td></td><td>${m(F.soAmt(s))}</td></tr>
  <tr><th>装车过磅</th><td colspan="4" ${left}>空车 ${f1(s.empty)} 公斤，重车 ${f1(s.full)} 公斤，实重 ${f1(s.net)} 斤（库存按实重扣）${s.why?`。${s.why}`:''}。项目：初加工</td></tr>`,[box('销售',s.sale),box('仓管',s.wh),box('司机签收',s.sig),box('厂长',s.boss?s.by:null,WAIT)])}};
Y.voucher=d=>V[d.k](d.o);
// 预览按屏幕宽度缩小，放大时按原尺寸左右滑着看
Y.fitVouchers=()=>document.querySelectorAll('#post .vbox').forEach(b=>{const v=b.firstElementChild,z=b.classList.contains('zoom'),k=z?1.15:b.clientWidth/640;v.style.transform=`scale(${k})`;b.style.height=`${v.offsetHeight*k}px`});
addEventListener('resize',()=>Y.fitVouchers());
// 打印：放大到凭证纸大小，一张一页；内容太长的按高度缩小，不截断
const MM=96/25.4,W=240*MM,H=139*MM;
Y.print=()=>{$('#paper').innerHTML=[...document.querySelectorAll('#post .vou')].map(v=>{const k=Math.min(W/640,H/v.offsetHeight);return `<div class="pg"><div class="vou" style="transform:scale(${k});left:${(W-640*k)/2}px">${v.innerHTML}</div></div>`}).join('');
 document.body.classList.add('printing');typeof print==='function'?print():later('这个浏览器打不了','请复制链接，用电脑或手机自带的浏览器打开再打印。')};
addEventListener('afterprint',()=>document.body.classList.remove('printing'));
}
