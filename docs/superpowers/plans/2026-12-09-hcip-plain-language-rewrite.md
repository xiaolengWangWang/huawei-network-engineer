# HCIP Plain-Language Documentation Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the HCIP learning center, protocol lessons, campus high-availability lesson, and dual-core dual-exit lab as a clear Chinese step-by-step course with Mermaid diagrams and explained VRP examples.

**Architecture:** Edit the existing HCIP files in place to preserve paths and inbound links. Keep protocol theory, command examples, lab procedures, and validation evidence distinct; use one consistent teaching sequence from real-world problem to flowchart, operation, verification, and troubleshooting. HCIE remains a separate follow-on plan after HCIP review.

**Tech Stack:** Markdown, Mermaid flowcharts, Huawei VRP command examples, GitHub Contents API on the existing feature branch.

**Spec:** `docs/superpowers/specs/2026-12-09-hcip-hcie-plain-language-design.md`

## Global Constraints

- Work only on `feature/hcia-datacom-knowledge-expansion`; do not modify `main`.
- Preserve all four existing HCIP file paths and their inbound links.
- Do not modify HCIA files, its question bank, grader, tests, or workflows.
- Use plain Simplified Chinese; explain each important acronym when first introduced.
- For each core topic, explain the real problem, mechanism, flow, configuration, verification, and common failures.
- Important topics must include at least one Mermaid flowchart or topology whose roles and directions match the prose.
- Explain important VRP commands and parameters; do not paste unexplained command blocks.
- Mark platform- or version-dependent syntax as needing confirmation against the target VRP image.
- Never invent device output or claim that an experiment was run when it was not.
- Keep lab IP addresses and AS numbers as documentation-only examples; no production deployment.
- No eNSP/EVE-NG project file generation, no merge to main, no tag, and no release.

## Review Focus

- OSPF special-area LSA/default-route behavior — distinguish Stub, Totally Stub, NSSA, and Totally NSSA precisely; do not imply all NSSA default routes behave identically.
- BGP path selection and policy direction — distinguish import/export, local decision attributes, next-hop reachability, route selection, and actual forwarding.
- MSTP/VRRP alignment and failure tracking — ensure each VLAN's intended root and gateway master match, and explain what a tracked uplink failure changes.
- Dual-exit lab reachability — ensure every BGP `network` prefix exists in the R-ABR routing table and the ISP test prefix is accepted through the intended policy.
- Platform-specific command syntax and interface inventory — label commands that depend on S3700/S5700/AR2220 model, VRP release, or simulator image; do not present them as universally executable.

---

### Task 1: HCIP Learning-Center Navigation

**Files:**
- Modify: `HCIP/README.md`

**Interfaces:**
- Consumes: existing HCIP topic and lab paths from the approved design.
- Produces: a clear learning order and a consistent lesson-reading method used by Tasks 2–4.

- [x] **Step 1: Record the existing navigation targets**
  - Confirm the three existing HCIP files and the dual-core dual-exit lab path.
  - Preserve all existing diagram links under `assets/diagrams/`.
- [x] **Step 2: Rewrite the learning-center introduction and learning route**
  - Explain HCIP prerequisites in plain Chinese.
  - Order the lessons as multi-area OSPF → IS-IS → BGP → route policy/PBR → campus high availability → QoS → integrated lab.
  - Explain what the learner should be able to do after each stage.
- [x] **Step 3: Add a simple course-flow diagram**
  - Include a Mermaid flowchart from HCIA prerequisites through protocol lessons, campus resilience, and the integrated lab.
- [x] **Step 4: Validate navigation and document structure**
  - Check every relative Markdown link against the repository tree.
  - Check Mermaid/code fences are balanced and the learning sequence links to all current HCIP files.
  - Expected: no broken relative links, no unclosed fences, and all current HCIP learning assets remain reachable.
- [x] **Step 5: Commit the HCIP README update**
  - Commit message: `docs(hcip): clarify learning path and navigation`.

### Task 2: Core Routing Protocols and Policies

**Files:**
- Modify: `HCIP/01-核心路由协议与策略.md`

**Interfaces:**
- Consumes: the learning sequence established in Task 1.
- Produces: plain-language lessons on multi-area OSPF, IS-IS, BGP, route filtering/policy, and PBR.

- [x] **Step 1: Reorganize the OSPF section**
  - Start with why an enterprise network uses areas.
  - Explain Router, Network, Summary, ASBR-Summary, AS-External, and NSSA External LSAs by who creates them, what they describe, and where they travel.
  - Compare Stub, Totally Stub, NSSA, and Totally NSSA in a precise table.
  - Add a Mermaid flowchart for how a route travels from an area through an ABR/ASBR and becomes usable.
  - Explain route aggregation and the purpose of discard routes without claiming identical behavior across all releases.
- [x] **Step 2: Reorganize the IS-IS section**
  - Explain Level-1, Level-2, Level-1-2, NET, adjacency, and DIS using a small network example.
  - Add a Mermaid neighbor/route-flow diagram and a short OSPF comparison.
- [x] **Step 3: Reorganize the BGP section**
  - Explain why BGP uses TCP, how a neighbor reaches Established, and why Established does not guarantee that a business prefix is usable.
  - Show the route lifecycle: receive → policy → validity/next-hop recursion → best-path selection → advertise/install → data forwarding.
  - Explain each path attribute in the Huawei-specific order represented by the source document, clearly label defaults and comparison conditions, and avoid presenting a partial list as every possible tie-breaker.
  - Add a Mermaid best-path decision flow.
- [x] **Step 4: Explain IP-Prefix, Route-Policy, and PBR**
  - Explicitly distinguish routing-control policy from packet-forwarding policy.
  - Explain permit/deny node order, implicit unmatched behavior, and policy direction with a simple example.
  - Add a small flowchart showing which decision happens to a route and which happens to a packet.
- [x] **Step 5: Validate protocol coverage and technical precision**
  - Check that all original key topics remain represented.
  - Check each major topic has a Mermaid diagram and a configuration/verification/troubleshooting section where relevant.
  - Review OSPF special-area defaults, LSA scope, BGP attribute comparison conditions, and policy direction against the approved spec and official references.
  - Expected: no unsupported universal claim, no missing core topic, and no broken relative link.
- [x] **Step 6: Commit the protocol lesson**
  - Commit message: `docs(hcip): explain routing protocols and policy flows`.

### Task 3: Campus High Availability and QoS

**Files:**
- Modify: `HCIP/02-园区高可用与QoS.md`

**Interfaces:**
- Consumes: the protocol and route-policy explanations from Task 2.
- Produces: a coherent campus resilience and congestion lesson used by Task 4.

- [x] **Step 1: Explain the campus failure problem**
  - Describe what happens when a link, switch, gateway, or uplink fails.
  - Introduce loop prevention, gateway redundancy, link aggregation, fast failure detection, and device virtualization as separate jobs.
- [x] **Step 2: Add the high-availability relationship diagram**
  - Show access, dual core, MSTP instances, VRRP gateways, Eth-Trunk, and uplinks.
  - Explain why each VLAN's MSTP root should align with that VLAN's VRRP Master in the intended design.
  - Explain VRRP tracking and the difference between failure detection and business recovery time.
- [x] **Step 3: Explain each technology in plain Chinese**
  - Cover MSTP, VRRP, BFD, Eth-Trunk/LACP, iStack/CSS, and their boundaries.
  - Avoid claiming that an Eth-Trunk or stack automatically removes every possible loop or failure mode.
- [x] **Step 4: Rewrite QoS as a traffic-processing flow**
  - Explain classification, marking, policing, shaping, queue scheduling, and congestion/drop counters.
  - Add a Mermaid flowchart from ingress classification to egress queue and transmission.
  - Include a controlled validation method comparing traffic under and over the target rate.
- [x] **Step 5: Validate**
  - Check diagram roles, VLAN/VRRP/MSTP relationships, terminology, and verification commands.
  - Expected: every technology has a stated job, an operational check, and at least one common failure symptom.
- [x] **Step 6: Commit the campus/QoS lesson**
  - Commit message: `docs(hcip): explain campus resilience and qos`.

### Task 4: Dual-Core Dual-Exit Integrated Lab

**Files:**
- Modify: `HCIP/labs/01-双核心双出口综合实验.md`

**Interfaces:**
- Consumes: the OSPF/BGP and MSTP/VRRP/QoS concepts from Tasks 2–3.
- Produces: a staged lab with topology, addressing, device configuration, expected state, fault injection, and rollback.

- [x] **Step 1: Audit the existing topology and address plan**
  - Compare every Mermaid link, interface table entry, device configuration, and verification command.
  - Confirm that every BGP `network` statement has a corresponding route in the R-ABR routing table under the documented design.
  - Confirm both ISP peers advertise the intended test prefix and import policies accept only the intended prefix.
  - Record model/image-dependent interface names and syntax as explicit preflight checks.
- [x] **Step 2: Rewrite the lab introduction and build order**
  - Explain the complete traffic path in plain Chinese.
  - Split construction into access VLANs → core trunks/Eth-Trunk → MSTP → VRRP/VLANIF → OSPF → branch stub area → eBGP → route policy.
  - Add a Mermaid sequence/flow diagram for the order and dependencies.
- [x] **Step 3: Explain per-device configuration**
  - Keep the existing device configuration examples but group commands by purpose.
  - Add Chinese explanations before or after each meaningful command group.
  - Identify commands that require target-image syntax confirmation.
- [x] **Step 4: Add expected-state checkpoints**
  - For each stage, specify the command to run, the healthy state to expect, and the next check if it fails.
  - Distinguish adjacency state, route receipt, best-path selection, routing-table installation, and end-to-end forwarding.
- [x] **Step 5: Rewrite fault-injection and rollback exercises**
  - Cover a failed core uplink, MSTP/VRRP role mismatch, OSPF stub mismatch, and primary ISP loss.
  - For each exercise, specify the safe change, expected state transition, recovery command, and final business verification.
  - Mark all tests as simulator/device pending unless actual run evidence is available.
- [x] **Step 6: Validate the complete lab**
  - Cross-check topology ↔ address table ↔ configuration ↔ verification ↔ failure exercises.
  - Check relative links, Mermaid/code fences, and configuration block boundaries.
  - Expected: no contradictory interface/IP/role, every BGP network prefix has a documented source route, and every fault has a recovery path.
- [x] **Step 7: Commit the integrated lab**
  - Commit message: `docs(hcip): make dual-core dual-exit lab teachable`.

### Task 5: HCIP Cross-Document Review and Completion Record

**Files:**
- Review: `HCIP/README.md`
- Review: `HCIP/01-核心路由协议与策略.md`
- Review: `HCIP/02-园区高可用与QoS.md`
- Review: `HCIP/labs/01-双核心双出口综合实验.md`
- Modify: `docs/superpowers/plans/2026-12-09-hcip-plain-language-rewrite.md`

**Interfaces:**
- Consumes: all four completed HCIP documents.
- Produces: a reviewed HCIP-first documentation set and an execution record; HCIE remains untouched.

- [x] **Step 1: Check the complete HCIP navigation graph**
  - Verify all local links and image paths resolve against the repository tree.
- [x] **Step 2: Check the teaching pattern**
  - Verify each major protocol/technology has problem, explanation, diagram, operation/configuration, verification, and troubleshooting.
- [x] **Step 3: Check terminology and consistency**
  - Verify acronym first-use explanations, consistent names for devices/interfaces/areas/ASNs, and agreement between prose and diagrams.
- [x] **Step 4: Record the execution and validation results**
  - Mark plan tasks complete only after their checks pass.
  - Record exact branch head and state clearly that simulator execution was not performed if no simulator/device output was supplied.
  - Review base head: `100a92801320691f71a1c030fb82a0e2a20f7248`.
  - Final re-review head after the terminology refinements: `436ac8f7c345978b244ad33d4f74a811cf23b000`.
- [x] **Step 5: Final review**
  - Perform a separate whole-change review against the approved design and Review Focus.
  - Expected: all Critical/Important findings fixed and revalidated; minor polish items recorded as deferred.
  - Review result: no Critical/Important findings remain. Deferred: simulator/device execution and command-syntax confirmation against the exact target images.
- [x] **Step 6: Commit the completion record**
  - Commit message: `docs(hcip): record plain-language rewrite validation`.
  - Completion-record commit: `dc6f296d5e28cc3535f67ed2b3b6bbfa5582d7f5`.

---

## Scope Handoff

This plan covers HCIP only. After HCIP review, prepare a separate HCIE implementation plan using the same approved design. Do not begin HCIE edits under this plan.

## Completion Contract

- All four HCIP files are rewritten in place and all old navigation targets remain available.
- Important concepts have Mermaid flowcharts/topologies and plain-language explanations.
- VRP examples are explained and platform/version caveats are explicit.
- The dual-core dual-exit lab is internally consistent across diagram, address plan, device configuration, expected state, and recovery.
- All relative links and Markdown/Mermaid/code fences pass validation.
- No claim of real simulator/device success without captured evidence.
- No HCIE edits, main merge, version tag, or release.
