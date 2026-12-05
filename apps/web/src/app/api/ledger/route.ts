import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawLimit = Number(searchParams.get("limit") ?? "25");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), 100)
      : 25;

    const cursor = searchParams.get("cursor");
    const status = searchParams.get("status");
    const currency = searchParams.get("currency");

    const where: {
      status?: "PENDING" | "APPROVED" | "FLAGGED" | "REJECTED";
      currency?: "USD" | "EUR" | "GBP" | "JPY" | "INR";
    } = {};

    if (
      status === "PENDING" ||
      status === "APPROVED" ||
      status === "FLAGGED" ||
      status === "REJECTED"
    ) {
      where.status = status;
    }

    if (
      currency === "USD" ||
      currency === "EUR" ||
      currency === "GBP" ||
      currency === "JPY" ||
      currency === "INR"
    ) {
      where.currency = currency;
    }

    const rows = await prisma.ledgerEntry.findMany({
      where,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        accountId: true,
        reference: true,
        direction: true,
        status: true,
        currency: true,
        amountMinor: true,
        fxRateToBase: true,
        baseMinor: true,
        counterparty: true,
        category: true,
        occurredAt: true,
      },
    });

    let nextCursor: string | null = null;
    if (rows.length > limit) {
      const nextItem = rows.pop();
      nextCursor = nextItem?.id ?? null;
    }

    const items = rows.map((row) => ({
      ...row,
      amountMinor: row.amountMinor.toString(),
      baseMinor: row.baseMinor.toString(),
      fxRateToBase: row.fxRateToBase.toString(),
    }));

    return NextResponse.json({ items, nextCursor });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("GET /api/ledger error:", err);
    return NextResponse.json(
      {
        error: "Failed to load ledger entries",
        ...(process.env.NODE_ENV !== "production" ? { details: message } : {}),
      },
      { status: 500 }
    );
  }
}
