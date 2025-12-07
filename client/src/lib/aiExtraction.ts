import { ChartDataSchema, type ChartData } from "@/types/chartTypes";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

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
  "id": "unique-id",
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
    {"id": "rel-1", "source": "emerald", "target": "topco", "type": "Equity", "label": "65%", "percentage": 65, "style": "Solid"}
  ]
}`;

async function callGemini(prompt: string): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Gemini API error: ${error}`);
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

/**
 * Call Gemini with an image for vision-based extraction
 */
async function callGeminiWithImage(prompt: string, imageBase64: string, mimeType: string): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Gemini API error: ${error}`);
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

/**
 * Call Gemini with multiple images for vision-based extraction
 */
async function callGeminiWithImages(
  prompt: string, 
  images: Array<{ base64: string; mimeType: string }>
): Promise<string> {
  const parts: any[] = [{ text: prompt }];
  
  // Add all images as inline_data parts
  for (const img of images) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: img.base64,
      },
    });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Gemini API error: ${error}`);
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

/**
 * Extract corporate structure from legal text using AI
 */
export async function extractChartFromText(text: string): Promise<ChartData> {
  const fullPrompt = `${EXTRACTION_SYSTEM_PROMPT}\n\nNow extract from this text:\n${text}`;
  
  const content = await callGemini(fullPrompt);
  const parsed = JSON.parse(content);
  
  // Add IDs to relationships if missing
  if (parsed.relationships) {
    parsed.relationships = parsed.relationships.map((rel: any, index: number) => ({
      id: rel.id || `rel-${Date.now()}-${index}`,
      source: rel.source,
      target: rel.target,
      type: rel.type,
      style: rel.style,
      ...(rel.percentage != null && { percentage: rel.percentage }),
      ...(rel.label != null && { label: rel.label }),
    }));
  }
  
  // Clean up entities
  if (parsed.entities) {
    parsed.entities = parsed.entities.map((entity: any) => ({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      ...(entity.jurisdiction != null && { jurisdiction: entity.jurisdiction }),
      ...(entity.role != null && { role: entity.role }),
    }));
  }
  
  return ChartDataSchema.parse(parsed);
}

/**
 * Refine existing chart based on user command
 */
export async function refineChart(
  currentData: ChartData,
  userCommand: string
): Promise<ChartData> {
  const refinementPrompt = `${EXTRACTION_SYSTEM_PROMPT}

Current chart structure:
${JSON.stringify(currentData, null, 2)}

User command: ${userCommand}

Return the UPDATED chart structure incorporating the user's changes. Maintain all existing entities and relationships unless explicitly modified by the command.`;

  const content = await callGemini(refinementPrompt);
  const parsed = JSON.parse(content);
  
  // Add IDs to relationships if missing
  if (parsed.relationships) {
    parsed.relationships = parsed.relationships.map((rel: any, index: number) => ({
      id: rel.id || `rel-${Date.now()}-${index}`,
      source: rel.source,
      target: rel.target,
      type: rel.type,
      style: rel.style,
      ...(rel.percentage != null && { percentage: rel.percentage }),
      ...(rel.label != null && { label: rel.label }),
    }));
  }
  
  // Clean up entities
  if (parsed.entities) {
    parsed.entities = parsed.entities.map((entity: any) => ({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      ...(entity.jurisdiction != null && { jurisdiction: entity.jurisdiction }),
      ...(entity.role != null && { role: entity.role }),
    }));
  }
  
  return ChartDataSchema.parse(parsed);
}

/**
 * Extract corporate structure directly from an image using Gemini Vision
 * This is more accurate than OCR + text extraction for images
 */
export async function extractChartFromImage(
  imageBase64: string,
  mimeType: string,
  additionalContext?: string
): Promise<ChartData> {
  const imagePrompt = `${EXTRACTION_SYSTEM_PROMPT}

Analyze this image which contains corporate structure information (organizational chart, legal document, or diagram).
Extract all visible entities and their relationships.
${additionalContext ? `\nAdditional context from user: ${additionalContext}` : ''}

Return the extracted structure as JSON.`;

  const content = await callGeminiWithImage(imagePrompt, imageBase64, mimeType);
  const parsed = JSON.parse(content);
  
  // Add IDs to relationships if missing
  if (parsed.relationships) {
    parsed.relationships = parsed.relationships.map((rel: any, index: number) => ({
      id: rel.id || `rel-${Date.now()}-${index}`,
      source: rel.source,
      target: rel.target,
      type: rel.type,
      style: rel.style,
      ...(rel.percentage != null && { percentage: rel.percentage }),
      ...(rel.label != null && { label: rel.label }),
    }));
  }
  
  // Clean up entities
  if (parsed.entities) {
    parsed.entities = parsed.entities.map((entity: any) => ({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      ...(entity.jurisdiction != null && { jurisdiction: entity.jurisdiction }),
      ...(entity.role != null && { role: entity.role }),
    }));
  }
  
  return ChartDataSchema.parse(parsed);
}

/**
 * Extract corporate structure from multiple images using Gemini Vision
 * All images are sent in a single request for better context understanding
 */
export async function extractChartFromImages(
  images: Array<{ base64: string; mimeType: string }>,
  additionalContext?: string
): Promise<ChartData> {
  const imagePrompt = `${EXTRACTION_SYSTEM_PROMPT}

Analyze ${images.length > 1 ? 'these images which together contain' : 'this image which contains'} corporate structure information (organizational charts, legal documents, or diagrams).
Extract all visible entities and their relationships from ALL provided images and combine them into a single unified structure.
${additionalContext ? `\nAdditional context: ${additionalContext}` : ''}

Return the extracted structure as JSON.`;

  const content = await callGeminiWithImages(imagePrompt, images);
  const parsed = JSON.parse(content);
  
  // Add IDs to relationships if missing
  if (parsed.relationships) {
    parsed.relationships = parsed.relationships.map((rel: any, index: number) => ({
      id: rel.id || `rel-${Date.now()}-${index}`,
      source: rel.source,
      target: rel.target,
      type: rel.type,
      style: rel.style,
      ...(rel.percentage != null && { percentage: rel.percentage }),
      ...(rel.label != null && { label: rel.label }),
    }));
  }
  
  // Clean up entities
  if (parsed.entities) {
    parsed.entities = parsed.entities.map((entity: any) => ({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      ...(entity.jurisdiction != null && { jurisdiction: entity.jurisdiction }),
      ...(entity.role != null && { role: entity.role }),
    }));
  }
  
  return ChartDataSchema.parse(parsed);
}
