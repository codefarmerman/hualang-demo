{
const Y=self.yard,{$,app,still,DO,say,view,zoom,buzz,f1}=Y,name=()=>Y.car().s.name;
let t=null,mode='hand',thumb='',signed=false;
const pad=$('#pad'),cv=$('#ink'),kg=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});

const ink=Y.inkPad(pad,{locked:()=>signed,lift:()=>dock()});

const CAM='<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9.500h5l2-3.500h8l2 3.500h5v14H4z"/><circle cx="15" cy="16" r="4.600"/></svg>';
// 示例手印：一圈圈断开的红印泥纹路
const print=()=>{let p='';for(let i=0;i<9;i++){const a=8+i*8.5,b=10+i*11.5,g=(i*37)%60+18;p+=`<ellipse cx="208" cy="${158-i}" rx="${a}" ry="${b}" stroke-dasharray="${70+g} ${5+i%3*2} ${40+g*1.4} 6" stroke-dashoffset="${i*31}"/>`}return'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 416 304"><rect width="416" height="304" fill="#f3efe6"/><path d="M0 250h416M0 60h416" stroke="#d9a79f" stroke-width="2"/><g fill="none" stroke="#c0281d" stroke-width="5.2" stroke-linecap="round" transform="rotate(11 208 152)">${p}</g><text x="24" y="42" font-family="sans-serif" font-size="22" fill="#a8483c">手印（示例）</text></svg>`)};
const pic=()=>{$('#thumb').innerHTML=`<div class="fr">${thumb?`<img src="${thumb}" alt="手印照片">`:CAM}</div><div><p>${thumb?'手印照片已拍':'按在纸质磅单上，再拍照'}</p>${signed?'':`<div class="do"><input type="file" accept="image/*" capture="environment" id="f-thumb"><label class="lnk" for="f-thumb">${thumb?'重拍':'拍照'}</label>${thumb?'':'<button type="button" class="lnk" data-a="thumbSample">用示例照片</button>'}</div>`}</div>`};

const paper=()=>{$('#sno').textContent=`磅单 ${t.no}`;$('#sj').textContent=f1(t.jin);
 const row=(k,why,v,u,f)=>`<div><dt>${k}</dt><dd class="why${f?' flag':''}" style="margin:0">${why}</dd><dd class="v">${v}<small>${u}</small></dd></div>`;
 $('#calc').innerHTML=row('毛重',t.hand?'满车，手工录入':'满车，地磅读取',f1(t.gross),'公斤')+row('皮重',t.preset?'预置，没有实称':'空车',`− ${f1(t.tare)}`,'公斤',t.preset)+row('净重',`${kg(t.net)} 公斤，1 公斤算 2 斤`,f1(t.net*2),'斤')+(t.pct?row('扣杂',`${f1(t.pct)}%，抽检 <span id="qby"></span>`,`− ${f1(t.cut)}`,'斤'):row('扣杂','没有扣','0','斤'))+(t.pct?row('扣后','净重乘 2 就是上面的斤数',kg(t.jin/2),'公斤'):'');
 const s=Y.car().s;$('#sign .only').textContent=`只确认重量和扣杂，价格由厂长另外定。货款付到${s.bank}，户名${s.card}。`;
 if(t.pct)$('#qby').textContent=t.by;$('#ws').innerHTML=Y.sigRow(t.ws)};
const lay=()=>{const h=mode==='hand';pad.hidden=!h;$('#thumb').hidden=h;$('#alt').hidden=signed;$('#alt').textContent=h?'不会写字，按手印拍照':'改回手写签名';pad.classList.toggle('inked',ink.has());pad.classList.toggle('locked',signed);$('#stamp').hidden=!signed;$('#stamp').textContent=name()+(h?'，刚刚手写签名':'，刚刚按的手印。单据标“未手写签名”');pic();if(h)ink.size()};
// 提示写在签名框里，不占行：落笔时版面不能动，否则笔画会偏
const hint=no=>{$('#here').textContent=no?'还没有签名。请手写，点一下不算':`请${name()}在这里签名`;$('#here').classList.toggle('no',!!no)};
const dock=()=>{app.dataset.dock='sign';$('#dock').innerHTML=signed?'<button class="btn go" data-a="signHome">回首页</button>'
 :mode==='thumb'?`<button class="btn go${thumb?'':' todo'}" data-a="signOk">${thumb?'确认手印':'还差手印照片'}</button>`
 :ink.has()?'<button class="btn alt" data-a="signClear">重签</button><button class="btn go" data-a="signOk">确认签字</button>':'<button class="btn go todo" data-a="signOk">还差签名</button>'};

const enter=Y.hold(async()=>{if(t!==Y.car().t){wipe();t=Y.car().t}if(!t)return;cv.setAttribute('aria-label',`${name()}的签名区`);$('#serr').textContent='';app.dataset.dock='sign';$('#dock').innerHTML='';paper();lay();hint();say(`请${name()}签字`,'<span>重量对了再签</span>');$('#sign').classList.add('rise');await Promise.all([view('sign'),zoom(1.8)]);ink.size();dock();setTimeout(()=>$('#sign').classList.remove('rise'),600)});
const wipe=()=>{mode='hand';thumb='';signed=false;ink.clear()};
// 经手人的签名在提交这一刻带上，以后换签名，这张单不变
Y.startSign=x=>{Y.car().t={...x,id:Y.car().t?.id||Y.flow.nid('QG',x.d),ws:Y.flow.sign('scale')};Y.book();return enter()};
DO.sign=enter;
DO.signClear=()=>{ink.clear();lay();dock()};
DO.thumbSample=()=>{thumb=print();pic();dock()};
DO.signOk=async()=>{if(signed||!t)return;const ok=mode==='thumb'?!!thumb:ink.ok();
 if(!ok){const box=mode==='thumb'?$('#thumb'):pad;if(mode==='thumb')$('#serr').textContent='还没有手印照片，拍好才能确认。';else{DO.signClear();hint(1)}box.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});box.classList.remove('need');void box.offsetWidth;box.classList.add('need');return}
 signed=true;$('#serr').textContent='';Y.signed({n:name(),at:1,t:Date.now(),img:mode==='hand'?ink.pic().img:'',print:mode==='thumb',pic:mode==='thumb'?thumb:''});buzz();lay();dock();say(`${name()}可以走了`,'<span>过磅确认单已生成</span>');scrollTo({top:0,behavior:still?'auto':'smooth'});await Y.driveOff()};
const home=()=>t&&Y.leave(signed?'done':'unsigned');
DO.signHome=home;
Y.onBack('sign',()=>home());
$('#alt').addEventListener('click',()=>{mode=mode==='hand'?'thumb':'hand';$('#serr').textContent='';lay();dock()});
$('#sign').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';if(!f||signed)return;const who=t;Y.photo(f,`${name()} 手印`).then(u=>{if(who!==t||signed)return;thumb=u;pic();dock()}).catch(Y.badPhoto)});
const fresh=Y.fresh;Y.fresh=()=>{fresh();wipe();t=null};
}
