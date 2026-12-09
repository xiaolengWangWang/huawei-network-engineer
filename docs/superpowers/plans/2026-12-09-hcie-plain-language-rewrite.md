# HCIE-Datacom 通俗化教材改造实施计划

> 本计划承接 HCIP 文档改造完成后的 Scope Handoff。设计依据：`docs/superpowers/specs/2026-12-09-hcip-hcie-plain-language-design.md`。本计划只覆盖 HCIE，不修改 HCIA、HCIP、题库、评分工具或通用技能文件。

## 基线与范围

- Repository: `xiaolengWangWang/huawei-network-engineer`
- Working branch: `feature/hcia-datacom-knowledge-expansion`
- Planning base commit: `436ac8f7c345978b244ad33d4f74a811cf23b000`
- Main at planning time: `fea5b7a1428613fce4bfca921a14a6bc2a9702a6`
- Approved design: `docs/superpowers/specs/2026-12-09-hcip-hcie-plain-language-design.md`
- HCIE source files are present but uneven in depth: README 30 lines, architecture 93 lines, configuration templates 82 lines, troubleshooting/cutover 10 lines, MPLS VPN lab 266 lines.
- Existing diagrams to preserve and cross-check: `assets/diagrams/hcie-mpls-topology.png`, `hcie-mpls-labels.png`, `hcie-vxlan-evpn.png`, `hcie-redistribution.png`.
- Planning only: do not edit HCIE source documents until the relevant task begins and its baseline has been re-read.

## Goals

1. Make HCIE material teachable after HCIP: explain the network problem first, then the protocol mechanism, control/data-plane behavior, configuration, verification, and fault isolation.
2. Preserve existing knowledge points, paths, examples, and useful images; correct inaccuracies explicitly rather than silently dropping content.
3. Separate protocol standards, Huawei VRP examples, platform/version caveats, and actual lab evidence.
4. Turn the MPLS BGP VPN lab into a staged five-device exercise with expected outputs, failure injection, and rollback.
5. Keep HCIA and completed HCIP content unchanged.

## Out of scope

- No HCIA or HCIP edits.
- No rewriting exam question banks, answer JSON, grading tools, or generic references.
- No eNSP/EVE-NG project-file generation or automated device deployment.
- No production network changes or live network scanning.
- No fabricated command output or claim of simulator/device success.
- No merge to `main`, PR merge, release tag, or publication under this plan.

---

## Task 0: Baseline and source inventory

**Files:**
- Read: `HCIE/README.md`
- Read: `HCIE/01-高级协议与网络架构.md`
- Read: `HCIE/02-专项配置模板.md`
- Read: `HCIE/03-故障排错与割接.md`
- Read: `HCIE/labs/01-MPLS-BGP-VPN综合实验.md`
- Read: four existing `assets/diagrams/hcie-*.png` images and the approved design.

- [x] **Step 1: Record current document and asset inventory**
  - Record file paths, baseline blob SHAs, headings, code blocks, Mermaid diagrams, local links, and referenced image paths.
  - Confirm all four existing HCIE PNG assets exist; inspect their actual contents before asserting that they match the current text topology.
- [x] **Step 2: Establish protocol review sources**
  - Use RFCs and current Huawei product documentation for MPLS LDP, BGP/MPLS IP VPN, VXLAN/EVPN, SRv6, OSPF/IS-IS redistribution, and VRP feature syntax.
  - Core references reviewed: [RFC 4364](https://www.rfc-editor.org/rfc/rfc4364.html), [RFC 5036](https://www.rfc-editor.org/rfc/rfc5036.html), [RFC 7432](https://www.rfc-editor.org/rfc/rfc7432.html), [RFC 8365](https://www.rfc-editor.org/rfc/rfc8365.html), [RFC 9136](https://www.rfc-editor.org/rfc/rfc9136.html), [RFC 8402](https://www.rfc-editor.org/rfc/rfc8402.html), and [RFC 8986](https://www.rfc-editor.org/rfc/rfc8986.html).
  - Huawei background references reviewed: [MPLS](https://info.support.huawei.com/info-finder/encyclopedia/zh/MPLS.html), [OSPF](https://info.support.huawei.com/info-finder/encyclopedia/zh/OSPF.html), [IS-IS](https://info.support.huawei.com/info-finder/encyclopedia/zh/IS-IS.html), [VXLAN/EVPN](https://info.support.huawei.com/info-finder/encyclopedia/zh/detail?action=queryEntityDetail&keyword=VXLAN), and [SRv6](https://info.support.huawei.com/info-finder/encyclopedia/zh/SRv6.html).
  - Exact command-reference validation remains platform/version-dependent and will be completed against the selected target series/VRP version during Tasks 1–4.
  - Record source links beside the claims they support.
  - Mark platform-dependent commands as requiring confirmation on the selected device series and VRP version.
- [x] **Step 3: Create baseline acceptance checks**
  - Capture current headings, local links, image references, and Markdown/code/Mermaid fence balance.
  - Identify current gaps without changing source files.

**Expected:** a reproducible baseline; no HCIE source file modified by Task 0.

---

## Task 1: HCIE learning entry and advanced protocol architecture

**Files:**
- Modify: `HCIE/README.md`
- Modify: `HCIE/01-高级协议与网络架构.md`
- Reuse: `assets/diagrams/hcie-redistribution.png`, `hcie-mpls-topology.png`, `hcie-mpls-labels.png`, `hcie-vxlan-evpn.png`

**Interfaces:**
- Consumes: HCIP route-policy, OSPF/IS-IS, BGP, and campus high-availability prerequisites.
- Produces: an HCIE-first learning route and a coherent advanced-protocol theory chapter.

- [x] **Step 1: Rewrite the HCIE README**
  - State prerequisites: multi-area OSPF, IS-IS, BGP path selection, route-policy, VRF, and basic MPLS/VXLAN concepts.
  - Order the learning route from redistribution → MPLS VPN → VXLAN EVPN → SRv6 → troubleshooting/cutover → integrated lab.
  - Explain what each HCIE document and each diagram is for.
- [x] **Step 2: 重写双点双向重分发（dual-point bidirectional redistribution）**
  - Explain the two routing domains, two ASBRs, route feedback, tag propagation, prefix allowlists, and route preference as separate problems.
  - Add a message/route-flow diagram showing origin tag, deny-on-return, and permitted prefixes.
  - Explain OSPF external route types and IS-IS route attributes only as far as needed for the example.
  - Do not imply that a tag alone fixes suboptimal path selection; verify tag prevention and best-path selection independently.
- [x] **Step 3: Rewrite MPLS LDP and BGP VPN**
  - Separate the public transport LSP from the private VPN route.
  - Explain PE/P roles, LSR ID, LDP label distribution, VPNv4, RD, RT, VPN label, next-hop recursion, LFIB, and PHP.
  - Make clear: RD distinguishes VPNv4 routes; RT controls VPN route import/export.
  - Add a label-stack sequence diagram and explain label allocation granularity and egress behavior without assuming every platform uses per-VRF labels.
  - Critical control-plane distinction: the VPN service label is advertised with the VPN route through MP-BGP (RFC 4364); in this LDP-based lab, LDP supplies the transport label for PE reachability. Do not describe the inner VPN label as an LDP-distributed label.
- [x] **Step 4: Explain inter-AS MPLS VPN Option A/B/C**
  - Use one comparison topology and a table for routing exchange, label handling, ASBR responsibility, scalability, and operational trade-offs.
  - Distinguish Option B VPNv4 exchange from Option C labeled PE reachability and multihop MP-eBGP.
  - State implementation dependencies and platform caveats.
- [x] **Step 5: Rewrite VXLAN + BGP EVPN**
  - Explain Underlay, Overlay, VTEP, VNI, BD, VRF, L2 VNI, L3 VNI, and distributed gateway.
  - Explain EVPN Type 2/3/5, MAC/IP advertisement, inclusive multicast discovery, IP-prefix advertisement, BUM handling, ARP/ND suppression, and symmetric/asymmetric IRB.
  - Cite RFC 7432 for the base EVPN procedures, RFC 8365 for VXLAN/NVO encapsulation, and RFC 9136 specifically for the Type 5 IP Prefix route.
  - Add separate diagrams for control-plane route exchange and data-plane packet forwarding.
  - Explain MTU overhead and the difference between control-plane reachability and actual tenant forwarding.
- [x] **Step 6: Rewrite SRv6**
  - Explain Locator, SID, SRH, End, End.X, End.DT4, BE, and TE Policy.
  - Trace a packet through the active segment and service behavior.
  - Explain locator reachability, SID behavior, policy candidate paths, encapsulation overhead, and return-path checks.
  - Avoid unsupported CLI claims; use sourced VRP examples only when the target product/version is known.
- [x] **Step 7: Add topic summaries and self-check questions**
  - Each major topic must answer: what problem it solves, how it works, what state changes, how to verify, and where to troubleshoot.
  - Retain existing useful content and record technical corrections in the progress ledger.

**Expected:** architecture chapter has problem-led explanations, diagrams, control/data-plane separation, source-backed technical statements, and explicit platform caveats.

---

## Task 2: Explain and validate HCIE configuration templates

**Files:**
- Modify: `HCIE/02-专项配置模板.md`
- Cross-reference: `HCIE/01-高级协议与网络架构.md`

**Interfaces:**
- Consumes: the architecture chapter's terminology and protocol behavior.
- Produces: configuration templates with preconditions, direction, expected effects, verification, and rollback notes.

- [x] **Step 1: Audit the redistribution template**
  - Verify prefix-list order, route-policy permit/deny behavior, tag values, tag propagation, and both import directions.
  - Explain why both ASBRs need consistent policy and how to test route feedback.
  - Separate loop prevention from preference/metric tuning.
- [x] **Step 2: Audit the VXLAN EVPN template**
  - Separate tenant VRF, L3 VNI, bridge-domain, L2 VNI, VBDIF, NVE, VTEP source, EVPN instance, and BGP EVPN peer configuration.
  - Identify missing prerequisites in the existing single-Leaf fragment.
  - Explain which commands are global, per-VRF, per-BD, per-interface, and platform-specific.
  - Do not present an incomplete single-Leaf fragment as a complete deployable fabric.
- [x] **Step 3: Add or refine MPLS VPN and SRv6 examples only when source-backed**
  - Add focused examples for RD/RT and VPN route verification, and SRv6 SID/Policy only where the exact command family is documented.
  - If syntax varies by platform/version, provide a conceptual template and mark the exact command syntax pending verification rather than inventing it.
- [x] **Step 4: Add verification and rollback for every template**
  - Include expected route/table/label/tunnel state and the next command when a check fails.
  - Include safe undo/rollback steps and explain their scope.
- [x] **Step 5: Run template consistency checks**
  - Ensure all object names, ASNs, route targets, VNIs, SIDs, interfaces, and policy directions match the architecture chapter and lab.

**Expected:** no template is presented without its prerequisites, intended direction, verification, and platform caveat.

---

## Task 3: Turn troubleshooting and cutover into executable runbooks

**Files:**
- Modify: `HCIE/03-故障排错与割接.md`
- Cross-reference: architecture, templates, and MPLS VPN lab.

**Interfaces:**
- Consumes: the expected states and failure modes from Tasks 1–2.
- Produces: repeatable control-plane/data-plane fault isolation and a safe change/rollback workflow.

- [x] **Step 1: Build a layered fault-isolation model**
  - Physical/interface → IGP reachability → BGP/EVPN control plane → RT/VRF route import → label/tunnel forwarding → MTU/encapsulation → return path → application.
  - For each layer give symptom, hypothesis, exact verification command family, expected state, and next branch.
- [x] **Step 2: Expand MPLS VPN cases**
  - VPNv4 route exists but VRF route absent.
  - MP-iBGP Established but CE-to-CE traffic fails.
  - LDP session or transport LSP missing.
  - VPN label/outer label or next-hop recursion incorrect.
  - PE-CE route exchange or return path missing.
- [x] **Step 3: Add redistribution and VXLAN EVPN cases**
  - Route feedback, missing/incorrect tag, allowlist mismatch, and suboptimal route.
  - Underlay reachable but EVPN route absent; Type 2/3/5 mismatch; RT mismatch; VNI/BD/VRF mismatch; ARP/ND suppression issue; BUM replication issue; MTU blackhole.
- [x] **Step 4: Add SRv6 fault cases**
  - Locator unreachable, SID behavior mismatch, TE Policy down/no candidate path, SRH/MTU issue, and missing return route.
- [x] **Step 5: Write a change and cutover runbook**
  - Pre-change topology/config/route/label/session/traffic baseline.
  - Scope, risk, dependencies, maintenance window, communication, and go/no-go criteria.
  - Staged or canary traffic shift, per-service probes, monitoring, stop-loss thresholds, rollback trigger, rollback sequence, and post-change evidence.
  - Prefer reversible route-policy/cost/preference changes where suitable; do not prescribe indiscriminate shutdown as the default cutover method.
- [x] **Step 6: Add evidence templates**
  - Before/after command outputs, timestamps, packet/traffic observations, affected prefixes/VPNs/VNIs, impact, recovery duration, and sign-off fields.

**Expected:** a technician can follow the runbook from symptom to evidence-backed fault boundary and safe rollback without guessing the next step.

---

## Task 4: Rewrite the five-device MPLS BGP VPN integrated lab

**Files:**
- Modify: `HCIE/labs/01-MPLS-BGP-VPN综合实验.md`
- Reuse and verify: `assets/diagrams/hcie-mpls-topology.png`, `hcie-mpls-labels.png`

**Interfaces:**
- Consumes: MPLS VPN concepts and configuration templates from Tasks 1–2.
- Produces: a staged CE1–PE1–P–PE2–CE2 lab with expected state, failure drills, and rollback.

- [x] **Step 1: Audit topology and address plan**
  - Cross-check every physical link, interface name, IP/mask, Loopback, OSPF process/area, MPLS/LDP interface, VPN instance, RD, RT, ASN, and BGP peer.
  - Verify the topology image and label-stack image match the written lab.
  - Identify all platform/version-dependent interface and command assumptions.
- [x] **Step 2: Explain the end-to-end route and label lifecycle**
  - CE1 route → PE1 VPN instance → VPNv4/MP-iBGP → PE2 VPN route → CE2.
  - Public Loopback reachability → LDP transport label → VPN label → PHP → egress VPN lookup.
  - Explain the control-plane sequence separately from packet forwarding.
  - Verify that the inner VPN label is carried with the VPNv4 route through MP-iBGP, while the outer transport label is learned through LDP in this lab.
- [x] **Step 3: Split the lab into dependency-ordered stages**
  - Device and interface preflight.
  - CE–PE addressing and PE VPN instance.
  - Provider IGP and PE Loopback reachability.
  - MPLS/LDP and transport LSP.
  - PE MP-iBGP VPNv4 and RT exchange.
  - PE–CE OSPF and VPN route import/export.
  - End-to-end traffic and tenant isolation.
- [x] **Step 4: Add expected-state checkpoints**
  - At each stage provide commands, healthy state, expected route/label/neighbor evidence, and the next check on failure.
  - Distinguish IGP adjacency, LDP Operational, MP-iBGP Established, VPNv4 route receipt, RT import, VRF RIB install, LFIB label action, and CE traffic.
- [x] **Step 5: Add fault injection and recovery**
  - Deliberate RT mismatch.
  - Missing PE Loopback reachability or LDP adjacency.
  - MP-iBGP neighbor failure.
  - PE–CE OSPF mismatch or missing route import.
  - Missing return route / label forwarding issue.
  - For each: safe single-variable change, expected state, recovery command, and bidirectional business verification.
- [x] **Step 6: Add final acceptance and rollback checklist**
  - Confirm both directions, VPN isolation, route/label state, and restored baseline.
  - Mark simulator/device validation pending unless actual output is captured.

**Expected:** topology ↔ address plan ↔ configuration ↔ route/label checks ↔ failure recovery are consistent. No fabricated eNSP/EVE-NG/device output.

---

## Task 5: HCIE cross-document review and completion record

**Files:**
- Review: all five HCIE documents.
- Review: referenced HCIE diagram assets.
- Modify: this plan and `docs/superpowers/plans/2026-12-09-hcie-plain-language-rewrite-progress.md`.
- Optional: root `README.md` only if the actual HCIE navigation entry must change.

- [x] **Step 1: Check the HCIE navigation graph**
  - Verify every local Markdown link and image path resolves against the full repository tree.
- [x] **Step 2: Check the teaching pattern**
  - Verify each major topic has problem, explanation, diagram, configuration/operation, verification, troubleshooting, and self-check where applicable.
- [x] **Step 3: Check technical consistency**
  - Cross-check RD/RT, VPNv4, label roles, LDP/IGP next-hop reachability, PHP, Option A/B/C, EVPN Type 2/3/5, L2/L3 VNI, symmetric/asymmetric IRB, SRv6 SID behavior, redistribution tags, and route-policy directions.
- [x] **Step 4: Check diagrams and formatting**
  - Verify PNGs visually match the corresponding prose/topology.
  - Verify Mermaid, Markdown, and code fences are balanced; ensure every referenced asset exists.
- [x] **Step 5: Perform a separate whole-change review**
  - Fix all Critical/Important findings and rerun focused checks.
  - Record deferred platform/device validation items without calling them passed.
- [x] **Step 6: Record completion**
  - Record exact branch head, changed files, acceptance results, deferred items, and unchanged main head.
  - Commit message: `docs(hcie): record plain-language rewrite validation`.

**Expected:** all HCIE documents form one coherent learning path; no Critical/Important findings remain; all deferred runtime checks are explicit.

---

## Acceptance checklist

- [x] HCIE README explains prerequisites, study order, and each document's purpose.
- [x] Redistribution, MPLS VPN, VXLAN EVPN, SRv6, troubleshooting/cutover, and the MPLS VPN lab are explained in plain Chinese.
- [x] RD vs RT, transport vs VPN label, control vs data plane, EVPN control plane vs VXLAN data plane, and route-loop prevention vs route preference are not conflated.
- [x] All major topics have maintainable Mermaid source diagrams with clear roles and directions.
- [x] Existing useful knowledge, configuration examples, and diagram assets are retained or their correction is recorded.
- [x] Configuration templates state prerequisites, scope, direction, verification, and platform/version caveats.
- [x] MPLS VPN lab is internally consistent and includes staged checks, fault injection, and rollback.
- [x] All local links/images resolve; Markdown, Mermaid, and code fences are balanced.
- [x] HCIA, question banks, grading tools, and generic references remain unchanged; HCIP documentation is handled by its separate learning-center workstream and was not modified during this HCIE review.
- [ ] No unexecuted lab is described as tested; no release tag or publication occurs. After this review, merge the documentation branch into main as previously requested.

## Execution rules

- Work one task at a time. Re-read the current target file and its current blob SHA immediately before editing.
- Use a failing acceptance check (RED) before substantive rewrite, then rerun it after changes (GREEN).
- Do not overwrite a newer file version; re-fetch and reconcile on SHA conflict.
- Keep changes scoped to HCIE and the two HCIE plan/ledger files.
- Do not mark a task complete until its content, links, diagrams, and static checks pass.
- Keep simulator/device runtime status separate from documentation/static acceptance.
