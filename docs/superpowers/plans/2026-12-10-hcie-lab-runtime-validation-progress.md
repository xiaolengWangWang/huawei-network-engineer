# HCIE 实验运行验证进度

## 当前状态

- 工作分支：`feature/hcie-lab-runtime-validation`
- 基线：`main`
- 本轮开始时 main：`619d752fbf669ea42467654c22d3458c2d269000`
- eNSP + EVE-NG 双平台已在先前工作中选定。
- 设备目标已知：S3700、S5700、AR2220；实际镜像和 VRP 版本尚未提供。

## 已完成

1. 建立 `HCIE/labs/00-实验平台与设备能力矩阵.md`，明确平台、设备角色、候选版本、预检命令和双平台验收顺序。
2. 更新 HCIE README，加入实验平台矩阵入口。
3. 更新 MPLS VPN 五设备实验，明确 CE1/PE1/P/PE2/CE2 按 AR2220/AR2220E 路由器节点设计；S3700/S5700 不默认承担 PE/P。
4. 修正 PE 间 BGP 配置：显式启用 IPv4 Unicast Peer，并在 VPNv4 地址族加入 `policy vpn-target` 和 Peer。
5. 增加设备版本、镜像、接口映射和 MPLS/LDP/VPNv4 能力预检要求。

## 依据与边界

- 公开 HCIP MPLS VPN 培训资料展示 V200R007C00SPC600 的 `ipv4-family unicast`、`ipv4-family vpnv4`、`policy vpn-target` 结构。
- 公开设备资料表明 S5700 的 MPLS/L3VPN 能力依具体子型号而异，不能用系列名推断支持。
- 参考版本不是用户本机实际版本；eNSP 和 EVE-NG 尚未取得 `display version` 输出。
- 目前只完成文档/配置基线修正，尚未连接或运行 eNSP/EVE-NG 节点，未执行实际 CLI 和业务 Ping。

## 下一步阻塞项

需要从 eNSP 和 EVE-NG 各提供一台 AR2220/AR2220E 节点的以下原始输出：

```text
display version
display device
display interface brief
```

收到后按实际镜像版本修正命令，再开始 eNSP 与 EVE-NG 分别验收。不能用推测版本替代。

## Task 3：静态一致性与命令审查 — 完成

- 静态验收：16/16 项通过。
- 本次改动文件：5 个；仅限 HCIE README、平台矩阵、MPLS VPN 实验和本轮计划/进度。
- 本地 Markdown/图片链接：0 个失效。
- Markdown/代码围栏：全部成对。
- BGP 基线复核：PE1/PE2 均配置 IPv4 Unicast Peer、VPNv4 Peer 和 `policy vpn-target`。
- 五类故障演练保留，原有 RD/RT、地址规划、阶段顺序和验收项未被删除。
- 没有创建模拟器工程文件，没有声称 CLI 或端到端业务已经实测。

## 当前阻塞

实际镜像版本未提供。eNSP 和 EVE-NG 均尚未运行五节点 MPLS VPN 拓扑；Task 4、Task 5、Task 6、Task 7、Task 8 保持待执行。
