{
// 生产班长：选线进料、开始生产、出料称重。干果仓管：签收入库、装车过磅、请司机签字
const Y=self.yard,{$,app,still,T,DO,close,later,hold,buzz,show,f1}=Y,F=Y.flow,{PAGE,ACT,ui}=Y,{ask,num,grp,job,line,field,word,pic,shot,paper,need,refresh,go}=ui;
const pct=n=>`${(n*100).toFixed(1)}%`,SAY={idle:'空着',load:'进料中',run:'生产中',due:'可以出料'};
const see=(cmd,ed)=>ui.viewer()?cmd:ed;
const left=l=>F.isDue(l)?'可以出料':`还要 ${F.span(l.ts+F.RUN-Date.now())}`;
// ---- 生产 ----
const lineRow=l=>{const st=F.stat(l),p=l.ts?Math.min(100,(Date.now()-l.ts)/F.RUN*100):0;return `<li><button type="button" class="job ln8 ${st}" data-do="line:${l.k}"><i class="no">${l.k}</i><div><b>${st==='idle'?'空着':`${f1(F.lineIn(l))}<small>斤</small>`}</b><p>${st==='idle'?'等进料':st==='load'?`${l.src.length} 车，还没开始生产`:st==='due'?`烘了 ${F.span(Date.now()-l.ts)}`:`${F.when(l.ts+F.RUN)} 出料`}</p></div><em>${st==='idle'?'':st==='load'?'进料中':left(l)}</em>${p?`<u class="bar"><u style="width:${p.toFixed(1)}%"></u></u>`:''}</button></li>`};
PAGE.prod={role:'kiln',scene:'hall',view:()=>{const L=F.s().lines,w=F.waiting(),dw=F.s().dry.filter(x=>x.st!=='in').sort((a,b)=>(b.st==='back')-(a.st==='back')),bk=dw.find(x=>x.st==='back'),due=L.filter(F.isDue),ld=L.find(l=>l.st==='load'),run=L.filter(l=>F.stat(l)==='run').length,can=L.some(l=>l.st!=='run');
 return{h:bk?`${bk.line}号线的重量要核对`:due.length?`${due[0].k}号线可以出料`:w.length?`${w.length} 车等进线`:`${run} 条线在生产`,sub:bk?`干果仓退回：${bk.back.why}`:due.length&&w.length?`还有 ${w.length} 车等进线`:w.length?`${run} 条线在生产`:'过了磅的车都进线了',
 html:grp('等进线',w.map(t=>job(`pick:${t.no}`,t.name,`${f1(t.jin)} 斤，${t.time}过磅${t.sig?'':'，待签字'}`,ui.viewer()?'':can?'选线':'没有空线')).join('')+(w.length>1&&can&&!ui.viewer()?'<li><button type="button" class="lnk wide" data-do="open:many">几车一起进同一条线</button></li>':''))+grp('送干果仓，还没签收',dw.map(x=>job(`redry:${x.id}`,`${x.line}号线，${f1(x.jin)} 斤`,x.st==='back'?`干果仓退回：${x.back.why}`:`${F.when(x.at)} 出料`,x.st==='back'?see('等核对','去核对'):see('等签收','改重量'))).join(''))+grp('八条线',L.map(lineRow).join(''),'lines')+grp('账',job('open:green','青果账',`还没进线的 ${f1(F.green().end)} 斤`,'看')+job('open:runs','各批进出料','每条线每一批的出干率','看')),
 dock:bk?[['go',`@redry:${bk.id}`,`核对${bk.line}号线出料重量`]]:due.length?[...(w.length&&can?[['alt',`@pick:${w[0].no}`,'安排进线']]:[]),['go',`@dry:${due[0].k}`,`${due[0].k}号线出料称重`]]:w.length&&can?[['go',`@pick:${w[0].no}`,`安排${w[0].name}这车`]]:ld?[['go',`@line:${ld.k}`,`${ld.k}号线开始生产`]]:[]}}};
ACT.pick=no=>{const t=F.waiting().find(t=>t.no===no);if(!t)return;if(!F.s().lines.some(l=>l.st!=='run'))return later('没有能进料的线','八条线都在生产，等哪条线出了料再进。');
 ask(`${t.name}这车进哪条线`,`${f1(t.jin)} 斤，按过磅的结算重量。一车只进一条线，不拆。`,`<div class="pick8">${F.s().lines.map(l=>`<button type="button" data-do="feed:${no},${l.k}"${l.st==='run'?' disabled':''}><b>${l.k}</b><span>${l.st==='load'?`已进 ${l.src.length} 车`:SAY[F.stat(l)]}</span></button>`).join('')}</div>`,[['alt','close','先不选']])};
ACT.feed=a=>{const [no,k]=a.split(',');close();if(F.feed(no,+k)){buzz();refresh()}};
// 几车一起进：先勾车，再选线
PAGE.many={role:'kiln',scene:'hall',view:d=>{const w=F.waiting();d.off??=[];const on=w.filter(t=>!d.off.includes(t.no));return{h:'几车一起进',sub:on.length?`勾了 ${on.length} 车，${f1(F.sum(on,t=>t.jin))} 斤`:'先勾要进的车',html:`<ul class="ticks">${w.map(t=>`<li><label><input type="checkbox" data-many="${t.no}"${d.off.includes(t.no)?'':' checked'}><span><b>${t.name}</b><i>${f1(t.jin)} 斤，${t.time}过磅</i></span></label></li>`).join('')||'<li class="none">没有等进线的车了</li>'}</ul><p class="fine">每一车还是整车进，只是一次选好。</p>`,dock:[['go'+(on.length?'':' todo'),'@manyPick',on.length?`给 ${on.length} 车选线`:'还没勾车']]}}};
ui.box.addEventListener('change',e=>{const no=e.target.dataset.many;if(!no)return;const d=ui.D();d.off=e.target.checked?d.off.filter(x=>x!==no):[...d.off,no];refresh();$(`[data-many="${no}"]`)?.focus({preventScroll:true})});
const manyOn=()=>F.waiting().filter(t=>!ui.D().off.includes(t.no));
ACT.manyPick=()=>{const w=manyOn();if(!w.length)return;ask(`${w.length} 车进哪条线`,`一共 ${f1(F.sum(w,t=>t.jin))} 斤。`,`<div class="pick8">${F.s().lines.map(l=>`<button type="button" data-do="feedMany:${l.k}"${l.st==='run'?' disabled':''}><b>${l.k}</b><span>${l.st==='load'?`已进 ${l.src.length} 车`:SAY[F.stat(l)]}</span></button>`).join('')}</div>`,[['alt','close','先不选']])};
ACT.feedMany=k=>{const w=manyOn();close();for(const t of w)F.feed(t.no,+k);buzz();go('prod')};
ACT.line=k=>{const l=F.line(+k),st=F.stat(l),look=ui.viewer(),w=look?[]:F.waiting();if(st==='idle')return w.length?ask(`${k}号线空着`,'选一车进这条线。',`<div class="opts">${w.map(t=>`<button type="button" data-do="feed:${t.no},${k}">${t.name}，${f1(t.jin)} 斤</button>`).join('')}</div>`,[['alt','close','先不进']]):later(`${k}号线空着`,F.waiting().length?'等班长安排进线。':'现在没有等进线的车。');
 const src=`<ul class="srcs">${l.src.map(s=>`<li><span>${s.name}</span><b>${f1(s.jin)} 斤</b>${st==='load'&&!look?`<button type="button" class="lnk" data-do="unfeed:${s.no},${k}" aria-label="退回${s.name}这车">退回</button>`:''}</li>`).join('')}</ul>`;
 if(look)return ask(`${k}号线，${f1(F.lineIn(l))} 斤`,st==='load'?'进料中，还没开始生产。':`${F.when(l.ts)} 开始，${st==='due'?'可以出料了':`${F.when(l.ts+F.RUN)} 出料`}。`,src,[['go','close','知道了']]);
 if(st==='load')return ask(`${k}号线，${f1(F.lineIn(l))} 斤`,'开始生产以后就不能再进料，也不能退回。',src,[['alt','close','接着进料'],['go',`@start:${k}`,'开始生产']]);
 ask(`${k}号线，${f1(F.lineIn(l))} 斤`,`${F.when(l.ts)} 开始，${st==='due'?'已经够 3 天半了':`${F.when(l.ts+F.RUN)} 出料`}。`,src,[['alt','close','知道了'],[st==='due'?'go':'alt',`@dry:${k}`,st==='due'?'出料称重':'提前出料']])};
ACT.unfeed=a=>{const [no,k]=a.split(',');F.unfeed(no,+k);close();refresh()};
ACT.start=k=>{F.start(+k);close();buzz();refresh()};
ACT.dry=k=>go('dry',{k:+k,w:''});
// 更正：送过去还没签收的那批，重新填一个重量
ACT.redry=id=>{const x=dryOf(id);x&&x.st!=='in'&&go('dry',{k:x.line,id,w:'',back:['prod']})};
const loadOf=d=>d.id?dryOf(d.id).load:F.lineIn(F.line(d.k));
// 出干率低于 15%、高于 40%，或者不到 3 天半就出料，要对一遍再送
const odd=d=>{const l=F.line(d.k),w=num(d.w),r=w/loadOf(d);return[...(w>0&&(r<.15||r>.4)?[`出干率 ${pct(r)}，和平常差得多`]:[]),...(d.id||F.isDue(l)?[]:[`才生产了 ${F.span(Date.now()-l.ts)}，还没到 3 天半`])]};
// 还差什么：没填、小数多了、不比入料轻
const dryBad=d=>{const w=num(d.w);return!(w>0)?'还差出料重量':!Y.one(d.w)?'重量只取一位小数':w>=loadOf(d)?'比入料还重':''};
PAGE.dry={role:'kiln',scene:'hall',view:d=>{const l=F.line(d.k),x=d.id&&dryOf(d.id);return{h:x?`改${d.k}号线出料重量`:`${d.k}号线出料`,sub:x?`原来填的 ${f1(x.jin)} 斤`:`烘了 ${F.span(Date.now()-l.ts)}`,html:`${x?.st==='back'?`<p class="note">干果仓退回：${x.back.why}。复磅以后重新填。</p>`:''}<div class="card">${field('w','出料重量','称出来多少填多少','斤','填重量')}<div class="gauge" aria-hidden="true"><i></i><b hidden></b><span>15%</span><span>40%</span></div><div class="ln"><p class="k">出干率<small>入料 ${f1(loadOf(d))} 斤</small></p><p class="v" id="yr">填了重量再算</p></div><p class="hint" id="yh"></p><label class="chk" data-w="ok" id="yo" hidden><input type="checkbox" data-f="ok"${d.ok?' checked':''}>对过了，重量和时间没错</label></div>`,dock:[['go todo','@send','还差出料重量']]}},
 after:d=>PAGE.dry.live(d),live:(d,k)=>{if(k==='w')d.ok=false;const w=num(d.w),r=w/loadOf(d),bad=dryBad(d),o=odd(d),m=$('.gauge b');m.hidden=!!bad;if(!bad)m.style.left=`${Math.min(98,r/.55*100)}%`;$('#yr').textContent=!bad?pct(r):w>=loadOf(d)?'比入料还重':'填了重量再算';$('#yh').textContent=bad==='比入料还重'?`要小于入料的 ${f1(loadOf(d))} 斤。`:bad?'':o.join('；');$('#yo').hidden=!(!bad&&o.length);$('#yo input').checked=!!d.ok;const b=$('#dock .btn'),set=!bad&&(!o.length||d.ok);b.classList.toggle('todo',!set);b.textContent=bad||(!set?'先对一遍':d.id?'改好了，送干果仓':'送干果仓')}};
ACT.send=()=>{const d=ui.D();if(dryBad(d))return need('w');if(odd(d).length&&!d.ok)return need('ok');const old=d.id&&dryOf(d.id).jin,x=d.id?F.fixOutput(d.id,num(d.w)):F.output(d.k,num(d.w));if(!x)return later('这批已经签收了','干果仓签收以后不能再改。');buzz();go('drydone',{id:x.id,same:old===x.jin})};
const dryPaper=(x,extra='',boss)=>paper('干果入库单',`入库单 ${F.sn(x.id)}`,f1(x.jin),'斤',[['入料',`${x.line}号线`,f1(x.load),'斤'],['出干率','',pct(x.jin/x.load)],['用的青果',x.srcs.map(r=>`${r.name} ${r.n} 车 ${f1(r.jin)} 斤`).join('，'),''],['出料','',F.when(x.at)],...(x.was||[]).map(w=>['更正',`${F.when(w.at)} 改的`,`原 ${f1(w.jin)}`,'斤']),...(x.st==='in'?[['签收','',F.when(x.rat)]]:[])],[['移交人',x.from],['签收人',x.st==='in'?x.to:null],...(boss?[['厂长',x.boss?x.by:null]]:[])],extra);
const dryOf=id=>F.s().dry.find(x=>x.id===id);
PAGE.drydone={role:'kiln',scene:'hall',view:d=>{const x=dryOf(d.id);return{h:'送去干果仓了',sub:d.same?'重量核对无误':x.was?'重量已经更正':`${x.line}号线空出来了`,html:`<div class="slip rise">${dryPaper(x)}</div><p class="fine">干果仓签收以后，才算进库存。签收以前发现重量错了，在生产页的“送干果仓，还没签收”里改。</p>`,dock:[['go','@up','回首页']]}}};
// ---- 干果仓 ----
const items=o=>o.items.map(i=>`${i.g} ${f1(i.jin)} 斤`).join('，');
PAGE.store={role:'wh',scene:'store',view:()=>{const s=F.s(),way=s.dry.filter(x=>x.st==='way').reverse(),os=s.orders;
 return{h:way.length?`${way.length} 批等签收`:os.length?`${os.length} 单等装车`:`仓里 ${f1(F.stock())} 斤`,sub:way.length||os.length?`仓里有 ${f1(F.stock())} 斤统货`:'没有等办的事',
 html:grp('等签收',way.map(x=>job(`recv:${x.id}`,`${x.line}号线，${f1(x.jin)} 斤`,`${F.when(x.at)} 出料，出干率 ${pct(x.jin/x.load)}`,see('等签收','签收'))).join(''))+grp('等装车',os.map(o=>job(`load:${o.id}`,o.cust,items(o),see('等装车','装车'))).join(''))+grp('退回给班长核对',s.dry.filter(x=>x.st==='back').map(x=>line(`${x.line}号线，${f1(x.jin)} 斤`,x.back.why,'等更正')).join(''))+grp('仓里存货，先进的先发',s.lots.map(l=>line(`${l.line}号线`,`${F.when(l.at).split(' ')[0]}入库 ${f1(l.jin)} 斤`,f1(l.left),'斤')).join('')||'<li><div>现在是空的</div></li>')+grp('最近入库',s.dry.filter(x=>x.st==='in').slice(0,8).map(x=>job(`doc:rk${x.id}`,`${x.line}号线，${f1(x.jin)} 斤`,`${F.when(x.rat)} 签收，单号 ${F.sn(x.id)}`,'看单据')).join(''))+grp('最近出库',s.ships.slice(0,8).map(x=>job(`doc:ck${x.id}`,x.cust,`${F.when(x.at)}，${f1(x.net)} 斤，${{way:'在途',ok:'已验收',hold:'客户没收'}[x.st]}`,'看单据')).join(''))+grp('账',job('open:drybook','干果收发存','今天进了多少、出了多少','看')+job('open:trace','追溯','从出库单查到是哪几车','看')),
 dock:way.length?[...(os.length?[['alt',`@load:${os[0].id}`,'去装车']]:[]),['go',`@recv:${way[0].id}`,`签收${way[0].line}号线这批`]]:os.length?[['go',`@load:${os[0].id}`,'装车过磅']]:[]}}};
ACT.recv=id=>go('recv',{id});
PAGE.recv={role:'wh',scene:'store',view:d=>{const x=dryOf(d.id),ok=x.st==='in';return{h:ok?'入库了':`签收${x.line}号线这批`,sub:ok?`仓里现在 ${f1(F.stock())} 斤`:'数对了再签收',html:`<div class="slip ${ok?'':'rise'}">${dryPaper(x)}</div><p class="fine">${ok?'单据上还差厂长签字，不影响发货。':'签收以后进库存，单据上带您的签名。'}</p>`,dock:ok?[['go','@up','回首页']]:[['alt','@rejAsk','数量不对'],['go','@recvOk','签收入库']]}}};
ACT.recvOk=hold(async()=>{const x=F.receive(ui.D().id);if(!x)return;buzz();refresh();await new Promise(r=>setTimeout(r,still?0:600))});
// 数和复磅对不上：退回给班长核对，不入库
ACT.rejAsk=()=>{const x=dryOf(ui.D().id);ask(`退回${x.line}号线这批？`,`单上写的是 ${f1(x.jin)} 斤，和复磅的数对不上才退。退回以后由班长核对更正，再送过来签收。`,'',[['alt','close','先不退'],['go','@rejOk','退回班长']])};
ACT.rejOk=()=>{if(!F.reject(ui.D().id,'复磅数量不符'))return;close();buzz();go('store')};
// ---- 装车：空车上磅，装好再称一次 ----
const drafts=()=>F.s().drafts,orderOf=id=>F.s().orders.find(o=>o.id===id),WHY=['已复磅，装车重量属实','客户临时加货','客户临时减货'];
ACT.load=id=>{const o=orderOf(id);if(!o)return;const was=drafts()[id]||{id,step:0,empty:'',full:'',no:'',driver:'张师傅',plate:'湘A·示例66',why:'',photo:''},want=F.soJin(o);
 // 录到一半再回来：磅单号被别的车用掉了就换下一个；销售改过重量，差异原因要重新选
 const used=!was.no||F.s().ships.some(s=>s.no===+was.no);F.up({drafts:{...drafts(),[id]:{...was,want,no:used?String(F.s().out):was.no,why:was.want===want?was.why:''}}});go('load',drafts()[id])};
const plan=d=>{const o=orderOf(d.id),want=F.soJin(o),a=num(d.empty),b=num(d.full),net=F.d1((b-a)*2),ok=a>0&&net>0,fine=Y.one(d.empty)&&Y.one(d.full),diff=ok?net/want-1:0,big=ok&&Math.abs(net-want)>want*F.TOL+1e-6,n7=Y.no(d.no),no=/^\d{1,7}$/.test(n7)&&+n7>0;
 const err=!ok?['w','还差重量']:!fine?['w','重量只取一位小数']:net>F.stock()+.05?['w','库存不够装']:net>F.canSell(d.id)+.05?['w','装多了']:big&&!d.why?['why','还差原因']:!no?['no','还差磅单号']:F.s().ships.some(s=>s.no===+n7)?['no','磅单号用过了']:!d.photo?['photo','还差磅单照片']:!d.driver.trim()?['driver','还差司机']:!d.plate.trim()?['plate','还差车牌']:null;return{o,want,net,ok,diff,big,err}};
const truck=()=>({s:{name:''},k:{...self.yardCars.KIND.truck,img:'sacks'}});
PAGE.load={role:'wh',scene:'yard',before:async d=>{await Y.fade(true);Y.mount(truck(),d.step>1);T.s=d.step?6.75:-2.5;T.c=1;T.dip=0;Y.paint();show(d.step>1?num(d.full)||0:d.step?num(d.empty)||0:0);await Promise.race([Y.ready(),new Promise(r=>setTimeout(r,1200))]);Y.fade(false)},
 view:d=>{const o=orderOf(d.id);return{h:['先称空车','装好再称','装车过磅'][d.step],sub:o.cust,html:`<div class="ln" data-w="w"><label for="f-empty">空车<small>${d.step?'地磅读取':'还没上磅'}</small></label><div class="num"><input id="f-empty" data-f="empty" inputmode="decimal" maxlength="8" autocomplete="off" value="${ui.safe(d.empty)}" placeholder="等空车"><small>公斤</small></div></div>${field('full','重车',d.step>1?'地磅读取':'装好以后再称','公斤','等装车',8)}
 <div class="ln"><p class="k">装车实重<small id="sd"></small></p><p class="v" id="sn"></p></div><p class="hint" id="sh"></p><div id="wy" class="opts" data-w="why" role="group" aria-label="差异原因" hidden>${WHY.map(w=>`<button type="button" data-do="why:${w}" aria-pressed="${d.why===w}">${w}</button>`).join('')}</div>
 <div class="blk">${word('no','磅单号',7)}${pic('出库磅单')}${word('driver','司机')}${word('plate','车牌',12)}</div>${grp('销售单，等级由销售填',o.items.map(i=>line(i.g,F.catOf(i.g)===i.g?'':F.catOf(i.g),f1(i.jin),'斤')).join(''))}`,dock:[['go','@weighOut','']]}},
 photo:d=>shot('出库磅单',[['磅单号',Y.no(d.no).padStart(7,'0')],['空车',`${d.empty||'—'} 公斤`],['重车',`${d.full||'—'} 公斤`]]),
 after:d=>PAGE.load.live(d),live:(d,k)=>{if(k==='full'||k==='empty'){d.why='';ui.box.querySelectorAll('#wy button').forEach(b=>b.setAttribute('aria-pressed','false'))}const p=plan(d);if(k&&d.step<2&&p.ok)d.step=2;$('#sd').textContent=`销售单 ${f1(p.want)} 斤${!p.ok?'':Math.abs(p.diff)<5e-4?'，正好':`，${p.diff>0?'多':'少'} ${pct(Math.abs(p.diff))}`}`;$('#sn').innerHTML=p.ok?`<b>${f1(p.net)}</b> 斤`:'两次都称了再算';$('#sn').classList.toggle('flag',p.big);
  $('#sh').textContent=!p.ok?'':p.err?.[1]==='库存不够装'?`库存只有 ${f1(F.stock())} 斤，请复磅。`:p.err?.[1]==='装多了'?`最多能装 ${f1(F.canSell(d.id))} 斤，其余的别的销售单已经订了。`:p.big?`比销售单${p.diff>0?'多':'少'} ${pct(Math.abs(p.diff))}，超过 2%（演示暂定）。先复磅，重量没错再选原因。`:'';$('#wy').hidden=!p.big;
  const b=$('#dock .btn');b.className=`btn go${d.step>1&&p.err?' todo':''}`;b.textContent=d.step===0?'称空车':d.step===1?'装好了，称重车':p.err?p.err[1]:'请司机签字'}};
ACT.why=w=>{const d=ui.D();d.why=w;ui.box.querySelectorAll('#wy button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.do==='why:'+w));PAGE.load.live(d)};
ACT.weighOut=hold(async()=>{const d=ui.D(),b=$('#dock .btn');if(d.step>1){const e=plan(d).err;return e?need(e[0]):go('osign',d)}
 b.disabled=true;b.textContent=d.step?'正在装车':'等读数稳定';scrollTo({top:0,behavior:still?'auto':'smooth'});
 if(!d.step){await Y.rollOn(8200,T.s,2600,.55);d.empty='8,200.0';d.step=1}
 else{const a=num(d.empty);if(!(a>0)){b.disabled=false;b.textContent='装好了，称重车';return need('w')}const w=a+Math.floor(Math.min(F.soJin(orderOf(d.id))*1.003,F.canSell(d.id))/2);await Y.fade(true);Y.load(true);await Promise.race([Y.ready(),new Promise(r=>setTimeout(r,900))]);await Y.fade(false);await Y.anim(1500,k=>{const s=1-(1-k)**3;show(k===1?w:Math.round((a+(w-a)*s)*2)/2)});d.full=w.toLocaleString('zh-CN',{minimumFractionDigits:1});d.step=2}
 buzz();refresh()});
let pad=null;
const shipPaper=(o,x,signs,extra,money)=>paper('销售出库单',x.id?`出库单 ${F.sn(x.id)}`:`磅单 ${Y.no(x.no).padStart(7,'0')}`,f1(x.net),'斤',[['客户',o.cust,''],...o.items.map(i=>[i.g,money?`${f1(i.jin)} 斤，每斤 ${F.f2(i.p)}`:'',money?`¥ ${F.f2(F.cents(i.jin*i.p))}`:f1(i.jin),money?'':'斤']),...(x.id?[['过磅',`空车 ${f1(x.empty)}，重车 ${f1(x.full)} 公斤`,''],...(x.why?[['差异',x.why,'']]:[])]:[]),['司机',x.driver,x.plate]],signs,extra);
Y.shipPaper=shipPaper;Y.dryPaper=dryPaper;
PAGE.osign={role:'wh',scene:'yard',up:d=>['load',d],before:async()=>{},view:d=>{const p=plan(d);return{h:'请司机签字',sub:'重量对了再签',html:`<div class="slip rise">${shipPaper(p.o,{...d,id:'',net:p.net},[['仓管',Y.sigOf('wh')]],`<div id="dpad" class="pad"><canvas role="img" aria-label="${ui.safe(d.driver)}的签名区"></canvas><p class="here" role="status">请${ui.safe(d.driver)}在这里签名</p></div>`)}</div>`,dock:[['go todo','@shipOk','还差签名']]}},
 enter:()=>{const el=$('#dpad');pad=Y.inkPad(el,{lift:()=>ui.dock(pad.has()?ui.btn(['alt','@inkClear','重签'])+ui.btn(['go','@shipOk','确认签字']):ui.btn(['go todo','@shipOk','还差签名']))});pad.size()}};
ACT.inkClear=()=>{pad.clear();ui.dock(ui.btn(['go todo','@shipOk','还差签名']))};
ACT.shipOk=hold(async()=>{const d=ui.D(),p=plan(d);if(!pad?.ok()){ACT.inkClear();const h=$('#dpad .here');h.textContent='还没有签名。请手写，点一下不算';h.classList.add('no');return need('')||$('#dpad').scrollIntoView({block:'center'})}
 const s=F.ship(p.o,{net:p.net,empty:num(d.empty),full:num(d.full),driver:d.driver.trim(),plate:d.plate.trim(),no:+Y.no(d.no),photo:d.photo,why:p.big?d.why:'',sig:{n:d.driver.trim(),img:pad.pic().img,at:1,t:Date.now()}});if(!s)return later('装不了这么多','装车这会儿库存或者别的销售单变了，请回去复磅。');buzz();await go('shipped',{id:s.id});Y.move({s:18},1900,Y.smooth).then(()=>show(0))});
PAGE.shipped={role:'wh',scene:'yard',before:async()=>{},view:d=>{const s=F.s().ships.find(x=>x.id===d.id);return{h:'可以发车了',sub:`仓里还剩 ${f1(F.stock())} 斤`,html:`<div class="slip">${shipPaper(s,s,[['销售',s.sale],['仓管',s.wh],['司机',s.sig]])}</div><p class="fine">到货以后，由销售登记客户验收。</p>`,dock:[['go','@up','回首页']]}}};
}
