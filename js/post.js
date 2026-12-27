{
// 地磅以外各岗位共用的架子：上面是实景，下面是清单，底下是按钮。各页写在 post-*.js
const Y=self.yard,{$,app,still,T,DO,say,open,close,later,hold,buzz,show,f1}=Y,F=Y.flow;
const HOME=Object.fromEntries(Object.entries(Y.people).filter(([,p])=>p.home).map(([k,p])=>[k,p.home])),PAGE={},ACT={},LOOK_OK=['up','kind','tab','see','look','open','ent','date','line','order','pay','sold','doc'];
let cur='',D={},quiet=0,acts='',armed=0;
// 弹出来的确认，手一抖连点两下不算：半秒以后才接受
const ask=(...a)=>{armed=performance.now()+500;open(...a)};
const box=$('#post'),scene=$('#scene'),night=()=>app.classList.contains('night')?'night':'day';
// 每页写明归谁办（role）、还有谁也能办（also）；see 是只能看的岗位，厂长都能看。free 的页本来就只是看，不分谁办
const mayDo=p=>Y.is(p.role,...(p.also||[])),maySee=p=>mayDo(p)||Y.me().k==='boss'||!!p.see?.includes(Y.me().k);
const viewer=()=>!!PAGE[cur]&&!PAGE[cur].free&&!mayDo(PAGE[cur]),isHome=()=>cur===Y.me().home;
// ---- 小件 ----
const {num}=Y;
// 手打的字要拼进页面：尖括号、引号这些换成全角，在入口处一次换掉
const clean=s=>s.replace(/[<>&"'`]/g,c=>({'<':'＜','>':'＞','&':'＆','"':'＂',"'":'＇','`':'｀'})[c]);
const safe=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const grp=(h,li,cls='')=>li?`<div class="grp ${cls}"><h3 aria-level="2">${h}</h3><ul>${li}</ul></div>`:'';
const job=(cmd,b,p,em,face='')=>`<li><button type="button" class="job" data-do="${cmd}">${face}<div><b>${b}</b><p>${p}</p></div><em>${em}</em></button></li>`;
// 留痕：最近十条
const logs=(h,ks)=>grp(h,F.s().log.filter(x=>ks.includes(x.k)).slice(0,10).map(x=>line(x.k,x.id?`${x.x}，单号 ${F.sn(x.id)}`:x.x,Y.ago(x.at))).join(''),'flowlog');
const line=(b,p,r,u='',hot)=>`<li><div>${b}<p>${p}</p></div><div class="r">${r}${u?`<small>${u}</small>`:''}${hot?`<p class="hot">${hot}</p>`:''}</div></li>`;
const field=(k,label,small,unit,ph='',max=9)=>`<div class="ln" data-w="${k}"><label for="f-${k}">${label}${small?`<small>${small}</small>`:''}</label><div class="num${max>9?' lng':''}${ph.startsWith('填')||ph==='0'?' box':''}"><input id="f-${k}" data-f="${k}" inputmode="decimal" autocomplete="off" maxlength="${max}" value="${safe(D[k]??'')}" placeholder="${ph}"><small>${unit}</small></div></div>`;
const word=(k,label,max=20,mode='')=>`<div class="fld" data-w="${k}"><label for="f-${k}">${label}</label><input id="f-${k}" data-f="${k}" maxlength="${max}"${mode?` inputmode="${mode}"`:''} autocomplete="off" value="${safe(D[k]??'')}"></div>`;
const CAM='<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9.500h5l2-3.500h8l2 3.500h5v14H4z"/><circle cx="15" cy="16" r="4.600"/></svg>';
const face=p=>p==='pdf'?'<b class="pdf">PDF</b>':p?`<img src="${p}" alt="">`:CAM;
const pic=(name,pdf)=>`<div class="pic" data-w="photo"><label class="fr" for="f-photo">${face(D.photo==='sample'?PAGE[cur].photo(D):D.photo)}</label><div><p>${D.photo?`${name}${D.photo==='pdf'?'已选':'已拍'}`:`拍${name}`}</p><div class="do"><input type="file" accept="image/*${pdf?',application/pdf':''}" id="f-photo" data-what="${name}"><label class="lnk" for="f-photo">${D.photo?'重拍':'拍照'}</label>${D.photo?'':'<button type="button" class="lnk" data-do="sample">用示例照片</button>'}</div></div></div>`;
// 示例照片：一张画出来的单子，写明“示例”
const shot=(h,rows)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 416 304"><rect width="416" height="304" fill="#8b867b"/><g transform="rotate(-3 208 152)" font-family="sans-serif"><rect x="58" y="16" width="300" height="272" fill="#fbfaf5"/><text x="208" y="54" font-size="23" font-weight="700" text-anchor="middle" fill="#a33b2f">${h}（示例）</text>${rows.map(([a,b],i)=>`<path d="M78 ${76+i*44}h260" stroke="#d9a79f"/><text x="80" y="${106+i*44}" font-size="20" fill="#50544f">${a}</text><text x="336" y="${106+i*44}" font-size="22" font-weight="700" text-anchor="end" fill="#171a19">${b}</text>`).join('')}</g></svg>`);
const paper=(h,no,big,unit,rows,signs,extra='')=>`<div class="paper"><div class="pt"><h2>${h}</h2><span>${no}</span></div>${big?`<p class="big${String(big).length>10?' xlong':String(big).length>7?' long':''}"><b>${big}</b><span>${unit}</span></p>`:''}<dl class="calc">${rows.map(([a,b,v,u,f])=>`<div><dt>${a}</dt><dd class="why${f?' flag':''}">${b}</dd><dd class="v">${v}${u?`<small>${u}</small>`:''}</dd></div>`).join('')}</dl>${extra}${signs.map(([l,g])=>`<div class="ws">${g?Y.sigRow(g,l):`<span>${l}</span><b></b><i class="none">还没签</i>`}</div>`).join('')}</div>`;
const need=k=>{const e=box.querySelector(`[data-w="${k}"]`);if(!e)return;e.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});e.classList.remove('need');void e.offsetWidth;e.classList.add('need');e.querySelector('input:not([type=file])')?.focus({preventScroll:true})};
// ---- 实景 ----
const FR={hall:[[.45,.75],[8.4,7.4]],store:[[.45,.75],[8.4,7.4]],bay:[[.3,.6],[3.5,3.2]],pallet:[[.25,.6],[2.9,2.5]]},pj=(x,y,z)=>[.8279*x-.5609*y,.2341*x+.3457*y+.9087*z],u=n=>`calc(var(--u)*${n.toFixed(4)})`;
const put=([x,y,z],[[cx,cy],[w,h]],s)=>{const [px,py]=pj(x,y,z),[[sx,sy],[W,H]]=FR[s];return `left:${u(px+cx-w/2-sx+W/2)};top:${u(H/2-(py+cy+h/2-sy))};width:${u(w)};height:${u(h)}`};
let was=[];const clears=[];
const stage=()=>{const s=PAGE[cur]?.scene,m=night();app.dataset.scene=s||'';if(!s||s==='yard')return;
 let h=`<img id="sbg" alt="" src="${Y.IMG}${s}-${m}.webp">`;
 if(s==='hall'){const now=F.s().lines.map(F.stat);const at=i=>[-2.95+i*.95,-.3,0];
  // 影子先铺一层，再摆烤房，免得前一间的影子盖到后一间门上
  h+=now.map((st,i)=>`<img alt="" src="${Y.IMG}bay-${st}-${m}.webp" style="${put(at(i),FR.bay,'hall')}">`).join('')+now.map((st,i)=>{const p=at(i),[nx,ny]=pj(p[0],p[1]-.86,1.22),[[sx,sy],[W,H]]=FR.hall;return `<div class="bay ${st}${was.length&&was[i]!==st?' pop':''}" data-do="line:${i+1}" style="z-index:${9-i}"><img alt="" src="${Y.IMG}bay-${st}-s-${m}.webp" style="${put(p,FR.bay,'hall')}"><i style="left:${u(nx-sx+W/2)};top:${u(H/2-(ny-sy))}">${i+1}</i></div>`}).join('');was=now}
 if(s==='store'){const n=Math.min(6,Math.ceil(F.stock()/800)),P=[[-.9,.05],[.75,.05],[2.4,.05],[-.9,1.85],[.75,1.85],[2.4,1.85]];h+=P.slice(0,n).map(([x,y])=>`<img alt="" src="${Y.IMG}pallet-${m}.webp" style="${put([x,y,0],FR.pallet,'store')}">`).join('')+P.slice(0,n).map(([x,y],i)=>`<img class="pal${was.n!=null&&i>=was.n?' pop':''}" alt="" src="${Y.IMG}pallet-s-${m}.webp" style="z-index:${9-i};${put([x,y,0],FR.pallet,'store')}">`).join('');was=Object.assign([],{n})}
 if(scene.dataset.h!==h){scene.innerHTML=h;scene.dataset.h=h}};
// ---- 画页面 ----
const btn=([k,a,t])=>`<button class="btn ${k}" data-a="${a}">${t}</button>`;
// 过了零点、前面还没收工：能收工的给入口，别人看得到这件事
const lateBar=()=>{const d=Y.closing.lateDays()[0];return!d?'':Y.is('scale','cash')?`<button type="button" class="late" data-a="closingLate">${Y.dayName(d)}还没收工<span>去收工</span></button>`:`<p class="note">${Y.dayName(d)}还没收工，等地磅员或出纳去收。新来的车算今天。</p>`};
// 重画以后，焦点还回到原来那个按钮或者格子；它没了就落到标题
const KEYS=['do','f','i','p','a','tick','off','many','rep'],keyOf=e=>{for(const k of KEYS)if(e?.dataset?.[k]!=null)return `[data-${k}="${CSS.escape(e.dataset[k])}"]`};
const draw=(now,auto)=>{const had=document.activeElement,mine=box.contains(had)||$('#dock').contains(had)?keyOf(had):null;const v=PAGE[cur].view(D),look=viewer();app.dataset.dock=cur;app.dataset.look=look?'1':'';
 say(v.h,look?`<span>${Y.entName()}，只看，不替别人办</span>`:`<span>${v.sub}</span>`,now);
 box.innerHTML=(isHome()?lateBar():'')+(isHome()&&Y.bothEnts()?`<div class="seg tabs two2" role="group" aria-label="看哪个厂">${Y.ENT.map((e,i)=>`<button type="button" data-do="ent:${i}" aria-pressed="${i===Y.me().ent}">${e}</button>`).join('')}</div>`:'')+v.html+(isHome()?'<p class="fine foot"><span>演示数据，全部虚构。正式系统的功能与规则以《华榔实施方案》为准。</span><button type="button" class="lnk" data-a="restart">从头再看</button></p>':'');
 const d=look?[['go','@up',D.back?'返回':'回首页']]:v.dock||[];$('#dock').innerHTML=(v.sum&&!look?`<div class="sumup">${v.sum}</div>`:'')+d.map(btn).join('');
 // 底下的按钮换了用处，先停一下再接受点按，免得连点落到新按钮上
 const k=d.map(x=>x[1]).join();if(k!==acts)quiet=performance.now()+380;acts=k;
 $('#back').hidden=isHome();Y.meOn(isHome());stage();PAGE[cur].after?.(D);Y.guide?.();if(mine&&!had.isConnected){(box.querySelector(mine)||$('#dock').querySelector(mine))?.focus({preventScroll:true});Y.refocus()}if(!auto)Y.save()};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const go=hold(async(name,data={},back)=>{close();if(!maySee(PAGE[name])){name=Y.me().home;data={};if(!name){Y.toYard();return Y.yardHome()}}
 const old=PAGE[cur]?.scene,from=app.dataset.view;
 // 从哪一页点进来的，返回时就回哪一页；退回来的不记，免得两页之间来回跳
 if(PAGE[name].sub&&!data.back&&!back)data.back=from==='post'&&cur&&cur!==name?[cur,D]:from==='home'?['home']:null;
 cur=name;D=data;$('#dock').innerHTML='';const ns=PAGE[name].scene;if(from!=='post'){stage();draw();await PAGE[name].before?.(D);await Y.visit('post',{z:1,...(ns==='yard'?{s:T.s,c:1}:{})})}
 else{app.classList.add('swapping');if(old!==ns)scene.classList.add('dim');if(!still)await wait(170);await PAGE[name].before?.(D);draw();scrollTo(0,0);if(ns!=='yard')await Promise.race([Promise.all([...scene.querySelectorAll('img')].map(i=>i.decode().catch(()=>{}))),wait(1200)]);scene.classList.remove('dim');app.classList.remove('swapping');Y.refocus()}
 $('#back').hidden=isHome();Y.meOn(isHome());PAGE[name].enter?.(D);});
const refresh=auto=>{const y=scrollY;draw(false,auto===true);scrollTo(0,y)};
const toHome=()=>Y.me().home?go(Y.me().home):(Y.toYard(),Y.yardHome());
// 去处是打开时记的，路线会中途换账号：地磅首页只有能办地磅的人才退得回去
ACT.up=()=>{const p=PAGE[cur],r=p.up?.(D);if(D.back&&(D.back[0]!=='home'||Y.is('scale')))return D.back[0]==='home'?(Y.toYard(),Y.yardHome()):go(D.back[0],D.back[1],true);if(r&&!viewer())return go(r[0],r[1],true);
 const h=HOME[p.role];return h&&h!==cur&&mayDo(p)?go(h):toHome()};
ACT.ent=i=>Y.toEnt(+i);ACT.open=n=>go(n);
ACT.sample=()=>{D.photo=PAGE[cur].photo(D);refresh()};
ACT.look=n=>go(n,{back:[cur,D]});
document.addEventListener('click',e=>{const b=e.target.closest('[data-do],[data-a^="@"]');if(!b||b.disabled||app.dataset.view!=='post'||(b.closest('#dock')&&performance.now()<quiet)||(b.matches('#sheet .btn')&&performance.now()<armed))return;
 const [name,...rest]=(b.dataset.do||b.dataset.a.slice(1)).split(':'),a=rest.join(':');
 if(viewer()&&!LOOK_OK.includes(name)){const p=Y.people[PAGE[cur].role];return later(`这一步由${p.n}来办`,`${p.r}的事，您能看，不能替办。`)}
 ACT[name]?.(a,b)});
box.addEventListener('input',e=>{const k=e.target.dataset.f;if(!k)return;D[k]=e.target.type==='checkbox'?e.target.checked:clean(e.target.value);PAGE[cur].live?.(D,k)});
box.addEventListener('change',e=>{if(e.target.type!=='file')return;const f=e.target.files?.[0],mine=D,at=cur;e.target.value='';if(!f)return;const put=p=>{mine.photo=p;Y.save();if(D===mine&&cur===at&&app.dataset.view==='post')refresh()};
 if(Y.isPdf(f)&&e.target.accept.includes('pdf'))return put('pdf');Y.photo(f,e.target.dataset.what).then(put).catch(Y.badPhoto)});
Y.onBack('post',()=>ACT.up());
let dark=night();new MutationObserver(()=>{if(dark===night())return;dark=night();if(app.dataset.view==='post')stage()}).observe(app,{attributes:true,attributeFilter:['class']});
// 换回地磅员：把他正在办的车放回原处
Y.toYard=()=>{if(app.dataset.scene==null)return;delete app.dataset.scene;delete app.dataset.look;cur='';D={};const c=Y.car();Y.mount(c,c.st==='wait'||c.st==='read');Object.assign(T,Y.spot(c),{dip:0});Y.paint();show(c.st==='read'?c.gross:0)};
Object.assign(Y,{HOME,PAGE,ACT,post:go,where:()=>app.dataset.view==='post'?cur:app.dataset.view,clearPages:()=>{cur='';D={};was=[];scene.dataset.h='';for(const f of clears)f()},onClear:f=>clears.push(f),ui:{ask,clean,viewer,here:()=>[cur,D],num,safe,face,maySee:n=>maySee(PAGE[n]),logs,grp,job,line,field,word,pic,shot,paper,need,refresh,go,D:()=>D,dock:a=>{$('#dock').innerHTML=a},btn,box,row:(b,r,u)=>`<li><div>${b}</div><div class="r">${r}<small>${u}</small></div></li>`}});
const fresh=Y.fresh;Y.fresh=()=>{fresh();delete app.dataset.scene;delete app.dataset.look;cur='';was=[]};
setInterval(()=>{if(cur==='prod'&&app.dataset.view==='post'&&!document.hidden&&!$('#sheet').classList.contains('on'))refresh(true)},6e4);
}
