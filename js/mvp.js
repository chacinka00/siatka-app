        // ================= ZINTEGROWANA KARTA MVP (BEZPOŚREDNIO NA STRONIE GŁÓWNEJ) =================
        let lastIntegratedMvpMatchKey = '';
        let lastIntegratedMvpSelectCtxKey = '';

        function ensureMvpTieBreakInMatch(m) {
            if (!m || m.isCancelled || !m.date || m.date < '2026-10-17') return false;
            if (m.mvpTieBreak && Array.isArray(m.mvpTieBreak.candidates) && m.mvpTieBreak.candidates.length > 1) return true;
            const squad = getMatchPlayingSquad(m);
            if (!squad.length) return false;
            const { totalVotes, maxVotes, leaders } = getMatchMvpTally(m);
            const isMainDone = (totalVotes >= squad.length) || m.mvpClosed === true;
            if (!isMainDone) return false;
            if (leaders.length > 1 && maxVotes > 0) {
                const eligibleVoters = squad.filter(p => !leaders.includes(p));
                if (eligibleVoters.length === 0) return false;
                m.mvpTieBreak = { candidates: leaders, votes: {}, closed: false };
                return true;
            }
            return false;
        }

        function handleMvpRunoffVoterChange(prefix = '') {
            const selectId = prefix === 'ded' ? 'dedRunoffVoterSelect' : 'runoffVoterSelect';
            const pinBoxId = prefix === 'ded' ? 'dedRunoffPinContainer' : 'mvpRunoffPinContainer';
            const pinInputId = prefix === 'ded' ? 'dedRunoffPinInput' : 'mvpRunoffPinInput';
            const errId = prefix === 'ded' ? 'dedMvpFormError' : 'mvpRunoffError';
            setInlineAuthError(errId, '');
            const selected = document.getElementById(selectId)?.value?.trim() || '';
            const pinBox = document.getElementById(pinBoxId);
            const pinInput = document.getElementById(pinInputId);
            if (pinInput) pinInput.value = '';
            if (pinBox) {
                const needsPin = Boolean(selected && AppState.player_pins?.[selected] && loggedPlayer !== selected);
                pinBox.classList.toggle('hidden', !needsPin);
            }
        }

        function renderIntegratedMvpCard() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            
            const dateBadge = document.getElementById('mvpMatchDateBadge');
            const votesBadge = document.getElementById('mvpVotesCountBadge');
            const winnerHeaderLabel = document.getElementById('mvpWinnerHeaderLabel');
            const winnerName = document.getElementById('mvpWinnerName');
            const winnerVotes = document.getElementById('mvpWinnerVotes');
            const voterSelectContainer = document.getElementById('voterSelectContainer');
            const nomineeSelect = document.getElementById('nomineeSelect');
            const resultsList = document.getElementById('mvpResultsList');
            const resultsSectionTitle = document.getElementById('mvpResultsSectionTitle');
            const whoVotedSection = document.getElementById('mvpWhoVotedSection');
            const whoVotedTitle = document.getElementById('whoVotedTitle');
            const whoVotedProgressRatio = document.getElementById('whoVotedProgressRatio');
            const whoVotedList = document.getElementById('whoVotedList');
            const adminBar = document.getElementById('mvpAdminControlBar');
            const toggleFinalizeBtn = document.getElementById('mvpToggleFinalizeBtn');
            const adminStatusLabel = document.getElementById('mvpAdminStatusLabel');
            const votingFormNotice = document.getElementById('votingFormNotice');
            const votingFormFields = document.getElementById('votingFormFields');
            const runoffContainer = document.getElementById('mvpRunoffContainer');

            setInlineAuthError('mvpFormError', '');
            if (runoffContainer) {
                runoffContainer.classList.add('hidden');
                runoffContainer.innerHTML = '';
            }
            if (whoVotedSection) whoVotedSection.classList.remove('hidden');

            // Resetuj zawsze sekcję wyróżnień i stan klikalności MVP przed jakimkolwiek wczesnym wyjściem
            const specialAwardsContainer = document.getElementById('mvpSpecialAwardsContainer');
            if (specialAwardsContainer) {
                specialAwardsContainer.innerHTML = '';
            }
            const mvpWinnerContainer = document.getElementById('mvpWinnerContainer');
            if (mvpWinnerContainer) {
                mvpWinnerContainer.onclick = null;
                mvpWinnerContainer.className = "bg-slate-950/90 border border-amber-800/60 rounded-2xl p-3.5 text-center space-y-1 relative overflow-hidden";
            }

            if (!currentMatch) {
                if (dateBadge) dateBadge.innerText = "Brak meczu";
                if (votesBadge) votesBadge.innerText = "0/0";
                if (winnerName) winnerName.innerText = "Brak wybranego meczu";
                if (winnerVotes) winnerVotes.innerText = "";
                if (resultsList) resultsList.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">Dodaj mecz, aby móc głosować.</div>`;
                if (adminBar) adminBar.classList.add('hidden');
                return;
            }

            if (dateBadge) dateBadge.innerText = `Mecz: ${currentMatch.date}`;
            const attendees = getMatchPlayingSquad(currentMatch);
            const todayStr = getLocalDateKey();

            // Odczyt wyłącznie ważnych głosów obecnych graczy (jedna funkcja prawdy z utils.js, bez mutacji!)
            const mvpTallyInfo = getMatchMvpTally(currentMatch);
            const votes = mvpTallyInfo.validVotes;
            const totalVotesCast = mvpTallyInfo.totalVotes;
            const isFinished = isMvpVotingFinished(currentMatch);

            const copyLinkBtn = document.getElementById('mvpCopyLinkBtn');
            const votingFormCardEl = document.getElementById('votingFormCard');
            const mvpResultsSectionEl = document.getElementById('mvpResultsSection');
            const mvpWhoVotedSectionEl = document.getElementById('mvpWhoVotedSection');

            // Przywróć domyślną widoczność sekcji MVP przed gałęziami specjalnymi
            if (copyLinkBtn) copyLinkBtn.classList.remove('hidden');
            if (votingFormCardEl) votingFormCardEl.classList.remove('hidden');
            if (mvpResultsSectionEl) mvpResultsSectionEl.classList.remove('hidden');
            if (mvpWhoVotedSectionEl) mvpWhoVotedSectionEl.classList.remove('hidden');

            // 0. Sprawdzenie czy mecz jest odwołany (MUSI być przed attendees.length === 0!)
            if (currentMatch.isCancelled) {
                const cancelReason = String(currentMatch.cancelReason || '').trim();
                if (copyLinkBtn) copyLinkBtn.classList.add('hidden');
                if (votesBadge) votesBadge.innerText = "Odwołany";
                if (mvpWinnerContainer) {
                    mvpWinnerContainer.className = "bg-rose-950/20 border border-rose-900/50 rounded-2xl p-4 text-center space-y-1.5 relative overflow-hidden";
                }
                if (winnerHeaderLabel) winnerHeaderLabel.innerText = "STATUS MECZU";
                if (winnerName) winnerName.innerText = "🚫 Mecz został odwołany";
                if (winnerVotes) {
                    winnerVotes.innerText = cancelReason
                        ? `Powód: ${cancelReason}. Głosowanie na MVP i wyróżnienia jest wyłączone.`
                        : "Dla odwołanego terminu głosowanie na MVP i wyróżnienia jest wyłączone.";
                }
                if (votingFormCardEl) votingFormCardEl.classList.add('hidden');
                if (mvpResultsSectionEl) mvpResultsSectionEl.classList.add('hidden');
                if (mvpWhoVotedSectionEl) mvpWhoVotedSectionEl.classList.add('hidden');
                if (adminBar) adminBar.classList.add('hidden');
                return;
            }

            if (votesBadge) votesBadge.innerText = `Głosy: ${totalVotesCast} / ${attendees.length}`;

            if (attendees.length === 0) {
                if (winnerHeaderLabel) winnerHeaderLabel.innerText = "Status";
                if (winnerName) winnerName.innerText = "Brak zapisanych graczy";
                if (winnerVotes) winnerVotes.innerText = "Zapisz graczy w składzie głównym, aby odblokować głosowanie.";
                if (votingFormNotice && votingFormFields) {
                    votingFormNotice.innerHTML = `<div class="p-3 text-center text-xs text-slate-500">Zapisz graczy w składzie głównym, aby móc głosować.</div>`;
                    votingFormNotice.classList.remove('hidden');
                    votingFormFields.classList.add('hidden');
                }
                if (resultsList) resultsList.innerHTML = `<div class="p-4 text-center text-xs text-slate-400">Brak osób w składzie głównym.</div>`;
                if (whoVotedList) whoVotedList.innerHTML = `<p class="text-slate-500 italic text-xs">Brak graczy.</p>`;
                if (whoVotedProgressRatio) whoVotedProgressRatio.innerText = "0/0";
                if (adminBar) adminBar.classList.add('hidden');
                return;
            }

            // 1. Sprawdzenie czy mecz jeszcze się nie odbył
            if (!isMatchFinished(currentMatch)) {
                activeMvpCategory = 'mvp';
                const endTimeStr = AppState.settings?.gameEndTime || "21:45";
                const isToday = (currentMatch.date === todayStr);
                const timeInfo = isToday ? `dzisiaj po godz. ${endTimeStr}` : `po rozegraniu meczu`;
                if (winnerHeaderLabel) winnerHeaderLabel.innerText = "STATUS MECZU";
                if (winnerName) winnerName.innerText = "Mecz jeszcze się nie odbył";
                if (winnerVotes) winnerVotes.innerText = `Głosowanie na MVP zostanie odblokowane ${timeInfo} (lub po wpisaniu wyniku).\u00A0🏐`;
                if (votingFormNotice && votingFormFields) {
                    votingFormNotice.innerHTML = `
                        <div class="py-2 space-y-2 text-center">
                            <span class="text-3xl block">⏳</span>
                            <h4 class="font-bold text-xs text-amber-300">Głosowanie MVP oczekuje na zakończenie meczu</h4>
                            <p class="text-[11px] text-slate-400 max-w-xs mx-auto leading-relaxed">
                                Spotkanie zaplanowane na <strong class="text-white">${escapeHtml(currentMatch.date || '')}</strong> ${isToday ? `odbywa się dzisiaj. Głosowanie zostanie odblokowane po zakończeniu gry (o godz. <strong class="text-amber-400 font-mono">${escapeHtml(endTimeStr || '')}</strong>)` : `jeszcze się nie odbyło. Głosowanie zostanie odblokowane po meczu`} (lub po wpisaniu wyniku spotkania)!&nbsp;🏐
                            </p>
                        </div>
                    `;
                    votingFormNotice.classList.remove('hidden');
                    votingFormFields.classList.add('hidden');
                }
                if (resultsList) resultsList.innerHTML = `<div class="p-3 text-center text-xs text-slate-500">Głosy będą zbierane po meczu.</div>`;
                if (whoVotedList) whoVotedList.innerHTML = attendees.map(p => `
                    <div class="bg-slate-950/60 border border-slate-800/60 px-3 py-1.5 rounded-xl flex items-center justify-between text-xs">
                        <span class="font-semibold text-slate-300 whitespace-normal break-words">${formatPlayerNameHtml(p)}</span>
                        <span class="text-[10px] text-slate-500 font-mono">Zapisany na mecz</span>
                    </div>
                `).join('');
                if (whoVotedProgressRatio) whoVotedProgressRatio.innerText = "Przed meczem";
                if (adminBar) adminBar.classList.add('hidden');
                return;
            }

            // 2. Zliczanie głosów 1. rundy (jedna funkcja prawdy z utils.js)
            const maxVotes = mvpTallyInfo.maxVotes;
            const leaders = mvpTallyInfo.leaders;

            // Stan dogrywki (bez mutowania AppState i bez syncState podczas renderowania!)
            const isMainRoundFinished = (totalVotesCast >= attendees.length && attendees.length > 0) || currentMatch.mvpClosed === true;
            const storedRunoff = getValidMatchMvpRunoffState(currentMatch);
            const pendingTieEligible = attendees.filter(p => !leaders.includes(p));
            const isTieRunoffApplicable = !storedRunoff && (currentMatch.date >= '2026-10-17') && (leaders.length > 1) && (maxVotes > 0) && isMainRoundFinished && pendingTieEligible.length > 0;
            const effectiveRunoff = storedRunoff || (isTieRunoffApplicable ? {
                candidates: leaders,
                eligibleVoters: pendingTieEligible,
                validVotes: {},
                votesCast: 0,
                tally: Object.fromEntries(leaders.map(c => [c, 0])),
                maxVotes: 0,
                leaders: [],
                isFinished: false,
                closed: false,
                adminDecidedWinner: null
            } : null);

            const hasActiveTieBreak = Boolean(effectiveRunoff);
            const tbCandidates = hasActiveTieBreak ? effectiveRunoff.candidates : [];
            const tbEligible = hasActiveTieBreak ? effectiveRunoff.eligibleVoters : [];
            const tbVotes = hasActiveTieBreak ? effectiveRunoff.validVotes : {};
            const tbTally = hasActiveTieBreak ? effectiveRunoff.tally : {};
            const tbCount = hasActiveTieBreak ? effectiveRunoff.votesCast : 0;
            const isTbFinished = hasActiveTieBreak && effectiveRunoff.isFinished;

            // 3. Widoczność formularza rundy 1 vs banerów vs dogrywki
            if (hasActiveTieBreak && !isTbFinished) {
                if (votingFormNotice) { votingFormNotice.classList.add('hidden'); votingFormNotice.innerHTML = ''; }
                if (votingFormFields) votingFormFields.classList.add('hidden');
            } else if (isFinished) {
                if (votingFormNotice) {
                    votingFormNotice.innerHTML = `
                        <div class="p-2.5 bg-emerald-950/30 border border-emerald-800/50 rounded-2xl text-center text-[11px] text-emerald-300 font-bold">
                            ✅ Głosowanie na MVP tego meczu zostało zakończone.
                        </div>
                    `;
                    votingFormNotice.classList.remove('hidden');
                }
                if (votingFormFields) votingFormFields.classList.add('hidden');
            } else if (loggedPlayer && !attendees.includes(loggedPlayer)) {
                if (votingFormNotice && votingFormFields) {
                    votingFormNotice.innerHTML = `
                        <div class="p-2 space-y-1.5 text-center">
                            <div class="text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5">
                                <span>ℹ️</span> <span>Głosowanie tylko dla uczestników spotkania</span>
                            </div>
                            <p class="text-[11px] text-slate-400 leading-relaxed max-w-xs mx-auto">
                                Jesteś zalogowany/a jako <strong class="text-white">${escapeHtml(loggedPlayer)}</strong>. Prawo głosu mają wyłącznie gracze obecni w składzie.
                            </p>
                        </div>
                    `;
                    votingFormNotice.classList.remove('hidden');
                    votingFormFields.classList.add('hidden');
                }
            } else if (loggedPlayer && votes[loggedPlayer]) {
                if (votingFormNotice && votingFormFields) {
                    votingFormNotice.innerHTML = `
                        <div class="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-2xl text-center space-y-1.5 animate-fade-in">
                            <span class="text-2xl block">🔒</span>
                            <h4 class="text-xs font-black text-emerald-300 uppercase tracking-wider">Twój głos jest zapisany</h4>
                            <p class="text-[11px] text-slate-300 max-w-xs mx-auto leading-relaxed">
                                Wyniki zostaną ujawnione automatycznie, gdy zagłosują wszyscy obecni.
                            </p>
                        </div>
                    `;
                    votingFormNotice.classList.remove('hidden');
                    votingFormFields.classList.add('hidden');
                }
            } else {
                if (votingFormNotice && votingFormFields) {
                    votingFormNotice.classList.add('hidden');
                    votingFormNotice.innerHTML = '';
                    votingFormFields.classList.remove('hidden');
                }
            }

            // 4. Voter Select (runda 1 — zawsze z zachowaniem pełnego stylu appearance-none pr-9)
            const matchSelectKey = `${AppState.currentMonth}_${AppState.currentMatchIndex}_${currentMatch.date || ''}`;
            const matchChangedForSelects = (matchSelectKey !== lastIntegratedMvpMatchKey);
            if (loggedPlayer && attendees.includes(loggedPlayer)) {
                if (voterSelectContainer) {
                    const hasVoted = Boolean(votes[loggedPlayer]);
                    voterSelectContainer.innerHTML = `
                        <div class="bg-slate-900 border ${hasVoted ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800'} p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs">
                            <div class="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 min-w-0">
                                <span class="text-slate-400 whitespace-normal break-words leading-tight">Głosujesz jako: <strong class="text-white">${formatPlayerNameHtml(loggedPlayer)}</strong></span>
                                ${!hasVoted ? `<button type="button" onclick="logoutCurrentPlayerForMvp()" class="text-[10px] text-amber-400 hover:text-amber-300 underline shrink-0 cursor-pointer">(zmień)</button>` : ''}
                            </div>
                            <span class="text-[10px] font-bold ${hasVoted ? 'text-emerald-400' : 'text-amber-400'} shrink-0 whitespace-nowrap">
                                ${hasVoted ? '🔒 Oddany' : '⏳ Czekasz'}
                            </span>
                        </div>
                        <input type="hidden" id="voterSelect" value="${escapeHtml(loggedPlayer)}">
                    `;
                }
            } else if (voterSelectContainer) {
                const rawPrevVoter = matchChangedForSelects ? '' : (document.getElementById('voterSelect')?.value || '');
                const currentSelectedVal = (rawPrevVoter && attendees.includes(rawPrevVoter) && !votes[rawPrevVoter]) ? rawPrevVoter : '';
                voterSelectContainer.innerHTML = `
                    <label for="voterSelect" class="block text-[11px] text-slate-400 mb-1">1. Kim jesteś? (Wybierz siebie ze składu):</label>
                    <div class="relative">
                        <select id="voterSelect" onchange="handleMvpVoterChange()" class="w-full min-w-0 appearance-none bg-slate-900 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2.5 focus:outline-none focus:border-amber-500 cursor-pointer">
                            <option value="">-- Wybierz siebie ze składu --</option>
                            ${attendees.map(p => {
                                const hasVoted = Boolean(votes[p]);
                                const isSelected = (p === currentSelectedVal);
                                return `<option value="${escapeHtml(p)}" ${isSelected ? 'selected' : ''} ${hasVoted ? 'disabled class="text-slate-500 bg-slate-950"' : ''}>${escapeHtml(p)}${hasVoted ? ' (Głos oddany 🔒)' : ''}</option>`;
                            }).join('')}
                        </select>
                        <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                    </div>
                    <div id="voterPinPromptContainer" class="${(currentSelectedVal && AppState.player_pins?.[currentSelectedVal]) ? '' : 'hidden'} mt-2 p-2.5 bg-slate-900/90 border border-amber-500/40 rounded-xl space-y-1.5">
                        <label for="mvpVoterPinInput" class="block text-[11px] text-amber-300 font-semibold">🔐 Podaj swój PIN (4–6 cyfr), aby zagłosować:</label>
                        <input type="password" id="mvpVoterPinInput" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="••••" class="w-full bg-slate-950 border border-amber-500/60 rounded-lg px-3 py-1.5 text-xs text-white text-center tracking-widest font-mono focus:outline-none focus:border-amber-400">
                    </div>
                `;
            }

            // 5. Nominee Select & Special Awards (runda 1 — czyść stare wybory przy zmianie meczu lub głosującego)
            const currentVoter = (loggedPlayer && attendees.includes(loggedPlayer)) ? loggedPlayer : (document.getElementById('voterSelect')?.value || '');
            const selectCtxKey = `${AppState.currentMonth}_${AppState.currentMatchIndex}::${currentVoter}`;
            const selectCtxChanged = matchChangedForSelects || (selectCtxKey !== lastIntegratedMvpSelectCtxKey);
            lastIntegratedMvpMatchKey = matchSelectKey;
            lastIntegratedMvpSelectCtxKey = selectCtxKey;
            if (nomineeSelect) {
                const curNominee = selectCtxChanged ? '' : (nomineeSelect.value || '');
                const availableCandidates = attendees.filter(p => !currentVoter || p !== currentVoter);
                nomineeSelect.innerHTML = `<option value="">-- Wybierz kandydata na MVP --</option>` + availableCandidates.map(p => {
                    return `<option value="${escapeHtml(p)}" ${p === curNominee ? 'selected' : ''}>${escapeHtml(p)}</option>`;
                }).join('');
                if (selectCtxChanged) nomineeSelect.value = '';
            }
            populateSpecialAwardSelects(currentMatch, currentVoter, '');

            if (specialAwardsContainer) {
                specialAwardsContainer.innerHTML = isFinished ? renderMatchSpecialAwardsSectionHtml(currentMatch, false, activeMvpCategory, false) : '';
            }

            // 6. Admin Bar Controls
            const canReopenRunoff = hasActiveTieBreak && isTbFinished && tbCount < tbEligible.length && totalVotesCast >= attendees.length;
            if (isAdmin && attendees.length > 0) {
                if (adminBar) adminBar.classList.remove('hidden');
                if (toggleFinalizeBtn) {
                    if (hasActiveTieBreak && !isTbFinished) {
                        toggleFinalizeBtn.innerText = "👑 Zakończ dogrywkę";
                        toggleFinalizeBtn.className = "bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-[11px] transition shrink-0 active:scale-95 shadow-md shadow-amber-500/20";
                    } else if (!isFinished) {
                        toggleFinalizeBtn.innerText = `👑 Zakończ i odkryj (${totalVotesCast}/${attendees.length})`;
                        toggleFinalizeBtn.className = "bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-[11px] transition shrink-0 active:scale-95 shadow-md shadow-amber-500/20";
                    } else if (canReopenRunoff) {
                        toggleFinalizeBtn.innerText = "🔓 Wznów dogrywkę";
                        toggleFinalizeBtn.className = "bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-700/70 font-bold px-3 py-1.5 rounded-xl text-[11px] transition shrink-0 active:scale-95";
                    } else if (totalVotesCast < attendees.length) {
                        toggleFinalizeBtn.innerText = "🔓 Wznów głosowanie";
                        toggleFinalizeBtn.className = "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold px-3 py-1.5 rounded-xl text-[11px] transition shrink-0 active:scale-95";
                    } else {
                        toggleFinalizeBtn.innerText = "🔄 Zresetuj głosy";
                        toggleFinalizeBtn.className = "bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800/80 font-bold px-2.5 py-1 rounded-xl text-[10px] transition shrink-0 active:scale-95 shadow-sm";
                    }
                }
                if (adminStatusLabel) {
                    if (hasActiveTieBreak && !isTbFinished) {
                        adminStatusLabel.innerText = `Trwa dogrywka (${tbCount}/${tbEligible.length})`;
                    } else if (!isFinished) {
                        adminStatusLabel.innerText = `Głosowanie tajne (${totalVotesCast}/${attendees.length})`;
                    } else if (canReopenRunoff) {
                        adminStatusLabel.innerText = `Dogrywka zamknięta przed czasem (${tbCount}/${tbEligible.length})`;
                    } else if (totalVotesCast < attendees.length) {
                        adminStatusLabel.innerText = `Zamknięte przed czasem (${totalVotesCast}/${attendees.length})`;
                    } else if (hasActiveTieBreak) {
                        adminStatusLabel.innerText = `Dogrywka zakończona (${tbCount}/${tbEligible.length})\u00A0✅`;
                    } else {
                        adminStatusLabel.innerText = `Komplet głosów (${totalVotesCast}/${attendees.length})\u00A0✅`;
                    }
                }
            } else {
                if (adminBar) adminBar.classList.add('hidden');
            }

            // 7. Hero & Results: Finished vs Active Runoff vs Secret Voting
            if (isFinished) {
                const officialWinners = getMatchMvpWinners(currentMatch);
                const isMvpActive = (activeMvpCategory === 'mvp');

                if (mvpWinnerContainer) {
                    mvpWinnerContainer.onclick = () => setMvpActiveCategory('mvp');
                    mvpWinnerContainer.className = isMvpActive 
                        ? "cursor-pointer bg-gradient-to-b from-amber-500/15 via-slate-950 to-slate-950 border-2 border-amber-500/70 rounded-2xl p-3.5 text-center space-y-1 relative overflow-hidden ring-2 ring-amber-400/40 shadow-lg shadow-amber-500/10 transition"
                        : "cursor-pointer bg-slate-950/80 hover:bg-slate-900 border border-slate-800 rounded-2xl p-3.5 text-center space-y-1 relative overflow-hidden transition";
                }

                if (hasActiveTieBreak) {
                    if (officialWinners.length === 1) {
                        const tbWinner = officialWinners[0];
                        const tbWinVotes = tbTally[tbWinner] || 0;
                        if (winnerHeaderLabel) winnerHeaderLabel.innerHTML = `OFICJALNY MVP SPOTKANIA (DOGRYWKA&nbsp;⚡)&nbsp;🏆`;
                        if (winnerName) winnerName.innerHTML = `<span class="inline-flex items-center gap-2">${getPlayerAvatarHtml(tbWinner, 'sm')} 👑 ${escapeHtml(tbWinner)}</span>`;
                        if (winnerVotes) winnerVotes.innerHTML = `<span class="text-amber-300 font-bold">Wygrana po dogrywce!</span> W dogrywce: ${pluralizeVotes(tbWinVotes)} (remis w 1. rundzie: ${pluralizeVotes(maxVotes)}).`;
                    } else if (officialWinners.length > 1) {
                        const tbTieVotes = effectiveRunoff.maxVotes || 0;
                        if (winnerHeaderLabel) winnerHeaderLabel.innerHTML = `OFICJALNI MVP SPOTKANIA (DOGRYWKA&nbsp;⚡ · EX AEQUO)&nbsp;🏆`;
                        if (winnerName) winnerName.innerHTML = `<span class="inline-flex items-center gap-2 flex-wrap justify-center">👑 ${officialWinners.map(w => `<span class="inline-flex items-center gap-1">${getPlayerAvatarHtml(w, 'xs')} ${escapeHtml(w)}</span>`).join(' &amp; ')}</span>`;
                        if (winnerVotes) winnerVotes.innerHTML = `<span class="text-amber-300 font-bold">Remis w dogrywce (ex aequo)!</span> Po ${pluralizeVotes(tbTieVotes)} w dogrywce (1. runda: ${pluralizeVotes(maxVotes)}).`;
                    } else {
                        if (winnerHeaderLabel) winnerHeaderLabel.innerHTML = `DOGRYWKA MVP ZAKOŃCZONA`;
                        if (winnerName) winnerName.innerText = "Brak głosów w dogrywce";
                        if (winnerVotes) winnerVotes.innerText = `Dogrywka zamknięta bez rozstrzygnięcia (remis po ${pluralizeVotes(maxVotes)} w 1. rundzie).`;
                    }
                } else {
                    const isExAequoPreTieBreak = (currentMatch.date < '2026-10-17') && (leaders.length > 1) && (maxVotes > 0);
                    if (winnerHeaderLabel) {
                        winnerHeaderLabel.innerHTML = (leaders.length > 1 && maxVotes > 0)
                            ? `OFICJALNI MVP SPOTKANIA&nbsp;🏆` 
                            : `OFICJALNY MVP SPOTKANIA&nbsp;🏆`;
                    }
                    if (winnerName && winnerVotes) {
                        if (maxVotes === 0) {
                            winnerName.innerText = "Brak głosów";
                            winnerVotes.innerText = "Nikt nie oddał głosu w tym meczu.";
                        } else if (leaders.length === 1) {
                            winnerName.innerHTML = `<span class="inline-flex items-center gap-2">${getPlayerAvatarHtml(leaders[0], 'sm')} 👑 ${escapeHtml(leaders[0])}</span>`;
                            winnerVotes.innerText = `${pluralizeVotes(maxVotes)} (${Math.round((maxVotes / (totalVotesCast || 1)) * 100)}% poparcia)`;
                        } else if (isExAequoPreTieBreak) {
                            winnerName.innerHTML = `<span class="inline-flex items-center gap-2 flex-wrap justify-center">👑 ${leaders.map(l => `<span class="inline-flex items-center gap-1">${getPlayerAvatarHtml(l, 'xs')} ${escapeHtml(l)}</span>`).join(' &amp; ')}</span>`;
                            winnerVotes.innerText = `Po ${pluralizeVotes(maxVotes)} (${Math.round((maxVotes / (totalVotesCast || 1)) * 100)}% poparcia)`;
                        } else {
                            winnerName.innerHTML = `<span class="inline-flex items-center gap-2 flex-wrap justify-center">👑 ${leaders.map(l => `<span class="inline-flex items-center gap-1">${getPlayerAvatarHtml(l, 'xs')} ${escapeHtml(l)}</span>`).join(' &amp; ')}</span>`;
                            winnerVotes.innerText = `Po ${pluralizeVotes(maxVotes)}`;
                        }
                    }
                }

                if (resultsSectionTitle) resultsSectionTitle.innerText = "Szczegółowe rozbicie głosów:";
                if (resultsList) {
                    const runoffResultsHtml = hasActiveTieBreak ? `
                        <div class="bg-amber-950/30 border border-amber-500/50 rounded-2xl p-3 space-y-2 mb-3">
                            <div class="flex items-center justify-between text-xs gap-2">
                                <span class="font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <span>⚡</span> Wynik dogrywki:
                                </span>
                                <span class="text-[10px] text-amber-400 font-mono font-bold shrink-0">${tbCount} / ${tbEligible.length}</span>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                ${tbCandidates.map(c => {
                                    const cnt = tbTally[c] || 0;
                                    const isTbWinner = officialWinners.includes(c);
                                    return `
                                        <div class="bg-slate-950/90 p-2.5 rounded-xl border ${isTbWinner ? 'border-amber-400 bg-amber-950/40 ring-1 ring-amber-400/50' : 'border-slate-800'} flex items-center justify-between gap-2">
                                            <div class="flex items-center gap-2 min-w-0">
                                                <span class="shrink-0">${getPlayerAvatarHtml(c, 'xs')}</span>
                                                <span class="text-xs font-bold ${isTbWinner ? 'text-amber-300 font-black' : 'text-slate-200'} whitespace-normal break-words leading-tight">${formatPlayerNameHtml(c)}</span>
                                            </div>
                                            <span class="font-mono text-xs font-black ${isTbWinner ? 'text-amber-400' : 'text-slate-400'} shrink-0">${pluralizeVotes(cnt)}</span>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : '';

                    resultsList.innerHTML = runoffResultsHtml + renderMatchVotingBreakdownHtml(currentMatch, activeMvpCategory, isMvpVotersViewMode, false);
                }

                if (whoVotedSection) whoVotedSection.classList.add('hidden');

            } else if (hasActiveTieBreak && !isTbFinished) {
                // TRWA DOGRYWKA — renderowana w osobnym #mvpRunoffContainer (nie niszczy #votingFormFields!)
                if (winnerHeaderLabel) winnerHeaderLabel.innerText = "⚡ DOGRYWKA O TYTUŁ MVP ⚡";
                if (winnerName) {
                    winnerName.innerHTML = `<span class="inline-flex items-center gap-1.5 flex-wrap justify-center text-amber-300 font-black">${tbCandidates.map(l => `<span class="inline-flex items-center gap-1">${getPlayerAvatarHtml(l, 'xs')} ${formatPlayerNameHtml(l)}</span>`).join(' vs ')}</span>`;
                }
                if (winnerVotes) {
                    winnerVotes.innerText = `Remis po ${pluralizeVotes(maxVotes)} w 1. rundzie. Decydują pozostali gracze (${tbCount} / ${tbEligible.length}).`;
                }

                const activeUser = loggedPlayer || '';
                const isCandidate = Boolean(activeUser && tbCandidates.includes(activeUser));
                const isNotAttendee = Boolean(activeUser && !attendees.includes(activeUser));
                const hasVotedTb = Boolean(activeUser && tbVotes[activeUser]);

                if (runoffContainer) {
                    runoffContainer.classList.remove('hidden');
                    if (isNotAttendee) {
                        runoffContainer.innerHTML = `
                            <div class="p-3 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-1">
                                <span class="text-xs font-bold text-amber-300 block">ℹ️ Dogrywka tylko dla uczestników meczu</span>
                                <p class="text-[11px] text-slate-400">Prawo głosu mają gracze ze składu spoza dogrywki.</p>
                            </div>
                        `;
                    } else if (isCandidate) {
                        runoffContainer.innerHTML = `
                            <div class="p-4 bg-amber-950/70 border-2 border-amber-500/60 rounded-2xl text-center space-y-2 animate-fade-in">
                                <span class="text-3xl block">👑</span>
                                <h4 class="text-sm font-black text-amber-300 uppercase tracking-wider">Jesteś w dogrywce MVP!</h4>
                                <p class="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                                    Decydują pozostali gracze. Głosy: <strong class="text-white font-bold">${tbCount} / ${tbEligible.length}</strong>.
                                </p>
                            </div>
                        `;
                    } else if (hasVotedTb) {
                        runoffContainer.innerHTML = `
                            <div class="p-4 bg-emerald-950/70 border-2 border-emerald-500/60 rounded-2xl text-center space-y-2 animate-fade-in">
                                <span class="text-3xl block">✅</span>
                                <h4 class="text-sm font-black text-emerald-300 uppercase tracking-wider">Głos w dogrywce zapisany!</h4>
                                <p class="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                                    Głos na: <strong class="text-amber-300 font-bold">${escapeHtml(tbVotes[activeUser])}</strong> (${tbCount} / ${tbEligible.length}).
                                </p>
                            </div>
                        `;
                    } else {
                        runoffContainer.innerHTML = `
                            <div class="p-3.5 sm:p-4 bg-slate-900 border-2 border-amber-500/60 rounded-2xl space-y-3 animate-fade-in">
                                <div class="text-center space-y-1">
                                    <span class="text-[10px] uppercase font-black tracking-wider text-amber-400 bg-amber-950/90 border border-amber-600/70 px-2 py-0.5 rounded-full inline-block">⚡ DOGRYWKA MVP</span>
                                    <h4 class="text-sm font-bold text-white">Wybierz MVP meczu:</h4>
                                    <p class="text-xs text-slate-400">Decydują głosy graczy spoza dogrywki.</p>
                                </div>
                                <p id="mvpRunoffError" class="hidden text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-800/70 rounded-xl px-3 py-2 text-center leading-snug"></p>
                                ${!loggedPlayer ? `
                                    <div class="space-y-2">
                                        <div>
                                            <label for="runoffVoterSelect" class="block text-[11px] text-slate-400 font-semibold mb-1">Kto głosuje (Ty):</label>
                                            <div class="relative">
                                                <select id="runoffVoterSelect" onchange="handleMvpRunoffVoterChange('')" class="w-full appearance-none bg-slate-950 border border-slate-700 text-xs font-bold text-white rounded-xl pl-3 pr-9 py-2.5 focus:outline-none focus:border-amber-400 cursor-pointer">
                                                    <option value="">-- Wybierz siebie ze składu --</option>
                                                    ${tbEligible.filter(p => !tbVotes[p]).map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
                                                </select>
                                                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                            </div>
                                        </div>
                                        <div id="mvpRunoffPinContainer" class="hidden p-2.5 bg-slate-950/90 border border-amber-500/40 rounded-xl space-y-1.5">
                                            <label for="mvpRunoffPinInput" class="block text-[11px] text-amber-300 font-semibold">🔐 Podaj swój PIN (4–6 cyfr):</label>
                                            <input type="password" id="mvpRunoffPinInput" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="••••" class="w-full bg-slate-900 border border-amber-500/60 rounded-lg px-3 py-1.5 text-xs text-white text-center tracking-widest font-mono focus:outline-none focus:border-amber-400">
                                        </div>
                                    </div>
                                ` : ''}
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                    ${tbCandidates.map(cand => `
                                        <button type="button" onclick="submitMvpRunoffVote(${toInlineArgument(cand)})" class="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-slate-950 font-black py-3 px-3 rounded-xl text-xs transition shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer">
                                            <span class="shrink-0">${getPlayerAvatarHtml(cand, 'xs')}</span>
                                            <span class="whitespace-normal break-words leading-tight">👑 ${escapeHtml(cand)}</span>
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        `;
                    }
                }

                if (resultsSectionTitle) resultsSectionTitle.innerText = "Status dogrywki MVP:";
                const percentDone = Math.round((tbCount / (tbEligible.length || 1)) * 100);
                if (resultsList) {
                    resultsList.innerHTML = `
                        <div class="bg-slate-950 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">
                            <div class="flex items-center justify-between text-xs">
                                <span class="font-bold text-amber-300 flex items-center gap-1.5">
                                    <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                                    <span>Trwa dogrywka</span>
                                </span>
                                <span class="mvp-votes-pill">${tbCount} / ${tbEligible.length} (${percentDone}%)</span>
                            </div>
                            <div class="app-progress-track w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                                <div class="app-progress-fill bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 h-2.5 rounded-full transition-all duration-500" style="width: ${percentDone}%"></div>
                            </div>
                            <p class="text-[10px] text-slate-400 text-center leading-relaxed">
                                ⚡ Kandydaci z remisu: <strong class="text-white">${tbCandidates.map(escapeHtml).join(' & ')}</strong>.
                            </p>
                        </div>
                    `;
                }

                if (whoVotedTitle) whoVotedTitle.innerText = "Status głosów w dogrywce:";
                if (whoVotedProgressRatio) whoVotedProgressRatio.innerText = `${tbCount} / ${tbEligible.length}`;
                if (whoVotedList) {
                    whoVotedList.innerHTML = attendees.map(p => {
                        const isCand = tbCandidates.includes(p);
                        const hasVoted = Boolean(tbVotes[p]);
                        return `
                            <div class="bg-slate-950/60 border ${isCand ? 'border-amber-500/40 bg-amber-950/15' : (hasVoted ? 'border-emerald-900/40 bg-emerald-950/10' : 'border-slate-800/60')} px-3 py-1.5 rounded-xl flex items-center justify-between text-xs gap-2">
                                <span class="font-semibold text-slate-300 whitespace-normal break-words">${escapeHtml(p)}</span>
                                <span class="font-bold text-[10px] shrink-0">
                                    ${isCand ? '<span class="text-amber-300 font-black">👑 Kandydat</span>' : (hasVoted ? '<span class="text-emerald-400">✅ Oddał głos</span>' : '<span class="text-slate-500">⏳ Czeka</span>')}
                                </span>
                            </div>
                        `;
                    }).join('');
                }

            } else {
                if (winnerHeaderLabel) winnerHeaderLabel.innerText = "🔒 TAJNE GŁOSOWANIE W TOKU";
                if (winnerName) {
                    winnerName.innerText = totalVotesCast === 0 ? "Czekamy na pierwsze głosy" : `Oddano ${totalVotesCast} z ${attendees.length} głosów`;
                }
                if (winnerVotes) {
                    const percentVoted = Math.round((totalVotesCast / (attendees.length || 1)) * 100);
                    winnerVotes.innerText = `Wyniki są tajne do momentu, aż zagłosują wszyscy (${percentVoted}%).`;
                }

                if (resultsSectionTitle) resultsSectionTitle.innerText = "Postęp głosowania:";
                const percentDone = Math.round((totalVotesCast / (attendees.length || 1)) * 100);
                if (resultsList) {
                    resultsList.innerHTML = `
                        <div class="bg-slate-950 border border-amber-900/40 rounded-2xl p-3.5 space-y-2.5">
                            <div class="flex items-center justify-between text-xs">
                                <span class="font-bold text-slate-300 flex items-center gap-1.5">
                                    <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                                    <span>Trwa zbieranie głosów</span>
                                </span>
                                <span class="mvp-votes-pill">${totalVotesCast} / ${attendees.length} (${percentDone}%)</span>
                            </div>
                            <div class="app-progress-track w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                                <div class="app-progress-fill bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-400 h-2.5 rounded-full transition-all duration-500" style="width: ${percentDone}%"></div>
                            </div>
                            <p class="text-[10px] text-slate-400 text-center leading-relaxed">
                                🕵️ Wyniki zostaną ujawnione automatycznie po zebraniu wszystkich głosów.
                            </p>
                        </div>
                    `;
                }

                if (whoVotedTitle) whoVotedTitle.innerText = "Status głosowania obecnych:";
                if (whoVotedProgressRatio) whoVotedProgressRatio.innerText = `${totalVotesCast} / ${attendees.length}`;
                if (whoVotedList) {
                    whoVotedList.innerHTML = attendees.map(p => {
                        const hasVoted = Boolean(votes[p]);
                        return `
                            <div class="bg-slate-950/60 border ${hasVoted ? 'border-emerald-900/40 bg-emerald-950/10' : 'border-slate-800/60'} px-3 py-1.5 rounded-xl flex items-center justify-between text-xs gap-2">
                                <span class="font-semibold text-slate-300 whitespace-normal break-words">${escapeHtml(p)}</span>
                                <span class="font-bold text-[10px] ${hasVoted ? 'text-emerald-400' : 'text-slate-500'} shrink-0 flex items-center gap-1">
                                    ${hasVoted ? '<span>✅</span> Oddał głos' : '<span>⏳</span> Czeka'}
                                </span>
                            </div>
                        `;
                    }).join('');
                }
            }
        }

        function copyMvpVoteDirectLink() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            const dateStr = currentMatch ? currentMatch.date : '';
            
            // Generujemy link do mvp.html dla dedykowanego podglądu "🏆 Głosowanie na MVP Meczu" w Messengerze
            let mvpUrl = 'mvp.html';
            try {
                const loc = window.location;
                if (loc.origin && loc.origin !== 'null' && loc.origin.startsWith('http')) {
                    const dir = loc.pathname.substring(0, loc.pathname.lastIndexOf('/') + 1);
                    mvpUrl = `${loc.origin}${dir}mvp.html`;
                } else {
                    const raw = loc.href.split('?')[0].split('#')[0];
                    const dir = raw.substring(0, raw.lastIndexOf('/') + 1);
                    mvpUrl = `${dir}mvp.html`;
                }
            } catch(e) {
                mvpUrl = 'mvp.html';
            }
            const link = dateStr ? `${mvpUrl}?date=${encodeURIComponent(dateStr)}` : mvpUrl;

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(link).then(() => {
                    showToast("Skopiowano link do głosowania do schowka! 📋");
                }).catch(() => {
                    prompt("Skopiuj link do głosowania na MVP:", link);
                });
            } else {
                prompt("Skopiuj link do głosowania na MVP:", link);
            }
        }

        // ================= DEDYKOWANY ODKLEJONY PANEL DO GŁOSOWANIA NA MVP =================
        let currentDedicatedMvpMatchDate = null;

        function findMatchForDedicatedMvp(targetMatchDate) {
            if (targetMatchDate && targetMatchDate !== 'latest') {
                for (const mName of Object.keys(AppState.months || {})) {
                    const matches = AppState.months[mName]?.matches || [];
                    const idx = matches.findIndex(m => m.date === targetMatchDate);
                    if (idx !== -1) {
                        return { monthName: mName, matchIndex: idx, match: matches[idx] };
                    }
                }
            }
            const latest = getLatestPlayedMatchInfo();
            if (latest) return { monthName: latest.monthName, matchIndex: latest.matchIndex, match: latest.match };

            const curMonth = AppState.currentMonth;
            const curIdx = AppState.currentMatchIndex;
            if (AppState.months?.[curMonth]?.matches?.[curIdx]) {
                return { monthName: curMonth, matchIndex: curIdx, match: AppState.months[curMonth].matches[curIdx] };
            }
            return null;
        }

        function openDedicatedMvpModal(targetMatchDate) {
            currentDedicatedMvpMatchDate = targetMatchDate || 'latest';
            const modal = document.getElementById('dedicatedMvpModal');
            if (modal) {
                modal.classList.remove('hidden');
                document.body.classList.add('overflow-hidden');
            }
            renderDedicatedMvpModal();
        }

        function closeDedicatedMvpModal() {
            const modal = document.getElementById('dedicatedMvpModal');
            if (modal) modal.classList.add('hidden');
            document.body.classList.remove('overflow-hidden');
            document.title = (AppState?.custom_group?.group_name) || "Siatkówka Piątek";
        }

        function exitDedicatedMvpToApp() {
            try {
                const cleanUrl = window.location.origin + window.location.pathname;
                document.title = (AppState?.custom_group?.group_name) || "Siatkówka Piątek";
                window.history.replaceState({}, document.title, cleanUrl);
            } catch(e) {}
            closeDedicatedMvpModal();
            if (typeof checkWelcomeGate === 'function') {
                checkWelcomeGate();
            }
        }

        function renderDedicatedMvpModal() {
            const contentArea = document.getElementById('dedicatedMvpContentArea');
            const dateBadge = document.getElementById('dedicatedMvpMatchDateBadge');
            if (!contentArea) return;

            const info = findMatchForDedicatedMvp(currentDedicatedMvpMatchDate);
            window.dedicatedMvpMatchInfo = info;

            if (!info || !info.match) {
                if (dateBadge) dateBadge.innerText = "--";
                contentArea.innerHTML = `
                    <div class="text-center py-6 space-y-3">
                        <div class="text-3xl">⚠️</div>
                        <p class="text-xs text-slate-300">Nie znaleziono meczu powiązanego z tym linkiem.</p>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition">
                            Wróć do aplikacji 👋
                        </button>
                    </div>
                `;
                return;
            }

            const match = info.match;
            if (dateBadge) dateBadge.innerText = `Mecz: ${match.date}`;
            const attendees = getMatchPlayingSquad(match);
            const dedTallyInfo = getMatchMvpTally(match);
            const votes = dedTallyInfo.validVotes;
            const totalVotes = dedTallyInfo.totalVotes;
            const isFinished = isMvpVotingFinished(match);

            if (match.isCancelled) {
                const cancelReason = String(match.cancelReason || '').trim();
                contentArea.innerHTML = `
                    <div class="space-y-4 py-2 text-center animate-fade-in">
                        <div class="bg-slate-950/80 border border-rose-500/40 p-4 rounded-2xl space-y-2">
                            <span class="text-3xl block">🚫</span>
                            <span class="text-[10px] uppercase tracking-wider font-extrabold text-rose-400">Mecz odwołany</span>
                            <div class="text-base font-black text-white">${cancelReason ? escapeHtml(cancelReason) : 'Spotkanie zostało odwołane'}</div>
                            <p class="text-xs text-slate-400">
                                Głosowanie na MVP dla terminu <strong class="text-white">${escapeHtml(match.date)}</strong> jest wyłączone.
                            </p>
                        </div>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition border border-slate-700">
                            Wróć do aplikacji 👋
                        </button>
                    </div>
                `;
                return;
            }

            if (!isMatchFinished(match)) {
                const endTimeStr = AppState.settings?.gameEndTime || "21:45";
                const todayStr = getLocalDateKey();
                const isToday = (match.date === todayStr);
                contentArea.innerHTML = `
                    <div class="space-y-4 py-2 text-center animate-fade-in">
                        <div class="bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950 border border-amber-500/40 p-4 rounded-2xl space-y-2">
                            <span class="text-3xl block">⏳</span>
                            <span class="text-[10px] uppercase tracking-wider font-extrabold text-amber-300">Głosowanie oczekuje</span>
                            <div class="text-base font-black text-white">Mecz jeszcze się nie odbył</div>
                            <p class="text-xs text-slate-400">
                                ${isToday ? `Głosowanie rusza po meczu (godz. <strong class="text-amber-400 font-mono">${escapeHtml(endTimeStr)}</strong>) lub po wpisaniu wyniku.` : `Głosowanie dla meczu <strong class="text-white">${escapeHtml(match.date)}</strong> rusza po zakończeniu gry lub wpisaniu wyniku.`}&nbsp;🏐
                            </p>
                        </div>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition border border-slate-700">
                            Wróć do aplikacji 👋
                        </button>
                    </div>
                `;
                return;
            }

            // Obliczenie głosów z 1. rundy (jedna funkcja prawdy z utils.js)
            const maxVotes = dedTallyInfo.maxVotes;
            const leaders = dedTallyInfo.leaders;

            // Stan dogrywki (spójny z kartą zintegrowaną)
            const isMainRoundFinished = (totalVotes >= attendees.length && attendees.length > 0) || match.mvpClosed === true;
            const storedRunoff = getValidMatchMvpRunoffState(match);
            const pendingTieEligible = attendees.filter(p => !leaders.includes(p));
            const isTieRunoffApplicable = !storedRunoff && (match.date >= '2026-10-17') && (leaders.length > 1) && (maxVotes > 0) && isMainRoundFinished && pendingTieEligible.length > 0;
            const effectiveRunoff = storedRunoff || (isTieRunoffApplicable ? {
                candidates: leaders,
                eligibleVoters: pendingTieEligible,
                validVotes: {},
                votesCast: 0,
                tally: Object.fromEntries(leaders.map(c => [c, 0])),
                maxVotes: 0,
                leaders: [],
                isFinished: false,
                closed: false,
                adminDecidedWinner: null
            } : null);
            const hasActiveTieBreak = Boolean(effectiveRunoff);
            const tbCandidates = hasActiveTieBreak ? effectiveRunoff.candidates : [];
            const tbEligible = hasActiveTieBreak ? effectiveRunoff.eligibleVoters : [];
            const tbVotes = hasActiveTieBreak ? effectiveRunoff.validVotes : {};
            const tbTally = hasActiveTieBreak ? effectiveRunoff.tally : {};
            const tbCount = hasActiveTieBreak ? effectiveRunoff.votesCast : 0;
            const isTbFinished = hasActiveTieBreak && effectiveRunoff.isFinished;

            // SCENARIUSZ 1: Głosowanie już zakończone (widoczne dla każdego z linkiem)
            if (isFinished) {
                const officialWinners = getMatchMvpWinners(match);
                const wonViaRunoffSingle = hasActiveTieBreak && officialWinners.length === 1;
                const tiedInRunoff = hasActiveTieBreak && officialWinners.length > 1;
                const emptyRunoff = hasActiveTieBreak && officialWinners.length === 0;
                const finalWinners = officialWinners;
                const tbWinVotes = wonViaRunoffSingle ? (tbTally[officialWinners[0]] || 0) : (tiedInRunoff ? (effectiveRunoff.maxVotes || 0) : 0);
                const winnerHtml = emptyRunoff
                    ? 'Brak głosów w dogrywce'
                    : (finalWinners.length > 0
                        ? finalWinners.map(w => `<span class="inline-flex items-center gap-1.5">${getPlayerAvatarHtml(w, 'xs')}<span class="whitespace-normal break-words leading-tight">${escapeHtml(w)}</span></span>`).join(' <span class="text-amber-400">&amp;</span> ')
                        : 'Brak głosów');
                const winnerVotesStr = wonViaRunoffSingle
                    ? `Dogrywka: ${pluralizeVotes(tbWinVotes)} (1. runda: ${pluralizeVotes(maxVotes)})`
                    : (tiedInRunoff
                        ? `Remis w dogrywce (ex aequo): po ${pluralizeVotes(tbWinVotes)} (1. runda: ${pluralizeVotes(maxVotes)})`
                        : (emptyRunoff
                            ? `Zamknięto bez głosów w dogrywce (1. runda po ${pluralizeVotes(maxVotes)})`
                            : (maxVotes > 0 ? `${finalWinners.length > 1 ? 'Po ' : ''}${pluralizeVotes(maxVotes)} (${Math.round((maxVotes / (totalVotes || 1)) * 100)}%)` : '')));
                const runoffBadgeHtml = wonViaRunoffSingle
                    ? `<span class="text-[9.5px] font-black uppercase tracking-wider text-amber-200 bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 rounded-full">⚡ Dogrywka</span>`
                    : (tiedInRunoff
                        ? `<span class="text-[9.5px] font-black uppercase tracking-wider text-amber-200 bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 rounded-full">⚡ Dogrywka · Ex aequo</span>`
                        : (emptyRunoff
                            ? `<span class="text-[9.5px] font-black uppercase tracking-wider text-slate-300 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">⚡ Dogrywka</span>`
                            : ''));

                contentArea.innerHTML = `
                    <div class="space-y-4 py-2 animate-fade-in">
                        <div class="bg-gradient-to-br from-amber-500/20 via-amber-950/30 to-slate-900 border border-amber-500/40 p-4 rounded-2xl text-center space-y-2 shadow-lg shadow-amber-500/10">
                            <span class="text-3xl block animate-bounce">👑</span>
                            <div class="flex items-center justify-center gap-1.5 flex-wrap">
                                <span class="text-[10px] uppercase tracking-wider font-extrabold text-amber-300">${finalWinners.length > 1 ? 'MVP Meczu (Ex aequo)' : 'MVP Meczu'}</span>
                                ${runoffBadgeHtml}
                            </div>
                            <div class="text-lg font-black text-white flex items-center justify-center flex-wrap gap-1.5">${winnerHtml}</div>
                            ${winnerVotesStr ? `<div class="text-xs font-bold text-amber-400 font-mono">${winnerVotesStr}</div>` : ''}
                        </div>
                        ${renderMatchSpecialAwardsSectionHtml(match)}
                        <div class="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-center">
                            <p class="text-xs text-slate-300 font-medium">Głosowanie zostało oficjalnie zakończone.&nbsp;🎉</p>
                        </div>
                        <div class="pt-1">
                            <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition border border-slate-700">
                                Wróć do aplikacji 👋
                            </button>
                        </div>
                    </div>
                `;
                return;
            }

            if (loggedPlayer && !attendees.includes(loggedPlayer)) {
                contentArea.innerHTML = `
                    <div class="space-y-4 py-2 text-center animate-fade-in">
                        <div class="bg-slate-950/80 border border-amber-500/30 p-4 rounded-2xl space-y-2">
                            <span class="text-3xl block">ℹ️</span>
                            <span class="text-[10px] uppercase tracking-wider font-extrabold text-amber-300">Tylko dla uczestników meczu</span>
                            <div class="text-sm font-bold text-white whitespace-normal break-words leading-tight">Zalogowano jako ${escapeHtml(loggedPlayer)}</div>
                            <p class="text-xs text-slate-400">
                                Prawo głosu na MVP mają wyłącznie gracze obecni w składzie tego meczu.
                            </p>
                        </div>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition border border-slate-700">
                            Wróć do aplikacji 👋
                        </button>
                    </div>
                `;
                return;
            }

            if (attendees.length === 0) {
                contentArea.innerHTML = `
                    <div class="text-center py-6 space-y-2">
                        <p class="text-xs text-slate-400">Brak zapisanych graczy na ten mecz.</p>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition">
                            Wróć do aplikacji 👋
                        </button>
                    </div>
                `;
                return;
            }

            // SCENARIUSZ 2: Trwa dogrywka o tytuł MVP
            if (hasActiveTieBreak && !isTbFinished) {
                const tbPct = tbEligible.length ? Math.min(100, Math.round((tbCount / tbEligible.length) * 100)) : 0;
                const activeUser = loggedPlayer || '';
                const isCandidate = Boolean(activeUser && tbCandidates.includes(activeUser));
                const hasVotedTb = Boolean(activeUser && tbVotes[activeUser]);
                const eligibleRemaining = tbEligible.filter(p => !tbVotes[p]);

                let runoffBodyHtml = '';
                if (isCandidate) {
                    runoffBodyHtml = `
                        <div class="p-4 bg-amber-950/60 border border-amber-500/50 rounded-2xl text-center space-y-2">
                            <span class="text-3xl block">👑</span>
                            <div class="text-sm font-black text-amber-300 uppercase tracking-wider">Jesteś w dogrywce MVP!</div>
                            <p class="text-xs text-slate-300">Decydują pozostali gracze ze składu (${tbCount} / ${tbEligible.length}).</p>
                        </div>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition border border-slate-700">
                            Wróć do aplikacji 👋
                        </button>
                    `;
                } else if (hasVotedTb) {
                    runoffBodyHtml = `
                        <div class="p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl text-center space-y-2">
                            <span class="text-3xl block">✅</span>
                            <div class="text-sm font-black text-emerald-300 uppercase tracking-wider">Głos w dogrywce zapisany</div>
                            <p class="text-xs text-slate-300">Twój typ: <strong class="text-amber-300">${escapeHtml(tbVotes[activeUser])}</strong> (${tbCount} / ${tbEligible.length}).</p>
                        </div>
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition border border-slate-700">
                            Wróć do aplikacji 👋
                        </button>
                    `;
                } else {
                    runoffBodyHtml = `
                        <p id="dedMvpFormError" class="hidden text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-800/70 rounded-xl px-3 py-2 text-center leading-snug"></p>
                        ${!activeUser ? `
                            <div class="space-y-2">
                                <div>
                                    <label for="dedRunoffVoterSelect" class="block text-xs font-bold text-slate-300 mb-1">1. Kim jesteś? (Wybierz siebie):</label>
                                    <div class="relative">
                                        <select id="dedRunoffVoterSelect" onchange="handleMvpRunoffVoterChange('ded')" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2.5 focus:outline-none focus:border-amber-500 cursor-pointer">
                                            <option value="">-- Wybierz siebie ze składu --</option>
                                            ${eligibleRemaining.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
                                        </select>
                                        <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                    </div>
                                </div>
                                <div id="dedRunoffPinContainer" class="hidden p-2.5 bg-slate-900/90 border border-amber-500/40 rounded-xl space-y-1.5">
                                    <label for="dedRunoffPinInput" class="block text-[11px] text-amber-300 font-semibold">🔐 Podaj swój PIN (4–6 cyfr):</label>
                                    <input type="password" id="dedRunoffPinInput" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="••••" class="w-full bg-slate-950 border border-amber-500/60 rounded-xl px-3 py-2 text-sm text-white text-center tracking-widest font-mono focus:outline-none focus:border-amber-400">
                                </div>
                            </div>
                        ` : `
                            <div class="bg-slate-950 border border-amber-500/50 p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs">
                                <span class="text-slate-300 min-w-0 whitespace-normal break-words leading-tight">Głosujesz jako: <strong class="text-white">${escapeHtml(activeUser)}</strong></span>
                                <span class="text-[10px] font-bold text-amber-400 shrink-0 whitespace-nowrap">⚡ Dogrywka</span>
                            </div>
                        `}
                        <div class="space-y-2">
                            <p class="text-xs font-bold text-slate-300">${!activeUser ? '2. Wybierz zwycięzcę dogrywki:' : 'Wybierz zwycięzcę dogrywki:'}</p>
                            <div class="grid grid-cols-1 gap-2">
                                ${tbCandidates.map(cand => `
                                    <button type="button" onclick="submitMvpRunoffVote(${toInlineArgument(cand)}, true)" class="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-slate-950 font-black py-3 px-3 rounded-2xl text-xs transition shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer">
                                        <span class="shrink-0">${getPlayerAvatarHtml(cand, 'xs')}</span>
                                        <span class="whitespace-normal break-words leading-tight">👑 ${escapeHtml(cand)}</span>
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }

                contentArea.innerHTML = `
                    <div class="space-y-3.5 animate-fade-in">
                        <div class="bg-amber-950/35 border border-amber-500/40 rounded-2xl p-3 text-center space-y-1.5">
                            <span class="text-[10px] uppercase font-black tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 rounded-full inline-block">⚡ Dogrywka o MVP</span>
                            <div class="text-xs font-bold text-white flex items-center justify-center flex-wrap gap-1.5">
                                ${tbCandidates.map(c => `<span class="inline-flex items-center gap-1">${getPlayerAvatarHtml(c, 'xs')}<span class="whitespace-normal break-words leading-tight">${escapeHtml(c)}</span></span>`).join(' <span class="text-amber-400 font-black">vs</span> ')}
                            </div>
                            <p class="text-[10.5px] text-slate-400">Remis po ${pluralizeVotes(maxVotes)} w 1. rundzie.</p>
                        </div>
                        <div class="space-y-1.5 bg-slate-950/70 p-2.5 rounded-2xl border border-slate-800">
                            <div class="flex items-center justify-between text-[11px]">
                                <span class="text-slate-400 font-semibold">Postęp dogrywki:</span>
                                <span class="mvp-votes-pill">${tbCount} / ${tbEligible.length} (${tbPct}%)</span>
                            </div>
                            <div class="app-progress-track w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                                <div class="app-progress-fill bg-gradient-to-r from-amber-500 to-emerald-400 h-full transition-all duration-500" style="width: ${tbPct}%"></div>
                            </div>
                        </div>
                        ${runoffBodyHtml}
                    </div>
                `;
                return;
            }

            // SCENARIUSZ 3: Runda 1 głosowania w toku
            const pct = attendees.length ? Math.min(100, Math.round((totalVotes / attendees.length) * 100)) : 0;
            const defaultVoter = (loggedPlayer && attendees.includes(loggedPlayer)) ? loggedPlayer : '';

            contentArea.innerHTML = `
                <div class="space-y-3.5">
                    <!-- Progress Bar -->
                    <div class="space-y-1.5 bg-slate-950/70 p-2.5 rounded-2xl border border-slate-800">
                        <div class="flex items-center justify-between text-[11px]">
                            <span class="text-slate-400 font-semibold">Postęp głosowania:</span>
                            <span class="mvp-votes-pill">${totalVotes} / ${attendees.length} (${pct}%)</span>
                        </div>
                        <div class="app-progress-track w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                            <div class="app-progress-fill bg-gradient-to-r from-amber-500 to-amber-400 h-full transition-all duration-500" style="width: ${pct}%"></div>
                        </div>
                    </div>

                    <p id="dedMvpFormError" class="hidden text-[11px] font-bold text-rose-300 bg-rose-950/60 border border-rose-800/70 rounded-xl px-3 py-2 text-center leading-snug"></p>

                    <!-- Krok 1: Wybierz siebie -->
                    <div>
                        <label class="block text-xs font-bold text-slate-300 mb-1">
                            1. Kim jesteś? (Twój profil gracza):
                        </label>
                        ${defaultVoter ? `
                            <div class="bg-slate-950 border border-amber-500/50 p-3 rounded-xl flex items-center justify-between gap-2 text-xs">
                                <span class="text-slate-300 min-w-0 whitespace-normal break-words leading-tight">Głosujesz jako: <strong class="text-white">${escapeHtml(defaultVoter)}</strong></span>
                                <span class="text-[10px] font-bold shrink-0 whitespace-nowrap ${votes[defaultVoter] ? 'text-emerald-400' : 'text-amber-400'}">
                                    ${votes[defaultVoter] ? '✅ Oddano' : '⏳ Czekasz'}
                                </span>
                            </div>
                            <input type="hidden" id="dedicatedMvpVoterSelect" value="${escapeHtml(defaultVoter)}">
                        ` : `
                            <div class="relative">
                                <select id="dedicatedMvpVoterSelect" onchange="onDedicatedMvpVoterChange(this.value)" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2.5 focus:outline-none focus:border-amber-500 cursor-pointer">
                                    <option value="">-- Wybierz siebie ze składu --</option>
                                    ${attendees.map(p => {
                                        const hasVoted = Boolean(votes[p]);
                                        return `<option value="${escapeHtml(p)}">${escapeHtml(p)}${hasVoted ? ' (Głos oddany ✅)' : ''}</option>`;
                                    }).join('')}
                                </select>
                                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                            </div>
                        `}
                    </div>

                    <!-- Dynamiczny kontener na ostrzeżenie o oddanym głosie lub pole na PIN -->
                    <div id="dedicatedMvpVoterFeedback"></div>

                    <!-- Krok 2: Twój głos na MVP & Wyróżnienia -->
                    <div id="dedicatedNomineeSection" class="space-y-2.5">
                        <div>
                            <label for="dedicatedMvpNomineeSelect" class="block text-xs font-bold text-slate-300 mb-1">
                                2. Twój głos na MVP Meczu 🌟:
                            </label>
                            <div class="relative">
                                <select id="dedicatedMvpNomineeSelect" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2.5 focus:outline-none focus:border-amber-500 cursor-pointer">
                                    <option value="">-- Kto zagrał najlepiej? --</option>
                                    ${attendees.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
                                </select>
                                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                            </div>
                        </div>

                        <!-- 4 Wyróżnienia Meczowe w Modalu -->
                        <details id="dedAwardsDetails" class="group bg-slate-950/60 border border-slate-800 rounded-2xl overflow-hidden transition shadow-sm">
                            <summary class="p-2.5 sm:p-3 flex items-center justify-between cursor-pointer list-none select-none hover:bg-slate-900 transition">
                                <span class="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                                    <span>✨</span>
                                    <span>Wyróżnienia za akcje</span>
                                    <span class="text-[9.5px] text-slate-400 font-normal lowercase">(opcjonalne)</span>
                                </span>
                                <div class="flex items-center gap-1.5 text-slate-400">
                                    <span id="dedAwardsCounterBadge" class="text-[9.5px] font-bold text-amber-300 bg-amber-950/80 border border-amber-800/60 px-1.5 py-0.2 rounded-md hidden">0/4 wybrane</span>
                                    <span class="text-xs text-amber-400 transform group-open:rotate-180 transition-transform duration-200">▼</span>
                                </div>
                            </summary>
                            <div class="p-2.5 sm:p-3 pt-0 border-t border-slate-800/60 space-y-2">
                                <p class="text-[10px] text-slate-400 pt-1.5">Wybierz wyróżniających się graczy (lub pomiń):</p>
                                <div class="grid grid-cols-1 gap-2 text-xs">
                                    <div class="min-w-0">
                                        <label for="dedVoteAwardBlock" class="block text-[10.5px] font-bold text-slate-300 mb-0.5 leading-tight">🧱 Czapa (blok):</label>
                                        <div class="relative">
                                            <select id="dedVoteAwardBlock" onchange="handleSpecialAwardChange('ded')" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-amber-500 cursor-pointer">
                                                <option value="">-- Pomiń --</option>
                                            </select>
                                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                        </div>
                                    </div>
                                    <div class="min-w-0">
                                        <label for="dedVoteAwardSpike" class="block text-[10.5px] font-bold text-slate-300 mb-0.5 leading-tight">🔨 Gwóźdź (atak):</label>
                                        <div class="relative">
                                            <select id="dedVoteAwardSpike" onchange="handleSpecialAwardChange('ded')" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-amber-500 cursor-pointer">
                                                <option value="">-- Pomiń --</option>
                                            </select>
                                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                        </div>
                                    </div>
                                    <div class="min-w-0">
                                        <label for="dedVoteAwardDefense" class="block text-[10.5px] font-bold text-slate-300 mb-0.5 leading-tight">🐟 Ryba (obrona):</label>
                                        <div class="relative">
                                            <select id="dedVoteAwardDefense" onchange="handleSpecialAwardChange('ded')" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-amber-500 cursor-pointer">
                                                <option value="">-- Pomiń --</option>
                                            </select>
                                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                        </div>
                                    </div>
                                    <div class="min-w-0">
                                        <label for="dedVoteAwardServe" class="block text-[10.5px] font-bold text-slate-300 mb-0.5 leading-tight">🚀 Serwis Turbo:</label>
                                        <div class="relative">
                                            <select id="dedVoteAwardServe" onchange="handleSpecialAwardChange('ded')" class="w-full min-w-0 appearance-none bg-slate-950 border border-slate-700 text-[13px] sm:text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-amber-500 cursor-pointer">
                                                <option value="">-- Pomiń --</option>
                                            </select>
                                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </details>
                    </div>

                    <!-- Przycisk oddania głosu -->
                    <div id="dedicatedSubmitSection" class="pt-1">
                        <button type="button" id="dedicatedMvpSubmitBtn" onclick="submitDedicatedMvpVote()" class="w-full min-h-[48px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-slate-950 font-black py-3.5 rounded-2xl text-xs sm:text-sm transition shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2">
                            <span>Zagłosuj na MVP</span>
                            <span>🌟</span>
                        </button>
                    </div>

                    <p class="text-[10px] text-slate-500 text-center leading-relaxed">
                        🔒 Głosowanie tajne. Wyniki po oddaniu wszystkich głosów.
                    </p>
                </div>
            `;

            if (defaultVoter) {
                onDedicatedMvpVoterChange(defaultVoter);
            }
        }

        function onDedicatedMvpVoterChange(voterName) {
            setInlineAuthError('dedMvpFormError', '');
            const feedbackEl = document.getElementById('dedicatedMvpVoterFeedback');
            const nomineeSection = document.getElementById('dedicatedNomineeSection');
            const submitSection = document.getElementById('dedicatedSubmitSection');
            const nomineeSelect = document.getElementById('dedicatedMvpNomineeSelect');
            const info = window.dedicatedMvpMatchInfo;
            if (!info || !feedbackEl) return;

            const match = AppState.months?.[info.monthName]?.matches?.[info.matchIndex] || info.match;
            if (!match) return;
            const attendees = getMatchPlayingSquad(match);
            const votes = match.votes || {};

            if (!voterName) {
                feedbackEl.innerHTML = '';
                if (nomineeSection) nomineeSection.classList.remove('hidden');
                if (submitSection) submitSection.classList.remove('hidden');
                if (nomineeSelect) {
                    nomineeSelect.innerHTML = `<option value="">-- Kto zagrał najlepiej? --</option>` +
                        attendees.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
                }
                populateSpecialAwardSelects(match, '', 'ded');
                return;
            }

            // 1. Sprawdź czy gracz już głosował
            if (votes[voterName]) {
                feedbackEl.innerHTML = `
                    <div class="p-3 bg-amber-950/60 border border-amber-600/70 rounded-xl text-xs text-amber-200 text-center font-bold animate-fade-in space-y-1">
                        <div>⚠️ Oddałeś/aś już swój głos na ten mecz!</div>
                        <div class="text-[11px] text-slate-300 font-normal">Twój głos został bezpiecznie zarejestrowany.&nbsp;🔒</div>
                    </div>
                `;
                if (nomineeSection) nomineeSection.classList.add('hidden');
                if (submitSection) {
                    submitSection.innerHTML = `
                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-2xl text-xs transition">
                            Wróć do aplikacji 👋
                        </button>
                    `;
                }
                return;
            }

            // 2. Gracz jeszcze nie głosował - przywróć sekcje
            if (nomineeSection) nomineeSection.classList.remove('hidden');
            if (submitSection) {
                submitSection.innerHTML = `
                    <button type="button" id="dedicatedMvpSubmitBtn" onclick="submitDedicatedMvpVote()" class="w-full min-h-[48px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-slate-950 font-black py-3.5 rounded-2xl text-xs sm:text-sm transition shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2">
                        <span>Zatwierdź tajny głos na MVP</span>
                        <span>🌟</span>
                    </button>
                `;
            }

            // Zaktualizuj listę kandydatów (z wyłączeniem siebie)
            if (nomineeSelect) {
                const candidates = attendees.filter(p => p !== voterName);
                nomineeSelect.innerHTML = `<option value="">-- Kto zagrał najlepiej? --</option>` +
                    candidates.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
            }
            populateSpecialAwardSelects(match, voterName, 'ded');

            // 3. Sprawdź czy profil ma PIN
            const hasPin = Boolean(AppState.player_pins?.[voterName]);
            const isAlreadySelf = (loggedPlayer && loggedPlayer === voterName);

            if (hasPin && !isAlreadySelf) {
                feedbackEl.innerHTML = `
                    <div class="p-3 bg-slate-900/90 border border-amber-500/40 rounded-xl space-y-1.5 animate-fade-in">
                        <label for="dedicatedMvpPinInput" class="block text-[11px] text-amber-300 font-semibold">
                            🔐 Profil ${escapeHtml(voterName)} ma PIN — podaj 4–6 cyfr:
                        </label>
                        <input type="password" id="dedicatedMvpPinInput" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="••••" class="w-full bg-slate-950 border border-amber-500/60 rounded-xl px-3 py-2 text-sm text-white text-center tracking-widest font-mono focus:outline-none focus:border-amber-400">
                    </div>
                `;
            } else {
                feedbackEl.innerHTML = '';
            }
        }

        function submitDedicatedMvpVote() {
            if (isMatchActionPending) return;
            setInlineAuthError('dedMvpFormError', '');
            const voterSelect = document.getElementById('dedicatedMvpVoterSelect');
            const nomineeSelect = document.getElementById('dedicatedMvpNomineeSelect');
            const voter = voterSelect?.value?.trim();
            const nominee = nomineeSelect?.value?.trim();

            const blockNominee = document.getElementById('dedVoteAwardBlock')?.value?.trim() || '';
            const spikeNominee = document.getElementById('dedVoteAwardSpike')?.value?.trim() || '';
            const defenseNominee = document.getElementById('dedVoteAwardDefense')?.value?.trim() || '';
            const serveNominee = document.getElementById('dedVoteAwardServe')?.value?.trim() || '';

            const info = window.dedicatedMvpMatchInfo;
            const match = info ? (AppState.months?.[info.monthName]?.matches?.[info.matchIndex] || info.match) : null;
            if (!info || !match) {
                setInlineAuthError('dedMvpFormError', 'Brak danych meczu.');
                return;
            }
            if (match.isCancelled) {
                setInlineAuthError('dedMvpFormError', 'Ten mecz został odwołany — głosowanie jest wyłączone.');
                return;
            }
            if (!isMatchFinished(match)) {
                const endTimeStr = AppState.settings?.gameEndTime || "21:45";
                setInlineAuthError('dedMvpFormError', `Głosowanie rusza po meczu (godz. ${endTimeStr}) lub po wpisaniu wyniku.`);
                return;
            }

            const attendees = getMatchPlayingSquad(match);
            if (loggedPlayer && !attendees.includes(loggedPlayer)) {
                setInlineAuthError('dedMvpFormError', 'Głosować mogą wyłącznie uczestnicy tego spotkania.');
                return;
            }
            if (!voter) {
                setInlineAuthError('dedMvpFormError', 'Wybierz siebie z listy obecnych graczy.');
                return;
            }
            if (loggedPlayer && voter !== loggedPlayer) {
                setInlineAuthError('dedMvpFormError', `Jesteś zalogowany jako ${loggedPlayer} — nie możesz głosować za inną osobę.`);
                return;
            }
            if (!attendees.includes(voter)) {
                setInlineAuthError('dedMvpFormError', 'Głosować mogą wyłącznie uczestnicy tego spotkania.');
                return;
            }
            if (match.mvpClosed === true || isMvpVotingFinished(match)) {
                setInlineAuthError('dedMvpFormError', 'Głosowanie w 1. rundzie dla tego meczu zostało już zamknięte.');
                return;
            }
            if (match.votes && match.votes[voter]) {
                setInlineAuthError('dedMvpFormError', `${voter} już oddał(a) głos na MVP w tym meczu.`);
                return;
            }
            if (!nominee) {
                setInlineAuthError('dedMvpFormError', 'Wybierz zawodnika, na którego oddajesz głos na MVP.');
                return;
            }
            if (!attendees.includes(nominee)) {
                setInlineAuthError('dedMvpFormError', 'Wybrany kandydat nie znajduje się w składzie tego meczu.');
                return;
            }
            if (voter === nominee) {
                setInlineAuthError('dedMvpFormError', 'Nie możesz głosować na samego siebie.');
                return;
            }

            // Weryfikacja PIN dla niezalogowanego gracza (PIN admina tylko autoryzuje akcję, nie zmienia zalogowanego profilu)
            const playerPinHash = AppState.player_pins?.[voter];
            let shouldSwitchSessionToVoter = false;
            if (playerPinHash && loggedPlayer !== voter) {
                const pinEl = document.getElementById('dedicatedMvpPinInput');
                const pinInput = pinEl?.value?.trim();
                if (!pinInput) {
                    setInlineAuthError('dedMvpFormError', `Profil ${voter} ma PIN — wpisz swój kod powyżej.`);
                    pinEl?.focus();
                    return;
                }
                const usedOwnPin = verifyPin(pinInput, playerPinHash);
                const usedAdminPin = !usedOwnPin && verifyAdminPin(pinInput);
                if (!usedOwnPin && !usedAdminPin) {
                    setInlineAuthError('dedMvpFormError', `Nieprawidłowy kod PIN dla gracza ${voter}.`);
                    return;
                }
                if (usedOwnPin) {
                    shouldSwitchSessionToVoter = true;
                }
            }

            isMatchActionPending = true;
            if (typeof setButtonLoadingState === 'function') {
                setButtonLoadingState('#dedicatedMvpSubmitBtn', true, '⏳ Zapisywanie głosu...');
            }
            const targetMonth = info.monthName;
            const targetMatchIndex = info.matchIndex;
            let isNowCompleted = false;
            let startedTieBreak = false;
            let alreadyVotedInCloud = false;
            let closedInCloud = false;
            let totalVotes = 0;
            let attendeesCount = 0;

            atomicStateTransaction((state) => {
                alreadyVotedInCloud = false;
                closedInCloud = false;
                startedTieBreak = false;
                const m = state.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m || m.isCancelled || !isMatchFinished(m)) return false;
                if (m.mvpClosed === true) {
                    closedInCloud = true;
                    return false;
                }
                const squad = getMatchPlayingSquad(m);
                if (!squad.includes(voter) || !squad.includes(nominee) || voter === nominee) return false;

                if (!m.votes || typeof m.votes !== 'object') m.votes = {};
                if (m.votes[voter]) {
                    alreadyVotedInCloud = true;
                    return false;
                }
                m.votes[voter] = nominee;

                // Zapis wyróżnień meczowych w poddrzewie match.specialVotes
                if (!m.specialVotes || typeof m.specialVotes !== 'object') m.specialVotes = {};
                const sanitizeAwardNominee = (cand) => (cand && cand !== voter && squad.includes(cand)) ? cand : "";
                m.specialVotes[voter] = {
                    block: sanitizeAwardNominee(blockNominee),
                    spike: sanitizeAwardNominee(spikeNominee),
                    defense: sanitizeAwardNominee(defenseNominee),
                    serve: sanitizeAwardNominee(serveNominee)
                };

                attendeesCount = squad.length;
                const validVotesCount = getMatchMvpTally(m).totalVotes;
                totalVotes = validVotesCount;
                isNowCompleted = validVotesCount >= attendeesCount && attendeesCount > 0;
                if (isNowCompleted) {
                    m.mvpClosed = true;
                    startedTieBreak = ensureMvpTieBreakInMatch(m);
                }
                return state;
            }, (success) => {
                isMatchActionPending = false;
                if (typeof setButtonLoadingState === 'function') {
                    setButtonLoadingState('#dedicatedMvpSubmitBtn', false);
                }
                if (success) {
                    if (shouldSwitchSessionToVoter) {
                        loggedPlayer = voter;
                        localStorage.setItem('siatka_active_player', voter);
                        if (voter === ORGANIZER_NAME) {
                            isAdmin = true;
                            localStorage.setItem('siatka_is_admin', 'true');
                        } else {
                            isAdmin = false;
                            localStorage.removeItem('siatka_is_admin');
                        }
                        sessionStorage.removeItem('siatka_guest_mode');
                        try { localStorage.removeItem('siatka_guest_mode_until'); } catch (e) {}
                        checkUserAuthSession();
                    }
                    if (window.dedicatedMvpMatchInfo && AppState.months?.[targetMonth]?.matches?.[targetMatchIndex]) {
                        window.dedicatedMvpMatchInfo.match = AppState.months[targetMonth].matches[targetMatchIndex];
                    }

                    if (startedTieBreak) {
                        showToast('Remis na szczycie! Ruszyła dogrywka o MVP! ⚡👑');
                        renderDedicatedMvpModal();
                    } else if (isNowCompleted) {
                        if (typeof confetti === 'function' && !(typeof prefersReducedMotion === 'function' && prefersReducedMotion())) {
                            confetti({
                                particleCount: 110,
                                spread: 80,
                                origin: { y: 0.6 },
                                colors: ['#f59e0b', '#10b981', '#fbbf24', '#38bdf8'],
                                disableForReducedMotion: true
                            });
                        }
                        showToast('Wszyscy zagłosowali! Wyniki MVP zostały ujawnione! 🎉🏆');
                        renderDedicatedMvpModal();
                    } else {
                        if (typeof confetti === 'function' && !(typeof prefersReducedMotion === 'function' && prefersReducedMotion())) {
                            confetti({
                                particleCount: 90,
                                spread: 70,
                                origin: { y: 0.6 },
                                colors: ['#f59e0b', '#10b981', '#fbbf24', '#38bdf8'],
                                disableForReducedMotion: true
                            });
                        }
                        const contentArea = document.getElementById('dedicatedMvpContentArea');
                        if (contentArea) {
                            contentArea.innerHTML = `
                                <div id="dedMvpSuccessState" class="text-center py-6 space-y-4 animate-fade-in">
                                    <div class="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-3xl shadow-lg shadow-emerald-500/20">
                                        🎉
                                    </div>
                                    <div>
                                        <h3 class="text-xl font-black text-white">Głos zapisany!</h3>
                                        <p class="text-xs text-slate-300 mt-1">Twój tajny głos trafił do puli.&nbsp;🔒</p>
                                    </div>
                                    <div class="p-3 bg-slate-950/80 rounded-2xl border border-slate-800 text-xs text-amber-300 font-medium">
                                        Oddano <strong class="text-white font-bold">${totalVotes} / ${attendeesCount}</strong> głosów uczestników.
                                    </div>
                                    <div class="pt-1">
                                        <button type="button" onclick="exitDedicatedMvpToApp()" class="w-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black py-3.5 rounded-2xl text-xs transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2">
                                            <span>Wróć do aplikacji</span>
                                            <span>👋</span>
                                        </button>
                                    </div>
                                </div>
                            `;
                        }
                    }
                    renderIntegratedMvpCard();
                    renderMatchesTab();
                    renderProfileTab();
                } else if (alreadyVotedInCloud) {
                    setInlineAuthError('dedMvpFormError', `${voter} już oddał(a) głos na ten mecz.`);
                    renderDedicatedMvpModal();
                } else if (closedInCloud) {
                    setInlineAuthError('dedMvpFormError', 'Głosowanie w 1. rundzie zostało już zamknięte.');
                    renderDedicatedMvpModal();
                } else {
                    setInlineAuthError('dedMvpFormError', 'Nie udało się zapisać głosu w chmurze. Sprawdź połączenie i spróbuj ponownie.');
                }
            });
        }

        function logoutCurrentPlayerForMvp() {
            loggedPlayer = '';
            localStorage.removeItem('siatka_active_player');
            sessionStorage.setItem('siatka_guest_mode', 'true');
            renderIntegratedMvpCard();
            showToast("Wylogowano. Wybierz siebie z listy obecnych.");
        }

        function handleMvpVoterChange() {
            setInlineAuthError('mvpFormError', '');
            const voterSelect = document.getElementById('voterSelect');
            const pinContainer = document.getElementById('voterPinPromptContainer');
            const pinInput = document.getElementById('mvpVoterPinInput');
            if (!voterSelect) return;
            const selectedPlayer = voterSelect.value.trim();
            if (pinInput) pinInput.value = '';

            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) return;
            const attendees = getMatchPlayingSquad(currentMatch);

            if (selectedPlayer && currentMatch.votes && currentMatch.votes[selectedPlayer]) {
                setInlineAuthError('mvpFormError', `${selectedPlayer} już oddał(a) głos na MVP — głos jest ostateczny.`);
                voterSelect.value = '';
                return;
            }

            if (pinContainer) {
                if (selectedPlayer && AppState.player_pins && AppState.player_pins[selectedPlayer]) {
                    pinContainer.classList.remove('hidden');
                } else {
                    pinContainer.classList.add('hidden');
                }
            }

            const nomineeSelect = document.getElementById('nomineeSelect');
            if (nomineeSelect) {
                const availableCandidates = attendees.filter(p => !selectedPlayer || p !== selectedPlayer);
                nomineeSelect.innerHTML = `<option value="">-- Wybierz kandydata na MVP --</option>` + availableCandidates.map(p => {
                    return `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`;
                }).join('');
                nomineeSelect.value = '';
            }
            lastIntegratedMvpSelectCtxKey = `${AppState.currentMonth}_${AppState.currentMatchIndex}::${selectedPlayer}`;
            populateSpecialAwardSelects(currentMatch, selectedPlayer, '');
        }

        function submitMvpVote() {
            if (isMatchActionPending) return;
            setInlineAuthError('mvpFormError', '');
            let voter = document.getElementById('voterSelect')?.value?.trim();
            if (!voter && loggedPlayer) voter = loggedPlayer;
            const nominee = document.getElementById('nomineeSelect')?.value?.trim();

            const blockNominee = document.getElementById('voteAwardBlock')?.value?.trim() || '';
            const spikeNominee = document.getElementById('voteAwardSpike')?.value?.trim() || '';
            const defenseNominee = document.getElementById('voteAwardDefense')?.value?.trim() || '';
            const serveNominee = document.getElementById('voteAwardServe')?.value?.trim() || '';

            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) return;
            if (currentMatch.isCancelled) {
                setInlineAuthError('mvpFormError', 'Ten mecz został odwołany — głosowanie jest wyłączone.');
                return;
            }

            const attendees = getMatchPlayingSquad(currentMatch);
            if (!isMatchFinished(currentMatch)) {
                const endTimeStr = AppState.settings?.gameEndTime || "21:45";
                setInlineAuthError('mvpFormError', `Głosowanie rusza po meczu (godz. ${endTimeStr}) lub po wpisaniu wyniku.`);
                return;
            }
            if (currentMatch.mvpClosed === true || isMvpVotingFinished(currentMatch)) {
                setInlineAuthError('mvpFormError', 'Głosowanie w 1. rundzie dla tego meczu zostało już zamknięte.');
                return;
            }

            if (loggedPlayer && !attendees.includes(loggedPlayer)) {
                setInlineAuthError('mvpFormError', 'Głosować mogą wyłącznie uczestnicy tego spotkania.');
                return;
            }

            if (loggedPlayer && voter !== loggedPlayer) {
                setInlineAuthError('mvpFormError', `Jesteś zalogowany jako ${loggedPlayer} — nie możesz głosować za inną osobę.`);
                return;
            }

            if (!voter) {
                setInlineAuthError('mvpFormError', 'Wybierz siebie z listy obecnych graczy.');
                return;
            }
            if (!attendees.includes(voter)) {
                setInlineAuthError('mvpFormError', 'Głosować mogą wyłącznie uczestnicy tego spotkania.');
                return;
            }

            if (currentMatch.votes && currentMatch.votes[voter]) {
                setInlineAuthError('mvpFormError', `${voter} już oddał(a) głos na MVP w tym meczu.`);
                return;
            }

            if (!nominee) {
                setInlineAuthError('mvpFormError', 'Wybierz zawodnika, na którego oddajesz głos na MVP.');
                return;
            }
            if (!attendees.includes(nominee)) {
                setInlineAuthError('mvpFormError', 'Wybrany kandydat nie znajduje się w składzie tego meczu.');
                return;
            }
            if (voter === nominee) {
                setInlineAuthError('mvpFormError', 'Nie możesz głosować na samego siebie.');
                return;
            }

            // Weryfikacja PIN dla niezalogowanego gracza (PIN admina tylko autoryzuje głos, nie nadpisuje sesji!)
            const playerPinHash = AppState.player_pins?.[voter];
            let shouldSwitchSessionToVoter = false;
            if (playerPinHash && loggedPlayer !== voter) {
                const pinInput = document.getElementById('mvpVoterPinInput')?.value?.trim();
                if (!pinInput) {
                    setInlineAuthError('mvpFormError', `Profil ${voter} ma PIN — wpisz swój kod powyżej.`);
                    document.getElementById('mvpVoterPinInput')?.focus();
                    return;
                }
                const usedOwnPin = verifyPin(pinInput, playerPinHash);
                const usedAdminPin = !usedOwnPin && verifyAdminPin(pinInput);
                if (!usedOwnPin && !usedAdminPin) {
                    setInlineAuthError('mvpFormError', `Nieprawidłowy kod PIN dla gracza ${voter}.`);
                    return;
                }
                if (usedOwnPin) {
                    shouldSwitchSessionToVoter = true;
                }
            }

            isMatchActionPending = true;
            if (typeof setButtonLoadingState === 'function') {
                setButtonLoadingState('#integratedMvpSubmitBtn', true, '⏳ Zapisywanie głosu...');
            }
            const targetMonth = AppState.currentMonth;
            const targetMatchIndex = AppState.currentMatchIndex;
            let isNowCompleted = false;
            let startedTieBreak = false;
            let alreadyVotedInCloud = false;
            let closedInCloud = false;
            let totalVotes = 0;
            let attendeesCount = 0;

            atomicStateTransaction((state) => {
                alreadyVotedInCloud = false;
                closedInCloud = false;
                startedTieBreak = false;
                const m = state.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m || m.isCancelled || !isMatchFinished(m)) return false;
                if (m.mvpClosed === true) {
                    closedInCloud = true;
                    return false;
                }
                const squad = getMatchPlayingSquad(m);
                if (!squad.includes(voter) || !squad.includes(nominee) || voter === nominee) return false;

                if (!m.votes || typeof m.votes !== 'object') m.votes = {};
                if (m.votes[voter]) {
                    alreadyVotedInCloud = true;
                    return false;
                }
                m.votes[voter] = nominee;

                if (!m.specialVotes || typeof m.specialVotes !== 'object') m.specialVotes = {};
                const sanitizeAwardNominee = (cand) => (cand && cand !== voter && squad.includes(cand)) ? cand : "";
                m.specialVotes[voter] = {
                    block: sanitizeAwardNominee(blockNominee),
                    spike: sanitizeAwardNominee(spikeNominee),
                    defense: sanitizeAwardNominee(defenseNominee),
                    serve: sanitizeAwardNominee(serveNominee)
                };

                attendeesCount = squad.length;
                const validVotesCount = getMatchMvpTally(m).totalVotes;
                totalVotes = validVotesCount;
                isNowCompleted = validVotesCount >= attendeesCount && attendeesCount > 0;
                if (isNowCompleted) {
                    m.mvpClosed = true;
                    startedTieBreak = ensureMvpTieBreakInMatch(m);
                }
                return state;
            }, (success) => {
                isMatchActionPending = false;
                if (typeof setButtonLoadingState === 'function') {
                    setButtonLoadingState('#integratedMvpSubmitBtn', false);
                }
                if (success) {
                    if (shouldSwitchSessionToVoter) {
                        loggedPlayer = voter;
                        localStorage.setItem('siatka_active_player', voter);
                        if (voter === ORGANIZER_NAME) {
                            isAdmin = true;
                            localStorage.setItem('siatka_is_admin', 'true');
                        } else {
                            isAdmin = false;
                            localStorage.removeItem('siatka_is_admin');
                        }
                        sessionStorage.removeItem('siatka_guest_mode');
                        try { localStorage.removeItem('siatka_guest_mode_until'); } catch (e) {}
                        checkUserAuthSession();
                    }
                    if (startedTieBreak) {
                        showToast('Remis na szczycie! Ruszyła dogrywka o MVP! ⚡👑');
                    } else if (isNowCompleted) {
                        if (typeof confetti === 'function' && !(typeof prefersReducedMotion === 'function' && prefersReducedMotion())) {
                            confetti({
                                particleCount: 120,
                                spread: 80,
                                origin: { y: 0.6 },
                                colors: ['#f59e0b', '#10b981', '#fbbf24', '#38bdf8'],
                                disableForReducedMotion: true
                            });
                        }
                        showToast(`Wszyscy zagłosowali! Wyniki MVP zostały ujawnione! 🎉🏆`);
                    } else {
                        if (typeof confetti === 'function' && !(typeof prefersReducedMotion === 'function' && prefersReducedMotion())) {
                            confetti({
                                particleCount: 40,
                                spread: 50,
                                origin: { y: 0.7 },
                                colors: ['#10b981', '#ffffff'],
                                disableForReducedMotion: true
                            });
                        }
                        showToast(`Głos zapisany tajnie! (${totalVotes}/${attendeesCount}) 🔒`);
                    }
                    renderIntegratedMvpCard();
                    renderMatchesTab();
                    renderProfileTab();
                } else if (alreadyVotedInCloud) {
                    setInlineAuthError('mvpFormError', `${voter} już oddał(a) głos na ten mecz.`);
                    renderIntegratedMvpCard();
                } else if (closedInCloud) {
                    setInlineAuthError('mvpFormError', 'Głosowanie w 1. rundzie zostało już zamknięte.');
                    renderIntegratedMvpCard();
                } else {
                    setInlineAuthError('mvpFormError', 'Nie udało się zapisać głosu w chmurze. Spróbuj ponownie.');
                }
            });
        }


        function submitMvpRunoffVote(nominee, isDedicated = false) {
            if (isMatchActionPending) return;
            const errId = isDedicated ? 'dedMvpFormError' : 'mvpRunoffError';
            setInlineAuthError(errId, '');

            let targetMonth = AppState.currentMonth;
            let targetMatchIndex = AppState.currentMatchIndex;
            let currentMatch = AppState.months?.[targetMonth]?.matches?.[targetMatchIndex];
            if (isDedicated && window.dedicatedMvpMatchInfo?.match) {
                targetMonth = window.dedicatedMvpMatchInfo.monthName;
                targetMatchIndex = window.dedicatedMvpMatchInfo.matchIndex;
                currentMatch = AppState.months?.[targetMonth]?.matches?.[targetMatchIndex] || window.dedicatedMvpMatchInfo.match;
            }
            if (!currentMatch) return;
            if (currentMatch.isCancelled) {
                setInlineAuthError(errId, 'Ten mecz został odwołany — głosowanie jest wyłączone.');
                return;
            }
            if (!isMatchFinished(currentMatch)) {
                const endTimeStr = AppState.settings?.gameEndTime || "21:45";
                setInlineAuthError(errId, `Głosowanie rusza po meczu (godz. ${endTimeStr}) lub po wpisaniu wyniku.`);
                return;
            }
            if (currentMatch.mvpTieBreak?.closed === true || isMvpVotingFinished(currentMatch)) {
                setInlineAuthError(errId, 'Dogrywka MVP dla tego meczu została już zakończona.');
                return;
            }

            const attendees = getMatchPlayingSquad(currentMatch);
            const storedRunoff = getValidMatchMvpRunoffState(currentMatch);
            let tbCandidates = storedRunoff ? storedRunoff.candidates : [];
            if (!tbCandidates.length && currentMatch.date >= '2026-10-17') {
                const { maxVotes, leaders } = getMatchMvpTally(currentMatch);
                if (maxVotes > 0 && leaders.length > 1) tbCandidates = leaders;
            }
            if (tbCandidates.length < 2) {
                setInlineAuthError(errId, 'Dogrywka nie jest aktywna dla tego meczu.');
                return;
            }

            let voter = loggedPlayer;
            if (!voter) {
                const selId = isDedicated ? 'dedRunoffVoterSelect' : 'runoffVoterSelect';
                voter = document.getElementById(selId)?.value?.trim() || '';
            }
            if (!voter) {
                setInlineAuthError(errId, 'Wybierz siebie z listy, aby oddać głos w dogrywce.');
                return;
            }
            if (!attendees.includes(voter)) {
                setInlineAuthError(errId, 'Tylko uczestnicy tego meczu mogą głosować w dogrywce.');
                return;
            }
            if (tbCandidates.includes(voter)) {
                setInlineAuthError(errId, 'Kandydaci w dogrywce nie mogą głosować.');
                return;
            }
            if (!nominee || !tbCandidates.includes(nominee)) {
                setInlineAuthError(errId, 'Wybierz kandydata biorącego udział w dogrywce.');
                return;
            }
            if (currentMatch.mvpTieBreak?.votes?.[voter]) {
                setInlineAuthError(errId, `${voter} już oddał(a) głos w dogrywce.`);
                return;
            }

            const playerPinHash = AppState.player_pins?.[voter];
            let shouldSwitchSessionToVoter = false;
            if (playerPinHash && loggedPlayer !== voter) {
                const pinId = isDedicated ? 'dedRunoffPinInput' : 'mvpRunoffPinInput';
                const pinEl = document.getElementById(pinId);
                const pinInput = pinEl?.value?.trim() || '';
                if (!pinInput) {
                    setInlineAuthError(errId, `Profil ${voter} ma PIN — wpisz swój kod powyżej.`);
                    pinEl?.focus();
                    return;
                }
                const usedOwnPin = verifyPin(pinInput, playerPinHash);
                const usedAdminPin = !usedOwnPin && verifyAdminPin(pinInput);
                if (!usedOwnPin && !usedAdminPin) {
                    setInlineAuthError(errId, `Nieprawidłowy kod PIN dla gracza ${voter}.`);
                    return;
                }
                if (usedOwnPin) {
                    shouldSwitchSessionToVoter = true;
                }
            }

            isMatchActionPending = true;
            let alreadyVotedTb = false;
            let closedTbInCloud = false;
            let tbDoneNow = false;
            let tbVotesTotal = 0;
            let tbEligibleTotal = 0;

            atomicStateTransaction((state) => {
                alreadyVotedTb = false;
                closedTbInCloud = false;
                tbDoneNow = false;
                const m = state.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!m || m.isCancelled || !isMatchFinished(m)) return false;
                if (!m.mvpTieBreak || !Array.isArray(m.mvpTieBreak.candidates) || m.mvpTieBreak.candidates.length < 2) {
                    if (!ensureMvpTieBreakInMatch(m)) return false;
                }
                if (m.mvpTieBreak.closed === true) {
                    closedTbInCloud = true;
                    return false;
                }
                const squad = getMatchPlayingSquad(m);
                const candidates = m.mvpTieBreak.candidates;
                if (!squad.includes(voter) || candidates.includes(voter) || !candidates.includes(nominee)) {
                    return false;
                }
                if (!m.mvpTieBreak.votes || typeof m.mvpTieBreak.votes !== 'object') {
                    m.mvpTieBreak.votes = {};
                }
                if (m.mvpTieBreak.votes[voter]) {
                    alreadyVotedTb = true;
                    return false;
                }
                m.mvpTieBreak.votes[voter] = nominee;

                const runoffAfter = getValidMatchMvpRunoffState(m);
                tbVotesTotal = runoffAfter ? runoffAfter.votesCast : 0;
                tbEligibleTotal = runoffAfter ? runoffAfter.eligibleVoters.length : 0;
                if (runoffAfter && tbVotesTotal >= tbEligibleTotal && tbEligibleTotal > 0) {
                    m.mvpTieBreak.closed = true;
                    m.mvpClosed = true;
                    tbDoneNow = true;
                }
                return state;
            }, (success) => {
                isMatchActionPending = false;
                if (success) {
                    if (shouldSwitchSessionToVoter) {
                        loggedPlayer = voter;
                        localStorage.setItem('siatka_active_player', voter);
                        if (voter === ORGANIZER_NAME) {
                            isAdmin = true;
                            localStorage.setItem('siatka_is_admin', 'true');
                        } else {
                            isAdmin = false;
                            localStorage.removeItem('siatka_is_admin');
                        }
                        sessionStorage.removeItem('siatka_guest_mode');
                        try { localStorage.removeItem('siatka_guest_mode_until'); } catch (e) {}
                        checkUserAuthSession();
                    }
                    if (typeof confetti === 'function' && !(typeof prefersReducedMotion === 'function' && prefersReducedMotion())) {
                        confetti({
                            particleCount: tbDoneNow ? 120 : 80,
                            spread: 75,
                            origin: { y: 0.6 },
                            colors: ['#f59e0b', '#10b981', '#38bdf8'],
                            disableForReducedMotion: true
                        });
                    }
                    showToast(tbDoneNow
                        ? 'Dogrywka zakończona! Wyłoniono oficjalnego MVP! 👑🎉'
                        : `Głos w dogrywce zapisany! (${tbVotesTotal}/${tbEligibleTotal}) ⚡`);
                    if (isDedicated) {
                        if (window.dedicatedMvpMatchInfo && AppState.months?.[targetMonth]?.matches?.[targetMatchIndex]) {
                            window.dedicatedMvpMatchInfo.match = AppState.months[targetMonth].matches[targetMatchIndex];
                        }
                        renderDedicatedMvpModal();
                    }
                    renderIntegratedMvpCard();
                    renderMatchesTab();
                } else if (alreadyVotedTb) {
                    setInlineAuthError(errId, `${voter} już oddał(a) głos w dogrywce.`);
                    if (isDedicated) renderDedicatedMvpModal();
                    renderIntegratedMvpCard();
                } else if (closedTbInCloud) {
                    setInlineAuthError(errId, 'Dogrywka MVP została już zakończona.');
                    if (isDedicated) renderDedicatedMvpModal();
                    renderIntegratedMvpCard();
                } else {
                    setInlineAuthError(errId, 'Nie udało się zapisać głosu w dogrywce. Spróbuj ponownie.');
                }
            });
        }

        function toggleMvpFinalizeWithAuth() {
            requireAdminAuth(async () => {
                const targetMonth = AppState.currentMonth;
                const targetMatchIndex = AppState.currentMatchIndex;
                const currentMatch = AppState.months?.[targetMonth]?.matches?.[targetMatchIndex];
                if (!currentMatch) return;

                const attendees = getMatchPlayingSquad(currentMatch);
                const totalVotesCast = getMatchMvpTally(currentMatch).totalVotes;
                const runoff = getValidMatchMvpRunoffState(currentMatch);
                const hasRunoff = Boolean(runoff);
                const isFinished = isMvpVotingFinished(currentMatch);

                let mode = '';
                if (hasRunoff && !runoff.isFinished) {
                    mode = 'close_runoff';
                } else if (!isFinished) {
                    mode = 'close_main';
                } else if (hasRunoff && runoff.isFinished && runoff.votesCast < runoff.eligibleVoters.length && totalVotesCast >= attendees.length) {
                    mode = 'reopen_runoff';
                } else if (totalVotesCast < attendees.length) {
                    if (hasRunoff) {
                        const confirmedReopen = await showConfirmModal({
                            title: 'Wznowić 1. rundę MVP?',
                            message: `Wznowienie 1. rundy usunie dotychczasową dogrywkę (oddane głosy: ${runoff.votesCast}/${runoff.eligibleVoters.length}), aby przeliczyć wyniki na nowo. Kontynuować?`,
                            confirmText: 'Wznów 1. rundę',
                            danger: true
                        });
                        if (!confirmedReopen) return;
                    }
                    mode = 'reopen_main';
                } else {
                    const confirmedReset = await showConfirmModal({
                        title: 'Zresetować głosy MVP?',
                        message: "Czy na pewno całkowicie zresetować głosy na ten mecz i otworzyć głosowanie od nowa?",
                        confirmText: 'Resetuj głosy',
                        danger: true
                    });
                    if (!confirmedReset) return;
                    mode = 'reset';
                }

                let openedTieBreak = false;
                commitProfileCloudMutation((stateObj) => {
                    openedTieBreak = false;
                    const m = stateObj.months?.[targetMonth]?.matches?.[targetMatchIndex];
                    if (!m) return false;
                    if (mode === 'close_runoff') {
                        if (m.mvpTieBreak) m.mvpTieBreak.closed = true;
                        m.mvpClosed = true;
                    } else if (mode === 'close_main') {
                        m.mvpClosed = true;
                        openedTieBreak = ensureMvpTieBreakInMatch(m);
                    } else if (mode === 'reopen_runoff') {
                        if (m.mvpTieBreak) m.mvpTieBreak.closed = false;
                        m.mvpClosed = true;
                    } else if (mode === 'reopen_main') {
                        m.mvpClosed = false;
                        if (m.mvpTieBreak) delete m.mvpTieBreak;
                    } else if (mode === 'reset') {
                        m.votes = {};
                        if (m.specialVotes) m.specialVotes = {};
                        if (m.mvpTieBreak) delete m.mvpTieBreak;
                        m.mvpClosed = false;
                    }
                    return stateObj;
                }, {
                    onDone: (ok) => {
                        if (!ok) return;
                        if (mode === 'close_runoff') {
                            showToast("Zakończono dogrywkę MVP! 👑");
                        } else if (mode === 'close_main') {
                            if (openedTieBreak) {
                                showToast("Remis na szczycie — uruchomiono dogrywkę MVP! ⚡");
                            } else {
                                if (typeof confetti === 'function' && !(typeof prefersReducedMotion === 'function' && prefersReducedMotion())) {
                                    confetti({
                                        particleCount: 120,
                                        spread: 80,
                                        origin: { y: 0.6 },
                                        colors: ['#f59e0b', '#10b981', '#fbbf24', '#38bdf8'],
                                        disableForReducedMotion: true
                                    });
                                }
                                showToast("Odkryto wyniki MVP dla wszystkich! 👑");
                            }
                        } else if (mode === 'reopen_runoff') {
                            showToast("Wznowiono dogrywkę MVP! ⚡");
                        } else if (mode === 'reopen_main') {
                            showToast("Wznowiono tajne głosowanie 1. rundy MVP! 🗳️");
                        } else if (mode === 'reset') {
                            showToast("Zresetowano wszystkie głosy tego meczu! 🗳️");
                        }
                        renderIntegratedMvpCard();
                        renderMatchesTab();
                    }
                });
            });
        }

