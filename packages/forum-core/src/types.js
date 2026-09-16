/**
 * Forum Categories
 */
export const ForumCategory = {
  HELP: "help",                   // Q&A / Member support
  PROPOSAL_IDEA: "proposal_idea", // Suggestions to shape future blockchain proposals
  GENERAL: "general"              // General discussion, news, announcements
};

export const ForumCategoryLabels = {
  [ForumCategory.HELP]: "Help & Support",
  [ForumCategory.PROPOSAL_IDEA]: "Proposal Brainstorming",
  [ForumCategory.GENERAL]: "General Discussion"
};

/**
 * Thread Lifecycle Status
 */
export const ThreadStatus = {
  OPEN: "open",
  SOLVED: "solved",                         // For help questions with accepted answer
  PROMOTED_TO_PROPOSAL: "promoted_to_proposal", // Idea officially turned into a LegitBlock proposal
  CLOSED: "closed"
};
