import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();
const TOTAL = 100_000;
const BATCH = 5_000;
const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'INR'] as const;
const RATES: Record<(typeof CURRENCIES)[number], number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  JPY: 0.0064,
  INR: 0.012,
};

async function main() {
  const t0 = performance.now();
  faker.seed(42);

  const org = await prisma.organization.upsert({
    where: { id: 'demo-org' },
    update: {},
    create: { id: 'demo-org', name: 'Northbridge Treasury Demo' },
  });

  const accounts = await Promise.all(
    CURRENCIES.map((currency) =>
      prisma.account.upsert({
        where: { orgId_code: { orgId: org.id, code: `ACC-${currency}` } },
        update: {},
        create: {
          orgId: org.id,
          name: `${currency} Operating`,
          currency,
          code: `ACC-${currency}`,
        },
      })
    )
  );

  let inserted = 0;
  while (inserted < TOTAL) {
    const size = Math.min(BATCH, TOTAL - inserted);
    const rows = Array.from({ length: size }, (_, i) => {
      const n = inserted + i;
      const acct = accounts[n % accounts.length];
      const currency = acct.currency;
      const magnitude = faker.datatype.boolean({ probability: 0.92 })
        ? faker.number.int({ min: 100, max: 500_000 })
        : faker.number.int({ min: 5_000_000, max: 900_000_000 });
      const rate = RATES[currency];

      return {
        accountId: acct.id,
        reference: `TXN-${String(n).padStart(8, '0')}`,
        direction: faker.helpers.arrayElement(['DEBIT', 'CREDIT'] as const),
        status: faker.helpers.weightedArrayElement([
          { value: 'APPROVED' as const, weight: 70 },
          { value: 'PENDING' as const, weight: 20 },
          { value: 'FLAGGED' as const, weight: 7 },
          { value: 'REJECTED' as const, weight: 3 },
        ]),
        currency,
        amountMinor: BigInt(magnitude),
        fxRateToBase: rate.toFixed(8),
        baseMinor: BigInt(Math.round(magnitude * rate)),
        counterparty: faker.company.name(),
        category: faker.helpers.arrayElement([
          'Payroll',
          'Vendor',
          'FX Settlement',
          'Fees',
          'Interest',
          'Refund',
        ]),
        occurredAt: faker.date.between({ from: '2023-01-01', to: new Date() }),
      };
    });

    await prisma.ledgerEntry.createMany({ data: rows, skipDuplicates: true });
    inserted += size;
    process.stdout.write(`\rseeded ${inserted}/${TOTAL}`);
  }

  console.log(`\n✅ ${TOTAL} entries in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
}

main().finally(() => prisma.$disconnect());
