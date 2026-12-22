        // ================= UTILITIES & DATA SANITIZATION =================
        function escapeHtml(str) {
            if (str == null) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function formatPlayerNameHtml(name) {
            if (!name) return '';
            const raw = String(name).trim();
            const match = raw.match(/^(.*?)\s*(\(.*?\))$/);
            if (match) {
                const mainName = escapeHtml(match[1].trim());
                const note = escapeHtml(match[2].trim());
                return `<span class="player-name-main">${mainName}</span> <span class="player-name-note text-[10px] opacity-75 font-medium inline-block whitespace-normal break-words">${note}</span>`;
            }
            return escapeHtml(raw);
        }

        function formatFirstAndLastInitial(firstName, lastName) {
            if (!lastName) return firstName;
            const ln = lastName.trim();
            const lower = ln.toLowerCase();
            const digraphs = ['cz', 'ch', 'sz', 'rz', 'dz'];
            for (const d of digraphs) {
                if (lower.startsWith(d)) {
                    return `${firstName} ${ln.substring(0, 2)}.`;
                }
            }
            return `${firstName} ${ln.charAt(0).toUpperCase()}.`;
        }

        function getCourtPlayerLabel(name) {
            if (!name) return '';
            const clean = String(name).trim();
            const parenMatch = clean.match(/^(.*?)\s*\((.*?)\)$/);
            if (parenMatch) {
                const mainName = parenMatch[1].trim();
                const note = parenMatch[2].trim();
                const parts = mainName.split(/\s+/);
                if (parts.length > 1) {
                    return formatFirstAndLastInitial(parts[0], parts[1]);
                }
                if (note.toLowerCase().startsWith('od ')) {
                    const fromParts = note.substring(3).trim().split(/\s+/);
                    const initial = fromParts[0] ? fromParts[0].charAt(0).toUpperCase() : '';
                    return `${parts[0]} (${initial}.)`;
                }
                return parts[0];
            }

            const parts = clean.split(/\s+/);
            if (parts.length === 1) return parts[0];
            return formatFirstAndLastInitial(parts[0], parts[1]);
        }

        function toInlineArgument(value) {
            return escapeHtml(JSON.stringify(String(value ?? '')));
        }

        function normalizePlayerName(value) {
            return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
        }

        const BILLING_TOLERANCE = 0.05;
        const BILLING_KEY_PREFIX = '__bk__:';
        const RTDB_FORBIDDEN_KEY_RE = /[.#$\[\]\/\x00-\x1f\x7f]/;

        function roundMoney(val) {
            const num = Number(val);
            if (!Number.isFinite(num) || num === 0) return 0;
            const sign = num < 0 ? -1 : 1;
            const rounded = (Math.round(Math.abs(num) * 100 + 1e-8) / 100) * sign;
            return rounded === 0 ? 0 : rounded;
        }

        function getDefaultHallCost(stateObj = AppState) {
            const raw = stateObj?.settings?.hallCost;
            if (raw === '' || raw === null || raw === undefined) return 250;
            const parsed = Number(raw);
            return (Number.isFinite(parsed) && parsed >= 0) ? roundMoney(parsed) : 250;
        }

        function getMatchCost(match, stateObj = AppState) {
            const defaultCost = getDefaultHallCost(stateObj);
            if (!match || match.cost === undefined || match.cost === null || match.cost === '') {
                return defaultCost;
            }
            const parsed = Number(match.cost);
            return (Number.isFinite(parsed) && parsed >= 0) ? roundMoney(parsed) : defaultCost;
        }

        function parseMoneyInput(rawValue) {
            if (typeof rawValue === 'number') {
                return (Number.isFinite(rawValue) && rawValue >= 0) ? roundMoney(rawValue) : null;
            }
            const normalized = String(rawValue ?? '').trim().replace(/\s+/g, '').replace(',', '.');
            if (normalized === '') return 0;
            const match = normalized.match(/^(\+?(?:\d+(?:\.\d+)?|\.\d+))(?:zł|zl|pln)?$/i);
            if (!match) return null;
            const num = Number(match[1]);
            if (!Number.isFinite(num) || num < 0) return null;
            return roundMoney(num);
        }

        function encodeBillingKey(playerName) {
            const raw = String(playerName ?? '');
            if (!raw) return '';
            if (!RTDB_FORBIDDEN_KEY_RE.test(raw) && !raw.startsWith(BILLING_KEY_PREFIX)) {
                return raw;
            }
            const encoded = raw.replace(/[%.#$\[\]\/\x00-\x1f\x7f]/g, (ch) =>
                '%' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')
            );
            return BILLING_KEY_PREFIX + encoded;
        }

        function decodeBillingKey(storageKey) {
            const raw = String(storageKey ?? '');
            if (!raw.startsWith(BILLING_KEY_PREFIX)) return raw;
            const body = raw.slice(BILLING_KEY_PREFIX.length);
            try {
                return decodeURIComponent(body);
            } catch (e) {
                return body.replace(/%([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
            }
        }

        function setBillingPaidEntry(rozliczeniaObj, playerName, paidVal) {
            if (!rozliczeniaObj || typeof rozliczeniaObj !== 'object' || Array.isArray(rozliczeniaObj)) return;
            const normalizedName = String(playerName ?? '').trim();
            const encodedKey = encodeBillingKey(normalizedName);
            if (!encodedKey) return;
            Object.keys(rozliczeniaObj).forEach(rawKey => {
                if (rawKey !== encodedKey && decodeBillingKey(rawKey).trim() === normalizedName) {
                    delete rozliczeniaObj[rawKey];
                }
            });
            rozliczeniaObj[encodedKey] = { paid: roundMoney(Math.max(0, Number(paidVal) || 0)) };
        }

        function billingEntryNeedsMigration(rozliczeniaObj, playerName) {
            if (!rozliczeniaObj || typeof rozliczeniaObj !== 'object' || Array.isArray(rozliczeniaObj)) return false;
            const normalizedName = String(playerName ?? '').trim();
            const encodedKey = encodeBillingKey(normalizedName);
            if (!encodedKey) return false;
            const hasNonCanonicalAlias = Object.keys(rozliczeniaObj).some(rawKey =>
                rawKey !== encodedKey && decodeBillingKey(rawKey).trim() === normalizedName
            );
            if (hasNonCanonicalAlias) return true;
            if (Object.prototype.hasOwnProperty.call(rozliczeniaObj, encodedKey)) {
                const rawPaid = rozliczeniaObj[encodedKey]?.paid;
                if (typeof rawPaid !== 'number' || !Number.isFinite(rawPaid) || rawPaid < 0 || rawPaid !== roundMoney(rawPaid)) {
                    return true;
                }
            }
            return false;
        }

        function sanitizeRozliczeniaObject(rozliczeniaObj) {
            if (!rozliczeniaObj || typeof rozliczeniaObj !== 'object' || Array.isArray(rozliczeniaObj)) return {};
            Object.keys(rozliczeniaObj).forEach(rawKey => {
                if (RTDB_FORBIDDEN_KEY_RE.test(rawKey)) {
                    const entry = rozliczeniaObj[rawKey];
                    const normalizedName = decodeBillingKey(rawKey).trim();
                    const canonicalKey = encodeBillingKey(normalizedName);
                    delete rozliczeniaObj[rawKey];
                    if (canonicalKey && !Object.prototype.hasOwnProperty.call(rozliczeniaObj, canonicalKey)) {
                        const paidRaw = Number(entry?.paid);
                        rozliczeniaObj[canonicalKey] = {
                            paid: (Number.isFinite(paidRaw) && paidRaw > 0) ? roundMoney(paidRaw) : 0
                        };
                    }
                }
            });
            return rozliczeniaObj;
        }

        const LEAGUE_TIMEZONE = 'Europe/Warsaw';
        let cachedLeagueFullFmt = null;
        let cachedLeagueDateFmt = null;

        function getLeagueFullDateTimeFormatter() {
            if (!cachedLeagueFullFmt) {
                cachedLeagueFullFmt = new Intl.DateTimeFormat('en-US', {
                    timeZone: LEAGUE_TIMEZONE,
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hourCycle: 'h23'
                });
            }
            return cachedLeagueFullFmt;
        }

        function getLeagueDateOnlyFormatter() {
            if (!cachedLeagueDateFmt) {
                cachedLeagueDateFmt = new Intl.DateTimeFormat('en-US', {
                    timeZone: LEAGUE_TIMEZONE,
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                });
            }
            return cachedLeagueDateFmt;
        }

        function prefersReducedMotion() {
            try {
                return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            } catch (e) {
                return false;
            }
        }

        function getPreferredScrollBehavior() {
            return prefersReducedMotion() ? 'auto' : 'smooth';
        }

        function setButtonLoadingState(btnOrSelector, isLoading, loadingText = '⏳ Zapisywanie...') {
            const btn = (typeof btnOrSelector === 'string') ? document.querySelector(btnOrSelector) : btnOrSelector;
            if (!btn) return;
            if (isLoading) {
                if (!btn.dataset.origHtml) {
                    btn.dataset.origHtml = btn.innerHTML;
                }
                btn.disabled = true;
                btn.setAttribute('aria-busy', 'true');
                btn.classList.add('opacity-70', 'cursor-wait');
                btn.innerHTML = `<span class="inline-flex items-center justify-center gap-1.5">${escapeHtml(loadingText)}</span>`;
            } else {
                btn.disabled = false;
                btn.removeAttribute('aria-busy');
                btn.classList.remove('opacity-70', 'cursor-wait');
                if (btn.dataset.origHtml !== undefined) {
                    btn.innerHTML = btn.dataset.origHtml;
                    delete btn.dataset.origHtml;
                }
            }
        }

        function getAuthoritativeNow() {
            return new Date(Date.now() + (Number(firebaseServerTimeOffset) || 0));
        }

        function getLeagueTimeZoneOffsetMs(utcMs) {
            try {
                const fmt = getLeagueFullDateTimeFormatter();
                const parts = {};
                fmt.formatToParts(new Date(utcMs)).forEach(p => {
                    if (p.type !== 'literal') parts[p.type] = parseInt(p.value, 10);
                });
                const h = parts.hour === 24 ? 0 : parts.hour;
                const zonedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, h, parts.minute, parts.second);
                if (isNaN(zonedAsUtc)) return null;
                return zonedAsUtc - Math.floor(utcMs / 1000) * 1000;
            } catch (e) {
                return null;
            }
        }

        function getLeagueTimestampMs(year, month, day, hour = 0, minute = 0, second = 0) {
            const targetWallUtc = Date.UTC(year, month - 1, day, hour, minute, second);
            const off1 = getLeagueTimeZoneOffsetMs(targetWallUtc);
            if (off1 === null) {
                return new Date(year, month - 1, day, hour, minute, second, 0).getTime();
            }
            const guess1 = targetWallUtc - off1;
            const off2 = getLeagueTimeZoneOffsetMs(guess1);
            if (off2 !== null && off2 !== off1) {
                return targetWallUtc - off2;
            }
            return guess1;
        }

        function getLeagueDateParts(date = getAuthoritativeNow()) {
            try {
                const fmt = getLeagueDateOnlyFormatter();
                const parts = {};
                fmt.formatToParts(date).forEach(p => {
                    if (p.type !== 'literal') parts[p.type] = parseInt(p.value, 10);
                });
                if (Number.isFinite(parts.year) && Number.isFinite(parts.month) && Number.isFinite(parts.day)) {
                    return {
                        year: parts.year,
                        month: parts.month,
                        monthIndex: parts.month - 1,
                        day: parts.day
                    };
                }
            } catch (e) {}
            return {
                year: date.getFullYear(),
                month: date.getMonth() + 1,
                monthIndex: date.getMonth(),
                day: date.getDate()
            };
        }

        function getLocalDateKey(date = getAuthoritativeNow()) {
            const p = getLeagueDateParts(date);
            return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
        }

        function isValidDateKey(value) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
            const [year, month, day] = value.split('-').map(Number);
            const parsed = new Date(year, month - 1, day);
            return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
        }

        function parseMonthMeta(monthKey, monthObj = null, stateObj = AppState) {
            const keyStr = String(monthKey || '').trim();
            const obj = monthObj || stateObj?.months?.[keyStr] || null;
            const yearInKeyMatch = keyStr.match(/\b(20\d{2})\b/);
            const validDates = (obj?.matches || [])
                .map(m => m?.date)
                .filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
                .sort();
            const firstDate = validDates[0] || '';

            let year = 2026;
            if (yearInKeyMatch) {
                year = parseInt(yearInKeyMatch[1], 10);
            } else if (firstDate) {
                year = parseInt(firstDate.slice(0, 4), 10) || 2026;
            }

            const baseName = keyStr.replace(/\s+20\d{2}\b/, '').trim();
            let monthIndex = POLISH_MONTHS.indexOf(baseName);
            if (monthIndex === -1 && firstDate) {
                monthIndex = Math.max(0, Math.min(11, parseInt(firstDate.slice(5, 7), 10) - 1));
            }
            const shortBase = monthIndex >= 0 ? POLISH_MONTHS_SHORT[monthIndex] : baseName.slice(0, 3);
            const shortYear = String(year).slice(-2);

            return {
                key: keyStr,
                baseName: baseName || keyStr,
                year,
                monthIndex,
                firstDate,
                shortBase,
                shortYear,
                sortNum: (year * 100) + (monthIndex >= 0 ? monthIndex : 99)
            };
        }

        function hasMultipleYearsInState(stateObj = AppState) {
            const years = new Set();
            Object.keys(stateObj?.months || {}).forEach(k => {
                years.add(parseMonthMeta(k, stateObj.months[k], stateObj).year);
            });
            return years.size > 1;
        }

        function getMonthDisplayLabel(monthKey, stateObj = AppState) {
            const meta = parseMonthMeta(monthKey, null, stateObj);
            if (hasMultipleYearsInState(stateObj) || meta.year >= 2027) {
                return `${meta.baseName} ${meta.year}`;
            }
            return meta.baseName;
        }

        function getMonthShortColLabel(monthKey, stateObj = AppState) {
            const meta = parseMonthMeta(monthKey, null, stateObj);
            if (hasMultipleYearsInState(stateObj)) {
                return `${meta.shortBase} '${meta.shortYear}`;
            }
            return meta.shortBase;
        }

        function getMonthKeyForYearMonth(year, monthIndex, stateObj = AppState) {
            const base = POLISH_MONTHS[monthIndex] || 'Styczeń';
            const withYear = `${base} ${year}`;
            if (stateObj?.months?.[withYear]) return withYear;
            if (year <= 2026 && stateObj?.months?.[base]) {
                const existingMeta = parseMonthMeta(base, stateObj.months[base], stateObj);
                if (existingMeta.year === year) return base;
            }
            return year <= 2026 ? base : withYear;
        }

        function getSortedMonths(stateObj = AppState) {
            const monthsObj = stateObj?.months || {};
            return Object.keys(monthsObj).sort((a, b) => {
                const metaA = parseMonthMeta(a, monthsObj[a], stateObj);
                const metaB = parseMonthMeta(b, monthsObj[b], stateObj);
                if (metaA.sortNum !== metaB.sortNum) return metaA.sortNum - metaB.sortNum;
                if (metaA.firstDate && metaB.firstDate) return metaA.firstDate.localeCompare(metaB.firstDate);
                return a.localeCompare(b, 'pl');
            });
        }

        function findCurrentCalendarMonthKey(stateObj = AppState) {
            const monthsObj = stateObj?.months || {};
            const nowParts = getLeagueDateParts(getAuthoritativeNow());
            const curYear = nowParts.year;
            const curMonthIdx = nowParts.monthIndex;
            const baseName = POLISH_MONTHS[curMonthIdx];
            if (!baseName) return null;

            const withYearKey = `${baseName} ${curYear}`;
            if (monthsObj[withYearKey]) return withYearKey;

            if (monthsObj[baseName]) {
                const meta = parseMonthMeta(baseName, monthsObj[baseName], stateObj);
                if (meta.year === curYear) return baseName;
            }
            return null;
        }

        function getAvailableRankingYears(stateObj = AppState) {
            const years = new Set();
            const monthsObj = stateObj?.months || {};
            Object.keys(monthsObj).forEach(mName => {
                const meta = parseMonthMeta(mName, monthsObj[mName], stateObj);
                const matches = monthsObj[mName]?.matches || [];
                const hasAnyActive = matches.some(m => m && !m.isCancelled);
                if (hasAnyActive || matches.length > 0) {
                    years.add(String(meta.year));
                }
                matches.forEach(m => {
                    if (m && !m.isCancelled && typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date)) {
                        years.add(m.date.slice(0, 4));
                    }
                });
            });
            return Array.from(years).sort((a, b) => b.localeCompare(a));
        }

        function buildFilteredStateForYear(yearFilter = 'all', stateObj = AppState) {
            if (!yearFilter || yearFilter === 'all') return stateObj;
            const yearPrefix = `${yearFilter}-`;
            const filteredMonths = {};
            Object.keys(stateObj?.months || {}).forEach(mName => {
                const mObj = stateObj.months[mName];
                if (!mObj) return;
                const matchingMatches = (mObj.matches || []).filter(m =>
                    m && typeof m.date === 'string' && m.date.startsWith(yearPrefix)
                );
                if (matchingMatches.length > 0) {
                    filteredMonths[mName] = { ...mObj, matches: matchingMatches };
                }
            });
            return {
                ...stateObj,
                base_games: yearFilter === '2026' ? (stateObj.base_games || {}) : {},
                months: filteredMonths
            };
        }

        function getCurrentSeasonYear() {
            return String(getLeagueDateParts(getAuthoritativeNow()).year);
        }

        function getDefaultSeasonYear(stateObj = AppState) {
            const years = getAvailableRankingYears(stateObj);
            if (!years.length) return 'all';
            const calYear = getCurrentSeasonYear();
            if (years.includes(calYear)) return calYear;
            const pastOrCurrent = years.find(y => Number(y) <= Number(calYear));
            return pastOrCurrent || years[0];
        }

        function resolveEffectiveYearFilter(rawFilter, stateObj = AppState) {
            const years = getAvailableRankingYears(stateObj);
            if (rawFilter === 'all') return 'all';
            if (rawFilter && years.includes(String(rawFilter))) return String(rawFilter);
            return getDefaultSeasonYear(stateObj);
        }

        function getOrderedYearFilterOptions(stateObj = AppState, allLabel = 'Wszystkie') {
            const years = getAvailableRankingYears(stateObj);
            return [
                ...years.map(y => ({ key: y, label: y })),
                { key: 'all', label: allLabel }
            ];
        }

        function getFridaysInMonth(year, monthIndex) {
            const fridays = [];
            const d = new Date(year, monthIndex, 1);
            while (d.getMonth() === monthIndex) {
                if (d.getDay() === 5) {
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    fridays.push(`${y}-${m}-${day}`);
                }
                d.setDate(d.getDate() + 1);
            }
            return fridays;
        }

        function getSuggestedNextMonth(stateObj = AppState) {
            const sorted = getSortedMonths(stateObj);
            if (sorted.length > 0) {
                const lastMeta = parseMonthMeta(sorted[sorted.length - 1], null, stateObj);
                let nextMonthIdx = (lastMeta.monthIndex >= 0 ? lastMeta.monthIndex : 11) + 1;
                let nextYear = lastMeta.year;
                if (nextMonthIdx > 11) {
                    nextMonthIdx = 0;
                    nextYear += 1;
                }
                return { year: nextYear, monthIndex: nextMonthIdx };
            }
            const nowParts = getLeagueDateParts(getAuthoritativeNow());
            return { year: nowParts.year, monthIndex: nowParts.monthIndex };
        }

        function openAddMonthModal() {
            requireAdminAuth(() => {
                const modal = document.getElementById('addMonthModal');
                const monthSel = document.getElementById('addMonthNameSelect');
                const yearSel = document.getElementById('addMonthYearSelect');
                const costInput = document.getElementById('addMonthCostInput');
                if (!modal || !monthSel || !yearSel) return;

                const suggested = getSuggestedNextMonth(AppState);
                monthSel.innerHTML = POLISH_MONTHS.map((m, idx) =>
                    `<option value="${idx}" ${idx === suggested.monthIndex ? 'selected' : ''}>${escapeHtml(m)}</option>`
                ).join('');

                const minYear = 2026;
                const maxYear = Math.max(2028, suggested.year + 1);
                const years = [];
                for (let y = minYear; y <= maxYear; y++) years.push(y);
                yearSel.innerHTML = years.map(y =>
                    `<option value="${y}" ${y === suggested.year ? 'selected' : ''}>${y}</option>`
                ).join('');

                if (costInput) costInput.value = getDefaultHallCost();
                updateAddMonthFridaysPreview();
                modal.classList.remove('hidden');
            });
        }

        function closeAddMonthModal() {
            document.getElementById('addMonthModal')?.classList.add('hidden');
        }

        function updateAddMonthFridaysPreview() {
            const monthSel = document.getElementById('addMonthNameSelect');
            const yearSel = document.getElementById('addMonthYearSelect');
            const listEl = document.getElementById('addMonthFridaysList');
            const countEl = document.getElementById('addMonthFridaysCount');
            const noteEl = document.getElementById('addMonthExistingNote');
            const submitBtn = document.getElementById('addMonthSubmitBtn');
            if (!monthSel || !yearSel || !listEl) return;

            const monthIndex = parseInt(monthSel.value, 10) || 0;
            const year = parseInt(yearSel.value, 10) || 2027;
            const monthKey = getMonthKeyForYearMonth(year, monthIndex, AppState);
            const existingMonth = AppState.months?.[monthKey] || null;

            const existingDates = new Set();
            Object.values(AppState.months || {}).forEach(mObj => {
                (mObj?.matches || []).forEach(m => {
                    if (m?.date) existingDates.add(m.date);
                });
            });

            const fridays = getFridaysInMonth(year, monthIndex);
            if (noteEl) {
                if (existingMonth) {
                    noteEl.innerText = `Miesiąc "${monthKey}" już istnieje — dopiszesz tylko brakujące piątki.`;
                    noteEl.classList.remove('hidden');
                } else {
                    noteEl.innerText = '';
                    noteEl.classList.add('hidden');
                }
            }

            let checkedCount = 0;
            listEl.innerHTML = fridays.map(dateStr => {
                const alreadyExists = existingDates.has(dateStr);
                const md = dateStr.slice(5);
                const holidayName = POLISH_FIXED_HOLIDAYS[md] || '';
                const defaultChecked = !alreadyExists && !holidayName;
                if (defaultChecked) checkedCount++;
                const dParts = dateStr.split('-');
                const niceDate = `${dParts[2]}.${dParts[1]}.${dParts[0]}`;

                return `
                    <label class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border ${alreadyExists ? 'bg-slate-900/40 border-slate-800/60 opacity-60' : 'bg-slate-900/90 border-slate-800 hover:border-emerald-500/40 cursor-pointer'} transition">
                        <div class="flex items-center gap-2 min-w-0">
                            <input type="checkbox" data-add-month-date="${dateStr}" ${defaultChecked ? 'checked' : ''} ${alreadyExists ? 'disabled' : ''} onchange="refreshAddMonthCheckedCount()" class="w-4 h-4 rounded accent-emerald-500 shrink-0 cursor-pointer">
                            <span class="font-mono font-bold text-white text-xs whitespace-nowrap">${niceDate}</span>
                            <span class="text-[10px] text-slate-400">pt</span>
                        </div>
                        <div class="shrink-0">
                            ${alreadyExists
                                ? '<span class="text-[9.5px] font-bold text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded-md">Już jest</span>'
                                : (holidayName
                                    ? `<span class="text-[9.5px] font-bold text-amber-300 bg-amber-950/80 border border-amber-800/70 px-1.5 py-0.5 rounded-md whitespace-nowrap">⚠️ ${escapeHtml(holidayName)}</span>`
                                    : '<span class="text-[9.5px] font-bold text-emerald-400">Gramy</span>')}
                        </div>
                    </label>
                `;
            }).join('');

            if (countEl) countEl.innerText = `${checkedCount}/${fridays.length}`;
            if (submitBtn) submitBtn.innerText = existingMonth ? 'Dopisz piątki 💾' : `Dodaj ${monthKey} 💾`;
        }

        function refreshAddMonthCheckedCount() {
            const listEl = document.getElementById('addMonthFridaysList');
            const countEl = document.getElementById('addMonthFridaysCount');
            if (!listEl || !countEl) return;
            const all = listEl.querySelectorAll('input[data-add-month-date]');
            const checked = listEl.querySelectorAll('input[data-add-month-date]:checked:not(:disabled)');
            countEl.innerText = `${checked.length}/${all.length}`;
        }

        function submitAddMonth() {
            if (!isAdmin) {
                showToast('Tylko Organizator może dodawać miesiące 🔒');
                return;
            }
            const monthSel = document.getElementById('addMonthNameSelect');
            const yearSel = document.getElementById('addMonthYearSelect');
            const costInput = document.getElementById('addMonthCostInput');
            const listEl = document.getElementById('addMonthFridaysList');
            if (!monthSel || !yearSel || !listEl) return;

            const monthIndex = parseInt(monthSel.value, 10) || 0;
            const year = parseInt(yearSel.value, 10) || 2027;
            const rawCost = String(costInput?.value ?? '').trim();
            const parsedCost = rawCost === '' ? getDefaultHallCost() : parseMoneyInput(rawCost);
            if (parsedCost === null) {
                showToast('Wpisz poprawny, nieujemny koszt hali.');
                return;
            }

            const selectedDates = Array.from(listEl.querySelectorAll('input[data-add-month-date]:checked:not(:disabled)'))
                .map(el => el.getAttribute('data-add-month-date'))
                .filter(Boolean);

            if (selectedDates.length === 0) {
                showToast('Zaznacz przynajmniej jeden piątek do dodania.');
                return;
            }

            let createdKey = '';
            let addedCount = 0;

            commitProfileCloudMutation((stateObj) => {
                if (!stateObj.months || typeof stateObj.months !== 'object') stateObj.months = {};
                const monthKey = getMonthKeyForYearMonth(year, monthIndex, stateObj);
                createdKey = monthKey;

                const allExistingDates = new Set();
                Object.values(stateObj.months).forEach(mObj => {
                    (mObj?.matches || []).forEach(m => {
                        if (m?.date) allExistingDates.add(m.date);
                    });
                });

                if (!stateObj.months[monthKey]) {
                    stateObj.months[monthKey] = { matches: [], rozliczenia: {} };
                }
                if (!Array.isArray(stateObj.months[monthKey].matches)) {
                    stateObj.months[monthKey].matches = [];
                }
                if (!stateObj.months[monthKey].rozliczenia || typeof stateObj.months[monthKey].rozliczenia !== 'object') {
                    stateObj.months[monthKey].rozliczenia = {};
                }

                addedCount = 0;
                selectedDates.forEach(dateStr => {
                    if (allExistingDates.has(dateStr)) return;
                    stateObj.months[monthKey].matches.push({
                        date: dateStr,
                        cost: parsedCost,
                        isCancelled: false,
                        attendees: [],
                        votes: {},
                        score: '',
                        teams: null,
                        mvpClosed: false
                    });
                    allExistingDates.add(dateStr);
                    addedCount++;
                });

                if (addedCount === 0) return false;
                stateObj.months[monthKey].matches.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
                return stateObj;
            }, {
                requireCloud: true,
                onDone: (ok) => {
                    if (!ok) {
                        if (addedCount === 0) showToast('Wszystkie wybrane terminy są już w kalendarzu.');
                        return;
                    }
                    closeAddMonthModal();
                    renderCurrentView(true);
                    showToast(`Dodano ${createdKey} (${pluralizeMatches(addedCount)}) 📅`);
                }
            });
        }

        function getMatchPlayingLimit(match) {
            if (!match) return 12;
            const extra = Math.min(2, Math.max(0, Number(match.extraPlayingCount || 0)));
            return 12 + extra;
        }

        function getMatchPlayingSquad(match) {
            if (!match || !Array.isArray(match.attendees)) return [];
            return match.attendees.slice(0, getMatchPlayingLimit(match));
        }

        function getMatchPlayingReserves(match) {
            if (!match || !Array.isArray(match.attendees)) return [];
            return match.attendees.slice(getMatchPlayingLimit(match));
        }

        function isMatchHeld(match, todayStr = getLocalDateKey()) {
            if (!match || match.isCancelled) return false;
            const hasAttendees = Array.isArray(match.attendees) && match.attendees.length > 0;
            const hasScore = Boolean(match.score);
            const isMvpDone = match.mvpClosed === true;
            if (hasScore || isMvpDone) return true;
            return hasAttendees && Boolean(match.date && match.date < todayStr);
        }

        async function confirmSquadChangeWithActiveBets(match, actionLabel = 'Zmiana składów') {
            if (!match || !match.predictions || typeof match.predictions !== 'object') return true;
            const betsCount = Object.keys(match.predictions).length;
            if (betsCount === 0) return true;
            if (typeof isMatchBettingLocked === 'function' && isMatchBettingLocked(match)) return true;
            const kuponWord = betsCount === 1
                ? 'kupon'
                : ((betsCount % 10 >= 2 && betsCount % 10 <= 4 && !(betsCount % 100 >= 12 && betsCount % 100 <= 14)) ? 'kupony' : 'kuponów');
            const message = `Na ten mecz postawiono już ${betsCount} ${kuponWord} w Typerze.\n\n${actionLabel} unieważni obecny snapshot kursów przedmeczowych. Kontynuować?`;
            if (typeof showConfirmModal === 'function') {
                return await showConfirmModal({
                    title: 'Aktywne kupony w Typerze',
                    message,
                    confirmText: 'Kontynuuj',
                    cancelText: 'Anuluj',
                    danger: true
                });
            }
            return true;
        }

        function getValidMatchMvpVotes(match) {
            const validVotes = {};
            if (!match || !match.votes || typeof match.votes !== 'object') return validVotes;
            const squad = getMatchPlayingSquad(match);
            const filterBySquad = squad.length > 0;
            Object.entries(match.votes).forEach(([voterName, nominee]) => {
                if (!nominee || typeof nominee !== 'string') return;
                if (nominee === voterName) return;
                if (filterBySquad && (!squad.includes(voterName) || !squad.includes(nominee))) return;
                validVotes[voterName] = nominee;
            });
            return validVotes;
        }

        function getMatchMvpTally(match) {
            const validVotes = getValidMatchMvpVotes(match);
            const tally = {};
            Object.values(validVotes).forEach(nom => {
                tally[nom] = (tally[nom] || 0) + 1;
            });
            let maxVotes = 0;
            let leaders = [];
            Object.entries(tally).forEach(([nom, count]) => {
                if (count > maxVotes) {
                    maxVotes = count;
                    leaders = [nom];
                } else if (count === maxVotes && maxVotes > 0) {
                    leaders.push(nom);
                }
            });
            return {
                validVotes,
                tally,
                totalVotes: Object.keys(validVotes).length,
                maxVotes,
                leaders
            };
        }

        function getValidMatchMvpRunoffState(match) {
            if (!match || !match.mvpTieBreak || !Array.isArray(match.mvpTieBreak.candidates) || match.mvpTieBreak.candidates.length < 2) {
                return null;
            }
            const squad = getMatchPlayingSquad(match);
            const candidates = match.mvpTieBreak.candidates.slice();
            const eligibleVoters = squad.filter(p => !candidates.includes(p));
            const rawTbVotes = (match.mvpTieBreak.votes && typeof match.mvpTieBreak.votes === 'object') ? match.mvpTieBreak.votes : {};
            const validVotes = {};
            eligibleVoters.forEach(voter => {
                const nom = rawTbVotes[voter];
                if (nom && candidates.includes(nom)) {
                    validVotes[voter] = nom;
                }
            });
            const tally = {};
            candidates.forEach(c => { tally[c] = 0; });
            Object.values(validVotes).forEach(nom => {
                tally[nom] = (tally[nom] || 0) + 1;
            });
            let maxVotes = 0;
            let leaders = [];
            Object.entries(tally).forEach(([nom, cnt]) => {
                if (cnt > maxVotes) {
                    maxVotes = cnt;
                    leaders = [nom];
                } else if (cnt === maxVotes && maxVotes > 0) {
                    leaders.push(nom);
                }
            });
            const votesCast = Object.keys(validVotes).length;
            const isFinished = match.mvpTieBreak.closed === true || eligibleVoters.length === 0 || votesCast >= eligibleVoters.length;
            return {
                candidates,
                eligibleVoters,
                validVotes,
                votesCast,
                tally,
                maxVotes,
                leaders,
                isFinished,
                closed: match.mvpTieBreak.closed === true,
                adminDecidedWinner: match.mvpTieBreak.adminDecidedWinner || null
            };
        }

        function isMvpVotingFinished(match) {
            if (!match || match.isCancelled) return false;
            const attendees = getMatchPlayingSquad(match);
            if (attendees.length === 0) return false;

            // 1. Aktywna lub zapisana dogrywka (runoff tie-break) MUSI być sprawdzana przed ogólnym mvpClosed!
            const runoff = getValidMatchMvpRunoffState(match);
            if (runoff) {
                return runoff.isFinished;
            }

            const { totalVotes, maxVotes, leaders } = getMatchMvpTally(match);
            const isMainRoundDone = match.mvpClosed === true || (totalVotes >= attendees.length && attendees.length > 0);
            if (!isMainRoundDone) return false;

            // 2. Od 2026-10-17 remis na szczycie wymaga dogrywki (o ile są uprawnieni głosujący spoza liderów)
            if (match.date >= '2026-10-17' && leaders.length > 1 && maxVotes > 0) {
                const eligibleVoters = attendees.filter(p => !leaders.includes(p));
                if (eligibleVoters.length > 0) {
                    return false;
                }
            }

            return true;
        }

        function getMatchMvpWinners(match) {
            if (!match || match.isCancelled) return [];
            if (!isMvpVotingFinished(match)) return [];

            // 1. Wynik dogrywki, jeśli dogrywka miała miejsce
            const runoff = getValidMatchMvpRunoffState(match);
            if (runoff) {
                if (runoff.adminDecidedWinner) return [runoff.adminDecidedWinner];
                if (runoff.maxVotes === 0 || runoff.leaders.length === 0) return [];
                return runoff.leaders;
            }

            // 2. Standardowe głosowanie (przefiltrowane przez getMatchMvpTally)
            const { maxVotes, leaders } = getMatchMvpTally(match);
            if (maxVotes === 0 || leaders.length === 0) return [];

            if (match.date >= '2026-10-17') {
                if (leaders.length === 1) return [leaders[0]];
                const eligibleVoters = getMatchPlayingSquad(match).filter(p => !leaders.includes(p));
                return eligibleVoters.length === 0 ? leaders : [];
            }
            // Przed 2026-10-17: jeśli był remis w głosowaniu zasadniczym, obaj liderzy zostają MVP ex aequo
            return leaders;
        }

        function getMatchMvpWinner(match) {
            const winners = getMatchMvpWinners(match);
            if (winners.length === 1) return winners[0];
            if (winners.length > 1) return winners.join(' & ');
            return null;
        }

        function setSyncStatus(mode) {
            const badge = document.getElementById('syncStatusBadge');
            if (!badge) return;
            const variants = {
                live: ['LIVE', 'bg-emerald-950 text-emerald-400 border-emerald-800', 'bg-emerald-400'],
                connecting: ['ŁĄCZENIE', 'bg-sky-950 text-sky-400 border-sky-800', 'bg-sky-400 animate-pulse'],
                offline: ['OFFLINE', 'bg-rose-950 text-rose-300 border-rose-800', 'bg-rose-400'],
                local: ['LOKALNIE', 'bg-amber-950 text-amber-300 border-amber-800', 'bg-amber-400'],
                error: ['BŁĄD SYNC', 'bg-rose-950 text-rose-300 border-rose-800', 'bg-rose-400']
            };
            const [label, colors, dotClass] = variants[mode] || variants.local;
            badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${dotClass}"></span> ${label}`;
            badge.className = `text-[9px] font-bold px-1.5 py-0.5 rounded-full border flex items-center gap-1 shrink-0 ${colors}`;
        }

        function inferToastType(msg) {
            const text = String(msg || '');
            if (/błąd|nie udało|nieprawidłowy|brak internetu|brak połączenia|nie można|tylko organizator|zablokowane|niepoprawny|🔒/i.test(text)) {
                return 'error';
            }
            if (/chwileczkę|uwaga|składy właśnie|został już|wybierz |podaj |⚠️|⏰/i.test(text)) {
                return 'warning';
            }
            return 'success';
        }

        let toastActionCallback = null;

        function handleToastActionClick() {
            const cb = toastActionCallback;
            toastActionCallback = null;
            const toast = document.getElementById('toast');
            if (toastTimeout) clearTimeout(toastTimeout);
            if (toast) {
                toast.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
                toast.classList.remove('pointer-events-auto');
            }
            if (typeof cb === 'function') cb();
        }

        function showToast(msg, options = {}) {
            const toast = document.getElementById('toast');
            if (!toast) return;
            if (toastTimeout) clearTimeout(toastTimeout);
            const opts = (typeof options === 'string') ? { type: options } : (options || {});
            const type = opts.type || inferToastType(msg);
            const hasAction = Boolean(opts.actionLabel && typeof opts.onAction === 'function');
            toastActionCallback = hasAction ? opts.onAction : null;

            const miniSlip = document.getElementById('stickyMiniSlip');
            const drawer = document.getElementById('fullSlipDrawer');
            const miniSlipVisible = Boolean(
                miniSlip &&
                !miniSlip.classList.contains('hidden') &&
                !miniSlip.classList.contains('translate-y-36') &&
                (!drawer || drawer.classList.contains('hidden'))
            );
            toast.style.bottom = miniSlipVisible
                ? 'calc(154px + env(safe-area-inset-bottom, 0px))'
                : 'calc(88px + env(safe-area-inset-bottom, 0px))';

            toast.classList.remove('app-toast-success', 'app-toast-error', 'app-toast-warning', 'app-toast-info');
            toast.classList.add(`app-toast-${type}`);

            if (hasAction) {
                toast.classList.remove('pointer-events-none');
                toast.classList.add('pointer-events-auto');
                toast.innerHTML = `<div class="flex items-center justify-between gap-2.5"><span class="whitespace-normal break-words leading-snug text-left flex-1">${escapeHtml(String(msg || ''))}</span><button type="button" onclick="handleToastActionClick()" class="shrink-0 min-h-[36px] px-3 py-1 rounded-lg bg-slate-950/25 hover:bg-slate-950/40 font-black text-xs underline-offset-2 border border-current/25 active:scale-95 transition cursor-pointer whitespace-nowrap">${escapeHtml(opts.actionLabel)}</button></div>`;
            } else {
                toast.classList.remove('pointer-events-auto');
                toast.classList.add('pointer-events-none');
                toast.innerText = String(msg || '');
            }

            toast.classList.remove('translate-y-20', 'opacity-0');
            const defaultDuration = hasAction
                ? 5500
                : ((type === 'error' || type === 'warning' || String(msg || '').length > 55) ? 3800 : 2600);
            const duration = Number(opts.duration) > 0 ? Number(opts.duration) : defaultDuration;
            toastTimeout = setTimeout(() => {
                toastActionCallback = null;
                toast.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
                toast.classList.remove('pointer-events-auto');
            }, duration);
        }

        async function copyToClipboard(text, successMsg = "Skopiowano do schowka!") {
            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(text);
                } else {
                    const textArea = document.createElement("textarea");
                    textArea.value = text;
                    textArea.style.position = "fixed";
                    textArea.style.left = "-999999px";
                    document.body.appendChild(textArea);
                    textArea.focus();
                    textArea.select();
                    document.execCommand('copy');
                    textArea.remove();
                }
                showToast(successMsg);
            } catch (err) {
                showToast("Nie udało się skopiować");
            }
        }

        function getDaysSinceDate(dateStr) {
            if (!isValidDateKey(dateStr)) return 999;
            const [y, m, d] = dateStr.split('-').map(Number);
            const matchUtc = Date.UTC(y, m - 1, d);
            const todayParts = getLeagueDateParts(getAuthoritativeNow());
            const todayUtc = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);
            return Math.round((todayUtc - matchUtc) / (1000 * 60 * 60 * 24));
        }

        function isMatchFinished(match) {
            if (!match) return false;
            if (match.isCancelled) return false;
            if (Boolean(match.score)) return true;
            if (match.mvpClosed === true) return true;
            if (!isValidDateKey(match.date)) return false;
            const endTimeStr = AppState.settings?.gameEndTime || "21:45";
            const parts = endTimeStr.split(':').map(Number);
            const endHour = isNaN(parts[0]) ? 21 : parts[0];
            const endMin = isNaN(parts[1]) ? 45 : parts[1];
            const [y, m, d] = match.date.split('-').map(Number);
            const matchEndMs = getLeagueTimestampMs(y, m, d, endHour, endMin, 0);
            return getAuthoritativeNow().getTime() >= matchEndMs;
        }

        function getPendingUpcomingMatch(stateObj = AppState) {
            let pending = null;
            const monthsObj = stateObj?.months || {};
            const sortedMonths = (stateObj === AppState)
                ? getSortedMonths()
                : Object.keys(monthsObj).sort((a, b) => {
                    const da = monthsObj[a]?.matches?.[0]?.date || '';
                    const db = monthsObj[b]?.matches?.[0]?.date || '';
                    return da.localeCompare(db);
                });
            for (const mName of sortedMonths) {
                const matches = monthsObj[mName]?.matches || [];
                for (const m of matches) {
                    if (!m.isCancelled && !isMatchFinished(m)) {
                        if (!pending || m.date < pending.date) {
                            pending = m;
                        }
                    }
                }
            }
            return pending;
        }

        function getMatchSignupOpenInfo(match) {
            if (!match || !isValidDateKey(match.date)) return null;
            const [y, m, d] = match.date.split('-').map(Number);
            const matchNoonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
            const dow = matchNoonUtc.getUTCDay();
            const daysBack = dow === 6 ? 7 : ((dow + 1) % 7);
            const openDayUtc = new Date(Date.UTC(y, m - 1, d - daysBack, 12, 0, 0));
            const oy = openDayUtc.getUTCFullYear();
            const om = openDayUtc.getUTCMonth() + 1;
            const od = openDayUtc.getUTCDate();
            const openAtMs = getLeagueTimestampMs(oy, om, od, 20, 0, 0);
            const openAt = new Date(openAtMs);
            const dd = String(od).padStart(2, '0');
            const mm = String(om).padStart(2, '0');
            return {
                openAt,
                openAtMs,
                openDateKey: `${oy}-${mm}-${dd}`,
                openDateLabel: `Sobota, ${dd}.${mm} • 20:00`,
                shortOpenLabel: `sob. ${dd}.${mm} 20:00`
            };
        }

        function formatSignupCountdownText(remMs) {
            const safeMs = Math.max(0, Number(remMs) || 0);
            const totalSec = safeMs > 0 ? Math.ceil(safeMs / 1000) : 0;
            const days = Math.floor(totalSec / 86400);
            const hours = Math.floor((totalSec % 86400) / 3600);
            const minutes = Math.floor((totalSec % 3600) / 60);
            const seconds = totalSec % 60;
            return `${days > 0 ? days + 'd ' : ''}${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
        }

        function isMatchSignupLocked(match, stateObj = AppState) {
            if (!match) return { locked: false };
            if (match.isCancelled) {
                return { locked: true, reason: 'cancelled', message: 'Ten mecz został odwołany.' };
            }
            if (isMatchFinished(match)) {
                return { locked: true, reason: 'past', message: 'Ten mecz już się odbył. Zapisy są zamknięte.' };
            }
            const openInfo = getMatchSignupOpenInfo(match);
            const pending = getPendingUpcomingMatch(stateObj);
            if (pending && match.date > pending.date) {
                const openHint = openInfo ? ` Zapisy ruszają: ${openInfo.openDateLabel}.` : '';
                return {
                    locked: true,
                    reason: 'future',
                    pendingDate: pending.date,
                    openAtMs: openInfo ? openInfo.openAtMs : null,
                    openDateLabel: openInfo ? openInfo.openDateLabel : '',
                    message: `Zapisy na ten mecz ruszą po najbliższym spotkaniu (${pending.date}).${openHint}`
                };
            }
            if (openInfo && !match.signupOpenOverride) {
                const nowMs = getAuthoritativeNow().getTime();
                if (nowMs < openInfo.openAtMs) {
                    return {
                        locked: true,
                        reason: 'scheduled',
                        openAtMs: openInfo.openAtMs,
                        openDateLabel: openInfo.openDateLabel,
                        shortOpenLabel: openInfo.shortOpenLabel,
                        message: `Zapisy na ten mecz otwierają się: ${openInfo.openDateLabel}.`
                    };
                }
            }
            return {
                locked: false,
                openAtMs: openInfo ? openInfo.openAtMs : null,
                openDateLabel: openInfo ? openInfo.openDateLabel : '',
                isEarlyOverride: Boolean(openInfo && match.signupOpenOverride && getAuthoritativeNow().getTime() < openInfo.openAtMs)
            };
        }

        function selectMatchByDate(dateStr) {
            if (!dateStr) return;
            for (const mName of Object.keys(AppState.months || {})) {
                const matches = AppState.months[mName]?.matches || [];
                const idx = matches.findIndex(m => m.date === dateStr);
                if (idx !== -1) {
                    if (AppState.currentMonth !== mName) {
                        AppState.currentMonth = mName;
                    }
                    hasUserManuallySelectedMonth = true;
                    hasInitiallySelectedMonth = true;
                    selectMatch(idx);
                    break;
                }
            }
        }

        function getLatestPlayedMatchInfo() {
            let latest = null;
            const todayStr = getLocalDateKey();
            Object.keys(AppState.months || {}).forEach(mName => {
                const matches = AppState.months[mName]?.matches || [];
                matches.forEach((m, idx) => {
                    const isPlayed = isMatchHeld(m, todayStr) || isMatchFinished(m) || Boolean(m.score) || (m.votes && Object.keys(m.votes).length > 0);
                    if (!m.isCancelled && isPlayed && (m.attendees || []).length > 0) {
                        if (!latest || m.date > latest.match.date) {
                            latest = {
                                monthName: mName,
                                matchIndex: idx,
                                match: m,
                                daysAgo: getDaysSinceDate(m.date)
                            };
                        }
                    }
                });
            });
            return latest;
        }

        function dismissRecentMvpBanner(matchDate) {
            try {
                sessionStorage.setItem('dismiss_mvp_banner_' + matchDate, '1');
            } catch (e) {}
            const bannerEl = document.getElementById('recentMvpQuickBanner');
            if (bannerEl) {
                bannerEl.classList.add('hidden');
                bannerEl.innerHTML = '';
            }
        }

        function dismissNewYearWelcomeBanner(yearStr) {
            try {
                localStorage.setItem(`siatka_welcome_season_dismissed_${yearStr}`, '1');
            } catch (e) {}
            const banner = document.getElementById('newYearWelcomeBanner');
            if (banner) {
                banner.classList.add('hidden');
                banner.innerHTML = '';
            }
        }

        function openNewSeasonBadgesFromBanner(yearStr) {
            currentHofYearFilter = String(yearStr || getCurrentSeasonYear());
            currentHofSubtab = 'badges';
            switchTab('halloffame');
            renderHallOfFame();
        }

        function openPrevSeasonSummaryFromBanner(prevYearStr) {
            currentHofYearFilter = String(prevYearStr || '2026');
            currentHofSubtab = 'ranking';
            switchTab('halloffame');
            renderHallOfFame();
        }

        function openTyperBadgesFromRules() {
            const avail = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(AppState) : [];
            currentHofYearFilter = avail.includes('2027') ? '2027' : getDefaultSeasonYear(AppState);
            currentHofSubtab = 'badges';
            currentBadgesCategoryFilter = 'typer';
            switchTab('halloffame');
            renderHallOfFame();
        }

        function renderNewYearWelcomeBanner() {
            const banner = document.getElementById('newYearWelcomeBanner');
            if (!banner) return;

            const nowParts = getLeagueDateParts(getAuthoritativeNow());
            const curYear = nowParts.year;
            const curMonth = nowParts.monthIndex; // 0 = styczeń
            const yearStr = String(curYear);
            const prevYearStr = String(curYear - 1);

            let isDismissed = false;
            try {
                isDismissed = localStorage.getItem(`siatka_welcome_season_dismissed_${yearStr}`) === '1';
            } catch (e) {}

            if (curYear < 2027 || curMonth !== 0 || isDismissed) {
                banner.classList.add('hidden');
                banner.innerHTML = '';
                return;
            }

            const prevSummary = (typeof computeCompletedSeasonTrophies === 'function')
                ? computeCompletedSeasonTrophies(AppState).summaries?.[prevYearStr]
                : null;

            const champChips = [];
            const hallChampNames = prevSummary?.hallChampions?.length
                ? prevSummary.hallChampions.map(c => c.name)
                : (prevSummary?.hallChampion ? [prevSummary.hallChampion.name] : []);
            if (hallChampNames.length) {
                champChips.push(`<span class="new-year-welcome-chip inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950/80 border border-amber-500/35 text-[10.5px] font-bold text-amber-200 whitespace-normal break-words leading-tight">🥇 Mistrz ${escapeHtml(prevYearStr)}: <strong class="text-white">${escapeHtml(hallChampNames.join(', '))}</strong></span>`);
            }
            if (prevSummary?.mvpKings?.length) {
                champChips.push(`<span class="new-year-welcome-chip inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950/80 border border-amber-500/35 text-[10.5px] font-bold text-amber-200 whitespace-normal break-words leading-tight">👑 Król MVP: <strong class="text-white">${escapeHtml(prevSummary.mvpKings.join(', '))}</strong></span>`);
            }
            const typerKingNames = prevSummary?.typerKings?.length
                ? prevSummary.typerKings.map(k => k.playerName)
                : (prevSummary?.typerKing ? [prevSummary.typerKing.playerName] : []);
            if (typerKingNames.length) {
                champChips.push(`<span class="new-year-welcome-chip inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950/80 border border-fuchsia-500/35 text-[10.5px] font-bold text-fuchsia-200 whitespace-normal break-words leading-tight">🎯 Król Typera: <strong class="text-white">${escapeHtml(typerKingNames.join(', '))}</strong></span>`);
            }

            const badgesCount = (typeof getBadgeDefinitionsForYear === 'function') ? getBadgeDefinitionsForYear(yearStr).length : 28;

            banner.classList.remove('hidden');
            banner.innerHTML = `
                <div class="new-year-welcome-card bg-gradient-to-br from-emerald-950/70 via-slate-900 to-amber-950/40 border border-amber-500/45 rounded-3xl p-3.5 sm:p-4 shadow-xl space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-2xl shrink-0">🎉</span>
                            <div class="min-w-0">
                                <h3 class="new-year-welcome-title text-sm sm:text-base font-black text-white leading-tight whitespace-normal break-words">Witamy w Sezonie ${escapeHtml(yearStr)}!</h3>
                                <p class="new-year-welcome-sub text-[11px] text-slate-300 leading-snug mt-0.5 whitespace-normal break-words">Czysty start w Rankingu, Typerze i ${badgesCount} nowych odznak. Sezon ${escapeHtml(prevYearStr)} zostaje w archiwum.</p>
                            </div>
                        </div>
                        <button type="button" onclick="dismissNewYearWelcomeBanner(${toInlineArgument(yearStr)})" aria-label="Zamknij baner" class="shrink-0 w-7 h-7 rounded-xl bg-slate-950/70 hover:bg-slate-800 border border-slate-700/80 text-slate-400 hover:text-white flex items-center justify-center text-xs font-black transition active:scale-90 cursor-pointer">
                            ✕
                        </button>
                    </div>
                    ${champChips.length ? `
                        <div class="flex flex-wrap items-center gap-1.5">
                            ${champChips.join('')}
                        </div>
                    ` : ''}
                    <div class="grid grid-cols-2 gap-2 pt-0.5">
                        <button type="button" onclick="openNewSeasonBadgesFromBanner(${toInlineArgument(yearStr)})" class="new-year-welcome-btn-primary bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black py-2 px-2.5 rounded-xl text-[11px] sm:text-xs transition shadow-sm text-center whitespace-normal break-words leading-tight cursor-pointer">
                            🏅 Odznaki ${escapeHtml(yearStr)}
                        </button>
                        <button type="button" onclick="openPrevSeasonSummaryFromBanner(${toInlineArgument(prevYearStr)})" class="new-year-welcome-btn-secondary bg-slate-900/90 hover:bg-slate-800 active:scale-95 border border-slate-700 text-amber-300 font-bold py-2 px-2.5 rounded-xl text-[11px] sm:text-xs transition text-center whitespace-normal break-words leading-tight cursor-pointer">
                            🏆 Sezon ${escapeHtml(prevYearStr)}
                        </button>
                    </div>
                </div>
            `;
        }

        function renderRecentMvpQuickBanner() {
            const bannerEl = document.getElementById('recentMvpQuickBanner');
            if (!bannerEl) return;

            const latest = getLatestPlayedMatchInfo();
            // Baner pokazujemy maksymalnie do poniedziałku (daysAgo <= 3). Od wtorku (daysAgo > 3) chowamy.
            if (!latest || latest.daysAgo < 0 || latest.daysAgo > 3) {
                bannerEl.classList.add('hidden');
                bannerEl.innerHTML = '';
                return;
            }

            // Jeśli użytkownik zamknął ten baner w bieżącej sesji:
            try {
                if (sessionStorage.getItem('dismiss_mvp_banner_' + latest.match.date) === '1') {
                    bannerEl.classList.add('hidden');
                    bannerEl.innerHTML = '';
                    return;
                }
            } catch (e) {}

            const isFinished = isMvpVotingFinished(latest.match);

            // Gdy MVP jest już wybrany (głosowanie zakończone):
            // Pokazujemy baner z wynikiem tylko w weekend (piątek po meczu, sobota, niedziela: daysAgo <= 2).
            // W poniedziałek (daysAgo >= 3) już go NIE wyświetlamy - zaczyna się nowy tydzień i zapisy na kolejny mecz!
            if (isFinished && latest.daysAgo >= 3) {
                bannerEl.classList.add('hidden');
                bannerEl.innerHTML = '';
                return;
            }

            const attendees = getMatchPlayingSquad(latest.match);
            const { validVotes: votes, totalVotes, maxVotes } = getMatchMvpTally(latest.match);
            const isAttendee = Boolean(loggedPlayer && attendees.includes(loggedPlayer));
            const hasVoted = Boolean(loggedPlayer && votes[loggedPlayer]);

            // W poniedziałek (daysAgo === 3), jeśli głosowanie jeszcze formalnie nie dobiegło końca:
            // Pokazujemy baner WYŁĄCZNIE osobie, która uczestniczyła w meczu i jeszcze nie zagłosowała!
            // Dla osób, które już zagłosowały lub nie grały, poniedziałek ma być czysty i wolny od starych banerów.
            if (latest.daysAgo >= 3 && (!isAttendee || hasVoted)) {
                bannerEl.classList.add('hidden');
                bannerEl.innerHTML = '';
                return;
            }

            const currentMatch = AppState.months[AppState.currentMonth]?.matches[AppState.currentMatchIndex];
            // Jeśli użytkownik ogląda już dokładnie ten mecz, Hero pokazuje własny pasek MVP — nie dublujemy banera
            if (currentMatch && currentMatch.date === latest.match.date) {
                bannerEl.classList.add('hidden');
                bannerEl.innerHTML = '';
                return;
            }

            bannerEl.classList.remove('hidden');

            if (!isFinished) {
                if (isAttendee && !hasVoted) {
                    bannerEl.innerHTML = `
                        <div class="mvp-quick-banner-card bg-slate-900 border-2 border-amber-500/60 rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-3 shadow-lg shadow-amber-500/10 animate-pulse relative">
                            <div class="flex items-center gap-2.5 min-w-0 flex-1">
                                <span class="text-2xl shrink-0">🗳️</span>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <span class="text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-2 py-0.5 rounded-md">TWÓJ GŁOS!</span>
                                        <span class="text-xs font-black text-amber-200 whitespace-normal break-words leading-tight">MVP z piątku (${escapeHtml(latest.match.date || '')})</span>
                                    </div>
                                    <p class="text-[11px] text-amber-300/90 mt-1 leading-snug flex items-center gap-1.5 flex-wrap">
                                        <span>Grałeś w meczu! Zagłosuj na MVP:</span>
                                        <span class="mvp-votes-pill">${totalVotes} / ${attendees.length}</span>
                                    </p>
                                </div>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <button type="button" onclick="jumpToRecentMvp()" class="bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs transition shadow-md shadow-amber-500/20 flex items-center gap-1 whitespace-nowrap">
                                    <span>Głosuj</span>
                                    <span>➔</span>
                                </button>
                                <button type="button" onclick="dismissRecentMvpBanner(${toInlineArgument(latest.match.date || '')})" title="Zamknij" aria-label="Zamknij baner MVP" class="text-amber-400/70 hover:text-white p-1 rounded-lg text-xs leading-none transition">✕</button>
                            </div>
                        </div>
                    `;
                } else {
                    bannerEl.innerHTML = `
                        <div class="mvp-quick-banner-card bg-slate-900 border border-sky-500/40 rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-3 shadow-md relative">
                            <div class="flex items-center gap-2.5 min-w-0 flex-1">
                                <span class="text-2xl shrink-0">🏆</span>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <span class="text-[10px] font-black uppercase tracking-wider bg-slate-950 text-sky-300 border border-sky-500/40 px-2 py-0.5 rounded-md">Głosowanie MVP</span>
                                        <span class="text-xs font-bold text-white whitespace-normal break-words leading-tight">Mecz z piątku (${escapeHtml(latest.match.date || '')})</span>
                                    </div>
                                    <p class="text-[11px] text-slate-300 mt-1 leading-snug flex items-center gap-1.5 flex-wrap">
                                        <span>${hasVoted ? '✅ Twój głos jest zapisany.' : ''} Trwa zbieranie głosów:</span>
                                        <span class="mvp-votes-pill">${totalVotes} / ${attendees.length}</span>
                                    </p>
                                </div>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <button type="button" onclick="jumpToRecentMvp()" class="bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 border border-slate-700 font-bold px-3 py-2 rounded-xl text-xs transition flex items-center gap-1 whitespace-nowrap">
                                    <span>Zobacz stan</span>
                                    <span>➔</span>
                                </button>
                                <button type="button" onclick="dismissRecentMvpBanner(${toInlineArgument(latest.match.date || '')})" title="Zamknij" aria-label="Zamknij baner MVP" class="text-slate-400 hover:text-white p-1 rounded-lg text-xs leading-none transition">✕</button>
                            </div>
                        </div>
                    `;
                }
            } else {
                const winners = getMatchMvpWinners(latest.match);
                const runoff = getValidMatchMvpRunoffState(latest.match);
                const winnerDisplay = winners.length > 0 ? winners.join(' & ') : 'Zakończone';
                const badgeDetail = runoff
                    ? (runoff.maxVotes > 0 ? `⚡ ${pluralizeVotes(runoff.maxVotes)}` : '⚡ Dogrywka')
                    : (maxVotes > 0 ? pluralizeVotes(maxVotes) : '');

                bannerEl.innerHTML = `
                    <div class="bg-gradient-to-r from-amber-500/15 via-purple-950/20 to-slate-900 border border-amber-500/30 rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-3 shadow-md relative">
                        <div class="flex items-center gap-2.5 min-w-0 flex-1">
                            <span class="text-2xl shrink-0">👑</span>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="text-[10px] font-black uppercase tracking-wider bg-amber-950 text-amber-300 border border-amber-800 px-2 py-0.5 rounded-md">MVP Ostatniego Meczu</span>
                                    <span class="text-xs font-bold text-white whitespace-nowrap">${escapeHtml(latest.match.date || '')}</span>
                                </div>
                                <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                                    <span class="text-[11px] text-slate-300">Oficjalny MVP:</span>
                                    <strong class="text-amber-300 font-black text-xs sm:text-sm whitespace-normal break-words">${escapeHtml(winnerDisplay)}</strong>
                                    ${badgeDetail ? `<span class="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.2 rounded whitespace-nowrap">${escapeHtml(badgeDetail)}</span>` : ''}
                                </div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button" onclick="jumpToRecentMvp()" class="bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black px-3 py-2 rounded-xl text-xs transition shadow-md shadow-amber-500/20 flex items-center gap-1 whitespace-nowrap cursor-pointer">
                                <span>Wyniki</span>
                                <span>➔</span>
                            </button>
                            <button type="button" onclick="dismissRecentMvpBanner(${toInlineArgument(latest.match.date || '')})" title="Zamknij" aria-label="Zamknij baner MVP" class="text-amber-400/70 hover:text-white p-1 rounded-lg text-xs leading-none transition cursor-pointer">✕</button>
                        </div>
                    </div>
                `;
            }
        }

        function jumpToRecentMvp() {
            const latest = getLatestPlayedMatchInfo();
            if (!latest) return;
            if (AppState.currentMonth !== latest.monthName) {
                AppState.currentMonth = latest.monthName;
            }
            hasUserManuallySelectedMonth = true;
            hasInitiallySelectedMonth = true;
            selectMatch(latest.matchIndex, 'mvp');
            renderCurrentView();
            setTimeout(() => {
                const target = document.getElementById('matchMvpSubtabContainer') || document.getElementById('integratedMvpCard');
                if (target) {
                    target.scrollIntoView({ behavior: getPreferredScrollBehavior() });
                }
            }, 100);
        }

        function handleUrlNavigationParams(options = {}) {
            const preserveManualSelection = Boolean(options && options.preserveManualSelection);
            const urlParams = new URLSearchParams(window.location.search);
            const targetTheme = urlParams.get('theme');
            if (targetTheme && ['haaland-dark', 'haaland-light', 'mercurial-dark', 'mercurial-light', 'classic'].includes(targetTheme)) {
                applyAppTheme(targetTheme);
            }
            const targetTab = urlParams.get('tab');
            const targetSubtab = urlParams.get('subtab');
            const targetMatchDate = urlParams.get('match') || urlParams.get('mvp') || urlParams.get('vote') || urlParams.get('glosuj') || urlParams.get('date');
            const isMvpLink = urlParams.has('mvp') || urlParams.has('vote') || urlParams.has('glosuj');

            // Jeśli użytkownik wszedł z bezpośredniego linku do głosowania na MVP:
            // Otwieramy odizolowany, dedykowany panel głosowania bez nadawania uprawnień gościa aplikacji
            if (isMvpLink) {
                document.title = "🏆 Głosowanie na MVP Meczu";
                openDedicatedMvpModal(targetMatchDate);
                return;
            }

            if (targetMatchDate && !(preserveManualSelection && hasUserManuallySelectedMonth)) {
                if (targetMatchDate === 'latest') {
                    const latest = getLatestPlayedMatchInfo();
                    if (latest) {
                        AppState.currentMonth = latest.monthName;
                        AppState.currentMatchIndex = latest.matchIndex;
                        hasInitiallySelectedMonth = true;
                    }
                } else {
                    for (const mName of Object.keys(AppState.months || {})) {
                        const matches = AppState.months[mName]?.matches || [];
                        const idx = matches.findIndex(m => m.date === targetMatchDate);
                        if (idx !== -1) {
                            AppState.currentMonth = mName;
                            AppState.currentMatchIndex = idx;
                            hasInitiallySelectedMonth = true;
                            break;
                        }
                    }
                }
            }

            if (targetSubtab === 'mvp' && !(preserveManualSelection && hasUserManuallySwitchedTab)) {
                currentMatchSubtab = 'mvp';
                switchTab('matches', { isUserAction: false });
                setTimeout(() => {
                    setMatchSubtab('mvp');
                    const target = document.getElementById('matchMvpSubtabContainer') || document.getElementById('integratedMvpCard');
                    if (target) {
                        target.scrollIntoView({ behavior: getPreferredScrollBehavior() });
                    }
                }, 120);
            } else if (targetTab && ['matches', 'teams', 'typer', 'billing', 'halloffame', 'profile'].includes(targetTab) && !(preserveManualSelection && hasUserManuallySwitchedTab)) {
                switchTab(targetTab, { isUserAction: false });
                if (targetTab === 'teams' && urlParams.get('view') === 'court') {
                    setTimeout(() => { if (typeof setTeamsViewMode === 'function') setTeamsViewMode('court'); }, 150);
                } else if (targetTab === 'typer' && targetSubtab) {
                    setTimeout(() => { if (typeof setTyperSubtab === 'function') setTyperSubtab(targetSubtab); }, 150);
                } else if (targetTab === 'halloffame' && targetSubtab) {
                    setTimeout(() => { if (typeof setHallOfFameSubtab === 'function') setHallOfFameSubtab(targetSubtab); }, 150);
                } else if (targetTab === 'profile' && targetSubtab) {
                    setTimeout(() => { if (typeof setProfileSubtab === 'function') setProfileSubtab(targetSubtab); }, 150);
                }
            }

            const targetModal = urlParams.get('modal');
            if (targetModal === 'score') {
                setTimeout(() => { if (typeof editMatchScorePrompt === 'function') editMatchScorePrompt(); }, 200);
            } else if (targetModal === 'settings') {
                setTimeout(() => { if (typeof openGroupSettingsModal === 'function') openGroupSettingsModal(); }, 200);
            } else if (targetModal === 'guest') {
                setTimeout(() => { if (typeof openGuestSignupModal === 'function') openGuestSignupModal(); }, 200);
            } else if (targetModal === 'welcome') {
                setTimeout(() => { if (typeof openWelcomeGateModal === 'function') openWelcomeGateModal(); }, 200);
            }
            if (urlParams.get('drawer') === 'typer') {
                setTimeout(() => { if (typeof toggleTyperSlipDrawer === 'function') toggleTyperSlipDrawer(true); }, 250);
            }
        }

        function getGlobalUpcomingMatchDate() {
            const todayStr = getLocalDateKey();
            let earliestDate = null;
            Object.keys(AppState.months || {}).forEach(mName => {
                const matches = AppState.months[mName]?.matches || [];
                matches.forEach(m => {
                    if (m.date >= todayStr && !m.isCancelled) {
                        if (!earliestDate || m.date < earliestDate) {
                            earliestDate = m.date;
                        }
                    }
                });
            });
            return earliestDate;
        }

        function autoSelectUpcomingMatchOnLoad() {
            if (hasInitiallySelectedMonth) return;

            // 1. Jeśli w adresie URL przekazano konkretną datę meczu (np. z linku Messengera do MVP lub meczu)
            const urlParams = new URLSearchParams(window.location.search);
            const targetMatchDate = urlParams.get('match') || urlParams.get('mvp') || urlParams.get('vote') || urlParams.get('glosuj') || urlParams.get('date');
            const isMvpLink = urlParams.has('mvp') || urlParams.has('vote') || urlParams.has('glosuj') || urlParams.get('subtab') === 'mvp';

            if (targetMatchDate) {
                if (targetMatchDate === 'latest') {
                    const latest = getLatestPlayedMatchInfo();
                    if (latest) {
                        AppState.currentMonth = latest.monthName;
                        AppState.currentMatchIndex = latest.matchIndex;
                        hasInitiallySelectedMonth = true;
                        if (isMvpLink) currentMatchSubtab = 'mvp';
                        return;
                    }
                }
                for (const mName of getSortedMonths()) {
                    const matches = AppState.months[mName]?.matches || [];
                    const idx = matches.findIndex(m => m.date === targetMatchDate);
                    if (idx !== -1) {
                        AppState.currentMonth = mName;
                        AppState.currentMatchIndex = idx;
                        hasInitiallySelectedMonth = true;
                        if (isMvpLink) currentMatchSubtab = 'mvp';
                        // Jeśli link dotyczy minionego meczu sprzed ponad 3 dni, czyścimy parametr z paska adresu,
                        // aby użytkownik nie był permanentnie uwięziony w starym miesiącu przy kolejnych wizytach
                        if (getDaysSinceDate(targetMatchDate) > 3) {
                            try {
                                const cleanUrl = new URL(window.location.href);
                                cleanUrl.searchParams.delete('match');
                                cleanUrl.searchParams.delete('mvp');
                                cleanUrl.searchParams.delete('vote');
                                cleanUrl.searchParams.delete('glosuj');
                                cleanUrl.searchParams.delete('date');
                                window.history.replaceState({}, document.title, cleanUrl.toString());
                            } catch(e) {}
                        }
                        return;
                    }
                }
            }

            // 2. Okres pomeczowy (Piątek wieczór, Sobota, Niedziela):
            // Sprawdź czy jest świeżo rozegrany mecz (0-2 dni temu), gdzie trwa głosowanie MVP
            const latestPlayed = getLatestPlayedMatchInfo();
            if (latestPlayed && latestPlayed.daysAgo >= 0 && latestPlayed.daysAgo <= 2) {
                const isFinished = isMvpVotingFinished(latestPlayed.match);
                const attendees = getMatchPlayingSquad(latestPlayed.match);
                const isAttendee = Boolean(loggedPlayer && attendees.includes(loggedPlayer));
                const validLatestVotes = getValidMatchMvpVotes(latestPlayed.match);
                const hasVoted = Boolean(loggedPlayer && validLatestVotes[loggedPlayer]);

                // W piątek po meczu i całą sobotę (daysAgo <= 1): priorytet ma wczorajszy mecz!
                // W niedzielę (daysAgo === 2): priorytet jeśli głosowanie jest w toku lub gracz jeszcze nie głosował
                if (latestPlayed.daysAgo <= 1 || !isFinished || (isAttendee && !hasVoted)) {
                    AppState.currentMonth = latestPlayed.monthName;
                    AppState.currentMatchIndex = latestPlayed.matchIndex;
                    hasInitiallySelectedMonth = true;
                    if (isAttendee && !hasVoted) {
                        currentMatchSubtab = 'mvp';
                    }
                    return;
                }
            }

            // 3. W pozostałych przypadkach wybierz najbliższy nadchodzący mecz
            const globalUpcomingDate = getGlobalUpcomingMatchDate();
            const sortedMonths = getSortedMonths();
            if (globalUpcomingDate) {
                for (const mName of sortedMonths) {
                    const matches = AppState.months[mName]?.matches || [];
                    const idx = matches.findIndex(m => m.date === globalUpcomingDate);
                    if (idx !== -1) {
                        AppState.currentMonth = mName;
                        AppState.currentMatchIndex = idx;
                        hasInitiallySelectedMonth = true;
                        return;
                    }
                }
            }

            // 4. Priorytet aktualnego miesiąca kalendarzowego (z obsługą 2027+ np. "Styczeń 2027")
            const curCalMonth = findCurrentCalendarMonthKey(AppState);
            if (curCalMonth && AppState.months && AppState.months[curCalMonth]) {
                AppState.currentMonth = curCalMonth;
                const matches = AppState.months[curCalMonth].matches || [];
                AppState.currentMatchIndex = Math.max(0, matches.length - 1);
                hasInitiallySelectedMonth = true;
                return;
            }

            // 5. Fallback na ostatni miesiąc i jego ostatni mecz
            const targetMonth = sortedMonths[sortedMonths.length - 1] || AppState.currentMonth;
            if (targetMonth && AppState.months[targetMonth]) {
                AppState.currentMonth = targetMonth;
                const matches = AppState.months[targetMonth].matches || [];
                AppState.currentMatchIndex = Math.max(0, matches.length - 1);
            }
            hasInitiallySelectedMonth = true;
        }

