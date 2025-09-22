class OBD2Parser {
    constructor() {
        this.pidMap = {
            '010C': { name: 'RPM', formula: (a, b) => ((a * 256) + b) / 4, unit: 'rpm' },
            '010D': { name: 'Speed', formula: (a) => a, unit: 'km/h' },
            '0111': { name: 'Throttle', formula: (a) => (a * 100) / 255, unit: '%' },
            '0105': { name: 'Coolant', formula: (a) => a - 40, unit: '°C' },
            '0104': { name: 'Load', formula: (a) => (a * 100) / 255, unit: '%' },
            '012F': { name: 'Fuel', formula: (a) => (a * 100) / 255, unit: '%' },
            '010F': { name: 'Intake', formula: (a) => a - 40, unit: '°C' },
            '0114': { name: 'O2Sensor', formula: (a) => (a / 200), unit: 'V' }
        };
    }

    parseResponse(response) {
        if (!response || response.length < 6) {
            return null;
        }

        // Remove spaces and convert to uppercase
        const cleanResponse = response.replace(/\s/g, '').toUpperCase();

        // Check if it's a valid OBD response (starts with 41)
        if (!cleanResponse.startsWith('41')) {
            return null;
        }

        try {
            // Extract PID (positions 2-3)
            const pid = '01' + cleanResponse.substring(2, 4);
            const pidInfo = this.pidMap[pid];

            if (!pidInfo) {
                return null;
            }

            // Extract data bytes
            const dataBytes = [];
            for (let i = 4; i < cleanResponse.length; i += 2) {
                const byte = cleanResponse.substring(i, i + 2);
                if (byte.length === 2) {
                    dataBytes.push(parseInt(byte, 16));
                }
            }

            if (dataBytes.length === 0) {
                return null;
            }

            // Calculate value using the formula
            let value;
            switch (dataBytes.length) {
                case 1:
                    value = pidInfo.formula(dataBytes[0]);
                    break;
                case 2:
                    value = pidInfo.formula(dataBytes[0], dataBytes[1]);
                    break;
                default:
                    value = pidInfo.formula(...dataBytes);
            }

            return {
                pid: pid,
                name: pidInfo.name,
                value: Math.round(value * 100) / 100, // Round to 2 decimal places
                unit: pidInfo.unit,
                raw: response
            };
        } catch (error) {
            console.error('Error parsing OBD response:', error);
            return null;
        }
    }

    isValidOBDResponse(response) {
        if (!response || typeof response !== 'string') {
            return false;
        }

        const clean = response.replace(/\s/g, '').toUpperCase();
        return clean.startsWith('41') && clean.length >= 6;
    }

    formatValue(value, unit) {
        switch (unit) {
            case 'rpm':
                return `${Math.round(value)} RPM`;
            case 'km/h':
                return `${Math.round(value)} km/h`;
            case '%':
                return `${Math.round(value)}%`;
            case '°C':
                return `${Math.round(value)}°C`;
            default:
                return `${value} ${unit}`;
        }
    }
}

// Export for use in renderer
window.OBD2Parser = OBD2Parser;