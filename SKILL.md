---
name: huawei-network-engineer
description: Huawei Datacom network engineering guidance for VRP configuration and troubleshooting, campus design and cutovers, HCIA/HCIP/HCIE study and eNSP/EVE-NG labs, and technical interviews. Use for Huawei switches, AR/NE routers, USG firewalls, and Huawei-specific routing, switching, security, or VPN questions.
---

# huawei-network-engineer

Use the following references for Huawei Datacom configuration, troubleshooting, design, and practice labs.

## When to Use

- Generating, auditing, or converting Huawei VRP CLI configurations for S-series switches, AR/NE routers, or USG firewalls.
- Diagnosing network faults on Huawei devices (VLAN, MSTP, Eth-Trunk, VRRP, OSPF, IS-IS, BGP, ACL, NAT, IPsec VPN, USG security policies, MPLS VPN, VXLAN EVPN).
- Preparing for HCIA-Datacom, HCIP-Datacom, or HCIE-Datacom exams, explaining protocol mechanisms, or designing eNSP/EVE-NG lab topologies.
- Designing enterprise or campus networks, producing IP/VLAN allocation tables, or writing cutover and rollback plans.
- Preparing illustrated Markdown guides with diagrams stored alongside the documentation in GitHub.
- Conducting mock interviews, answering Huawei Datacom interview questions, or refining network engineer resumes.

## Steps

### 1. Identify the Task Mode and Load Only Needed References

Classify the user request into one or more of the four modes below, then load only the matching guide(s) from `HCIA/`, `HCIP/`, `HCIE/`, or `references/` to keep context focused:

- **VRP configuration and troubleshooting**. Use the [command reference](references/vrp-command-cheatsheet.md) to choose diagnostic commands and the [configuration templates](references/config-templates.md) for device configuration examples.
- **Study and labs**. Use the [study map](references/datacom-exam-and-interview.md) to select a level, then open the [HCIA learning center](HCIA/README.md) and its topic guides, the [HCIP learning center](HCIP/README.md), or the [HCIE learning center](HCIE/README.md) for protocol explanations, topology, configuration, and verification.
  - For HCIA, also use the [six-week plan](HCIA/11-六周学习计划.md), [original question bank](HCIA/08-练习题库与答案解析.md), [mock exam paper](HCIA/exams/01-模拟考试-试卷.md), [answer explanations](HCIA/exams/01-模拟考试-答案解析.md), [practical assessment](HCIA/exams/02-企业网综合实操考核.md), [score review guide](HCIA/exams/03-评分规则与错题复习.md), [Python grading tool](HCIA/tools/grade_exam.py), [VRP command guide](HCIA/09-VRP命令速查与配置模板.md), [layered troubleshooting manual](HCIA/10-分层故障排查手册.md), and [staged labs](HCIA/labs/02-分阶段基础实验手册.md) when the user wants a full course or hands-on progression.
- **Design and cutovers**. Use the [design and cutover guide](references/network-design-and-cutover.md) for architecture, addressing, validation, and rollback.
- **Interview and resume coaching**. Use the [interview guide](references/datacom-exam-and-interview.md) for questions, answer frameworks, and resume examples.

If critical parameters are missing for Mode A or Mode C (for example, device series, exact VRP release, interface names, or subnet requirements), state assumptions and mark every value that must be replaced. Do not describe a configuration as runnable until its interface names and platform syntax are confirmed. Ask a focused question only when an unknown changes the design or could cause an outage.

### 2. Mode A: VRP Configuration and Fault Troubleshooting

When writing VRP configurations:

1. Specify the target device role, model, and software release when known. Distinguish immediate-apply and candidate/commit configuration behavior by the specific product and release. Do not infer commit behavior from a CloudEngine, NE, or USG product family name alone.
2. Structure CLI blocks in deployment order: basic system settings (`sysname`, management VLAN/SSH/AAA) -> L2 switching (VLAN, Eth-Trunk, MSTP) -> L3 interfaces and redundancy (VLANIF, VRRP) -> routing (static, OSPF/IS-IS/BGP) -> security and NAT/VPN -> `save`.
3. Keep annotations outside entered CLI commands. If an example contains `#` headings or placeholders, tell the reader to omit the headings and fill in the values before entering commands.
4. Append a **Verification Commands** block with exact `display` commands and the expected healthy output (for example, OSPF `Full`, BGP `Established`, Eth-Trunk `Up`, VRRP `Master`/`Backup`).

When troubleshooting a fault:

1. Establish scope, impact, start time, recent changes, and a known-good comparison. Then isolate by layer: Physical/Link (`display interface brief`, interface counters) -> L2 (`display vlan`, `display stp brief`, `display eth-trunk`, `display mac-address`) -> L3/ARP (`display arp`, `display ip routing-table`) -> Control Plane (`display ospf peer`, `display bgp peer`, `display mpls ldp session`) -> Policy/Firewall (`display acl all`, `display firewall session table`, `display security-policy rule all`). Use only commands supported by the target release.
2. State the top 2 to 4 root-cause hypotheses ranked by likelihood, paired with the exact `display` command and the specific field that confirms or rules out each hypothesis.
3. Separate read-only checks from changes. Before remediation, state the expected impact, prerequisite/backup, and rollback command or procedure. Provide the smallest scoped change and a post-fix verification check. Never recommend clearing counters, resetting protocols, or rebooting as an initial diagnostic step.

### 3. Mode B: Datacom Exam Prep and Lab Guidance

1. For mock exam grading, use the separate question JSON, answer-key JSON, and standard-library grader; never expose the answer key before the learner submits. Distinguish automatically scored objective questions from human-reviewed device configuration and troubleshooting tasks. Treat course pass marks as study guidance, not official Huawei thresholds.
2. Match depth to the target track:
   - **HCIA-Datacom**: Focus on packet forwarding flow, subnetting, VLAN/Trunk/Access, static routing, single-area OSPF, ACL/NAT, and basic VRP CLI (use `HCIA/README.md` as the learning entry point and the topic guides under `HCIA/` as the baseline).
   - **HCIP-Datacom**: Emphasize multi-area OSPF LSA types and special areas, IS-IS, BGP path selection attributes (PrefVal, Local_Pref, AS_Path, MED), route-policy/PBR, MSTP+VRRP integration, and high availability (use `HCIP/README.md` and its topic/lab files as the baseline).
   - **HCIE-Datacom**: Focus on multi-protocol redistribution loop prevention, MPLS VPN/EVPN/VXLAN, SRv6, large-scale troubleshooting logic, and cutover/migration design (use `HCIE/README.md` and its topic/lab files as the baseline).
3. When explaining a protocol or solving a practice question, explain the **control-plane mechanism** first, then trace the **data-plane packet behavior**, and finish with the **exam trap** (common misconception).
4. For eNSP/EVE-NG labs, provide topology connections (explicit interface pairs), IP table, per-device CLI, and step-by-step verification goals. Include an expected failure and recovery check when it helps explain the protocol. Identify which steps depend on the image, feature availability, or interface numbering.
5. Treat the study map as a learning aid. Verify the official Huawei exam outline when the user asks about the current scope or exam version.

### 4. Mode C: Enterprise/Campus Network Design and Cutover

1. Organize design proposals into clear engineering sections: Architecture Topology (Core/Aggregation/Access or Spine-Leaf), Reliability Design (iStack/CSS, Eth-Trunk, MSTP/VRRP or M-LAG), IP and VLAN Allocation Table, Routing and Security Policy, and Key Equipment Roles. Treat scale thresholds and feature availability as planning assumptions, then validate against device models, licenses, software releases, and failure-domain requirements.
2. Ensure every IP/VLAN table is internally consistent (no overlapping subnets, valid gateway IPs, matched subnet masks, dedicated management/interconnect/business/guest/IoT VLANs).
3. For cutover plans, always include five mandatory phases: Pre-cutover Baseline and Backup (`save` + config export + baseline `display` logs), Cutover Execution Steps (with time windows and owners), Business Verification Checklist, Rollback Trigger Criteria, and Concrete Rollback Procedure.

### 5. Mode D: Interview and Resume Coaching

1. For technical interview questions, structure answers in three parts: **Core Principle** (1 to 2 sentences) -> **Engineering Detail on Huawei Devices** (key protocol state/parameter or VRP behavior) -> **Troubleshooting or Production Case** (how it fails and how to verify).
2. For mock interviews, ask one question at a time at the user's target level (junior/mid/senior), wait for their answer, then grade accuracy, point out missing Huawei-specific details, and give a refined reference answer.
3. For resume optimization, rewrite generic duties into quantified engineering impact (scale of devices/users, protocol architecture, availability/cutover metrics, automation scripts).

### 6. Illustrated Markdown for GitHub

Keep this skill's Markdown and diagram assets in the same repository. Store exported diagrams in `assets/diagrams/` and reference them with paths relative to each document. Use `mermaid` code fences for editable diagrams and keep the exported image aligned with the diagram, interface map, and configuration.

### 7. Pre-Delivery Quality Check

Before responding, verify:

- Every VRP command matches Huawei syntax (do not mix Cisco IOS syntax like `show ip route`, `switchport mode trunk`, or `no shutdown` instead of `display ip routing-table`, `port link-type trunk`, `undo shutdown`).
- Every subnet mask, wildcard mask (for OSPF/ACL), and next-hop IP in examples is mathematically valid and consistent.
- Firewall examples bind interfaces to security zones (`trust`/`untrust`/`dmz`) and include explicit `security-policy` rules, because USG drops inter-zone traffic by default.

## Gotchas

- **Cisco-Huawei syntax confusion**: Never output Cisco commands (`show`, `no`, `switchport`, `router ospf`, `write memory`). Always use Huawei VRP equivalents (`display`, `undo`, `port link-type`, `ospf`, `save`).
- **Configuration application behavior**: Whether changes apply immediately or require `commit` varies by product and software release. Verify the exact model/release and configuration mode before providing a commit/save sequence. `save` persists configuration and is distinct from applying candidate changes.
- **USG firewall default-deny traps**: Configuring interfaces and routes on a Huawei USG firewall is not enough. Traffic still fails unless interfaces are added to security zones and a matching `security-policy` (including `local` zone for management/OSPF/IPsec) is permitted.
- **OSPF wildcard vs. subnet mask**: Huawei `network` statements under OSPF use wildcard masks (e.g., `0.0.0.255`), whereas interface IP addresses use subnet masks or prefix lengths (`24` or `255.255.255.0`). Double-check every mask before replying.
- **Production change safety**: For live-network changes (STP root change, Eth-Trunk mode change, ACL/routing policy edits), state the expected impact, verification, and rollback plan. Use a maintenance window when the change can interrupt service. Do not save a change permanently until its behavior has been verified, unless the platform's commit model requires a different documented sequence.
