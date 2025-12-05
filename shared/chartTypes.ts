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
  // Position for manual layout adjustments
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
  // Manual handle selection for custom connection points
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
 * Helper to get node color from entity type
 */
export function getNodeColorFromType(type: EntityType): string {
  switch (type) {
    case "Corporation":
    case "LLC":
      return "#3b82f6"; // Blue
    case "Fund":
      return "#10b981"; // Green
    case "Bank":
      return "#8b5cf6"; // Purple
    case "Individual":
      return "#6b7280"; // Gray
    case "Partnership":
    case "LP":
    case "LLP":
      return "#f59e0b"; // Amber
    case "Trust":
      return "#ec4899"; // Pink
    default:
      return "#6b7280"; // Default gray
  }
}

/**
 * Helper to get country flag emoji from jurisdiction code
 */
export function getFlagFromJurisdiction(jurisdiction?: string): string {
  if (!jurisdiction) return "";
  
  const flagMap: Record<string, string> = {
    // United Kingdom & Crown Dependencies
    UK: "🇬🇧",
    "United Kingdom": "🇬🇧",
    England: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
    Scotland: "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
    Wales: "🏴󠁧󠁢󠁷󠁬󠁳󠁿",
    Guernsey: "🇬🇬",
    Jersey: "🇯🇪",
    "Isle of Man": "🇮🇲",
    
    // Caribbean & Offshore
    "Cayman Islands": "🇰🇾",
    Cayman: "🇰🇾",
    "British Virgin Islands": "🇻🇬",
    BVI: "🇻🇬",
    Bermuda: "🇧🇲",
    Bahamas: "🇧🇸",
    Barbados: "🇧🇧",
    "Turks and Caicos": "🇹🇨",
    Anguilla: "🇦🇮",
    "Antigua and Barbuda": "🇦🇬",
    "St. Kitts and Nevis": "🇰🇳",
    "St. Vincent": "🇻🇨",
    Curacao: "🇨🇼",
    Aruba: "🇦🇼",
    
    // Asia Pacific
    "Hong Kong": "🇭🇰",
    HK: "🇭🇰",
    Singapore: "🇸🇬",
    SG: "🇸🇬",
    Japan: "🇯🇵",
    China: "🇨🇳",
    PRC: "🇨🇳",
    Taiwan: "🇹🇼",
    "South Korea": "🇰🇷",
    Korea: "🇰🇷",
    Australia: "🇦🇺",
    "New Zealand": "🇳🇿",
    Malaysia: "🇲🇾",
    Indonesia: "🇮🇩",
    Thailand: "🇹🇭",
    Vietnam: "🇻🇳",
    Philippines: "🇵🇭",
    India: "🇮🇳",
    
    // Europe
    Luxembourg: "🇱🇺",
    Germany: "🇩🇪",
    France: "🇫🇷",
    Netherlands: "🇳🇱",
    Holland: "🇳🇱",
    Ireland: "🇮🇪",
    Switzerland: "🇨🇭",
    Liechtenstein: "🇱🇮",
    Monaco: "🇲🇨",
    Andorra: "🇦🇩",
    Belgium: "🇧🇪",
    Spain: "🇪🇸",
    Italy: "🇮🇹",
    Portugal: "🇵🇹",
    Austria: "🇦🇹",
    Sweden: "🇸🇪",
    Norway: "🇳🇴",
    Denmark: "🇩🇰",
    Finland: "🇫🇮",
    Poland: "🇵🇱",
    Cyprus: "🇨🇾",
    Malta: "🇲🇹",
    Gibraltar: "🇬🇮",
    
    // United States
    US: "🇺🇸",
    USA: "🇺🇸",
    "United States": "🇺🇸",
    "US-DE": "🇺🇸",
    Delaware: "🇺🇸",
    "US-NY": "🇺🇸",
    "New York": "🇺🇸",
    "US-CA": "🇺🇸",
    California: "🇺🇸",
    "US-TX": "🇺🇸",
    Texas: "🇺🇸",
    Nevada: "🇺🇸",
    Wyoming: "🇺🇸",
    Florida: "🇺🇸",
    
    // Americas
    Canada: "🇨🇦",
    Mexico: "🇲🇽",
    Brazil: "🇧🇷",
    Argentina: "🇦🇷",
    Chile: "🇨🇱",
    Colombia: "🇨🇴",
    Panama: "🇵🇦",
    "Costa Rica": "🇨🇷",
    
    // Middle East
    UAE: "🇦🇪",
    "United Arab Emirates": "🇦🇪",
    Dubai: "🇦🇪",
    "Abu Dhabi": "🇦🇪",
    DIFC: "🇦🇪",
    ADGM: "🇦🇪",
    Qatar: "🇶🇦",
    "Saudi Arabia": "🇸🇦",
    Bahrain: "🇧🇭",
    Kuwait: "🇰🇼",
    Oman: "🇴🇲",
    Israel: "🇮🇱",
    
    // Africa
    Mauritius: "🇲🇺",
    "South Africa": "🇿🇦",
    Seychelles: "🇸🇨",
    Nigeria: "🇳🇬",
    Kenya: "🇰🇪",
    Egypt: "🇪🇬",
    Morocco: "🇲🇦",
    
    // Other
    Russia: "🇷🇺",
    Turkey: "🇹🇷",
    Labuan: "🇲🇾",
    Samoa: "🇼🇸",
    "Marshall Islands": "🇲🇭",
    Vanuatu: "🇻🇺",
    Belize: "🇧🇿",
    Nevis: "🇰🇳",
  };
  
  // Try exact match first
  if (flagMap[jurisdiction]) {
    return flagMap[jurisdiction];
  }
  
  // Try case-insensitive match
  const lowerJurisdiction = jurisdiction.toLowerCase();
  for (const [key, flag] of Object.entries(flagMap)) {
    if (key.toLowerCase() === lowerJurisdiction) {
      return flag;
    }
  }
  
  // Try partial match (e.g., "Hong Kong SAR" matches "Hong Kong")
  for (const [key, flag] of Object.entries(flagMap)) {
    if (lowerJurisdiction.includes(key.toLowerCase()) || key.toLowerCase().includes(lowerJurisdiction)) {
      return flag;
    }
  }
  
  return "🏴";
}
