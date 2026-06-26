# iPad ESP32 BLE Inventory

Cloud-hosted dashboard for school iPad charging-cart inventory using ESP32-C3 BLE scanners.

## Development

```bash
npm install
cp .env.example .env.local
npm run test
npm run dev
```

## CART-01 Vercel Pilot

The Supabase cloud project is linked with `supabase/config.toml`. Keep `.env.local`
and `firmware/esp32-c3-scanner/config.h` private.

Production URL:

```text
https://ipad-esp32-ble-inventory.vercel.app
```

Required Vercel production environment variables:

```text
NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
ADMIN_SHARED_SECRET
SCANNER_TOKEN_PEPPER
```

After deployment, register the first scanner with:

```bash
curl -X POST "$API_BASE_URL/api/admin/scanners" \
  -H "content-type: application/json" \
  -H "x-admin-secret: $ADMIN_SHARED_SECRET" \
  -d '{"scanner_code":"scanner-cart-01","cart_code":"CART-01","name":"CART-01 ESP32-C3"}'
```

The response token is shown only once. Put it in
`firmware/esp32-c3-scanner/config.h` with the Vercel API base URL.

To manually refresh dashboard anomaly data during the pilot:

```bash
curl -X POST "$API_BASE_URL/api/admin/recalculate-cart-status" \
  -H "x-admin-secret: $ADMIN_SHARED_SECRET"
```

## MVP Accuracy Model

Passive BLE scan results are treated as suspected evidence. The dashboard should not label a device as confirmed present unless a future active iPad check-in mechanism is added.

## Pilot Checklist

1. Import `/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv`.
2. Confirm the import preview reports 502 iPads and 17 required carts.
3. Confirm `教師_01` through `教師_17` are assigned to `CART-01` through `CART-17`.
4. Register `scanner-cart-01` for `CART-01`.
5. Flash one ESP32-C3 with Wi-Fi, API URL, scanner id, and token.
6. Place the ESP32-C3 on the first charging cart.
7. Confirm the dashboard receives observations within 1 minute.
8. Compare the dashboard suspected count with a manual count.
9. Move one iPad away from the cart and verify it becomes suspected missing after the configured window.
10. Repeat with a second cart before deploying all 17 scanners.

BLE-only results are suspected evidence, not confirmed inventory state. Arduino compile was not verified unless the ESP32 toolchain is installed locally.
