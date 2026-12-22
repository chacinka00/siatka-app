        const VISIBILITY_AUTO_SWITCH_MIN_HIDDEN_MS = 6 * 60 * 60 * 1000; // 6 godzin uśpienia karty

        function isAnyAppModalOpen() {
            return Boolean(document.querySelector('[role="dialog"]:not(.hidden)'));
        }

        // Odświeżenie widoku i auto-przełączenie na aktualny mecz WYŁĄCZNIE po długim uśpieniu karty,
        // bez nadpisywania ręcznie wybranego miesiąca i bez przerywania rozliczeń na zakładce Składki
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                if (typeof stopCountdownTicker === 'function') stopCountdownTicker();
                if (tabHiddenAtMs === null) {
                    tabHiddenAtMs = Date.now();
                    tabHiddenDateKey = getLocalDateKey();
                }
                return;
            }
            if (document.visibilityState === 'visible') {
                if (typeof startCountdownTicker === 'function') startCountdownTicker();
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

        // ================= GLOBALNY BEZPIECZNIK BŁĘDÓW =================
        let lastGlobalErrorToastMs = 0;
        function notifyUnexpectedRuntimeError(err) {
            console.error('Nieoczekiwany błąd aplikacji:', err);
            const now = Date.now();
            if (now - lastGlobalErrorToastMs > 6000 && typeof showToast === 'function') {
                lastGlobalErrorToastMs = now;
                showToast('Wystąpił nieoczekiwany błąd. Jeśli widok nie odpowiada, odśwież stronę.', { type: 'error', duration: 4500 });
            }
        }
        window.addEventListener('error', (event) => {
            if (event && event.error) notifyUnexpectedRuntimeError(event.error);
        });
        window.addEventListener('unhandledrejection', (event) => {
            if (event && event.reason) notifyUnexpectedRuntimeError(event.reason);
        });

        // ================= PWA SERVICE WORKER (TYLKO HTTPS / LOCALHOST — ZERO WPŁYWU NA file://) =================
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js').catch((swErr) => {
                    console.info('Service Worker pominięty:', swErr);
                });
            });
        }

        // ================= APPLICATION BOOTSTRAP =================
        if (typeof initGlobalModalController === 'function') {
            initGlobalModalController();
        }
        initApp();
