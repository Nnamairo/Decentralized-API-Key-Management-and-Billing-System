;; ============================================
;; Usage Tracker Smart Contract
;; ============================================
;; Description: Tracks and manages API usage metrics with configurable
;;              limits and billing period management.
;;
;; This contract provides a decentralized system for tracking API usage,
;; enforcing limits, and managing billing periods on the Stacks blockchain.
;; ============================================

;; ============================================
;; Constants
;; ============================================

;; Error codes (range u200-u299 for usage-tracker)
(define-constant ERR_UNAUTHORIZED (err u200))
(define-constant ERR_USAGE_LIMIT_EXCEEDED (err u201))
(define-constant ERR_INVALID_USAGE_DATA (err u202))
(define-constant ERR_KEY_NOT_FOUND (err u203))
(define-constant ERR_INVALID_TIME_PERIOD (err u204))

;; Default values
(define-constant DEFAULT_USAGE_LIMIT u1000000) ;; 1 million calls per period
(define-constant MIN_USAGE_AMOUNT u1)

;; ============================================
;; Data Storage
;; ============================================

;; Tracks usage data for each API key
;; Contains: current usage count, limit, period start, period end, last update
(define-map usage-data
  { key-id: (buff 32) }
  {
    owner: principal,
    usage-count: uint,
    usage-limit: uint,
    period-start: uint,
    period-end: uint,
    last-updated: uint
  }
)

;; Stores detailed usage logs for audit purposes (optional tracking)
;; Contains: timestamp and amount of usage
(define-map usage-logs
  { key-id: (buff 32), log-id: uint }
  {
    timestamp: uint,
    usage-amount: uint
  }
)

;; Tracks the number of logs per key for sequential log IDs
(define-map log-counter
  { key-id: (buff 32) }
  { count: uint }
)

;; ============================================
;; Private Helper Functions
;; ============================================

;; Gets the current log count for a key
;; @param key-id: The API key identifier
;; @returns: The current log count (0 if none exist)
(define-private (get-log-count (key-id (buff 32)))
  (default-to u0 (get count (map-get? log-counter { key-id: key-id })))
)

;; Increments and returns the next log ID for a key
;; @param key-id: The API key identifier
;; @returns: The new log ID
(define-private (increment-log-count (key-id (buff 32)))
  (let ((current-count (get-log-count key-id)))
    (let ((new-count (+ current-count u1)))
      (map-set log-counter { key-id: key-id } { count: new-count })
      new-count
    )
  )
)

;; Checks if a usage period has expired
;; @param period-end: The end time of the period
;; @returns: true if period has ended, false otherwise
(define-private (is-period-expired (period-end uint))
  (>= stacks-block-height period-end)
)

;; Calculates the default period end (current time + 4320 blocks, ~30 days)
;; @returns: The calculated period end block height
(define-private (calculate-period-end)
  (+ stacks-block-height u4320) ;; Approximately 30 days
)

;; ============================================
;; Public Functions
;; ============================================

;; Initializes usage tracking for an API key
;; Must be called by the key owner before recording usage
;; @param key-id: The API key identifier
;; @param usage-limit: The maximum usage allowed per period (0 for default)
;; @returns: (response bool uint) - true if successful or error code
(define-public (initialize-usage-tracking (key-id (buff 32)) (usage-limit uint))
  (let
    (
      (owner tx-sender)
      (current-time stacks-block-height)
      (limit (if (is-eq usage-limit u0) DEFAULT_USAGE_LIMIT usage-limit))
      (period-end (calculate-period-end))
    )
    ;; Check if already initialized
    (asserts! (is-none (map-get? usage-data { key-id: key-id })) ERR_KEY_NOT_FOUND)
    
    ;; Initialize usage data
    (map-set usage-data
      { key-id: key-id }
      {
        owner: owner,
        usage-count: u0,
        usage-limit: limit,
        period-start: current-time,
        period-end: period-end,
        last-updated: current-time
      }
    )
    
    (ok true)
  )
)

;; Records API usage for a key
;; Checks limits and updates usage counters
;; @param key-id: The API key identifier
;; @param usage-amount: The amount of usage to record (number of calls)
;; @returns: (response bool uint) - true if successful or error code
(define-public (record-usage (key-id (buff 32)) (usage-amount uint))
  (let
    (
      (usage-info (unwrap! (map-get? usage-data { key-id: key-id }) ERR_KEY_NOT_FOUND))
      (current-time stacks-block-height)
    )
    ;; Verify caller is the key owner
    (asserts! (is-eq tx-sender (get owner usage-info)) ERR_UNAUTHORIZED)
    
    ;; Validate usage amount
    (asserts! (>= usage-amount MIN_USAGE_AMOUNT) ERR_INVALID_USAGE_DATA)
    
    ;; Check if period has expired - if so, reset to new period
    (let
      (
        (current-count (if (is-period-expired (get period-end usage-info)) u0 (get usage-count usage-info)))
        (new-count (+ current-count usage-amount))
        (period-start (if (is-period-expired (get period-end usage-info)) current-time (get period-start usage-info)))
        (period-end (if (is-period-expired (get period-end usage-info)) (calculate-period-end) (get period-end usage-info)))
      )
      ;; Check usage limit
      (asserts! (<= new-count (get usage-limit usage-info)) ERR_USAGE_LIMIT_EXCEEDED)
      
      ;; Update usage data
      (map-set usage-data
        { key-id: key-id }
        (merge usage-info {
          usage-count: new-count,
          period-start: period-start,
          period-end: period-end,
          last-updated: current-time
        })
      )
      
      ;; Log the usage
      (let ((log-id (increment-log-count key-id)))
        (map-set usage-logs
          { key-id: key-id, log-id: log-id }
          {
            timestamp: current-time,
            usage-amount: usage-amount
          }
        )
      )
      
      (ok true)
    )
  )
)

;; Retrieves current usage statistics for a key
;; @param key-id: The API key identifier
;; @returns: (response {usage-count, usage-limit, period-start, period-end} uint) or error
(define-read-only (get-usage-stats (key-id (buff 32)))
  (match (map-get? usage-data { key-id: key-id })
    usage-info (ok {
      usage-count: (get usage-count usage-info),
      usage-limit: (get usage-limit usage-info),
      period-start: (get period-start usage-info),
      period-end: (get period-end usage-info),
      remaining: (- (get usage-limit usage-info) (get usage-count usage-info))
    })
    ERR_KEY_NOT_FOUND
  )
)

;; Sets or updates the usage limit for a key
;; Only the key owner can set the limit
;; @param key-id: The API key identifier
;; @param new-limit: The new usage limit
;; @returns: (response bool uint) - true if successful or error code
(define-public (set-usage-limit (key-id (buff 32)) (new-limit uint))
  (let
    (
      (usage-info (unwrap! (map-get? usage-data { key-id: key-id }) ERR_KEY_NOT_FOUND))
      (current-time stacks-block-height)
    )
    ;; Verify caller is the key owner
    (asserts! (is-eq tx-sender (get owner usage-info)) ERR_UNAUTHORIZED)
    
    ;; Validate new limit
    (asserts! (> new-limit u0) ERR_INVALID_USAGE_DATA)
    
    ;; Update usage limit
    (map-set usage-data
      { key-id: key-id }
      (merge usage-info {
        usage-limit: new-limit,
        last-updated: current-time
      })
    )
    
    (ok true)
  )
)

;; Manually resets the usage period for a key
;; Creates a new billing period starting from current time
;; Only the key owner can reset the period
;; @param key-id: The API key identifier
;; @returns: (response bool uint) - true if successful or error code
(define-public (reset-usage-period (key-id (buff 32)))
  (let
    (
      (usage-info (unwrap! (map-get? usage-data { key-id: key-id }) ERR_KEY_NOT_FOUND))
      (current-time stacks-block-height)
      (new-period-end (calculate-period-end))
    )
    ;; Verify caller is the key owner
    (asserts! (is-eq tx-sender (get owner usage-info)) ERR_UNAUTHORIZED)
    
    ;; Reset usage count and period
    (map-set usage-data
      { key-id: key-id }
      (merge usage-info {
        usage-count: u0,
        period-start: current-time,
        period-end: new-period-end,
        last-updated: current-time
      })
    )
    
    (ok true)
  )
)

;; Checks if a key has remaining usage in current period
;; @param key-id: The API key identifier
;; @returns: (response bool uint) - true if usage available, false otherwise, or error
(define-read-only (has-usage-remaining (key-id (buff 32)))
  (match (map-get? usage-data { key-id: key-id })
    usage-info (ok (< (get usage-count usage-info) (get usage-limit usage-info)))
    ERR_KEY_NOT_FOUND
  )
)

;; Retrieves a specific usage log entry
;; @param key-id: The API key identifier
;; @param log-id: The log entry ID
;; @returns: (response {timestamp, usage-amount} uint) or error
(define-read-only (get-usage-log (key-id (buff 32)) (log-id uint))
  (match (map-get? usage-logs { key-id: key-id, log-id: log-id })
    log-entry (ok log-entry)
    ERR_KEY_NOT_FOUND
  )
)

;; Gets the total number of usage log entries for a key
;; @param key-id: The API key identifier
;; @returns: (response uint uint) - The number of log entries
(define-read-only (get-total-logs (key-id (buff 32)))
  (ok (get-log-count key-id))
)

;; title: usage-tracker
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

