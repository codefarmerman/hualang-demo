{
// 底层小件：日期、照片、把演示进度存在这台设备上。其余模块都往 self.yard 上挂
const Y=self.yard={},root=document.documentElement,two=n=>String(n).padStart(2,'0');
const VER=document.currentScript?.src.match(/[?&]v=(\w+)/)?.[1]||'dev';
// ---- 日期：业务日按本机日历，过了零点就是新的一天 ----
const iso=(t=Date.now())=>{const d=new Date(t);return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`};
const shift=(d,n)=>{const [y,m,k]=d.split('-').map(Number);return iso(new Date(y,m-1,k+n,12))};
const at=(d,clock)=>{const [y,m,k]=d.split('-').map(Number),[h,i]=clock.split(':').map(Number);return+new Date(y,m-1,k,h,i)};
const hm=(t=Date.now())=>{const d=new Date(t);return `${two(d.getHours())}:${two(d.getMinutes())}`};
const dayName=d=>{const n=[-2,-1,0,1,2].find(i=>shift(iso(),i)===d);return n!=null?['前天','昨天','今天','明天','后天'][n+2]:`${+d.slice(5,7)}月${+d.slice(8)}日`};
const when=t=>`${dayName(iso(t))} ${hm(t)}`,ago=t=>{const n=Date.now()-t;return n>=0&&n<9e4?'刚刚':iso(t)===iso()?hm(t):when(t)};
Object.assign(Y,{iso,shift,at,hm,when,ago,dayName,today:()=>iso(),ver:VER});

// ---- 照片：缩小、打上时间水印，存成图片数据，关掉再打开还在 ----
const MAX=900,url=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);i.width&&i.height?ok(i):no(Error('空图'))};i.onerror=()=>{URL.revokeObjectURL(u);no(Error('读不出来'))};i.src=u});
Y.isPdf=f=>f.type==='application/pdf';
Y.photo=async(f,what)=>{const text=`${iso()} ${hm()}　${Y.entName?.()||''}　${what}`,img=await url(f),k=Math.min(1,MAX/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));
 const x=c.getContext('2d'),s=Math.max(11,Math.round(c.width/30));x.drawImage(img,0,0,c.width,c.height);x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,c.height-s*2,c.width,s*2);x.fillStyle='#fff';x.font=`${s}px sans-serif`;x.textBaseline='middle';x.fillText(text,s*.6,c.height-s);return c.toDataURL('image/jpeg',.8)};
Y.badPhoto=()=>Y.later('这张照片读不出来','可能是文件坏了，或者格式不支持。请重新拍一张，已经填好的都还在。');

// ---- 手打的数：中文输入法打出的全角数字、小数点、逗号照样认；空格和千分位去掉 ----
Y.half=v=>String(v??'').normalize('NFKC').replace(/。/g,'.').replace(/[,\s]/g,'');
// 单号不去中间的空格：“1 2”不是 12
Y.no=v=>String(v??'').normalize('NFKC').trim();
Y.num=v=>{const s=Y.half(v);return /^\d+(\.\d+)?$/.test(s)?+s:NaN};
// 重量和扣杂率最多一位小数，和单据上印的一致，单据上的数自己才加得起来
Y.one=v=>/^\d+(\.\d0*)?$/.test(Y.half(v));

// ---- 进度：关掉再打开接着来。只存在这台设备上；隔了一夜再打开、换了新版就从头开始 ----
const NAME='hualang-demo',BOX='state',KEY='now',REST=6*36e5,NOROOM='这台设备存不下演示进度，关掉再打开会回到初始数据。';let db=null,tx=null,timer=0,parts={},off=false,dirty=false,busy=false;
Y.part=(k,get,set)=>{parts[k]={get,set}};
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>r.result.objectStoreNames.contains(BOX)||r.result.createObjectStore(BOX);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('被占用'))});
const act=(mode,f,now)=>new Promise((ok,no)=>{const t=db.transaction(BOX,mode),r=f(t.objectStore(BOX));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=e=>no(e.target.error||t.error);if(mode==='readwrite')tx=t;if(now)rush()});
// 催它马上落盘，刚办完就刷新也留得住。火狐催过以后，前面的请求失败了也照样写进去，会冲掉别的窗口：
// 打开时先试一次，不是这样的才每次都催（safe）；火狐只在关页面那一下催，而且要收得到别的窗口的通知
let safe=false;const rush=()=>{try{tx?.commit?.()}catch{}};
const probe=()=>act('readwrite',s=>{s.put(1,'probe');s.add(1,'probe');const r=s.delete('probe');return r},1).then(()=>{},()=>{safe=true});
const late=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('等太久')),ms))]);
// 同时开着两个页面：每开一次有自己的记号 me，存的时候注明是接着谁写的（base）。
// 别的页面已经接手写过，这一页就不能再写，只能载入最新的。
const me=`${Date.now().toString(36)}${Math.random().toString(36).slice(2,8)}`,after=k=>'after:'+k;let base='none',behind=false,talk=null;
// 登录的是谁、路线走到第几步，只是这个窗口在看什么，不算办了事：单独存一份（LOOK），不惊动别的窗口
const LOOK='look',LOOKS=['who','tour'],split=(S,on)=>Object.fromEntries(Object.entries(S).filter(([k])=>LOOKS.includes(k)===on));
// again：上一次还没写完又写，先看看现在存的还是不是自己的
const putLook=(s,now)=>s.put({...now,S:split(now.S,true)},LOOK);
const put=(now,again)=>{const from=base;base=me;return act('readwrite',s=>{if(again){const q=s.get(KEY);q.onsuccess=()=>{if(q.result?.me===me){putLook(s,now);s.put({...now,me},KEY)}};return q}s.add(me,after(from));if(from===me)s.delete(after(me));putLook(s,now);return s.put({...now,me},KEY)}).then(()=>talk?.postMessage(me))};
// 载入以后账号还是这一页原来的，只换数据
const reload=()=>{try{sessionStorage.setItem(NAME,JSON.stringify(parts.who.get()))}catch{}location.reload()};
const yieldTo=()=>{if(behind)return;behind=true;Y.toast('别的窗口里有新的进度，点一下页面就载入。')};
try{talk=new BroadcastChannel(NAME);talk.onmessage=()=>db&&yieldTo()}catch{}
for(const [on,e] of[[window,'focus'],[document,'visibilitychange'],[document,'pointerdown'],[document,'keydown']])on.addEventListener(e,ev=>{if(!behind||document.hidden)return;ev.stopImmediatePropagation();reload()},true);
// day0：这份数据从哪天开始；last：最后一次动手是什么时候。开着过了零点接着用，第二天的活也留得住
let day0=iso(),last=Date.now();
// 只是点一下、什么都没改的不写，免得别的窗口白白重新载入；收不到通知的浏览器借这一下看看别的窗口写过没有
// stale：存着的那份不能用（换了版本、换了天、读不出来），头一次就整份重写
// writing：整份的有几个还没写完；只写 LOOK 的不算
let kept='',seen='',stale=false,writing=0;const all=()=>Object.fromEntries(Object.entries(parts).map(([k,p])=>[k,p.get()])),mark=S=>day0+JSON.stringify(split(S,false)),look=S=>JSON.stringify(split(S,true));Y.mark=()=>{const S=all();kept=mark(S);seen=look(S)};
const peek=()=>talk||act('readonly',s=>s.get(KEY)).then(w=>{if(!busy&&(w?.me||'none')!==base)yieldTo()}).catch(e=>console.warn('看不到别的窗口存的进度',e));
const flush=force=>{clearTimeout(timer);timer=0;if(force&&busy&&talk)rush();if(!db||off||behind||!dirty||(busy&&!force))return;dirty=false;const S=all(),sign=mark(S),eye=look(S),again=writing>0,same=sign===kept,only=same&&!stale;if(same&&eye===seen){if(!busy)root.dataset.saving='0';peek();return}kept=sign;seen=eye;busy=true;
 const now={v:VER,day0,last,S},done=only?act('readwrite',s=>putLook(s,now),1):put(now,again);stale=false;if(!only)writing++;if(only||again)tx=null;else if(safe||(force&&talk))rush();
 done.catch(e=>{if(e?.name==='ConstraintError')return yieldTo();console.warn('进度没存上',e);db=null;Y.toast(NOROOM)}).then(()=>{busy=false;if(only)peek();else writing--;if(dirty)return flush();root.dataset.saving='0'})};
// 打开时的摆放不算动过，不写；写一次就等于告诉别的窗口“这边更新了”
Y.save=()=>{if(!db||off||behind||root.dataset.ready!=='1')return;root.dataset.saving='1';dirty=true;timer||=setTimeout(flush,0)};
Y.canSave=()=>!!db;
let hush=0;Y.toast=msg=>{const t=document.querySelector('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(hush);hush=setTimeout(()=>t.classList.remove('on'),3600)};
Y.day0=()=>day0;
Y.forget=()=>{day0=iso();last=Date.now();Y.save()};
// 读回上次的进度。返回要告诉用户的话；没有存过就返回空
Y.restore=async()=>{let was,eye,who=null;try{who=JSON.parse(sessionStorage.getItem(NAME));sessionStorage.removeItem(NAME)}catch{}
 try{db=await late(open(),1500);db.onversionchange=()=>{db?.close();db=null};probe();was=await late(act('readonly',s=>s.get(KEY)),1500);eye=await late(act('readonly',s=>s.get(LOOK)),1500)}catch(e){console.warn('进度存不了',e);db=null;return NOROOM}
 // 只换过账号、走过路线，还没办过事：只有 LOOK 那一份
 base=was?.me||'none';if(!was?.S)was=eye;if(!was?.S)return '';stale=true;
 // 旧版演示页存的是另一种格式，版本对不上就不用
 if(was.v!==VER)return '演示页更新过，已经换成新的初始数据。';
 // 办完事又只看了看的，按最后看的时候算
 const end=Math.max(was.last,eye?.v===VER?eye.last:0);
 if(iso(end)>iso())return '设备的日期往回调过，已经换成今天的初始数据。';
 // 过了零点还在接着办的不算换了一天：昨天没办完的活、没收的工都要留着
 if(iso(end)!==iso()&&Date.now()-end>REST)return '换了一天，已经换成今天的初始数据。';
 try{const S={...was.S,...eye?.S,...(who?{who}:{})};for(const k in parts)if(k in S)parts[k].set(structuredClone(S[k]));day0=was.day0;last=end;Y.kept=true;stale=false;return who?'已经载入别的窗口里的最新进度。':'接着上次的进度。'}catch(e){console.warn('进度读不回来',e);off=true;Y.fresh();off=false;return '上次的进度读不出来，已经换成初始数据。'}};
for(const e of['click','input','change','pointerup'])document.addEventListener(e,()=>{if(root.dataset.ready!=='1')return;last=Math.max(last,Date.now());Y.save()});
addEventListener('pagehide',()=>flush(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)flush(true)});
}
