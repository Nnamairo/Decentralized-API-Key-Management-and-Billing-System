;; ============================================
;; Billing Engine Smart Contract
;; ============================================
;; Description: Manages pricing plans and calculates billing amounts
;;              based on API usage metrics.
;;
;; This contract provides flexible pricing configuration and automated
;; bill calculation on the Stacks blockchain.
;; ============================================

;; ============================================
;; Constants
;; ============================================

;; Error codes (range u300-u399 for billing-engine)
(define-constant ERR_UNAUTHORIZED (err u300))
(define-constant ERR_INVALID_PRICING_PLAN (err u301))
(define-constant ERR_CALCULATION_ERROR (err u302))
(define-constant ERR_NO_USAGE_DATA (err u303))
(define-constant ERR_INVALID_BILLING_PERIOD (err u304))

;; Default pricing (per 1000 calls in micro-STX)
(define-constant DEFAULT_PRICE_PER_UNIT u1000)

;; ============================================
;; Data Storage
;; ============================================

;; Stores pricing plans for each API key
(define-map pricing-plans
  { key-id: (buff 32) }
  {
    owner: principal,
    price-per-unit: uint,
    minimum-charge: uint,
    last-updated: uint
  }
)

;; Stores billing records for audit
(define-map billing-records
  { key-id: (buff 32), period-id: uint }
  {
    usage-count: uint,
    total-amount: uint,
    timestamp: uint
  }
)

;; Tracks billing period counter per key
(define-map period-counter
  { key-id: (buff 32) }
  { count: uint }
)

;; ============================================
;; Private Helper Functions
;; ============================================

;; Gets the current period count for a key
(define-private (get-period-count (key-id (buff 32)))
  (default-to u0 (get count (map-get? period-counter { key-id: key-id })))
)

;; Increments period counter
(define-private (increment-period-count (key-id (buff 32)))
  (let ((current (get-period-count key-id)))
    (let ((new-count (+ current u1)))
      (map-set period-counter { key-id: key-id } { count: new-count })
      new-count
    )
  )
)

;; ============================================
;; Public Functions
;; ============================================

;; Sets pricing plan for an API key
;; @param key-id: The API key identifier
;; @param price-per-unit: Price per 1000 API calls in micro-STX
;; @param minimum-charge: Minimum billing amount
;; @returns: (response bool uint)
(define-public (set-pricing-plan (key-id (buff 32)) (price-per-unit uint) (minimum-charge uint))
  (let
    (
      (owner tx-sender)
      (current-time stacks-block-height)
    )
    ;; Validate pricing
    (asserts! (> price-per-unit u0) ERR_INVALID_PRICING_PLAN)
    
    ;; Set pricing plan
    (map-set pricing-plans
      { key-id: key-id }
      {
        owner: owner,
        price-per-unit: price-per-unit,
        minimum-charge: minimum-charge,
        last-updated: current-time
      }
    )
    
    (ok true)
  )
)

;; Calculates bill for a given usage amount
;; @param key-id: The API key identifier
;; @param usage-count: Number of API calls made
;; @returns: (response uint uint) - Calculated bill amount or error
(define-public (calculate-bill (key-id (buff 32)) (usage-count uint))
  (let
    (
      (pricing (unwrap! (map-get? pricing-plans { key-id: key-id }) ERR_NO_USAGE_DATA))
    )
    ;; Verify caller is owner
    (asserts! (is-eq tx-sender (get owner pricing)) ERR_UNAUTHORIZED)
    
    ;; Validate usage
    (asserts! (> usage-count u0) ERR_NO_USAGE_DATA)
    
    ;; Calculate: (usage / 1000) * price-per-unit
    (let
      (
        (units (/ usage-count u1000))
        (calculated-amount (* units (get price-per-unit pricing)))
        (final-amount (if (< calculated-amount (get minimum-charge pricing))
                          (get minimum-charge pricing)
                          calculated-amount))
      )
      ;; Record billing
      (let ((period-id (increment-period-count key-id)))
        (map-set billing-records
          { key-id: key-id, period-id: period-id }
          {
            usage-count: usage-count,
            total-amount: final-amount,
            timestamp: stacks-block-height
          }
        )
      )
      
      (ok final-amount)
    )
  )
)

;; Retrieves billing information for a key
;; @param key-id: The API key identifier
;; @returns: (response {price-per-unit, minimum-charge} uint)
(define-read-only (get-billing-info (key-id (buff 32)))
  (match (map-get? pricing-plans { key-id: key-id })
    plan (ok {
      price-per-unit: (get price-per-unit plan),
      minimum-charge: (get minimum-charge plan)
    })
    ERR_NO_USAGE_DATA
  )
)

;; Retrieves a specific billing record
;; @param key-id: The API key identifier
;; @param period-id: The billing period ID
;; @returns: (response {usage-count, total-amount, timestamp} uint)
(define-read-only (get-billing-record (key-id (buff 32)) (period-id uint))
  (match (map-get? billing-records { key-id: key-id, period-id: period-id })
    record (ok record)
    ERR_INVALID_BILLING_PERIOD
  )
)

;; Gets total billing periods for a key
;; @param key-id: The API key identifier
;; @returns: (response uint uint)
(define-read-only (get-total-periods (key-id (buff 32)))
  (ok (get-period-count key-id))
)

;; title: billing-engine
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

