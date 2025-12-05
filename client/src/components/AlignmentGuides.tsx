interface AlignmentGuidesProps {
  guides: {
    vertical: number[];
    horizontal: number[];
  };
}

/**
 * Visual alignment guide lines that appear when dragging nodes
 * Shows thin lines when nodes align vertically or horizontally
 */
export function AlignmentGuides({ guides }: AlignmentGuidesProps) {
  return (
    <svg
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 1000,
      }}
    >
      {/* Vertical alignment guides (same X position) */}
      {guides.vertical.map((x, idx) => (
        <line
          key={`v-${idx}`}
          x1={x}
          y1={0}
          x2={x}
          y2="100%"
          stroke="#3b82f6"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.6"
        />
      ))}

      {/* Horizontal alignment guides (same Y position) */}
      {guides.horizontal.map((y, idx) => (
        <line
          key={`h-${idx}`}
          x1={0}
          y1={y}
          x2="100%"
          y2={y}
          stroke="#3b82f6"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.6"
        />
      ))}
    </svg>
  );
}
