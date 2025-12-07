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
  getNodesBounds,
  getViewportForBounds,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toPng, toJpeg } from "html-to-image";
import { EntityNode } from "./EntityNode";
import { useChartStore } from "@/stores/chartStore";
import { layoutChart } from "@/lib/layoutEngine";
import { Loader2, RotateCcw, Download, ImageIcon } from "lucide-react";
import { Button } from "./ui/button";
import { toast } from "sonner";
import { EdgeToolbar } from "./EdgeToolbar";
import { AlignmentGuides } from "./AlignmentGuides";

const nodeTypes = {
  entity: EntityNode,
};

export function ChartCanvas() {
  const { chartData, setChartData, updateNodePosition, resetLayout } = useChartStore();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [isLayouting, setIsLayouting] = useState(false);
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
  
  const prevCountsRef = useRef<{ entities: number; relationships: number } | null>(null);
  const prevEntityIdsRef = useRef<Set<string>>(new Set());

  // Layout when chart data changes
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
    
    const currentEntityIds = new Set(chartData.entities?.map(e => e.id) || []);
    const prevEntityIds = prevEntityIdsRef.current;
    
    const isDeletion = prevCounts && (
      currentCounts.entities < prevCounts.entities ||
      currentCounts.relationships < prevCounts.relationships
    );
    
    const isPropertyUpdate = prevCounts && 
      currentCounts.entities === prevCounts.entities &&
      currentCounts.relationships === prevCounts.relationships &&
      currentEntityIds.size === prevEntityIds.size &&
      Array.from(currentEntityIds).every(id => prevEntityIds.has(id));
    
    prevCountsRef.current = currentCounts;
    prevEntityIdsRef.current = currentEntityIds;
    
    if (isPropertyUpdate) {
      setNodes((prevNodes) => prevNodes.map(node => {
        const updatedEntity = chartData.entities?.find(e => e.id === node.id);
        if (updatedEntity) {
          return { ...node, data: updatedEntity };
        }
        return node;
      }));
      
      setEdges((prevEdges) => prevEdges.map(edge => {
        const updatedRel = chartData.relationships?.find(r => r.id === edge.id);
        if (updatedRel) {
          // Update all edge properties including source and target
          return { 
            ...edge, 
            source: updatedRel.source,
            target: updatedRel.target,
            label: updatedRel.label,
            data: {
              ...edge.data,
              type: updatedRel.type,
              label: updatedRel.label,
              style: updatedRel.style,
            }
          };
        }
        return edge;
      }));
      return;
    }
    
    if (isDeletion) {
      setNodes((prevNodes) => prevNodes.filter(n => currentEntityIds.has(n.id)));
      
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
      
      const SNAP_THRESHOLD = 10;
      const verticalGuides: number[] = [];
      const horizontalGuides: number[] = [];
      
      const draggedCenterX = node.position.x + (node.width || 0) / 2;
      const draggedCenterY = node.position.y + (node.height || 0) / 2;
      
      nodes.forEach((otherNode) => {
        if (otherNode.id === node.id) return;
        
        const otherCenterX = otherNode.position.x + (otherNode.width || 0) / 2;
        const otherCenterY = otherNode.position.y + (otherNode.height || 0) / 2;
        
        if (Math.abs(draggedCenterX - otherCenterX) < SNAP_THRESHOLD) {
          verticalGuides.push(otherCenterX);
          node.position.x = otherCenterX - (node.width || 0) / 2;
        }
        
        if (Math.abs(draggedCenterY - otherCenterY) < SNAP_THRESHOLD) {
          horizontalGuides.push(otherCenterY);
          node.position.y = otherCenterY - (node.height || 0) / 2;
        }
      });
      
      setAlignmentGuides({ vertical: verticalGuides, horizontal: horizontalGuides });
    },
    []
  );

  // Handle node drag end - update store
  const onNodeDragStop: OnNodeDrag = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      setIsDragging(false);
      setAlignmentGuides({ vertical: [], horizontal: [] });
      
      // Update position in store
      updateNodePosition(node.id, node.position.x, node.position.y);
    },
    [updateNodePosition]
  );

  // Handle reset layout button
  const handleResetLayout = useCallback(() => {
    resetLayout();
    // Trigger re-layout
    if (chartData) {
      setIsLayouting(true);
      layoutChart(chartData)
        .then(({ nodes: layoutedNodes, edges: layoutedEdges }) => {
          setNodes(layoutedNodes);
          setEdges(layoutedEdges);
          setIsLayouting(false);
          toast.success("Layout reset");
        })
        .catch((error) => {
          console.error("Layout error:", error);
          setIsLayouting(false);
        });
    }
  }, [chartData, resetLayout, setNodes, setEdges]);

  // Handle edge click - open toolbar
  const onEdgeClick = useCallback((_event: React.MouseEvent, edge: Edge) => {
    setSelectedEdge({
      id: edge.id,
      sourceHandle: edge.sourceHandle || "bottom",
      targetHandle: edge.targetHandle || "top",
    });
  }, []);

  // Handle edge toolbar update
  const handleEdgeHandleUpdate = useCallback(
    (edgeId: string, sourceHandle: string, targetHandle: string) => {
      setEdges((currentEdges) => 
        currentEdges.map((edge) => 
          edge.id === edgeId
            ? { ...edge, sourceHandle, targetHandle }
            : edge
        )
      );
      
      setSelectedEdge(prev => prev ? { ...prev, sourceHandle, targetHandle } : null);
    },
    [setEdges]
  );

  const nodeTypesMemoed = useMemo(() => nodeTypes, []);

  // Export chart as image
  const handleExport = useCallback(async (format: 'png' | 'jpeg') => {
    const viewport = document.querySelector('.react-flow__viewport') as HTMLElement;
    if (!viewport) {
      toast.error('Could not find chart to export');
      return;
    }

    setIsExporting(true);
    setShowExportMenu(false);

    try {
      const nodesBounds = getNodesBounds(nodes);
      const padding = 50;
      
      const width = nodesBounds.width + padding * 2;
      const height = nodesBounds.height + padding * 2;
      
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
        nodesDraggable={true}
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
