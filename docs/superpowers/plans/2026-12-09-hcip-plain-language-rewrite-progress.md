# SDD ledger — plan: docs/superpowers/plans/2026-12-09-hcip-plain-language-rewrite.md

## Setup
- Base branch: `feature/hcia-datacom-knowledge-expansion`
- Base commit: `cd6fa43f49a91eb2f318b14534b571df64423815`
- Main is not modified.
- Ruling: use the existing isolated feature branch through the connected GitHub repository interface because no local Git/worktree creation tool is available in this session — this preserves separation from main and allows reviewable file commits — cost if wrong: commits become visible on the shared feature branch immediately and would need revert commits to undo.
- Scope: HCIP documents only; HCIE and HCIA remain untouched.

## Pre-flight interfaces
- Task 1 → Task 2/3/4: HCIP README navigation consumes existing file paths and defines the order for the other lessons. Confirmed all four paths exist.
- Task 2 → Task 4: protocol policy and OSPF/BGP behavior feed the lab's route control. Existing lab contains the relevant command blocks; verify consistency during Task 4.
- Task 3 → Task 4: MSTP/VRRP/BFD/Eth-Trunk behavior feeds the lab's campus topology. Existing lab includes MSTP/VRRP/Eth-Trunk but not BFD or QoS configuration; keep the lab focused on mechanisms it actually configures.

## Task 1: HCIP Learning-Center Navigation
- Commit: `b42a728dd41112111324adef3ef4125bf08b7825`
- Verification: README acceptance checks 8/8 passed after correcting one overly strict test predicate; repository-relative links 0 broken; Markdown fences balanced.
- Result: HCIA prerequisite, learning outcomes, Mermaid course map, study method, glossary, environment caveats, and existing diagram links are present.
- Task 1: complete.

## Task 2: Core Routing Protocols and Policies
- Base: `d1f6a4ee7a87f5a3da1afa694dfe04aa4545e7c1` (the feature branch head immediately after the previous PR merge; main was not changed during this task).
- Commits:
  - `ba2d05938cb50e5470ed0a7deeba5315fe7d0911` — primary protocol lesson rewrite.
  - `7a5d33d7372fb08c68f7b493249648eb33beb694` — clarify BGP route lifecycle and Route-Policy node decision flow.
  - `f44d94ad584b4ef1a561a66141fe9cab7499b6c7` — add PBR packet-to-next-hop flowchart.
- RED evidence: the original document failed 7 of 13 initial acceptance checks; follow-up tests also detected the missing PBR flowchart and Route-Policy end-of-list decision.
- GREEN evidence: final static acceptance suite passed 22/22 checks. It covers OSPF LSA types/scope and special areas, NSSA default-route caveat, OSPF route flow/config/verification, IS-IS levels/NET/DIS and IIH/LSP/SNP, BGP TCP/FSM/route lifecycle/attributes, Route-Policy implicit deny, PBR flow/config/verification, troubleshooting, official reference links, and balanced Markdown/Mermaid fences.
- Diagrams: 13 Mermaid blocks; Markdown/Mermaid fences balanced.
- Technical source review: Huawei OSPF, IS-IS, BGP and PBR reference pages consulted; device/version-specific syntax is explicitly caveated.
- Task 2: complete.


## Task 3: Campus High Availability and QoS
- Base: 99f792a636cf0d0cc5054056e5274e4c4a0c114e (Task 2 completion head).
- Commits:
  - c963f0285430fa84ccbf6f1bd079bc805dc444f6 — rewrite the campus high-availability and QoS lesson.
  - f72c1591e4557e4f9220c6827bf3668dba87e800 — clarify BFD session setup, below/above-target QoS validation, end-to-end marking, and Markdown heading/formatting details.
- RED evidence: the original 22-line outline failed all 17 initial acceptance checks.
- GREEN evidence: final static acceptance checks passed 15/15; cross-document checks passed 4/4 against the dual-core lab and HCIP README.
- Coverage: MSTP, VRRP, BFD, Eth-Trunk/LACP, iStack/CSS/M-LAG boundaries, QoS classification/marking/policing/shaping/queue scheduling/congestion avoidance, verification commands, and failure symptoms.
- Diagrams: 6 Mermaid blocks; all 30 Markdown code-fence markers are balanced.
- Technical source review: Huawei official MSTP, VRRP, BFD, Eth-Trunk, stack/CSS, and QoS references consulted; product/version-specific command support is caveated.
- Safety of claims: no eNSP/EVE-NG or physical-device run was performed; examples are not described as tested. Main remains unchanged.
- Task 3: complete.


## Task 4: Dual-Core Dual-Exit Integrated Lab
- Commits:
  - b9337b90e4bd6575d49a06623cf34099a52875d2 — comprehensive rewrite of the lab, topology, address plan, staged build order, per-device explanations, verification checkpoints, and fault drills.
  - bd8781dc489a732ab27d444cf58bbfd8c53e16f7 — made the MSTP rollback order explicit so the two cores are not simultaneously configured as primary roots during recovery.
  - 3d560eeeb5c40364c6fcbd0d25f0da94e88fb3b6 — clarified that BFD/QoS are covered in the preceding lesson but are not configured or claimed as tested in this lab; added the cross-link.
- RED evidence: the original integrated lab failed 12 of 15 initial acceptance checks, including missing source-route proof for BGP Network, staged construction, and rollback detail.
- GREEN evidence: final static acceptance checks passed 22/22; focused configuration consistency checks passed 6/6.
- Cross-document review: campus MSTP/VRRP roles, OSPF Totally Stub / Type 3 default behavior, BGP Local_Pref preference, README navigation, and the campus-lesson link all agree.
- Coverage: full interface/IP inventory, R-ABR BGP Network source table, ISP import/export policies, explicit route lifecycle states (neighbor, receipt, best path, RIB, FIB), staged validation, four required fault drills plus dual-ISP outage, and recovery checklist.
- Diagrams and formatting: 3 Mermaid diagrams; Markdown code fences balanced; local lesson link resolves.
- Evidence boundary: no eNSP, EVE-NG, or physical-device execution was performed. Operational checkpoints remain marked pending simulator/device validation.
- Main branch head remains the existing merge commit fea5b7a1428613fce4bfca921a14a6bc2a9702a6; no new merge, tag, or release was made.
- Task 4: complete.

## Task 5: HCIP Cross-Document Review and Completion Record
- Review base head: \`100a92801320691f71a1c030fb82a0e2a20f7248\`.
- Navigation graph: 11 local Markdown/image links resolved against the complete recursive repository tree; 0 broken links. Both README image assets and the HCIA prerequisite link exist.
- Teaching-pattern review: HCIP README learning order; OSPF, IS-IS, BGP, Route-Policy and PBR; MSTP, VRRP, BFD, Eth-Trunk/LACP, iStack/CSS and QoS; and the staged dual-core lab all retain problem-led explanation, diagrams, configuration/operation, verification and troubleshooting where applicable.
- Terminology review: device names, interface labels, VLANs, MSTP instances, VRRP IDs, OSPF areas, ASNs, test prefixes, BGP import/export directions and Local_Pref behavior agree across the four HCIP documents. The lab explicitly defines eBGP, ISP, MSTI, VRID, RIB and FIB on first use.
- Fresh static acceptance: 16/16 checks passed after the final terminology update. The four HCIP documents contain 1, 13, 6 and 3 Mermaid diagrams respectively; all Markdown/Mermaid/code fences are balanced.
- Repository-scope check: compared the complete feature-branch tree with the plan base commit \`cd6fa43f49a91eb2f318b14534b571df64423815\`. Only the four HCIP documents and the HCIP plan/progress records differ. No HCIA or HCIE file was changed.
- Whole-change review against the approved design's teaching, accuracy and safety requirements: no Critical or Important findings remain. Minor/deferred items are exact VRP command support on the user's selected eNSP/EVE-NG images and actual simulator/physical-device execution.
- Evidence boundary: no eNSP, EVE-NG or physical-device run was performed. All lab runtime checks remain pending; documentation/static validation is not represented as device validation.
- Main branch head at review: \`fea5b7a1428613fce4bfca921a14a6bc2a9702a6\`. No main merge, PR, version tag or release was performed.
- Task 5 Steps 1–5: complete. This ledger update is the completion-record commit; the plan's Step 6 checkbox will be closed in the following plan update.

### Task 5 final re-review addendum
- Follow-up terminology commits reviewed:
  - \`41e24a6ebad1e8526f078bed0bb27073c6a7cad4\` — clarified the IS-IS broadcast IIH/LSP/CSNP/PSNP sequence, DIS preemption and priority-0 eligibility; separated BGP RIB/FIB installation from Export processing; expanded NSSA, EBGP/IBGP, RPKI and ACL terminology.
  - \`436ac8f7c345978b244ad33d4f74a811cf23b000\` — expanded MAC, MSTI, BPDU, LACPDU, MTU, M-LAG, MAD and DSCP terminology in the campus lesson.
- Huawei source check: official IS-IS reference confirms priority 0 participates in DIS election and a newly added higher-priority router can become the new DIS; the updated lesson and diagram reflect that behavior.
- Final revalidation at branch head \`436ac8f7c345978b244ad33d4f74a811cf23b000\`: 17/17 cross-document and terminology checks passed; all 11 local links resolve; all four HCIP documents have balanced Markdown/Mermaid fences.
- Final review verdict unchanged: no Critical or Important findings. Simulator/device execution and exact command support against the selected lab images remain deferred.
