{
// 账号：各人只看各人的，一个账号只管一个厂，厂长两个厂都能看
const Y=self.yard;
// sign：在哪种单据上签字，没有的不用留签名。price：看得到哪些价格。home：登录后先看哪一页
Y.people={
 scale:{n:'林小东',r:'地磅员',does:'登记、过磅、录扣杂、收工',price:'看不到',sign:'过磅确认单'},
 kiln:{n:'王大成',r:'生产班长',does:'选生产线进料、出料称重',price:'看不到',sign:'干果入库单',home:'prod'},
 wh:{n:'李建国',r:'干果仓管',does:'签收入库、装车过磅',price:'看不到',sign:'干果入库单',home:'store'},
 sale:{n:'许晓燕',r:'销售',does:'开销售单、登记客户验收',price:'只看销售的',sign:'销售出库单',home:'sale'},
 cash:{n:'黄小丽',r:'出纳',does:'截单、付款、录回单、收工',price:'只看收购的',home:'cash'},
 acct:{n:'吴静',r:'会计',does:'打印附件、回填发票号',price:'都能看',home:'docs'},
 boss:{n:'郑文海',r:'厂长',does:'定收购价、签字、看所有岗位',price:'都能看',sign:'收购结算单',home:'boss'}};
// 演示用：一个人把流程走完，每一步都能办，单据上签的还是各岗位的名字
const ALL={n:'全部岗位',r:'演示用',does:'一个人把流程走完',price:'都能看',home:'hub'};
const ENT=['一厂','二厂'];
let me='scale',ent=0;
Y.ENT=ENT;Y.entName=()=>ENT[ent];Y.entFull=(e=ent)=>`示例槟榔${ENT[e]}`;
const card=k=>k==='all'?ALL:Y.people[k];
Y.me=()=>({k:me,...card(me),ent,at:ENT[ent]+card(me).r});Y.card=card;
Y.is=(...ks)=>me==='all'||ks.includes(me);
// 只有厂长和“全部岗位”能在两个厂之间切
Y.bothEnts=()=>me==='all'||me==='boss';
Y.setMe=(k,e=ent)=>{me=k;ent=e};
// 钱只给用得着的人看：收购的给厂长、出纳、会计，销售的给销售、厂长、会计
Y.HID='本账号不显示';Y.seeBuy=()=>Y.is('boss','cash','acct');Y.seeSale=()=>Y.is('sale','boss','acct');
Y.part('who',()=>({me,ent}),v=>{if(!(v.me==='all'||Y.people[v.me])||!ENT[v.ent])throw Error('账号不对');me=v.me;ent=v.ent});
}
