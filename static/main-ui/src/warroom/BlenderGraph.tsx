import '@xyflow/react/dist/style.css';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  getBezierPath,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { Icon } from '../Icon';
import { computeBlastLayout, computeBlastRadius } from './blastLayout';

export interface BlenderGraphProps {
  primaryService: string;
  services: DrillService[];
  serviceStatus: Record<string, ServiceStatus>;
  shockwaves: Record<string, number>;
  tremorNodes: Record<string, boolean>;
  recovered: boolean;
  summary: string;
}

type ServiceNodeData = {
  name: string;
  status: ServiceStatus;
  isPrimary: boolean;
  depsCount: number;
  callersCount: number;
  shockwave: number;
  tremor: boolean;
  recovering: boolean;
  selected: boolean;
};

type DependencyEdgeData = {
  status: 'healthy' | 'degraded' | 'down' | 'recovered';
};

const NODE_W = 184;
const NODE_H = 74;

const STATUS_ICON = {
  healthy: 'checkCircle',
  degraded: 'warning',
  down: 'alertOctagon',
} as const;

const ServiceNode = memo(function ServiceNode({ data }: NodeProps<Node<ServiceNodeData>>) {
  const { name, status, isPrimary, depsCount, callersCount, shockwave, tremor, recovering, selected } = data;
  const metaText =
    depsCount > 0 && callersCount > 0
      ? `${callersCount} in · ${depsCount} out`
      : depsCount > 0
        ? `${depsCount} ${depsCount === 1 ? 'dependency' : 'dependencies'}`
        : callersCount > 0
          ? `${callersCount} ${callersCount === 1 ? 'caller' : 'callers'}`
          : 'standalone';

  return (
    <div
      className={`bm-node${selected ? ' is-selected' : ''}${tremor ? ' is-tremor' : ''}${recovering ? ' is-recovering' : ''}`}
      data-status={status}
      title={`${name} (${status})`}
    >
      <Handle type="target" position={Position.Top} className="bm-handle" isConnectable={false} />
      {shockwave > 0 && (
        <span
          key={shockwave}
          className={`bm-shockwave${recovering ? ' recovered' : ''}`}
          aria-hidden="true"
        />
      )}
      <div className="bm-node-head">
        <span className="bm-node-head-left">
          <Icon name={STATUS_ICON[status]} size={12} />
          <span>{status}</span>
        </span>
        {isPrimary && <span className="bm-node-primary">PRIMARY</span>}
      </div>
      <div className="bm-node-body">
        <div className="bm-node-name">{name}</div>
        <div className="bm-node-meta">{metaText}</div>
      </div>
      <Handle type="source" position={Position.Bottom} className="bm-handle" isConnectable={false} />
    </div>
  );
});

const DependencyEdge = memo(function DependencyEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
}: EdgeProps<Edge<DependencyEdgeData>>) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition: Position.Bottom,
    targetX,
    targetY,
    targetPosition: Position.Top,
    curvature: 0.32,
  });

  const tone = data?.status ?? 'healthy';
  const toneClass =
    tone === 'down'
      ? ' is-down'
      : tone === 'degraded'
        ? ' is-degraded'
        : tone === 'recovered'
          ? ' is-recovered'
          : '';

  return (
    <g>
      <BaseEdge id={id} path={edgePath} className={`bm-edge-base${toneClass}`} />
      <path d={edgePath} className={`bm-edge-signal${tone === 'down' ? ' is-down' : tone === 'recovered' ? ' is-recovered' : ''}`} />
    </g>
  );
});

const nodeTypes = { serviceNode: ServiceNode };
const edgeTypes = { dependencyEdge: DependencyEdge };

function BlenderCanvasInner({
  primaryService,
  services,
  serviceStatus,
  shockwaves,
  tremorNodes,
  recovered,
  summary,
}: BlenderGraphProps) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [pinnedNode, setPinnedNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const layout = useMemo(
    () => computeBlastLayout(primaryService, services),
    [primaryService, services],
  );

  const callersByName = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of services) {
      for (const dep of s.dependsOn) {
        const list = map.get(dep) ?? [];
        list.push(s.name);
        map.set(dep, list);
      }
    }
    return map;
  }, [services]);

  const serviceByName = useMemo(
    () => new Map(services.map((s) => [s.name, s])),
    [services],
  );

  const activeName = pinnedNode ?? hoveredNode;

  const rfNodes = useMemo<Node<ServiceNodeData>[]>(() => {
    const scaleX = 1.72;
    const scaleY = 2.0;
    return layout.nodes.map((n) => {
      const status = serviceStatus[n.name] ?? 'healthy';
      const svc = serviceByName.get(n.name);
      const callers = callersByName.get(n.name) ?? [];
      return {
        id: n.name,
        type: 'serviceNode',
        position: {
          x: Math.round(n.x * scaleX - NODE_W / 2),
          y: Math.round(n.y * scaleY - NODE_H / 2),
        },
        draggable: false,
        selectable: false,
        focusable: false,
        data: {
          name: n.name,
          status,
          isPrimary: n.name === primaryService,
          depsCount: svc?.dependsOn.length ?? 0,
          callersCount: callers.length,
          shockwave: shockwaves[n.name] ?? 0,
          tremor: Boolean(tremorNodes[n.name]),
          recovering: recovered,
          selected: activeName === n.name,
        },
      };
    });
  }, [layout.nodes, serviceStatus, serviceByName, callersByName, primaryService, shockwaves, tremorNodes, recovered, activeName]);

  const rfEdges = useMemo<Edge<DependencyEdgeData>[]>(() => {
    return layout.edges.map((edge) => {
      const sFrom = serviceStatus[edge.from.name] ?? 'healthy';
      const sTo = serviceStatus[edge.to.name] ?? 'healthy';
      let edgeStatus: DependencyEdgeData['status'] = 'healthy';
      if (recovered) edgeStatus = 'recovered';
      else if (sFrom === 'down' || sTo === 'down') edgeStatus = 'down';
      else if (sFrom === 'degraded' || sTo === 'degraded') edgeStatus = 'degraded';
      return {
        id: `${edge.from.name}->${edge.to.name}`,
        source: edge.from.name,
        target: edge.to.name,
        type: 'dependencyEdge',
        focusable: false,
        data: { status: edgeStatus },
      };
    });
  }, [layout.edges, serviceStatus, recovered]);

  const resetViewport = useCallback(() => {
    setPinnedNode(null);
    void fitView({ padding: 0.22, duration: 220 });
  }, [fitView]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      void fitView({ padding: 0.22, duration: 0 });
    });
    return () => window.cancelAnimationFrame(id);
  }, [primaryService, services, fitView]);

  useEffect(() => {
    if (!pinnedNode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedNode(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinnedNode]);

  const inspectedService = activeName ? serviceByName.get(activeName) ?? null : null;
  const inspectedCallers = activeName ? callersByName.get(activeName) ?? [] : [];
  const inspectedBlast = useMemo(
    () => (activeName ? computeBlastRadius(activeName, services) : null),
    [activeName, services],
  );
  const inspectedStatus: ServiceStatus = activeName ? serviceStatus[activeName] ?? 'healthy' : 'healthy';

  return (
    <div
      className={`bm-rf-wrap${recovered ? ' is-recovered' : ''}`}
      role="region"
      aria-label={`Interactive service dependency graph. ${summary}`}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.45}
        maxZoom={1.75}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        panOnScroll={false}
        preventScrolling={false}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, node) => setPinnedNode((prev) => (prev === node.id ? null : node.id))}
        onNodeMouseEnter={(_, node) => setHoveredNode(node.id)}
        onNodeMouseLeave={() => setHoveredNode(null)}
        onPaneClick={() => setPinnedNode(null)}
      >
        <Background
          id="bm-grid-dots"
          variant={BackgroundVariant.Dots}
          gap={18}
          size={1}
          color="rgba(255, 255, 255, 0.12)"
        />
        <Background
          id="bm-grid-lines"
          variant={BackgroundVariant.Lines}
          gap={90}
          lineWidth={0.6}
          color="rgba(255, 255, 255, 0.045)"
        />
        {showMiniMap && (
          <MiniMap
            pannable
            zoomable
            ariaLabel="Dependency graph minimap"
            maskColor="rgba(13, 14, 17, 0.72)"
            nodeColor={(n) => {
              const st = (n.data as ServiceNodeData | undefined)?.status;
              if (st === 'down') return '#ff5c67';
              if (st === 'degraded') return '#f5a524';
              return '#3ecf9a';
            }}
          />
        )}
      </ReactFlow>

      <div className="bm-controls" role="toolbar" aria-label="Graph viewport controls">
        <button
          type="button"
          className="bm-ctrl-btn"
          aria-label="Zoom in graph"
          title="Zoom in"
          onClick={() => void zoomIn({ duration: 180 })}
        >
          <Icon name="zoomIn" size={14} />
        </button>
        <button
          type="button"
          className="bm-ctrl-btn"
          aria-label="Zoom out graph"
          title="Zoom out"
          onClick={() => void zoomOut({ duration: 180 })}
        >
          <Icon name="zoomOut" size={14} />
        </button>
        <button
          type="button"
          className="bm-ctrl-btn"
          aria-label="Fit graph to view"
          title="Fit view"
          onClick={() => void fitView({ padding: 0.22, duration: 220 })}
        >
          <Icon name="maximize" size={14} />
        </button>
        <button
          type="button"
          className={`bm-ctrl-btn${showMiniMap ? ' active' : ''}`}
          aria-label={showMiniMap ? 'Hide graph minimap' : 'Show graph minimap'}
          aria-pressed={showMiniMap}
          title="Toggle minimap"
          onClick={() => setShowMiniMap((v) => !v)}
        >
          <Icon name="map" size={14} />
        </button>
        <button
          type="button"
          className="bm-ctrl-btn"
          aria-label="Reset graph layout"
          title="Reset layout"
          onClick={resetViewport}
        >
          <Icon name="replay" size={14} />
        </button>
      </div>

      {inspectedService && (
        <div className="bm-inspector" aria-live="polite">
          <div className="bm-inspector-head">
            <span className="bm-inspector-title">{inspectedService.name}</span>
            <span className={`bm-inspector-status ${inspectedStatus}`}>{inspectedStatus}</span>
          </div>
          {inspectedBlast && (
            <div className="bm-inspector-row">
              <strong>Blast radius if down:</strong>{' '}
              {inspectedBlast.impactedPct}% ({inspectedBlast.impactedCount}/{inspectedBlast.totalServices} services)
            </div>
          )}
          <div className="bm-inspector-row">
            <strong>Callers:</strong>{' '}
            {inspectedCallers.length ? inspectedCallers.join(', ') : 'None (entry point)'}
          </div>
          <div className="bm-inspector-row">
            <strong>Depends on:</strong>{' '}
            {inspectedService.dependsOn.length ? inspectedService.dependsOn.join(', ') : 'None (leaf)'}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BlenderGraph(props: BlenderGraphProps) {
  return (
    <ReactFlowProvider>
      <BlenderCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
