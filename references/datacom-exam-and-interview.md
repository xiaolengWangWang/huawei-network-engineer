# Huawei Datacom Exam and Interview Guide

Reference map for HCIA/HCIP/HCIE-Datacom scope, high-frequency interview questions, and resume optimization.

## 1. Datacom Certification Scope Map

### HCIA-Datacom (Entry)

- OSI / TCP-IP encapsulation, ARP, ICMP, IPv4 subnetting and VLSM.
- Ethernet switching: MAC learning, VLAN, Access/Trunk/Hybrid ports, STP/RSTP basics, Eth-Trunk.
- Routing basics: static routes, floating static routes, single-area OSPF basics.
- Network services and security: DHCP, ACL, NAT (Static/NAPT/Easy-IP/NAT Server), Telnet/SSH, AAA basics.
- IPv6 basics, WLAN fundamentals, SDN and Python network automation concepts.

### HCIP-Datacom (Professional)

- **Core**: Multi-area OSPF (LSA 1/2/3/4/5/7, Stub/Totally Stub/NSSA, route aggregation, authentication), IS-IS (Level-1/Level-2, DIS vs. DR), BGP (4 packet types, 6 states, 13-step Huawei path selection, RR, Confederation), Route-Policy, IP-Prefix, Policy-Based Routing (PBR).
- **High Availability**: MSTP + VRRP load balancing, BFD linkage, Eth-Trunk LACP, iStack/CSS.
- **Enterprise/Campus/WAN Subtracks**: MPLS LDP and MPLS BGP VPN, VXLAN/EVPN basics, IPsec/GRE/DSVPN, USG security policies and HRP dual-system hot standby, QoS (classification, marking, congestion management/avoidance).

### HCIE-Datacom (Expert)

- Complex multi-protocol redistribution and loop/sub-optimal path prevention (tag + route-policy).
- Large-scale campus VXLAN + BGP EVPN fabric and iMaster NCE-Campus automation.
- WAN MPLS TE, SRv6, SD-WAN architecture and troubleshooting.
- End-to-end fault isolation under time pressure and live-network cutover/migration design.

## 2. High-Frequency Huawei Datacom Interview Questions

Use the 3-step answer format: **Core Principle** -> **Huawei VRP / Protocol Detail** -> **Real Fault Case or Verification**.

1. **OSPF neighbor stuck in Init / 2-Way / ExStart / Exchange?**
   - `Init`: One-way reachability (ACL/firewall blocking multicast 224.0.0.5 or unidirectional fiber).
   - `2-Way`: Normal between DROther routers on a broadcast network; if stuck unexpectedly, check `priority 0` on all peers.
   - `ExStart/Exchange`: Most commonly **MTU mismatch** (when `ospf mtu-enable` is set) or duplicate Router ID. Verify with `display ospf error`.
2. **Huawei BGP path selection order (top attributes)?**
   - Valid next-hop required first. Then: `PrefVal` (Huawei-proprietary, local to router, highest wins) -> `Local_Pref` (AS-wide, highest wins) -> Locally originated (manual summary > auto summary > network > import-route) -> Shortest `AS_Path` -> `Origin` (IGP > EGP > Incomplete) -> Lowest `MED` -> eBGP over iBGP -> Lowest IGP cost to Next_Hop.
3. **Why combine MSTP with VRRP in a dual-core campus network?**
   - Align the MSTP root bridge for Instance X with the VRRP Master for the corresponding VLANs. Otherwise, traffic takes a suboptimal path across the inter-core trunk (layer-2 detour) before reaching the VRRP Master.
4. **Difference between Route-Policy and PBR (Policy-Based Routing)?**
   - Route-Policy operates on the **control plane** (filtering or modifying routing protocol attributes during import/export). PBR operates on the **data plane** (overriding the routing table to forward matched traffic to a specified next-hop, e.g., dual-ISP steering).
5. **Why does ping fail through a Huawei USG firewall even when routes are correct?**
   - Check in order: interface added to security zone -> `security-policy` permits source-zone to destination-zone -> `service-manage ping permit` on interface (if pinging firewall itself) -> NAT policy / reverse route check -> `display firewall session table` and `display firewall statistic system discard`.
6. **What happens during a TCP 3-way handshake and how do firewalls track it?**
   - SYN -> SYN-ACK -> ACK. Stateful firewalls (USG) create a session entry on the initial SYN (`display firewall session table`). Asymmetric routing where SYN goes through FW-A and SYN-ACK returns through FW-B causes session drops unless HRP state sync is enabled.
7. **VLAN Trunk vs. Hybrid port on Huawei switches?**
   - Trunk only strips the tag of the PVID VLAN; Hybrid can strip tags (untagged) for multiple VLANs on egress, useful for voice/data or isolated-VLAN scenarios.

## 3. Resume Bullet Optimization Formula

Transform passive duty statements into Huawei engineering impact:

- **Formula**: `[Action Verb] + [Huawei Device/Protocol Stack] + [Scale/Constraint] + [Measurable Outcome]`
- **Weak**: Responsible for company switch and firewall maintenance.
- **Strong**: Designed and deployed a dual-core campus network (Huawei S7706 CSS + 28 S5735 access switches + USG6600 HRP) using MSTP, VRRP, OSPF, and LACP Eth-Trunk for 1,200+ endpoints, achieving sub-second failover and zero unplanned downtime during core cutover.
- **Strong (Automation)**: Built Python (Netmiko) daily inspection and configuration backup scripts for 65 Huawei switches and routers, cutting routine patrol time from 3 hours to 8 minutes and catching optical-module degradation early.
