import { describe, it, expect, beforeAll } from "vitest";
import { appRouter } from "./routers";
import { createContext } from "./_core/context";
import type { Request, Response } from "express";

describe("document upload and extraction", () => {
  let caller: ReturnType<typeof appRouter.createCaller>;

  beforeAll(async () => {
    // Create a mock authenticated context
    const mockReq = {
      headers: {},
      cookies: {},
    } as Request;

    const mockRes = {
      cookie: () => {},
      clearCookie: () => {},
    } as unknown as Response;

    const ctx = await createContext({ req: mockReq, res: mockRes });
    
    // Mock authenticated user
    ctx.user = {
      id: "test-user-123",
      openId: "test-openid",
      name: "Test User",
      email: "test@example.com",
      role: "user",
    };

    caller = appRouter.createCaller(ctx);
  });

  it("should upload a file and return S3 URL", async () => {
    // Create a small test file (base64 encoded "test content")
    const testFileContent = Buffer.from("test content").toString("base64");
    
    const result = await caller.document.uploadFile({
      fileData: testFileContent,
      fileName: "test-document.pdf",
      mimeType: "application/pdf",
    });

    expect(result).toHaveProperty("url");
    expect(result).toHaveProperty("fileKey");
    expect(result.url).toContain("https://");
    expect(result.fileKey).toContain("documents/test-user-123/");
  });

  it("should handle file upload with valid base64 data", async () => {
    // Test that valid base64 data is accepted
    const validBase64 = Buffer.from("sample document content").toString("base64");
    
    const result = await caller.document.uploadFile({
      fileData: validBase64,
      fileName: "sample.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    expect(result.url).toBeTruthy();
    expect(result.fileKey).toContain(".docx");
  });
});
