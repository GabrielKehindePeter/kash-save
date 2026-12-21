import { NextResponse, type NextRequest } from "next/server";
import { verifyAndLock } from "@/lib/paystack";

// Paystack sends the user back here after checkout: ?reference=...
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference");
  let result = "failed";
  if (reference) {
    try {
      result = await verifyAndLock(reference);
    } catch {
      result = "failed";
    }
  }
  const url = request.nextUrl.clone();
  url.pathname = "/dashboard";
  url.search = `?payment=${result}`;
  return NextResponse.redirect(url);
}
