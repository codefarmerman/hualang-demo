{
// 手写签名：签字屏和“我的签名”共用。慢处粗、快处细；点存成比例，转屏后能重画
const Y=self.yard,BLUE='#1d2f6b',INK_LEN=40,INK_PX=80;
const stroke=(cx,s,X,Y,k,from=0)=>{cx.lineCap=cx.lineJoin='round';cx.strokeStyle=cx.fillStyle=BLUE;
 if(s.length===1){cx.beginPath();cx.arc(X(s[0]),Y(s[0]),1.7*k,0,7);cx.fill();return}
 for(let i=Math.max(1,from);i<s.length;i++){const a=s[Math.max(0,i-2)],b=s[i-1],c=s[i];cx.lineWidth=b.w*k;cx.beginPath();cx.moveTo((X(a)+X(b))/2,(Y(a)+Y(b))/2);cx.quadraticCurveTo(X(b),Y(b),(X(b)+X(c))/2,(Y(b)+Y(c))/2);cx.stroke()}};
// 缩小的签名图：按笔迹裁边重画，笔画单独加粗，缩小以后仍看得清
const PIC_W=390,PIC_H=132,EDGE=8;
Y.inkPic=(strokes,W,H)=>{const p=strokes.flat(),xs=p.map(q=>q.x*W),ys=p.map(q=>q.y*H),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(1,Math.max(...xs)-x0),h=Math.max(1,Math.max(...ys)-y0),k=Math.min((PIC_W-2*EDGE)/w,(PIC_H-2*EDGE)/h);
 const c=document.createElement('canvas');c.width=Math.ceil(w*k+2*EDGE);c.height=Math.ceil(h*k+2*EDGE);const cx=c.getContext('2d');strokes.forEach(s=>stroke(cx,s,q=>(q.x*W-x0)*k+EDGE,q=>(q.y*H-y0)*k+EDGE,1.75));
 return{img:c.toDataURL('image/png'),box:{x:x0,y:y0,w,h}}};

Y.inkPad=(pad,{locked=()=>false,lift})=>{
 const cv=pad.querySelector('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let strokes=[],cur=null;
 const W=()=>pad.clientWidth,H=()=>pad.clientHeight,draw=(s,from)=>stroke(cx,s,p=>p.x*W(),p=>p.y*H(),1,from);
 const size=()=>{const r=devicePixelRatio||1;if(!W())return;cv.width=W()*r;cv.height=H()*r;cx.setTransform(r,0,0,r,0,0);strokes.forEach(s=>draw(s))};
 // 有没有签：沿用现有演示页的标准，笔画走过 40 以上且画布上真有笔迹，点一下不算
 const len=()=>strokes.reduce((n,s)=>n+s.slice(1).reduce((m,p,i)=>m+Math.hypot((p.x-s[i].x)*W(),(p.y-s[i].y)*H()),0),0);
 const ok=()=>{if(!cv.width||len()<INK_LEN)return false;const a=cx.getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i]&&++n>=INK_PX)return true;return false};
 const at=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height,t:e.timeStamp,w:2.8}};
 cv.addEventListener('pointerdown',e=>{if(locked()||cur||e.button)return;e.preventDefault();cv.setPointerCapture(e.pointerId);cur=[at(e)];cur.id=e.pointerId;strokes=[...strokes,cur];draw(cur);pad.classList.add('inked')});
 cv.addEventListener('pointermove',e=>{if(!cur||e.pointerId!==cur.id)return;const from=cur.length;for(const v of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const p=at(v),q=cur.at(-1),D=Math.hypot((p.x-q.x)*W(),(p.y-q.y)*H());if(D<1.2)continue;const sp=D/Math.max(1,p.t-q.t);p.w=q.w+(Math.max(1.9,4.1-sp*1.5)-q.w)*.3;cur.push(p)}if(cur.length>from)draw(cur,from)});
 const up=e=>{if(!cur||e.pointerId!==cur.id)return;cur=null;lift()};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 new ResizeObserver(size).observe(pad);
 return{size,ok,has:()=>strokes.length>0,clear:()=>{strokes=[];cur=null;pad.classList.remove('inked');size()},pic:()=>Y.inkPic(strokes,W(),H())}};
}
