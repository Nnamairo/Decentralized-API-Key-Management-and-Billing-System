import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const contractName = "billing-engine";

describe("Billing Engine Contract", () => {
  describe("Pricing Plans", () => {
    it("should set pricing plan", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(1));
      const { result } = simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(100)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("should retrieve billing info", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(2));
      simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(100)],
        wallet1
      );
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-billing-info",
        [keyId],
        wallet1
      );
      expect(result).toBeOk(expect.any(Object));
    });
  });
  
  describe("Bill Calculation", () => {
    it("should calculate bill correctly", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(10));
      simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(0)],
        wallet1
      );
      const { result } = simnet.callPublicFn(
        contractName,
        "calculate-bill",
        [keyId, Cl.uint(5000)],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(5000));
    });
    
    it("should enforce minimum charge", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(11));
      simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(500)],
        wallet1
      );
      const { result } = simnet.callPublicFn(
        contractName,
        "calculate-bill",
        [keyId, Cl.uint(100)],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(500));
    });
    
    it("should reject calculation by non-owner", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(12));
      simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(0)],
        wallet1
      );
      const { result } = simnet.callPublicFn(
        contractName,
        "calculate-bill",
        [keyId, Cl.uint(5000)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(300));
    });
  });
  
  describe("Billing Records", () => {
    it("should create billing records", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(20));
      simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(0)],
        wallet1
      );
      simnet.callPublicFn(
        contractName,
        "calculate-bill",
        [keyId, Cl.uint(5000)],
        wallet1
      );
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-billing-record",
        [keyId, Cl.uint(1)],
        wallet1
      );
      expect(result).toBeOk(expect.any(Object));
    });
    
    it("should track total periods", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(21));
      simnet.callPublicFn(
        contractName,
        "set-pricing-plan",
        [keyId, Cl.uint(1000), Cl.uint(0)],
        wallet1
      );
      simnet.callPublicFn(
        contractName,
        "calculate-bill",
        [keyId, Cl.uint(5000)],
        wallet1
      );
      simnet.callPublicFn(
        contractName,
        "calculate-bill",
        [keyId, Cl.uint(3000)],
        wallet1
      );
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-total-periods",
        [keyId],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(2));
    });
  });
});
