const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });
const { createApp } = require("./app");

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer from 1 to 65535.");
}

const app = createApp({
  sessionSecret: process.env.SESSION_SECRET,
  trustProxy: process.env.TRUST_PROXY === "1",
});
app.listen(port, "127.0.0.1", () => {
  console.log(`Codomax Blog listening at http://127.0.0.1:${port}`);
});
