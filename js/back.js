{
// 浏览器的后退键、手机的侧滑返回：和左上角的返回一样，一次退一层；退到首页再按才离开演示页
const Y=self.yard,{$,app}=Y,sheet=$('#sheet'),base=0;
let depth=history.state?.yard||0,keys={},own=false,timer=0,late=0,works=true;
const up=()=>!$('#back').hidden,over=()=>sheet.classList.contains('on'),key=()=>`${Y.where()}|${over()?$('#st')?.textContent:''}`;
const jump=n=>{own=true;clearTimeout(late);late=setTimeout(()=>{own=works=false},3000);history.go(n)};
const push=k=>{try{history.pushState({yard:depth+1},'');depth++;keys[depth]=k}catch(e){works=false;console.warn('后退键接不上',e)}};
// 画面换了就记一层；在页面里自己点返回的，历史也跟着退掉，不留多余的
const sync=()=>{timer=0;if(!works||own)return;if(!Y.idle())return later();const k=key();
 if(!up()&&!over()){keys={[base]:k};if(depth>base)jump(base-depth);return}
 if(keys[depth]==null)keys[depth]=k;if(keys[depth]===k)return;for(let i=depth-1;i>base;i--)if(keys[i]===k)return jump(i-depth);
 push(k)};
const later=()=>{clearTimeout(timer);timer=setTimeout(sync,200)};
// 一离开首页就先记一层，不等换屏动画：点错了马上后退，也只退回首页
const seen=new MutationObserver(()=>{if(works&&!own&&depth===base&&(up()||over()))push(null);later()});
// 换屏还没完就按了后退：等换完再退
const goUp=()=>{if(over())Y.close();else if(!Y.idle())return setTimeout(goUp,50);else if(up())$('#back').click();later()};
addEventListener('popstate',e=>{const n=e.state?.yard||0,was=depth;depth=n;if(own){own=false;clearTimeout(late);return later()}
 if(n>was)return jump(was-n);
 goUp()});
// 刷新以后从首页开始，刷新前记的几层先退掉，免得后退要空按几下
Y.watchBack=()=>{keys={[base]:key()};if(depth>base)jump(base-depth);seen.observe(app,{attributes:true,attributeFilter:['data-view','data-dock']});seen.observe($('#back'),{attributes:true,attributeFilter:['hidden']});seen.observe(sheet,{attributes:true,attributeFilter:['class']});later()};
}
