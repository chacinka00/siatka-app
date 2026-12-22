        // ================= TAB 2: TEAM BALANCER, MANUAL SELECTION & BOISKO 6v6 =================
        function setTeamsViewMode(mode) {
            teamsViewMode = mode;
            const listBtn = document.getElementById('viewModeListBtn');
            const courtBtn = document.getElementById('viewModeCourtBtn');
            const listView = document.getElementById('teamsListView');
            const courtView = document.getElementById('teamsCourtView');
            const unassignedCard = document.getElementById('unassignedPlayersCard');

            if (mode === 'list') {
                listBtn.className = "py-1.5 px-2 rounded-xl font-bold bg-indigo-600 text-white transition text-[11px] flex items-center justify-center gap-1 shadow-sm";
                courtBtn.className = "py-1.5 px-2 rounded-xl font-bold text-slate-400 hover:text-white transition text-[11px] flex items-center justify-center gap-1";
                listView.classList.remove('hidden');
                courtView.classList.add('hidden');
                if (unassignedCard) unassignedCard.classList.remove('hidden');
            } else {
                courtBtn.className = "py-1.5 px-2 rounded-xl font-bold bg-indigo-600 text-white transition text-[11px] flex items-center justify-center gap-1 shadow-sm";
                listBtn.className = "py-1.5 px-2 rounded-xl font-bold text-slate-400 hover:text-white transition text-[11px] flex items-center justify-center gap-1";
                courtView.classList.remove('hidden');
                listView.classList.add('hidden');
                if (unassignedCard) unassignedCard.classList.add('hidden');
            }
            renderTeamsTab();
        }

        function ensureMatchTeamsObject(currentMatch) {
            if (!currentMatch.teams || typeof currentMatch.teams !== 'object') {
                currentMatch.teams = {
                    dark: [],
                    light: [],
                    darkName: "Drużyna Ciemna",
                    lightName: "Drużyna Jasna"
                };
            } else {
                if (!Array.isArray(currentMatch.teams.dark)) currentMatch.teams.dark = [];
                if (!Array.isArray(currentMatch.teams.light)) currentMatch.teams.light = [];
                if (!currentMatch.teams.darkName) currentMatch.teams.darkName = "Drużyna Ciemna";
                if (!currentMatch.teams.lightName) currentMatch.teams.lightName = "Drużyna Jasna";
            }
            return currentMatch.teams;
        }

        async function assignPlayerToTeam(playerName, targetTeamKey) {
            if (!isAdmin) {
                showToast("Tylko Organizator może zarządzać składami! 🔒");
                return;
            }
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
            if (!currentMatch) return;

            const mainSquadPreview = getMatchPlayingSquad(currentMatch);
            if (!mainSquadPreview.includes(playerName)) {
                showToast("Gracz musi znajdować się w składzie głównym tego meczu.");
                return;
            }
            if (!(await confirmSquadChangeWithActiveBets(currentMatch, `Przypisanie gracza ${playerName}`))) return;

            let rejectMsg = '';
            let teamTitle = targetTeamKey === 'dark' ? 'Drużyna Ciemna' : 'Drużyna Jasna';

            commitProfileCloudMutation((stateObj) => {
                rejectMsg = '';
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) return false;
                const mainSquad = getMatchPlayingSquad(m);
                if (!mainSquad.includes(playerName)) {
                    rejectMsg = "Gracz musi znajdować się w składzie głównym tego meczu.";
                    return false;
                }
                const teams = ensureMatchTeamsObject(m);
                const targetList = targetTeamKey === 'dark' ? teams.dark : teams.light;
                const otherList = targetTeamKey === 'dark' ? teams.light : teams.dark;
                teamTitle = targetTeamKey === 'dark' ? (teams.darkName || "Drużyna Ciemna") : (teams.lightName || "Drużyna Jasna");

                if (targetList.includes(playerName)) return false;

                const maxPerTeam = Math.max(6, Math.ceil(mainSquad.length / 2));
                if (targetList.length >= maxPerTeam) {
                    rejectMsg = `"${teamTitle}" ma już komplet graczy (maks. ${maxPerTeam}).`;
                    return false;
                }

                const otherIdx = otherList.indexOf(playerName);
                if (otherIdx !== -1) otherList.splice(otherIdx, 1);

                targetList.push(playerName);
                if (typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(m);
                }
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) {
                        if (rejectMsg) showToast(rejectMsg);
                        return;
                    }
                    renderTeamsTab();
                    showToast(`Przypisano ${playerName} ➔ ${teamTitle} ✅`);
                }
            });
        }

        function movePlayerToOtherTeam(playerName, currentTeamKey) {
            if (!isAdmin) {
                showToast("Tylko Organizator może zarządzać składami! 🔒");
                return;
            }
            const targetKey = currentTeamKey === 'dark' ? 'light' : 'dark';
            assignPlayerToTeam(playerName, targetKey);
        }

        async function unassignPlayerFromTeams(playerName) {
            if (!isAdmin) {
                showToast("Tylko Organizator może zarządzać składami! 🔒");
                return;
            }
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
            if (!currentMatch || !currentMatch.teams) return;
            if (!(await confirmSquadChangeWithActiveBets(currentMatch, `Usunięcie gracza ${playerName} z drużyny`))) return;

            commitProfileCloudMutation((stateObj) => {
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m || !m.teams) return false;
                const dark = Array.isArray(m.teams.dark) ? m.teams.dark : [];
                const light = Array.isArray(m.teams.light) ? m.teams.light : [];
                const dIdx = dark.indexOf(playerName);
                if (dIdx !== -1) dark.splice(dIdx, 1);
                const lIdx = light.indexOf(playerName);
                if (lIdx !== -1) light.splice(lIdx, 1);
                m.teams.dark = dark;
                m.teams.light = light;
                if (typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(m);
                }
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) return;
                    renderTeamsTab();
                    showToast(`Przeniesiono ${playerName} do puli wyboru.`);
                }
            });
        }

        // ================= INTELIGENTNY GENERATOR SKŁADÓW (POMYSŁ A + B) =================
        // Wykrywanie płci żeńskiej na podstawie polskich imion z obsługą wyjątków męskich
        function detectFemalePlayer(playerName) {
            if (!playerName || typeof playerName !== 'string') return false;
            if (AppState.player_genders && AppState.player_genders[playerName]) {
                return AppState.player_genders[playerName] === 'F';
            }
            const clean = playerName.replace(/\(.*?\)/g, '').trim();
            if (!clean) return false;
            const firstName = clean.split(/[\s(]/)[0].toLowerCase();
            const maleExceptions = ['kuba', 'jakub', 'barnaba', 'kosma', 'jarema', 'bonawentura'];
            if (maleExceptions.includes(firstName)) return false;
            return firstName.endsWith('a');
        }

        // Zbieranie wag powtarzających się par z ostatnich 1-3 rozegranych meczów (Pomysł B - pamięć par)
        function getRecentMatchPairWeights(currentMatch, maxMatchesToLookBack = 3) {
            const pairWeights = new Map();
            if (!AppState.months) return pairWeights;

            const currentMatchDate = currentMatch?.date || '';
            const pastMatches = [];

            Object.keys(AppState.months).forEach(mName => {
                const matches = AppState.months[mName]?.matches || [];
                matches.forEach(m => {
                    if (!m || m === currentMatch || m.isCancelled) return;
                    if (currentMatchDate && m.date && m.date >= currentMatchDate) return;
                    if (!m.teams) return;
                    const dark = Array.isArray(m.teams.dark) ? m.teams.dark : [];
                    const light = Array.isArray(m.teams.light) ? m.teams.light : [];
                    if (dark.length >= 2 || light.length >= 2) {
                        pastMatches.push(m);
                    }
                });
            });

            // Sortowanie od najnowszego meczu wstecz
            pastMatches.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            const recent = pastMatches.slice(0, maxMatchesToLookBack);

            // Kary za granie razem w jednym teamie: 1 mecz temu -> 12, 2 mecze temu -> 6, 3 mecze temu -> 3
            const weights = [12, 6, 3];
            const makePairKey = (u, v) => (u < v ? `${u}___${v}` : `${v}___${u}`);

            recent.forEach((m, idx) => {
                const w = weights[idx] || 2;
                const addTeamPairs = (teamList) => {
                    if (!Array.isArray(teamList)) return;
                    for (let i = 0; i < teamList.length; i++) {
                        for (let j = i + 1; j < teamList.length; j++) {
                            const k = makePairKey(teamList[i], teamList[j]);
                            pairWeights.set(k, (pairWeights.get(k) || 0) + w);
                        }
                    }
                };
                addTeamPairs(m.teams.dark);
                addTeamPairs(m.teams.light);
            });

            return pairWeights;
        }

        async function generateRandomTeams() {
            if (!isAdmin) {
                showToast("Tylko Organizator może losować składy! 🔒");
                return;
            }
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) return;

            const mainSquad = getMatchPlayingSquad(currentMatch);
            if (mainSquad.length < 2) {
                showToast("Potrzebujesz min. 2 graczy w składzie głównym do losowania.");
                return;
            }
            if (!(await confirmSquadChangeWithActiveBets(currentMatch, 'Wylosowanie nowych składów'))) return;

            const skills = AppState.player_skills || {};
            const p1 = "Kuba Parszewski";
            const p2 = "Kondziu Parszewski";
            const hasP1 = mainSquad.includes(p1);
            const hasP2 = mainSquad.includes(p2);

            const makePairKey = (u, v) => (u < v ? `${u}___${v}` : `${v}___${u}`);
            const pairWeights = getRecentMatchPairWeights(currentMatch, 3);

            const shuffleArray = (arr) => {
                const result = [...arr];
                for (let i = result.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [result[i], result[j]] = [result[j], result[i]];
                }
                return result;
            };

            const getCombinations = (arr, k) => {
                if (k === 0) return [[]];
                if (k >= arr.length) return [arr.slice()];
                const result = [];
                const backtrack = (start, combo) => {
                    if (combo.length === k) {
                        result.push([...combo]);
                        return;
                    }
                    for (let i = start; i < arr.length; i++) {
                        combo.push(arr[i]);
                        backtrack(i + 1, combo);
                        combo.pop();
                    }
                };
                backtrack(0, []);
                return result;
            };

            // Podział graczy na dziewczyny i chłopaków
            const females = mainSquad.filter(detectFemalePlayer);
            const males = mainSquad.filter(p => !detectFemalePlayer(p));

            const maxPerTeam = Math.ceil(mainSquad.length / 2);
            const targetA = maxPerTeam;
            const targetB = mainSquad.length - targetA;

            // RÓWNY PODZIAŁ DZIEWCZYN (jeśli 2 -> 1v1, jeśli 4 -> 2v2, jeśli nieparzysta -> max różnica 1 losowo dla A/B)
            let kFemA = (Math.random() < 0.5) ? Math.floor(females.length / 2) : Math.ceil(females.length / 2);
            const minFemA = Math.max(0, targetA - males.length);
            const maxFemA = Math.min(females.length, targetA);
            kFemA = Math.max(minFemA, Math.min(maxFemA, kFemA));
            const kMaleA = targetA - kFemA;

            const femCombos = getCombinations(females, kFemA);
            const maleCombos = getCombinations(males, kMaleA);

            let candidates = [];

            // Generowanie kombinatoryczne jeśli w granicach wydajności (<= 1500)
            if (femCombos.length * maleCombos.length <= 1500) {
                for (const fSub of femCombos) {
                    const fSubSet = new Set(fSub);
                    const femB = females.filter(f => !fSubSet.has(f));
                    for (const mSub of maleCombos) {
                        // PARSZEWSKI BROTHERS RULE: Rozdzielenie braci
                        if (hasP1 && hasP2) {
                            const p1InM = mSub.includes(p1);
                            const p2InM = mSub.includes(p2);
                            if (p1InM === p2InM) continue; // obaj w A lub obaj w B
                        }

                        const mSubSet = new Set(mSub);
                        const maleB = males.filter(m => !mSubSet.has(m));

                        const teamA = [...fSub, ...mSub];
                        const teamB = [...femB, ...maleB];

                        candidates.push({ teamA, teamB });
                    }
                }
            }

            // Monte Carlo sampling jeśli kombinacji jest za dużo (> 1500)
            if (candidates.length === 0) {
                const seen = new Set();
                let attempts = 0;
                while (candidates.length < 1000 && attempts < 4000) {
                    attempts++;
                    const shuffledFem = shuffleArray(females);
                    const shuffledMale = shuffleArray(males);

                    const teamA_fem = shuffledFem.slice(0, kFemA);
                    const teamB_fem = shuffledFem.slice(kFemA);
                    const teamA_male = shuffledMale.slice(0, kMaleA);
                    const teamB_male = shuffledMale.slice(kMaleA);

                    if (hasP1 && hasP2) {
                        const p1InA = teamA_male.includes(p1);
                        const p2InA = teamA_male.includes(p2);
                        if (p1InA === p2InA) continue;
                    }

                    const teamA = [...teamA_fem, ...teamA_male];
                    const teamB = [...teamB_fem, ...teamB_male];

                    const key = [...teamA].sort().join('|');
                    if (seen.has(key)) continue;
                    seen.add(key);

                    candidates.push({ teamA, teamB });
                }
            }

            // Fallback awaryjny
            if (candidates.length === 0) {
                const shuffled = shuffleArray(mainSquad);
                const teamA = shuffled.slice(0, targetA);
                const teamB = shuffled.slice(targetA);
                candidates.push({ teamA, teamB });
            }

            // Prekalkulacja zaawansowanych statystyk przedmeczowych (raz dla całej puli kandydatów)
            const advStatsForDraw = (typeof calculateAdvancedMatchStats === 'function')
                ? calculateAdvancedMatchStats(AppState, currentMatch, true)
                : null;
            const currentDarkSig = (currentMatch.teams?.dark || []).filter(Boolean).slice().sort().join('|');
            const currentLightSig = (currentMatch.teams?.light || []).filter(Boolean).slice().sort().join('|');
            const equalTeamSizes = (targetA === targetB);

            const getSkillVal = (p) => {
                const raw = Number(skills[p]);
                return (!isNaN(raw) && raw >= 1 && raw <= 5) ? raw : 3;
            };

            // 1. Wstępna ocena gwiazdek, rozkładu liderów (5★ / 4–5★ / 1–2★) i powtórzeń par
            candidates.forEach(c => {
                let sumA = 0, sumB = 0;
                let top5A = 0, top5B = 0;
                let top45A = 0, top45B = 0;
                let low12A = 0, low12B = 0;

                c.teamA.forEach(p => {
                    const s = getSkillVal(p);
                    sumA += s;
                    if (s >= 5) top5A++;
                    if (s >= 4) top45A++;
                    if (s <= 2) low12A++;
                });
                c.teamB.forEach(p => {
                    const s = getSkillVal(p);
                    sumB += s;
                    if (s >= 5) top5B++;
                    if (s >= 4) top45B++;
                    if (s <= 2) low12B++;
                });

                c.sumA = sumA;
                c.sumB = sumB;
                c.skillDiff = equalTeamSizes ? Math.abs(sumA - sumB) : Math.abs((sumA / (c.teamA.length || 1)) - (sumB / (c.teamB.length || 1)));
                c.tierDiff = (Math.abs(top5A - top5B) * 3) + (Math.abs(top45A - top45B) * 2) + (Math.abs(low12A - low12B) * 1.5);

                let repPenalty = 0;
                for (let i = 0; i < c.teamA.length; i++) {
                    for (let j = i + 1; j < c.teamA.length; j++) {
                        repPenalty += pairWeights.get(makePairKey(c.teamA[i], c.teamA[j])) || 0;
                    }
                }
                for (let i = 0; i < c.teamB.length; i++) {
                    for (let j = i + 1; j < c.teamB.length; j++) {
                        repPenalty += pairWeights.get(makePairKey(c.teamB[i], c.teamB[j])) || 0;
                    }
                }
                c.repPenalty = repPenalty;

                const sigA = c.teamA.slice().sort().join('|');
                const sigB = c.teamB.slice().sort().join('|');
                c.isSameAsCurrent = Boolean(
                    currentDarkSig && currentLightSig &&
                    ((sigA === currentDarkSig && sigB === currentLightSig) || (sigA === currentLightSig && sigB === currentDarkSig))
                );
            });

            // 2. Dla równych składów (np. 6v6) zawężamy ocenę kursów do najlepszej puli gwiazdkowej;
            //    dla nierównych (np. 6v5) oceniamy wszystkich kandydatów, by gwiazdki zbalansowały przewagę liczebną.
            let evalPool = candidates;
            if (equalTeamSizes && candidates.length > 1) {
                const minSkillDiff = Math.min(...candidates.map(c => c.skillDiff));
                const tightSkillPool = candidates.filter(c => c.skillDiff <= minSkillDiff + 1.0);
                if (tightSkillPool.length > 0) evalPool = tightSkillPool;
            }

            // 3. Ocena realnego balansu meczu przez calculateMatchOdds (cel: jak najbliżej 50% vs 50%)
            evalPool.forEach(c => {
                const odds = (typeof calculateMatchOdds === 'function')
                    ? calculateMatchOdds(c.teamA, c.teamB, advStatsForDraw)
                    : { darkProb: 50, lightProb: 50, darkOdds: 1.89, lightOdds: 1.89 };
                c.oddsGap = Math.abs((odds.darkProb ?? 50) - 50);
                c.balanceErr = (equalTeamSizes ? (c.skillDiff * 10) : 0) + (c.oddsGap * 6) + (c.tierDiff * 4);
            });

            // 4. Wybór ścisłej czołówki najbardziej zaciętych zestawień (blisko 50/50)
            const bestBalanceErr = Math.min(...evalPool.map(c => c.balanceErr));
            let elitePool = evalPool.filter(c => c.balanceErr <= bestBalanceErr + 12);
            const razorClosePool = elitePool.filter(c => c.oddsGap <= 2);
            if (razorClosePool.length >= 3) {
                elitePool = razorClosePool;
            }

            // 5. W obrębie wyrównanej czołówki: balans + świeżość par + lekka losowość dla różnorodności
            elitePool.forEach(c => {
                c.score = (c.balanceErr * 2.5) + (c.repPenalty * 1.4) + (c.isSameAsCurrent ? 25 : 0) + (Math.random() * 6);
            });

            elitePool.sort((a, b) => a.score - b.score);
            const chosen = elitePool[0] || evalPool[0] || candidates[0];

            // Losowe przetasowanie kolejności w drużynach (Fisher-Yates) ukrywające ranking gwiazdek
            const shuffledTeamA = shuffleArray(chosen.teamA);
            const shuffledTeamB = shuffleArray(chosen.teamB);

            // Losowy rzut monetą który skład przypada do koszulki Ciemnej / Jasnej
            const flip = Math.random() > 0.5;
            const drawnDark = flip ? shuffledTeamA : shuffledTeamB;
            const drawnLight = flip ? shuffledTeamB : shuffledTeamA;
            const drawnOdds = (typeof calculateMatchOdds === 'function')
                ? calculateMatchOdds(drawnDark, drawnLight, advStatsForDraw)
                : { darkProb: 50, lightProb: 50, darkOdds: 1.89, lightOdds: 1.89 };
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;

            commitProfileCloudMutation((stateObj) => {
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) return false;
                const existingDarkName = m.teams?.darkName || "Drużyna Ciemna";
                const existingLightName = m.teams?.lightName || "Drużyna Jasna";
                m.teams = {
                    dark: drawnDark,
                    light: drawnLight,
                    darkName: existingDarkName,
                    lightName: existingLightName
                };
                if (typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(m);
                }
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) return;
                    renderTeamsTab();
                    const countFemDark = drawnDark.filter(detectFemalePlayer).length;
                    const countFemLight = drawnLight.filter(detectFemalePlayer).length;
                    const oddsSummary = `${drawnOdds.darkProb}% vs ${drawnOdds.lightProb}% • ${Number(drawnOdds.darkOdds).toFixed(2)} / ${Number(drawnOdds.lightOdds).toFixed(2)}`;
                    if (females.length > 0) {
                        showToast(`Zacięte składy! 🎲 (${oddsSummary} • dziewczyny ${countFemDark}v${countFemLight})`);
                    } else {
                        showToast(`Zacięte składy! 🎲 (${oddsSummary})`);
                    }
                }
            });
        }

        async function clearCurrentMatchTeams() {
            if (!isAdmin) {
                showToast("Tylko Organizator może resetować składy! 🔒");
                return;
            }
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
            if (!currentMatch || !currentMatch.teams) {
                return showToast("Składy są już puste.");
            }

            const confirmed = await showConfirmModal({
                title: 'Zresetować podział drużyn?',
                message: "Czy na pewno zresetować podział na drużyny? Wszyscy gracze wrócą do puli nieprzypisanych.",
                confirmText: 'Resetuj składy',
                danger: true
            });
            if (!confirmed) return;
            if (!(await confirmSquadChangeWithActiveBets(currentMatch, 'Zresetowanie podziału drużyn'))) return;
            commitProfileCloudMutation((stateObj) => {
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) return false;
                m.teams = null;
                if (typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(m);
                }
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) return;
                    renderTeamsTab();
                    showToast("Zresetowano podział na drużyny. Wszyscy gracze wrócili do puli wyboru.");
                }
            });
        }

        function renderTeamsTab() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            const darkListEl = document.getElementById('teamDarkList');
            const lightListEl = document.getElementById('teamLightList');
            const darkCountEl = document.getElementById('teamDarkCount');
            const lightCountEl = document.getElementById('teamLightCount');
            const darkNameDisplay = document.getElementById('teamDarkNameDisplay');
            const lightNameDisplay = document.getElementById('teamLightNameDisplay');
            const balanceInd = document.getElementById('balanceIndicator');
            const unassignedCard = document.getElementById('unassignedPlayersCard');
            const unassignedListEl = document.getElementById('unassignedPlayersList');
            const unassignedCountEl = document.getElementById('unassignedCount');
            const darkAddContainer = document.getElementById('teamDarkAddContainer');
            const lightAddContainer = document.getElementById('teamLightAddContainer');

            if (!darkListEl || !lightListEl) return;

            if (!currentMatch) {
                if (darkCountEl) darkCountEl.innerText = "0/6";
                if (lightCountEl) lightCountEl.innerText = "0/6";
                darkListEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Dodaj mecz, aby móc zarządzać składami.</div>`;
                lightListEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Dodaj mecz, aby móc zarządzać składami.</div>`;
                if (unassignedCard) unassignedCard.classList.add('hidden');
                return;
            }

            if (currentMatch.isCancelled) {
                const cancelReason = String(currentMatch.cancelReason || '').trim();
                const cancelNotice = `🚫 Mecz odwołany${cancelReason ? ` (${escapeHtml(cancelReason)})` : ''} — podział na składy wyłączony.`;
                if (darkCountEl) darkCountEl.innerText = "0/6";
                if (lightCountEl) lightCountEl.innerText = "0/6";
                darkListEl.innerHTML = `<div class="p-6 text-center text-xs text-rose-400/90 font-semibold whitespace-normal break-words leading-snug">${cancelNotice}</div>`;
                lightListEl.innerHTML = `<div class="p-6 text-center text-xs text-rose-400/90 font-semibold whitespace-normal break-words leading-snug">${cancelNotice}</div>`;
                if (unassignedCard) unassignedCard.classList.add('hidden');
                if (darkAddContainer) darkAddContainer.innerHTML = '';
                if (lightAddContainer) lightAddContainer.innerHTML = '';
                if (balanceInd) balanceInd.classList.add('hidden');
                return;
            }

            const mainSquad = getMatchPlayingSquad(currentMatch);
            const maxPerTeam = Math.max(6, Math.ceil(mainSquad.length / 2));
            const teams = currentMatch.teams || { dark: [], light: [], darkName: "Drużyna Ciemna", lightName: "Drużyna Jasna" };

            const dark = (teams.dark || []).filter(p => mainSquad.includes(p));
            const light = (teams.light || []).filter(p => mainSquad.includes(p));
            const darkName = teams.darkName || "Drużyna Ciemna";
            const lightName = teams.lightName || "Drużyna Jasna";

            if (darkNameDisplay) darkNameDisplay.innerText = darkName;
            if (lightNameDisplay) lightNameDisplay.innerText = lightName;

            if (darkCountEl) darkCountEl.innerText = `${dark.length}/${maxPerTeam}`;
            if (lightCountEl) lightCountEl.innerText = `${light.length}/${maxPerTeam}`;

            const unassigned = mainSquad.filter(p => !dark.includes(p) && !light.includes(p));
            const totalAssigned = dark.length + light.length;

            // 1. Render Unassigned Pool (Styl Apple)
            const unassignedHelper = document.getElementById('unassignedHelperText');
            const unassignedIcon = document.getElementById('unassignedIcon');
            const unassignedTitle = document.getElementById('unassignedTitleText');

            if (unassignedCard && unassignedListEl) {
                if (teamsViewMode === 'list') {
                    if (unassigned.length > 0) {
                        unassignedCard.classList.remove('hidden');
                        unassignedCard.className = "bg-slate-950/90 border border-slate-800 rounded-2xl p-3 sm:p-3.5 space-y-2 transition-all";
                        if (unassignedIcon) unassignedIcon.innerText = "👥";
                        if (unassignedTitle) {
                            unassignedTitle.innerText = "Gracze do przydziału";
                            unassignedTitle.className = "font-extrabold text-xs uppercase tracking-wider text-slate-200 whitespace-nowrap";
                        }
                        if (unassignedCountEl) {
                            unassignedCountEl.innerText = unassigned.length;
                            unassignedCountEl.className = "font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-800 shrink-0";
                        }
                        if (unassignedHelper) {
                            unassignedHelper.innerText = isAdmin ? "Dotknij ⬛ lub ⬜, aby przypisać" : "Oczekują na przydział do drużyn";
                            unassignedHelper.className = "text-[10px] text-slate-400 block pl-6 sm:pl-0";
                        }
                        unassignedListEl.classList.remove('hidden');
                        unassignedListEl.innerHTML = unassigned.map(p => {
                            const isMe = (p === loggedPlayer);
                            return `
                                <div class="bg-slate-900 border ${isMe ? 'border-emerald-500/70 bg-emerald-950/20' : 'border-slate-800'} px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 shadow-sm w-full sm:w-auto">
                                    <button type="button" onclick="openPlayerCardModal(${toInlineArgument(p)})" class="flex items-center gap-1.5 min-w-0 flex-1 text-left group">
                                        <span class="shrink-0">${getPlayerAvatarHtml(p, 'xs')}</span>
                                        <span class="font-semibold ${isMe ? 'text-emerald-300 font-bold' : 'text-slate-200'} group-hover:text-emerald-300 whitespace-normal break-words leading-tight transition" title="${escapeHtml(p)}">${escapeHtml(p)}${isMe ? '&nbsp;⭐' : ''}</span>
                                    </button>
                                    ${isAdmin ? `
                                    <div class="flex items-center gap-1 shrink-0">
                                        <button type="button" onclick="assignPlayerToTeam(${toInlineArgument(p)}, 'dark')" title="Przypisz do Drużyny Ciemnej" class="px-2 py-1 bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-[10px] font-extrabold active:scale-95 transition-all duration-150 shadow-sm whitespace-nowrap shrink-0">
                                            ⬛ Ciemni
                                        </button>
                                        <button type="button" onclick="assignPlayerToTeam(${toInlineArgument(p)}, 'light')" title="Przypisz do Drużyny Jasnej" class="px-2 py-1 bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-800/80 rounded-lg text-[10px] font-extrabold active:scale-95 transition-all duration-150 shadow-sm whitespace-nowrap shrink-0">
                                            ⬜ Jaśni
                                        </button>
                                    </div>
                                    ` : `
                                    <span class="text-[10px] text-slate-400 font-semibold px-2 py-0.5 bg-slate-950 rounded-lg border border-slate-800 whitespace-nowrap shrink-0">Czeka</span>
                                    `}
                                </div>
                            `;
                        }).join('');
                    } else if (totalAssigned > 0) {
                        // Wszyscy gracze przypisani - czysty zwarty moduł sukcesu Apple
                        unassignedCard.classList.remove('hidden');
                        unassignedCard.className = "bg-emerald-950/20 border border-emerald-800/40 rounded-2xl p-2.5 sm:px-3.5 sm:py-2.5 transition-all";
                        if (unassignedIcon) unassignedIcon.innerText = "✓";
                        if (unassignedTitle) {
                            unassignedTitle.innerText = "Wszyscy gracze na boisku";
                            unassignedTitle.className = "font-black text-xs uppercase tracking-wider text-emerald-300 whitespace-nowrap";
                        }
                        if (unassignedCountEl) {
                            unassignedCountEl.innerText = `${totalAssigned}/${mainSquad.length}`;
                            unassignedCountEl.className = "font-mono text-[10.5px] font-black px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800/80 shrink-0";
                        }
                        if (unassignedHelper) {
                            unassignedHelper.innerText = "Oba zespoły są w pełni skompletowane";
                            unassignedHelper.className = "text-[10px] text-emerald-400/80 block pl-6 sm:pl-0 font-medium";
                        }
                        unassignedListEl.classList.add('hidden');
                        unassignedListEl.innerHTML = '';
                    } else {
                        unassignedCard.classList.add('hidden');
                    }
                } else {
                    unassignedCard.classList.add('hidden');
                }
            }

            // 2. Render Team Dark List
            if (dark.length === 0) {
                darkListEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Brak graczy. ${isAdmin ? 'Przypisz ręcznie powyżej lub kliknij „🎲 Losuj”.' : 'Organizator nie przydzielił jeszcze składów.'}</div>`;
            } else {
                darkListEl.innerHTML = dark.map((p, i) => {
                    const isMe = (p === loggedPlayer);
                    return `
                        <div class="bg-slate-900 border ${isMe ? 'border-emerald-500/60 bg-emerald-950/10' : 'border-slate-800/90'} px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 shadow-sm">
                            <button type="button" onclick="openPlayerCardModal(${toInlineArgument(p)})" class="flex items-center gap-1.5 min-w-0 flex-1 text-left group">
                                <span class="font-mono text-slate-500 font-bold w-4 shrink-0 text-right">${i+1}.</span>
                                <span class="shrink-0">${getPlayerAvatarHtml(p, 'xs')}</span>
                                <span class="font-semibold ${isMe ? 'text-emerald-300 font-bold' : 'text-slate-200'} group-hover:text-emerald-300 whitespace-normal break-words leading-tight transition" title="${escapeHtml(p)}">${escapeHtml(p)}${isMe ? '&nbsp;⭐' : ''}</span>
                            </button>
                            ${isAdmin ? `
                            <div class="flex items-center gap-1 shrink-0">
                                <button type="button" onclick="movePlayerToOtherTeam(${toInlineArgument(p)}, 'dark')" title="Przenieś do Drużyny Jasnej (${escapeHtml(lightName)})" class="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 font-semibold text-[10px] rounded-lg transition-all duration-150 active:scale-95 flex items-center gap-1 whitespace-nowrap shrink-0">
                                    <span>⇄</span><span>Przenieś</span>
                                </button>
                                <button type="button" onclick="unassignPlayerFromTeams(${toInlineArgument(p)})" aria-label="Wypisz gracza z drużyny" title="Wypisz do nieprzypisanych" class="min-w-[36px] min-h-[36px] px-2 py-1 bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-400 border border-slate-700 font-bold text-xs rounded-lg transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 flex items-center justify-center">
                                    ✕
                                </button>
                            </div>
                            ` : ''}
                        </div>
                    `;
                }).join('');
            }

            // Quick Add Select for Dark Team
            if (darkAddContainer) {
                if (isAdmin && dark.length < maxPerTeam && unassigned.length > 0) {
                    darkAddContainer.innerHTML = `
                        <div class="relative">
                            <select aria-label="Przypisz gracza do Drużyny Ciemnej" onchange="if(this.value){ assignPlayerToTeam(this.value, 'dark'); this.value=''; }" class="w-full appearance-none bg-slate-900 border border-dashed border-slate-700 hover:border-indigo-500 text-slate-300 text-xs font-semibold rounded-xl pl-3 pr-9 py-2 focus:outline-none cursor-pointer">
                                <option value="">+ Przypisz gracza do Ciemnych...</option>
                                ${unassigned.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
                            </select>
                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                        </div>
                    `;
                } else {
                    darkAddContainer.innerHTML = '';
                }
            }

            // 3. Render Team Light List
            if (light.length === 0) {
                lightListEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Brak graczy. ${isAdmin ? 'Przypisz ręcznie powyżej lub kliknij „🎲 Losuj”.' : 'Organizator nie przydzielił jeszcze składów.'}</div>`;
            } else {
                lightListEl.innerHTML = light.map((p, i) => {
                    const isMe = (p === loggedPlayer);
                    return `
                        <div class="bg-slate-900 border ${isMe ? 'border-emerald-500/60 bg-emerald-950/10' : 'border-slate-800/90'} px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 shadow-sm">
                            <button type="button" onclick="openPlayerCardModal(${toInlineArgument(p)})" class="flex items-center gap-1.5 min-w-0 flex-1 text-left group">
                                <span class="font-mono text-slate-500 font-bold w-4 shrink-0 text-right">${i+1}.</span>
                                <span class="shrink-0">${getPlayerAvatarHtml(p, 'xs')}</span>
                                <span class="font-semibold ${isMe ? 'text-emerald-300 font-bold' : 'text-slate-200'} group-hover:text-emerald-300 whitespace-normal break-words leading-tight transition" title="${escapeHtml(p)}">${escapeHtml(p)}${isMe ? '&nbsp;⭐' : ''}</span>
                            </button>
                            ${isAdmin ? `
                            <div class="flex items-center gap-1 shrink-0">
                                <button type="button" onclick="movePlayerToOtherTeam(${toInlineArgument(p)}, 'light')" title="Przenieś do Drużyny Ciemnej (${escapeHtml(darkName)})" class="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 font-semibold text-[10px] rounded-lg transition-all duration-150 active:scale-95 flex items-center gap-1 whitespace-nowrap shrink-0">
                                    <span>⇄</span><span>Przenieś</span>
                                </button>
                                <button type="button" onclick="unassignPlayerFromTeams(${toInlineArgument(p)})" aria-label="Wypisz gracza z drużyny" title="Wypisz do nieprzypisanych" class="min-w-[36px] min-h-[36px] px-2 py-1 bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-400 border border-slate-700 font-bold text-xs rounded-lg transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 flex items-center justify-center">
                                    ✕
                                </button>
                            </div>
                            ` : ''}
                        </div>
                    `;
                }).join('');
            }

            // Quick Add Select for Light Team
            if (lightAddContainer) {
                if (isAdmin && light.length < maxPerTeam && unassigned.length > 0) {
                    lightAddContainer.innerHTML = `
                        <div class="relative">
                            <select onchange="if(this.value){ assignPlayerToTeam(this.value, 'light'); this.value=''; }" class="w-full appearance-none bg-slate-900 border border-dashed border-slate-700 hover:border-indigo-500 text-slate-300 text-xs font-semibold rounded-xl pl-3 pr-9 py-2 focus:outline-none cursor-pointer">
                                <option value="">+ Przypisz gracza do Jasnych...</option>
                                ${unassigned.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
                            </select>
                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                        </div>
                    `;
                } else {
                    lightAddContainer.innerHTML = '';
                }
            }

            // 4. Render Matchday Card (Karta meczowa & zapowiedź na Messengera)
            renderMatchdayCard(dark, light, currentMatch);

            // 5. Update Balance indicator (poprawna obsługa parzystej i nieparzystej liczby graczy)
            if (balanceInd) {
                const isBalanced = (totalAssigned === mainSquad.length && mainSquad.length >= 2 && Math.abs(dark.length - light.length) <= 1);

                if (totalAssigned === 0) {
                    balanceInd.innerHTML = `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700/60 font-bold text-[11px] shadow-sm whitespace-nowrap shrink-0"><span>🏐</span><span>Do przydziału: <strong class="font-mono">${mainSquad.length}</strong> graczy</span></span>`;
                } else if (isBalanced) {
                    balanceInd.innerHTML = `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold text-[11px] shadow-sm whitespace-nowrap shrink-0"><span>✓</span><span>Składy skompletowane (<strong class="font-mono">${dark.length}v${light.length}</strong>)</span></span>`;
                } else {
                    balanceInd.innerHTML = `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-[11px] shadow-sm whitespace-nowrap shrink-0"><span>⏳</span><span>Dobieranie: <strong class="font-mono">${totalAssigned}/${mainSquad.length}</strong> (<strong class="font-mono">${dark.length} vs ${light.length}</strong>)</span></span>`;
                }
            }
        }

        function editTeamNamePrompt(teamKey) {
            if (!isAdmin) {
                showToast("Tylko Organizator może zmieniać nazwy drużyn! 🔒");
                return;
            }
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) return;
            openAccountEditModal('team-name', teamKey === 'light' ? 'light' : 'dark');
        }

                // ================= MATCHDAY CARD (ZAPOWIEDŹ MECZOWA) =================
        let matchdayFactIdx = 0;
        let lastMatchdayFactsSig = '';

        function getMatchdayInitials(name) {
            if (!name || typeof name !== 'string') return "?";
            const parts = name.trim().split(/\s+/);
            if (parts.length >= 2) {
                return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
            }
            return parts[0].slice(0, 2).toUpperCase();
        }

        const MATCH_ODDS_ALGO_VERSION = 'skills_elo_v2';

        function calculateMatchOdds(darkPlayers, lightPlayers, advStats) {
            const adv = advStats || ((typeof calculateAdvancedMatchStats === 'function') ? calculateAdvancedMatchStats() : null);
            const pAdv = adv?.playerAdvMap || {};
            const duoStats = adv?.duoStats || {};

            const cleanPlayerName = (name) => {
                if (!name || typeof name !== 'string') return '';
                const clean = name.trim();
                if (!clean || /^(wolne|wakat|brak|\?|-+)$/i.test(clean)) return '';
                return clean;
            };

            const cleanDark = (darkPlayers || []).map(cleanPlayerName).filter(Boolean);
            const cleanLight = (lightPlayers || []).map(cleanPlayerName).filter(Boolean);

            if (cleanDark.length === 0 || cleanLight.length === 0) {
                return {
                    algoVersion: MATCH_ODDS_ALGO_VERSION,
                    darkProb: 50,
                    lightProb: 50,
                    darkOdds: 1.89,
                    lightOdds: 1.89,
                    isBalanced: true,
                    favourite: 'even',
                    darkSkillAvg: 3,
                    lightSkillAvg: 3,
                    darkWinImpactAvg: 50,
                    lightWinImpactAvg: 50,
                    darkPointDiffAvg: 0,
                    lightPointDiffAvg: 0
                };
            }

            // 0. Średni poziom gwiazdek składu (AppState.player_skills: 1–5★, domyślnie 3★) — główny filar siły sportowej
            const skillsMap = (typeof AppState !== 'undefined' && AppState?.player_skills) ? AppState.player_skills : {};
            const getTeamSkillAvg = (team) => {
                if (!team.length) return 3;
                let sum = 0;
                team.forEach(p => {
                    const raw = Number(skillsMap[p]);
                    sum += (!isNaN(raw) && raw >= 1 && raw <= 5) ? raw : 3;
                });
                return sum / team.length;
            };

            // 1. Średni Win Impact składów z wygładzaniem bayesowskim (prior: 3 mecze przy 50% — 1 mecz nie daje skrajnego 100%/0%)
            const getTeamWinImpact = (team) => {
                let total = 0;
                let count = 0;
                team.forEach(p => {
                    const st = pAdv[p]?.winImpact;
                    if (st && st.played >= 1) {
                        const won = Number(st.won);
                        const played = Number(st.played);
                        const smoothedPct = (!isNaN(won) && played > 0)
                            ? ((won + 1.5) / (played + 3.0)) * 100
                            : Number(st.winPct ?? 50);
                        total += smoothedPct;
                        count++;
                    } else {
                        total += 50;
                        count++;
                    }
                });
                return count > 0 ? (total / count) : 50;
            };

            // 2. Średni bilans małych punktów na seta (wygładzony dla małej liczby setów)
            const getTeamPointDiffAvg = (team) => {
                let totalDiff = 0;
                let totalSets = 0;
                team.forEach(p => {
                    const st = pAdv[p]?.pointBalance;
                    if (st && st.sets >= 1) {
                        totalDiff += Number(st.diff) || 0;
                        totalSets += Number(st.sets) || 0;
                    }
                });
                return totalSets > 0 ? (totalDiff / (totalSets + 12)) : 0;
            };

            // 3. Bonus zgrania duetów (synergia par na parkiecie)
            const getTeamSynergyBonus = (team) => {
                let bonus = 0;
                for (let i = 0; i < team.length; i++) {
                    for (let j = i + 1; j < team.length; j++) {
                        const p1 = team[i];
                        const p2 = team[j];
                        const key = p1 < p2 ? `${p1}|||${p2}` : `${p2}|||${p1}`;
                        const pair = duoStats[key];
                        if (pair && pair.together >= 2) {
                            const winPct = (pair.wins / pair.together) * 100;
                            if (winPct >= 65) bonus += 12;
                            else if (winPct <= 35) bonus -= 8;
                        }
                    }
                }
                return Math.max(-18, Math.min(18, bonus));
            };

            const darkSkillAvg = getTeamSkillAvg(cleanDark);
            const lightSkillAvg = getTeamSkillAvg(cleanLight);

            const darkWI = getTeamWinImpact(cleanDark);
            const lightWI = getTeamWinImpact(cleanLight);

            const darkPtDiff = getTeamPointDiffAvg(cleanDark);
            const lightPtDiff = getTeamPointDiffAvg(cleanLight);

            const darkSynergy = getTeamSynergyBonus(cleanDark);
            const lightSynergy = getTeamSynergyBonus(cleanLight);

            // 4. Przewaga liczebna na boisku (np. 6 na 5 to realny handicap +75 Elo; ławka 7 na 6 to lekkie +12 Elo)
            const darkOnCourt = Math.min(cleanDark.length, 6);
            const lightOnCourt = Math.min(cleanLight.length, 6);
            const darkBench = Math.max(0, cleanDark.length - 6);
            const lightBench = Math.max(0, cleanLight.length - 6);
            const headcountBonus = Math.max(-150, Math.min(150, (darkOnCourt - lightOnCourt) * 75))
                + Math.max(-24, Math.min(24, (darkBench - lightBench) * 12));

            // Baza ratingu: 1000 — gwiazdki (siła składu: +165 Elo za 1.0★ różnicy średniej) jako główny filar,
            // a historyczny bilans wygranych, małe punkty i zgranie par jako realistyczne korekty formy.
            const darkRating = 1000 + (darkSkillAvg - 3) * 165 + (darkWI - 50) * 3.5 + (darkPtDiff * 8) + darkSynergy + headcountBonus;
            const lightRating = 1000 + (lightSkillAvg - 3) * 165 + (lightWI - 50) * 3.5 + (lightPtDiff * 8) + lightSynergy;

            const expDiff = (lightRating - darkRating) / 400;
            const rawDarkProb = 1 / (1 + Math.pow(10, expDiff));

            // Ograniczenie dla realizmu amatorskich rozgrywek (20% - 80%)
            const clampedDarkProb = Math.max(0.20, Math.min(0.80, rawDarkProb));
            const darkProb = Math.round(clampedDarkProb * 100);
            const lightProb = 100 - darkProb;

            // Kursy dziesiętne z marżą bukmacherską 5.5% (fairness factor = 0.945)
            const margin = 0.945;
            const darkOdds = Math.max(1.18, Math.min(4.75, Math.round((margin / (darkProb / 100)) * 100) / 100));
            const lightOdds = Math.max(1.18, Math.min(4.75, Math.round((margin / (lightProb / 100)) * 100) / 100));

            let favourite = 'even';
            if (darkProb >= 54) favourite = 'dark';
            else if (lightProb >= 54) favourite = 'light';

            return {
                algoVersion: MATCH_ODDS_ALGO_VERSION,
                darkProb,
                lightProb,
                darkOdds,
                lightOdds,
                isBalanced: Math.abs(darkProb - lightProb) <= 6,
                favourite,
                darkSkillAvg: Number(darkSkillAvg.toFixed(2)),
                lightSkillAvg: Number(lightSkillAvg.toFixed(2)),
                darkWinImpactAvg: Math.round(darkWI),
                lightWinImpactAvg: Math.round(lightWI),
                darkPointDiffAvg: darkPtDiff,
                lightPointDiffAvg: lightPtDiff
            };
        }

        function getMatchTeamsSignature(match, sorted = false) {
            const dark = (match?.teams?.dark || []).filter(Boolean);
            const light = (match?.teams?.light || []).filter(Boolean);
            if (sorted) {
                return `${dark.slice().sort().join('|')}||${light.slice().sort().join('|')}`;
            }
            return `${dark.join('|')}||${light.join('|')}`;
        }

        function doesSnapshotMatchCurrentTeams(match, snap) {
            if (!match || !snap || !snap.teamsSig) return false;
            const rawSig = getMatchTeamsSignature(match, false);
            const sortedSig = getMatchTeamsSignature(match, true);
            if (snap.teamsSig === rawSig || snap.teamsSig === sortedSig) return true;
            const parts = String(snap.teamsSig).split('||');
            if (parts.length === 2) {
                const sDark = parts[0].split('|').filter(Boolean).sort().join('|');
                const sLight = parts[1].split('|').filter(Boolean).sort().join('|');
                return `${sDark}||${sLight}` === sortedSig;
            }
            return false;
        }

        function invalidateMatchPreLockOddsCache(match) {
            if (!match || match.score) return;
            if (typeof isMatchBettingLocked === 'function' && isMatchBettingLocked(match)) return;
            delete match.typerSnapshot;
            delete match.odds;
            delete match.specialMarkets;
        }

        function getMatchOdds(match) {
            if (!match) return { darkProb: 50, lightProb: 50, darkOdds: 1.85, lightOdds: 1.85, isBalanced: true, favourite: 'even' };
            const isLocked = (typeof isMatchBettingLocked === 'function') ? isMatchBettingLocked(match) : false;
            const hasScore = Boolean(match.score);
            const hasPredictions = Boolean(match.predictions && Object.keys(match.predictions).length > 0);
            const snapMatchesTeams = doesSnapshotMatchCurrentTeams(match, match.typerSnapshot);

            // 1. Mecz już zablokowany lub rozegrany — używaj trwale zamrożonych kursów, jeśli zostały policzone aktualnym algorytmem (skills_elo_v2).
            //    Starsze mecze z archiwum (sprzed skills_elo_v2 lub skażone starym błędem po wpisaniu wyniku) przeliczają się uczciwie ściśle sprzed daty meczu.
            if (isLocked || hasScore) {
                if (match.typerSnapshot?.odds?.algoVersion === MATCH_ODDS_ALGO_VERSION && match.typerSnapshot.odds.darkOdds && match.typerSnapshot.odds.lightOdds) {
                    return match.typerSnapshot.odds;
                }
                if (match.odds?.algoVersion === MATCH_ODDS_ALGO_VERSION && match.odds.darkOdds && match.odds.lightOdds) {
                    return match.odds;
                }
            }

            // 2. Mecz otwarty z postawionymi kuponami — używaj zamrożonego snapshotu TYLKO gdy składy się nie zmieniły!
            if (!isLocked && !hasScore && hasPredictions) {
                if (snapMatchesTeams && match.typerSnapshot?.odds?.darkOdds && match.typerSnapshot?.odds?.lightOdds) {
                    return match.typerSnapshot.odds;
                }
                const currentSortedSig = getMatchTeamsSignature(match, true);
                const oddsMatchTeams = Boolean(match.odds?.teamsSig && match.odds.teamsSig === currentSortedSig);
                if (!match.typerSnapshot && match.odds && match.odds.darkOdds && match.odds.lightOdds && (!match.odds.teamsSig || oddsMatchTeams)) {
                    return match.odds;
                }
            }

            const darkPlayers = (match.teams?.dark || []).filter(Boolean);
            const lightPlayers = (match.teams?.light || []).filter(Boolean);
            if (darkPlayers.length > 0 && lightPlayers.length > 0 && typeof calculateMatchOdds === 'function') {
                // Wyliczamy statystyki historyczne ściśle sprzed tego meczu, by wynik nie wpływał wstecznie na kursy przedmeczowe!
                const advStats = (typeof calculateAdvancedMatchStats === 'function') ? calculateAdvancedMatchStats(AppState, match, true) : null;
                const fresh = calculateMatchOdds(darkPlayers, lightPlayers, advStats);
                if (isLocked || hasScore) {
                    match.odds = { ...fresh, teamsSig: getMatchTeamsSignature(match, true) };
                }
                return fresh;
            }
            return { darkProb: 50, lightProb: 50, darkOdds: 1.85, lightOdds: 1.85, isBalanced: true, favourite: 'even' };
        }

        function getMatchdayShortTeamLabel(rawName, fallbackShort) {
            const clean = String(rawName || '').trim();
            if (!clean || /^drużyna\s+ciemna$/i.test(clean)) return fallbackShort === 'dark' ? 'Ciemni' : clean;
            if (/^drużyna\s+jasna$/i.test(clean)) return fallbackShort === 'light' ? 'Jaśni' : clean;
            return clean;
        }

        function resolveMatchdayOddsForSquads(dark, light, currentMatch) {
            const darkNames = (dark || []).filter(Boolean);
            const lightNames = (light || []).filter(Boolean);
            if (darkNames.length === 0 || lightNames.length === 0) return null;
            const savedDarkSig = (currentMatch?.teams?.dark || []).filter(Boolean).slice().sort().join('|');
            const savedLightSig = (currentMatch?.teams?.light || []).filter(Boolean).slice().sort().join('|');
            const curDarkSig = darkNames.slice().sort().join('|');
            const curLightSig = lightNames.slice().sort().join('|');
            const matchesSavedSquads = Boolean(currentMatch && curDarkSig === savedDarkSig && curLightSig === savedLightSig);
            if (matchesSavedSquads && typeof getMatchOdds === 'function') {
                return getMatchOdds(currentMatch);
            }
            const adv = (typeof calculateAdvancedMatchStats === 'function')
                ? calculateAdvancedMatchStats(AppState, currentMatch, true)
                : null;
            return (typeof calculateMatchOdds === 'function')
                ? calculateMatchOdds(darkNames, lightNames, adv)
                : { darkProb: 50, lightProb: 50, darkOdds: 1.85, lightOdds: 1.85, isBalanced: true, favourite: 'even' };
        }

        function getMatchdayFactsList(dark, light, currentMatch, precomputedOdds = null) {
            const cleanPlayerName = (name) => {
                if (!name || typeof name !== 'string') return '';
                const clean = name.trim();
                if (!clean || /^(wolne|wakat|brak|\?|-+)$/i.test(clean)) return '';
                return clean;
            };

            const rawTeams = currentMatch ? ensureMatchTeamsObject(currentMatch) : { dark: [], light: [] };
            const effectiveDark = Array.from(new Set(
                ((Array.isArray(dark) && dark.length > 0) ? dark : (rawTeams.dark || []))
                    .map(cleanPlayerName).filter(Boolean)
            ));
            const effectiveLight = Array.from(new Set(
                ((Array.isArray(light) && light.length > 0) ? light : (rawTeams.light || []))
                    .map(cleanPlayerName).filter(Boolean)
            ));
            const allOnCourt = [...effectiveDark, ...effectiveLight];

            const darkLabel = getMatchdayShortTeamLabel(rawTeams.darkName, 'dark') || 'Ciemni';
            const lightLabel = getMatchdayShortTeamLabel(rawTeams.lightName, 'light') || 'Jaśni';
            const shortName = (p) => (typeof getShortUniquePlayerLabel === 'function')
                ? getShortUniquePlayerLabel(p, allOnCourt)
                : String(p || '').split(/\s+/)[0];

            const pluralizeMatches = (n) => {
                if (n === 1) return "1 mecz";
                if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) return `${n} mecze`;
                return `${n} meczów`;
            };
            const pluralizeGames = (n) => {
                if (n === 1) return "1 spotkania";
                if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) return `${n} spotkań`;
                return `${n} spotkań`;
            };
            const pluralizeStatuetki = (n) => {
                if (n === 1) return '1 statuetka';
                if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) return `${n} statuetki`;
                return `${n} statuetek`;
            };

            // Ściśle wcześniejsze mecze (przed datą currentMatch) — zero przecieków z wyniku lub przyszłości!
            const months = AppState.months || {};
            let darkWinsSeason = 0, lightWinsSeason = 0;
            let totalFinishedMatches = 0;
            let tieBreakMatches = 0;
            const mvpCounts = {};
            const awardCounts = {};      // player -> total special awards
            const awardByCat = {};       // player -> { block, spike, defense, serve }

            for (const mName of Object.keys(months)) {
                const matches = months[mName]?.matches || [];
                for (const m of matches) {
                    if (!m || m.isCancelled) continue;
                    if (currentMatch) {
                        if (m === currentMatch || (currentMatch.date && m.date && m.date >= currentMatch.date)) continue;
                    }
                    if (m.score) {
                        const out = (typeof parseMatchOutcome === 'function') ? parseMatchOutcome(m.score) : null;
                        if (out && out.winner) {
                            totalFinishedMatches++;
                            if (out.winner === 'dark') darkWinsSeason++;
                            else if (out.winner === 'light') lightWinsSeason++;
                            if ((out.sDark === 3 && out.sLight === 2) || (out.sDark === 2 && out.sLight === 3)) {
                                tieBreakMatches++;
                            }
                        }
                    }
                    if (typeof isMvpVotingFinished === 'function' && isMvpVotingFinished(m)) {
                        const mvps = (typeof getMatchMvpWinners === 'function') ? getMatchMvpWinners(m) : [];
                        mvps.forEach(w => { mvpCounts[w] = (mvpCounts[w] || 0) + 1; });
                        if (typeof getMatchSpecialAwardWinners === 'function') {
                            const aw = getMatchSpecialAwardWinners(m);
                            ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                                (aw?.[cat]?.winners || []).forEach(w => {
                                    awardCounts[w] = (awardCounts[w] || 0) + 1;
                                    if (!awardByCat[w]) awardByCat[w] = { block: 0, spike: 0, defense: 0, serve: 0 };
                                    awardByCat[w][cat]++;
                                });
                            });
                        }
                    }
                }
            }

            const seasonTotal = darkWinsSeason + lightWinsSeason || 1;
            const seasonDarkPct = Math.round((darkWinsSeason / seasonTotal) * 100);

            const adv = (typeof calculateAdvancedMatchStats === 'function')
                ? calculateAdvancedMatchStats(AppState, currentMatch, true)
                : null;
            const pAdv = adv?.playerAdvMap || {};
            const duoStats = adv?.duoStats || {};
            const h2hStats = adv?.h2hStats || {};

            const facts = [];

            // A. Brak przydzielonych składów -> ogólne, prawdziwe fakty ligi sprzed tego meczu
            if (effectiveDark.length === 0 || effectiveLight.length === 0) {
                facts.push({
                    category: `👥 OCZEKIWANIE NA SKŁADY`,
                    text: `Przydziel graczy do ${darkLabel} i ${lightLabel}, aby odblokować kursy, bilans H2H składów i statystyki na żywo.`,
                    darkLabel: `⬛ ${darkLabel}`,
                    lightLabel: `⬜ ${lightLabel}`,
                    pct: 50,
                    theme: 'odds'
                });

                if (totalFinishedMatches > 0) {
                    facts.push({
                        category: `⚔️ BILANS KOLORÓW`,
                        text: `Dotychczas w lidze: ${darkLabel} ${darkWinsSeason}W (${seasonDarkPct}%) vs ${lightLabel} ${lightWinsSeason}W (${100 - seasonDarkPct}%).`,
                        darkLabel: `${darkLabel}: ${darkWinsSeason}W (${seasonDarkPct}%)`,
                        lightLabel: `${lightLabel}: ${lightWinsSeason}W (${100 - seasonDarkPct}%)`,
                        pct: seasonDarkPct,
                        theme: 'season'
                    });
                }

                if (totalFinishedMatches >= 3 && tieBreakMatches > 0) {
                    const tbPct = Math.round((tieBreakMatches / totalFinishedMatches) * 100);
                    facts.push({
                        category: `🔥 WALKA DO 5. SETA`,
                        text: `${tieBreakMatches} z ${totalFinishedMatches} dotychczasowych meczów (${tbPct}%) kończyło się tie-breakiem!`,
                        darkLabel: `Tie-breaki: ${tieBreakMatches} (${tbPct}%)`,
                        lightLabel: `Krótsze: ${totalFinishedMatches - tieBreakMatches}`,
                        pct: tbPct,
                        theme: 'month'
                    });
                }
                return facts;
            }

            // B. SKŁADY SĄ USTALONE -> 100% spójne ze składami i ściśle sprzed tego meczu!

            // 1. KURSY & PROGNOZA MECZU (zawsze ten sam obiekt odds co pasek nad kartą!)
            const odds = precomputedOdds || resolveMatchdayOddsForSquads(effectiveDark, effectiveLight, currentMatch);
            const darkOnCourt = Math.min(effectiveDark.length, 6);
            const lightOnCourt = Math.min(effectiveLight.length, 6);

            let darkSetsSum = 0, darkDiffSum = 0, lightSetsSum = 0, lightDiffSum = 0;
            effectiveDark.forEach(p => {
                const pt = pAdv[p]?.pointBalance;
                if (pt && pt.sets > 0) { darkSetsSum += pt.sets; darkDiffSum += (pt.diff || 0); }
            });
            effectiveLight.forEach(p => {
                const pt = pAdv[p]?.pointBalance;
                if (pt && pt.sets > 0) { lightSetsSum += pt.sets; lightDiffSum += (pt.diff || 0); }
            });
            const darkPtPerSet = darkSetsSum > 0 ? (darkDiffSum / darkSetsSum) : null;
            const lightPtPerSet = lightSetsSum > 0 ? (lightDiffSum / lightSetsSum) : null;

            let oddsNarrative = "";
            if (odds.isBalanced) {
                oddsNarrative = `Wyrównane składy — szanse niemal 50/50. O wyniku mogą zadecydować końcówki setów!`;
            } else {
                const favIsDark = odds.favourite === 'dark';
                const favName = favIsDark ? darkLabel : lightLabel;
                const favProb = favIsDark ? odds.darkProb : odds.lightProb;
                const leadTag = favProb >= 62 ? `Wyraźny faworyt: ${favName}` : `Lekki faworyt: ${favName}`;
                const extraReasons = [];
                if (darkOnCourt !== lightOnCourt && ((favIsDark && darkOnCourt > lightOnCourt) || (!favIsDark && lightOnCourt > darkOnCourt))) {
                    extraReasons.push(`przewaga na boisku ${Math.max(darkOnCourt, lightOnCourt)}v${Math.min(darkOnCourt, lightOnCourt)}`);
                } else if (darkPtPerSet !== null && lightPtPerSet !== null) {
                    const favPerSet = favIsDark ? darkPtPerSet : lightPtPerSet;
                    const dogPerSet = favIsDark ? lightPtPerSet : darkPtPerSet;
                    if (favPerSet - dogPerSet >= 0.5) {
                        extraReasons.push(`lepszy bilans małych pkt/set (${favPerSet > 0 ? '+' : ''}${favPerSet.toFixed(1)} vs ${dogPerSet > 0 ? '+' : ''}${dogPerSet.toFixed(1)})`);
                    }
                }
                oddsNarrative = extraReasons.length > 0
                    ? `${leadTag} (${favProb}% szans) — ${extraReasons[0]}.`
                    : `${leadTag} (${favProb}% szans) na bazie siły składów i formy w lidze.`;
            }

            facts.push({
                category: `🎲 PROGNOZA & KURSY`,
                text: oddsNarrative,
                darkLabel: `${darkLabel}: ${Number(odds.darkOdds).toFixed(2)} (${odds.darkProb}%)`,
                lightLabel: `${lightLabel}: ${Number(odds.lightOdds).toFixed(2)} (${odds.lightProb}%)`,
                pct: odds.darkProb,
                theme: 'odds'
            });

            // 2. STARCIE SKŁADÓW — ŁĄCZNE H2H WSZYSTKICH PAR (Ciemni vs Jaśni)
            let crossDarkWins = 0, crossLightWins = 0, crossTotal = 0;
            effectiveDark.forEach(pD => {
                effectiveLight.forEach(pL => {
                    const st = h2hStats[pD]?.[pL];
                    if (st && st.against > 0) {
                        crossDarkWins += st.wins;
                        crossLightWins += st.losses;
                        crossTotal += st.against;
                    }
                });
            });
            if (crossTotal >= 6) {
                const crossDarkPct = Math.round((crossDarkWins / crossTotal) * 100);
                const crossLightPct = 100 - crossDarkPct;
                let crossText = '';
                if (Math.abs(crossDarkPct - 50) <= 2) {
                    crossText = `W ${crossTotal} bezpośrednich starciach graczy obecnych składów niemal idealny remis!`;
                } else if (crossDarkPct > 50) {
                    crossText = `W ${crossTotal} bezpośrednich starciach graczy obecnych ekip częściej górą: ${darkLabel} (${crossDarkPct}%).`;
                } else {
                    crossText = `W ${crossTotal} bezpośrednich starciach graczy obecnych ekip częściej górą: ${lightLabel} (${crossLightPct}%).`;
                }
                facts.push({
                    category: `⚔️ H2H OBECNYCH SKŁADÓW`,
                    text: crossText,
                    darkLabel: `${darkLabel}: ${crossDarkWins}W (${crossDarkPct}%)`,
                    lightLabel: `${lightLabel}: ${crossLightWins}W (${crossLightPct}%)`,
                    pct: crossDarkPct,
                    theme: 'kryptonite'
                });
            }

            // 3. GORĄCA FORMA (OSTATNIE 5 MECZÓW + SERIA ZWYCIĘSTW)
            let darkRecW = 0, darkRecN = 0, lightRecW = 0, lightRecN = 0;
            let topStreak = null;
            const scanForm = (teamArr, teamKey) => {
                teamArr.forEach(p => {
                    const career = (typeof calculatePlayerCareerOutcomes === 'function')
                        ? calculatePlayerCareerOutcomes(p, currentMatch)
                        : { all: [], recent: [] };
                    const rec = career.recent || [];
                    const rw = rec.filter(o => o === 'W').length;
                    if (teamKey === 'dark') { darkRecW += rw; darkRecN += rec.length; }
                    else { lightRecW += rw; lightRecN += rec.length; }

                    const allO = career.all || [];
                    let cur = 0;
                    for (let i = allO.length - 1; i >= 0; i--) {
                        if (allO[i] === 'W') cur++;
                        else break;
                    }
                    if (cur >= 2 && (!topStreak || cur > topStreak.streak)) {
                        topStreak = { name: p, streak: cur, team: teamKey };
                    }
                });
            };
            scanForm(effectiveDark, 'dark');
            scanForm(effectiveLight, 'light');

            if (darkRecN >= 4 && lightRecN >= 4) {
                const dFormPct = Math.round((darkRecW / darkRecN) * 100);
                const lFormPct = Math.round((lightRecW / lightRecN) * 100);
                const barPct = (dFormPct + lFormPct) > 0 ? Math.round((dFormPct / (dFormPct + lFormPct)) * 100) : 50;
                const streakNote = topStreak
                    ? ` W gazie: ${shortName(topStreak.name)} (${topStreak.streak}W z rzędu 🔥).`
                    : '';
                const formLead = dFormPct > lFormPct
                    ? `Lepsza świeża forma (ost. 5 meczów) po stronie ${darkLabel}.${streakNote}`
                    : (lFormPct > dFormPct
                        ? `Lepsza świeża forma (ost. 5 meczów) po stronie ${lightLabel}.${streakNote}`
                        : `Obie ekipy wchodzą w mecz w identycznej formie (${dFormPct}%).${streakNote}`);
                facts.push({
                    category: `🔥 FORMA (OST. 5 MECZÓW)`,
                    text: formLead,
                    darkLabel: `${darkLabel}: ${darkRecW}W-${darkRecN - darkRecW}L (${dFormPct}%)`,
                    lightLabel: `${lightLabel}: ${lightRecW}W-${lightRecN - lightRecW}L (${lFormPct}%)`,
                    pct: barPct,
                    theme: 'streak'
                });
            } else if (topStreak) {
                const pShort = shortName(topStreak.name);
                const tName = topStreak.team === 'dark' ? darkLabel : lightLabel;
                facts.push({
                    category: `⚡ ZAWODNIK W GAZIE`,
                    text: `${pShort} (${tName}) ma aktywną serię ${topStreak.streak} wygranych z rzędu!`,
                    darkLabel: topStreak.team === 'dark' ? `${pShort}: ${topStreak.streak}W 🔥` : `${darkLabel}: przerwać serię`,
                    lightLabel: topStreak.team === 'light' ? `${pShort}: ${topStreak.streak}W 🔥` : `${lightLabel}: przerwać serię`,
                    pct: topStreak.team === 'dark' ? 72 : 28,
                    theme: 'streak'
                });
            }

            // 4. STARCIE KRÓLÓW MVP (statuetki sprzed tego meczu)
            let darkMvpSum = 0, lightMvpSum = 0;
            let topDarkMvp = null, topLightMvp = null;
            effectiveDark.forEach(p => {
                const c = mvpCounts[p] || 0;
                darkMvpSum += c;
                if (c > 0 && (!topDarkMvp || c > topDarkMvp.cnt)) topDarkMvp = { name: p, cnt: c };
            });
            effectiveLight.forEach(p => {
                const c = mvpCounts[p] || 0;
                lightMvpSum += c;
                if (c > 0 && (!topLightMvp || c > topLightMvp.cnt)) topLightMvp = { name: p, cnt: c };
            });
            const totalMvpOnCourt = darkMvpSum + lightMvpSum;
            if (totalMvpOnCourt >= 2) {
                const dLeadStr = topDarkMvp ? `${shortName(topDarkMvp.name)} (${topDarkMvp.cnt})` : 'brak';
                const lLeadStr = topLightMvp ? `${shortName(topLightMvp.name)} (${topLightMvp.cnt})` : 'brak';
                const mvpPct = Math.round((darkMvpSum / totalMvpOnCourt) * 100);
                facts.push({
                    category: `👑 STARCIE KRÓLÓW MVP`,
                    text: `Na boisku ${pluralizeStatuetki(totalMvpOnCourt)} MVP! Liderzy ekip: ${dLeadStr} vs ${lLeadStr}.`,
                    darkLabel: `${darkLabel}: ${darkMvpSum} MVP`,
                    lightLabel: `${lightLabel}: ${lightMvpSum} MVP`,
                    pct: mvpPct,
                    theme: 'badges'
                });
            }

            // 5. KRYPTONIT (PRAWDZIWA DOMINACJA 1v1: against >= 3, diff >= 2, >= 65% — nigdy remis 2-2!)
            let bestKryptonite = null;
            effectiveDark.forEach(pDark => {
                effectiveLight.forEach(pLight => {
                    const st = h2hStats[pDark]?.[pLight];
                    if (!st || st.against < 3) return;
                    const diff = Math.abs(st.wins - st.losses);
                    const domPct = Math.round((Math.max(st.wins, st.losses) / st.against) * 100);
                    if (diff >= 2 && domPct >= 65) {
                        const severity = diff * 15 + st.against * 3 + domPct * 0.2;
                        if (!bestKryptonite || severity > bestKryptonite.severity) {
                            bestKryptonite = {
                                darkPlayer: pDark,
                                lightPlayer: pLight,
                                darkWins: st.wins,
                                lightWins: st.losses,
                                against: st.against,
                                domPct,
                                severity
                            };
                        }
                    }
                });
            });
            if (bestKryptonite) {
                const isDarkNemesis = bestKryptonite.darkWins > bestKryptonite.lightWins;
                const dShort = shortName(bestKryptonite.darkPlayer);
                const lShort = shortName(bestKryptonite.lightPlayer);
                const nemesis = isDarkNemesis ? dShort : lShort;
                const victim = isDarkNemesis ? lShort : dShort;
                const nemWins = Math.max(bestKryptonite.darkWins, bestKryptonite.lightWins);
                const vicWins = Math.min(bestKryptonite.darkWins, bestKryptonite.lightWins);
                const pct = Math.round((bestKryptonite.darkWins / bestKryptonite.against) * 100);
                facts.push({
                    category: `🥊 KRYPTONIT (1v1)`,
                    text: `Dominacja ${nemesis} vs ${victim}: ${nemWins}–${vicWins} (${bestKryptonite.domPct}%) w ${bestKryptonite.against} bezpośrednich starciach!`,
                    darkLabel: `${dShort}: ${bestKryptonite.darkWins}W`,
                    lightLabel: `${lShort}: ${bestKryptonite.lightWins}W`,
                    pct: pct,
                    theme: 'kryptonite'
                });
            }

            // 6. ZGRANY DUET (TYLKO prawdziwa synergia >= 60% W, sortowane NAJPIERW po skuteczności!)
            let topDuo = null;
            const findBestTeamDuo = (teamArr, teamName) => {
                if (!teamArr || teamArr.length < 2) return;
                for (let i = 0; i < teamArr.length; i++) {
                    for (let j = i + 1; j < teamArr.length; j++) {
                        const pA = teamArr[i];
                        const pB = teamArr[j];
                        const key = pA < pB ? `${pA}|||${pB}` : `${pB}|||${pA}`;
                        const st = duoStats[key];
                        if (st && st.together >= 2) {
                            const winPct = Math.round((st.wins / st.together) * 100);
                            if (winPct < 60) continue;
                            const score = winPct * 10 + Math.min(st.together, 6) * 25 + st.wins * 5;
                            if (!topDuo || score > topDuo.score) {
                                topDuo = { p1: st.p1, p2: st.p2, together: st.together, wins: st.wins, winPct, teamName, score };
                            }
                        }
                    }
                }
            };
            findBestTeamDuo(effectiveDark, darkLabel);
            findBestTeamDuo(effectiveLight, lightLabel);

            if (topDuo) {
                const duoLosses = Math.max(0, topDuo.together - topDuo.wins);
                facts.push({
                    category: `🤝 ZGRANY DUET`,
                    text: `${shortName(topDuo.p1)} & ${shortName(topDuo.p2)} (${topDuo.teamName}) mają razem ${topDuo.wins}/${topDuo.together} wygranych (${topDuo.winPct}%).`,
                    darkLabel: `Wygrane: ${topDuo.wins} (${topDuo.winPct}%)`,
                    lightLabel: `Porażki: ${duoLosses}`,
                    pct: topDuo.winPct,
                    theme: 'duo'
                });
            }

            // 7. SPECJALIŚCI OD AKCJI (Czapa / Gwóźdź / Ryba / Serwis sprzed meczu)
            let darkAwSum = 0, lightAwSum = 0;
            let topSpec = null;
            const catLabels = { block: '🧱 Czapa', spike: '🔨 Gwóźdź', defense: '🐟 Obrona', serve: '🚀 Serwis' };
            const scanAwards = (teamArr, teamKey) => {
                teamArr.forEach(p => {
                    const tot = awardCounts[p] || 0;
                    if (teamKey === 'dark') darkAwSum += tot;
                    else lightAwSum += tot;
                    if (tot > 0) {
                        const bc = awardByCat[p] || {};
                        const bestCatEntry = Object.entries(bc).sort((a, b) => b[1] - a[1])[0];
                        if (!topSpec || tot > topSpec.tot) {
                            topSpec = {
                                name: p,
                                tot,
                                bestCat: bestCatEntry?.[0] || 'spike',
                                bestCatCnt: bestCatEntry?.[1] || tot
                            };
                        }
                    }
                });
            };
            scanAwards(effectiveDark, 'dark');
            scanAwards(effectiveLight, 'light');
            const totalAwOnCourt = darkAwSum + lightAwSum;
            if (totalAwOnCourt >= 2 && topSpec) {
                const awPct = Math.round((darkAwSum / totalAwOnCourt) * 100);
                const topSpecSummary = topSpec.bestCatCnt === topSpec.tot
                    ? `${topSpec.tot}× ${catLabels[topSpec.bestCat]}`
                    : `${pluralizeStatuetki(topSpec.tot)}, m.in. ${topSpec.bestCatCnt}× ${catLabels[topSpec.bestCat]}`;
                facts.push({
                    category: `🏅 SPECJALIŚCI OD AKCJI`,
                    text: `Wyróżnia się ${shortName(topSpec.name)} (${topSpecSummary}).`,
                    darkLabel: `${darkLabel}: ${darkAwSum} 🏅`,
                    lightLabel: `${lightLabel}: ${lightAwSum} 🏅`,
                    pct: awPct,
                    theme: 'badges'
                });
            }

            // 8. MAŁE PUNKTY NA SETA (niezależne od frekwencji + uczciwy pasek z różnicy bilansu!)
            if (darkSetsSum >= 6 && lightSetsSum >= 6 && darkPtPerSet !== null && lightPtPerSet !== null) {
                const fmtPerSet = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
                const diffEdge = darkPtPerSet - lightPtPerSet;
                const honestBarPct = Math.max(14, Math.min(86, Math.round(50 + diffEdge * 12)));
                const leadMsg = Math.abs(diffEdge) < 0.3
                    ? `Prawie identyczny średni bilans małych punktów na seta w obu szóstkach.`
                    : `${diffEdge > 0 ? darkLabel : lightLabel} mają lepszy średni bilans małych pkt/set.`;
                facts.push({
                    category: `💥 MAŁE PUNKTY / SET`,
                    text: leadMsg,
                    darkLabel: `${darkLabel}: ${fmtPerSet(darkPtPerSet)} pkt/set`,
                    lightLabel: `${lightLabel}: ${fmtPerSet(lightPtPerSet)} pkt/set`,
                    pct: honestBarPct,
                    theme: 'small_points'
                });
            }

            // 9. MISTRZOWIE TIE-BREAKÓW (obie strony mają gracza z min. 2 TB i min. 1 wygranym TB)
            let bestDarkClutch = null, bestLightClutch = null;
            effectiveDark.forEach(p => {
                const cl = pAdv[p]?.clutch;
                if (cl && cl.clutchTotal >= 2 && cl.clutchWon > 0) {
                    if (!bestDarkClutch || cl.clutchPct > bestDarkClutch.pct || (cl.clutchPct === bestDarkClutch.pct && cl.clutchWon > bestDarkClutch.won)) {
                        bestDarkClutch = { name: p, won: cl.clutchWon, total: cl.clutchTotal, pct: cl.clutchPct };
                    }
                }
            });
            effectiveLight.forEach(p => {
                const cl = pAdv[p]?.clutch;
                if (cl && cl.clutchTotal >= 2 && cl.clutchWon > 0) {
                    if (!bestLightClutch || cl.clutchPct > bestLightClutch.pct || (cl.clutchPct === bestLightClutch.pct && cl.clutchWon > bestLightClutch.won)) {
                        bestLightClutch = { name: p, won: cl.clutchWon, total: cl.clutchTotal, pct: cl.clutchPct };
                    }
                }
            });
            if (bestDarkClutch && bestLightClutch) {
                const dShort = shortName(bestDarkClutch.name);
                const lShort = shortName(bestLightClutch.name);
                const totalPct = bestDarkClutch.pct + bestLightClutch.pct || 1;
                const clutchBarPct = Math.round((bestDarkClutch.pct / totalPct) * 100);
                facts.push({
                    category: `🔥 MISTRZOWIE 5. SETA`,
                    text: `W razie tie-breaka nerwy ze stali mają ${dShort} (${bestDarkClutch.pct}%) i ${lShort} (${bestLightClutch.pct}%).`,
                    darkLabel: `${dShort}: ${bestDarkClutch.won}/${bestDarkClutch.total} TB (${bestDarkClutch.pct}%)`,
                    lightLabel: `${lShort}: ${bestLightClutch.won}/${bestLightClutch.total} TB (${bestLightClutch.pct}%)`,
                    pct: clutchBarPct,
                    theme: 'clutch'
                });
            }

            // 10. DOŚWIADCZENIE NA PARKIECIE (łączne mecze w lidze + ewentualni debiutanci)
            let darkGames = 0, lightGames = 0;
            const debutants = [];
            effectiveDark.forEach(p => {
                const pl = pAdv[p]?.winImpact?.played || 0;
                darkGames += pl;
                if (pl === 0) debutants.push(shortName(p));
            });
            effectiveLight.forEach(p => {
                const pl = pAdv[p]?.winImpact?.played || 0;
                lightGames += pl;
                if (pl === 0) debutants.push(shortName(p));
            });
            if (darkGames + lightGames >= 6) {
                const expPct = Math.round((darkGames / (darkGames + lightGames)) * 100);
                const debNote = debutants.length > 0 && debutants.length <= 2
                    ? ` Debiut: ${debutants.join(', ')}!`
                    : (debutants.length > 2 ? ` Na parkiecie ${debutants.length} debiutantów!` : '');
                const expMsg = Math.abs(darkGames - lightGames) <= 3
                    ? `Zbliżone doświadczenie obu szóstek w lidze.${debNote}`
                    : `Większe ogranie ligowe po stronie ${darkGames > lightGames ? darkLabel : lightLabel}.${debNote}`;
                facts.push({
                    category: `🎯 DOŚWIADCZENIE SKŁADÓW`,
                    text: expMsg,
                    darkLabel: `${darkLabel}: ${pluralizeMatches(darkGames)}`,
                    lightLabel: `${lightLabel}: ${pluralizeMatches(lightGames)}`,
                    pct: expPct,
                    theme: 'season'
                });
            }

            // 11. BILANS KOLORÓW W LIDZE (ściśle przed tym meczem)
            if (totalFinishedMatches >= 2) {
                const tbSuffix = tieBreakMatches === 1
                    ? ''
                    : ((tieBreakMatches % 10 >= 2 && tieBreakMatches % 10 <= 4 && (tieBreakMatches % 100 < 10 || tieBreakMatches % 100 >= 20)) ? 'i' : 'ów');
                const tbNote = tieBreakMatches > 0 ? ` (${tieBreakMatches} tie-break${tbSuffix})` : '';
                facts.push({
                    category: `🏐 BILANS KOLORÓW`,
                    text: `Historia ligi przed tym meczem (${pluralizeMatches(totalFinishedMatches)}${tbNote}): ${darkLabel} vs ${lightLabel}.`,
                    darkLabel: `${darkLabel}: ${darkWinsSeason}W (${seasonDarkPct}%)`,
                    lightLabel: `${lightLabel}: ${lightWinsSeason}W (${100 - seasonDarkPct}%)`,
                    pct: seasonDarkPct,
                    theme: 'season'
                });
            }

            return facts;
        }

        function renderMatchdayFact(dark, light, currentMatch, precomputedOdds = null) {
            const factCat = document.getElementById('matchdayFactCategory');
            const factBadge = document.getElementById('matchdayFactBadge');
            const factText = document.getElementById('matchdayFactText');
            const factVisual = document.getElementById('matchdayFactVisual');
            if (!factText || !factVisual) return;

            const sig = `${currentMatch?.date || ''}|${(dark || []).filter(Boolean).join(',')}|${(light || []).filter(Boolean).join(',')}`;
            if (sig !== lastMatchdayFactsSig) {
                lastMatchdayFactsSig = sig;
                matchdayFactIdx = 0;
            }

            const facts = getMatchdayFactsList(dark, light, currentMatch, precomputedOdds);
            if (!facts || facts.length === 0) return;

            const idx = ((matchdayFactIdx % facts.length) + facts.length) % facts.length;
            const f = facts[idx];

            if (factCat) factCat.textContent = f.category;
            if (factBadge) factBadge.textContent = `${idx + 1} / ${facts.length}`;
            factText.textContent = f.text;

            const rawPct = Number(f.pct);
            const exactPct = Number.isFinite(rawPct) ? Math.max(0, Math.min(100, rawPct)) : 50;
            // 0% i 100% wyświetlamy uczciwie po całości (bez fałszywego paska dla 0); wartości >0 i <100 mają min. 4% widoczności
            const leftPct = (exactPct <= 0) ? 0 : (exactPct >= 100 ? 100 : Math.max(4, Math.min(96, exactPct)));
            const rightPct = 100 - leftPct;

            if (f.theme === 'duo') {
                factVisual.innerHTML = `
                    <div class="matchday-progress-bg h-2 w-full rounded-full overflow-hidden flex bg-slate-800 border border-slate-700/80 shadow-inner">
                        ${leftPct > 0 ? `<div class="matchday-progress-emerald app-progress-fill bg-gradient-to-r from-emerald-500 to-emerald-400 h-full transition-all duration-300" style="width: ${leftPct}%"></div>` : ''}
                        ${rightPct > 0 ? `<div class="matchday-progress-slate app-progress-fill bg-slate-600 h-full transition-all duration-300" style="width: ${rightPct}%"></div>` : ''}
                    </div>
                    <div class="flex justify-between items-center gap-2 text-[10.5px] font-black font-mono mt-1 leading-tight">
                        <span class="matchday-stat-left-emerald text-emerald-400 drop-shadow-sm whitespace-normal break-words">${escapeHtml(f.darkLabel)}</span>
                        <span class="matchday-stat-right-slate text-slate-300 text-right whitespace-normal break-words">${escapeHtml(f.lightLabel)}</span>
                    </div>
                `;
            } else {
                factVisual.innerHTML = `
                    <div class="matchday-progress-bg h-2 w-full rounded-full overflow-hidden flex bg-slate-800 border border-slate-700/80 shadow-inner">
                        ${leftPct > 0 ? `<div class="matchday-progress-sky app-progress-fill bg-gradient-to-r from-sky-500 to-sky-400 h-full transition-all duration-300" style="width: ${leftPct}%"></div>` : ''}
                        ${rightPct > 0 ? `<div class="matchday-progress-amber app-progress-fill bg-gradient-to-r from-amber-400 to-amber-500 h-full transition-all duration-300" style="width: ${rightPct}%"></div>` : ''}
                    </div>
                    <div class="flex justify-between items-center gap-2 text-[10.5px] font-black font-mono mt-1 leading-tight">
                        <span class="matchday-stat-left-sky text-sky-300 drop-shadow-sm whitespace-normal break-words">${escapeHtml(f.darkLabel)}</span>
                        <span class="matchday-stat-right-amber text-amber-300 drop-shadow-sm text-right whitespace-normal break-words">${escapeHtml(f.lightLabel)}</span>
                    </div>
                `;
            }
        }

        function cycleMatchdayStatFact(step = 1) {
            matchdayFactIdx += (Number(step) || 1);
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            const mainSquad = currentMatch ? (typeof getMatchPlayingSquad === 'function' ? getMatchPlayingSquad(currentMatch) : (currentMatch.attendees || []).slice(0, 14)) : [];
            const rawTeams = currentMatch?.teams || { dark: [], light: [] };
            const dark = (rawTeams.dark || []).filter(p => mainSquad.length ? mainSquad.includes(p) : Boolean(p));
            const light = (rawTeams.light || []).filter(p => mainSquad.length ? mainSquad.includes(p) : Boolean(p));
            const oddsObj = resolveMatchdayOddsForSquads(dark, light, currentMatch);
            renderMatchdayFact(dark, light, currentMatch, oddsObj);
        }

        async function swapMatchTeamsColors() {
            if (!isAdmin) {
                showToast("Tylko Organizator może zamieniać kolory drużyn! 🔒");
                return;
            }
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months?.[targetMonth]?.matches?.[targetMatchIndex];
            if (!currentMatch) return;
            if (!(await confirmSquadChangeWithActiveBets(currentMatch, 'Zamiana kolorów drużyn'))) return;

            commitProfileCloudMutation((stateObj) => {
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) return false;
                const teams = ensureMatchTeamsObject(m);
                const tempDark = [...(teams.dark || [])];
                teams.dark = [...(teams.light || [])];
                teams.light = tempDark;

                const isDarkDefault = !teams.darkName || /ciemn/i.test(teams.darkName);
                const isLightDefault = !teams.lightName || /jasn/i.test(teams.lightName);
                if (!isDarkDefault && !isLightDefault) {
                    const tempName = teams.darkName;
                    teams.darkName = teams.lightName;
                    teams.lightName = tempName;
                }
                if (typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(m);
                }
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) return;
                    renderTeamsTab();
                    if (currentActiveTab === 'matches') renderMatchesTab();
                    showToast("Zamieniono kolory drużyn! 🔄");
                }
            });
        }

        function getSeasonMatchNumber(targetMatch) {
            if (!targetMatch || !targetMatch.date) return null;
            const targetYear = String(targetMatch.date).slice(0, 4);
            const sortedMonths = (typeof getSortedMonths === 'function')
                ? getSortedMonths()
                : Object.keys(AppState.months || {});

            let allMatches = [];
            sortedMonths.forEach(mName => {
                const matches = AppState.months[mName]?.matches || [];
                matches.forEach(m => {
                    if (m && m.date && !m.isCancelled && (!targetYear || String(m.date).startsWith(`${targetYear}-`))) {
                        allMatches.push(m);
                    }
                });
            });

            allMatches.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

            const idx = allMatches.findIndex(m => m.date === targetMatch.date);
            return (idx !== -1) ? (idx + 1) : null;
        }

        function formatMatchdayPlayerName(name) {
            if (!name) return { first: "", last: "", isTwoLine: false };
            const clean = String(name).trim();
            const parenMatch = clean.match(/^(.*?)\s*(\(.*?\))$/);
            let mainName = clean;
            let note = '';
            if (parenMatch) {
                mainName = parenMatch[1].trim();
                note = parenMatch[2].trim();
            }
            const parts = mainName.split(/\s+/);
            if (parts.length === 1) {
                if (note) {
                    return { first: parts[0], last: note, isTwoLine: true };
                }
                return { first: parts[0], last: "", isTwoLine: false };
            }
            const firstName = parts[0];
            const lastName = parts.slice(1).join(" ") + (note ? ` ${note}` : '');
            return { first: firstName, last: lastName, isTwoLine: true };
        }

        function renderMatchdayCard(dark, light, currentMatch) {
            const dateEl = document.getElementById('matchdayDateText');
            const numEl = document.getElementById('matchdayMatchNumberText');
            const timeBadgeEl = document.getElementById('matchdayTimeBadge');
            const warmupEl = document.getElementById('matchdayWarmupText');
            const hallAddrEl = document.getElementById('matchdayHallAddress');
            const footerWarmupEl = document.getElementById('matchdayFooterWarmup');
            const darkTitleEl = document.getElementById('matchdayDarkTitle');
            const lightTitleEl = document.getElementById('matchdayLightTitle');
            const darkGrid = document.getElementById('matchdayDarkGrid');
            const lightGrid = document.getElementById('matchdayLightGrid');

            const warmupTime = AppState.settings?.warmupTime || "19:45";
            const startTime = AppState.settings?.startTime || "20:00";
            const gameEndTime = AppState.settings?.gameEndTime || "21:45";
            const hallAddress = (AppState.settings?.hallAddress || "ul. Myśliborska 25").replace(/\s*\(hala\)/i, '');

            if (timeBadgeEl) timeBadgeEl.textContent = `${startTime} – ${gameEndTime}`;
            if (warmupEl) warmupEl.textContent = `Zbiórka ${warmupTime}`;
            if (hallAddrEl) hallAddrEl.textContent = hallAddress;
            if (footerWarmupEl) footerWarmupEl.textContent = `Zbiórka ${warmupTime}`;

            if (dateEl && currentMatch) {
                dateEl.textContent = (typeof formatPolishDateWithDay === 'function' && currentMatch.date)
                    ? formatPolishDateWithDay(currentMatch.date)
                    : (currentMatch.date || "Piątek");
            }
            if (numEl) {
                const seasonNum = getSeasonMatchNumber(currentMatch);
                const displayNum = seasonNum || ((AppState.currentMatchIndex !== undefined) ? AppState.currentMatchIndex + 1 : 1);
                const year = (currentMatch && currentMatch.date) ? currentMatch.date.split('-')[0] : String(new Date().getFullYear());
                numEl.textContent = `Mecz #${displayNum} • Sezon ${year}`;
            }

            const teams = currentMatch ? (currentMatch.teams || {}) : {};
            const darkName = teams.darkName || "DRUŻYNA CIEMNA";
            const lightName = teams.lightName || "DRUŻYNA JASNA";
            if (darkTitleEl) darkTitleEl.textContent = darkName.toUpperCase();
            if (lightTitleEl) lightTitleEl.textContent = lightName.toUpperCase();

            // Render Dark Team Chips (2 kolumny, kompaktowe) - CIEMNE kafelki z białym tekstem
            if (darkGrid) {
                let darkHtml = "";
                const displaySlots = Math.max(6, dark.length);
                for (let i = 0; i < displaySlots; i++) {
                    if (i < dark.length) {
                        const p = dark[i];
                        const isMe = (p === loggedPlayer);
                        const nameInfo = formatMatchdayPlayerName(p);
                        const nameContent = nameInfo.isTwoLine ? `
                            <div class="player-name-container min-w-0 flex-1 flex flex-col justify-center leading-[1.1] py-0.5">
                                <span class="player-first-name font-black text-[11px] leading-[1.1] text-white tracking-tight break-words" title="${escapeHtml(p)}">${escapeHtml(nameInfo.first)}</span>
                                <span class="player-last-name font-bold text-[9px] leading-[1.1] text-sky-200/90 tracking-tight break-words" title="${escapeHtml(p)}">${escapeHtml(nameInfo.last)}</span>
                            </div>
                        ` : `
                            <div class="player-name-container min-w-0 flex-1 flex items-center leading-tight py-0.5">
                                <span class="player-first-name font-black text-[11px] leading-tight text-white tracking-tight break-words" title="${escapeHtml(p)}">${escapeHtml(nameInfo.first)}</span>
                            </div>
                        `;

                        darkHtml += `
                            <div class="player-chip-dark rounded-xl px-2 py-1 min-h-[36px] flex items-center gap-1.5 ${isMe ? 'ring-2 ring-sky-400' : ''}">
                                <div class="player-avatar w-5 h-5 rounded-full flex items-center justify-center text-[8.5px] font-black shrink-0">
                                    ${escapeHtml(getMatchdayInitials(p))}
                                </div>
                                ${nameContent}
                            </div>
                        `;
                    } else {
                        darkHtml += `
                            <div class="player-chip-dark-empty rounded-xl px-2 py-1 min-h-[36px] flex items-center gap-1.5 border border-dashed border-slate-700/60 bg-slate-950/40">
                                <div class="w-5 h-5 rounded-full border border-dashed border-slate-700 flex items-center justify-center text-[8.5px] font-mono text-slate-500 shrink-0">
                                    #${i+1}
                                </div>
                                <span class="text-[10px] italic text-slate-500">Wolne</span>
                            </div>
                        `;
                    }
                }
                darkGrid.innerHTML = darkHtml;
            }

            // Render Light Team Chips (2 kolumny, kompaktowe) - BIAŁE kafelki z ciemnym tekstem
            if (lightGrid) {
                let lightHtml = "";
                const displaySlots = Math.max(6, light.length);
                for (let i = 0; i < displaySlots; i++) {
                    if (i < light.length) {
                        const p = light[i];
                        const isMe = (p === loggedPlayer);
                        const nameInfo = formatMatchdayPlayerName(p);
                        const nameContent = nameInfo.isTwoLine ? `
                            <div class="player-name-container min-w-0 flex-1 flex flex-col justify-center leading-[1.1] py-0.5">
                                <span class="player-first-name font-black text-[11px] leading-[1.1] text-slate-950 tracking-tight break-words" title="${escapeHtml(p)}">${escapeHtml(nameInfo.first)}</span>
                                <span class="player-last-name font-bold text-[9px] leading-[1.1] text-slate-700 tracking-tight break-words" title="${escapeHtml(p)}">${escapeHtml(nameInfo.last)}</span>
                            </div>
                        ` : `
                            <div class="player-name-container min-w-0 flex-1 flex items-center leading-tight py-0.5">
                                <span class="player-first-name font-black text-[11px] leading-tight text-slate-950 tracking-tight break-words" title="${escapeHtml(p)}">${escapeHtml(nameInfo.first)}</span>
                            </div>
                        `;

                        lightHtml += `
                            <div class="player-chip-light rounded-xl px-2 py-1 min-h-[36px] flex items-center gap-1.5 ${isMe ? 'ring-2 ring-sky-500' : ''}">
                                <div class="player-avatar w-5 h-5 rounded-full flex items-center justify-center text-[8.5px] font-black shrink-0">
                                    ${escapeHtml(getMatchdayInitials(p))}
                                </div>
                                ${nameContent}
                            </div>
                        `;
                    } else {
                        lightHtml += `
                            <div class="player-chip-light-empty rounded-xl px-2 py-1 min-h-[36px] flex items-center gap-1.5 border border-dashed border-slate-300 bg-white/70">
                                <div class="w-5 h-5 rounded-full border border-dashed border-slate-400 flex items-center justify-center text-[8.5px] font-mono text-slate-400 shrink-0">
                                    #${i+1}
                                </div>
                                <span class="text-[10px] italic text-slate-400">Wolne</span>
                            </div>
                        `;
                    }
                }
                lightGrid.innerHTML = lightHtml;
            }

            // Wspólny obiekt kursów (1 źródło prawdy dla paska kursów i karty statystyk!)
            const sharedOddsObj = resolveMatchdayOddsForSquads(dark, light, currentMatch);

            // Render Ciekawostka Statystyczna
            renderMatchdayFact(dark, light, currentMatch, sharedOddsObj);

            // Render Kursy i Przycisk Typera na Karcie Meczowej
            const oddsStrip = document.getElementById('matchdayTyperOddsStrip');
            const oddsValues = document.getElementById('matchdayTyperOddsValues');
            if (oddsStrip && oddsValues) {
                if (!currentMatch || currentMatch.isCancelled) {
                    oddsStrip.classList.add('hidden');
                } else {
                    oddsStrip.classList.remove('hidden');
                    if (sharedOddsObj) {
                        const dShortTeam = getMatchdayShortTeamLabel(teams.darkName, 'dark') || 'Ciemni';
                        const lShortTeam = getMatchdayShortTeamLabel(teams.lightName, 'light') || 'Jaśni';
                        oddsValues.innerHTML = `
                            <span class="text-slate-300 whitespace-nowrap">${escapeHtml(dShortTeam)} <strong class="text-white font-mono font-bold">${sharedOddsObj.darkOdds.toFixed(2)}</strong> <span class="text-slate-400 font-normal text-[10px]">(${sharedOddsObj.darkProb || 50}%)</span></span>
                            <span class="text-slate-500 font-bold text-[10px]">vs</span>
                            <span class="text-slate-300 whitespace-nowrap">${escapeHtml(lShortTeam)} <strong class="text-white font-mono font-bold">${sharedOddsObj.lightOdds.toFixed(2)}</strong> <span class="text-slate-400 font-normal text-[10px]">(${sharedOddsObj.lightProb || 50}%)</span></span>
                        `;
                    } else {
                        oddsValues.innerHTML = `<span class="text-slate-400 text-[11px] italic whitespace-normal break-words leading-snug">Ustal składy, aby wyliczyć kursy meczowe</span>`;
                    }
                }
            }
        }

