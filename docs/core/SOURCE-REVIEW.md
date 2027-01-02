# 从参考仓库到华榔的实现取舍

[返回优化方案](README.md) · [验收用例](ACCEPTANCE.md)

以下是对 11 个有实现代码的公开仓库的定向静态审阅，覆盖上轮 10 个主要项目和一个槟榔交易项目。每个链接固定到所读提交。按功能追踪从校验到写入、撤销或异常的相关路径，未搭建第三方运行环境。文中的风险示例是读代码后的推演，不代表在第三方项目中复现了故障。[ArecaTrade](https://github.com/chinmayi19/ArecaTrade/tree/dbfa17be5facbe2553ecca74d720198c1111a039) 该版本仅有 README，不作为实现依据。

## 1. MandiFlow 对到场与过磅的状态复查

[到场与质检](https://github.com/shiveshsaini/MandiFlow/blob/c78d29cdebb123b10bdb7f5a030acbd6ad37c507/src/services/procurementService.js#L83-L211) → [过磅和计价](https://github.com/shiveshsaini/MandiFlow/blob/c78d29cdebb123b10bdb7f5a030acbd6ad37c507/src/services/procurementService.js#L253-L318) → [付款](https://github.com/shiveshsaini/MandiFlow/blob/c78d29cdebb123b10bdb7f5a030acbd6ad37c507/src/services/procurementService.js#L360-L404)，共用 [PostgreSQL 事务包装](https://github.com/shiveshsaini/MandiFlow/blob/c78d29cdebb123b10bdb7f5a030acbd6ad37c507/src/db/postgres.js#L20-L32)。

质检记录写入前再次锁定预约记录，确认仍在已到场状态。称重要求皮重小于毛重，并在事务内检查站点及前序状态，写称重、待付款和新状态；失败由事务包装回滚。此处它用作物参考价直接计算应付。

**华榔取舍**　借鉴提交时重读前序状态。称重动作只生成磅单及在途交接，保留卖货人签字后再定价。角色页、演示路线都要通过同一套校验。现场操作先用内存版本号防陈旧草稿，服务端试运行再做并发事务。对应 D07、C01、C11。

## 2. RiceERP 的采购、加工、销售与撤销

先从 [路由注册](https://github.com/Aballe7/RiceERP/blob/147391a8144484b39314042fe12e709db646af92/backend/main.py#L25-L36) 确定实际加载的是 `backend/routes` 下的实现。[采购创建](https://github.com/Aballe7/RiceERP/blob/147391a8144484b39314042fe12e709db646af92/backend/routes/palay_buying.py#L238-L342) 校验净重与价格，能匹配原料时更新仓库余额、批次和流水。[加工创建](https://github.com/Aballe7/RiceERP/blob/147391a8144484b39314042fe12e709db646af92/backend/routes/milling.py#L189-L249) 先检查原料仓库存、产出商品、重量和目标仓，再[写工单、原料出库与逐项产出](https://github.com/Aballe7/RiceERP/blob/147391a8144484b39314042fe12e709db646af92/backend/routes/milling.py#L251-L334)。[收款登记](https://github.com/Aballe7/RiceERP/blob/147391a8144484b39314042fe12e709db646af92/backend/routes/sales.py#L474-L519) 比较订单余额，分为未付、部分和已付。

**值得避开的两点**　其加工动作随工单直接增加成品。华榔有选果人和仓管两次交接，故先记在途。其[撤销加工](https://github.com/Aballe7/RiceERP/blob/147391a8144484b39314042fe12e709db646af92/backend/routes/milling.py#L373-L429) 将产出库量下限设为零，冲回流水却按原产出全量写入。假设原产出 100 斤、已卖 70 斤，余额只有 30 斤。照搬会把余额变成 0，同时记 −100 斤。华榔应在恢复原料前一次检查全部下游，若已耗用则整单不动并返回依赖单号。对应 D03、D04、C05、C10。

## 3. FMC 的批次追溯与得率

- [完工入口](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/api/production.py#L319-L389) 读取已提交工单，校验数量、损耗和未完工余量，提交库存单后重新读取工单。带请求号时，[重试处理](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/api/idempotency.py#L16-L63) 比较操作标识和参数摘要，重复请求返回原结果，参数变更或原单已撤销则拒绝。无请求号会跳过该保护。
- [单据事件](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/hooks.py#L47-L60) 在提交及取消后触发[得率重算](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/production/yield_tracking.py#L37-L136)。计划与实际分别计算，副产品、过程损耗单列；计量单位不可比时返回原因，不把无口径的数量相加。计算函数不负责变更库存。
- [来源提取](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/production/genealogy.py#L43-L101) 过滤撤销流水和移入在制区的记录。已有批次明细包时仅读包明细，避免把父记录重复加一次。[在制品测试](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/tests/test_production_flow.py#L423-L450) 验证 60 kg 原料经中转后仅按 60 kg 消耗。[反查](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/production/genealogy.py#L243-L270) 用访问集合和深度限制阻止循环。
- [正查发货](https://github.com/irfanzahoor/fmc/blob/498aee75f671d58c14085e160b3deee491dbf2ff/food_manufacturing/production/genealogy.py#L275-L325) 按发货单汇总匹配到的库存行，保留退货标记。命中多批次共用的一行时，不能据此断言每个来源批次都发出了整行重量。

**华榔取舍**　先明确业务动作，再计算影响。青果从库发至在途不算一次投料，班长签收时才归入炉次。多炉多次选果要保存来源行 ID，按炉次唯一投料计算。未知占比时只展示可关联批次，禁止伪造精确归属。`clearpt` 只能核对已完工组并保存快照，不得重新记库存。对应 D16、C03–C05、C11。

## 4. jshERP 的批次选择与出库复核

[选择器](https://github.com/jishenghua/jshERP/blob/f3ddf33419d7b012e3024dab53a075e0175d71f5/jshERP-web/src/components/jeecgbiz/modal/JSelectBatchModal.vue#L131-L159) 传仓库与商品条码，编辑时附明细 ID。[控制器](https://github.com/jishenghua/jshERP/blob/f3ddf33419d7b012e3024dab53a075e0175d71f5/jshERP-boot/src/main/java/com/jsh/erp/controller/DepotItemController.java#L1097-L1118) 解析原单号和审核配置，[查询](https://github.com/jishenghua/jshERP/blob/f3ddf33419d7b012e3024dab53a075e0175d71f5/jshERP-boot/src/main/resources/mapper_xml/DepotItemMapperEx.xml#L1027-L1063) 以入正出负计算基本数量，支持排除原单，仅展示正余额候选。服务层再[按单位转换](https://github.com/jishenghua/jshERP/blob/f3ddf33419d7b012e3024dab53a075e0175d71f5/jshERP-boot/src/main/java/com/jsh/erp/service/DepotItemService.java#L1439-L1483)。[出库保存](https://github.com/jishenghua/jshERP/blob/f3ddf33419d7b012e3024dab53a075e0175d71f5/jshERP-boot/src/main/java/com/jsh/erp/service/DepotItemService.java#L659-L689) 对有批号的商品查询对应批号库存；[库存复核方法](https://github.com/jishenghua/jshERP/blob/f3ddf33419d7b012e3024dab53a075e0175d71f5/jshERP-boot/src/main/java/com/jsh/erp/service/DepotItemService.java#L1631-L1657) 在不足时报告单号和货品信息。

**华榔取舍**　选择器按厂、仓、库位、等级、批次显示可用袋和斤。自动配货仍按实际入库时间先进先出，不照搬按有效期排序。候选列表可以隐藏空批，盘点和异常报告必须能看到负值。提交按批次汇总同单所有配货行，再与最新余额比较，不能让两行各自通过却合计超发。对应 D02、C06、C12。

## 5. OCA 负库存模块的约束范围

[stock.quant 约束](https://github.com/OCA/stock-logistics-workflow/blob/19a6d98b2fe6d3e94a06b7939d4172bf20d16628/stock_no_negative/models/stock_quant.py#L13-L57) 以计量精度比较库存与零，检查可库存商品、内部库位和在途库位，并考虑商品、类别、库位及上下文配置。错误信息可带出批号、位置和负数。

**华榔取舍**　这是扩展模块的能力。华榔预检时同时试算克数和整数袋，保存时复核，不引入跳过负库存的配置。A-01 剩 1 袋却为 −54 斤，即使其他库位还有余量，也要阻止本次发货。提示应包含原值、本次值、余量及返回改配入口。对应 D02、C12。

## 6. Odoo 的欠交与盘点

- [发货确认](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_picking.py#L1450-L1480) 跳过已完成的单据，调用[欠交检查](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_picking.py#L1585-L1598)。按策略选择是否询问。[确认向导](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/wizard/stock_backorder_confirmation.py#L39-L74) 携带选择回到确认入口；跳过再次询问不等于跳过库存完成。保留欠交时，[移动行拆量](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_move.py#L2342-L2358) 将需求减实际量后换算到目标单位，[后续拣货单](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_picking.py#L1615-L1654) 关联原单。实际扣减和入账发生在[来源与目标位置的移动](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_move_line.py#L715-L729)。
- [盘点差异与过期检查](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_quant.py#L186-L208) 比较盘点时账面量和当前量。[应用盘点](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_quant.py#L441-L458) 遇到冲突先返回复核入口；通过后[按差异方向生成库存移动](https://github.com/odoo/odoo/blob/42484aa531e80654db7f0a08953fbfb81bfd5c0d/addons/stock/models/stock_quant.py#L1004-L1038)。

**华榔取舍**　保留原销售指令，在原等级行维护剩余即可，无需新建复杂的拣货单体系。按袋管理履约，按实重扣库，按验收净斤计价。盘点若账面已变，不能把旧实盘数覆盖到新余额。对应 D11、C06–C09、C12。

## 7. OCA 仓库模块的盘点任务

[仓库规则](https://github.com/OCA/stock-logistics-warehouse/blob/6cf08a1b6f8a4a72387bf61b20e44abc1282c8bd/stock_cycle_count/models/stock_warehouse.py#L81-L149) 汇集各库位建议日期，优先最早日期，检查同库位是否已有草稿；[盘点确认](https://github.com/OCA/stock-logistics-warehouse/blob/6cf08a1b6f8a4a72387bf61b20e44abc1282c8bd/stock_cycle_count/models/stock_cycle_count.py#L80-L115) 要求草稿状态，之后创建关联的库存调整记录。

**华榔取舍**　先做按库位发起的人工盘点，同厂同库位有未处理任务时继续原任务。任务创建不修改库存，复核通过才记差额。周期排程、周转率规则暂缓。对应 D04、C09。

## 8. ERPNext 的收付款和未结余额

[付款校验](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_entry/payment_entry.py#L203-L234) 区分往来方、单据、金额与分配。先查[重复引用](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_entry/payment_entry.py#L450-L461)，再[按最新余额复核](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_entry/payment_entry.py#L548-L644)，按原单累计各分配行并检查精度。[已分配与未分配金额](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_entry/payment_entry.py#L1333-L1368) 分别计算。[提交](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_entry/payment_entry.py#L307-L327) 检查差异后记账，[取消](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_entry/payment_entry.py#L414-L448) 走取消路径。[付款流水更新](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/doctype/payment_ledger_entry/payment_ledger_entry.py#L160-L178) 在适用条件下触发[按单据重新计算未结额](https://github.com/frappe/erpnext/blob/c3556b30a5f3d3a5f2e913355e2f06546055847c/erpnext/accounts/utils.py#L2355-L2408)。

**华榔取舍**　付款批次仅组织单据，银行回单记录一次资金事实，核销行决定哪些欠款被清偿。部分核销、暂未分配和录错待核对是不同情况。撤销错误的分配只恢复对应未结额，不可同步撤销一笔真实银行付款。仅纠正误录的收付凭证才做反向记录。当前不移植多币种、税务或总账。对应 D15、C02、C08、C11。

## 9–11. 查过实现、本轮不引入的功能

| 参考项目与实际路径 | 对范围的影响 |
|---|---|
| [WeighBridge 串口读数](https://github.com/rpajany/new-weightbridge-app/blob/6cb7963ed50c2c249c158805f7911b908a02b1eb/backend/services/serialService.js#L142-L188) 与[毛皮重记录](https://github.com/rpajany/new-weightbridge-app/blob/6cb7963ed50c2c249c158805f7911b908a02b1eb/backend/routes/bills.js#L89-L168) | 有模拟读数、稳定值缓冲和手工来源。当前只保留“示例／手录／预置”来源，设备接入推迟。不能让示例值无提示进入未来正式台账。 |
| [CoffeeEcon 费用和保本价](https://github.com/TechnoServe/CoffeeEcon-App-ET/blob/797d1759f9b0ecebd21c4568ee826c5d1f0b7599/lib/app/Pages/calculator/controllers/advanced_calculator_controller.dart#L686-L761) | 使用采购、人工、燃料、费用和换算比例建立估算。华榔当前还没有完整费用单与分摊依据，先报实际数量及应收付。 |
| [槟榔买卖入口](https://github.com/Shashank634/Arecanut-Management-System/blob/fb98af4787124a240166fc3e954a344dc35282c6/buy.php#L617-L666) 与[订单处理](https://github.com/Shashank634/Arecanut-Management-System/blob/fb98af4787124a240166fc3e954a344dc35282c6/process_order.php#L5-L41) | 按品种展示买卖单价，提交订单即增减品种总量。华榔保留报价参考，库存只由交接与出库等有效事件改变。 |

## 审阅边界

以上是对指定版本相关函数的分析。设计依据与华榔拟采用的规则分开列明。未复制第三方实现，交付不包含第三方依赖。业务交易、真实设备、并发和部署效果仍须在各自环境验证。
