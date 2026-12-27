{
const Y=self.yard,{$,app,still,DO,say,view,zoom,buzz,open,f1}=Y,name=()=>Y.car().s.name;
let t=null,mode='hand',thumb='',signed=false;
const pad=$('#pad'),cv=$('#ink'),kg=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});

const ink=Y.inkPad(pad,{locked:()=>signed,lift:()=>dock()});

const CAM='<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9.500h5l2-3.500h8l2 3.500h5v14H4z"/><circle cx="15" cy="16" r="4.600"/></svg>';
// 示例手印：一圈圈断开的红印泥纹路
const print=()=>{let p='';for(let i=0;i<9;i++){const a=8+i*8.5,b=10+i*11.5,g=(i*37)%60+18;p+=`<ellipse cx="208" cy="${158-i}" rx="${a}" ry="${b}" stroke-dasharray="${70+g} ${5+i%3*2} ${40+g*1.4} 6" stroke-dashoffset="${i*31}"/>`}return'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 416 304"><rect width="416" height="304" fill="#f3efe6"/><path d="M0 250h416M0 60h416" stroke="#d9a79f" stroke-width="2"/><g fill="none" stroke="#c0281d" stroke-width="5.2" stroke-linecap="round" transform="rotate(11 208 152)">${p}</g><text x="24" y="42" font-family="sans-serif" font-size="22" fill="#a8483c">手印（示例）</text></svg>`)};
const pic=()=>{$('#thumb').innerHTML=`<${signed?'div':'label for="f-thumb"'} class="fr">${thumb?`<img src="${thumb}" alt="手印照片">`:CAM}</${signed?'div':'label'}><div><p>${thumb?'手印照片已拍':'按在纸质磅单上，再拍照'}</p>${signed?'':`<div class="do"><input type="file" accept="image/*" capture="environment" id="f-thumb"><label class="lnk" for="f-thumb">${thumb?'重拍':'拍照'}</label>${thumb?'':'<button type="button" class="lnk" data-a="thumbSample">用示例照片</button>'}</div>`}</div>`};

const paper=()=>{$('#sno').textContent=`磅单 ${t.no}`;$('#sj').textContent=f1(t.jin);$('#scut').textContent=t.pct?`净重 ${f1(t.net*2)} 斤，扣杂 ${f1(t.cut)} 斤${t.byJin?'':`（${f1(t.pct)}%）`}`:`净重 ${f1(t.net*2)} 斤，没有扣杂`;if(t.preset)$('#scut').innerHTML+='<b>皮重用预置，没有实称</b>';$('#sign').classList.remove('full');$('#sign').classList.toggle('ded',!!t.pct);$('#smore').textContent='看明细';$('#smore').setAttribute('aria-expanded','false');
 const row=(k,why,v,u,f)=>`<div><dt>${k}</dt><dd class="why${f?' flag':''}" style="margin:0">${why}</dd><dd class="v">${v}<small>${u}</small></dd></div>`;
 $('#calc').innerHTML=row('毛重',t.handG?'满车，手工录入':'满车，地磅读取',f1(t.gross),'公斤')+row('皮重',t.preset?'预置，没有实称':t.handT?'空车，手工录入':'空车，地磅读取',`− ${f1(t.tare)}`,'公斤',t.preset)+row('净重',`${kg(t.net)} 公斤，1 公斤算 2 斤`,f1(t.net*2),'斤')+(t.pct?row('扣杂',`${Y.dedHow(t)}，抽检 <span id="qby"></span>`,`− ${f1(t.cut)}`,'斤'):row('扣杂','没有扣','0','斤'))+(t.pct?row('扣后','乘 2 为结算斤数',kg(t.jin/2),'公斤'):'');
 const s=Y.car().s;$('#sign .only').textContent=`只确认重量和扣杂，价格由厂长另外定。货款付到${s.bank}，户名${s.card}。`;
 if(t.pct)$('#qby').textContent=t.by;$('#ws').innerHTML=Y.sigRow(t.ws)};
const lay=()=>{const h=mode==='hand';pad.hidden=!h;$('#thumb').hidden=h;$('#alt').hidden=$('#fix').hidden=signed;$('#alt').textContent=h?'不会写字，按手印拍照':'改回手写签名';pad.classList.toggle('inked',ink.has());pad.classList.toggle('locked',signed);$('#stamp').hidden=!signed;$('#stamp').textContent=name()+(h?'，刚刚手写签名':'，刚刚按的手印。单据标“未手写签名”');pic();if(h)ink.size()};
// 提示写在签名框里，不占行：落笔时版面不能动，否则笔画会偏
const hint=no=>{$('#here').textContent=no?'还没有签名。请手写，点一下不算':`请${name()}在这里签名`;$('#here').classList.toggle('no',!!no)};
const dock=()=>{app.dataset.dock='sign';const nx=signed&&Y.onsite().find(c=>c!==Y.car());$('#dock').innerHTML=signed?nx?`<button class="btn alt" data-a="signHome">回首页</button><button class="btn go" data-a="signNext">下一辆：${nx.s.name}</button>`:'<button class="btn go" data-a="signHome">回首页</button>'
 :mode==='thumb'?`<button class="btn go${thumb?'':' todo'}" data-a="signOk">${thumb?'确认手印':'还差手印照片'}</button>`
 :ink.has()?'<button class="btn alt" data-a="signClear">重签</button><button class="btn go" data-a="signOk">确认签字</button>':'<button class="btn go todo" data-a="signOk">还差签名</button>';Y.refocus()};

const enter=Y.hold(async()=>{if(t!==Y.car().t){wipe();t=Y.car().t}if(!t)return;cv.setAttribute('aria-label',`${name()}的签名区`);$('#serr').textContent='';app.dataset.dock='sign';$('#dock').innerHTML='';paper();lay();hint();say(`请${name()}签字`,'<span>重量对了再签</span>');$('#sign').classList.add('rise');await Promise.all([view('sign'),zoom(1.8)]);ink.size();dock();setTimeout(()=>$('#sign').classList.remove('rise'),600)});
const wipe=()=>{mode='hand';thumb='';signed=false;ink.clear()};
// 经手人的签名在提交这一刻带上，以后换签名，这张单不变
// 改过重量再提交的，单号和日子不变，磅单换成新的数，重新签
Y.startSign=x=>{const c=Y.car(),old=c.st==='unsigned'?c.t:null;c.t={...x,...(old?{at:old.at,d:old.d}:{}),id:old?.id||Y.flow.nid('QG',x.d),ws:Y.flow.sign('scale')};Y.book(old);return enter()};
// 作废：选了原因才算。重新过磅的车回到等过磅，其余的离场
const WHY=['重量录错，重新过磅','卖货人不卖了'];let why='',ready=0;
Y.locked='进的那条线已经出料，这张磅单不能再改，也不能作废。重量有出入的，先请厂长处理，再请卖货人签字。';
DO.scrap=()=>{const k=Y.flow.s().tickets.find(x=>x.no===t?.no);if(!k||signed)return;if(!Y.flow.voidable(k))return Y.later('这张磅单不能作废',!Y.flow.amendable(k)?Y.locked:`这车已经在 ${k.line}号线生产。重量录错了，点“重量录错，修改”。`);
 why='';ready=performance.now()+500;open(`作废磅单 ${t.no}？`,`${name()} ${f1(t.jin)} 斤不再算数，磅单号不再使用。${k.line?`已经进了 ${k.line}号线，同时退回。`:''}`,`<div class="opts" role="group" aria-label="作废原因">${WHY.map(w=>`<button type="button" data-scrap="${w}" aria-pressed="false">${w}</button>`).join('')}</div>`,[['alt','close','不作废'],['go','scrapOk','确认作废']])};
$('#sheet').addEventListener('click',e=>{const b=e.target.closest('[data-scrap]');if(!b)return;why=b.dataset.scrap;$('#sheet').querySelectorAll('[data-scrap]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
DO.scrapOk=()=>{if(performance.now()<ready)return;if(!why){const o=$('#sheet .opts');o.classList.remove('need');void o.offsetWidth;o.classList.add('need');return o.firstChild.focus()}
 const c=Y.car(),again=why===WHY[0];if(!Y.flow.scrap(t.no,why))return;Y.close();buzz();wipe();t=null;Object.assign(c,{t:null,d:null,st:again?'wait':'gone',void:!again});delete c.d0;return again?Y.yardHome().then(()=>Y.swap(c)):Y.leave('gone')};
DO.sign=enter;
// 演示路线直接跳到签字这一步、又没有车在等签字时，先照示例磅单替在场的一辆录好重量
Y.sampleSign=async c=>{if(c!==Y.car())await Y.change(c,true);Y.sampleTicket();Y.toast('已照示例磅单录好重量，请卖货人签字。')};
DO.signClear=()=>{ink.clear();lay();dock()};
DO.thumbSample=()=>{thumb=print();pic();dock()};
DO.signOk=async()=>{if(signed||!t)return;const ok=mode==='thumb'?!!thumb:ink.ok();
 if(!ok){const box=mode==='thumb'?$('#thumb'):pad;if(mode==='thumb')$('#serr').textContent='还没有手印照片，拍好才能确认。';else{DO.signClear();hint(1)}box.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});box.classList.remove('need');void box.offsetWidth;box.classList.add('need');return}
 signed=true;$('#serr').textContent='';Y.signed({n:name(),at:1,t:Date.now(),img:mode==='hand'?ink.pic().img:'',print:mode==='thumb',pic:mode==='thumb'?thumb:''});buzz();lay();dock();say(`${name()}已签字`,'<span>过磅确认单已生成</span>');scrollTo({top:0,behavior:still?'auto':'smooth'});await Y.driveOff()};
const home=()=>t&&Y.leave(signed?'done':'unsigned');
DO.signHome=home;DO.signNext=async()=>{const c=Y.onsite().find(c=>c!==Y.car());await home();if(c)return Y.swap(c)};
Y.onBack('sign',()=>home());
$('#smore').addEventListener('click',()=>{const on=$('#sign').classList.toggle('full');$('#smore').textContent=on?'收起明细':'看明细';$('#smore').setAttribute('aria-expanded',on)});
$('#alt').addEventListener('click',()=>{mode=mode==='hand'?'thumb':'hand';$('#serr').textContent='';lay();dock()});
$('#sign').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';if(!f||signed)return;const who=t;Y.photo(f,`${name()} 手印`).then(u=>{if(who!==t||signed)return;thumb=u;pic();dock()}).catch(Y.badPhoto)});
const fresh=Y.fresh;Y.fresh=()=>{fresh();wipe();t=null};
}
