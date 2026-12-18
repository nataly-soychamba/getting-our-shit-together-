import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth";
import { todayIso } from "@/lib/months";
import { scanReceipts } from "@/lib/scan";

export const maxDuration = 60;

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024; // per image, after client-side resizing
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof TYPES)[number];

export async function POST(request: Request) {
  if (!(await isSignedIn())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Receipt scanning isn't set up yet (missing ANTHROPIC_API_KEY)." }, { status: 503 });
  }

  const form = await request.formData();
  const files = form.getAll("images").filter((f): f is File => f instanceof File);
  const hint = String(form.get("hint") ?? "").slice(0, 300);
  if (files.length === 0) return NextResponse.json({ error: "No image received" }, { status: 400 });
  if (files.length > MAX_FILES) return NextResponse.json({ error: `Up to ${MAX_FILES} images at a time` }, { status: 400 });

  const images = [];
  for (const f of files) {
    if (!TYPES.includes(f.type as ImageType)) {
      return NextResponse.json({ error: `Unsupported file type ${f.type || "unknown"}` }, { status: 400 });
    }
    if (f.size > MAX_BYTES) return NextResponse.json({ error: "Image is too large" }, { status: 400 });
    images.push({ data: Buffer.from(await f.arrayBuffer()).toString("base64"), mediaType: f.type as ImageType });
  }

  try {
    const result = await scanReceipts(images, todayIso(), hint || undefined);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Too many scans right now, try again in a minute." }, { status: 429 });
    }
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "The Anthropic API key is invalid." }, { status: 503 });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("scan failed", err.status, err.message);
      return NextResponse.json({ error: "Receipt reading failed, please try again." }, { status: 502 });
    }
    const message = err instanceof Error ? err.message : "Receipt reading failed";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
