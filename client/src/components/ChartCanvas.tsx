import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  useNodesState,
  useEdgesState,
  type OnNodeDrag,
  useReactFlow,
  getNodesBounds,
  getViewportForBounds,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toPng, toJpeg } from "html-to-image";
import { EntityNode } from "./EntityNode";
import { useChartStore } from "@/stores/chartStore";
import { layoutChart } from "@/lib/layoutEngine";
import { Loader2, RotateCcw, Download, ImageIcon } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "./ui/button";
import { toast } from "sonner";
import { EdgeToolbar } from "./EdgeToolbar";
import { AlignmentGuides } from "./AlignmentGuides";

const nodeTypes = {
  entity: EntityNode,
};

export function ChartCanvas() {
  const { chartData, currentChartId, setChartData } = useChartStore();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [isLayouting, setIsLayouting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [selectedEdge, setSelectedEdge] = useState<{
    id: string;
    sourceHandle: string;
    targetHandle: string;
  } | null>(null);
  const [alignmentGuides, setAlignmentGuides] = useState<{
    vertical: number[];
    horizontal: number[];
  }>({ vertical: [], horizontal: [] });
  const [isDragging, setIsDragging] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // Track previous entity/relationship counts to detect deletions vs new charts
  const prevCountsRef = useRef<{ entities: number; relationships: number } | null>(null);
  // Track previous entity IDs to detect if it's just a property update
  const prevEntityIdsRef = useRef<Set<string>>(new Set());

  const updatePositionMutation = trpc.chart.updateNodePositions.useMutation({
    onSuccess: () => {
      setHasUnsavedChanges(false);
    },
    onError: (error) => {
      console.error("Failed to save layout:", error.message);
    },
  });

  const resetLayoutMutation = trpc.chart.resetLayout.useMutation({
    onSuccess: (updatedChart) => {
      setChartData(updatedChart.data);
      toast.success("Layout reset to auto-layout");
    },
    onError: (error) => {
      toast.error("Failed to reset layout: " + error.message);
    },
  });

  // Initial layout when chart data changes (but skip for deletions and property updates)
  useEffect(() => {
    if (!chartData) {
      setNodes([]);
      setEdges([]);
      prevCountsRef.current = null;
      prevEntityIdsRef.current = new Set();
      return;
    }

    const currentCounts = {
      entities: chartData.entities?.length || 0,
      relationships: chartData.relationships?.length || 0,
    };
    const prevCounts = prevCountsRef.current;
    
    // Get current entity IDs
    const currentEntityIds = new Set(chartData.entities?.map(e => e.id) || []);
    const prevEntityIds = prevEntityIdsRef.current;
    
    // Check if this is a deletion (counts decreased)
    const isDeletion = prevCounts && (
      currentCounts.entities < prevCounts.entities ||
      currentCounts.relationships < prevCounts.relationships
    );
    
    // Check if this is just a property update (same entities, same count)
    const isPropertyUpdate = prevCounts && 
      currentCounts.entities === prevCounts.entities &&
      currentCounts.relationships === prevCounts.relationships &&
      currentEntityIds.size === prevEntityIds.size &&
      [...currentEntityIds].every(id => prevEntityIds.has(id));
    
    // Update refs for next comparison
    prevCountsRef.current = currentCounts;
    prevEntityIdsRef.current = currentEntityIds;
    
    if (isPropertyUpdate) {
      // Just update node data in place without re-layout
      setNodes((prevNodes) => prevNodes.map(node => {
        const updatedEntity = chartData.entities?.find(e => e.id === node.id);
        if (updatedEntity) {
          return { ...node, data: updatedEntity };
        }
        return node;
      }));
      
      // Update edge labels if relationships changed
      setEdges((prevEdges) => prevEdges.map(edge => {
        const updatedRel = chartData.relationships?.find(r => r.id === edge.id);
        if (updatedRel) {
          return { ...edge, label: updatedRel.label };
        }
        return edge;
      }));
      return;
    }
    
    if (isDeletion) {
      // For deletions, just update nodes/edges without full re-layout
      // Remove deleted entities from current nodes
      setNodes((prevNodes) => prevNodes.filter(n => currentEntityIds.has(n.id)));
      
      // Remove edges connected to deleted entities AND edges for deleted relationships
      const currentRelIds = new Set(chartData.relationships?.map(r => r.id) || []);
      setEdges((prevEdges) => prevEdges.filter(e => 
        currentRelIds.has(e.id) && 
        currentEntityIds.has(e.source) && 
        currentEntityIds.has(e.target)
      ));
      return;
    }

    // Full layout for new charts or additions
    setIsLayouting(true);
    layoutChart(chartData)
      .then(({ nodes: layoutedNodes, edges: layoutedEdges }) => {
        setNodes(layoutedNodes);
        setEdges(layoutedEdges);
        setIsLayouting(false);
      })
      .catch((error) => {
        console.error("Layout error:", error);
        setIsLayouting(false);
      });
  }, [chartData, setNodes, setEdges]);

  // Handle node drag - calculate alignment guides
  const onNodeDrag: OnNodeDrag = useCallback(
    (_event: React.MouseEvent, node: Node, nodes: Node[]) => {
      setIsDragging(true);
      
      const SNAP_THRESHOLD = 10; // pixels
      const verticalGuides: number[] = [];
      const horizontalGuides: number[] = [];
      
      // Get center position of dragged node
      const draggedCenterX = node.position.x + (node.width || 0) / 2;
      const draggedCenterY = node.position.y + (node.height || 0) / 2;
      
      // Check alignment with other nodes
      nodes.forEach((otherNode) => {
        if (otherNode.id === node.id) return;
        
        const otherCenterX = otherNode.position.x + (otherNode.width || 0) / 2;
        const otherCenterY = otherNode.position.y + (otherNode.height || 0) / 2;
        
        // Vertical alignment (same X)
        if (Math.abs(draggedCenterX - otherCenterX) < SNAP_THRESHOLD) {
          verticalGuides.push(otherCenterX);
          // Snap the node
          node.position.x = otherCenterX - (node.width || 0) / 2;
        }
        
        // Horizontal alignment (same Y)
        if (Math.abs(draggedCenterY - otherCenterY) < SNAP_THRESHOLD) {
          horizontalGuides.push(otherCenterY);
          // Snap the node
          node.position.y = otherCenterY - (node.height || 0) / 2;
        }
      });
      
      setAlignmentGuides({ vertical: verticalGuides, horizontal: horizontalGuides });
    },
    []
  );

  // Handle node drag end - save positions to database
  const onNodeDragStop: OnNodeDrag = useCallback(
    (_event: React.MouseEvent, _node: Node, nodes: Node[]) => {
      if (!currentChartId) return;
      
      // Clear alignment guides
      setIsDragging(false);
      setAlignmentGuides({ vertical: [], horizontal: [] });

      // Extract positions from all nodes
      const positions = nodes.map((node) => ({
        id: node.id,
        x: node.position.x,
        y: node.position.y,
      }));

      // Update local state immediately
      setHasUnsavedChanges(true);

      // Debounce the database update
      const timeoutId = setTimeout(() => {
        updatePositionMutation.mutate({
          chartId: currentChartId,
          positions,
        });
      }, 1000);

      return () => clearTimeout(timeoutId);
    },
    [currentChartId, updatePositionMutation]
  );

  // Handle reset layout button
  const handleResetLayout = useCallback(() => {
    if (!currentChartId) return;
    resetLayoutMutation.mutate({ chartId: currentChartId });
  }, [currentChartId, resetLayoutMutation]);

  // Handle edge click - open toolbar
  const onEdgeClick = useCallback((_event: React.MouseEvent, edge: Edge) => {
    setSelectedEdge({
      id: edge.id,
      sourceHandle: edge.sourceHandle || "bottom",
      targetHandle: edge.targetHandle || "top",
    });
  }, []);

  // Update edge handles mutation with optimistic updates
  const updateEdgeHandlesMutation = trpc.chart.updateEdgeHandles.useMutation({
    onError: (error) => {
      toast.error("Failed to update: " + error.message);
      // Revert optimistic update on error - trigger re-layout
      if (chartData) {
        setIsLayouting(true);
        layoutChart(chartData)
          .then(({ nodes: layoutedNodes, edges: layoutedEdges }) => {
            setNodes(layoutedNodes);
            setEdges(layoutedEdges);
            setIsLayouting(false);
          })
          .catch((error) => {
            console.error("Layout error:", error);
            setIsLayouting(false);
          });
      }
    },
  });

  // Handle edge toolbar update with optimistic UI update
  const handleEdgeHandleUpdate = useCallback(
    (edgeId: string, sourceHandle: string, targetHandle: string) => {
      if (!currentChartId || !chartData) return;
      
      // Optimistic update: update edges state directly (no re-layout)
      setEdges((currentEdges) => 
        currentEdges.map((edge) => 
          edge.id === edgeId
            ? { ...edge, sourceHandle, targetHandle }
            : edge
        )
      );
      
      // Update selected edge state
      setSelectedEdge(prev => prev ? { ...prev, sourceHandle, targetHandle } : null);
      
      // Update chartData in background for persistence (without triggering useEffect)
      const edgeIndex = parseInt(edgeId.replace("edge-", ""));
      if (chartData.relationships[edgeIndex]) {
        chartData.relationships[edgeIndex].sourceHandle = sourceHandle as "top" | "bottom" | "left" | "right" | "left-source" | "right-source";
        chartData.relationships[edgeIndex].targetHandle = targetHandle as "top" | "bottom" | "left" | "right";
      }
      
      // Background sync to database (no toast on success)
      updateEdgeHandlesMutation.mutate({
        chartId: currentChartId,
        edgeId,
        sourceHandle,
        targetHandle,
      });
    },
    [currentChartId, chartData, updateEdgeHandlesMutation, setEdges]
  );

  // Reconnect edge mutation
  const reconnectEdgeMutation = trpc.chart.reconnectEdge.useMutation({
    onSuccess: (updatedChart) => {
      setChartData(updatedChart.data);
      toast.success("Edge reconnected");
    },
    onError: (error: any) => {
      toast.error("Failed to reconnect: " + error.message);
    },
  });

  // Handle edge reconnection (drag edge endpoint to different node/handle)
  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: any) => {
      if (!currentChartId) return;
      reconnectEdgeMutation.mutate({
        chartId: currentChartId,
        edgeId: oldEdge.id,
        newSource: newConnection.source,
        newTarget: newConnection.target,
        newSourceHandle: newConnection.sourceHandle || "bottom",
        newTargetHandle: newConnection.targetHandle || "top",
      });
    },
    [currentChartId, reconnectEdgeMutation]
  );

  const nodeTypesMemoed = useMemo(() => nodeTypes, []);

  // Export chart as image - must be before conditional returns
  const handleExport = useCallback(async (format: 'png' | 'jpeg') => {
    const viewport = document.querySelector('.react-flow__viewport') as HTMLElement;
    if (!viewport) {
      toast.error('Could not find chart to export');
      return;
    }

    setIsExporting(true);
    setShowExportMenu(false);

    try {
      // Get the bounds of all nodes
      const nodesBounds = getNodesBounds(nodes);
      const padding = 50;
      
      // Calculate dimensions with padding
      const width = nodesBounds.width + padding * 2;
      const height = nodesBounds.height + padding * 2;
      
      // Get viewport transform for the bounds
      const transform = getViewportForBounds(
        nodesBounds,
        width,
        height,
        0.5,
        2,
        padding
      );

      const exportOptions = {
        backgroundColor: '#ffffff',
        width: width,
        height: height,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.zoom})`,
        },
      };

      let dataUrl: string;
      if (format === 'png') {
        dataUrl = await toPng(viewport, exportOptions);
      } else {
        dataUrl = await toJpeg(viewport, { ...exportOptions, quality: 0.95 });
      }

      // Create download link
      const link = document.createElement('a');
      link.download = `chart-${Date.now()}.${format}`;
      link.href = dataUrl;
      link.click();

      toast.success(`Chart exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export chart');
    } finally {
      setIsExporting(false);
    }
  }, [nodes]);

  if (!chartData) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100">
        <div className="text-center">
          <p className="text-gray-600 text-lg mb-2">No chart loaded</p>
          <p className="text-gray-500 text-sm">
            Use the chat to generate a corporate structure diagram
          </p>
        </div>
      </div>
    );
  }

  if (isLayouting) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-gray-600">Calculating layout...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full relative">
      {/* Toolbar Buttons */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        {/* Export Dropdown */}
        <div className="relative">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowExportMenu(!showExportMenu)}
            disabled={isExporting || nodes.length === 0}
            className="bg-white shadow-md"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            Export
          </Button>
          {showExportMenu && (
            <div className="absolute right-0 mt-1 w-32 bg-white border rounded-md shadow-lg py-1">
              <button
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={() => handleExport('png')}
              >
                <ImageIcon className="w-4 h-4" />
                PNG
              </button>
              <button
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                onClick={() => handleExport('jpeg')}
              >
                <ImageIcon className="w-4 h-4" />
                JPEG
              </button>
            </div>
          )}
        </div>
        
        <Button
          variant="outline"
          size="sm"
          onClick={handleResetLayout}
          disabled={resetLayoutMutation.isPending}
          className="bg-white shadow-md"
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          Reset Layout
        </Button>
      </div>

      {/* Edge Toolbar */}
      {selectedEdge && (
        <EdgeToolbar
          edgeId={selectedEdge.id}
          sourceHandle={selectedEdge.sourceHandle}
          targetHandle={selectedEdge.targetHandle}
          onUpdate={handleEdgeHandleUpdate}
          onClose={() => setSelectedEdge(null)}
        />
      )}

      {/* Alignment Guides */}
      {isDragging && (
        <AlignmentGuides guides={alignmentGuides} />
      )}

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypesMemoed}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onEdgeClick={onEdgeClick}
        onReconnect={onReconnect}
        nodesDraggable={true}
        edgesReconnectable={true}
        fitView
        minZoom={0.1}
        maxZoom={2}
      >
        <Background />
        <Controls />
        <MiniMap
          nodeColor="#ffffff"
          nodeStrokeColor="#000000"
          nodeStrokeWidth={2}
        />
      </ReactFlow>
    </div>
  );
}
