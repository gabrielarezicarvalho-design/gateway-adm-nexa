import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/nexa-cloud")({
  beforeLoad: ({ location }) => {
    throw redirect({ to: "/tokens-pro", search: true, hash: location.hash, replace: true, statusCode: 301 });
  },
});
