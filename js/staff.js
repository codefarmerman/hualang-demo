{
// 换岗位：点一下就换。两个厂都是真的页面，数据各记各的
const Y=self.yard,{$,app,DO,say,buzz,close,hold,later}=Y,PEOPLE=Y.people;
let pick=0; // 名单上正在看哪个厂
const seal=n=>`<i class="chop" aria-hidden="true">${n[0]}</i>`;
const face=()=>{const p=Y.me();$('header b').textContent=p.n;$('header span').textContent=`${Y.entName()}${p.k==='scale'?'地磅':p.r}`;app.dataset.role=Y.is('scale')?'yard':'other';app.dataset.ent=p.ent};
Y.faceMe=face;
const list=()=>{const me=Y.me();$('#ents').innerHTML=Y.ENT.map((e,i)=>`<button type="button" data-ent="${i}" aria-pressed="${i===pick}">${e}</button>`).join('');
 $('#men').innerHTML=[...Object.keys(PEOPLE),'all'].map(k=>{const p=Y.card(k),on=k===me.k&&pick===me.ent;return `<li><button type="button" class="job" data-man="${k}"${on?' aria-current="true"':''}>${seal(p.n)}<div><b>${p.n}</b><span>${p.r}</span><p>${p.does}</p></div>${on?'<em>现在登录</em>':k!=='all'&&Y.hasSig(k)?'<small>已留签名</small>':''}</button></li>`}).join('')};
const enter=hold(async()=>{close();pick=Y.me().ent;list();app.dataset.dock='';$('#dock').innerHTML='';delete app.dataset.look;say('换岗位',`<span>现在是${Y.me().n}</span>`);await Y.visit('staff',{z:1.8,c:1})});
const busy=()=>$('#end').disabled;
DO.switch=()=>busy()?later('车正在上磅','等读数稳了，再来换岗位。'):enter();
Y.goHome=()=>{const h=Y.me().home;if(h)return Y.post(h);Y.toYard();return Y.yardHome()};
DO.goHome=()=>Y.goHome();
const login=(k,e)=>{const me=Y.me(),same=k===me.k&&e===me.ent;Y.setMe(k,e);Y.useEnt(e);face();Y.head();if(!same){Y.clearPages();buzz()}Y.save()};
$('#staff').addEventListener('click',e=>{const m=e.target.closest('[data-man]'),t=e.target.closest('button[data-ent]');if(m){login(m.dataset.man,pick);Y.goHome()}else if(t){pick=+t.dataset.ent;list();$(`button[data-ent="${pick}"]`).focus({preventScroll:true})}});
Y.onBack('staff',()=>Y.goHome());Y.onBack('home',()=>{if(Y.me().k==='all')busy()?later('车正在上磅','等读数稳了再回去。'):Y.goHome()});
// 换成能办这件事的账号再去。已经能办的不换；own：一定要换成这个人；ent：到哪个厂，不给就是现在这个厂
Y.as=(k,then,own,ent=Y.me().ent)=>{if(busy())return later('车正在上磅','等读数稳了再换。');if(ent!==Y.me().ent||(own?Y.me().k!==k:!Y.is(k)))login(k,ent);return then()};
// 厂长和“全部岗位”在两个厂之间切
Y.toEnt=e=>{if(!Y.bothEnts()||e===Y.me().ent||busy())return;login(Y.me().k,e);return Y.goHome()};
const fresh=Y.fresh;Y.fresh=()=>{fresh();Y.setMe('scale',0);pick=0;face();Y.head();Y.clearPages()};
}
