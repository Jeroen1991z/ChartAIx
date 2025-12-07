import { z } from "zod";

/**
 * Entity types for corporate structure nodes
 */
export const EntityTypeSchema = z.enum([
  "Corporation",
  "LLC",
  "Partnership",
  "LP",
  "LLP",
  "Trust",
  "Individual",
  "Bank",
  "Fund",
]);

export type EntityType = z.infer<typeof EntityTypeSchema>;

/**
 * Relationship types for edges between entities
 */
export const RelationshipTypeSchema = z.enum([
  "Equity",
  "Debt",
  "Control",
  "Contractual",
]);

export type RelationshipType = z.infer<typeof RelationshipTypeSchema>;

/**
 * Edge style based on relationship type
 */
export const EdgeStyleSchema = z.enum(["Solid", "Dashed", "Dotted"]);

export type EdgeStyle = z.infer<typeof EdgeStyleSchema>;

/**
 * Entity (Node) Schema
 */
export const EntitySchema = z.object({
  id: z.string(),
  name: z.string(),
  type: EntityTypeSchema,
  jurisdiction: z.string().optional(),
  role: z.string().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export type Entity = z.infer<typeof EntitySchema>;

/**
 * Relationship (Edge) Schema
 */
export const RelationshipSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  type: RelationshipTypeSchema,
  label: z.string().optional(),
  percentage: z.number().min(0).max(100).optional(),
  style: EdgeStyleSchema,
  sourceHandle: z.enum(["top", "bottom", "left", "right", "left-source", "right-source"]).optional(),
  targetHandle: z.enum(["top", "bottom", "left", "right"]).optional(),
});

export type Relationship = z.infer<typeof RelationshipSchema>;

/**
 * Complete Chart Data Model
 */
export const ChartDataSchema = z.object({
  entities: z.array(EntitySchema),
  relationships: z.array(RelationshipSchema),
});

export type ChartData = z.infer<typeof ChartDataSchema>;

/**
 * Helper to get edge style from relationship type
 */
export function getEdgeStyleFromType(type: RelationshipType): EdgeStyle {
  switch (type) {
    case "Equity":
      return "Solid";
    case "Control":
    case "Contractual":
      return "Dashed";
    case "Debt":
      return "Dotted";
  }
}

/**
 * Helper to get country flag emoji from jurisdiction code
 */
export function getFlagFromJurisdiction(jurisdiction?: string): string {
  if (!jurisdiction) return "";
  
  const flagMap: Record<string, string> = {
    UK: "🇬🇧",
    "United Kingdom": "🇬🇧",
    Guernsey: "🇬🇬",
    Jersey: "🇯🇪",
    "Cayman Islands": "🇰🇾",
    Cayman: "🇰🇾",
    "British Virgin Islands": "🇻🇬",
    BVI: "🇻🇬",
    Bermuda: "🇧🇲",
    "Hong Kong": "🇭🇰",
    Singapore: "🇸🇬",
    Luxembourg: "🇱🇺",
    Germany: "🇩🇪",
    France: "🇫🇷",
    Netherlands: "🇳🇱",
    Ireland: "🇮🇪",
    Switzerland: "🇨🇭",
    US: "🇺🇸",
    USA: "🇺🇸",
    "United States": "🇺🇸",
    Delaware: "🇺🇸",
    "US-DE": "🇺🇸",
    UAE: "🇦🇪",
    Dubai: "🇦🇪",
    Mauritius: "🇲🇺",
    Cyprus: "🇨🇾",
    Malta: "🇲🇹",
  };
  
  if (flagMap[jurisdiction]) {
    return flagMap[jurisdiction];
  }
  
  const lowerJurisdiction = jurisdiction.toLowerCase();
  for (const [key, flag] of Object.entries(flagMap)) {
    if (key.toLowerCase() === lowerJurisdiction) {
      return flag;
    }
  }
  
  for (const [key, flag] of Object.entries(flagMap)) {
    if (lowerJurisdiction.includes(key.toLowerCase()) || key.toLowerCase().includes(lowerJurisdiction)) {
      return flag;
    }
  }
  
  return "🏴";
}
