import { LedgerGrid } from "@/components/LedgerGrid";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="mb-4 text-xl font-semibold">LedgerPulse</h1>
      <LedgerGrid />
    </main>
  );
}
