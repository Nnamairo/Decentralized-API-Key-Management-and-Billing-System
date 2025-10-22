# Decentralized API Key Management and Billing System

A comprehensive blockchain-based solution for managing API keys, tracking usage, and processing payments on the Stacks blockchain using Clarity smart contracts.

## Overview

This system provides a decentralized infrastructure for API key lifecycle management, usage metering, billing calculations, and payment processing. Built entirely on the Stacks blockchain, it ensures transparency, security, and immutability for all API access control and billing operations.

## Features

### API Key Management
- Secure generation and storage of API keys
- Key lifecycle management (activation, suspension, revocation)
- Owner-based access control
- Key metadata and status tracking

### Usage Tracking
- Real-time API call metering
- Customizable usage limits
- Usage period management
- Detailed usage statistics and reporting

### Billing Engine
- Flexible pricing plan configuration
- Automated billing calculations based on usage
- Support for tiered pricing models
- Invoice generation and tracking

### Payment Processing
- STX token-based payments
- Secure payment verification
- Payment history tracking
- Refund capabilities

## Architecture

The system consists of four independent smart contracts:

1. **api-key-registry**: Manages API key creation, storage, and lifecycle
2. **usage-tracker**: Tracks API usage metrics and enforces limits
3. **billing-engine**: Handles pricing plans and billing calculations
4. **payment-processor**: Processes payments and maintains payment records

## Smart Contracts

### api-key-registry.clar
Handles all API key-related operations including generation, retrieval, status updates, and revocation.

**Key Functions:**
- `generate-key`: Create a new API key for a principal
- `get-key-info`: Retrieve key information and status
- `update-key-status`: Activate or suspend a key
- `revoke-key`: Permanently revoke an API key

### usage-tracker.clar
Tracks and manages API usage metrics with configurable limits.

**Key Functions:**
- `record-usage`: Log API call usage for a key
- `get-usage-stats`: Retrieve current usage statistics
- `set-usage-limit`: Configure usage limits for a key
- `reset-usage-period`: Reset usage counters for a new billing period

### billing-engine.clar
Manages pricing plans and calculates billing amounts based on usage.

**Key Functions:**
- `set-pricing-plan`: Configure pricing model for a key
- `calculate-bill`: Compute billing amount based on usage
- `get-billing-info`: Retrieve current billing information
- `update-pricing-tier`: Modify pricing tier configuration

### payment-processor.clar
Handles payment processing, verification, and refunds in STX tokens.

**Key Functions:**
- `process-payment`: Process a payment for a billing period
- `get-payment-history`: Retrieve payment transaction records
- `verify-payment`: Confirm payment status
- `process-refund`: Issue refunds when applicable

## Prerequisites

- [Clarinet](https://github.com/hirosystems/clarinet) v2.0.0 or higher
- [Node.js](https://nodejs.org/) v18.0.0 or higher
- Git

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd Decentralized-API-Key-Management-and-Billing-System
```

2. Install dependencies:
```bash
npm install
```

3. Verify Clarinet installation:
```bash
clarinet --version
```

## Usage

### Running Tests

Execute the comprehensive test suite:
```bash
clarinet test
```

Run tests with verbose output:
```bash
npm test
```

### Contract Validation

Check contract syntax and validation:
```bash
clarinet check
```

### Local Console

Launch an interactive Clarity REPL:
```bash
clarinet console
```

### Deployment

Deploy to testnet:
```bash
clarinet deploy --testnet
```

Deploy to mainnet:
```bash
clarinet deploy --mainnet
```

## Development

### Project Structure
```
.
├── contracts/              # Clarity smart contracts
│   ├── api-key-registry.clar
│   ├── usage-tracker.clar
│   ├── billing-engine.clar
│   └── payment-processor.clar
├── tests/                  # Contract tests
│   ├── api-key-registry.test.ts
│   ├── usage-tracker.test.ts
│   ├── billing-engine.test.ts
│   └── payment-processor.test.ts
├── settings/               # Deployment configurations
├── Clarinet.toml          # Clarinet configuration
└── README.md              # This file
```

### Testing Strategy

Each contract includes comprehensive unit tests covering:
- All public function paths
- Error conditions and edge cases
- Access control validation
- Data integrity checks
- Gas optimization verification

### Code Quality Standards

- Follow Clarity naming conventions (kebab-case for functions)
- Use SCREAMING_SNAKE_CASE for constants
- Include comprehensive inline comments
- Implement proper error handling with meaningful error codes
- Ensure gas efficiency in all operations
- Maintain contract modularity and independence

## Error Codes

### api-key-registry (u100-u199)
- `u100`: Unauthorized access
- `u101`: Invalid key
- `u102`: Key already exists
- `u103`: Key not found
- `u104`: Invalid status

### usage-tracker (u200-u299)
- `u200`: Unauthorized access
- `u201`: Usage limit exceeded
- `u202`: Invalid usage data
- `u203`: Key not found
- `u204`: Invalid time period

### billing-engine (u300-u399)
- `u300`: Unauthorized access
- `u301`: Invalid pricing plan
- `u302`: Calculation error
- `u303`: No usage data
- `u304`: Invalid billing period

### payment-processor (u400-u499)
- `u400`: Unauthorized access
- `u401`: Insufficient balance
- `u402`: Payment failed
- `u403`: Invalid payment amount
- `u404`: Payment not found

## Security Considerations

- All contracts implement principal-based access control
- Usage limits prevent abuse and ensure fair resource allocation
- Payment verification ensures secure transaction processing
- Immutable blockchain storage provides audit trail
- No inter-contract dependencies prevent cascade failures

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues, questions, or contributions, please open an issue on the GitHub repository.

## Acknowledgments

Built with:
- [Stacks Blockchain](https://stacks.co)
- [Clarity Language](https://clarity-lang.org)
- [Clarinet](https://github.com/hirosystems/clarinet)
