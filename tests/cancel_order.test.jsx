import { describe, it, expect, vi } from "vitest";
vi.mock("../src/lib/supabase", () => ({ supabase: { rpc: vi.fn(async () => ({ error: null })) } }));
import { supabase } from "../src/lib/supabase";
import { cancelOrder } from "../src/lib/api";

describe("cancelOrder", () => {
  it("calls cancel_order rpc with id and reason", async () => {
    await cancelOrder("o1", "out of stock");
    expect(supabase.rpc).toHaveBeenCalledWith("cancel_order", { p_order_id: "o1", p_reason: "out of stock" });
  });
  it("throws rpc error", async () => {
    supabase.rpc.mockResolvedValueOnce({ error: new Error("nope") });
    await expect(cancelOrder("o1")).rejects.toThrow("nope");
  });
});
