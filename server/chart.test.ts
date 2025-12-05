import { describe, expect, it, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

describe("chart.generate", () => {
  it("should generate a chart from simple text input", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.chart.generate({
      text: "Emerald Capital Fund II (a Cayman Islands fund) owns 65% of Topco Ltd (a UK corporation).",
      title: "Test Chart",
    });

    expect(result).toBeDefined();
    expect(result.chartId).toBeTypeOf("number");
    expect(result.chartData).toBeDefined();
    expect(result.chartData.entities).toBeInstanceOf(Array);
    expect(result.chartData.relationships).toBeInstanceOf(Array);
    expect(result.summary).toBeTypeOf("string");

    // Verify entities were extracted
    expect(result.chartData.entities.length).toBeGreaterThan(0);
    
    // Verify at least one entity has the expected structure
    const firstEntity = result.chartData.entities[0];
    expect(firstEntity).toHaveProperty("id");
    expect(firstEntity).toHaveProperty("name");
    expect(firstEntity).toHaveProperty("type");
  }, 30000); // 30 second timeout for AI processing
});

describe("chart.list", () => {
  it("should list charts for the authenticated user", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // First create a chart
    await caller.chart.generate({
      text: "Company A owns 100% of Company B.",
      title: "Test List Chart",
    });

    // Then list charts
    const charts = await caller.chart.list();

    expect(charts).toBeInstanceOf(Array);
    expect(charts.length).toBeGreaterThan(0);
    
    const firstChart = charts[0];
    expect(firstChart).toHaveProperty("id");
    expect(firstChart).toHaveProperty("title");
    expect(firstChart).toHaveProperty("data");
    expect(firstChart.data).toHaveProperty("entities");
    expect(firstChart.data).toHaveProperty("relationships");
  }, 30000);
});

describe("chart.get", () => {
  it("should retrieve a specific chart with messages", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Create a chart
    const generated = await caller.chart.generate({
      text: "Fund X owns 50% of Company Y.",
      title: "Test Get Chart",
    });

    // Retrieve it
    const result = await caller.chart.get({ chartId: generated.chartId });

    expect(result).toBeDefined();
    expect(result.chart).toBeDefined();
    expect(result.chart.id).toBe(generated.chartId);
    expect(result.chart.data).toHaveProperty("entities");
    expect(result.messages).toBeInstanceOf(Array);
    expect(result.messages.length).toBeGreaterThan(0);
  }, 30000);
});
