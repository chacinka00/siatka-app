        // ================= TAB 4: ARCHIVE & RECORDS =================
        let currentArchiveMonthFilter = 'all';

        function setArchiveMonthFilter(filterMonth) {
            currentArchiveMonthFilter = filterMonth;
            renderArchiveTab();
        }

        function parseMatchSetsScore(scoreStr) {
            if (!scoreStr) return null;
            const matchWithSets = scoreStr.match(/^(.*?)\s+(\d+)\s*:\s*(\d+)\s+(.*?)\s*\((.*?)\)$/);
            if (matchWithSets) {
                return {
                    setsA: parseInt(matchWithSets[2].trim(), 10),
                    setsB: parseInt(matchWithSets[3].trim(), 10)
                };
            }
            const matchSimple = scoreStr.match(/\s(\d+)\s*:\s*(\d+)\s/);
            if (matchSimple) {
                return {
                    setsA: parseInt(matchSimple[1], 10),
                    setsB: parseInt(matchSimple[2], 10)
                };
            }
            const bareMatch = scoreStr.split('(')[0].match(/(\d+)\s*:\s*(\d+)/);
            if (bareMatch) {
                return {
                    setsA: parseInt(bareMatch[1], 10),
                    setsB: parseInt(bareMatch[2], 10)
                };
            }
            return null;
        }

        function renderArchiveTab(stateObj = null) {
            const container = document.getElementById('archiveMatchesList');
            if (!container) return;

            const activeState = stateObj || (typeof getHofFilteredState === 'function' ? getHofFilteredState() : AppState);
            const allMatches = [];
            Object.keys(activeState.months || {}).forEach(mName => {
                const matches = activeState.months[mName]?.matches || [];
                matches.forEach((m, idx) => {
                    allMatches.push({ ...m, monthName: mName, originalIndex: idx });
                });
            });

            const todayStr = getLocalDateKey();
            // Spójność z Rankingiem, Profilem i Seriami: archiwum pokazuje wyłącznie faktycznie rozegrane spotkania
            const historyMatches = allMatches.filter(m => isMatchHeld(m, todayStr));
            historyMatches.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

            // Unikalne miesiące w kolejności od najnowszego
            const uniqueMonths = [];
            historyMatches.forEach(m => {
                if (m.monthName && !uniqueMonths.includes(m.monthName)) {
                    uniqueMonths.push(m.monthName);
                }
            });

            if (currentArchiveMonthFilter !== 'all' && !uniqueMonths.includes(currentArchiveMonthFilter)) {
                currentArchiveMonthFilter = 'all';
            }

            const totalMatches = historyMatches.length;
            const filteredMatches = currentArchiveMonthFilter === 'all'
                ? historyMatches
                : historyMatches.filter(m => m.monthName === currentArchiveMonthFilter);

            const isFiltered = (currentArchiveMonthFilter !== 'all');
            const displayMatchesCount = filteredMatches.length;

            let tieBreaksCount = 0;
            let totalSquadAttendees = 0;

            filteredMatches.forEach(m => {
                const squad = getMatchPlayingSquad(m);
                totalSquadAttendees += squad.length;

                const parsed = parseMatchOutcome(m.score);
                if (parsed && ((parsed.sDark === 3 && parsed.sLight === 2) || (parsed.sDark === 2 && parsed.sLight === 3))) {
                    tieBreaksCount++;
                }
            });

            const avgAttendance = displayMatchesCount > 0 ? (totalSquadAttendees / displayMatchesCount).toFixed(1) : '0';
            const tieBreaksPct = displayMatchesCount > 0 ? Math.round((tieBreaksCount / displayMatchesCount) * 100) : 0;

            const totalBadge = document.getElementById('archiveTotalBadge');
            if (totalBadge) {
                totalBadge.innerText = displayMatchesCount > 0 ? pluralizeMatches(displayMatchesCount) : '0 meczów';
            }

            // Bento Grid (3 kafelki bez obcinania na 360px)
            const bentoContainer = document.getElementById('archiveStatsBento');
            if (bentoContainer) {
                bentoContainer.innerHTML = `
                    <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-3 text-center space-y-0.5 shadow-sm">
                        <span class="text-base sm:text-lg block leading-none">🏐</span>
                        <div class="font-mono font-black text-white text-sm sm:text-base leading-tight pt-0.5">${displayMatchesCount}</div>
                        <span class="text-[9px] sm:text-[10px] text-slate-400 font-bold block uppercase tracking-wider leading-tight">${isFiltered ? 'Miesiąc' : 'Mecze'}</span>
                    </div>
                    <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-3 text-center space-y-0.5 shadow-sm" title="${tieBreaksPct}% meczów w wybranym okresie">
                        <span class="text-base sm:text-lg block leading-none">⚔️</span>
                        <div class="font-mono font-black text-amber-300 text-sm sm:text-base leading-tight pt-0.5">${tieBreaksCount} <span class="text-[10px] font-bold text-amber-400/80">(${tieBreaksPct}%)</span></div>
                        <span class="text-[9px] sm:text-[10px] text-slate-400 font-bold block uppercase tracking-wider leading-tight">5. sety</span>
                    </div>
                    <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-3 text-center space-y-0.5 shadow-sm">
                        <span class="text-base sm:text-lg block leading-none">👥</span>
                        <div class="font-mono font-black text-emerald-400 text-sm sm:text-base leading-tight pt-0.5">${avgAttendance}</div>
                        <span class="text-[9px] sm:text-[10px] text-slate-400 font-bold block uppercase tracking-wider leading-tight">Śr. skład</span>
                    </div>
                `;
            }

            // Filtry Miesięcy (Pills z obsługą 2027+)
            const filtersContainer = document.getElementById('archiveMonthFilters');
            if (filtersContainer) {
                const monthPills = [
                    { id: 'all', label: 'Wszystkie', count: totalMatches },
                    ...uniqueMonths.map(mName => ({
                        id: mName,
                        label: getMonthDisplayLabel(mName, activeState),
                        count: historyMatches.filter(m => m.monthName === mName).length
                    }))
                ];

                filtersContainer.innerHTML = monthPills.map(p => {
                    const isActive = (currentArchiveMonthFilter === p.id);
                    return `
                        <button type="button" onclick="setArchiveMonthFilter(${toInlineArgument(p.id)})" class="py-1.5 px-2.5 sm:px-3 rounded-xl text-xs font-bold whitespace-nowrap transition active:scale-95 flex items-center gap-1.5 shrink-0 ${isActive ? 'hof-archive-pill-active bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20' : 'bg-slate-950 hover:bg-slate-900 text-slate-300 hover:text-white border border-slate-800 font-bold'}">
                            <span>${escapeHtml(p.label)}</span>
                            <span class="hof-archive-pill-count text-[10.5px] font-mono font-black px-1.5 py-0.5 rounded-full ${isActive ? 'bg-slate-950 text-emerald-400 shadow-sm' : 'bg-slate-800/90 text-emerald-400 border border-slate-700/80 shadow-sm'}">${p.count}</span>
                        </button>
                    `;
                }).join('');
            }

            if (!historyMatches.length) {
                container.innerHTML = `<div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-6 text-center text-xs text-slate-500 shadow-xl space-y-1.5">
                    <span class="text-2xl block">🏐</span>
                    <strong class="text-slate-300 font-bold block text-sm">Brak rozegranych spotkań</strong>
                    <p class="text-slate-500 text-[11px]">Wyniki i raporty pojawią się tutaj po rozegraniu pierwszych meczów.</p>
                </div>`;
                return;
            }

            if (!filteredMatches.length) {
                container.innerHTML = `<div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-6 text-center text-xs text-slate-500 shadow-xl space-y-1.5">
                    <span class="text-2xl block">📅</span>
                    <strong class="text-slate-300 font-bold block text-sm">Brak spotkań w wybranym miesiącu</strong>
                    <p class="text-slate-500 text-[11px]">Wybierz inny miesiąc lub „Wszystkie”.</p>
                </div>`;
                return;
            }

            container.innerHTML = filteredMatches.map(m => {
                const attendees = getMatchPlayingSquad(m);
                const teams = m.teams || null;
                const isFinished = isMvpVotingFinished(m);
                const votes = m.votes || {};

                const mvpWinners = isFinished ? getMatchMvpWinners(m) : [];
                const wonViaTieBreak = Boolean(isFinished && m.mvpTieBreak && Array.isArray(m.mvpTieBreak.candidates) && m.mvpTieBreak.candidates.length > 1);
                const mvpTally = {};
                const filterVotesBySquad = attendees.length > 0;
                let totalVotes = 0;
                Object.entries(votes).forEach(([voterName, nom]) => {
                    if (filterVotesBySquad && !attendees.includes(voterName)) return;
                    if (!nom) return;
                    mvpTally[nom] = (mvpTally[nom] || 0) + 1;
                    totalVotes++;
                });
                let maxV = 0;
                Object.values(mvpTally).forEach(c => { if (c > maxV) maxV = c; });
                const mvpPct = totalVotes > 0 ? Math.round((maxV / totalVotes) * 100) : 0;

                // Wyróżnienia specjalne (spójne ikony 🧱 🔨 🐟 🚀)
                const specialAwards = isFinished ? getMatchSpecialAwardWinners(m) : null;
                const specialChips = [];
                if (specialAwards) {
                    const catMeta = [
                        { key: 'block', icon: '🧱', label: 'Czapa' },
                        { key: 'spike', icon: '🔨', label: 'Gwóźdź' },
                        { key: 'defense', icon: '🐟', label: 'Obrona' },
                        { key: 'serve', icon: '🚀', label: 'Serwis' }
                    ];
                    catMeta.forEach(c => {
                        const info = specialAwards[c.key];
                        if (info && info.winners && info.winners.length > 0) {
                            const wNames = info.winners.join(' & ');
                            specialChips.push(`
                                <span class="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 max-w-full bg-slate-950/90 border border-slate-800/90 px-2 py-1 rounded-xl text-[10.5px] sm:text-xs text-slate-300 shadow-sm">
                                    <span>${c.icon}</span>
                                    <span class="text-slate-400 font-semibold">${c.label}:</span>
                                    <span class="font-bold text-white whitespace-normal break-words leading-tight">${escapeHtml(wNames)}</span>
                                </span>
                            `);
                        }
                    });
                }

                const darkName = teams?.darkName || "Drużyna Ciemna";
                const lightName = teams?.lightName || "Drużyna Jasna";
                const hasTeams = Boolean(teams && (teams.dark?.length || teams.light?.length));
                const formattedDate = formatPolishDateWithDay(m.date);
                const monthDisplayLabel = getMonthDisplayLabel(m.monthName, activeState);

                let mvpBannerHtml = '';
                if (mvpWinners.length > 0) {
                    mvpBannerHtml = `
                        <div class="match-card-mvp-banner bg-gradient-to-r from-amber-500/15 via-amber-950/30 to-slate-950 border border-amber-500/30 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shadow-sm">
                            <div class="flex items-center gap-2 min-w-0 flex-1">
                                <span class="text-base shrink-0">👑</span>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <span class="text-[9px] text-amber-300 font-black uppercase tracking-wider leading-tight">MVP</span>
                                        ${wonViaTieBreak ? '<span class="text-[8.5px] font-black text-amber-200 bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.2 rounded-full whitespace-nowrap">⚔️ Dogrywka</span>' : ''}
                                    </div>
                                    <span class="text-xs sm:text-sm font-black text-white whitespace-normal break-words block leading-tight mt-0.5">${escapeHtml(mvpWinners.join(' & '))}</span>
                                </div>
                            </div>
                            ${!wonViaTieBreak && maxV > 0 ? `
                                <span class="text-[10px] sm:text-[11px] font-mono font-black text-amber-300 bg-amber-950/90 border border-amber-700/60 px-2 py-0.5 rounded-lg whitespace-nowrap shadow-sm shrink-0">
                                    ${pluralizeVotes(maxV)} <span class="text-amber-400/80 font-bold text-[9px]">(${mvpPct}%)</span>
                                </span>
                            ` : ''}
                        </div>
                    `;
                } else if (totalVotes > 0) {
                    mvpBannerHtml = `
                        <div class="bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs">
                            <span>🔒</span>
                            <span class="text-slate-400 text-[11px]">Głosowanie w toku <strong class="text-amber-300">(${pluralizeVotes(totalVotes)})</strong></span>
                        </div>
                    `;
                }

                return `
                    <div onclick="openArchivedMatchModal(${toInlineArgument(m.date)}, ${toInlineArgument(m.monthName)})" title="Kliknij, aby otworzyć pełny raport meczu" class="bg-slate-900/90 hover:bg-slate-800/70 border border-slate-800/80 hover:border-emerald-500/50 rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-xl transition cursor-pointer active:scale-[0.99] group">
                        
                        <!-- Header: Data & Frekwencja -->
                        <div class="flex items-center justify-between border-b border-slate-800/80 pb-2 gap-2 flex-wrap">
                            <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                                <span class="text-xs font-black text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-xl border border-emerald-800/80 group-hover:border-emerald-500/80 transition flex items-center gap-1.5 shadow-sm">
                                    <span>📅</span>
                                    <span class="whitespace-normal leading-tight">${escapeHtml(formattedDate)}</span>
                                </span>
                                <span class="text-[10px] text-slate-400 font-bold bg-slate-950 px-2 py-0.5 rounded-lg border border-slate-800 shrink-0">
                                    ${escapeHtml(monthDisplayLabel)}
                                </span>
                            </div>
                            <span class="text-[10.5px] font-bold text-slate-400 font-mono bg-slate-950 border border-slate-800 px-2 py-1 rounded-xl flex items-center gap-1 shadow-sm shrink-0">
                                <span>👥</span>
                                <span>${attendees.length}/${getMatchPlayingLimit(m)}</span>
                            </span>
                        </div>

                        <!-- Scoreboard -->
                        <div class="bg-slate-950/90 border border-slate-800/80 p-2.5 sm:p-3 rounded-2xl">
                            ${m.score ? formatScoreHtml(m.score, m) : '<div class="text-xs text-slate-500 py-1 text-center italic">Brak oficjalnego wyniku</div>'}
                        </div>

                        <!-- MVP Banner -->
                        ${mvpBannerHtml}

                        <!-- Special Awards Chips -->
                        ${specialChips.length > 0 ? `
                            <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                                ${specialChips.join('')}
                            </div>
                        ` : ''}

                        <!-- Card Footer -->
                        <div class="flex items-center justify-between text-[11px] pt-1.5 text-slate-400 border-t border-slate-800/70 gap-2">
                            <span class="flex items-center gap-1.5 text-slate-300 min-w-0 flex-1">
                                <span class="shrink-0">📋</span>
                                <span class="whitespace-normal break-words leading-tight">${hasTeams ? `${escapeHtml(darkName)} vs ${escapeHtml(lightName)}` : `Skład (${pluralizePlayers(attendees.length)})`}</span>
                            </span>
                            <span class="text-emerald-400 group-hover:text-emerald-300 font-bold flex items-center gap-1 transition shrink-0 pl-1">
                                <span>Raport</span>
                                <span class="group-hover:translate-x-0.5 transition font-black">➔</span>
                            </span>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function formatPolishDateWithDay(dateStr) {
            if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
            const [year, month, day] = dateStr.split('-').map(Number);
            const d = new Date(year, month - 1, day);
            const days = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
            const months = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
            return `${days[d.getDay()]}, ${day} ${months[month - 1]} ${year}`;
        }

        function closeArchivedMatchModal() {
            const modal = document.getElementById('archivedMatchModal');
            if (modal) modal.classList.add('hidden');
        }

        function openMatchReportInTyper(monthName, dateStr) {
            closeArchivedMatchModal();
            if (monthName && AppState.months?.[monthName]) {
                const idx = (AppState.months[monthName].matches || []).findIndex(m => m && m.date === dateStr);
                if (idx !== -1) {
                    AppState.currentMonth = monthName;
                    AppState.currentMatchIndex = idx;
                    hasUserManuallySelectedMonth = true;
                    hasInitiallySelectedMonth = true;
                    if (typeof renderMonthSelector === 'function') renderMonthSelector();
                    const monthSelect = document.getElementById('monthSelect');
                    if (monthSelect) monthSelect.value = monthName;
                }
            }
            if (typeof currentTyperSubtab !== 'undefined') currentTyperSubtab = 'bet';
            switchTab('typer');
        }

        function openCurrentMatchReportModal() {
            const monthData = AppState.months?.[AppState.currentMonth];
            const currentMatch = monthData?.matches?.[AppState.currentMatchIndex];
            if (!currentMatch) {
                if (typeof showToast === 'function') showToast("Nie wybrano meczu do wyświetlenia raportu!");
                return;
            }
            openArchivedMatchModal(currentMatch.date, AppState.currentMonth);
        }

        function openArchivedMatchModal(dateStr, monthName = null) {
            if (!dateStr) return;
            const modal = document.getElementById('archivedMatchModal');
            const content = document.getElementById('archivedMatchModalContent');
            if (!modal || !content) return;

            let targetMatch = null;
            let targetMonth = monthName;

            if (targetMonth && AppState.months?.[targetMonth]) {
                targetMatch = (AppState.months[targetMonth].matches || []).find(m => m.date === dateStr);
            }
            if (!targetMatch) {
                for (const mName of Object.keys(AppState.months || {})) {
                    const m = (AppState.months[mName]?.matches || []).find(m => m.date === dateStr);
                    if (m) {
                        targetMatch = m;
                        targetMonth = mName;
                        break;
                    }
                }
            }

            if (!targetMatch) {
                showToast("Nie znaleziono szczegółów meczu z dnia " + dateStr);
                return;
            }

            const attendees = (targetMatch.attendees || []);
            const mainSquad = getMatchPlayingSquad(targetMatch);
            const reserves = getMatchPlayingReserves(targetMatch);
            const playingLimit = getMatchPlayingLimit(targetMatch);

            const isFinished = isMvpVotingFinished(targetMatch);
            const votes = targetMatch.votes || {};
            const tally = {};
            const filterVotesBySquad = mainSquad.length > 0;
            let totalVotes = 0;
            Object.entries(votes).forEach(([voterName, nom]) => {
                if (filterVotesBySquad && !mainSquad.includes(voterName)) return;
                if (!nom) return;
                tally[nom] = (tally[nom] || 0) + 1;
                totalVotes++;
            });
            const sortedNominees = Object.entries(tally).sort((a, b) => b[1] - a[1]);
            const maxV = sortedNominees.length > 0 ? sortedNominees[0][1] : 0;
            const mvpWinners = isFinished ? getMatchMvpWinners(targetMatch) : [];
            const mvpWinner = mvpWinners.length === 1 ? mvpWinners[0] : (mvpWinners.length > 1 ? mvpWinners.join(' & ') : null);

            const teams = targetMatch.teams || null;
            const darkName = teams?.darkName || "Drużyna Ciemna";
            const lightName = teams?.lightName || "Drużyna Jasna";
            const canonicalTeams = getCanonicalMatchSquadTeams(targetMatch);
            const darkRoster = canonicalTeams.dark.length ? canonicalTeams.dark : (teams?.dark || []);
            const lightRoster = canonicalTeams.light.length ? canonicalTeams.light : (teams?.light || []);
            const wonViaTieBreak = Boolean(isFinished && targetMatch.mvpTieBreak && Array.isArray(targetMatch.mvpTieBreak.candidates) && targetMatch.mvpTieBreak.candidates.length > 1);

            let darkWon = false;
            let lightWon = false;
            let scoreA = null;
            let scoreB = null;
            let setsPillsHtml = '';

            if (targetMatch.score) {
                const outcome = parseMatchOutcome(targetMatch.score);
                if (outcome) {
                    scoreA = outcome.sDark;
                    scoreB = outcome.sLight;
                    darkWon = outcome.winner === 'dark';
                    lightWon = outcome.winner === 'light';
                }
                const parenMatch = String(targetMatch.score).match(/\((.*?)\)/);
                const setsDetails = parenMatch ? parenMatch[1].trim() : '';
                if (setsDetails) {
                    let sumPtsA = 0;
                    let sumPtsB = 0;
                    let validSetsPts = 0;
                    const pills = setsDetails.split(',').map((s, idx) => {
                        const pts = s.trim().split(':');
                        if (pts.length === 2) {
                            const pA = parseInt(pts[0], 10);
                            const pB = parseInt(pts[1], 10);
                            if (!isNaN(pA) && !isNaN(pB)) {
                                sumPtsA += pA;
                                sumPtsB += pB;
                                validSetsPts++;
                            }
                            const aWonSet = !isNaN(pA) && !isNaN(pB) && pA > pB;
                            const bWonSet = !isNaN(pA) && !isNaN(pB) && pB > pA;
                            return `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono shadow-sm">
                                <span class="text-slate-500 mr-1 text-[8.5px] font-bold">S${idx + 1}</span>
                                <span class="${aWonSet ? 'text-emerald-400 font-black' : 'text-slate-300'}">${escapeHtml(pts[0].trim())}</span>
                                <span class="text-slate-600 mx-0.5">:</span>
                                <span class="${bWonSet ? 'text-emerald-400 font-black' : 'text-slate-300'}">${escapeHtml(pts[1].trim())}</span>
                            </span>`;
                        }
                        return `<span class="inline-block px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-300">${escapeHtml(s.trim())}</span>`;
                    }).join('');
                    const totalPtsPill = validSetsPts > 0
                        ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[10px] font-mono shadow-sm" title="Suma małych punktów">
                            <span class="text-slate-500 mr-1 text-[8.5px] font-bold">∑</span>
                            <span class="${sumPtsA > sumPtsB ? 'text-emerald-400 font-black' : 'text-slate-300'}">${sumPtsA}</span>
                            <span class="text-slate-600 mx-0.5">:</span>
                            <span class="${sumPtsB > sumPtsA ? 'text-emerald-400 font-black' : 'text-slate-300'}">${sumPtsB}</span>
                        </span>`
                        : '';
                    setsPillsHtml = `<div class="flex flex-wrap items-center justify-center gap-1.5 pt-1.5 border-t border-slate-800/60 mt-1">${pills}${totalPtsPill}</div>`;
                }
            }

            let scoreboardHtml = '';
            const matchOdds = (typeof getMatchOdds === 'function') ? getMatchOdds(targetMatch) : { darkProb: 50, lightProb: 50, darkOdds: 1.85, lightOdds: 1.85 };
            const darkOddsFormatted = matchOdds?.darkOdds ? Number(matchOdds.darkOdds).toFixed(2) : '1.85';
            const lightOddsFormatted = matchOdds?.lightOdds ? Number(matchOdds.lightOdds).toFixed(2) : '1.85';
            const darkProbVal = matchOdds?.darkProb !== undefined ? matchOdds.darkProb : 50;
            const lightProbVal = matchOdds?.lightProb !== undefined ? matchOdds.lightProb : 50;

            if (targetMatch.score && scoreA !== null && scoreB !== null) {
                scoreboardHtml = `
                    <div class="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-2.5 shadow-md">
                        <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
                            <div class="text-right min-w-0">
                                <div class="text-[11px] sm:text-sm font-black tracking-tight ${darkWon ? 'text-emerald-400' : 'text-slate-200'} whitespace-normal break-words leading-tight">
                                    ${darkWon ? '🏆&nbsp;' : ''}${escapeHtml(darkName)}
                                </div>
                                <div class="flex items-center justify-end gap-1 mt-1">
                                    <span class="w-2 h-2 rounded-full bg-slate-700 border border-slate-500 shrink-0"></span>
                                    <span class="match-odds-pill inline-flex items-center gap-1 text-[9.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md shadow-sm whitespace-nowrap">
                                        <span class="match-odds-value font-bold text-slate-100">${darkOddsFormatted}</span>
                                        <span class="text-slate-400 text-[8.5px]">(${darkProbVal}%)</span>
                                    </span>
                                </div>
                            </div>
                            <div class="bg-slate-950 border border-slate-700/80 px-2.5 sm:px-3 py-1 rounded-xl font-mono text-sm sm:text-base font-black tracking-wider sm:tracking-widest text-slate-100 shadow-inner shrink-0 text-center min-w-[50px] sm:min-w-[56px] whitespace-nowrap">
                                <span class="${darkWon ? 'text-emerald-400' : 'text-slate-300'}">${scoreA}</span>
                                <span class="text-slate-500 mx-0.5 sm:mx-1">:</span>
                                <span class="${lightWon ? 'text-emerald-400' : 'text-slate-300'}">${scoreB}</span>
                            </div>
                            <div class="text-left min-w-0">
                                <div class="text-[11px] sm:text-sm font-black tracking-tight ${lightWon ? 'text-emerald-400' : 'text-slate-200'} whitespace-normal break-words leading-tight">
                                    ${escapeHtml(lightName)}${lightWon ? '&nbsp;🏆' : ''}
                                </div>
                                <div class="flex items-center justify-start gap-1 mt-1">
                                    <span class="match-odds-pill inline-flex items-center gap-1 text-[9.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md shadow-sm whitespace-nowrap">
                                        <span class="match-odds-value font-bold text-slate-100">${lightOddsFormatted}</span>
                                        <span class="text-slate-400 text-[8.5px]">(${lightProbVal}%)</span>
                                    </span>
                                    <span class="w-2 h-2 rounded-full bg-white border border-slate-400 shadow-sm shrink-0"></span>
                                </div>
                            </div>
                        </div>
                        ${setsPillsHtml}
                    </div>
                `;
            } else if (targetMatch.score) {
                scoreboardHtml = `
                    <div class="bg-slate-950 border border-slate-800 rounded-2xl p-2.5 text-center">
                        <span class="text-xs font-mono font-bold text-amber-300">${escapeHtml(targetMatch.score)}</span>
                    </div>
                `;
            } else {
                scoreboardHtml = `
                    <div class="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-2 text-center text-[11px] text-slate-500 italic">
                        Brak wpisanego oficjalnego wyniku spotkania
                    </div>
                `;
            }

            let mvpHtml = '';
            if (mvpWinners.length > 0) {
                const isExAequo = mvpWinners.length > 1;
                const pct = totalVotes > 0 ? Math.round((maxV / totalVotes) * 100) : 0;
                const winnersListHtml = mvpWinners.map(w => `
                    <div onclick="closeArchivedMatchModal(); openPlayerCardModal(${toInlineArgument(w)});" class="flex items-center gap-1.5 cursor-pointer hover:text-amber-300 transition py-0.5">
                        ${getPlayerAvatarHtml(w, 'sm')}
                        <span class="text-xs sm:text-sm font-black text-white hover:text-amber-300 transition whitespace-normal break-words leading-tight">${formatPlayerNameHtml(w)}</span>
                    </div>
                `).join('<span class="text-amber-400 font-bold px-1 text-xs shrink-0">&</span>');

                mvpHtml = `
                    <div class="match-modal-mvp-banner bg-gradient-to-r from-amber-500/20 via-amber-950/30 to-slate-900 border border-amber-500/50 hover:border-amber-400 rounded-2xl p-2.5 shadow-md">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                            <div class="flex items-center gap-2 min-w-0 flex-wrap">
                                <span class="text-[9px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-1.5 py-0.5 rounded shadow-sm shrink-0">
                                    👑 MVP
                                </span>
                                ${wonViaTieBreak ? '<span class="text-[9px] font-black bg-amber-950/90 text-amber-200 border border-amber-600/60 px-1.5 py-0.5 rounded shadow-sm shrink-0">⚔️ Dogrywka</span>' : ''}
                                <div class="flex items-center gap-1 flex-wrap">
                                    ${winnersListHtml}
                                </div>
                            </div>
                            ${!wonViaTieBreak && maxV > 0 ? `
                                <div class="text-right shrink-0">
                                    <span class="text-xs font-mono font-black text-amber-300 bg-amber-950/80 border border-amber-600/50 px-2 py-0.5 rounded-lg whitespace-nowrap shadow-sm">
                                        ${pluralizeVotes(maxV)} <span class="text-[9.5px] text-amber-400 font-bold">(${pct}%)</span>
                                    </span>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;
            } else if (totalVotes > 0) {
                mvpHtml = `
                    <div class="bg-slate-950/90 border border-slate-800 rounded-2xl p-2 sm:p-2.5 flex items-center gap-2 text-xs">
                        <span class="text-base shrink-0">🔒</span>
                        <div class="min-w-0">
                            <strong class="text-amber-300 text-[11px] block">Głosowanie tajne w toku</strong>
                            <span class="text-[10px] text-slate-400">Oddano ${pluralizeVotes(totalVotes)}. Wyniki zostaną ujawnione po zakończeniu.</span>
                        </div>
                    </div>
                `;
            } else {
                mvpHtml = `
                    <div class="bg-slate-950/60 border border-slate-800/80 rounded-2xl px-2.5 py-1.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span class="flex items-center gap-1 font-semibold text-slate-300">
                            <span>👑</span> MVP spotkania:
                        </span>
                        <span class="text-slate-500 italic text-[10px]">Brak zarejestrowanego głosowania</span>
                    </div>
                `;
            }

            let specialAwardsHtml = '';
            if (isFinished) {
                const aw = getMatchSpecialAwardWinners(targetMatch);
                const catMeta = [
                    { key: 'block', title: 'Czapa Meczu', icon: '🧱' },
                    { key: 'spike', title: 'Gwóźdź Meczu', icon: '🔨' },
                    { key: 'defense', title: 'Obrona Życia', icon: '🐟' },
                    { key: 'serve', title: 'Serwis Turbo', icon: '🚀' }
                ];
                const hasAnySpecial = catMeta.some(c => aw[c.key]?.winners?.length > 0);
                if (hasAnySpecial) {
                    specialAwardsHtml = `
                        <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-2.5 space-y-1.5 text-xs">
                            <div class="flex items-center justify-between">
                                <span class="text-[10px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                                    <span>✨</span> Wyróżnienia Specjalne
                                </span>
                                <span class="text-[9px] text-slate-400 font-medium">Zwycięzcy głosowania</span>
                            </div>
                            <div class="grid grid-cols-2 gap-1.5">
                                ${catMeta.map(c => {
                                    const info = aw[c.key];
                                    const winCount = info.winners.length;
                                    const voteStr = info.maxVotes > 0 ? pluralizeVotes(info.maxVotes) : '';

                                    let winnersHtml = '<div class="text-[10px] text-slate-600 font-normal mt-1 leading-tight">—</div>';
                                    if (winCount === 1) {
                                        winnersHtml = `
                                            <button type="button" onclick="closeArchivedMatchModal(); openPlayerCardModal(${toInlineArgument(info.winners[0])});" class="text-left text-[10.5px] sm:text-[11px] font-black text-white hover:text-emerald-300 mt-1 leading-tight whitespace-normal break-words transition" title="Otwórz profil: ${escapeHtml(info.winners[0])}">
                                                ${escapeHtml(info.winners[0])}
                                            </button>
                                        `;
                                    } else if (winCount > 1) {
                                        winnersHtml = `
                                            <div class="flex flex-col gap-0.5 mt-1">
                                                ${info.winners.map(w => `
                                                    <button type="button" onclick="closeArchivedMatchModal(); openPlayerCardModal(${toInlineArgument(w)});" class="text-left text-[9.5px] sm:text-[10px] font-black text-white hover:text-emerald-300 leading-tight flex items-center gap-1 min-w-0 transition" title="Otwórz profil: ${escapeHtml(w)}">
                                                        <span class="w-1 h-1 rounded-full bg-amber-400 shrink-0"></span>
                                                        <span class="whitespace-normal break-words">${escapeHtml(w)}</span>
                                                    </button>
                                                `).join('')}
                                            </div>
                                        `;
                                    }

                                    return `
                                        <div class="bg-slate-900/90 border border-slate-800/80 p-2 rounded-xl flex flex-col justify-start gap-1 min-h-[46px] shadow-sm">
                                            <div class="flex items-center justify-between gap-1 flex-wrap text-[9px] text-slate-400 font-bold leading-tight">
                                                <span class="whitespace-normal break-words">${c.icon} ${c.title}</span>
                                                ${voteStr ? `<span class="text-amber-400 font-mono shrink-0 whitespace-nowrap text-[8.5px]">${voteStr}</span>` : ''}
                                            </div>
                                            ${winnersHtml}
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }
            }

            let teamsHtml = '';
            if (teams && (darkRoster.length > 0 || lightRoster.length > 0)) {
                const renderTeamRosterCompact = (roster) => {
                    if (!roster.length) return `<div class="text-[10px] text-slate-500 italic py-1 text-center">Brak graczy</div>`;
                    return roster.map(p => {
                        const isPlayerMvp = mvpWinners.includes(p);
                        const isGuest = !AppState.all_players.includes(p);
                        return `
                            <div onclick="closeArchivedMatchModal(); openPlayerCardModal(${toInlineArgument(p)});" title="Dotknij, aby zobaczyć profil gracza" class="flex items-center justify-between gap-1 py-0.5 px-1 rounded-lg hover:bg-slate-800/60 cursor-pointer transition ${isPlayerMvp ? 'bg-amber-950/40 border border-amber-500/40 text-amber-200' : 'text-slate-200'}">
                                <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                    ${getPlayerAvatarHtml(p, 'xs')}
                                    <span class="font-bold text-[10.5px] sm:text-[11px] leading-tight whitespace-normal break-words ${isPlayerMvp ? 'text-amber-300 font-black' : ''}">
                                        ${isPlayerMvp ? '👑 ' : ''}${formatPlayerNameHtml(p)}
                                    </span>
                                </div>
                                ${isGuest ? `<span class="text-[8px] text-slate-500 font-medium shrink-0">(gość)</span>` : ''}
                            </div>
                        `;
                    }).join('');
                };

                teamsHtml = `
                    <div class="grid grid-cols-2 gap-2 pt-0.5">
                        <!-- Drużyna Ciemna -->
                        <div class="bg-slate-950/80 border border-slate-800 rounded-xl p-2 space-y-1 ${darkWon ? 'ring-1 ring-emerald-500/40' : ''}">
                            <div class="flex items-center justify-between border-b border-slate-800/80 pb-1 text-[10.5px] sm:text-[11px] gap-1">
                                <div class="flex items-center gap-1 min-w-0">
                                    <span class="w-2 h-2 rounded-full bg-slate-700 border border-slate-500 shrink-0"></span>
                                    <strong class="font-black tracking-tight text-slate-300 whitespace-normal break-words leading-tight">${escapeHtml(darkName)}</strong>
                                </div>
                                ${darkWon ? `<span class="text-[9px] font-black uppercase text-emerald-400 shrink-0 whitespace-nowrap" title="Zwycięzca">🏆<span class="hidden sm:inline"> WIN</span></span>` : ''}
                            </div>
                            <div class="space-y-0.5">
                                ${renderTeamRosterCompact(darkRoster)}
                            </div>
                        </div>

                        <!-- Drużyna Jasna -->
                        <div class="bg-slate-950/80 border border-slate-800 rounded-xl p-2 space-y-1 ${lightWon ? 'ring-1 ring-emerald-500/40' : ''}">
                            <div class="flex items-center justify-between border-b border-slate-800/80 pb-1 text-[10.5px] sm:text-[11px] gap-1">
                                <div class="flex items-center gap-1 min-w-0">
                                    <span class="w-2 h-2 rounded-full bg-white border border-slate-400 shadow-sm shrink-0"></span>
                                    <strong class="font-black tracking-tight text-slate-300 whitespace-normal break-words leading-tight">${escapeHtml(lightName)}</strong>
                                </div>
                                ${lightWon ? `<span class="text-[9px] font-black uppercase text-emerald-400 shrink-0 whitespace-nowrap" title="Zwycięzca">🏆<span class="hidden sm:inline"> WIN</span></span>` : ''}
                            </div>
                            <div class="space-y-0.5">
                                ${renderTeamRosterCompact(lightRoster)}
                            </div>
                        </div>
                    </div>
                `;
            } else {
                teamsHtml = `
                    <div class="bg-slate-950/80 border border-slate-800 rounded-xl p-2 space-y-1 pt-0.5">
                        <div class="border-b border-slate-800/80 pb-1 text-[11px]">
                            <strong class="font-black text-slate-300">Skład meczu (${pluralizePlayers(mainSquad.length)})</strong>
                        </div>
                        <div class="grid grid-cols-2 gap-1">
                            ${mainSquad.map(p => {
                                const isPlayerMvp = mvpWinners.includes(p);
                                const isGuest = !AppState.all_players.includes(p);
                                return `
                                    <div onclick="closeArchivedMatchModal(); openPlayerCardModal(${toInlineArgument(p)});" class="flex items-center justify-between gap-1 py-0.5 px-1 rounded-lg hover:bg-slate-800/60 cursor-pointer transition ${isPlayerMvp ? 'bg-amber-950/40 border border-amber-500/40 text-amber-200' : 'text-slate-200'}">
                                        <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                            ${getPlayerAvatarHtml(p, 'xs')}
                                            <span class="font-bold text-[10.5px] sm:text-[11px] leading-tight whitespace-normal break-words ${isPlayerMvp ? 'text-amber-300 font-black' : ''}">
                                                ${isPlayerMvp ? '👑 ' : ''}${formatPlayerNameHtml(p)}
                                            </span>
                                        </div>
                                        ${isGuest ? `<span class="text-[8px] text-slate-500 font-medium shrink-0">(gość)</span>` : ''}
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            let typerReportHtml = '';
            if (targetMatch.predictions && Object.keys(targetMatch.predictions).length > 0) {
                const predEntries = Object.entries(targetMatch.predictions);
                const totalPreds = predEntries.length;
                const hasScore = Boolean(targetMatch.score && (scoreA !== null && scoreB !== null));
                const matchWinTeam = darkWon ? 'dark' : (lightWon ? 'light' : null);
                const winnerVoters = predEntries.filter(([_, p]) => (typeof getPredictionWinnerTeam === 'function' ? getPredictionWinnerTeam(p) : p.team) !== null);
                const correctWinners = winnerVoters.filter(([_, p]) => (typeof getPredictionWinnerTeam === 'function' ? getPredictionWinnerTeam(p) : p.team) === matchWinTeam);
                const outcomeSets = (typeof parseMatchOutcome === 'function') ? parseMatchOutcome(targetMatch.score)?.setsStr : null;
                const exactSetsWinners = predEntries.filter(([_, p]) => {
                    if (!outcomeSets) return false;
                    if (Array.isArray(p.items)) {
                        return p.items.some(it => it.type === 'score' && it.id === outcomeSets);
                    }
                    return p.team === matchWinTeam && p.sets === outcomeSets;
                });
                const predLabel = totalPreds === 1 ? 'kupon' : ((totalPreds % 10 >= 2 && totalPreds % 10 <= 4 && (totalPreds % 100 < 10 || totalPreds % 100 >= 20)) ? 'kupony' : 'kuponów');
                const settledSlipsReport = (hasScore && typeof settleTyperSlip === 'function')
                    ? predEntries.map(([_, p]) => settleTyperSlip(p, targetMatch))
                    : [];
                const wonSlipsCount = settledSlipsReport.filter(s => s.status === 'won').length;
                const pendingMvpCount = settledSlipsReport.filter(s => s.status === 'pending_mvp').length;
                const topSlipPts = settledSlipsReport.reduce((best, s) => (s.status === 'won' && Number(s.earnedPoints) > best ? Number(s.earnedPoints) : best), 0);
                const rightBadgeHtml = (hasScore && topSlipPts > 0)
                    ? `<span class="text-[9.5px] font-mono font-bold text-amber-300 shrink-0 whitespace-nowrap bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-800">🏆 ${topSlipPts.toFixed(2)} pkt</span>`
                    : `<span class="text-[9.5px] font-bold text-slate-400 shrink-0 whitespace-nowrap bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-800">Zobacz →</span>`;

                typerReportHtml = `
                    <div onclick="openMatchReportInTyper(${toInlineArgument(targetMonth)}, ${toInlineArgument(targetMatch.date)});" title="Dotknij, aby zobaczyć kupony tego meczu w Typerze" class="match-odds-pill rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] cursor-pointer hover:border-pink-500/50 transition active:scale-[0.99] shadow-sm">
                        <div class="flex items-center gap-1.5 min-w-0">
                            <span class="text-xs shrink-0">🎯</span>
                            <div class="min-w-0 text-slate-300 flex items-center flex-wrap gap-1">
                                <span class="font-bold text-pink-400">Typer:</span>
                                ${hasScore ? `
                                    ${winnerVoters.length > 0 ? `
                                        <span class="text-slate-200">Zwycięzca: <b class="text-emerald-400 font-mono font-bold">${correctWinners.length}/${winnerVoters.length}</b></span>
                                        <span class="text-slate-500 mx-0.5">•</span>
                                    ` : ''}
                                    <span class="text-slate-200">Kupony: <b class="text-emerald-400 font-mono font-bold">${wonSlipsCount}/${totalPreds}</b></span>
                                    ${exactSetsWinners.length > 0 ? `<span class="text-slate-500 mx-0.5">•</span><span class="text-slate-200">Wynik: <b class="text-amber-300 font-mono font-bold">${exactSetsWinners.length}</b></span>` : ''}
                                    ${pendingMvpCount > 0 ? `<span class="text-slate-500 mx-0.5">•</span><span class="text-amber-300 font-bold">⏳ MVP (${pendingMvpCount})</span>` : ''}
                                ` : `
                                    <span class="text-slate-400">Oddano <b class="text-white font-mono">${totalPreds}</b> ${predLabel} • Rozliczenie po meczu</span>
                                `}
                            </div>
                        </div>
                        ${rightBadgeHtml}
                    </div>
                `;
            }

            let reservesHtml = '';
            if (reserves.length > 0) {
                reservesHtml = `
                    <div class="bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span class="font-bold text-slate-500 shrink-0">⏳ Rezerwa:</span>
                        <span class="text-slate-300 whitespace-normal break-words">${reserves.map(escapeHtml).join(', ')}</span>
                    </div>
                `;
            }

            content.innerHTML = `
                <!-- Nagłówek Raportu -->
                <div class="flex items-center justify-between pb-2 border-b border-slate-800/80">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="w-8 h-8 rounded-xl overflow-hidden border border-amber-400/50 bg-slate-950 flex items-center justify-center font-black text-sm shadow-md shrink-0">
                            <img src="assets/logo.jpg?v=2" alt="Logo WLL" class="w-full h-full object-cover" loading="eager" onerror="this.onerror=null; this.outerHTML='<span>🏐</span>';">
                        </span>
                        <div class="min-w-0">
                            <h3 id="archivedMatchModalTitle" class="text-xs sm:text-sm font-black text-white uppercase tracking-wider leading-none">RAPORT MECZOWY</h3>
                            <p class="text-[11px] font-bold text-amber-300 mt-0.5 leading-none">${formatPolishDateWithDay(targetMatch.date)}</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <span class="text-[9.5px] font-bold bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-full shadow-sm">
                            ${mainSquad.length}/${playingLimit} na boisku${reserves.length > 0 ? ` +${reserves.length}` : ''}
                        </span>
                        <button type="button" onclick="closeArchivedMatchModal()" aria-label="Zamknij raport" class="text-white hover:text-rose-400 font-black text-base w-9 h-9 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-90 border border-slate-600/80 flex items-center justify-center transition shrink-0 shadow-lg cursor-pointer -mr-1 -my-1">✕</button>
                    </div>
                </div>

                <!-- Tablica Wyników -->
                ${scoreboardHtml}

                <!-- MVP Spotkania -->
                ${mvpHtml}

                <!-- Wyróżnienia Meczowe (Tylko zwycięzcy nagród) -->
                ${specialAwardsHtml}

                <!-- Podsumowanie Typera (jeśli były typy) -->
                ${typerReportHtml}

                <!-- Składy Drużyn -->
                ${teamsHtml}

                <!-- Rezerwa (jeśli obecna) -->
                ${reservesHtml}

                <!-- Przycisk Zamknij Raport na dole -->
                <div class="pt-1 border-t border-slate-800/80">
                    <button type="button" onclick="closeArchivedMatchModal()" class="w-full bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold py-2.5 rounded-2xl text-xs transition border border-slate-700 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer">
                        <span>✕</span><span>Zamknij</span>
                    </button>
                </div>
            `;

            modal.classList.remove('hidden');
        }

