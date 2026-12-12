export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getStore, getBlockchain, getVotingEngine, getForumStore, errorResponse } from "@/lib/ledger";

export async function GET() {
  try {
    const store = getStore();
    const isInit = store.isInitialized();

    if (!isInit) {
      return NextResponse.json({
        isInitialized: false,
        blockHeight: 0,
        message: "LegitBlock blockchain not yet initialized"
      });
    }

    const bc = getBlockchain();
    const engine = getVotingEngine();
    const forum = getForumStore();

    const activeProposals = engine.listProposals({ status: "ACTIVE" });
    const passedProposals = engine.listProposals({ status: "PASSED" });
    const executedProposals = engine.listProposals({ status: "EXECUTED" });
    const threads = forum.getThreads();

    const latestBlock = bc.getLatestBlock();

    return NextResponse.json({
      isInitialized: true,
      blockHeight: bc.chain.length,
      latestBlockHash: latestBlock ? latestBlock.hash : null,
      latestBlockTimestamp: latestBlock ? latestBlock.timestamp : null,
      organization: bc.organization,
      activeProposalsCount: activeProposals.length,
      passedProposalsCount: passedProposals.length,
      executedProposalsCount: executedProposals.length,
      totalMembersCount: bc.getMembers().length,
      forumTopicsCount: threads.length,
      isChainValid: bc.isChainValid().valid
    });
  } catch (err) {
    const { error, status } = errorResponse(err);
    return NextResponse.json({ error }, { status });
  }
}
