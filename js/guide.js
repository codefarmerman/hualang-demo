{
// 演示路线：给客户讲的时候照着点。每一步会换成该岗位的账号，打开的是真的页面，不是截图
const Y=self.yard,{$,app,DO,open,close,hold}=Y,F=Y.flow,{PAGE,ACT}=Y;
// 每一页：标题、怎么用、解决什么
const NOTES={
 staff:['换岗位','每个人用自己的手机号和密码登录，只看到自己岗位的页面，只能办自己的事。演示里点一下名字就换，不用密码；也可以选“全部岗位”，一个人把流程走完。','谁办的单，系统就记谁，单据上签的也是谁，不用再找人补签。'],
 mine:['我的签名','手写一次签名存起来，以后自己提交的单据自动带上，连同办单时间。换了新签名，以前的单据还是原来的签名。','经手人签字都在单据底下，打印出来就有，不用在纸上再签。'],
 home:['地磅首页','最上面是在场的车，谁的磅单先打出来就点谁。下面是今天每一车的状态：待签字、待定价、已定价待付、已截单待付、已付款，以及进了哪条生产线。点一车可以看它的单子。','每车都有实名、重量签字、单价、金额和付款记录；几辆车同时在场也不会录串。'],
 arrive:['到场登记','选卖货人，拍一张车和货的照片，登记到场。货卸掉以后就拍不到了，所以放在卸货前。登记完可以接着登记下一辆。','磅单“客户”栏只写地块名，这里关联到实名档案；车货照片是事后抽查的依据。'],
 settle:['录称重','青果只在这里过一次磅，进生产线不再称。毛重和皮重从地磅自动带出（现在是模拟，以后接地磅），也可以照磅单手工录。抽检人员把扣杂报过来，统一由地磅员录，有扣杂就拍一张抽样照片。这一页没有单价。','重量由地磅直接带出，少一道手抄；称重的人改不了价格。'],
 sign:['卖货人签字','卖货人离场前签一次字，只确认重量和扣杂，不含价格；货款付到哪个账户也写在单子上，请他看一眼。不会写字的，在纸质磅单上按手印再拍照。签字以前发现重量录错，点“重量录错，修改”；不卖了就作废。签完就可以走。','重量当场确认，事后不扯皮；价格等交完货再定。'],
 day:['收工检查','当天没办完的事集中在这里。没过完磅、没签字、磅单缺号，这三样要先办完；没定价、没进线、没付款、没填发票号的只提醒，不拦。','收工前一次看全，不容易漏。收工后生成当天的入账附件包。'],
 slip:['一车的单子','卖货人签了重量，是过磅确认单，单价写“待定价”；厂长定了当天的价，就变成收购结算单。看不到收购价的岗位，这里不显示价格。','实名、磅单号、重量、签字和定价人都在一张纸上。'],
 prod:['生产','过磅一提交，货就自动到这里，不用等卖货人签字。给每一车选一条线，点一下就进。一车只进一条线，不拆；重量用过磅时的结算重量。进满了点“开始生产”，大约 3 天半提醒出料。选错了，开始生产以前可以退回。','哪一车进了哪条线、每条线到什么时候出料，一页看全。'],
 many:['几车一起进','先勾车，再选线，一次进完。每一车还是整车进同一条线。','车多的时候不用一车一车点。'],
 dry:['出料称重','称出来多少填多少，系统算出干率。出干率和平常差得多，或者还没到 3 天半，要先对一遍。干果仓签收以前，重量可以更正。','哪条线出得少，当场就看得出来。'],
 drydone:['送干果仓','出料称重以后整批送干果仓，等仓管签收，签收了才算库存。','交接两头都有签名。'],
 green:['青果账','昨天剩的，加今天过磅的，减今天进线的，等于还没进线的。只按整车进出，所以每天都能对平。','青果从过磅到进线，一斤都不会对不上。'],
 runs:['各批进出料','每条线每一批的入料、出料和出干率。','哪条线、哪一批出得少，翻一下就知道。'],
 store:['干果仓','出料送来的在这里签收，统货入库，不分级。销售开了单，这里就能看到要装多少货。','每一批干果都知道是哪条线、哪天出的，用了多少青果。'],
 doc:['看单据','办过的单据随时能翻出来看，签名都在上面。看不到价格的岗位，这里也不显示价格。','不用去翻纸单。'],
 sold:['一张出库单','装了多少、客户扣了多少、按多少结算、谁拉走的、票开了没有，都在这一页。','客户来对账，点开就能答。'],
 recv:['签收入库','对一下重量，签收以后进库存，单据上带仓管的签名。重量不对就退回，由班长复磅更正。','入库单不用另外手写。'],
 drybook:['干果收发存','今天早上有多少、进了多少、出了多少、现在剩多少，和逐批库存对得上。','干果的收发存每天都能自己对平。'],
 load:['装车过磅','照销售单装车：先称空车，装好再称重车，拍磅单照片，填司机和车牌。等级和价格只由销售填，这里不能改。和销售单差了 2% 以上，要选原因；别的销售单已经订的货不能占。','库存按装车实重扣，并和销售单核对。'],
 osign:['司机签字','司机在手机上手写签收，证明货已经交给承运人。','这一步的证据在出厂时就齐了。'],
 shipped:['可以发车','单据上有重量，带销售、仓管、司机的签名，库存已经扣减。','到货以后由销售登记客户验收。'],
 sale:['销售','干果仓里是没分级的统货，卖的时候由销售填等级、重量和价格。发出去的货到了，在这里登记客户验收。','实际卖的是什么等级、什么价格，都记在单子上，不用事后再问。'],
 order:['开销售单','填客户，再一行一行加等级、重量和单价，金额自动算。总重量不能超过现在能卖的统货。','等级和价格一次填清，后面的出库单、验收、报表都用这张单。'],
 accept:['登记验收','货到了，录客户扣重、拍签收单。销售数量按验收后的算；扣重按各等级的占比分摊。填发票号以前可以更正。','出库数量用来扣库存，结算数量用来算销售，两样对得上。'],
 receipt:['补签收单','验收时没拍的签收单，在这里补。','每一单销售都有客户签收的凭据。'],
 trace:['追溯','选一张出库单，倒查到哪几批干果、哪条生产线、哪些车次和卖货人。演示里刚开的出库单也能查。','一车只进一条线，一批干果只来自一条线，所以能查到每一车。'],
 boss:['厂长总览','等您定价和签字的排在最上面，下面是今天的数、报表、抽查，还能看每个岗位的页面。能看，但不能替别人办。','不用等人汇报，打开就知道今天到哪一步了。'],
 price:['收购定价','收购价一天一个，当天收的货都按这个价，不按车定。还没定价的日子一天一格列出来，哪天知道价就填哪天的，不限时间。填了单价，那天每一车的金额一起算出来，点一车能看整张单子。定价以后才签字的车，自动按当天的价。和上一次的价差了三成以上会再问一遍。出纳截单以前可以改价，要写原因，当天的车一起改；改前的价留在单据上。','同一天同一个价，卖货人之间没有高低；只有厂长能定，称重的人改不了。'],
 fsign:['厂长签字','收工后一次核对当天的入库单和出库单，有疑问的去掉勾，其余一次签完。没签不影响收货和发货，单据上标“待厂长签字”。','不用守在现场，也不会漏签。'],
 report:['报表','日报、月报、年报，可以往前翻；年报可以按自然年，也可以按收购季。历史数据是虚构的，今天的数和演示里的操作连着。','随时看到一个月、一季的量和价；数字由每天的单据加出来，不用另外录。'],
 audit:['今日抽查','系统随机抽几张结算单，对着磅单照片和车货照片看一遍，点“对得上”或“有疑问”。抽过的不再抽；抽查以后又改价的，会重新抽。','称重的人不知道哪张会被抽到。'],
 watch:['需要关注','只列现在有的事，点一下就到那个岗位的页面。','哪里卡住了，一眼看到。'],
 yardlog:['地磅今天的车','今天收的每一车，点开看单子；还能看收工检查和作废的磅单。','不用到地磅房去翻本子。'],
 cash:['出纳付款','点“截单”，把同一个人已经定价的车合成一批：一笔转账、一张发票。付款清单可以导出给网银。付完照回单录金额，系统核对对不对得上。还没转账的，可以把某一车撤出批次，当天的车都撤出来，厂长才能改价。','收款户名不是卖货人本人，进不了批次；人、钱、票按批次对齐。'],
 pay:['登记回单','先在网银转账，附言照单子上的填，再回来录回单金额、放回单照片或 PDF。','付到本人账户的银行回单，就是对金额的确认。'],
 docs:['打印附件','会计按种类和日期找单据，勾选以后一次打印，也可以存成 PDF。每张一页，经手人的签名都在上面。','财务直接从系统打印附件，不用收纸单、等签字。'],
 preview:['打印预览','打出来就是这个样子，点一下可以放大。','打印前看一眼签字齐不齐。'],
 inv:['填发票号','付了款的收购批次、验收了的出库单，有了发票在这里填号。农户的货由厂里开收购发票，收购商的货由对方开票。填错了点“更正”。','单据、付款、发票按批次对上，不用翻本子。'],
 hub:['全部岗位','演示专用：不分岗位，一个人把流程走完。单据上签的还是各岗位的名字。','讲给客户听的时候不用来回换岗位。']};
// 每一步：谁来办、叫什么、去哪、哪些页面亮着；最后一项是刷新以后怎么回来，不写就照“去哪”再走一遍。
// 过磅和签字这两步会替人动数据，刷新以后只回到原来的地方，不动数据
// 走路线时的提醒只出一句，不弹卡片：卡片会盖住“下一步”
const tip=(h,p)=>Y.toast(`${h}，${p}`);
const yard=()=>{Y.toYard();return Y.yardHome()},signStep=async()=>{const c=Y.cars().find(c=>c.st==='unsigned');await yard();const r=Y.onsite().find(c=>c.st==='read');if(r)return tip('磅上还有车',`先把${r.s.name}这车称完，再请别人签字。`);if(!c){const u=Y.onsite().find(c=>c.st==='unload');if(u)return tip(`${u.s.name}这车还没录完`,'先录完皮重和磅单，再请卖货人签字。');const w=Y.onsite().find(c=>c.st==='wait');return w?Y.sampleSign(w):tip('现在没有等签字的车','先登记一辆到场，再来看这一步。')}if(c!==Y.car())await Y.change(c,true);return DO.sign()};
const weighStep=async()=>{await yard();const c=Y.onsite().find(c=>c.st==='read')||Y.onsite().find(c=>c.st!=='unsigned');if(!c)return tip('现在没有等过磅的车','先登记一辆到场，再来录称重。');if(c!==Y.car())await Y.swap(c)};
const loadStep=()=>{const o=F.s().orders[0];return o?ACT.load(o.id):Y.post('store')},accStep=()=>{const s=F.s().ships.find(s=>s.st==='way');return s?ACT.acc(s.id):Y.post('sale')};
const STEPS=[['先看',[['','各看<wbr>各的页面',()=>DO.switch(),['staff']],['scale','每人留<wbr>自己的签名',()=>DO.signature(),['mine']]]],
 ['地磅，卖货人在场',[['scale','到场登记',async()=>{await yard();return Y.arriveAgain()},['arrive']],['scale','录称重<wbr>和扣杂',weighStep,['home','settle'],()=>{}],['scale','卖货人<wbr>签字离场',signStep,['sign'],()=>Y.cars().some(c=>c.st==='unsigned')&&signStep()]]],
 ['厂长定价',[['boss','收购定价',()=>Y.post('price',{p:{}}),['price','slip']]]],
 ['生产',[['kiln','选线进料、出料称重',()=>Y.post('prod'),['prod','many','dry','drydone','runs']],['kiln','青果账',()=>Y.post('green'),['green']]]],
 ['干果仓和销售',[['wh','签收入库',()=>Y.post('store'),['store','recv','drybook']],['sale','开销售单',()=>ACT.newOrder(),['order','sale']],['wh','装车过磅、司机签字',loadStep,['load','osign','shipped']],['sale','客户验收',accStep,['accept','receipt']],['sale','追溯到<wbr>哪几车',()=>Y.post('trace'),['trace']]]],
 ['钱和单据',[['cash','截单、付款',()=>Y.post('cash'),['cash','pay']],['boss','厂长签字',()=>ACT.fsign(),['fsign']],['acct','打印附件',()=>Y.post('docs'),['docs','preview']],['acct','填发票号',()=>Y.post('inv'),['inv']]]],
 ['收工和看全厂',[['scale','收工检查',()=>DO.closing(),['day']],['boss','厂长总览',()=>Y.post('boss'),['boss','watch','audit','yardlog']],['boss','报表',()=>Y.post('report',{m:'month'}),['report']]]]];
const list=()=>{const w=Y.where();return STEPS.map(([h,xs],i)=>`<h3>${h}</h3><ul>${xs.map(([k,t,,lit],j)=>`<li><button type="button" data-step="${i},${j}"${lit.includes(w)?' aria-current="step"':''}>${t}<span>${k?Y.people[k].r:''}</span></button></li>`).join('')}</ul>`).join('')};
// 走到第几步：手机上顶部一条、电脑上说明下面一个按钮，点“下一步”接着走
const FLAT=STEPS.flatMap(([,xs],i)=>xs.map((x,j)=>({i,j,k:x[0],t:x[1],go:x[2],lit:x[3],back:x[4]||x[2]})));let at=-1;
// 路线条占多高记在 --tour 里，提示条和签名框照这个让开
const tall=()=>document.documentElement.style.setProperty('--tour',$('#tour').offsetHeight+'px');
const nextOf=()=>FLAT[at+1],bar=()=>{const e=$('#tour'),x=FLAT[at],n=nextOf();e.hidden=!x;document.body.classList.toggle('touring',!!x);if(x)e.innerHTML=`<div><p><b>${at+1}/${FLAT.length}</b><span>${x.t}</span></p><button type="button" class="pv" data-a="tourPrev" aria-label="上一步"${at?'':' disabled'}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.500 4 6.500 10l6 6"/></svg></button><button type="button" class="nxt" data-a="${n?'tourNext':'tourDone'}">${n?'下一步':'看完了'}</button><button type="button" class="x" data-a="tourEnd" aria-label="退出演示路线"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div><button type="button" class="why" data-a="route"><span></span></button>`;why();tall();onward()};
// 底部只剩一个“返回”时，换成“下一步：××”；返回留给左上角的箭头。点开细看的几页不换，看完要退回去
const BACK=['@up','goHome','dayHome','signHome'],PEEK=['slip','doc','sold','preview','runs','drybook','watch','audit','yardlog'];
const onward=()=>{if(at<0)return;const b=$('#dock .go');if(!b||!BACK.includes(b.dataset.a)||!FLAT[at].lit.includes(Y.where())||PEEK.includes(Y.where()))return;const n=nextOf();b.dataset.a=n?'tourNext':'tourDone';b.innerHTML=n?`<span>下一步</span>${n.t}`:'看完了';b.classList.add('onward')};
new MutationObserver(()=>onward()).observe($('#dock'),{childList:true});
const why=()=>{const s=$('#tour .why span'),n=NOTES[Y.where()];if(s&&n)s.textContent=n[2]};
// 这一步该点哪里：主按钮闪几下，点过或换了页就停
let lit=null;const unlit=()=>{lit?.classList.remove('cue');lit=null},point=()=>{unlit();const b=$('#dock .go:not([disabled])');if(at<0||!b||$('#sheet').classList.contains('on')||['@up','signHome','close'].includes(b.dataset.a))return;lit=b;b.classList.add('cue')};
document.addEventListener('click',unlit,true);
const walk=async n=>{const x=FLAT[n];if(!x)return;if($('#end').disabled)return tip('车正在上磅','等读数稳了再换。');close();$('#toast').classList.remove('on');at=n;bar();$('#guide').scrollTop=0;Y.guide();
 // 到场登记开着就点路线：先把登记收起来，换回正在办的那辆车
 if(app.dataset.view==='arrive')await Y.arriveAside();
 // 示例数据只有一厂是全的，二厂有几步是空页面
 const moved=Y.me().ent!==0;await Y.as(x.k||Y.me().k,x.go,1,0);if(at!==n)return;point();if(moved&&!$('#toast').classList.contains('on'))Y.toast('演示路线走一厂的数据，已切换。')};
// 刷新以后回到正在看的这一步。中途自己换过账号或厂的，留在他自己的首页
Y.tourBack=async()=>{const x=FLAT[at];if(!x||Y.me().ent||(x.k&&Y.me().k!==x.k))return;const n=at;await x.back();if(at===n)point()};
DO.tourNext=()=>walk(at+1);DO.tourPrev=()=>at>0&&walk(at-1);DO.tourEnd=()=>{unlit();at=-1;bar();tall();Y.guide()};
// 走完：说一句这套系统管住了什么，再给两个去处
DO.tourDone=()=>{DO.tourEnd();open('演示路线已走完','','<ul class="fin"><li><b>每一车</b>实名、重量签字、定价、付款、发票，逐项留痕。</li><li><b>每一批</b>从出库单查到生产线、车次和卖货人。</li><li><b>每一天</b>收工检查、厂长签字、日报月报自动生成。</li></ul>',[['alt','restart','从头再看'],['go','introBoss','看厂长页面']])};
// 第一次打开：说明这是演示，给三个去处。只出一次
const SEEN='yard-intro';
DO.intro=()=>open('华榔进销存演示','数据全部虚构，可以任意操作。',`<div class="opts intro"><button type="button" data-a="introBoss"><b>看厂长页面</b><span>定价、签字、全厂进度、报表</span></button><button type="button" data-a="close"><b>自行浏览</b><span>从地磅首页开始，右上角可换岗位</span></button></div>`,[['go','introTour',`按演示路线看，${FLAT.length} 步`]]);
DO.introTour=()=>{close();return walk(0)};DO.introBoss=()=>{close();return Y.as('boss',()=>Y.post('boss'),1)};
Y.firstOpen=()=>{let seen=false;try{seen=!!localStorage.getItem(SEEN);localStorage.setItem(SEEN,'1')}catch{}if(!seen&&at<0)DO.intro()};
const box=$('#guide'),PHONE='<h3>装到手机桌面</h3><p class="fine">在 iPhone 的 Safari 里点“分享”，再点“添加到主屏幕”，就能像 App 一样从桌面打开。演示进度存在这台设备上，关掉再打开会接着来；要从头开始，点“从头再看”。</p>';
Y.guide=()=>{const n=NOTES[Y.where()];if(!n)return;const h=`<h2>${n[0]}</h2><p>${n[1]}</p><p class="why2"><b>解决什么</b>${n[2]}</p>`;const go=nextOf(),h2=h+(go?`<button type="button" class="nx" data-a="tourNext">${at<0?'从第一步开始':'下一步'}<span>${go.t}</span></button>`:at>=0?'<button type="button" class="nx" data-a="tourDone">看完了<span>演示路线已走完</span></button>':'');if($('#gnote').dataset.h!==n[0]+at){$('#gnote').innerHTML=h2;$('#gnote').dataset.h=n[0]+at}$('#gway').innerHTML=list()+PHONE;why();tall()};
DO.route=()=>{const n=NOTES[Y.where()];open('演示路线','点一步，就换成那个岗位的账号，打开真的页面。',`<div class="way">${n?`<div class="now"><b>现在这页：${n[0]}</b><p>${n[1]}</p><p>解决什么：${n[2]}</p></div>`:''}${list()}${PHONE}</div>`,[['alt','close','关掉'],...(nextOf()?[['go','tourNext',at<0?'从第一步开始':'下一步']]:[])])};
document.addEventListener('click',e=>{const b=e.target.closest('button[data-step]');if(b)return walk(FLAT.findIndex(x=>`${x.i},${x.j}`===b.dataset.step))});
const fresh=Y.fresh;Y.fresh=()=>{fresh();at=-1;bar()};
new MutationObserver(()=>{Y.guide();onward()}).observe(app,{attributes:true,attributeFilter:['data-view']});
// 走到第几步也记着，刷新以后接着走
Y.part('tour',()=>at,v=>{at=FLAT[v]?v:-1;bar()});
Y.NOTES=NOTES;Y.STEPS=STEPS;
}
