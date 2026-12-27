{
const {$,app,still,T,DO,anim,show,say,set,view,zoom,load,buzz,open,close,f1,fx}=self.yard,Y=self.yard,name=()=>Y.car().s.name;
// 磅单号默认接着上一张；用过的号从已录的车里取
const F=Y.flow,{no7}=F,fixing=()=>Y.car().st==='unsigned',mineNo=()=>fixing()?+Y.car().t.no:0,taken=n=>n!==mineNo()&&F.slips().some(r=>!r.why&&r.from===n),next=()=>F.nextNo(),FAR=50;
const {num,one}=Y,tno=v=>/^\d{1,7}$/.test(Y.no(v))&&+Y.no(v)>0?+Y.no(v):NaN;
const blank=()=>({gross:Y.car().gross,tare:'',mode:'real',read:false,auto:true,qc:'ok',dm:'pct',dv:'',by:'符德安',no:no7(next()),fok:false,pic:{}});let d=blank(),busy=false;

// 斤数换成比例，净重扣杂后乘 2，取到 0.1 斤（演示暂定，待业务确认）
const net=()=>(num(d.gross)||0)-(num(d.tare)||0),pct=()=>{if(d.qc!=='ded')return 0;const v=num(d.dv)||0,n=net();return d.dm==='jin'?(n>0?v/(n*2)*100:0):v};
const jin=()=>F.d1(net()*(1-pct()/100)*2);
// 重量离谱：和地磅读数、这辆车平时的皮重差一半以上，或者超过公路限重 49 吨。只再问一次，不拦
const wild=()=>{const c=Y.car(),g=num(d.gross),t=num(d.tare),off=(a,b)=>Math.abs(a-b)/b>.5;return[...(off(g,c.gross)?[`毛重 ${f1(g)} 公斤，地磅读数是 ${f1(c.gross)} 公斤`]:g>49000?[`毛重 ${f1(g)} 公斤，超过 49 吨`]:[]),...(off(t,c.tare)?[`皮重 ${f1(t)} 公斤，这辆车平时是 ${f1(c.tare)} 公斤`]:[]),...(jin()<net()?[`扣杂 ${f1(pct())}%，扣掉了一半以上`]:[])]};
const lack=()=>{const n=tno(d.no);
 if(!(num(d.gross)>0))return['毛重','#gross'];if(!one(d.gross))return['核对毛重','#gross'];if(!(num(d.tare)>0))return['皮重','#tare'];if(!one(d.tare))return['核对皮重','#tare'];if(net()<=0)return['核对毛重皮重','#tare'];
 if(d.qc==='ded'){if(!(pct()>0))return['扣杂数','#dv'];if(pct()>=100)return['核对扣杂数','#dv'];if(!one(d.dv))return['扣杂只取一位小数','#dv'];if(!d.by.trim())return['抽检人','#qc'];if(!d.pic['抽样'])return['抽样照片','[data-pic=抽样]']}
 if(!(jin()>0))return['核对毛重皮重','#tare'];
 if(!n)return['磅单号','#no'];if(taken(n))return['换磅单号','#no'];if(F.voided(n))return['作废磅单号','#no'];if(n-next()>FAR&&!d.fok)return['核对磅单号','#far'];if(!d.pic['磅单'])return['磅单照片','[data-pic=磅单]'];return null};

const CAM='<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9.500h5l2-3.500h8l2 3.500h5v14H4z"/><circle cx="15" cy="16" r="4.600"/></svg>';
const pics=()=>document.querySelectorAll('[data-pic]').forEach(e=>{const k=e.dataset.pic,u=d.pic[k];e.innerHTML=`<label class="fr" for="f-${k}">${u?`<img src="${u}" alt="${k}照片">`:CAM}</label><div><p>${u?`${k}照片已拍`:k==='抽样'?'有扣杂，要拍抽样':'拍下纸质磅单'}</p><div class="do"><input type="file" accept="image/*" capture="environment" id="f-${k}" data-file="${k}"><label class="lnk" for="f-${k}">${u?'重拍':'拍照'}</label>${u?'':`<button type="button" class="lnk" data-sample="${k}">用示例照片</button>`}</div></div>`});
const slip=()=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 416 304"><rect width="416" height="304" fill="#8b7a66"/><g transform="rotate(-3 208 152)"><path d="M62 22h292v276H62z" fill="#5d4f40" opacity=".5"/><path d="M56 16h292v272H56z" fill="#fbf6ee"/><g font-family="sans-serif" fill="#a8483c"><text x="202" y="50" text-anchor="middle" font-size="24" font-weight="700">过磅单（示例）</text><text x="330" y="76" text-anchor="end" font-size="16">No.${no7(tno(d.no)||next())}</text>${['客户','毛重','皮重','净重'].map((t,i)=>`<text x="78" y="${117+i*46}" font-size="19">${t}</text><path d="M72 ${130+i*46}h260" stroke="#d9a79f"/>`).join('')}</g><g font-family="sans-serif" fill="#1f3f86" font-size="25" font-weight="600">${[Y.car().s.plot||Y.car().s.tag,f1(num(d.gross)||0),f1(num(d.tare)||0),f1(Math.max(0,net()))].map((t,i)=>`<text x="150" y="${119+i*46}">${t}</text>`).join('')}</g></g></svg>`);

// 只改有变化的字，不重画输入框，光标不会跳
const press=(s,v,k)=>document.querySelectorAll(s).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]===v));
const fields=()=>{for(const [i,k] of[['gross','gross'],['tare','tare'],['dv','dv'],['qc','by'],['no','no']]){const e=$('#'+i),v=typeof d[k]==='number'?d[k].toLocaleString('zh-CN',{minimumFractionDigits:1}):d[k];if(document.activeElement!==e)e.value=v}$('#fok').checked=d.fok};
const TODO={毛重:'填上毛重',皮重:'填上皮重',核对毛重:'毛重只取一位小数',核对皮重:'皮重只取一位小数',核对毛重皮重:'核对重量',核对扣杂数:'扣得比净重还多',扣杂只取一位小数:'改扣杂数',扣杂数:'填扣多少',抽检人:'填抽检人',抽样照片:'拍抽样照片',磅单号:'填磅单号',换磅单号:'这个号录过了',作废磅单号:'这个号作废了',核对磅单号:'核对磅单号',磅单照片:'拍下磅单'};
const refresh=now=>{const p=pct(),n=net(),has=num(d.tare)>0&&n>0&&p<100,j=has?jin():0,l=lack(),no=tno(d.no);
 $('#gs').textContent=num(d.gross)===Y.car().gross?'地磅读取':'照磅单手工录';$('#ts').textContent=d.mode==='preset'?'预置，没有实称':!(num(d.tare)>0)?'卸完货再称':d.read&&num(d.tare)===Y.car().tare?'空车读数':'照磅单手工录';
 $('#tare').readOnly=d.mode==='preset';$('#preset').textContent=d.mode==='preset'?'改回空车实称':'空车不回磅，用预置皮重';
 press('[data-qc]',d.qc,'qc');press('[data-dm]',d.dm,'dm');$('#more').hidden=d.qc!=='ded';$('#du').textContent=d.dm==='jin'?'斤':'%';$('#dl').textContent=d.dm==='jin'?'扣多少斤':'扣杂率（%）';
 const skip=no>next(),far=no-next()>FAR,dup=taken(no),dead=F.voided(no);$('#nh').hidden=!skip&&!dup&&!dead;$('#nh').textContent=dead?`${no7(no)} 已登记作废。要用这个号，先到收工检查撤销。`:dup?`${no7(no)} 已经录过，照磅单核对一下。`:skip?`${no7(next())}${no-next()>1?` 到 ${no7(no-1)}`:''} 还没登记。不影响继续，收工检查时说明原因。`:'';$('#far').hidden=!far;
 const g=F.d1(num(d.gross)),w=F.d1(num(d.tare)),bad=g>0&&w>0&&g<=w;$('#wh').hidden=!bad;$('#wh').textContent=bad?`毛重 ${f1(g)} ${g<w?'小于':'等于'}皮重 ${f1(w)}，核对后重填。`:'';for(const k of['gross','tare'])$('#'+k).closest('.ln').classList.toggle('off',bad);
 if(busy)return;
 $('#form [data-a=leave]').hidden=fixing();
 const wait=!fixing()&&!(num(d.tare)>0);if(fixing())say(l?TODO[l[0]]:'改好了再提交',`<span>提交后请${name()}重新核对签字</span>`,now||$('h1').textContent===(l?TODO[l[0]]:'改好了再提交'));else say(...(wait?['等空车回磅','<span>卸完货再称一次</span>']:l?[TODO[l[0]],`<span>补好就能请${name()}签字</span>`]:['可以签字了',`<span>请${name()}核对重量和扣杂</span>`]),now||$('h1').textContent===(wait?'等空车回磅':l?TODO[l[0]]:'可以签字了'));
 dock(wait,has,j,p,n,l)};
let last='';const dock=(wait,has,j,p,n,l)=>{const h=wait?`${Y.onsite().length>1?'<button class="btn alt" data-a="back">办别的车</button>':''}<button class="btn go" data-a="tare">空车来了，读皮重</button>`:`<div class="sumup"><b>${has?f1(j):'0'}<small>斤</small></b><span>${p>=100?'扣杂不对':!has?'重量不对':p?`已扣 ${f1(n*2-j)} 斤`:`净重 ${f1(n)} 公斤`}</span></div><button class="btn go${l?' todo':''}" data-a="${l?'goto':'submit'}">${l?/^(核对|扣杂只)/.test(l[0])?l[0]:`还差${l[0].replace(/^(换|作废)/,'')}`:fixing()?'提交更正':`请${name()}签字`}</button>`;if(h!==last||!$('#dock').firstChild||app.dataset.dock!=='settle'){last=h;app.dataset.dock='settle';$('#dock').innerHTML=h}};
const thumbs=()=>{$('#t0').innerHTML=Y.thumb(Y.car());$('#t1').innerHTML=Y.thumb(Y.car(),false)};
new MutationObserver(thumbs).observe(app,{attributes:true,attributeFilter:['class']});

// 进这一屏：满车开下磅去卸货
DO.use=async()=>{const c=Y.car();c.st='unload';d=Y.car().d=blank();thumbs();app.dataset.dock='';$('#dock').innerHTML='';fields();pics();busy=true;refresh();const go=Y.hold(()=>Promise.all([view('settle'),zoom(1)]));say(`${name()}去卸货`,`<span>毛重 ${fx(Y.car().gross)} 公斤已记下</span>`);await go();
 if(await anim(1400,k=>{T.s=6.75+11.5*k*k;T.dip=0;show(k<.25?Y.car().gross*(1-k*4):0)})){show(0);load(false)}busy=false;if(c===Y.car()&&c.st==='unload'&&app.dataset.view==='settle')refresh()};
Y.sampleTicket=()=>{const c=Y.car();d=c.d=blank();DO.fillAll();c.st='unload';load(false);Object.assign(T,Y.spot(c),{dip:0});Y.paint();show(0);send()};
DO.resume=Y.hold(async()=>{d=Y.car().d;if(d.auto)d.no=no7(next());thumbs();app.dataset.dock='';await Promise.all([view('settle'),zoom(1)]);T.c=1;fields();pics();refresh()});
DO.tare=async()=>{if(busy)return;busy=true;load(false);say('空车正在上磅','<span>车停稳后自动读数</span>');last='';$('#dock').innerHTML='<button class="btn go" disabled>等读数稳定</button>';scrollTo({top:0,behavior:still?'auto':'smooth'});
 const ok=await Y.rollOn(Y.car().tare,-3.4,2700,.6);busy=false;if(!ok)return;d.tare=Y.car().tare;d.mode='real';d.read=true;fields();refresh()};
DO.goto=()=>{const l=lack();if(!l)return;const e=$(l[1]),box=e.closest('.pic,.fld,.ln,.step,.chk')||e;box.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});box.classList.remove('need');void box.offsetWidth;box.classList.add('need');(e.matches('input')?e:e.querySelector('input,button'))?.focus({preventScroll:true})};
// 演示用：照示例磅单把没填的都填上，已经填的不动
DO.fillAll=()=>{if(busy)return;const c=Y.car();if(!(num(d.gross)>0))d.gross=c.gross;if(!(num(d.tare)>0)){d.tare=c.tare;d.read=d.mode==='real'}
 if(d.qc==='ded'){if(!(pct()>0))d.dv=d.dm==='jin'?'20':'2';if(!d.by.trim())d.by='符德安';d.pic['抽样']||=Y.IMG+'sample.webp'}d.pic['磅单']||=slip();d.auto=false;last='';fields();pics();refresh()};
// 签字以前改重量：照原来录的打开，磅单号还是这一张。没提交就回去，改的不算；中途被演示路线带走的，回来接着改
DO.amend=Y.hold(async()=>{const c=Y.car();if(c.st!=='unsigned')return;if(!F.amendable(F.s().tickets.find(t=>t.no===c.t.no)))return Y.later('这车的重量不能改了',Y.locked);if(!c.d0){c.d0=c.d;c.d={...c.d0,pic:{...c.d0.pic},no:c.t.no,auto:false,fok:true}}d=c.d;thumbs();app.dataset.dock='';last='';await Promise.all([view('settle'),zoom(1)]);fields();pics();refresh(1)});
const undo=()=>{const c=Y.car();d=c.d=c.d0;delete c.d0;close();return DO.sign()};DO.amendDrop=undo;
const same=()=>{const a=Y.car().d0,k=x=>JSON.stringify([num(x.gross),num(x.tare),x.mode,x.qc,x.dm,x.dv,x.by,tno(x.no),x.pic]);return k({...a,no:Y.car().t.no})===k(d)};
let asked=0;DO.submit=()=>{if(lack())return;const w=wild();if(!w.length)return send();asked=performance.now()+500;open('重量再核对一次',`${w.join('；')}。`,'',[['alt','close','回去改'],['go','sendOk','没错，提交']])};
DO.sendOk=()=>{if(performance.now()<asked)return;close();lack()||send()};
const send=()=>{const j=jin(),n=net(),c=Y.car(),g=num(d.gross),t=num(d.tare),handG=g!==c.gross,handT=d.mode!=='preset'&&!(d.read&&t===c.tare);delete c.d0;buzz();
 Y.startSign({no:no7(tno(d.no)),at:Date.now(),d:Y.today(),pics:{...d.pic},jin:j,gross:g,tare:t,net:n,cut:F.d1(n*2-j),pct:pct(),byJin:d.qc==='ded'&&d.dm==='jin',by:d.qc==='ded'?d.by.trim():'',preset:d.mode==='preset',hand:handG||handT,handG,handT})};
const leave=Y.hold(async v=>{busy=false;app.dataset.dock='';last='';set(v);if(v==='done')show(0);await Promise.all([view('home'),Y.move(v==='done'?{z:0,s:18,dip:0}:{z:0},480)])});
Y.leave=leave;Y.driveOff=async()=>{if(T.s>9)return;const on=d.read;if(await anim(1500,k=>{T.s=6.75+11.5*k*k;T.dip=0;show(k<.25&&on?Y.car().tare*(1-k*4):0)}))show(0)};
Y.onBack('settle',()=>{if(busy)return;if(fixing())return same()?undo():open('改的还没提交','现在回去，磅单还是原来的重量。','',[['alt','amendDrop','不改了'],['go','close','接着改']]);num(d.tare)>0?open('先回首页？','录到一半的内容会留着，回来接着录。','',[['alt','close','接着录'],['go','keep','回首页']]):leave('unload')});
DO.keep=()=>{close();leave('unload')};
Y.halfOf=c=>{const t=num(c.d?.tare);return t>0?`毛重 ${f1(num(c.d.gross)||0)}、皮重 ${f1(t)} 公斤已记下`:''};
const fresh=Y.fresh;Y.fresh=()=>{fresh();last='';app.dataset.dock='';busy=false}

const form=$('#form');
form.addEventListener('input',e=>{const k={gross:'gross',tare:'tare',dv:'dv',qc:'by',no:'no'}[e.target.id];if(k){d[k]=e.target.value;if(k==='no'){d.fok=$('#fok').checked=false;d.auto=false}}if(e.target.id==='fok')d.fok=e.target.checked;
 if(!busy){const w=$('h1').textContent;refresh();if(k==='tare'&&w)app.dataset.dock='settle'}});
// 光标已经去了别的格就不再全选：Safari 里全选会把光标拉回来，磅单号会打进皮重
form.addEventListener('focusin',e=>{if(['gross','tare','dv'].includes(e.target.id)&&!e.target.readOnly)setTimeout(()=>{if(document.activeElement===e.target)e.target.select()},0)});
form.addEventListener('focusout',e=>{if(['gross','tare'].includes(e.target.id)){const v=num(e.target.value);if(v>0)d[e.target.id]=v}setTimeout(fields,0)});
form.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input:not([type=checkbox])'))e.target.blur()});
form.addEventListener('change',e=>{const k=e.target.dataset.file,f=e.target.files?.[0];if(!k||!f)return;e.target.value='';const mine=d;Y.photo(f,`${name()} ${k}`).then(u=>{mine.pic[k]=u;if(k==='磅单')mine.auto=false;Y.save();if(mine===d&&app.dataset.view==='settle'){pics();refresh()}}).catch(Y.badPhoto)});
form.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;
 if(b.dataset.qc)d.qc=b.dataset.qc;else if(b.dataset.dm&&b.dataset.dm!==d.dm){d.dm=b.dataset.dm;d.dv=''}
 else if(b.dataset.st){const s=d.dm==='jin'?1:.5;d.dv=String(Math.max(0,Math.round(((num(d.dv)||0)+s*b.dataset.st)*10)/10))}
 else if(b.dataset.sample){const k=b.dataset.sample;d.pic[k]=k==='磅单'?slip():Y.IMG+'sample.webp';if(k==='磅单')d.auto=false;pics();$(`[data-pic=${k}] .lnk`)?.focus?.({preventScroll:true})}
 else if(b.id==='preset'){if(d.mode==='preset'){d.mode='real';d.tare=d.read?Y.car().tare:''}else{d.mode='preset';d.tare=Y.car().tare}last=''}else return;
 if(document.activeElement?.matches?.('input'))document.activeElement.blur();fields();refresh()});
}
