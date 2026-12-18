import { useEffect, useState, type ReactNode } from "react";
import { openDB, type DBSchema } from "idb";
import {
  advanceRun,
  planChange,
  chooseDecision,
  createRun,
  replayAvailability,
  checkBaseCurrency,
  teachingCases,
  validateCase,
  type ProjectCase,
  type RunState,
} from "@aspen/core";
import { App } from "./App";
import type { SavedRun, Workspace } from "./workspace";

interface LocalDatabase extends DBSchema {
  cases: { key: string; value: ProjectCase };
  runs: { key: string; value: SavedRun };
}

export function LocalWorkspace({ controls }: { controls?: ReactNode }) {
  const [snapshot, setSnapshot] = useState<
    Pick<Workspace, "library" | "records">
  >({});
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [workspace, setWorkspace] = useState<Workspace>();

  useEffect(() => {
    let disposed = false;
    const channel = new BroadcastChannel("aspen-local-workspace");
    const database = openDB<LocalDatabase>("aspen-local-workspace", 1, {
      upgrade(db) {
        db.createObjectStore("cases", { keyPath: "id" });
        db.createObjectStore("runs", { keyPath: "_id" });
      },
    });

    async function refresh() {
      const db = await database;
      const tx = db.transaction(["cases", "runs"]);
      const [cases, runs] = await Promise.all([
        tx.objectStore("cases").getAll(),
        tx.objectStore("runs").getAll(),
      ]);
      if (!disposed) {
        setSnapshot({
          library: cases.map((document) => ({ document })),
          records: runs.sort((a, b) => b.updatedAt - a.updatedAt),
        });
      }
    }

    function onError(error: unknown) {
      if (!disposed)
        setError(error instanceof Error ? error.message : String(error));
    }

    function changed() {
      if (!disposed) channel.postMessage(null);
      return refresh();
    }

    async function updateRun(
      id: string,
      expectedVersion: number,
      update: (state: RunState) => RunState,
    ) {
      const db = await database;
      const tx = db.transaction("runs", "readwrite");
      const record = await tx.store.get(id);
      if (!record) throw new Error("Run not found.");
      if (record.state.version !== expectedVersion)
        throw new Error("This run changed. Retry with the current state.");
      const state = update(record.state);
      await Promise.all([
        tx.store.put({ ...record, state, updatedAt: Date.now() }),
        tx.done,
      ]);
      await changed();
      return state;
    }

    async function insertRun(state: RunState) {
      const db = await database;
      const _id = crypto.randomUUID();
      await db.add("runs", {
        _id,
        state,
        title: state.original.title,
        updatedAt: Date.now(),
      });
      await changed();
      return _id;
    }

    void refresh()
      .then(() => {
        if (disposed) return;
        setWorkspace({
          mode: "local",
          connected: true,
          activeRunKey: "aspen.local.activeRun",
          async saveCase({ document }) {
            const db = await database;
            checkBaseCurrency(
              document.currency,
              (await db.get("cases", document.id))?.currency,
            );
            await db.put("cases", validateCase(document));
            await changed();
          },
          async start({ caseId, startDate, seed }) {
            const db = await database;
            const document =
              teachingCases.find((project) => project.id === caseId) ??
              (await db.get("cases", caseId));
            if (!document) throw new Error("Project case not found.");
            return insertRun(createRun(document, startDate, seed));
          },
          advance: ({ id, expectedVersion, targetDay }) =>
            updateRun(id, expectedVersion, (state) =>
              advanceRun(state, targetDay),
            ),
          plan: ({ id, expectedVersion, action }) =>
            updateRun(id, expectedVersion, (state) =>
              planChange(state, action),
            ),
          decide: ({ id, expectedVersion, eventId, optionId, approved }) =>
            updateRun(id, expectedVersion, (state) =>
              chooseDecision(state, eventId, optionId, approved),
            ),
          async replay({ id }) {
            const db = await database;
            const record = await db.get("runs", id);
            if (!record) throw new Error("Run not found.");
            const { original, startDate, seed } = record.state;
            return insertRun(
              createRun(
                original,
                startDate,
                seed,
                replayAvailability(record.state),
              ),
            );
          },
        });
      })
      .catch(onError);
    channel.onmessage = () => void refresh().catch(onError);

    return () => {
      disposed = true;
      channel.close();
      void database.then(
        (db) => db.close(),
        () => {},
      );
    };
  }, [attempt]);

  if (error || !workspace) {
    return (
      <main className="connection-screen">
        <h1>Local workspace</h1>
        {error ? (
          <>
            <p role="alert">Browser storage is unavailable. {error}</p>
            <button
              onClick={() => {
                setError("");
                setWorkspace(undefined);
                setAttempt(attempt + 1);
              }}
            >
              Retry
            </button>
          </>
        ) : (
          <p role="status">Opening browser storage…</p>
        )}
        {controls}
      </main>
    );
  }
  return (
    <App
      workspace={{ ...workspace, ...snapshot }}
      workspaceControls={controls}
    />
  );
}
