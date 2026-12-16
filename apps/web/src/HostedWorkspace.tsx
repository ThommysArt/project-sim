import { Auth0Provider, useAuth0 } from "@auth0/auth0-react";
import {
  ConvexReactClient,
  useConvex,
  useConvexAuth,
  useMutation,
  useQuery,
} from "convex/react";
import { ConvexProviderWithAuth0 } from "convex/react-auth0";
import { useEffect, useState } from "react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { App } from "./App";

const domain = import.meta.env.VITE_AUTH0_DOMAIN;
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID;
const deployment = import.meta.env.VITE_CONVEX_URL;

export default function HostedWorkspace() {
  const [client] = useState(() => new ConvexReactClient(deployment));
  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{ redirect_uri: window.location.origin }}
      onRedirectCallback={() =>
        window.history.replaceState(null, "", "/?workspace=hosted")
      }
      useRefreshTokens
      useRefreshTokensFallback
    >
      <ConvexProviderWithAuth0 client={client}>
        <HostedSession />
      </ConvexProviderWithAuth0>
    </Auth0Provider>
  );
}

function HostedSession() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const auth = useAuth0();
  const [error, setError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  if (isAuthenticated && auth.user?.sub) {
    return <HostedApp key={auth.user.sub} subject={auth.user.sub} />;
  }

  return (
    <main className="connection-screen">
      <h1>Hosted workspace</h1>
      <p>Sign in to save reviewed cases and runs to your account.</p>
      {(error || auth.error) && (
        <p role="alert">{error || auth.error?.message}</p>
      )}
      {isLoading ? (
        <p role="status">Connecting to your account…</p>
      ) : (
        <>
          {auth.isAuthenticated && (
            <p role="alert">
              Convex could not verify your session. Check the hosting
              configuration or sign in again.
            </p>
          )}
          <button
            disabled={signingIn}
            onClick={() => {
              setSigningIn(true);
              setError("");
              void auth.loginWithRedirect().catch((error: unknown) => {
                setError(
                  error instanceof Error ? error.message : String(error),
                );
                setSigningIn(false);
              });
            }}
          >
            Sign in
          </button>
        </>
      )}
      <a href="/">Use local workspace</a>
    </main>
  );
}

function HostedApp({ subject }: { subject: string }) {
  const { logout } = useAuth0();
  const [logoutError, setLogoutError] = useState("");
  const client = useConvex();
  const [connected, setConnected] = useState(
    () => client.connectionState().isWebSocketConnected,
  );
  useEffect(() => {
    return client.subscribeToConnectionState((state) =>
      setConnected(state.isWebSocketConnected),
    );
  }, [client]);

  const library = useQuery(api.projects.library, {});
  const records = useQuery(api.projects.runs, {});
  const start = useMutation(api.projects.startRun);
  const saveCase = useMutation(api.projects.saveCase);
  const advance = useMutation(api.projects.advance);
  const plan = useMutation(api.projects.plan);
  const decide = useMutation(api.projects.decide);
  const replay = useMutation(api.projects.replay);
  return (
    <App
      workspace={{
        mode: "hosted",
        connected,
        activeRunKey: `aspen.hosted.activeRun:${deployment}:${subject}`,
        library,
        records,
        start,
        saveCase,
        advance: (args) => advance({ ...args, id: args.id as Id<"runs"> }),
        plan: (args) => plan({ ...args, id: args.id as Id<"runs"> }),
        decide: (args) => decide({ ...args, id: args.id as Id<"runs"> }),
        replay: ({ id }) => replay({ id: id as Id<"runs"> }),
      }}
      workspaceControls={
        <>
          <a className="secondary-button" href="/">
            Local workspace
          </a>
          <button
            className="secondary-button"
            onClick={() => {
              setLogoutError("");
              void logout({
                logoutParams: { returnTo: window.location.origin },
              }).catch((error: unknown) =>
                setLogoutError(
                  error instanceof Error ? error.message : String(error),
                ),
              );
            }}
          >
            Sign out
          </button>
          {logoutError && <p role="alert">{logoutError}</p>}
          <GuestWorkspaceClaim />
        </>
      }
    />
  );
}

function GuestWorkspaceClaim() {
  const [guestKey, setGuestKey] = useState(() =>
    localStorage.getItem("aspen.workspace"),
  );
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const claim = useMutation(api.projects.claimGuestWorkspace);

  async function move() {
    if (!guestKey) return;
    setBusy(true);
    setMessage("");
    try {
      const { cases, runs } = await claim({ guestKey });
      if (cases || runs) {
        localStorage.removeItem("aspen.workspace");
        setGuestKey(null);
        setMessage(`Moved ${cases} cases and ${runs} runs to your account.`);
      } else {
        setMessage(
          "No saved cases or runs were found for this browser on this deployment.",
        );
      }
      setConfirm(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {guestKey &&
        (confirm ? (
          <div className="workspace-recovery">
            <p>
              Move this browser’s previous hosted cases and runs to your
              signed-in account?
            </p>
            <button
              className="primary-button"
              disabled={busy}
              onClick={() => void move()}
            >
              Move previous workspace
            </button>
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button className="secondary-button" onClick={() => setConfirm(true)}>
            Recover previous guest workspace
          </button>
        ))}
      {message && <p role="status">{message}</p>}
    </>
  );
}
