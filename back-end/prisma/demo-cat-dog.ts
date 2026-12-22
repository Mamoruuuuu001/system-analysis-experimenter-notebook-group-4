/**
 * Demo reset for one account: deletes all of that user's projects, then creates one small
 * "Cat and Dog Classification" project to show every feature.
 *
 *   npm run demo                       # researcher.a@notebook.test
 *   npm run demo -- someone@example.com
 *
 * Other users are not touched. Dates are relative to today so the demo always looks current.
 */
import { pathToFileURL } from "node:url";
import { prisma } from "../src/lib/prisma";
import { projectService } from "../src/services/projectService";
import { catAndDogProject, seedProject } from "./seed";

/** Replace all projects of `email` with the demo project. Returns how many old projects were removed. */
export async function resetDemoAccount(email: string, log: (m: string) => void = () => {}): Promise<number> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No user with email ${email}`);

  const old = await prisma.project.findMany({ where: { ownerId: user.id }, select: { id: true, name: true } });
  for (const p of old) await projectService.deleteProject(user.id, p.id);
  log(`Deleted ${old.length} project(s) of ${email}${old.length ? ": " + old.map((p) => p.name).join(", ") : ""}`);

  await seedProject(user.id, catAndDogProject(new Date()));
  log("Created the Cat and Dog Classification demo project.");
  return old.length;
}

// Run only when called directly (npm run demo), not when the server imports resetDemoAccount.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  resetDemoAccount((process.argv[2] ?? "researcher.a@notebook.test").toLowerCase(), console.log)
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
