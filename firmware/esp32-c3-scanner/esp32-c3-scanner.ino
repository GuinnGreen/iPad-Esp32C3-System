#include <HTTPClient.h>
#include <NimBLEDevice.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <time.h>

#include "config.h"

// Required Arduino setup:
// - Board: ESP32C3 Dev Module or your ESP32-C3 board profile
// - Library: NimBLE-Arduino

static const char *kFirmwareVersion = "0.1.0";
static const uint16_t kMaxQueuedObservations = 300;
static const uint32_t kWifiConnectTimeoutMs = 30000;
static const uint32_t kPostIntervalMs = 30000;
static const uint32_t kScanDurationSeconds = 5;
static const long kGmtOffsetSeconds = 0;
static const int kDaylightOffsetSeconds = 0;

struct Observation {
  String bleName;
  String bleAddress;
  int rssi;
};

Observation observations[kMaxQueuedObservations];
uint16_t observationCount = 0;
uint32_t lastPostMs = 0;

void setup() {
  Serial.begin(115200);
  delay(500);

  connectWifi();
  configTime(kGmtOffsetSeconds, kDaylightOffsetSeconds, "pool.ntp.org", "time.nist.gov");

  NimBLEDevice::init("");
  NimBLEDevice::setPower(ESP_PWR_LVL_P9);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWifi();
  }

  scanBleAdvertisements();

  const uint32_t nowMs = millis();
  if (lastPostMs == 0 || nowMs - lastPostMs >= kPostIntervalMs) {
    postObservations();
    lastPostMs = nowMs;
  }
}

void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }

  Serial.printf("Connecting to Wi-Fi SSID %s\n", WIFI_SSID);
  WiFi.disconnect(true, false);
  WiFi.mode(WIFI_OFF);
  delay(500);
  WiFi.mode(WIFI_STA);
  delay(250);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  const uint32_t startedAt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startedAt < kWifiConnectTimeoutMs) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi connected: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi connection timed out; retrying later.");
    WiFi.disconnect(true, false);
    WiFi.mode(WIFI_OFF);
    delay(250);
  }
}

void scanBleAdvertisements() {
  NimBLEScan *scanner = NimBLEDevice::getScan();
  scanner->setActiveScan(true);
  scanner->setInterval(100);
  scanner->setWindow(80);

  NimBLEScanResults results = scanner->getResults(kScanDurationSeconds, false);
  for (int i = 0; i < results.getCount(); i++) {
    const NimBLEAdvertisedDevice *device = results.getDevice(i);
    if (device != nullptr) {
      queueObservation(*device);
    }
  }

  scanner->clearResults();
}

void queueObservation(const NimBLEAdvertisedDevice &device) {
  if (observationCount >= kMaxQueuedObservations) {
    return;
  }

  Observation &observation = observations[observationCount++];
  observation.bleName = device.haveName() ? String(device.getName().c_str()) : "";
  observation.bleAddress = String(device.getAddress().toString().c_str());
  observation.bleAddress.toUpperCase();
  observation.rssi = device.getRSSI();
}

void postObservations() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Skipping POST because Wi-Fi is disconnected.");
    return;
  }

  String timestamp = currentIsoTimestamp();
  if (timestamp.length() == 0) {
    Serial.println("Skipping POST until NTP time is available.");
    return;
  }

  WiFiClientSecure client;
  configureTlsClient(client);

  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/scanner/observations";
  if (!http.begin(client, url)) {
    Serial.println("HTTP begin failed.");
    return;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + SCANNER_TOKEN);

  String payload = buildObservationPayload(timestamp);
  Serial.printf(
    "POST diagnostics: wifi=%d rssi=%d queued=%u payload_bytes=%u free_heap=%u\n",
    WiFi.status(),
    WiFi.RSSI(),
    observationCount,
    payload.length(),
    ESP.getFreeHeap()
  );
  int statusCode = http.POST(payload);
  String response = http.getString();
  http.end();

  Serial.printf("POST %s -> %d\n", url.c_str(), statusCode);
  if (statusCode < 0) {
    Serial.printf("HTTP error: %s\n", httpErrorName(statusCode));
  }
  if (response.length() > 0) {
    Serial.println(response);
  }

  if (statusCode >= 200 && statusCode < 300) {
    observationCount = 0;
  }
}

const char *httpErrorName(int statusCode) {
  switch (statusCode) {
    case -1:
      return "connection refused";
    case -2:
      return "send header failed";
    case -3:
      return "send payload failed";
    case -4:
      return "not connected";
    case -5:
      return "connection lost";
    case -6:
      return "no stream";
    case -7:
      return "no HTTP server";
    case -8:
      return "too little RAM";
    case -9:
      return "encoding failed";
    case -10:
      return "stream write failed";
    case -11:
      return "read timeout";
    default:
      return "unknown";
  }
}

void configureTlsClient(WiFiClientSecure &client) {
#if ALLOW_INSECURE_TLS
  client.setInsecure();
#else
  client.setCACert(API_ROOT_CA_CERT);
#endif
}

String buildObservationPayload(const String &timestamp) {
  String payload;
  payload.reserve(128 + (observationCount * 96));
  payload += "{\"scanner_id\":\"";
  payload += jsonEscape(SCANNER_ID);
  payload += "\",\"firmware_version\":\"";
  payload += jsonEscape(kFirmwareVersion);
  payload += "\",\"timestamp\":\"";
  payload += jsonEscape(timestamp);
  payload += "\",\"observations\":[";

  for (uint16_t i = 0; i < observationCount; i++) {
    if (i > 0) {
      payload += ",";
    }

    payload += "{\"ble_name\":";
    appendNullableJsonString(payload, observations[i].bleName);
    payload += ",\"ble_address\":";
    appendNullableJsonString(payload, observations[i].bleAddress);
    payload += ",\"rssi\":";
    payload += String(observations[i].rssi);
    payload += "}";
  }

  payload += "]}";
  return payload;
}

void appendNullableJsonString(String &payload, const String &value) {
  if (value.length() == 0) {
    payload += "null";
    return;
  }

  payload += "\"";
  payload += jsonEscape(value);
  payload += "\"";
}

String jsonEscape(const String &value) {
  String escaped;
  escaped.reserve(value.length() + 8);

  for (size_t i = 0; i < value.length(); i++) {
    char c = value.charAt(i);
    switch (c) {
      case '"':
        escaped += "\\\"";
        break;
      case '\\':
        escaped += "\\\\";
        break;
      case '\b':
        escaped += "\\b";
        break;
      case '\f':
        escaped += "\\f";
        break;
      case '\n':
        escaped += "\\n";
        break;
      case '\r':
        escaped += "\\r";
        break;
      case '\t':
        escaped += "\\t";
        break;
      default:
        if (static_cast<uint8_t>(c) < 0x20) {
          char encoded[7];
          snprintf(encoded, sizeof(encoded), "\\u%04x", c);
          escaped += encoded;
        } else {
          escaped += c;
        }
        break;
    }
  }

  return escaped;
}

String currentIsoTimestamp() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 5000)) {
    return "";
  }

  char timestamp[32];
  strftime(timestamp, sizeof(timestamp), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
  return String(timestamp);
}
