# iPad ESP32 BLE Inventory MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cloud-hosted MVP that imports the 502-device iPad CSV, creates 17 charging-cart inventories including matching teacher iPads, accepts ESP32-C3 BLE scan reports, and shows administrator dashboard/search/anomaly views.

**Architecture:** Use a Next.js app as both the admin web UI and backend API, backed by Supabase PostgreSQL. ESP32-C3 scanners report batched BLE observations to authenticated API routes; the app computes likely cart status from recent observations while marking BLE-only results as suspected evidence.

**Tech Stack:** Next.js 15 App Router, TypeScript, Vitest, Supabase PostgreSQL, `@supabase/supabase-js`, Zod, Papa Parse, Tailwind CSS, Arduino ESP32-C3 firmware with NimBLE-Arduino and WiFiClientSecure.

---

## Source Documents

- Design spec: `docs/superpowers/specs/2026-06-26-ipad-esp32-ble-inventory-design.md`
- Current asset CSV: `/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv`

## File Structure

Create this structure from the empty project folder:

```text
.
├── README.md
├── package.json
├── next.config.ts
├── tsconfig.json
├── vitest.config.ts
├── postcss.config.mjs
├── eslint.config.mjs
├── .env.example
├── docs/
│   └── superpowers/
│       ├── specs/
│       │   └── 2026-06-26-ipad-esp32-ble-inventory-design.md
│       └── plans/
│           └── 2026-06-26-ipad-esp32-ble-inventory-mvp.md
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/
│   │   │   │   ├── anomalies/route.ts
│   │   │   │   ├── carts/route.ts
│   │   │   │   ├── import-assets/route.ts
│   │   │   │   ├── ipads/route.ts
│   │   │   │   └── scanners/route.ts
│   │   │   └── scanner/
│   │   │       ├── heartbeat/route.ts
│   │   │       └── observations/route.ts
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── anomalies/page.tsx
│   │   ├── carts/[cartCode]/page.tsx
│   │   ├── import/page.tsx
│   │   └── ipads/page.tsx
│   ├── components/
│   │   ├── AnomalyTable.tsx
│   │   ├── CartStatusTable.tsx
│   │   ├── ImportForm.tsx
│   │   ├── IpadSearch.tsx
│   │   └── Nav.tsx
│   ├── lib/
│   │   ├── adminAuth.ts
│   │   ├── assetImport.ts
│   │   ├── cartStatus.ts
│   │   ├── importPersistence.ts
│   │   ├── scannerAuth.ts
│   │   ├── scannerPayload.ts
│   │   └── supabase.ts
│   └── test/
│       ├── assetImport.test.ts
│       ├── cartStatus.test.ts
│       ├── scannerAuth.test.ts
│       └── scannerPayload.test.ts
└── firmware/
    └── esp32-c3-scanner/
        ├── esp32-c3-scanner.ino
        └── config.example.h
```

Responsibility boundaries:

- `src/lib/assetImport.ts`: Parse and validate the CSV, derive carts/roles.
- `src/lib/importPersistence.ts`: Upsert parsed carts and iPads into Supabase.
- `src/lib/scannerPayload.ts`: Validate scanner heartbeat and observation payloads.
- `src/lib/scannerAuth.ts`: Hash and verify scanner tokens.
- `src/lib/cartStatus.ts`: Convert inventory and observations into suspected status.
- `src/lib/supabase.ts`: Create server-side Supabase clients.
- API route files: Thin HTTP adapters that call library functions and database operations.
- React components: Present already-computed data without embedding matching rules.
- Firmware folder: ESP32-C3 scanner starter that can post to the API.

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `next.config.ts`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `postcss.config.mjs`
- Create: `eslint.config.mjs`
- Create: `.env.example`
- Create: `src/app/globals.css`
- Create: `src/app/layout.tsx`
- Create: `README.md`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "ipad-esp32-ble-inventory",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "next": "^15.0.0",
    "papaparse": "^5.4.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/papaparse": "^5.3.14",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "eslint": "^9.0.0",
    "eslint-config-next": "^15.0.0",
    "autoprefixer": "^10.4.20",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Add TypeScript and Next config**

`next.config.ts`:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true
};

export default nextConfig;
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "es2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx"],
  "exclude": ["node_modules"]
}
```

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["src/test/**/*.test.ts"]
  },
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname
    }
  }
});
```

- [ ] **Step 3: Add styling and lint config**

`postcss.config.mjs`:

```js
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {}
  }
};

export default config;
```

`eslint.config.mjs`:

```js
import next from "eslint-config-next";

export default [...next];
```

`src/app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: light;
}

body {
  margin: 0;
  background: #f7f8fa;
  color: #171717;
  font-family: Arial, Helvetica, sans-serif;
}

a {
  color: inherit;
  text-decoration: none;
}
```

- [ ] **Step 4: Add environment and app shell files**

`.env.example`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co
SUPABASE_SERVICE_ROLE_KEY=replace-with-service-role-key
ADMIN_SHARED_SECRET=replace-with-long-random-admin-secret
SCANNER_TOKEN_PEPPER=replace-with-long-random-scanner-pepper
```

`src/app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "iPad Inventory",
  description: "School iPad cart inventory dashboard"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
```

`README.md`:

```md
# iPad ESP32 BLE Inventory

Cloud-hosted dashboard for school iPad charging-cart inventory using ESP32-C3 BLE scanners.

## Development

```bash
npm install
cp .env.example .env.local
npm run test
npm run dev
```

## MVP Accuracy Model

Passive BLE scan results are treated as suspected evidence. The dashboard should not label a device as confirmed present unless a future active iPad check-in mechanism is added.
```

- [ ] **Step 5: Install dependencies**

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and install exits with code 0.

- [ ] **Step 6: Run tests and build checks**

Run:

```bash
npm run test
npm run build
```

Expected: Vitest reports no test files or all tests passing; Next build completes after page files are added in later tasks.

- [ ] **Step 7: Commit**

If this folder is not a git repository, initialize it first:

```bash
git init
git add .
git commit -m "chore: scaffold ipad inventory app"
```

Expected: commit succeeds.

## Task 2: Database Schema

**Files:**
- Create: `supabase/migrations/0001_initial_schema.sql`

- [ ] **Step 1: Create initial Supabase migration**

```sql
create extension if not exists pgcrypto;

create type ipad_role as enum ('student', 'teacher', 'special');
create type match_method as enum ('display_name', 'bluetooth_mac_reference', 'unknown');
create type cart_status as enum ('normal', 'warning', 'offline', 'unknown');

create table carts (
  id uuid primary key default gen_random_uuid(),
  cart_code text not null unique,
  name text not null,
  sort_order integer not null,
  is_required_inventory boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ipads (
  id uuid primary key default gen_random_uuid(),
  display_name text not null unique,
  username text not null unique,
  role ipad_role not null,
  cart_id uuid references carts(id),
  seat_label text,
  serial_number text not null unique,
  udid text not null unique,
  wifi_mac text not null,
  bluetooth_mac text not null,
  os_version text not null,
  ble_capability text not null,
  source_last_inventory_update timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table scanners (
  id uuid primary key default gen_random_uuid(),
  scanner_code text not null unique,
  cart_id uuid not null references carts(id),
  name text not null,
  token_hash text not null,
  firmware_version text,
  last_seen_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ble_observations (
  id uuid primary key default gen_random_uuid(),
  scanner_id uuid not null references scanners(id),
  observed_at timestamptz not null,
  received_at timestamptz not null default now(),
  ble_name text,
  ble_address text,
  rssi integer not null,
  raw_payload jsonb not null default '{}'::jsonb,
  matched_ipad_id uuid references ipads(id),
  match_method match_method not null default 'unknown',
  confidence numeric not null default 0,
  created_at timestamptz not null default now()
);

create table cart_status_snapshots (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts(id),
  calculated_at timestamptz not null default now(),
  expected_count integer not null,
  likely_present_count integer not null,
  suspected_missing_count integer not null,
  unexpected_count integer not null,
  scanner_online boolean not null,
  status cart_status not null,
  details jsonb not null default '{}'::jsonb
);

create index idx_ipads_cart_id on ipads(cart_id);
create index idx_scanners_cart_id on scanners(cart_id);
create index idx_ble_observations_scanner_time on ble_observations(scanner_id, observed_at desc);
create index idx_ble_observations_matched_ipad_time on ble_observations(matched_ipad_id, observed_at desc);
create index idx_cart_status_snapshots_cart_time on cart_status_snapshots(cart_id, calculated_at desc);
```

- [ ] **Step 2: Apply migration to Supabase**

Run with a configured Supabase project:

```bash
supabase db push
```

Expected: migration applies without SQL errors and all tables are visible in Supabase.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0001_initial_schema.sql
git commit -m "feat: add initial inventory database schema"
```

Expected: commit succeeds.

## Task 3: CSV Asset Import Parser

**Files:**
- Create: `src/lib/assetImport.ts`
- Create: `src/test/assetImport.test.ts`

- [ ] **Step 1: Write failing parser tests**

`src/test/assetImport.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { parseAssetCsv } from "@/lib/assetImport";

const csv = `Display Name,Username,Wi-Fi MAC Address,IP Address,Asset Tag,Serial Number,OS Version,Bluetooth Low Energy Capability,Last Inventory Update,UDID,Device ID,Bluetooth MAC Address
YZES_IPAD9_001,01_學生01,60:95:BD:29:26:C7,163.26.45.250,,LL6F5XQGVV,26.4.2,Capable,2026-06-24 01:06:44,00008030-00050DD90C43C02E, ,60:95:BD:2B:BB:2A
YZES_IPAD9_028,教師_01,60:95:BD:AA:AA:AA,163.26.45.250,,TEACHER01,26.5,Capable,2026-06-24 01:06:44,teacher-udid-01, ,60:95:BD:BB:BB:BB
YZES_SPECIAL_001,漁光01,60:95:BD:CC:CC:CC,163.26.45.250,,SPECIAL01,26.5,Capable,2026-06-24 01:06:44,special-udid-01, ,60:95:BD:DD:DD:DD
`;

describe("parseAssetCsv", () => {
  it("maps student and teacher records to the same cart", () => {
    const result = parseAssetCsv(csv);

    expect(result.errors).toEqual([]);
    expect(result.carts).toContainEqual({
      cartCode: "CART-01",
      name: "第 1 車",
      sortOrder: 1,
      isRequiredInventory: true
    });
    expect(result.ipads[0]).toMatchObject({
      displayName: "YZES_IPAD9_001",
      username: "01_學生01",
      role: "student",
      cartCode: "CART-01",
      seatLabel: "01"
    });
    expect(result.ipads[1]).toMatchObject({
      displayName: "YZES_IPAD9_028",
      username: "教師_01",
      role: "teacher",
      cartCode: "CART-01",
      seatLabel: "教師"
    });
  });

  it("keeps special devices outside required carts", () => {
    const result = parseAssetCsv(csv);

    expect(result.ipads[2]).toMatchObject({
      displayName: "YZES_SPECIAL_001",
      username: "漁光01",
      role: "special",
      cartCode: null,
      seatLabel: "漁光01"
    });
  });

  it("reports duplicate display names", () => {
    const duplicateCsv = `${csv}YZES_IPAD9_001,01_學生02,60:95:BD:11:11:11,163.26.45.250,,OTHER01,26.5,Capable,2026-06-24 01:06:44,other-udid, ,60:95:BD:22:22:22\n`;

    const result = parseAssetCsv(duplicateCsv);

    expect(result.errors).toContain("Duplicate Display Name: YZES_IPAD9_001");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm run test -- src/test/assetImport.test.ts
```

Expected: FAIL because `src/lib/assetImport.ts` does not exist.

- [ ] **Step 3: Implement parser**

`src/lib/assetImport.ts`:

```ts
import Papa from "papaparse";

export type ImportedCart = {
  cartCode: string;
  name: string;
  sortOrder: number;
  isRequiredInventory: boolean;
};

export type ImportedIpad = {
  displayName: string;
  username: string;
  role: "student" | "teacher" | "special";
  cartCode: string | null;
  seatLabel: string | null;
  serialNumber: string;
  udid: string;
  wifiMac: string;
  bluetoothMac: string;
  osVersion: string;
  bleCapability: string;
  sourceLastInventoryUpdate: string;
};

export type ImportPreview = {
  carts: ImportedCart[];
  ipads: ImportedIpad[];
  errors: string[];
  warnings: string[];
};

type RawAssetRow = {
  "Display Name": string;
  Username: string;
  "Wi-Fi MAC Address": string;
  "IP Address": string;
  "Asset Tag": string;
  "Serial Number": string;
  "OS Version": string;
  "Bluetooth Low Energy Capability": string;
  "Last Inventory Update": string;
  UDID: string;
  "Device ID": string;
  "Bluetooth MAC Address": string;
};

const REQUIRED_COLUMNS = [
  "Display Name",
  "Username",
  "Wi-Fi MAC Address",
  "Serial Number",
  "OS Version",
  "Bluetooth Low Energy Capability",
  "Last Inventory Update",
  "UDID",
  "Bluetooth MAC Address"
] as const;

export function parseAssetCsv(csvText: string): ImportPreview {
  const parsed = Papa.parse<RawAssetRow>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim()
  });

  const errors: string[] = [];
  const warnings: string[] = [];

  const fields = parsed.meta.fields ?? [];
  for (const column of REQUIRED_COLUMNS) {
    if (!fields.includes(column)) {
      errors.push(`Missing required column: ${column}`);
    }
  }

  if (parsed.errors.length > 0) {
    for (const error of parsed.errors) {
      errors.push(`CSV parse error on row ${error.row}: ${error.message}`);
    }
  }

  const seenDisplayNames = new Set<string>();
  const seenUsernames = new Set<string>();
  const seenSerials = new Set<string>();
  const seenUdids = new Set<string>();
  const cartMap = new Map<string, ImportedCart>();
  const ipads: ImportedIpad[] = [];

  for (const row of parsed.data) {
    const displayName = clean(row["Display Name"]);
    const username = clean(row.Username);
    const serialNumber = clean(row["Serial Number"]);
    const udid = clean(row.UDID);

    addDuplicateError(errors, seenDisplayNames, displayName, "Display Name");
    addDuplicateError(errors, seenUsernames, username, "Username");
    addDuplicateError(errors, seenSerials, serialNumber, "Serial Number");
    addDuplicateError(errors, seenUdids, udid, "UDID");

    const cartInfo = parseUsername(username);
    if (cartInfo.cartCode !== null && !cartMap.has(cartInfo.cartCode)) {
      cartMap.set(cartInfo.cartCode, {
        cartCode: cartInfo.cartCode,
        name: `第 ${cartInfo.sortOrder} 車`,
        sortOrder: cartInfo.sortOrder,
        isRequiredInventory: true
      });
    }

    ipads.push({
      displayName,
      username,
      role: cartInfo.role,
      cartCode: cartInfo.cartCode,
      seatLabel: cartInfo.seatLabel,
      serialNumber,
      udid,
      wifiMac: clean(row["Wi-Fi MAC Address"]),
      bluetoothMac: clean(row["Bluetooth MAC Address"]),
      osVersion: clean(row["OS Version"]),
      bleCapability: clean(row["Bluetooth Low Energy Capability"]),
      sourceLastInventoryUpdate: normalizeTaiwanTimestamp(clean(row["Last Inventory Update"]))
    });
  }

  const carts = Array.from(cartMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  for (let cartNumber = 1; cartNumber <= 17; cartNumber += 1) {
    const cartCode = `CART-${String(cartNumber).padStart(2, "0")}`;
    if (!carts.some((cart) => cart.cartCode === cartCode)) {
      warnings.push(`No devices parsed for ${cartCode}`);
    }
    if (!ipads.some((ipad) => ipad.username === `教師_${String(cartNumber).padStart(2, "0")}`)) {
      warnings.push(`Missing teacher iPad for ${cartCode}`);
    }
  }

  return { carts, ipads, errors, warnings };
}

function parseUsername(username: string): Pick<ImportedIpad, "role" | "cartCode" | "seatLabel"> & { sortOrder: number } {
  const studentMatch = username.match(/^(\d{2})_學生(\d{2})$/);
  if (studentMatch) {
    const cartNumber = Number(studentMatch[1]);
    return {
      role: "student",
      cartCode: `CART-${studentMatch[1]}`,
      seatLabel: studentMatch[2],
      sortOrder: cartNumber
    };
  }

  const teacherMatch = username.match(/^教師_(\d{2})$/);
  if (teacherMatch) {
    const cartNumber = Number(teacherMatch[1]);
    return {
      role: "teacher",
      cartCode: `CART-${teacherMatch[1]}`,
      seatLabel: "教師",
      sortOrder: cartNumber
    };
  }

  return {
    role: "special",
    cartCode: null,
    seatLabel: username,
    sortOrder: 999
  };
}

function addDuplicateError(errors: string[], seen: Set<string>, value: string, label: string) {
  if (value.length === 0) {
    errors.push(`Missing ${label}`);
    return;
  }

  if (seen.has(value)) {
    errors.push(`Duplicate ${label}: ${value}`);
    return;
  }

  seen.add(value);
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

function normalizeTaiwanTimestamp(value: string): string {
  return value.includes("T") ? value : value.replace(" ", "T") + "+08:00";
}
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm run test -- src/test/assetImport.test.ts
```

Expected: PASS.

- [ ] **Step 5: Run parser against the real CSV**

Run:

```bash
wc -l "/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv"
```

Expected: prints `503`, which is one header row plus 502 iPad rows.

- [ ] **Step 6: Commit**

```bash
git add src/lib/assetImport.ts src/test/assetImport.test.ts
git commit -m "feat: parse ipad asset csv"
```

Expected: commit succeeds.

## Task 4: Scanner Payload Validation

**Files:**
- Create: `src/lib/scannerPayload.ts`
- Create: `src/test/scannerPayload.test.ts`

- [ ] **Step 1: Write failing payload tests**

`src/test/scannerPayload.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { parseHeartbeatPayload, parseObservationPayload } from "@/lib/scannerPayload";

describe("scanner payload validation", () => {
  it("accepts a valid heartbeat", () => {
    expect(
      parseHeartbeatPayload({
        scanner_id: "scanner-cart-01",
        firmware_version: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      firmwareVersion: "0.1.0",
      timestamp: "2026-06-26T12:00:00+08:00"
    });
  });

  it("accepts valid observations", () => {
    const result = parseObservationPayload({
      scanner_id: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [
        {
          ble_name: "YZES_IPAD9_001",
          ble_address: "60:95:BD:2B:BB:2A",
          rssi: -61
        }
      ]
    });

    expect(result.observations[0]).toEqual({
      bleName: "YZES_IPAD9_001",
      bleAddress: "60:95:BD:2B:BB:2A",
      rssi: -61
    });
  });

  it("rejects impossible RSSI values", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: "bad", ble_address: "aa", rssi: 1 }]
      })
    ).toThrow("Invalid scanner observation payload");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm run test -- src/test/scannerPayload.test.ts
```

Expected: FAIL because `scannerPayload.ts` does not exist.

- [ ] **Step 3: Implement payload validation**

`src/lib/scannerPayload.ts`:

```ts
import { z } from "zod";

const timestampSchema = z.string().datetime({ offset: true });

const heartbeatSchema = z.object({
  scanner_id: z.string().min(3),
  firmware_version: z.string().min(1),
  timestamp: timestampSchema
});

const observationSchema = z.object({
  ble_name: z.string().trim().min(1).nullable().optional(),
  ble_address: z.string().trim().min(1).nullable().optional(),
  rssi: z.number().int().min(-127).max(-1)
});

const observationPayloadSchema = z.object({
  scanner_id: z.string().min(3),
  timestamp: timestampSchema,
  observations: z.array(observationSchema).max(300)
});

export type HeartbeatPayload = {
  scannerId: string;
  firmwareVersion: string;
  timestamp: string;
};

export type ObservationPayload = {
  scannerId: string;
  timestamp: string;
  observations: Array<{
    bleName: string | null;
    bleAddress: string | null;
    rssi: number;
  }>;
};

export function parseHeartbeatPayload(input: unknown): HeartbeatPayload {
  const parsed = heartbeatSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Invalid scanner heartbeat payload");
  }

  return {
    scannerId: parsed.data.scanner_id,
    firmwareVersion: parsed.data.firmware_version,
    timestamp: parsed.data.timestamp
  };
}

export function parseObservationPayload(input: unknown): ObservationPayload {
  const parsed = observationPayloadSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Invalid scanner observation payload");
  }

  return {
    scannerId: parsed.data.scanner_id,
    timestamp: parsed.data.timestamp,
    observations: parsed.data.observations.map((observation) => ({
      bleName: observation.ble_name?.trim() || null,
      bleAddress: observation.ble_address?.trim().toUpperCase() || null,
      rssi: observation.rssi
    }))
  };
}
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm run test -- src/test/scannerPayload.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/scannerPayload.ts src/test/scannerPayload.test.ts
git commit -m "feat: validate scanner payloads"
```

Expected: commit succeeds.

## Task 5: Scanner Token Authentication

**Files:**
- Create: `src/lib/scannerAuth.ts`
- Create: `src/test/scannerAuth.test.ts`

- [ ] **Step 1: Write failing token tests**

`src/test/scannerAuth.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createScannerTokenHash, verifyScannerToken } from "@/lib/scannerAuth";

describe("scanner token auth", () => {
  it("verifies the original token", async () => {
    const hash = await createScannerTokenHash("scanner-token-123", "pepper");

    await expect(verifyScannerToken("scanner-token-123", hash, "pepper")).resolves.toBe(true);
    await expect(verifyScannerToken("wrong-token", hash, "pepper")).resolves.toBe(false);
  });

  it("extracts bearer tokens", async () => {
    const hash = await createScannerTokenHash("abc", "pepper");

    await expect(verifyScannerToken("Bearer abc", hash, "pepper")).resolves.toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm run test -- src/test/scannerAuth.test.ts
```

Expected: FAIL because `scannerAuth.ts` does not exist.

- [ ] **Step 3: Implement scanner auth**

`src/lib/scannerAuth.ts`:

```ts
import { createHash, timingSafeEqual } from "crypto";

export async function createScannerTokenHash(token: string, pepper: string): Promise<string> {
  return createHash("sha256").update(`${pepper}:${normalizeBearerToken(token)}`).digest("hex");
}

export async function verifyScannerToken(inputToken: string, expectedHash: string, pepper: string): Promise<boolean> {
  const actualHash = await createScannerTokenHash(inputToken, pepper);
  const actual = Buffer.from(actualHash, "hex");
  const expected = Buffer.from(expectedHash, "hex");

  if (actual.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(actual, expected);
}

function normalizeBearerToken(input: string): string {
  return input.replace(/^Bearer\s+/i, "").trim();
}
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm run test -- src/test/scannerAuth.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/scannerAuth.ts src/test/scannerAuth.test.ts
git commit -m "feat: add scanner token verification"
```

Expected: commit succeeds.

## Task 6: Cart Status Calculation

**Files:**
- Create: `src/lib/cartStatus.ts`
- Create: `src/test/cartStatus.test.ts`

- [ ] **Step 1: Write failing status tests**

`src/test/cartStatus.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { calculateCartStatus } from "@/lib/cartStatus";

describe("calculateCartStatus", () => {
  it("marks missing and unexpected devices as suspected", () => {
    const now = new Date("2026-06-26T12:00:00+08:00");
    const result = calculateCartStatus({
      now,
      cartCode: "CART-01",
      expectedIpads: [
        { id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" },
        { id: "ipad-2", displayName: "YZES_IPAD9_028", role: "teacher" }
      ],
      scannerLastSeenAt: new Date("2026-06-26T11:59:30+08:00"),
      observations: [
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -61,
          observedAt: new Date("2026-06-26T11:59:00+08:00"),
          confidence: 0.9
        },
        {
          matchedIpadId: null,
          bleName: "UNKNOWN",
          rssi: -55,
          observedAt: new Date("2026-06-26T11:59:10+08:00"),
          confidence: 0
        }
      ]
    });

    expect(result).toMatchObject({
      expectedCount: 2,
      likelyPresentCount: 1,
      suspectedMissingCount: 1,
      unexpectedCount: 1,
      scannerOnline: true,
      status: "warning"
    });
    expect(result.details.suspectedMissing).toEqual(["YZES_IPAD9_028"]);
    expect(result.details.unexpectedBleNames).toEqual(["UNKNOWN"]);
  });

  it("marks offline scanners", () => {
    const result = calculateCartStatus({
      now: new Date("2026-06-26T12:00:00+08:00"),
      cartCode: "CART-01",
      expectedIpads: [],
      scannerLastSeenAt: new Date("2026-06-26T11:50:00+08:00"),
      observations: []
    });

    expect(result.status).toBe("offline");
    expect(result.scannerOnline).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm run test -- src/test/cartStatus.test.ts
```

Expected: FAIL because `cartStatus.ts` does not exist.

- [ ] **Step 3: Implement cart status calculation**

`src/lib/cartStatus.ts`:

```ts
export type ExpectedIpad = {
  id: string;
  displayName: string;
  role: "student" | "teacher" | "special";
};

export type RecentObservation = {
  matchedIpadId: string | null;
  bleName: string | null;
  rssi: number;
  observedAt: Date;
  confidence: number;
};

export type CartStatusInput = {
  now: Date;
  cartCode: string;
  expectedIpads: ExpectedIpad[];
  scannerLastSeenAt: Date | null;
  observations: RecentObservation[];
  scannerOnlineThresholdMs?: number;
  presentWindowMs?: number;
};

export type CartStatusResult = {
  cartCode: string;
  expectedCount: number;
  likelyPresentCount: number;
  suspectedMissingCount: number;
  unexpectedCount: number;
  scannerOnline: boolean;
  status: "normal" | "warning" | "offline" | "unknown";
  details: {
    suspectedMissing: string[];
    likelyPresent: string[];
    unexpectedBleNames: string[];
  };
};

export function calculateCartStatus(input: CartStatusInput): CartStatusResult {
  const scannerOnlineThresholdMs = input.scannerOnlineThresholdMs ?? 2 * 60 * 1000;
  const presentWindowMs = input.presentWindowMs ?? 5 * 60 * 1000;
  const scannerOnline =
    input.scannerLastSeenAt !== null && input.now.getTime() - input.scannerLastSeenAt.getTime() <= scannerOnlineThresholdMs;

  const recentObservations = input.observations.filter(
    (observation) => input.now.getTime() - observation.observedAt.getTime() <= presentWindowMs
  );
  const presentIds = new Set(
    recentObservations
      .filter((observation) => observation.matchedIpadId !== null && observation.confidence >= 0.5)
      .map((observation) => observation.matchedIpadId as string)
  );

  const likelyPresent = input.expectedIpads
    .filter((ipad) => presentIds.has(ipad.id))
    .map((ipad) => ipad.displayName);
  const suspectedMissing = input.expectedIpads
    .filter((ipad) => !presentIds.has(ipad.id))
    .map((ipad) => ipad.displayName);
  const unexpectedBleNames = Array.from(
    new Set(
      recentObservations
        .filter((observation) => observation.matchedIpadId === null)
        .map((observation) => observation.bleName ?? "unknown")
    )
  );

  const status = !scannerOnline
    ? "offline"
    : suspectedMissing.length === 0 && unexpectedBleNames.length === 0
      ? "normal"
      : "warning";

  return {
    cartCode: input.cartCode,
    expectedCount: input.expectedIpads.length,
    likelyPresentCount: likelyPresent.length,
    suspectedMissingCount: suspectedMissing.length,
    unexpectedCount: unexpectedBleNames.length,
    scannerOnline,
    status,
    details: {
      suspectedMissing,
      likelyPresent,
      unexpectedBleNames
    }
  };
}
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm run test -- src/test/cartStatus.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/cartStatus.ts src/test/cartStatus.test.ts
git commit -m "feat: calculate suspected cart status"
```

Expected: commit succeeds.

## Task 7: Supabase Client and Admin Import API

**Files:**
- Create: `src/lib/supabase.ts`
- Create: `src/lib/adminAuth.ts`
- Create: `src/lib/importPersistence.ts`
- Create: `src/app/api/admin/import-assets/route.ts`

- [ ] **Step 1: Add server Supabase client**

`src/lib/supabase.ts`:

```ts
import { createClient } from "@supabase/supabase-js";

export function createServiceSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase environment variables are missing");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false
    }
  });
}
```

- [ ] **Step 2: Add admin shared-secret guard**

`src/lib/adminAuth.ts`:

```ts
import { timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";

export function assertAdminRequest(request: NextRequest) {
  const expected = process.env.ADMIN_SHARED_SECRET;
  const received = request.headers.get("x-admin-secret") ?? "";

  if (!expected) {
    throw new Error("ADMIN_SHARED_SECRET is not configured");
  }

  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length || !timingSafeEqual(expectedBuffer, receivedBuffer)) {
    throw new Error("Unauthorized admin request");
  }
}
```

- [ ] **Step 3: Implement import persistence helper**

`src/lib/importPersistence.ts`:

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ImportPreview } from "@/lib/assetImport";

type DbCart = {
  id: string;
  cart_code: string;
};

export async function persistImportPreview(supabase: SupabaseClient, preview: ImportPreview) {
  if (preview.errors.length > 0) {
    throw new Error("Cannot apply import with validation errors");
  }

  const cartRows = preview.carts.map((cart) => ({
    cart_code: cart.cartCode,
    name: cart.name,
    sort_order: cart.sortOrder,
    is_required_inventory: cart.isRequiredInventory
  }));

  if (cartRows.length > 0) {
    const { error } = await supabase.from("carts").upsert(cartRows, { onConflict: "cart_code" });
    if (error) {
      throw new Error(`Failed to upsert carts: ${error.message}`);
    }
  }

  const { data: carts, error: cartLoadError } = await supabase.from("carts").select("id, cart_code");
  if (cartLoadError) {
    throw new Error(`Failed to load carts: ${cartLoadError.message}`);
  }

  const cartByCode = new Map((carts as DbCart[]).map((cart) => [cart.cart_code, cart.id]));
  const ipadRows = preview.ipads.map((ipad) => ({
    display_name: ipad.displayName,
    username: ipad.username,
    role: ipad.role,
    cart_id: ipad.cartCode ? cartByCode.get(ipad.cartCode) ?? null : null,
    seat_label: ipad.seatLabel,
    serial_number: ipad.serialNumber,
    udid: ipad.udid,
    wifi_mac: ipad.wifiMac,
    bluetooth_mac: ipad.bluetoothMac,
    os_version: ipad.osVersion,
    ble_capability: ipad.bleCapability,
    source_last_inventory_update: ipad.sourceLastInventoryUpdate
  }));

  const { error: ipadError } = await supabase.from("ipads").upsert(ipadRows, { onConflict: "serial_number" });
  if (ipadError) {
    throw new Error(`Failed to upsert ipads: ${ipadError.message}`);
  }

  return {
    cartCount: cartRows.length,
    ipadCount: ipadRows.length
  };
}
```

- [ ] **Step 4: Implement import preview and apply API**

`src/app/api/admin/import-assets/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/adminAuth";
import { parseAssetCsv } from "@/lib/assetImport";
import { persistImportPreview } from "@/lib/importPersistence";
import { createServiceSupabaseClient } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  try {
    assertAdminRequest(request);
    const body = await request.formData();
    const file = body.get("file");
    const mode = body.get("mode")?.toString() ?? "preview";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const csvText = await file.text();
    const preview = parseAssetCsv(csvText);
    if (mode === "apply") {
      if (preview.errors.length > 0) {
        return NextResponse.json({ errors: preview.errors, warnings: preview.warnings }, { status: 400 });
      }

      const applied = await persistImportPreview(createServiceSupabaseClient(), preview);
      return NextResponse.json({
        applied: true,
        ...applied,
        warnings: preview.warnings
      });
    }

    return NextResponse.json({
      applied: false,
      cartCount: preview.carts.length,
      ipadCount: preview.ipads.length,
      errors: preview.errors,
      warnings: preview.warnings,
      carts: preview.carts,
      sampleIpads: preview.ipads.slice(0, 20)
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown import error";
    const status = message.includes("Unauthorized") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
```

- [ ] **Step 5: Manually test import preview**

Run:

```bash
npm run dev
```

Then in another terminal:

```bash
curl -s -H "x-admin-secret: replace-with-long-random-admin-secret" \
  -F "file=@/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv" \
  http://localhost:3000/api/admin/import-assets
```

Expected: JSON contains `"ipadCount":502`, `"cartCount":17`, and no `Duplicate` errors.

- [ ] **Step 6: Manually test import apply against Supabase**

Run after `.env.local` points to a Supabase project with the migration applied:

```bash
curl -s -H "x-admin-secret: replace-with-long-random-admin-secret" \
  -F "mode=apply" \
  -F "file=@/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv" \
  http://localhost:3000/api/admin/import-assets
```

Expected: JSON contains `"applied":true`, `"ipadCount":502`, and `"cartCount":17`.

- [ ] **Step 7: Commit**

```bash
git add src/lib/supabase.ts src/lib/adminAuth.ts src/lib/importPersistence.ts src/app/api/admin/import-assets/route.ts
git commit -m "feat: add admin asset import api"
```

Expected: commit succeeds.

## Task 8: Scanner Heartbeat and Observation APIs

**Files:**
- Create: `src/app/api/scanner/heartbeat/route.ts`
- Create: `src/app/api/scanner/observations/route.ts`

- [ ] **Step 1: Implement heartbeat API**

`src/app/api/scanner/heartbeat/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase";
import { verifyScannerToken } from "@/lib/scannerAuth";
import { parseHeartbeatPayload } from "@/lib/scannerPayload";

export async function POST(request: NextRequest) {
  try {
    const payload = parseHeartbeatPayload(await request.json());
    const supabase = createServiceSupabaseClient();

    const { data: scanner, error } = await supabase
      .from("scanners")
      .select("id, token_hash, is_active")
      .eq("scanner_code", payload.scannerId)
      .single();

    if (error || !scanner || !scanner.is_active) {
      return NextResponse.json({ error: "Scanner not registered" }, { status: 404 });
    }

    const token = request.headers.get("authorization") ?? "";
    const ok = await verifyScannerToken(token, scanner.token_hash, process.env.SCANNER_TOKEN_PEPPER ?? "");
    if (!ok) {
      return NextResponse.json({ error: "Invalid scanner token" }, { status: 401 });
    }

    await supabase
      .from("scanners")
      .update({ firmware_version: payload.firmwareVersion, last_seen_at: payload.timestamp })
      .eq("id", scanner.id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown heartbeat error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
```

- [ ] **Step 2: Implement observation API**

`src/app/api/scanner/observations/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase";
import { verifyScannerToken } from "@/lib/scannerAuth";
import { parseObservationPayload } from "@/lib/scannerPayload";

export async function POST(request: NextRequest) {
  try {
    const payload = parseObservationPayload(await request.json());
    const supabase = createServiceSupabaseClient();

    const { data: scanner, error } = await supabase
      .from("scanners")
      .select("id, token_hash, is_active")
      .eq("scanner_code", payload.scannerId)
      .single();

    if (error || !scanner || !scanner.is_active) {
      return NextResponse.json({ error: "Scanner not registered" }, { status: 404 });
    }

    const token = request.headers.get("authorization") ?? "";
    const ok = await verifyScannerToken(token, scanner.token_hash, process.env.SCANNER_TOKEN_PEPPER ?? "");
    if (!ok) {
      return NextResponse.json({ error: "Invalid scanner token" }, { status: 401 });
    }

    const names = payload.observations.map((observation) => observation.bleName).filter(Boolean);
    const { data: matchedIpads } = await supabase
      .from("ipads")
      .select("id, display_name, bluetooth_mac")
      .in("display_name", names);

    const byDisplayName = new Map((matchedIpads ?? []).map((ipad) => [ipad.display_name, ipad]));
    const rows = payload.observations.map((observation) => {
      const match = observation.bleName ? byDisplayName.get(observation.bleName) : null;
      return {
        scanner_id: scanner.id,
        observed_at: payload.timestamp,
        ble_name: observation.bleName,
        ble_address: observation.bleAddress,
        rssi: observation.rssi,
        raw_payload: observation,
        matched_ipad_id: match?.id ?? null,
        match_method: match ? "display_name" : "unknown",
        confidence: match ? 0.9 : 0
      };
    });

    if (rows.length > 0) {
      const { error: insertError } = await supabase.from("ble_observations").insert(rows);
      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
    }

    await supabase.from("scanners").update({ last_seen_at: payload.timestamp }).eq("id", scanner.id);

    return NextResponse.json({ ok: true, inserted: rows.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown observation error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
```

- [ ] **Step 3: Run unit tests**

Run:

```bash
npm run test
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/scanner/heartbeat/route.ts src/app/api/scanner/observations/route.ts
git commit -m "feat: ingest scanner heartbeat and observations"
```

Expected: commit succeeds.

## Task 9: Admin Data APIs

**Files:**
- Create: `src/app/api/admin/carts/route.ts`
- Create: `src/app/api/admin/ipads/route.ts`
- Create: `src/app/api/admin/anomalies/route.ts`
- Create: `src/app/api/admin/scanners/route.ts`

- [ ] **Step 1: Implement carts API**

`src/app/api/admin/carts/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/adminAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  try {
    assertAdminRequest(request);
    const supabase = createServiceSupabaseClient();
    const { data, error } = await supabase
      .from("carts")
      .select("cart_code, name, sort_order, is_required_inventory, ipads(id), scanners(last_seen_at)")
      .order("sort_order");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ carts: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown carts error";
    return NextResponse.json({ error: message }, { status: message.includes("Unauthorized") ? 401 : 500 });
  }
}
```

- [ ] **Step 2: Implement iPads search API**

`src/app/api/admin/ipads/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/adminAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  try {
    assertAdminRequest(request);
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const supabase = createServiceSupabaseClient();
    const builder = supabase
      .from("ipads")
      .select("id, display_name, username, role, serial_number, udid, carts(cart_code, name)")
      .order("display_name")
      .limit(50);

    const { data, error } =
      query.length > 0
        ? await builder.or(`display_name.ilike.%${query}%,username.ilike.%${query}%,serial_number.ilike.%${query}%,udid.ilike.%${query}%`)
        : await builder;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ipads: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown ipads error";
    return NextResponse.json({ error: message }, { status: message.includes("Unauthorized") ? 401 : 500 });
  }
}
```

- [ ] **Step 3: Implement anomalies API**

`src/app/api/admin/anomalies/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/adminAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  try {
    assertAdminRequest(request);
    const supabase = createServiceSupabaseClient();
    const { data, error } = await supabase
      .from("cart_status_snapshots")
      .select("calculated_at, expected_count, likely_present_count, suspected_missing_count, unexpected_count, scanner_online, status, details, carts(cart_code, name)")
      .order("calculated_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ anomalies: (data ?? []).filter((row) => row.status !== "normal") });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown anomalies error";
    return NextResponse.json({ error: message }, { status: message.includes("Unauthorized") ? 401 : 500 });
  }
}
```

- [ ] **Step 4: Implement scanner creation API**

`src/app/api/admin/scanners/route.ts`:

```ts
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/adminAuth";
import { createScannerTokenHash } from "@/lib/scannerAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  try {
    assertAdminRequest(request);
    const body = await request.json();
    const scannerCode = String(body.scanner_code ?? "");
    const cartCode = String(body.cart_code ?? "");
    const name = String(body.name ?? scannerCode);

    if (!scannerCode || !cartCode) {
      return NextResponse.json({ error: "scanner_code and cart_code are required" }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    const { data: cart, error: cartError } = await supabase.from("carts").select("id").eq("cart_code", cartCode).single();
    if (cartError || !cart) {
      return NextResponse.json({ error: "Cart not found" }, { status: 404 });
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = await createScannerTokenHash(token, process.env.SCANNER_TOKEN_PEPPER ?? "");
    const { error } = await supabase.from("scanners").insert({
      scanner_code: scannerCode,
      cart_id: cart.id,
      name,
      token_hash: tokenHash,
      is_active: true
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ scanner_code: scannerCode, token });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown scanners error";
    return NextResponse.json({ error: message }, { status: message.includes("Unauthorized") ? 401 : 500 });
  }
}
```

- [ ] **Step 5: Run build**

Run:

```bash
npm run build
```

Expected: Next build completes without type errors.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/admin/carts/route.ts src/app/api/admin/ipads/route.ts src/app/api/admin/anomalies/route.ts src/app/api/admin/scanners/route.ts
git commit -m "feat: add admin inventory api routes"
```

Expected: commit succeeds.

## Task 10: Admin Web UI

**Files:**
- Create: `src/components/Nav.tsx`
- Create: `src/components/CartStatusTable.tsx`
- Create: `src/components/IpadSearch.tsx`
- Create: `src/components/AnomalyTable.tsx`
- Create: `src/components/ImportForm.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/ipads/page.tsx`
- Create: `src/app/anomalies/page.tsx`
- Create: `src/app/import/page.tsx`

- [ ] **Step 1: Create navigation**

`src/components/Nav.tsx`:

```tsx
const links = [
  { href: "/", label: "充電車總覽" },
  { href: "/ipads", label: "搜尋 iPad" },
  { href: "/anomalies", label: "異常清單" },
  { href: "/import", label: "匯入清單" }
];

export function Nav() {
  return (
    <nav className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-4">
        <div className="font-semibold">iPad 盤點</div>
        <div className="flex gap-4 text-sm text-gray-700">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-black">
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}
```

- [ ] **Step 2: Create dashboard table component**

`src/components/CartStatusTable.tsx`:

```tsx
type CartRow = {
  cart_code: string;
  name: string;
  sort_order: number;
  ipads?: Array<{ id: string }>;
  scanners?: Array<{ last_seen_at: string | null }>;
};

export function CartStatusTable({ carts }: { carts: CartRow[] }) {
  return (
    <table className="w-full border-collapse bg-white text-sm">
      <thead>
        <tr className="border-b bg-gray-50 text-left">
          <th className="px-4 py-3">充電車</th>
          <th className="px-4 py-3">應有台數</th>
          <th className="px-4 py-3">掃描器</th>
          <th className="px-4 py-3">最後回報</th>
        </tr>
      </thead>
      <tbody>
        {carts.map((cart) => {
          const scanner = cart.scanners?.[0];
          return (
            <tr key={cart.cart_code} className="border-b">
              <td className="px-4 py-3 font-medium">
                {cart.cart_code} {cart.name}
              </td>
              <td className="px-4 py-3">{cart.ipads?.length ?? 0}</td>
              <td className="px-4 py-3">{scanner ? "已註冊" : "未註冊"}</td>
              <td className="px-4 py-3">{scanner?.last_seen_at ?? "尚未回報"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 3: Create app pages**

`src/app/page.tsx`:

```tsx
import { CartStatusTable } from "@/components/CartStatusTable";
import { Nav } from "@/components/Nav";
import { createServiceSupabaseClient } from "@/lib/supabase";

export default async function HomePage() {
  const supabase = createServiceSupabaseClient();
  const { data: carts } = await supabase
    .from("carts")
    .select("cart_code, name, sort_order, ipads(id), scanners(last_seen_at)")
    .order("sort_order");

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold">充電車總覽</h1>
        <CartStatusTable carts={carts ?? []} />
      </main>
    </>
  );
}
```

`src/app/ipads/page.tsx`:

```tsx
import { Nav } from "@/components/Nav";

export default function IpadsPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold">搜尋 iPad</h1>
        <form className="mb-6 flex gap-3">
          <input name="q" className="w-full border border-gray-300 px-3 py-2" placeholder="輸入 Display Name、Username、序號或 UDID" />
          <button className="border border-gray-900 px-4 py-2">搜尋</button>
        </form>
      </main>
    </>
  );
}
```

`src/app/anomalies/page.tsx`:

```tsx
import { Nav } from "@/components/Nav";

export default function AnomaliesPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold">異常清單</h1>
        <p className="text-sm text-gray-600">這裡顯示疑似缺少、疑似放錯車、未知 BLE 訊號與離線掃描器。</p>
      </main>
    </>
  );
}
```

`src/app/import/page.tsx`:

```tsx
import { Nav } from "@/components/Nav";

export default function ImportPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold">匯入設備清單</h1>
        <form className="rounded border border-gray-200 bg-white p-4">
          <input type="file" accept=".csv" />
          <p className="mt-3 text-sm text-gray-600">第一版先使用 API 匯入預覽；之後再補上瀏覽器直接送出與套用。</p>
        </form>
      </main>
    </>
  );
}
```

- [ ] **Step 4: Run build**

Run:

```bash
npm run build
```

Expected: build succeeds and the dashboard route renders.

- [ ] **Step 5: Commit**

```bash
git add src/components src/app
git commit -m "feat: add admin dashboard pages"
```

Expected: commit succeeds.

## Task 11: ESP32-C3 Firmware Starter

**Files:**
- Create: `firmware/esp32-c3-scanner/config.example.h`
- Create: `firmware/esp32-c3-scanner/esp32-c3-scanner.ino`

- [ ] **Step 1: Create firmware config example**

`firmware/esp32-c3-scanner/config.example.h`:

```cpp
#pragma once

#define WIFI_SSID "school-wifi"
#define WIFI_PASSWORD "school-wifi-password"
#define API_BASE_URL "https://your-domain.example.com"
#define SCANNER_ID "scanner-cart-01"
#define SCANNER_TOKEN "replace-with-scanner-token"
```

- [ ] **Step 2: Create ESP32-C3 scanner sketch**

`firmware/esp32-c3-scanner/esp32-c3-scanner.ino`:

```cpp
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <NimBLEDevice.h>
#include <time.h>
#include "config.h"

static String observationsJson = "";
static unsigned long lastPostMs = 0;
static const unsigned long postIntervalMs = 30000;

class AdvertisedDeviceCallbacks : public NimBLEAdvertisedDeviceCallbacks {
  void onResult(NimBLEAdvertisedDevice* device) {
    String name = device->getName().c_str();
    String address = device->getAddress().toString().c_str();
    int rssi = device->getRSSI();

    if (name.length() == 0 && address.length() == 0) {
      return;
    }

    if (observationsJson.length() > 0) {
      observationsJson += ",";
    }
    observationsJson += "{\"ble_name\":";
    observationsJson += name.length() > 0 ? "\"" + name + "\"" : "null";
    observationsJson += ",\"ble_address\":\"" + address + "\",\"rssi\":" + String(rssi) + "}";
  }
};

void connectWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
}

String isoTimestamp() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo)) {
    return "1970-01-01T00:00:00+00:00";
  }

  char buffer[32];
  strftime(buffer, sizeof(buffer), "%Y-%m-%dT%H:%M:%S+08:00", &timeinfo);
  return String(buffer);
}

void postObservations() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWifi();
  }

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/scanner/observations";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + SCANNER_TOKEN);

  String body = "{\"scanner_id\":\"" + String(SCANNER_ID) + "\",\"timestamp\":\"" + isoTimestamp() + "\",\"observations\":[" + observationsJson + "]}";
  http.POST(body);
  http.end();
  observationsJson = "";
}

void setup() {
  connectWifi();
  configTime(8 * 3600, 0, "pool.ntp.org", "time.google.com");
  NimBLEDevice::init("");
  NimBLEScan* scan = NimBLEDevice::getScan();
  scan->setAdvertisedDeviceCallbacks(new AdvertisedDeviceCallbacks(), true);
  scan->setActiveScan(true);
  scan->setInterval(100);
  scan->setWindow(80);
  scan->start(0, nullptr, false);
}

void loop() {
  if (millis() - lastPostMs > postIntervalMs) {
    postObservations();
    lastPostMs = millis();
  }
  delay(1000);
}
```

- [ ] **Step 3: Compile in Arduino IDE or PlatformIO**

Install libraries:

```text
NimBLE-Arduino
```

Expected: sketch compiles for ESP32-C3 board after copying `config.example.h` to `config.h` and filling Wi-Fi/API/token values.

- [ ] **Step 4: Commit**

```bash
git add firmware/esp32-c3-scanner
git commit -m "feat: add esp32 c3 scanner firmware starter"
```

Expected: commit succeeds.

## Task 12: MVP Verification and Pilot

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add pilot checklist to README**

Append to `README.md`:

```md
## Pilot Checklist

1. Import `/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv`.
2. Confirm the import preview reports 502 iPads and 17 required carts.
3. Confirm `教師_01` through `教師_17` are assigned to `CART-01` through `CART-17`.
4. Register `scanner-cart-01` for `CART-01`.
5. Flash one ESP32-C3 with Wi-Fi, API URL, scanner id, and token.
6. Place the ESP32-C3 on the first charging cart.
7. Confirm dashboard receives observations within 1 minute.
8. Compare dashboard suspected count with a manual count.
9. Move one iPad away from the cart and verify it becomes suspected missing after the configured window.
10. Repeat with a second cart before deploying all 17 scanners.
```

- [ ] **Step 2: Run final checks**

Run:

```bash
npm run test
npm run build
```

Expected: all tests pass and build succeeds.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add cart pilot checklist"
```

Expected: commit succeeds.

## Self-Review

- Spec coverage: The plan covers CSV import, 17 carts, teacher iPad assignment, special-device handling, Supabase schema, scanner token auth, BLE observation ingestion, suspected cart status calculation, admin dashboard pages, ESP32-C3 starter firmware, and pilot validation.
- Import coverage: The import API supports both preview mode and apply mode; apply mode upserts carts and iPads into Supabase.
- BLE accuracy language: The plan keeps BLE-only results as suspected evidence and does not promise guaranteed passive identity.
- Deployment coverage: The plan prepares cloud-compatible Next.js/Supabase code but does not choose a hosting provider. Choose Vercel, Render, or a VPS before production deployment.
