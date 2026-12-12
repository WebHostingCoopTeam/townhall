import { NextResponse } from "next/server";
import {
  getStore, getBlockchain, getVotingEngine, saveAll, requireUser, requireRole,
  assertSameOrigin, readJsonBody, requireString, optionalString, errorResponse, HttpError
} from "@/lib/ledger";
import { ProposalType, ProposalStatus } from "@legitblock/legitblock-utils";

/**
 * One-time genesis initialization. Admin/chair only, and only while
 * the chain is empty; previously anyone could attempt this and the
 * founding votes were taken from the request body on trust.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    requireRole(user, ["admin", "chair"]);

    const store = getStore();
    if (store.blockchain.chain.length > 0) {
      throw new HttpError(409, "Blockchain already initialized with a genesis block");
    }

    const body = await readJsonBody(req, 1048576);
    const orgName = requireString(body.orgName, "Organization name", 200);
    const orgType = requireString(body.orgType, "Organization type", 200);
    const jurisdiction = optionalString(body.jurisdiction, "Jurisdiction", 200,
      "Delaware Cooperative Corporation");
    const foundingMembers = body.foundingMembers ?? [];
    const initialDocuments = body.initialDocuments ?? [];
    if (!Array.isArray(foundingMembers) || foundingMembers.length === 0 || foundingMembers.length > 1000) {
      throw new HttpError(400, "foundingMembers must be a non-empty array");
    }
    if (!Array.isArray(initialDocuments) || initialDocuments.length > 100) {
      throw new HttpError(400, "initialDocuments must be an array");
    }
    for (const doc of initialDocuments) {
      if (!doc || typeof doc.id !== "string" || typeof doc.title !== "string" ||
          typeof doc.content !== "string" || doc.content.length > 200000) {
        throw new HttpError(400, "Each initial document needs id, title and content");
      }
    }
    const governanceRules = body.governanceRules ?? {};
    if (!governanceRules || typeof governanceRules !== "object" || Array.isArray(governanceRules)) {
      throw new HttpError(400, "governanceRules must be an object");
    }

    const bc = getBlockchain();
    const genesisBlock = bc.initializeGenesis({
      orgName,
      orgType,
      jurisdiction,
      foundingMembers,
      initialDocuments,
      governanceRules,
      validator: user.username
    });

    const engine = getVotingEngine();
    const foundingProposal = engine.createProposal({
      id: "prop-genesis-founding",
      type: ProposalType.INITIAL_DOCUMENT,
      title: "Ratification of Organization Charter and Founding Documents",
      description: `Formal ratification of initial organizational documents and governance structure for ${orgName}.`,
      proposer: { id: user.username, name: user.name || user.username },
      documentData: { category: "founding", notes: "Genesis founding ratification vote" },
      status: ProposalStatus.ACTIVE,
      executedBlockIndex: genesisBlock.index
    });
    // Record founding approvals only for listed founding members;
    // caller-supplied voter lists are not trusted.
    for (const m of foundingMembers) {
      foundingProposal.castVote({
        voterId: m.id || m.username,
        voterName: m.name || m.username,
        decision: "APPROVE"
      });
    }
    foundingProposal.calculateTally(foundingMembers.length);
    foundingProposal.status = ProposalStatus.EXECUTED;

    saveAll();
    return NextResponse.json({
      success: true,
      blockHeight: bc.chain.length,
      genesisBlock,
      organization: bc.organization,
      proposal: foundingProposal
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
