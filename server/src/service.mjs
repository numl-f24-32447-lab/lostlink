// @ts-check
// Service declaration for the Express API. The app runs as its source
// (plain CommonJS JavaScript), so the build ships the src/ tree verbatim
// with its packages traced from the entry.
import node from "@prisma/composer/node";
import { compute, rawPostgres } from "@prisma/composer-prisma-cloud";
import { type } from "arktype";
import { field, secretString } from "@prisma/composer/arktype";

export default compute({
  name: "server",
  deps: { db: rawPostgres() },
  build: node({ module: import.meta.url, dir: ".", entry: "server.js", dependencies: "external" }),
  input: type({
    jwtSecret: secretString(),
    clientUrl: field(type("string")),
  }),
});
