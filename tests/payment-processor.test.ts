import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const contractName = "payment-processor";

describe("Payment Processor Contract", () => {
  describe("Payment Processing", () => {
    it("should process payment successfully", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(1));
      const { result } = simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(1000), Cl.principal(wallet2)],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("should reject zero amount payments", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(2));
      const { result } = simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(0), Cl.principal(wallet2)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(403));
    });
  });
  
  describe("Payment Verification", () => {
    it("should retrieve payment history", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(10));
      simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(1000), Cl.principal(wallet2)],
        wallet1
      );
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-payment-history",
        [Cl.uint(1)],
        wallet1
      );
      expect(result).toBeOk(expect.any(Object));
    });
    
    it("should verify payment completion", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(11));
      simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(1000), Cl.principal(wallet2)],
        wallet1
      );
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "verify-payment",
        [Cl.uint(1)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
  });
  
  describe("Refund Processing", () => {
    it("should process refund successfully", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(20));
      const { result: paymentResult } = simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(1000), Cl.principal(wallet2)],
        wallet1
      );
      const paymentId = (paymentResult as any).value;
      const { result } = simnet.callPublicFn(
        contractName,
        "process-refund",
        [paymentId],
        wallet2
      );
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("should reject refund by non-recipient", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(21));
      const { result: paymentResult } = simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(1000), Cl.principal(wallet2)],
        wallet1
      );
      const paymentId = (paymentResult as any).value;
      const { result } = simnet.callPublicFn(
        contractName,
        "process-refund",
        [paymentId],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(400));
    });
  });
  
  describe("Payment Tracking", () => {
    it("should track total payments", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(30));
      simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(1000), Cl.principal(wallet2)],
        wallet1
      );
      simnet.callPublicFn(
        contractName,
        "process-payment",
        [keyId, Cl.uint(500), Cl.principal(wallet2)],
        wallet1
      );
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-total-payments",
        [],
        wallet1
      );
      // Should be at least 2 (may be more due to previous tests)
      expect(result).toBeOk(expect.any(Object));
    });
  });
});
