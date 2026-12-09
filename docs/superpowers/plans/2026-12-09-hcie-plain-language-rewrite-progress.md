# HCIE-Datacom 通俗化教材改造进度

## Planning baseline

- Repository: \`xiaolengWangWang/huawei-network-engineer\`
- Branch: \`feature/hcia-datacom-knowledge-expansion\`
- Planning base commit: \`436ac8f7c345978b244ad33d4f74a811cf23b000\`
- Main at planning time: \`fea5b7a1428613fce4bfca921a14a6bc2a9702a6\`
- Approved design: \`docs/superpowers/specs/2026-12-09-hcip-hcie-plain-language-design.md\`
- HCIP plan completed before this handoff; HCIA and HCIP are out of scope for this plan.

## Initial inventory

| File | Baseline lines | Initial state |
|---|---:|---|
| \`HCIE/README.md\` | 30 | Basic study route and four image links; prerequisites and document purposes need more detail |
| \`HCIE/01-高级协议与网络架构.md\` | 93 | Core topics present but compressed; limited step-by-step explanation and diagrams |
| \`HCIE/02-专项配置模板.md\` | 82 | Redistribution and VXLAN EVPN fragments; prerequisites/verification/rollback need expansion |
| \`HCIE/03-故障排错与割接.md\` | 10 | Three-row fault table; not yet an executable runbook |
| \`HCIE/labs/01-MPLS-BGP-VPN综合实验.md\` | 266 | Five-device topology and configurations exist; staged checkpoints, fault injection, and rollback need expansion |

Existing diagram assets to inspect and preserve:
- \`assets/diagrams/hcie-mpls-topology.png\`
- \`assets/diagrams/hcie-mpls-labels.png\`
- \`assets/diagrams/hcie-vxlan-evpn.png\`
- \`assets/diagrams/hcie-redistribution.png\`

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
