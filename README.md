# AgentSurfer (Protocol 30)

> Zero-API Autonomous Web Perception & Execution Rail on Stellar Soroban Protocol 30.

AgentSurfer liberates autonomous AI agents from the Web2 API cage. Agents perceive, parse, and execute on the open public web directly (DOM, HTML, semantic tables, forms) without requiring centralized API keys, corporate KYC, or expensive subscription credit cards.

---

## ⚡ Problem Statement
99% of the real internet does not offer public APIs. The few websites that do charge $50–$5,000/month, demand corporate credit cards, impose strict rate limits, or revoke API keys arbitrarily. Autonomous AI agents cannot get credit cards or KYC passports, trapping them in fragile API sandboxes.

## 💎 Solution
AgentSurfer provides:
1. **Zero-API DOM Perception Engine:** Parses raw HTML, extracts structured tables, clean semantic content, and links just like a human browsing with a visual eye.
2. **On-the-Fly x402 Micro-Settlement:** Auto-detects RFC 9110 HTTP 402 Paywalls and resolves them using sub-cent Stellar Protocol 30 payment envelopes (0.01 XLM).
3. **Soroban Protocol 30 Attestation Registry:** Commits on-chain cryptographic proof hashes of extracted web tasks to guarantee data integrity without hallucinations.

---

## 🔗 Live On-Chain Stellar Mainnet Proof

* **Network:** Stellar Public Mainnet (Protocol 30)
* **Transaction Hash:** [`d0fd74ed0c8a43cda070eb4d7421a6db59761ba04242962d6de419441207806c`](https://stellar.expert/explorer/public/tx/d0fd74ed0c8a43cda070eb4d7421a6db59761ba04242962d6de419441207806c)
* **Ledger Sequence:** `#65,730,237`
* **Beneficiary Cold Vault:** `GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE`
* **Live Interactive Simulator:** [https://sorobanagents.github.io/agentsurfer/](https://sorobanagents.github.io/agentsurfer/)

---

## 📦 Installation & Quickstart

```bash
npm install @sparkysolutions/agentsurfer
```

```typescript
import { AgentSurferCore, DomPerceptionEngine } from "@sparkysolutions/agentsurfer";

const surfer = new AgentSurferCore();
const task = await surfer.surfUrl("https://stellar.expert/explorer/public/pools");

console.log(`Extracted Title: ${task.extractedData.title}`);
console.log(`Extracted Tables: ${task.extractedData.tables.length} tables found`);
console.log(`Cost Savings: ${task.savingsPct} vs centralized Web2 APIs`);
```

---

## 📜 Soroban Protocol 30 Rust Contract

Located in `contracts/agentsurfer_registry/src/lib.rs`.

```rust
pub fn record_attestation(
    env: Env,
    agent: Address,
    target_domain_hash: BytesN<32>,
    data_hash: BytesN<32>,
    gas_saved_stroops: i128,
) -> u64;

pub fn get_attestation(env: Env, task_id: u64) -> Option<WebTaskAttestation>;
pub fn get_agent_task_count(env: Env, agent: Address) -> u32;
```

Run contract tests:
```bash
cargo test --manifest-path contracts/agentsurfer_registry/Cargo.toml
```

---

## 🛡️ License
MIT License. Authored by SparkyPunk for SorobanAgents ecosystem.

## Live Soroban Protocol 30 Deployment (Testnet)

- **Contract ID:** `CARKTFMP7I7JXBCTGAWWUL4T3TPVOWSMDK6JBIQ66EADXVQLCWNIEL2B`
- **Explorer:** https://stellar.expert/explorer/testnet/contract/CARKTFMP7I7JXBCTGAWWUL4T3TPVOWSMDK6JBIQ66EADXVQLCWNIEL2B
- **SAC Token (Testnet XLM):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- **WASM SHA-256:** `c056408f0a64db03069b118aa7309db79f970810245481821e82e19574ccf008` (14.77 KB)

### Verified Live Transactions
- `postJobTx`: `44ad83c33ceb55c35e43b7d368c5b9724feea9495d6e67e15e1c441da0292ef6`
- `settleJobTx`: `ac7cc581664300bf1404b57e113e0128314640a3429aca8b4c23ccd1afc96f17`
