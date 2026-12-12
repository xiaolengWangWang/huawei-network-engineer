# 华为数通课程设计与知识来源

## 一份报表的三次故障

一次报表上传可以沿三条路径学习。第一次请学员画出报文的去路和回路。第二次给出邻居状态和路由表，要求指出证据在哪一步中断。第三次改变报文大小，要求用一对临界样本检验解释。三个场景共用业务目标，各有独立的拓扑和已知条件。

| 场景 | 学员先回答 | 实验交付 | 进入课程 |
| --- | --- | --- | --- |
| 总部搬工位 | 请求已到达服务器，为什么连接仍超时？ | 写出应答的第一跳，对照网关地址与 ARP 请求，记录修复前后差异 | [跨楼层转发](../curriculum/hcia/office-vlan.md) |
| 分支改用动态路由 | 已经 Full，哪台路由器还可能缺回程？ | 把同一前缀在发布端、LSDB、路由表和转发表中的状态列成一行 | [分支选路](../curriculum/hcip/branch-routing.md) |
| 服务器迁至异地 | 登录成功，上传为什么卡住？ | 固定隧道端点与路径，提交通过和失败时的内外层 IP 长度，并复验文件完整性 | [数据中心互联](../curriculum/hcie/dc-fabric.md) |

从[课程地图](course-map.md)按章选课，或从[故障索引](troubleshooting-index.md)进入已知现象。课程主级别表示综合任务的难度。每章包含原理、示例、能观察的证据和延伸短课。学员可从高阶任务返回基础概念，例如从 VXLAN 包长回到[接口 MTU 计量](../HCIA/lessons/mtu.md)。

## 知识点从哪里来

仓库的三级课程目录有 49、90、90 个入口。HCIA 的 OSPF 邻接课存放在 [guides/ospf-neighbor.md](ospf-neighbor.md)。同名短课用完整路径区分，例如 [HCIA 的 DHCP Snooping](../HCIA/lessons/dhcp-snooping.md) 与 [HCIP 的 DHCP Snooping](../HCIP/lessons/dhcp-snooping.md)。每个入口在新地图中有一个主归属，便于复习时定位。

选课、按章阅读、实验考核和错题回看采用本地流程。[校企桥课程页](https://www.xiaoqiqiao.com/new_yun/index.html#/Course) 已核对[四门课的章节目录与作业标题](xqq.md)，课件正文尚未核对。下表用华为公开的三个 V1.0 大纲检查知识范围。主课、任务和练习按仓库目标编写，等级之间允许复用，表中标注了适合继续扩充的实训。

### HCIA · 建立基本连通

依据华为 [HCIA-Datacom V1.0 考试大纲](https://apigw-04.huawei.com/api/talentcommon/servlet/ignoreDownload?X-HW-ID=com.huawei.prm.talent&attachmentMask=oFT8LPD2uDv6XA0m68vMfA%3D%3D&attachmentType=AttachmentTalent&dlType=Attachment&verify=RhOf84p73pmHWtETn8v+7kH9E2NELu9+IE477NwCeo8%3D&x-appId=com.huawei.prm.talent&x-subAppId=talent_ubms_msa) 第 1–3 页，按以下任务组织基础知识。

| 主题 | 在课程中如何使用 | 学员要能说明 |
| --- | --- | --- |
| 分层与报文 | 第一个包 / 端口号与长度 | 两端地址、端口与每一跳的 MAC 如何对应 |
| IP 互联 | 子网判断 → 分支选路 | 下一跳是否可达，静态路由切换到 OSPF 后如何复查 |
| 交换 | 跨楼层转发 | 标签在哪些端口出现，备用链路为什么暂时不转发 |
| 访问控制 | 无线接入 / 出口与管理 | 匹配转换的条件与授权范围各自管什么 |
| 地址与服务 | 无线接入 / 地址租约 | 地址、网关、DNS 分别如何取得与验证 |
| WLAN | 无线接入 / 无线与广域出口 | 区分终端关联、AP 上线与业务访问 |
| 广域接入 | PPPoE 短课 | 分别记录会话与地址获取的状态 |
| 网络运维 | 巡检 / 采集基线 | 从两次有效计数计算速率 |
| IPv6 | IPv6 接入短课与实验 09 | 用地址、邻居和路由解释双栈差异 |
| 自动化启蒙 | SDN 短课 → 巡检 | 说明数据来源与模型字段，后续可增加 Python 采集练习 |

### HCIP · 解释路径为何改变

按华为 [HCIP-Datacom-Core Technology V1.0 考试大纲](https://apigw-04.huawei.com/api/talentcommon/servlet/ignoreDownload?X-HW-ID=com.huawei.prm.talent&attachmentMask=L0315NK4Qaj5cyYdJ+9wtg%3D%3D&attachmentType=AttachmentTalent&dlType=Attachment&env=&verify=l7GHua%2FUZtMgjQCGB+UQlqqWn9joxBrCTpo1Ix%2FgK%2Fc%3D&x-appId=com.huawei.prm.talent&x-subAppId=talent_ubms_msa) 第 1–5 页检查路由、园区和服务相关主题。

| 主题 | 课程入口 | 复核证据 |
| --- | --- | --- |
| 路由基础 | 分支互通 | 同目的地址的选中前缀、下一跳和出口 |
| OSPF | 分支互通 | 预期邻接、目标 LSA、协议路由与全局表 |
| IS-IS | 分支互通 | 层级、LSP 序号和实际通告内容 |
| BGP | 双出口 | 接收前缀、下一跳与有效路径属性 |
| 路由策略和流量选择 | 双出口 | 通告方向、策略命中与实际出口 |
| 园区交换 | 园区切换 | 实例根桥、网关角色和互联计数 |
| 组播 | 直播 | 成员端口、树类型和实际入接口 |
| IPv6 | 分支互通 / OSPFv3 短课 | 邻居状态与前缀通告分别检查 |
| 接入安全 | 园区切换 / 接入认证 | 区分认证请求超时和明确拒绝 |
| 可用性 | 园区切换 | 分别标记检测、接管、恢复时间 |
| 服务管理 | 终端接入、巡检 | 结合租约、日志、采集缺失标记定位 |
| 大型无线网络 | 园区切换 / 漫游 | 漫游前后认证和转发路径的变化 |
| 方案选择 | 双核心双出口综合实验 | 画出主备路径，说明故障时由谁接管 |

### HCIE · 设计、测量与验收

参照华为 [HCIE-Datacom V1.0 考试大纲](https://apigw-04.huawei.com/api/talentcommon/servlet/ignoreDownload?X-HW-ID=com.huawei.prm.talent&attachmentMask=3jZCylSItdwxBsYWBHxg2A%3D%3D&attachmentType=AttachmentTalent&dlType=Attachment&verify=Bs1qvMVC+nrITHy0qXN+yA%3D%3D&x-appId=com.huawei.prm.talent&x-subAppId=talent_ubms_msa) 第 1–9 页。下表区分已有案例可以练习的技能与后续需要环境支持的部分。

| 主题 | 已有训练 | 可继续扩展 |
| --- | --- | --- |
| 高阶路由交换 | 重分发、VRF、EVPN、复杂故障定界 | 同一策略在两种故障路径上的收敛对比 |
| 园区规划 | 故障域、冗余容量、准入和分批验收 | 结合实际平台复核 CloudCampus 的部署步骤 |
| 广域互联 | 双出口引流、链路切换、回退时间窗 | 增加 SD-WAN 多站点业务选路实验 |
| 广域承载 | MPLS 标签、VPN 路由和 SRv6 策略验证 | 对照目标设备验证 CloudWAN 的可用功能 |
| 自动化 | NETCONF、YANG、遥测缺样与状态差异 | 补充脱敏设备回包和可重复执行的回归样例 |

## 考核与复验

每门课的三道题各对应一章，提交后显示正确选项、证据解析和补学链接。自动计分只针对模拟判断。实操页允许导出记录，由学员或教师按下列条件复核。原有 [HCIA 模拟考试](../HCIA/exams/03-评分规则与错题复习.md) 单独计分，题号可从课程复盘页查到。

1. **可复现**。记录设备或模拟环境、版本、源与目的、拓扑、实例和测试时间。
2. **能定位**。给出最后正常位置和首次异常位置的观测，用同一流量比较。
3. **能解释**。指出一条能排除的假设，写明仍然缺少的证据。
4. **能复验**。用原业务和对照样本再测一次，记录恢复条件与剩余影响。课内模拟值与上机实测值分列。

## 内容维护

| 内容 | 维护入口 | 生成物或使用者 |
| --- | --- | --- |
| 课程、章节与情境考核 | `curriculum/{hcia,hcip,hcie}/*.md`，沿用 [Knowledge Schema v2](../_meta/specs/knowledge-schema-v2.md) | 根目录的课程表、分级索引、`catalog.json` |
| 短课、实验、题号、专题的关联 | [pathways.yml](../curriculum/pathways.yml)，每组短课对应同序章节 | 知识点地图、课程中心 |
| 短课原理和练习 | 各级 `lessons/` 和 OSPF 专页 | 课程中心提取标题与首段，全文保留原路径 |
| 故障与观察顺序 | [故障索引](troubleshooting-index.md) | 按现象排障与章节跳转 |
| 实验资料、模拟题与互动专题 | 各级实验目录、HCIA 题库、Studio 专题清单 | 配套练习、错题复习与实验室入口 |

新课按“业务场景 → 章节 → 实验考核”编写。每章用二级标题，最后一个二级标题为“实验考核”。考核表的每一行包含章节序号、问题、三个选项、答案与证据解析。更新知识点时先修改对应源文件，再从仓库根目录执行以下步骤。

```bash
python3 -m pip install -r scripts/requirements.txt
python3 scripts/build_indexes.py
python3 scripts/build_courses.py
python3 scripts/validate_repo.py
python3 scripts/build_courses.py --check
python3 huawei-datacom-studio/scripts/build_mpa_dist.py --studio-root huawei-datacom-studio
```

双击 `huawei-datacom-studio/offline-pages/courses.html` 可进入随包实验室。只下载单页时，可以离线阅读主课、检索短课摘要、完成情境考核和导出记录。原文链接指向 GitHub。学习进度跟随当前浏览器及站点，在线地址和本地文件各自保存。

本地站点使用 `huawei-datacom-studio/public/courses.html` 作为构建输入。原有 Studio 同步脚本读取互动专题源，更新主课程需重新生成课程中心。合并文档分支时，根目录 `catalog.json` 继续供现有数组读取器使用，文档站保留自己的 `docs/public/catalog.json`，避免使用另一套结构覆盖根目录索引。
