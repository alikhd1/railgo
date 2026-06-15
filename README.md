# RailGo 🚆

A rail-freight logistics platform for shipments from **China → Iran**. Customers upload their
Proforma Invoice and Packing List, RailGo extracts the cargo data with AI (GPT-4o vision),
computes CBM-based pricing instantly, and routes the order to an expert for approval before
payment and dispatch.

- **Origins:** Xi'an, Shenzhen
- **Destination:** Any Iranian city
- **Load types:** LCL, FCL (40HQ)
- **Service tiers:** Express (15–20 days), Regular (45 days)
- **Pricing unit:** CBM (cubic meter)
- **Roles:** Customer, Expert, Admin

---

## Tech Stack

| Layer        | Choice                              |
| ------------ | ----------------------------------- |
| Framework    | Next.js 14 (App Router)             |
| Backend      | Next.js API Routes                  |
| ORM          | Prisma                              |
| Database     | PostgreSQL                          |
| Auth         | JWT in httpOnly cookies (`jose`)    |
| Styling      | Tailwind CSS                        |
| AI           | OpenAI API (GPT-4o vision + chat)   |
| File storage | Local (`/uploads`)                  |
| Validation   | Zod                                 |

---

## 1. Prerequisites

- **Node.js** 18.17+ (Node 20 recommended)
- **PostgreSQL** 14+ running locally or remotely
- An **OpenAI API key** with access to `gpt-4o` (optional — the app degrades gracefully to a
  manual review form if the key is missing)

---

## 2. Setup & Run

```bash
# 1. Clone
git clone <your-repo-url> railgo
cd railgo

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
#   → edit .env and set DATABASE_URL, JWT_SECRET, OPENAI_API_KEY

# 4. Create the database schema
npx prisma migrate dev --name init

# 5. Seed users, pricing rules and settings
npx prisma db seed

# 6. Start the dev server
npm run dev
```

Open <http://localhost:3000>.

---

## 3. Default Credentials

| Role   | Email               | Password    |
| ------ | ------------------- | ----------- |
| Admin  | `admin@railgo.com`  | `admin123`  |
| Expert | `expert@railgo.com` | `expert123` |

Register any new account through `/register` — new sign-ups are created as **Customer**.
An admin can promote users to Expert/Admin from **Admin → Users**.

---

## 4. Project Structure

```
railgo/
├── prisma/
│   ├── schema.prisma         # Models: User, Order, Shipment, Document,
│   │                         #         PricingRule, Approval, SystemSetting
│   └── seed.ts               # Seeds admin/expert users, pricing rules, exchange rate
├── middleware.ts             # Edge middleware — page-level route protection
├── src/
│   ├── app/
│   │   ├── layout.tsx        # Root layout (fonts, global CSS)
│   │   ├── page.tsx          # Public landing page
│   │   ├── (auth)/           # /login, /register
│   │   ├── dashboard/        # Stats + recent orders
│   │   ├── orders/           # List, 4-step creation wizard, detail view
│   │   ├── admin/            # /admin/pricing, /admin/users (admin only)
│   │   └── api/              # Route handlers (see API table below)
│   ├── lib/
│   │   ├── prisma.ts         # Prisma client singleton
│   │   ├── auth.ts           # JWT sign/verify + cookie helpers (jose, bcrypt)
│   │   ├── middleware.ts     # withAuth() role-guard HOF for API routes
│   │   ├── pricing-engine.ts # CBM calc + price formula + IRR conversion
│   │   └── ai-extractor.ts   # GPT-4o vision extraction + dangerous-goods detection
│   ├── components/
│   │   ├── ui/               # Button, Input/Select, Badge, Card, Modal
│   │   ├── layout/           # Sidebar, Navbar, DashboardShell
│   │   └── orders/           # OrderCard, StatusBadge, UploadZone
│   └── types/                # Shared TypeScript types
└── uploads/                  # Uploaded documents (served via /api/files/:name)
```

### API routes

| Method | Route                       | Access          | Purpose                              |
| ------ | --------------------------- | --------------- | ------------------------------------ |
| POST   | `/api/estimate`             | public          | Homepage price calculator (no auth)  |
| POST   | `/api/auth/register`        | public          | Create account (Customer)            |
| POST   | `/api/auth/login`           | public          | Login, set cookie                    |
| POST   | `/api/auth/logout`          | public          | Clear cookie                         |
| GET    | `/api/auth/me`              | authed          | Current session user                 |
| GET    | `/api/orders`               | authed          | List (own for customer, all staff)   |
| POST   | `/api/orders`               | authed          | Create DRAFT order                   |
| GET    | `/api/orders/:id`           | authed          | Order detail                         |
| PATCH  | `/api/orders/:id`           | authed          | Update fields / status / shipment    |
| POST   | `/api/orders/:id/approve`   | expert/admin    | Approve or reject                    |
| POST   | `/api/documents/upload`     | authed          | Multipart upload + AI extraction     |
| GET    | `/api/files/:name`          | authed          | Stream an uploaded document          |
| GET    | `/api/pricing`              | admin           | List pricing rules + exchange rate   |
| PUT    | `/api/pricing`              | admin           | Update pricing rules + exchange rate |
| GET    | `/api/admin/users`          | admin           | List users                           |
| PATCH  | `/api/admin/users`          | admin           | Change a user's role                 |

All routes return a consistent `{ data, error }` envelope and validate input with Zod.

---

## 5. Pricing Logic

```
cbm        = (lengthCm × widthCm × heightCm) / 1,000,000
totalCbm   = cbm × quantity

priceUsd   = baseRatePerCbm × totalCbm × cargoFactor × dangerFactor
priceUsd   = max(priceUsd, minCharge)

priceIrr   = priceUsd × exchangeRate          # from SystemSetting

deposit    = priceUsd × 30%
balance    = priceUsd − deposit
```

`routeFactor` / `speedFactor` are baked into each rule's `baseRatePerCbm` (rules are keyed by
`originCity + serviceType + shippingType`). `dangerFactor` applies only when the shipment is
flagged dangerous.

Seeded base rates (editable by Admin):

| Service | LCL       | FCL       |
| ------- | --------- | --------- |
| Regular | $150/CBM  | $120/CBM  |
| Express | $210/CBM  | $180/CBM  |

---

## 6. How to Add / Change a Pricing Rule

Pricing rules are keyed uniquely by `(originCity, serviceType, shippingType)`.

**Edit existing rates (recommended):**

1. Log in as **Admin**.
2. Go to **Admin → Pricing** (`/admin/pricing`).
3. Edit `Base $/CBM`, `Min charge`, `Cargo factor`, or `Danger factor` inline.
4. Adjust the **Exchange rate** (IRR per USD) if needed.
5. Click **Save changes**.

**Add a brand-new rule (e.g. a new origin city):**

Add it to the seed matrix in [`prisma/seed.ts`](prisma/seed.ts) (extend `ORIGINS` or the rate
maps) and re-run `npx prisma db seed`, or insert directly:

```sql
INSERT INTO "PricingRule"
  (id, "originCity", "serviceType", "shippingType", "baseRatePerCbm", "minCharge", "cargoFactor", "dangerFactor")
VALUES
  (gen_random_uuid(), 'Chengdu', 'REGULAR', 'LCL', 160, 75, 1.0, 1.5);
```

New rules appear automatically in the Admin → Pricing table.

---

## Environment Variables

| Variable              | Description                                  |
| --------------------- | -------------------------------------------- |
| `DATABASE_URL`        | PostgreSQL connection string                 |
| `JWT_SECRET`          | Secret used to sign session JWTs             |
| `OPENAI_API_KEY`      | OpenAI key for GPT-4o extraction (optional)  |
| `EXCHANGE_RATE`       | Fallback IRR/USD rate if not set in DB        |
| `UPLOAD_DIR`          | Directory for uploaded files (default `./uploads`) |
| `NEXT_PUBLIC_APP_URL` | App base URL                                 |

---

## Localization & Branding

- The UI is **Persian (فارسی)** and renders **right-to-left** (`<html lang="fa" dir="rtl">` in
  [src/app/layout.tsx](src/app/layout.tsx)), using the **Vazirmatn** font loaded locally via
  `next/font/local` from `src/app/fonts/Vazirmatn-FD-Medium.ttf`.
- The **homepage** (`/`) includes a public **order estimate calculator** that calls `POST
  /api/estimate` — visitors can price a shipment (origin, service, shipping type, dimensions,
  quantity, dangerous-goods flag) before signing up.
- The logo is an inline SVG in [src/components/ui/Logo.tsx](src/components/ui/Logo.tsx) (with a
  standalone copy at [public/logo.svg](public/logo.svg)). To use the exact raster artwork instead,
  drop it at `public/logo.png` and swap the component body for `<img src="/logo.png" alt="RailGo" />`.

## Notes

- If `OPENAI_API_KEY` is unset, document upload still works — extraction returns an empty
  structure (with keyword-based dangerous-goods detection) for manual entry in the review step.
- Uploaded files are stored on local disk and streamed through an authenticated route
  (`/api/files/:name`); they are never publicly exposed.
- Order status flow: `DRAFT → PENDING_REVIEW → APPROVED | REJECTED → PAID → SHIPPED → DELIVERED`.
