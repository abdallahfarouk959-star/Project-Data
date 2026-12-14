import { app } from './app';
import { config } from './config';
import { closePool } from './db';
import { databaseGate } from './lock';

const server = app.listen(config.PORT, config.HOST, () => {
  console.info(`Esports API listening at http://${config.HOST}:${config.PORT} (${config.DB_AUTH} authentication).`);
});
server.requestTimeout = 180000;
server.headersTimeout = 20000;
server.on('error', error => { console.error(error.message); process.exitCode = 1; });

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const deadline = setTimeout(() => process.exit(1), 30000).unref();
  server.close(async () => {
    const release = await databaseGate.acquire(true);
    await closePool();
    release();
    clearTimeout(deadline);
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
