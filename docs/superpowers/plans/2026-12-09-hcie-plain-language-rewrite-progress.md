# HCIE-Datacom 通俗化教材改造进度

## Planning baseline

- Repository: `xiaolengWangWang/huawei-network-engineer`
- Branch: `feature/hcia-datacom-knowledge-expansion`
- Planning base commit: `436ac8f7c345978b244ad33d4f74a811cf23b000`
- Main at planning time: `fea5b7a1428613fce4bfca921a14a6bc2a9702a6`
- Approved design: `docs/superpowers/specs/2026-12-09-hcip-hcie-plain-language-design.md`
- HCIP plan completed before this handoff; HCIA and HCIP are out of scope for this plan.

## Initial inventory

| File | Baseline lines | Initial state |
|---|---:|---|
| `HCIE/README.md` | 30 | Basic study route and four image links; prerequisites and document purposes need more detail |
| `HCIE/01-高级协议与网络架构.md` | 93 | Core topics present but compressed; limited step-by-step explanation and diagrams |
| `HCIE/02-专项配置模板.md` | 82 | Redistribution and VXLAN EVPN fragments; prerequisites/verification/rollback need expansion |
| `HCIE/03-故障排错与割接.md` | 10 | Three-row fault table; not yet an executable runbook |
| `HCIE/labs/01-MPLS-BGP-VPN综合实验.md` | 266 | Five-device topology and configurations exist; staged checkpoints, fault injection, and rollback need expansion |

Existing diagram assets to inspect and preserve:
- `assets/diagrams/hcie-mpls-topology.png`
- `assets/diagrams/hcie-mpls-labels.png`
- `assets/diagrams/hcie-vxlan-evpn.png`
- `assets/diagrams/hcie-redistribution.png`

## Task status

- [x] Planning baseline and existing document inventory recorded.
- [ ] Task 1: HCIE README and advanced protocol architecture.
- [ ] Task 2: Configuration templates.
- [ ] Task 3: Troubleshooting and cutover runbooks.
- [ ] Task 4: Five-device MPLS BGP VPN lab.
- [ ] Task 5: Cross-document review and completion record.

## Evidence rules

- Planning inventory is not technical or runtime validation.
- No eNSP, EVE-NG, or physical-device execution has been performed for this HCIE work.
- Do not mark command syntax or lab behavior as verified without exact platform/version evidence and captured output.
- No HCIE source document has been edited by the planning-only handoff.
- No HCIE PR, main merge, release tag, or publication has been performed.

## Task 0: Baseline and source inventory — complete

- HCIE baseline file SHAs:
  - `HCIE/README.md`: `16596aca3afa05202ea0903d562e042bc8e41bd0`
  - `HCIE/01-高级协议与网络架构.md`: `f445033d40bab3d0829c47ebf2d4360a8ea12899`
  - `HCIE/02-专项配置模板.md`: `40b5dc679f5e354d69b0068c74ac96a64e08b228`
  - `HCIE/03-故障排错与割接.md`: `966335fa5e9700d01ed5f770f0512d31d919822c`
  - `HCIE/labs/01-MPLS-BGP-VPN综合实验.md`: `7c1fe08d5497b54d3aa76a6d8b5d4fe0e3c123bf`
- Existing image SHAs:
  - `hcie-mpls-topology.png`: `3484c0d993a15a07174ae71e963329482bbff85e`
  - `hcie-mpls-labels.png`: `d8fc062ae7a652341adb56d688e551832d336c3d`
  - `hcie-vxlan-evpn.png`: `dbbd043c8208473f228e9079c595074405274931`
  - `hcie-redistribution.png`: `38a5f03caf06ab207648b253bdcb1a3ac003a53a`
- Visual image review:
  - MPLS topology image matches the five-device CE1–PE1–P–PE2–CE2 topology and the written interface/address plan.
  - MPLS label image correctly depicts outer transport label, inner VPN label, PHP at P, and VPN forwarding at PE2.
  - VXLAN image shows Leaf/VTEP overlay forwarding over the Spine Underlay and an EVPN Type 2/3/5 control-plane relationship; it is a high-level view and does not yet depict tenant VRF/L2 VNI/L3 VNI or IRB details.
  - Redistribution image shows the OSPF/IS-IS two-way flow, prefix allowlists, and Tag 100/200 deny-on-return logic.
- Baseline static checks: all five HCIE documents exist; 8 local Markdown/image links resolve; 0 broken links; all Markdown/code/Mermaid fences are balanced. Existing Mermaid counts: architecture 3, MPLS VPN lab 1.
- Standards and Huawei background sources reviewed:
  - RFC 4364 — https://www.rfc-editor.org/rfc/rfc4364.html
  - RFC 5036 — https://www.rfc-editor.org/rfc/rfc5036.html
  - RFC 7432 — https://www.rfc-editor.org/rfc/rfc7432.html
  - RFC 8365 — https://www.rfc-editor.org/rfc/rfc8365.html
  - RFC 9136 — https://www.rfc-editor.org/rfc/rfc9136.html
  - RFC 8402 — https://www.rfc-editor.org/rfc/rfc8402.html
  - RFC 8986 — https://www.rfc-editor.org/rfc/rfc8986.html
  - Huawei MPLS — https://info.support.huawei.com/info-finder/encyclopedia/zh/MPLS.html
  - Huawei OSPF — https://info.support.huawei.com/info-finder/encyclopedia/zh/OSPF.html
  - Huawei IS-IS — https://info.support.huawei.com/info-finder/encyclopedia/zh/IS-IS.html
  - Huawei VXLAN/EVPN — https://info.support.huawei.com/info-finder/encyclopedia/zh/detail?action=queryEntityDetail&keyword=VXLAN
  - Huawei SRv6 — https://info.support.huawei.com/info-finder/encyclopedia/zh/SRv6.html
- Technical review guardrail: RFC 4364 specifies that the VPN route is distributed with its MPLS label through BGP. In this LDP-based example, LDP provides the outer transport label for PE reachability; the inner VPN service label is carried with the VPNv4 route through MP-BGP. The rewrite must not conflate these labels. RFC 9136 is the specific standards reference for EVPN Route Type 5; RFC 7432 alone is not the Type 5 specification.
- Exact VRP command syntax still needs confirmation against the user's target device series and VRP release. The user's target platform/version has not yet been specified.
- Task 0: complete. No HCIE source document was modified during planning or inventory.

## Planning validation

- Plan creation commit: `ef5eacc93acdd8e9224705f0a4d7df8a81a8bf2f`.
- Progress ledger creation commit: `de9dc1c36de714f528d40a1516ac31407b7af7a9`.
- Formatting/terminology correction commits: `757460d1c57d7193b8874a0fb7193aa8d079c61b`, `29d59da98b3b0701af7c0afcf779475f3043d89d`.
- Planning acceptance checks: 10/10 passed.
- HCIE source documents remain byte-identical to the planning baseline. No HCIA file changed. The branch received separate HCIP terminology/glossary follow-up commits after the planning base; those are outside this HCIE plan.
- Main remains `fea5b7a1428613fce4bfca921a14a6bc2a9702a6`; no HCIE PR, merge, tag, or release.

## Task 1: HCIE learning entry and advanced protocol architecture — complete

- Commits:
  - `3cc021bf62934a86e4550406eadb84bcc26a58d6` — rewrite HCIE learning center, prerequisites, study sequence, and conceptual distinctions.
  - `35401eda099ef37d8a521f529608080731b6e4b0` — rewrite the advanced protocol architecture chapter.
  - `f8d06aeeee56586139c6dd450e32444a5677688e` — clarify the redistribution route-feedback and deny-on-return diagram.
- Final static acceptance: 17/17 checks passed.
- Files: README 77 lines; advanced architecture 549 lines; 7 Mermaid diagrams. All Markdown/Mermaid fences balanced.
- Link review: all 22 local Markdown/image links across the current HCIE document set resolve; 0 broken links.
- Coverage: dual-point bidirectional OSPF/IS-IS redistribution; route Tag vs prefix allowlist vs Preference/Metric; MPLS LDP transport LSP; MP-BGP VPNv4 route and VPN service label; RD/RT; PHP; inter-AS Option A/B/C; VXLAN Underlay/Overlay, VTEP, L2/L3 VNI, EVPN Type 1–5, BUM, ARP/ND suppression, symmetric/asymmetric IRB and MTU; SRv6 SID/SRH, End/End.X/End.DT4, BE/TE Policy; control/data-plane fault isolation and cutover evidence.
- Technical accuracy controls:
  - The text explicitly distinguishes the MP-BGP-distributed VPN service label from the LDP transport label, grounded in RFC 4364 and RFC 5036.
  - EVPN Type 5 is explicitly attributed to RFC 9136; RFC 7432 is treated as the base EVPN specification.
  - Tag-based loop prevention, prefix filtering and route preference are explained as separate controls.
- Source links added to the chapter: RFC 4364, 5036, 7432, 8365, 9135, 9136, 8402 and 8986; Huawei MPLS, OSPF, IS-IS, VXLAN/EVPN and SRv6 background pages.
- No CLI configuration template or MPLS VPN lab file was changed in Task 1. Exact command support remains subject to target model/VRP confirmation; no eNSP, EVE-NG or physical-device test was performed.
- Task 1: complete.

## Task 2: HCIE configuration templates — complete

- Commit: `a60ba32606067ded83b2418d91c3b1a04ff0f0bb` — expand configuration templates, prerequisites, verification and rollback.
- Final focused static acceptance: 18/18 checks passed.
- File: `HCIE/02-专项配置模板.md`, 404 lines; all 12 tilde-fence markers are balanced.
- Redistribution template: verified OSPF_ORIGIN / ISIS_ORIGIN allowlists, reciprocal Tag 100/200 handling, deny-before-permit order, two-ASBR consistency, Tag capability preconditions, verification and rollback.
- VXLAN EVPN template: explicitly marked the existing CloudEngine fragment as incomplete; documented Underlay, VTEP, BGP EVPN, RT, L2/L3 VNI, BD, VRF, VBDIF, NVE, access-port binding and MTU prerequisites; added staged verification and dependency-aware rollback. No unsupported complete-fabric BGP peer CLI was invented.
- MPLS VPN template: added RD/RT and VPNv4 verification structure; explicitly distinguishes MP-BGP-distributed VPN service label from LDP transport label; terminology agrees with the five-device lab.
- SRv6 template: provides dependency-ordered implementation, verification and rollback structure, but no executable CLI because the target device series and VRP release have not been specified.
- Option A/B/C design checklist included; no cross-document ASN, RD/RT or VPN object-name mismatch found in the checked material.
- Runtime boundary: no device configuration was deployed; no eNSP/EVE-NG/physical-device validation is claimed. Exact VRP syntax remains pending target platform/version confirmation.
- Task 2: complete.

## Task 3: HCIE troubleshooting and cutover runbooks — complete

- Commit: `27b420540486f6bd806f1e8649eb209df3f3101e` — build the 543-line fault-isolation and change/rollback runbook.
- Final focused static acceptance: 16/16 checks passed.
- Added three Mermaid flows for layered fault isolation, MPLS VPN route/label path, and VXLAN EVPN troubleshooting.
- Fault tree: physical/interface → Underlay/IGP → BGP/EVPN → RT/VRF import → RIB/FIB and label/tunnel → encapsulation/MTU → return path/application.
- MPLS cases: VPNv4 received but VRF route absent; MP-iBGP Established but CE traffic fails; LDP/transport LSP missing; service/transport label or next-hop recursion issue; PE-CE route/return path issue.
- Redistribution: route feedback, reciprocal Tag handling, prefix allowlist and suboptimal route are separate checks.
- EVPN: Type 2/3/5, RT, VNI/BD/VRF, ARP/ND suppression, BUM replication and MTU.
- SRv6: Locator, SID behavior, TE Policy candidate path, SRH/MTU and return route.
- Cutover: baseline, Go/No-Go, staged traffic shift, SLA/baseline-derived stop-loss threshold, rollback trigger/sequence and post-change review.
- Evidence template captures timestamps, affected prefixes/VPNs/VNIs, route/label/tunnel states, traffic metrics, impact duration and sign-off.
- Cross-document link check: 0 broken local Markdown/image paths across all seven HCIE documents.
- No simulator/device execution is claimed; CLI syntax remains subject to target model and VRP version.
- Task 3: complete.

## Task 4: Five-device MPLS BGP VPN integrated lab — complete

- Lab rewrite commit: `a6a2a176dc8d0cd8185459eda4f60d891e10acdc`; follow-up checkpoints/fault drills: `94af8527fa04b544c6d8512ee320366d5bd7d752`; fault numbering correction: `8e552d020dae71693d848cc1de748e21350db4cb`.
- Final focused static acceptance: 13/13 checks passed.
- File: `HCIE/labs/01-MPLS-BGP-VPN综合实验.md`, 901 lines.
- Audited CE1–PE1–P–PE2–CE2 links, all /30 transit addresses, Loopbacks, OSPF process/area, LDP interfaces, VPN_A, RD/RT, AS 65000 and MP-iBGP peers.
- Preserved and checked the two existing topology/label diagrams; added three Mermaid diagrams for topology, route control plane and packet forwarding.
- Corrected nested VRP view exits: VPN IPv4-family and VPN-instance views now each have explicit exits; OSPF area and process views each have explicit exits.
- Split implementation into seven dependency-ordered stages, with stage-specific expected states and failure-isolation hints.
- Added dual-direction CE ping, VPNv4/VRF/LDP/LFIB acceptance matrix and configuration save/rollback checklist.
- Added five single-variable fault drills: RT mismatch; PE2 Loopback withdrawal from IGP; LDP adjacency interruption; MP-iBGP peer removal; CE1 OSPF prefix withdrawal to demonstrate missing return route. Each includes recovery.
- Explicitly states that a single-VPN RT test is not full multi-tenant isolation proof; VPN_B extension requirements are documented.
- Cross-document values RD 65000:1/65000:2 and RT 65000:100 agree with the architecture and configuration-template documents. All seven HCIE docs' local links resolve.
- No eNSP/EVE-NG/physical-device execution is claimed. Exact CLI compatibility remains pending target device series and VRP release confirmation.
- Task 4: complete.

## Task 5: HCIE cross-document review — complete

- Review scope: \`HCIE/README.md\`, \`HCIE/01-高级协议与网络架构.md\`, \`HCIE/02-专项配置模板.md\`, \`HCIE/03-故障排错与割接.md\`, \`HCIE/labs/01-MPLS-BGP-VPN综合实验.md\`, root \`README.md\`, and four retained HCIE PNG diagrams.
- Final cross-document static acceptance: 23/23 checks passed.
- Navigation review: root README already links HCIA, HCIP and HCIE learning centers; all local Markdown and image paths in the reviewed documents resolve (0 broken links).
- Formatting: all Markdown/code fences are balanced; 13 maintainable Mermaid diagrams are present across the five HCIE documents.
- Visual diagram review: MPLS topology, MPLS label stack/PHP, VXLAN EVPN overlay and redistribution Tag-flow images match the corresponding text and are retained.
- Technical consistency review: RD vs RT; VPNv4; MP-BGP VPN service label vs LDP transport label; IGP/Loopback reachability; PHP; Option A/B/C; EVPN Type 2/3/5; L2/L3 VNI; symmetric/asymmetric IRB; SRv6 Locator/SID/End/End.X/End.DT4/TE Policy; Tag 100/200 direction and route-policy order.
- Review fixes: added missing nested-view exits in the VXLAN VRF/BD and MPLS VPN snippets; coordinated Wide Cost migration warning; removed duplicate LDP fault-table row; clarified the CE1 prefix-withdrawal test as a missing return-route scenario.
- Branch diff vs main contains HCIE docs and plan/ledger plus earlier HCIP learning-center work from the broader request. No HCIA, question-bank, grading-tool or generic-reference files are changed. HCIP content is retained as a separate completed workstream and was not edited in this HCIE review.
- No eNSP/EVE-NG/physical-device runtime validation is claimed. Target device series and VRP release remain unspecified; exact CLI compatibility and actual five-device execution are deferred.
- No release tag or publication was created.
- Task 5: complete.

## Main merge — complete

- Pull request: [#2](https://github.com/xiaolengWangWang/huawei-network-engineer/pull/2)
- PR head before merge: \`1d128d52cee14b9823a4f48d8e400349da4ca1c7\`
- Main before merge: \`fea5b7a1428613fce4bfca921a14a6bc2a9702a6\`
- Merge commit: \`0b7e879ff5b3d6e830517ef74e31f923588befe8\`
- GitHub confirmed PR #2 is closed and merged; main was verified at the merge commit and the MPLS lab (900 lines), corrected VXLAN configuration exits, plan and progress ledger were fetched successfully from main.
- The push-triggered workflow query returned no workflow runs; no CI pass is claimed. Documentation acceptance remains the 23/23 static review above.
- No release tag or publication was created. Simulator and physical-device execution remain pending target model and VRP version.
