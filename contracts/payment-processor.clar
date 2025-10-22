;; ============================================
;; Payment Processor Smart Contract
;; ============================================
;; Description: Handles payment processing, verification, and refunds in STX tokens.
;;
;; This contract provides secure payment processing with transaction history
;; tracking on the Stacks blockchain.
;; ============================================

;; ============================================
;; Constants
;; ============================================

;; Error codes (range u400-u499 for payment-processor)
(define-constant ERR_UNAUTHORIZED (err u400))
(define-constant ERR_INSUFFICIENT_BALANCE (err u401))
(define-constant ERR_PAYMENT_FAILED (err u402))
(define-constant ERR_INVALID_PAYMENT_AMOUNT (err u403))
(define-constant ERR_PAYMENT_NOT_FOUND (err u404))

;; ============================================
;; Data Storage
;; ============================================

;; Stores payment records
(define-map payment-records
  { payment-id: uint }
  {
    payer: principal,
    recipient: principal,
    amount: uint,
    key-id: (buff 32),
    timestamp: uint,
    status: (string-ascii 20)
  }
)

;; Tracks payment counter for sequential IDs
(define-data-var payment-counter uint u0)

;; ============================================
;; Private Helper Functions
;; ============================================

;; Gets and increments payment counter
(define-private (get-next-payment-id)
  (let ((current (var-get payment-counter)))
    (let ((next-id (+ current u1)))
      (var-set payment-counter next-id)
      next-id
    )
  )
)

;; ============================================
;; Public Functions
;; ============================================

;; Processes a payment for API usage
;; @param key-id: The API key being paid for
;; @param amount: Payment amount in micro-STX
;; @param recipient: Address to receive payment
;; @returns: (response uint uint) - Payment ID or error
(define-public (process-payment (key-id (buff 32)) (amount uint) (recipient principal))
  (let
    (
      (payer tx-sender)
      (payment-id (get-next-payment-id))
      (current-time stacks-block-height)
    )
    ;; Validate amount
    (asserts! (> amount u0) ERR_INVALID_PAYMENT_AMOUNT)
    
    ;; Process STX transfer
    (match (stx-transfer? amount payer recipient)
      success
        (begin
          ;; Record payment
          (map-set payment-records
            { payment-id: payment-id }
            {
              payer: payer,
              recipient: recipient,
              amount: amount,
              key-id: key-id,
              timestamp: current-time,
              status: "completed"
            }
          )
          (ok payment-id)
        )
      error ERR_PAYMENT_FAILED
    )
  )
)

;; Retrieves payment history for a key
;; @param payment-id: The payment ID
;; @returns: (response {payer, recipient, amount, timestamp, status} uint)
(define-read-only (get-payment-history (payment-id uint))
  (match (map-get? payment-records { payment-id: payment-id })
    record (ok record)
    ERR_PAYMENT_NOT_FOUND
  )
)

;; Verifies if a payment was completed
;; @param payment-id: The payment ID
;; @returns: (response bool uint)
(define-read-only (verify-payment (payment-id uint))
  (match (map-get? payment-records { payment-id: payment-id })
    record (ok (is-eq (get status record) "completed"))
    ERR_PAYMENT_NOT_FOUND
  )
)

;; Gets total payment count
;; @returns: (response uint uint)
(define-read-only (get-total-payments)
  (ok (var-get payment-counter))
)

;; Processes a refund (recipient sends back to payer)
;; @param payment-id: The payment to refund
;; @returns: (response bool uint)
(define-public (process-refund (payment-id uint))
  (let
    (
      (payment (unwrap! (map-get? payment-records { payment-id: payment-id }) ERR_PAYMENT_NOT_FOUND))
    )
    ;; Only recipient can refund
    (asserts! (is-eq tx-sender (get recipient payment)) ERR_UNAUTHORIZED)
    
    ;; Must be completed status
    (asserts! (is-eq (get status payment) "completed") ERR_PAYMENT_FAILED)
    
    ;; Process refund transfer
    (match (stx-transfer? (get amount payment) tx-sender (get payer payment))
      success
        (begin
          ;; Update status
          (map-set payment-records
            { payment-id: payment-id }
            (merge payment { status: "refunded" })
          )
          (ok true)
        )
      error ERR_PAYMENT_FAILED
    )
  )
)

;; title: payment-processor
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

