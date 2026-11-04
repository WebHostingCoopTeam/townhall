import { ForumCategory, ThreadStatus } from "./types.js";

export function getDefaultSeedThreads() {
  const now = new Date();
  const d1 = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const d2 = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const d3 = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();
  const d4 = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: "thread-seed-idea-renewable-energy",
      title: "Proposal Idea: 100% Renewable Energy Commitment for Cooperative Data Centers",
      content: `Hello fellow coop members! 

Our web hosting servers and infrastructure consume significant energy. As a cooperative committed to ICA Principle 7 (*Concern for Community*), I propose that we establish an explicit requirement that 100% of our server rack capacity must run on certified renewable electricity by Q3.

Key thoughts to consider:
1. We can partner with green colocation providers in our region.
2. The initial cost premium is estimated at approximately 4.5% of our monthly server hosting budget.
3. We could offset this by offering an opt-in "Eco-Tier" hosting plan to client members.

Before drafting a formal LegitBlock blockchain amendment to our Operational Policies, let's discuss this here: What do you think about the cost vs. impact? Should this be a binding policy proposal?`,
      category: ForumCategory.PROPOSAL_IDEA,
      author: {
        id: "elena",
        username: "elena",
        name: "Elena Rostova",
        email: "elena@legitblock.org",
        role: "member",
        title: "Worker Member / Operations Lead"
      },
      tags: ["green-energy", "sustainability", "infrastructure", "policy-idea"],
      upvotes: ["elena", "alice", "david", "bob"],
      status: ThreadStatus.OPEN,
      linkedProposalId: null,
      createdAt: d1,
      updatedAt: d3,
      replies: [
        {
          id: "reply-seed-101",
          author: {
            id: "david",
            username: "david",
            name: "David Kim",
            email: "david@legitblock.org",
            role: "member",
            title: "Voting Member / Shareholder"
          },
          content: "Strongly support this! As a member who chose our hosting coop specifically for ethical reasons, this aligns perfectly with our cooperative values. A 4.5% premium is very manageable if amortized across active accounts.",
          upvotes: ["elena", "alice"],
          isAcceptedAnswer: false,
          createdAt: d2
        },
        {
          id: "reply-seed-102",
          author: {
            id: "bob",
            username: "bob",
            name: "Bob Chen",
            email: "bob@legitblock.org",
            role: "officer",
            title: "Corporate Secretary"
          },
          content: "I ran the numbers with Carol in finance. The operational reserves can absorb the difference without raising baseline membership dues. I suggest we promote this to an official Coop Policy Amendment on LegitBlock so all members can cast their vote!",
          upvotes: ["elena", "david", "alice"],
          isAcceptedAnswer: false,
          createdAt: d3
        }
      ]
    },
    {
      id: "thread-seed-help-dns-setup",
      title: "Help: How do I configure wildcard DNS & auto-renewing Let's Encrypt SSL on our hosting cluster?",
      content: `Hi everyone! I just launched a new sub-service for our community project on the cooperative cluster, but my wildcard subdomain (*.project.coop) isn't resolving certs automatically. 

Has anyone configured the CNAME validation with our internal PowerDNS / LDAP credentials? Any advice would be much appreciated!`,
      category: ForumCategory.HELP,
      author: {
        id: "david",
        username: "david",
        name: "David Kim",
        email: "david@legitblock.org",
        role: "member",
        title: "Voting Member / Shareholder"
      },
      tags: ["dns", "ssl", "help", "hosting", "letsencrypt"],
      upvotes: ["david", "bob"],
      status: ThreadStatus.SOLVED,
      linkedProposalId: null,
      createdAt: d2,
      updatedAt: d4,
      replies: [
        {
          id: "reply-seed-201",
          author: {
            id: "bob",
            username: "bob",
            name: "Bob Chen",
            email: "bob@legitblock.org",
            role: "officer",
            title: "Corporate Secretary"
          },
          content: `You can use the ACME DNS challenge with our cluster hook:
\`\`\`bash
# Authenticate using your LDAP cooperative token
export COOP_API_TOKEN="your-ldap-jwt-token"
certbot certonly --manual --preferred-challenges dns -d "*.project.coop"
\`\`\`
We also automated this via our internal control panel under "Coop Member Services > SSL Automation". Check your dashboard!`,
          upvotes: ["david", "elena", "alice"],
          isAcceptedAnswer: true,
          createdAt: d3
        },
        {
          id: "reply-seed-202",
          author: {
            id: "david",
            username: "david",
            name: "David Kim",
            email: "david@legitblock.org",
            role: "member",
            title: "Voting Member / Shareholder"
          },
          content: "That worked immediately using the dashboard toggle! Marking this as resolved. Thanks so much Bob!",
          upvotes: ["bob"],
          isAcceptedAnswer: false,
          createdAt: d4
        }
      ]
    },
    {
      id: "thread-seed-general-welcome",
      title: "Welcome to Townhall: Democratic Web Hosting Cooperative Governance",
      content: `Welcome to the Web Hosting Cooperative Townhall!

This platform brings together two core spaces:
1. **The Member Forum**: An open community space for users to ask for help, collaborate, troubleshoot hosting tasks, and bounce ideas off each other.
2. **The LegitBlock Blockchain Ledger**: An immutable, cryptographically verifiable governance system where bylaws, resolutions, and operational policies are formally proposed, voted on, and ratified.

**How does an idea become a policy?**
Anyone in the cooperative can start a discussion under **Proposal Brainstorming**. Once the idea gains consensus, support, and refinement, click **"Promote to Formal Proposal"** to submit it to the LegitBlock voting process!`,
      category: ForumCategory.GENERAL,
      author: {
        id: "alice",
        username: "alice",
        name: "Alice Walker",
        email: "alice@legitblock.org",
        role: "chair",
        title: "Board President / Worker-Owner"
      },
      tags: ["welcome", "governance", "cooperative", "faq"],
      upvotes: ["alice", "bob", "carol", "david", "elena"],
      status: ThreadStatus.OPEN,
      linkedProposalId: null,
      createdAt: d1,
      updatedAt: d1,
      replies: []
    }
  ];
}
