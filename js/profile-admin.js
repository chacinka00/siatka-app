        // ================= TAB 5: MÓJ PROFIL & PANEL ORGANIZATORA =================
        function renderProfileTab() {
            const container = document.getElementById('profileMainContainer');
            if (!container) return;

            const existingDetails = document.getElementById('adminPlayerSkillsDetails');
            if (existingDetails) {
                lastSkillsDetailsOpen = Boolean(existingDetails.open);
            }
            const existingGrid = document.getElementById('playerSkillsGrid');
            if (existingGrid && existingGrid.scrollTop > 0) {
                lastSkillsGridScrollTop = existingGrid.scrollTop;
            }
            const existingSearch = document.getElementById('playerSkillsSearch');
            if (existingSearch) {
                lastSkillsSearchQuery = existingSearch.value || '';
            }
            const existingResetSelect = document.getElementById('resetPinPlayerSelect');
            const savedResetPinVal = existingResetSelect ? existingResetSelect.value : '';
            const savedWinY = window.scrollY || document.documentElement.scrollTop || 0;

            if (!loggedPlayer) {
                // Widok logowania / rejestracji PIN-em (zwięzły, bez powtórzeń)
                const sortedPlayers = [...(AppState.all_players || [])].sort((a, b) => a.localeCompare(b, 'pl'));
                container.innerHTML = `
                    <div class="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4 max-w-md mx-auto">
                        <div class="text-center space-y-1.5 pb-2 border-b border-slate-800">
                            <div class="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-500 to-sky-500 p-0.5 shadow-lg flex items-center justify-center">
                                <span class="text-2xl">👤</span>
                            </div>
                            <h2 class="text-lg font-black text-white leading-tight">Strefa Gracza</h2>
                            <p class="text-xs text-slate-400 leading-snug">Zaloguj się PIN-em do zapisów 1-klikiem, statystyk i Typera.</p>
                        </div>

                        <p id="profileAuthError" class="hidden text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-800/70 rounded-xl px-3 py-2 text-center leading-snug"></p>

                        <form onsubmit="event.preventDefault(); handlePlayerLogin();" class="space-y-3">
                            <div>
                                <label for="loginPlayerSelect" class="block text-xs font-bold text-slate-300 mb-1">1. Wybierz swój profil:</label>
                                <div class="relative">
                                    <select id="loginPlayerSelect" onchange="checkPlayerHasPin(this.value)" required class="w-full appearance-none bg-slate-950 border border-slate-700 text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-3 focus:outline-none focus:border-emerald-500 cursor-pointer">
                                        <option value="">-- Wybierz siebie z listy --</option>
                                        ${sortedPlayers.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
                                    </select>
                                    <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                </div>
                            </div>

                            <div id="pinInputGroup" class="space-y-1">
                                <label for="loginPinInput" id="pinInputLabel" class="block text-xs font-bold text-slate-300">2. Twój 4-cyfrowy PIN:</label>
                                <div class="relative flex items-center">
                                    <input id="loginPinInput" type="password" maxlength="6" inputmode="numeric" autocomplete="current-password" placeholder="••••" required class="w-full bg-slate-950 border border-slate-700 text-center font-mono text-lg tracking-widest font-black text-emerald-400 rounded-xl pl-11 pr-11 py-2.5 focus:outline-none focus:border-emerald-500">
                                    <button type="button" onclick="togglePinFieldVisibility('loginPinInput', this)" aria-label="Pokaż lub ukryj PIN" aria-pressed="false" class="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl text-slate-400 hover:text-white flex items-center justify-center text-sm transition cursor-pointer">👁️</button>
                                </div>
                                <p id="pinHelpText" class="text-[10px] text-slate-400 leading-snug">Podaj swój PIN lub ustal nowy przy pierwszym wejściu.</p>
                            </div>

                            <button type="submit" class="w-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black py-3 rounded-2xl text-xs transition shadow-lg shadow-emerald-500/20">
                                Otwórz mój profil 🚀
                            </button>

                            <button type="button" onclick="openWelcomeGateModal(); showWelcomeRegisterView(true);" class="w-full bg-indigo-950/40 hover:bg-indigo-900/50 border border-indigo-800/60 text-indigo-300 font-bold py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-1.5">
                                <span>✨</span>
                                <span>Nie ma Cię na liście? Stwórz profil</span>
                            </button>
                        </form>
                    </div>

                    <!-- Motyw aplikacji (dla gościa) -->
                    <div class="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3 max-w-md mx-auto mt-3.5">
                        <div class="flex items-center justify-between gap-2">
                            <h3 class="text-sm font-black text-white flex items-center gap-1.5">
                                <span>🎨</span> Motyw aplikacji
                            </h3>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap shrink-0">
                                5 motywów
                            </span>
                        </div>
                        <div id="unloggedThemePickerContainer" class="space-y-2">
                            ${getThemePickerHtml()}
                        </div>
                    </div>
                `;
                return;
            }

            // Zalogowany użytkownik — 1 wspólny pakiet statystyk (spójny z playerCardModal i Rankingiem)
            const activeProfileYear = getProfileActiveYearKey(AppState);
            const statsBundle = getPlayerUnifiedStatsBundle(loggedPlayer, activeProfileYear);
            const { totalGames, mvpWins, attendancePercent } = statsBundle.badgeInfo;
            const playerHistory = calculatePlayerMatchHistory(loggedPlayer, statsBundle.yearState);
            const profileTrophiesHtml = renderPlayerSeasonTrophiesBarHtml(loggedPlayer, AppState);
            const profileYearSwitcherHtml = renderCompactYearSwitcherHtml(activeProfileYear, 'setProfileYearFilter', AppState);
            const availProfileYears = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(AppState) : [];
            const isOrganizer = (loggedPlayer === ORGANIZER_NAME) || isAdmin;

            // Status na najbliższy mecz (konkret zamiast ogólnika)
            const upcomingMatch = (typeof getPendingUpcomingMatch === 'function')
                ? getPendingUpcomingMatch()
                : AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
            let nextMatchStatusHtml = '';
            if (upcomingMatch && upcomingMatch.date) {
                const dParts = upcomingMatch.date.split('-');
                const shortDate = dParts.length === 3 ? `${dParts[2]}.${dParts[1]}` : upcomingMatch.date;
                const upAttendees = Array.isArray(upcomingMatch.attendees) ? upcomingMatch.attendees : [];
                const isSignedUp = upAttendees.includes(loggedPlayer);
                const isMainSquad = getMatchPlayingSquad(upcomingMatch).includes(loggedPlayer);
                if (isMainSquad) {
                    nextMatchStatusHtml = `<button type="button" onclick="switchTab('matches')" class="text-[11px] font-bold text-emerald-400 hover:underline mt-0.5 text-left leading-snug block">✅ Grasz w piątek (${shortDate}) • Skład</button>`;
                } else if (isSignedUp) {
                    nextMatchStatusHtml = `<button type="button" onclick="switchTab('matches')" class="text-[11px] font-bold text-amber-300 hover:underline mt-0.5 text-left leading-snug block">⏳ Rezerwa na piątek (${shortDate})</button>`;
                } else {
                    nextMatchStatusHtml = `<button type="button" onclick="switchTab('matches')" class="text-[11px] font-bold text-sky-400 hover:underline mt-0.5 text-left leading-snug block">📅 Piątek (${shortDate}) — Zapisz się&nbsp;➔</button>`;
                }
            }

            // Baner głosowania MVP + pełna obsługa Dogrywki (mvpTieBreak)
            const latestPlayed = getLatestPlayedMatchInfo();
            const latestMatch = latestPlayed?.match || null;
            const latestAttendees = latestMatch ? getMatchPlayingSquad(latestMatch) : [];
            const latestRunoff = latestMatch ? getValidMatchMvpRunoffState(latestMatch) : null;
            const latestValidVotes = latestMatch ? getValidMatchMvpVotes(latestMatch) : {};
            const isLatestMvpOpen = Boolean(latestMatch && !isMvpVotingFinished(latestMatch) && latestAttendees.includes(loggedPlayer));
            const needsMainMvpVote = isLatestMvpOpen && !latestRunoff && latestMatch.mvpClosed !== true && !latestValidVotes[loggedPlayer];
            const needsRunoffVote = Boolean(
                isLatestMvpOpen &&
                latestRunoff &&
                !latestRunoff.isFinished &&
                latestRunoff.eligibleVoters.includes(loggedPlayer) &&
                !latestRunoff.validVotes[loggedPlayer]
            );
            const needsMvpAction = needsMainMvpVote || needsRunoffVote;

            if (!isOrganizer && currentProfileSubtab === 'admin') {
                currentProfileSubtab = 'stats';
            }
            if (isOrganizer && currentProfileSubtab === 'settings') {
                currentProfileSubtab = 'admin';
            }

            const currentThemeId = localStorage.getItem('siatka_app_theme') || 'haaland-dark';
            const themeNames = {
                'haaland-dark': { name: 'Błękit Ciemny', icon: '🌙' },
                'haaland-light': { name: 'Błękit Jasny', icon: '☀️' },
                'mercurial-dark': { name: 'Róż Ciemny', icon: '🌙' },
                'mercurial-light': { name: 'Róż Jasny', icon: '☀️' },
                'classic': { name: 'Klasyczny', icon: '🏐' }
            };
            const activeThemeInfo = themeNames[currentThemeId] || { name: 'Błękit Ciemny', icon: '🌙' };

            const sortedPinPlayers = [...(AppState.all_players || [])]
                .filter(p => p !== ORGANIZER_NAME)
                .sort((a, b) => a.localeCompare(b, 'pl'));

            container.innerHTML = `
                <!-- 1. Karta Główna Gracza (Player Hub) -->
                <div class="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3.5 relative overflow-hidden">
                    <div class="flex items-start justify-between gap-2.5">
                        <div class="flex items-center gap-3 min-w-0 flex-1">
                            <button type="button" onclick="openAvatarPickerModal()" title="Zmień awatar" class="relative cursor-pointer shrink-0 active:scale-95 transition">
                                ${getPlayerAvatarHtml(loggedPlayer, 'lg')}
                                <span class="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 text-slate-950 rounded-full flex items-center justify-center text-[10px] shadow-md border border-slate-900">
                                    📷
                                </span>
                            </button>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <h2 class="text-base sm:text-lg font-black text-white whitespace-normal break-words leading-tight">${escapeHtml(loggedPlayer)}</h2>
                                    <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${isOrganizer ? 'bg-amber-950 text-amber-300 border border-amber-800' : 'bg-emerald-950 text-emerald-400 border border-emerald-800'}">
                                        ${isOrganizer ? '👑 Organizator' : '🏐 Zawodnik'}
                                    </span>
                                </div>
                                ${profileTrophiesHtml ? `<div class="flex flex-wrap items-center gap-1 mt-1">${profileTrophiesHtml}</div>` : ''}
                                ${nextMatchStatusHtml}
                            </div>
                        </div>

                        <button type="button" onclick="logoutPlayerAccount()" title="Wyloguj z profilu" class="text-[11px] sm:text-xs text-rose-400 hover:text-rose-300 font-bold bg-slate-950 border border-slate-800 px-2.5 py-1.5 rounded-xl transition active:scale-95 shrink-0 whitespace-nowrap">
                            Wyloguj 🚪
                        </button>
                    </div>

                    ${needsMvpAction ? `
                        <div class="profile-vote-alert-banner bg-gradient-to-r from-amber-500/20 via-amber-950/40 to-slate-900 border-2 border-amber-500/60 rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-lg shadow-amber-500/10 flex-wrap">
                            <div class="flex items-center gap-2.5 min-w-0 flex-1">
                                <span class="text-2xl shrink-0">${needsRunoffVote ? '⚔️' : '🗳️'}</span>
                                <div class="min-w-0">
                                    <span class="text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-2 py-0.5 rounded-md inline-block">${needsRunoffVote ? 'Dogrywka MVP!' : 'Głosowanie MVP!'}</span>
                                    <p class="text-xs font-bold text-white whitespace-normal break-words leading-tight mt-0.5">Mecz ${escapeHtml(latestMatch.date || '')}</p>
                                    <p class="text-[11px] text-amber-200/90 mt-0.5 leading-snug">${needsRunoffVote ? 'Remis w głosowaniu — oddaj decydujący głos!' : 'Grałeś w meczu — oddaj swój głos!'}</p>
                                </div>
                            </div>
                            <button type="button" onclick="jumpToRecentMvp()" class="shrink-0 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs transition shadow-md shadow-amber-500/20 whitespace-nowrap">
                                Głosuj ➔
                            </button>
                        </div>
                    ` : ''}

                    ${profileYearSwitcherHtml}

                    <!-- KPI 3-box -->
                    <div class="grid grid-cols-3 gap-2 text-center text-xs">
                        <div class="profile-kpi-box bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5">
                            <span class="text-[10px] text-slate-400 font-semibold block leading-tight">Mecze</span>
                            <span class="text-base sm:text-lg font-black text-emerald-400 font-mono block mt-0.5">${totalGames}</span>
                        </div>
                        <div class="profile-kpi-box bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5">
                            <span class="text-[10px] text-slate-400 font-semibold block leading-tight">MVP</span>
                            <span class="text-base sm:text-lg font-black text-amber-300 font-mono block mt-0.5">${mvpWins} 👑</span>
                        </div>
                        <div class="profile-kpi-box bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5">
                            <span class="text-[10px] text-slate-400 font-semibold block leading-tight">Frekwencja</span>
                            <span class="text-base sm:text-lg font-black text-sky-400 font-mono block mt-0.5">${attendancePercent}%</span>
                        </div>
                    </div>
                </div>

                <!-- Przełącznik Segmentowy (Sub-tabs Profilu) -->
                <div class="bg-slate-900/90 border border-slate-800/80 p-1 rounded-2xl grid grid-cols-3 gap-1 text-xs font-bold shadow-md">
                    <button type="button" id="profileSubtabBtn-stats" onclick="setProfileSubtab('stats')" class="py-2 px-1 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 text-[11px] sm:text-xs whitespace-nowrap min-w-0 shrink-0">
                        <span>📊</span>
                        <span>Staty</span>
                    </button>
                    <button type="button" id="profileSubtabBtn-chronicle" onclick="setProfileSubtab('chronicle')" class="py-2 px-1 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 text-[11px] sm:text-xs whitespace-nowrap min-w-0 shrink-0">
                        <span>📜</span>
                        <span>Kronika</span>
                    </button>
                    ${isOrganizer ? `
                    <button type="button" id="profileSubtabBtn-admin" onclick="setProfileSubtab('admin')" class="py-2 px-1 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 text-[11px] sm:text-xs whitespace-nowrap min-w-0 shrink-0">
                        <span>👑</span>
                        <span>Admin</span>
                    </button>
                    ` : `
                    <button type="button" id="profileSubtabBtn-settings" onclick="setProfileSubtab('settings')" class="py-2 px-1 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 text-[11px] sm:text-xs whitespace-nowrap min-w-0 shrink-0">
                        <span>⚙️</span>
                        <span>Konto</span>
                    </button>
                    `}
                </div>

                <!-- PODWIDOK 1: STATYSTYKI (WSPÓLNY KOMPONENT Z KARTĄ GRACZA) -->
                <div id="profileSubtabContainer-stats" class="space-y-3">
                    ${renderPlayerStatsPanelHtml(loggedPlayer, { includeKpiBoxes: false, isModal: false, bundle: statsBundle, yearKey: activeProfileYear, switchYearFn: 'setProfileYearFilter' })}
                </div>

                <!-- PODWIDOK 2: KRONIKA (HISTORIA SPOTKAŃ) -->
                <div id="profileSubtabContainer-chronicle" class="space-y-3 hidden">
                    <div class="bg-slate-900/80 border border-slate-800/80 rounded-3xl p-3.5 sm:p-4 space-y-2.5 text-xs shadow-sm">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                                <span>📜</span> Moje mecze${activeProfileYear !== 'all' ? ` ${escapeHtml(activeProfileYear)}` : ''} (${playerHistory.length})
                            </span>
                            <span class="text-[10px] text-slate-400 font-mono">Dotknij po raport</span>
                        </div>
                        <div class="space-y-1.5">
                            ${playerHistory.length ? playerHistory.map(h => {
                                let outcomeBadge = `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 whitespace-nowrap">⏳ Zapisany</span>`;
                                if (h.outcome === 'win') outcomeBadge = `<span class="text-[9.5px] font-black px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-400 border border-emerald-800 whitespace-nowrap">🏆 Wygrana</span>`;
                                else if (h.outcome === 'loss') outcomeBadge = `<span class="text-[9.5px] font-black px-2 py-0.5 rounded-md bg-rose-950 text-rose-400 border border-rose-800 whitespace-nowrap">❌ Porażka</span>`;
                                else if (h.outcome === 'draw') outcomeBadge = `<span class="text-[9.5px] font-black px-2 py-0.5 rounded-md bg-sky-950 text-sky-300 border border-sky-800 whitespace-nowrap">🤝 Remis</span>`;
                                else if (h.outcome === 'archived') outcomeBadge = `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-slate-900 text-slate-300 border border-slate-700 whitespace-nowrap">✅ Rozegrany</span>`;

                                return `
                                    <div onclick="openArchivedMatchModal(${toInlineArgument(h.date)}, ${toInlineArgument(h.monthName)})" class="bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer transition active:scale-[0.99] group">
                                        <div class="min-w-0">
                                            <div class="flex items-center gap-1.5 flex-wrap">
                                                <span class="font-bold font-mono text-white group-hover:text-emerald-300 transition">${escapeHtml(h.date)}</span>
                                                <span class="text-[10px] text-slate-400">${escapeHtml(h.monthName)}</span>
                                                ${h.isMvpWinner ? `<span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 whitespace-nowrap">👑 MVP</span>` : ''}
                                            </div>
                                            <p class="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1 flex-wrap whitespace-normal break-words leading-tight">
                                                <span>${h.hasTeams ? (h.isDark ? '⬛' : '⬜') : '🏐'} ${escapeHtml(h.teamName)}</span>
                                                <span class="text-slate-600">•</span>
                                                <span class="font-mono text-slate-300">${escapeHtml(h.score)}</span>
                                            </p>
                                        </div>
                                        <div class="shrink-0 flex items-center gap-1.5">
                                            ${outcomeBadge}
                                            <span class="text-slate-500 group-hover:text-emerald-400 font-bold text-xs transition">➔</span>
                                        </div>
                                    </div>
                                `;
                            }).join('') : `
                                <div class="p-3.5 text-center text-xs text-slate-500 bg-slate-950/60 rounded-xl border border-slate-800/60 space-y-2">
                                    <p>Brak występów${activeProfileYear !== 'all' ? ` w sezonie ${escapeHtml(activeProfileYear)}` : ''} — zapisz się na piątek&nbsp;🏐</p>
                                    ${activeProfileYear !== '2026' && availProfileYears.includes('2026') ? `
                                        <button type="button" onclick="setProfileYearFilter('2026')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold text-[11px] transition active:scale-95 cursor-pointer">
                                            🏆 Zobacz mecze z 2026 ➔
                                        </button>
                                    ` : ''}
                                </div>
                            `}
                        </div>
                    </div>
                </div>

                <!-- PODWIDOK 3 (ZAWODNIK): KONTO I USTAWIENIA -->
                ${!isOrganizer ? `
                <div id="profileSubtabContainer-settings" class="space-y-3 hidden">
                    ${renderPersonalSettingsCardsHtml(loggedPlayer, activeThemeInfo, false)}
                </div>
                ` : ''}

                <!-- PODWIDOK 3 (ORGANIZATOR): PANEL ORGANIZATORA + MOJE KONTO -->
                ${isOrganizer ? `
                <div id="profileSubtabContainer-admin" class="space-y-3.5 hidden">
                    <div class="bg-gradient-to-br from-slate-900 via-amber-950/20 to-slate-950 border border-amber-800/60 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3.5">
                        <div class="flex items-center justify-between border-b border-amber-800/40 pb-2.5 gap-2">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center text-base shrink-0">
                                    👑
                                </div>
                                <h3 class="font-black text-sm sm:text-base text-white leading-tight">Panel Organizatora</h3>
                            </div>
                            <span class="text-[9px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full shrink-0">
                                Admin
                            </span>
                        </div>

                        <!-- GRUPA 1: Hala i godziny -->
                        <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2.5">
                            <div class="flex items-center justify-between gap-2">
                                <h4 class="font-extrabold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
                                    <span>⚙️</span> Hala i godziny
                                </h4>
                                <span class="text-[10px] font-mono font-bold text-emerald-400">${getDefaultHallCost()} zł</span>
                            </div>
                            <div class="bg-slate-900/90 border border-slate-800/90 rounded-xl p-2.5 space-y-1.5 text-xs text-slate-300">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-slate-400 shrink-0">⏰ Zbiórka / gra</span>
                                    <strong class="text-emerald-400 font-mono font-bold text-right whitespace-nowrap">${escapeHtml(AppState.settings?.warmupTime || DEFAULT_SETTINGS.warmupTime)} • ${escapeHtml(AppState.settings?.startTime || DEFAULT_SETTINGS.startTime)}–${escapeHtml(AppState.settings?.gameEndTime || DEFAULT_SETTINGS.gameEndTime)}</strong>
                                </div>
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-slate-400 shrink-0">📍 Hala</span>
                                    <strong class="text-slate-200 text-right whitespace-normal break-words leading-tight">${escapeHtml(AppState.settings?.hallAddress || DEFAULT_SETTINGS.hallAddress)}</strong>
                                </div>
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-slate-400 shrink-0">📲 BLIK</span>
                                    <strong class="text-emerald-400 font-mono font-bold whitespace-nowrap">${escapeHtml(getConfiguredBlikPhone() || 'Nie ustawiono')}</strong>
                                </div>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <button type="button" onclick="openGroupSettingsModal()" class="w-full bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/50 text-slate-200 font-bold py-2.5 px-3 rounded-xl text-xs transition active:scale-95 flex items-center justify-center gap-1.5">
                                    <span class="text-amber-400">⚙️</span> Ustawienia hali
                                </button>
                                <button type="button" onclick="openAddMonthModal()" class="w-full bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-700/70 hover:border-emerald-400 text-emerald-300 font-bold py-2.5 px-3 rounded-xl text-xs transition active:scale-95 flex items-center justify-center gap-1.5">
                                    <span>📅</span> Dodaj miesiąc
                                </button>
                            </div>
                        </div>

                        <!-- GRUPA 2: Messenger / Dłużnicy -->
                        <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <h4 class="font-extrabold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
                                    <span>📢</span> Messenger
                                </h4>
                                <span class="text-[9px] text-indigo-300 font-bold bg-indigo-950/80 px-2 py-0.5 rounded-full border border-indigo-800/80 whitespace-nowrap shrink-0">1-Klik</span>
                            </div>
                            <p class="text-[10.5px] text-slate-400 leading-snug">Gotowa lista nieopłaconych składek z kwotami i BLIK na czat ekipy.</p>
                            <button type="button" onclick="copyDebtorsListMessage()" class="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black py-2.5 rounded-xl text-xs transition shadow-md flex items-center justify-center gap-1.5">
                                <span>📢</span> Kopiuj listę dłużników
                            </button>
                        </div>

                        <!-- GRUPA 3: Oceny umiejętności (Balans 6v6) -->
                        <details id="adminPlayerSkillsDetails" ${lastSkillsDetailsOpen ? 'open' : ''} ontoggle="lastSkillsDetailsOpen = this.open" class="group bg-slate-950 border border-indigo-900/40 rounded-2xl overflow-hidden shadow-sm">
                            <summary class="p-3 flex items-center justify-between gap-2 cursor-pointer list-none select-none hover:bg-slate-900/50 transition">
                                <div class="flex items-center gap-2 min-w-0">
                                    <span class="text-base shrink-0">🤫</span>
                                    <div class="min-w-0">
                                        <h4 class="font-extrabold text-xs text-indigo-300 uppercase tracking-wider leading-tight">Oceny graczy (1–5★)</h4>
                                        <p class="text-[10px] text-slate-400 leading-tight mt-0.5">Używane do balansu składów 6v6</p>
                                    </div>
                                </div>
                                <span class="text-xs text-slate-400 group-open:rotate-180 transition-transform duration-200 shrink-0">▼</span>
                            </summary>
                            <div class="p-3 pt-0 space-y-2.5 border-t border-slate-800/60 mt-1">
                                <div class="space-y-1.5 pt-2">
                                    <input type="search" id="playerSkillsSearch" aria-label="Szukaj gracza" value="${escapeHtml(lastSkillsSearchQuery)}" oninput="lastSkillsSearchQuery = this.value; renderPlayerSkillsGrid()" placeholder="🔍 Szukaj gracza..." class="w-full bg-slate-900/90 border border-slate-800 focus:border-amber-400 text-xs text-slate-100 placeholder-slate-500 rounded-xl px-3 py-2 focus:outline-none transition">
                                    <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[9.5px] text-slate-400 px-2 py-1 bg-slate-900/40 rounded-lg border border-slate-800/50">
                                        <span class="font-semibold">1★ Start</span>
                                        <span class="text-slate-600">•</span>
                                        <span class="text-slate-300 font-semibold">2★ Solid</span>
                                        <span class="text-slate-600">•</span>
                                        <span class="text-blue-300 font-semibold">3★ Średni</span>
                                        <span class="text-slate-600">•</span>
                                        <span class="text-amber-300 font-semibold">4★ Lider</span>
                                        <span class="text-slate-600">•</span>
                                        <span class="text-amber-400 font-bold">5★ PRO</span>
                                    </div>
                                </div>
                                <div id="playerSkillsGrid" onscroll="if (this.scrollTop > 0) lastSkillsGridScrollTop = this.scrollTop;" class="space-y-2 max-h-80 overflow-y-auto pr-1">
                                    <!-- Populated dynamically -->
                                </div>
                            </div>
                        </details>

                        <!-- GRUPA 4: Baza graczy, PIN-y i kopie -->
                        <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-3.5">
                            <div class="flex items-center justify-between border-b border-slate-800/60 pb-2 gap-2">
                                <h4 class="font-extrabold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
                                    <span>👥</span> Baza i bezpieczeństwo
                                </h4>
                                <span class="text-[9.5px] font-mono text-slate-400">${(AppState.all_players || []).length} graczy</span>
                            </div>

                            <!-- 4A: Reset PIN-u -->
                            <div class="space-y-1.5">
                                <label for="resetPinPlayerSelect" class="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                                    <span>🔑</span> Reset PIN-u gracza
                                </label>
                                <div class="flex flex-col sm:flex-row gap-2">
                                    <div class="relative flex-1 min-w-0">
                                        <select id="resetPinPlayerSelect" class="w-full appearance-none bg-slate-900 border border-slate-700 text-xs text-white rounded-xl pl-3 pr-9 py-2.5 focus:outline-none focus:border-amber-500 cursor-pointer">
                                            <option value="">-- Wybierz gracza --</option>
                                            ${sortedPinPlayers.map(p => `
                                                <option value="${escapeHtml(p)}" ${savedResetPinVal === p ? 'selected' : ''}>${escapeHtml(p)}${AppState.player_pins?.[p] ? ' (ma PIN)' : ' (brak PIN)'}</option>
                                            `).join('')}
                                        </select>
                                        <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                    </div>
                                    <button type="button" onclick="resetSelectedPlayerPin()" class="w-full sm:w-auto shrink-0 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs transition shadow flex items-center justify-center gap-1.5 whitespace-nowrap">
                                        <span>🔑</span> Resetuj PIN
                                    </button>
                                </div>
                            </div>

                            <!-- 4B: Dodaj / edytuj gracza -->
                            <div class="space-y-2 pt-2 border-t border-slate-800/60">
                                <label for="newPlayerNameInput" class="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                                    <span>👤</span> Baza zawodników
                                </label>
                                <form onsubmit="event.preventDefault(); addNewPlayerToDirectory();" class="flex gap-2">
                                    <input id="newPlayerNameInput" type="text" placeholder="Imię i nazwisko..." class="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500">
                                    <button type="submit" class="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs transition active:scale-95 whitespace-nowrap">
                                        Dodaj
                                    </button>
                                </form>
                                <div id="playerDirectoryTags" class="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pt-1">
                                    <!-- Populated dynamically -->
                                </div>
                            </div>

                            <!-- 4C: Kopia zapasowa -->
                            <div class="space-y-2 pt-2 border-t border-slate-800/60">
                                <span class="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                                    <span>💾</span> Kopia bazy
                                </span>
                                <div class="grid grid-cols-3 gap-1.5 text-[11px] sm:text-xs">
                                    <button type="button" onclick="exportDataJSON()" class="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 px-2 py-2 rounded-xl font-semibold transition active:scale-95 text-center leading-tight">
                                        📥 Pobierz
                                    </button>
                                    <label class="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 px-2 py-2 rounded-xl font-semibold transition cursor-pointer active:scale-95 text-center leading-tight flex items-center justify-center">
                                        <span>📤 Wgraj</span>
                                        <input type="file" onchange="importDataJSON(event)" accept=".json" class="hidden">
                                    </label>
                                    <button type="button" onclick="resetToInitialDataWithAuth()" class="bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-900/50 px-2 py-2 rounded-xl font-semibold transition active:scale-95 text-center leading-tight">
                                        🔄 Reset
                                    </button>
                                </div>
                                <button type="button" onclick="checkEmergencyLocalStorageBackup()" class="w-full bg-amber-950/40 hover:bg-amber-900/60 border border-amber-800/60 text-amber-300 font-bold py-2 px-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 active:scale-95">
                                    <span>🛡️</span>
                                    <span>Przywróć kopię z telefonu</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    ${renderPersonalSettingsCardsHtml(loggedPlayer, activeThemeInfo, true)}
                </div>
                ` : ''}
            `;

            if (isOrganizer) {
                renderPlayerSkillsGrid();
                renderPlayerDirectoryTags();
            }

            setProfileSubtab(currentProfileSubtab);

            if (savedWinY > 0) {
                window.scrollTo({ top: savedWinY, behavior: 'instant' });
                requestAnimationFrame(() => {
                    window.scrollTo({ top: savedWinY, behavior: 'instant' });
                });
            }
        }

        // ================= ATOMIC PROFILE / ADMIN CLOUD HELPER =================
        function commitProfileCloudMutation(mutatorFn, options = {}) {
            const { requireCloud = true, offlineFallback = !db, onDone = null } = options;

            if (db && !hasLoadedRemoteState && requireCloud) {
                showToast(navigator.onLine === false
                    ? 'Brak internetu — zmiana nie została zapisana w chmurze.'
                    : 'Łączenie z bazą... poczekaj sekundę na diodę LIVE ⏳', { type: navigator.onLine === false ? 'error' : 'warning' });
                if (onDone) onDone(false, 'waiting_cloud');
                return false;
            }

            if (db && isOnlineSync && hasLoadedRemoteState && typeof atomicStateTransaction === 'function') {
                atomicStateTransaction((remoteState) => {
                    if (!remoteState || typeof remoteState !== 'object') return false;
                    if (!Array.isArray(remoteState.all_players)) remoteState.all_players = [];
                    if (!remoteState.player_pins || typeof remoteState.player_pins !== 'object') remoteState.player_pins = {};
                    if (!remoteState.player_skills || typeof remoteState.player_skills !== 'object') remoteState.player_skills = {};
                    if (!remoteState.player_avatars || typeof remoteState.player_avatars !== 'object') remoteState.player_avatars = {};
                    if (!remoteState.base_games || typeof remoteState.base_games !== 'object') remoteState.base_games = {};
                    return mutatorFn(remoteState);
                }, (committed, err) => {
                    if (onDone) onDone(Boolean(committed), err);
                });
                return true;
            }

            if (!offlineFallback) {
                showToast(navigator.onLine === false
                    ? 'Brak internetu — zmiana nie została zapisana w chmurze.'
                    : 'Brak połączenia z chmurą — poczekaj na diodę LIVE i spróbuj ponownie.', { type: 'error' });
                if (onDone) onDone(false, 'offline');
                return false;
            }

            if (!Array.isArray(AppState.all_players)) AppState.all_players = [];
            if (!AppState.player_pins || typeof AppState.player_pins !== 'object') AppState.player_pins = {};
            if (!AppState.player_skills || typeof AppState.player_skills !== 'object') AppState.player_skills = {};
            if (!AppState.player_avatars || typeof AppState.player_avatars !== 'object') AppState.player_avatars = {};
            if (!AppState.base_games || typeof AppState.base_games !== 'object') AppState.base_games = {};

            const res = mutatorFn(AppState);
            if (res === false) {
                if (onDone) onDone(false, 'aborted');
                return false;
            }
            syncState();
            renderCurrentView();
            if (onDone) onDone(true, 'local');
            return true;
        }

        // ================= WELCOME GATE & LOGIN LOGIC =================
        function setInlineAuthError(elementId, message) {
            const el = document.getElementById(elementId);
            if (!el) {
                if (message) showToast(message);
                return;
            }
            if (message) {
                el.innerText = message;
                el.classList.remove('hidden');
            } else {
                el.innerText = '';
                el.classList.add('hidden');
            }
        }

        function openWelcomeGateModal(options = {}) {
            const modal = document.getElementById('welcomeGateModal');
            const select = document.getElementById('welcomePlayerSelect');
            const pinInput = document.getElementById('welcomePinInput');
            const label = document.getElementById('welcomePinInputLabel');
            const help = document.getElementById('welcomePinHelpText');

            if (!modal || !select) return;

            const isAlreadyOpen = !modal.classList.contains('hidden');
            const preserve = Boolean(options.preserveInput && isAlreadyOpen);
            const prevSelected = preserve ? select.value : '';

            const sortedPlayers = [...(AppState.all_players || [])].sort((a, b) => a.localeCompare(b, 'pl'));
            select.innerHTML = `
                <option value="">-- Wybierz zawodnika --</option>
                ${sortedPlayers.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
            `;

            if (preserve) {
                if (prevSelected && sortedPlayers.includes(prevSelected)) {
                    select.value = prevSelected;
                    checkWelcomePlayerHasPin(prevSelected);
                }
                return;
            }

            setInlineAuthError('welcomeAuthError', '');
            if (pinInput) pinInput.value = '';
            if (label) label.innerText = '2. Twój 4-cyfrowy PIN:';
            if (help) help.innerText = 'Podaj swój PIN lub ustal nowy przy pierwszym wejściu.';
            showWelcomeRegisterView(false);

            modal.classList.remove('hidden');
        }

        function closeWelcomeGateModal() {
            const modal = document.getElementById('welcomeGateModal');
            if (modal) modal.classList.add('hidden');
            setInlineAuthError('welcomeAuthError', '');
            showWelcomeRegisterView(false);
        }

        function showWelcomeRegisterView(show) {
            const loginForm = document.getElementById('welcomeLoginForm');
            const regForm = document.getElementById('welcomeRegisterForm');
            const title = document.getElementById('welcomeModalTitle');
            const sub = document.getElementById('welcomeModalSubtitle');
            setInlineAuthError('welcomeAuthError', '');

            if (show) {
                if (loginForm) loginForm.classList.add('hidden');
                if (regForm) regForm.classList.remove('hidden');
                if (title) title.innerText = "Nowy profil 🏐";
                if (sub) sub.innerText = "Podaj imię, nazwisko i 4-cyfrowy PIN:";
                const nameInput = document.getElementById('regPlayerName');
                if (nameInput) { nameInput.value = ''; nameInput.focus(); }
                const pinInput = document.getElementById('regPlayerPin');
                if (pinInput) pinInput.value = '';
            } else {
                if (regForm) regForm.classList.add('hidden');
                if (loginForm) loginForm.classList.remove('hidden');
                if (title) title.innerText = "Siatkówka Piątek 🏐";
                if (sub) sub.innerText = "Wybierz swój profil i wpisz PIN:";
            }
        }

        function handleWelcomeRegister() {
            setInlineAuthError('welcomeAuthError', '');
            if (db && !hasLoadedRemoteState) {
                setInlineAuthError('welcomeAuthError', 'Łączenie z bazą... poczekaj sekundę na zieloną diodę LIVE.');
                return;
            }
            const nameInput = document.getElementById('regPlayerName');
            const pinInput = document.getElementById('regPlayerPin');
            const rawName = nameInput ? nameInput.value : '';
            const pin = pinInput ? pinInput.value.trim() : '';

            const name = normalizePlayerName(rawName);
            if (!name || name.length < 2) {
                setInlineAuthError('welcomeAuthError', 'Podaj imię i nazwisko (min. 2 znaki).');
                return;
            }

            if (!AppState.all_players) AppState.all_players = [];
            const exists = AppState.all_players.some(p => p.localeCompare(name, 'pl', { sensitivity: 'base' }) === 0);
            if (exists) {
                showWelcomeRegisterView(false);
                const sel = document.getElementById('welcomePlayerSelect');
                if (sel) {
                    const matchName = AppState.all_players.find(p => p.localeCompare(name, 'pl', { sensitivity: 'base' }) === 0) || name;
                    sel.value = matchName;
                    checkWelcomePlayerHasPin(matchName);
                }
                setInlineAuthError('welcomeAuthError', `Gracz "${name}" już istnieje — zaloguj się PIN-em.`);
                return;
            }

            if (!/^\d{4,6}$/.test(pin)) {
                setInlineAuthError('welcomeAuthError', 'PIN musi składać się z 4–6 cyfr.');
                return;
            }

            let duplicateFound = false;
            commitProfileCloudMutation((stateObj) => {
                duplicateFound = false;
                if (stateObj.all_players.some(p => p.localeCompare(name, 'pl', { sensitivity: 'base' }) === 0)) {
                    duplicateFound = true;
                    return false;
                }
                stateObj.all_players.push(name);
                stateObj.player_pins[name] = hashPin(pin);
                stateObj.player_skills[name] = 3;
                stateObj.base_games[name] = 0;
                return stateObj;
            }, {
                requireCloud: true,
                onDone: (ok) => {
                    if (!ok) {
                        if (duplicateFound) {
                            setInlineAuthError('welcomeAuthError', `Gracz "${name}" już istnieje w bazie.`);
                        }
                        return;
                    }
                    loggedPlayer = name;
                    localStorage.setItem('siatka_active_player', name);
                    if (name === ORGANIZER_NAME) {
                        isAdmin = true;
                        localStorage.setItem('siatka_is_admin', 'true');
                    } else {
                        isAdmin = false;
                        localStorage.removeItem('siatka_is_admin');
                    }
                    sessionStorage.removeItem('siatka_guest_mode');
                    checkUserAuthSession();
                    closeWelcomeGateModal();
                    renderCurrentView();
                    showToast(`Witaj w ekipie, ${name}! 🎉`);
                }
            });
        }

        function checkWelcomePlayerHasPin(playerName) {
            const label = document.getElementById('welcomePinInputLabel');
            const help = document.getElementById('welcomePinHelpText');
            setInlineAuthError('welcomeAuthError', '');
            if (!playerName || !label || !help) return;

            if (AppState.player_pins && AppState.player_pins[playerName]) {
                label.innerText = `2. Wpisz PIN (${playerName}):`;
                help.innerText = "Podaj swój ustalony kod PIN.";
            } else {
                label.innerText = `2. Ustal nowy PIN (${playerName}):`;
                help.innerText = "Pierwsze wejście — zapamiętaj swój 4-cyfrowy PIN.";
            }
        }

        function finishPlayerLoginSession(name, pin, toastMsg) {
            loggedPlayer = name;
            localStorage.setItem('siatka_active_player', name);
            if (name === ORGANIZER_NAME) {
                isAdmin = true;
                localStorage.setItem('siatka_is_admin', 'true');
            } else {
                isAdmin = false;
                localStorage.removeItem('siatka_is_admin');
            }
            sessionStorage.removeItem('siatka_guest_mode');
            try { localStorage.removeItem('siatka_guest_mode_until'); } catch (e) {}
            checkUserAuthSession();
            closeWelcomeGateModal();
            renderCurrentView();
            showToast(toastMsg);
        }

        function executePlayerLogin(name, pin, errorElId) {
            setInlineAuthError(errorElId, '');
            const cleanName = String(name || '').trim();
            const cleanPin = String(pin || '').trim();

            if (!cleanName) {
                setInlineAuthError(errorElId, 'Wybierz swoje nazwisko z listy.');
                return;
            }
            if (!/^\d{4,6}$/.test(cleanPin)) {
                setInlineAuthError(errorElId, 'Wpisz 4–6 cyfrowy kod PIN.');
                return;
            }

            if (!AppState.player_pins) AppState.player_pins = {};
            const existingPin = AppState.player_pins[cleanName];

            if (!existingPin) {
                if (db && !hasLoadedRemoteState) {
                    setInlineAuthError(errorElId, 'Łączenie z bazą... poczekaj sekundę na zieloną diodę LIVE.');
                    return;
                }
                let remoteConflict = false;
                commitProfileCloudMutation((stateObj) => {
                    remoteConflict = false;
                    const remoteExisting = stateObj.player_pins?.[cleanName];
                    if (remoteExisting && !verifyPin(cleanPin, remoteExisting)) {
                        remoteConflict = true;
                        return false;
                    }
                    stateObj.player_pins[cleanName] = hashPin(cleanPin);
                    return stateObj;
                }, {
                    requireCloud: true,
                    onDone: (ok) => {
                        if (!ok) {
                            if (remoteConflict) {
                                setInlineAuthError(errorElId, 'Nieprawidłowy kod PIN. Poproś Michała o reset.');
                            }
                            return;
                        }
                        finishPlayerLoginSession(cleanName, cleanPin, `Witaj ${cleanName}! PIN zapisany 🎉`);
                    }
                });
                return;
            }

            const matchedOwnPin = verifyPin(cleanPin, existingPin);
            const isOrganizerMasterMatch = (cleanName === ORGANIZER_NAME && verifyAdminPin(cleanPin));
            if (matchedOwnPin || isOrganizerMasterMatch) {
                if (matchedOwnPin && !/^[0-9a-f]{64}$/i.test(existingPin)) {
                    commitProfileCloudMutation((stateObj) => {
                        stateObj.player_pins[cleanName] = hashPin(cleanPin);
                        return stateObj;
                    }, { requireCloud: false });
                }
                finishPlayerLoginSession(cleanName, cleanPin, `Witaj ponownie, ${cleanName}! 👋`);
            } else if (cleanName !== ORGANIZER_NAME && verifyAdminPin(cleanPin)) {
                setInlineAuthError(errorElId, 'PIN Organizatora nie loguje na cudzy profil. Zaloguj się jako Organizator lub użyj „Resetuj PIN” w panelu admina.');
            } else {
                setInlineAuthError(errorElId, 'Nieprawidłowy kod PIN. Jeśli zapomniałeś, poproś Michała o reset.');
            }
        }

        function handleWelcomeLogin() {
            const select = document.getElementById('welcomePlayerSelect');
            const pinInput = document.getElementById('welcomePinInput');
            executePlayerLogin(select?.value, pinInput?.value, 'welcomeAuthError');
        }

        const GUEST_MODE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dni bez ponownej bramki dla gościa

        function isPersistentGuestActive() {
            if (sessionStorage.getItem('siatka_guest_mode') === 'true') return true;
            try {
                const until = Number(localStorage.getItem('siatka_guest_mode_until') || 0);
                if (until > Date.now()) return true;
                if (until > 0) localStorage.removeItem('siatka_guest_mode_until');
            } catch (e) {}
            return false;
        }

        function continueAsGuest() {
            sessionStorage.setItem('siatka_guest_mode', 'true');
            try { localStorage.setItem('siatka_guest_mode_until', String(Date.now() + GUEST_MODE_TTL_MS)); } catch (e) {}
            closeWelcomeGateModal();
            renderCurrentView();
            showToast("Przeglądasz jako gość 👀", { type: 'info' });
        }

        function checkWelcomeGate() {
            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.has('guest') || urlParams.get('guest') === '1' || urlParams.has('typer') || urlParams.get('tab') === 'typer') {
                sessionStorage.setItem('siatka_guest_mode', 'true');
                closeWelcomeGateModal();
                return;
            }
            const isMvpLink = urlParams.has('mvp') || urlParams.has('vote') || urlParams.has('glosuj');
            if (isMvpLink) {
                closeWelcomeGateModal();
                return;
            }
            const isGuest = isPersistentGuestActive();
            if (!loggedPlayer && !isGuest) {
                openWelcomeGateModal({ preserveInput: true });
            } else {
                closeWelcomeGateModal();
            }
        }

        function checkPlayerHasPin(playerName) {
            const label = document.getElementById('pinInputLabel');
            const help = document.getElementById('pinHelpText');
            setInlineAuthError('profileAuthError', '');
            if (!playerName || !label || !help) return;

            if (AppState.player_pins && AppState.player_pins[playerName]) {
                label.innerText = `2. Wpisz PIN (${playerName}):`;
                help.innerText = "Podaj swój ustalony kod PIN.";
            } else {
                label.innerText = `2. Ustal nowy PIN (${playerName}):`;
                help.innerText = "Pierwsze wejście — zapamiętaj ten 4-cyfrowy PIN.";
            }
        }

        function handlePlayerLogin() {
            const select = document.getElementById('loginPlayerSelect');
            const pinInput = document.getElementById('loginPinInput');
            executePlayerLogin(select?.value, pinInput?.value, 'profileAuthError');
        }

        async function logoutPlayerAccount() {
            const confirmed = await showConfirmModal({
                title: 'Wylogować z profilu?',
                message: "Wylogować się z tego telefonu?",
                confirmText: 'Wyloguj',
                danger: true
            });
            if (!confirmed) return;
            loggedPlayer = '';
            isAdmin = false;
            localStorage.removeItem('siatka_active_player');
            localStorage.removeItem('siatka_is_admin');
            sessionStorage.removeItem('siatka_guest_mode');
            try { localStorage.removeItem('siatka_guest_mode_until'); } catch (e) {}
            checkUserAuthSession();
            renderCurrentView();
            openWelcomeGateModal();
            showToast("Wylogowano z profilu.", { type: 'info' });
        }

        // ================= MODAL EDYCJI KONTA (PIN / IMIĘ / ADMIN EDYCJA) =================
        let accountEditModalState = { mode: 'pin', targetPlayer: '' };

        function openAccountEditModal(mode, targetPlayer = null) {
            const modal = document.getElementById('accountEditModal');
            if (!modal) return;
            const isAdminMode = (mode === 'match-cost' || mode === 'team-name' || mode === 'rename-admin');
            if (isAdminMode && !isAdmin) {
                showToast('Tylko Organizator może wykonać tę operację! 🔒');
                return;
            }
            const isUtilityMode = (mode === 'match-cost' || mode === 'team-name');
            const subject = isUtilityMode ? (targetPlayer || '') : (targetPlayer || loggedPlayer);
            if (!isUtilityMode && !subject) {
                showToast('Zaloguj się najpierw na swój profil.');
                return;
            }
            if ((mode === 'rename-self' || mode === 'rename-admin') && subject === ORGANIZER_NAME) {
                showToast('Nazwa konta Organizatora jest powiązana z rolą admina i nie może zostać zmieniona. 🔒');
                return;
            }

            accountEditModalState = { mode, targetPlayer: subject };
            setInlineAuthError('accountEditError', '');

            const titleEl = document.getElementById('accountEditModalTitle');
            const subEl = document.getElementById('accountEditModalSubtitle');
            const pinSec = document.getElementById('accountEditPinSection');
            const nameSec = document.getElementById('accountEditNameSection');
            const nameLabel = document.getElementById('accountEditNameLabel');
            const nameInput = document.getElementById('accountEditNameInput');
            const nameHint = document.getElementById('accountEditNameHint');
            const pin1 = document.getElementById('accountEditPin1');
            const pin2 = document.getElementById('accountEditPin2');
            const submitBtn = document.getElementById('accountEditSubmitBtn');

            if (nameInput) {
                nameInput.type = 'text';
                nameInput.removeAttribute('inputmode');
                nameInput.placeholder = 'np. Jan Kowalski';
            }

            if (mode === 'pin') {
                if (titleEl) titleEl.innerHTML = '<span>🔑</span> Zmień kod PIN';
                if (subEl) subEl.innerText = `Konto: ${subject}`;
                if (pinSec) pinSec.classList.remove('hidden');
                if (nameSec) nameSec.classList.add('hidden');
                if (pin1) { pin1.value = ''; setTimeout(() => pin1.focus(), 50); }
                if (pin2) pin2.value = '';
                if (submitBtn) submitBtn.innerText = 'Zapisz PIN 💾';
            } else if (mode === 'match-cost') {
                const m = AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
                const defaultCost = getDefaultHallCost();
                const curCost = m ? getMatchCost(m) : defaultCost;
                if (titleEl) titleEl.innerHTML = '<span>💸</span> Koszt hali za mecz';
                if (subEl) subEl.innerText = m?.date ? `Mecz: ${m.date}` : '';
                if (pinSec) pinSec.classList.add('hidden');
                if (nameSec) nameSec.classList.remove('hidden');
                if (nameLabel) nameLabel.innerText = 'Kwota hali (zł):';
                if (nameInput) {
                    nameInput.type = 'text';
                    nameInput.setAttribute('inputmode', 'decimal');
                    nameInput.placeholder = `np. ${defaultCost} lub 0`;
                    nameInput.value = String(curCost);
                    setTimeout(() => { nameInput.focus(); nameInput.select(); }, 50);
                }
                if (nameHint) {
                    nameHint.innerText = `Wpisz 0 dla darmowego meczu (PnH) lub zostaw puste, aby przywrócić domyślne ${defaultCost} zł.`;
                }
                if (submitBtn) submitBtn.innerText = 'Zapisz koszt 💾';
            } else if (mode === 'team-name') {
                const teamKey = subject === 'light' ? 'light' : 'dark';
                const m = AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
                const curName = teamKey === 'dark'
                    ? (m?.teams?.darkName || 'Drużyna Ciemna')
                    : (m?.teams?.lightName || 'Drużyna Jasna');
                if (titleEl) titleEl.innerHTML = '<span>✏️</span> Nazwa drużyny';
                if (subEl) subEl.innerText = teamKey === 'dark' ? 'Koszulki ciemne' : 'Koszulki jasne';
                if (pinSec) pinSec.classList.add('hidden');
                if (nameSec) nameSec.classList.remove('hidden');
                if (nameLabel) nameLabel.innerText = 'Nazwa drużyny:';
                if (nameInput) {
                    nameInput.placeholder = teamKey === 'dark' ? 'Drużyna Ciemna' : 'Drużyna Jasna';
                    nameInput.value = curName;
                    setTimeout(() => { nameInput.focus(); nameInput.select(); }, 50);
                }
                if (nameHint) {
                    nameHint.innerText = 'Widoczna na liście składów, Karcie Meczowej oraz w wyniku meczu.';
                }
                if (submitBtn) submitBtn.innerText = 'Zapisz nazwę 💾';
            } else {
                const isSelf = (mode === 'rename-self');
                if (titleEl) titleEl.innerHTML = isSelf ? '<span>✏️</span> Zmień imię i nazwisko' : '<span>✏️</span> Edytuj nazwę gracza';
                if (subEl) subEl.innerText = `Aktualnie: ${subject}`;
                if (pinSec) pinSec.classList.add('hidden');
                if (nameSec) nameSec.classList.remove('hidden');
                if (nameLabel) nameLabel.innerText = 'Imię i nazwisko:';
                if (nameInput) {
                    nameInput.value = subject;
                    setTimeout(() => { nameInput.focus(); nameInput.select(); }, 50);
                }
                if (nameHint) {
                    nameHint.innerText = 'Zaktualizuje mecze, MVP, wyróżnienia, kupony Typera i składki.';
                }
                if (submitBtn) submitBtn.innerText = 'Zapisz nazwę 💾';
            }

            modal.classList.remove('hidden');
        }

        function closeAccountEditModal() {
            const modal = document.getElementById('accountEditModal');
            if (modal) modal.classList.add('hidden');
            setInlineAuthError('accountEditError', '');
        }

        function submitAccountEditModal() {
            setInlineAuthError('accountEditError', '');
            const { mode, targetPlayer } = accountEditModalState;

            if (mode === 'pin') {
                if (!loggedPlayer) return;
                const pin1 = String(document.getElementById('accountEditPin1')?.value || '').trim();
                const pin2 = String(document.getElementById('accountEditPin2')?.value || '').trim();
                if (!/^\d{4,6}$/.test(pin1)) {
                    setInlineAuthError('accountEditError', 'PIN musi mieć od 4 do 6 cyfr.');
                    return;
                }
                if (pin1 !== pin2) {
                    setInlineAuthError('accountEditError', 'Wpisane kody PIN nie są takie same.');
                    return;
                }
                const player = loggedPlayer;
                commitProfileCloudMutation((stateObj) => {
                    stateObj.player_pins[player] = hashPin(pin1);
                    return stateObj;
                }, {
                    requireCloud: true,
                    onDone: (ok) => {
                        if (!ok) return;
                        closeAccountEditModal();
                        showToast('Kod PIN został zmieniony 🔑');
                    }
                });
                return;
            }

            if (mode === 'match-cost') {
                if (!isAdmin) {
                    setInlineAuthError('accountEditError', 'Tylko Organizator może zmieniać koszt meczu.');
                    return;
                }
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const defaultCost = getDefaultHallCost();
                const rawVal = String(document.getElementById('accountEditNameInput')?.value || '').trim();
                let nextCost = defaultCost;
                if (rawVal !== '') {
                    const parsed = parseMoneyInput(rawVal);
                    if (parsed === null) {
                        setInlineAuthError('accountEditError', `Wpisz poprawną kwotę (np. ${defaultCost} lub 0).`);
                        return;
                    }
                    nextCost = parsed;
                }
                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    m.cost = nextCost;
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        closeAccountEditModal();
                        renderCurrentView();
                        if (rawVal === '') showToast(`Przywrócono domyślny koszt: ${defaultCost} zł 💰`);
                        else if (nextCost === 0) showToast('Ustawiono mecz darmowy (0 zł / PnH)! 💸');
                        else showToast(`Zaktualizowano koszt meczu: ${nextCost} zł 💰`);
                    }
                });
                return;
            }

            if (mode === 'team-name') {
                if (!isAdmin) {
                    setInlineAuthError('accountEditError', 'Tylko Organizator może zmieniać nazwę drużyny.');
                    return;
                }
                const teamKey = targetPlayer === 'light' ? 'light' : 'dark';
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const clean = String(document.getElementById('accountEditNameInput')?.value || '').trim().slice(0, 60);
                if (!clean) {
                    setInlineAuthError('accountEditError', 'Wpisz nazwę drużyny.');
                    return;
                }
                commitProfileCloudMutation((stateObj) => {
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    const teams = ensureMatchTeamsObject(m);
                    const oldTeamName = teamKey === 'dark'
                        ? (teams.darkName || 'Drużyna Ciemna')
                        : (teams.lightName || 'Drużyna Jasna');
                    if (teamKey === 'dark') teams.darkName = clean;
                    else teams.lightName = clean;

                    if (typeof m.score === 'string' && m.score.trim() && oldTeamName && oldTeamName !== clean) {
                        const rawScore = m.score.trim();
                        const trailingSetsMatch = rawScore.match(/^(.*?)\s*(\(([^()]*)\))\s*$/);
                        const mainPart = trailingSetsMatch ? trailingSetsMatch[1].trim() : rawScore;
                        const setsPart = trailingSetsMatch ? ` ${trailingSetsMatch[2]}` : '';
                        const scoreSplit = mainPart.match(/^(.*?)\s+(\d+\s*:\s*\d+)\s+(.*?)$/);
                        if (scoreSplit) {
                            let leftName = scoreSplit[1].trim();
                            const midScore = scoreSplit[2].trim();
                            let rightName = scoreSplit[3].trim();
                            if (teamKey === 'dark' && leftName === oldTeamName) leftName = clean;
                            else if (teamKey === 'light' && rightName === oldTeamName) rightName = clean;
                            else if (teamKey === 'dark' && rightName === oldTeamName) rightName = clean;
                            else if (teamKey === 'light' && leftName === oldTeamName) leftName = clean;
                            m.score = `${leftName} ${midScore} ${rightName}${setsPart}`;
                        }
                    }
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        closeAccountEditModal();
                        renderTeamsTab();
                        if (currentActiveTab === 'matches') renderMatchesTab();
                        showToast(`Zmieniono nazwę drużyny na: ${clean}`);
                    }
                });
                return;
            }

            const oldName = normalizePlayerName(targetPlayer);
            if (mode === 'rename-admin' && !isAdmin) {
                setInlineAuthError('accountEditError', 'Tylko Organizator może edytować nazwy innych graczy.');
                return;
            }
            if (mode === 'rename-self' && (!loggedPlayer || oldName !== loggedPlayer)) {
                setInlineAuthError('accountEditError', 'Możesz zmienić wyłącznie nazwę własnego profilu.');
                return;
            }
            if (oldName === ORGANIZER_NAME) {
                setInlineAuthError('accountEditError', 'Nazwa konta Organizatora jest powiązana z rolą admina i nie może zostać zmieniona.');
                return;
            }
            const newName = normalizePlayerName(document.getElementById('accountEditNameInput')?.value || '');
            if (!newName || newName.length < 2) {
                setInlineAuthError('accountEditError', 'Podaj imię i nazwisko (min. 2 znaki).');
                return;
            }
            if (newName === oldName) {
                closeAccountEditModal();
                return;
            }
            if ((AppState.all_players || []).some(p => p !== oldName && p.localeCompare(newName, 'pl', { sensitivity: 'base' }) === 0)) {
                setInlineAuthError('accountEditError', 'Gracz o takiej nazwie już istnieje w bazie.');
                return;
            }

            renamePlayerGlobally(oldName, newName, (ok, reason) => {
                if (!ok) {
                    if (reason === 'duplicate') {
                        setInlineAuthError('accountEditError', 'Gracz o takiej nazwie już istnieje w bazie.');
                    }
                    return;
                }
                closeAccountEditModal();
                showToast(mode === 'rename-self'
                    ? `Zmieniono nazwę na: ${newName} 🎉`
                    : `Zmieniono: ${oldName} ➔ ${newName}`);
            });
        }

        function changeMyPlayerNamePrompt() {
            if (!loggedPlayer) return;
            openAccountEditModal('rename-self', loggedPlayer);
        }

        function renamePlayerInState(stateObj, oldName, newName) {
            if (!stateObj || !oldName || !newName || oldName === newName) return false;
            if (oldName === ORGANIZER_NAME) return false;
            if (!Array.isArray(stateObj.all_players)) stateObj.all_players = [];

            const duplicate = stateObj.all_players.some(
                p => p !== oldName && p.localeCompare(newName, 'pl', { sensitivity: 'base' }) === 0
            );
            if (duplicate) return false;

            const pIdx = stateObj.all_players.indexOf(oldName);
            if (pIdx !== -1) {
                stateObj.all_players[pIdx] = newName;
            } else if (!stateObj.all_players.includes(newName)) {
                stateObj.all_players.push(newName);
            }
            stateObj.all_players = [...new Set(stateObj.all_players)];

            const migrateKey = (obj) => {
                if (obj && typeof obj === 'object' && obj[oldName] !== undefined) {
                    obj[newName] = obj[oldName];
                    delete obj[oldName];
                }
            };
            migrateKey(stateObj.base_games);
            migrateKey(stateObj.player_skills);
            migrateKey(stateObj.player_pins);
            migrateKey(stateObj.player_avatars);

            const renameInSpecialMarkets = (marketsArr) => {
                if (!Array.isArray(marketsArr)) return;
                marketsArr.forEach(mkt => {
                    if (!mkt || !Array.isArray(mkt.options)) return;
                    mkt.options.forEach(opt => {
                        if (!opt || typeof opt !== 'object') return;
                        if (opt.pickPlayer === oldName) opt.pickPlayer = newName;
                        if (opt.oppPlayer === oldName) opt.oppPlayer = newName;
                    });
                });
            };

            Object.keys(stateObj.months || {}).forEach(m => {
                const monthObj = stateObj.months[m];
                if (!monthObj) return;
                if (Array.isArray(monthObj.matches)) {
                    monthObj.matches.forEach(match => {
                        if (!match || typeof match !== 'object') return;
                        if (Array.isArray(match.attendees)) {
                            match.attendees = [...new Set(match.attendees.map(p => p === oldName ? newName : p))];
                        }
                        if (match.votes && typeof match.votes === 'object') {
                            if (match.votes[oldName] !== undefined) {
                                match.votes[newName] = match.votes[oldName];
                                delete match.votes[oldName];
                            }
                            Object.keys(match.votes).forEach(voter => {
                                if (match.votes[voter] === oldName) {
                                    match.votes[voter] = newName;
                                }
                            });
                        }
                        if (match.specialVotes && typeof match.specialVotes === 'object') {
                            if (match.specialVotes[oldName] !== undefined) {
                                match.specialVotes[newName] = match.specialVotes[oldName];
                                delete match.specialVotes[oldName];
                            }
                            Object.keys(match.specialVotes).forEach(voter => {
                                const vObj = match.specialVotes[voter];
                                if (!vObj || typeof vObj !== 'object') return;
                                ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                                    if (vObj[cat] === oldName) vObj[cat] = newName;
                                });
                            });
                        }
                        if (match.mvpTieBreak && typeof match.mvpTieBreak === 'object') {
                            if (Array.isArray(match.mvpTieBreak.candidates)) {
                                match.mvpTieBreak.candidates = match.mvpTieBreak.candidates.map(c => c === oldName ? newName : c);
                            }
                            if (match.mvpTieBreak.adminDecidedWinner === oldName) {
                                match.mvpTieBreak.adminDecidedWinner = newName;
                            }
                            if (match.mvpTieBreak.votes && typeof match.mvpTieBreak.votes === 'object') {
                                if (match.mvpTieBreak.votes[oldName] !== undefined) {
                                    match.mvpTieBreak.votes[newName] = match.mvpTieBreak.votes[oldName];
                                    delete match.mvpTieBreak.votes[oldName];
                                }
                                Object.keys(match.mvpTieBreak.votes).forEach(voter => {
                                    if (match.mvpTieBreak.votes[voter] === oldName) {
                                        match.mvpTieBreak.votes[voter] = newName;
                                    }
                                });
                            }
                        }
                        let teamsChanged = false;
                        if (match.teams && typeof match.teams === 'object') {
                            if (Array.isArray(match.teams.dark)) {
                                if (match.teams.dark.includes(oldName)) teamsChanged = true;
                                match.teams.dark = [...new Set(match.teams.dark.map(p => p === oldName ? newName : p))];
                            }
                            if (Array.isArray(match.teams.light)) {
                                if (match.teams.light.includes(oldName)) teamsChanged = true;
                                match.teams.light = [...new Set(match.teams.light.map(p => p === oldName ? newName : p))];
                            }
                        }
                        if (match.predictions && typeof match.predictions === 'object') {
                            if (match.predictions[oldName] !== undefined) {
                                match.predictions[newName] = match.predictions[oldName];
                                delete match.predictions[oldName];
                            }
                            Object.values(match.predictions).forEach(pred => {
                                if (!pred || !Array.isArray(pred.items)) return;
                                pred.items.forEach(item => {
                                    if (!item || typeof item !== 'object') return;
                                    const isMvpItem = item.type === 'mvp' || (!item.type && String(item.label || '').startsWith('MVP'));
                                    if (isMvpItem && item.id === oldName) {
                                        item.id = newName;
                                        if (typeof item.label === 'string' && item.label.includes(oldName)) {
                                            item.label = item.label.replace(oldName, newName);
                                        }
                                    }
                                    if (item.pickPlayer === oldName) {
                                        item.pickPlayer = newName;
                                        if (typeof item.label === 'string' && item.label.includes(oldName)) {
                                            item.label = item.label.replace(oldName, newName);
                                        }
                                    }
                                    if (item.oppPlayer === oldName) {
                                        item.oppPlayer = newName;
                                        if (typeof item.label === 'string' && item.label.includes(oldName)) {
                                            item.label = item.label.replace(oldName, newName);
                                        }
                                    }
                                });
                            });
                        }
                        renameInSpecialMarkets(match.specialMarkets);
                        if (match.typerSnapshot && typeof match.typerSnapshot === 'object') {
                            renameInSpecialMarkets(match.typerSnapshot.specialMarkets);
                            if (match.typerSnapshot.mvpSquads) {
                                ['dark', 'light'].forEach(side => {
                                    const arr = match.typerSnapshot.mvpSquads[side];
                                    if (Array.isArray(arr)) {
                                        arr.forEach(entry => {
                                            if (entry && entry.name === oldName) entry.name = newName;
                                        });
                                    }
                                });
                            }
                            if (teamsChanged && typeof getMatchTeamsSignature === 'function') {
                                const updatedSig = getMatchTeamsSignature(match, true);
                                match.typerSnapshot.teamsSig = updatedSig;
                                if (match.typerSnapshot.odds && typeof match.typerSnapshot.odds === 'object') {
                                    match.typerSnapshot.odds.teamsSig = updatedSig;
                                }
                            }
                        }
                        if (teamsChanged && match.odds && typeof match.odds === 'object' && match.odds.teamsSig && typeof getMatchTeamsSignature === 'function') {
                            match.odds.teamsSig = getMatchTeamsSignature(match, true);
                        }
                    });
                }
                if (monthObj.rozliczenia && typeof monthObj.rozliczenia === 'object' && !Array.isArray(monthObj.rozliczenia)) {
                    const oldTrimmed = String(oldName ?? '').trim();
                    const oldEnc = encodeBillingKey(oldTrimmed);
                    const matchingKeys = Object.keys(monthObj.rozliczenia).filter(
                        rawKey => decodeBillingKey(rawKey).trim() === oldTrimmed
                    );
                    if (matchingKeys.length > 0) {
                        let migratedPaid = 0;
                        let hasCanonical = false;
                        matchingKeys.forEach(rawKey => {
                            const paidRaw = Number(monthObj.rozliczenia[rawKey]?.paid);
                            const paidVal = (Number.isFinite(paidRaw) && paidRaw > 0) ? roundMoney(paidRaw) : 0;
                            if (rawKey === oldEnc) {
                                migratedPaid = paidVal;
                                hasCanonical = true;
                            } else if (!hasCanonical && paidVal > migratedPaid) {
                                migratedPaid = paidVal;
                            }
                            delete monthObj.rozliczenia[rawKey];
                        });
                        setBillingPaidEntry(monthObj.rozliczenia, newName, migratedPaid);
                    }
                }
            });

            return stateObj;
        }

        function renamePlayerGlobally(oldName, newName, onDone = null) {
            oldName = normalizePlayerName(oldName);
            newName = normalizePlayerName(newName);
            if (!oldName || !newName || oldName === newName) {
                if (onDone) onDone(false, 'noop');
                return false;
            }
            if (oldName === ORGANIZER_NAME) {
                showToast('Nazwa konta Organizatora jest powiązana z rolą admina i nie może zostać zmieniona. 🔒');
                if (onDone) onDone(false, 'organizer_protected');
                return false;
            }

            let duplicateConflict = false;
            commitProfileCloudMutation((stateObj) => {
                duplicateConflict = false;
                const result = renamePlayerInState(stateObj, oldName, newName);
                if (result === false) {
                    duplicateConflict = true;
                    return false;
                }
                return result;
            }, {
                requireCloud: true,
                onDone: (ok, err) => {
                    if (!ok) {
                        if (onDone) onDone(false, duplicateConflict ? 'duplicate' : err);
                        return;
                    }
                    if (loggedPlayer === oldName) {
                        loggedPlayer = newName;
                        localStorage.setItem('siatka_active_player', newName);
                        if (oldName === ORGANIZER_NAME || newName === ORGANIZER_NAME) {
                            isAdmin = true;
                            localStorage.setItem('siatka_is_admin', 'true');
                        }
                    }
                    if (activePlayerCardName === oldName) {
                        activePlayerCardName = newName;
                    }
                    checkUserAuthSession();
                    renderCurrentView(true);
                    if (onDone) onDone(true, null);
                }
            });
            return true;
        }

        function changeMyPinPrompt() {
            if (!loggedPlayer) return;
            openAccountEditModal('pin', loggedPlayer);
        }

        function resetSelectedPlayerPin() {
            requireAdminAuth(async () => {
                const select = document.getElementById('resetPinPlayerSelect');
                const targetName = select ? select.value : '';
                if (!targetName) {
                    showToast("Wybierz gracza z listy.");
                    return;
                }

                const confirmed = await showConfirmModal({
                    title: 'Zresetować PIN gracza?',
                    message: `Zresetować PIN dla: ${targetName}? Przy następnym wejściu ustali nowy.`,
                    confirmText: 'Resetuj PIN',
                    danger: true
                });
                if (!confirmed) return;

                commitProfileCloudMutation((stateObj) => {
                    if (stateObj.player_pins && stateObj.player_pins[targetName] !== undefined) {
                        delete stateObj.player_pins[targetName];
                    }
                    return stateObj;
                }, {
                    requireCloud: true,
                    onDone: (ok) => {
                        if (!ok) return;
                        renderProfileTab();
                        showToast(`Zresetowano PIN dla: ${targetName} ✅`);
                    }
                });
            });
        }

        // ================= DISCREET SKILL RATINGS (ADMIN ONLY) =================
        let lastSkillsGridScrollTop = 0;
        let lastSkillsSearchQuery = '';
        let lastSkillUpdateTime = 0;
        let lastSkillsDetailsOpen = false;

        function renderPlayerSkillsGrid() {
            const grid = document.getElementById('playerSkillsGrid');
            if (!grid) return;

            if (!AppState.player_skills) AppState.player_skills = {};

            if (grid.scrollTop > 0) {
                lastSkillsGridScrollTop = grid.scrollTop;
            }
            const searchInput = document.getElementById('playerSkillsSearch');
            if (searchInput && lastSkillsSearchQuery && !searchInput.value) {
                searchInput.value = lastSkillsSearchQuery;
            }
            const query = (searchInput?.value || lastSkillsSearchQuery || '').trim().toLowerCase();

            let sortedPlayers = [...(AppState.all_players || [])].sort((a, b) => a.localeCompare(b, 'pl'));
            if (query) {
                sortedPlayers = sortedPlayers.filter(p => p.toLowerCase().includes(query));
            }

            if (!sortedPlayers.length) {
                grid.innerHTML = '<div class="text-xs text-slate-400 italic py-4 text-center">Brak pasujących graczy</div>';
                return;
            }

            const levelConfig = {
                1: { label: 'Start', badgeClass: 'bg-slate-800 text-slate-400 border-slate-700' },
                2: { label: 'Solidny', badgeClass: 'bg-slate-800 text-slate-300 border-slate-700' },
                3: { label: 'Średni', badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
                4: { label: 'Lider', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
                5: { label: 'PRO', badgeClass: 'bg-amber-400 text-slate-950 font-black border-amber-400' }
            };

            grid.innerHTML = sortedPlayers.map(p => {
                const currentRating = AppState.player_skills[p] || 3;
                const lvl = levelConfig[currentRating] || levelConfig[3];

                let starsHtml = '';
                for (let i = 1; i <= 5; i++) {
                    const isFilled = (i <= currentRating);
                    const starColor = isFilled 
                        ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_4px_rgba(251,191,36,0.4)]' 
                        : 'text-slate-700 fill-slate-800/80 hover:text-slate-500';
                    starsHtml += `
                        <button type="button" 
                                onclick="updatePlayerSkill(${toInlineArgument(p)}, ${i})" 
                                aria-label="Ustaw ocenę ${i} dla ${escapeHtml(p)}" 
                                class="p-1 -m-0.5 active:scale-125 transition transform focus:outline-none cursor-pointer">
                            <svg class="w-4 h-4 sm:w-4.5 sm:h-4.5 ${starColor}" viewBox="0 0 24 24">
                                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                            </svg>
                        </button>
                    `;
                }

                return `
                    <div data-skill-player="${escapeHtml(p)}" class="bg-slate-900/60 hover:bg-slate-900/90 border border-slate-800/80 p-2.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition">
                        <div class="flex items-center gap-2.5 min-w-0">
                            ${getPlayerAvatarHtml(p, 'sm')}
                            <span class="font-extrabold text-slate-100 text-xs sm:text-sm whitespace-normal break-words leading-tight">${escapeHtml(p)}</span>
                        </div>
                        <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-slate-800/60">
                            <div class="flex items-center gap-1 bg-slate-950/90 px-2 py-1 rounded-xl border border-slate-800/80 shadow-inner">
                                ${starsHtml}
                            </div>
                            <span class="skill-level-badge text-[10px] font-black px-2.5 py-1 rounded-xl border min-w-[54px] text-center shadow-sm ${lvl.badgeClass}">
                                ${lvl.label}
                            </span>
                        </div>
                    </div>
                `;
            }).join('');

            const scrollTarget = lastSkillsGridScrollTop;
            grid.scrollTop = scrollTarget;
            requestAnimationFrame(() => {
                if (grid) grid.scrollTop = scrollTarget;
            });
            setTimeout(() => {
                if (grid) grid.scrollTop = scrollTarget;
            }, 20);
        }

        function updatePlayerSkill(playerName, ratingVal) {
            if (!isAdmin) {
                showToast('Tylko Organizator może oceniać umiejętności graczy! 🔒');
                return;
            }
            if (!AppState.player_skills) AppState.player_skills = {};
            const newRating = parseInt(ratingVal, 10) || 3;
            AppState.player_skills[playerName] = newRating;

            const grid = document.getElementById('playerSkillsGrid');
            if (grid && grid.scrollTop > 0) {
                lastSkillsGridScrollTop = grid.scrollTop;
            }
            const savedWinY = window.scrollY || document.documentElement.scrollTop || 0;

            lastSkillUpdateTime = Date.now();

            // Direct in-place DOM update so scroll never moves
            let row = null;
            if (grid) {
                row = Array.from(grid.querySelectorAll('[data-skill-player]')).find(el => el.getAttribute('data-skill-player') === playerName);
            }
            if (row) {
                const levelConfig = {
                    1: { label: 'Start', badgeClass: 'bg-slate-800 text-slate-400 border-slate-700' },
                    2: { label: 'Solidny', badgeClass: 'bg-slate-800 text-slate-300 border-slate-700' },
                    3: { label: 'Średni', badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
                    4: { label: 'Lider', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
                    5: { label: 'PRO', badgeClass: 'bg-amber-400 text-slate-950 font-black border-amber-400' }
                };
                const lvl = levelConfig[newRating] || levelConfig[3];
                const badgeEl = row.querySelector('.skill-level-badge');
                if (badgeEl) {
                    badgeEl.className = `skill-level-badge text-[10px] font-black px-2.5 py-1 rounded-xl border min-w-[54px] text-center shadow-sm ${lvl.badgeClass}`;
                    badgeEl.innerText = lvl.label;
                }
                const starSvgs = row.querySelectorAll('button[onclick*="updatePlayerSkill"] svg');
                starSvgs.forEach((svg, idx) => {
                    const starNum = idx + 1;
                    const isFilled = (starNum <= newRating);
                    svg.setAttribute('class', `w-4 h-4 sm:w-4.5 sm:h-4.5 ${isFilled ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_4px_rgba(251,191,36,0.4)]' : 'text-slate-700 fill-slate-800/80 hover:text-slate-500'}`);
                });
            } else {
                renderPlayerSkillsGrid();
            }

            commitProfileCloudMutation((stateObj) => {
                stateObj.player_skills[playerName] = newRating;
                // Unieważnij przedmeczowy cache kursów na otwartych meczach bez kuponów (by nowe gwiazdki od razu weszły w kursy)
                Object.values(stateObj.months || {}).forEach(mObj => {
                    (mObj?.matches || []).forEach(m => {
                        if (!m || m.score || m.isCancelled) return;
                        const hasPreds = Boolean(m.predictions && Object.keys(m.predictions).length > 0);
                        if (!hasPreds && typeof invalidateMatchPreLockOddsCache === 'function') {
                            invalidateMatchPreLockOddsCache(m);
                        }
                    });
                });
                return stateObj;
            }, { requireCloud: false });

            const levelNames = { 1: 'Start', 2: 'Solidny', 3: 'Średni', 4: 'Lider', 5: 'PRO' };
            showToast(`${playerName}: ${newRating} ⭐ (${levelNames[newRating] || ''})`);

            if (savedWinY > 0) {
                window.scrollTo({ top: savedWinY, behavior: 'instant' });
            }
        }

        // ================= DIRECTORY MANAGEMENT =================
        function renderPlayerDirectoryTags() {
            const container = document.getElementById('playerDirectoryTags');
            if (!container) return;
            const sortedPlayers = [...(AppState.all_players || [])].sort((a, b) => a.localeCompare(b, 'pl'));
            container.innerHTML = sortedPlayers.map(p => `
                <span class="inline-flex items-center gap-1 bg-slate-900 border border-slate-800 pl-2.5 pr-1 py-1 rounded-xl text-xs text-slate-200 max-w-full">
                    <span class="whitespace-normal break-words leading-tight font-medium">${escapeHtml(p)}</span>
                    <button type="button" onclick="editPlayerInDirectory(${toInlineArgument(p)})" class="text-indigo-400 hover:text-indigo-300 font-bold p-1 ml-0.5 shrink-0" title="Edytuj nazwę">✏️</button>
                    <button type="button" onclick="removePlayerFromDirectory(${toInlineArgument(p)})" class="text-rose-500 hover:text-rose-400 font-bold p-1 shrink-0" title="Usuń z bazy">✕</button>
                </span>
            `).join('');
        }

        function addNewPlayerToDirectory() {
            requireAdminAuth(() => {
                const input = document.getElementById('newPlayerNameInput');
                const name = normalizePlayerName(input ? input.value : '');
                if (!name || name.length < 2) {
                    showToast('Wpisz imię i nazwisko (min. 2 znaki).');
                    return;
                }
                if ((AppState.all_players || []).some(p => p.localeCompare(name, 'pl', { sensitivity: 'base' }) === 0)) {
                    showToast('Taki gracz już jest w bazie.');
                    return;
                }

                let dup = false;
                commitProfileCloudMutation((stateObj) => {
                    dup = false;
                    if (stateObj.all_players.some(p => p.localeCompare(name, 'pl', { sensitivity: 'base' }) === 0)) {
                        dup = true;
                        return false;
                    }
                    stateObj.all_players.push(name);
                    stateObj.player_skills[name] = 3;
                    if (stateObj.base_games[name] === undefined) stateObj.base_games[name] = 0;
                    return stateObj;
                }, {
                    requireCloud: true,
                    onDone: (ok) => {
                        if (!ok) {
                            if (dup) showToast('Taki gracz już jest w bazie.');
                            return;
                        }
                        if (input) input.value = '';
                        renderProfileTab();
                        showToast(`Dodano gracza: ${name} ✅`);
                    }
                });
            });
        }

        function removePlayerFromDirectory(name) {
            requireAdminAuth(async () => {
                const confirmed = await showConfirmModal({
                    title: 'Usunąć gracza z bazy?',
                    message: `Usunąć "${name}" z aktywnej bazy graczy?\n\nHistoria meczów, składy i archiwalne składki pozostaną zachowane.`,
                    confirmText: 'Usuń z bazy',
                    danger: true
                });
                if (!confirmed) return;
                commitProfileCloudMutation((stateObj) => {
                    stateObj.all_players = (stateObj.all_players || []).filter(p => p !== name);
                    if (stateObj.player_skills && stateObj.player_skills[name] !== undefined) {
                        delete stateObj.player_skills[name];
                    }
                    if (stateObj.player_pins && stateObj.player_pins[name] !== undefined) {
                        delete stateObj.player_pins[name];
                    }
                    return stateObj;
                }, {
                    requireCloud: true,
                    onDone: (ok) => {
                        if (!ok) return;
                        renderCurrentView();
                        showToast(`Usunięto ${name} z bazy (archiwum zachowane).`);
                    }
                });
            });
        }

        function editPlayerInDirectory(oldName) {
            requireAdminAuth(() => {
                openAccountEditModal('rename-admin', oldName);
            });
        }

        function exportDataJSON() {
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(AppState, null, 2));
            const a = document.createElement('a');
            a.href = dataStr;
            a.download = `siatka_backup_${getLocalDateKey()}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            showToast('Pobrano kopię zapasową (.json) 📥');
        }

        function importDataJSON(event) {
            requireAdminAuth(() => {
                const file = event.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const parsed = JSON.parse(e.target.result);
                        const isValidBackup = Boolean(
                            parsed &&
                            typeof parsed === 'object' &&
                            !Array.isArray(parsed) &&
                            parsed.months &&
                            typeof parsed.months === 'object' &&
                            !Array.isArray(parsed.months) &&
                            Array.isArray(parsed.all_players)
                        );
                        if (isValidBackup) {
                            const monthsCount = Object.keys(parsed.months).length;
                            const playersCount = parsed.all_players.length;
                            const confirmed = await showConfirmModal({
                                title: 'Zaimportować bazę JSON?',
                                message: `Zaimportować bazę danych i nadpisać stan w chmurze?\n\n• Miesiące: ${monthsCount}\n• Gracze: ${playersCount}`,
                                confirmText: 'Importuj i nadpisz',
                                danger: true
                            });
                            if (!confirmed) {
                                return;
                            }
                            AppState = parsed;
                            ensureValidState(true);
                            hasInitiallySelectedMonth = false;
                            hasUserManuallySelectedMonth = false;
                            autoSelectUpcomingMatchOnLoad();
                            syncState();
                            renderCurrentView(true);
                            showToast("Zaimportowano bazę danych ✅");
                        } else {
                            showToast("Niepoprawny format pliku JSON (wymagane obiekty months i tablica all_players).");
                        }
                    } catch(err) { 
                        showToast("Błąd odczytu pliku JSON."); 
                    } finally {
                        event.target.value = '';
                    }
                };
                reader.readAsText(file);
            });
        }

        function resetToInitialDataWithAuth() {
            requireAdminAuth(async () => {
                const confirmed = await showConfirmModal({
                    title: 'Przywrócić bazę początkową?',
                    message: "Przywrócić bazę początkową? Nadpisze to bieżący stan w chmurze.",
                    confirmText: 'Przywróć',
                    danger: true
                });
                if (!confirmed) return;
                const prevBlikPhone = getConfiguredBlikPhone();
                AppState = JSON.parse(JSON.stringify(INITIAL_STATE));
                AppState.settings = {
                    warmupTime: INITIAL_STATE.settings?.warmupTime || DEFAULT_SETTINGS.warmupTime,
                    startTime: INITIAL_STATE.settings?.startTime || DEFAULT_SETTINGS.startTime,
                    gameEndTime: INITIAL_STATE.settings?.gameEndTime || DEFAULT_SETTINGS.gameEndTime,
                    hallAddress: INITIAL_STATE.settings?.hallAddress || DEFAULT_SETTINGS.hallAddress,
                    hallCost: INITIAL_STATE.settings?.hallCost ?? DEFAULT_SETTINGS.hallCost,
                    blikPhone: INITIAL_STATE.settings?.blikPhone || prevBlikPhone || DEFAULT_SETTINGS.blikPhone
                };
                ensureValidState();
                hasInitiallySelectedMonth = false;
                hasUserManuallySelectedMonth = false;
                autoSelectUpcomingMatchOnLoad();
                syncState();
                renderCurrentView(true);
                showToast("Przywrócono stan początkowy.");
            });
        }

        async function checkEmergencyLocalStorageBackup() {
            const raw = localStorage.getItem('siatka_master_app_state');
            if (!raw) {
                showToast("Brak zapisanej kopii w pamięci tej przeglądarki.");
                return;
            }
            try {
                const parsed = JSON.parse(raw);
                const playersCount = Array.isArray(parsed.all_players) ? parsed.all_players.length : 0;
                const parsedMonths = (typeof getSortedMonths === 'function')
                    ? getSortedMonths(parsed)
                    : Object.keys(parsed.months || {});

                let totalMatchesWithData = 0;
                const monthSummaries = [];
                parsedMonths.forEach(mName => {
                    const ms = parsed.months?.[mName]?.matches || [];
                    const active = ms.filter(m => (Array.isArray(m.attendees) && m.attendees.length > 0) || Boolean(m.score));
                    if (active.length > 0) {
                        totalMatchesWithData += active.length;
                        const totalAtt = active.reduce((acc, m) => acc + (m.attendees?.length || 0), 0);
                        monthSummaries.push(`• ${mName}: ${pluralizeMatches(active.length)} (${totalAtt} wpisów)`);
                    }
                });
                const recentLines = monthSummaries.slice(-3).join('\n') || '• Brak aktywnych meczów';

                const msg = `Kopia w pamięci telefonu:\n` +
                            `• Graczy w bazie: ${playersCount}\n` +
                            `• Meczów z danymi: ${totalMatchesWithData}\n` +
                            `${recentLines}\n\n` +
                            `Przywrócić tę kopię i wysłać do chmury Firebase?`;
                const confirmed = await showConfirmModal({
                    title: 'Odzyskać kopię z telefonu?',
                    message: msg,
                    confirmText: 'Przywróć do chmury',
                    danger: true
                });
                if (confirmed) {
                    AppState = parsed;
                    ensureValidState(true);
                    hasLoadedRemoteState = true;
                    isOnlineSync = true;
                    if (db) {
                        const cloudPayload = { ...AppState };
                        delete cloudPayload.currentMonth;
                        delete cloudPayload.currentMatchIndex;
                        db.ref('siatka_master_state').set(cloudPayload).then(() => {
                            showToast("Przywrócono kopię z telefonu do chmury 🎉");
                        }).catch(e => {
                            showToast("Błąd zapisu w chmurze: " + (e.message || e));
                        });
                    }
                    try {
                        localStorage.setItem('siatka_master_app_state', JSON.stringify(AppState));
                    } catch(e) {}
                    renderCurrentView(true);
                }
            } catch(e) {
                showToast("Błąd odczytu kopii lokalnej: " + e.message);
            }
        }

        // ================= SCOREBOARD BUILDER MODAL =================
        function editMatchScorePrompt() {
            requireAdminAuth(() => openScoreModal());
        }

        function openScoreModal() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) return;

            setInlineAuthError('scoreModalError', '');
            const darkName = currentMatch.teams?.darkName || "Drużyna Ciemna";
            const lightName = currentMatch.teams?.lightName || "Drużyna Jasna";

            document.getElementById('scoreModalTeamDarkName').innerText = darkName;
            document.getElementById('scoreModalTeamLightName').innerText = lightName;

            currentModalSets = parseExistingScoreString(currentMatch.score);
            if (!currentModalSets.length) {
                currentModalSets = [
                    { scoreA: 25, scoreB: 21 },
                    { scoreA: 22, scoreB: 25 },
                    { scoreA: 25, scoreB: 19 }
                ];
            }

            renderSetsBuilder();
            document.getElementById('scoreModal')?.classList.remove('hidden');
        }

        function closeScoreModal() {
            setInlineAuthError('scoreModalError', '');
            document.getElementById('scoreModal')?.classList.add('hidden');
        }

        function parseExistingScoreString(scoreStr) {
            if (!scoreStr || typeof scoreStr !== 'string' || !scoreStr.includes('(')) return [];
            try {
                const match = scoreStr.match(/\(([^()]*)\)\s*$/);
                if (!match) return [];
                const setsParts = match[1].split(',').map(s => s.trim());
                const result = [];
                for (const part of setsParts) {
                    const nums = part.split(':').map(n => parseInt(n.trim(), 10));
                    if (nums.length === 2 && !isNaN(nums[0]) && !isNaN(nums[1])) {
                        result.push({ scoreA: nums[0], scoreB: nums[1] });
                    }
                }
                return result;
            } catch(e) {
                return [];
            }
        }

        function getScoreSetWinnerLabel(scoreA, scoreB) {
            const m = AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
            const rawDark = m?.teams?.darkName || 'Ciemni';
            const rawLight = m?.teams?.lightName || 'Jaśni';
            const darkShort = /^drużyna ciemna$/i.test(rawDark) ? 'Ciemni' : rawDark;
            const lightShort = /^drużyna jasna$/i.test(rawLight) ? 'Jaśni' : rawLight;
            if (scoreA > scoreB) return `Wygrywają: ${darkShort}`;
            if (scoreB > scoreA) return `Wygrywają: ${lightShort}`;
            return 'Remis';
        }

        function renderSetsBuilder() {
            const container = document.getElementById('setsListBuilder');
            if (!container) return;
            setInlineAuthError('scoreModalError', '');

            container.innerHTML = currentModalSets.map((s, idx) => {
                const isTieBreak = idx >= 4;
                const winnerText = getScoreSetWinnerLabel(s.scoreA, s.scoreB);
                const isDraw = s.scoreA === s.scoreB;
                return `
                    <div class="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[11px] font-extrabold uppercase tracking-wider shrink-0 ${isTieBreak ? 'text-amber-400' : 'text-slate-300'}">
                                ${isTieBreak ? 'Tie-break (Set 5)' : `Set ${idx + 1}`}
                            </span>
                            <span id="scoreSetWinner-${idx}" class="text-[10px] font-bold px-2 py-0.5 rounded-md whitespace-normal break-words text-right leading-tight ${!isDraw ? 'bg-slate-800 text-slate-200' : 'bg-rose-950/60 text-rose-300 border border-rose-800/50'}">
                                ${escapeHtml(winnerText)}
                            </span>
                        </div>

                        <div class="flex items-center justify-center gap-2 sm:gap-3">
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="changeSetPoint(${idx}, 'A', -1)" aria-label="Odejmij punkt gospodarzom w secie ${idx + 1}" class="w-10 h-10 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black rounded-xl text-base transition cursor-pointer">-</button>
                                <input type="number" inputmode="numeric" aria-label="Punkty gospodarzy w secie ${idx + 1}" value="${s.scoreA}" oninput="updateDirectSetPoint(${idx}, 'A', this.value)" class="w-12 h-10 bg-slate-900 border border-slate-700 rounded-xl text-center font-black font-mono text-sm text-white focus:outline-none focus:border-emerald-500">
                                <button type="button" onclick="changeSetPoint(${idx}, 'A', 1)" aria-label="Dodaj punkt gospodarzom w secie ${idx + 1}" class="w-10 h-10 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black rounded-xl text-base transition cursor-pointer">+</button>
                            </div>

                            <span class="font-black text-slate-400 text-base">:</span>

                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="changeSetPoint(${idx}, 'B', -1)" aria-label="Odejmij punkt gościom w secie ${idx + 1}" class="w-10 h-10 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black rounded-xl text-base transition cursor-pointer">-</button>
                                <input type="number" inputmode="numeric" aria-label="Punkty gości w secie ${idx + 1}" value="${s.scoreB}" oninput="updateDirectSetPoint(${idx}, 'B', this.value)" class="w-12 h-10 bg-slate-900 border border-slate-700 rounded-xl text-center font-black font-mono text-sm text-white focus:outline-none focus:border-emerald-500">
                                <button type="button" onclick="changeSetPoint(${idx}, 'B', 1)" aria-label="Dodaj punkt gościom w secie ${idx + 1}" class="w-10 h-10 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black rounded-xl text-base transition cursor-pointer">+</button>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center justify-center gap-1 pt-1 border-t border-slate-900 text-[10px]">
                            <span class="text-slate-500 mr-1 text-[9px] font-semibold">Szybki wybór:</span>
                            ${!isTieBreak ? `
                                <button type="button" onclick="setQuickScore(${idx}, 25, 20)" class="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded-md">25:20</button>
                                <button type="button" onclick="setQuickScore(${idx}, 25, 23)" class="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded-md">25:23</button>
                                <button type="button" onclick="setQuickScore(${idx}, 26, 24)" class="bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-800/60 px-1.5 py-0.5 rounded-md font-bold">26:24</button>
                                <button type="button" onclick="setQuickScore(${idx}, 28, 26)" class="bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-800/60 px-1.5 py-0.5 rounded-md font-bold">28:26</button>
                                <button type="button" onclick="setQuickScore(${idx}, 20, 25)" class="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded-md">20:25</button>
                                <button type="button" onclick="setQuickScore(${idx}, 24, 26)" class="bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-800/60 px-1.5 py-0.5 rounded-md font-bold">24:26</button>
                            ` : `
                                <button type="button" onclick="setQuickScore(${idx}, 15, 12)" class="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded-md">15:12</button>
                                <button type="button" onclick="setQuickScore(${idx}, 15, 13)" class="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded-md">15:13</button>
                                <button type="button" onclick="setQuickScore(${idx}, 16, 14)" class="bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border border-amber-800/60 px-1.5 py-0.5 rounded-md font-bold">16:14</button>
                                <button type="button" onclick="setQuickScore(${idx}, 17, 15)" class="bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border border-amber-800/60 px-1.5 py-0.5 rounded-md font-bold">17:15</button>
                                <button type="button" onclick="setQuickScore(${idx}, 12, 15)" class="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 px-1.5 py-0.5 rounded-md">12:15</button>
                            `}
                        </div>
                    </div>
                `;
            }).join('');

            updateScorePreview();
        }

        function changeSetPoint(setIdx, team, delta) {
            if (!currentModalSets[setIdx]) return;
            if (team === 'A') {
                currentModalSets[setIdx].scoreA = Math.max(0, currentModalSets[setIdx].scoreA + delta);
            } else {
                currentModalSets[setIdx].scoreB = Math.max(0, currentModalSets[setIdx].scoreB + delta);
            }
            renderSetsBuilder();
        }

        function updateDirectSetPoint(setIdx, team, valStr) {
            if (!currentModalSets[setIdx]) return;
            const val = parseInt(valStr, 10) || 0;
            if (team === 'A') currentModalSets[setIdx].scoreA = Math.max(0, val);
            else currentModalSets[setIdx].scoreB = Math.max(0, val);
            const s = currentModalSets[setIdx];
            const pillEl = document.getElementById(`scoreSetWinner-${setIdx}`);
            if (pillEl) {
                const isDraw = s.scoreA === s.scoreB;
                pillEl.innerText = getScoreSetWinnerLabel(s.scoreA, s.scoreB);
                pillEl.className = `text-[10px] font-bold px-2 py-0.5 rounded-md whitespace-normal break-words text-right leading-tight ${!isDraw ? 'bg-slate-800 text-slate-200' : 'bg-rose-950/60 text-rose-300 border border-rose-800/50'}`;
            }
            setInlineAuthError('scoreModalError', '');
            updateScorePreview();
        }

        function setQuickScore(setIdx, scoreA, scoreB) {
            if (!currentModalSets[setIdx]) return;
            currentModalSets[setIdx].scoreA = scoreA;
            currentModalSets[setIdx].scoreB = scoreB;
            renderSetsBuilder();
        }

        function addExtraSetRow() {
            if (currentModalSets.length >= 5) {
                showToast("Maksymalna liczba setów to 5.");
                return;
            }
            const isFifth = currentModalSets.length === 4;
            currentModalSets.push(isFifth ? { scoreA: 15, scoreB: 13 } : { scoreA: 25, scoreB: 20 });
            renderSetsBuilder();
        }

        function removeLastSetRow() {
            if (currentModalSets.length <= 1) {
                showToast("Musi pozostać co najmniej 1 set.");
                return;
            }
            currentModalSets.pop();
            renderSetsBuilder();
        }

        function buildFormattedScoreString(matchOverride = null) {
            const currentMatch = matchOverride || AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
            if (!currentMatch) return "";

            const darkName = currentMatch.teams?.darkName || "Drużyna Ciemna";
            const lightName = currentMatch.teams?.lightName || "Drużyna Jasna";

            let setsWonA = 0;
            let setsWonB = 0;
            const setsDetails = [];

            currentModalSets.forEach(s => {
                if (s.scoreA > s.scoreB) setsWonA++;
                else if (s.scoreB > s.scoreA) setsWonB++;
                setsDetails.push(`${s.scoreA}:${s.scoreB}`);
            });

            return `${darkName} ${setsWonA} : ${setsWonB} ${lightName} (${setsDetails.join(', ')})`;
        }

        function updateScorePreview() {
            const text = buildFormattedScoreString();
            const previewEl = document.getElementById('scorePreviewText');
            if (previewEl) previewEl.innerText = text || "Brak setów";
        }

        function saveFormattedScore() {
            if (!isAdmin) {
                showToast('Tylko Organizator może zapisywać wynik meczu! 🔒');
                return;
            }
            setInlineAuthError('scoreModalError', '');
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            const currentMatch = AppState.months?.[targetMonth]?.matches?.[targetMatchIndex];
            if (!currentMatch) return;

            if (currentModalSets.some(set => set.scoreA === set.scoreB)) {
                setInlineAuthError('scoreModalError', 'Set nie może zakończyć się remisem — popraw wynik przed zapisaniem.');
                return;
            }

            commitProfileCloudMutation((stateObj) => {
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) return false;
                // Trwałe zamrożenie snapshotu kursów przedmeczowych ZANIM wynik zostanie zapisany
                if (typeof freezeMatchTyperSnapshot === 'function') {
                    freezeMatchTyperSnapshot(m);
                } else if (!m.odds && typeof getMatchOdds === 'function') {
                    m.odds = getMatchOdds(m);
                }
                m.score = buildFormattedScoreString(m);
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) return;
                    renderCurrentView();
                    closeScoreModal();
                    showToast("Zapisano wynik spotkania! 📊");
                }
            });
        }

        async function clearMatchScore() {
            if (!isAdmin) {
                showToast('Tylko Organizator może usuwać wynik meczu! 🔒');
                return;
            }
            const confirmed = await showConfirmModal({
                title: 'Wyczyścić wynik meczu?',
                message: "Czy na pewno wyczyścić wynik tego meczu?",
                confirmText: 'Wyczyść wynik',
                danger: true
            });
            if (!confirmed) return;
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            if (!AppState.months?.[targetMonth]?.matches?.[targetMatchIndex]) return;

            commitProfileCloudMutation((stateObj) => {
                const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m) return false;
                m.score = "";
                return stateObj;
            }, {
                onDone: (ok) => {
                    if (!ok) return;
                    renderCurrentView();
                    closeScoreModal();
                    showToast("Wyczyszczono wynik meczu.");
                }
            });
        }

        // ================= SZYBKIE KOPIOWANIE LINKU DO ZAPISÓW (1-KLIK) =================
        async function copyQuickMatchLink() {
            if (!isAdmin) {
                showToast("Tylko Organizator może kopiować link do zapisów! 🔒");
                return;
            }

            const monthData = AppState.months[AppState.currentMonth];
            let currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) {
                currentMatch = getPendingUpcomingMatch();
            }

            if (!currentMatch) {
                showToast("Brak zaplanowanych meczów do udostępnienia! ⚠️");
                return;
            }

            const dateStr = currentMatch.date || "";
            const parts = dateStr.split('-');
            const shortDate = parts.length === 3 ? `${parts[2]}.${parts[1]}` : dateStr;

            const mainCount = getMatchPlayingSquad(currentMatch).length;
            const limit = getMatchPlayingLimit(currentMatch);

            let baseUrl = window.location.href.split('?')[0].split('#')[0];
            try {
                if (window.location.origin && window.location.origin !== 'null' && window.location.origin.startsWith('http')) {
                    baseUrl = window.location.origin + window.location.pathname;
                }
            } catch (e) {}

            const url = `${baseUrl}?match=${encodeURIComponent(currentMatch.date)}`;
            const text = `🏐 Zapraszam na siatkówkę w piątek (${shortDate})! Skład: ${mainCount}/${limit}\n👉 ${url}`;

            await copyToClipboard(text, 'Skopiowano link do zapisów! 📋');
        }

        // ================= SYSTEM 4 MOTYWÓW + KLASYK (POMYSŁ MIKOŁAJA) =================
        function openThemePickerModal() {
            const modal = document.getElementById('themePickerModal');
            if (modal) {
                renderThemePickerOptions();
                modal.classList.remove('hidden');
            }
        }

        function closeThemePickerModal() {
            document.getElementById('themePickerModal')?.classList.add('hidden');
        }

        function setAppTheme(themeKey) {
            localStorage.setItem('siatka_app_theme', themeKey);
            applyAppTheme(themeKey);
            const themeInfoMap = {
                'haaland-dark': { name: 'Błękit Ciemny', icon: '🌙' },
                'haaland-light': { name: 'Błękit Jasny', icon: '☀️' },
                'mercurial-dark': { name: 'Róż Ciemny', icon: '🌙' },
                'mercurial-light': { name: 'Róż Jasny', icon: '☀️' },
                'classic': { name: 'Klasyczny', icon: '🏐' }
            };
            const info = themeInfoMap[themeKey] || { name: themeKey, icon: '🎨' };
            if (typeof showToast === 'function') {
                showToast(`Zastosowano motyw: ${info.icon} ${info.name}`);
            }
            renderThemePickerOptions();
            document.querySelectorAll('.profile-theme-display-icon').forEach(el => {
                el.textContent = info.icon;
            });
            document.querySelectorAll('.profile-theme-display-name').forEach(el => {
                el.textContent = info.name;
            });
        }

        function applyAppTheme(themeKey) {
            const valid = ['haaland-dark', 'haaland-light', 'mercurial-dark', 'mercurial-light', 'classic'];
            const selected = valid.includes(themeKey) ? themeKey : 'haaland-dark';
            document.documentElement.setAttribute('data-theme', selected);
            document.body.setAttribute('data-theme', selected);
            
            if (selected === 'haaland-light' || selected === 'mercurial-light') {
                document.documentElement.classList.remove('dark');
                document.documentElement.classList.add('light');
            } else {
                document.documentElement.classList.add('dark');
                document.documentElement.classList.remove('light');
            }
            
            const themeColors = {
                'haaland-dark': '#0c1322',
                'haaland-light': '#f0f9ff',
                'mercurial-dark': '#08080c',
                'mercurial-light': '#fff5f8',
                'classic': '#070a12'
            };
            const meta = document.querySelector('meta[name="theme-color"]');
            if (meta) meta.setAttribute('content', themeColors[selected]);
        }

        function getThemePickerHtml() {
            const currentTheme = localStorage.getItem('siatka_app_theme') || 'haaland-dark';
            const themes = [
                {
                    key: 'haaland-dark',
                    name: 'Błękit Ciemny',
                    icon: '🌙',
                    typeBadge: 'Ciemny',
                    accentColor: '#38bdf8',
                    accentTextColor: '#0c1322',
                    bgPreview: 'background: linear-gradient(135deg, #0c1322 0%, #151f33 100%);'
                },
                {
                    key: 'haaland-light',
                    name: 'Błękit Jasny',
                    icon: '☀️',
                    typeBadge: 'Jasny',
                    accentColor: '#0284c7',
                    accentTextColor: '#ffffff',
                    bgPreview: 'background: linear-gradient(135deg, #f0f9ff 0%, #bae6fd 100%);'
                },
                {
                    key: 'mercurial-dark',
                    name: 'Róż Ciemny',
                    icon: '🌙',
                    typeBadge: 'Ciemny',
                    accentColor: '#ff1783',
                    accentTextColor: '#08080c',
                    bgPreview: 'background: linear-gradient(135deg, #08080c 0%, #171821 100%);'
                },
                {
                    key: 'mercurial-light',
                    name: 'Róż Jasny',
                    icon: '☀️',
                    typeBadge: 'Jasny',
                    accentColor: '#e11d48',
                    accentTextColor: '#ffffff',
                    bgPreview: 'background: linear-gradient(135deg, #fff5f8 0%, #fbcfe8 100%);'
                },
                {
                    key: 'classic',
                    name: 'Klasyczny',
                    icon: '🏐',
                    typeBadge: 'Ciemny',
                    accentColor: '#10b981',
                    accentTextColor: '#022c22',
                    bgPreview: 'background: linear-gradient(135deg, #070a12 0%, #11192c 100%);'
                }
            ];

            const cards = themes.map(t => {
                const isCurrent = (t.key === currentTheme);
                return `
                    <div onclick="setAppTheme('${t.key}')" class="p-2 sm:p-2.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 active:scale-[0.98] ${isCurrent ? 'ring-2 ring-emerald-400 bg-slate-800/90 border-emerald-400 shadow-md' : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'}">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/10 shadow-inner" style="${t.bgPreview}">
                                <span class="text-sm leading-none">${t.icon}</span>
                            </div>
                            <div class="min-w-0">
                                <span class="block font-black text-xs text-white leading-tight break-words">${t.name}</span>
                                <span class="block text-[9.5px] text-slate-400 leading-tight mt-0.5">${t.typeBadge}</span>
                            </div>
                        </div>
                        <div class="shrink-0">
                            ${isCurrent 
                                ? '<span class="text-[9px] bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-lg shadow-sm whitespace-nowrap">✓ Aktywny</span>' 
                                : '<span class="text-[9px] text-slate-400 font-semibold px-2 py-0.5 rounded-lg border border-slate-800 hover:border-slate-700 whitespace-nowrap">Wybierz</span>'}
                        </div>
                    </div>
                `;
            }).join('');

            return `<div class="space-y-2">${cards}</div>`;
        }

        function renderThemePickerOptions() {
            const cModal = document.getElementById('themePickerOptionsContainer');
            if (cModal) cModal.innerHTML = getThemePickerHtml();
            const cUnlogged = document.getElementById('unloggedThemePickerContainer');
            if (cUnlogged) cUnlogged.innerHTML = getThemePickerHtml();
        }

        // ================= GROUP SETTINGS MODAL (GODZINY, HALA, BLIK) =================
        function openGroupSettingsModal() {
            requireAdminAuth(() => {
                const modal = document.getElementById('groupSettingsModal');
                if (!modal) return;
                const s = AppState.settings || {};
                const warmupInput = document.getElementById('editWarmupTimeInput');
                const startInput = document.getElementById('editStartTimeInput');
                const endInput = document.getElementById('editEndTimeInput');
                const hallInput = document.getElementById('editHallAddressInput');
                const costInput = document.getElementById('editHallCostInput');
                const blikInput = document.getElementById('editBlikPhoneInput');

                if (warmupInput) warmupInput.value = s.warmupTime || DEFAULT_SETTINGS.warmupTime;
                if (startInput) startInput.value = s.startTime || DEFAULT_SETTINGS.startTime;
                if (endInput) endInput.value = s.gameEndTime || DEFAULT_SETTINGS.gameEndTime;
                if (hallInput) hallInput.value = s.hallAddress || DEFAULT_SETTINGS.hallAddress;
                if (costInput) costInput.value = getDefaultHallCost();
                if (blikInput) blikInput.value = getConfiguredBlikPhone();

                modal.classList.remove('hidden');
            });
        }

        function closeGroupSettingsModal() {
            document.getElementById('groupSettingsModal')?.classList.add('hidden');
        }

        async function submitGroupSettings() {
            if (!isAdmin) {
                showToast("Tylko Organizator może zmieniać ustawienia! 🔒");
                return;
            }
            const parseTimeHm = (raw) => {
                const m = String(raw || '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
                if (!m) return null;
                const h = parseInt(m[1], 10);
                const min = parseInt(m[2], 10);
                return {
                    formatted: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
                    totalMin: h * 60 + min
                };
            };
            const pWarm = parseTimeHm(document.getElementById('editWarmupTimeInput')?.value || "19:45");
            const pStart = parseTimeHm(document.getElementById('editStartTimeInput')?.value || "20:00");
            const pEnd = parseTimeHm(document.getElementById('editEndTimeInput')?.value || "21:45");
            if (!pWarm || !pStart || !pEnd) {
                showToast("Wpisz poprawne godziny w formacie HH:MM (np. 19:45, 20:00, 21:45).");
                return;
            }
            if (pWarm.totalMin > pStart.totalMin || pStart.totalMin >= pEnd.totalMin) {
                showToast("Godziny muszą być w kolejności: rozgrzewka ≤ start < koniec.");
                return;
            }
            const warmupTime = pWarm.formatted;
            const startTime = pStart.formatted;
            const gameEndTime = pEnd.formatted;
            const hallAddress = (document.getElementById('editHallAddressInput')?.value || DEFAULT_SETTINGS.hallAddress).trim();
            const rawHallCost = String(document.getElementById('editHallCostInput')?.value ?? '').trim();
            const parsedHallCost = rawHallCost === '' ? DEFAULT_SETTINGS.hallCost : parseMoneyInput(rawHallCost);
            if (parsedHallCost === null) {
                showToast("Wpisz poprawną, nieujemną stawkę hali (np. 250 lub 0).", { type: 'warning' });
                return;
            }
            const hallCost = parsedHallCost;
            const blikPhone = (document.getElementById('editBlikPhoneInput')?.value || getConfiguredBlikPhone()).trim();

            const oldHallCost = getDefaultHallCost(AppState);
            const todayStr = getLocalDateKey();
            const shouldUpdateFutureMatchCost = (m, prevDefaultCost) => {
                if (!m || m.isCancelled) return false;
                if (isMatchHeld(m, todayStr) || isMatchFinished(m)) return false;
                if (m.cost === undefined || m.cost === null || m.cost === '') return true;
                const numCost = Number(m.cost);
                return Number.isFinite(numCost) && roundMoney(numCost) === roundMoney(prevDefaultCost);
            };

            const isCostChanging = roundMoney(hallCost) !== roundMoney(oldHallCost);
            if (isCostChanging) {
                let affectedCount = 0;
                Object.values(AppState.months || {}).forEach(mData => {
                    (mData?.matches || []).forEach(m => {
                        if (shouldUpdateFutureMatchCost(m, oldHallCost)) affectedCount++;
                    });
                });
                if (affectedCount > 0) {
                    const confirmMsg = `Zmieniasz domyślny koszt hali z ${oldHallCost} zł na ${hallCost} zł.\n\nZaktualizowana zostanie stawka dla ${pluralizeMatches(affectedCount)} (przyszłe, nieodbyte mecze z dotychczasową stawką domyślną).\nRozegrane mecze oraz mecze z własną ceną pozostaną bez zmian. Zapisać?`;
                    const confirmed = await showConfirmModal({
                        title: 'Zmiana kosztu hali',
                        message: confirmMsg,
                        confirmText: 'Zapisz stawkę'
                    });
                    if (!confirmed) return;
                }
            }

            let updatedMatchesCount = 0;
            commitProfileCloudMutation((stateObj) => {
                updatedMatchesCount = 0;
                const prevDefault = getDefaultHallCost(stateObj);
                if (!stateObj.settings || typeof stateObj.settings !== 'object') {
                    stateObj.settings = {};
                }
                stateObj.settings.warmupTime = warmupTime;
                stateObj.settings.startTime = startTime;
                stateObj.settings.gameEndTime = gameEndTime;
                stateObj.settings.hallAddress = hallAddress;
                stateObj.settings.hallCost = hallCost;
                stateObj.settings.blikPhone = blikPhone;

                // Aktualizuj wyłącznie mecze nieodwołane i nieodbyte bez własnej (indywidualnej) stawki
                if (roundMoney(hallCost) !== roundMoney(prevDefault) && stateObj.months && typeof stateObj.months === 'object') {
                    Object.values(stateObj.months).forEach(mData => {
                        if (mData && Array.isArray(mData.matches)) {
                            mData.matches.forEach(m => {
                                if (shouldUpdateFutureMatchCost(m, prevDefault)) {
                                    m.cost = hallCost;
                                    updatedMatchesCount++;
                                }
                            });
                        }
                    });
                }
                return stateObj;
            }, {
                requireCloud: true,
                onDone: (ok) => {
                    if (!ok) return;
                    closeGroupSettingsModal();
                    renderCurrentView(true);
                    showToast(updatedMatchesCount > 0
                        ? `Zapisano ustawienia (zaktualizowano ${pluralizeMatches(updatedMatchesCount)}) 💾`
                        : "Zapisano ustawienia hali i rozliczeń 💾");
                }
            });
        }


        // ================= ATTENDANCE STREAKS =================
        function getAllPlayedMatchesSorted(stateObj = AppState) {
            const todayStr = getLocalDateKey();
            const played = [];
            Object.keys(stateObj?.months || {}).forEach(mName => {
                (stateObj.months[mName]?.matches || []).forEach(m => {
                    if (isMatchHeld(m, todayStr)) {
                        played.push(m);
                    }
                });
            });
            // Sort ascending by date
            played.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
            return played;
        }

        function calculatePlayerStreaks(playerName, stateObj = AppState) {
            if (!playerName) return { current: 0, max: 0 };
            const playedMatches = getAllPlayedMatchesSorted(stateObj);
            let current = 0;
            let max = 0;
            playedMatches.forEach(m => {
                const attendees = getMatchPlayingSquad(m);
                if (attendees.includes(playerName)) {
                    current++;
                    if (current > max) max = current;
                } else {
                    current = 0;
                }
            });
            return { current, max };
        }

        function getAllPlayersStreaks(stateObj = AppState) {
            const playedMatches = getAllPlayedMatchesSorted(stateObj);
            const streaks = {};

            (stateObj?.all_players || []).forEach(p => {
                streaks[p] = { current: 0, max: 0 };
            });

            playedMatches.forEach(m => {
                const attendees = getMatchPlayingSquad(m);
                const attendeeSet = new Set(attendees);

                attendees.forEach(p => {
                    if (!streaks[p]) streaks[p] = { current: 0, max: 0 };
                });

                Object.keys(streaks).forEach(p => {
                    if (attendeeSet.has(p)) {
                        streaks[p].current++;
                        if (streaks[p].current > streaks[p].max) {
                            streaks[p].max = streaks[p].current;
                        }
                    } else {
                        streaks[p].current = 0;
                    }
                });
            });

            return streaks;
        }

