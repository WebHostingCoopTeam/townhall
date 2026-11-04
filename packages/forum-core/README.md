# @townhall/forum-core

Community forum, help desk, and proposal incubation library for cooperative members.

---

## Purpose

The forum operates as an off-chain discussion area where members can:
1. **Help Each Other Out**: Ask technical and operational questions and mark accepted solutions.
2. **Brainstorm Proposals**: Suggest ideas, gather feedback, and collect upvotes without generating blockchain transactions.
3. **Promote to Blockchain**: Seamlessly link a discussion thread into a formal LegitBlock proposal when community consensus is reached.

---

## API Reference

### Categories (`ForumCategory`)
- `help`: Technical / operational Q&A.
- `proposal_idea`: Ideas to be incubated into formal proposals.
- `general`: Community chat, announcements, and news.

### Statuses (`ThreadStatus`)
- `open`: Discussion is ongoing.
- `solved`: An answer has been marked as accepted by the thread author.
- `promoted_to_proposal`: Idea has been converted into an official LegitBlock proposal.
- `closed`: Discussion closed.

### `ForumStore`
Class providing thread and reply persistence.

#### Methods:
- `getThreads({ category, tag, status, search, authorUsername })`: Returns filtered list of threads sorted by latest activity.
- `getThreadById(id)`: Returns thread by ID.
- `createThread({ title, content, category, author, tags, linkedProposalId })`: Creates a new thread. Author automatically upvotes their own creation.
- `toggleThreadUpvote(threadId, username)`: Toggles user's upvote on a thread.
- `addReply({ threadId, author, content })`: Appends a reply to a thread.
- `toggleReplyUpvote(threadId, replyId, username)`: Toggles user's upvote on a reply.
- `markAcceptedReply(threadId, replyId, requestingUsername)`: Marks a reply as the accepted answer (restricted to thread author).
- `promoteThreadToProposal({ threadId, proposalId, promotedBy })`: Updates status to `promoted_to_proposal` and stores the blockchain proposal ID.
- `getThreadByProposalId(proposalId)`: Reverse lookup to find the origin forum thread for a proposal.

---

## Testing

```bash
node test/forum-test.js
```
