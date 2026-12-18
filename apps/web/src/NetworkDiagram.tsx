import { useId, useMemo } from "react";
import {
  Graph,
  layout,
  type GraphLabel,
  type NodeLabel,
  type EdgeLabel,
} from "@dagrejs/dagre";
import { activityLabel, linkLabel, type Task } from "@aspen/core";
import { type ChartContext, type ChartProps } from "./ScheduleChart";

function dependencyGraph(tasks: Task[]) {
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel & { text: string }>({
    multigraph: true,
  });
  graph.setGraph({
    rankdir: "LR",
    nodesep: 28,
    ranksep: 60,
    marginx: 22,
    marginy: 22,
  });
  const keys = new Map(tasks.map((task, i) => [task.id, "task" + i]));
  for (const task of tasks)
    graph.setNode(keys.get(task.id)!, { width: 186, height: 108 });
  for (const task of tasks)
    task.predecessors.forEach((link, i) => {
      if (!keys.has(link.id)) return;
      const text = linkLabel(link, "").trim();
      graph.setEdge(
        keys.get(link.id)!,
        keys.get(task.id)!,
        {
          text,
          width: text ? text.length * 8 + 12 : 0,
          height: text ? 20 : 0,
          labelpos: "c",
        },
        String(i),
      );
    });
  layout(graph);
  return graph;
}

export default function NetworkDiagram({
  run,
  projection,
  onTask,
  zoom,
  tasks,
  related,
  selected,
  select,
  range,
  milestones,
}: ChartProps & ChartContext & { zoom: number }) {
  const graph = useMemo(() => dependencyGraph(tasks), [tasks]);
  const arrow = useId();
  const { width, height } = graph.graph();
  return (
    <div className="network-map" style={{ width, height, zoom: zoom / 100 }}>
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          <marker
            id={arrow}
            viewBox="0 0 10 10"
            refX="10"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0 L10 5 L0 10Z" fill="var(--accent)" />
          </marker>
        </defs>
        {graph.edges().map((edge, i) => {
          const { points, text, x, y } = graph.edge(edge);
          return (
            <g key={i}>
              <polyline
                points={points!.map((p) => p.x + "," + p.y).join(" ")}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                markerEnd={`url(#${arrow})`}
              />
              {text && (
                <text x={x} y={y} textAnchor="middle" dominantBaseline="middle">
                  {text}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {tasks.map((task, i) => {
        const node = graph.node("task" + i);
        const predecessors = task.predecessors
          .map((link) => linkLabel(link))
          .join(", ");
        return (
          <button
            key={task.id}
            className={
              run.activities[task.id].status +
              (task.id === selected
                ? " traced"
                : related.has(task.id)
                  ? " related"
                  : "")
            }
            onFocus={() => select(task.id)}
            style={{
              left: node.x! - node.width / 2,
              top: node.y! - node.height / 2,
              width: node.width,
              height: node.height,
            }}
            title={task.name + " · Predecessors: " + (predecessors || "None")}
            aria-description={"Predecessors: " + (predecessors || "None")}
            onClick={() => onTask(task)}
          >
            <small>
              {task.id} · {activityLabel(run, task)}
            </small>
            <strong>
              {milestones.has(task.id) ? "◆ " : ""}
              {task.name}
            </strong>
            <span>{range(projection.activities[task.id])}</span>
          </button>
        );
      })}
    </div>
  );
}
