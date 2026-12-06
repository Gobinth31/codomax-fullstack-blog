const { readFileSync } = require("node:fs");
const { Pool } = require("pg");

function databaseOptions({
  DATABASE_URL: databaseUrl,
  DATABASE_SSL: mode = "verify-full",
  DATABASE_CA_FILE: caFile,
}) {
  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("Set DATABASE_URL to the PostgreSQL URL for the restricted app role.");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname ||
      !url.username || !url.password || url.pathname.length <= 1 || url.search || url.hash) {
    throw new Error("Use a PostgreSQL DATABASE_URL with credentials, a database name, and no query options or fragment.");
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (mode !== "verify-full" && !(mode === "disable" && loopback && !caFile)) {
    throw new Error("Use DATABASE_SSL=verify-full. DATABASE_SSL=disable is only for loopback databases without a CA file.");
  }
  let ssl = false;
  if (mode === "verify-full") {
    ssl = { rejectUnauthorized: true };
    if (caFile) {
      try {
        ssl.ca = readFileSync(caFile, "utf8");
      } catch {
        throw new Error("DATABASE_CA_FILE could not be read.");
      }
    }
  }
  return {
    connectionString: url.href,
    ssl,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    query_timeout: 5000,
  };
}

function createDatabasePool(env) {
  const pool = new Pool(databaseOptions(env));
  pool.on("error", () => console.error("An idle PostgreSQL connection failed."));
  return pool;
}

module.exports = { createDatabasePool, databaseOptions };
