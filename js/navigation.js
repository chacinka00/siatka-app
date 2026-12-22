        // ================= MATCH LIFECYCLE PHASE & COUNTDOWN TICKER =================
        let lastRenderedMatchPhaseKey = null;

        function getMatchLifecyclePhase(match) {
            if (!match) return 'upcoming';
            if (match.isCancelled) return 'cancelled';

            const nowMs = getAuthoritativeNow().getTime();
            const parts = (match.date || '').split('-').map(Number);
            let matchStartMs = null;
            let matchEndMs = null;
            if (parts.length === 3 && !parts.some(isNaN)) {
                const [year, month, day] = parts;
                const warmupTimeStr = AppState.settings?.warmupTime || "19:45";
                const endTimeStr = AppState.settings?.gameEndTime || "21:45";
                const [warmHour, warmMin] = warmupTimeStr.split(':').map(Number);
                const [endHour, endMin] = endTimeStr.split(':').map(Number);
                matchStartMs = getLeagueTimestampMs(year, month, day, isNaN(warmHour) ? 19 : warmHour, isNaN(warmMin) ? 45 : warmMin, 0);
                matchEndMs = getLeagueTimestampMs(year, month, day, isNaN(endHour) ? 21 : endHour, isNaN(endMin) ? 45 : endMin, 0);
            }

            const isPost = Boolean(match.score) || match.mvpClosed === true || (matchEndMs !== null && nowMs >= matchEndMs);
            if (isPost) {
                const playingSquad = getMatchPlayingSquad(match);
                if (playingSquad.length > 0 && !isMvpVotingFinished(match)) {
                    return 'post_mvp';
                }
                return 'finished';
            }

            if (matchStartMs !== null && matchEndMs !== null && nowMs >= matchStartMs && nowMs < matchEndMs) {
                return 'live';
            }

            const mLock = isMatchSignupLocked(match);
            if (mLock.locked && mLock.reason === 'scheduled') return 'scheduled';
            if (mLock.locked && mLock.reason === 'future') return 'locked_future';
            return 'upcoming';
        }

        function startCountdownTicker() {
            if (countdownTimerInterval) clearInterval(countdownTimerInterval);
            updateCountdownDisplay();
            if (document.visibilityState !== 'hidden') {
                countdownTimerInterval = setInterval(updateCountdownDisplay, 1000);
            } else {
                countdownTimerInterval = null;
            }
        }

        function stopCountdownTicker() {
            if (countdownTimerInterval) {
                clearInterval(countdownTimerInterval);
                countdownTimerInterval = null;
            }
        }

        function updateCountdownDisplay() {
            const boxEl = document.getElementById('matchCountdownBox');
            const pulseDot = document.getElementById('countdownPulseDot');
            const labelEl = document.getElementById('countdownLabel');
            const valueEl = document.getElementById('countdownValue');
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];

            if (!currentMatch) {
                if (boxEl) boxEl.classList.add('hidden');
                return;
            }

            const now = getAuthoritativeNow();
            const nowMs = now.getTime();
            const matchKey = `${AppState.currentMonth}_${AppState.currentMatchIndex}_${currentMatch.date || ''}`;
            const openInfo = getMatchSignupOpenInfo(currentMatch);
            const signupLock = isMatchSignupLocked(currentMatch);
            const signupCountdownEl = document.getElementById('signupOpenCountdownValue');
            let didAutoUnlockRender = false;

            if (signupLock.locked && signupLock.reason === 'scheduled' && openInfo) {
                lastSignupScheduledMatchKey = matchKey;
                lastSignupEarlyOverrideMatchKey = null;
                if (signupCountdownEl) {
                    signupCountdownEl.innerText = formatSignupCountdownText(openInfo.openAtMs - nowMs);
                }
            } else if (lastSignupScheduledMatchKey === matchKey) {
                const justReachedOpenTime = Boolean(
                    !currentMatch.isCancelled &&
                    !isMatchFinished(currentMatch) &&
                    !currentMatch.signupOpenOverride &&
                    openInfo &&
                    nowMs >= openInfo.openAtMs
                );
                lastSignupScheduledMatchKey = null;
                if (justReachedOpenTime) {
                    didAutoUnlockRender = true;
                    lastScheduledPendingMatchKey = null;
                    renderMatchesTab();
                    if (typeof showToast === 'function') {
                        showToast('🟢 Zapisy na mecz są już otwarte! 🏐');
                    }
                }
            } else if (lastSignupScheduledMatchKey !== matchKey) {
                lastSignupScheduledMatchKey = null;
            }

            if (signupLock.isEarlyOverride) {
                lastSignupEarlyOverrideMatchKey = matchKey;
            } else if (lastSignupEarlyOverrideMatchKey === matchKey) {
                lastSignupEarlyOverrideMatchKey = null;
                if (!didAutoUnlockRender && openInfo && nowMs >= openInfo.openAtMs) {
                    didAutoUnlockRender = true;
                    renderMatchesTab();
                }
            } else if (lastSignupEarlyOverrideMatchKey !== matchKey) {
                lastSignupEarlyOverrideMatchKey = null;
            }

            // Śledź też najbliższy nadchodzący mecz (np. gdy gracz ogląda w piątek/sobotę wczorajszy mecz i wybija 20:00)
            const pendingMatch = getPendingUpcomingMatch();
            if (pendingMatch && pendingMatch.date) {
                const pKey = pendingMatch.date;
                const pLock = isMatchSignupLocked(pendingMatch);
                const pOpen = getMatchSignupOpenInfo(pendingMatch);
                if (pLock.locked && pLock.reason === 'scheduled' && pOpen) {
                    lastScheduledPendingMatchKey = pKey;
                } else if (lastScheduledPendingMatchKey === pKey) {
                    const pendingJustOpened = Boolean(
                        !pendingMatch.isCancelled &&
                        !isMatchFinished(pendingMatch) &&
                        !pendingMatch.signupOpenOverride &&
                        pOpen &&
                        nowMs >= pOpen.openAtMs
                    );
                    lastScheduledPendingMatchKey = null;
                    if (pendingJustOpened && !didAutoUnlockRender) {
                        if (currentActiveTab === 'matches') renderMatchesTab();
                        if (typeof showToast === 'function') {
                            showToast(`🟢 Zapisy na mecz (${pendingMatch.date.slice(5)}) są już otwarte! 🏐`);
                        }
                    }
                } else if (lastScheduledPendingMatchKey !== pKey) {
                    lastScheduledPendingMatchKey = null;
                }
            } else {
                lastScheduledPendingMatchKey = null;
            }

            // Automatyczne przejście fazowe (np. piątek 19:45 -> LIVE, 20:00 -> blokada Typera, 21:45 -> PO MECZU)
            const phase = getMatchLifecyclePhase(currentMatch);
            const isTyperLockedNow = (typeof isMatchBettingLocked === 'function') ? isMatchBettingLocked(currentMatch) : false;
            const phaseKey = `${matchKey}::${phase}::${isTyperLockedNow ? '1' : '0'}`;
            const phaseChangedOnSameMatch = Boolean(
                lastRenderedMatchPhaseKey &&
                lastRenderedMatchPhaseKey.startsWith(`${matchKey}::`) &&
                lastRenderedMatchPhaseKey !== phaseKey
            );
            lastRenderedMatchPhaseKey = phaseKey;
            if (phaseChangedOnSameMatch) {
                const isEditingIntegratedMvp = (typeof isMvpUserInteracting === 'function') && isMvpUserInteracting('integrated');
                const isEditingDedicatedMvp = (typeof isMvpUserInteracting === 'function') && isMvpUserInteracting('dedicated');
                if (!didAutoUnlockRender && currentActiveTab === 'matches') {
                    renderMatchesTab();
                    if (!isEditingIntegratedMvp && typeof renderIntegratedMvpCard === 'function') {
                        renderIntegratedMvpCard();
                    }
                } else if (currentActiveTab === 'typer' && typeof renderTyperTab === 'function') {
                    renderTyperTab();
                }
                const dedModal = document.getElementById('dedicatedMvpModal');
                if (dedModal && !dedModal.classList.contains('hidden') && !isEditingDedicatedMvp && typeof renderDedicatedMvpModal === 'function') {
                    renderDedicatedMvpModal();
                }
            }

            if (!labelEl || !valueEl) return;

            if (phase === 'cancelled' || phase === 'post_mvp' || phase === 'finished') {
                if (boxEl) boxEl.classList.add('hidden');
                return;
            }

            if (boxEl) boxEl.classList.remove('hidden');

            const parts = (currentMatch.date || '').split('-').map(Number);
            if (parts.length !== 3 || parts.some(isNaN)) return;

            const [year, month, day] = parts;
            const warmupTimeStr = AppState.settings?.warmupTime || "19:45";
            const endTimeStr = AppState.settings?.gameEndTime || "21:45";
            const [warmHour, warmMin] = warmupTimeStr.split(':').map(Number);
            const matchStartMs = getLeagueTimestampMs(year, month, day, isNaN(warmHour) ? 19 : warmHour, isNaN(warmMin) ? 45 : warmMin, 0);

            if (phase === 'live') {
                if (pulseDot) pulseDot.className = "w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0";
                labelEl.innerText = "🔥 Na żywo:";
                valueEl.innerText = `Gramy! (${warmupTimeStr}–${endTimeStr})`;
                valueEl.className = "text-xs sm:text-sm font-black font-mono text-amber-400 animate-pulse tracking-wider whitespace-nowrap shrink-0";
                valueEl.onclick = null;
            } else {
                const diffMs = Math.max(0, matchStartMs - nowMs);
                const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

                if (pulseDot) pulseDot.className = "w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0";
                labelEl.innerText = "Do meczu:";
                valueEl.innerText = `${days > 0 ? days + 'd ' : ''}${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
                valueEl.className = "text-xs sm:text-sm font-black font-mono text-emerald-400 tracking-wider whitespace-nowrap shrink-0";
                valueEl.onclick = null;
            }
        }

        // ================= ADMIN AUTHENTICATION & UI =================
        function updateAdminUI() {
            const badge = document.getElementById('adminModeBadge');
            const matchAdminBar = document.getElementById('matchAdminBarContainer');
            const userGreeting = document.getElementById('headerUserGreeting');
            const navProfileLabel = document.getElementById('navProfileLabel');
            const headerProfileAvatar = document.getElementById('headerProfileAvatar');
            const headerProfileBtn = document.getElementById('tab-btn-profile');

            if (loggedPlayer) {
                const rawFirstName = loggedPlayer.trim().split(/\s+/)[0] || 'Profil';
                if (navProfileLabel) navProfileLabel.innerText = rawFirstName;
                if (headerProfileAvatar && typeof getPlayerAvatarHtml === 'function') {
                    headerProfileAvatar.innerHTML = getPlayerAvatarHtml(loggedPlayer, 'sm');
                }
                if (headerProfileBtn) {
                    headerProfileBtn.setAttribute('aria-label', `Profil: ${loggedPlayer}`);
                    headerProfileBtn.title = `Profil: ${loggedPlayer}`;
                }
                if (userGreeting) {
                    userGreeting.innerHTML = `Cześć <strong class="text-white">${escapeHtml(rawFirstName)}</strong>! 👋`;
                }
                const hintEl = document.getElementById('navLayoutUpdateHint');
                if (hintEl) {
                    try {
                        if (!localStorage.getItem('siatka_nav5_hint_seen')) {
                            hintEl.classList.remove('hidden');
                        }
                    } catch (e) {}
                }
            } else {
                if (navProfileLabel) navProfileLabel.innerText = "Zaloguj";
                if (headerProfileAvatar) {
                    headerProfileAvatar.innerHTML = `<span class="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-800 border border-amber-500/50 text-xs">👤<span class="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400"></span></span>`;
                }
                if (headerProfileBtn) {
                    headerProfileBtn.setAttribute('aria-label', 'Profil i logowanie');
                    headerProfileBtn.title = 'Profil i logowanie';
                }
                if (userGreeting) {
                    userGreeting.innerHTML = `👀 Tryb gościa • <button type="button" onclick="openWelcomeGateModal()" class="underline text-amber-300 hover:text-amber-200 font-bold ml-1 cursor-pointer">Zaloguj się</button>`;
                }
            }

            const billingAdminRow = document.getElementById('billingAdminActionsRow');
            const editScoreBtn = document.getElementById('editMatchScoreBtn');
            const teamsAdminControls = document.getElementById('teamsAdminControls');
            const teamSwapRow = document.getElementById('teamSwapActionRow');
            const teamEditBtns = document.querySelectorAll('.team-edit-name-btn');
            const shareBtn = document.getElementById('headerShareBtn');
            const quickSettingsBtn = document.getElementById('adminQuickSettingsBtn');
            const headerHall = document.getElementById('headerHallAddress');

            if (headerHall && AppState.settings?.hallAddress) {
                const shortHall = AppState.settings.hallAddress.replace(/\s*\(hala\)/i, '');
                headerHall.innerText = `📍 ${shortHall}`;
            }

            if (isAdmin) {
                if (badge) { badge.classList.remove('hidden'); badge.classList.add('flex'); }
                if (matchAdminBar) matchAdminBar.classList.remove('hidden');
                if (billingAdminRow) billingAdminRow.classList.remove('hidden');
                if (editScoreBtn) editScoreBtn.classList.remove('hidden');
                if (teamsAdminControls) teamsAdminControls.classList.remove('hidden');
                if (teamSwapRow) { teamSwapRow.classList.remove('hidden'); teamSwapRow.classList.add('flex'); }
                if (shareBtn) { shareBtn.classList.remove('hidden'); shareBtn.classList.add('flex'); }
                if (quickSettingsBtn) { quickSettingsBtn.classList.remove('hidden'); quickSettingsBtn.classList.add('flex'); }
                teamEditBtns.forEach(btn => btn.classList.remove('hidden'));
            } else {
                if (badge) { badge.classList.add('hidden'); badge.classList.remove('flex'); }
                if (matchAdminBar) matchAdminBar.classList.add('hidden');
                if (billingAdminRow) billingAdminRow.classList.add('hidden');
                if (editScoreBtn) editScoreBtn.classList.add('hidden');
                if (teamsAdminControls) teamsAdminControls.classList.add('hidden');
                if (teamSwapRow) { teamSwapRow.classList.add('hidden'); teamSwapRow.classList.remove('flex'); }
                if (shareBtn) { shareBtn.classList.add('hidden'); shareBtn.classList.remove('flex'); }
                if (quickSettingsBtn) { quickSettingsBtn.classList.add('hidden'); quickSettingsBtn.classList.remove('flex'); }
                teamEditBtns.forEach(btn => btn.classList.add('hidden'));
            }
        }

        let pendingAdminAuthCallback = null;
        let adminPinModalTriggerEl = null;

        function openAdminPinModal() {
            const modal = document.getElementById('adminPinModal');
            const input = document.getElementById('adminPinModalInput');
            const errEl = document.getElementById('adminPinError');
            const toggleBtn = document.getElementById('adminPinToggleBtn');
            if (!modal || !input) return;

            adminPinModalTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            input.value = '';
            input.type = 'password';
            if (toggleBtn) {
                toggleBtn.innerText = '👁️';
                toggleBtn.setAttribute('aria-pressed', 'false');
            }
            if (errEl) {
                errEl.innerText = '';
                errEl.classList.add('hidden');
            }
            modal.classList.remove('hidden');
            document.body.classList.add('overflow-hidden');
            setTimeout(() => {
                try { input.focus(); } catch (e) {}
            }, 30);
        }

        function closeAdminPinModal(preserveCallback = false) {
            const modal = document.getElementById('adminPinModal');
            const input = document.getElementById('adminPinModalInput');
            const errEl = document.getElementById('adminPinError');
            if (modal) modal.classList.add('hidden');
            if (input) {
                input.value = '';
                input.type = 'password';
            }
            if (errEl) {
                errEl.innerText = '';
                errEl.classList.add('hidden');
            }
            if (!preserveCallback) {
                pendingAdminAuthCallback = null;
            }
            const dedModal = document.getElementById('dedicatedMvpModal');
            const keepScrollLock = Boolean(dedModal && !dedModal.classList.contains('hidden'));
            if (!keepScrollLock) {
                document.body.classList.remove('overflow-hidden');
            }
            if (!preserveCallback && adminPinModalTriggerEl && typeof adminPinModalTriggerEl.focus === 'function') {
                try { adminPinModalTriggerEl.focus(); } catch (e) {}
            }
            adminPinModalTriggerEl = null;
        }

        function toggleAdminPinVisibility() {
            const input = document.getElementById('adminPinModalInput');
            const toggleBtn = document.getElementById('adminPinToggleBtn');
            if (!input) return;
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            if (toggleBtn) {
                toggleBtn.innerText = show ? '🙈' : '👁️';
                toggleBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
            }
            try { input.focus(); } catch (e) {}
        }

        function submitAdminPinModal() {
            const input = document.getElementById('adminPinModalInput');
            const errEl = document.getElementById('adminPinError');
            const pin = input ? String(input.value || '').trim() : '';

            if (verifyAdminPin(pin)) {
                const cb = pendingAdminAuthCallback;
                isAdmin = true;
                try {
                    localStorage.setItem('siatka_is_admin', 'true');
                } catch (e) {}
                closeAdminPinModal(true);
                pendingAdminAuthCallback = null;
                updateAdminUI();
                renderCurrentView();
                showToast("Zalogowano w trybie Organizatora! 👑");
                if (typeof cb === 'function') {
                    cb();
                }
            } else {
                if (errEl) {
                    errEl.innerText = "Nieprawidłowy Master PIN! Spróbuj ponownie.";
                    errEl.classList.remove('hidden');
                }
                if (input) {
                    input.select();
                    try { input.focus(); } catch (e) {}
                }
            }
        }

        // ================= GLOBALNY KONTROLER MODALI (ESCAPE + SCROLL LOCK + FOCUS) & CONFIRM MODAL =================
        let confirmModalResolver = null;
        let confirmModalTriggerEl = null;
        let globalModalControllerBound = false;

        function syncBodyScrollLock() {
            const hasOpenDialog = Boolean(document.querySelector('[role="dialog"]:not(.hidden)'));
            const drawerOpen = Boolean(typeof typerIsDrawerOpen !== 'undefined' && typerIsDrawerOpen);
            if (hasOpenDialog || drawerOpen) {
                document.body.classList.add('overflow-hidden');
            } else {
                document.body.classList.remove('overflow-hidden');
            }
        }

        function togglePinFieldVisibility(inputId, btnEl) {
            const input = document.getElementById(inputId);
            if (!input) return;
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            if (btnEl) {
                btnEl.innerText = show ? '🙈' : '👁️';
                btnEl.setAttribute('aria-pressed', show ? 'true' : 'false');
            }
            try { input.focus(); } catch (e) {}
        }

        function showConfirmModal(options = {}) {
            const modal = document.getElementById('confirmModal');
            const titleEl = document.getElementById('confirmModalTitle');
            const msgEl = document.getElementById('confirmModalMessage');
            const okBtn = document.getElementById('confirmModalOkBtn');
            const cancelBtn = document.getElementById('confirmModalCancelBtn');
            if (!modal || !titleEl || !msgEl || !okBtn || !cancelBtn) {
                return Promise.resolve(false);
            }
            if (confirmModalResolver) {
                const prev = confirmModalResolver;
                confirmModalResolver = null;
                prev(false);
            }
            const opts = (typeof options === 'string') ? { message: options } : (options || {});
            confirmModalTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            titleEl.innerText = opts.title || 'Potwierdź akcję';
            msgEl.innerText = opts.message || 'Czy na pewno chcesz kontynuować?';
            okBtn.innerText = opts.confirmText || 'Potwierdź';
            cancelBtn.innerText = opts.cancelText || 'Anuluj';

            if (opts.danger) {
                okBtn.className = 'flex-1 min-h-[44px] bg-rose-500 hover:bg-rose-400 text-white font-black py-2.5 rounded-xl transition-all duration-150 shadow-md shadow-rose-500/20 active:scale-95 whitespace-nowrap cursor-pointer';
            } else {
                okBtn.className = 'flex-1 min-h-[44px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-2.5 rounded-xl transition-all duration-150 shadow-md shadow-emerald-500/20 active:scale-95 whitespace-nowrap cursor-pointer';
            }

            modal.classList.remove('hidden');
            syncBodyScrollLock();
            setTimeout(() => {
                try { okBtn.focus(); } catch (e) {}
            }, 30);

            return new Promise((resolve) => {
                confirmModalResolver = resolve;
            });
        }

        function closeConfirmModal(result = false) {
            const modal = document.getElementById('confirmModal');
            if (modal) modal.classList.add('hidden');
            syncBodyScrollLock();
            const resolve = confirmModalResolver;
            confirmModalResolver = null;
            const trigger = confirmModalTriggerEl;
            confirmModalTriggerEl = null;
            if (trigger && typeof trigger.focus === 'function' && document.body.contains(trigger)) {
                try { trigger.focus(); } catch (e) {}
            }
            if (typeof resolve === 'function') {
                resolve(Boolean(result));
            }
        }

        function initGlobalModalController() {
            if (globalModalControllerBound) return;
            globalModalControllerBound = true;

            // Automatyczny scroll-lock dla wszystkich [role="dialog"] przy każdej zmianie klasy .hidden
            if (typeof MutationObserver === 'function') {
                const observer = new MutationObserver(() => syncBodyScrollLock());
                document.querySelectorAll('[role="dialog"]').forEach(el => {
                    observer.observe(el, { attributes: true, attributeFilter: ['class'] });
                });
            }

            // Centralne zamykanie klawiszem Escape wg priorytetu z-index (od najwyższego modala)
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                const isOpen = (id) => {
                    const el = document.getElementById(id);
                    return Boolean(el && !el.classList.contains('hidden'));
                };
                if (isOpen('confirmModal')) { e.preventDefault(); closeConfirmModal(false); return; }
                if (isOpen('adminPinModal')) { e.preventDefault(); closeAdminPinModal(); return; }
                if (isOpen('dedicatedMvpModal') && typeof exitDedicatedMvpToApp === 'function') { e.preventDefault(); exitDedicatedMvpToApp(); return; }
                if (isOpen('avatarLightboxModal') && typeof closeAvatarLightbox === 'function') { e.preventDefault(); closeAvatarLightbox(); return; }
                if (typeof typerIsDrawerOpen !== 'undefined' && typerIsDrawerOpen && typeof toggleTyperSlipDrawer === 'function') { e.preventDefault(); toggleTyperSlipDrawer(false); return; }
                if (isOpen('addMonthModal') && typeof closeAddMonthModal === 'function') { e.preventDefault(); closeAddMonthModal(); return; }
                if (isOpen('accountEditModal') && typeof closeAccountEditModal === 'function') { e.preventDefault(); closeAccountEditModal(); return; }
                if (isOpen('groupSettingsModal') && typeof closeGroupSettingsModal === 'function') { e.preventDefault(); closeGroupSettingsModal(); return; }
                if (isOpen('archivedMatchModal') && typeof closeArchivedMatchModal === 'function') { e.preventDefault(); closeArchivedMatchModal(); return; }
                if (isOpen('playerCardModal') && typeof closePlayerCardModal === 'function') { e.preventDefault(); closePlayerCardModal(); return; }
                if (isOpen('avatarPickerModal') && typeof closeAvatarPickerModal === 'function') { e.preventDefault(); closeAvatarPickerModal(); return; }
                if (isOpen('scoreModal') && typeof closeScoreModal === 'function') { e.preventDefault(); closeScoreModal(); return; }
                if (isOpen('themePickerModal') && typeof closeThemePickerModal === 'function') { e.preventDefault(); closeThemePickerModal(); return; }
                if (isOpen('guestSignupModal') && typeof closeGuestSignupModal === 'function') { e.preventDefault(); closeGuestSignupModal(); return; }
            });
            syncBodyScrollLock();
        }

        function requireAdminAuth(actionCallback) {
            if (isAdmin) {
                actionCallback();
                return;
            }
            pendingAdminAuthCallback = actionCallback;
            openAdminPinModal();
        }

        // ================= NAVIGATION & TAB SWITCHING =================
        function switchTab(tabName, options = {}) {
            if (options.isUserAction !== false) {
                hasUserManuallySwitchedTab = true;
            }
            currentActiveTab = tabName;
            document.querySelectorAll('main > section').forEach(sec => sec.classList.add('hidden'));
            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.remove('tab-active', 'text-emerald-400');
                btn.classList.add('text-slate-400');
                btn.removeAttribute('aria-current');
            });

            const targetSection = document.getElementById(`tab-${tabName}`);
            if (targetSection) targetSection.classList.remove('hidden');

            const profileHeaderBtn = document.getElementById('tab-btn-profile');
            if (profileHeaderBtn) {
                if (tabName === 'profile') {
                    profileHeaderBtn.classList.add('header-profile-active');
                    profileHeaderBtn.setAttribute('aria-current', 'page');
                    dismissNavLayoutHint();
                } else {
                    profileHeaderBtn.classList.remove('header-profile-active');
                    profileHeaderBtn.removeAttribute('aria-current');
                }
            }

            if (tabName !== 'profile') {
                const activeBtn = document.getElementById(`tab-btn-${tabName}`);
                if (activeBtn) {
                    activeBtn.classList.remove('text-slate-400');
                    activeBtn.classList.add('tab-active', 'text-emerald-400');
                    activeBtn.setAttribute('aria-current', 'page');
                }
            }

            window.scrollTo({ top: 0, behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto' });

            if (tabName !== 'typer') {
                const miniSlipEl = document.getElementById('stickyMiniSlip');
                if (miniSlipEl) miniSlipEl.classList.add('hidden', 'translate-y-36');
                if (typeof typerIsDrawerOpen !== 'undefined' && typerIsDrawerOpen && typeof toggleTyperSlipDrawer === 'function') {
                    toggleTyperSlipDrawer(false);
                }
            }

            if (typeof dirtyTabs !== 'undefined') dirtyTabs.delete(tabName);

            if (tabName === 'matches') {
                renderMatchesTab();
                renderIntegratedMvpCard();
            } else if (tabName === 'teams') {
                renderTeamsTab();
            } else if (tabName === 'typer') {
                renderTyperTab();
            } else if (tabName === 'billing') {
                renderBilling();
            } else if (tabName === 'halloffame') {
                renderHallOfFame();
            } else if (tabName === 'profile') {
                renderProfileTab();
            }
        }

        function openBadgesLegend() {
            currentHofSubtab = 'badges';
            switchTab('halloffame');
        }

        function dismissNavLayoutHint() {
            const hintEl = document.getElementById('navLayoutUpdateHint');
            if (hintEl) hintEl.classList.add('hidden');
            try { localStorage.setItem('siatka_nav5_hint_seen', '1'); } catch (e) {}
        }

        function toggleMicroHelp(panelId, triggerBtn = null) {
            const panel = document.getElementById(panelId);
            if (!panel) return;
            const willOpen = panel.classList.contains('hidden');
            panel.classList.toggle('hidden', !willOpen);
            const btn = triggerBtn || document.querySelector(`[aria-controls="${panelId}"]`);
            if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        }

        function scrollPageToTop() {
            window.scrollTo({
                top: 0,
                behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto'
            });
        }

        function renderMonthSelector() {
            const select = document.getElementById('monthSelect');
            if (!select) return;
            const sortedMonths = getSortedMonths();
            const multiYear = hasMultipleYearsInState(AppState);
            const items = sortedMonths.map(m => {
                const meta = parseMonthMeta(m, null, AppState);
                const label = (multiYear || meta.year >= 2027)
                    ? `${meta.shortBase} ${meta.year}`
                    : meta.baseName;
                return { value: m, label };
            });
            const signature = items.map(i => `${i.value}\u001f${i.label}`).join('\u001e');
            if (select.dataset.optionsSignature !== signature) {
                select.innerHTML = items.map(i =>
                    `<option value="${escapeHtml(i.value)}" ${i.value === AppState.currentMonth ? 'selected' : ''}>${escapeHtml(i.label)}</option>`
                ).join('');
                select.dataset.optionsSignature = signature;
            }
            if (document.activeElement !== select && select.value !== AppState.currentMonth) {
                select.value = AppState.currentMonth;
            }
        }

        function changeMonth(mName) {
            if (!AppState.months[mName]) return;
            AppState.currentMonth = mName;
            hasUserManuallySelectedMonth = true;
            hasInitiallySelectedMonth = true;
            
            try {
                localStorage.setItem('siatka_user_selected_month', mName);
                const url = new URL(window.location.href);
                if (url.searchParams.has('match') || url.searchParams.has('mvp') || url.searchParams.has('vote') || url.searchParams.has('glosuj') || url.searchParams.has('date')) {
                    url.searchParams.delete('match');
                    url.searchParams.delete('mvp');
                    url.searchParams.delete('vote');
                    url.searchParams.delete('glosuj');
                    url.searchParams.delete('date');
                    window.history.replaceState({}, document.title, url.toString());
                }
            } catch(e) {}

            const matches = AppState.months[mName].matches || [];
            const todayStr = getLocalDateKey();
            const latestPlayed = getLatestPlayedMatchInfo();

            if (latestPlayed && latestPlayed.monthName === mName && latestPlayed.daysAgo >= 0 && latestPlayed.daysAgo <= 1) {
                AppState.currentMatchIndex = latestPlayed.matchIndex;
            } else {
                const upIdx = matches.findIndex(m => m.date >= todayStr && !m.isCancelled);
                AppState.currentMatchIndex = (upIdx !== -1) ? upIdx : Math.max(0, matches.length - 1);
            }
            renderCurrentView();
        }

        function toggleShowPastMatches() {
            showPastMatches = !showPastMatches;
            const btn = document.getElementById('togglePastMatchesBtn');
            if (btn) btn.innerText = showPastMatches ? "Ukryj minione" : "Pokaż minione";
            renderMatchesTab();
        }

        function formatScoreHtml(scoreStr, match = null) {
            if (!scoreStr) {
                return `<div class="text-xs text-slate-500 py-0.5 flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-slate-600"></span><span>Jeszcze nie wpisano wyniku spotkania</span></div>`;
            }

            const resolveIsADark = (teamAName, teamBName) => {
                const darkName = String(match?.teams?.darkName || '').trim().toLowerCase();
                const lightName = String(match?.teams?.lightName || '').trim().toLowerCase();
                const aLow = String(teamAName || '').trim().toLowerCase();
                const bLow = String(teamBName || '').trim().toLowerCase();
                if (darkName && aLow === darkName) return true;
                if (lightName && aLow === lightName) return false;
                if (darkName && bLow === darkName) return false;
                if (lightName && bLow === lightName) return true;
                return !aLow.includes('jasn') && (aLow.includes('ciemn') || !bLow.includes('ciemn'));
            };

            // Pattern: "Drużyna Ciemna 1 : 3 Drużyna Jasna (25:21, 23:25, 25:18, 25:20)"
            const matchWithSets = scoreStr.match(/^(.*?)\s+(\d+)\s*:\s*(\d+)\s+(.*?)\s*\(([^()]*)\)\s*$/);
            if (matchWithSets) {
                const teamA = matchWithSets[1].trim();
                const scoreA = matchWithSets[2].trim();
                const scoreB = matchWithSets[3].trim();
                const teamB = matchWithSets[4].trim();
                const setsDetails = matchWithSets[5].trim();

                const numA = parseInt(scoreA, 10);
                const numB = parseInt(scoreB, 10);
                const aWon = numA > numB;
                const bWon = numB > numA;

                let setsPillsHtml = '';
                if (setsDetails) {
                    const pills = setsDetails.split(',').map((s, idx) => {
                        const pts = s.trim().split(':');
                        if (pts.length === 2) {
                            const pA = parseInt(pts[0], 10);
                            const pB = parseInt(pts[1], 10);
                            const aSetWon = pA > pB;
                            const bSetWon = pB > pA;
                            return `<span class="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] sm:text-[11px] font-mono shadow-sm whitespace-nowrap shrink-0">
                                <span class="text-slate-500 mr-1 text-[9px] font-bold shrink-0">S${idx + 1}</span>
                                <span class="${aSetWon ? 'text-emerald-400 font-bold' : 'text-slate-300'} shrink-0">${escapeHtml(pts[0].trim())}</span>
                                <span class="text-slate-600 mx-0.5 shrink-0">:</span>
                                <span class="${bSetWon ? 'text-emerald-400 font-bold' : 'text-slate-300'} shrink-0">${escapeHtml(pts[1].trim())}</span>
                            </span>`;
                        }
                        return `<span class="inline-block px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-300 whitespace-nowrap shrink-0">${escapeHtml(s.trim())}</span>`;
                    }).join('');
                    setsPillsHtml = `<div class="flex flex-wrap items-center justify-center gap-1.5 pt-1">${pills}</div>`;
                }

                let oddsA_Html = '';
                let oddsB_Html = '';
                let upsetBadgeHtml = '';

                if (match) {
                    const oddsObj = (typeof getMatchOdds === 'function') ? getMatchOdds(match) : null;
                    if (oddsObj) {
                        const darkOdds = oddsObj.darkOdds ? Number(oddsObj.darkOdds).toFixed(2) : '1.85';
                        const lightOdds = oddsObj.lightOdds ? Number(oddsObj.lightOdds).toFixed(2) : '1.85';
                        const darkProb = oddsObj.darkProb !== undefined ? oddsObj.darkProb : 50;
                        const lightProb = oddsObj.lightProb !== undefined ? oddsObj.lightProb : 50;

                        const isADark = resolveIsADark(teamA, teamB);
                        const oddsA = isADark ? darkOdds : lightOdds;
                        const probA = isADark ? darkProb : lightProb;
                        const oddsB = isADark ? lightOdds : darkOdds;
                        const probB = isADark ? lightProb : darkProb;

                        oddsA_Html = `
                            <div class="flex items-center justify-end gap-1 mt-1">
                                <span class="match-odds-pill inline-flex items-center gap-0.5 sm:gap-1 text-[9.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md shadow-sm whitespace-nowrap shrink-0">
                                    <span class="text-slate-400 text-[8.5px]">kurs</span>
                                    <span class="match-odds-value font-bold text-slate-100">${oddsA}</span>
                                    <span class="text-slate-400 text-[8.5px]">(${probA}%)</span>
                                </span>
                            </div>
                        `;

                        oddsB_Html = `
                            <div class="flex items-center justify-start gap-1 mt-1">
                                <span class="match-odds-pill inline-flex items-center gap-0.5 sm:gap-1 text-[9.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md shadow-sm whitespace-nowrap shrink-0">
                                    <span class="text-slate-400 text-[8.5px]">(${probB}%)</span>
                                    <span class="match-odds-value font-bold text-slate-100">${oddsB}</span>
                                    <span class="text-slate-400 text-[8.5px]">kurs</span>
                                </span>
                            </div>
                        `;

                        const nA = parseFloat(oddsA);
                        const nB = parseFloat(oddsB);
                        if (aWon && nA > nB && (nA - nB) >= 0.20) {
                            upsetBadgeHtml = `<div class="text-center pt-1"><span class="inline-flex items-center gap-1 text-[9.5px] font-medium text-slate-300 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded-full shadow-sm whitespace-nowrap shrink-0">⚡ Wygrana po wyższym kursie ${oddsA}</span></div>`;
                        } else if (bWon && nB > nA && (nB - nA) >= 0.20) {
                            upsetBadgeHtml = `<div class="text-center pt-1"><span class="inline-flex items-center gap-1 text-[9.5px] font-medium text-slate-300 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded-full shadow-sm whitespace-nowrap shrink-0">⚡ Wygrana po wyższym kursie ${oddsB}</span></div>`;
                        }
                    }
                }

                return `
                    <div class="space-y-2 py-0.5">
                        <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-3">
                            <div class="text-right min-w-0">
                                <div class="text-[11px] sm:text-sm font-black leading-tight tracking-tight whitespace-normal break-words ${aWon ? 'text-emerald-400' : 'text-slate-200'}">
                                    ${aWon ? '🏆&nbsp;' : ''}${escapeHtml(teamA)}
                                </div>
                                ${oddsA_Html}
                            </div>
                            <div class="bg-slate-900 border border-slate-700/80 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-2xl font-mono text-sm sm:text-base font-black tracking-wider text-amber-300 shrink-0 shadow-sm text-center min-w-[50px] sm:min-w-[58px] whitespace-nowrap">
                                <span class="${aWon ? 'text-emerald-400' : 'text-slate-300'}">${scoreA}</span>
                                <span class="text-slate-500 mx-0.5 sm:mx-1">:</span>
                                <span class="${bWon ? 'text-emerald-400' : 'text-slate-300'}">${scoreB}</span>
                            </div>
                            <div class="text-left min-w-0">
                                <div class="text-[11px] sm:text-sm font-black leading-tight tracking-tight whitespace-normal break-words ${bWon ? 'text-emerald-400' : 'text-slate-200'}">
                                    ${escapeHtml(teamB)}${bWon ? '&nbsp;🏆' : ''}
                                </div>
                                ${oddsB_Html}
                            </div>
                        </div>
                        ${setsPillsHtml}
                        ${upsetBadgeHtml}
                    </div>
                `;
            }

            const matchSimple = scoreStr.match(/^(.*?)\s+(\d+)\s*:\s*(\d+)\s+(.*?)$/);
            if (matchSimple) {
                const teamA = matchSimple[1].trim();
                const scoreA = matchSimple[2].trim();
                const scoreB = matchSimple[3].trim();
                const teamB = matchSimple[4].trim();
                const numA = parseInt(scoreA, 10);
                const numB = parseInt(scoreB, 10);
                const aWon = numA > numB;
                const bWon = numB > numA;

                let oddsA_Html = '';
                let oddsB_Html = '';
                if (match) {
                    const oddsObj = (typeof getMatchOdds === 'function') ? getMatchOdds(match) : null;
                    if (oddsObj) {
                        const darkOdds = oddsObj.darkOdds ? Number(oddsObj.darkOdds).toFixed(2) : '1.85';
                        const lightOdds = oddsObj.lightOdds ? Number(oddsObj.lightOdds).toFixed(2) : '1.85';
                        const darkProb = oddsObj.darkProb !== undefined ? oddsObj.darkProb : 50;
                        const lightProb = oddsObj.lightProb !== undefined ? oddsObj.lightProb : 50;

                        const isADark = resolveIsADark(teamA, teamB);
                        const oddsA = isADark ? darkOdds : lightOdds;
                        const probA = isADark ? darkProb : lightProb;
                        const oddsB = isADark ? lightOdds : darkOdds;
                        const probB = isADark ? lightProb : darkProb;

                        oddsA_Html = `
                            <div class="flex items-center justify-end gap-1 mt-1">
                                <span class="match-odds-pill inline-flex items-center gap-0.5 sm:gap-1 text-[9.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md shadow-sm whitespace-nowrap shrink-0">
                                    <span class="text-slate-400 text-[8.5px]">kurs</span>
                                    <span class="match-odds-value font-bold text-slate-100">${oddsA}</span>
                                    <span class="text-slate-400 text-[8.5px]">(${probA}%)</span>
                                </span>
                            </div>
                        `;

                        oddsB_Html = `
                            <div class="flex items-center justify-start gap-1 mt-1">
                                <span class="match-odds-pill inline-flex items-center gap-0.5 sm:gap-1 text-[9.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md shadow-sm whitespace-nowrap shrink-0">
                                    <span class="text-slate-400 text-[8.5px]">(${probB}%)</span>
                                    <span class="match-odds-value font-bold text-slate-100">${oddsB}</span>
                                    <span class="text-slate-400 text-[8.5px]">kurs</span>
                                </span>
                            </div>
                        `;
                    }
                }

                return `
                    <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-3 py-0.5">
                        <div class="text-right min-w-0">
                            <div class="text-[11px] sm:text-sm font-black leading-tight tracking-tight whitespace-normal break-words ${aWon ? 'text-emerald-400' : 'text-slate-200'}">
                                ${aWon ? '🏆&nbsp;' : ''}${escapeHtml(teamA)}
                            </div>
                            ${oddsA_Html}
                        </div>
                        <div class="bg-slate-900 border border-slate-700/80 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-2xl font-mono text-sm sm:text-base font-black tracking-wider text-amber-300 shrink-0 shadow-sm text-center min-w-[50px] sm:min-w-[58px] whitespace-nowrap">
                            <span class="${aWon ? 'text-emerald-400' : 'text-slate-300'}">${scoreA}</span>
                            <span class="text-slate-500 mx-0.5 sm:mx-1">:</span>
                            <span class="${bWon ? 'text-emerald-400' : 'text-slate-300'}">${scoreB}</span>
                        </div>
                        <div class="text-left min-w-0">
                            <div class="text-[11px] sm:text-sm font-black leading-tight tracking-tight whitespace-normal break-words ${bWon ? 'text-emerald-400' : 'text-slate-200'}">
                                ${escapeHtml(teamB)}${bWon ? '&nbsp;🏆' : ''}
                            </div>
                            ${oddsB_Html}
                        </div>
                    </div>
                `;
            }

            return `<div class="text-xs font-bold text-amber-300 py-1 text-center break-words">${escapeHtml(scoreStr)}</div>`;
        }

        function selectAdjacentMatch(direction) {
            const monthData = AppState.months[AppState.currentMonth];
            if (!monthData?.matches?.length) return;
            const newIdx = AppState.currentMatchIndex + direction;
            if (newIdx >= 0 && newIdx < monthData.matches.length) {
                selectMatch(newIdx);
            }
        }

        let currentMatchSubtab = 'squad';
        function setMatchSubtab(subtab) {
            const validSubtabs = ['squad', 'mvp', 'details'];
            currentMatchSubtab = validSubtabs.includes(subtab) ? subtab : 'squad';
            const squadBtn = document.getElementById('matchSubtabSquadBtn');
            const mvpBtn = document.getElementById('matchSubtabMvpBtn');
            const detailsBtn = document.getElementById('matchSubtabDetailsBtn');
            const squadContainer = document.getElementById('matchSquadSubtabContainer');
            const mvpContainer = document.getElementById('matchMvpSubtabContainer');
            const detailsContainer = document.getElementById('matchDetailsSubtabContainer');

            const inactiveCls = "py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 whitespace-nowrap min-w-0 text-[11px] sm:text-xs cursor-pointer";
            const emeraldActiveCls = "py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 whitespace-nowrap min-w-0 text-[11px] sm:text-xs cursor-pointer";
            const amberActiveCls = "py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black shadow-md shadow-amber-500/20 flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 whitespace-nowrap min-w-0 text-[11px] sm:text-xs cursor-pointer";

            if (squadContainer) squadContainer.classList.toggle('hidden', currentMatchSubtab !== 'squad');
            if (mvpContainer) mvpContainer.classList.toggle('hidden', currentMatchSubtab !== 'mvp');
            if (detailsContainer) detailsContainer.classList.toggle('hidden', currentMatchSubtab !== 'details');

            if (squadBtn) squadBtn.className = currentMatchSubtab === 'squad' ? emeraldActiveCls : inactiveCls;
            if (mvpBtn) mvpBtn.className = currentMatchSubtab === 'mvp' ? amberActiveCls : inactiveCls;
            if (detailsBtn) detailsBtn.className = currentMatchSubtab === 'details' ? emeraldActiveCls : inactiveCls;
        }

        function renderMatchDetailsSubtab(currentMatch, ctx) {
            const container = document.getElementById('matchDetailsContent');
            if (!container) return;
            if (!currentMatch) {
                container.innerHTML = `<div class="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-4 text-center text-xs text-slate-400">Brak wybranego meczu.</div>`;
                return;
            }

            const { phase, warmupTime, startTime, gameEndTime, hallAddress, cost, costPerPerson, mainPlayers, playingLimit, predCount } = ctx;
            const isCancelled = phase === 'cancelled';
            const isPost = phase === 'post_mvp' || phase === 'finished';
            const cancelReason = String(currentMatch.cancelReason || '').trim();
            const shortHall = hallAddress.replace(/\s*\(hala\)/i, '');

            const canonicalTeams = (typeof getCanonicalMatchSquadTeams === 'function')
                ? getCanonicalMatchSquadTeams(currentMatch)
                : { dark: currentMatch.teams?.dark || [], light: currentMatch.teams?.light || [] };
            const hasTeams = canonicalTeams.dark.length > 0 && canonicalTeams.light.length > 0;
            const darkName = currentMatch.teams?.darkName || 'Ciemni';
            const lightName = currentMatch.teams?.lightName || 'Jaśni';
            const darkShort = /^drużyna ciemna$/i.test(darkName) ? 'Ciemni' : darkName;
            const lightShort = /^drużyna jasna$/i.test(lightName) ? 'Jaśni' : lightName;

            const oddsObj = (hasTeams && typeof getMatchOdds === 'function') ? getMatchOdds(currentMatch) : null;
            const predLabel = predCount === 1 ? 'kupon' : (predCount >= 2 && predCount <= 4 ? 'kupony' : 'kuponów');

            let typerSummary = 'Typy otworzą się po ustaleniu składów.';
            if (isCancelled) {
                typerSummary = 'Typowanie wyłączone dla odwołanego meczu.';
            } else if (currentMatch.score) {
                typerSummary = predCount > 0
                    ? `Rozliczono ${predCount} ${predLabel} za ten mecz.`
                    : 'Brak postawionych kuponów w tym meczu.';
            } else if (phase === 'live') {
                typerSummary = `Typy zamknięte na czas meczu (${predCount} ${predLabel}).`;
            } else if (hasTeams && oddsObj) {
                typerSummary = `Kursy: ${escapeHtml(darkShort)} ${Number(oddsObj.darkOdds).toFixed(2)} vs ${escapeHtml(lightShort)} ${Number(oddsObj.lightOdds).toFixed(2)} • ${predCount} ${predLabel}`;
            }

            container.innerHTML = `
                <!-- Szczegóły hali i składki -->
                <div class="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-3.5 sm:p-4 shadow-md space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                            <span>🏟️</span><span>Hala i koszty</span>
                        </span>
                        <span class="text-[11px] font-semibold text-slate-400 whitespace-normal break-words text-right">${isCancelled ? (cancelReason ? `🚫 ${escapeHtml(cancelReason)}` : '🚫 Termin odwołany') : `📍 ${escapeHtml(shortHall)}`}</span>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5 text-center">
                        <div class="bg-slate-950/90 border border-slate-800/80 rounded-xl p-2 min-w-0">
                            <span class="block text-[9.5px] text-slate-400 font-bold uppercase">Zbiórka</span>
                            <strong class="block text-xs font-mono font-black ${isCancelled ? 'text-rose-400' : 'text-white'} mt-0.5 whitespace-nowrap">${isCancelled ? '—' : escapeHtml(warmupTime)}</strong>
                            <span class="block text-[9.5px] font-mono text-slate-400 whitespace-nowrap">${isCancelled ? 'odwołany' : `${escapeHtml(startTime)}–${escapeHtml(gameEndTime)}`}</span>
                        </div>
                        <div class="bg-slate-950/90 border border-slate-800/80 rounded-xl p-2 min-w-0">
                            <span class="block text-[9.5px] text-slate-400 font-bold uppercase">Hala</span>
                            <strong class="block text-xs font-mono font-black text-white mt-0.5 whitespace-nowrap">${isCancelled ? '0 zł' : `${cost} zł`}</strong>
                            <span class="block text-[9.5px] text-slate-400 whitespace-nowrap">${isCancelled ? 'odwołany' : (cost === 0 ? 'PnH' : `${mainPlayers.length}/${playingLimit} os.`)}</span>
                        </div>
                        <div class="bg-slate-950/90 border border-slate-800/80 rounded-xl p-2 min-w-0">
                            <span class="block text-[9.5px] text-slate-400 font-bold uppercase">Składka</span>
                            <strong class="block text-xs font-mono font-black ${isCancelled ? 'text-slate-400' : 'text-emerald-400'} mt-0.5 whitespace-nowrap">${costPerPerson} zł</strong>
                            <span class="block text-[9.5px] text-slate-400 whitespace-nowrap">${isCancelled ? 'bez opłat' : 'na osobę'}</span>
                        </div>
                    </div>
                </div>

                <!-- Skróty powiązane z meczem -->
                <div class="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-3.5 sm:p-4 shadow-md space-y-2">
                    ${!isCancelled ? `
                        <button type="button" onclick="switchTab('teams')" class="w-full bg-slate-950/80 hover:bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 text-left transition active:scale-[0.99] cursor-pointer">
                            <div class="min-w-0 flex-1">
                                <span class="block text-xs font-black text-white leading-tight">🔀 Składy 6v6 & Karta meczowa</span>
                                <span class="block text-[11px] text-slate-400 mt-0.5 whitespace-normal break-words leading-snug">
                                    ${hasTeams ? `${escapeHtml(darkShort)} (${canonicalTeams.dark.length}) vs ${escapeHtml(lightShort)} (${canonicalTeams.light.length})` : 'Drużyny jeszcze nie zostały rozlosowane.'}
                                </span>
                            </div>
                            <span class="text-xs font-bold text-emerald-400 shrink-0 whitespace-nowrap">Otwórz&nbsp;➔</span>
                        </button>

                        <button type="button" onclick="switchTab('typer')" class="w-full bg-slate-950/80 hover:bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 text-left transition active:scale-[0.99] cursor-pointer">
                            <div class="min-w-0 flex-1">
                                <span class="block text-xs font-black text-white leading-tight">🎯 Liga Typerów</span>
                                <span class="block text-[11px] text-slate-400 mt-0.5 whitespace-normal break-words leading-snug">${typerSummary}</span>
                            </div>
                            <span class="text-xs font-bold text-emerald-400 shrink-0 whitespace-nowrap">${currentMatch.score ? 'Wyniki&nbsp;➔' : 'Typuj&nbsp;➔'}</span>
                        </button>
                    ` : ''}

                    <div class="grid ${!isCancelled && (isPost || currentMatch.score) ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-0.5">
                        ${!isCancelled && (isPost || currentMatch.score) ? `
                            <button type="button" onclick="openCurrentMatchReportModal()" class="bg-indigo-950/70 hover:bg-indigo-900/80 border border-indigo-800/70 text-indigo-200 font-bold py-2 px-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap cursor-pointer">
                                <span>📑</span><span>Raport meczu</span>
                            </button>
                        ` : ''}
                        <button type="button" onclick="currentHofSubtab = 'archive'; switchTab('halloffame');" class="bg-slate-950/80 hover:bg-slate-900 border border-slate-800 text-slate-200 font-bold py-2 px-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap cursor-pointer">
                            <span>📜</span><span>Archiwum</span>
                        </button>
                    </div>
                </div>
            `;
        }

