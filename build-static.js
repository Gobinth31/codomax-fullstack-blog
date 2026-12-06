const { cpSync, mkdirSync, rmSync } = require("node:fs");
const path = require("node:path");

const source = path.join(__dirname, "frontend");
const publicDir = path.join(__dirname, "public");
const privatePages = new Set(["dashboard", "create-blog", "edit-blog", "profile"]);

rmSync(publicDir, { recursive: true, force: true });
mkdirSync(publicDir);
cpSync(source, publicDir, {
  recursive: true,
  filter(file) {
    const [page, name] = path.relative(source, file).split(path.sep);
    return !(privatePages.has(page) && name === "index.html");
  },
});
