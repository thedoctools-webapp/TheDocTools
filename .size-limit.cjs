// Bundle budget (R5). `bun run size` fails when initial JS grows past the
// budget. Wire into CI once budgets stabilize; run locally after any change
// that touches the app shell.
module.exports = [
  {
    name: "app shell (initial JS)",
    path: "dist/assets/index-*.js",
    limit: "200 KB",
    gzip: true,
    running: false,
  },
  {
    name: "app shell (CSS)",
    path: "dist/assets/index-*.css",
    limit: "60 KB",
    gzip: true,
    running: false,
  },
];
