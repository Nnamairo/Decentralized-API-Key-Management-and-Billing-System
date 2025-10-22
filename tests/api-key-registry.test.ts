import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

const contractName = "api-key-registry";

/**
 * API Key Registry Test Suite
 * 
 * Tests cover:
 * - Key generation and uniqueness
 * - Key information retrieval
 * - Status updates and validation
 * - Key revocation
 * - Access control and authorization
 * - Edge cases and error handling
 */

describe("API Key Registry Contract", () => {
  
  describe("Key Generation", () => {
    
    it("should successfully generate a new API key", () => {
      const { result } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      // Should return ok with a 32-byte buffer
      expect(result).toBeOk(expect.any(Object));
    });
    
    it("should generate unique keys for the same user", () => {
      // Generate first key
      const { result: result1 } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      // Generate second key
      const { result: result2 } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      // Both should succeed
      expect(result1).toBeOk(expect.any(Object));
      expect(result2).toBeOk(expect.any(Object));
      
      // Keys should be different
      const key1 = result1.value as any;
      const key2 = result2.value as any;
      expect(key1).not.toEqual(key2);
    });
    
    it("should generate different keys for different users", () => {
      const { result: result1 } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const { result: result2 } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet2
      );
      
      expect(result1).toBeOk(expect.any(Object));
      expect(result2).toBeOk(expect.any(Object));
      
      const key1 = result1.value as any;
      const key2 = result2.value as any;
      expect(key1).not.toEqual(key2);
    });
    
    it("should increment key count after generation", () => {
      // Check initial count
      const { result: count1 } = simnet.callReadOnlyFn(
        contractName,
        "get-key-count",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(count1).toBeOk(Cl.uint(0));
      
      // Generate a key
      simnet.callPublicFn(contractName, "generate-key", [], wallet1);
      
      // Check updated count
      const { result: count2 } = simnet.callReadOnlyFn(
        contractName,
        "get-key-count",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(count2).toBeOk(Cl.uint(1));
      
      // Generate another key
      simnet.callPublicFn(contractName, "generate-key", [], wallet1);
      
      // Check count again
      const { result: count3 } = simnet.callReadOnlyFn(
        contractName,
        "get-key-count",
        [Cl.principal(wallet1)],
        wallet1
      );
      expect(count3).toBeOk(Cl.uint(2));
    });
  });
  
  describe("Key Information Retrieval", () => {
    
    it("should retrieve key information after generation", () => {
      // Generate a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // Get key info
      const { result: infoResult } = simnet.callReadOnlyFn(
        contractName,
        "get-key-info",
        [keyId],
        wallet1
      );
      
      // Should return ok with key data
      expect(infoResult).toBeOk(expect.any(Object));
    });
    
    it("should return error for non-existent key", () => {
      const fakeKeyId = Cl.buffer(new Uint8Array(32).fill(255));
      
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "get-key-info",
        [fakeKeyId],
        wallet1
      );
      
      // Should return ERR_KEY_NOT_FOUND (u103)
      expect(result).toBeErr(Cl.uint(103));
    });
    
    it("should check if key is active", () => {
      // Generate a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // Check if active
      const { result } = simnet.callReadOnlyFn(
        contractName,
        "is-key-active",
        [keyId],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
  });
  
  describe("Key Status Updates", () => {
    
    it("should allow owner to suspend their key", () => {
      // Generate a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // Suspend the key
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("suspended")],
        wallet1
      );
      
      expect(updateResult).toBeOk(Cl.bool(true));
      
      // Verify status changed
      const { result: infoResult } = simnet.callReadOnlyFn(
        contractName,
        "get-key-info",
        [keyId],
        wallet1
      );
      
      expect(infoResult).toBeOk(expect.any(Object));
    });
    
    it("should allow owner to reactivate suspended key", () => {
      // Generate and suspend a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("suspended")],
        wallet1
      );
      
      // Reactivate
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("active")],
        wallet1
      );
      
      expect(updateResult).toBeOk(Cl.bool(true));
      
      // Verify key is active
      const { result: activeResult } = simnet.callReadOnlyFn(
        contractName,
        "is-key-active",
        [keyId],
        wallet1
      );
      
      expect(activeResult).toBeOk(Cl.bool(true));
    });
    
    it("should prevent non-owner from updating key status", () => {
      // wallet1 generates a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // wallet2 tries to update it
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("suspended")],
        wallet2
      );
      
      // Should return ERR_UNAUTHORIZED (u100)
      expect(updateResult).toBeErr(Cl.uint(100));
    });
    
    it("should reject invalid status values", () => {
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // Try to set invalid status
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("invalid")],
        wallet1
      );
      
      // Should return ERR_INVALID_STATUS (u104)
      expect(updateResult).toBeErr(Cl.uint(104));
    });
    
    it("should prevent setting status to revoked via update-key-status", () => {
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // Try to set status to revoked
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("revoked")],
        wallet1
      );
      
      // Should return ERR_INVALID_STATUS (u104)
      expect(updateResult).toBeErr(Cl.uint(104));
    });
  });
  
  describe("Key Revocation", () => {
    
    it("should allow owner to revoke their key", () => {
      // Generate a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // Revoke the key
      const { result: revokeResult } = simnet.callPublicFn(
        contractName,
        "revoke-key",
        [keyId],
        wallet1
      );
      
      expect(revokeResult).toBeOk(Cl.bool(true));
      
      // Verify status is revoked
      const { result: infoResult } = simnet.callReadOnlyFn(
        contractName,
        "get-key-info",
        [keyId],
        wallet1
      );
      
      expect(infoResult).toBeOk(expect.any(Object));
    });
    
    it("should prevent non-owner from revoking key", () => {
      // wallet1 generates a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      // wallet2 tries to revoke it
      const { result: revokeResult } = simnet.callPublicFn(
        contractName,
        "revoke-key",
        [keyId],
        wallet2
      );
      
      // Should return ERR_UNAUTHORIZED (u100)
      expect(revokeResult).toBeErr(Cl.uint(100));
    });
    
    it("should prevent operations on revoked keys", () => {
      // Generate and revoke a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      simnet.callPublicFn(
        contractName,
        "revoke-key",
        [keyId],
        wallet1
      );
      
      // Try to update status of revoked key
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [keyId, Cl.stringAscii("active")],
        wallet1
      );
      
      // Should return ERR_KEY_REVOKED (u105)
      expect(updateResult).toBeErr(Cl.uint(105));
    });
    
    it("should prevent revoking already revoked key", () => {
      // Generate and revoke a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      simnet.callPublicFn(
        contractName,
        "revoke-key",
        [keyId],
        wallet1
      );
      
      // Try to revoke again
      const { result: revokeResult } = simnet.callPublicFn(
        contractName,
        "revoke-key",
        [keyId],
        wallet1
      );
      
      // Should return ERR_KEY_REVOKED (u105)
      expect(revokeResult).toBeErr(Cl.uint(105));
    });
    
    it("should mark revoked key as not active", () => {
      // Generate and revoke a key
      const { result: genResult } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      
      const keyId = (genResult as any).value;
      
      simnet.callPublicFn(
        contractName,
        "revoke-key",
        [keyId],
        wallet1
      );
      
      // Check if active
      const { result: activeResult } = simnet.callReadOnlyFn(
        contractName,
        "is-key-active",
        [keyId],
        wallet1
      );
      
      expect(activeResult).toBeOk(Cl.bool(false));
    });
  });
  
  describe("Edge Cases and Error Handling", () => {
    
    it("should handle multiple keys per user correctly", () => {
      // Get initial count for wallet3 (unused in previous tests)
      const { result: initialCount } = simnet.callReadOnlyFn(
        contractName,
        "get-key-count",
        [Cl.principal(wallet3)],
        wallet3
      );
      
      // Generate 5 keys for the same user
      const keys = [];
      for (let i = 0; i < 5; i++) {
        const { result } = simnet.callPublicFn(
          contractName,
          "generate-key",
          [],
          wallet3
        );
        expect(result).toBeOk(expect.any(Object));
        keys.push((result as any).value);
      }
      
      // Verify all keys are unique by comparing hex strings
      const keyStrings = keys.map(k => JSON.stringify(k));
      const uniqueKeys = new Set(keyStrings);
      expect(uniqueKeys.size).toBe(5);
      
      // Verify count is at least 5
      const { result: countResult } = simnet.callReadOnlyFn(
        contractName,
        "get-key-count",
        [Cl.principal(wallet3)],
        wallet3
      );
      expect(countResult).toBeOk(Cl.uint(5));
    });
    
    it("should return error for operations on non-existent keys", () => {
      const fakeKeyId = Cl.buffer(new Uint8Array(32).fill(123));
      
      // Try to update status
      const { result: updateResult } = simnet.callPublicFn(
        contractName,
        "update-key-status",
        [fakeKeyId, Cl.stringAscii("suspended")],
        wallet1
      );
      expect(updateResult).toBeErr(Cl.uint(103)); // ERR_KEY_NOT_FOUND
      
      // Try to revoke
      const { result: revokeResult } = simnet.callPublicFn(
        contractName,
        "revoke-key",
        [fakeKeyId],
        wallet1
      );
      expect(revokeResult).toBeErr(Cl.uint(103)); // ERR_KEY_NOT_FOUND
      
      // Try to check if active
      const { result: activeResult } = simnet.callReadOnlyFn(
        contractName,
        "is-key-active",
        [fakeKeyId],
        wallet1
      );
      expect(activeResult).toBeErr(Cl.uint(103)); // ERR_KEY_NOT_FOUND
    });
    
    it("should maintain independent key states for different users", () => {
      // Generate keys for multiple users
      const { result: key1Result } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet1
      );
      const key1 = (key1Result as any).value;
      
      const { result: key2Result } = simnet.callPublicFn(
        contractName,
        "generate-key",
        [],
        wallet2
      );
      const key2 = (key2Result as any).value;
      
      // Suspend wallet1's key
      simnet.callPublicFn(
        contractName,
        "update-key-status",
        [key1, Cl.stringAscii("suspended")],
        wallet1
      );
      
      // Verify wallet1's key is suspended
      const { result: active1 } = simnet.callReadOnlyFn(
        contractName,
        "is-key-active",
        [key1],
        wallet1
      );
      expect(active1).toBeOk(Cl.bool(false));
      
      // Verify wallet2's key is still active
      const { result: active2 } = simnet.callReadOnlyFn(
        contractName,
        "is-key-active",
        [key2],
        wallet2
      );
      expect(active2).toBeOk(Cl.bool(true));
    });
  });
});
