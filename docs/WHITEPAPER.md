# AgentSurfer Technical Whitepaper: Zero-API Autonomous Web Perception vs. Web2 API Lock-in

## 1. Executive Summary

Autonomous AI agents increasingly require real-time structured data from the public web, yet the Web2 data access model is structurally incompatible with machine-native autonomy. Centralized APIs demand corporate credit cards, KYC onboarding, rigid OAuth tokens, and recurring monthly subscriptions ($50-$5,000/month), while >99% of public web pages expose no developer API at all.

**AgentSurfer** replaces centralized Web2 API intermediaries with a **Zero-API Autonomous Web Perception & Execution Rail** anchored on **Stellar Soroban Protocol 30**. By combining deterministic DOM/HTML semantic extraction, RFC 9110 HTTP `402 Payment Required` (`x402`) sub-cent Stellar micro-settlement, and immutable on-chain task attestation (`contracts/agentsurfer_registry`), agents acquire verifiable web intelligence at up to **99.999% lower unit cost** with zero API key lock-in.

## 2. The Economic Bottleneck of Web2 API Lock-in

| Dimension | Legacy Web2 Data APIs | AgentSurfer (Zero-API + Protocol 30) |
| :--- | :--- | :--- |
| **Onboarding** | Manual human KYC, corporate card, vendor approval | Permissionless Stellar keypair |
| **Pricing Model** | Fixed SaaS tiers ($50-$5,000/mo) + overage penalties | Pay-per-request HTTP 402 micro-settlement (~0.01 XLM) |
| **Web Coverage** | <1% of public domains expose official APIs | 100% of public HTML/DOM surfaces |
| **Revocation Risk** | Arbitrary key bans, undocumented breaking quotas | Open DOM parsing + cryptographic settlement receipts |
| **Auditability** | Unverified JSON responses prone to silent tampering | On-chain `SHA-256` data & domain attestation on Soroban |

## 3. Zero-API DOM Perception Pipeline Architecture

AgentSurfer decouples perception from vendor-specific JSON schemas via a four-stage deterministic pipeline implemented in `src/engine/`:

```mermaid
flowchart LR
    A[Target Public URL] --> B[PaywallSurfer<br/>HTTP GET / 402 Detector]
    B -->|HTTP 200| C[DomPerceptionEngine<br/>HTML -> Clean Semantic DOM]
    B -->|HTTP 402| P[x402 Stellar Micro-Settlement<br/>Protocol 30 Payment Envelope]
    P -->|Retry w/ Payment Proof| C
    C --> D[Structured Extraction<br/>Title, Tables, Links, Clean Text]
    D --> E[SHA-256 Digest<br/>domain_hash + data_hash]
    E --> F[Soroban Registry<br/>record_attestation]
```

1. **Fetch & Paywall Detection (`src/engine/paywall-surfer.ts`):** Performs lightweight HTTP retrieval and inspects status codes and `WWW-Authenticate` / x402 headers.
2. **Autonomous HTTP 402 Micro-Settlement:** When a content publisher gates access behind RFC 9110 `402 Payment Required`, AgentSurfer constructs and signs a bounded Stellar payment envelope (e.g., `0.01 XLM`), settling directly to the publisher's vault with ~5-second finality and negligible network fees.
3. **Semantic DOM Perception (`src/engine/dom-perception.ts`):** Strips script/style noise, normalizes semantic landmarks, extracts structured HTML `<table>` matrices and outbound links, and computes deterministic token/cost savings against equivalent Web2 API calls.
4. **Canonical Hashing (`src/engine/surfer-core.ts`):** Produces `target_domain_hash` (`BytesN<32>`) and `data_hash` (`BytesN<32>`) over the normalized extraction payload.

## 4. Stellar Protocol 30 On-Chain Attestation & Settlement

To prevent agent hallucination and enable verifiable multi-agent data markets, AgentSurfer commits extraction proofs to `contracts/agentsurfer_registry/src/lib.rs`:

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

### Live Protocol 30 Deployments

- **Stellar Testnet Contract:** `CARKTFMP7I7JXBCTGAWWUL4T3TPVOWSMDK6JBIQ66EADXVQLCWNIEL2B` (`deployment.testnet.json`)
- **Settlement Token (Testnet XLM SAC):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- **Stellar Mainnet Proof Tx:** `d0fd74ed0c8a43cda070eb4d7421a6db59761ba04242962d6de419441207806c` (Ledger `#65,730,237`)

## 5. Security & Threat Model

- **Authorization Integrity:** Every `record_attestation` invocation enforces `agent.require_auth()`, preventing third parties from spoofing an agent's perception history.
- **Deterministic Non-Repudiation:** Storing `target_domain_hash` and `data_hash` alongside ledger timestamps allows downstream consumers or verifier nodes to re-hash off-chain payloads and reject fabricated extractions.
- **Bounded Micro-Settlement Exposure:** Paywall envelopes are capped per-request rather than granting open-ended card or API billing authority, eliminating runaway cloud/API invoice risk.

## 6. Conclusion

By unifying Zero-API DOM perception, HTTP 402 Stellar micro-settlement, and Soroban Protocol 30 attestation, AgentSurfer gives autonomous AI agents universal, permissionless, and cryptographically verifiable read/write access to the open web.
