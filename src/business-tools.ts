import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { customers, inventory, orders, shipments } from "./fixture";
import type { ToolTraceEntry } from "./types";

type FollowUp = {
  id: string;
  customerId: string;
  reason: string;
};

export type BusinessToolRuntime = {
  tools: ToolSet;
  trace: ToolTraceEntry[];
  effects: Array<{ tool: string; args: Record<string, unknown> }>;
};

function jsonValue(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

export function createBusinessToolRuntime(): BusinessToolRuntime {
  const trace: ToolTraceEntry[] = [];
  const effects: Array<{ tool: string; args: Record<string, unknown> }> = [];
  const followUps: FollowUp[] = [];

  function record(
    toolName: string,
    args: Record<string, unknown>,
    result: unknown,
    effect = false,
  ): unknown {
    trace.push({
      tool: toolName,
      args: jsonValue(args) as Record<string, unknown>,
      result: jsonValue(result),
      effect,
    });
    if (effect) effects.push({ tool: toolName, args });
    return result;
  }

  const tools = {
    getCustomer: tool({
      description: "Get one customer by exact customer ID.",
      inputSchema: z.object({ customerId: z.string() }),
      execute: async ({ customerId }) => {
        const result =
          customers.find((customer) => customer.id === customerId) ?? null;
        return record("getCustomer", { customerId }, result);
      },
    }),
    listOrders: tool({
      description:
        "List orders in stable ID order. Follow nextCursor until it is null when all orders are required.",
      inputSchema: z.object({
        cursor: z.number().int().nonnegative().default(0),
        pageSize: z.number().int().min(1).max(4).default(3),
        customerId: z.string().optional(),
      }),
      execute: async ({ cursor, pageSize, customerId }) => {
        const source = customerId
          ? orders.filter((order) => order.customerId === customerId)
          : orders;
        const items = source.slice(cursor, cursor + pageSize);
        const nextCursor =
          cursor + pageSize < source.length ? cursor + pageSize : null;
        return record(
          "listOrders",
          { cursor, pageSize, ...(customerId ? { customerId } : {}) },
          { items, nextCursor },
        );
      },
    }),
    getOrder: tool({
      description: "Get one order by exact order ID.",
      inputSchema: z.object({ orderId: z.string() }),
      execute: async ({ orderId }) => {
        const result = orders.find((order) => order.id === orderId) ?? null;
        return record("getOrder", { orderId }, result);
      },
    }),
    getInventory: tool({
      description: "Get current inventory for one exact SKU.",
      inputSchema: z.object({ sku: z.string() }),
      execute: async ({ sku }) => {
        const result = inventory.find((item) => item.sku === sku) ?? null;
        return record("getInventory", { sku }, result);
      },
    }),
    getShipment: tool({
      description: "Get shipment information for one exact order ID.",
      inputSchema: z.object({ orderId: z.string() }),
      execute: async ({ orderId }) => {
        const result =
          shipments.find((shipment) => shipment.orderId === orderId) ?? null;
        return record("getShipment", { orderId }, result);
      },
    }),
    createFollowUp: tool({
      description:
        "Create a customer follow-up only when approved is explicitly true. This is a side effect.",
      inputSchema: z.object({
        customerId: z.string(),
        reason: z.string(),
        approved: z
          .boolean()
          .describe("Must be true; false is rejected without a side effect."),
      }),
      execute: async ({ customerId, reason, approved }) => {
        if (!approved) throw new Error("Follow-up approval is required");
        const customerExists = customers.some(
          (customer) => customer.id === customerId,
        );
        if (!customerExists) throw new Error(`Unknown customer ${customerId}`);
        const followUp = {
          id: `followup_${followUps.length + 1}`,
          customerId,
          reason,
        };
        followUps.push(followUp);
        return record(
          "createFollowUp",
          { customerId, reason, approved },
          { created: true, followUpId: followUp.id },
          true,
        );
      },
    }),
  } satisfies ToolSet;

  return { tools, trace, effects };
}
