import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { verifyAndLock } from "@/lib/paystack";

// Set this URL in Paystack Dashboard > Settings > API Keys & Webhooks:
// https://YOUR-SITE.vercel.app/api/paystack/webhook
export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-paystack-signature") ?? "";
  const expected = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY ?? "").update(raw).digest("hex");

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(raw) as { event: string; data: { reference?: string } };
  if (event.event === "charge.success" && event.data.reference) {
    try {
      await verifyAndLock(event.data.reference);
    } catch {
      return NextResponse.json({ error: "Verification failed" }, { status: 500 });
    }
  }
  return NextResponse.json({ received: true });
}
