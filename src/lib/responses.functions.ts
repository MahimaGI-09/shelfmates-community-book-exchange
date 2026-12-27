import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const getResponses = createServerFn({ method: "GET" }).inputValidator((input: { page: number }) => z.object({ page: z.number().int().min(1).max(1000000) }).parse(input)).handler(async ({ data }) => { const { readResponses } = await import("./responses.server"); return readResponses(data.page); });
export const unlockOwner = createServerFn({ method: "POST" }).inputValidator((input: { password: string }) => z.object({ password: z.string().max(512) }).parse(input)).handler(async ({ data }) => { const { unlockResponses } = await import("./responses.server"); return unlockResponses(data.password); });
export const lockOwner = createServerFn({ method: "POST" }).handler(async () => { const { lockResponses } = await import("./responses.server"); return lockResponses(); });
export const downloadResponses = createServerFn({ method: "POST" }).inputValidator((input: { cursor?: string }) => z.object({ cursor: z.string().uuid().optional() }).parse(input)).handler(async ({ data }) => { const { exportResponses } = await import("./responses.server"); return exportResponses(data.cursor); });
