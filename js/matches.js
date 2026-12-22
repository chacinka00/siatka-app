        // ================= TAB 1: MATCHES & ATTENDANCE =================
        function renderMatchesTab() {
            renderMonthSelector();
            renderNewYearWelcomeBanner();
            renderRecentMvpQuickBanner();
            const monthData = AppState.months[AppState.currentMonth];
            if (!monthData) return;

            const todayStr = getLocalDateKey();
            const globalUpcomingDate = getGlobalUpcomingMatchDate();
            const latestPlayed = getLatestPlayedMatchInfo();
            const datesContainer = document.getElementById('matchDatesContainer');
            if (!datesContainer) return;
            const allMatches = monthData.matches || [];

            const isEntireMonthPast = allMatches.length > 0 && allMatches.every(m => (m.date || '') < todayStr);
            const isItemVisibleByDefault = (item) => {
                if (isEntireMonthPast) return true;
                if (item.match.date >= todayStr || item.originalIndex === AppState.currentMatchIndex) return true;
                if (getDaysSinceDate(item.match.date) <= 3) return true;
                if (latestPlayed && latestPlayed.monthName === AppState.currentMonth && latestPlayed.matchIndex === item.originalIndex) return true;
                return false;
            };
            const indexedMatches = allMatches.map((m, idx) => ({ match: m, originalIndex: idx }));
            const defaultVisibleCount = indexedMatches.filter(isItemVisibleByDefault).length;
            const hasCollapsiblePastMatches = !isEntireMonthPast && defaultVisibleCount < allMatches.length;

            const togglePastBtn = document.getElementById('togglePastMatchesBtn');
            if (togglePastBtn) {
                if (hasCollapsiblePastMatches || showPastMatches) {
                    togglePastBtn.classList.remove('hidden');
                    togglePastBtn.innerText = showPastMatches ? 'Ukryj minione' : 'Pokaż minione';
                } else {
                    togglePastBtn.classList.add('hidden');
                }
            }

            const visibleMatches = showPastMatches ? indexedMatches : indexedMatches.filter(isItemVisibleByDefault);

            if (visibleMatches.length === 0) {
                datesContainer.innerHTML = `<span class="text-xs text-slate-500 py-2">Brak zaplanowanych meczów w tym miesiącu.</span>`;
            } else {
                datesContainer.innerHTML = visibleMatches.map(item => {
                    const m = item.match;
                    const idx = item.originalIndex;
                    const isSelected = idx === AppState.currentMatchIndex;
                    const attendeesCount = (m.attendees || []).length;
                    const pLimit = getMatchPlayingLimit(m);
                    const pSquad = getMatchPlayingSquad(m);
                    const mainCount = pSquad.length;
                    const isFull = attendeesCount >= pLimit;
                    const dayDisplay = (m.date || '').slice(5);
                    const mPhase = getMatchLifecyclePhase(m);
                    const daysAgo = getDaysSinceDate(m.date);
                    const parsedOut = (m.score && typeof parseMatchOutcome === 'function') ? parseMatchOutcome(m.score) : null;

                    let chipIcon = '📅';
                    let badgeText = `${mainCount}/${pLimit}`;
                    if (mPhase === 'cancelled') {
                        chipIcon = '🚫';
                        badgeText = 'Odwołany';
                    } else if (mPhase === 'live') {
                        chipIcon = '🔥';
                        badgeText = 'LIVE';
                    } else if (mPhase === 'post_mvp') {
                        chipIcon = '🏆';
                        badgeText = (daysAgo <= 3) ? 'Głosuj' : (parsedOut?.setsStr || `${mainCount}/${pLimit}`);
                    } else if (mPhase === 'finished') {
                        chipIcon = '✅';
                        badgeText = parsedOut?.setsStr || `${mainCount}/${pLimit}`;
                    } else if (mPhase === 'scheduled') {
                        chipIcon = '⏳';
                        badgeText = 'sob. 20:00';
                    } else if (mPhase === 'locked_future') {
                        chipIcon = '🔒';
                        badgeText = `${mainCount}/${pLimit}`;
                    }

                    const btnTone = isSelected
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20 ring-2 ring-emerald-400/40'
                        : mPhase === 'cancelled'
                            ? 'bg-slate-950 text-rose-400 border-rose-900/60 hover:border-rose-700'
                            : (mPhase === 'live' || mPhase === 'post_mvp' || mPhase === 'scheduled')
                                ? 'bg-slate-950 text-amber-300 border-amber-800/70 hover:border-amber-600'
                                : mPhase === 'locked_future'
                                    ? 'bg-slate-950 text-slate-400 border-slate-800/80 hover:border-slate-700'
                                    : mPhase === 'finished'
                                        ? 'bg-slate-950 text-slate-300 border-slate-800/90 hover:border-emerald-700/70'
                                        : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-700';

                    const badgeTone = isSelected
                        ? 'bg-black/30 text-white font-black shadow-inner'
                        : mPhase === 'cancelled'
                            ? 'bg-rose-950 text-rose-400 border border-rose-900/60 font-bold'
                            : (mPhase === 'live' || mPhase === 'post_mvp' || mPhase === 'scheduled')
                                ? 'bg-amber-950 text-amber-300 border border-amber-800/80 font-bold'
                                : mPhase === 'finished'
                                    ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-800/60 font-bold'
                                    : mPhase === 'locked_future'
                                        ? 'bg-slate-900 text-slate-500 border border-slate-800'
                                        : isFull
                                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                                            : 'bg-slate-900 text-slate-400 border border-slate-800';

                    return `
                        <button type="button" onclick="selectMatch(${idx})" class="px-3 py-2 rounded-2xl border text-xs font-extrabold transition-all duration-150 shrink-0 flex items-center gap-2 active:scale-95 shadow-sm whitespace-nowrap cursor-pointer ${btnTone}">
                            <span class="whitespace-nowrap shrink-0">${chipIcon} ${dayDisplay}</span>
                            <span class="text-[10px] px-1.5 py-0.5 rounded-full font-mono whitespace-nowrap shrink-0 ${mPhase === 'live' && !isSelected ? 'animate-pulse ' : ''}${badgeTone}">${badgeText}</span>
                        </button>
                    `;
                }).join('');
            }

            const currentMatch = monthData.matches[AppState.currentMatchIndex];
            const cancelBtn = document.getElementById('cancelMatchBtn');
            const phaseBadge = document.getElementById('matchPhaseBadge');
            const scoreTextEl = document.getElementById('scoreText');
            const fastJoinSection = document.getElementById('fastJoinSection');
            const postMatchMvpStrip = document.getElementById('postMatchMvpStrip');
            const squadQuickAddBtn = document.getElementById('squadAdminQuickAddBtn');

            if (!currentMatch) {
                document.getElementById('matchDateBadge').innerText = "Brak meczu";
                if (phaseBadge) phaseBadge.classList.add('hidden');
                document.getElementById('matchPlayerCount').innerText = "0/12";
                document.getElementById('mainSquadList').innerHTML = `<div class="p-4 text-center text-xs text-slate-400">Dodaj piątek w zakładce Info.</div>`;
                document.getElementById('reserveCardContainer').classList.add('hidden');
                if (scoreTextEl) scoreTextEl.innerText = "-";
                if (fastJoinSection) fastJoinSection.innerHTML = '';
                if (postMatchMvpStrip) { postMatchMvpStrip.classList.add('hidden'); postMatchMvpStrip.innerHTML = ''; }
                if (squadQuickAddBtn) squadQuickAddBtn.classList.add('hidden');
                renderMatchDetailsSubtab(null, {});
                updateCountdownDisplay();
                return;
            }

            const phase = getMatchLifecyclePhase(currentMatch);
            const isCancelled = phase === 'cancelled';
            const isPostPhase = phase === 'post_mvp' || phase === 'finished';
            const isPrePhase = phase === 'upcoming' || phase === 'scheduled' || phase === 'locked_future';
            const isLivePhase = phase === 'live';

            const attendees = currentMatch.attendees || [];
            const playingLimit = getMatchPlayingLimit(currentMatch);
            const mainPlayers = attendees.slice(0, playingLimit);
            const reservePlayers = attendees.slice(playingLimit);
            const extraCount = playingLimit - 12;

            const defaultCost = getDefaultHallCost();
            const matchConfiguredCost = getMatchCost(currentMatch);
            const cost = isCancelled ? 0 : matchConfiguredCost;
            const costPerPerson = (isCancelled || mainPlayers.length === 0 || cost === 0) ? "0.00" : (cost / mainPlayers.length).toFixed(2);

            document.getElementById('matchDateBadge').innerText = currentMatch.date;
            document.getElementById('matchPlayerCount').innerText = `${mainPlayers.length}/${playingLimit}`;

            if (phaseBadge) {
                phaseBadge.classList.remove('hidden');
                if (phase === 'cancelled') {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-rose-950/80 text-rose-400 border-rose-800/80";
                    phaseBadge.innerText = "🚫 ODWOŁANY";
                } else if (phase === 'live') {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-amber-950/80 text-amber-300 border-amber-600/80 animate-pulse";
                    phaseBadge.innerText = "🔥 NA ŻYWO";
                } else if (phase === 'post_mvp') {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-amber-950/80 text-amber-300 border-amber-700/80";
                    phaseBadge.innerText = "🏆 GŁOSOWANIE MVP";
                } else if (phase === 'finished') {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-emerald-950/80 text-emerald-400 border-emerald-800/80";
                    phaseBadge.innerText = "✅ ZAKOŃCZONY";
                } else if (phase === 'scheduled') {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-amber-950/80 text-amber-300 border-amber-800/80";
                    phaseBadge.innerText = "⏳ SOB. 20:00";
                } else if (phase === 'locked_future') {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-slate-900 text-slate-400 border-slate-700/80";
                    phaseBadge.innerText = "🔒 WKRÓTCE";
                } else {
                    phaseBadge.className = "text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 bg-sky-950/80 text-sky-300 border-sky-800/80";
                    phaseBadge.innerText = (currentMatch.date === globalUpcomingDate) ? "📅 NAJBLIŻSZY" : "📅 ZAPISY";
                }
            }

            const squadBadgeText = extraCount > 0 ? `${mainPlayers.length}/${playingLimit} (+${extraCount})` : `${mainPlayers.length}/12`;
            document.getElementById('mainSquadBadge').innerText = squadBadgeText;
            const mainSquadTitle = document.getElementById('mainSquadTitle');
            if (mainSquadTitle) {
                mainSquadTitle.innerText = extraCount > 0 ? "Skład Meczowy • Zmiany" : "Skład Główny";
            }
            if (squadQuickAddBtn) {
                squadQuickAddBtn.classList.toggle('hidden', !(isAdmin && !isCancelled));
            }

            const subtabSquadCount = document.getElementById('matchSubtabSquadCount');
            if (subtabSquadCount) subtabSquadCount.innerText = `${mainPlayers.length}/${playingLimit}`;

            const validVotesCount = Object.keys(getValidMatchMvpVotes(currentMatch)).length;
            const isMvpDone = isMvpVotingFinished(currentMatch);
            const subtabMvpLabel = document.getElementById('matchSubtabMvpLabel');
            if (subtabMvpLabel) {
                subtabMvpLabel.innerText = (phase === 'post_mvp') ? 'Głosuj' : 'MVP';
            }
            const subtabMvpBadge = document.getElementById('matchSubtabMvpBadge');
            if (subtabMvpBadge) {
                if (isCancelled || mainPlayers.length === 0) {
                    subtabMvpBadge.classList.add('hidden');
                } else if (isMvpDone) {
                    subtabMvpBadge.classList.remove('hidden');
                    subtabMvpBadge.innerText = "✓";
                } else if (validVotesCount > 0) {
                    subtabMvpBadge.classList.remove('hidden');
                    subtabMvpBadge.innerText = `${validVotesCount}/${mainPlayers.length}`;
                } else {
                    subtabMvpBadge.classList.add('hidden');
                }
            }

            // Update Hero Match Details with Live Settings (kompaktowa 1 linijka)
            const warmupTime = AppState.settings?.warmupTime || "19:45";
            const startTime = AppState.settings?.startTime || "20:00";
            const gameEndTime = AppState.settings?.gameEndTime || "21:45";
            const hallAddress = AppState.settings?.hallAddress || "ul. Myśliborska 25 (hala)";

            const heroDetails = document.getElementById('heroMatchDetails');
            const cancelReason = String(currentMatch.cancelReason || '').trim();
            if (heroDetails) {
                if (isCancelled) {
                    heroDetails.innerHTML = `
                        <span class="inline-flex items-center gap-1 font-semibold text-rose-400 whitespace-normal break-words leading-snug">
                            <span>📅</span>
                            <span>${cancelReason ? `Powód: ${escapeHtml(cancelReason)}` : 'W tym terminie nie gramy — widzimy się w kolejny piątek.'}</span>
                        </span>
                    `;
                } else {
                    const shortHall = hallAddress.replace(/\s*\(hala\)/i, '');
                    const costBadge = Number(costPerPerson) > 0 ? `
                        <span class="text-slate-600 select-none shrink-0">•</span>
                        <span class="inline-flex items-center gap-1 font-semibold text-emerald-400 whitespace-nowrap shrink-0 font-mono">
                            <span>💸</span>
                            <span>${costPerPerson} zł/os</span>
                        </span>
                    ` : '';
                    heroDetails.innerHTML = `
                        <span class="inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0">
                            <span>⏰</span>
                            <span><strong class="text-slate-200 font-mono font-bold">${escapeHtml(warmupTime)}</strong> (${escapeHtml(startTime)}–${escapeHtml(gameEndTime)})</span>
                        </span>
                        <span class="text-slate-600 select-none shrink-0">•</span>
                        <span class="inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0">
                            <span>📍</span>
                            <span class="text-slate-300" title="${escapeHtml(hallAddress)}">${escapeHtml(shortHall)}</span>
                        </span>
                        ${costBadge}
                    `;
                }
            }

            // Score Card (ukryta przed meczem bez wyniku; widoczna LIVE dla Admina oraz po meczu)
            const scoreCard = document.getElementById('matchScoreDisplayCard');
            const reportScoreBtn = document.getElementById('matchReportScoreBtn');
            const editScoreBtn = document.getElementById('editMatchScoreBtn');
            const editLabel = document.getElementById('editScoreBtnLabel');
            const adminPanelScoreBtnLabel = document.getElementById('adminPanelScoreBtnLabel');
            if (adminPanelScoreBtnLabel) {
                adminPanelScoreBtnLabel.innerText = currentMatch.score ? 'Edytuj wynik' : 'Wpisz wynik';
            }

            if (scoreCard) {
                if (currentMatch.score) {
                    scoreCard.classList.remove('hidden');
                    if (scoreTextEl) scoreTextEl.innerHTML = formatScoreHtml(currentMatch.score, currentMatch);
                    if (reportScoreBtn) reportScoreBtn.classList.remove('hidden');
                    if (editLabel) editLabel.innerText = "Edytuj";
                    if (editScoreBtn) editScoreBtn.classList.toggle('hidden', !isAdmin);
                } else if (!isCancelled && (isLivePhase || isPostPhase)) {
                    if (isAdmin) {
                        scoreCard.classList.remove('hidden');
                        if (reportScoreBtn) reportScoreBtn.classList.toggle('hidden', !isPostPhase || mainPlayers.length === 0);
                        if (editScoreBtn) editScoreBtn.classList.add('hidden');
                        if (scoreTextEl) {
                            scoreTextEl.innerHTML = `
                                <div class="flex items-center justify-between gap-2 py-0.5 text-xs text-slate-400">
                                    <span>${isLivePhase ? 'Mecz w trakcie — wpisz wynik po grze' : 'Brak wpisanego wyniku'}</span>
                                    <button type="button" onclick="editMatchScorePrompt()" class="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-xs transition active:scale-95 flex items-center gap-1 shadow-sm whitespace-nowrap shrink-0 cursor-pointer">
                                        <span>✏️</span> Wpisz wynik
                                    </button>
                                </div>
                            `;
                        }
                    } else if (isPostPhase && mainPlayers.length > 0) {
                        scoreCard.classList.remove('hidden');
                        if (reportScoreBtn) reportScoreBtn.classList.remove('hidden');
                        if (editScoreBtn) editScoreBtn.classList.add('hidden');
                        if (scoreTextEl) {
                            scoreTextEl.innerHTML = `<div class="text-xs text-slate-400 py-0.5 flex items-center gap-1.5"><span>⏳</span><span>Oczekiwanie na wpisanie wyniku przez Organizatora.</span></div>`;
                        }
                    } else {
                        scoreCard.classList.add('hidden');
                    }
                } else {
                    scoreCard.classList.add('hidden');
                }
            }

            // Post-Match MVP Highlight Strip (tylko po meczu — 1 klik do podkafelka MVP)
            if (postMatchMvpStrip) {
                if (isPostPhase && mainPlayers.length > 0) {
                    const isAttendee = Boolean(loggedPlayer && mainPlayers.includes(loggedPlayer));
                    const hasVoted = Boolean(loggedPlayer && getValidMatchMvpVotes(currentMatch)[loggedPlayer]);
                    const mvpWinners = isMvpDone ? getMatchMvpWinners(currentMatch) : [];

                    if (phase === 'post_mvp') {
                        const needsMyVote = isAttendee && !hasVoted;
                        postMatchMvpStrip.classList.remove('hidden');
                        postMatchMvpStrip.innerHTML = `
                            <div class="bg-slate-950/90 border ${needsMyVote ? 'border-amber-500/70' : 'border-amber-800/50'} rounded-2xl py-2 px-3 flex items-center justify-between gap-2 shadow-sm">
                                <div class="flex items-center gap-2 min-w-0 flex-1">
                                    <span class="text-sm shrink-0">${needsMyVote ? '🗳️' : '🔒'}</span>
                                    <div class="min-w-0 leading-tight">
                                        <span class="text-[11px] sm:text-xs font-extrabold ${needsMyVote ? 'text-amber-300' : 'text-slate-200'} whitespace-normal break-words block">
                                            ${needsMyVote ? 'Grałeś — oddaj głos na MVP!' : `Głosowanie MVP (${validVotesCount}/${mainPlayers.length})`}
                                        </span>
                                    </div>
                                </div>
                                <button type="button" onclick="setMatchSubtab('mvp')" class="${needsMyVote ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-black' : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-700/60 font-bold'} px-2.5 py-1 rounded-xl text-[11px] transition active:scale-95 whitespace-nowrap shrink-0 cursor-pointer">
                                    ${needsMyVote ? 'Głosuj ➔' : 'Stan ➔'}
                                </button>
                            </div>
                        `;
                    } else if (mvpWinners.length > 0) {
                        postMatchMvpStrip.classList.remove('hidden');
                        postMatchMvpStrip.innerHTML = `
                            <div class="bg-slate-950/90 border border-amber-500/35 rounded-2xl py-2 px-3 flex items-center justify-between gap-2 shadow-sm">
                                <div class="flex items-center gap-2 min-w-0 flex-1">
                                    <span class="text-sm shrink-0">👑</span>
                                    <span class="text-[11px] sm:text-xs font-bold text-slate-300 whitespace-normal break-words leading-tight">
                                        MVP: <strong class="font-black text-amber-300">${escapeHtml(mvpWinners.join(' & '))}</strong>
                                    </span>
                                </div>
                                <button type="button" onclick="setMatchSubtab('mvp')" class="bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-700/50 font-bold px-2.5 py-1 rounded-xl text-[10.5px] transition active:scale-95 whitespace-nowrap shrink-0 cursor-pointer">
                                    Wyniki ➔
                                </button>
                            </div>
                        `;
                    } else {
                        postMatchMvpStrip.classList.add('hidden');
                        postMatchMvpStrip.innerHTML = '';
                    }
                } else {
                    postMatchMvpStrip.classList.add('hidden');
                    postMatchMvpStrip.innerHTML = '';
                }
            }

            const freeBadge = document.getElementById('matchFreeBadge');
            const isFree = (matchConfiguredCost === 0 && !isCancelled);
            if (freeBadge) {
                freeBadge.classList.toggle('hidden', !isFree);
            }

            if (cancelBtn) {
                cancelBtn.innerText = isCancelled ? "✅ Przywróć" : "🚫 Odwołaj";
            }

            const costToggleBtn = document.getElementById('matchCostToggleBtn');
            if (costToggleBtn) {
                if (matchConfiguredCost === 0) {
                    costToggleBtn.innerText = "💸 Hala: 0 zł (PnH)";
                } else if (matchConfiguredCost !== defaultCost) {
                    costToggleBtn.innerText = `💸 Hala: ${matchConfiguredCost} zł (indyw.)`;
                } else {
                    costToggleBtn.innerText = `💸 Hala: ${matchConfiguredCost} zł`;
                }
            }

            const extraPlayingBtn = document.getElementById('matchExtraPlayingToggleBtn');
            if (extraPlayingBtn) {
                if (extraCount > 0) {
                    extraPlayingBtn.innerText = `🔄 Zmiany: +${extraCount} (${12 + extraCount})`;
                } else {
                    extraPlayingBtn.innerText = "🔄 Zmiany: Wył (12)";
                }
            }

            // Update Compact 1-Line Typer Strip in Hero Card
            const predCount = (currentMatch.predictions && typeof currentMatch.predictions === 'object') ? Object.keys(currentMatch.predictions).length : 0;
            const typerBanner = document.getElementById('quickTyperMatchBanner');
            if (typerBanner) {
                const hideTyperOnOldMatch = isPostPhase && predCount === 0;
                if (isCancelled || hideTyperOnOldMatch) {
                    typerBanner.classList.add('hidden');
                } else {
                    typerBanner.classList.remove('hidden');
                    const lockBadge = document.getElementById('quickTyperLockStatusBadge');
                    const teaserText = document.getElementById('quickTyperTeaserText');
                    const isLocked = (typeof isMatchBettingLocked === 'function') ? isMatchBettingLocked(currentMatch) : false;

                    const oddsObj = (typeof getMatchOdds === 'function') ? getMatchOdds(currentMatch) : null;
                    const darkPlayers = (currentMatch.teams?.dark || []).filter(Boolean);
                    const lightPlayers = (currentMatch.teams?.light || []).filter(Boolean);
                    const hasSquads = (darkPlayers.length > 0 && lightPlayers.length > 0);

                    const actionBtn = document.getElementById('quickTyperActionBtn');
                    const predLabel = predCount === 1 ? 'typ' : (predCount >= 2 && predCount <= 4 ? 'typy' : 'typów');

                    const lockTimeLabel = (typeof getMatchBettingLockTimeLabel === 'function') ? getMatchBettingLockTimeLabel() : '20:00';
                    const hasPendingMvpSlips = Boolean(
                        currentMatch.score && predCount > 0 && typeof settleTyperSlip === 'function' &&
                        Object.values(currentMatch.predictions || {}).some(p => settleTyperSlip(p, currentMatch).status === 'pending_mvp')
                    );
                    if (lockBadge) {
                        if (hasPendingMvpSlips) {
                            lockBadge.className = "text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 border border-amber-700/60 whitespace-nowrap shrink-0";
                            lockBadge.innerText = "⏳ CZEKA NA MVP";
                        } else if (currentMatch.score) {
                            lockBadge.className = "text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 whitespace-nowrap shrink-0";
                            lockBadge.innerText = "ROZLICZONY";
                        } else if (isLivePhase || isLocked) {
                            lockBadge.className = "text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-rose-400 border border-slate-700 whitespace-nowrap shrink-0";
                            lockBadge.innerText = isLivePhase ? "LIVE" : "ZAMKNIĘTE";
                        } else {
                            lockBadge.className = "text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700 whitespace-nowrap shrink-0";
                            lockBadge.innerText = `DO ${lockTimeLabel}`;
                        }
                    }

                    if (actionBtn) {
                        if (currentMatch.score) {
                            actionBtn.innerText = "Wyniki ➔";
                        } else if (isLivePhase || isLocked) {
                            actionBtn.innerText = "Typer ➔";
                        } else {
                            actionBtn.innerText = "Typuj ➔";
                        }
                    }

                    if (teaserText) {
                        if (currentMatch.score) {
                            teaserText.innerHTML = `<span class="text-slate-300">Liga Typerów • <b class="text-white">${predCount} ${predLabel}</b></span>`;
                        } else if (isLivePhase || isLocked) {
                            teaserText.innerHTML = `<span class="text-slate-300">Tajne do wyniku (${predCount} ${predLabel})</span>`;
                        } else if (hasSquads && oddsObj) {
                            const dOdds = Number(oddsObj.darkOdds).toFixed(2);
                            const lOdds = Number(oddsObj.lightOdds).toFixed(2);
                            teaserText.innerHTML = `
                                <span class="font-bold text-slate-100 whitespace-nowrap">Ciemni ${dOdds}</span>
                                <span class="text-slate-500 font-bold mx-1">vs</span>
                                <span class="font-bold text-slate-100 whitespace-nowrap">Jaśni ${lOdds}</span>
                            `;
                        } else {
                            teaserText.innerHTML = `<span class="text-slate-300">Liga Typerów — składy w przygotowaniu</span>`;
                        }
                    }
                }
            }

            // Render Fast Join / Phase-Aware Action UI
            if (fastJoinSection) {
                const matchLock = isMatchSignupLocked(currentMatch);
                const isUserSigned = loggedPlayer ? attendees.includes(loggedPlayer) : false;
                const scheduledCountdownStr = (matchLock.openAtMs)
                    ? formatSignupCountdownText(matchLock.openAtMs - getAuthoritativeNow().getTime())
                    : '00h 00m 00s';

                const buildAdminSignupBannerHtml = () => {
                    if (!isAdmin) return '';
                    if (matchLock.locked && matchLock.reason === 'future') {
                        return `
                            <div class="bg-amber-950/30 border border-amber-800/50 rounded-xl px-3 py-2 text-center text-[11px] text-amber-300 font-semibold flex items-center justify-center gap-1.5 flex-wrap">
                                <span>🔒</span>
                                <span class="whitespace-normal break-words leading-snug">Zapisy dla graczy zablokowane (czekają na mecz ${escapeHtml(matchLock.pendingDate)}). Tryb Organizatora aktywny.</span>
                            </div>
                        `;
                    }
                    if (matchLock.locked && matchLock.reason === 'scheduled') {
                        return `
                            <div class="bg-amber-950/35 border border-amber-700/50 rounded-2xl p-3 space-y-2 text-center">
                                <div class="text-[11px] text-amber-300 font-bold whitespace-normal break-words leading-snug">
                                    ⏳ Zapisy dla graczy ruszą: <strong class="text-white">${escapeHtml(matchLock.openDateLabel)}</strong>
                                </div>
                                <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950/80 border border-amber-700/50 text-xs font-mono font-black text-amber-300">
                                    <span>Start za:</span>
                                    <span id="signupOpenCountdownValue">${scheduledCountdownStr}</span>
                                </div>
                                <div>
                                    <button type="button" onclick="toggleMatchSignupOverride(true)" class="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition active:scale-95 shadow-sm">
                                        🔓 Otwórz zapisy wcześniej
                                    </button>
                                </div>
                            </div>
                        `;
                    }
                    if (matchLock.isEarlyOverride) {
                        return `
                            <div class="bg-emerald-950/35 border border-emerald-700/50 rounded-2xl p-3 space-y-2 text-center">
                                <div class="text-[11px] text-emerald-300 font-bold whitespace-normal break-words leading-snug">
                                    🔓 Zapisy otwarte wcześniej dla wszystkich (przed ${escapeHtml(matchLock.openDateLabel)}).
                                </div>
                                <div>
                                    <button type="button" onclick="toggleMatchSignupOverride(false)" class="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-700/60 font-bold text-xs transition active:scale-95 shadow-sm">
                                        🔒 Przywróć blokadę do 20:00
                                    </button>
                                </div>
                            </div>
                        `;
                    }
                    return '';
                };

                if (isCancelled) {
                    fastJoinSection.classList.remove('hidden');
                    fastJoinSection.innerHTML = `
                        <div class="bg-rose-950/20 border border-rose-900/40 rounded-2xl p-3 flex items-center justify-between gap-2 flex-wrap">
                            <span class="text-xs text-rose-400 font-bold whitespace-normal break-words leading-snug">🚫 Zapisy na ten termin są wyłączone.</span>
                            ${isAdmin ? `
                                <div class="flex items-center gap-1.5 shrink-0">
                                    <button type="button" onclick="editCancelReasonPrompt()" class="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs transition active:scale-95 whitespace-nowrap cursor-pointer">✏️ Powód</button>
                                    <button type="button" onclick="toggleCancelCurrentMatchWithAuth()" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition active:scale-95 whitespace-nowrap cursor-pointer">✅ Przywróć</button>
                                </div>
                            ` : ''}
                        </div>
                    `;
                } else if (isPostPhase) {
                    // Po meczu: zero zbędnych przycisków zapisów / "Wypisz mnie" na karcie Hero!
                    fastJoinSection.classList.add('hidden');
                    fastJoinSection.innerHTML = '';
                } else if (isLivePhase) {
                    fastJoinSection.classList.remove('hidden');
                    const isInMain = loggedPlayer && mainPlayers.includes(loggedPlayer);
                    fastJoinSection.innerHTML = `
                        <div class="bg-slate-950/80 border border-amber-700/40 rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="text-sm shrink-0">🏐</span>
                                <span class="text-xs font-bold text-slate-200 whitespace-normal break-words leading-tight">
                                    ${loggedPlayer ? (isInMain ? 'Grasz w tym meczu — powodzenia!' : (isUserSigned ? 'Jesteś na liście rezerwowej.' : 'Mecz trwa — zapisy zamknięte.')) : 'Mecz właśnie trwa na hali!'}
                                </span>
                            </div>
                            <button type="button" onclick="switchTab('teams')" class="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-[11px] whitespace-nowrap shrink-0 transition active:scale-95 cursor-pointer">
                                Składy ➔
                            </button>
                        </div>
                    `;
                } else if (matchLock.locked && matchLock.reason === 'scheduled' && !isAdmin) {
                    fastJoinSection.classList.remove('hidden');
                    fastJoinSection.innerHTML = `
                        <div class="signup-scheduled-card bg-slate-950/90 border border-amber-600/40 rounded-2xl p-3.5 text-center space-y-2 shadow-inner">
                            <div class="space-y-0.5">
                                <h4 class="font-black text-white text-xs sm:text-sm leading-tight">⏳ Zapisy ruszają w sobotę o 20:00</h4>
                                <p class="text-[11px] text-slate-300 leading-snug">
                                    Otwarcie: <strong class="text-amber-300 font-bold">${escapeHtml(matchLock.openDateLabel)}</strong>
                                </p>
                            </div>
                            <div class="signup-scheduled-timer inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-amber-950/60 border border-amber-700/60 text-amber-300">
                                <span class="text-[10.5px] font-bold uppercase tracking-wider">Start za:</span>
                                <span id="signupOpenCountdownValue" class="font-mono font-black text-xs sm:text-sm tracking-wide">${scheduledCountdownStr}</span>
                            </div>
                            ${isUserSigned ? `
                                <div class="text-[11px] font-bold text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 rounded-xl px-3 py-1.5">
                                    ✅ Organizator wpisał Cię już na listę.
                                </div>
                            ` : ''}
                        </div>
                    `;
                } else if (matchLock.locked && !isUserSigned && !isAdmin) {
                    fastJoinSection.classList.remove('hidden');
                    if (matchLock.reason === 'future') {
                        fastJoinSection.innerHTML = `
                            <div class="bg-slate-950/90 border border-slate-800 rounded-2xl p-3.5 text-center space-y-2 shadow-inner">
                                <h4 class="font-black text-slate-200 text-xs sm:text-sm">🔒 Zapisy jeszcze zablokowane</h4>
                                <p class="text-[11px] text-slate-400 leading-snug">
                                    Najpierw gramy <strong class="text-emerald-400 font-bold">${escapeHtml(matchLock.pendingDate)}</strong>${matchLock.openDateLabel ? ` • start: <strong class="text-amber-300">${escapeHtml(matchLock.openDateLabel)}</strong>` : ''}.
                                </p>
                                <button type="button" onclick="selectMatchByDate('${escapeHtml(matchLock.pendingDate)}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 rounded-xl text-xs font-bold transition active:scale-95 shadow-sm cursor-pointer">
                                    <span>📅 Najbliższy mecz (${escapeHtml(matchLock.pendingDate.slice(5))}) ➔</span>
                                </button>
                            </div>
                        `;
                    } else {
                        fastJoinSection.innerHTML = `
                            <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3 text-center text-xs text-slate-400">
                                Zapisy na ten termin są zamknięte.
                            </div>
                        `;
                    }
                } else if (loggedPlayer) {
                    fastJoinSection.classList.remove('hidden');
                    const isInMain = mainPlayers.includes(loggedPlayer);
                    const adminBannerHtml = buildAdminSignupBannerHtml();

                    fastJoinSection.innerHTML = `
                        <div class="space-y-2">
                            ${adminBannerHtml}
                            ${isUserSigned ? `
                                <div class="bg-slate-950 border border-emerald-800/80 rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        ${getPlayerAvatarHtml(loggedPlayer, 'sm')}
                                        <div class="min-w-0">
                                            <p class="text-xs font-extrabold text-white leading-tight">Jesteś na liście!</p>
                                            <p class="text-[11px] ${isInMain ? 'text-emerald-400' : 'text-amber-400'} font-semibold">
                                                ${isInMain ? (extraCount > 0 ? `🟢 Skład Meczowy (${playingLimit} os.)` : `🟢 Skład Główny (${playingLimit})`) : '⏳ Lista Rezerwowa'}
                                            </p>
                                        </div>
                                    </div>
                                    <button type="button" onclick="removePlayerFromCurrentMatch(${toInlineArgument(loggedPlayer)})" class="min-h-[40px] text-xs font-bold text-rose-400 hover:text-rose-300 bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl transition-all duration-150 active:scale-95 shrink-0 whitespace-nowrap cursor-pointer">
                                        Wypisz ✕
                                    </button>
                                </div>
                            ` : `
                                <button type="button" id="fastJoinPrimaryBtn" onclick="addSpecificPlayerToMatch(${toInlineArgument(loggedPlayer)})" class="w-full min-h-[48px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-black px-3 sm:px-4 py-3 rounded-2xl text-xs sm:text-sm transition-all duration-150 shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 min-w-0 whitespace-nowrap cursor-pointer">
                                    ${getPlayerAvatarHtml(loggedPlayer, 'xs', 'ring-2 ring-slate-950 shrink-0')}
                                    <span>Zapisz mnie na mecz 🏐</span>
                                </button>
                            `}

                            <button type="button" onclick="openGuestSignupModal()" class="w-full bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold px-3 py-2 rounded-2xl text-xs transition-all duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
                                <span>👥</span>
                                <span>+ Dopisz znajomego</span>
                            </button>
                        </div>
                    `;
                } else {
                    fastJoinSection.classList.remove('hidden');
                    const sortedPlayers = [...AppState.all_players].sort((a, b) => a.localeCompare(b, 'pl'));
                    const adminBannerHtml = buildAdminSignupBannerHtml();
                    fastJoinSection.innerHTML = `
                        <div class="space-y-2">
                            ${adminBannerHtml}
                            <div class="flex items-center justify-between">
                                <label for="matchPlayerSelect" class="block text-xs font-extrabold text-slate-300 uppercase tracking-wider">
                                    Wybierz gracza z listy:
                                </label>
                                <button type="button" onclick="switchTab('profile')" class="text-xs text-emerald-400 font-bold hover:underline whitespace-nowrap shrink-0 cursor-pointer">
                                    🔑 Zaloguj PIN-em
                                </button>
                            </div>
                            
                            <div class="relative">
                                <select id="matchPlayerSelect" aria-label="Wybierz zawodnika z listy" class="w-full min-w-0 bg-slate-950 border-2 border-slate-700 focus:border-emerald-400 rounded-2xl pl-3.5 pr-9 py-2.5 text-[13px] sm:text-sm font-bold text-white focus:outline-none transition cursor-pointer appearance-none">
                                    <option value="">-- Wybierz swoje imię --</option>
                                    ${sortedPlayers.map(p => {
                                        const isAlreadySigned = attendees.includes(p);
                                        return `<option value="${escapeHtml(p)}" ${isAlreadySigned ? 'disabled class="text-slate-600 bg-slate-900"' : 'class="text-white bg-slate-950 font-semibold"'}>${escapeHtml(p)}${isAlreadySigned ? ' (zapisany/a)' : ''}</option>`;
                                    }).join('')}
                                </select>
                                <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-emerald-400 font-bold">▼</div>
                            </div>

                            <div class="grid grid-cols-2 gap-2 pt-0.5">
                                <button type="button" id="fastJoinSelectBtn" onclick="addPlayerToCurrentMatchFromSelect()" class="min-h-[44px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-black py-2.5 rounded-2xl text-xs transition-all duration-150 shadow-md shadow-emerald-500/20 whitespace-nowrap cursor-pointer">
                                    Zapisz 🏐
                                </button>
                                <button type="button" onclick="openGuestSignupModal()" class="bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold py-2.5 rounded-2xl text-xs transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer">
                                    + Nowy gość 👥
                                </button>
                            </div>
                        </div>
                    `;
                }
            }

            // Main Squad list (iOS/Revolut clean divide style)
            const mainPulseDot = document.getElementById('mainSquadPulseDot');
            if (mainPulseDot) {
                mainPulseDot.className = isCancelled
                    ? "w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0"
                    : (isPostPhase
                        ? "w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0"
                        : "w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0");
            }
            const mainListEl = document.getElementById('mainSquadList');
            const allStreaks = typeof getAllPlayersStreaks === 'function' ? getAllPlayersStreaks() : {};
            let squadHtml = "";
            if (mainPlayers.length === 0) {
                squadHtml = `
                    <div class="p-4 text-center text-xs ${isCancelled ? 'text-rose-400/90 font-semibold' : 'text-slate-500 italic'} whitespace-normal break-words leading-snug">
                        ${isCancelled
                            ? '🚫 Ten mecz został odwołany — zapisy są wyłączone.'
                            : (isPostPhase ? 'Brak zapisanych graczy na tym meczu.' : 'Skład jest pusty. Zapisz się na mecz powyżej!&nbsp;🏐')}
                    </div>
                `;
            } else {
                if (isCancelled) {
                    squadHtml += `
                        <div class="px-3 py-2 text-center text-[11px] font-bold text-rose-400 bg-rose-950/25">
                            🚫 Mecz odwołany — zapisy są zamrożone.
                        </div>
                    `;
                }
                for (let i = 0; i < mainPlayers.length; i++) {
                    const p = mainPlayers[i];
                    const isExtraPlaying = (i >= 12);
                    const isGuest = !AppState.all_players.includes(p);
                    const isMe = (p === loggedPlayer);
                    const canRemove = isAdmin || (isMe && isPrePhase);
                    const pStreak = (allStreaks[p]?.current) || 0;
                    const streakBadge = pStreak >= 2 ? `
                        <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0 select-none shadow-sm whitespace-nowrap" title="Seria obecności: ${pluralizeMatches(pStreak)} z rzędu">
                            🔥 ${pStreak}
                        </span>
                    ` : '';
                    squadHtml += `
                        <div class="flex items-center justify-between px-3 py-2 text-xs gap-2 hover:bg-slate-900/40 transition">
                            <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 cursor-pointer group flex-wrap" onclick="openPlayerCardModal(${toInlineArgument(p)})">
                                <span class="font-mono font-bold ${isExtraPlaying ? 'text-amber-400' : 'text-slate-500'} w-4 shrink-0">${i + 1}.</span>
                                ${getPlayerAvatarHtml(p, 'xs')}
                                <span class="font-semibold ${isMe ? (isExtraPlaying ? 'text-amber-300' : 'text-emerald-300 font-bold') : 'text-slate-200'} group-hover:text-amber-300 transition whitespace-normal break-words leading-tight" title="${escapeHtml(p)}">${formatPlayerNameHtml(p)}</span>
                                ${isExtraPlaying ? '<span class="text-[9px] font-black bg-amber-950 text-amber-300 border border-amber-800/80 px-1.5 py-0.5 rounded-md shrink-0 flex items-center gap-0.5 whitespace-nowrap" title="Gra na zmiany przy serwisie">🔄 Zmiana</span>' : ''}
                                ${isMe ? '<span class="text-[9px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap">TY</span>' : ''}
                                ${isGuest ? '<span class="text-[9px] font-semibold text-slate-400 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap" title="Zawodnik gościnny / archiwalny">Gość</span>' : ''}
                                ${streakBadge}
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                ${isExtraPlaying && isAdmin ? `
                                    <button type="button" onclick="toggleReservePlayingWithAuth(${i - 12})" title="Przenieś z powrotem na listę rezerwową" class="text-slate-400 hover:text-amber-300 text-[10px] font-bold px-1.5 py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-lg transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0">↩ Rezerwa</button>
                                ` : ''}
                                ${canRemove ? `
                                    <button type="button" onclick="removePlayerFromCurrentMatch(${toInlineArgument(p)})" aria-label="${escapeHtml(isMe ? 'Wypisz się z meczu' : `Usuń gracza ${p} z listy`)}" title="${isMe ? 'Wypisz się z meczu' : 'Usuń z listy (Organizator)'}" class="text-slate-400 hover:text-rose-400 font-bold min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-all duration-150 active:scale-90 text-sm shrink-0 cursor-pointer">✕</button>
                                ` : `
                                    <div class="w-4 shrink-0"></div>
                                `}
                            </div>
                        </div>
                    `;
                }
                const freeSlots = playingLimit - mainPlayers.length;
                if (freeSlots > 0 && isPrePhase) {
                    squadHtml += `
                        <div class="px-3.5 py-2.5 text-center text-xs text-slate-400 bg-slate-950/40 font-medium flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <span>✨</span>
                            <span>Wolne miejsca: <strong class="text-emerald-400 font-mono font-bold">${freeSlots}</strong></span>
                        </div>
                    `;
                }
            }
            mainListEl.innerHTML = squadHtml;

            // Reserve Squad list
            const reserveCard = document.getElementById('reserveCardContainer');
            const reserveListEl = document.getElementById('reserveSquadList');
            const reserveActionContainer = document.getElementById('reservePlayingActionContainer');
            const reserveBanner = document.getElementById('reservePlayingInfoBanner');

            if (reserveBanner) {
                if (extraCount > 0) {
                    reserveBanner.className = "text-[11px] text-amber-300/90 bg-amber-950/40 border border-amber-800/40 px-3 py-2 rounded-xl flex items-center gap-2 flex-wrap";
                    reserveBanner.innerHTML = `<span>🔄</span><span class="whitespace-normal break-words leading-relaxed">W tym meczu gramy na zmiany przy serwisie (<strong>${12 + extraCount}</strong> graczy w składzie).</span>`;
                } else {
                    reserveBanner.className = "hidden";
                    reserveBanner.innerHTML = "";
                }
            }

            if (reserveActionContainer) {
                if (isAdmin && (reservePlayers.length > 0 || extraCount > 0)) {
                    if (extraCount > 0) {
                        reserveActionContainer.innerHTML = `
                            <button type="button" onclick="toggleReservePlayingWithAuth(0)" class="text-[10px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-lg transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0" title="Przywróć standardowy skład 12-osobowy">
                                ↩ Wyłącz zmiany
                            </button>
                        `;
                    } else if (reservePlayers.length > 0) {
                        const canAdd = Math.min(2, reservePlayers.length);
                        reserveActionContainer.innerHTML = `
                            <button type="button" onclick="toggleReservePlayingWithAuth()" class="text-[10px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-lg transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0" title="Włącz rezerwowych do gry na zmiany przy serwisie (max 2 osoby)">
                                🔄 Włącz grę na zmiany (+${canAdd})
                            </button>
                        `;
                    } else {
                        reserveActionContainer.innerHTML = '';
                    }
                } else {
                    reserveActionContainer.innerHTML = '';
                }
            }

            if (reservePlayers.length > 0) {
                reserveCard.classList.remove('hidden');
                document.getElementById('reserveSquadBadge').innerText = `${pluralizePlayers(reservePlayers.length)} w kolejce`;
                reserveListEl.innerHTML = reservePlayers.map((p, idx) => {
                    const isMe = (p === loggedPlayer);
                    const isGuest = !AppState.all_players.includes(p);
                    const canRemove = isAdmin || (isMe && isPrePhase);
                    const canPromote = isAdmin && extraCount < 2;
                    const pStreak = (allStreaks[p]?.current) || 0;
                    const streakBadge = pStreak >= 2 ? `
                        <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0 select-none shadow-sm whitespace-nowrap" title="Seria obecności: ${pluralizeMatches(pStreak)} z rzędu">
                            🔥 ${pStreak}
                        </span>
                    ` : '';
                    return `
                        <div class="flex items-center justify-between px-3 py-2 text-xs gap-2 hover:bg-slate-900/40 transition">
                            <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 cursor-pointer group flex-wrap" onclick="openPlayerCardModal(${toInlineArgument(p)})">
                                <span class="font-mono font-bold text-amber-500/80 w-5 shrink-0">R${idx + 1}.</span>
                                ${getPlayerAvatarHtml(p, 'xs')}
                                <span class="font-medium ${isMe ? 'text-amber-300 font-bold' : 'text-slate-300'} group-hover:text-amber-300 transition whitespace-normal break-words leading-tight" title="${escapeHtml(p)}">${formatPlayerNameHtml(p)}</span>
                                ${isMe ? '<span class="text-[9px] font-black bg-amber-950 text-amber-300 border border-amber-800/80 px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap">TY</span>' : ''}
                                ${isGuest ? '<span class="text-[9px] font-semibold text-slate-400 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap" title="Zawodnik gościnny / archiwalny">Gość</span>' : ''}
                                ${streakBadge}
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                ${canPromote ? `
                                    <button type="button" onclick="toggleReservePlayingWithAuth(${extraCount + 1})" title="Włącz tego gracza do meczu na zmiany" class="text-amber-300 hover:text-white bg-amber-950/80 hover:bg-amber-900 border border-amber-800/80 text-[10px] font-bold px-2 py-1 rounded-lg transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0">
                                        + Dołącz do gry
                                    </button>
                                ` : ''}
                                ${canRemove ? `
                                    <button type="button" onclick="removePlayerFromCurrentMatch(${toInlineArgument(p)})" aria-label="${escapeHtml(isMe ? 'Wypisz się z rezerwy' : `Usuń gracza ${p} z rezerwy`)}" title="${isMe ? 'Wypisz się z rezerwy' : 'Usuń z rezerwy (Organizator)'}" class="text-slate-400 hover:text-rose-400 font-bold min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-all duration-150 active:scale-90 text-sm shrink-0 cursor-pointer">✕</button>
                                ` : `
                                    <div class="w-4 shrink-0"></div>
                                `}
                            </div>
                        </div>
                    `;
                }).join('');
            } else {
                reserveCard.classList.add('hidden');
            }

            renderMatchDetailsSubtab(currentMatch, {
                phase,
                warmupTime,
                startTime,
                gameEndTime,
                hallAddress,
                cost,
                costPerPerson,
                mainPlayers,
                playingLimit,
                predCount
            });
            setMatchSubtab(currentMatchSubtab);
            updateCountdownDisplay();
        }

        function selectMatch(idx, targetSubtab = null) {
            AppState.currentMatchIndex = idx;
            if (targetSubtab) {
                currentMatchSubtab = targetSubtab;
            }
            if (typeof markAllTabsDirty === 'function') markAllTabsDirty(currentActiveTab);
            if (currentActiveTab === 'matches') {
                renderMatchesTab();
                renderIntegratedMvpCard();
                setMatchSubtab(currentMatchSubtab);
            } else if (currentActiveTab === 'teams') {
                renderTeamsTab();
            } else if (currentActiveTab === 'typer' && typeof renderTyperTab === 'function') {
                renderTyperTab();
            } else {
                renderCurrentView();
            }
            updateCountdownDisplay();
        }

        function addNewMatchPrompt() {
            requireAdminAuth(() => {
                const dateStr = prompt("Podaj datę meczu (format RRRR-MM-DD, np. 2027-01-08):");
                if (!dateStr || !dateStr.trim()) return;
                const clean = dateStr.trim();
                
                if (!isValidDateKey(clean)) {
                    showToast("Błędny format daty! Użyj RRRR-MM-DD (np. 2027-01-08).");
                    return;
                }

                const [yNum, mNum] = clean.split('-').map(Number);
                const costVal = getDefaultHallCost();
                let targetMonthKey = '';
                let dupFound = false;

                commitProfileCloudMutation((stateObj) => {
                    dupFound = false;
                    if (!stateObj.months || typeof stateObj.months !== 'object') stateObj.months = {};
                    const duplicateExists = Object.values(stateObj.months).some(month =>
                        (month?.matches || []).some(match => match.date === clean)
                    );
                    if (duplicateExists) {
                        dupFound = true;
                        return false;
                    }
                    targetMonthKey = getMonthKeyForYearMonth(yNum, mNum - 1, stateObj);
                    if (!stateObj.months[targetMonthKey]) {
                        stateObj.months[targetMonthKey] = { matches: [], rozliczenia: {} };
                    }
                    if (!Array.isArray(stateObj.months[targetMonthKey].matches)) {
                        stateObj.months[targetMonthKey].matches = [];
                    }
                    stateObj.months[targetMonthKey].matches.push({
                        date: clean,
                        cost: costVal,
                        isCancelled: false,
                        attendees: [],
                        votes: {},
                        score: "",
                        teams: null,
                        mvpClosed: false
                    });
                    stateObj.months[targetMonthKey].matches.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
                    return stateObj;
                }, {
                    requireCloud: true,
                    onDone: (ok) => {
                        if (!ok) {
                            if (dupFound) showToast("Mecz z tą datą już istnieje w kalendarzu.");
                            return;
                        }
                        if (targetMonthKey && AppState.months?.[targetMonthKey]) {
                            AppState.currentMonth = targetMonthKey;
                            hasUserManuallySelectedMonth = true;
                            hasInitiallySelectedMonth = true;
                            const idx = (AppState.months[targetMonthKey].matches || []).findIndex(m => m.date === clean);
                            if (idx !== -1) AppState.currentMatchIndex = idx;
                        }
                        renderCurrentView(true);
                        showToast(`Dodano mecz: ${clean} (${targetMonthKey}) 📅`);
                    }
                });
            });
        }

        function addSpecificPlayerToMatch(name) {
            const cleanName = normalizePlayerName(name);
            if (!cleanName) return;
            if (isMatchActionPending) return;
            isMatchActionPending = true;

            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months[targetMonth]?.matches[targetMatchIndex];
            if (!currentMatch) {
                isMatchActionPending = false;
                return;
            }

            if (!isAdmin) {
                const lockStatus = isMatchSignupLocked(currentMatch);
                if (lockStatus.locked) {
                    showToast(lockStatus.message);
                    isMatchActionPending = false;
                    return;
                }
            }

            let rejectionReason = null;
            let resolvedName = cleanName;
            if (typeof setButtonLoadingState === 'function') {
                setButtonLoadingState('#fastJoinPrimaryBtn', true, '⏳ Zapisywanie...');
                setButtonLoadingState('#fastJoinSelectBtn', true, '⏳ Zapisywanie...');
            }
            atomicStateTransaction((state) => {
                rejectionReason = null;
                resolvedName = cleanName;
                const m = state.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) {
                    rejectionReason = 'missing_match';
                    return false;
                }
                if (!isAdmin) {
                    const remoteLock = isMatchSignupLocked(m, state);
                    if (remoteLock.locked) {
                        rejectionReason = remoteLock.message || 'Zapisy na ten mecz są zablokowane.';
                        return false;
                    }
                }
                if (!Array.isArray(m.attendees)) m.attendees = [];
                if (!Array.isArray(state.all_players)) state.all_players = [];

                const existingDirName = state.all_players.find(
                    p => typeof p === 'string' && p.localeCompare(cleanName, 'pl', { sensitivity: 'base' }) === 0
                );
                const canonicalName = existingDirName || cleanName;
                resolvedName = canonicalName;

                const alreadyInMatch = m.attendees.some(
                    p => typeof p === 'string' && p.localeCompare(canonicalName, 'pl', { sensitivity: 'base' }) === 0
                );
                if (alreadyInMatch) {
                    rejectionReason = 'already_signed';
                    return false;
                }

                m.attendees.push(canonicalName);
                if (!existingDirName) {
                    state.all_players.push(canonicalName);
                    if (!state.player_skills) state.player_skills = {};
                    state.player_skills[canonicalName] = 3;
                }
                return state;
            }, (success, err) => {
                isMatchActionPending = false;
                if (typeof setButtonLoadingState === 'function') {
                    setButtonLoadingState('#fastJoinPrimaryBtn', false);
                    setButtonLoadingState('#fastJoinSelectBtn', false);
                }
                if (success) {
                    renderCurrentView();
                    showToast(`Zapisano: ${resolvedName} ✅`, { type: 'success' });
                } else if (err) {
                    showToast(`Błąd zapisu: ${err.message || 'spróbuj ponownie'}`, { type: 'error' });
                } else if (rejectionReason === 'already_signed') {
                    showToast(`${resolvedName} jest już na liście tego meczu.`);
                } else if (rejectionReason === 'missing_match') {
                    renderCurrentView();
                    showToast('Nie znaleziono wybranego meczu. Odświeżono listę.');
                } else if (rejectionReason) {
                    renderCurrentView();
                    showToast(rejectionReason);
                } else {
                    renderCurrentView();
                    showToast('Nie udało się zapisać — spróbuj ponownie.');
                }
            });
        }

        function addPlayerToCurrentMatchFromSelect() {
            const select = document.getElementById('matchPlayerSelect');
            const name = select ? select.value.trim() : "";
            if (!name) {
                showToast("Wybierz swoje imię z listy rozwijanej!");
                select?.focus();
                return;
            }
            addSpecificPlayerToMatch(name);
        }

        function openGuestSignupModal() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!isAdmin && currentMatch) {
                const lockStatus = isMatchSignupLocked(currentMatch);
                if (lockStatus.locked) {
                    showToast(lockStatus.message);
                    return;
                }
            }

            setInlineAuthError('guestSignupError', '');
            const select = document.getElementById('guestSelectFromDir');
            const input = document.getElementById('guestCustomNameInput');
            if (input) input.value = '';

            if (select) {
                const attendees = currentMatch ? (currentMatch.attendees || []) : [];
                const sortedPlayers = [...AppState.all_players].sort((a, b) => a.localeCompare(b, 'pl'));

                select.innerHTML = `<option value="">-- Wybierz gracza z bazy --</option>` +
                    sortedPlayers.map(p => {
                        const isAlready = attendees.includes(p);
                        return `<option value="${escapeHtml(p)}" ${isAlready ? 'disabled' : ''}>${escapeHtml(p)}${isAlready ? ' (już na liście)' : ''}</option>`;
                    }).join('');
            }

            document.getElementById('guestSignupModal')?.classList.remove('hidden');
        }

        function closeGuestSignupModal() {
            setInlineAuthError('guestSignupError', '');
            document.getElementById('guestSignupModal')?.classList.add('hidden');
        }

        function submitGuestSignup() {
            setInlineAuthError('guestSignupError', '');
            const select = document.getElementById('guestSelectFromDir');
            const input = document.getElementById('guestCustomNameInput');
            
            let name = input ? input.value.trim() : '';
            if (!name && select && select.value) {
                name = select.value.trim();
            }

            name = normalizePlayerName(name);
            if (!name) {
                setInlineAuthError('guestSignupError', 'Wybierz gracza z listy lub wpisz imię gościa.');
                return;
            }

            addSpecificPlayerToMatch(name);
            closeGuestSignupModal();
        }

        async function removePlayerFromCurrentMatch(name) {
            if (isMatchActionPending) return;
            const isMe = (name === loggedPlayer);
            if (!isAdmin && !isMe) {
                showToast("Tylko Organizator może wypisywać innych graczy! 🔒");
                return;
            }
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months?.[targetMonth]?.matches?.[targetMatchIndex];
            if (!currentMatch) return;

            const currentPhase = getMatchLifecyclePhase(currentMatch);
            if (!isAdmin && (currentMatch.isCancelled || isMatchFinished(currentMatch) || currentPhase === 'live' || currentPhase === 'post_mvp' || currentPhase === 'finished')) {
                showToast("Nie można się wypisać — mecz jest odwołany, już trwa albo się odbył. 🔒");
                return;
            }

            const confirmedRemove = await showConfirmModal({
                title: (name === loggedPlayer) ? 'Wypisać się z meczu?' : 'Usunąć gracza z listy?',
                message: `Czy na pewno usunąć z listy gracza: ${name}?`,
                confirmText: 'Wypisz',
                danger: true
            });
            if (!confirmedRemove) return;
            const affectsPlayingSquad = getMatchPlayingSquad(currentMatch).includes(name)
                || Boolean(currentMatch.teams && ((currentMatch.teams.dark || []).includes(name) || (currentMatch.teams.light || []).includes(name)));
            if (affectsPlayingSquad && !(await confirmSquadChangeWithActiveBets(currentMatch, `Wypisanie gracza ${name}`))) return;

            isMatchActionPending = true;
            let wasInMainSquad = false;
            let firstReserve = null;
            let rejectionReason = null;

            atomicStateTransaction((state) => {
                rejectionReason = null;
                const m = state.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m || !Array.isArray(m.attendees)) return false;

                if (!isAdmin) {
                    const remotePhase = getMatchLifecyclePhase(m);
                    if (m.isCancelled || isMatchFinished(m) || remotePhase === 'live' || remotePhase === 'post_mvp' || remotePhase === 'finished') {
                        rejectionReason = 'locked_phase';
                        return false;
                    }
                }

                const oldAttendees = m.attendees;
                const playingLimit = getMatchPlayingLimit(m);
                wasInMainSquad = oldAttendees.slice(0, playingLimit).includes(name);
                firstReserve = oldAttendees.length > playingLimit ? oldAttendees[playingLimit] : null;

                m.attendees = oldAttendees.filter(p => p !== name);
                const maxExtraPossible = Math.min(2, Math.max(0, m.attendees.length - 12));
                if (Number(m.extraPlayingCount || 0) > maxExtraPossible) {
                    m.extraPlayingCount = maxExtraPossible;
                    if (m.extraPlayingCount <= 0) delete m.extraPlayingCount;
                }
                if (m.votes && m.votes[name]) {
                    delete m.votes[name];
                }
                if (m.specialVotes && m.specialVotes[name]) {
                    delete m.specialVotes[name];
                }
                if (m.mvpTieBreak && m.mvpTieBreak.votes && m.mvpTieBreak.votes[name]) {
                    delete m.mvpTieBreak.votes[name];
                }
                let squadAffected = wasInMainSquad;
                if (m.teams) {
                    const wasInTeams = (Array.isArray(m.teams.dark) && m.teams.dark.includes(name)) || (Array.isArray(m.teams.light) && m.teams.light.includes(name));
                    if (Array.isArray(m.teams.dark)) m.teams.dark = m.teams.dark.filter(p => p !== name);
                    if (Array.isArray(m.teams.light)) m.teams.light = m.teams.light.filter(p => p !== name);
                    if (wasInTeams) squadAffected = true;
                }
                if (squadAffected && typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(m);
                }
                return state;
            }, (success) => {
                isMatchActionPending = false;
                if (success) {
                    renderCurrentView();
                    const canUndoSelf = Boolean(currentPhase === 'upcoming' || currentPhase === 'scheduled' || currentPhase === 'locked_future');
                    const undoOpts = canUndoSelf
                        ? { type: 'info', duration: 5500, actionLabel: 'Cofnij', onAction: () => addSpecificPlayerToMatch(name) }
                        : { type: 'info' };
                    if (wasInMainSquad && firstReserve && firstReserve !== name) {
                        showToast(`Wypisano ${name}. ${firstReserve} awansował(a) do składu głównego! 🏐`, undoOpts);
                    } else {
                        showToast(`Wypisano: ${name}`, undoOpts);
                    }
                } else if (rejectionReason === 'locked_phase') {
                    renderCurrentView();
                    showToast("Nie można się wypisać — mecz jest odwołany, już trwa albo się odbył. 🔒");
                }
            });
        }

        function clearCurrentMatchSquadWithAuth() {
            requireAdminAuth(async () => {
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
                if (!currentMatch) return;

                const confirmed = await showConfirmModal({
                    title: 'Wyczyścić cały skład?',
                    message: `Czy na pewno wyczyścić cały skład na mecz ${currentMatch.date}? Wszyscy gracze zostaną wypisani.`,
                    confirmText: 'Wyczyść skład',
                    danger: true
                });
                if (!confirmed) return;
                if (!(await confirmSquadChangeWithActiveBets(currentMatch, 'Wyczyszczenie całego składu'))) return;

                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    m.attendees = [];
                    m.votes = {};
                    if (m.specialVotes) m.specialVotes = {};
                    if (m.mvpTieBreak) delete m.mvpTieBreak;
                    m.mvpClosed = false;
                    m.teams = null;
                    if (m.extraPlayingCount) delete m.extraPlayingCount;
                    if (typeof invalidateMatchPreLockOddsCache === 'function') {
                        invalidateMatchPreLockOddsCache(m);
                    }
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        renderCurrentView();
                        showToast("Wyczyszczono listę obecności na ten mecz! 🧹");
                    }
                });
            });
        }

        function toggleCancelCurrentMatchWithAuth() {
            requireAdminAuth(() => {
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
                if (!currentMatch) return;

                const willCancel = !currentMatch.isCancelled;
                let nextReason = '';
                if (willCancel) {
                    const input = prompt(
                        'Powód odwołania (opcjonalnie, np. Boże Narodzenie, hala zajęta — możesz zostawić puste):',
                        currentMatch.cancelReason || ''
                    );
                    if (input === null) return; // Anulowano odwołanie meczu
                    nextReason = input.trim().slice(0, 80);
                }

                let nextCancelled = false;
                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    nextCancelled = !m.isCancelled;
                    m.isCancelled = nextCancelled;
                    m.cancelReason = nextCancelled ? nextReason : '';
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        renderCurrentView();
                        showToast(nextCancelled
                            ? (nextReason ? `Mecz odwołany (${nextReason})` : "Mecz został odwołany!")
                            : "Mecz został przywrócony!");
                    }
                });
            });
        }

        function editCancelReasonPrompt() {
            requireAdminAuth(() => {
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
                if (!currentMatch || !currentMatch.isCancelled) return;

                const input = prompt(
                    'Podaj powód odwołania (np. Boże Narodzenie, hala zajęta — zostaw puste, aby usunąć):',
                    currentMatch.cancelReason || ''
                );
                if (input === null) return;
                const cleanReason = input.trim().slice(0, 80);

                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    m.cancelReason = cleanReason;
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        renderCurrentView();
                        showToast(cleanReason ? `Zapisano powód: ${cleanReason}` : 'Usunięto opis powodu odwołania.');
                    }
                });
            });
        }

        function toggleMatchSignupOverride(enableOverride) {
            requireAdminAuth(async () => {
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
                if (!currentMatch) return;

                const openInfo = getMatchSignupOpenInfo(currentMatch);
                const label = openInfo ? openInfo.openDateLabel : 'soboty 20:00';
                const confirmMsg = enableOverride
                    ? `Czy na pewno otworzyć zapisy na mecz ${currentMatch.date} wcześniej (przed ${label}) dla wszystkich graczy?`
                    : `Czy przywrócić automatyczną blokadę zapisów na mecz ${currentMatch.date} do ${label}?`;
                const confirmed = await showConfirmModal({
                    title: enableOverride ? 'Otworzyć zapisy wcześniej?' : 'Przywrócić blokadę zapisów?',
                    message: confirmMsg,
                    confirmText: enableOverride ? 'Otwórz teraz' : 'Przywróć blokadę'
                });
                if (!confirmed) return;

                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    if (enableOverride) m.signupOpenOverride = true;
                    else delete m.signupOpenOverride;
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        renderCurrentView();
                        showToast(enableOverride ? '🔓 Zapisy otwarte wcześniej dla wszystkich!' : `🔒 Przywrócono blokadę zapisów do ${label}.`);
                    }
                });
            });
        }

        function editMatchCostPrompt() {
            requireAdminAuth(() => {
                const monthData = AppState.months[AppState.currentMonth];
                const currentMatch = monthData?.matches[AppState.currentMatchIndex];
                if (!currentMatch) return;
                openAccountEditModal('match-cost', currentMatch.date || '');
            });
        }

        function toggleMatchCostFreeWithAuth() {
            editMatchCostPrompt();
        }

        function toggleReservePlayingWithAuth(targetCount = null) {
            requireAdminAuth(async () => {
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const currentMatch = AppState.months[targetMonth]?.matches?.[targetMatchIndex];
                if (!currentMatch) return;

                const attendees = currentMatch.attendees || [];
                const availableExtraPreview = Math.min(2, Math.max(0, attendees.length - 12));
                const currentExtraPreview = Math.min(2, Math.max(0, Number(currentMatch.extraPlayingCount || 0)));
                if (typeof targetCount !== 'number' && currentExtraPreview === 0 && availableExtraPreview === 0) {
                    showToast("Brak zawodników na rezerwie do włączenia!");
                    return;
                }

                const nextExtraPreview = (typeof targetCount === 'number')
                    ? Math.max(0, Math.min(availableExtraPreview, targetCount))
                    : (currentExtraPreview > 0 ? 0 : availableExtraPreview);
                if (nextExtraPreview === currentExtraPreview) return;
                if (!(await confirmSquadChangeWithActiveBets(currentMatch, 'Zmiana limitu składu meczowego'))) return;

                let newExtra = 0;
                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    const totalAttendees = (m.attendees || []).length;
                    const availableExtra = Math.min(2, Math.max(0, totalAttendees - 12));
                    const currentExtra = Math.min(2, Math.max(0, Number(m.extraPlayingCount || 0)));
                    if (typeof targetCount === 'number') {
                        newExtra = Math.max(0, Math.min(availableExtra, targetCount));
                    } else {
                        newExtra = currentExtra > 0 ? 0 : availableExtra;
                    }
                    if (newExtra === currentExtra) return false;
                    if (newExtra > 0) m.extraPlayingCount = newExtra;
                    else delete m.extraPlayingCount;

                    const activeSquad = getMatchPlayingSquad(m);
                    if (m.teams) {
                        if (Array.isArray(m.teams.dark)) {
                            m.teams.dark = m.teams.dark.filter(p => activeSquad.includes(p));
                        }
                        if (Array.isArray(m.teams.light)) {
                            m.teams.light = m.teams.light.filter(p => activeSquad.includes(p));
                        }
                    }
                    if (typeof invalidateMatchPreLockOddsCache === 'function') {
                        invalidateMatchPreLockOddsCache(m);
                    }
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        renderCurrentView();
                        if (newExtra > 0) {
                            showToast(`Włączono grę ze zmianami (+${newExtra} z rezerwy, łącznie ${12 + newExtra} os.)! 🔄`);
                        } else {
                            showToast("Przywrócono standardowy skład 12-osobowy (rezerwa oczekuje). 📋");
                        }
                    }
                });
            });
        }

