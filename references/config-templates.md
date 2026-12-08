# Huawei VRP Configuration Templates

Standardized, production-aligned templates for Huawei S-series switches, AR routers, and USG firewalls. Adapt interface names, VLAN IDs, and IP prefixes to match the user's topology.

## 1. Campus Aggregation/Core Switch (VLAN + Eth-Trunk + MSTP + VRRP + OSPF)

Target: Huawei S5700/S6700/S7700 (VRP5). For CloudEngine (VRP8), add `commit` at the end.

```text
system-view
sysname SW-CORE-A

# 1. Create VLANs
vlan batch 10 20 99 100

# 2. Configure LACP Eth-Trunk to peer core switch
interface Eth-Trunk 1
 description TO-SW-CORE-B
 mode lacp-static
 port link-type trunk
 port trunk allow-pass vlan 10 20 99 100
 trunkport GigabitEthernet 0/0/23 to 0/0/24
quit

# 3. Configure MSTP region (must match across all switches in region)
stp mode mstp
stp region-configuration
 region-name CAMPUS-RG1
 revision-level 1
 instance 1 vlan 10
 instance 2 vlan 20
 active region-configuration
quit
stp instance 1 root primary
stp instance 2 root secondary

# 4. Configure VLANIF gateways and VRRP (load sharing across Core A and Core B)
interface Vlanif 10
 description OFFICE-VLAN10
 ip address 10.10.10.252 255.255.255.0
 vrrp vrid 10 virtual-ip 10.10.10.254
 vrrp vrid 10 priority 120
 vrrp vrid 10 preempt-mode timer delay 20
 vrrp vrid 10 track interface GigabitEthernet 0/0/1 reduced 30
quit

interface Vlanif 20
 description SERVER-VLAN20
 ip address 10.10.20.252 255.255.255.0
 vrrp vrid 20 virtual-ip 10.10.20.254
 vrrp vrid 20 priority 100
quit

# 5. Uplink interconnect to egress router/firewall
interface Vlanif 100
 description TO-FW-EGRESS
 ip address 172.16.100.2 255.255.255.252
quit

# 6. OSPF routing
ospf 1 router-id 1.1.1.1
 silent-interface Vlanif 10
 silent-interface Vlanif 20
 area 0.0.0.0
  network 10.10.10.0 0.0.0.255
  network 10.10.20.0 0.0.0.255
  network 172.16.100.0 0.0.0.3
quit
return
save
```

**Verification**: `display eth-trunk 1`, `display stp brief`, `display vrrp brief`, `display ospf peer brief`.

## 2. Access Switch Hardening (VLAN + Access/Trunk + BPDU Protection)

```text
system-view
sysname SW-ACC-01
vlan batch 10 20 99

# Uplink trunk
interface GigabitEthernet 0/0/24
 description TO-SW-CORE-A
 port link-type trunk
 port trunk allow-pass vlan 10 20 99
 undo port trunk allow-pass vlan 1
quit

# User access ports with edged-port and BPDU protection
stp bpdu-protection
port-group group-member GigabitEthernet 0/0/1 to GigabitEthernet 0/0/20
 port link-type access
 port default vlan 10
 stp edged-port enable
quit

# Management interface
interface Vlanif 99
 ip address 10.10.99.11 255.255.255.0
quit
ip route-static 0.0.0.0 0.0.0.0 10.10.99.254
return
save
```

## 3. Egress Router (NAT Easy-IP + Static Default + OSPF Default Originate)

Target: Huawei AR series router.

```text
system-view
sysname AR-EGRESS-01

interface GigabitEthernet 0/0/0
 description TO-ISP
 ip address 203.0.113.2 255.255.255.252
quit

interface GigabitEthernet 0/0/1
 description TO-CORE
 ip address 172.16.100.1 255.255.255.252
quit

# Allow internal subnets for outbound NAT
acl number 2000
 rule 5 permit source 10.10.0.0 0.0.255.255
quit

interface GigabitEthernet 0/0/0
 nat outbound 2000
quit

# Default route to ISP and advertise into OSPF
ip route-static 0.0.0.0 0.0.0.0 203.0.113.1
ospf 1 router-id 2.2.2.2
 default-route-advertise
 area 0.0.0.0
  network 172.16.100.0 0.0.0.3
quit
return
save
```

## 4. Huawei USG Firewall (Zones + Security Policy + Source NAT + NAT Server)

Target: Huawei USG6000 / USG6000V.

```text
system-view
sysname FW-EDGE-01

interface GigabitEthernet 1/0/0
 description TO-TRUST-CORE
 ip address 172.16.100.1 255.255.255.252
 service-manage ping permit
 service-manage ssh permit
quit

interface GigabitEthernet 1/0/1
 description TO-UNTRUST-ISP
 ip address 203.0.113.2 255.255.255.252
 service-manage ping permit
quit

# Bind interfaces to security zones (mandatory on USG)
firewall zone trust
 add interface GigabitEthernet 1/0/0
quit
firewall zone untrust
 add interface GigabitEthernet 1/0/1
quit

# Security policy: permit internal users to internet
security-policy
 rule name PERMIT_TRUST_TO_UNTRUST
  source-zone trust
  destination-zone untrust
  source-address 10.10.0.0 mask 255.255.0.0
  action permit
 rule name PERMIT_LOCAL_OSPF
  source-zone local
  source-zone trust
  destination-zone local
  destination-zone trust
  service ospf
  action permit
quit

# NAT policy: Easy-IP for outbound internet access
nat-policy
 rule name NAT_TRUST_TO_UNTRUST
  source-zone trust
  destination-zone untrust
  source-address 10.10.0.0 mask 255.255.0.0
  action source-nat easy-ip
quit

# Publish internal web server (DNAT)
nat server WEB_PUB protocol tcp global 203.0.113.2 8443 inside 10.10.20.10 443 no-reverse

ip route-static 0.0.0.0 0.0.0.0 203.0.113.1
ip route-static 10.10.0.0 255.255.0.0 172.16.100.2
return
save
```

**Verification**: `display zone`, `display security-policy rule all`, `display firewall session table`.

## 5. Site-to-Site IPsec VPN (IKEv2 on AR Router)

```text
# 1. Interesting traffic ACL
acl number 3001
 rule 5 permit ip source 10.10.10.0 0.0.0.255 destination 10.20.10.0 0.0.0.255
quit

# 2. IKE proposal and peer
ike proposal 10
 encryption-algorithm aes-256
 dh group14
 authentication-algorithm sha2-256
 integrity-algorithm hmac-sha2-256
 prf hmac-sha2-256
quit

ike peer PEER-BRANCH
 undo version 1
 pre-shared-key cipher Huawei@2026!
 ike-proposal 10
 remote-address 198.51.100.2
quit

# 3. IPsec proposal and policy
ipsec proposal PROP-BRANCH
 esp authentication-algorithm sha2-256
 esp encryption-algorithm aes-256
quit

ipsec policy POLICY-BRANCH 10 isakmp
 security acl 3001
 ike-peer PEER-BRANCH
 proposal PROP-BRANCH
quit

# 4. Apply on WAN interface (ensure NAT exempts ACL 3001 first!)
interface GigabitEthernet 0/0/0
 ipsec policy POLICY-BRANCH
quit
```

**Gotcha**: If outbound NAT runs on the same WAN interface, add a `rule deny` for the VPN interesting traffic before the `rule permit` in the NAT ACL so VPN packets are not NATed before encryption.
