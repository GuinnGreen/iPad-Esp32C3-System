#pragma once

// Copy this file to config.h and replace these placeholders before flashing.
// Do not commit real Wi-Fi credentials, API URLs, or scanner tokens.

#define WIFI_SSID "your-wifi-ssid"
#define WIFI_PASSWORD "your-wifi-password"
#define API_BASE_URL "https://inventory.example.edu"
#define SCANNER_ID "scanner-cart-01"
#define SCANNER_TOKEN "replace-with-scanner-token"

// Production firmware should validate TLS with a CA/root certificate.
// Keep ALLOW_INSECURE_TLS false unless you are testing against a local
// development endpoint with a self-signed certificate.
#define ALLOW_INSECURE_TLS 0

// Optional root CA certificate for production HTTPS validation.
// Replace with the PEM root CA for the API host and call client.setCACert().
#define API_ROOT_CA_CERT \
  "-----BEGIN CERTIFICATE-----\n" \
  "replace-with-root-ca-certificate\n" \
  "-----END CERTIFICATE-----\n"
