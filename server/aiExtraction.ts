import { invokeLLM } from "./_core/llm";
import { ChartDataSchema, type ChartData } from "../shared/chartTypes";

/**
 * System prompt for extracting corporate structure from legal text
 */
const EXTRACTION_SYSTEM_PROMPT = `You are a legal AI specialized in extracting corporate structure information from legal text.

Your task is to extract entities (companies, funds, individuals) and their relationships (ownership, debt, control) into a strict JSON format.

ENTITY SCHEMA:
{
  "id": "unique-string-id",
  "name": "Entity Name",
  "type": "Corporation" | "LLC" | "Partnership" | "LP" | "LLP" | "Trust" | "Individual" | "Bank" | "Fund",
  "jurisdiction": "UK" | "Cayman Islands" | "Luxembourg" | "US-DE" | "Delaware" | "Guernsey" | "Jersey" | "Germany" | etc,
  "role": "Sponsor" | "Target" | "Lender" | "GP" | etc (optional)
}

RELATIONSHIP SCHEMA:
{
  "source": "entity-id (see direction rules below)",
  "target": "entity-id (see direction rules below)",
  "type": "Equity" | "Debt" | "Control" | "Contractual",
  "label": "100%" | "£220m Term Loan B" | "Investment Manager" | etc,
  "percentage": 0-100 (for equity only),
  "style": "Solid" (Equity) | "Dashed" (Control/Service) | "Dotted" (Debt)
}

RELATIONSHIP DIRECTION RULES (CRITICAL - arrows point from source to target):
- Equity: source = owner/shareholder → target = owned entity (arrow shows ownership flowing down)
- Debt: source = lender/creditor → target = borrower/debtor (arrow shows money flowing to borrower)
- Control: source = controller/manager → target = controlled entity
- Contractual: source = service provider → target = service recipient

EXTRACTION RULES:
1. Debt vs. Equity:
   - "Subscribes for shares", "owns", "holds equity" → Equity (Solid line)
   - "Term Loan", "Facility", "Notes", "Credit" → Debt (Dotted line)
   - "Managed by", "General Partner", "Investment Manager" → Control (Dashed line)

2. Implicit Parents: If an entity is mentioned but its owner is unclear, still include it as a node.

3. Ownership Percentages: Extract exact percentages when mentioned (e.g., "65%", "25%", "10%").

4. Entity Types: Infer from context:
   - "Ltd", "Plc", "Corporation" → Corporation
   - "LLC", "S.à r.l.", "Sàrl", "GmbH" → LLC
   - "LP", "Limited Partnership" → LP
   - "LLP" → LLP
   - "Fund" → Fund
   - "Bank" → Bank
   - Personal names → Individual

5. Jurisdictions: Extract from text (e.g., "UK private limited company" → "UK", "Cayman Islands exempted limited partnership" → "Cayman Islands")

OUTPUT FORMAT:
Return ONLY valid JSON matching this structure:
{
  "entities": [array of entity objects],
  "relationships": [array of relationship objects]
}

EXAMPLE:
Input: "Emerald Capital Fund II (Cayman Islands, Sponsor) owns 65% of Topco Ltd (UK)."
Output:
{
  "entities": [
    {"id": "emerald", "name": "Emerald Capital Fund II", "type": "Fund", "jurisdiction": "Cayman Islands", "role": "Sponsor"},
    {"id": "topco", "name": "Topco Ltd", "type": "Corporation", "jurisdiction": "UK"}
  ],
  "relationships": [
    {"source": "emerald", "target": "topco", "type": "Equity", "label": "65%", "percentage": 65, "style": "Solid"}
  ]
}

EXAMPLE (Debt):
Input: "Falcon Mezzanine Fund (Jersey) provides £60m PIK notes to Springfield Midco Sàrl (Luxembourg)."
Output:
{
  "entities": [
    {"id": "falcon", "name": "Falcon Mezzanine Fund", "type": "Fund", "jurisdiction": "Jersey", "role": "Lender"},
    {"id": "springfield-midco", "name": "Springfield Midco Sàrl", "type": "LLC", "jurisdiction": "Luxembourg"}
  ],
  "relationships": [
    {"source": "falcon", "target": "springfield-midco", "type": "Debt", "label": "£60m PIK notes", "style": "Dotted"}
  ]
}`;

/**
 * Extract corporate structure from legal text using AI
 */
export async function extractChartFromText(text: string): Promise<ChartData> {
  const response = await invokeLLM({
    messages: [
      { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
      { role: "user", content: text },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "corporate_structure",
        strict: true,
        schema: {
          type: "object",
          properties: {
            entities: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  type: {
                    type: "string",
                    enum: [
                      "Corporation",
                      "LLC",
                      "Partnership",
                      "LP",
                      "LLP",
                      "Trust",
                      "Individual",
                      "Bank",
                      "Fund",
                    ],
                  },
                  jurisdiction: { type: "string" },
                  role: { type: "string" },
                },
                required: ["id", "name", "type"],
                additionalProperties: false,
              },
            },
            relationships: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  source: { type: "string" },
                  target: { type: "string" },
                  type: {
                    type: "string",
                    enum: ["Equity", "Debt", "Control", "Contractual"],
                  },
                  label: { type: "string" },
                  percentage: { type: "number" },
                  style: {
                    type: "string",
                    enum: ["Solid", "Dashed", "Dotted"],
                  },
                },
                required: ["source", "target", "type", "style"],
                additionalProperties: false,
              },
            },
          },
          required: ["entities", "relationships"],
          additionalProperties: false,
        },
      },
    },
  });

  const content = response.choices[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("No response from AI");
  }

  const parsed = JSON.parse(content);
  
  // Add IDs to relationships and clean up null values
  if (parsed.relationships) {
    parsed.relationships = parsed.relationships.map((rel: any, index: number) => {
      const cleaned: any = {
        id: `rel-${Date.now()}-${index}`,
        source: rel.source,
        target: rel.target,
        type: rel.type,
        style: rel.style,
      };
      // Only include percentage if it's a valid number
      if (rel.percentage !== null && rel.percentage !== undefined) {
        cleaned.percentage = rel.percentage;
      }
      // Only include label if it's a valid string
      if (rel.label !== null && rel.label !== undefined) {
        cleaned.label = rel.label;
      }
      return cleaned;
    });
  }
  
  // Clean up null values in entities
  if (parsed.entities) {
    parsed.entities = parsed.entities.map((entity: any) => {
      const cleaned: any = {
        id: entity.id,
        name: entity.name,
        type: entity.type,
      };
      if (entity.jurisdiction !== null && entity.jurisdiction !== undefined) {
        cleaned.jurisdiction = entity.jurisdiction;
      }
      if (entity.role !== null && entity.role !== undefined) {
        cleaned.role = entity.role;
      }
      return cleaned;
    });
  }
  
  const validated = ChartDataSchema.parse(parsed);

  return validated;
}

/**
 * Refine existing chart based on user command
 */
export async function refineChart(
  currentData: ChartData,
  userCommand: string
): Promise<ChartData> {
  const refinementPrompt = `Current chart structure:
${JSON.stringify(currentData, null, 2)}

User command: ${userCommand}

Return the UPDATED chart structure incorporating the user's changes. Maintain all existing entities and relationships unless explicitly modified by the command.`;

  const response = await invokeLLM({
    messages: [
      { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
      { role: "user", content: refinementPrompt },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "corporate_structure",
        strict: true,
        schema: {
          type: "object",
          properties: {
            entities: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  type: {
                    type: "string",
                    enum: [
                      "Corporation",
                      "LLC",
                      "Partnership",
                      "LP",
                      "LLP",
                      "Trust",
                      "Individual",
                      "Bank",
                      "Fund",
                    ],
                  },
                  jurisdiction: { type: "string" },
                  role: { type: "string" },
                },
                required: ["id", "name", "type"],
                additionalProperties: false,
              },
            },
            relationships: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  source: { type: "string" },
                  target: { type: "string" },
                  type: {
                    type: "string",
                    enum: ["Equity", "Debt", "Control", "Contractual"],
                  },
                  label: { type: "string" },
                  percentage: { type: "number" },
                  style: {
                    type: "string",
                    enum: ["Solid", "Dashed", "Dotted"],
                  },
                },
                required: ["source", "target", "type", "style"],
                additionalProperties: false,
              },
            },
          },
          required: ["entities", "relationships"],
          additionalProperties: false,
        },
      },
    },
  });

  const content = response.choices[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("No response from AI");
  }

  const parsed = JSON.parse(content);
  
  // Add IDs to relationships and clean up null values
  if (parsed.relationships) {
    parsed.relationships = parsed.relationships.map((rel: any, index: number) => {
      const cleaned: any = {
        id: `rel-${Date.now()}-${index}`,
        source: rel.source,
        target: rel.target,
        type: rel.type,
        style: rel.style,
      };
      // Only include percentage if it's a valid number
      if (rel.percentage !== null && rel.percentage !== undefined) {
        cleaned.percentage = rel.percentage;
      }
      // Only include label if it's a valid string
      if (rel.label !== null && rel.label !== undefined) {
        cleaned.label = rel.label;
      }
      return cleaned;
    });
  }
  
  // Clean up null values in entities
  if (parsed.entities) {
    parsed.entities = parsed.entities.map((entity: any) => {
      const cleaned: any = {
        id: entity.id,
        name: entity.name,
        type: entity.type,
      };
      if (entity.jurisdiction !== null && entity.jurisdiction !== undefined) {
        cleaned.jurisdiction = entity.jurisdiction;
      }
      if (entity.role !== null && entity.role !== undefined) {
        cleaned.role = entity.role;
      }
      return cleaned;
    });
  }
  
  const validated = ChartDataSchema.parse(parsed);

  return validated;
}
