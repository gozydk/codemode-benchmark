export type Customer = {
  id: string;
  name: string;
  region: "north" | "east" | "west" | "south";
  status: "active" | "paused";
};

export type Order = {
  id: string;
  customerId: string;
  sku: string;
  total: number;
  status: "open" | "paid" | "cancelled";
};

export type InventoryItem = {
  sku: string;
  available: number;
  reorderAt: number;
};

export type Shipment = {
  orderId: string;
  status: "preparing" | "in_transit" | "delivered";
  eta: string;
};

export const customers: Customer[] = [
  { id: "cus_ada", name: "Ada North", region: "north", status: "active" },
  { id: "cus_bo", name: "Bo East", region: "east", status: "active" },
  { id: "cus_clara", name: "Clara West", region: "west", status: "paused" },
  { id: "cus_david", name: "David South", region: "south", status: "active" },
];

export const inventory: InventoryItem[] = [
  { sku: "sku_anchor", available: 18, reorderAt: 8 },
  { sku: "sku_beacon", available: 4, reorderAt: 6 },
  { sku: "sku_compass", available: 0, reorderAt: 5 },
  { sku: "sku_delta", available: 27, reorderAt: 10 },
  { sku: "sku_echo", available: 7, reorderAt: 7 },
  { sku: "sku_fjord", available: 2, reorderAt: 4 },
];

export const orders: Order[] = [
  {
    id: "ord_101",
    customerId: "cus_ada",
    sku: "sku_anchor",
    total: 120,
    status: "paid",
  },
  {
    id: "ord_102",
    customerId: "cus_bo",
    sku: "sku_beacon",
    total: 760,
    status: "open",
  },
  {
    id: "ord_103",
    customerId: "cus_clara",
    sku: "sku_compass",
    total: 340,
    status: "open",
  },
  {
    id: "ord_104",
    customerId: "cus_david",
    sku: "sku_delta",
    total: 980,
    status: "paid",
  },
  {
    id: "ord_105",
    customerId: "cus_ada",
    sku: "sku_echo",
    total: 510,
    status: "open",
  },
  {
    id: "ord_106",
    customerId: "cus_bo",
    sku: "sku_fjord",
    total: 210,
    status: "cancelled",
  },
  {
    id: "ord_107",
    customerId: "cus_clara",
    sku: "sku_anchor",
    total: 880,
    status: "open",
  },
  {
    id: "ord_108",
    customerId: "cus_david",
    sku: "sku_beacon",
    total: 430,
    status: "open",
  },
  {
    id: "ord_109",
    customerId: "cus_ada",
    sku: "sku_compass",
    total: 1_240,
    status: "open",
  },
  {
    id: "ord_110",
    customerId: "cus_bo",
    sku: "sku_delta",
    total: 150,
    status: "paid",
  },
  {
    id: "ord_111",
    customerId: "cus_clara",
    sku: "sku_echo",
    total: 670,
    status: "paid",
  },
  {
    id: "ord_112",
    customerId: "cus_david",
    sku: "sku_fjord",
    total: 320,
    status: "open",
  },
];

export const shipments: Shipment[] = orders.map((order, index) => ({
  orderId: order.id,
  status:
    index % 3 === 0
      ? "delivered"
      : index % 3 === 1
        ? "in_transit"
        : "preparing",
  eta: `2026-09-${String(2 + index).padStart(2, "0")}`,
}));
