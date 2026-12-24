// App root for the lostlink app: one Express API service backed by Postgres.
import { appRoot } from "@prisma/composer";
import { rawPostgres, variable } from "@prisma/composer-prisma-cloud";
import serverService from "./server/src/service.mjs";

export default appRoot("lostlink", ({ provision }) => {
  const db = provision(rawPostgres({ name: "db" }));
  const jwtSecret = provision(variable.secret({ name: "JWT_SECRET" })); // Signs login tokens (JWTs) for the API.
  const clientUrl = provision(variable({ name: "CLIENT_URL" })); // Public origin of the app, used for CORS and QR-code URLs.
  provision(serverService, { deps: { db }, input: { jwtSecret, clientUrl } });
});
