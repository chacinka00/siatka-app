        // ================= CONFIGURATION & CONSTANTS =================
        const FIREBASE_CONFIG = {
            apiKey: "AIzaSyAtMMruMd7DHLFJD6b4f9GJXZJy4RjdxXA",
            authDomain: "siatka-app.firebaseapp.com",
            databaseURL: "https://siatka-app-default-rtdb.europe-west1.firebasedatabase.app",
            projectId: "siatka-app",
            storageBucket: "siatka-app.firebasestorage.app",
            messagingSenderId: "318864191472",
            appId: "1:318864191472:web:a51ffcf4861e4943a7b735",
            measurementId: "G-HW8NSZ0RXB"
        };
        
        const POLISH_MONTHS = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
        const POLISH_MONTHS_SHORT = ["Sty", "Lut", "Mar", "Kwi", "Maj", "Cze", "Lip", "Sie", "Wrz", "Paź", "Lis", "Gru"];
        const POLISH_FIXED_HOLIDAYS = {
            '01-01': 'Nowy Rok',
            '01-06': 'Trzech Króli',
            '05-01': 'Święto Pracy',
            '05-03': '3 Maja',
            '08-15': '15 Sierpnia',
            '11-01': 'Wszystkich Świętych',
            '11-11': '11 Listopada',
            '12-24': 'Wigilia',
            '12-25': 'Boże Narodzenie',
            '12-26': '2. dzień Świąt'
        };
        const ORGANIZER_NAME = "Michał Chaciński";
        const APP_ICON = "assets/logo.jpg?v=3";

        // Single Source of Truth dla domyślnych ustawień grupy (prawdziwy numer BLIK pochodzi z Firebase RTDB)
        const DEFAULT_SETTINGS = Object.freeze({
            hallCost: 250,
            blikPhone: "",
            warmupTime: "19:45",
            startTime: "20:00",
            gameEndTime: "21:45",
            hallAddress: "ul. Myśliborska 25 (hala)"
        });

        function getConfiguredBlikPhone(stateObj = null) {
            const src = stateObj || (typeof AppState !== 'undefined' ? AppState : null);
            return String(src?.settings?.blikPhone || DEFAULT_SETTINGS.blikPhone || '').trim();
        }

        // ================= SECURE PIN CRYPTOGRAPHY & HELPERS =================
        const PIN_SALT = "siatka_pin_salt_v1_";
        const ADMIN_PIN_HASH = "756f6167f0e830b6ed92808096f04ceb547f022a63f63bdba0f6c8ceab37f45c";

        function sha256(ascii) {
            const H_INIT = [
                0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
            ];
            const K = [
                0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
                0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
                0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
                0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
                0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
                0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
                0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
                0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
            ];

            function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }

            const h = H_INIT.slice();
            const words = [];
            const asciiBitLength = ascii.length * 8;
            ascii += '\x80';
            while ((ascii.length % 64) !== 56) ascii += '\x00';
            for (let i = 0; i < ascii.length; i++) {
                const j = ascii.charCodeAt(i);
                words[i >> 2] |= j << ((3 - (i % 4)) * 8);
            }
            words.push((asciiBitLength / 0x100000000) | 0);
            words.push(asciiBitLength | 0);

            for (let j = 0; j < words.length; j += 16) {
                const w = words.slice(j, j + 16);
                for (let i = 16; i < 64; i++) {
                    const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
                    const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
                    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
                }
                let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], h_val = h[7];
                for (let i = 0; i < 64; i++) {
                    const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
                    const ch = (e & f) ^ ((~e) & g);
                    const temp1 = (h_val + S1 + ch + K[i] + w[i]) | 0;
                    const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
                    const maj = (a & b) ^ (a & c) ^ (b & c);
                    const temp2 = (S0 + maj) | 0;
                    h_val = g;
                    g = f;
                    f = e;
                    e = (d + temp1) | 0;
                    d = c;
                    c = b;
                    b = a;
                    a = (temp1 + temp2) | 0;
                }
                h[0] = (h[0] + a) | 0;
                h[1] = (h[1] + b) | 0;
                h[2] = (h[2] + c) | 0;
                h[3] = (h[3] + d) | 0;
                h[4] = (h[4] + e) | 0;
                h[5] = (h[5] + f) | 0;
                h[6] = (h[6] + g) | 0;
                h[7] = (h[7] + h_val) | 0;
            }
            let res = '';
            for (let i = 0; i < 8; i++) {
                let hex = (h[i] >>> 0).toString(16);
                while (hex.length < 8) hex = '0' + hex;
                res += hex;
            }
            return res;
        }

        function hashPin(pin) {
            if (!pin) return "";
            return sha256(PIN_SALT + String(pin).trim());
        }

        function verifyPin(inputPin, storedPinOrHash) {
            if (!inputPin || !storedPinOrHash) return false;
            const cleanInput = String(inputPin).trim();
            const stored = String(storedPinOrHash).trim();
            if (/^[0-9a-f]{64}$/i.test(stored)) {
                return hashPin(cleanInput) === stored.toLowerCase();
            }
            return cleanInput === stored;
        }

        function verifyAdminPin(inputPin) {
            if (!inputPin) return false;
            return hashPin(inputPin) === ADMIN_PIN_HASH;
        }

