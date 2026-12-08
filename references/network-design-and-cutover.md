# Enterprise/Campus Network Design and Cutover Guide

Reference templates for Huawei campus/enterprise architecture planning, IP/VLAN allocation, and live-network cutover execution.

## 1. Standard Campus Network Architecture Patterns

Choose the pattern based on endpoint scale and budget:

- **Small Office (< 200 endpoints)**: Two-tier (Core/Aggregation switch + Access switches + single/dual USG firewall or AR router).
- **Medium or large campus**. Evaluate a three-tier design when building or distribution boundaries justify it. Compare CSS/iStack with a dual-core design using MSTP and VRRP based on uplink capacity, failure domains, software upgrade behavior, and supported cross-device aggregation.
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

- Export the running configuration and record the startup configuration and file shown by `display startup`. Agree which configuration is the rollback baseline before overwriting a startup file. Check access to the backup and out-of-band management path.
- Record baseline metrics: interface UP counts, ARP entry counts, routing table counts, OSPF/BGP peer states, and key business ping/application checks.
- Pre-stage new devices, burn-in power/optics, verify optical power (`display transceiver verbose`), and pre-load non-disruptive configs offline.
- Label all patch cables at both ends before touching the rack.

### Phase 2: Cutover Execution (Maintenance Window)

Record each action with its owner, expected duration, acceptance evidence, and how to reverse it.

| Step | Device and action | Owner | Acceptance evidence | Reversal |
| --- | --- | --- | --- | --- |
| 1 | Connect one preconfigured access uplink | Onsite engineer | Expected LLDP neighbor and trunk VLANs | Reconnect original uplink |
| 2 | Validate a pilot client on each affected VLAN | Network and application owners | Address, gateway, DNS, and login match baseline | Move pilot clients back |
| 3 | Move the remaining uplinks in agreed batches | Onsite engineer | Key business probes pass after each batch | Reverse the affected batch |

### Phase 3: Verification Checklist

- Control plane: `display ospf peer brief`, `display bgp peer`, `display vrrp brief`, `display eth-trunk`, `display hrp state`.
- Data plane: Gateway ping, cross-VLAN ping, internet egress ping/DNS, VPN tunnel traffic (`display ipsec sa`), and application owner sign-off.
- Monitoring: Confirm SNMP/Syslog/NTP sync and zero unexpected CRC/input errors on new uplinks.

### Phase 4: Rollback Trigger Criteria

Agree on measurable rollback conditions and their owner before the change. Work back from the window end to set the latest rollback start. For a 23:00 window end, a 20-minute rollback and 10 minutes for verification give a 22:30 decision deadline. Record shorter service-specific thresholds where required.

### Phase 5: Concrete Rollback Procedure

Reverse the affected physical and configuration steps in the documented order. If the plan uses a saved startup file, verify the exact release's selection command, file path, reboot effect, and console access beforehand. Re-run the verification checklist against the recorded baseline, including an application test and management access. Save the accepted final configuration once verification passes.
