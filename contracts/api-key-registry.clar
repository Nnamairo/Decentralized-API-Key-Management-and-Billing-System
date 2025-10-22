;; ============================================
;; API Key Registry Smart Contract
;; ============================================
;; Description: Manages the complete lifecycle of API keys including
;;              generation, storage, status updates, and revocation.
;;
;; This contract provides a secure, decentralized system for managing
;; API keys on the Stacks blockchain with owner-based access control.
;; ============================================

;; ============================================
;; Constants
;; ============================================

;; Contract owner for administrative functions
(define-constant CONTRACT_OWNER tx-sender)

;; Key status constants
(define-constant STATUS_ACTIVE "active")
(define-constant STATUS_SUSPENDED "suspended")
(define-constant STATUS_REVOKED "revoked")

;; Error codes (range u100-u199 for api-key-registry)
(define-constant ERR_UNAUTHORIZED (err u100))
(define-constant ERR_INVALID_KEY (err u101))
(define-constant ERR_KEY_EXISTS (err u102))
(define-constant ERR_KEY_NOT_FOUND (err u103))
(define-constant ERR_INVALID_STATUS (err u104))
(define-constant ERR_KEY_REVOKED (err u105))

;; ============================================
;; Data Storage
;; ============================================

;; Stores API key information indexed by key ID (hash of owner + nonce)
;; Each key contains: owner principal, status, creation time, and last modified time
(define-map api-keys
  { key-id: (buff 32) }
  {
    owner: principal,
    status: (string-ascii 20),
    created-at: uint,
    modified-at: uint
  }
)

;; Tracks the number of keys created by each principal
;; Used for generating unique key IDs via nonce
(define-map key-nonce
  { owner: principal }
  { nonce: uint }
)

;; ============================================
;; Private Helper Functions
;; ============================================

;; Generates a unique key ID by hashing the owner principal and nonce
;; This ensures each key is uniquely identifiable and deterministic
;; @param owner: The principal who owns the key
;; @param nonce: A unique number for this owner
;; @returns: A 32-byte buffer representing the unique key ID
(define-private (generate-key-id (owner principal) (nonce uint))
  (sha256 (concat
    (unwrap-panic (to-consensus-buff? owner))
    (unwrap-panic (to-consensus-buff? nonce))
  ))
)

;; Retrieves the current nonce for a principal
;; If no nonce exists, returns 0
;; @param owner: The principal to get the nonce for
;; @returns: The current nonce value
(define-private (get-nonce (owner principal))
  (default-to u0 (get nonce (map-get? key-nonce { owner: owner })))
)

;; Increments and returns the next nonce for a principal
;; This ensures each key generation gets a unique nonce
;; @param owner: The principal to increment the nonce for
;; @returns: The new nonce value
(define-private (increment-nonce (owner principal))
  (let ((current-nonce (get-nonce owner)))
    (let ((new-nonce (+ current-nonce u1)))
      (map-set key-nonce { owner: owner } { nonce: new-nonce })
      new-nonce
    )
  )
)

;; Validates if a status string is one of the allowed values
;; @param status: The status string to validate
;; @returns: true if valid, false otherwise
(define-private (is-valid-status (status (string-ascii 20)))
  (or
    (is-eq status STATUS_ACTIVE)
    (or
      (is-eq status STATUS_SUSPENDED)
      (is-eq status STATUS_REVOKED)
    )
  )
)

;; ============================================
;; Public Functions
;; ============================================

;; Generates a new API key for the transaction sender
;; Creates a unique key ID and stores it with active status
;; @returns: (response (buff 32) uint) - The generated key ID or error code
(define-public (generate-key)
  (let
    (
      (owner tx-sender)
      (nonce (increment-nonce tx-sender))
      (key-id (generate-key-id tx-sender nonce))
      (current-time stacks-block-height)
    )
    ;; Check if key already exists (should never happen with unique nonce)
    (asserts! (is-none (map-get? api-keys { key-id: key-id })) ERR_KEY_EXISTS)
    
    ;; Store the new key with active status
    (map-set api-keys
      { key-id: key-id }
      {
        owner: owner,
        status: STATUS_ACTIVE,
        created-at: current-time,
        modified-at: current-time
      }
    )
    
    ;; Return the generated key ID
    (ok key-id)
  )
)

;; Retrieves information about a specific API key
;; @param key-id: The unique identifier of the key
;; @returns: (response {owner, status, created-at, modified-at} uint) or error
(define-read-only (get-key-info (key-id (buff 32)))
  (match (map-get? api-keys { key-id: key-id })
    key-data (ok key-data)
    ERR_KEY_NOT_FOUND
  )
)

;; Updates the status of an API key (active or suspended)
;; Only the key owner can update the status
;; Revoked keys cannot be modified
;; @param key-id: The unique identifier of the key
;; @param new-status: The new status to set (must be "active" or "suspended")
;; @returns: (response bool uint) - true if successful or error code
(define-public (update-key-status (key-id (buff 32)) (new-status (string-ascii 20)))
  (let
    (
      (key-data (unwrap! (map-get? api-keys { key-id: key-id }) ERR_KEY_NOT_FOUND))
      (current-time stacks-block-height)
    )
    ;; Verify the caller is the key owner
    (asserts! (is-eq tx-sender (get owner key-data)) ERR_UNAUTHORIZED)
    
    ;; Verify the key is not already revoked
    (asserts! (not (is-eq (get status key-data) STATUS_REVOKED)) ERR_KEY_REVOKED)
    
    ;; Validate the new status (cannot set to revoked via this function)
    (asserts! (or (is-eq new-status STATUS_ACTIVE) (is-eq new-status STATUS_SUSPENDED)) ERR_INVALID_STATUS)
    
    ;; Update the key status
    (map-set api-keys
      { key-id: key-id }
      (merge key-data {
        status: new-status,
        modified-at: current-time
      })
    )
    
    (ok true)
  )
)

;; Permanently revokes an API key
;; Only the key owner can revoke their key
;; Revocation is irreversible
;; @param key-id: The unique identifier of the key to revoke
;; @returns: (response bool uint) - true if successful or error code
(define-public (revoke-key (key-id (buff 32)))
  (let
    (
      (key-data (unwrap! (map-get? api-keys { key-id: key-id }) ERR_KEY_NOT_FOUND))
      (current-time stacks-block-height)
    )
    ;; Verify the caller is the key owner
    (asserts! (is-eq tx-sender (get owner key-data)) ERR_UNAUTHORIZED)
    
    ;; Verify the key is not already revoked
    (asserts! (not (is-eq (get status key-data) STATUS_REVOKED)) ERR_KEY_REVOKED)
    
    ;; Set key status to revoked
    (map-set api-keys
      { key-id: key-id }
      (merge key-data {
        status: STATUS_REVOKED,
        modified-at: current-time
      })
    )
    
    (ok true)
  )
)

;; Checks if an API key is currently active
;; @param key-id: The unique identifier of the key
;; @returns: (response bool uint) - true if active, false otherwise, or error
(define-read-only (is-key-active (key-id (buff 32)))
  (match (map-get? api-keys { key-id: key-id })
    key-data (ok (is-eq (get status key-data) STATUS_ACTIVE))
    ERR_KEY_NOT_FOUND
  )
)

;; Gets the total number of keys generated by a principal
;; @param owner: The principal to check
;; @returns: (response uint uint) - The number of keys or 0
(define-read-only (get-key-count (owner principal))
  (ok (get-nonce owner))
)

;; title: api-key-registry
;; version:
;; summary:
;; description:

;; traits
;;

;; token definitions
;;

;; constants
;;

;; data vars
;;

;; data maps
;;

;; public functions
;;

;; read only functions
;;

;; private functions
;;

