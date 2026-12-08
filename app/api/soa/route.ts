import Anthropic from "@anthropic-ai/sdk";
import { CATEGORIES } from "@/lib/constants";
import { toNumber, toYMD } from "@/lib/format";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { soaPrompt } from "@/lib/soa-prompt";
import type { SoaMeta, SoaResult, SoaTransaction, SoaTxType } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Img = { data: string; mediaType: string };
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];
const TX_TYPES: SoaTxType[] = ["charge", "payment", "credit", "fee", "interest"];

function parseJson(text: string): Record<string, unknown> {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("Hindi nabasa ang sagot ni Claude.");
  return JSON.parse(text.slice(a, b + 1));
}

const strOrNull = (v: unknown) => (v == null || v === "" ? null : String(v));
const numOrNull = (v: unknown) => (v == null || v === "" ? null : toNumber(v));

export async function POST(req: Request) {
  // Only signed-in users can spend the Claude API key.
  const user = await requireUser({ db: false });
  if ("response" in user) return user.response;
  if (!process.env.ANTHROPIC_API_KEY) {
    return ok({ error: "Walang ANTHROPIC_API_KEY sa .env.local, kaya hindi mabasa ang SOA. Puwede pa ring mag-lista nang mano-mano." }, 503);
  }
  try {
    const body = await readJson<{ text?: string; images?: Img[] }>(req);
    const text = typeof body.text === "string" ? body.text.slice(0, 120_000) : "";
    const images = (Array.isArray(body.images) ? body.images : [])
      .filter((i) => i && typeof i.data === "string" && IMAGE_TYPES.includes(i.mediaType as ImageType))
      .slice(0, 8);
    if (!text && !images.length) throw new Error("Walang laman ang file.");

    const client = new Anthropic();
    const msg = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 16000,
      messages: [
        {
          role: "user",
          content: [
            ...images.map((i) => ({
              type: "image" as const,
              source: { type: "base64" as const, media_type: i.mediaType as ImageType, data: i.data },
            })),
            { type: "text" as const, text: soaPrompt(text || undefined) },
          ],
        },
      ],
    });

    const answer = msg.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const raw = parseJson(answer);

    const meta: SoaMeta = {
      bank: strOrNull(raw.bank),
      cardName: strOrNull(raw.cardName),
      last4: strOrNull(raw.last4)?.replace(/\D/g, "").slice(-4) || null,
      statementDate: strOrNull(raw.statementDate) && toYMD(raw.statementDate),
      dueDate: strOrNull(raw.dueDate) && toYMD(raw.dueDate),
      totalDue: numOrNull(raw.totalDue),
      minimumDue: numOrNull(raw.minimumDue),
      creditLimit: numOrNull(raw.creditLimit),
    };
    const list = Array.isArray(raw.transactions) ? (raw.transactions as Record<string, unknown>[]) : [];
    const transactions: SoaTransaction[] = list
      .map((t) => ({
        date: toYMD(t.date),
        description: String(t.description ?? "").trim().slice(0, 120),
        amount: Math.round(toNumber(t.amount) * 100) / 100,
        type: TX_TYPES.includes(t.type as SoaTxType) ? (t.type as SoaTxType) : "charge",
        category: (CATEGORIES as readonly string[]).includes(String(t.category)) ? String(t.category) : "Others",
      }))
      .filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.date) && t.amount !== 0);

    return ok({ meta, transactions } satisfies SoaResult);
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      return ok({ error: err.status === 429 ? "Medyo abala si Claude ngayon. Subukan ulit mamaya." : `Claude API: ${err.message}` }, 502);
    }
    return fail(err);
  }
}
