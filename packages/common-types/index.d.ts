export interface TownhallUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: "admin" | "chair" | "officer" | "member";
  title?: string;
  dn?: string;
  groups?: string[];
  votingWeight?: number;
}

export type ForumCategory = "help" | "proposal_idea" | "general";
export type ThreadStatus = "open" | "solved" | "promoted_to_proposal" | "closed";

export interface ForumReply {
  id: string;
  author: {
    id: string;
    username: string;
    name: string;
    email?: string;
    role?: string;
    title?: string;
  };
  content: string;
  upvotes: string[];
  isAcceptedAnswer: boolean;
  createdAt: string;
}

export interface ForumThread {
  id: string;
  title: string;
  content: string;
  category: ForumCategory;
  author: {
    id: string;
    username: string;
    name: string;
    email?: string;
    role?: string;
    title?: string;
  };
  tags: string[];
  upvotes: string[];
  status: ThreadStatus;
  linkedProposalId?: string | null;
  promotedAt?: string;
  promotedBy?: string;
  createdAt: string;
  updatedAt: string;
  replies: ForumReply[];
}

export type ProposalStatus = "ACTIVE" | "PASSED" | "REJECTED" | "EXECUTED" | "CANCELLED";
export type VoteDecision = "APPROVE" | "REJECT" | "ABSTAIN";

export interface VoteRecord {
  voterId: string;
  voterName: string;
  decision: VoteDecision;
  timestamp: string;
  signature?: string | null;
}

export interface ProposalTally {
  totalEligible: number;
  total: number;
  approve: number;
  reject: number;
  abstain: number;
  participationPercentage: number;
  approvalPercentage: number;
  isQuorumMet: boolean;
  isThresholdMet: boolean;
  isApproved: boolean;
}

export interface ProposalItem {
  id: string;
  type: string;
  title: string;
  description: string;
  proposer: {
    id: string;
    name: string;
  };
  targetDocumentId?: string | null;
  targetDocumentTitle?: string | null;
  documentData?: any;
  votingRule: any;
  votes: Record<string, VoteRecord>;
  status: ProposalStatus;
  tally?: ProposalTally;
  createdAt: string;
  expiresAt: string;
  executedBlockIndex?: number | null;
}
