import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { exec } from "child_process";
import { promisify } from "util";
import { writeFile, unlink } from "fs/promises";
import { storagePut } from "./storage";
import path from "path";
import { fileURLToPath } from "url";

// ES module equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Default user ID for unauthenticated access
const DEFAULT_USER_ID = 1;

const execAsync = promisify(exec);
import {
  createChart,
  getChartById,
  getUserCharts,
  updateChart,
  deleteChart,
  addChatMessage,
  getChatMessages,
} from "./db";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  chart: router({
    // Create a new chart from text input
    generate: publicProcedure
      .input(z.object({ text: z.string(), title: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        const { extractChartFromText } = await import("./aiExtraction");
        const chartData = await extractChartFromText(input.text);
        
        const title = input.title || "Untitled Chart";
        const userId = ctx.user?.id ?? DEFAULT_USER_ID;
        const chartId = await createChart(
          userId,
          title,
          JSON.stringify(chartData)
        );
        
        // Save the user message
        await addChatMessage(chartId, "user", input.text);
        
        // Save AI response summary
        const summary = `I've mapped the structure with ${chartData.entities.length} entities and ${chartData.relationships.length} relationships.`;
        await addChatMessage(chartId, "assistant", summary);
        
        return { chartId, chartData, summary };
      }),

    // Refine an existing chart with a user command
    refine: publicProcedure
      .input(z.object({ chartId: z.number(), command: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const currentData = JSON.parse(chart.data);
        const { refineChart } = await import("./aiExtraction");
        const updatedData = await refineChart(currentData, input.command);
        
        await updateChart(input.chartId, JSON.stringify(updatedData));
        await addChatMessage(input.chartId, "user", input.command);
        
        const summary = `Updated the chart based on your request.`;
        await addChatMessage(input.chartId, "assistant", summary);
        
        return { chartData: updatedData, summary };
      }),

    // Get a specific chart by ID
    get: publicProcedure
      .input(z.object({ chartId: z.number() }))
      .query(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const messages = await getChatMessages(input.chartId);
        
        return {
          chart: {
            ...chart,
            data: JSON.parse(chart.data),
          },
          messages,
        };
      }),

    // Update node positions after user drags nodes
    updateNodePositions: publicProcedure
      .input(z.object({
        chartId: z.number(),
        positions: z.array(z.object({
          id: z.string(),
          x: z.number(),
          y: z.number(),
        })),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        
        // Update entity positions
        chartData.entities = chartData.entities.map((entity: any) => {
          const pos = input.positions.find(p => p.id === entity.id);
          if (pos) {
            return { ...entity, x: pos.x, y: pos.y };
          }
          return entity;
        });
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { success: true };
      }),

    // Reset layout to auto-layout (remove saved positions)
    resetLayout: publicProcedure
      .input(z.object({ chartId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        
        // Remove saved positions from all entities
        chartData.entities = chartData.entities.map((entity: any) => {
          const { x, y, ...rest } = entity;
          return rest;
        });
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Update edge handle connections
    updateEdgeHandles: publicProcedure
      .input(z.object({
        chartId: z.number(),
        edgeId: z.string(),
        sourceHandle: z.string(),
        targetHandle: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        
        // Find and update the relationship
        const edgeIndex = parseInt(input.edgeId.replace("edge-", ""));
        if (chartData.relationships[edgeIndex]) {
          chartData.relationships[edgeIndex].sourceHandle = input.sourceHandle;
          chartData.relationships[edgeIndex].targetHandle = input.targetHandle;
        }
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Reconnect edge to different nodes/handles
    reconnectEdge: publicProcedure
      .input(z.object({
        chartId: z.number(),
        edgeId: z.string(),
        newSource: z.string(),
        newTarget: z.string(),
        newSourceHandle: z.string(),
        newTargetHandle: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        
        // Find and update the relationship
        const edgeIndex = parseInt(input.edgeId.replace("edge-", ""));
        if (chartData.relationships[edgeIndex]) {
          chartData.relationships[edgeIndex].source = input.newSource;
          chartData.relationships[edgeIndex].target = input.newTarget;
          chartData.relationships[edgeIndex].sourceHandle = input.newSourceHandle;
          chartData.relationships[edgeIndex].targetHandle = input.newTargetHandle;
        }
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // List all charts for the current user
    list: publicProcedure.query(async ({ ctx }) => {
      const userId = ctx.user?.id ?? DEFAULT_USER_ID;
      const charts = await getUserCharts(userId);
      return charts.map(c => ({
        ...c,
        data: JSON.parse(c.data),
      }));
    }),

    // Delete a chart
    delete: publicProcedure
      .input(z.object({ chartId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        await deleteChart(input.chartId);
        return { success: true };
      }),

    // Update entity properties
    updateEntity: publicProcedure
      .input(z.object({
        chartId: z.number(),
        entityId: z.string(),
        updates: z.object({
          name: z.string().optional(),
          type: z.string().optional(),
          jurisdiction: z.string().optional(),
          role: z.string().optional(),
        }),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        chartData.entities = chartData.entities.map((entity: any) =>
          entity.id === input.entityId ? { ...entity, ...input.updates } : entity
        );
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Delete entity
    deleteEntity: publicProcedure
      .input(z.object({ chartId: z.number(), entityId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        chartData.entities = chartData.entities.filter((e: any) => e.id !== input.entityId);
        chartData.relationships = chartData.relationships.filter(
          (r: any) => r.source !== input.entityId && r.target !== input.entityId
        );
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Add new entity
    addEntity: publicProcedure
      .input(z.object({
        chartId: z.number(),
        entity: z.object({
          name: z.string(),
          type: z.string(),
          jurisdiction: z.string().optional(),
          role: z.string().optional(),
        }),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        const newEntity = {
          id: `entity-${Date.now()}`,
          ...input.entity,
        };
        chartData.entities.push(newEntity);
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Update relationship properties
    updateRelationship: publicProcedure
      .input(z.object({
        chartId: z.number(),
        relationshipId: z.string(),
        updates: z.object({
          type: z.string().optional(),
          percentage: z.number().optional(),
          label: z.string().optional(),
        }),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        chartData.relationships = chartData.relationships.map((rel: any) =>
          rel.id === input.relationshipId ? { ...rel, ...input.updates } : rel
        );
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Delete relationship
    deleteRelationship: publicProcedure
      .input(z.object({ chartId: z.number(), relationshipId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        chartData.relationships = chartData.relationships.filter((r: any) => r.id !== input.relationshipId);
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),

    // Add new relationship
    addRelationship: publicProcedure
      .input(z.object({
        chartId: z.number(),
        relationship: z.object({
          source: z.string(),
          target: z.string(),
          type: z.string(),
          style: z.string(),
          percentage: z.number().optional(),
          label: z.string().optional(),
        }),
      }))
      .mutation(async ({ ctx, input }) => {
        const chart = await getChartById(input.chartId);
        if (!chart) throw new Error("Chart not found");
        
        const chartData = JSON.parse(chart.data);
        const newRelationship = {
          id: `rel-${Date.now()}`,
          ...input.relationship,
        };
        chartData.relationships.push(newRelationship);
        
        await updateChart(input.chartId, JSON.stringify(chartData));
        return { data: chartData };
      }),
  }),

  document: router({
    // Upload document file to S3
    uploadFile: publicProcedure
      .input(z.object({
        fileData: z.string(), // base64 encoded file
        fileName: z.string(),
        mimeType: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Decode base64 file data
        const buffer = Buffer.from(input.fileData, 'base64');
        
        // Generate unique file key
        const timestamp = Date.now();
        const fileExt = path.extname(input.fileName);
        const userId = ctx.user?.id ?? DEFAULT_USER_ID;
        const fileKey = `documents/${userId}/${timestamp}${fileExt}`;
        
        // Upload to S3
        const { url } = await storagePut(fileKey, buffer, input.mimeType);
        
        return { url, fileKey };
      }),

    // Extract text from document using Docling
    extractText: publicProcedure
      .input(z.object({
        fileUrl: z.string(),
      }))
      .mutation(async ({ input }) => {
        let filePath: string;
        let isLocalFile = false;
        
        // Check if this is a local file:// URL
        if (input.fileUrl.startsWith('file://')) {
          filePath = input.fileUrl.replace('file://', '');
          isLocalFile = true;
        } else {
          // Download file to temp location
          filePath = `/tmp/doc-${Date.now()}-${Math.random().toString(36).substring(7)}`;
          
          const response = await fetch(input.fileUrl);
          if (!response.ok) {
            throw new Error(`Failed to download file: ${response.statusText}`);
          }
          const buffer = await response.arrayBuffer();
          await writeFile(filePath, Buffer.from(buffer));
        }
        
        try {
          // Call Python extraction script using virtual environment
          const scriptPath = path.join(__dirname, 'scripts', 'extract_document.py');
          const venvPython = path.join(__dirname, '..', '.venv', 'bin', 'python3');
          const { stdout, stderr } = await execAsync(`"${venvPython}" "${scriptPath}" "${filePath}"`);
          
          if (stderr) {
            console.error('Extraction stderr:', stderr);
          }
          
          // Parse JSON output
          const result = JSON.parse(stdout);
          
          // Clean up temp file (only if we downloaded it)
          if (!isLocalFile) {
            await unlink(filePath);
          }
          
          if (!result.success) {
            throw new Error(result.error || 'Extraction failed');
          }
          
          return { text: result.text };
        } catch (error) {
          // Clean up temp file on error (only if we downloaded it)
          if (!isLocalFile) {
            try {
              await unlink(filePath);
            } catch (e) {
              // Ignore cleanup errors
            }
          }
          throw error;
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
