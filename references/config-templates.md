# Huawei VRP Configuration Templates

Worked examples for Huawei S-series switches, AR routers, and USG firewalls. Check the software release, interface names, VLANs, addresses and configuration mode before use. Lines starting with `#` describe the example. Enter commands without those lines. Any `save` shown belongs after successful verification.

## 1. Campus Aggregation/Core Switch (VLAN + Eth-Trunk + MSTP + VRRP + OSPF)

This example shows Core A on an S-series switch. On Core B, use distinct physical gateway addresses with the same VRRP virtual IPs and VRIDs. Set the intended VRRP primary and MSTP root together for each VLAN. Verify that the interface tracked by VRRP actually loses state when the required uplink fails. For models with candidate configuration, verify the compatible commands and apply them with the device's documented commit sequence.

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
quit

interface GigabitEthernet 1/0/1
 description TO-UNTRUST-ISP
 ip address 203.0.113.2 255.255.255.252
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
 quit
 rule name PERMIT_PUBLISHED_HTTPS
  source-zone untrust
  destination-zone trust
  destination-address 10.10.20.10 mask 255.255.255.255
  service https
  action permit
 quit
quit

# NAT policy: Easy-IP for outbound internet access
nat-policy
 rule name NAT_TRUST_TO_UNTRUST
  source-zone trust
  destination-zone untrust
  source-address 10.10.0.0 mask 255.255.0.0
  action source-nat easy-ip
 quit
quit

# Publish internal web server (DNAT)
nat server WEB_PUB protocol tcp global 203.0.113.2 8443 inside 10.10.20.10 443 no-reverse

ip route-static 0.0.0.0 0.0.0.0 203.0.113.1
ip route-static 10.10.0.0 255.255.0.0 172.16.100.2
return
save
```

The example uses static routes. The inbound security policy matches the translated server `10.10.20.10:443`. The outside client connects to `203.0.113.2:8443`. The server's return path must pass through this firewall. [Huawei security policy and NAT processing order](https://info.support.huawei.com/info-finder/encyclopedia/en/detail?action=queryEntityDetail&keyword=Security+Policy)

Use `display zone`, `display security-policy rule all`, and `display firewall session table`. From the outside test client, confirm that TCP/8443 reaches the server and that an unpublished port fails. From the inside, verify outbound source NAT separately.

## 5. Site-to-Site IPsec VPN (IKEv2 on AR Router)

This example configures one peer. Replace the documentation address and key placeholder. On the other peer, mirror the traffic selectors and agree on the IKE and IPsec proposals. Check the exact IKEv2 syntax for the release.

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
 pre-shared-key cipher <SITE_SPECIFIC_PSK>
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

# 4. Apply on the WAN interface after configuring the NAT exemption
interface GigabitEthernet 0/0/0
 ipsec policy POLICY-BRANCH
quit
```

When the WAN also provides internet NAT, use the platform's NAT exemption mechanism for the source and destination VPN subnets. If an advanced NAT ACL is supported, put the VPN exclusion before the general internet NAT match. ACL 3001 is the IPsec selector and continues to permit the protected subnet pair.

Generate traffic between the protected subnets, then use `display ike sa` and `display ipsec sa` to verify both inbound and outbound packet counters. If only one direction increments, check the reverse route, peer selectors, and firewall policy.
