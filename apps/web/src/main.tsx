import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { LocalWorkspace } from "./LocalWorkspace";
import "./styles.css";

const hostedAvailable = Boolean(
  import.meta.env.VITE_CONVEX_URL &&
  import.meta.env.VITE_AUTH0_DOMAIN &&
  import.meta.env.VITE_AUTH0_CLIENT_ID,
);
const HostedWorkspace = lazy(() => import("./HostedWorkspace"));
const params = new URLSearchParams(location.search);
const hostedRequested =
  params.get("workspace") === "hosted" ||
  (params.has("state") && (params.has("code") || params.has("error")));
class Boundary extends React.Component<
  { children: React.ReactNode },
  { error: string | null }
> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? (
      <div className="connection-screen">
        <h1>ASPEn needs attention</h1>
        <p role="alert">{this.state.error}</p>
        <button onClick={() => location.reload()}>Reload</button>
        {hostedRequested && <a href="/">Use local workspace</a>}
      </div>
    ) : (
      this.props.children
    );
  }
}
function Root() {
  if (hostedRequested && !hostedAvailable) {
    return (
      <main className="connection-screen">
        <h1>Hosted workspace unavailable</h1>
        <p>This deployment needs a Convex URL and Auth0 configuration.</p>
        <a href="/">Use local workspace</a>
      </main>
    );
  }
  return hostedRequested ? (
    <Suspense
      fallback={
        <main className="connection-screen" role="status">
          Opening hosted workspace…
        </main>
      }
    >
      <HostedWorkspace />
    </Suspense>
  ) : (
    <LocalWorkspace
      controls={
        hostedAvailable && (
          <a className="secondary-button" href="/?workspace=hosted">
            Hosted workspace
          </a>
        )
      }
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Boundary>
      <Root />
    </Boundary>
  </React.StrictMode>,
);
