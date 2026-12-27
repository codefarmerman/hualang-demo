{
// 开场：读回上次的进度，再把画面摆好
const Y=self.yard,{$,app}=Y;
(async()=>{const msg=await Y.restore();Y.faceMe();Y.start();
 if(Y.me().home)await Y.goHome();Y.guide();
 Y.mark();document.documentElement.dataset.ready='1';document.documentElement.dataset.saving='0';
 Y.watchBack();if(msg)Y.toast(msg);if(Y.kept)Y.tourBack();else Y.firstOpen()})();
// 页面开着过了零点：今天的车、标题和按钮、收工提醒都按新的一天算；有弹层开着就等它关了再换
let day=Y.today();setInterval(()=>{if(day===Y.today()||!Y.idle()||Y.app.dataset.view==='day'||$('#sheet').classList.contains('on'))return;day=Y.today();Y.ledger();Y.tally();if(Y.app.dataset.view==='home')Y.set(Y.car().st,1);if(Y.app.dataset.view==='post')Y.ui.refresh()},3e4);
if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname)))navigator.serviceWorker.register('sw.js').catch(e=>console.warn('离线功能没装上',e));
}
