#!/usr/bin/env node

console.log(`Jamf Pro 裝置清單 CSV 最少需要下列欄位：

Device Name,Username,WiFi MAC Address,Serial Number,OS Version,BLE Capable,Last Inventory Update,UDID,Bluetooth MAC Address
YZES_IPAD9_001,01_學生01,60:95:BD:AA:AA:01,STUDENT01,26.5,Yes,2026-06-24 01:06:44,student-udid-01,60:95:BD:BB:BB:01
YZES_IPAD9_028,教師_01,60:95:BD:AA:AA:02,TEACHER01,26.5,Yes,2026-06-24 02:06:44,teacher-udid-01,60:95:BD:BB:BB:02

Username 規則：
- 01_學生01 到 17_學生xx 會歸到 CART-01 到 CART-17
- 教師_01 到 教師_17 會歸到對應車號
- 其他 Username 會匯入為特殊設備，不列入必盤清單
`);
