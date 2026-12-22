        const VISIBILITY_AUTO_SWITCH_MIN_HIDDEN_MS = 6 * 60 * 60 * 1000; // 6 godzin uśpienia karty

        function isAnyAppModalOpen() {
            return Boolean(document.querySelector('[role="dialog"]:not(.hidden)'));
        }

        // Odświeżenie widoku i auto-przełączenie na aktualny mecz WYŁĄCZNIE po długim uśpieniu karty,
        // bez nadpisywania ręcznie wybranego miesiąca i bez przerywania rozliczeń na zakładce Składki
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                if (tabHiddenAtMs === null) {
                    tabHiddenAtMs = Date.now();
                    tabHiddenDateKey = getLocalDateKey();
                }
                return;
            }
            if (document.visibilityState === 'visible') {
                const hiddenDurationMs = tabHiddenAtMs !== null ? (Date.now() - tabHiddenAtMs) : 0;
                const hiddenDateKey = tabHiddenDateKey;
                tabHiddenAtMs = null;
                tabHiddenDateKey = null;

                const calendarDayChanged = Boolean(hiddenDateKey && hiddenDateKey !== getLocalDateKey());
                const wasLongSleep = calendarDayChanged || hiddenDurationMs >= VISIBILITY_AUTO_SWITCH_MIN_HIDDEN_MS;
                if (
                    hasUserManuallySelectedMonth ||
                    currentActiveTab === 'billing' ||
                    !wasLongSleep ||
                    isAnyAppModalOpen() ||
                    pendingBillingUpdates.size > 0 ||
                    (typeof isMatchActionPending !== 'undefined' && isMatchActionPending) ||
                    (typeof isTyperActionPending !== 'undefined' && isTyperActionPending) ||
                    (currentActiveTab === 'typer' && typeof isTyperUserInteracting === 'function' && isTyperUserInteracting())
                ) {
                    return;
                }

                const curMatch = AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
                if (!curMatch || (curMatch.date && getDaysSinceDate(curMatch.date) > 3)) {
                    hasInitiallySelectedMonth = false;
                    autoSelectUpcomingMatchOnLoad();
                    renderCurrentView();
                }
            }
        });

        // ================= APPLICATION BOOTSTRAP =================
        initApp();
