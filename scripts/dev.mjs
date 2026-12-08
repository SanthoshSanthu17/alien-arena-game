import { spawn } from "node:child_process";

const run = (name, args) => {
  const child = spawn(process.execPath, args, { stdio: "inherit" });
  child.on("exit", (code) => { if (code) console.error(`${name} exited with code ${code}`); stopAll(); });
  return child;
};
const children = [
  run("server", ["node_modules/tsx/dist/cli.mjs", "server/index.ts"]),
  run("client", ["node_modules/vite/bin/vite.js", "--host", "0.0.0.0"]),
];
let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exit();
}
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
