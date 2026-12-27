{
// 开场数据，全部虚构。收购单价按每斤 10～40 元的常见行情编；干果售价按每斤 80～200 元，好等级贵、次等级便宜。今天的事按“现在往前推”排，不会排到昨天去；以前的事按固定钟点
const Y=self.yard,{iso,shift,at}=Y,{sel}=self.yardCars,H=36e5,M=6e4;
Y.seed=()=>{
 const now=Date.now(),day=iso(now),mid=at(day,'00:00'),room=Math.max(0,now-mid-M),ENT=['S1','S2'];
 // 今天最早的一件事在 5 个小时以前；刚过零点打开时按比例挤进今天
 const ago=min=>Math.max(mid,Math.round(now-min*M*Math.min(1,room/(300*M)))),old=(n,c)=>at(shift(day,-n),c),ymd=t=>iso(t).replace(/-/g,'');
 const sg=(k,t)=>({k,n:Y.people[k].n,t}),src=(...a)=>a.map(([sid,jin,n=1])=>({name:sel(sid).name,jin,n}));
 const id=(e,k,t,n)=>`${ENT[e]}-${k}-${ymd(t)}-${String(n).padStart(3,'0')}`;
 // 过磅单：谁、磅单号、什么时候、毛重、扣杂、进几号线。单价按天定，不记在车上
 const ticket=(e,i,sid,no,t,gross,pct,line,preset)=>{const s=sel(sid),net=gross-s.tare,jin=Math.round(net*(1-pct/100)*20+1e-6)/10;
  return{id:id(e,'QG',t,i),no:String(no).padStart(7,'0'),sid,name:s.name,plot:s.plot||'收购商',type:s.type,d:iso(t),at:t,gross,tare:s.tare,net,pct,jin,cut:Math.round((net*2-jin)*10)/10,by:pct?'符德安':'',preset:!!preset,hand:false,batch:'',line:line||0,jx:line?{id:id(e,'JX',t,i),at:t+5*M>now?now:t+5*M,by:sg('kiln',t+5*M)}:null,sig:{n:s.name,img:`sig-s${sid}.webp`,t},ws:sg('scale',t),pics:{}}};
 const run=(k,h,...a)=>({k,st:'run',ts:now-h*H,src:src(...a)}),idle=k=>({k,st:'idle',ts:0,src:[]});
 const load=(k,ts)=>({k,st:'load',ts:0,src:ts.filter(t=>t.line===k).map(t=>({no:t.no,name:t.name,jin:t.jin,n:1}))});
 // 出料的一批：哪条线、入料出料各多少、几天前出的、签没签
 const batch=(e,n,line,ld,jin,days,o,r,srcs,boss)=>{const t=old(days,o),rt=old(days,r);return{id:id(e,'RK',t,n),line,load:ld,jin,srcs,at:t,st:'in',rat:rt,from:sg('kiln',t),to:sg('wh',rt),...(boss?{boss:rt+9*H,by:sg('boss',rt+9*H)}:{})}};
 const lot=(x,left=x.jin)=>({id:x.id,line:x.line,load:x.load,jin:x.jin,left,at:x.rat,out:x.at,srcs:x.srcs});
 const logs=(ts,extra=[])=>[...ts.filter(t=>t.jx).map(t=>({at:t.jx.at,id:t.jx.id,k:'进线',x:`${t.name} ${Y.f1(t.jin)} 斤，进 ${t.line}号线`})),...extra].sort((a,b)=>b.at-a.at);
 const base=(e,no0,out,tickets,rest)=>({ent:ENT[e],no0,out,tickets,voids:[],open:{[day]:{green:0,dry:Math.round(rest.lots.reduce((n,l)=>n+l.left,0)*10)/10}},packs:{},prices:{},audit:{},drafts:{},flog:tickets.filter(t=>t.jx).map(t=>({no:t.no,k:t.line,jin:t.jin,at:t.jx.at})),...rest});

 // 一厂
 const T=[ticket(0,6,5,13126,ago(12),1340,0),ticket(0,5,4,13125,ago(49),1430,0),ticket(0,4,3,13124,ago(85),3020,1),ticket(0,3,1,13123,ago(128),1340,0,2),ticket(0,2,2,13122,ago(163),1680,2,2),ticket(0,1,1,13121,ago(198),1325,0,2,1)];
 // 昨天的两车收了工，价还没定：收购价没有规定哪天前要定
 const V=[ticket(0,2,2,13120,old(1,'09:40'),1655,0,7),ticket(0,1,6,13119,old(1,'08:15'),1350,0,7)];
 // 前天的车：都进了 7号线，傍晚定的价，王海的两车已经付了，收过工
 const yd=shift(day,-1),bd=shift(day,-2),YP=18,fk=id(0,'FK',old(2,'18:10'),1),W=[ticket(0,5,4,13118,old(2,'09:20'),1415,0,7),ticket(0,4,2,13117,old(2,'08:35'),1640,1,7),ticket(0,3,3,13116,old(2,'07:50'),2900,1,7),ticket(0,2,1,13115,old(2,'07:05'),1360,0,7),ticket(0,1,1,13114,old(2,'06:25'),1345,0,7)].map(t=>t.sid===1?{...t,batch:fk}:t);
 const mine=W.filter(t=>t.batch),owe=Math.round(mine.reduce((n,t)=>n+t.jin,0)*YP*100)/100;
 const wp={id:fk,sid:1,name:'王海',nos:mine.map(t=>t.no),amt:owe,st:'paid',got:owe,d:bd,n:1,cut:old(2,'17:55'),at:old(2,'18:10'),photo:'sample',inv:''};
 // 收工时的状况，写法和收工检查里的 mark 一样，不然一打开就显示附件包过期
 const pack=(ts,p,n,pays,x)=>({n:ts.length,jin:Math.round(ts.reduce((n,t)=>n+t.jin,0)*10)/10,voids:0,odd:0,at:old(n,'18:30'),by:Y.people.scale.n,mark:JSON.stringify([[],ts.map(t=>[t.no,p,!!t.batch,t.batch]),[],pays]),...x});
 const A=batch(0,1,6,5160,1284,4,'14:40','15:20',src([1,900,3],[2,1840,2],[3,2420]),1),B=batch(0,1,4,4712.5,1150,2,'09:30','10:05',src([5,560,2],[2,1790,2],[3,2362.5]),1),C=batch(0,1,8,5694,1306,1,'08:55','09:40',src([1,1180,4],[4,380],[3,4134]));
 const way={id:id(0,'RK',now,1),line:3,load:5210.4,jin:1198,srcs:src([1,590,2],[2,1820,2],[3,2800.4]),at:ago(72),st:'way',from:sg('kiln',ago(72))};
 const pickOf=(line,days,jin,ld,srcs)=>({line,id:id(0,'RK',old(days,'10:00'),1),jin,at:old(days,'10:20'),out:old(days,'10:00'),load:ld,srcs});
 const s1=base(0,13113,5031,[...T,...V,...W],{
  prices:{[bd]:{p:YP,by:sg('boss',old(2,'17:40')),was:[]}},packs:{[bd]:[pack(W,YP,2,[[fk,'paid',owe]],{paid:1,unpaid:3,wait:0})],[yd]:[pack(V,0,1,[],{paid:0,unpaid:0,wait:V.length})]},
  lines:[run(1,86.4,[1,2140,6],[3,2486.4],[5,610,2]),load(2,T),idle(3),run(4,51,[3,3120.8],[2,1284]),run(5,27,[6,980,3],[3,3655.2]),run(6,70,[2,1730.6,2],[4,1405,4],[3,1902]),{k:7,st:'run',ts:now-9.5*H,src:[...V,...W].map(t=>({no:t.no,name:t.name,jin:t.jin,n:1}))},idle(8)],
  dry:[way,C,B,A],lots:[lot(A,742),lot(B),lot(C)],
  orders:[{id:id(0,'XS',now,1),cust:'湘潭某食品厂',items:[{g:'中条1',jin:600,p:150},{g:'优4',jin:400,p:130}],at:ago(126),by:sg('sale',ago(126))}],
  ships:[{id:id(0,'CK',old(1,'16:40'),1),xs:id(0,'XS',old(1,'15:00'),1),cust:'湖南某食品厂',items:[{g:'白上',jin:500,p:180},{g:'三开',jin:700,p:110}],empty:8200,full:8801.5,net:1203,plate:'湘A·示例11',driver:'刘师傅',sig:{n:'刘师傅',img:'sig-d1.webp',t:old(1,'16:40')},no:5030,at:old(1,'16:40'),st:'way',sale:sg('sale',old(1,'15:00')),wh:sg('wh',old(1,'16:40')),picks:[pickOf(2,7,661,6450,src([1,1500,5],[2,2750,3],[3,2200])),{line:A.line,id:A.id,jin:542,at:A.rat,out:A.at,load:A.load,srcs:A.srcs}]},
   {id:id(0,'CK',old(4,'11:10'),1),xs:id(0,'XS',old(4,'09:00'),1),cust:'广东某商贸行',items:[{g:'泡果',jin:460,p:85}],empty:8200,full:8430.5,net:461,plate:'粤B·示例08',driver:'陈师傅',sig:{n:'陈师傅',img:'sig-d2.webp',t:old(4,'11:10')},no:5029,at:old(4,'11:10'),st:'ok',cut:3,okAt:old(2,'10:30'),photo:'sample',boss:old(4,'18:20'),by:sg('boss',old(4,'18:20')),sale:sg('sale',old(4,'09:00')),wh:sg('wh',old(4,'11:10')),picks:[pickOf(5,8,461,3950,src([5,560,2],[2,1790,2],[3,1600]))]}],
  pays:[wp],
  log:logs([...T,...V,...W],[{at:way.at,id:way.id,k:'出料',x:`3号线出料 1,198 斤，入料 5,210.4 斤`}])});
 // 二厂
 const T2=[ticket(1,2,2,2050,ago(64),1720,1),ticket(1,1,6,2049,ago(149),1370,0,2)];
 const D=batch(1,1,5,3440,860,6,'10:10','10:40',src([6,1010,3],[2,900],[3,1530]),1),E=batch(1,1,6,3620,905,4,'09:20','09:50',src([6,700,2],[3,2920]),1),G=batch(1,1,7,3360,840,2,'15:00','15:30',src([2,1840,2],[3,1520]),1);
 const s2=base(1,2048,813,T2,{
  lines:[run(1,60,[3,2220],[2,1000],[6,380]),load(2,T2),run(3,85,[3,2100],[2,1020],[6,380]),run(4,31,[3,2060],[6,420]),idle(5),idle(6),idle(7),idle(8)],
  dry:[G,E,D],lots:[lot(D),lot(E),lot(G)],
  orders:[{id:id(1,'XS',now,1),cust:'湖南某食品厂',items:[{g:'白上',jin:700,p:180}],at:ago(110),by:sg('sale',ago(110))}],ships:[],pays:[],log:logs(T2)});
 return[s1,s2]};
// 已经登记到场、还没过磅的车
Y.seedCars=()=>{const {arrive}=self.yardCars,now=Date.now(),t=Math.max(at(iso(now),'00:00'),now-6*M);return[[arrive(sel(2),t,'')],[arrive(sel(3),t,'')]]};
}
