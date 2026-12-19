import { prisma } from "../src/lib/prisma";
import { seedCatalog } from "../src/lib/catalog";

async function main() {
  console.log("Seeding 18 NeetCode patterns and 150 problems...");
  await seedCatalog();
  console.log("Catalog seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
