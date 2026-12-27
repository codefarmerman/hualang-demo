{
// 到场登记：选卖货人、拍车货照片，两样齐了才能登记。规则照现有演示页
const Y=self.yard,{$,app,still,T,DO,show,say,set,view,buzz,open,move,mount,ready,fade,settle,ease}=Y,{SELLERS,arrive}=self.yardCars;
let who=null,pic='',c=null,turn=0,kept=null;
const tail=p=>`${p.slice(0,3)}****${p.slice(-4)}`,here=id=>Y.onsite().some(x=>x.s.id===id);
const faces=Object.fromEntries(SELLERS.map(s=>[s.id,arrive(s,0,'')]));
const list=()=>{const q=$('#q').value.normalize('NFKC').trim(),r=SELLERS.filter(s=>!q||s.name.includes(q)||s.phone.includes(q)||s.plot.includes(q)||s.tag.includes(q));
 $('#who').innerHTML=r.map(s=>`<li><button type="button" data-who="${s.id}">${Y.thumb(faces[s.id])}<div><b>${s.name}</b><span>${s.plot||`收购商，${s.tag}`}</span><p>${tail(s.phone)}，${s.veh}</p></div>${here(s.id)?'<em>已有一车在场</em>':''}</button></li>`).join('')||`<li class="none"><p>没有找到“${q.replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`)}”。</p><p>换姓名、手机号后四位或地块再找；新卖货人须先建档，再登记到场。</p><div class="duo"><button type="button" class="lnk" data-a="clearQ">清空重找</button><button type="button" class="lnk" data-a="newSeller">新卖货人建档</button></div></li>`};
DO.clearQ=()=>{$('#q').value='';list();$('#q').focus()};
// 建档演示里没有做；由谁建档待厂里定
DO.newSeller=()=>Y.later('新卖货人建档','登记姓名、身份证、手机号和本人收款账户后，才能登记到场。演示里没有做这一步；由哪个岗位建档，待厂里确定。');
const CAM='<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9.500h5l2-3.500h8l2 3.500h5v14H4z"/><circle cx="15" cy="16" r="4.600"/></svg>';
const file='<input type="file" accept="image/*" capture="environment" id="f-car">';
const shot=()=>{$('#shot').innerHTML=pic?`<img src="${pic}" alt="${who.name}的车货照片"><div class="hd"><p>车货照片已拍</p>${file}<label class="lnk" for="f-car">重拍</label></div>`
 :`${file}<label class="take" for="f-car">${CAM}<b>拍车和货</b><span>要看得到整车和货</span></label><button type="button" class="lnk" data-a="carSample">用示例照片</button>`};
const dock=()=>{app.dataset.dock='arrive';$('#dock').innerHTML=who?`<button class="btn go${pic?'':' todo'}" data-a="${pic?'register':'shotGoto'}">${pic?'登记到场':'还差车货照片'}</button>`:''};
const title=()=>who?pic?say('可以登记了','<span>登记后排队过磅</span>'):say(`${who.name}到了`,`<span>${who.veh}，卸货前先拍照</span>`):say('到场登记','<span>选人，再拍车和货</span>');
const drop=()=>{pic=''};
const step=()=>{app.dataset.step=who?'shot':'who';$('#pick').hidden=!!who;$('#got').hidden=!who;list();dock();title();if(!who)return;
 $('#gn').textContent=who.name;$('#gp').textContent=tail(who.phone);$('#gl').textContent=who.plot?'种植地块':'发票';$('#gv').textContent=who.plot||'由对方提供';$('#gh').hidden=!!who.plot;shot()};
DO.new=Y.hold(async()=>{const me=++turn;kept=null;drop();who=null;$('#q').value='';step();fade(true);show(0);await Promise.all([view('arrive'),move({z:1,c:1,dip:0},480)]);if(me!==turn)return;T.s=-9;Y.paint()});
const pickOne=async(id,p='')=>{const me=++turn;pic=p;who=SELLERS.find(s=>s.id===id);c=arrive(who,Date.now(),'');step();scrollTo(0,0);$('#got button').focus({preventScroll:true});
 await fade(true);if(me!==turn)return;mount(c);T.s=-9;Y.paint();await ready();if(me!==turn)return;fade(false);if(await move({...Y.spot(c),z:1},1500,ease))settle()};
DO.repick=async()=>{const me=++turn;drop();who=null;step();scrollTo(0,0);$('#q').focus({preventScroll:true});await fade(true);if(me===turn){T.s=-9;move({c:1},480)}};
DO.carSample=()=>{pic=`${Y.IMG}${who.kind}-photo-${app.classList.contains('night')?'night':'day'}.webp`;shot();dock();title();$('#shot img').scrollIntoView({block:'nearest',behavior:still?'auto':'smooth'})};
DO.shotGoto=()=>{const e=$('#shot');e.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});e.classList.remove('need');void e.offsetWidth;e.classList.add('need');$('#f-car').focus({preventScroll:true})};
DO.register=Y.hold(async()=>{if(!who||!pic)return;++turn;c.pic=pic;c.at=Date.now();pic='';who=null;Y.add(c);buzz();app.dataset.dock='';mount(c);fade(false);set('wait');await Promise.all([view('home'),move({...Y.spot(c),z:0},480)])});
// 没登记就回首页：选的人和照片都不留
const quit=Y.hold(async()=>{++turn;drop();who=null;app.dataset.dock='';const p=Y.car(),at=Y.spot(p),w=p.st==='wait';await fade(true);mount(p,w);T.s=at.s;Y.paint();show(0);set(p.st);fade(false);await Promise.all([view('home'),move({...at,z:0},480)])});
DO.quit=()=>{Y.close();return quit()};
// 演示路线换步：选好的人和照片先放着，再走到这一步接着登记；从首页点“新来一车”是新的一辆，不带
Y.arriveAside=async()=>{const k=who&&{id:who.id,pic};await quit();kept=k};
Y.arriveAgain=async()=>{const k=kept;await DO.new();if(k&&!who&&app.dataset.view==='arrive')await pickOne(k.id,k.pic)};
Y.onBack('arrive',()=>{pic?open('这车还没登记',`现在回首页，选的人和照片都不会留下。`,'',[['alt','close','接着登记'],['go','quit','回首页']]):quit()});
$('#q').addEventListener('input',list);$('#q').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
$('#who').addEventListener('click',e=>{const b=e.target.closest('[data-who]');b&&pickOne(+b.dataset.who)});
$('#shot').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';if(!f||!who)return;const me=turn;Y.photo(f,`${who.name} 车货`).then(u=>{if(me!==turn)return;pic=u;shot();dock();title()}).catch(Y.badPhoto)});
new MutationObserver(()=>{if(app.dataset.view==='arrive')list()}).observe(app,{attributes:true,attributeFilter:['class']});
const fresh=Y.fresh;Y.fresh=()=>{fresh();++turn;drop();who=kept=null};
}
