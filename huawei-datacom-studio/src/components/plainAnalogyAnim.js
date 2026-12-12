import { escHtml } from "../lib/dom.js";
import { formatPlainRich } from "../lib/plainTopicDetails.js";

const PAA_ICONS = {
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M5.5 19c.9-3.6 3.5-5.3 6.5-5.3s5.6 1.7 6.5 5.3"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2.5 19h19"/>',
  gate: '<path d="M4 20V8l8-4 8 4v12"/><path d="M9 20v-7h6v7"/><path d="M8 10h8"/>',
  server: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><circle cx="8" cy="7" r="1"/><circle cx="8" cy="17" r="1"/><path d="M12 7h4M12 17h4"/>',
  elevator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 3v18"/><path d="M8.5 10l-1.5 2h3l-1.5-2zM15.5 14l-1.5-2h3l-1.5 2z"/>',
  road: '<path d="M6 20L9 4M18 20L15 4"/><path d="M12 6v3M12 12v3M12 18v2"/>',
  shield: '<path d="M12 3l7 3v5c0 4.6-2.9 8.2-7 10-4.1-1.8-7-5.4-7-10V6l7-3z"/><path d="M9.2 12l2 2 3.8-4"/>',
  sign: '<path d="M12 3v18"/><path d="M5 6h11l3 2.5-3 2.5H5z"/><path d="M19 13H8l-3 2.5L8 18h11z"/>',
  dorm: '<rect x="4" y="5" width="16" height="15" rx="1.5"/><path d="M9 9h2M13 9h2M9 13h2M13 13h2M10 20v-4h4v4"/>',
  phone: '<path d="M6 4h4l1.6 4.2-2.2 1.8a12 12 0 0 0 4.6 4.6l1.8-2.2L20 14v4a2 2 0 0 1-2.2 2A15.8 15.8 0 0 1 4 6.2 2 2 0 0 1 6 4z"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>',
  admin: '<circle cx="12" cy="7.5" r="3"/><path d="M5.5 18.5c1-3.2 3.4-4.7 6.5-4.7 1.3 0 2.5.3 3.5.8"/><path d="M16.5 14l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z"/>',
  plane: '<path d="M3 13l18-7-7 15-2.5-6.2L3 13z"/><path d="M11.5 14.8L21 6"/>',
  warehouse: '<path d="M3 9l9-5 9 5v11H3V9z"/><path d="M7 20v-7h10v7M7 16h10"/>',
  cashier: '<rect x="4" y="10" width="16" height="9" rx="1.8"/><path d="M7 10V6h10v4"/><path d="M8 14h2M12 14h2M16 14h0M8 17h8"/>',
  toll: '<rect x="4" y="8" width="6" height="12" rx="1"/><path d="M10 12l10-5"/><circle cx="7" cy="12" r="1.2"/><path d="M3 20h18"/>',
  news: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h5M8 16h8"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  truck: '<rect x="2.5" y="7" width="12.5" height="9" rx="1.5"/><path d="M15 10h4l2.5 3v3H15z"/><circle cx="7" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7z"/><path d="M10 7v10M13.5 10h3M13.5 14h3"/>',
  form: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3.5"/>',
  bell: '<path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16l-2-2z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  bridge: '<path d="M3 16h18"/><path d="M4 16c1.5-5 4.2-7 8-7s6.5 2 8 7"/><path d="M6 16v4M18 16v4M12 9v7"/>',
};

const PAA_TONES = {
  normal: { stroke: "var(--accent)", fill: "var(--accent-soft)", text: "var(--accent)" },
  ok: { stroke: "var(--ok)", fill: "var(--ok-soft)", text: "var(--ok)" },
  warn: { stroke: "var(--warn)", fill: "var(--warn-soft)", text: "var(--warn)" },
  fault: { stroke: "var(--fault)", fill: "var(--fault-soft)", text: "var(--fault)" },
  proto: { stroke: "var(--proto)", fill: "var(--proto-soft)", text: "var(--proto)" },
};

export const PLAIN_ANALOGY_SCENES = {
  "tcpip-arp": {
    title: "寄跨城急件：先群里找快递点，再打三声确认电话",
    nodes: [
      { id: "pc", icon: "user", label: "寄件人小张", sub: "PC1 · 10.1.10.10" },
      { id: "nb", icon: "laptop", label: "同楼邻居", sub: "同网段其他主机" },
      { id: "gw", icon: "gate", label: "小区快递点", sub: "网关 R1 · 10.1.10.1" },
      { id: "srv", icon: "server", label: "外地收件人", sub: "Web · 10.1.20.100" },
    ],
    steps: [
      {
        tab: "1 群里找网关",
        from: "pc",
        to: ["nb", "gw"],
        mode: "broadcast",
        badge: "谁是 10.1.10.1?",
        tone: "warn",
        life: "小张要寄跨城件，不知道小区快递点工号，先在业主群里大喊一声找人。",
        proto: "ARP Request 广播（目的 MAC `FF:FF:FF:FF:FF:FF`）询问网关 MAC 地址。",
      },
      {
        tab: "2 网关私信",
        from: "gw",
        to: "pc",
        mode: "return",
        badge: "我在这 · MAC=R1",
        tone: "proto",
        life: "邻居听完直接忽略，只有快递点私信回复自己的工号并记下小张门牌。",
        proto: "ARP Reply 单播返回 R1 MAC，双方同步写入各自 ARP 缓存表。",
      },
      {
        tab: "3 电话敲门",
        from: "pc",
        to: "srv",
        mode: "unicast",
        badge: "喂，听得见吗?",
        tone: "normal",
        life: "快递点接手转出后，小张拨通收件人电话问一句：“443 号分机在不在？”",
        proto: "TCP `SYN`（首次握手，协商 `MSS=1460`，源/目的 MAC 经 R1 逐跳更换）。",
      },
      {
        tab: "4 双向确认",
        from: "srv",
        to: "pc",
        mode: "return",
        badge: "听得见! 开始传",
        tone: "ok",
        life: "对方回“听得见你那边呢”，小张再回“清楚”，电话接通正式发文件。",
        proto: "TCP `SYN+ACK` → `ACK` 完成三次握手，连接进入 **Established** 状态。",
      },
    ],
  },

  vlan: {
    title: "写字楼门禁与主电梯：进门别工牌，出门摘工牌",
    nodes: [
      { id: "pc1", icon: "user", label: "10 楼员工", sub: "PC1 · VLAN 10" },
      { id: "sw1", icon: "elevator", label: "前台 + 主电梯", sub: "SW1 · VLANIF 路由" },
      { id: "sw2", icon: "elevator", label: "副楼电梯口", sub: "SW2 · Trunk/Access" },
      { id: "pc2", icon: "user", label: "20 楼同事", sub: "PC2 · VLAN 20" },
    ],
    steps: [
      {
        tab: "1 进门贴牌",
        from: "pc1",
        to: "sw1",
        mode: "unicast",
        badge: "普通文件(无牌)",
        tone: "normal",
        life: "员工手里拿着普通文件走进工位口，前台自动给他别上“10 楼”工牌。",
        proto: "无标记帧进入 Access 口，交换机按接口 `PVID=10` 打上内部 VLAN 标记。",
      },
      {
        tab: "2 跨层换牌",
        from: "sw1",
        to: "sw2",
        mode: "tunnel",
        badge: "802.1Q: 20楼",
        inner: "跨部文件",
        tone: "proto",
        life: "要找 20 楼同事，前台登记换发“20 楼”工牌后，放进共用的主电梯跨楼。",
        proto: "`Vlanif10` → `Vlanif20` 三层路由，插入 4 字节 802.1Q Tag（`VID=20`）走 Trunk。",
      },
      {
        tab: "3 出梯摘牌",
        from: "sw2",
        to: "pc2",
        mode: "unicast",
        badge: "撕掉工牌送达",
        tone: "ok",
        life: "副楼出口保安核对是“20 楼”工牌，撕掉工牌把干净文件交给同事。",
        proto: "Access 口比对 `VID=PVID=20`，剥离 802.1Q 标签后还原为标准以太网帧发出。",
      },
      {
        tab: "4 漏放拦截",
        from: "sw1",
        to: "sw2",
        mode: "block",
        badge: "VID=20 通行",
        barrier: "电梯未开 20 楼",
        tone: "fault",
        life: "如果主电梯权限忘了勾选 20 楼，哪怕工牌是真的，也会在电梯门直接被拦。",
        proto: "Trunk 口缺少 `allow-pass vlan 20` 时，带 `VID=20` 的帧在出接口静默丢弃。",
      },
    ],
  },

  "stp-lacp": {
    title: "宽马路合道 + 景区环形步道防绕圈警戒线",
    nodes: [
      { id: "root", icon: "admin", label: "景区总指挥", sub: "SW1 · 根桥 (4096)" },
      { id: "agg", icon: "road", label: "3 合 1 宽马路", sub: "SW2 · Eth-Trunk" },
      { id: "edge", icon: "shield", label: "商铺直通门", sub: "SW3 · 边缘/根保护" },
      { id: "pc", icon: "laptop", label: "游客 / 私接设备", sub: "终端 / 非法交换机" },
    ],
    steps: [
      {
        tab: "1 三线捆一线",
        from: "root",
        to: "agg",
        mode: "tunnel",
        badge: "2主 + 1热备",
        inner: "LACP 协商",
        tone: "proto",
        life: "把并排 3 条单车道捆成 1 条双车道宽路，第 3 条随时顶班不怕塌方。",
        proto: "LACP 协商系统优先级选主动端，2 条成员口 Selected 转发、1 条热备。",
      },
      {
        tab: "2 选老大破环",
        from: "root",
        to: "edge",
        mode: "unicast",
        badge: "P/A 快速放行",
        tone: "normal",
        life: "总指挥亮明最低编号名片，和各路口秒速对暗号，多余环路拉上警戒线。",
        proto: "选举最小 Bridge ID 为根桥，RSTP 通过 Proposal/Agreement 毫秒级收敛。",
      },
      {
        tab: "3 边缘口秒通",
        from: "pc",
        to: "edge",
        mode: "return",
        badge: "免等直接进",
        tone: "ok",
        life: "明确只通商铺的小门，游客插脚就能进，不用每次开关门都全景区戒严。",
        proto: "边缘口（`stp edged-port`）跳过监听/学习等待，直达 Forwarding 且不触发 TC。",
      },
      {
        tab: "4 拦住抢老大",
        from: "pc",
        to: "edge",
        mode: "block",
        badge: "冒牌老大(优先级0)",
        barrier: "根保护拦截",
        tone: "fault",
        life: "有人私接小交换机想抢当总指挥，路口根保护瞬间落闸把它关进小黑屋。",
        proto: "收到更优 BPDU 触发 **Root Protection**，端口切入 Discarding 守住根桥位置。",
      },
    ],
  },

  "routing-basics": {
    title: "快递分拣双铁律：先认最细门牌，再信靠谱调度",
    nodes: [
      { id: "pc", icon: "user", label: "发件用户", sub: "PC1 · 10.1.10.10" },
      { id: "r1", icon: "sign", label: "分拣站 A", sub: "R1 · 比掩码长度" },
      { id: "r2", icon: "sign", label: "分拣站 B", sub: "R2 · 比来源优先级" },
      { id: "r3", icon: "dorm", label: "目标网点", sub: "R3 · 10.1.30.0/24" },
    ],
    steps: [
      {
        tab: "1 挑最细地址",
        from: "pc",
        to: "r1",
        mode: "check",
        badge: "/24 胜过 /16 和 /0",
        tone: "normal",
        life: "货架贴着“北京市”和“海淀区中关村”两张条，分拣员铁定按更细的那张发。",
        proto: "**最长前缀匹配（LPM）**绝对第一优先，与路由协议优先级高低无关。",
      },
      {
        tab: "2 信总部调度",
        from: "r1",
        to: "r2",
        mode: "unicast",
        badge: "OSPF(10) < 静态(60)",
        tone: "proto",
        life: "两张条精确到同一条街时，优先听实时总部调度，不听手贴旧纸条。",
        proto: "掩码相同时比较 Preference，华为默认 OSPF `10` 优于 Static `60`，TTL 减 1。",
      },
      {
        tab: "3 送到目标点",
        from: "r2",
        to: "r3",
        mode: "unicast",
        badge: "TTL=62 交货",
        tone: "normal",
        life: "包裹按选定路线送达目标网点，每经过一站都要在单子上划掉 1 步倒计时。",
        proto: "逐跳重封装二层 MAC，IP 源目的地址不变，仅递减 TTL 并重算校验和。",
      },
      {
        tab: "4 回程也查表",
        from: "r3",
        to: "pc",
        mode: "return",
        badge: "独立查回程路",
        tone: "ok",
        life: "回执单不会自动原路坐顺风车，目标网点得重新翻地图才能寄回发件人。",
        proto: "路由转发无状态且分方向；若 R3 缺少去往 `10.1.10.0/24` 路由即出现单通。",
      },
    ],
  },

  dhcp: {
    title: "新生报到领宿舍（DORA）：宿管代打电话给行政楼",
    nodes: [
      { id: "pc", icon: "user", label: "报到新生", sub: "客户端 · 0.0.0.0" },
      { id: "nb", icon: "dorm", label: "同层宿舍", sub: "广播域边界" },
      { id: "relay", icon: "phone", label: "宿管大爷", sub: "网关 · DHCP 中继" },
      { id: "srv", icon: "admin", label: "行政楼房管", sub: "DHCP 服务器" },
    ],
    steps: [
      {
        tab: "1 Discover 喊人",
        from: "pc",
        to: ["nb", "relay"],
        mode: "broadcast",
        badge: "哪儿领钥匙?",
        tone: "warn",
        life: "新生刚进楼没房间号，只能在楼道里大喊“哪儿领宿舍钥匙？”，喊声传不出大楼。",
        proto: "DHCP `Discover` 广播（`255.255.255.255`），客户端源 IP 暂为 `0.0.0.0`。",
      },
      {
        tab: "2 Relay 代传话",
        from: "relay",
        to: "srv",
        mode: "tunnel",
        badge: "标明 10.1.10.1 楼",
        inner: "Discover",
        tone: "proto",
        life: "宿管听见后转成专线电话打给行政楼，顺手报上自家楼号免得分错楼栋。",
        proto: "中继把广播改单播发往服务器，并填入 `giaddr=10.1.10.1` 定位目标地址池。",
      },
      {
        tab: "3 Offer 报价",
        from: "srv",
        to: "pc",
        mode: "return",
        badge: "10.10.20 空着",
        tone: "normal",
        life: "行政楼查完 10 号楼空房表，托宿管回话：“10.1.10.20 这间空着，租 24 小时。”",
        proto: "DHCP `Offer` 返回预分配 IP、掩码、默认网关、DNS 与租期参数。",
      },
      {
        tab: "4 ACK 盖章",
        from: "srv",
        to: "pc",
        mode: "check",
        badge: "确认入住 · 办门禁",
        tone: "ok",
        life: "新生广播宣布“就选这间”，行政楼正式盖章登记并下发 24 小时门禁卡。",
        proto: "客户端广播 `Request` 确认选择，服务器回 `ACK` 生效，50% 租期起续租。",
      },
    ],
  },

  "acl-nat": {
    title: "公司前台总机外呼：ACL 是名单，NAT 换号记账",
    nodes: [
      { id: "pc", icon: "user", label: "员工分机小王", sub: "10.1.20.10:51234" },
      { id: "acl", icon: "shield", label: "外线白名单", sub: "ACL 2000 规则" },
      { id: "nat", icon: "phone", label: "前台总机+账本", sub: "R1 NAT Session" },
      { id: "web", icon: "server", label: "外部客户", sub: "公网服务 443" },
    ],
    steps: [
      {
        tab: "1 核对名单",
        from: "pc",
        to: "acl",
        mode: "check",
        badge: "允许打外线 ✓",
        tone: "proto",
        life: "小王想打外线电话，先对照前台白名单；“不在名单”只是不给换号，不是挂断。",
        proto: "`nat outbound` 调用 ACL 匹配需转换的私网源地址（按编号从小到大命中即停）。",
      },
      {
        tab: "2 换总机号",
        from: "acl",
        to: "nat",
        mode: "tunnel",
        badge: "203.0.113.1:10240",
        inner: "记入账本",
        tone: "normal",
        life: "前台把小王内线换成公司公网总机号 + 临时分机，同时在小本子上记好对应关系。",
        proto: "Easy IP / NAPT 改写源 IP 与源端口，并动态生成 **NAT Session** 五元组表项。",
      },
      {
        tab: "3 拨通外部",
        from: "nat",
        to: "web",
        mode: "unicast",
        badge: "总机来电",
        tone: "normal",
        life: "外部客户屏幕上只看得到公司总机号，完全不知道内部有多少台员工座机。",
        proto: "公网侧仅见转换后的公网源地址与映射端口，实现地址复用与内网隐藏。",
      },
      {
        tab: "4 查账转回",
        from: "web",
        to: "pc",
        mode: "return",
        badge: "按分机转给小王",
        tone: "ok",
        life: "客户回拨到这个临时分机号，前台翻一下小本子，精准转回小王桌上的座机。",
        proto: "回程报文命中 NAT Session 反向替换目的 IP 与目的端口，还原送回 PC。",
      },
    ],
  },

  "ipv6-ndp": {
    title: "自助智能公寓入住：敲门查重、问前缀、按专属门铃",
    nodes: [
      { id: "pc", icon: "user", label: "新住户", sub: "PC1 · 自动配址" },
      { id: "nb", icon: "dorm", label: "隔壁邻居", sub: "请求节点组播" },
      { id: "ra", icon: "gate", label: "公寓管家", sub: "网关 R1 · SLAAC" },
    ],
    steps: [
      {
        tab: "1 敲门查重",
        from: "pc",
        to: "nb",
        mode: "unicast",
        badge: "fe80::10 有人吗?",
        tone: "warn",
        life: "刚搬进来先敲门问临时房号有没有人住，没人应答才敢放心挂自己名牌。",
        proto: "**DAD 重复地址检测**（源 `::` 发送 NS 到被请求节点组播），避免地址冲突。",
      },
      {
        tab: "2 问楼栋前缀",
        from: "pc",
        to: "ra",
        mode: "unicast",
        badge: "咱楼门牌前缀?",
        tone: "normal",
        life: "住户向管家发条消息，打听这栋楼的正式街道编号和大门出口在哪。",
        proto: "发送 ICMPv6 Type 133 **RS** 请求到 `ff02::2`，`Hop Limit` 固定为 255。",
      },
      {
        tab: "3 自拼正式地址",
        from: "ra",
        to: "pc",
        mode: "return",
        badge: "2001:db8:10::/64",
        tone: "ok",
        life: "管家回复前缀和出门方向，住户马上拼出全球唯一门牌挂好（全程免填表）。",
        proto: "**RA**（Type 134）携带 PIO 前缀与 `A/M/O` 标志，`A=1` 时无状态生成 GUA。",
      },
      {
        tab: "4 按专属门铃",
        from: "pc",
        to: "nb",
        mode: "unicast",
        badge: "只叮咚尾号邻居",
        tone: "proto",
        life: "串门不再全楼喊大喇叭，只按对方门牌尾号对应的专属门铃，邻里更清静。",
        proto: "IPv6 取消广播，用 `NS/NA` 精准组播替代 IPv4 ARP 完成 MAC 解析。",
      },
    ],
  },

  ospf: {
    title: "两位测绘员碰面对地图：认同事、定主持、先对目录",
    nodes: [
      { id: "r1", icon: "map", label: "测绘员 A", sub: "R1 · Router-ID 1.1.1.1" },
      { id: "r2", icon: "map", label: "测绘员 B (主持)", sub: "R2 · Router-ID 2.2.2.2" },
      { id: "db", icon: "form", label: "一致全网地图", sub: "同步 LSDB → SPF" },
    ],
    steps: [
      {
        tab: "1 互认同事",
        from: "r1",
        to: "r2",
        mode: "unicast",
        badge: "Hello 互报暗号",
        tone: "normal",
        life: "两人先碰面核对工区号、对表周期和口令，看到对方名单里有自己就算熟人。",
        proto: "`Hello` 报文交互完成 Init → 2-Way，校验 Area、掩码、间隔与认证。",
      },
      {
        tab: "2 定主持量信封",
        from: "r2",
        to: "r1",
        mode: "return",
        badge: "ID大当主持·MTU?",
        tone: "warn",
        life: "正式翻本子前先定编号大的当主持人控节奏，顺便比划信封一样大防塞不下。",
        proto: "`ExStart` 互发空 DD 选 Master/Slave（比 Router-ID），开启检测时核对 MTU。",
      },
      {
        tab: "3 只对目录",
        from: "r1",
        to: "r2",
        mode: "tunnel",
        badge: "地图目录摘要",
        inner: "DD Header",
        tone: "proto",
        life: "为了省纸省时间，两人先只交换“地图目录页”，圈出自己手里缺哪几页。",
        proto: "`Exchange` 状态交换携带 LSA Header 的 DD 报文，整理待请求清单。",
      },
      {
        tab: "4 补齐缺页打勾",
        from: "r2",
        to: "db",
        mode: "unicast",
        badge: "LSR→LSU→LSAck",
        tone: "ok",
        life: "缺哪页就指名补发哪页，收到后立刻回个勾；两人地图完全一致各自算近道。",
        proto: "`Loading` 完成缺页同步进入 **Full**，独立运行 SPF 算法生成无环路由。",
      },
    ],
  },

  isis: {
    title: "更干脆的测绘群规：管理员每 10 秒甩总目录，缺啥私戳",
    nodes: [
      { id: "dis", icon: "admin", label: "群管理员 DIS", sub: "可抢占 · 无备选" },
      { id: "r1", icon: "map", label: "群员 A", sub: "Level-1/2 路由器" },
      { id: "r2", icon: "map", label: "群员 B", sub: "漏收 1 份地图" },
    ],
    steps: [
      {
        tab: "1 选群管理员",
        from: "dis",
        to: ["r1", "r2"],
        mode: "broadcast",
        badge: "我优先级最高我来",
        tone: "proto",
        life: "广播群里选出一位管理员统管同步；没有副管理员，后来者分更高可直接顶班。",
        proto: "`IIH` 报文直接跑在数据链路层之上，选举 **DIS**（支持抢占，无 BDIS）。",
      },
      {
        tab: "2 甩全员总目录",
        from: "dis",
        to: ["r1", "r2"],
        mode: "broadcast",
        badge: "每10秒发总目录",
        tone: "normal",
        life: "管理员懒得逐条催回执，每 10 秒在群里发一份《全员最新地图总目录》。",
        proto: "广播网 DIS 周期性（默认 10s）发送 `CSNP` 汇总当前 LSDB 全部 LSP 摘要。",
      },
      {
        tab: "3 私戳求补发",
        from: "r2",
        to: "dis",
        mode: "return",
        badge: "我少第 3 号图!",
        tone: "warn",
        life: "群员 A 一对比全齐就不说话；群员 B 发现少了一页，马上发张小纸条补领。",
        proto: "缺少或版本落后的路由器发送 `PSNP`（部分序列号报文）定向请求对应 LSP。",
      },
      {
        tab: "4 精准补齐",
        from: "dis",
        to: "r2",
        mode: "unicast",
        badge: "补发第 3 号 LSP",
        tone: "ok",
        life: "管理员把缺失的那页地图补发下去，全群地图瞬间拉齐，开销比逐个确认更省。",
        proto: "收到补发 LSP 更新 LSDB（点到点链路则用 `PSNP` 显式确认）完成收敛。",
      },
    ],
  },

  bgp: {
    title: "国际航班时刻表：记经停国家，转国内记得改登机口",
    nodes: [
      { id: "r1", icon: "plane", label: "海外机场", sub: "AS 65001 · R1" },
      { id: "r2", icon: "gate", label: "国内国际枢纽", sub: "AS 65002 · R2" },
      { id: "r3", icon: "plane", label: "国内城市机场", sub: "AS 65002 · R3" },
      { id: "r4", icon: "dorm", label: "另一国内城市", sub: "R4 · 防环不二传" },
    ],
    steps: [
      {
        tab: "1 发国际航班表",
        from: "r1",
        to: "r2",
        mode: "unicast",
        badge: "经停 [65001]",
        tone: "normal",
        life: "海外机场把航线抄给国内枢纽，在经停栏盖上自己国家代号，方便后续避开绕圈。",
        proto: "EBGP 通过 TCP 179 发送 Update，`AS_PATH` 前置 `65001`，`NEXT_HOP` 为 R1。",
      },
      {
        tab: "2 必改登机口",
        from: "r2",
        to: "r3",
        mode: "tunnel",
        badge: "登机口改为 R2",
        inner: "航班表",
        tone: "proto",
        life: "枢纽转告国内机场时，把登机口改成自己——不然同事拿着海外跑道号根本找不到。",
        proto: "R2 配 `peer next-hop-local` 改写 IBGP 下一跳，确保 R3 路由可达并标 `*>`。",
      },
      {
        tab: "3 国内不二传",
        from: "r3",
        to: "r4",
        mode: "block",
        badge: "转告 R4",
        barrier: "IBGP 水平分割",
        tone: "fault",
        life: "为防止国内机场互相传话绕成死循环，规定“听国内同事说的航线不准再转一手”。",
        proto: "**IBGP 水平分割**禁止将 IBGP 学到的路由再传给 IBGP，需全互联或部署 RR。",
      },
      {
        tab: "4 挑最优航线",
        from: "r3",
        to: "r2",
        mode: "check",
        badge: "PrefVal→LP→短经停",
        tone: "ok",
        life: "多条都能飞通时，按固定榜单打分：本机偏好 → 全公司偏好 → 经停站最少。",
        proto: "前提下一跳可达，华为按 `PrefVal` → `Local_Pref` → 始发 → `AS_PATH` 优选。",
      },
    ],
  },

  "route-control": {
    title: "双门联通仓库防倒卖：出门盖原产章，见章就拦回",
    nodes: [
      { id: "r1", icon: "warehouse", label: "A 仓库货源", sub: "OSPF 域 · 10.1.1.0" },
      { id: "b1", icon: "gate", label: "1 号联通门", sub: "ASBR1 · 盖章放行" },
      { id: "r2", icon: "warehouse", label: "B 仓库库存", sub: "IS-IS 域 · 优先级 15" },
      { id: "b2", icon: "shield", label: "2 号联通门", sub: "ASBR2 · 查章拦截" },
    ],
    steps: [
      {
        tab: "1 出门盖原产章",
        from: "r1",
        to: "b1",
        mode: "tunnel",
        badge: "盖章 Tag=100",
        inner: "A 仓货单",
        tone: "proto",
        life: "A 仓货单从 1 号门同步给 B 仓前，门口保安给它盖上一枚“A 厂原产”红章。",
        proto: "ASBR1 引入时用 Route-Policy 打 `apply tag 100`（IS-IS 需开启 `cost-style wide`）。",
      },
      {
        tab: "2 同步到 B 仓",
        from: "b1",
        to: "r2",
        mode: "unicast",
        badge: "带着红章流转",
        tone: "normal",
        life: "货单带着原产红章在 B 仓库内部传开，大家都能顺利取货，也认得出源头在哪。",
        proto: "IS-IS TLV 135 通过 Sub-TLV 1 保留 `Tag 100` 并泛洪至 ASBR2。",
      },
      {
        tab: "3 另一门拦倒卖",
        from: "r2",
        to: "b2",
        mode: "block",
        badge: "Tag=100 回流",
        barrier: "拒收原产货",
        tone: "fault",
        life: "这份货单转到 2 号门想再写回 A 仓？保安一眼看见“A 厂原产”章，当场挡回。",
        proto: "ASBR2 反向引入时 `if-match tag 100` 匹配 deny，掐断跨协议路由回灌环路。",
      },
      {
        tab: "4 原单提权避绕路",
        from: "r1",
        to: "b2",
        mode: "check",
        badge: "ASE 150 → 14",
        tone: "ok",
        life: "顺便给自家直供外购单提权（14 优于对面 15），避免 2 号门绕去 B 仓拿二手货。",
        proto: "将受保护 OSPF ASE 优先级调至 `14`（小于 IS-IS 默认 `15`），消除次优路径。",
      },
    ],
  },

  "vrrp-bfd": {
    title: "双收银机共用叫号窗口：BFD 快闪查后台，0.3 秒换班",
    nodes: [
      { id: "pc", icon: "user", label: "排队顾客", sub: "网关 10.1.10.254" },
      { id: "m1", icon: "cashier", label: "1 号主收银机", sub: "SW1 · 优先级 120" },
      { id: "m2", icon: "cashier", label: "2 号备收银机", sub: "SW2 · 优先级 100" },
      { id: "up", icon: "server", label: "银行刷卡专线", sub: "上行核心链路" },
    ],
    steps: [
      {
        tab: "1 平时 1 号当班",
        from: "pc",
        to: "m1",
        mode: "unicast",
        badge: "找 254 号窗口",
        tone: "normal",
        life: "顾客只认“254 号窗口”，1 号机优先级高负责收款，每秒喊一次“我还活着”。",
        proto: "VRRP Master 持有虚拟 IP 与虚拟 MAC，默认每 1s 发送 Advertisement 通告。",
      },
      {
        tab: "2 上线暗断被抓",
        from: "m1",
        to: "up",
        mode: "block",
        badge: "BFD 0.1s×3",
        barrier: "专线暗断!",
        tone: "fault",
        life: "1 号机背后刷卡专线断了但电源灯还亮着，BFD 每 0.1 秒快闪对表，丢 3 次秒抓现行。",
        proto: "静态 **BFD** 会话 `100ms×3=300ms` 判 Down，解决接口假 UP 的感知盲区。",
      },
      {
        tab: "3 自降身价让位",
        from: "m1",
        to: "m2",
        mode: "unicast",
        badge: "优先级 120→90",
        tone: "warn",
        life: "1 号机立刻把自己的工牌降到 90 分，比 2 号机的 100 分还低，主动交出窗口。",
        proto: "VRRP `track bfd-session reduced 30`，触发 2 号机（100）立即抢占为 Master。",
      },
      {
        tab: "4 大喇叭招呼顾客",
        from: "m2",
        to: "pc",
        mode: "broadcast",
        badge: "免费 ARP 换道",
        tone: "ok",
        life: "2 号机瞬间拿喇叭喊一声“254 窗口换我这边啦”，顾客不用改任何设置继续结账。",
        proto: "新 Master 发送**免费 ARP** 刷新下游交换机 MAC 表，将流量瞬间切至 SW2。",
      },
    ],
  },

  "qos-diffserv": {
    title: "高速收费站与应急车道：重贴标签、超速拦停、分级放行",
    nodes: [
      { id: "src", icon: "user", label: "各路车辆", sub: "语音 / 业务 / 下载" },
      { id: "sw", icon: "shield", label: "入口交警重贴", sub: "SW1 · 信任边界" },
      { id: "r1", icon: "toll", label: "限速与多车道", sub: "R1 · CAR / PQ / WFQ" },
      { id: "out", icon: "road", label: "拥堵跨江大桥", sub: "出口带宽调度" },
    ],
    steps: [
      {
        tab: "1 撕假 VIP 重贴",
        from: "src",
        to: "sw",
        mode: "check",
        badge: "重标 EF / AF / BE",
        tone: "proto",
        life: "私家车自己贴的“VIP 贴纸”一律不算数，必须进站口由交警按车型重新贴牌。",
        proto: "在接入侧**信任边界**执行流分类与 DSCP 重标记，防止终端伪造高优先级。",
      },
      {
        tab: "2 超速直接拦停",
        from: "sw",
        to: "r1",
        mode: "block",
        badge: "超额下载突发",
        barrier: "CAR 超速丢弃",
        tone: "fault",
        life: "下载货车超出限速额度且令牌桶已空，监管口直接硬拦（整形则先赶进缓行区排队）。",
        proto: "**CAR** 令牌桶超限直接 Drop（零缓存延迟）；**GTS** 整形则缓存平滑发送。",
      },
      {
        tab: "3 救护车走应急道",
        from: "r1",
        to: "out",
        mode: "unicast",
        badge: "语音 EF 绝对优先",
        tone: "ok",
        life: "桥面堵死时，救护车（电话/会议）永远直接走应急车道第一个放行，零抖动。",
        proto: "`LLQ / PQ` 严格优先队列保障语音（DSCP `EF / 0xB8`）最低时延与抖动。",
      },
      {
        tab: "4 业务保底分流",
        from: "r1",
        to: "out",
        mode: "tunnel",
        badge: "WFQ 按权重保底",
        inner: "关键业务 AF",
        tone: "normal",
        life: "关键业务车按比例留足保底车道不被饿死，普通货车在快满前提前随机限流。",
        proto: "CBQ 结合 **WFQ** 分配保底带宽，**WRED** 提前按概率丢包避开 TCP 全局同步。",
      },
    ],
  },

  "multicast-pim": {
    title: "小区订报纸（PIM-SM）：先经总站搭线，熟了抄近道",
    nodes: [
      { id: "src", icon: "news", label: "报社源头", sub: "组播源 S" },
      { id: "rp", icon: "warehouse", label: "全市总站 RP", sub: "共享树 RPT 汇合点" },
      { id: "rtr", icon: "gate", label: "小区驿站", sub: "最后一跳 DR · RPF" },
      { id: "pc", icon: "user", label: "订阅住户", sub: "组 239.1.1.1" },
    ],
    steps: [
      {
        tab: "1 举手报名",
        from: "pc",
        to: "rtr",
        mode: "return",
        badge: "我要订 239.1.1.1",
        tone: "normal",
        life: "想看直播频道的住户举手向小区驿站报名，同栋楼只需拉一份，不重复印刷。",
        proto: "接收端发 `IGMP Report` 加组，二层开 **IGMP Snooping** 防止同 VLAN 泛洪。",
      },
      {
        tab: "2 向总站拉线",
        from: "rtr",
        to: "rp",
        mode: "return",
        badge: "PIM Join (*, G)",
        tone: "proto",
        life: "驿站还不知道报社在哪，先找全市总站拉共享送报线；报社也把首期送总站登记。",
        proto: "末跳发 `(*, G)` Join 建 RPT；源端 DR 用单播 `Register` 向 RP 注册 `(S, G)`。",
      },
      {
        tab: "3 RPF 查来路",
        from: "rp",
        to: "rtr",
        mode: "check",
        badge: "来路=最近路 ✓",
        tone: "warn",
        life: "报纸送到门口先核对“是不是从去报社最近那条路来的”，走偏门送来的一律退货。",
        proto: "**RPF 逆向路径校验**比对入接口与单播路由最佳出接口，不一致则直接丢弃。",
      },
      {
        tab: "4 摸清后抄近道",
        from: "src",
        to: "pc",
        mode: "unicast",
        badge: "直连报社 SPT",
        tone: "ok",
        life: "拿到第一期看清报社地址后，驿站直接从报社抄近道进货，再也不用绕远路经总站。",
        proto: "收到首包后华为默认触发 `RPT → SPT` 切换，建立 `(S, G)` 最短路径树转发。",
      },
    ],
  },

  mpls: {
    title: "跨省保密双箱快递：中转只扫外箱，终点拆箱入柜",
    nodes: [
      { id: "ce1", icon: "warehouse", label: "客户 A 寄件", sub: "CE1 · 私网 10.1.1.0" },
      { id: "pe1", icon: "box", label: "始发网点 PE1", sub: "套内箱 + 外箱" },
      { id: "p", icon: "truck", label: "高速中转站 P", sub: "只扫外箱 · PHP" },
      { id: "pe2", icon: "dorm", label: "终点储物柜 PE2", sub: "VRF A · 扫内箱投递" },
    ],
    steps: [
      {
        tab: "1 隔离收件",
        from: "ce1",
        to: "pe1",
        mode: "unicast",
        badge: "客户 A 密件",
        tone: "normal",
        life: "不同客户门牌哪怕重名也没关系，始发网点各有独立储物柜，先按暗号配好收发。",
        proto: "**VRF** 隔离私网表，**RD** 区分重叠前缀，MP-BGP 凭 **RT** 控制 VPNv4 收发。",
      },
      {
        tab: "2 套双层快递箱",
        from: "pe1",
        to: "p",
        mode: "tunnel",
        badge: "外箱 LSP: 2048",
        inner: "内箱 VPN: 1025",
        tone: "proto",
        life: "装车前套两层箱子：内箱写客户柜号，外箱写终点网点地址，一路保密运输。",
        proto: "Ingress PE 压入双层 MPLS 标签（Push）：内层私网标签 + 外层公网标签。",
      },
      {
        tab: "3 中转撕掉外箱",
        from: "p",
        to: "pe2",
        mode: "unicast",
        badge: "PHP 留内箱 1025",
        tone: "warn",
        life: "高速中转站压根不认识客户是谁，只扫外箱条码；快到终点前顺手撕掉外箱省道活。",
        proto: "P 设备无客户路由仅做标签交换，收到隐式空标签 `3` 执行 **PHP** 次末跳弹出。",
      },
      {
        tab: "4 扫内箱入柜",
        from: "pe2",
        to: "pe2",
        mode: "check",
        badge: "1025 → 客户 A 柜",
        tone: "ok",
        life: "终点网点只扫一眼剩下的内箱条码，直接精准塞进客户 A 专属储物柜交货。",
        proto: "Egress PE 弹出内层私网标签，直接查对应 VRF 路由表转发给 CE2。",
      },
    ],
  },

  vxlan: {
    title: "整车开进集装箱货车上高速 + 全国调度中心查位置",
    nodes: [
      { id: "vm1", icon: "laptop", label: "园区 1 虚机车", sub: "VM1 · 原始二层帧" },
      { id: "l1", icon: "truck", label: "装车物流园", sub: "Leaf1 · VTEP 封装" },
      { id: "sp", icon: "admin", label: "高速+调度中心", sub: "Spine · UDP 4789" },
      { id: "l2", icon: "truck", label: "卸车物流园", sub: "Leaf2 → VM2" },
    ],
    steps: [
      {
        tab: "1 调度先登记",
        from: "l2",
        to: "sp",
        mode: "return",
        badge: "VM2 在 Leaf2!",
        tone: "proto",
        life: "各物流园提前把停放车辆清单报给全国调度中心，找车再也不用满世界大喇叭喊。",
        proto: "BGP EVPN **Type-2** 路由通告主机 MAC/IP 与所属 VTEP，消除跨中心泛洪。",
      },
      {
        tab: "2 整车装集装箱",
        from: "vm1",
        to: "l1",
        mode: "unicast",
        badge: "完整原始车帧",
        tone: "normal",
        life: "VM1 开出来的整辆二层数据车不用拆零件，直接驶进挂着专属编号的大集装箱。",
        proto: "进入二层子接口关联 BD 与 24-bit **VNI**（最多约 1600 万隔离租户）。",
      },
      {
        tab: "3 货车跑三层高速",
        from: "l1",
        to: "sp",
        mode: "tunnel",
        badge: "UDP 4789 · VNI",
        inner: "整车 L2 帧",
        tone: "normal",
        life: "货车外套标准公网车牌上三层高速，随机选车道编号让多条高速均匀分摊车流。",
        proto: "VTEP 执行 MAC-in-UDP 封装（目的端口 `4789`，源端口哈希实现 ECMP 分担）。",
      },
      {
        tab: "4 卸箱开到 VM2",
        from: "sp",
        to: "l2",
        mode: "unicast",
        badge: "解箱直达 VM2",
        tone: "ok",
        life: "到达目标物流园后打开集装箱门，整车原封不动开出去；两台虚机像停在同一院子。",
        proto: "Leaf2 剥离外层 IP/UDP/VXLAN 头，按 VNI 映射进对应 BD 转发给 VM2。",
      },
    ],
  },

  srv6: {
    title: "附带多站行程单的顺丰特快：每到一站勾掉一行换封面",
    nodes: [
      { id: "pe1", icon: "ticket", label: "发件填行程单", sub: "PE1 · H.Encaps" },
      { id: "p1", icon: "sign", label: "指定中转站", sub: "P1 · End (SL 减 1)" },
      { id: "pe2", icon: "box", label: "终点拆箱交货", sub: "PE2 · End.DT4" },
      { id: "ce2", icon: "dorm", label: "客户 A 机房", sub: "CE2 · VRF A" },
    ],
    steps: [
      {
        tab: "1 倒序写行程单",
        from: "pe1",
        to: "p1",
        mode: "tunnel",
        badge: "封面:P1 · SL=1",
        inner: "[0:PE2, 1:P1]",
        tone: "proto",
        life: "发件站塞进一张倒序行程单：最后去 PE2 写第 0 行，先去 P1 写第 1 行，指针指着 1。",
        proto: "头节点 `H.Encaps` 插入 SRH 扩展头，Segment List 倒序存放，`SL=1`。",
      },
      {
        tab: "2 过站打勾换封面",
        from: "p1",
        to: "pe2",
        mode: "tunnel",
        badge: "封面:PE2 · SL=0",
        inner: "已勾 P1 ✓",
        tone: "normal",
        life: "中转站不用提前记整条路线，看一眼指针减 1 打个勾，把第 0 行抄到信封封面就发走。",
        proto: "P1 命中 `End` 执行 `SL--`，将 `List[0]` 复制为外层 IPv6 目的地址后转发。",
      },
      {
        tab: "3 拆箱认指令",
        from: "pe2",
        to: "pe2",
        mode: "check",
        badge: "SL=0 · End.DT4",
        tone: "warn",
        life: "终点站见指针归零，而且收件地址后缀本身写着暗号指令：“拆外封，投进 A 客户柜”。",
        proto: "128-bit SID 由 `Locator:Function:Args` 组成，`End.DT4` 解封装查 IPv4 VRF。",
      },
      {
        tab: "4 交货给客户 A",
        from: "pe2",
        to: "ce2",
        mode: "unicast",
        badge: "还原私网 IP 包",
        tone: "ok",
        life: "撕掉外层 IPv6 快递袋与行程单，原始包裹顺顺当当送进客户 A 机房。",
        proto: "中间骨干只需原生 IPv6 路由可达，无需维护 LDP 或 RSVP-TE 隧道状态。",
      },
    ],
  },

  "netconf-telemetry": {
    title: "在线审批表改配置 + 快递柜主动弹微信通知",
    nodes: [
      { id: "ops", icon: "form", label: "运维控制台", sub: "Controller / Collector" },
      { id: "draft", icon: "shield", label: "草稿箱 + 校验", sub: "YANG · candidate" },
      { id: "dev", icon: "server", label: "网络设备", sub: "running 配置 + 探针" },
      { id: "bell", icon: "bell", label: "秒级告警大屏", sub: "gRPC Dial-Out" },
    ],
    steps: [
      {
        tab: "1 按模板填草稿",
        from: "ops",
        to: "draft",
        mode: "unicast",
        badge: "edit-config 草稿",
        tone: "normal",
        life: "改配置不再手工一行行敲命令怕漏敲，而是按固定在线表单先把改动填进草稿箱。",
        proto: "NETCONF（TCP `830` / SSH）按 **YANG** 模型下发 XML RPC 写入 `candidate` 库。",
      },
      {
        tab: "2 校验无误提交",
        from: "draft",
        to: "dev",
        mode: "check",
        badge: "全表校验 → commit",
        tone: "ok",
        life: "系统先整张表查错：填错一格整单退回绝不改一半，全部合格再一键生效。",
        proto: "支持 `validate` 校验、原子 `commit` 提交与回滚，告别 CLI 屏幕抓取。",
      },
      {
        tab: "3 主动推送状态",
        from: "dev",
        to: "bell",
        mode: "unicast",
        badge: "每秒主动弹通知",
        tone: "proto",
        life: "监控就像智能快递柜主动发微信通知，不用每隔五分钟自己跑下楼翻箱倒柜问一遍。",
        proto: "Telemetry **Dial-Out** 由设备主动经 gRPC + Protobuf 毫秒/秒级推送指标。",
      },
      {
        tab: "4 告别旧式催问",
        from: "ops",
        to: "dev",
        mode: "return",
        badge: "按需低负载订阅",
        tone: "normal",
        life: "一次订阅长期推送，设备 CPU 轻松很多，瞬时微突发抖动也能被完整抓下来。",
        proto: "对比 SNMP 分钟级轮询，流式遥测兼顾高精度与大规模可扩展性。",
      },
    ],
  },

  "cutover-tshoot": {
    title: "货车过限高桥洞（PMTUD 黑洞）+ 保安拦走劝返信",
    nodes: [
      { id: "srv", icon: "warehouse", label: "发件仓库", sub: "服务器 · DF=1 1500B" },
      { id: "fw", icon: "shield", label: "一刀切保安", sub: "防火墙禁 ICMP" },
      { id: "tun", icon: "bridge", label: "限高桥洞 1460B", sub: "隧道 / PPPoE 出口" },
      { id: "pc", icon: "user", label: "等货用户", sub: "小包通 · 网页卡死" },
    ],
    steps: [
      {
        tab: "1 小轿车畅通",
        from: "srv",
        to: "pc",
        mode: "unicast",
        badge: "小轿车 64B 咻过",
        tone: "ok",
        life: "小轿车（ping 和握手）车身矮，轻松钻过 1460B 限高桥洞，让人误以为路完全正常。",
        proto: "ICMP Echo 与 TCP 三次握手报文很小，未触及隧道封装后的 MTU 上限。",
      },
      {
        tab: "2 大货车撞限高",
        from: "srv",
        to: "tun",
        mode: "block",
        badge: "1500B 严禁拆货",
        barrier: "限高 1460B!",
        tone: "fault",
        life: "满载 1500B 大货车贴着“严禁中途拆箱”封条冲进桥洞，当场卡在门口被交警劝返。",
        proto: "数据包设 `DF=1`（不分片）且长度 > 出接口有效 MTU，被隧道入口直接丢弃。",
      },
      {
        tab: "3 劝返信被保安扣",
        from: "tun",
        to: "fw",
        mode: "block",
        badge: "请换 1460 矮车!",
        barrier: "保安禁 ICMP",
        tone: "warn",
        life: "交警好心托人捎信让仓库换矮车，偏偏半路保安把所有捎信的全拦下了，仓库傻等重发。",
        proto: "ICMP `Type=3 Code=4`（需分片但 DF=1）被沿途拦截，形成 **PMTUD 黑洞**。",
      },
      {
        tab: "4 源头换矮车解决",
        from: "srv",
        to: "pc",
        mode: "tunnel",
        badge: "MSS=1360 安全过",
        inner: "加密网页",
        tone: "ok",
        life: "正确做法：放行劝返信 + 直接叮嘱仓库装车别超过桥洞高度，割接前再加定时自回退锁。",
        proto: "放通 ICMP T3C4 并在出口配 `tcp adjust-mss`（VRP 8 割接配 `commit trial`）。",
      },
    ],
  },
};

const PAA_STATE = new Map();
const PAA_CONTROLLERS = new Set();
const PAA_STEP_MS = 3600;
const PAA_SVG_W = 760;
const PAA_SVG_H = 248;

function paaReducedMotion() {
  try {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch {
    return false;
  }
}

function paaGetState(topicId, stepCount) {
  let st = PAA_STATE.get(topicId);
  if (!st) {
    st = { idx: 0, playing: !paaReducedMotion() };
    PAA_STATE.set(topicId, st);
  }
  st.idx = stepCount > 0 ? ((st.idx % stepCount) + stepCount) % stepCount : 0;
  return st;
}

function paaNodeLayout(nodes) {
  const n = nodes.length;
  const w = n >= 4 ? 148 : 172;
  const h = 92;
  const cy = 136;
  const xs = n === 3 ? [126, 380, 634] : [96, 285, 475, 664];
  const map = {};
  const list = nodes.map((nd, i) => {
    const x = xs[i] !== undefined ? xs[i] : 100 + i * 180;
    const item = { ...nd, x, y: cy, w, h, left: x - w / 2, top: cy - h / 2 };
    map[nd.id] = item;
    return item;
  });
  return { list, map, w, h, cy };
}

function paaBadgeWidth(text, minW = 86, maxW = 204) {
  let units = 0;
  for (const ch of String(text || "")) {
    units += ch.charCodeAt(0) > 127 ? 10.2 : 6.1;
  }
  return Math.max(minW, Math.min(maxW, Math.round(units + 22)));
}

function paaQuadPoint(x0, y0, cx, cy, x1, y1, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

function paaBuildPaths(step, map) {
  const src = map[step.from];
  if (!src) return [];
  const targets = Array.isArray(step.to) ? step.to : [step.to];
  return targets
    .map((tid) => {
      const dst = map[tid];
      if (!dst) return null;
      const span = Math.abs(dst.x - src.x);
      if (step.mode === "return") {
        const y0 = src.top + src.h;
        const y1 = dst.top + dst.h;
        const lift = span > 420 ? 58 : span > 260 ? 52 : 46;
        const cx = (src.x + dst.x) / 2;
        const cy = Math.min(PAA_SVG_H - 8, y0 + lift);
        return { src, dst, x0: src.x, y0, cx, cy, x1: dst.x, y1 };
      }
      const y0 = src.top;
      const y1 = dst.top;
      const lift = span > 420 ? 84 : span > 260 ? 78 : 74;
      const cx = (src.x + dst.x) / 2;
      const cy = Math.max(6, y0 - lift);
      return { src, dst, x0: src.x, y0, cx, cy, x1: dst.x, y1 };
    })
    .filter(Boolean);
}

function paaRenderSvgInner(topicId, scene, stepIdx) {
  const step = scene.steps[stepIdx] || scene.steps[0];
  const tone = PAA_TONES[step.tone] || PAA_TONES.normal;
  const { list, map } = paaNodeLayout(scene.nodes);
  const targets = new Set(Array.isArray(step.to) ? step.to : [step.to]);
  const paths = paaBuildPaths(step, map);
  const markerId = `paa-arr-${escHtml(topicId)}`;

  const baseLinks = list
    .slice(0, -1)
    .map((nd, i) => {
      const nx = list[i + 1];
      return `<line x1="${nd.left + nd.w}" y1="${nd.y}" x2="${nx.left}" y2="${nx.y}" class="paa-base-link"/>`;
    })
    .join("");

  let activeEdges = "";
  let overlayLayer = "";
  let movingLayer = "";

  if (step.mode === "check") {
    const focus = map[Array.isArray(step.to) ? step.to[0] : step.to] || map[step.from];
    const bw = paaBadgeWidth(step.badge, 122, 228);
    if (focus) {
      activeEdges = `
        <rect class="paa-pulse-rect" x="${focus.left - 4}" y="${focus.top - 4}" width="${focus.w + 8}" height="${focus.h + 8}" rx="16" stroke="${tone.stroke}"/>
        ${
          step.from !== focus.id && map[step.from]
            ? `<path d="M ${map[step.from].x} ${map[step.from].top} Q ${(map[step.from].x + focus.x) / 2} 30 ${focus.x} ${focus.top}"
                fill="none" stroke="${tone.stroke}" stroke-width="2" stroke-dasharray="6 5" opacity="0.72" marker-end="url(#${markerId})"/>`
            : ""
        }
      `;
      movingLayer = `
        <g class="paa-mover" data-kind="check" data-x="${focus.x}" data-y="${focus.top - 28}">
          <rect x="${-bw / 2}" y="-14" width="${bw}" height="28" rx="14" fill="var(--bg-card)" stroke="${tone.stroke}" stroke-width="2"/>
          <text x="0" y="4.2" text-anchor="middle" fill="${tone.text}" font-size="11.2" font-weight="700" font-family="var(--font-sans)">${escHtml(step.badge)}</text>
        </g>
      `;
    }
  } else {
    if (step.mode === "broadcast" && map[step.from]) {
      const s = map[step.from];
      activeEdges += `
        <circle class="paa-radar" data-delay="0" cx="${s.x}" cy="${s.y}" r="24" stroke="${tone.stroke}"/>
        <circle class="paa-radar" data-delay="0.5" cx="${s.x}" cy="${s.y}" r="24" stroke="${tone.stroke}"/>
      `;
    }
    paths.forEach((p, pi) => {
      const d = `M ${p.x0} ${p.y0} Q ${p.cx} ${p.cy} ${p.x1} ${p.y1}`;
      if (step.mode === "block") {
        const bp = paaQuadPoint(p.x0, p.y0, p.cx, p.cy, p.x1, p.y1, 0.8);
        const barW = paaBadgeWidth(step.barrier || "已拦截", 88, 152);
        const barY = bp.y > 52 ? -37 : 16;
        const barTy = barY + 14;
        const tokW = paaBadgeWidth(step.badge, 92, 174);
        activeEdges += `
          <path d="${d}" fill="none" stroke="var(--border-strong)" stroke-width="1.6" stroke-dasharray="4 5" opacity="0.65"/>
          <path d="${d}" fill="none" stroke="${tone.stroke}" stroke-width="2.4" stroke-dasharray="6 5" class="paa-dash-anim"/>
        `;
        overlayLayer += `
          <g class="paa-barrier" transform="translate(${bp.x.toFixed(1)}, ${bp.y.toFixed(1)})">
            <circle r="12.5" fill="var(--fault-soft)" stroke="var(--fault)" stroke-width="2"/>
            <path d="M -4.2 -4.2 L 4.2 4.2 M 4.2 -4.2 L -4.2 4.2" stroke="var(--fault)" stroke-width="2.2" stroke-linecap="round"/>
            <rect x="${-barW / 2}" y="${barY}" width="${barW}" height="21" rx="7" fill="var(--bg-card)" stroke="var(--fault)" stroke-width="1.5"/>
            <text x="0" y="${barTy}" text-anchor="middle" fill="var(--fault)" font-size="10" font-weight="700" font-family="var(--font-sans)">${escHtml(step.barrier || "已拦截")}</text>
          </g>
        `;
        movingLayer += `
          <g class="paa-mover" data-kind="block" data-x0="${p.x0}" data-y0="${p.y0}" data-cx="${p.cx}" data-cy="${p.cy}" data-x1="${p.x1}" data-y1="${p.y1}">
            <rect x="${-tokW / 2}" y="-13" width="${tokW}" height="26" rx="13" fill="var(--bg-card)" stroke="${tone.stroke}" stroke-width="1.9"/>
            <text x="0" y="3.8" text-anchor="middle" fill="${tone.text}" font-size="10.6" font-weight="700" font-family="var(--font-sans)">${escHtml(step.badge)}</text>
          </g>
        `;
      } else {
        activeEdges += `
          <path d="${d}" fill="none" stroke="${tone.stroke}" stroke-width="2.5" stroke-dasharray="7 5"
            class="paa-dash-anim" marker-end="url(#${markerId})"/>
        `;
        const showLabel = pi === paths.length - 1;
        if (step.mode === "tunnel" && showLabel) {
          const outerW = paaBadgeWidth(step.badge, 128, 200);
          const innerW = paaBadgeWidth(step.inner || "原始数据", 84, outerW - 18);
          movingLayer += `
            <g class="paa-mover" data-kind="arc" data-x0="${p.x0}" data-y0="${p.y0}" data-cx="${p.cx}" data-cy="${p.cy}" data-x1="${p.x1}" data-y1="${p.y1}">
              <rect x="${-outerW / 2}" y="-20" width="${outerW}" height="40" rx="11" fill="${tone.fill}" stroke="${tone.stroke}" stroke-width="2"/>
              <text x="0" y="-6.2" text-anchor="middle" fill="${tone.text}" font-size="9.6" font-weight="700" font-family="var(--font-sans)">${escHtml(step.badge)}</text>
              <rect x="${-innerW / 2}" y="-1" width="${innerW}" height="17" rx="5.5" fill="var(--bg-card)" stroke="${tone.stroke}" stroke-width="1.1"/>
              <text x="0" y="10.8" text-anchor="middle" fill="var(--text)" font-size="9.5" font-weight="600" font-family="var(--font-sans)">${escHtml(step.inner || "原始数据")}</text>
            </g>
          `;
        } else if (showLabel) {
          const tokW = paaBadgeWidth(step.badge, 98, 192);
          movingLayer += `
            <g class="paa-mover" data-kind="arc" data-x0="${p.x0}" data-y0="${p.y0}" data-cx="${p.cx}" data-cy="${p.cy}" data-x1="${p.x1}" data-y1="${p.y1}">
              <rect x="${-tokW / 2}" y="-13.5" width="${tokW}" height="27" rx="13.5" fill="var(--bg-card)" stroke="${tone.stroke}" stroke-width="2"/>
              <circle cx="${-tokW / 2 + 11}" cy="0" r="3.6" fill="${tone.stroke}"/>
              <text x="5" y="3.8" text-anchor="middle" fill="${tone.text}" font-size="10.6" font-weight="700" font-family="var(--font-sans)">${escHtml(step.badge)}</text>
            </g>
          `;
        } else {
          movingLayer += `
            <g class="paa-mover" data-kind="arc" data-x0="${p.x0}" data-y0="${p.y0}" data-cx="${p.cx}" data-cy="${p.cy}" data-x1="${p.x1}" data-y1="${p.y1}">
              <circle r="6.5" fill="${tone.stroke}" stroke="var(--bg-card)" stroke-width="2"/>
            </g>
          `;
        }
      }
    });
  }

  const nodesSvg = list
    .map((nd) => {
      const isSrc = nd.id === step.from;
      const isDst = targets.has(nd.id);
      const isActive = isSrc || isDst;
      const roleTag = isSrc && isDst ? "核验" : isSrc ? "发起" : isDst ? (step.mode === "block" ? "受阻" : "到达") : "";
      const cardStroke = isActive ? tone.stroke : "var(--border-strong)";
      const cardFill = isActive ? tone.fill : "var(--bg-card)";
      const iconBg = isActive ? "var(--bg-card)" : "var(--bg-card-2)";
      const iconStroke = isActive ? tone.stroke : "var(--text-2)";
      const iconMarkup = PAA_ICONS[nd.icon] || PAA_ICONS.box;
      return `
        <g class="paa-node ${isActive ? "is-active" : ""}">
          <rect x="${nd.left}" y="${nd.top}" width="${nd.w}" height="${nd.h}" rx="13"
            fill="${cardFill}" stroke="${cardStroke}" stroke-width="${isActive ? 2.1 : 1.2}"/>
          ${
            roleTag
              ? `<rect x="${nd.left + nd.w - 38}" y="${nd.top + 6}" width="32" height="16" rx="8" fill="var(--bg-card)" stroke="${tone.stroke}" stroke-width="1"/>
                 <text x="${nd.left + nd.w - 22}" y="${nd.top + 17.2}" text-anchor="middle" fill="${tone.text}" font-size="8.8" font-weight="700" font-family="var(--font-sans)">${roleTag}</text>`
              : ""
          }
          <circle cx="${nd.x}" cy="${nd.top + 28}" r="16.5" fill="${iconBg}" stroke="${isActive ? tone.stroke : "var(--border)"}" stroke-width="1.2"/>
          <g transform="translate(${nd.x - 10.5}, ${nd.top + 17.5}) scale(0.875)" fill="none" stroke="${iconStroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            ${iconMarkup}
          </g>
          <text x="${nd.x}" y="${nd.top + 62}" text-anchor="middle" fill="var(--text)" font-size="12.2" font-weight="700" font-family="var(--font-sans)">${escHtml(nd.label)}</text>
          <text x="${nd.x}" y="${nd.top + 79}" text-anchor="middle" fill="var(--text-3)" font-size="9.5" font-weight="500" font-family="var(--font-mono)">${escHtml(nd.sub)}</text>
        </g>
      `;
    })
    .join("");

  return `
    <defs>
      <marker id="${markerId}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
        <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${tone.stroke}"/>
      </marker>
    </defs>
    ${baseLinks}
    ${activeEdges}
    ${nodesSvg}
    ${overlayLayer}
    ${movingLayer}
  `;
}

function paaApplyFrame(svg, progress) {
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  svg.querySelectorAll(".paa-mover").forEach((el) => {
    const kind = el.dataset.kind;
    if (kind === "check") {
      const x = Number(el.dataset.x);
      const y = Number(el.dataset.y) - Math.sin(progress * Math.PI * 2) * 3.5;
      el.setAttribute("transform", `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);
      return;
    }
    const x0 = Number(el.dataset.x0);
    const y0 = Number(el.dataset.y0);
    const cx = Number(el.dataset.cx);
    const cy = Number(el.dataset.cy);
    const x1 = Number(el.dataset.x1);
    const y1 = Number(el.dataset.y1);
    let t = 0.5;
    if (kind === "block") {
      if (progress < 0.48) {
        t = 0.08 + ease(progress / 0.48) * 0.36;
      } else if (progress < 0.66) {
        t = 0.44 - ease((progress - 0.48) / 0.18) * 0.14;
      } else {
        t = 0.3;
      }
    } else {
      const fly = Math.min(1, progress / 0.72);
      t = 0.1 + ease(fly) * 0.78;
    }
    const pt = paaQuadPoint(x0, y0, cx, cy, x1, y1, t);
    el.setAttribute("transform", `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
  });

  svg.querySelectorAll(".paa-radar").forEach((c) => {
    const delay = Number(c.dataset.delay || 0);
    const p = (progress * 1.4 + delay) % 1;
    c.setAttribute("r", (24 + p * 64).toFixed(1));
    c.setAttribute("opacity", ((1 - p) * 0.65).toFixed(2));
  });

  svg.querySelectorAll(".paa-pulse-rect").forEach((r) => {
    const op = 0.42 + 0.45 * Math.sin(progress * Math.PI * 2);
    r.setAttribute("opacity", op.toFixed(2));
  });
}

function paaRenderMarkup(topicId, scene, st) {
  const step = scene.steps[st.idx] || scene.steps[0];
  const tone = PAA_TONES[step.tone] || PAA_TONES.normal;
  const tabsHtml = scene.steps
    .map(
      (s, i) => `
        <button type="button" class="paa-step-pill ${i === st.idx ? "is-active" : ""}" data-paa-step="${i}" aria-pressed="${i === st.idx}">
          ${escHtml(s.tab)}
        </button>
      `
    )
    .join("");
  return `
    <div class="paa-head">
      <div class="paa-title-wrap">
        <span class="paa-kicker">动态类比图</span>
        <span class="paa-title">${escHtml(scene.title)}</span>
      </div>
      <div class="paa-controls">
        <span class="paa-counter">${st.idx + 1} / ${scene.steps.length}</span>
        <button type="button" class="paa-btn" data-paa-act="prev" aria-label="上一步">‹ 上一步</button>
        <button type="button" class="paa-btn is-primary" data-paa-act="toggle" aria-pressed="${st.playing}">${st.playing ? "暂停" : "播放"}</button>
        <button type="button" class="paa-btn" data-paa-act="next" aria-label="下一步">下一步 ›</button>
      </div>
    </div>
    <div class="paa-stage">
      <svg class="paa-svg" viewBox="0 0 ${PAA_SVG_W} ${PAA_SVG_H}" role="img" aria-label="${escHtml(scene.title)} · ${escHtml(step.tab)}">
        ${paaRenderSvgInner(topicId, scene, st.idx)}
      </svg>
      <div class="paa-progress" aria-hidden="true"><span class="paa-progress-bar" style="background:${tone.stroke};width:${st.playing ? "0%" : "100%"}"></span></div>
    </div>
    <div class="paa-steps" role="tablist" aria-label="类比步骤切换">${tabsHtml}</div>
    <div class="paa-caption is-${escHtml(step.tone || "normal")}">
      <div class="paa-cap-row">
        <span class="paa-cap-tag">生活画面</span>
        <span class="paa-cap-text">${formatPlainRich(step.life)}</span>
      </div>
      <div class="paa-cap-row is-proto">
        <span class="paa-cap-tag">对应协议</span>
        <span class="paa-cap-text">${formatPlainRich(step.proto)}</span>
      </div>
    </div>
  `;
}

export function renderPlainAnalogyAnim(topicId) {
  const scene = PLAIN_ANALOGY_SCENES[topicId];
  if (!scene) return "";
  const st = paaGetState(topicId, scene.steps.length);
  return `<div class="paa-box" data-paa-topic="${escHtml(topicId)}">${paaRenderMarkup(topicId, scene, st)}</div>`;
}

export function destroyPlainAnalogyAnims() {
  PAA_CONTROLLERS.forEach((stop) => {
    try {
      stop();
    } catch {
      // ignore teardown errors
    }
  });
  PAA_CONTROLLERS.clear();
}

export function initPlainAnalogyAnims(root = document) {
  destroyPlainAnalogyAnims();
  if (!root || typeof root.querySelectorAll !== "function") return;
  const boxes = root.querySelectorAll(".paa-box[data-paa-topic]");
  const reduced = paaReducedMotion();

  boxes.forEach((box) => {
    const topicId = box.dataset.paaTopic;
    const scene = PLAIN_ANALOGY_SCENES[topicId];
    if (!scene) return;
    const st = paaGetState(topicId, scene.steps.length);
    let rafId = null;
    let hovered = false;
    let elapsed = 0;
    let lastTs = 0;
    let alive = true;

    const syncStaticFrame = () => {
      const svg = box.querySelector(".paa-svg");
      if (svg) paaApplyFrame(svg, reduced ? 0.5 : 0.38);
    };

    const paint = () => {
      box.innerHTML = paaRenderMarkup(topicId, scene, st);
      elapsed = 0;
      lastTs = 0;
      syncStaticFrame();
    };

    const tick = (ts) => {
      if (!alive || !box.isConnected) {
        stop();
        return;
      }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(80, Math.max(0, ts - lastTs));
      lastTs = ts;
      if (st.playing && !hovered && !document.hidden) {
        elapsed += dt;
        if (elapsed >= PAA_STEP_MS) {
          st.idx = (st.idx + 1) % scene.steps.length;
          paint();
        } else {
          const p = elapsed / PAA_STEP_MS;
          const svg = box.querySelector(".paa-svg");
          if (svg) paaApplyFrame(svg, p);
          const bar = box.querySelector(".paa-progress-bar");
          if (bar) bar.style.width = `${(p * 100).toFixed(1)}%`;
        }
      }
      if (st.playing && alive) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const ensureLoop = () => {
      if (st.playing && !reduced && !rafId && alive) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onClick = (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!btn || !box.contains(btn)) return;
      if (btn.dataset.paaStep !== undefined) {
        st.idx = Number(btn.dataset.paaStep) || 0;
        paint();
        ensureLoop();
        return;
      }
      const act = btn.dataset.paaAct;
      if (act === "prev") {
        st.idx = (st.idx - 1 + scene.steps.length) % scene.steps.length;
        paint();
        ensureLoop();
      } else if (act === "next") {
        st.idx = (st.idx + 1) % scene.steps.length;
        paint();
        ensureLoop();
      } else if (act === "toggle") {
        st.playing = !st.playing;
        const toggleBtn = box.querySelector('[data-paa-act="toggle"]');
        if (toggleBtn) {
          toggleBtn.textContent = st.playing ? "暂停" : "播放";
          toggleBtn.setAttribute("aria-pressed", String(st.playing));
        }
        if (st.playing) {
          lastTs = 0;
          if (!rafId) rafId = requestAnimationFrame(tick);
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    };

    const onEnter = () => {
      hovered = true;
    };
    const onLeave = () => {
      hovered = false;
      lastTs = 0;
    };

    box.addEventListener("click", onClick);
    box.addEventListener("mouseenter", onEnter);
    box.addEventListener("mouseleave", onLeave);
    syncStaticFrame();
    ensureLoop();

    const stop = () => {
      alive = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      box.removeEventListener("click", onClick);
      box.removeEventListener("mouseenter", onEnter);
      box.removeEventListener("mouseleave", onLeave);
    };
    PAA_CONTROLLERS.add(stop);
  });
}
