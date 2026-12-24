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

// ---- 进度：关掉再打开接着来。只存在这台设备上；换了一天、换了新版就从头开始 ----
const NAME='hualang-demo',BOX='state',KEY='now';let db=null,timer=0,parts={},writing=Promise.resolve(),off=false;
Y.part=(k,get,set)=>{parts[k]={get,set}};
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>r.result.objectStoreNames.contains(BOX)||r.result.createObjectStore(BOX);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('被占用'))});
const act=(mode,f)=>new Promise((ok,no)=>{const t=db.transaction(BOX,mode),r=f(t.objectStore(BOX));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const late=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('等太久')),ms))]);
// day0：这份数据从哪天开始；last：最后一次动手是哪天。开着过了零点接着用，第二天的活也留得住
let day0=iso(),last=day0;
const flush=()=>{clearTimeout(timer);timer=0;if(!db||off)return;const now={v:VER,day0,last,S:Object.fromEntries(Object.entries(parts).map(([k,p])=>[k,p.get()]))};
 writing=act('readwrite',s=>s.put(now,KEY)).catch(e=>{console.warn('进度没存上',e);db=null;Y.toast('这台设备存不下演示进度了，关掉再打开会回到初始数据。')}).then(()=>{if(!timer)root.dataset.saving='0'})};
Y.save=()=>{if(!db||off)return;root.dataset.saving='1';timer||=setTimeout(flush,250)};
Y.canSave=()=>!!db;
Y.toast=msg=>{const t=document.querySelector('#toast');t.textContent=msg;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),3600)};
Y.day0=()=>day0;
Y.forget=()=>{day0=last=iso();Y.save()};
// 读回上次的进度。返回要告诉用户的话；没有存过就返回空
Y.restore=async()=>{let was;try{db=await late(open(),1500);db.onversionchange=()=>{db?.close();db=null};was=await late(act('readonly',s=>s.get(KEY)),1500)}catch(e){db=null;return ''}
 if(!was?.S)return '';
 // 旧版演示页存的是另一种格式，版本对不上就不用
 if(was.v!==VER)return '演示页更新过，已经换成新的初始数据。';
 if(was.last!==iso())return '换了一天，已经换成今天的初始数据。';
 try{for(const k in parts)if(k in was.S)parts[k].set(structuredClone(was.S[k]));day0=was.day0;last=was.last;return '接着上次的进度。'}catch(e){console.warn('进度读不回来',e);off=true;Y.fresh();off=false;return '上次的进度读不出来，已经换成初始数据。'}};
for(const e of['click','input','change','pointerup'])document.addEventListener(e,()=>{if(root.dataset.ready!=='1')return;last=iso();Y.save()});
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer)flush()});
}
