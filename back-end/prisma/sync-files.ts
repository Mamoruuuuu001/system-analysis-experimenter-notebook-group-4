/**
 * Rewrite the file mirror (exp-NNN.json + exp-NNN.md) of every project from the database.
 * Run after upgrading, so experiments created before the JSON files existed get one too.
 *   npm run sync-files
 */
import { prisma } from "../src/lib/prisma";
import { graphStore } from "../src/services/graphStore";

async function main(): Promise<void> {
  const projects = await prisma.project.findMany({ select: { id: true, slug: true } });
  for (const p of projects) await graphStore.mirrorProject(p.id);
  console.log(`Rewrote the files of ${projects.length} project(s).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
