{
// 只有卡车：小货车和中型货车。尺寸和车轮位置由渲染时的相机换算（pack.sh 写入）；ax 前后轴，r 轮子半径
const KGEO={"mid":{"frame":[[0.38,1.32],[7.7,5.3]],"hubs":[[-1.209829568862915,-0.47970330715179443],[2.631713032722473,0.6065806746482849]],"hubw":0.68,"r":0.47,"ax":[-2.22,2.42]}};
const KIND={truck:{img:'truck',bare:'empty',sh:'shadow',wheels:1},mid:{wait:.4,img:'mid-full',bare:'mid-empty',sh:'mid-sh'}};
for(const k in KIND)Object.assign(KIND[k],KGEO[k]);
const V={小货车:'truck',中型货车:'mid'};
// 卖货人全部虚构。tare 空车重，goods 这车货重（公斤）；card 是收款账户的户名，不是本人就付不了
const SELLERS=[
 {id:1,name:'王海',phone:'13800000001',plot:'东岭112亩',veh:'小货车',tare:1180,goods:380,idno:'4600**********2316',bank:'农业银行，尾号 3381',card:'王海'},
 {id:2,name:'符明',phone:'13900000002',plot:'南吕30亩',veh:'小货车',tare:1210,goods:420,idno:'4600**********0457',bank:'农商银行，尾号 7720',card:'符明'},
 {id:3,name:'陈建',phone:'13700000003',plot:'',veh:'中型货车',tare:1850,goods:960,tag:'陈记收购',type:'B',idno:'4600**********5582',bank:'建设银行，尾号 1046',card:'陈建'},
 {id:4,name:'吉文',phone:'13500000004',plot:'枫木15亩',veh:'小货车',tare:1240,goods:350,idno:'4600**********3309',bank:'邮储银行，尾号 6615',card:'吉小妹'},
 {id:5,name:'林春',phone:'13600000005',plot:'坡心8亩',veh:'小货车',tare:1195,goods:295,idno:'4600**********1178',bank:'农业银行，尾号 2093',card:'林春'},
 {id:6,name:'王秀英',phone:'13800000006',plot:'乌坡20亩',veh:'小货车',tare:1225,goods:365,idno:'4600**********6021',bank:'农商银行，尾号 5530',card:'王秀英'}
].map(s=>({type:'A',tag:'',...s,kind:V[s.veh]}));
const sel=id=>SELLERS.find(s=>s.id===id);
const arrive=(s,at,pic)=>({s,k:KIND[s.kind],kind:s.kind,at,pic,st:'wait',gross:s.tare+s.goods,tare:s.tare,d:null,t:null,half:''});
// 存进度时只记是谁的车，读回来再接上车型
const pack=({s,k,...c})=>({...c,sid:s.id}),unpack=({sid,...c})=>({...c,s:sel(sid),k:KIND[c.kind]});
self.yardCars={KIND,SELLERS,sel,arrive,pack,unpack};
}
