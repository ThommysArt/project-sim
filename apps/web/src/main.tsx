import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { App } from "./App";
import "./styles.css";

const url = import.meta.env.VITE_CONVEX_URL;
const client = url ? new ConvexReactClient(url) : null;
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
      </div>
    ) : (
      this.props.children
    );
  }
}
function Root() {
  const [online, setOnline] = useState(false);
  useEffect(() => {
    if (!client) return;
    const timer = setInterval(
      () => setOnline(client.connectionState().isWebSocketConnected),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return client ? (
    <ConvexProvider client={client}>
      <Boundary>
        <App connected={online} />
      </Boundary>
    </ConvexProvider>
  ) : (
    <div className="connection-screen">
      <h1>ASPEn</h1>
      <p>
        Start the local services with <code>pnpm dev</code>.
      </p>
      <p>The Convex deployment URL has not been configured yet.</p>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
