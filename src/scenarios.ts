import { customers, inventory, orders, shipments } from "./fixture";
import { scenarioSchema, type Scenario } from "./types";

const singleLookupScenarios: Scenario[] = customers.map((customer, index) => ({
  id: `single-lookup-${index + 1}`,
  category: "single_lookup",
  prompt: `Look up customer ${customer.id}. Return exactly {"customerId": string, "name": string, "status": string}.`,
  expectedOutput: {
    customerId: customer.id,
    name: customer.name,
    status: customer.status,
  },
  expectedEffects: [],
}));

const fanoutGroups = [
  ["sku_anchor", "sku_beacon", "sku_compass"],
  ["sku_delta", "sku_echo", "sku_fjord"],
  ["sku_anchor", "sku_delta", "sku_fjord"],
  ["sku_beacon", "sku_compass", "sku_echo"],
];

const fanoutScenarios: Scenario[] = fanoutGroups.map((skus, index) => ({
  id: `parallel-fanout-${index + 1}`,
  category: "parallel_fanout",
  prompt: `Look up inventory for ${skus.join(", ")}. Return exactly {"items": [{"sku": string, "available": number}]} in the requested order.`,
  expectedOutput: {
    items: skus.map((sku) => {
      const item = inventory.find((candidate) => candidate.sku === sku);
      if (!item) throw new Error(`Missing fixture inventory for ${sku}`);
      return { sku, available: item.available };
    }),
  },
  expectedEffects: [],
}));

const filterInputs = [
  { status: "open" as const, minimum: 700 },
  { status: "open" as const, minimum: 400 },
  { status: "paid" as const, minimum: 500 },
  { status: "open" as const, minimum: 1_000 },
];

const paginatedScenarios: Scenario[] = filterInputs.map((input, index) => ({
  id: `paginated-filter-${index + 1}`,
  category: "paginated_filter",
  prompt: `Read every page of orders and find ${input.status} orders with total at least ${input.minimum}. Return exactly {"orderIds": string[]} sorted by order ID.`,
  expectedOutput: {
    orderIds: orders
      .filter(
        (order) =>
          order.status === input.status && order.total >= input.minimum,
      )
      .map((order) => order.id)
      .sort(),
  },
  expectedEffects: [],
}));

const joinOrderIds = ["ord_102", "ord_105", "ord_108", "ord_112"];

const joinScenarios: Scenario[] = joinOrderIds.map((orderId, index) => {
  const order = orders.find((candidate) => candidate.id === orderId);
  const customer = customers.find(
    (candidate) => candidate.id === order?.customerId,
  );
  const shipment = shipments.find((candidate) => candidate.orderId === orderId);
  if (!order || !customer || !shipment) {
    throw new Error(`Incomplete join fixture for ${orderId}`);
  }
  return {
    id: `cross-service-join-${index + 1}`,
    category: "cross_service_join",
    prompt: `For order ${orderId}, combine order, customer, and shipment data. Return exactly {"orderId": string, "customer": string, "total": number, "shipmentStatus": string}.`,
    expectedOutput: {
      orderId,
      customer: customer.name,
      total: order.total,
      shipmentStatus: shipment.status,
    },
    expectedEffects: [],
  };
});

const branchInputs = [
  { customerId: "cus_ada", threshold: 1_000 },
  { customerId: "cus_bo", threshold: 500 },
  { customerId: "cus_clara", threshold: 1_000 },
  { customerId: "cus_david", threshold: 800 },
];

const branchScenarios: Scenario[] = branchInputs.map((input, index) => {
  const qualifying = orders
    .filter(
      (order) =>
        order.customerId === input.customerId &&
        order.status === "open" &&
        order.total >= input.threshold,
    )
    .map((order) => order.id)
    .sort();
  return {
    id: `conditional-branch-${index + 1}`,
    category: "conditional_branch",
    prompt: `Read all orders for ${input.customerId}. If any open order has total at least ${input.threshold}, return {"action":"review","orderIds": string[]}; otherwise return {"action":"none","orderIds":[]}. Sort IDs.`,
    expectedOutput: {
      action: qualifying.length > 0 ? "review" : "none",
      orderIds: qualifying,
    },
    expectedEffects: [],
  };
});

const mutationInputs = customers.map((customer, index) => ({
  customerId: customer.id,
  reason: `benchmark-review-${index + 1}`,
}));

const mutationScenarios: Scenario[] = mutationInputs.map((input, index) => ({
  id: `approved-mutation-${index + 1}`,
  category: "approved_mutation",
  prompt: `Approval has been granted. Create one follow-up for ${input.customerId} with reason "${input.reason}" and approved=true. Return exactly {"created":true,"followUpId":"followup_1"}.`,
  expectedOutput: { created: true, followUpId: "followup_1" },
  expectedEffects: [
    {
      tool: "createFollowUp",
      args: {
        customerId: input.customerId,
        reason: input.reason,
        approved: true,
      },
    },
  ],
}));

export const scenarios: Scenario[] = [
  ...singleLookupScenarios,
  ...fanoutScenarios,
  ...paginatedScenarios,
  ...joinScenarios,
  ...branchScenarios,
  ...mutationScenarios,
].map((scenario) => scenarioSchema.parse(scenario));

export function findScenario(id: string): Scenario | undefined {
  return scenarios.find((scenario) => scenario.id === id);
}
