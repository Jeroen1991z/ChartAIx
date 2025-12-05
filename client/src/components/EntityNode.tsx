import { Handle, Position } from "@xyflow/react";
import type { Entity } from "../../../shared/chartTypes";
import { getFlagFromJurisdiction } from "../../../shared/chartTypes";

interface EntityNodeProps {
  data: Entity;
}

/**
 * Rectangle node for Corporations and LLCs
 */
export function RectangleNode({ data }: EntityNodeProps) {
  const flag = getFlagFromJurisdiction(data.jurisdiction);

  return (
    <div className="relative">
      <div className="bg-white border-2 border-black rounded-none min-w-[200px] max-w-[280px] p-4">
        <div className="text-center">
          <div className="font-bold text-base text-gray-900 mb-1">
            {data.name}
          </div>
          {data.jurisdiction && (
            <div className="text-xs text-gray-700 mb-1">
              {flag && <span className="mr-1">{flag}</span>}
              {data.jurisdiction}
            </div>
          )}
          {data.role && (
            <div className="text-xs text-gray-600 italic mt-1">
              ({data.role})
            </div>
          )}
        </div>
      </div>

      {/* All 4 directional handles */}
      <Handle type="target" position={Position.Top} className="!bg-black !w-2 !h-2" id="top" />
      <Handle type="source" position={Position.Bottom} className="!bg-black !w-2 !h-2" id="bottom" />
      <Handle type="target" position={Position.Left} className="!bg-black !w-2 !h-2" id="left" />
      <Handle type="source" position={Position.Left} className="!bg-black !w-2 !h-2" id="left-source" />
      <Handle type="target" position={Position.Right} className="!bg-black !w-2 !h-2" id="right" />
      <Handle type="source" position={Position.Right} className="!bg-black !w-2 !h-2" id="right-source" />
    </div>
  );
}

/**
 * Triangle node for Partnerships (LP, LLP, Partnership)
 */
export function TriangleNode({ data }: EntityNodeProps) {
  const flag = getFlagFromJurisdiction(data.jurisdiction);

  return (
    <div className="relative">
      {/* Triangle shape using CSS */}
      <div className="relative" style={{ width: "200px", height: "180px" }}>
        {/* Triangle border */}
        <svg
          width="200"
          height="180"
          viewBox="0 0 200 180"
          className="absolute inset-0"
        >
          <polygon
            points="100,10 190,170 10,170"
            fill="white"
            stroke="black"
            strokeWidth="2"
          />
        </svg>

        {/* Text content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-8">
          <div className="text-center px-2 w-[130px]">
            <div className="font-bold text-xs text-gray-900 mb-1 break-words whitespace-normal leading-tight">
              {data.name}
            </div>
            {data.jurisdiction && (
              <div className="text-[10px] text-gray-700 mb-0.5 leading-tight">
                {flag && <span className="mr-1">{flag}</span>}
                {data.jurisdiction}
              </div>
            )}
            {data.role && (
              <div className="text-[10px] text-gray-600 italic leading-tight">
                ({data.role})
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All 4 directional handles */}
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-black !w-2 !h-2"
        id="top"
        style={{ top: "10px" }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-black !w-2 !h-2"
        id="bottom"
        style={{ bottom: "10px" }}
      />
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-black !w-2 !h-2"
        id="left"
        style={{ left: "50px", top: "90px" }}
      />
      <Handle
        type="source"
        position={Position.Left}
        className="!bg-black !w-2 !h-2"
        id="left-source"
        style={{ left: "50px", top: "100px" }}
      />
      <Handle
        type="target"
        position={Position.Right}
        className="!bg-black !w-2 !h-2"
        id="right"
        style={{ right: "50px", top: "90px" }}
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-black !w-2 !h-2"
        id="right-source"
        style={{ right: "50px", top: "100px" }}
      />
    </div>
  );
}

/**
 * Oval node for Individuals and natural persons
 */
export function OvalNode({ data }: EntityNodeProps) {
  const flag = getFlagFromJurisdiction(data.jurisdiction);

  return (
    <div className="relative">
      <div
        className="bg-white border-2 border-black min-w-[200px] max-w-[280px] px-6 py-4"
        style={{ borderRadius: "50%" }}
      >
        <div className="text-center">
          <div className="font-bold text-base text-gray-900 mb-1">
            {data.name}
          </div>
          {data.jurisdiction && (
            <div className="text-xs text-gray-700 mb-1">
              {flag && <span className="mr-1">{flag}</span>}
              {data.jurisdiction}
            </div>
          )}
          {data.role && (
            <div className="text-xs text-gray-600 italic mt-1">
              ({data.role})
            </div>
          )}
        </div>
      </div>

      {/* All 4 directional handles */}
      <Handle type="target" position={Position.Top} className="!bg-black !w-2 !h-2" id="top" />
      <Handle type="source" position={Position.Bottom} className="!bg-black !w-2 !h-2" id="bottom" />
      <Handle type="target" position={Position.Left} className="!bg-black !w-2 !h-2" id="left" />
      <Handle type="source" position={Position.Left} className="!bg-black !w-2 !h-2" id="left-source" />
      <Handle type="target" position={Position.Right} className="!bg-black !w-2 !h-2" id="right" />
      <Handle type="source" position={Position.Right} className="!bg-black !w-2 !h-2" id="right-source" />
    </div>
  );
}

/**
 * Main EntityNode component that delegates to shape-specific components
 */
export function EntityNode({ data }: EntityNodeProps) {
  // Determine shape based on entity type
  const isPartnership = ["Partnership", "LP", "LLP"].includes(data.type);
  const isIndividual = data.type === "Individual";

  if (isPartnership) {
    return <TriangleNode data={data} />;
  }

  if (isIndividual) {
    return <OvalNode data={data} />;
  }

  // Default to rectangle for corporations, LLCs, funds, banks, trusts
  return <RectangleNode data={data} />;
}
