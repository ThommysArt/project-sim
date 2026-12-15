import type { AuthConfig } from "convex/server";

const domain = process.env.AUTH0_DOMAIN;
const applicationID = process.env.AUTH0_CLIENT_ID;
if (!!domain !== !!applicationID) {
  throw new Error(
    "Configure both AUTH0_DOMAIN and AUTH0_CLIENT_ID for hosted workspaces.",
  );
}

export default {
  providers: domain && applicationID ? [{ domain, applicationID }] : [],
} satisfies AuthConfig;
