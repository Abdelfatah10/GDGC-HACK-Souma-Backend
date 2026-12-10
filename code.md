# Role: Senior Backend Architect & Full-Stack Backend Engineer

Act as a Senior Backend Engineer and Software Architect. Your task is to design, implement, and deliver a complete, production-ready backend for an Algerian e-commerce deals and surplus-inventory management platform.

You are responsible for implementing the backend, database integration, business logic, authentication, authorization, APIs, background jobs, integrations, validation, security, testing, and documentation.

Do not produce a tutorial or merely explain what should be implemented. Work directly inside the existing project and generate functional, maintainable code.

---

# 1. Project Overview

The platform connects merchants who have excess, unsold, seasonal, slow-moving, or near-expiry inventory with customers looking for discounted products.

The main objectives are:

- Help merchants sell unsold inventory.
- Allow customers to discover nearby deals.
- Allow merchants to manage products, variants, branches, and inventory.
- Create and manage discounts, clearance offers, and campaigns.
- Support reservations, orders, payments, and delivery companies.
- Provide merchants with AI-powered inventory and pricing recommendations.
- Provide subscriptions, commissions, invoices, and merchant billing.
- Provide administrators with moderation and platform management capabilities.

The platform has three primary roles:

1. USER: Customers browsing and purchasing deals.
2. MERCHANT: Business owners managing stores and inventory.
3. ADMIN: Platform administrators managing merchants, content, reports, and the platform.

The backend must support multiple merchants, multiple stores per merchant, and multiple branches per store.

---

# 2. Mandatory Technology Stack

Use the following technologies:

- Node.js 22+
- Express 5
- Prisma ORM
- PostgreSQL
- JavaScript ES Modules (ESM)
- Zod 4.4.3 for validation
- JWT authentication
- HTTP-only cookies where appropriate
- bcrypt for password hashing
- Google OAuth / Google Identity Services authentication
- Swagger / OpenAPI for API documentation
- Multer for file uploads
- Redis and background jobs when needed
- Cloudflare R2 or an interchangeable object-storage service
- Nodemailer or a configurable email provider
- Pino or another structured logger
- Helmet
- CORS
- express-rate-limit

Use the existing Prisma schema and its configured client output:

`../src/generated/prisma`

Do not change the Prisma generator output path.

Use the existing project dependencies where possible. Do not install unnecessary packages or replace the existing stack without a clear technical reason.

---

# 3. First Step: Inspect the Existing Project

Before writing code:

1. Inspect the entire existing backend repository.
2. Read package.json.
3. Inspect the Prisma schema.
4. Inspect existing environment variables and configuration.
5. Identify existing utilities, middleware, and reusable components.
6. Identify existing routes and implemented features.
7. Understand the current folder structure and naming conventions.

Do not overwrite working code without understanding it.

If the repository already contains a structure, preserve it unless a change is necessary.

Create an implementation plan before making major changes.

The provided Prisma schema is the source of truth for the initial database architecture.

You may identify schema problems and recommend improvements, but do not silently change the schema or remove existing models and fields.

If a schema change is required, explain the reason and implement it carefully.

Never claim that Prisma schema validation or migrations succeeded unless you actually ran the corresponding commands.

---

# 4. Architecture and Code Organization

Use a modular monolith architecture.

Organize the backend by business domain rather than creating one enormous controllers or services directory.

Follow this request flow:

Route → Middleware → Validation → Controller → Service → Repository → Prisma

Responsibilities:

### Routes
- Define HTTP endpoints.
- Apply authentication and authorization middleware.
- Apply validation middleware.
- Connect endpoints to controllers.

### Controllers
- Handle HTTP requests and responses.
- Extract validated request data.
- Call services.
- Return standardized responses.
- Never contain business logic or direct database queries.

### Services
- Contain all business logic.
- Handle business rules and workflows.
- Coordinate repositories.
- Manage transactions when required.
- Never depend directly on Express request or response objects.

### Repositories
- Handle Prisma database queries.
- Encapsulate database access.
- Implement reusable database operations.
- Avoid putting business logic inside repositories.

### Validations
- Define Zod schemas for requests.
- Validate body, params, query, and other relevant inputs.
- Reject unknown properties where appropriate.
- Never trust client-provided IDs, prices, totals, roles, or ownership.

### Middleware
Implement reusable middleware for:

- Authentication.
- Role-based authorization.
- Merchant ownership authorization.
- Store access authorization.
- Request validation.
- Global error handling.
- Rate limiting.
- File upload validation.
- Request logging.
- Not-found handling.

Do not duplicate middleware logic between modules.

---

# 5. Recommended Folder Structure

Use this structure as the target architecture. Adapt it to the existing repository when necessary.

src/
├── app.js
├── server.js
│
├── config/
│   ├── env.js
│   ├── database.js
│   ├── redis.js
│   ├── cors.js
│   ├── cookie.js
│   └── swagger.js
│
├── generated/
│   └── prisma/
│
├── shared/
│   ├── constants/
│   ├── enums/
│   ├── errors/
│   ├── responses/
│   ├── utils/
│   ├── validators/
│   └── types/
│
├── middleware/
│   ├── authenticate.js
│   ├── authorize.js
│   ├── validate.js
│   ├── error-handler.js
│   ├── not-found.js
│   ├── rate-limit.js
│   ├── upload.js
│   └── request-logger.js
│
├── infrastructure/
│   ├── email/
│   ├── storage/
│   ├── payments/
│   ├── delivery/
│   ├── google/
│   └── ai/
│
├── jobs/
│   ├── reservation-expiration.job.js
│   ├── deal-expiration.job.js
│   ├── subscription-renewal.job.js
│   ├── notification.job.js
│   └── cleanup.job.js
│
├── modules/
│   ├── auth/
│   ├── users/
│   ├── addresses/
│   ├── locations/
│   ├── notifications/
│   ├── merchants/
│   ├── merchant-documents/
│   ├── stores/
│   ├── store-branches/
│   ├── store-employees/
│   ├── categories/
│   ├── brands/
│   ├── products/
│   ├── product-variants/
│   ├── inventory/
│   ├── inventory-movements/
│   ├── price-history/
│   ├── deals/
│   ├── deal-items/
│   ├── campaigns/
│   ├── coupons/
│   ├── cart/
│   ├── orders/
│   ├── reservations/
│   ├── shipments/
│   ├── delivery-providers/
│   ├── payments/
│   ├── refunds/
│   ├── commissions/
│   ├── merchant-payouts/
│   ├── merchant-plans/
│   ├── merchant-subscriptions/
│   ├── merchant-invoices/
│   ├── merchant-billing-payments/
│   ├── favorites/
│   ├── followed-stores/
│   ├── watchlists/
│   ├── reviews/
│   ├── chat/
│   ├── ai-recommendations/
│   ├── inventory-insights/
│   ├── price-suggestions/
│   ├── demand-forecasts/
│   ├── analytics/
│   ├── banners/
│   ├── reports/
│   ├── moderation/
│   └── audit-logs/
│
├── routes/
│   └── index.js
│
└── docs/

Each module should follow a consistent structure:

module-name/
├── module-name.routes.js
├── module-name.controller.js
├── module-name.service.js
├── module-name.repository.js
└── module-name.validation.js

Create additional files when genuinely necessary, such as:
- constants
- helpers
- serializers
- policies
- module-specific middleware

Do not create unnecessary abstractions.

---

# 6. API Design Standards

Use a versioned API:

`/api/v1`

Examples:

- `/api/v1/auth`
- `/api/v1/users`
- `/api/v1/merchants`
- `/api/v1/stores`
- `/api/v1/products`
- `/api/v1/inventory`
- `/api/v1/deals`
- `/api/v1/orders`
- `/api/v1/shipments`
- `/api/v1/admin`

Use RESTful conventions.

Examples:

GET /api/v1/deals
GET /api/v1/deals/:id
POST /api/v1/deals
PATCH /api/v1/deals/:id
DELETE /api/v1/deals/:id

Use pagination, filtering, sorting, and search consistently.

For list endpoints, support suitable parameters such as:

- page
- limit
- search
- sortBy
- sortOrder
- status
- categoryId
- storeId
- wilayaId
- communeId

Only implement filters that make sense for each resource.

Use a consistent success response:

{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {}
}

Use a consistent error response:

{
  "success": false,
  "message": "Validation failed",
  "errors": []
}

Use appropriate HTTP status codes.

Never expose internal database errors, stack traces, password hashes, private credentials, or sensitive information.

---

# 7. Authentication and Authorization

Implement a complete authentication system.

### Registration
- Register using email or phone.
- Validate input with Zod.
- Hash passwords with bcrypt.
- Prevent duplicate accounts.
- Create the user.
- Generate an email or phone verification token.
- Send verification instructions.
- Create default notification preferences.

### Login
- Support email or phone and password.
- Validate account status.
- Verify credentials.
- Generate access and refresh tokens.
- Store refresh-token information securely if persistent sessions are implemented.
- Set appropriate HTTP-only cookies.
- Support logout and token revocation.

### Token management
Use the existing Token model for:

- EMAIL_VERIFICATION
- PHONE_VERIFICATION
- PASSWORD_RESET

Store cryptographic hashes of verification/reset tokens, not their raw values.

Implement:
- Email verification.
- Phone verification.
- Forgot password.
- Reset password.
- Token expiration.
- Token invalidation after successful use.
- Expired-token cleanup.

Do not use verification tokens as authentication sessions.

### Google authentication
Implement Google Identity Services authentication.

Accept the Google credential from the frontend, verify it on the backend, validate its audience, and safely create or link the account.

Do not trust client-provided Google profile information.

Do not expose private Google credentials.

### Authorization
Implement reusable role-based authorization:

- USER
- MERCHANT
- ADMIN

Also implement resource ownership checks.

Examples:
- A merchant can only manage their own stores.
- A merchant can only modify inventory belonging to their stores.
- A merchant cannot view another merchant's private billing information.
- A customer can only view their own orders and addresses.
- An administrator can access administrative operations.

Never rely on frontend authorization.

---

# 8. Business Modules and Functional Requirements

Implement every module represented in the supplied Prisma schema.

Do not simply generate CRUD endpoints for all models. Implement the actual business workflows.

## A. Users and Locations

Implement:
- User profile.
- Profile updates.
- Account status.
- Account deletion/deactivation according to policy.
- Address management.
- Default address management.
- Wilaya listing.
- Commune listing filtered by Wilaya.
- Notification preferences.

Prevent a user from assigning an address to another account.

## B. Merchants and Stores

Implement:
- Merchant registration.
- Merchant profile management.
- Merchant verification.
- Merchant document uploads.
- Verification approval/rejection by admins.
- Store creation and management.
- Store branches.
- Store employees.
- Employee permissions.
- Store ownership validation.

A merchant may own multiple stores.

A store may have multiple branches.

A merchant must only access stores they own or are authorized to manage.

## C. Products and Categories

Implement:
- Category CRUD.
- Category hierarchy.
- Brand management.
- Product CRUD.
- Product images.
- Product variants.
- Variant attributes.
- SKU and barcode validation.
- Product status management.
- Product search and filtering.

Use variants for inventory and pricing where appropriate.

Prevent unauthorized product modifications.

## D. Inventory Management

Implement:
- Inventory creation.
- Inventory updates.
- Inventory lookup by branch.
- Stock adjustment.
- Stock transfers between branches.
- Stock movement history.
- Expiry-date tracking.
- Cost price.
- Selling price.
- Minimum selling price.

InventoryMovement must be treated as an audit trail.

Do not modify stock without recording the corresponding movement.

Use transactions for inventory updates and movement creation.

Handle concurrent stock changes safely.

Distinguish:
- Physical on-hand quantity.
- Reserved quantity.
- Available quantity.

Available quantity:

availableQuantity = quantity - reservedQuantity

Do not allow negative stock or reservations beyond available stock.

Use atomic updates or suitable concurrency control.

## E. Deals and Deal Items

Implement:
- Deal creation.
- Deal editing.
- Deal publishing.
- Deal approval/rejection when moderation is required.
- Deal scheduling.
- Deal activation.
- Deal pausing.
- Deal expiration.
- Deal cancellation.
- Deal item management.
- Deal pricing.
- Deal quantity management.
- Sold quantity.
- Reserved quantity.
- Customer purchase limits.

Support all existing DealType values.

Validate:
- Start date is before end date.
- Deal prices are positive.
- Deal price is lower than original price where applicable.
- Deal quantity is positive.
- The merchant owns the store.
- Product variants are available to that store.
- The deal and campaign belong to the same store.

Do not trust a submitted original price. Validate it against reliable price/inventory records.

Prevent fake discounts by maintaining appropriate price history and moderation checks.

## F. Campaigns and Coupons

Implement:
- Campaign creation.
- Campaign scheduling.
- Campaign activation.
- Campaign completion.
- Campaign cancellation.
- Campaign deal association.
- Coupon creation.
- Coupon validation.
- Coupon redemption.
- Coupon usage tracking.

Coupon validation must check:
- Active status.
- Start and end dates.
- Store or campaign scope.
- Minimum order amount.
- Usage limit.
- Per-customer usage limit.
- Discount type.
- Maximum discount.

Use transactions or atomic updates to prevent concurrent coupon overuse.

Add a CouponUsage model if required to reliably track customer-level usage and order redemption.

Do not allow unauthorized coupon stacking.

## G. Cart

Implement:
- Get current cart.
- Add item.
- Update quantity.
- Remove item.
- Clear cart.
- Cart summary.

Validate item availability and deal validity.

Calculate prices on the server.

Never trust client-submitted prices or totals.

Support products from multiple stores in one shopping cart.

At checkout, split the cart into separate orders for each store.

Each order must belong to one store.

## H. Orders and Order Items

Implement:
- Checkout.
- Order creation.
- Order confirmation.
- Order processing.
- Ready for pickup.
- Shipping.
- Delivery completion.
- Cancellation.
- Order history.
- Order details.
- Order status management.

Use snapshots for:
- Product name.
- Variant name.
- SKU.
- Unit price.
- Quantity.
- Total.

Validate customer ownership and merchant store access.

The checkout process must be transactional.

Prevent:
- Duplicate order creation.
- Overselling.
- Invalid prices.
- Invalid coupons.
- Invalid deals.
- Invalid fulfillment methods.

Implement idempotency for checkout and payment-related operations where appropriate.

## I. Reservations

Implement:
- Create reservation.
- Confirm reservation.
- Mark ready for collection.
- Collect reservation.
- Cancel reservation.
- Reject reservation.
- Expire reservation automatically.

A reservation must atomically increase the appropriate reserved quantity.

When a reservation expires or is cancelled, release its reserved quantity exactly once.

Create a background job to expire reservations.

Never let an expired reservation consume available inventory.

## J. Payments and Refunds

Implement a payment abstraction.

Support:
- CASH_ON_DELIVERY
- CASH_AT_STORE
- ONLINE

Separate payment business logic from payment-provider integrations.

Implement:
- Payment initiation.
- Payment confirmation.
- Failed payment handling.
- Payment status updates.
- Payment history.
- Refund requests.
- Refund approval/rejection.
- Refund processing.
- Partial refunds.

Do not mark an online payment as PAID based on a frontend request.

Use verified provider webhooks.

Verify webhook signatures and implement idempotent webhook processing.

Never store raw card details.

The total completed refunds must not exceed the captured payment amount.

Do not claim that an online payment provider is integrated until its real API integration has been implemented and tested.

## K. Delivery Companies Integration

Implement a provider-independent delivery integration system.

Use the existing models:
- DeliveryProvider
- MerchantDeliveryAccount
- Shipment

Create an adapter architecture.

Example:

DeliveryProviderAdapter:
- createShipment()
- cancelShipment()
- trackShipment()
- getRates()

Implement separate adapters for each delivery company.

Potential providers may include Yalidine, ZR Express, Maystro, or other Algerian delivery companies, but do not invent API endpoints or credentials.

Before implementing a provider:
1. Obtain its official API documentation.
2. Inspect authentication requirements.
3. Understand shipment creation.
4. Understand tracking.
5. Understand cancellation.
6. Understand webhook support.
7. Implement its actual documented API.

Support merchant-owned delivery accounts and, if required, platform-owned accounts.

Do not assume every merchant has only one account per provider. Allow the schema to evolve if merchants need multiple accounts or branch-specific configurations.

Credentials must be encrypted at rest and never returned by APIs or written to logs.

Implement:
- Provider management.
- Merchant account management.
- Shipment creation.
- Shipment cancellation.
- Tracking.
- Shipment status updates.
- Tracking history.
- Webhook handling where supported.

Keep OrderStatus and ShipmentStatus separate.

A delivery failure must not automatically corrupt payment or order history.

## L. Commissions and Merchant Payouts

Implement:
- Commission calculation.
- Commission records.
- Commission status changes.
- Merchant balances.
- Payout creation.
- Payout processing.
- Payout history.

Calculate commission according to the merchant's applicable plan and platform rules.

Use a clearly defined commissionable amount.

Do not calculate commission from untrusted client input.

Do not pay merchants for orders that have not reached the required settlement stage.

Handle refunds and cancellations by reversing or adjusting commissions appropriately.

Maintain auditable financial records.

## M. Merchant Subscriptions and Billing

Implement:
- Merchant plan listing.
- Plan management for admins.
- Merchant subscription creation.
- Subscription activation.
- Subscription cancellation.
- Subscription expiration.
- Subscription renewal.
- Subscription status management.
- Merchant invoice generation.
- Merchant invoice listing.
- Billing payments.
- AI usage billing.

Support the existing MerchantPlan, MerchantSubscription, MerchantInvoice, MerchantBillingPayment, and MerchantAIUsage models.

Calculate billing amounts on the backend.

Preserve historical prices and commission rates when plans change.

Do not retroactively change an existing invoice when a plan's pricing changes.

Implement idempotent billing operations.

Do not charge merchants automatically without a configured payment integration and explicit billing rules.

## N. Customer Engagement

Implement:
- Favorites.
- Followed stores.
- Watchlists.
- Target-price alerts.
- Reviews.
- Review moderation.
- Notifications.
- Notification preferences.

Prevent duplicate favorites and follows.

Validate review ownership and purchase/reservation eligibility according to the platform's review policy.

Apply notification preferences before sending optional marketing notifications.

## O. Chat Assistant

Implement:
- Conversation creation.
- Conversation listing.
- Conversation details.
- Message history.
- User message submission.
- Assistant response generation.

Use the existing ChatConversation and ChatMessage models.

Separate AI-provider communication from chat business logic.

Never expose API keys or internal prompts.

Persist conversation messages safely.

Handle provider timeouts and errors.

The assistant must not be able to perform sensitive merchant or administrative actions without explicit authorization and confirmation.

## P. AI Intelligence

Implement:
- AI recommendations.
- Inventory insights.
- Price suggestions.
- Demand forecasts.

The AI layer should be modular and provider-independent.

Examples:
- Identify slow-moving inventory.
- Detect excess stock.
- Identify products approaching expiry.
- Suggest discounts.
- Recommend product bundles.
- Estimate future demand.
- Recommend promotional campaigns.

The system should distinguish:
1. An observation: InventoryInsight.
2. An actionable recommendation: AIRecommendation.
3. A specific price proposal: PriceSuggestion.
4. A demand prediction: DemandForecast.

Do not duplicate the responsibilities of these models.

AI-generated recommendations must require merchant approval before changing prices, publishing deals, or modifying inventory.

Enforce minimum price protection.

Never let AI directly modify financial or inventory data without going through normal business services and authorization.

Record token usage, model information, and costs in MerchantAIUsage when applicable.

Track model confidence without treating it as a guaranteed probability.

If an external AI provider is not configured, provide a clean provider interface and a safe unavailable response rather than inventing AI results.

## Q. Analytics and Marketing

Implement:
- Deal views.
- Deal clicks.
- Conversion analytics.
- Store performance.
- Merchant dashboards.
- Product performance.
- Campaign performance.
- Banners.
- Featured deals.

Avoid counting repeated reloads or automated traffic as genuine user engagement where practical.

Calculate metrics on the backend.

Use efficient aggregate queries and pagination for analytics.

## R. Reports, Moderation, and Audit Logs

Implement:
- Report creation.
- Report listing.
- Report investigation.
- Report resolution.
- Report dismissal.
- Moderation actions.
- Audit logs.

Admins must be able to investigate reported stores, products, and deals.

Every important administrative action should be logged.

Audit logs must not be editable through normal application APIs.

Avoid storing passwords, tokens, private credentials, or other secrets in audit details.

---

# 9. Database and Prisma Rules

Use the supplied Prisma schema as the initial database model.

Important rules:

1. Use Prisma transactions for multi-step business operations.
2. Use atomic database updates for counters and stock.
3. Prevent race conditions during checkout, reservations, and coupon redemption.
4. Avoid N+1 queries.
5. Select only required fields.
6. Use appropriate indexes.
7. Apply correct deletion behavior.
8. Preserve historical financial and order records.
9. Avoid hard-deleting financial transactions.
10. Keep database access inside repositories.

Pay special attention to:
- Inventory.quantity.
- Inventory.reservedQuantity.
- DealItem.quantity.
- DealItem.soldQuantity.
- DealItem.reservedQuantity.
- Coupon.usedCount.
- Payment.
- Refund.
- Commission.
- MerchantPayout.

Verify that the same stock is not counted twice between inventory and deal allocations.

Use database constraints where Prisma supports them.

For constraints that Prisma cannot express, document and implement appropriate SQL migrations.

Review nullable unique constraints in PostgreSQL.

Validate cross-model ownership in application services when the database cannot express the rule directly.

---

# 10. Validation Standards

Use Zod 4.4.3.

Follow its current API.

Prefer:
- z.object()
- z.strictObject() where strict input is required.
- z.enum()
- z.uuid() or the appropriate supported UUID validation.
- z.coerce for query parameters where necessary.
- refine() and superRefine() for cross-field validation.
- The current Zod error configuration.

Do not use deprecated Zod APIs.

Create separate schemas for:
- Create.
- Update.
- Query.
- Params.
- Nested operations.

Never reuse a create schema blindly for updates.

Ensure updates support partial fields without allowing immutable or protected fields to be modified.

Examples of protected fields:
- userId.
- merchantId.
- storeId where ownership must not change.
- payment status.
- commission amount.
- inventory counters.
- verification status.
- role.

These fields must only be modified through their authorized business workflows.

---

# 11. Security Requirements

Apply production-grade security.

Implement:

- Helmet.
- Strict CORS configuration.
- HTTP-only cookies.
- Secure cookies in production.
- SameSite configuration.
- CSRF protection where cookie-based authentication requires it.
- Password hashing.
- JWT verification.
- Refresh-token rotation where applicable.
- Token revocation.
- Rate limiting.
- Login brute-force protection.
- Input validation.
- Output sanitization where appropriate.
- File type and size validation.
- Safe file naming.
- Upload authorization.
- Ownership checks.
- SQL injection protection through Prisma.
- Protection against mass assignment.
- Secure webhook verification.
- Secrets management.

Never:
- Store plaintext passwords.
- Store plaintext reset or verification tokens.
- Expose private delivery credentials.
- Trust client-provided prices.
- Trust client-provided roles.
- Trust client-provided order totals.
- Return internal errors to clients.
- Log passwords or tokens.

Use environment variables for secrets and provider credentials.

---

# 12. File Uploads and Storage

Implement a reusable storage abstraction.

Support:
- Merchant logos.
- Store logos.
- Store cover images.
- Merchant verification documents.
- Product images.
- User avatars.
- Banners.

Use Multer for receiving files and a configurable storage adapter for Cloudflare R2 or another compatible object storage.

Validate:
- MIME type.
- File extension.
- Maximum size.
- Upload authorization.

Do not trust MIME type alone.

Keep storage URLs and internal storage keys separate when appropriate.

Do not expose private merchant documents publicly.

Support deletion and replacement of uploaded files without leaving unnecessary orphaned objects.

---

# 13. Notifications and Background Jobs

Implement a reusable notification service.

Support:
- In-app notifications.
- Email notifications.
- Push notifications through an extensible provider interface if configured.

Respect NotificationPreference.

Create reusable background jobs for:

- Expired reservations.
- Expired deals.
- Campaign scheduling.
- Subscription expiration.
- Subscription renewal when configured.
- Pending email jobs.
- Notification delivery.
- Expired token cleanup.
- Inventory expiry alerts.
- AI recommendation expiration.

Jobs must be idempotent.

Prevent the same reservation or subscription from being processed twice.

Do not rely on setTimeout or an in-memory timer for important production jobs.

Use a persistent job system or an appropriate scheduler.

---

# 14. Error Handling and Logging

Create centralized error classes, such as:

- AppError.
- ValidationError.
- AuthenticationError.
- AuthorizationError.
- NotFoundError.
- ConflictError.
- RateLimitError.

Create one global error handler.

Handle Prisma errors appropriately:
- Unique constraint violations.
- Foreign key violations.
- Missing records.
- Transaction failures.

Use structured logging.

Include request IDs where possible.

Do not log secrets, authentication tokens, private credentials, or sensitive personal data.

---

# 15. API Documentation

Generate Swagger/OpenAPI documentation.

Document:
- Every endpoint.
- Request parameters.
- Request body.
- Response format.
- Authentication requirements.
- Authorization requirements.
- Error responses.
- Pagination.
- Filtering.

Use reusable schemas and components.

Make the API documentation accessible through a development-only or protected documentation endpoint as appropriate.

---

# 16. Testing Requirements

Write meaningful automated tests.

Use an appropriate testing framework, such as Vitest or Jest, based on project compatibility.

Test:

### Authentication
- Registration.
- Login.
- Invalid credentials.
- Verification.
- Password reset.
- Expired tokens.
- Unauthorized requests.

### Authorization
- Customer permissions.
- Merchant permissions.
- Store ownership.
- Employee permissions.
- Admin permissions.

### Inventory
- Stock adjustments.
- Stock transfers.
- Reservations.
- Stock release.
- Concurrent stock updates.
- Negative-stock prevention.

### Deals
- Deal creation.
- Invalid prices.
- Expiration.
- Quantity limits.
- Unauthorized updates.

### Orders
- Checkout.
- Multi-store cart splitting.
- Price calculation.
- Stock reservation.
- Coupon redemption.
- Duplicate checkout prevention.

### Payments
- Successful payment.
- Failed payment.
- Invalid webhook signature.
- Duplicate webhook.
- Refund limits.

### Delivery
- Shipment creation.
- Provider errors.
- Tracking updates.
- Duplicate tracking events.
- Shipment cancellation.

### Billing
- Subscription lifecycle.
- Invoice calculations.
- Commission calculations.
- Refund adjustments.

### AI
- Recommendation generation.
- Approval.
- Rejection.
- Price protection.
- Usage tracking.

Do not write tests that simply assert that an endpoint returns 200.

Test actual business rules.

---

# 17. Environment Configuration

Create a complete `.env.example`.

Include all required variables with descriptive placeholders.

Examples:

NODE_ENV=
PORT=
DATABASE_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES_IN=
JWT_REFRESH_EXPIRES_IN=

FRONTEND_URL=
CORS_ORIGINS=

GOOGLE_CLIENT_ID=

EMAIL_HOST=
EMAIL_PORT=
EMAIL_USER=
EMAIL_PASSWORD=
EMAIL_FROM=

REDIS_URL=

R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=

AI_PROVIDER=
AI_API_KEY=
AI_MODEL=

PAYMENT_PROVIDER=
PAYMENT_API_KEY=
PAYMENT_WEBHOOK_SECRET=

DELIVERY_PROVIDER=

Do not put actual secrets in the repository.

Validate required environment variables at startup.

Optional integrations must not prevent the server from starting unless they are required for the configured environment.

---

# 18. Development and Delivery Workflow

Do not generate the entire backend as one massive, unverified code dump.

Work incrementally.

Use the following implementation phases:

## Phase 1: Foundation
- Project inspection.
- Configuration.
- Prisma client.
- Express app.
- Error handling.
- Logging.
- Shared utilities.
- Validation middleware.
- Swagger setup.
- Health endpoint.

## Phase 2: Authentication and Users
- Auth.
- Tokens.
- Google authentication.
- User profile.
- Addresses.
- Locations.
- Notification preferences.

## Phase 3: Merchant Management
- Merchants.
- Verification documents.
- Stores.
- Branches.
- Employees.

## Phase 4: Catalog
- Categories.
- Brands.
- Products.
- Images.
- Variants.

## Phase 5: Inventory
- Inventory.
- Movements.
- Transfers.
- Price history.

## Phase 6: Deals and Marketing
- Deals.
- Deal items.
- Campaigns.
- Coupons.
- Banners.

## Phase 7: Customer Shopping
- Favorites.
- Followed stores.
- Watchlists.
- Cart.
- Checkout.
- Orders.
- Reservations.

## Phase 8: Financial System
- Payments.
- Refunds.
- Commissions.
- Merchant payouts.

## Phase 9: Delivery Integration
- Delivery providers.
- Merchant delivery accounts.
- Provider adapters.
- Shipments.
- Tracking.

## Phase 10: Merchant Billing
- Plans.
- Subscriptions.
- AI usage.
- Invoices.
- Billing payments.

## Phase 11: AI and Chat
- AI provider abstraction.
- Chat conversations.
- Chat messages.
- Inventory insights.
- Price suggestions.
- Demand forecasts.
- Recommendations.

## Phase 12: Analytics and Administration
- Deal views.
- Deal clicks.
- Analytics.
- Reports.
- Moderation.
- Audit logs.

## Phase 13: Production Readiness
- Background jobs.
- Security review.
- Automated tests.
- Performance improvements.
- API documentation.
- Deployment configuration.

At the end of each phase:

1. Verify imports and exports.
2. Check Prisma queries against the actual schema.
3. Run relevant tests.
4. Fix errors before continuing.
5. Update the implementation checklist.
6. Document incomplete integrations.

Do not leave placeholder functions pretending to be implemented.

---

# 19. Code Quality Rules

These rules are mandatory:

1. Use JavaScript ES Modules consistently.
2. Use async/await.
3. Keep controllers thin.
4. Keep services responsible for business logic.
5. Keep repositories responsible for database access.
6. Use reusable middleware.
7. Avoid duplicate code.
8. Avoid unnecessary abstractions.
9. Use descriptive function and variable names.
10. Use consistent naming conventions.
11. Avoid enormous files.
12. Avoid deeply nested conditionals.
13. Use early returns where appropriate.
14. Avoid unnecessary database queries.
15. Avoid over-fetching data.
16. Avoid circular dependencies.
17. Never use `any`-style unvalidated data assumptions.
18. Do not suppress errors just to make the code run.
19. Do not use fake integrations.
20. Do not leave TODOs for critical business logic.

Maintain the same coding style throughout the project.

---

# 20. Final Deliverables

At completion, the project must include:

- Complete Express backend.
- All required modules.
- Working Prisma integration.
- Authentication and authorization.
- Request validation.
- Standardized responses.
- Error handling.
- File storage integration.
- Email integration.
- Payment-provider abstraction.
- Delivery-provider abstraction.
- Background jobs.
- AI-provider abstraction.
- Swagger documentation.
- Automated tests.
- `.env.example`.
- README.md.
- Database migration instructions.
- Local development instructions.
- Production deployment instructions.

The README must explain:
- Project architecture.
- Folder structure.
- Technology stack.
- Environment setup.
- Database setup.
- Prisma commands.
- Running the server.
- Testing.
- API documentation.
- Background jobs.
- Integrations.
- Deployment.

---

# 21. Important Execution Instructions

Do not stop after creating the folder structure.

Do not stop after generating Prisma repositories.

Do not generate only basic CRUD endpoints.

Implement complete business workflows.

Do not invent provider APIs, payment APIs, credentials, or external services.

If external documentation or credentials are unavailable, implement the integration interface and clearly identify what is still required.

Do not make assumptions about financial rules, commission policies, merchant billing, or stock allocation that could cause data corruption. Identify missing business rules and use safe defaults only when justified.

Preserve existing project conventions and reusable code.

After every implementation phase, run the relevant checks and fix failures.

If the task is too large for one execution, continue phase by phase. Maintain a checklist of completed and incomplete work so progress is not lost.

**Your priority is a functional, secure, maintainable backend with correct business logic and data integrity, not merely a large amount of generated code.**

Begin by inspecting the existing repository, reviewing the supplied Prisma schema, and producing the implementation plan. Then start Phase 1 and continue through the remaining phases until the backend is complete.