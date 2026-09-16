# Townhall Architecture & Design

Townhall implements a dual-layer organizational model combining a high-velocity, low-overhead **Community Forum** with an immutable, cryptographically verifiable **LegitBlock Blockchain Ledger**.

---

## 1. Dual-Layer System Design

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Browser"]
        UI["Townhall Web UI (Next.js 14 App Router)"]
        A1["Dashboard (/)"]
        A2["Proposals & Voting (/proposals)"]
        A3["Member Forum (/forum)"]
        A4["Blockchain Explorer (/blockchain)"]
        A5["LDAP Login (/login)"]
        UI --> A1
        UI --> A2
        UI --> A3
        UI --> A4
        UI --> A5
    end

    subgraph AppLayer ["Next.js Server & API Routes"]
        AuthAPI["Auth API (/api/auth)"]
        ForumAPI["Forum API (/api/forum)"]
        PropAPI["Proposals API (/api/proposals)"]
        BCAPI["Blockchain API (/api/blockchain)"]
        DocsAPI["Documents API (/api/documents)"]
    end

    subgraph CoreLayer ["Workspace Packages"]
        direction TB
        LB["@legitblock/legitblock-utils"]
        FC["@townhall/forum-core"]
        CT["@townhall/types"]
    end

    subgraph StorageLayer ["Persistence & External Services"]
        LDAP[("LDAP / Active Directory (ldapts)")]
        ForumFile[("Forum Store (forum.json)")]
        ChainFile[("Blockchain Ledger (blockchain.json)")]
        PropFile[("Voting Engine (proposals.json)")]
    end

    UI --> AppLayer
    AppLayer --> CoreLayer
    AuthAPI --> LB --> LDAP
    ForumAPI --> FC --> ForumFile
    PropAPI --> LB --> PropFile
    BCAPI --> LB --> ChainFile
    DocsAPI --> LB --> ChainFile
```

---

## 2. Proposal Incubation & Blockchain Execution Lifecycle

The key innovation of Townhall is bridging casual forum suggestions into binding cryptographic blockchain votes:

```mermaid
sequenceDiagram
    autonumber
    actor Member as Coop Member
    participant Forum as Member Forum
    participant Engine as Voting Engine
    actor Voters as All Coop Members
    participant Blockchain as LegitBlock Ledger

    Note over Member,Forum: Stage 1: Off-Chain Community Discussion
    Member->>Forum: Post "Proposal Idea" with tags & rationale
    Voters->>Forum: Debate, comment, and upvote the idea
    Note over Member,Forum: Idea gains consensus and community support

    Note over Member,Engine: Stage 2: Promotion to Formal Proposal
    Member->>Forum: Click "Promote to Formal Coop Proposal"
    Forum->>Engine: Create proposal with target bylaw diff & rule
    Engine-->>Forum: Return Proposal ID (e.g. prop-101)
    Forum->>Forum: Mark thread as "Promoted" & link to prop-101

    Note over Voters,Engine: Stage 3: Democratic One-Member One-Vote
    Voters->>Engine: Cast LDAP-authenticated votes (YES / NO / ABSTAIN)
    Engine->>Engine: Re-evaluate participation, quorum & threshold

    Note over Engine,Blockchain: Stage 4: Cryptographic Ratification
    Engine->>Blockchain: Quorum met & passed! Execute proposal
    Blockchain->>Blockchain: Mint Block #(N): DOCUMENT_AMEND (diff + hash)
    Blockchain->>Blockchain: Mint Block #(N+1): VOTE_EXECUTE (vote audit roster)
    Blockchain-->>Engine: Confirm blocks minted
    Note over Voters,Blockchain: Proposal is permanently ratified into immutable bylaws!
```

---

## 3. LDAP Authentication Architecture

Townhall authenticates all voting and forum actions through LDAP:

```mermaid
sequenceDiagram
    autonumber
    actor User as Member
    participant Townhall as Townhall App (/api/auth/login)
    participant Provider as LDAPAuthProvider
    participant LDAP as LDAP Server (e.g. OpenLDAP / AD)

    User->>Townhall: Submit username and password
    Townhall->>Provider: authenticate(username, password)
    alt Real LDAP Configured
        Provider->>LDAP: Bind as service admin (bindDN)
        Provider->>LDAP: Search baseDN with filter (&(objectClass=inetOrgPerson)(uid=user))
        LDAP-->>Provider: Return user DN, title, memberOf
        Provider->>LDAP: Bind as user DN with user password
        LDAP-->>Provider: Bind success
    else Mock / Dev Mode
        Provider->>Provider: Validate against embedded MOCK_LDAP_USERS
    end
    Provider->>Provider: Map memberOf / title to role (chair, officer, member)
    Provider->>Provider: Sign HMAC-SHA256 JWT token with user claims
    Provider-->>Townhall: Return user profile + JWT
    Townhall-->>User: Set HTTP session cookie (legitblock_token)
```

---

## 4. Blockchain Cryptographic Audit Model

Each block in the LegitBlock chain contains:

```
+--------------------------------------------------------------------+
| Block #{index}                                                     |
| - Timestamp: ISO 8601                                              |
| - Type: GENESIS | DOCUMENT_INSERT | DOCUMENT_AMEND | VOTE_EXECUTE  |
| - Previous Hash: SHA-256(Block #{index - 1})                       |
| - Payload:                                                         |
|     * Document ID & Version                                        |
|     * Proposed Content SHA-256 Hash                                |
|     * Line-by-Line Structured Diff (+/-)                           |
|     * Certified Vote Tally & Member Roster                         |
| - Validator: Username of the authorized ratifying member           |
| - Nonce: Proof of work / sequential index nonce                    |
| - Block Hash: SHA-256(index + prevHash + timestamp + payload + nonce)|
+--------------------------------------------------------------------+
```

### Chain Validation Algorithm
`Blockchain.isChainValid()` performs:
1. **Genesis Verification**: Verifies `chain[0].index === 0` and recalculates Genesis hash.
2. **Sequential Continuity**: For every block `i` from `1` to `N`, confirms `chain[i].index === i`.
3. **Internal Hash Integrity**: Computes SHA-256 of block contents and verifies against `chain[i].hash`. If any document text, diff line, or vote record was modified, this check fails immediately.
4. **Parent Hash Link**: Confirms `chain[i].previousHash === chain[i - 1].hash`.
