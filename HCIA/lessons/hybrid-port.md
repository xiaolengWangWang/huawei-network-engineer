# Hybrid 端口什么时候有用？

Hybrid 端口允许分别指定不同 VLAN 的出方向带标签或去标签方式。一些场景要把数据和语音放进不同 VLAN，却共享一条设备接入线，就需要明确双方怎样处理标签。进入端口的未标记帧通常按 PVID 归类。

## 流程海报

```mermaid
flowchart TD
    S1["列出接入设备收发的 VLAN"]
    S2["决定每个 VLAN 要不要带标签"]
    S3["规划未标记帧的 PVID"]
    S4["核对两端实际帧格式"]
    S1 --> S2 --> S3 --> S4
```

## 自测

话机发带标签语音，电脑发不带标签的数据，端口规划至少要写清什么？

<details>
<summary>看答案</summary>

写清语音 VLAN 的标签进出策略、电脑数据 VLAN 和其对应 PVID，以及允许通过的 VLAN。

</details>

[回到 HCIA 短课目录](README.md) · [对应讲义或实验](../labs/04-VLAN与Trunk.md)
