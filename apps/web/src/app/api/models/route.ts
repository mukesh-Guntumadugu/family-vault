import { NextResponse } from "next/server";
import { listAvailableModels } from "@/lib/ai";

export async function GET() {
  const data = await listAvailableModels();
  return NextResponse.json(data);
}
