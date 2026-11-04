export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { ALL_TEMPLATES, COOPERATIVE_TEMPLATES, getTemplateCategories } from "@/lib/ledger";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const category = url.searchParams.get("category");

  if (category === "cooperative") {
    return NextResponse.json({ templates: COOPERATIVE_TEMPLATES });
  }

  return NextResponse.json({
    templates: ALL_TEMPLATES,
    cooperativeTemplates: COOPERATIVE_TEMPLATES,
    categories: getTemplateCategories()
  });
}
