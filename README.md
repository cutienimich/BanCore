# Customer Data Wrapper for Legacy Banking System

A production-grade Node.js/Express REST API that acts as a translation layer between modern applications and a legacy core banking system.

---

## Architecture

```
Mobile / Web App
       ↓  REST JSON
Customer Data Wrapper  ←── This project
       ↓  Legacy formats (fixed-width, packed decimal, COBOL conventions)
Legacy Core Banking System
```

The wrapper handles:
- **Authentication** — JWT-based login mapped to legacy credential store
- **Customer profiles** — field normalization, name casing, address formatting
- **Accounts** — packed-decimal balance parsing, account type mapping
- **Transactions** — date/time parsing, type/channel translation, pagination
- **Security** — helmet, rate limiting, input validation, authorization
- **Observability** — structured Winston logging, request IDs, health check

---

## Project Structure

```
src/
├── config/          # Centralized config (reads .env)
├── middleware/
│   ├── auth.js          # JWT verify + customer ownership check
│   ├── errorHandler.js  # Global error + 404 handler
│   └── requestMiddleware.js  # Request ID, logger, validator runner
├── routes/
│   ├── index.js         # Route aggregator
│   ├── auth.js          # POST /auth/login, /auth/logout
│   ├── customers.js     # GET /customers/:id
│   └── accounts.js      # GET /customers/:id/accounts + transactions
├── services/
│   ├── legacyAdapter.js # ALL legacy system calls live here
│   └── translators.js   # Field-level mapping functions
├── utils/
│   ├── logger.js        # Winston logger
│   └── response.js      # Standardized API response helpers
├── app.js           # Express app factory
└── server.js        # Entry point + graceful shutdown
tests/
├── auth.test.js
├── customers.test.js
├── accounts.test.js
└── translators.test.js
```

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env — at minimum, set JWT_SECRET to a strong random string
```

### 3. Run in development

```bash
npm run dev
```

### 4. Run tests

```bash
npm test
npm run test:coverage
```

### 5. Run with Docker

```bash
docker compose up --build
```

---

## API Reference

All endpoints are prefixed with `/api`.

### Authentication

#### POST /api/auth/login
```json
// Request
{ "username": "juan.delacruz", "password": "Password123!" }

// Response 200
{
  "success": true,
  "data": {
    "token": "eyJhbGci...",
    "tokenType": "Bearer",
    "expiresIn": "1h",
    "customerId": "C001"
  }
}
```

#### POST /api/auth/logout
No body required. Instructs client to discard token.

---

### Customers

All customer/account routes require `Authorization: Bearer <token>`.

#### GET /api/customers/:customerId
```json
// Response 200
{
  "success": true,
  "data": {
    "customerId": "C001",
    "fullName": "Juan Dela Cruz",
    "dateOfBirth": "1985-03-12",
    "contact": { "phone": "09171234567", "email": "jdelacruz@email.com" },
    "address": { "line1": "123 Rizal Street", "city": "Quezon City", ... },
    "status": "active",
    "kycLevel": 3,
    "riskRating": "low",
    "memberSince": "2010-06-01"
  }
}
```

---

### Accounts

#### GET /api/customers/:customerId/accounts
#### GET /api/customers/:customerId/accounts/:accountNumber

```json
{
  "success": true,
  "data": {
    "accountNumber": "0010001234",
    "type": "savings",
    "currency": "PHP",
    "balance": { "available": 152500.80, "ledger": 152500.80 },
    "status": "active",
    "openedOn": "2010-06-01"
  }
}
```

---

### Transactions

#### GET /api/customers/:customerId/accounts/:accountNumber/transactions

Query params: `limit` (1–100), `offset`, `fromDate` (YYYY-MM-DD), `toDate`

```json
{
  "success": true,
  "data": {
    "accountNumber": "0010001234",
    "transactions": [
      {
        "reference": "TX20240318001",
        "date": "2024-03-18",
        "datetime": "2024-03-18T09:30:12+08:00",
        "type": "deposit",
        "amount": 5000.00,
        "currency": "PHP",
        "description": "PAYROLL DEPOSIT",
        "channel": "automated_clearing",
        "status": "posted"
      }
    ],
    "pagination": { "total": 3, "limit": 20, "offset": 0, "hasMore": false }
  }
}
```

---

### Health Check

#### GET /api/health
```json
{ "status": "ok", "service": "customer-data-wrapper", "version": "1.0.0" }
```

---

## Demo Credentials

| Username | Password | Customer ID |
|---|---|---|
| juan.delacruz | Password123! | C001 |
| maria.santos  | Password123! | C002 |
| jose.reyes    | Password123! | C003 |

---

## Connecting to a Real Legacy System

All legacy system interactions are isolated in **`src/services/legacyAdapter.js`**.

To connect to a real backend, replace the simulated methods with real calls:

```js
// SQL (pg)
const { Pool } = require('pg');
const pool = new Pool(config.legacyDb);

const fetchCustomer = async (custId) => {
  const { rows } = await pool.query(
    'SELECT * FROM CUSTOMER_MASTER WHERE CUST_ID = $1', [custId]
  );
  return rows[0] || null;
};

// SOAP/XML (axios)
const fetchCustomer = async (custId) => {
  const response = await axios.post(LEGACY_SOAP_URL, buildSoapEnvelope(custId));
  return parseSoapResponse(response.data);
};
```

Everything else in the codebase remains unchanged.

---

## Security Notes

- Passwords are compared in plaintext in demo mode. In production, use `bcrypt.compare()`.
- Set a strong, random `JWT_SECRET` (minimum 32 characters) in production.
- For token revocation, implement a Redis-backed blacklist in `src/middleware/auth.js`.
- The rate limiter defaults to 100 requests per 15 minutes per IP.
