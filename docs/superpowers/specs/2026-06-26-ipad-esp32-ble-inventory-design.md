# iPad ESP32 BLE Inventory System Design

## Goal

Build a cloud-hosted school iPad inventory dashboard for roughly 500-1000 iPads. Each charging cart has one ESP32-C3 scanner. The scanner observes nearby BLE signals and reports them to a web backend so the administrator can check whether each cart appears complete.

The first version is a practical presence and anomaly system, not a legally exact identity system. Apple BLE behavior can hide names and rotate addresses, so passive BLE scans must be treated as evidence with confidence, not as guaranteed proof that a specific iPad is present.

## Confirmed Scope

- Use the provided CSV as the asset master.
- Deploy the website and API in the cloud so it can be queried from outside school.
- Use Supabase PostgreSQL as the primary database.
- Use a backend API between ESP32 devices and Supabase; ESP32 devices do not write directly to Supabase.
- Support one administrator account in the first version.
- Show cart overview, iPad search, and anomaly lists.
- Use 17 primary carts, `CART-01` through `CART-17`.
- Each primary cart has student iPads plus one teacher iPad.
- Keep special devices searchable, but do not include them in cart missing-count calculations unless later assigned.

## Asset Import Rules

Source file:

`/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv`

Observed columns:

- `Display Name`
- `Username`
- `Wi-Fi MAC Address`
- `IP Address`
- `Asset Tag`
- `Serial Number`
- `OS Version`
- `Bluetooth Low Energy Capability`
- `Last Inventory Update`
- `UDID`
- `Device ID`
- `Bluetooth MAC Address`

The CSV has 502 device rows. `Display Name` and `Username` are unique. `Asset Tag` and `Device ID` are empty in the current file and are ignored for MVP logic.

Mapping:

| CSV field | System field | Use |
| --- | --- | --- |
| `Display Name` | `display_name` | Primary visible iPad name and search key |
| `Username` | `username` | Cart and role parsing |
| `Serial Number` | `serial_number` | Stable hardware identifier |
| `UDID` | `udid` | MDM/export identifier for cross-reference |
| `Wi-Fi MAC Address` | `wifi_mac` | Reference metadata |
| `Bluetooth MAC Address` | `bluetooth_mac` | Reference metadata only, not sole identity proof |
| `OS Version` | `os_version` | Device metadata |
| `Bluetooth Low Energy Capability` | `ble_capability` | Risk/diagnostic metadata |
| `Last Inventory Update` | `last_inventory_update` | Source freshness metadata |

Cart parsing:

- `01_學生01` maps to `CART-01`, role `student`, seat/index `01`.
- `17_學生28` maps to `CART-17`, role `student`, seat/index `28`.
- `教師_01` maps to `CART-01`, role `teacher`.
- `教師_17` maps to `CART-17`, role `teacher`.
- `超級老師機` and `漁光...` records are imported as special devices without required-cart membership in MVP.

For cart completeness, each `CART-01` through `CART-17` expects:

```text
student devices parsed for that cart + the matching teacher device
```

## Architecture

```text
iPads
  -> BLE advertising observed by ESP32-C3 scanners
  -> school Wi-Fi
  -> HTTPS POST to backend API
  -> Supabase PostgreSQL
  -> admin web dashboard
```

Main components:

- Admin web app: dashboard, search, CSV import, scanner management, anomaly review.
- Backend API: validates scanner tokens, normalizes scans, calculates cart status, serves dashboard data.
- Supabase PostgreSQL: stores assets, carts, scanners, scan observations, status snapshots, and admin users.
- ESP32-C3 firmware: scans BLE advertisements, batches observations, and reports them over HTTPS.

## Data Model

### `carts`

- `id`
- `cart_code` such as `CART-01`
- `name` such as `第 1 車`
- `sort_order`
- `is_required_inventory` boolean
- `created_at`
- `updated_at`

### `ipads`

- `id`
- `display_name`
- `username`
- `role` enum: `student`, `teacher`, `special`
- `cart_id` nullable
- `seat_label` nullable
- `serial_number`
- `udid`
- `wifi_mac`
- `bluetooth_mac`
- `os_version`
- `ble_capability`
- `source_last_inventory_update`
- `created_at`
- `updated_at`

Unique constraints:

- `display_name`
- `username`
- `serial_number`
- `udid`

### `scanners`

- `id`
- `scanner_code` such as `scanner-cart-01`
- `cart_id`
- `name`
- `token_hash`
- `firmware_version`
- `last_seen_at`
- `is_active`
- `created_at`
- `updated_at`

### `ble_observations`

- `id`
- `scanner_id`
- `observed_at`
- `received_at`
- `ble_name`
- `ble_address`
- `rssi`
- `raw_payload` jsonb
- `matched_ipad_id` nullable
- `match_method` enum: `display_name`, `bluetooth_mac_reference`, `unknown`
- `confidence` numeric

BLE address and Bluetooth MAC are stored for diagnostics, but not treated as stable proof on their own.

### `cart_status_snapshots`

- `id`
- `cart_id`
- `calculated_at`
- `expected_count`
- `likely_present_count`
- `suspected_missing_count`
- `unexpected_count`
- `scanner_online`
- `status` enum: `normal`, `warning`, `offline`, `unknown`
- `details` jsonb

## Scan Matching and Status Logic

The MVP uses evidence scoring:

- Stronger evidence: BLE advertisement name exactly equals an imported `Display Name`.
- Medium evidence: observed BLE address equals the CSV Bluetooth MAC reference, but only while treated as diagnostic evidence.
- Stronger presence confidence: same device evidence appears repeatedly within a time window.
- Cart confidence: the strongest scanner RSSI over the window determines the likely cart.
- Missing suspicion: expected device has no matching evidence in the current time window.
- Misplaced suspicion: expected device for one cart appears with stronger evidence near another cart.
- Unknown signal: observed BLE name/address cannot be matched to an imported device.

Default windows:

- Scanner online threshold: last report within 2 minutes.
- Present window: observed within 5 minutes.
- Stable presence: observed at least 2 times in 5 minutes.

These values should be configurable in environment settings.

## API Design

### Scanner APIs

`POST /api/scanner/heartbeat`

Used by ESP32-C3 to report that the scanner is online.

Payload:

```json
{
  "scanner_id": "scanner-cart-01",
  "firmware_version": "0.1.0",
  "timestamp": "2026-06-26T12:00:00+08:00"
}
```

`POST /api/scanner/observations`

Used by ESP32-C3 to batch BLE observations.

Payload:

```json
{
  "scanner_id": "scanner-cart-01",
  "timestamp": "2026-06-26T12:00:00+08:00",
  "observations": [
    {
      "ble_name": "YZES_IPAD9_001",
      "ble_address": "60:95:BD:2B:BB:2A",
      "rssi": -61
    }
  ]
}
```

Authentication:

- Each scanner has a long random token.
- The token is sent in an `Authorization: Bearer <token>` header.
- The backend stores only a token hash.
- Disabled scanners are rejected.

### Admin APIs

- `POST /api/admin/import-assets`
- `GET /api/admin/carts`
- `GET /api/admin/carts/:cart_id/status`
- `GET /api/admin/ipads`
- `GET /api/admin/ipads/:id/history`
- `GET /api/admin/anomalies`
- `POST /api/admin/scanners`
- `PATCH /api/admin/scanners/:id`

## Admin Web App

### Dashboard

Primary first screen: cart overview.

Each cart row/card shows:

- Cart code and name.
- Expected iPad count.
- Likely present count.
- Suspected missing count.
- Unexpected/unknown count.
- Scanner online/offline state.
- Last scanner report time.

### Cart Detail

Shows:

- Expected student iPads.
- Expected teacher iPad.
- Likely present devices.
- Suspected missing devices.
- Unexpected nearby devices.
- Recent observations from that cart scanner.

### iPad Search

Search by:

- Display name.
- Username.
- Serial number.
- UDID.

Result shows:

- Expected cart.
- Role.
- Last likely seen cart.
- Last observed time.
- Evidence type and confidence.

### Anomalies

Lists:

- Suspected missing iPads.
- Suspected misplaced iPads.
- Unknown BLE devices.
- Offline scanners.
- Imported devices with weak or no BLE evidence after deployment.

### Import

Admin uploads the CSV. The backend validates:

- Required columns exist.
- `Display Name`, `Username`, `Serial Number`, and `UDID` are unique.
- `教師_01` through `教師_17` exist.
- `01` through `17` student groups are parsed.
- Special devices are reported separately.

Import should preview changes before applying:

- New devices.
- Updated devices.
- Removed-from-source devices.
- Cart count changes.
- Validation warnings.

## ESP32-C3 Firmware Requirements

MVP firmware behavior:

- Connect to school Wi-Fi.
- Scan BLE advertisements continuously or in short repeated windows.
- Collect `ble_name`, `ble_address`, RSSI, and timestamp.
- Batch observations every 10-30 seconds.
- Send HTTPS requests to the backend API.
- Send heartbeat when no observations are found.
- Retry with backoff when the network is unavailable.
- Store scanner id and token in firmware configuration.

Firmware does not need the full iPad inventory list.

## Security

- Admin dashboard requires login.
- Scanner APIs require per-device tokens.
- HTTPS is required for cloud deployment.
- Scanner tokens can be rotated from the admin UI.
- Scanner submissions are rate limited.
- Raw BLE payload data is diagnostic and should not be publicly exposed.
- Database access uses backend service credentials only; ESP32 devices never receive Supabase keys.

## MVP Development Order

1. Create database schema and import parser.
2. Implement CSV validation and preview.
3. Implement scanner registration and token authentication.
4. Implement scanner observation ingestion.
5. Implement matching and cart status calculation.
6. Build admin dashboard, cart detail, iPad search, and anomalies view.
7. Build ESP32-C3 firmware starter.
8. Run a small pilot with 1-2 carts before deploying all 17 carts.

## Validation Plan

Use a staged field test:

1. Import the CSV and confirm the system builds 17 required carts.
2. Verify each cart contains its student devices plus matching teacher device.
3. Register one ESP32-C3 for `CART-01`.
4. Compare dashboard observations against a manual count for that cart.
5. Repeat with a second nearby cart to check cross-cart RSSI confusion.
6. Tune RSSI and observation-window thresholds.
7. Roll out to all 17 carts.

Success criteria for MVP:

- Admin can import the current 502-row CSV.
- Admin can see 17 primary cart statuses.
- Each cart includes its corresponding teacher iPad.
- ESP32-C3 observations appear in the cloud dashboard within 1 minute.
- Offline scanner status is visible.
- Missing/misplaced/unknown signals are marked as suspected, not absolute fact.

## Out of Scope for MVP

- Teacher or student user accounts.
- Borrowing workflow.
- Push notifications.
- Exact guaranteed iPad identity from passive BLE alone.
- MDM/Jamf dependency.
- Extra BLE tags attached to iPads.
- Direct ESP32 writes to Supabase.

## Future Upgrade Path

For higher accuracy, add an iPad active check-in layer:

- A lightweight web check-in page or shortcut on each iPad.
- Device-side reporting of a stable asset identifier.
- Backend reconciliation between passive BLE evidence and active check-in proof.

This can convert some dashboard states from `suspected` to `confirmed` without changing the first-version asset model.
