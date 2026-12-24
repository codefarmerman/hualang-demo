{
// 我的签名：每人留一次，之后提交的单据自动带上；换了签名，以前的单据不变。规则照现有演示页
const Y=self.yard,{$,app,still,DO,say,buzz,open,close,hold,later}=Y;
let sigs={},saved=false; // sigs：各账号自己留的签名；saved：这次进来已经保存过
const own=()=>sigs[Y.me().k];
// 示例签名：每笔是 [起点, 途经点…]，占整块的比例
const S=[[[.02,.42],[.09,.38],[.17,.32]],[[.1,.13],[.104,.5],[.098,.9]],[[.1,.42],[.065,.6],[.0,.74]],[[.105,.47],[.135,.55],[.165,.56]],[[.17,.38],[.26,.33],[.36,.26]],[[.268,.05],[.272,.5],[.262,.98]],[[.266,.36],[.23,.62],[.16,.84]],[[.272,.4],[.32,.66],[.4,.8]],
 [[.52,.12],[.532,.5],[.524,.88],[.482,.76]],[[.468,.44],[.45,.58],[.418,.68]],[[.578,.38],[.605,.48],[.638,.6]],
 [[.7,.24],[.79,.2],[.89,.13]],[[.8,.0],[.765,.26],[.728,.47],[.82,.44],[.945,.36]],[[.842,.26],[.85,.6],[.842,.95],[.796,.8]],[[.772,.6],[.755,.72],[.715,.82]],[[.892,.55],[.93,.68],[.99,.78]]];
const curve=s=>{const n=14,q=[s[0],...s,s.at(-1)],out=[];for(let i=1;i<q.length-2;i++)for(let j=0;j<n;j++){const u=j/n,c=d=>.5*(2*q[i][d]+(q[i+1][d]-q[i-1][d])*u+(2*q[i-1][d]-5*q[i][d]+4*q[i+1][d]-q[i+2][d])*u*u+(3*q[i][d]-q[i-1][d]-3*q[i+1][d]+q[i+2][d])*u**3);out.push([c(0),c(1)])}
 return[...out,s.at(-1)].map(([x,y],i,a)=>({x,y,w:3.3-1.9*(i/a.length)**1.6}))};
const sample=Y.inkPic(S.map(curve),300,104).img;
// 没留过签名的，单据上先用示例签名，写明“示例”
const show=g=>g.img?(g.img.startsWith('sig-')?Y.IMG+g.img:g.img):g.k==='scale'?sample:g.k?`${Y.IMG}sig-${g.k}.webp`:'';
Y.sample=k=>({k,n:Y.people[k].n});Y.sigPic=show;Y.sigOf=k=>({...Y.sample(k),...sigs[k]});Y.mySig=()=>Y.sigOf(Y.me().k);Y.hasSig=k=>!!sigs[k];
// 单据底下“经手人”那一栏，签字屏也用这一份
Y.sigRow=(g,label='经手人')=>`<span>${label}</span><b>${label==='签名'?'':g.n}</b>${show(g)?`<i><img src="${show(g)}" alt="${g.n}的${g.at?'':'示例'}签名"></i><small>${g.at?'':'示例'}</small>`:`<i class="none">${g.print?'按了手印':'还没留'}</i>`}`;

const pad=$('#mpad'),ink=Y.inkPad(pad,{locked:()=>saved,lift:()=>dock()});
const hint=no=>{const h=pad.querySelector('.here');h.textContent=no?'还没有签名。请手写，点一下不算':'在这里手写您的名字';h.classList.toggle('no',!!no)};
const slot=()=>{const p=Y.me(),o=own();$('#mrow').innerHTML=Y.sigRow(Y.mySig(),p.k==='scale'?'经手人':p.r);$('#mt').textContent=o?`${o.at} 留的`:'还没留过';$('#mw').textContent=`${p.n}的签名`;$('#mdoc').textContent=`${p.sign}上是这样`;$('#mpad canvas').setAttribute('aria-label',`${p.n}的签名区`)};
const title=()=>saved?say('签名留好了','<span>以后的单据自动带上</span>'):say('我的签名',`<span>${own()?'要换就重写一个':'以后办单自动带上'}</span>`);
const dock=()=>{app.dataset.dock='mine';$('#dock').innerHTML=saved?'<button class="btn alt" data-a="mineAgain">再换一个</button><button class="btn go" data-a="goHome">回首页</button>'
 :ink.has()?'<button class="btn alt" data-a="mineClear">重写</button><button class="btn go" data-a="mineSave">保存签名</button>':'<button class="btn go todo" data-a="mineSave">先在上面签名</button>'};
const start=()=>{saved=false;pad.classList.remove('locked');ink.clear();hint();slot();title();dock()};

// 车正在上磅时离开首页，读数会断，等它停稳
DO.signature=()=>$('#end').disabled?later('车正在上磅','等读数稳了，再来留签名。'):enter();
const enter=hold(async()=>{close();start();await Y.visit('mine',{z:1.8,c:1});ink.size()});
DO.mineAgain=start;
DO.mineClear=()=>{ink.clear();hint();dock()};
// 写好的笔迹缩小，落进单据上的签名栏
const fly=async(pic,box)=>{const a=pad.getBoundingClientRect(),img=$('#mrow img'),b=img.getBoundingClientRect(),g=new Image();g.src=pic;g.className='flying';g.alt='';
 g.style.cssText=`left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;document.body.append(g);img.style.visibility='hidden';pad.classList.add('sent');
 try{await g.animate([{transform:`translate(${a.left+box.x-b.left}px,${a.top+box.y-b.top}px) scale(${box.w/b.width},${box.h/b.height})`},{transform:'none'}],{duration:620,easing:'cubic-bezier(.5,0,.15,1)'}).finished}finally{g.remove();img.style.visibility='';pad.classList.remove('sent')}};
DO.mineSave=hold(async()=>{if(saved)return;
 if(!ink.ok()){ink.clear();hint(1);dock();pad.classList.remove('need');void pad.offsetWidth;pad.classList.add('need');return}
 const {img,box}=ink.pic(),d=new Date();sigs={...sigs,[Y.me().k]:{img,at:[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':')}};saved=true;pad.classList.add('locked');slot();dock();
 $('#mrow').scrollIntoView({block:'nearest'});await $('#mrow img').decode().catch(()=>{});if(!still)await fly(img,box);buzz();title();Y.save();$('#dock .go').focus({preventScroll:true})});
Y.onBack('mine',()=>{ink.has()&&!saved?open('签名还没保存','现在回去，刚写的就没有了。','',[['alt','mineDrop','不保存'],['go','close','接着写']]):Y.goHome()});
DO.mineDrop=()=>{close();Y.goHome()};
Y.part('sigs',()=>sigs,v=>{sigs=v});
const fresh=Y.fresh;Y.fresh=()=>{fresh();sigs={};saved=false;ink.clear()};
}
