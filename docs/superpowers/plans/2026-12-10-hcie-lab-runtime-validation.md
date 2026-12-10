# HCIE 实验运行验证实施计划

## 目标

在已确定的 eNSP + EVE-NG 双平台上，把 HCIE 文档中的实验示例推进到有设备输出支撑的实际验证。先确认镜像能力和 VRP 版本，再修正命令，最后分别执行 MPLS VPN、VXLAN EVPN、SRv6 实验。

## 已知约束

- Repository: `xiaolengWangWang/huawei-network-engineer`
- Base branch: `main`
- Working branch: `feature/hcie-lab-runtime-validation`
- 已选平台：eNSP + EVE-NG。
- 已有设备目标：S3700、S5700、AR2220；具体子型号和镜像版本尚未登记。
- MPLS VPN 五节点拓扑：CE1–PE1–P–PE2–CE2。PE1/PE2/P 必须具备 MPLS/LDP/BGP VPNv4 能力；CE 只需客户路由协议。
- 不生成 eNSP `.topo` 或 EVE-NG `.unl` 文件，除非后续明确批准。
- 不下载、传播或公开未经授权的华为设备镜像。
- 不连接生产网络，不对真实生产设备下发配置。
- 不伪造 CLI 输出；没有设备原始输出就保持“待验证”。
- 先开发和修正，再测试；CI/静态检查通过不等于模拟器或设备实测通过。

## Task 0：核对现有环境和技术证据

- [x] Step 1：检索并确认 eNSP + EVE-NG 双平台选择。
- [x] Step 2：检索已有 S3700/S5700/AR2220 设备目标。
- [x] Step 3：核对 MPLS/LDP/VPNv4 对设备角色的要求。
- [x] Step 4：确认公开资料中的候选 AR2200 VRP 版本，不把候选版本当成本机已安装版本。

## Task 1：建立平台与设备能力矩阵

**Files**
- Create: `HCIE/labs/00-实验平台与设备能力矩阵.md`
- Modify: `HCIE/README.md`

- [x] Step 1：记录 eNSP 与 EVE-NG 的环境边界。
- [x] Step 2：区分 S3700、S5700、AR2220 的实验角色。
- [x] Step 3：为 MPLS VPN 定义 CE/PE/P 能力要求。
- [x] Step 4：建立设备版本采集命令和双平台验收表。

## Task 2：修正 MPLS VPN 实验配置基线

**Files**
- Modify: `HCIE/labs/01-MPLS-BGP-VPN综合实验.md`

- [x] Step 1：明确五台节点按 AR2220/AR2220E 路由器设计，S3700/S5700 不默认承担 PE/P。
- [x] Step 2：在 BGP IPv4 Unicast 地址族显式启用 Peer。
- [x] Step 3：在 VPNv4 地址族显式配置 `policy vpn-target` 和 Peer。
- [x] Step 4：补充设备版本采集、接口映射和能力预检步骤。

## Task 3：静态一致性与命令审查

- [ ] Step 1：检查新增平台矩阵的链接、Markdown 围栏、命令块。
- [ ] Step 2：检查 MPLS VPN 的地址、RD/RT、OSPF、LDP、BGP VPNv4 配置前后一致。
- [ ] Step 3：核对 V200R007C00SPC600 参考命令与培训实验资料中的 VPNv4 结构。
- [ ] Step 4：记录所有尚需实际设备输出确认的命令。

## Task 4：收集实际镜像和 VRP 版本

**需要用户环境提供**
- eNSP 中 AR2220/AR2220E 的 `display version`、`display device` 输出。
- EVE-NG 中 AR2220/AR2220E 的 `display version`、`display device` 输出。
- 如果设备型号不同，分别记录型号和镜像名。

- [ ] Step 1：登记 eNSP 路由器镜像与版本。
- [ ] Step 2：登记 EVE-NG 路由器镜像与版本。
- [ ] Step 3：根据真实版本生成版本差异表；不能用 V200R007 配置假定 V200R003 完全兼容。

## Task 5：执行 eNSP MPLS VPN 五节点实验

- [ ] Step 1：五台节点启动和接口映射。
- [ ] Step 2：Underlay OSPF 与 Loopback 双向可达。
- [ ] Step 3：MPLS/LDP Session 与双向传输 LSP。
- [ ] Step 4：MP-iBGP VPNv4、RT 导入和 VPN 路由安装。
- [ ] Step 5：PE-CE OSPF 与 CE 双向 Ping。
- [ ] Step 6：RT、LDP、BGP、回程路由故障注入和恢复。

## Task 6：执行 EVE-NG MPLS VPN 五节点实验

- [ ] Step 1：确认镜像与 eNSP 的功能/版本差异。
- [ ] Step 2：按相同逻辑拓扑完成 Underlay、LDP、VPNv4。
- [ ] Step 3：完成 CE 双向业务和故障恢复。
- [ ] Step 4：比较两个平台的命令差异与运行结果。

## Task 7：VXLAN EVPN 与 SRv6 能力预检

- [ ] Step 1：登记 EVE-NG CloudEngine/NetEngine 镜像和 VRP 版本。
- [ ] Step 2：核对 VXLAN、EVPN Type 2/3/5、VNI、VBDIF、BGP EVPN 地址族能力。
- [ ] Step 3：核对 SRv6 Locator、SID 行为、SRH、SRv6 TE Policy 能力。
- [ ] Step 4：只有特性可用且命令来源匹配时，才建立可执行实验。

## Task 8：记录结果并提交 PR

- [ ] Step 1：保存原始输出、平台版本、接口映射和配置快照。
- [ ] Step 2：修复测试发现的问题并重复测试。
- [ ] Step 3：更新实验文档和进度记录，明确通过/失败/不支持/待验证。
- [ ] Step 4：静态审查通过后创建 PR；不直接绕过审查改写 main。

## 验收原则

- eNSP 与 EVE-NG 分开验收。
- PE/P 的 MPLS/LDP/VPNv4 能力必须有版本和命令输出证据。
- BGP Established、VPNv4 收到路由、RT 导入、VRF RIB 安装、LFIB 转发、CE 双向 Ping 是不同验收层级，不能互相替代。
- 没有原始输出的项目不得标记通过。
