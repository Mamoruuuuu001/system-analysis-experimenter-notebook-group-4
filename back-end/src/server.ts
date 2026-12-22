import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./lib/prisma";

const onListen = () => {
  console.log(`Experiment Notebook API listening on http://localhost:${config.port}/api`);
};
const app = createApp();
const server = config.host ? app.listen(config.port, config.host, onListen) : app.listen(config.port, onListen);

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
