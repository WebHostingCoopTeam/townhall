# Cooperative Governance & Voting Workflow

This document details the democratic governance model, proposal lifecycle, and cryptographic ratification process powering the Web Hosting Cooperative via **Townhall** and **LegitBlock**.

---

## 1. Democratic Principles: One-Member, One-Vote

The Web Hosting Cooperative operates under the internationally recognized **Rochdale Principles of Cooperatives**, specifically **Principle 2: Democratic Member Control**.

Unlike conventional corporations where voting power scales with capital ownership (shares held), Townhall enforces:
- **Strict Equality**: Every verified cooperative member authenticated through the organization's LDAP directory receives exactly **one vote**, regardless of patronage or tenure.
- **Sybil Resistance**: Membership is tied to directory accounts provisioned under strict governance by the Cooperative Secretary and Board.
- **Cryptographic Auditability**: Every vote and ratified policy is immutably anchored to the LegitBlock SHA-256 blockchain.

---

## 2. Proposal Lifecycle Overview

```mermaid
stateDiagram-v2
    [*] --> ForumIdea: Member Pitches Idea (Forum)
    ForumIdea --> ForumDiscussion: Community Debate & Upvotes
    ForumDiscussion --> FormalProposal: "Promote to Formal Proposal"
    FormalProposal --> ActiveVoting: Board / Author Publishes Proposal
    
    state ActiveVoting {
        [*] --> Balloting: Members Cast Ballots (LDAP)
        Balloting --> CheckQuorum: Calculate Tally & Quorum
    }
    
    ActiveVoting --> Passed: Quorum Met & Passing Threshold Reached
    ActiveVoting --> Rejected: Quorum Failed OR Threshold Not Reached
    ActiveVoting --> Cancelled: Withdrawn by Author / Chair
    
    Passed --> BlockchainExecution: Secretary / Chair Triggers Execution
    BlockchainExecution --> MintAmendBlock: Block #N (DOCUMENT_AMEND + Diff)
    MintAmendBlock --> MintVoteBlock: Block #N+1 (VOTE_EXECUTE + Tally)
    MintVoteBlock --> BylawsUpdated: Active Bylaws Rebuilt from Chain
    BylawsUpdated --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

---

## 3. Detailed Stage Breakdown

### Stage 1: Off-Chain Ideation & Incubation (Forum)
- **Location**: `/forum` (`category: proposal_idea`)
- **Purpose**: Democratize idea creation without cluttering the cryptographic blockchain with early-stage brainstorming, typos, or abandoned initiatives.
- **Workflow**:
  1. Any member posts an idea explaining the proposed change, context, and operational rationale.
  2. Fellow members discuss strengths, risks, implementation costs, and suggest amendments.
  3. Members indicate support by clicking **Upvote**.
  4. Discussion tags categorize the initiative (e.g., `infrastructure`, `pricing`, `bylaws`, `sustainability`).

### Stage 2: Proposal Drafting & Promotion
- **Trigger**: When an idea gains momentum, the author or any cooperative officer clicks **"Promote to Formal Proposal"**.
- **Location**: `/proposals/new?fromThreadId={threadId}`
- **Parameters Required**:
  - **Title & Description**: High-level summary of the initiative.
  - **Proposal Type**:
    - `AMENDMENT`: Modify existing cooperative bylaws or policies.
    - `NEW_DOCUMENT`: Ratify a new governing charter or code of conduct.
    - `MEMBER_ACTION`: Authorize a financial expenditure or operational initiative.
    - `GOVERNANCE_RULE_CHANGE`: Modify voting thresholds or quorum rules.
  - **Target Document**: Select which document is being amended (e.g., `doc-coop-bylaws`).
  - **Proposed Content**: Enter the full revised text of the document. Townhall automatically computes a line-by-line visual diff against the current ratified version on the blockchain.
  - **Voting Rule**:
    - `SIMPLE_MAJORITY`: > 50% approval, minimum 50% member quorum. Recommended for operational policies.
    - `SUPERMAJORITY_TWO_THIRDS`: ≥ 66.67% approval, minimum 60% member quorum. Required for bylaw and charter amendments.
    - `CONSENSUS`: 0 objections allowed; 100% agreement among voting members.
    - `UNANIMOUS`: 100% approval across all active members.
  - **Voting Period**: Typically 7 to 14 days for standard proposals; 30 days for major constitutional amendments.

### Stage 3: Democratic Balloting
- **Location**: `/proposals/[id]`
- **Voting Process**:
  1. Member signs in via LDAP.
  2. Member reviews proposal details, the historical context, origin forum link, and the visual unified diff showing exact red/green line changes.
  3. Member selects one of three ballot choices:
     - **APPROVE (YES)**: Endorse the change.
     - **REJECT (NO)**: Oppose the change.
     - **ABSTAIN**: Count toward quorum without affecting approval ratio.
  4. When submitted, the ballot is stored in the proposal's ballot roster with timestamp and voter handle. Duplicate votes by the same member update their previous choice until the voting window closes.

### Stage 4: Quorum & Threshold Evaluation
The `VotingEngine` evaluates four mathematical conditions in real time:

$$\text{Participation} = \frac{\text{Total Ballots Cast}}{\text{Total Registered Members}}$$

$$\text{Quorum Met} \iff \text{Participation} \ge \text{Rule.QuorumPercentage}$$

$$\text{Approval Rate} = \frac{\text{Approve Votes}}{\text{Approve Votes} + \text{Reject Votes}}$$

$$\text{Proposal Passes} \iff (\text{Quorum Met}) \land (\text{Approval Rate} \ge \text{Rule.PassingThreshold})$$

*Note: Abstentions count toward quorum participation but are excluded from the approval rate denominator.*

### Stage 5: Blockchain Ratification & Execution
- **Location**: `/proposals/[id]` (Click **"Execute & Ratify Proposal"**)
- **Authorization**: Cooperative Chair, Secretary, or proposal author.
- **Ledger Inscription**:
  1. **Block #N (`DOCUMENT_AMEND`)**:
     - Records target `documentId`, `newVersion`, and `newContentHash` (SHA-256).
     - Records `structuredDiff` (array of `type: "add" | "delete" | "unchanged"` and text lines).
     - Records `unifiedDiff` standard patch.
  2. **Block #N+1 (`VOTE_EXECUTE`)**:
     - Records `proposalId`, `ruleUsed`, and `finalTally` (`approve`, `reject`, `abstain`, `participationRate`).
     - Records complete audit roster of all participating voters.
  3. **Document Reconstruction**:
     - Townhall regenerates active bylaws by sequentially applying all verified amendment blocks from the genesis block onward.

---

## 4. Cryptographic Verification & Auditing

Any member can independently audit the legitimacy of every bylaw and vote using open-source tools:

### In-Browser One-Click Audit
Navigate to `/blockchain` and click **"Verify Ledger Integrity"**. Townhall's engine recalculates every SHA-256 block hash and validates link continuity:
```json
{
  "valid": true,
  "blocksChecked": 8,
  "genesisHash": "b2f6...",
  "latestHash": "9a14..."
}
```

### Programmatic Verification Script
Members can verify the ledger locally from the monorepo root:
```bash
node -e '
  const { Blockchain } = require("./packages/legitblock-utils");
  const fs = require("fs");
  const data = JSON.parse(fs.readFileSync("./data/legitblock/blockchain.json"));
  const bc = new Blockchain("Web Hosting Cooperative");
  bc.chain = data.chain;
  const result = bc.isChainValid();
  console.log("Chain verification status:", result);
'
```

---

## 5. Summary of Governance Roles

| Role | LDAP Mapping | Permissions |
| :--- | :--- | :--- |
| **Member** | Standard user account | Vote on all proposals, create forum threads, submit proposal drafts, upvote content. |
| **Officer** | Member of `ou=officers` or title containing Secretary/Treasurer | All Member privileges + manage official document drafts, verify quorum compliance. |
| **Chair / Board**| Member of `ou=board` or title containing President/Chair | All Officer privileges + trigger proposal blockchain execution and bylaw ratification. |
