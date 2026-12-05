"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";

type LedgerItem = {
  id: string;
  accountId: string;
  reference: string;
  direction: "DEBIT" | "CREDIT";
  status: "PENDING" | "APPROVED" | "FLAGGED" | "REJECTED";
  currency: "USD" | "EUR" | "GBP" | "JPY" | "INR";
  amountMinor: string;
  fxRateToBase: string;
  baseMinor: string;
  counterparty: string;
  category: string;
  occurredAt: string;
};

type LedgerPage = {
  items: LedgerItem[];
  nextCursor: string | null;
};

const STATUSES = ["ALL", "APPROVED", "PENDING", "FLAGGED", "REJECTED"] as const;
const CURRENCIES = ["ALL", "USD", "EUR", "GBP", "JPY", "INR"] as const;

export function LedgerGrid() {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("ALL");
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>("ALL");
  const scrollParentRef = useRef<HTMLDivElement | null>(null);

  const query = useInfiniteQuery<LedgerPage>({
    queryKey: ["ledger", status, currency],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "50" });
      if (pageParam) params.set("cursor", String(pageParam));
      if (status !== "ALL") params.set("status", status);
      if (currency !== "ALL") params.set("currency", currency);

      const res = await fetch(`/api/ledger?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch ledger page (${res.status})`);
      }
      return res.json();
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const rows = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data]
  );

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 44,
    overscan: 10,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();
  const lastVirtualIndex = virtualItems[virtualItems.length - 1]?.index ?? -1;

  useEffect(() => {
    if (
      lastVirtualIndex >= rows.length - 10 &&
      query.hasNextPage &&
      !query.isFetchingNextPage
    ) {
      query.fetchNextPage();
    }
  }, [
    lastVirtualIndex,
    rows.length,
    query.hasNextPage,
    query.isFetchingNextPage,
    query.fetchNextPage,
  ]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm">
          Status:{" "}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as (typeof STATUSES)[number])}
            className="rounded border px-2 py-1 text-sm"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm">
          Currency:{" "}
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as (typeof CURRENCIES)[number])}
            className="rounded border px-2 py-1 text-sm"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <span className="text-xs text-neutral-500">
          Loaded rows: {rows.length}
          {query.hasNextPage ? " (more available)" : " (end of stream)"}
        </span>
      </div>

      {query.isPending && <p className="text-sm">Loading ledger entries...</p>}
      {query.isError && (
        <p className="text-sm text-red-600">{(query.error as Error).message}</p>
      )}

      <div
        ref={scrollParentRef}
        className="h-[540px] overflow-auto rounded border"
      >
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            position: "relative",
            width: "100%",
          }}
        >
          {virtualItems.map((vRow) => {
            const item = rows[vRow.index];
            if (!item) return null;
            return (
              <div
                key={item.id}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: `${vRow.size}px`,
                  transform: `translateY(${vRow.start}px)`,
                }}
                className="grid grid-cols-6 items-center gap-2 border-b px-3 text-xs"
              >
                <span className="font-mono">{item.reference}</span>
                <span>{item.counterparty}</span>
                <span>{item.category}</span>
                <span>
                  {item.currency} {item.amountMinor} ({item.direction})
                </span>
                <span>{item.status}</span>
                <span className="text-neutral-500">
                  {new Date(item.occurredAt).toLocaleDateString()}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {query.isFetchingNextPage && (
        <p className="text-xs text-neutral-500">Fetching next page...</p>
      )}
    </div>
  );
}
