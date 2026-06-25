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
