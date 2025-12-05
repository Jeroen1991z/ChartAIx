import ELK from "elkjs/lib/elk.bundled.js";
import type { Node, Edge } from "@xyflow/react";
import type { ChartData, RelationshipType } from "../../../shared/chartTypes";

const elk = new ELK();

/**
 * Convert ChartData to React Flow nodes and edges with ELK layout
 */
export async function layoutChart(chartData: ChartData): Promise<{
  nodes: Node[];
  edges: Edge[];
}> {
  // Helper to determine node dimensions based on entity type
  const getNodeDimensions = (entityType: string) => {
    const isPartnership = ["Partnership", "LP", "LLP"].includes(entityType);
    if (isPartnership) {
      // Triangle nodes are 200x180
      return { width: 200, height: 180 };
    }
    // Rectangle and oval nodes
    return { width: 240, height: 100 };
  };

  // Convert entities to ELK nodes with type-aware sizing
  const elkNodes = chartData.entities.map((entity) => {
    const dimensions = getNodeDimensions(entity.type);
    return {
      id: entity.id,
      width: dimensions.width,
      height: dimensions.height,
    };
  });

  // Convert relationships to ELK edges
  const elkEdges = chartData.relationships.map((rel, idx) => ({
    id: `e-${rel.source}-${rel.target}-${idx}`,
    sources: [rel.source],
    targets: [rel.target],
  }));

  // Run ELK layout algorithm
  const graph = await elk.layout({
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "DOWN",
      "elk.spacing.nodeNode": "120",
      "elk.layered.spacing.nodeNodeBetweenLayers": "150",
      "elk.layered.nodePlacement.strategy": "SIMPLE",
      "elk.layered.spacing.edgeNodeBetweenLayers": "50",
      "elk.spacing.edgeNode": "40",
    },
    children: elkNodes,
    edges: elkEdges,
  });

  // Extract layer information from ELK layout
  const nodeLayers = new Map<string, number>();
  const nodePositions = new Map<string, { x: number; y: number; width: number; height: number }>();
  
  if (graph.children) {
    // Group nodes by Y position to determine layers
    const yPositions = graph.children.map((n) => n.y || 0);
    const uniqueYs = Array.from(new Set(yPositions)).sort((a, b) => a - b);
    
    graph.children.forEach((node) => {
      const nodeY = node.y || 0;
      const layer = uniqueYs.indexOf(nodeY);
      nodeLayers.set(node.id, layer);
      nodePositions.set(node.id, {
        x: node.x || 0,
        y: node.y || 0,
        width: node.width || 240,
        height: node.height || 100,
      });
    });
  }

  // Post-process: Align parent-child nodes vertically for equity relationships
  // This ensures clean vertical lines for ownership chains
  const ALIGNMENT_THRESHOLD = 50; // If nodes are within 50px horizontally, align them
  
  chartData.relationships.forEach((rel) => {
    if (rel.type === "Equity") {
      const sourcePos = nodePositions.get(rel.source);
      const targetPos = nodePositions.get(rel.target);
      
      if (sourcePos && targetPos) {
        // Calculate center X positions
        const sourceCenterX = sourcePos.x + sourcePos.width / 2;
        const targetCenterX = targetPos.x + targetPos.width / 2;
        
        // If they're close to aligned, snap target to source's X center
        if (Math.abs(sourceCenterX - targetCenterX) < ALIGNMENT_THRESHOLD) {
          // Align target node's center to source node's center
          targetPos.x = sourceCenterX - targetPos.width / 2;
        }
      }
    }
  });

  // Convert ELK nodes to React Flow nodes
  const nodes: Node[] =
    graph.children?.map((node) => {
      const entity = chartData.entities.find((e) => e.id === node.id)!;
      const correctedPos = nodePositions.get(node.id);
      
      // Use saved position if available, otherwise use corrected ELK layout
      const position = entity.x !== undefined && entity.y !== undefined
        ? { x: entity.x, y: entity.y }
        : { x: correctedPos?.x || 0, y: correctedPos?.y || 0 };
      
      return {
        id: node.id,
        type: "entity",
        position,
        data: entity,
      };
    }) || [];

  // Convert relationships to React Flow edges with smart handle selection
  const edges: Edge[] = chartData.relationships.map((rel, idx) => {
    const edgeStyle = getEdgeStyle(rel.style);
    
    // Check if manual handle selection exists
    let sourceHandle: string;
    let targetHandle: string;
    
    if (rel.sourceHandle && rel.targetHandle) {
      // Use saved manual selection
      sourceHandle = rel.sourceHandle;
      targetHandle = rel.targetHandle;
    } else {
      // Get layer information
      const sourceLayer = nodeLayers.get(rel.source) ?? 0;
      const targetLayer = nodeLayers.get(rel.target) ?? 0;
      const layerDiff = Math.abs(targetLayer - sourceLayer);
      
      // Smart handle selection based on relationship type and layer positions
      const handles = selectHandles(
        rel.type,
        sourceLayer,
        targetLayer,
        layerDiff
      );
      sourceHandle = handles.sourceHandle;
      targetHandle = handles.targetHandle;
    }

    return {
      id: rel.id,
      source: rel.source,
      target: rel.target,
      sourceHandle,
      targetHandle,
      type: "smoothstep",
      animated: false,
      label: rel.label,
      style: edgeStyle,
      labelStyle: {
        fill: "#000000",
        fontWeight: 500,
        fontSize: 11,
      },
      labelBgStyle: {
        fill: "#ffffff",
        fillOpacity: 1,
      },
      markerEnd: {
        type: "arrowclosed",
        color: edgeStyle.stroke,
      },
    };
  });

  return { nodes, edges };
}

/**
 * Smart handle selection based on relationship type and layer positions
 */
function selectHandles(
  relType: RelationshipType,
  sourceLayer: number,
  targetLayer: number,
  layerDiff: number
): { sourceHandle: string; targetHandle: string } {
  // Rule 1: Debt and Control relationships ALWAYS use side connections (right→left)
  // This prevents lenders/managers from appearing in the main vertical chain
  if (relType === "Debt" || relType === "Control") {
    return { sourceHandle: "right-source", targetHandle: "left" };
  }

  // Rule 2: Equity relationships - always use vertical flow (bottom→top) when going down
  if (relType === "Equity") {
    if (sourceLayer < targetLayer) {
      // Ownership flows downward: source is above target
      // Always connect bottom of source to top of target
      return { sourceHandle: "bottom", targetHandle: "top" };
    } else if (sourceLayer > targetLayer) {
      // Reverse direction (unusual but possible)
      return { sourceHandle: "top", targetHandle: "bottom" };
    } else {
      // Same layer - use horizontal connection
      return { sourceHandle: "right-source", targetHandle: "left" };
    }
  }

  // Rule 3: Contractual relationships - prefer side connections
  if (relType === "Contractual") {
    return { sourceHandle: "right-source", targetHandle: "left" };
  }

  // Default fallback: vertical flow
  return { sourceHandle: "bottom", targetHandle: "top" };
}

/**
 * Get edge style based on relationship style
 */
function getEdgeStyle(style: string): { stroke: string; strokeWidth: number; strokeDasharray?: string } {
  switch (style) {
    case "Solid":
      return { stroke: "#000000", strokeWidth: 2 };
    case "Dashed":
      return { stroke: "#000000", strokeWidth: 2, strokeDasharray: "5,5" };
    case "Dotted":
      return { stroke: "#000000", strokeWidth: 2, strokeDasharray: "2,2" };
    default:
      return { stroke: "#000000", strokeWidth: 2 };
  }
}
