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
