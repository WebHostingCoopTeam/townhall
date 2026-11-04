# @legitblock/legitblock-utils

Core cryptographic blockchain and governance engine for organizational democracy, bylaw management, and LDAP authentication.

---

## Overview

`@legitblock/legitblock-utils` provides the primitives needed to establish, govern, and amend organizations (cooperatives, non-profits, and corporations) using an immutable cryptographic blockchain ledger.

Every organizational document, bylaw amendment, and member vote is recorded as a cryptographically linked SHA-256 block.

---

## Modules & Capabilities

### 1. Blockchain (`src/blockchain/`)
- **`Block`**: Cryptographic block containing `index`, `timestamp`, `type`, `data`, `previousHash`, `hash`, `nonce`, and `validator`.
- **`Blockchain`**:
  - `initializeGenesis(params)`: Mints Block #0 and initial document blocks.
  - `recordDocumentInsert(...)`: Records initial charter/bylaws.
  - `recordDocumentAmendment(...)`: Records line-by-line diff and new content hash.
  - `recordVoteExecution(...)`: Records certified vote tally and audit trail.
  - `isChainValid()`: Validates cryptographic integrity and parent hash continuity across the entire ledger.
  - `getAllDocuments()`: Replays block history to reconstruct active organizational documents.
  - `getDocumentHistory(id)`: Reconstructs the revision history of a specific document.
- **`crypto.js`**:
  - `sha256(data)`: Computes SHA-256 digests.
  - `hashObject(obj)`: Canonical deterministic object hashing.
  - `generateMemberKeyPair()`: Ed25519 cryptographic keypairs for member voting.
  - `signData()` / `verifySignature()`: Cryptographic digital signatures.

### 2. Document & Diff Engine (`src/documents/`)
- **`Document`**: Document model supporting `founding`, `governance`, `operational`, and `financial` categories.
- **`diff.js`**:
  - `computeStructuredDiff(oldText, newText)`: Line-by-line additions, deletions, and unchanged segments.
  - `computeUnifiedDiff(oldText, newText, filename)`: Standard unified diff patch format.
  - `getDiffLines(oldText, newText)`: Clean UI line structure for web visual diff renderers.

### 3. Voting & Governance (`src/voting/`)
- **`Proposal`**:
  - Types: `AMENDMENT`, `NEW_DOCUMENT`, `MEMBER_ACTION`, `GOVERNANCE_RULE_CHANGE`.
  - Statuses: `ACTIVE`, `PASSED`, `REJECTED`, `EXECUTED`, `CANCELLED`.
  - Decisions: `APPROVE`, `REJECT`, `ABSTAIN`.
  - `castVote({ voterId, voterName, decision, signature })`: Records member vote with optional cryptographic signature.
  - `calculateTally(totalEligible)`: Computes participation, approval percentage, quorum, and threshold fulfillment.
- **`VotingEngine`**:
  - Manages proposal lifecycle.
  - `executeProposal(proposalId, blockchain, validator)`: Commits passed proposals into new blockchain blocks.
- **`votingRules.js`**:
  - `SIMPLE_MAJORITY`: > 50% approval, 50% quorum.
  - `SUPERMAJORITY_TWO_THIRDS`: ≥ 66.67% approval, 60% quorum.
  - `CONSENSUS`: Zero objections / vetoes.
  - `UNANIMOUS`: 100% approval.

### 4. LDAP & Identity (`src/auth/`)
- **`LDAPAuthProvider`**:
  - Connects to OpenLDAP, Active Directory, or FreeIPA using `ldapts`.
  - Supports search filters, admin bind credentials, and user credential bind verification.
  - Falls back to built-in mock directory for self-contained testing.
- **`jwt.js`**: Signs and verifies HMAC-SHA256 session tokens.
- **`mockLdap.js`**: Embedded directory with cooperative personas (`alice`, `bob`, `carol`, `david`, `elena`).

### 5. Organizational Templates (`src/templates/`)
- Includes 32 complete legal charters and governance bylaws across:
  - **Cooperatives & Mutuals (8)**: Worker Cooperative, Consumer Cooperative, Platform Cooperative, Multi-Stakeholder Cooperative, Producer Cooperative, Housing Cooperative, Credit Union, Purchasing Cooperative.
  - **For-Profit Businesses (12)**: Delaware C-Corp, Multi-Member LLC, Public Benefit B-Corp, etc.
  - **Non-Profit Organizations (12)**: 501(c)(3) Public Charity, Foundation, Association, etc.

---

## Testing

Run unit tests directly:
```bash
node test/test-all.js && node test/test-all-workflows.js
```
