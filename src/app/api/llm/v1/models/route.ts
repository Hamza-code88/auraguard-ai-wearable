import { NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const defaultConfigured = Boolean(process.env.GROQ_API_KEY?.trim());
  return NextResponse.json(
    {
      object: "list",
      defaultConfigured,
      provider: "groq-server-proxy",
      limits: {
        perVisitorPerMinute: 20,
        perVisitorPerHour: 120,
        globalPerMinute: 120,
        maxCompletionTokens: 1024,
      },
      data: [
        {
          id: "qwen/qwen3.8-27b",
          object: "model",
          owned_by: "groq",
        },
        {
          id: "openai/gpt-oss-120b",
          object: "model",
          owned_by: "groq",
        },
        {
          id: "openai/gpt-oss-20b",
          object: "model",
          owned_by: "groq",
        },
      ],
    },
    {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": "no-store",
      },
    }
  );
}
