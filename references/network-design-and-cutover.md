# Enterprise/Campus Network Design and Cutover Guide

Reference templates for Huawei campus/enterprise architecture planning, IP/VLAN allocation, and live-network cutover execution.

## 1. Standard Campus Network Architecture Patterns

Choose the pattern based on endpoint scale and budget:

- **Small Office (< 200 endpoints)**: Two-tier (Core/Aggregation switch + Access switches + single/dual USG firewall or AR router).
- **Medium/Large Campus (200 to 5,000 endpoints)**: Three-tier (Core CSS/iStack + Aggregation iStack + Access switches + USG HRP egress cluster). Prefer **CSS/iStack + Eth-Trunk** over pure MSTP+VRRP to eliminate blocked links and simplify L2 topology.
- **Large Campus / Multi-Service / Cloud-Ready**: Underlay (OSPF/IS-IS) + Overlay (VXLAN + BGP EVPN) managed by iMaster NCE-Campus for unified wired/wireless policy and micro-segmentation.

## 2. IP and VLAN Allocation Table Standard

Always reserve contiguous, summarizable CIDR blocks per building/function so OSPF/BGP tables stay clean:

| VLAN ID | Name / Function | Subnet (CIDR) | Gateway | DHCP / Static | Isolation / Policy |
| --- | --- | --- | --- | --- | --- |
| 10 | Office-Floor1 | 10.10.10.0/24 | 10.10.10.254 | DHCP (.10-.200) | Permit to Server/Internet |
| 20 | Server-Prod | 10.10.20.0/24 | 10.10.20.254 | Static | Whitelist ACL / FW inspection |
| 30 | Guest-WiFi | 10.10.30.0/24 | 10.10.30.254 | DHCP | Internet only, deny RFC1918 |
| 40 | IoT-Cameras | 10.10.40.0/24 | 10.10.40.254 | Static/DHCP | Permit to NVR/SCADA only |
| 99 | Device-Mgmt | 10.10.99.0/24 | 10.10.99.254 | Static | Jump host SSH/SNMP only |
| 100 | Interconnect-FW | 172.16.100.0/30 | .1 (FW) / .2 (Core) | Static | OSPF Area 0 P2P |

### Addressing Rules

1. Never use VLAN 1 for business traffic or management.
2. Reserve `/30` (or `/31` on supported L3 links) for point-to-point interconnects and `/32` Loopback0 addresses (e.g., `10.255.0.x/32`) for OSPF/BGP Router IDs and management.
3. Align VLAN IDs with the third octet of the IP subnet whenever feasible (e.g., VLAN 10 -> `10.10.10.0/24`) to speed up operations and troubleshooting.

## 3. Live-Network Cutover Plan Template

Every cutover plan must contain these five sections:

### Phase 1: Pre-Cutover Preparation (T-24h to T-1h)

- Export full configs (`display current-configuration`) and save (`save`) on all affected devices.
- Record baseline metrics: interface UP counts, ARP entry counts, routing table counts, OSPF/BGP peer states, and key business ping/application checks.
- Pre-stage new devices, burn-in power/optics, verify optical power (`display transceiver verbose`), and pre-load non-disruptive configs offline.
- Label all patch cables at both ends before touching the rack.

### Phase 2: Cutover Execution (Maintenance Window)

Present as an ordered table with **Step, Target Device, Action/Command, Owner, Est. Duration, and Check**.

### Phase 3: Verification Checklist

- Control plane: `display ospf peer brief`, `display bgp peer`, `display vrrp brief`, `display eth-trunk`, `display hrp state`.
- Data plane: Gateway ping, cross-VLAN ping, internet egress ping/DNS, VPN tunnel traffic (`display ipsec sa`), and application owner sign-off.
- Monitoring: Confirm SNMP/Syslog/NTP sync and zero unexpected CRC/input errors on new uplinks.

### Phase 4: Rollback Trigger Criteria

Define objective stop-loss conditions before starting (for example: core business unreachable for > 15 minutes past scheduled cutover milestone, or unresolved routing loop/packet loss > 5% with < 30 minutes left in the maintenance window).

### Phase 5: Concrete Rollback Procedure

List exact physical and CLI reversal steps (reconnect original fiber uplinks, `undo` new route/policy or restore saved `.cfg` via `startup saved-configuration <backup.cfg>` and reboot if required), followed by re-running the Phase 3 verification checklist against Phase 1 baselines.
