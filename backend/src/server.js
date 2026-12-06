const { createApp } = require("./app");

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Set a valid PORT.");
createApp().listen(port, "127.0.0.1", () => {
  console.log(`Codomax Blog listening at http://127.0.0.1:${port}`);
});
