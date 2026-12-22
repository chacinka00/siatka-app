        // ================= GŁÓWNA FUNKCJA RENDERUJĄCA KARTĘ TYPERA 2.0 =================
        function renderTyperTab() {
            const activeContainer = document.getElementById('typerActiveBettingContainer');
            const pollContainer = document.getElementById('typerCommunityPollContainer');
            const leaderboardContainer = document.getElementById('typerLeaderboardContainer');
            if (!activeContainer || !pollContainer || !leaderboardContainer) return;

            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) {
                currentRenderedTyperMarkets = null;
                activeContainer.innerHTML = `<div class="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center text-slate-400 text-xs">Brak wybranego meczu do typowania.</div>`;
                pollContainer.innerHTML = '';
                leaderboardContainer.innerHTML = '';
                renderTyperSlip();
                return;
            }

            const darkPlayers = (currentMatch.teams?.dark || []).filter(Boolean);
            const lightPlayers = (currentMatch.teams?.light || []).filter(Boolean);
            const hasSquads = (darkPlayers.length > 0 && lightPlayers.length > 0);
            const isCancelled = Boolean(currentMatch.isCancelled);

            const isLocked = isMatchBettingLocked(currentMatch);
            const lockTimeLabel = getMatchBettingLockTimeLabel();
            const outcome = parseMatchOutcome(currentMatch.score);
            const isFinished = Boolean(outcome && outcome.winner);
            const settlementCtx = isFinished ? getMatchSettlementContext(currentMatch) : null;

            // Sonda społeczności — wyłącznie kupony ze wskazaniem zwycięzcy/wyniku/handicapu -1.5 (naprawa Bug #5)
            const predictions = currentMatch.predictions || {};
            const predEntries = Object.entries(predictions);
            const totalPreds = predEntries.length;

            let darkVotes = 0;
            let lightVotes = 0;
            let totalWinnerVotes = 0;

            predEntries.forEach(([_, pBet]) => {
                const team = getPredictionWinnerTeam(pBet);
                if (team === 'dark') {
                    darkVotes++;
                    totalWinnerVotes++;
                } else if (team === 'light') {
                    lightVotes++;
                    totalWinnerVotes++;
                }
            });

            const pctDark = totalWinnerVotes > 0 ? Math.round((darkVotes / totalWinnerVotes) * 100) : 50;
            const pctLight = totalWinnerVotes > 0 ? (100 - pctDark) : 50;

            // Pełny snapshot rynków Typer 2.0 (zamrożone kursy lub świeże przed meczem)
            const matchMarkets = getMatchTyperMarkets(currentMatch);
            currentRenderedTyperMarkets = matchMarkets;

            const oddsObj = matchMarkets?.odds || { darkProb: 50, lightProb: 50, darkOdds: 1.85, lightOdds: 1.85 };
            const darkOddsFormatted = Number(oddsObj.darkOdds || 1.85).toFixed(2);
            const lightOddsFormatted = Number(oddsObj.lightOdds || 1.85).toFixed(2);
            const marketOdds = matchMarkets?.marketOdds || calculateMatchMarketsOdds(darkOddsFormatted, lightOddsFormatted, currentMatch, oddsObj);
            const scoreOdds = marketOdds.scores;
            const setHcp = marketOdds.setHandicap;
            const after2Odds = marketOdds.after2Sets || { draw11: 1.86, lead20: 1.86 };
            const totalPts = marketOdds.totalPoints;
            const tpAlt = totalPts.altLines || {
                low: { key: 'low', label: 'Bezpieczny', line: Number((Number(totalPts.line) - 14).toFixed(1)), under: 3.55, over: 1.26 },
                main: { key: 'main', label: 'Główny', line: Number(totalPts.line), under: Number(totalPts.under), over: Number(totalPts.over) },
                high: { key: 'high', label: 'Ryzykowny', line: Number((Number(totalPts.line) + 14).toFixed(1)), under: 1.26, over: 3.55 }
            };
            const teamPts = marketOdds.teamPoints || {
                dark: { line: 87.5, under: 1.86, over: 1.86 },
                light: { line: 87.5, under: 1.86, over: 1.86 }
            };
            const ptHcp = marketOdds.pointHandicap;
            const set1Pts = marketOdds.set1Points;
            const mvpSquads = matchMarkets?.mvpSquads || { dark: [], light: [] };
            const specialMarkets = matchMarkets?.specialMarkets || [];

            // Ustalenie aktywnego typera
            const allPlayersList = (AppState.all_players || []).slice().sort((a, b) => a.localeCompare(b, 'pl'));
            const voter = loggedPlayer || typerSelectedVoter || '';
            const userBet = (voter && currentMatch.predictions && currentMatch.predictions[voter]) || null;

            // Reset lokalnego koszyka przy zmianie meczu lub przełączeniu na innego gracza (zachowujemy koszyk gościa po wybraniu nazwiska z pustego stanu, jeśli nie ma jeszcze kuponu)
            const currentMatchId = `${AppState.currentMonth}_${AppState.currentMatchIndex}`;
            const matchChanged = (typerLastSyncedMatchId !== currentMatchId);
            const voterChanged = (typerLastSyncedVoter !== null && typerLastSyncedVoter !== voter);
            const switchingFromGuestToFreshVoter = (!matchChanged && typerLastSyncedVoter === '' && Boolean(voter) && !userBet);
            if (matchChanged || (voterChanged && !switchingFromGuestToFreshVoter)) {
                typerIsChanging = false;
                typerBetState = createEmptyTyperBetState();
                typerTotalPointsTier = 'main';
                typerTeamPointsTab = 'dark';
                if (matchChanged && hasSquads && !isLocked && !isCancelled && !userBet && typeof restoreTyperDraftIfValid === 'function') {
                    restoreTyperDraftIfValid(currentMatch);
                }
            }
            typerLastSyncedMatchId = currentMatchId;
            typerLastSyncedVoter = voter;

            // Wstępne rozliczenie kuponów dla zakończonego meczu (spójność statusu ⏳ CZEKA NA MVP z kartą meczu)
            const statusRank = { won: 3, pending_mvp: 2, push: 1, lost: 0, pending_match: 0 };
            const settledList = isFinished
                ? predEntries.map(([pName, pBet]) => ({
                    pName,
                    pBet,
                    settled: settleTyperSlip(pBet, currentMatch, settlementCtx)
                })).sort((a, b) => {
                    const ra = statusRank[a.settled.status] ?? 0;
                    const rb = statusRank[b.settled.status] ?? 0;
                    if (rb !== ra) return rb - ra;
                    if (b.settled.earnedPoints !== a.settled.earnedPoints) return b.settled.earnedPoints - a.settled.earnedPoints;
                    return a.pName.localeCompare(b.pName, 'pl');
                })
                : [];
            const hasPendingMvpSlips = settledList.some(entry => entry.settled.status === 'pending_mvp');

            // Helper do wyświetlania własnego postawionego kuponu (Faza B i Faza C)
            const buildMySlipCardHtml = (bet, canEdit) => {
                const itemsArr = Array.isArray(bet.items) ? bet.items : [];
                const count = itemsArr.length > 0 ? itemsArr.length : 1;
                const isSingle = bet.mode === 'single';
                const isV2Slip = Number(bet.version || 0) >= 2;
                const modeBadgeText = isSingle
                    ? `🛡️ Single (${count})`
                    : (bet.akoBoostApplied ? `🔥 AKO +10% (${count})` : `⚡ AKO (${count})`);
                const modeBadgeCls = isSingle
                    ? 'text-sky-300 bg-sky-950/60 border-sky-800/40'
                    : (bet.akoBoostApplied ? 'text-emerald-300 bg-emerald-950/60 border-emerald-800/40' : 'text-amber-300 bg-amber-950/60 border-amber-800/40');

                const itemsList = itemsArr.length > 0
                    ? itemsArr.map(it => `
                        <div class="flex items-center justify-between gap-2 themed-slip-item p-2 px-2.5 rounded-xl border text-xs">
                            <span class="font-bold text-white whitespace-normal break-words leading-tight min-w-0">${escapeHtml(it.label)}</span>
                            <span class="font-mono text-sky-400 font-black shrink-0 whitespace-nowrap">${it.isSuperkurs ? '🔥 ' : ''}${Number(it.odds || 0).toFixed(2)}</span>
                        </div>
                    `).join('')
                    : `<div class="themed-slip-item p-2 px-2.5 rounded-xl border text-xs font-bold text-white">Zwycięzca: ${bet.team === 'dark' ? 'Ciemni' : 'Jaśni'}${bet.sets ? ` (${escapeHtml(bet.sets)})` : ''}</div>`;

                const isEqualStakeSingle = isSingle && isV2Slip && bet.scoringModel === 'equal_stake_v2';
                const isNetBalanceSingle = isSingle && isV2Slip && !isEqualStakeSingle;
                const metaNotes = [];
                if (isEqualStakeSingle) {
                    metaNotes.push(`🛡️ Stawka 1.00 j. (po ${(1 / count).toFixed(2)} j. / typ)`);
                } else if (isNetBalanceSingle) {
                    metaNotes.push('🛡️ Bilans Single: trafienie +(kurs − 1) • pudło −1.00 pkt (min. 0)');
                }
                if (!isSingle && bet.akoBoostApplied) {
                    metaNotes.push('🔥 AKO Boost +10% aktywny');
                }
                if (!isSingle && Number(bet.correlationFactor || 1) < 1) {
                    metaNotes.push(`⚖️ Korelacja Mecz+MVP: ×${Number(bet.correlationFactor).toFixed(2)}`);
                }

                const payoutNum = Number(bet.totalOdds ?? bet.odds ?? 1.85);
                const payoutVal = (isNetBalanceSingle && payoutNum > 0 ? '+' : '') + payoutNum.toFixed(2);
                const payoutLbl = isNetBalanceSingle
                    ? 'Maks. zysk (100% trafień):'
                    : (isSingle
                        ? 'Maks. wygrana:'
                        : (bet.akoBoostApplied ? 'Wygrana AKO (+10%):' : 'Kurs całkowity AKO:'));

                return `
                    <div class="bg-slate-900/90 border ${canEdit ? 'border-emerald-500/30' : 'border-slate-800/80'} rounded-3xl p-4 sm:p-5 space-y-3 shadow-xl">
                        <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="text-base shrink-0">🎟️</span>
                                <span class="text-xs font-black text-white uppercase tracking-wider leading-tight">${canEdit ? 'Twój Postawiony Kupon' : 'Twój Zarejestrowany Kupon'}</span>
                            </div>
                            <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border shrink-0 whitespace-nowrap ${modeBadgeCls}">
                                ${modeBadgeText}
                            </span>
                        </div>

                        <div class="space-y-1.5">
                            ${itemsList}
                        </div>

                        ${metaNotes.length > 0 ? `
                            <div class="text-[11px] font-bold text-slate-300 bg-slate-950/70 border border-slate-800/80 rounded-xl px-2.5 py-1.5 leading-snug">
                                ${metaNotes.join(' • ')}
                            </div>
                        ` : ''}

                        <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800 text-xs">
                            <span class="text-slate-400 font-bold">${payoutLbl}</span>
                            <span class="font-mono font-black text-amber-400 text-base whitespace-nowrap">${payoutVal} pkt</span>
                        </div>

                        ${canEdit ? `
                            <div class="grid grid-cols-2 gap-2 pt-1">
                                <button type="button" onclick="startTyperChange()" class="w-full py-2.5 px-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black transition active:scale-95 shadow flex items-center justify-center gap-1.5 whitespace-nowrap">
                                    <span>✏️</span><span>Zmień kupon</span>
                                </button>
                                <button type="button" onclick="removeTyperBet(${toInlineArgument(voter)})" class="w-full py-2.5 px-2 bg-slate-950 hover:bg-slate-850 text-rose-400 border border-rose-900/40 rounded-xl text-xs font-bold transition active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap">
                                    <span>✕</span><span>Wycofaj</span>
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
            };

            // ================= 1. RENDEROWANIE STREFY AKTYWNEGO TYPOWANIA =================
            let activeHtml = '';

            const darkName = currentMatch.teams?.darkName || 'Drużyna Ciemna';
            const lightName = currentMatch.teams?.lightName || 'Drużyna Jasna';

            let statusBadgeHtml = '';
            if (isCancelled) {
                statusBadgeHtml = `<span class="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1 shrink-0 whitespace-nowrap"><span>🚫</span><span>ODWOŁANY</span></span>`;
            } else if (!hasSquads) {
                statusBadgeHtml = `<span class="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1 shrink-0 whitespace-nowrap"><span>🎲</span><span>BEZ SKŁADÓW</span></span>`;
            } else if (isFinished && hasPendingMvpSlips) {
                statusBadgeHtml = `<span class="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1 shrink-0 whitespace-nowrap"><span>⏳</span><span>CZEKA NA MVP</span></span>`;
            } else if (isFinished) {
                statusBadgeHtml = `<span class="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1 shrink-0 whitespace-nowrap"><span>🏆</span><span>ROZLICZONY</span></span>`;
            } else if (isLocked) {
                statusBadgeHtml = `<span class="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center gap-1 shrink-0 whitespace-nowrap"><span>🔒</span><span>LIVE (${escapeHtml(lockTimeLabel)})</span></span>`;
            } else {
                statusBadgeHtml = `<span class="text-[10px] font-mono font-black px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shrink-0 whitespace-nowrap animate-pulse"><span>⏰</span><span>DO ${escapeHtml(lockTimeLabel)}</span></span>`;
            }

            const heroCardHtml = `
                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 shadow-xl space-y-3">
                    <div class="flex items-center justify-between gap-2 text-xs">
                        <div class="flex items-center gap-1.5 font-bold text-slate-400 text-[11px] min-w-0">
                            <span class="shrink-0">🏐</span>
                            <span class="whitespace-normal break-words leading-tight">MECZ LIGI • ${escapeHtml(currentMatch.date || '')}</span>
                        </div>
                        ${statusBadgeHtml}
                    </div>

                    <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-2 shadow-inner">
                        <div class="flex-1 min-w-0 text-left">
                            <span class="text-[11px] sm:text-xs font-black text-white block whitespace-normal break-words leading-tight">${escapeHtml(darkName)}</span>
                            <span class="text-[10px] font-mono font-bold text-slate-400 whitespace-nowrap">Kurs ${darkOddsFormatted}</span>
                        </div>
                        <div class="shrink-0 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-center font-mono font-black text-xs text-slate-400">
                            ${isFinished ? `<span class="text-emerald-400 font-extrabold">${outcome.setsStr}</span>` : (isLocked && !isCancelled ? '<span class="text-amber-400 animate-pulse">LIVE</span>' : 'VS')}
                        </div>
                        <div class="flex-1 min-w-0 text-right">
                            <span class="text-[11px] sm:text-xs font-black text-white block whitespace-normal break-words leading-tight">${escapeHtml(lightName)}</span>
                            <span class="text-[10px] font-mono font-bold text-slate-400 whitespace-nowrap">Kurs ${lightOddsFormatted}</span>
                        </div>
                    </div>

                    ${totalWinnerVotes > 0 ? `
                        <div class="space-y-1.5 pt-2 border-t border-slate-800/60">
                            <div class="flex items-center justify-between gap-1 text-[11px] font-bold">
                                <span class="text-slate-300 whitespace-nowrap">Ciemni <span class="text-amber-400 font-mono font-black">${pctDark}%</span> <span class="text-[10px] text-slate-400 font-normal">(${darkVotes})</span></span>
                                <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Sonda</span>
                                <span class="text-slate-300 whitespace-nowrap"><span class="text-[10px] text-slate-400 font-normal">(${lightVotes})</span> <span class="text-sky-400 font-mono font-black">${pctLight}%</span> Jaśni</span>
                            </div>
                            <div class="app-progress-track h-2 w-full bg-slate-900 rounded-full overflow-hidden flex ${pctDark > 0 && pctLight > 0 ? 'gap-0.5' : ''} border border-slate-800 shadow-inner">
                                ${pctDark > 0 ? `<div class="app-progress-fill h-full bg-gradient-to-r from-slate-600 to-indigo-600 ${pctLight > 0 ? 'rounded-l-full' : 'rounded-full'} transition-all duration-500" style="width: ${pctDark}%"></div>` : ''}
                                ${pctLight > 0 ? `<div class="app-progress-fill h-full bg-gradient-to-r from-sky-500 to-cyan-400 ${pctDark > 0 ? 'rounded-r-full' : 'rounded-full'} transition-all duration-500" style="width: ${pctLight}%"></div>` : ''}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;

            if (isCancelled) {
                const cancelReason = String(currentMatch.cancelReason || '').trim();
                activeHtml = `
                    ${heroCardHtml}
                    <div class="bg-slate-900/90 border border-rose-500/30 rounded-3xl p-5 text-center space-y-2.5 shadow-xl">
                        <span class="text-3xl block">🚫</span>
                        <h3 class="font-black text-sm text-white uppercase tracking-wider">Mecz odwołany${cancelReason ? ` • ${escapeHtml(cancelReason)}` : ''}</h3>
                        <p class="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                            Ten termin został odwołany — typowanie oraz rozliczenia dla tego spotkania są wyłączone.
                        </p>
                    </div>
                `;
            } else if (!hasSquads) {
                // FAZA A: BRAK SKŁADÓW
                activeHtml = `
                    ${heroCardHtml}
                    <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-5 text-center space-y-3 shadow-xl">
                        <div class="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-2xl shadow-sm">
                            🎲
                        </div>
                        <div>
                            <h3 class="font-black text-sm text-white">Czekamy na rozlosowanie składów</h3>
                            <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                                Rynki meczowe, małe punkty, kursy MVP i smaczki otworzą się automatycznie po ustaleniu drużyn.
                            </p>
                        </div>
                        <div class="pt-1">
                            <button type="button" onclick="switchTab('matches')" class="inline-flex items-center gap-1.5 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition active:scale-95 shadow-md">
                                <span>📅 Przejdź do meczu</span>
                                <span>➔</span>
                            </button>
                        </div>
                    </div>
                `;
            } else if (isFinished) {
                // FAZA D: MECZ ZAKOŃCZONY — DWUETAPOWE ROZLICZENIE (WYNIK + MVP)
                const mvpDone = Boolean(settlementCtx?.mvpFinished);
                const mvpWinners = settlementCtx?.mvpWinners || [];
                const mvpLabel = mvpDone
                    ? (mvpWinners.length > 0 ? mvpWinners.join(', ') : 'Brak głosów')
                    : 'Trwa głosowanie';

                const matchFactPills = [];
                if (settlementCtx?.setsList?.length > 0) {
                    matchFactPills.push(`<span class="text-[11px] font-mono font-bold text-sky-300 bg-sky-950/60 px-2.5 py-1 rounded-xl border border-sky-800/40 whitespace-nowrap">🔢 ${settlementCtx.totalPoints} pkt (${settlementCtx.darkPoints}:${settlementCtx.lightPoints})</span>`);
                }
                matchFactPills.push(`<span class="text-[11px] font-mono font-bold ${mvpDone ? 'text-purple-300 bg-purple-950/60 border-purple-800/40' : 'text-amber-300 bg-amber-950/60 border-amber-800/40'} px-2.5 py-1 rounded-xl border whitespace-normal break-words">👑 MVP: ${escapeHtml(mvpLabel)}</span>`);
                if (settlementCtx?.hasDeuce) {
                    matchFactPills.push(`<span class="text-[11px] font-bold text-amber-300 bg-amber-950/50 px-2.5 py-1 rounded-xl border border-amber-800/40 whitespace-nowrap">⚡ Przewagi</span>`);
                }
                if (settlementCtx?.isComeback) {
                    matchFactPills.push(`<span class="text-[11px] font-bold text-emerald-300 bg-emerald-950/50 px-2.5 py-1 rounded-xl border border-emerald-800/40 whitespace-nowrap">🔄 Łamak</span>`);
                }

                const isFullySettled = !hasPendingMvpSlips;

                activeHtml = `
                    ${heroCardHtml}
                    <div class="bg-gradient-to-r ${isFullySettled ? 'from-emerald-950/60 to-slate-900 border-emerald-500/40' : 'from-amber-950/50 to-slate-900 border-amber-500/40'} border rounded-3xl p-4 sm:p-5 space-y-3 shadow-xl">
                        <div class="flex items-center justify-between gap-2 pb-2 border-b ${isFullySettled ? 'border-emerald-900/50' : 'border-amber-900/50'}">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="text-xl shrink-0">${isFullySettled ? '🏆' : '⏳'}</span>
                                <div class="min-w-0">
                                    <h3 class="font-black text-sm text-white uppercase tracking-wider leading-tight">${isFullySettled ? 'Mecz Rozliczony' : 'Rozliczenie Częściowe'}</h3>
                                    <p class="text-[11px] ${isFullySettled ? 'text-emerald-400' : 'text-amber-300'} font-bold leading-snug">Wynik: ${outcome.setsStr} (${escapeHtml(outcome.winner === 'dark' ? darkName : lightName)})</p>
                                </div>
                            </div>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                            ${matchFactPills.join('')}
                        </div>
                        <p class="text-xs text-slate-300 leading-relaxed">
                            ${isFullySettled
                                ? (totalPreds > 0 ? 'Wszystkie kupony zostały podliczone i dopisane do tabeli sezonowej Typera.' : 'Spotkanie zakończone — brak postawionych kuponów na ten mecz.')
                                : 'Typy boiskowe są już rozliczone. Zakłady na MVP, Nagrody i H2H czekają na zamknięcie ankiety — żaden kupon nie przepada.'}
                        </p>
                    </div>
                `;
            } else if (isLocked) {
                // FAZA C: MECZ W TOKU — KUPONY TAJNE DO WYNIKU
                const guestNeedsPinLocked = Boolean(!loggedPlayer && !isAdmin && voter && AppState.player_pins?.[voter]);
                const myBetHtml = userBet
                    ? (guestNeedsPinLocked
                        ? `
                            <div class="bg-slate-900/90 border border-amber-500/30 rounded-3xl p-4 text-center space-y-2 shadow-xl">
                                <div class="text-xs font-bold text-amber-300">🔐 Kupon gracza ${escapeHtml(voter)} jest zabezpieczony kodem PIN</div>
                                <button type="button" onclick="openWelcomeGateModal()" class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition active:scale-95">Zaloguj się, aby podejrzeć</button>
                            </div>
                        `
                        : buildMySlipCardHtml(userBet, false))
                    : '';

                activeHtml = `
                    ${heroCardHtml}
                    <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-5 text-center space-y-2.5 shadow-xl">
                        <div class="w-11 h-11 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-xl">
                            🔒
                        </div>
                        <div>
                            <h3 class="font-black text-sm text-white uppercase tracking-wider">Typowanie zamknięte (${escapeHtml(lockTimeLabel)})</h3>
                            <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                                Kupony graczy są tajne na czas meczu i odkryją się od razu po wpisaniu wyniku spotkania.
                            </p>
                        </div>
                    </div>
                    ${myBetHtml}
                `;
            } else {
                // FAZA B: TYPOWANIE OTWARTE (STS / BETCLIC 2.0)
                const guestNeedsPinForVoter = Boolean(!loggedPlayer && !isAdmin && voter && AppState.player_pins?.[voter]);
                let voterSelectorHtml = '';
                if (!loggedPlayer) {
                    voterSelectorHtml = `
                        <div class="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-3 space-y-2">
                            <div class="flex items-center justify-between gap-2 text-xs">
                                <label for="typerVoterSelect" class="font-bold text-slate-300 flex items-center gap-1.5">
                                    <span>👤</span><span>Kto typuje?</span>
                                </label>
                                ${voter ? `<span class="text-[10px] text-emerald-400 font-mono font-bold whitespace-normal break-words text-right">${escapeHtml(voter)}</span>` : ''}
                            </div>
                            <div class="relative">
                                <select id="typerVoterSelect" onchange="onTyperVoterChanged(this.value)" class="w-full min-w-0 themed-select border font-bold text-[13px] sm:text-xs rounded-xl pl-3 pr-9 py-2.5 appearance-none focus:outline-none focus:border-sky-500 cursor-pointer shadow-sm">
                                    <option value="">-- Wybierz swoje nazwisko --</option>
                                    ${allPlayersList.map(p => `
                                        <option value="${escapeHtml(p)}" ${p === voter ? 'selected' : ''}>${escapeHtml(p)}</option>
                                    `).join('')}
                                </select>
                                <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 text-xs">
                                    ▼
                                </div>
                            </div>
                            ${guestNeedsPinForVoter ? `
                                <div class="p-2.5 bg-slate-950/90 border border-amber-500/40 rounded-xl space-y-2">
                                    <label for="typerGuestPinInput" class="block text-[11px] text-amber-300 font-semibold leading-snug">
                                        🔐 Profil ${escapeHtml(voter)} ma PIN — wpisz 4–6 cyfr:
                                    </label>
                                    <div class="flex items-center gap-2">
                                        <input type="password" id="typerGuestPinInput" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="••••" onkeydown="if(event.key==='Enter'){event.preventDefault();unlockTyperGuestWithPin();}" class="flex-1 min-w-0 bg-slate-900 border border-amber-500/60 rounded-xl px-3 py-2 text-xs text-white text-center tracking-widest font-mono focus:outline-none focus:border-amber-400">
                                        <button type="button" onclick="unlockTyperGuestWithPin()" class="min-h-[40px] px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition active:scale-95 shrink-0 whitespace-nowrap">
                                            Odblokuj 🔓
                                        </button>
                                    </div>
                                    <p id="typerGuestPinError" role="alert" aria-live="assertive" class="hidden text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-800/70 rounded-xl px-2.5 py-1.5 text-center leading-snug"></p>
                                </div>
                            ` : ''}
                        </div>
                    `;
                }

                const userBetViewHtml = (userBet && !typerIsChanging)
                    ? (guestNeedsPinForVoter
                        ? `
                            <div class="bg-slate-900/90 border border-amber-500/40 rounded-3xl p-4 sm:p-5 text-center space-y-2 shadow-xl">
                                <span class="text-2xl block">🔐</span>
                                <div class="text-xs font-black text-amber-300 uppercase tracking-wider">Kupon zabezpieczony PIN-em</div>
                                <p class="text-xs text-slate-400 leading-relaxed">
                                    Gracz <strong class="text-white">${escapeHtml(voter)}</strong> ma już postawiony kupon. Wpisz PIN powyżej i kliknij <strong>Odblokuj</strong>, aby go podejrzeć, zmienić lub wycofać.
                                </p>
                            </div>
                        `
                        : buildMySlipCardHtml(userBet, true))
                    : '';

                let bettingMarketsHtml = '';
                if (!userBet || typerIsChanging) {
                    const tpLineStr = Number(tpAlt[typerTotalPointsTier]?.line ?? totalPts.line).toFixed(1);
                    const tpLowLineStr = Number(tpAlt.low.line).toFixed(1);
                    const tpMainLineStr = Number(tpAlt.main.line).toFixed(1);
                    const tpHighLineStr = Number(tpAlt.high.line).toFixed(1);
                    const darkTeamLineStr = Number(teamPts.dark.line).toFixed(1);
                    const lightTeamLineStr = Number(teamPts.light.line).toFixed(1);
                    const s1LineStr = Number(set1Pts.line).toFixed(1);
                    const favTeamLabel = ptHcp.favTeam === 'dark' ? 'Ciemni' : 'Jaśni';
                    const dogTeamLabel = ptHcp.dogTeam === 'dark' ? 'Ciemni' : 'Jaśni';
                    const favLineNum = Number(ptHcp.favLine);
                    const dogLineNum = Number(ptHcp.dogLine);
                    const favLineStr = `${favLineNum > 0 ? '+' : ''}${favLineNum.toFixed(1)}`;
                    const dogLineStr = `${dogLineNum > 0 ? '+' : ''}${dogLineNum.toFixed(1)}`;
                    const favPickId = `${ptHcp.favTeam}_${favLineStr}`;
                    const dogPickId = `${ptHcp.dogTeam}_${dogLineStr}`;

                    bettingMarketsHtml = `
                        <div id="typerOptionsSection" class="space-y-3">
                            ${typerIsChanging ? `
                                <div class="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-2.5 px-3 flex items-center justify-between gap-2 shadow-sm">
                                    <span class="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                                        <span>✏️</span><span>Edycja kuponu</span>
                                    </span>
                                    <button type="button" onclick="cancelTyperChange()" class="text-[11px] font-bold text-slate-300 hover:text-white px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 whitespace-nowrap">
                                        Anuluj
                                    </button>
                                </div>
                            ` : ''}

                            <!-- PASEK KATEGORII RYNKÓW (STS / BETCLIC) -->
                            <div id="typerCategoryBar" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                                <button type="button" id="typerCatPill-all" onclick="setTyperCategory('all')" class="typer-cat-pill typer-cat-pill-active px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-95">
                                    <span>Wszystkie</span>
                                    <span id="typerCatCount-all" class="typer-cat-count hidden text-[10px] font-mono font-black px-1.5 rounded-full">0</span>
                                </button>
                                <button type="button" id="typerCatPill-match" onclick="setTyperCategory('match')" class="typer-cat-pill px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-95">
                                    <span>🏐 Mecz &amp; Sety</span>
                                    <span id="typerCatCount-match" class="typer-cat-count hidden text-[10px] font-mono font-black px-1.5 rounded-full">0</span>
                                </button>
                                <button type="button" id="typerCatPill-points" onclick="setTyperCategory('points')" class="typer-cat-pill px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-95">
                                    <span>🔢 Małe Punkty</span>
                                    <span id="typerCatCount-points" class="typer-cat-count hidden text-[10px] font-mono font-black px-1.5 rounded-full">0</span>
                                </button>
                                <button type="button" id="typerCatPill-mvp" onclick="setTyperCategory('mvp')" class="typer-cat-pill px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-95">
                                    <span>👑 MVP &amp; Nagrody</span>
                                    <span id="typerCatCount-mvp" class="typer-cat-count hidden text-[10px] font-mono font-black px-1.5 rounded-full">0</span>
                                </button>
                                <button type="button" id="typerCatPill-special" onclick="setTyperCategory('special')" class="typer-cat-pill px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-95">
                                    <span>⚡ Smaczki</span>
                                    <span id="typerCatCount-special" class="typer-cat-count hidden text-[10px] font-mono font-black px-1.5 rounded-full">0</span>
                                </button>
                            </div>

                            <!-- ==================== KATEGORIA 1: MECZ & SETY ==================== -->
                            <div class="typer-cat-section space-y-3" data-typer-cat="match">

                                <!-- 1. WYNIK MECZU (Kompaktowa karta z 3 przełącznikami: 1/2 | Wynik | Handicap) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xl">
                                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">🏐 Wynik Meczu</span>
                                        <span class="text-[10px] font-mono text-sky-400 font-bold whitespace-nowrap">1 opcja z 3</span>
                                    </div>

                                    <!-- Przełącznik 1/2 | Wynik | Handicap -->
                                    <div class="typer-seg-wrap grid grid-cols-3 gap-1 p-1 rounded-2xl">
                                        <button type="button" id="typerM1Tab-winner" onclick="setTyperMarket1Tab('winner')" class="typer-seg-btn typer-seg-btn-active py-1.5 px-1 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap">
                                            <span>1 / 2</span>
                                            <span id="typerM1Dot-winner" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span>
                                        </button>
                                        <button type="button" id="typerM1Tab-score" onclick="setTyperMarket1Tab('score')" class="typer-seg-btn py-1.5 px-1 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap">
                                            <span>Wynik</span>
                                            <span id="typerM1Dot-score" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span>
                                        </button>
                                        <button type="button" id="typerM1Tab-set_handicap" onclick="setTyperMarket1Tab('set_handicap')" class="typer-seg-btn py-1.5 px-1 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap">
                                            <span>Handicap</span>
                                            <span id="typerM1Dot-set_handicap" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span>
                                        </button>
                                    </div>

                                    <!-- Panel 1A: Zwycięzca (1/2) -->
                                    <div id="typerM1Panel-winner" class="grid grid-cols-2 gap-2">
                                        <button type="button" onclick="selectTyperWinner('dark', ${darkOddsFormatted})" id="btn-win-dark" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Ciemni</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-sky-400 shrink-0 whitespace-nowrap">${darkOddsFormatted}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperWinner('light', ${lightOddsFormatted})" id="btn-win-light" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Jaśni</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-sky-400 shrink-0 whitespace-nowrap">${lightOddsFormatted}</span>
                                        </button>
                                    </div>

                                    <!-- Panel 1B: Dokładny wynik w setach -->
                                    <div id="typerM1Panel-score" class="hidden grid grid-cols-3 gap-1.5">
                                        <button type="button" onclick="selectTyperScore('3:0', 'dark', ${Number(scoreOdds['3:0']).toFixed(2)})" id="btn-score-3:0" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                            <span class="text-[10.5px] font-bold whitespace-nowrap">Ciemni 3:0</span>
                                            <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(scoreOdds['3:0']).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperScore('3:1', 'dark', ${Number(scoreOdds['3:1']).toFixed(2)})" id="btn-score-3:1" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                            <span class="text-[10.5px] font-bold whitespace-nowrap">Ciemni 3:1</span>
                                            <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(scoreOdds['3:1']).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperScore('3:2', 'dark', ${Number(scoreOdds['3:2']).toFixed(2)})" id="btn-score-3:2" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                            <span class="text-[10.5px] font-bold whitespace-nowrap">Ciemni 3:2</span>
                                            <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(scoreOdds['3:2']).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperScore('0:3', 'light', ${Number(scoreOdds['0:3']).toFixed(2)})" id="btn-score-0:3" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                            <span class="text-[10.5px] font-bold whitespace-nowrap">Jaśni 0:3</span>
                                            <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(scoreOdds['0:3']).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperScore('1:3', 'light', ${Number(scoreOdds['1:3']).toFixed(2)})" id="btn-score-1:3" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                            <span class="text-[10.5px] font-bold whitespace-nowrap">Jaśni 1:3</span>
                                            <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(scoreOdds['1:3']).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperScore('2:3', 'light', ${Number(scoreOdds['2:3']).toFixed(2)})" id="btn-score-2:3" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                            <span class="text-[10.5px] font-bold whitespace-nowrap">Jaśni 2:3</span>
                                            <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(scoreOdds['2:3']).toFixed(2)}</span>
                                        </button>
                                    </div>

                                    <!-- Panel 1C: Handicap setowy (-1.5 / +1.5) -->
                                    <div id="typerM1Panel-set_handicap" class="hidden space-y-2">
                                        <p class="text-[11px] text-slate-400 leading-snug px-0.5">-1.5 = wygrana 3:0 lub 3:1 • +1.5 = ugrane min. 2 sety.</p>
                                        <div class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperSetHandicap('dark', -1.5, ${Number(setHcp.darkMinus15).toFixed(2)})" id="btn-sethcp-dark_-1.5" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Ciemni -1.5</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(setHcp.darkMinus15).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperSetHandicap('light', 1.5, ${Number(setHcp.lightPlus15).toFixed(2)})" id="btn-sethcp-light_+1.5" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Jaśni +1.5</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(setHcp.lightPlus15).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperSetHandicap('light', -1.5, ${Number(setHcp.lightMinus15).toFixed(2)})" id="btn-sethcp-light_-1.5" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Jaśni -1.5</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(setHcp.lightMinus15).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperSetHandicap('dark', 1.5, ${Number(setHcp.darkPlus15).toFixed(2)})" id="btn-sethcp-dark_+1.5" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Ciemni +1.5</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(setHcp.darkPlus15).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <!-- 2. 1. SET — ZWYCIĘZCA -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">1. Set — Zwycięzca</span>
                                        <span class="text-[10px] font-mono font-bold text-emerald-400 whitespace-nowrap" id="set1BadgeText">Niezależny</span>
                                    </div>
                                    <div id="set1BtnGrid" class="grid grid-cols-2 gap-2">
                                        <button type="button" onclick="selectTyperSet1('dark', ${Number(marketOdds.set1.dark).toFixed(2)})" id="btn-set1-dark" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Ciemni</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.set1.dark).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperSet1('light', ${Number(marketOdds.set1.light).toFixed(2)})" id="btn-set1-light" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Jaśni</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.set1.light).toFixed(2)}</span>
                                        </button>
                                    </div>
                                    <p id="set1BlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                </div>

                                <!-- 2B. STAN PO 2 SETACH (1:1 Remis vs 2:0 Prowadzenie) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">⏱️ Stan po 2 setach</span>
                                        <span class="text-[10px] font-mono font-bold text-emerald-400 whitespace-nowrap" id="after2SetsBadgeText">Po 2. secie</span>
                                    </div>
                                    <p class="text-[11px] text-slate-400 leading-snug">2:0 = dowolna drużyna prowadzi 2:0 po dwóch partiach.</p>
                                    <div id="after2SetsBtnGrid" class="grid grid-cols-2 gap-2">
                                        <button type="button" onclick="selectTyperAfter2Sets('1:1', ${Number(after2Odds.draw11).toFixed(2)})" id="btn-after2-1:1" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">1:1 Remis</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(after2Odds.draw11).toFixed(2)}</span>
                                        </button>
                                        <button type="button" onclick="selectTyperAfter2Sets('2:0', ${Number(after2Odds.lead20).toFixed(2)})" id="btn-after2-2:0" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">2:0 Prowadzenie</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(after2Odds.lead20).toFixed(2)}</span>
                                        </button>
                                    </div>
                                    <p id="after2SetsBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                </div>

                                <!-- 3. LICZBA SETÓW (Obie wygrają seta + Tie-break) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xl">
                                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">Liczba Setów</span>
                                        <span class="text-[10px] font-mono text-sky-400 font-bold whitespace-nowrap">Wybierz 1 opcję</span>
                                    </div>

                                    <div class="space-y-1.5">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">Obie wygrają seta (pow. 3.5 seta)</div>
                                        <div id="bothWinSetBtnGrid" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperBothWinSet('yes', ${Number(marketOdds.bothWinSet.yes).toFixed(2)})" id="btn-bothset-yes" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">TAK</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(marketOdds.bothWinSet.yes).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperBothWinSet('no', ${Number(marketOdds.bothWinSet.no).toFixed(2)})" id="btn-bothset-no" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">NIE (3:0)</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.bothWinSet.no).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div class="space-y-1.5 pt-1 border-t border-slate-800/60">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">Tie-break (5. set)</div>
                                        <div id="tbBtnGrid" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperTieBreak('yes', ${Number(marketOdds.tiebreak.yes).toFixed(2)})" id="btn-tb-yes" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">TAK</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(marketOdds.tiebreak.yes).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperTieBreak('no', ${Number(marketOdds.tiebreak.no).toFixed(2)})" id="btn-tb-no" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">NIE</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.tiebreak.no).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>

                                    <p id="setCountBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                </div>
                            </div>

                            <!-- ==================== KATEGORIA 2: MAŁE PUNKTY ==================== -->
                            <div class="typer-cat-section space-y-3" data-typer-cat="points">

                                <!-- 4. SUMA MAŁYCH PUNKTÓW (3 PROGI LINII: BEZPIECZNY / GŁÓWNY / RYZYKOWNY) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">🔢 Suma Małych Punktów</span>
                                        <span id="totalPointsLineBadge" class="text-[10px] font-mono font-bold text-sky-400 whitespace-nowrap">Linia ${tpLineStr}</span>
                                    </div>
                                    <div id="totalPointsBtnWrap" class="space-y-2.5">
                                        <div class="typer-seg-wrap grid grid-cols-3 gap-1 p-1 rounded-2xl">
                                            <button type="button" id="typerTpTab-low" data-line="${tpLowLineStr}" onclick="setTyperTotalPointsTier('low')" class="typer-seg-btn py-1.5 px-1 rounded-xl flex flex-col items-center justify-center leading-tight active:scale-95">
                                                <span class="text-[10px] font-extrabold flex items-center gap-1 whitespace-nowrap"><span>Bezpieczny</span><span id="typerTpDot-low" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span></span>
                                                <span class="text-[11px] font-mono font-black opacity-90 whitespace-nowrap">${tpLowLineStr}</span>
                                            </button>
                                            <button type="button" id="typerTpTab-main" data-line="${tpMainLineStr}" onclick="setTyperTotalPointsTier('main')" class="typer-seg-btn typer-seg-btn-active py-1.5 px-1 rounded-xl flex flex-col items-center justify-center leading-tight active:scale-95">
                                                <span class="text-[10px] font-extrabold flex items-center gap-1 whitespace-nowrap"><span>Główny</span><span id="typerTpDot-main" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span></span>
                                                <span class="text-[11px] font-mono font-black opacity-90 whitespace-nowrap">${tpMainLineStr}</span>
                                            </button>
                                            <button type="button" id="typerTpTab-high" data-line="${tpHighLineStr}" onclick="setTyperTotalPointsTier('high')" class="typer-seg-btn py-1.5 px-1 rounded-xl flex flex-col items-center justify-center leading-tight active:scale-95">
                                                <span class="text-[10px] font-extrabold flex items-center gap-1 whitespace-nowrap"><span>Ryzykowny</span><span id="typerTpDot-high" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span></span>
                                                <span class="text-[11px] font-mono font-black opacity-90 whitespace-nowrap">${tpHighLineStr}</span>
                                            </button>
                                        </div>

                                        <div id="typerTpPanel-low" class="hidden grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperTotalPoints('under', ${tpLowLineStr}, ${Number(tpAlt.low.under).toFixed(2)}, 'low')" id="btn-tpts-low-under" data-line="${tpLowLineStr}" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Poniżej ${tpLowLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(tpAlt.low.under).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperTotalPoints('over', ${tpLowLineStr}, ${Number(tpAlt.low.over).toFixed(2)}, 'low')" id="btn-tpts-low-over" data-line="${tpLowLineStr}" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Powyżej ${tpLowLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(tpAlt.low.over).toFixed(2)}</span>
                                            </button>
                                        </div>

                                        <div id="typerTpPanel-main" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperTotalPoints('under', ${tpMainLineStr}, ${Number(tpAlt.main.under).toFixed(2)}, 'main')" id="btn-tpts-main-under" data-line="${tpMainLineStr}" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Poniżej ${tpMainLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(tpAlt.main.under).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperTotalPoints('over', ${tpMainLineStr}, ${Number(tpAlt.main.over).toFixed(2)}, 'main')" id="btn-tpts-main-over" data-line="${tpMainLineStr}" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Powyżej ${tpMainLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(tpAlt.main.over).toFixed(2)}</span>
                                            </button>
                                        </div>

                                        <div id="typerTpPanel-high" class="hidden grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperTotalPoints('under', ${tpHighLineStr}, ${Number(tpAlt.high.under).toFixed(2)}, 'high')" id="btn-tpts-high-under" data-line="${tpHighLineStr}" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Poniżej ${tpHighLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(tpAlt.high.under).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperTotalPoints('over', ${tpHighLineStr}, ${Number(tpAlt.high.over).toFixed(2)}, 'high')" id="btn-tpts-high-over" data-line="${tpHighLineStr}" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Powyżej ${tpHighLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(tpAlt.high.over).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>
                                    <p id="totalPointsBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                </div>

                                <!-- 4B. MAŁE PUNKTY DRUŻYNY (TEAM TOTAL U/O) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">🎯 Małe Punkty Drużyny</span>
                                        <span class="text-[10px] font-mono font-bold text-sky-400 whitespace-nowrap">1 ekipa</span>
                                    </div>
                                    <div id="teamPointsBtnWrap" class="space-y-2.5">
                                        <div class="typer-seg-wrap grid grid-cols-2 gap-1 p-1 rounded-2xl">
                                            <button type="button" id="typerTeamPtsTab-dark" onclick="setTyperTeamPointsTab('dark')" class="typer-seg-btn typer-seg-btn-active py-1.5 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap">
                                                <span>Ciemni (${darkTeamLineStr})</span>
                                                <span id="typerTeamPtsDot-dark" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span>
                                            </button>
                                            <button type="button" id="typerTeamPtsTab-light" onclick="setTyperTeamPointsTab('light')" class="typer-seg-btn py-1.5 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap">
                                                <span>Jaśni (${lightTeamLineStr})</span>
                                                <span id="typerTeamPtsDot-light" class="hidden w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"></span>
                                            </button>
                                        </div>

                                        <div id="typerTeamPtsPanel-dark" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperTeamPoints('dark', 'under', ${darkTeamLineStr}, ${Number(teamPts.dark.under).toFixed(2)})" id="btn-teampts-dark-under" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Poniżej ${darkTeamLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(teamPts.dark.under).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperTeamPoints('dark', 'over', ${darkTeamLineStr}, ${Number(teamPts.dark.over).toFixed(2)})" id="btn-teampts-dark-over" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Powyżej ${darkTeamLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(teamPts.dark.over).toFixed(2)}</span>
                                            </button>
                                        </div>

                                        <div id="typerTeamPtsPanel-light" class="hidden grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperTeamPoints('light', 'under', ${lightTeamLineStr}, ${Number(teamPts.light.under).toFixed(2)})" id="btn-teampts-light-under" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Poniżej ${lightTeamLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(teamPts.light.under).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperTeamPoints('light', 'over', ${lightTeamLineStr}, ${Number(teamPts.light.over).toFixed(2)})" id="btn-teampts-light-over" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Powyżej ${lightTeamLineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(teamPts.light.over).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>
                                    <p id="teamPointsBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                </div>

                                <!-- 5. HANDICAP MAŁYCH PUNKTÓW -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">⚖️ Handicap Małych Punktów</span>
                                        <span class="text-[10px] font-mono font-bold text-emerald-400 whitespace-nowrap">Suma z setów</span>
                                    </div>
                                    <p class="text-[11px] text-slate-400 leading-snug">Drużyna może przegrać 2:3, a mimo to wygrać małymi punktami.</p>
                                    <div class="grid grid-cols-2 gap-2">
                                        <button type="button"
                                            onclick="selectTyperPointHandicap('${ptHcp.favTeam}', ${favLineNum.toFixed(1)}, ${Number(ptHcp.favOdds).toFixed(2)})"
                                            id="btn-pthcp-fav"
                                            data-pick-id="${favPickId}"
                                            data-pick-team="${ptHcp.favTeam}"
                                            data-pick-line="${favLineNum.toFixed(1)}"
                                            class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">${favTeamLabel} ${favLineStr}</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(ptHcp.favOdds).toFixed(2)}</span>
                                        </button>
                                        <button type="button"
                                            onclick="selectTyperPointHandicap('${ptHcp.dogTeam}', ${dogLineNum.toFixed(1)}, ${Number(ptHcp.dogOdds).toFixed(2)})"
                                            id="btn-pthcp-dog"
                                            data-pick-id="${dogPickId}"
                                            data-pick-team="${ptHcp.dogTeam}"
                                            data-pick-line="${dogLineNum.toFixed(1)}"
                                            class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                            <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">${dogTeamLabel} ${dogLineStr}</span>
                                            <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(ptHcp.dogOdds).toFixed(2)}</span>
                                        </button>
                                    </div>
                                    <p id="pointHandicapBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                </div>

                                <!-- 6. TEMPERATURA SETÓW (1. Set U/O + Przewagi + Pogrom) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xl">
                                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">🌡️ Temperatura Setów</span>
                                        <span class="text-[10px] font-mono text-emerald-400 font-bold whitespace-nowrap">Możesz łączyć</span>
                                    </div>

                                    <div class="space-y-1.5">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">1. Set — Suma punktów (${s1LineStr})</div>
                                        <div id="set1PointsBtnGrid" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperSet1Points('under', ${s1LineStr}, ${Number(set1Pts.under).toFixed(2)})" id="btn-s1pts-under" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Poniżej ${s1LineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(set1Pts.under).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperSet1Points('over', ${s1LineStr}, ${Number(set1Pts.over).toFixed(2)})" id="btn-s1pts-over" class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Powyżej ${s1LineStr}</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(set1Pts.over).toFixed(2)}</span>
                                            </button>
                                        </div>
                                        <p id="set1PointsBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                    </div>

                                    <div class="space-y-1.5 pt-1 border-t border-slate-800/60">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">Gra na przewagi (26:24+ lub TB 16:14+)</div>
                                        <div id="deuceBtnGrid" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperDeuce('yes', ${Number(marketOdds.deuce.yes).toFixed(2)})" id="btn-deuce-yes" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">TAK</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(marketOdds.deuce.yes).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperDeuce('no', ${Number(marketOdds.deuce.no).toFixed(2)})" id="btn-deuce-no" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">NIE</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.deuce.no).toFixed(2)}</span>
                                            </button>
                                        </div>
                                        <p id="deuceBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                    </div>

                                    <div class="space-y-1.5 pt-1 border-t border-slate-800/60">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">Pogrom w secie (różnica ≥ 8 pkt)</div>
                                        <div id="blowoutBtnGrid" class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperBlowout('yes', ${Number(marketOdds.blowout.yes).toFixed(2)})" id="btn-blowout-yes" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">TAK</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(marketOdds.blowout.yes).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperBlowout('no', ${Number(marketOdds.blowout.no).toFixed(2)})" id="btn-blowout-no" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">NIE</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.blowout.no).toFixed(2)}</span>
                                            </button>
                                        </div>
                                        <p id="blowoutBlockedNotice" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                    </div>
                                </div>
                            </div>

                            <!-- ==================== KATEGORIA 3: MVP & NAGRODY ==================== -->
                            <div class="typer-cat-section space-y-3" data-typer-cat="mvp">

                                <!-- 7. KTO ZGARNIE MVP (Gracz LUB Drużyna MVP) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xl">
                                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">👑 MVP Meczu</span>
                                        <span class="text-[10px] font-mono text-purple-400 font-bold whitespace-nowrap">Gracz LUB Drużyna</span>
                                    </div>

                                    <div class="relative">
                                        <select id="mvpSelectBox" onchange="onTyperMvpSelectChanged(this.value)" class="w-full min-w-0 themed-select border font-bold text-[13px] sm:text-xs rounded-2xl pl-3 pr-9 py-3 appearance-none focus:outline-none focus:border-purple-500 cursor-pointer shadow-sm">
                                            <option value="">-- Wybierz konkretnego MVP (opcjonalne) --</option>
                                            <optgroup label="⬛ Drużyna Ciemna (${mvpSquads.dark.length})">
                                                ${mvpSquads.dark.map(p => `<option value="${escapeHtml(p.name)}|${Number(p.odds).toFixed(2)}|dark">${escapeHtml(p.name)} • ${Number(p.odds).toFixed(2)}</option>`).join('')}
                                            </optgroup>
                                            <optgroup label="⬜ Drużyna Jasna (${mvpSquads.light.length})">
                                                ${mvpSquads.light.map(p => `<option value="${escapeHtml(p.name)}|${Number(p.odds).toFixed(2)}|light">${escapeHtml(p.name)} • ${Number(p.odds).toFixed(2)}</option>`).join('')}
                                            </optgroup>
                                        </select>
                                        <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 text-xs">
                                            ▼
                                        </div>
                                    </div>

                                    <div id="selectedMvpCard" class="hidden bg-purple-950/20 border border-purple-500/40 rounded-2xl p-2.5 px-3 flex items-center justify-between gap-2 shadow-sm">
                                        <div class="flex items-center gap-2 min-w-0">
                                            <span class="text-base shrink-0">👑</span>
                                            <div class="min-w-0">
                                                <span class="text-xs font-black text-white block whitespace-normal break-words leading-tight" id="selectedMvpName"></span>
                                                <span class="text-[10px] text-purple-400 font-mono block font-bold" id="selectedMvpOdds"></span>
                                            </div>
                                        </div>
                                        <button type="button" onclick="clearTyperMvp()" class="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-rose-400 text-[11px] font-bold border border-rose-900/40 transition active:scale-95 shrink-0 whitespace-nowrap">
                                            Usuń ✕
                                        </button>
                                    </div>

                                    <div class="space-y-1.5 pt-1 border-t border-slate-800/60">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">LUB Z której drużyny będzie MVP?</div>
                                        <div class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperMvpTeam('dark', ${Number(marketOdds.mvpTeam.dark).toFixed(2)})" id="btn-mvpteam-dark" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Ciemni</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-purple-300 shrink-0 whitespace-nowrap">${Number(marketOdds.mvpTeam.dark).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperMvpTeam('light', ${Number(marketOdds.mvpTeam.light).toFixed(2)})" id="btn-mvpteam-light" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">Jaśni</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-purple-300 shrink-0 whitespace-nowrap">${Number(marketOdds.mvpTeam.light).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <!-- 8. NAGRODY ZA AKCJE (Czapa / Gwóźdź / Ryba / Serwis) -->
                                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xl">
                                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                                        <span class="text-xs font-black uppercase tracking-wider text-white">🏅 Nagrody za Akcje</span>
                                        <span class="text-[10px] font-mono text-amber-400 font-bold whitespace-nowrap">4 statuetki</span>
                                    </div>

                                    <div class="space-y-1.5">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">Podwójna Korona — MVP zgarnie też min. 1 nagrodę za akcję?</div>
                                        <div class="grid grid-cols-2 gap-2">
                                            <button type="button" onclick="selectTyperAwardDoubleCrown('yes', ${Number(marketOdds.doubleCrown.yes).toFixed(2)})" id="btn-dcrown-yes" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">TAK</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border text-emerald-400 shrink-0 whitespace-nowrap">${Number(marketOdds.doubleCrown.yes).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperAwardDoubleCrown('no', ${Number(marketOdds.doubleCrown.no).toFixed(2)})" id="btn-dcrown-no" class="bet-btn p-2 sm:p-2.5 px-2.5 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                <span class="text-xs font-bold leading-tight whitespace-normal break-words min-w-0">NIE</span>
                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap">${Number(marketOdds.doubleCrown.no).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div class="space-y-1.5 pt-1 border-t border-slate-800/60">
                                        <div class="text-[11px] font-bold text-slate-300 px-0.5">Dominacja wyróżnień — kto zbierze więcej statuetek?</div>
                                        <div class="grid grid-cols-3 gap-1.5">
                                            <button type="button" onclick="selectTyperAwardDomination('dark', ${Number(marketOdds.awardDomination.dark).toFixed(2)})" id="btn-awdom-dark" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                                <span class="text-[11px] font-bold whitespace-nowrap">Ciemni</span>
                                                <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(marketOdds.awardDomination.dark).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperAwardDomination('draw', ${Number(marketOdds.awardDomination.draw).toFixed(2)})" id="btn-awdom-draw" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                                <span class="text-[11px] font-bold whitespace-nowrap">Remis</span>
                                                <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(marketOdds.awardDomination.draw).toFixed(2)}</span>
                                            </button>
                                            <button type="button" onclick="selectTyperAwardDomination('light', ${Number(marketOdds.awardDomination.light).toFixed(2)})" id="btn-awdom-light" class="bet-btn p-2 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition-all duration-150">
                                                <span class="text-[11px] font-bold whitespace-nowrap">Jaśni</span>
                                                <span class="odds-badge font-mono font-black text-[11px] px-1.5 py-0.5 rounded-lg border mt-1 whitespace-nowrap shrink-0">${Number(marketOdds.awardDomination.light).toFixed(2)}</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- ==================== KATEGORIA 4: SMACZKI DNIA ==================== -->
                            <div class="typer-cat-section space-y-3" data-typer-cat="special">
                                <div id="marketSpecialSection" class="bg-slate-900/90 border border-indigo-500/30 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xl">
                                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                                        <span class="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                                            <span>⚡</span><span>Hit Kolejki (Smaczki Dnia)</span>
                                        </span>
                                        <span class="text-[10px] font-mono text-indigo-400 font-bold whitespace-nowrap">${specialMarkets.length} ${pluralizeTyperPl(specialMarkets.length, 'niezależny', 'niezależne', 'niezależnych')}</span>
                                    </div>

                                    ${specialMarkets.length === 0 ? `
                                        <div class="p-3 text-center bg-slate-950/60 rounded-2xl border border-slate-800/60 text-xs text-slate-400">
                                            Brak aktywnych smaczków dla tego spotkania.
                                        </div>
                                    ` : `
                                        <div class="space-y-2.5">
                                            ${specialMarkets.map(m => `
                                                <div id="spec-card-${escapeHtml(m.id)}" data-market-id="${escapeHtml(m.id)}" class="bg-slate-950/80 border rounded-2xl p-3 space-y-2 shadow-inner ${m.isSuperkurs ? 'border-amber-500/60 typer-superkurs-card' : 'border-slate-800/80'}">
                                                    <div class="flex items-center justify-between flex-wrap gap-1.5 text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider">
                                                        <span class="whitespace-normal break-words">${escapeHtml(m.category)}</span>
                                                        ${m.isSuperkurs ? `<span class="typer-superkurs-badge text-[9.5px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">🔥 SUPERKURS +${Number(m.superkursPct || 15)}%</span>` : ''}
                                                    </div>
                                                    <div>
                                                        <h4 class="text-xs font-black text-white leading-snug whitespace-normal break-words">${escapeHtml(m.title)}</h4>
                                                        <p class="text-[11px] text-slate-400 mt-0.5 leading-snug whitespace-normal break-words">${escapeHtml(m.desc)}</p>
                                                    </div>
                                                    <div id="spec-grid-${escapeHtml(m.id)}" class="grid grid-cols-2 gap-2 pt-0.5">
                                                        ${(m.options || []).map(opt => `
                                                            <button type="button"
                                                                onclick="selectTyperSpecial(${toInlineArgument(m.id)}, ${toInlineArgument(opt.id)})"
                                                                id="btn-spec-${escapeHtml(m.id)}-${escapeHtml(opt.id)}"
                                                                data-market-id="${escapeHtml(m.id)}"
                                                                data-choice-id="${escapeHtml(opt.id)}"
                                                                class="bet-btn p-2 sm:p-2.5 px-2 sm:px-3 rounded-2xl border flex items-center justify-between gap-1 text-left active:scale-95 transition-all duration-150">
                                                                <span class="text-[11.5px] sm:text-xs font-bold leading-tight whitespace-normal break-words min-w-0">${escapeHtml(opt.label)}</span>
                                                                <span class="odds-badge font-mono font-black text-xs px-2 py-0.5 rounded-xl border shrink-0 whitespace-nowrap ${m.isSuperkurs ? 'typer-superkurs-odds text-center leading-tight' : 'text-indigo-300'}">
                                                                    ${opt.baseOdds ? `<span class="block text-[9px] font-bold line-through opacity-70 leading-none">${Number(opt.baseOdds).toFixed(2)}</span>` : ''}
                                                                    <span>${Number(opt.odds).toFixed(2)}</span>
                                                                </span>
                                                            </button>
                                                        `).join('')}
                                                    </div>
                                                    <p id="spec-notice-${escapeHtml(m.id)}" class="hidden text-[11px] text-amber-400 bg-amber-500/10 p-2 rounded-xl border border-amber-500/30 text-center font-bold leading-snug"></p>
                                                </div>
                                            `).join('')}
                                        </div>
                                    `}
                                </div>
                            </div>

                            <!-- KARTA KUPONU BEZPOŚREDNIO W TREŚCI STRONY -->
                            <div id="typerLiveCouponSection" class="hidden scroll-mt-4 bg-slate-900/95 border border-slate-800/90 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3 transition-all duration-300">
                                <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                                    <div class="flex items-center gap-1.5 min-w-0">
                                        <span class="text-base shrink-0">🎫</span>
                                        <span class="text-xs sm:text-sm font-black uppercase tracking-wider text-white whitespace-normal break-words leading-tight" id="liveCouponTitle">Twój Kupon (0 typów)</span>
                                    </div>
                                    <div class="flex items-center gap-1 bg-slate-950 p-0.5 rounded-xl border border-slate-800 text-[10px] font-bold shrink-0">
                                        <button type="button" onclick="setTyperSlipMode('single')" id="live-btn-mode-single" class="px-2.5 py-1 rounded-lg text-slate-400 transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0">
                                            Single
                                        </button>
                                        <button type="button" onclick="setTyperSlipMode('ako')" id="live-btn-mode-ako" class="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0">
                                            ⚡ AKO
                                        </button>
                                    </div>
                                </div>

                                <div id="liveCouponItemsList" class="space-y-1.5 min-h-[40px] text-xs">
                                </div>

                                <div id="liveCouponBoostInfo" class="hidden text-[11px] font-bold px-3 py-1.5 rounded-xl border leading-snug"></div>

                                <div class="pt-2 border-t border-slate-800/80 space-y-3">
                                    <div class="flex items-center justify-between gap-2 bg-slate-950/80 p-3 rounded-2xl border border-slate-800/70">
                                        <div class="min-w-0">
                                            <div class="text-[10px] font-black uppercase tracking-wider text-slate-400 leading-tight" id="liveCouponOddsLabel">KURS AKO (STAWKA 1.00 J.):</div>
                                            <div class="text-lg sm:text-xl font-mono font-black text-amber-400 leading-tight whitespace-nowrap" id="liveCouponOddsVal">1.00 pkt</div>
                                        </div>
                                        <div class="text-right shrink-0">
                                            <div class="text-[10px] font-bold text-slate-400 whitespace-nowrap">TRYB:</div>
                                            <span id="liveCouponStatusBadge" class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 whitespace-nowrap">Wybierz typy</span>
                                        </div>
                                    </div>

                                    <button type="button" id="btnLiveSubmitSlip" onclick="submitTyperBet()" class="w-full py-3.5 px-3 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-sm rounded-2xl shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
                                        <span>Postaw kupon</span>
                                        <span class="text-base leading-none">➔</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                }

                activeHtml = `
                    ${heroCardHtml}
                    ${voterSelectorHtml}
                    ${userBetViewHtml}
                    ${bettingMarketsHtml}
                `;
            }

            activeContainer.innerHTML = activeHtml;

            // ================= 2. SONDA SPOŁECZNOŚCI & POSTAWIONE KUPONY (JEDNOLITY SILNIK ROZLICZEŃ) =================
            if (isFinished) {
                let cardsHtml = '';
                if (totalPreds === 0) {
                    cardsHtml = '<div class="p-4 text-center text-slate-400 text-xs italic">Nikt nie postawił kuponu na ten mecz.</div>';
                } else {
                    cardsHtml = settledList.map(({ pName, pBet, settled }) => {
                        let itemsPillsHtml = '';
                        if (settled.isLegacyV0) {
                            const isWin = settled.status === 'won';
                            itemsPillsHtml = `
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-normal break-words leading-tight ${isWin ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60' : 'bg-slate-900 text-slate-400 border-slate-800 line-through'}">
                                    <span>${isWin ? '✓' : '✕'}</span>
                                    <span>${pBet.team === 'dark' ? 'Ciemni' : 'Jaśni'}${pBet.sets ? ` (${escapeHtml(pBet.sets)})` : ''}</span>
                                </span>
                            `;
                        } else {
                            itemsPillsHtml = (settled.itemResults || []).map(res => {
                                const it = res.item || {};
                                const origOddsNum = Number(it.odds || 1);
                                const origOdds = origOddsNum.toFixed(2);
                                const netWinStr = Math.max(0, origOddsNum - 1).toFixed(2);
                                if (res.status === 'won') {
                                    const oddsNote = settled.isNetBalanceSingle
                                        ? `${it.isSuperkurs ? '🔥 ' : ''}${origOdds} → +${netWinStr}`
                                        : `${it.isSuperkurs ? '🔥 ' : ''}${origOdds}`;
                                    return `
                                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-normal break-words leading-tight bg-emerald-950/60 text-emerald-400 border-emerald-800/60">
                                            <span class="shrink-0">✓</span>
                                            <span>${escapeHtml(it.label || '')}</span>
                                            <span class="font-mono text-[9.5px] shrink-0">(${oddsNote})</span>
                                        </span>
                                    `;
                                }
                                if (res.status === 'pending') {
                                    return `
                                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-normal break-words leading-tight bg-amber-950/50 text-amber-300 border-amber-700/50">
                                            <span class="shrink-0">⏳</span>
                                            <span>${escapeHtml(it.label || '')}</span>
                                            <span class="font-mono text-[9.5px] shrink-0">(Czeka na MVP)</span>
                                        </span>
                                    `;
                                }
                                if (res.status === 'push') {
                                    const pushNote = settled.isNetBalanceSingle ? 'Zwrot 0.00' : 'Zwrot 1.00';
                                    return `
                                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-normal break-words leading-tight bg-sky-950/50 text-sky-300 border-sky-700/50">
                                            <span class="shrink-0">↩️</span>
                                            <span>${escapeHtml(it.label || '')}</span>
                                            <span class="font-mono text-[9.5px] shrink-0">(${pushNote})</span>
                                        </span>
                                    `;
                                }
                                const lostNote = settled.isNetBalanceSingle
                                    ? `${it.isSuperkurs ? '🔥 ' : ''}${origOdds} • -1.00`
                                    : `${it.isSuperkurs ? '🔥 ' : ''}${origOdds}`;
                                return `
                                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-normal break-words leading-tight bg-slate-900 text-slate-400 border-slate-800 line-through">
                                        <span class="shrink-0">✕</span>
                                        <span>${escapeHtml(it.label || '')}</span>
                                        <span class="font-mono text-[9.5px] shrink-0">(${lostNote})</span>
                                    </span>
                                `;
                            }).join(' ');
                        }

                        const modeChip = settled.mode === 'single'
                            ? `<span class="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-sky-950/60 text-sky-300 border border-sky-800/40 whitespace-nowrap shrink-0">Single</span>`
                            : (settled.akoBoostApplied
                                ? `<span class="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 whitespace-nowrap shrink-0">AKO +10%</span>`
                                : (settled.mode === 'ako'
                                    ? `<span class="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-800/40 whitespace-nowrap shrink-0">AKO</span>`
                                    : ''));

                        const corrChip = settled.correlationApplied
                            ? `<span class="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-800/40 whitespace-nowrap shrink-0" title="Korekta korelacji Mecz + MVP">×0.90</span>`
                            : '';

                        let payoutHtml = '';
                        if (settled.status === 'won') {
                            payoutHtml = `<span class="font-mono text-xs font-black shrink-0 whitespace-nowrap text-emerald-400">+${settled.earnedPoints.toFixed(2)} pkt</span>`;
                        } else if (settled.status === 'pending_mvp') {
                            const partial = (settled.mode === 'single' && !settled.isNetBalanceSingle && settled.earnedPoints > 0) ? `+${settled.earnedPoints.toFixed(2)} + ` : '';
                            payoutHtml = `<span class="font-mono text-[11px] font-black shrink-0 whitespace-nowrap text-amber-300">${partial}⏳ MVP</span>`;
                        } else if (settled.status === 'push') {
                            const pushLabel = settled.earnedPoints > 0 ? `↩️ ${settled.earnedPoints.toFixed(2)} pkt` : '↩️ Zwrot';
                            payoutHtml = `<span class="font-mono text-[11px] font-black shrink-0 whitespace-nowrap text-sky-300">${pushLabel}</span>`;
                        } else {
                            payoutHtml = `<span class="font-mono text-xs font-black shrink-0 whitespace-nowrap text-slate-500">0.00 pkt</span>`;
                        }

                        return `
                            <div class="bg-slate-950/80 border ${settled.status === 'won' ? 'border-emerald-800/50' : (settled.status === 'pending_mvp' ? 'border-amber-700/40' : 'border-slate-800/80')} rounded-2xl p-3 space-y-2">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <button type="button" onclick="openPlayerCardModal(${toInlineArgument(pName)})" class="flex items-center gap-2 min-w-0 text-left hover:opacity-85 transition cursor-pointer">
                                            <span class="shrink-0">${getPlayerAvatarHtml(pName, 'xs')}</span>
                                            <span class="font-bold text-xs text-white whitespace-normal break-words leading-tight underline-offset-2 hover:underline">${escapeHtml(pName)}</span>
                                        </button>
                                        ${modeChip}${corrChip}
                                    </div>
                                    ${payoutHtml}
                                </div>
                                <div class="flex flex-wrap gap-1.5">
                                    ${itemsPillsHtml}
                                </div>
                            </div>
                        `;
                    }).join('');
                }

                pollContainer.innerHTML = `
                    <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
                        <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                            <span class="text-xs font-black text-white uppercase tracking-wider">🎟️ Kupony (${totalPreds})</span>
                            <span class="text-[10px] font-mono ${!hasPendingMvpSlips ? 'text-emerald-400' : 'text-amber-300'} font-bold whitespace-nowrap">
                                ${!hasPendingMvpSlips ? 'Oficjalne Rozliczenie' : '⏳ Czeka na MVP'}
                            </span>
                        </div>
                        <div class="space-y-2">
                            ${cardsHtml}
                        </div>
                    </div>
                `;
            } else {
                let liveVotersListHtml = '';
                if (totalPreds === 0) {
                    liveVotersListHtml = `
                        <div class="p-3 text-center text-slate-400 text-xs italic bg-slate-950/40 rounded-2xl border border-dashed border-slate-800/80">
                            Nikt jeszcze nie postawił kuponu na ten mecz. Bądź pierwszy!&nbsp;🏐
                        </div>
                    `;
                } else {
                    const voterPills = predEntries.map(([pName, pBet]) => {
                        const itemsCount = Array.isArray(pBet.items) ? pBet.items.length : (pBet.team ? 1 : 0);
                        const countStr = itemsCount > 0 ? `${itemsCount} ${pluralizeTyperPl(itemsCount, 'typ', 'typy', 'typów')}` : 'kupon';
                        const modeIcon = pBet.mode === 'single' ? '🛡️' : (pBet.akoBoostApplied ? '🔥' : '⚡');
                        return `
                            <div class="flex items-center justify-between p-2.5 px-3 rounded-2xl bg-slate-950/70 border border-slate-800/80">
                                <button type="button" onclick="openPlayerCardModal(${toInlineArgument(pName)})" class="flex items-center gap-2 min-w-0 pr-2 text-left hover:opacity-85 transition cursor-pointer">
                                    <span class="shrink-0">${getPlayerAvatarHtml(pName, 'xs')}</span>
                                    <span class="text-xs font-bold text-white whitespace-normal break-words leading-tight underline-offset-2 hover:underline">${escapeHtml(pName)}</span>
                                </button>
                                <div class="flex items-center gap-1.5 shrink-0">
                                    <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/40 text-emerald-400 font-bold whitespace-nowrap">
                                        ${modeIcon} ${countStr} 🔒
                                    </span>
                                </div>
                            </div>
                        `;
                    }).join('');

                    liveVotersListHtml = `
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left pt-1">
                            ${voterPills}
                        </div>
                    `;
                }

                let communityWinnerBarHtml = '';
                if (totalWinnerVotes === 0) {
                    communityWinnerBarHtml = `
                        <div class="bg-slate-950/50 border border-slate-800/60 rounded-2xl p-3 text-center text-xs text-slate-400 italic">
                            Brak jeszcze typów na zwycięzcę meczu.&nbsp;🏐
                        </div>
                    `;
                } else {
                    communityWinnerBarHtml = `
                        <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3 sm:p-3.5 space-y-2.5 shadow-inner">
                            <div class="flex items-center justify-between gap-1 text-xs">
                                <div class="flex items-center gap-1 font-bold whitespace-nowrap">
                                    <span class="w-2.5 h-2.5 rounded-full bg-slate-600 border border-slate-400 shrink-0"></span>
                                    <span class="text-white">Ciemni</span>
                                    <span class="font-mono text-sm font-black text-amber-400">${pctDark}%</span>
                                    <span class="text-[10px] text-slate-400 font-normal">(${darkVotes})</span>
                                </div>
                                <div class="flex items-center gap-1 font-bold text-right whitespace-nowrap">
                                    <span class="text-[10px] text-slate-400 font-normal">(${lightVotes})</span>
                                    <span class="font-mono text-sm font-black text-sky-400">${pctLight}%</span>
                                    <span class="text-white">Jaśni</span>
                                    <span class="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-sm shadow-sky-400/50 shrink-0"></span>
                                </div>
                            </div>

                            <div class="app-progress-track h-3 w-full bg-slate-900 rounded-full overflow-hidden flex p-0.5 ${pctDark > 0 && pctLight > 0 ? 'gap-0.5' : ''} border border-slate-800 shadow-inner">
                                ${pctDark > 0 ? `<div class="app-progress-fill h-full bg-gradient-to-r from-slate-700 via-slate-600 to-indigo-600 ${pctLight > 0 ? 'rounded-l-full' : 'rounded-full'} transition-all duration-500" style="width: ${pctDark}%"></div>` : ''}
                                ${pctLight > 0 ? `<div class="app-progress-fill h-full bg-gradient-to-r from-sky-500 via-cyan-400 to-teal-300 ${pctDark > 0 ? 'rounded-r-full' : 'rounded-full'} transition-all duration-500" style="width: ${pctLight}%"></div>` : ''}
                            </div>

                            <div class="flex items-center justify-between gap-2 text-[10px] text-slate-400 font-semibold px-0.5">
                                <span>Faworyt społeczności</span>
                                <span class="font-mono whitespace-nowrap">${totalWinnerVotes} ${pluralizeTyperPl(totalWinnerVotes, 'głos', 'głosy', 'głosów')}</span>
                            </div>
                        </div>
                    `;
                }

                pollContainer.innerHTML = `
                    <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3.5">
                        <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="text-base shrink-0">🎟️</span>
                                <span class="text-xs font-black text-white uppercase tracking-wider">Kupony w grze (${totalPreds})</span>
                            </div>
                            <span class="text-[10px] font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 shrink-0 whitespace-nowrap">
                                Tajne do wyniku 🔒
                            </span>
                        </div>

                        ${communityWinnerBarHtml}

                        ${liveVotersListHtml}

                        <p class="text-[11px] text-slate-400 text-center pt-1 border-t border-slate-800/60">
                            Szczegóły kuponów odkryją się po wpisaniu wyniku meczu.
                        </p>
                    </div>
                `;
            }

            // ================= 3. TABELA SEZONOWA TYPERA (WIELOLETNIA) =================
            const availableTyperYears = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(AppState) : [];
            const activeTyperYear = getTyperActiveYearKey(AppState);
            const typerLbState = (typeof buildFilteredStateForYear === 'function')
                ? buildFilteredStateForYear(activeTyperYear, AppState)
                : AppState;
            const leaderboard = calculateTyperLeaderboard(typerLbState);
            const typerPeriodBadge = activeTyperYear !== 'all'
                ? `Sezon ${activeTyperYear}`
                : (availableTyperYears.length === 1
                    ? `Sezon ${availableTyperYears[0]}`
                    : (availableTyperYears.length >= 2 ? `${availableTyperYears[availableTyperYears.length - 1]}–${availableTyperYears[0]}` : `Sezon ${getCurrentSeasonYear()}`));

            let leaderboardHtml = '';
            const anyPendingInSeason = leaderboard.some(r => r.pendingBets > 0);

            if (leaderboard.length === 0) {
                leaderboardHtml = `
                    <div class="p-6 text-center text-slate-400 text-xs italic bg-slate-950/60 rounded-2xl border border-dashed border-slate-800 space-y-2">
                        <p>Klasyfikacja wystartuje po rozegraniu pierwszych meczów z typami${activeTyperYear !== 'all' ? ` w sezonie ${escapeHtml(activeTyperYear)}` : ''}!&nbsp;🏐</p>
                        ${activeTyperYear !== '2026' && availableTyperYears.includes('2026') ? `
                            <button type="button" onclick="setTyperLeaderboardYearFilter('2026')" class="not-italic inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold text-[11px] transition active:scale-95 cursor-pointer">
                                🏆 Zobacz tabelę 2026 ➔
                            </button>
                        ` : ''}
                    </div>
                `;
            } else {
                let podiumHtml = '';
                if (leaderboard.length >= 1) {
                    const top1 = leaderboard[0];
                    const top2 = leaderboard[1] || null;
                    const top3 = leaderboard[2] || null;

                    podiumHtml = `
                        <div class="grid grid-cols-3 gap-2 pt-2 pb-1">
                            <!-- 2. Miejsce -->
                            ${top2 ? `
                                <button type="button" onclick="openPlayerCardModal(${toInlineArgument(top2.playerName)}, ${toInlineArgument(activeTyperYear)})" class="bg-slate-950/80 hover:border-slate-600 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5 text-center flex flex-col items-center justify-end relative shadow-inner transition active:scale-95 cursor-pointer">
                                    <span class="text-lg mb-1">🥈</span>
                                    <span class="text-[10px] font-black text-slate-400 uppercase">2. Miejsce</span>
                                    <span class="text-xs font-extrabold text-white leading-tight whitespace-normal break-words max-w-full block">${escapeHtml(top2.playerName)}</span>
                                    <span class="font-mono text-xs font-black text-amber-300 mt-0.5 whitespace-nowrap">${top2.totalPoints.toFixed(2)} pkt</span>
                                </button>
                            ` : '<div class="opacity-0"></div>'}

                            <!-- 1. Miejsce -->
                            <button type="button" onclick="openPlayerCardModal(${toInlineArgument(top1.playerName)}, ${toInlineArgument(activeTyperYear)})" class="typer-podium-first bg-gradient-to-b from-amber-500/15 to-slate-950 hover:border-amber-400/70 border border-amber-500/40 rounded-2xl p-2.5 sm:p-3 text-center flex flex-col items-center justify-end relative shadow-lg shadow-amber-500/5 -mt-2 transition active:scale-95 cursor-pointer">
                                <span class="text-2xl mb-1 drop-shadow">👑</span>
                                <span class="text-[10px] font-black text-amber-400 uppercase">Lider</span>
                                <span class="text-xs sm:text-sm font-black text-white leading-tight whitespace-normal break-words max-w-full block">${escapeHtml(top1.playerName)}</span>
                                <span class="font-mono text-sm font-black text-amber-400 mt-0.5 whitespace-nowrap">${top1.totalPoints.toFixed(2)} pkt</span>
                            </button>

                            <!-- 3. Miejsce -->
                            ${top3 ? `
                                <button type="button" onclick="openPlayerCardModal(${toInlineArgument(top3.playerName)}, ${toInlineArgument(activeTyperYear)})" class="bg-slate-950/80 hover:border-slate-600 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5 text-center flex flex-col items-center justify-end relative shadow-inner transition active:scale-95 cursor-pointer">
                                    <span class="text-lg mb-1">🥉</span>
                                    <span class="text-[10px] font-black text-amber-700 uppercase">3. Miejsce</span>
                                    <span class="text-xs font-extrabold text-white leading-tight whitespace-normal break-words max-w-full block">${escapeHtml(top3.playerName)}</span>
                                    <span class="font-mono text-xs font-black text-amber-300 mt-0.5 whitespace-nowrap">${top3.totalPoints.toFixed(2)} pkt</span>
                                </button>
                            ` : '<div class="opacity-0"></div>'}
                        </div>
                    `;
                }

                let seasonBestAko = null;
                leaderboard.forEach(row => {
                    if (row.bestAkoWin && row.bestAkoWin.odds > 0) {
                        if (!seasonBestAko || row.bestAkoWin.odds > seasonBestAko.odds || (row.bestAkoWin.odds === seasonBestAko.odds && String(row.bestAkoWin.date || '') > String(seasonBestAko.date || ''))) {
                            seasonBestAko = { ...row.bestAkoWin, playerName: row.playerName };
                        }
                    }
                });

                const akoRecordBannerHtml = seasonBestAko ? `
                    <div class="typer-ako-record-banner bg-gradient-to-r from-amber-950/50 via-slate-950/90 to-amber-950/30 border border-amber-500/35 rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-inner">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-lg shrink-0">🏆</span>
                            <div class="min-w-0">
                                <div class="typer-ako-record-title text-[10px] font-black uppercase tracking-wider text-amber-400 leading-tight">Rekord Tasiemki</div>
                                <div class="text-xs font-extrabold text-white whitespace-normal break-words leading-tight mt-0.5">
                                    <button type="button" onclick="openPlayerCardModal(${toInlineArgument(seasonBestAko.playerName)})" class="font-extrabold text-white hover:underline underline-offset-2 cursor-pointer text-left">${escapeHtml(seasonBestAko.playerName)}</button>
                                    <span class="text-[10px] font-normal text-slate-400 whitespace-nowrap"> • ${escapeHtml((seasonBestAko.date || '').slice(5))}${seasonBestAko.legs ? ` (${seasonBestAko.legs} ${pluralizeTyperPl(seasonBestAko.legs, 'typ', 'typy', 'typów')})` : ''}</span>
                                </div>
                            </div>
                        </div>
                        <span class="typer-ako-record-odds font-mono font-black text-sm px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0 whitespace-nowrap">
                            ×${Number(seasonBestAko.odds).toFixed(2)}
                        </span>
                    </div>
                ` : '';

                const rowsHtml = leaderboard.map((row, idx) => {
                    const isUser = (row.playerName === loggedPlayer);
                    const streakPill = row.currentWinStreak >= 2 ? `
                        <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0 whitespace-nowrap" title="Seria trafionych kuponów: ${row.currentWinStreak} z rzędu">
                            🔥 ${row.currentWinStreak}
                        </span>
                    ` : '';
                    return `
                        <tr class="border-b border-slate-800/60 hover:bg-slate-900/50 transition ${isUser ? 'bg-sky-950/30' : ''}">
                            <td class="py-2 px-1 text-center font-mono font-bold text-xs text-slate-400">${idx + 1}</td>
                            <td class="py-2 px-1 min-w-0">
                                <div class="flex items-center gap-1.5 min-w-0 pr-1">
                                    <button type="button" onclick="openPlayerCardModal(${toInlineArgument(row.playerName)})" class="flex items-center gap-1.5 min-w-0 text-left hover:opacity-85 transition cursor-pointer">
                                        <span class="shrink-0">${getPlayerAvatarHtml(row.playerName, 'xs')}</span>
                                        <span class="font-bold text-xs text-white whitespace-normal break-words leading-tight hover:underline underline-offset-2">${escapeHtml(row.playerName)}</span>
                                    </button>
                                    ${streakPill}
                                    ${row.pendingBets > 0 ? '<span class="text-[10px] text-amber-400 font-mono shrink-0" title="Kupon oczekuje na wynik lub MVP">⏳</span>' : ''}
                                </div>
                            </td>
                            <td class="py-2 px-1 text-right font-mono font-black text-xs text-amber-400 whitespace-nowrap">${row.totalPoints.toFixed(2)}</td>
                            <td class="py-2 px-1 text-center font-mono text-[11px] text-slate-300 whitespace-nowrap">${row.wonBets}/${row.exactSets}</td>
                            <td class="py-2 px-1.5 text-right font-mono font-bold text-[11px] text-emerald-400 whitespace-nowrap">${row.accuracy}%</td>
                        </tr>
                    `;
                }).join('');

                leaderboardHtml = `
                    <div class="space-y-3">
                        ${podiumHtml}
                        ${akoRecordBannerHtml}
                        <div class="rounded-2xl border border-slate-800 bg-slate-950/70 overflow-clip shadow-inner">
                            <table class="w-full table-fixed text-left text-xs">
                                <colgroup>
                                    <col class="w-7 sm:w-8">
                                    <col class="w-auto">
                                    <col class="w-14 sm:w-16">
                                    <col class="w-12 sm:w-14">
                                    <col class="w-12 sm:w-14">
                                </colgroup>
                                <thead>
                                    <tr class="border-b border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-900/80">
                                        <th class="py-2 px-1 text-center">#</th>
                                        <th class="py-2 px-1">Typer</th>
                                        <th class="py-2 px-1 text-right">Pkt</th>
                                        <th class="py-2 px-1 text-center">W / D</th>
                                        <th class="py-2 px-1.5 text-right">Skut.</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rowsHtml}
                                </tbody>
                            </table>
                        </div>
                        ${anyPendingInSeason ? `<p class="text-[10.5px] text-slate-400 text-center">⏳ = aktywny kupon czekający na wynik meczu lub zamknięcie głosowania MVP.</p>` : ''}
                    </div>
                `;
            }

            leaderboardContainer.innerHTML = `
                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3.5">
                    <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-lg shrink-0">🏆</span>
                            <h3 class="font-black text-sm text-white uppercase tracking-wider leading-tight">Tabela Ligi Typerów</h3>
                        </div>
                        <span class="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800/40 shrink-0 whitespace-nowrap">
                            ${escapeHtml(typerPeriodBadge)}
                        </span>
                    </div>
                    ${leaderboardHtml}
                </div>
            `;

            // Synchronizacja UI przycisków, filtrów i kuponu
            if (hasSquads && !isCancelled && !isLocked && !isFinished && (!userBet || typerIsChanging)) {
                syncTyperBetUI();
            } else {
                renderTyperSlip();
            }

            // Aktywacja bieżącej podkarty
            setTyperSubtab(currentTyperSubtab);
        }

