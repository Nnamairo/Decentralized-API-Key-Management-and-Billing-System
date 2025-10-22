import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;

const contractName = "usage-tracker";
const testKeyId = Cl.buffer(new Uint8Array(32).fill(1));
const testKeyId2 = Cl.buffer(new Uint8Array(32).fill(2));

/**
 * Usage Tracker Test Suite
 */

describe("Usage Tracker Contract", () => {
  
  describe("Initialization", () => {
    it("should initialize usage tracking with default limit", () => {
      const { result } = simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [testKeyId, Cl.uint(0)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("should initialize with custom limit", () => {
      const customLimit = Cl.uint(5000);
      const { result } = simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [testKeyId2, customLimit],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
      
      const { result: stats } = simnet.callReadOnlyFn(
        contractName,
        "get-usage-stats",
        [testKeyId2],
        wallet1
      );
      expect(stats).toBeOk(expect.any(Object));
    });
  });
  
  describe("Usage Recording", () => {
    it("should record usage successfully", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(10));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(1000)],
        wallet1
      );
      
      const { result } = simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(10)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("should reject usage recording by non-owner", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(11));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(1000)],
        wallet1
      );
      
      const { result } = simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(10)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR_UNAUTHORIZED
    });
    
    it("should enforce usage limits", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(12));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      // Record usage up to limit
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(50)],
        wallet1
      );
      
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(50)],
        wallet1
      );
      
      // Try to exceed limit
      const { result } = simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(1)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(201)); // ERR_USAGE_LIMIT_EXCEEDED
    });
  });
  
  describe("Usage Statistics", () => {
    it("should return correct usage stats", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(20));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(1000)],
        wallet1
      );
      
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-usage-stats",
        [keyId],
        wallet1
      );
      expect(result).toBeOk(expect.any(Object));
    });
    
    it("should check usage remaining correctly", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(21));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      const { result: before } = simnet.callReadOnlyFn(
        contractName,
        "has-usage-remaining",
        [keyId],
        wallet1
      );
      expect(before).toBeOk(Cl.bool(true));
      
      // Use up all quota
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      const { result: after } = simnet.callReadOnlyFn(
        contractName,
        "has-usage-remaining",
        [keyId],
        wallet1
      );
      expect(after).toBeOk(Cl.bool(false));
    });
  });
  
  describe("Limit Management", () => {
    it("should allow owner to update limit", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(30));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      const { result } = simnet.callPublicFn(
        contractName,
        "set-usage-limit",
        [keyId, Cl.uint(200)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("should reject limit update by non-owner", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(31));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      const { result } = simnet.callPublicFn(
        contractName,
        "set-usage-limit",
        [keyId, Cl.uint(200)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR_UNAUTHORIZED
    });
  });
  
  describe("Period Reset", () => {
    it("should allow owner to reset usage period", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(40));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(100)],
        wallet1
      );
      
      // Use some quota
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(50)],
        wallet1
      );
      
      // Reset period
      const { result } = simnet.callPublicFn(
        contractName,
        "reset-usage-period",
        [keyId],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
      
      // Should have full quota again
      const { result: hasRemaining } = simnet.callReadOnlyFn(
        contractName,
        "has-usage-remaining",
        [keyId],
        wallet1
      );
      expect(hasRemaining).toBeOk(Cl.bool(true));
    });
  });
  
  describe("Usage Logs", () => {
    it("should create usage logs", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(50));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(1000)],
        wallet1
      );
      
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(10)],
        wallet1
      );
      
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-usage-log",
        [keyId, Cl.uint(1)],
        wallet1
      );
      expect(result).toBeOk(expect.any(Object));
    });
    
    it("should track total logs", () => {
      const keyId = Cl.buffer(new Uint8Array(32).fill(51));
      
      simnet.callPublicFn(
        contractName,
        "initialize-usage-tracking",
        [keyId, Cl.uint(1000)],
        wallet1
      );
      
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(10)],
        wallet1
      );
      
      simnet.callPublicFn(
        contractName,
        "record-usage",
        [keyId, Cl.uint(20)],
        wallet1
      );
      
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-total-logs",
        [keyId],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(2));
    });
  });
});
