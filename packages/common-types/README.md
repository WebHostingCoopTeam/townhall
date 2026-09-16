# @townhall/types

Shared TypeScript interfaces and type definitions for the Townhall Cooperative platform.

---

## Exports

- **`TownhallUser`**: Authenticated cooperative member representation (username, email, role, title, LDAP DN, votingWeight).
- **`ForumCategory`**: `"help" | "proposal_idea" | "general"`.
- **`ThreadStatus`**: `"open" | "solved" | "promoted_to_proposal" | "closed"`.
- **`ForumThread`**: Thread structure including author, tags, upvotes, linkedProposalId, and replies.
- **`ForumReply`**: Reply structure with upvotes and accepted answer state.
- **`ProposalStatus`**: `"ACTIVE" | "PASSED" | "REJECTED" | "EXECUTED" | "CANCELLED"`.
- **`VoteDecision`**: `"APPROVE" | "REJECT" | "ABSTAIN"`.
- **`VoteRecord`**: Individual member vote audit entry.
- **`ProposalTally`**: Quorum and threshold metrics.
- **`ProposalItem`**: Proposal schema including document diff payload and voting rule.
