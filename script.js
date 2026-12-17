
/* ============================================
   SMART BANANA STORAGE
   ESP32 BLE + CSV LOGGER
   AUTO CSV EVERY 1 MINUTE
============================================ */

// ============================================
// 1. BLE SETTINGS
// ============================================

const SERVICE_UUID =
    "4fafc201-1fb5-459e-8fcc-c5c9c331914b";

const CHARACTERISTIC_UUID =
    "beb5483e-36e1-4688-b7f5-ea07361b26a8";

const DEVICE_NAME = "SmartBananaStorage";


// ============================================
// 2. GLOBAL VARIABLES
// ============================================

let bluetoothDevice = null;
let characteristic = null;
let isConnecting = false;

let isRecording = false;

let recordCount = 0;

let csvRecords = [];

// CSV INTERVAL: 1 MINUTE

const CSV_INTERVAL = 60000;

let csvTimer = null;

// Latest sensor data

let latestSensorData = null;


// ============================================
// 3. HTML ELEMENTS
// ============================================

const $ = id => document.getElementById(id);

// CONNECTION

const connectBtn = $("connectBtn");
const disconnectBtn = $("disconnectBtn");

const connectionStatus = $("connectionStatus");
const lastUpdateElement = $("lastUpdate");

// CSV LOGGER

const startLogBtn = $("startLogBtn");
const stopLogBtn = $("stopLogBtn");
const downloadCsvBtn = $("downloadCsvBtn");

const recordingStatus = $("recordingStatus");
const recordCountElement = $("recordCount");
const loggerMessage = $("loggerMessage");

// INSIDE

const temperatureElement = $("temperature");
const humidityElement = $("humidity");

const soilMoistureElement = $("soilMoisture");
const soilRawElement = $("soilRaw");

// OUTSIDE

const outsideTemperatureElement =
    $("outsideTemperature");

const outsideHumidityElement =
    $("outsideHumidity");

const outsideSoilMoistureElement =
    $("outsideSoilMoisture");

const outsideSoilRawElement =
    $("outsideSoilRaw");

// DEVICES

const fanElement = $("fanStatus");
const pumpElement = $("pumpStatus");


// ============================================
// 4. CSV HEADER
// ============================================

const CSV_HEADER = [
    "Timestamp",
    "Inside_Temperature",
    "Inside_Humidity",
    "Inside_Soil_Moisture",
    "Inside_Soil_Raw",
    "Outside_Temperature",
    "Outside_Humidity",
    "Outside_Soil_Moisture",
    "Outside_Soil_Raw",
    "Fan_Status",
    "Pump_Status"
];


// ============================================
// 5. CONNECTION STATUS
// ============================================

function setConnectionStatus(status) {

    connectionStatus.textContent = status;

    if (status === "CONNECTED") {

        connectionStatus.className =
            "status connected";

    }

    else if (status === "CONNECTING") {

        connectionStatus.className =
            "status connecting";

    }

    else {

        connectionStatus.className =
            "status disconnected";

    }

}


function isConnected() {

    return !!(
        bluetoothDevice &&
        bluetoothDevice.gatt &&
        bluetoothDevice.gatt.connected
    );

}


// ============================================
// 6. LOGGER UI
// ============================================

function updateLoggerUI() {

    recordingStatus.textContent =
        isRecording
            ? "RECORDING"
            : "NOT RECORDING";

    recordingStatus.className =
        isRecording
            ? "recording-on"
            : "recording-off";

    recordCountElement.textContent =
        recordCount.toLocaleString();

    startLogBtn.disabled =
        isRecording || !isConnected();

    stopLogBtn.disabled =
        !isRecording;

    downloadCsvBtn.disabled =
        recordCount === 0;

}


// ============================================
// 7. SENSOR DISPLAY
// ============================================

function displayValue(
    element,
    value,
    digits = null
) {

    if (
        value === null ||
        value === undefined ||
        !Number.isFinite(Number(value))
    ) {

        element.textContent = "--";

        return;

    }

    const number = Number(value);

    element.textContent =
        digits === null
            ? String(number)
            : number.toFixed(digits);

}


// ============================================
// 8. DEVICE DISPLAY
// ============================================

function updateDevice(element, status) {

    const isOn =
        String(status).toUpperCase() === "ON";

    element.textContent =
        isOn ? "ON" : "OFF";

    element.className =
        isOn
            ? "device-on"
            : "device-off";

}


// ============================================
// 9. TIMESTAMP
// ============================================

function getTimestamp() {

    const now = new Date();

    const pad = n =>
        String(n).padStart(2, "0");

    return (
        now.getFullYear() + "-" +
        pad(now.getMonth() + 1) + "-" +
        pad(now.getDate()) + " " +
        pad(now.getHours()) + ":" +
        pad(now.getMinutes()) + ":" +
        pad(now.getSeconds())
    );

}


// ============================================
// 10. CSV FORMAT
// ============================================

function escapeCSV(value) {

    if (
        value === null ||
        value === undefined
    ) {

        return "";

    }

    const text = String(value);

    if (/[",\r\n]/.test(text)) {

        return '"' +
            text.replace(/"/g, '""') +
            '"';

    }

    return text;

}


function createCSVRow(values) {

    return values
        .map(escapeCSV)
        .join(",") + "\r\n";

}


// ============================================
// 11. START CSV RECORDING
// ============================================

startLogBtn.addEventListener(
    "click",
    () => {

        if (!isConnected()) {

            alert("Please connect Bluetooth first.");

            return;

        }

        if (isRecording) return;

        // Clear previous session

        csvRecords = [];

        recordCount = 0;

        // Start recording

        isRecording = true;

        updateLoggerUI();

        loggerMessage.textContent =
            "CSV Recording Started. Saving every 1 minute.";

        console.log("CSV RECORDING STARTED");

        // Save first record immediately

        if (latestSensorData !== null) {

            saveCSVRecord(latestSensorData);

        }

        // Automatic recording every 60 seconds

        csvTimer = setInterval(() => {

            if (!isRecording) return;

            if (!isConnected()) {

                stopRecording();

                return;

            }

            if (latestSensorData !== null) {

                saveCSVRecord(latestSensorData);

                console.log(
                    "CSV AUTO SAVED:",
                    recordCount
                );

            }

        }, CSV_INTERVAL);

    }
);


// ============================================
// 12. SAVE CSV RECORD
// ============================================

function saveCSVRecord(data) {

    if (!isRecording) return;

    const row = [

        getTimestamp(),

        data.temperature,
        data.humidity,

        data.soilMoisture,
        data.soilRaw,

        data.outsideTemperature,
        data.outsideHumidity,

        data.outsideSoilMoisture,
        data.outsideSoilRaw,

        data.fan,
        data.pump

    ];

    const csvLine =
        createCSVRow(row);

    // Save in memory

    csvRecords.push(csvLine);

    recordCount++;

    // Update dashboard

    updateLoggerUI();

    loggerMessage.textContent =
        "Recording successfully. " +
        recordCount +
        " records saved.";

}


// ============================================
// 13. STOP RECORDING
// ============================================

function stopRecording() {

    if (!isRecording) return;

    isRecording = false;

    // Stop automatic timer

    if (csvTimer !== null) {

        clearInterval(csvTimer);

        csvTimer = null;

    }

    updateLoggerUI();

    loggerMessage.textContent =
        "Recording stopped. Total records: " +
        recordCount +
        ". Ready to download CSV.";

    console.log("CSV RECORDING STOPPED");

}


stopLogBtn.addEventListener(
    "click",
    stopRecording
);


// ============================================
// 14. DOWNLOAD CSV
// ============================================

downloadCsvBtn.addEventListener(
    "click",
    () => {

        if (recordCount === 0) {

            alert("No CSV data available.");

            return;

        }

        const csvContent =

            "\uFEFF" +

            createCSVRow(CSV_HEADER) +

            csvRecords.join("");

        const blob = new Blob(
            [csvContent],
            {
                type: "text/csv;charset=utf-8;"
            }
        );

        const url =
            URL.createObjectURL(blob);

        const link =
            document.createElement("a");

        link.href = url;

        link.download =
            "SmartBananaStorage_" +
            new Date()
                .toISOString()
                .replace(/[:.]/g, "-") +
            ".csv";

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

        loggerMessage.textContent =
            "CSV downloaded successfully! Total records: " +
            recordCount;

        console.log("CSV DOWNLOADED");

    }
);


// ============================================
// 15. RESET DASHBOARD
// ============================================

function resetDashboard() {

    const elements = [

        temperatureElement,
        humidityElement,

        soilMoistureElement,
        soilRawElement,

        outsideTemperatureElement,
        outsideHumidityElement,

        outsideSoilMoistureElement,
        outsideSoilRawElement

    ];

    elements.forEach(element => {

        element.textContent = "--";

    });

    updateDevice(fanElement, "OFF");

    updateDevice(pumpElement, "OFF");

    lastUpdateElement.textContent =
        "Waiting for data...";

}


// ============================================
// 16. HANDLE BLE DATA
// ============================================

function handleData(event) {

    try {

        const value =
            event.target.value;

        const decoder =
            new TextDecoder("utf-8");

        const jsonString =
            decoder.decode(value).trim();

        if (!jsonString) return;

        const data =
            JSON.parse(jsonString);

        // Store latest sensor data for CSV

        latestSensorData = { ...data };

        console.log("BLE DATA:", data);


        // INSIDE

        displayValue(
            temperatureElement,
            data.temperature,
            1
        );

        displayValue(
            humidityElement,
            data.humidity,
            1
        );

        displayValue(
            soilMoistureElement,
            data.soilMoisture
        );

        displayValue(
            soilRawElement,
            data.soilRaw
        );


        // OUTSIDE

        displayValue(
            outsideTemperatureElement,
            data.outsideTemperature,
            1
        );

        displayValue(
            outsideHumidityElement,
            data.outsideHumidity,
            1
        );

        displayValue(
            outsideSoilMoistureElement,
            data.outsideSoilMoisture
        );

        displayValue(
            outsideSoilRawElement,
            data.outsideSoilRaw
        );


        // DEVICES

        if (data.fan !== undefined) {

            updateDevice(
                fanElement,
                data.fan
            );

        }

        if (data.pump !== undefined) {

            updateDevice(
                pumpElement,
                data.pump
            );

        }


        // LAST UPDATE

        lastUpdateElement.textContent =
            "Last Update: " +
            new Date().toLocaleTimeString();


        // CSV IS SAVED BY THE 60-SECOND TIMER

    }

    catch (error) {

        console.error(
            "BLE DATA ERROR:",
            error
        );

    }

}


// ============================================
// 17. DISCONNECT HANDLER
// ============================================

function onDisconnected() {

    console.log("Bluetooth Disconnected");

    characteristic = null;

    setConnectionStatus("DISCONNECTED");

    connectBtn.disabled = false;

    disconnectBtn.disabled = true;

    // Stop recording but preserve saved data

    if (isRecording) {

        stopRecording();

    }

    updateLoggerUI();

    resetDashboard();

    latestSensorData = null;

    loggerMessage.textContent =
        recordCount > 0
            ? "Bluetooth disconnected. " +
              recordCount +
              " records preserved. Download your CSV."
            : "Bluetooth disconnected.";

}


// ============================================
// 18. CONNECT BLUETOOTH
// ============================================

connectBtn.addEventListener(
    "click",
    async () => {

        if (isConnecting) return;

        try {

            if (!navigator.bluetooth) {

                throw new Error(
                    "Web Bluetooth is not supported. Use Chrome or Edge with HTTPS or localhost."
                );

            }

            isConnecting = true;

            connectBtn.disabled = true;

            setConnectionStatus("CONNECTING");


            // SELECT DEVICE

            bluetoothDevice =
                await navigator.bluetooth.requestDevice({

                    filters: [
                        {
                            name: DEVICE_NAME,
                            services: [SERVICE_UUID]
                        }
                    ]

                });


            // DISCONNECT EVENT

            bluetoothDevice.addEventListener(
                "gattserverdisconnected",
                onDisconnected
            );


            // CONNECT

            const server =
                await bluetoothDevice.gatt.connect();


            // SERVICE

            const service =
                await server.getPrimaryService(
                    SERVICE_UUID
                );


            // CHARACTERISTIC

            characteristic =
                await service.getCharacteristic(
                    CHARACTERISTIC_UUID
                );


            // NOTIFICATIONS

            if (characteristic.properties.notify) {

                characteristic.addEventListener(
                    "characteristicvaluechanged",
                    handleData
                );

                await characteristic.startNotifications();

                console.log(
                    "BLE Notifications Started"
                );

            }


            // INITIAL READ

            if (characteristic.properties.read) {

                try {

                    const initialValue =
                        await characteristic.readValue();

                    const initialText =
                        new TextDecoder("utf-8")
                            .decode(initialValue)
                            .trim();

                    if (initialText) {

                        const data =
                            JSON.parse(initialText);

                        // Store latest sensor data

                        latestSensorData = { ...data };


                        // INSIDE

                        displayValue(
                            temperatureElement,
                            data.temperature,
                            1
                        );

                        displayValue(
                            humidityElement,
                            data.humidity,
                            1
                        );

                        displayValue(
                            soilMoistureElement,
                            data.soilMoisture
                        );

                        displayValue(
                            soilRawElement,
                            data.soilRaw
                        );


                        // OUTSIDE

                        displayValue(
                            outsideTemperatureElement,
                            data.outsideTemperature,
                            1
                        );

                        displayValue(
                            outsideHumidityElement,
                            data.outsideHumidity,
                            1
                        );

                        displayValue(
                            outsideSoilMoistureElement,
                            data.outsideSoilMoisture
                        );

                        displayValue(
                            outsideSoilRawElement,
                            data.outsideSoilRaw
                        );


                        // DEVICES

                        if (data.fan !== undefined) {
                            updateDevice(fanElement, data.fan);
                        }

                        if (data.pump !== undefined) {
                            updateDevice(pumpElement, data.pump);
                        }

                    }

                }

                catch (error) {

                    console.warn(
                        "Initial read failed:",
                        error
                    );

                }

            }


            // UPDATE UI

            setConnectionStatus("CONNECTED");

            connectBtn.disabled = true;

            disconnectBtn.disabled = false;

            updateLoggerUI();

            loggerMessage.textContent =
                "Bluetooth connected. Ready to record CSV every 1 minute.";

            console.log(
                "Bluetooth Connected Successfully!"
            );

        }

        catch (error) {

            console.error(
                "Bluetooth Error:",
                error
            );

            setConnectionStatus("DISCONNECTED");

            connectBtn.disabled = false;

            disconnectBtn.disabled = true;

            characteristic = null;

            if (
                error.name !== "NotFoundError" &&
                error.name !== "AbortError"
            ) {

                alert(
                    "Bluetooth connection failed: " +
                    error.message
                );

            }

        }

        finally {

            isConnecting = false;

        }

    }
);


// ============================================
// 19. DISCONNECT BUTTON
// ============================================

disconnectBtn.addEventListener(
    "click",
    () => {

        if (isConnected()) {

            bluetoothDevice.gatt.disconnect();

        }

    }
);


// ============================================
// 20. INITIALIZE
// ============================================

setConnectionStatus("DISCONNECTED");

resetDashboard();

updateLoggerUI();

connectBtn.disabled = false;

disconnectBtn.disabled = true;

console.log(
    "SMART BANANA STORAGE BLE + CSV LOGGER READY"
);

console.log(
    "CSV INTERVAL: 60 SECONDS"
);
