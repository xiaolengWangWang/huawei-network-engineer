# Huawei VRP Command Cheatsheet

Quick reference for Huawei VRP (S-series switches, AR/NE routers, USG firewalls). Use this to avoid Cisco-Huawei syntax errors and to select exact diagnostic commands.

## 1. Cisco vs. Huawei VRP Syntax Mapping

| Function | Cisco IOS (Do NOT use) | Huawei VRP (Use this) |
| --- | --- | --- |
| Enter config mode | `configure terminal` | `system-view` |
| Exit one level | `exit` | `quit` |
| Return to user view | `end` | `return` |
| Negate command | `no <cmd>` | `undo <cmd>` |
| Enable interface | `no shutdown` | `undo shutdown` |
| Show running config | `show running-config` | `display current-configuration` |
| Show saved config | `show startup-config` | `display saved-configuration` |
| Save config | `write memory` | `save` (user view) |
| Apply candidate configuration | N/A | `commit` on platforms using candidate configuration |
| Show routing table | `show ip route` | `display ip routing-table` |
| Show interface summary | `show ip interface brief` | `display ip interface brief` / `display interface brief` |
| Access port | `switchport mode access` | `port link-type access` |
| Trunk port | `switchport mode trunk` | `port link-type trunk` |
| Trunk allowed VLANs | `switchport trunk allowed vlan 10,20` | `port trunk allow-pass vlan 10 20` |
| Ping with source | `ping 1.1.1.1 source 2.2.2.2` | `ping -a 2.2.2.2 1.1.1.1` |
| Traceroute | `traceroute 1.1.1.1` | `tracert 1.1.1.1` |

## 2. Core System and Management Commands

```text
system-view
sysname SW-CORE-01
clock timezone BJ add 08:00:00
stelnet server enable
ssh authentication-type default password
user-interface vty 0 4
 authentication-mode aaa
 protocol inbound ssh
```

This SSH excerpt assumes management reachability, server key material and a permitted AAA user. Check the supported SSH and authentication commands for the device and confirm access from a second session before changing the management path.

## 3. Layer 2 Switching and Diagnostics

### Configuration Commands

- Create VLANs in batch: `vlan batch 10 20 30 100`
- Access port: `port link-type access` + `port default vlan 10`
- Trunk port: `port link-type trunk` + `port trunk allow-pass vlan 10 20` + `undo port trunk allow-pass vlan 1` (optional hardening)
- Hybrid port: `port link-type hybrid` + `port hybrid pvid vlan 10` + `port hybrid untagged vlan 10`
- LACP Eth-Trunk:
  - `interface Eth-Trunk 1`
  - `mode lacp-static` on the switches used in the lab. Check the mode names supported by the target release.
  - `trunkport GigabitEthernet 0/0/1 to 0/0/2`
- MSTP root: `stp mode mstp`, `stp instance 1 root primary`, `stp edged-port enable` (on access ports)

### Diagnostic Commands

- `display interface brief` (check PHY and Protocol status, InUti/OutUti, errors)
- `display vlan` / `display port vlan active`
- `display mac-address` / `display mac-address vlan 10`
- `display eth-trunk 1` (verify `Selected` status and LACP actor/partner info)
- `display stp brief` (verify role ROOT/DESI/ALTE and state FORWARDING/DISCARDING)
- `display lldp neighbor brief` (verify physical topology wiring)

## 4. Layer 3 Routing and High Availability Diagnostics

### ARP and IP Table

- `display arp all` / `display arp interface Vlanif 10`
- `display ip interface brief`
- `display ip routing-table` / `display ip routing-table 10.1.1.0 24 verbose`
- `display ip routing-table protocol ospf`

### VRRP and BFD

- `display vrrp brief` (check Master/Backup state and Virtual IP)
- `display vrrp` (check priority, preempt timer, tracked interface)
- `display bfd session all` (check State `Up`)

### OSPF

- `display ospf peer brief` (expect `Full` where adjacency is required, and `2-Way` between two DROthers on a broadcast segment)
- `display ospf peer` (check DR/BDR, Router ID, dead timer, area ID)
- `display ospf lsdb` (inspect Router/Network/Summary/ASE LSAs)
- `display ospf error` (rapidly spot area mismatch, hello/dead timer mismatch, MTU mismatch, auth failure)
- `display ospf interface` (verify network type: Broadcast, P2P, NBMA)

### IS-IS

- `display isis peer` (healthy state: `Up`)
- `display isis lsdb`
- `display isis route`

### BGP

- `display bgp peer` (healthy state: `Established`)
- `display bgp routing-table` (check `*` valid and `>` best; inspect NextHop, LocPrf, PrefVal, MED, Path/Ogn)
- `display bgp routing-table 10.0.0.0 24` (compare validity, next hop and attributes for the same prefix)
- `display bgp routing-table peer <ip> advertised-routes`
- `display bgp routing-table peer <ip> received-routes`

## 5. ACL, NAT, IPsec VPN, and USG Firewall Diagnostics

### ACL and NAT (Router / Firewall)

- `display acl all` / `display acl 3000` (check rule hit counts)
- `display nat outbound` / `display nat server`
- `display nat session all` (verify active translations)

### IPsec VPN

- `display ike sa` (check IKE negotiation state and peer)
- `display ipsec sa` (check Child SA or IPsec SA selectors, inbound and outbound SPI, and counters exposed by the release)
- `display ipsec statistics` (check dropped packets and reason)

### Huawei USG Firewall

- `display zone` (confirm interfaces are assigned to `trust`, `untrust`, `dmz`)
- `display security-policy rule all` (check hit counts and rule order)
- `display firewall session table` / `display firewall session table verbose source global <ip>`
- `display hrp state` (active/standby firewall redundancy status)
- `display firewall statistic system discard` (identify exact drop reason: security policy, ASPF, reverse route, blackhole, etc.)

## 6. Safe Configuration Rollback and Baseline Capture

Before any production change, capture baseline outputs:

- `display version`
- `display device`
- `display current-configuration`
- `display interface brief`
- `display ip routing-table statistics`
- `display ospf peer brief` / `display bgp peer` / `display vrrp brief`

On platforms that support trial commits, verify the timeout unit and confirmation sequence for the exact release. Set aside time to validate the management path and confirm the trial. Keep an independent management path available for remote changes.
