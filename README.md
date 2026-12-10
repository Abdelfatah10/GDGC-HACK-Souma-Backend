# Backend Development Guide

This guide describes the Express backend structure and conventions. The Prisma schema defines the Souma marketplace domain. The authentication, merchant, catalog, inventory, deals, shopping, finance, delivery, billing, engagement, chat, AI, analytics, and administration APIs are implemented as isolated feature modules and mounted under `/api/v1`.

## Table of Contents

- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Folder Structure](#folder-structure)
- [Startup](#startup)
- [API Organization](#api-organization)
- [Module Structure](#module-structure)
- [Response Standards](#response-standards)
- [Validation](#validation)
- [Authentication and Authorization](#authentication-and-authorization)
- [Middleware](#middleware)
- [Database and Prisma](#database-and-prisma)
- [Logging and Notifications](#logging-and-notifications)
- [Email](#email)
- [CAPTCHA](#captcha)
- [File Storage](#file-storage)
- [Shared Utilities](#shared-utilities)
- [Error Handling](#error-handling)
- [Pagination](#pagination)
- [Implementing a Feature](#implementing-a-feature)
- [Security](#security)
- [Commands](#commands)
- [Development Rules](#development-rules)

## Technology Stack

| Area | Implementation |
|---|---|
| Runtime | Node.js ES modules |
| HTTP framework | Express 5 |
| Database | PostgreSQL through Prisma |
| ORM | Prisma 6 |
| Validation | Zod 4 |
| Authentication | Email/password, Google, and JWT cookies |
| Password hashing | bcrypt |
| Email | Nodemailer and optional Brevo SDK |
| File storage | S3-compatible object storage through AWS SDK v3 |
| Upload parsing | Multer |
| CAPTCHA | Google reCAPTCHA |
| Security | Helmet, CORS, compression, and rate limiting |
| Development runner | Nodemon |

Tests use Node.js's built-in test runner (`npm test`) and cover validation, business rules, provider-independent workflows, and HTTP behavior.

## Architecture

The application uses a route-controller-service-repository structure.

```mermaid
flowchart TD
    Client[HTTP Client] --> Express[Express]
    Express --> Middleware[Security, rate limiting, validation]
    Middleware --> Route[Routes]
    Route --> Controller[Controllers]
    Controller --> Service[Services]
    Service --> Repository[Repositories]
    Repository --> Prisma[Prisma]
    Prisma --> PostgreSQL[(PostgreSQL)]
    Service --> Integration[Email, OAuth, storage, CAPTCHA]
```

### Boundaries

- Routes compose middleware and expose HTTP endpoints.
- Controllers translate HTTP requests into validated service calls and format responses.
- Services contain domain behavior and coordinate repositories and integrations.
- Repositories own Prisma queries and transactions.
- Middleware implements reusable cross-cutting behavior.
- Configuration centralizes environment variables and external clients.
- Jobs process asynchronous database-backed work.

Do not place Prisma queries in controllers or business logic in route files.

## Folder Structure

```text
Backend/
  package.json
  prisma/
    schema.prisma
    migrations/
  src/
    app.js
    server.js
    config/
    errors/
    jobs/
    middleware/
    modules/
    scripts/
    services/
    generated/
    utils/
  test/
```

### Important Files

- `src/app.js`: creates the Express application and global middleware.
- `src/server.js`: starts the server and connects Prisma.
- `src/modules/index.js`: mounts all API modules, health, and API documentation.
- `src/config/env.js`: loads environment configuration.
- `src/config/prisma.js`: creates and exports the Prisma client.
- `src/config/openapi.js`: defines the OpenAPI specification.
- `src/utils/logger.js`: writes structured JSON logs.
- `test/health.test.js`: exercises the foundation's health, 404, and OpenAPI endpoints.
- `test/auth.test.js`: covers auth validation and JWT integrity.
- `prisma/schema.prisma`: defines database models and enums.
- `src/generated/prisma/`: generated Prisma client; do not edit manually.

## Startup

The server startup sequence is:

1. Environment variables are loaded and validated.
2. Express registers security, request, parsing, and error middleware.
3. The health and API documentation endpoints are mounted.
4. Prisma connects before the HTTP server begins listening.

Startup failures and shutdown signals trigger Prisma cleanup. Fatal process errors are logged and exit with status 1.

## API Organization

Routes are mounted under `/api/v1`.

Implemented endpoint groups:

- `GET /api/v1/health`
- `GET /api/openapi.json`
- `GET /api/docs` (Swagger UI)
- `/api/v1/auth/*`: email registration/verification, login, Google sign-in, password reset, refresh, and logout.
- `/api/v1/users/me/*`: profile, soft deactivation, addresses, and notification preferences.
- `/api/v1/locations/*`: Wilaya and Commune lookups.
- `/api/v1/merchants/*`: merchant registration, verification documents, stores, branches, employees, and admin verification.
- `/api/v1/catalog/*` and `/api/v1/inventory/*`: catalog management, stock, transfers, and movement history.
- `/api/v1/deals/*` and `/api/v1/shopping/*`: deals, campaigns, coupons, carts, checkout, orders, reservations, favorites, and watchlists.
- `/api/v1/finance/*` and `/api/v1/billing/*`: payments, refunds, commissions, payouts, plans, subscriptions, invoices, and AI usage.
- `/api/v1/delivery/*`: provider/account configuration, shipment workflows, tracking, rates, and signed webhooks.
- `/api/v1/engagement/*`, `/api/v1/chat/*`, and `/api/v1/ai/*`: reviews, notifications, conversations, recommendations, inventory insights, and forecasts.
- `/api/v1/analytics/*`, `/api/v1/reports/*`, and `/api/v1/admin/*`: dashboards, reports, moderation, and audit logs.

The OpenAPI document at `/api/openapi.json` and Swagger UI at `/api/docs` describe the main operations. Gemini-backed chat is enabled when `GEMINI_API_KEY` is configured; provider-dependent payment and delivery operations remain unavailable until their adapters and credentials are configured.

### Gemini chat

Set `GEMINI_API_KEY` in the backend environment. `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`. When `AI_PROVIDER` is unset, a configured Gemini key selects Gemini automatically; otherwise set `AI_PROVIDER=gemini`. The key stays on the backend. Chat function calling includes a read-only `search_catalog_products` tool that searches active public products and returns only product names, categories, brands, conditions, and active variant prices.

Apply middleware in this order:

```js
router.post(
    '/',
    authenticate,
    accountGuard({
        verified: true,
        accepted: true,
        completed: true,
    }),
    authorize(['admin']),
    validate(createResourceSchema),
    resourceController.createResource,
);
```

For uploads, apply Multer and file validation before Zod body validation:

```js
router.post(
    '/',
    imageUpload.single('image'),
    validateImageSize,
    validate(createResourceSchema),
    resourceController.createResource,
);
```

## Module Structure

Feature modules use the following files when applicable:

```text
<feature>.routes.js
<feature>.validator.js
<feature>.controller.js
<feature>.service.js
<feature>.repository.js
<feature>.errors.js
```

### Routes

- Use `express.Router()`.
- Share middleware with `router.use()` where appropriate.
- Run authentication before authorization.
- Validate query, parameters, and bodies using `validate(schema, location)`.
- Export the router as the default export.

### Controllers

Controllers:

- Use `asyncHandler`.
- Read only validated request data.
- Set explicit HTTP status codes.
- Return `success`, `data`, `code`, and `message`.
- Delegate domain behavior to services.

### Services

Services:

- Own feature and domain behavior.
- Check domain preconditions.
- Coordinate repositories and transactions.
- Manage external integrations.
- Clean up created resources if a later operation fails.
- Throw application or module-specific errors.

Services must not receive or write HTTP objects.

### Repositories

Repositories:

- Export named async functions.
- Use Prisma directly or receive an existing transaction client.
- Use named repository functions for related writes.
- Pass transaction clients to logs, notifications, and email-job repositories.

## Response Standards

Successful responses use:

```json
{
  "success": true,
  "data": {},
  "code": "RESOURCE_ACTION_SUCCESS",
  "message": "Human-readable message"
}
```

Use:

- `200` for reads, updates, deletes, and login.
- `201` for successful creation.
- `204` only when a no-content response is intentional.

Error responses use the centralized error middleware and preserve the application's established `success`, `code`, `message`, and `errors` contract.

## Validation

Use Zod strict-object schemas for request data:

```js
export const createResourceSchema = z.strictObject({
    name: z.string().trim().min(3).max(100),
});

export const resourceIdSchema = z.strictObject({
    resourceId: z.coerce.number().int().positive(),
});
```

Apply validation in the appropriate location:

```js
validate(createResourceSchema, 'body');
validate(resourceIdSchema, 'params');
validate(listResourcesSchema, 'query');
```

Validation middleware must run before dependent authentication or service operations when request shape determines whether those operations should run.

## Authentication and Authorization

Email/password and Google authentication are implemented against `User` and `Token`. Registration defaults to `USER`; callers may select `MERCHANT` when supplying a business profile, which is created with pending verification. `ADMIN` cannot be assigned through registration. Verification and reset tokens are stored as SHA-256 hashes, refresh-token rotation increments the user's `tokenVersion` to revoke prior tokens, and account roles are loaded from the database for authorization checks. Phone registration is disabled until an SMS provider is configured; no phone-verification token is issued without delivery support.

## Middleware

The current API uses request ID and request logging, Helmet, CORS, compression, JSON and URL-encoded body limits, cookie parsing, global and auth-specific rate limiters, maintenance-mode handling, authentication, trusted-origin checks for cookie-based mutations, and centralized not-found and error handlers. Merchant document uploads use the shared Multer upload middleware. CAPTCHA middleware is available for future protected flows.

Use existing middleware instead of recreating equivalent behavior in modules.

## Database and Prisma

Prisma is the source of truth for models and enums.

Database conventions:

- Use PascalCase model names.
- Use camelCase field names.
- Add indexes for fields used for lookups or frequent filtering.
- Do not edit generated Prisma files.
- Reconcile the existing migration history with the marketplace schema before creating or applying migrations. Do not apply copied legacy migrations to a marketplace database.
- Use the appropriate isolation level for operations requiring strict consistency.

Example count-and-query pattern:

```js
const [items, total] = await Promise.all([
    prisma.resource.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
    }),
    prisma.resource.count({ where }),
]);

return {
    data: items,
    pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    },
};
```

### Merchant Billing

`MerchantPlan` stores the monthly subscription price, sales commission percentage, and separate AI input/output token rates per million tokens. A merchant's `MerchantSubscription` tracks the monthly billing period. `MerchantAIUsage` stores token counts and the applied rate snapshots.

`MerchantInvoice` combines the subscription fee, AI usage, and sales commissions for a monthly period. Commissions use the discounted item subtotal, excluding delivery and tax. `MerchantBillingPayment` records payments against those invoices.

### Delivery Providers

`DeliveryProvider` stores provider configuration. Merchants connect accounts through `MerchantDeliveryAccount`, and `Shipment` links an order to a provider with tracking details. Encrypt provider credentials before storing them and never log them.

### Transactions

Use transactions for operations that must keep multiple database writes consistent, such as:

- creating a resource and its audit log;
- updating authentication state and creating tokens;
- scheduling email work;
- coordinating resource mutations with notifications.

Pass the transaction client to related repository functions. Do not open independent transactions around code that already owns a transaction.

### Migration Workflow

```bash
npm run prisma:generate
npm run db:migrate:dev
npm run db:migrate:prod
npm run prisma:studio
```

Before deploying schema changes:

1. Edit `prisma/schema.prisma`.
2. Generate a migration.
3. Inspect the generated SQL.
4. Commit the schema and migration.
5. Generate the client.
6. Deploy migrations.

## Logging and Notifications

The log model stores audit information such as:

- optional user identifier;
- resource type;
- action;
- optional JSON details;
- timestamps.

Create logs from the same transaction as the associated mutation:

```js
await logRepository.createLog({
    userId,
    resourceType,
    action,
    details,
}, tx);
```

The notification model stores in-app notifications for users. Create notifications through the notification repository rather than directly from controllers.

## Email

Email sending is centralized in `src/services/email.service.js`.

Supported providers:

- Nodemailer for SMTP;
- Brevo for transactional API delivery.

The provider is selected from environment configuration.

Only authentication email templates are currently retained: email verification and password reset. Use `sendEmail()` with these templates.

Email HTML must escape dynamic values. Action URLs must use HTTP or HTTPS.

Do not send provider credentials or provider responses containing sensitive data into logs or documentation.

## CAPTCHA

The CAPTCHA middleware verifies Google reCAPTCHA server-side.

The endpoint must:

1. Accept `captchaToken`.
2. Validate it with Zod.
3. Apply the CAPTCHA middleware after validation.
4. Treat provider success and score thresholds according to existing configuration.

CAPTCHA bypasses or relaxed behavior must remain development-only.

## File Storage

Uploads use Multer for multipart parsing and S3-compatible object storage for persistence. Merchant verification documents are uploaded as `multipart/form-data` using the `file` field; only the backend-generated storage key is persisted, and responses contain short-lived signed download URLs. Object storage must be configured before uploading or retrieving documents.

For image uploads:

1. Apply the upload middleware.
2. Validate the file size.
3. Validate the text fields with Zod.
4. Upload through the storage service.
5. Save only the intended public and storage paths.
6. Delete newly uploaded objects if a later operation fails.

Never trust client-provided file names or public URLs as authoritative storage paths.

## Shared Utilities

The `src/utils/` folder is fixed. Use these implementations directly and do not create replacement versions in feature modules.

### `AppError`

Location: `src/utils/AppError.js`

```js
export class AppError extends Error {
    constructor(
        message,
        statusCode = 500,
        code = 'INTERNAL_SERVER_ERROR',
        errors = [],
    ) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.errors = errors;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}
```

### `asyncHandler`

Location: `src/utils/asyncHandler.js`

```js
export const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};
```

## Error Handling

Use the application's `AppError` and module-specific error maps.

```js
throw Errors.BAD_REQUEST('Invalid input');
throw ModuleErrors.RESOURCE_NOT_FOUND();
```

Return module-specific errors from services and repositories, not HTTP response objects.

The centralized `errorHandler` maps `AppError` instances and unexpected exceptions to the established API response contract.

Do not expose stack traces or internal provider errors in production responses.

## Pagination

For paginated resources:

- Validate `page` and `limit` with Zod.
- Default values consistently in the validator or service.
- Use `skip: (page - 1) * limit`.
- Use `take: limit`.
- Execute count and row queries with `Promise.all`.
- Return a normalized pagination object.

Return outer success fields consistently:

```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 0,
      "totalPages": 0
    }
  },
  "code": "RESOURCE_LIST_SUCCESS",
  "message": "Resources fetched successfully."
}
```

## Implementing a Feature

Use this workflow:

1. Inspect comparable modules and existing Prisma models.
2. Add or update the Prisma model and migration.
3. Create the validator.
4. Create the repository.
5. Create the service.
6. Create the controller.
7. Create and mount the route.
8. Add module-specific errors.
9. Add tests when a test framework exists.
10. Update documentation for new public behavior.

Example repository:

```js
import prisma from '../../config/prisma.js';

export const createResource = async (data) => {
    return prisma.resource.create({ data });
};
```

Example service:

```js
import * as resourceRepository from './resource.repository.js';

export const createResource = async (data) => {
    return resourceRepository.createResource(data);
};
```

Example controller:

```js
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as resourceService from './resource.service.js';

export const createResource = asyncHandler(async (req, res) => {
    const resource = await resourceService.createResource(req.body);
    res.status(201).json({
        success: true,
        data: resource,
        code: 'RESOURCE_CREATE_SUCCESS',
        message: 'Resource created successfully.',
    });
});
```

Example route:

```js
import { Router } from 'express';
import * as resourceController from './resource.controller.js';
import * as authMiddleware from '../../middleware/auth.middleware.js';
import * as roleMiddleware from '../../middleware/role.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import { createResourceSchema } from './resource.validator.js';

const resourceRoutes = Router();

resourceRoutes.use(
    authMiddleware.authenticate,
    authMiddleware.accountGuard({
        verified: true,
        accepted: true,
        completed: true,
    }),
);
resourceRoutes.use(roleMiddleware.authorize(['admin']));
resourceRoutes.post(
    '/',
    validate(createResourceSchema),
    resourceController.createResource,
);

export default resourceRoutes;
```

Register and mount the router:

```js
app.use('/api/v1/resources', resourceRoutes);
```

Verify:

- Prisma generation.
- Development migrations.
- Missing and invalid authentication.
- Missing and invalid authorization.
- Successful and failing API requests.
- Logs and notification behavior.
- Upload cleanup and provider failures.

## Security

- Enable Helmet and disable `x-powered-by`.
- Allow CORS only for the configured frontend origin.
- Use credentialed cookie requests only where required.
- Parse JSON with an explicit size limit.
- Store access and refresh tokens in HTTP-only cookies.
- Hash passwords with bcrypt.
- Verify JWT issuer, audience, signature, expiration, and payload shape.
- Verify Google ID tokens against the configured client ID.
- Verify CAPTCHA server-side.
- Load provider credentials only from environment variables.
- Escape dynamic HTML email content.
- Validate action URLs.
- Treat maintenance mode as a 503 response.
- Never commit secrets or copy `.env` values into documentation.

## Background Jobs

Important periodic work is exposed as an idempotent maintenance batch. It expires reservations, deals, subscriptions/invoices, and recommendations; starts or completes campaigns; and removes expired authentication tokens. It is intentionally not run on an in-memory application timer.

Schedule `npm run jobs:maintenance` with the deployment platform's persistent scheduler (for example, Windows Task Scheduler or a host/container cron service). Use a single schedule per environment and monitor the command's exit code and structured logs. Email/push delivery outboxes and inventory-expiry alert delivery still require a configured persistent notification provider/queue.

## Commands

Run commands from `Backend/`.

```bash
npm install
copy .env.example .env
npm run dev
npm start
npm run admin:create
npm run seed:categories
npm run seed:brands
npm run seed:catalog
npm test
npm run jobs:maintenance
npm run prisma:generate
npm run prisma:migrate
npm run db:migrate:dev
npm run db:migrate:prod
npm run prisma:studio
```

Required environment variable groups include:

- server and CORS;
- database;
- JWT;
- OAuth;
- CAPTCHA;
- email;
- object storage;
- optional AI, payments, and delivery integrations.

Do not copy real values from environment files into source, diffs, logs, or documentation.
`DATABASE_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` are required at startup. Optional integrations can remain unset until their modules are used; email auth additionally requires SMTP/Brevo settings and `FRONTEND_URL`. The checked-in migration history came from a legacy project and must be reconciled with `prisma/schema.prisma` before running migration commands.

To create the initial administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 10 characters and at most 72 UTF-8 bytes) in the backend environment; `ADMIN_NAME` is optional. When both credentials are configured, `npm start` and `npm run dev` create the administrator on startup if the email is unused. Run `npm run admin:create` to create it explicitly. This setup is idempotent and will not promote an existing non-admin account or overwrite an existing administrator's credentials. Never use a default or shared password.

Seed the catalog with `npm run seed:categories` or `npm run seed:brands`, or use `npm run seed:catalog` for both. The scripts add the default marketplace categories and brands, skip rows with existing slugs, and leave existing records unchanged.

Seed Algeria's 58 wilayas from `data/wilaya.json` with `npm run seed:wilayas`. `npm run seed:communes` downloads the public commune dataset from `https://api.openadmindata.org/api/v1/dz/commune.json`; no API credentials are required. `npm run seed:locations` seeds both. Commune records use the API's English and Arabic names, derive their Wilaya from the source identifier, and map to stable numeric IDs required by the database. The importer validates the complete response, upserts records, and never deletes existing locations.

## Development Rules

1. Inspect existing implementations before adding reusable code.
2. Preserve the route-controller-service-repository boundary.
3. Preserve established response contracts.
4. Reuse middleware, services, repositories, utilities, and integrations.
5. Never duplicate authentication, CAPTCHA, email, JWT, or storage implementations.
6. Never place Prisma queries in controllers.
7. Never place business decisions in route files.
8. Validate body, query, and route parameters with Zod.
9. Use `AppError`, module error maps, `asyncHandler`, and centralized error handling.
10. Do not introduce unnecessary dependencies.
11. Do not modify unrelated code.
12. Do not break public API contracts without an explicit requirement.
13. Use transactions for mutations that require consistent cross-resource writes.
14. Pass transaction clients to dependent repositories.
15. Preserve security behavior for tokens, cookies, CAPTCHA, uploads, and secrets.
16. Update documentation when introducing a public API or architectural pattern.
17. If behavior is unclear, inspect the route, validator, controller, service, repository, and error files before assuming implementation.
