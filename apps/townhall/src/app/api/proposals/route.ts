export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import {
  getVotingEngine, getBlockchain, getForum, saveAll,
  requireUser, requireMember, assertSameOrigin, readJsonBody,
  requireString, optionalString, errorResponse, HttpError, getMemberIds
} from "@/lib/ledger";
import { ProposalType, DefaultVotingRules, VotingRuleType } from "@legitblock/legitblock-utils";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status") || undefined;
    const engine = getVotingEngine();
    const bc = getBlockchain();
    const forum = getForum();

    const members = bc.getMembers();
    const eligible = getMemberIds();
    const list = engine.listProposals({ status });

    const enriched = await Promise.all(list.map(async p => {
      p.updateStatus(members.length, eligible);
      const json = p.toJSON();
      const linkedThread = await forum.getThreadByProposalId(p.id);
      return {
        ...json,
        linkedForumThread: linkedThread ? {
          id: linkedThread.id,
          title: linkedThread.title,
          category: linkedThread.category,
          author: linkedThread.author,
          repliesCount: linkedThread.replies?.length || 0
        } : null
      };
    }));

    return NextResponse.json({ proposals: enriched, count: enriched.length });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = requireUser(req);
    requireMember(user);
    const body = await readJsonBody(req);

    const title = requireString(body.title, "Title", 200).trim();
    const description = optionalString(body.description, "Description", 50000);
    const type = body.type ?? ProposalType.AMENDMENT;
    if (!Object.values(ProposalType).includes(type) || type === ProposalType.INITIAL_DOCUMENT) {
      throw new HttpError(400, "Invalid proposal type");
    }
    const votingRuleType = body.votingRuleType ?? VotingRuleType.SIMPLE_MAJORITY;
    if (!Object.values(VotingRuleType).includes(votingRuleType)) {
      throw new HttpError(400, "Invalid voting rule type");
    }
    const targetDocumentId = body.targetDocumentId ?? null;
    if (targetDocumentId !== null && typeof targetDocumentId !== "string") {
      throw new HttpError(400, "targetDocumentId must be a string");
    }
    const documentData = body.documentData ?? {};
    if (!documentData || typeof documentData !== "object" || Array.isArray(documentData)) {
      throw new HttpError(400, "documentData must be an object");
    }
    if (JSON.stringify(documentData).length > 200000) {
      throw new HttpError(400, "documentData is too large");
    }
    // Only known document fields may be carried into the ledger; in
    // particular a caller-supplied member/action is validated by the
    // engine at execution time, and arbitrary keys are dropped here.
    const cleanDocumentData: Record<string, unknown> = {};
    for (const key of ["title", "category", "content", "proposedVersion", "version", "diff", "notes", "action"]) {
      if (typeof documentData[key] === "string") {
        cleanDocumentData[key] = (documentData[key] as string).slice(0, 200000);
      }
    }
    if (type === ProposalType.MEMBER_ACTION) {
      const member = documentData.member;
      if (!member || typeof member !== "object" || !(member.id || member.username)) {
        throw new HttpError(400, "Member action proposal requires documentData.member with an id");
      }
      cleanDocumentData.member = {
        id: String(member.id || member.username).slice(0, 128),
        name: typeof member.name === "string" ? member.name.slice(0, 128) : undefined,
        email: typeof member.email === "string" ? member.email.slice(0, 256) : undefined,
        role: typeof member.role === "string" ? member.role.slice(0, 64) : undefined
      };
      if (!["ADD", "REMOVE", "UPDATE"].includes(String(cleanDocumentData.action || "ADD"))) {
        throw new HttpError(400, "Invalid member action");
      }
    }

    if (body.fromThreadId !== undefined && body.fromThreadId !== null &&
        typeof body.fromThreadId !== "string") {
      throw new HttpError(400, "fromThreadId must be a string");
    }
    const proposer = { id: user.username, name: user.name || user.username };
    const engine = getVotingEngine();
    const proposal = engine.createProposal({
      type,
      title,
      description: description.trim(),
      proposer,
      targetDocumentId,
      targetDocumentTitle: optionalString(body.targetDocumentTitle, "targetDocumentTitle", 200) || null,
      documentData: cleanDocumentData,
      votingRule: DefaultVotingRules[votingRuleType]
    });

    let linkedThread = null;
    if (body.fromThreadId) {
      const forum = getForum();
      const thread = await forum.getThreadById(body.fromThreadId);
      if (thread && !thread.linkedProposalId) {
        linkedThread = await forum.promoteThreadToProposal({
          threadId: body.fromThreadId,
          proposalId: proposal.id,
          promotedBy: proposer.name
        });
      }
    }

    saveAll();
    return NextResponse.json({ success: true, proposal: proposal.toJSON(), linkedThread });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
