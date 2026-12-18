# 地磅直读、抓拍锁数与磅单交叉核对

[核心方案](README.md) · [端到端验收](ACCEPTANCE.md) · [源码审阅](SOURCE-REVIEW.md)

**建议采纳，分两步做。** 本轮在现有称重页建立“原始凭证 → 确认锁定 → 差异复核 → 更正留痕”。后续在磅房电脑试点设备采集。手机保留到场、确认与人工补录入口，不能假设每部手机都能访问地磅串口。已有地磅软件能导出正式磅单或提供只读接口时，先评估复用，避免两个程序争用串口。

## 查到的能力与限制

| 组件 | 已核对的公开实现 | 采用边界 |
|---|---|---|
| [serial-nci-scale 连接与协议](https://github.com/chris-rudmin/serial-nci-scale/blob/5371e21e4abb885f71a1341804a266d5139f250d/src/serial-nci-scale.js#L28-L61) · [状态位](https://github.com/chris-rudmin/serial-nci-scale/blob/5371e21e4abb885f71a1341804a266d5139f250d/src/serial-nci-scale.js#L97-L111) · [解析与事件](https://github.com/chris-rudmin/serial-nci-scale/blob/5371e21e4abb885f71a1341804a266d5139f250d/src/serial-nci-scale.js#L136-L169) | 通过 Web Serial 打开端口。实现特定 NCI 报文，按状态位解析稳定、超/欠量程和仪表错误。`settled` 还要求重量不同于上次稳定值。 | 只有仪表协议匹配才能复用思路。不能将 `settled` 直接绑定“生成磅单”。车次不同但同重时可能漏记。超量程与稳定是不同标志。 |
| [PortFlow 浏览器端](https://github.com/hamdyelbatal122/PortFlow/blob/ed54290802775711e8871c731f373683f6e61ab3/resources/js/portflow-serial.js#L224-L316) · [RS-232 驱动](https://github.com/hamdyelbatal122/PortFlow/blob/ed54290802775711e8871c731f373683f6e61ab3/src/Infrastructure/Drivers/Rs232Driver.php#L47-L76) · [分段测试](https://github.com/hamdyelbatal122/PortFlow/blob/ed54290802775711e8871c731f373683f6e61ab3/tests/Unit/Rs232DriverTest.php#L68-L84) | 前端打开串口并传输数据块。PHP 驱动缓存不完整记录，按终止符分帧，再按分号分列，第一列放入重量字段。 | 可借鉴重连、跨块拼接和设备适配。不能用首列字符串替代现场仪表协议的单位、正负号、稳定和错误判定。无需为 Demo 引入 Laravel。 |
| [OmniBridge 范围](https://github.com/dpadrino/omnibridge-pos-demo/blob/bddea9a03acb292ad9e73e3e93d4a143915123c4/README.md#L7-L10) · [接口定义](https://github.com/dpadrino/omnibridge-pos-demo/blob/bddea9a03acb292ad9e73e3e93d4a143915123c4/docs/openapi.yaml#L1538-L1572) · [硬件说明](https://github.com/dpadrino/omnibridge-pos-demo/blob/bddea9a03acb292ad9e73e3e93d4a143915123c4/docs/HARDWARE_COMPATIBILITY_MATRIX.md#L13-L25) · [调用示例测试](https://github.com/dpadrino/omnibridge-pos-demo/blob/bddea9a03acb292ad9e73e3e93d4a143915123c4/scripts/consumer_contract.test.mjs#L35-L50) | 公开资料有本机 HTTP 接口、示例和分发脚本。Rust 核心未公开。该版本契约明确，物理读数在具体协议和型号未验证前返回 `is_stable=false`，模拟模式可设置。 | 可借鉴本地网关隔离硬件。不能据此宣称已验证稳定取数、摄像头或扫码枪。未运行其二进制，未审阅私有实现。实际选型另查[评估版限制](https://github.com/dpadrino/omnibridge-pos-demo/blob/bddea9a03acb292ad9e73e3e93d4a143915123c4/README.md#L104-L109)。 |
| [PaddleOCR 调用入口](https://github.com/PaddlePaddle/PaddleOCR/blob/5cf92330404ea5860077b488557bdce2268e980e/paddleocr/_pipelines/ocr.py#L179-L236) · [PaddleX 检测与识别](https://github.com/PaddlePaddle/PaddleX/blob/3ea596013bb90ae001ee4aa706814559a3432e3e/paddlex/inference/pipelines/ocr/pipeline.py#L466-L503) · [结果定义](https://github.com/PaddlePaddle/PaddleOCR/blob/5cf92330404ea5860077b488557bdce2268e980e/docs/version3.x/pipeline_usage/OCR.md#L1857-L1860) | 通用管线把识别交给 PaddleX，按置信度过滤，返回文字、分数和位置框。另查阅了[可选文档问答接口](https://github.com/PaddlePaddle/PaddleOCR/blob/5cf92330404ea5860077b488557bdce2268e980e/paddleocr/_pipelines/pp_chatocrv4_doc.py#L229-L277)。 | 先做磅单版式、标签和单位对应。整车照还需定位或裁剪车牌区域，再识别和校验。上述接口没有证明现场准确率。PaddleX 为单独审阅的版本，未联调依赖。 |

**浏览器前提。** [MDN Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API) 标记为受限可用，需要安全上下文。[首次选择端口](https://developer.mozilla.org/en-US/docs/Web/API/Serial/requestPort) 需用户操作触发。优先用[受支持的桌面 Chrome](https://developer.chrome.com/docs/capabilities/serial)做试验。手机和不支持的浏览器显示替代路径。持续无人值守、多个终端共用、摄像头联动等需求优先评估磅房本地采集服务。

## 本次做过的离线验证

读取固定提交 `5371e21` 的 `src/serial-nci-scale.js`，在 Node.js 中保留类与解析逻辑，去掉浏览器导出、兼容层导入及环境探测。向同一实例的 `responseBuffer` 写入构造帧并调用 `flushResponseBuffer()`，监听 `weight` 与 `settled`。帧为 LF、六位 ASCII 数字、kg、CR、两个状态字节、ETX。下表按顺序执行，未连接实际硬件。

| 输入 | 观察结果 | 华榔必须验证 |
|---|---|---|
| 001710，状态 0 和 0，先送前 5 字节再补齐 | 半帧无事件，完整帧有重量与稳定事件 | 完整且有效才允许候选读数 |
| 再送相同 001710，状态 0 和 0 | 有重量事件，无新的稳定事件 | 新车同重也能留证，同一操作重传不重复记账 |
| 001210，状态 1 和 0 | 不稳定，无稳定事件 | 不允许锁数 |
| 001210，状态 0 和 2 | 同时出现稳定和超量程，仍发出稳定事件 | 任何故障标志优先拦截，不允许自动确认 |

这是对特定解析器的模拟验证，不表示真实仪表一定产生上述状态组合。未做现场直读、摄像头同步或 OCR 识别率测试。

## 当前 Demo 应实现的最小流程

1. **到场绑定**。一次到场生成一个车次 ID，关联工厂、卖货人和车货照。车牌可录，未挂牌车辆用现场车次标识。车牌与重量都不作为唯一键。现有外部纸磅单号和内部车次号分别保存，串口有读数不代表有磅单号。
2. **称重确认**。保留一页录毛重、皮重和磅单照。区分手录、预置皮重、演示样例。展示原值、单位、来源、时间、经办人。空白、非数值、错单位、毛重不大于皮重都拒绝。提交时冻结快照，签字引用该版本。样例只在演示上下文生效。现有“用示例照片”可在沙盒走通完整演示，不能显示为设备实拍。
3. **原值保护**。确认前草稿可改，确认后原值只读。需要更正必须保留旧版、原因、操作者及时间。已确认重量发生变化要重新确认，原签字不得移用。有已签收、定价或核销等下游时先显示受影响单号，禁止原地改写。
4. **差异复核**。当前只提供手动“标记待复核”和显式的模拟差异用例。显示原图和录入值，老板“需要关注”列出未处理项，能回到对应磅单。复核人、意见和时间留痕，处理后保留历史。未接入 OCR 时显示“未识别”，不得显示“机器核对通过”。
5. **影响范围**。明显冲突、设备故障值或单据串车不得直接确认。对已经实际交货、仅凭证待核的单据保留实物流转标记，暂停新增结算与付款，避免账外货物。已付款后收到迟到的差异提示，生成复核记录，不自动撤销付款。

前端只读只能减少误操作。正式系统需把采集原始值与人工录入值分开保存，限制修改权限，保留审计记录，由不同岗位复核例外。网页上的“锁定”不能证明来源真实，也不能单独防止串通。

## 后续现场试点，不并入本轮开发

**输入清单**　仪表厂牌、型号、接口类型、通讯协议、串口参数、输出模式、稳定标志、分度值、正常和异常原始报文；磅房电脑与现有软件、磅单号来源、摄像头触发能力、脱敏票样及车头样图。未确认协议前不对仪表发送置零、写入或控制指令。

**两次过磅**　按车次分别建立毛重和皮重采集事件。设备 ID、采集会话、事件 ID、采集时间、原始帧、单位、重量、状态、图片引用与抓拍时间共同保存。只接受当前会话的新鲜读数。重连清空候选和陈旧缓存。稳定、量程、单位、错误状态须同时检查。每次抓拍用事件 ID 关联，不按“最后上传的照片”猜测。抓拍失败或超时保留异常，补拍不能覆盖原记录。

**OCR 对照**　先取磅单全图，按标签附近的位置提取流水号、毛重、皮重、净重、单位和票面车牌。车头图用于独立核对车牌。逐字段保存原文、区域、分数和规范化值。编号保留前导零，重量先换算再比较；没有净重字段时不强推。高可信冲突标红，低可信或缺字段标黄，均不自动覆写。把同一个识别值回填再与自身比较不能算独立核验。阈值用本厂脱敏样本按字段评估后确定，并记录误报和漏报。

**试点验收**　重放半帧、粘包、同重两车、断线重连、错单位、过期读数、故障位、重复消息、照片迟到、跨车错绑、纸票反光、模糊车牌及净重不符。先并行比对原有磅单，分别统计错绑、漏单、重复入账和字段识别差异，完成现场确认后再决定是否自动采用。真实图片、车牌和银行回单不得写进公开示例仓库。
