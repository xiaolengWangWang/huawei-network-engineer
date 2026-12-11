# 三台交换机接成三角形，为什么有端口不转发？

二层广播帧不会像 IP 包一样由路由器逐跳减少 TTL。交换机之间存在环路时，帧可能被持续复制和转发。STP 选出根桥并计算无环路径，对多余链路上的部分端口限制数据转发，同时保留链路供故障切换。

## 流程海报

```mermaid
flowchart TD
    S1["通过 BPDU 比较桥 ID"]
    S2["选出根桥"]
    S3["为各交换机选到根的路径"]
    S4["多余路径端口停止转发"]
    S5["故障后重新计算"]
    S1 --> S2 --> S3 --> S4 --> S5
```

## 自测

上下联都接了，STP 让一个备用端口处于丢弃状态。应该立刻解除限制吗？

<details>
<summary>看答案</summary>

保留限制，先根据根桥位置与路径规划核对端口角色。该端口可能正承担备用作用。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/08-STP与Eth-Trunk.md)



<a id="stp-troubleshooting"></a>
## 故障排查：端口为什么处于 Discarding 或突然 Down？

先看端口角色，再看端口状态和保护原因。**Alternate 端口处于 Discarding 通常是正常的防环结果；不能看到 Discarding 就直接关闭 STP。**

~~~mermaid
flowchart TD
    A["二层链路不转发或端口 Down"] --> B{"物理接口是否 Up？"}
    B -- "否" --> B1["查物理链路、模块和接口错误"]
    B -- "是" --> C["执行 display stp brief"]
    C --> D{"端口角色与状态是什么？"}
    D -- "ALTE + DISCARDING" --> D1["通常正常：备用路径正在防环"]
    D -- "DESI + DISCARDING" --> E["检查保护字段和异常接口原因"]
    D -- "端口 DOWN" --> F{"是否配置边缘端口和 BPDU 保护？"}
    F -- "是，且收到 BPDU" --> F1["确认对端设备角色，修正错误的边缘端口配置"]
    F -- "否" --> F2["查接口配置、日志和平台版本"]
    E --> G{"ROOT / LOOP / LOOP-DETECTED？"}
    G -- "ROOT" --> G1["核对是否收到更优根桥 BPDU"]
    G -- "LOOP" --> G2["核对上游 BPDU 是否中断"]
    G -- "LOOP-DETECTED" --> G3["检查物理环路或 BPDU 回流"]
    D -- "正常转发但业务不通" --> H["继续检查 VLAN、MAC、Trunk 和三层路径"]
~~~

### 一、先记录根桥与端口状态

~~~text
display stp
display stp brief
display interface brief
display logbuffer
~~~

- display stp：记录当前模式、CIST Root、Bridge、根端口、根路径开销和拓扑变化信息。
- display stp brief：查看每个端口的角色、STP State 和 Protection 字段。
- display interface brief：区分 STP 阻塞与物理接口 Down。
- display logbuffer：查找边缘端口收到 BPDU、端口被保护关闭、链路震荡等记录。

在支持该命令的版本（华为官方排障资料列出 V200R003 及之后版本）上继续执行：

~~~text
display stp abnormal-interface
~~~

该命令可辅助查看异常端口及保护原因。旧版本若不支持，不要把命令报错当成设备故障，改为核对 display stp、端口配置和日志。

### 二、四种常见结果

| 结果 | 含义 | 正确处理方向 |
|---|---|---|
| ALTE + DISCARDING | 备用路径被阻塞，通常正常 | 保留防环状态，验证主路径和故障切换 |
| DESI + DISCARDING | 指定端口异常停止转发 | 检查 Root Protection、Loop Protection、环路检测及 BPDU |
| ROOT-Protected | 端口收到更优的根桥 BPDU 后触发根保护 | 核对根桥规划、对端桥 ID 和端口连接 |
| LOOP-Protected / LOOP-Detected | 长时间收不到应有 BPDU，或收到自身 BPDU | 检查上游链路、单向丢包、物理环路和 BPDU 回流 |

### 三、根桥发生变化，先找是谁发出了更优 BPDU

比较变更前后的根桥 ID、桥优先级和 MAC 地址。根桥意外变化时，先定位新根桥所在交换机及其接入端口，再检查是否有新设备接入、优先级被修改或二层环路。

不要直接在全网降低优先级或清空 STP。生产环境修改根桥前，要明确规划主根、备根、实例范围和回退值。

### 四、边缘端口与 BPDU 保护

边缘端口适用于连接终端的接入口，不适用于交换机互联链路。按网络设计启用 BPDU 保护后，边缘端口收到 BPDU 可能被自动关闭，这是保护动作，不是普通物理故障。

华为常见配置示意：

~~~text
system-view
interface GigabitEthernet 0/0/10
 stp edged-port enable
quit
stp bpdu-protection
~~~

只在确认该端口直连终端、且设备型号/版本支持对应命令时使用。若端口下连接了另一台交换机，不要把它设置为边缘端口。端口因 BPDU 保护关闭后，先确认接线和对端角色，再按对应版本的恢复流程处理。

### 官方参考

- [华为：检查端口 STP 状态是否异常 Discarding 或 Down](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_s/en/content/s/16_edesk_stp_failure/edesk_stp_failure_edesk003.html)
- [华为：MSTP 模式下检查两端设备 STP 状态](https://info.support.huawei.com/network/ptmngsys/Web/tsrev_s/cn/content/s/36_edesk_stp_cannot_up_duijie/edesk_stp_cannot_up_duijie_edesk003.html)
