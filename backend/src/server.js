const path = require("node:path");
const { once } = require("node:events");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });
const { createApp } = require("./app");
const { createDatabasePool } = require("./config/database");
const { createPostgresStore } = require("./store/postgres.store");

async function start() {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }

  const pool = createDatabasePool(process.env);
  try {
    const store = createPostgresStore(pool);
    const app = createApp({
      sessionSecret: process.env.SESSION_SECRET,
      trustProxy: process.env.TRUST_PROXY === "1",
      store,
    });
    try {
      await store.checkHealth();
    } catch {
      throw new Error("Cannot connect with the restricted blog database role. Check DATABASE_URL, TLS and the applied migration.");
    }
    const server = app.listen(port, "127.0.0.1");
    try {
      await once(server, "listening");
    } catch {
      throw new Error(`Cannot listen on 127.0.0.1:${port}. Check that the port is available.`);
    }
    console.log(`Codomax Blog listening at http://127.0.0.1:${port}`);

    function shutdown() {
      process.removeListener("SIGINT", shutdown);
      process.removeListener("SIGTERM", shutdown);
      const timeout = setTimeout(() => server.closeAllConnections(), 10000).unref();
      server.close(async () => {
        try {
          await pool.end();
        } catch {
          console.error("The PostgreSQL pool did not shut down cleanly.");
          process.exitCode = 1;
        } finally {
          clearTimeout(timeout);
        }
      });
    }

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    await pool.end();
    throw error;
  }
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
