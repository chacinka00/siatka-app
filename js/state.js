        // ================= GLOBAL APPLICATION STATE =================
        let AppState = {
            all_players: [],
            player_pins: {},
            months: {},
            base_games: {},
            settings: { hallCost: 250, blikPhone: "517 077 482" },
            player_skills: {},
            currentMonth: (typeof POLISH_MONTHS !== 'undefined' ? POLISH_MONTHS[new Date().getMonth()] : 'Listopad') || 'Listopad',
            currentMatchIndex: 0
        };
        try {
            Object.defineProperty(window, 'AppState', {
                get() { return AppState; },
                set(v) { AppState = v; },
                configurable: true
            });
        } catch(e) { window.AppState = AppState; }

        let db = null;
        let isOnlineSync = false;
        let firebaseServerTimeOffset = 0;
        let hasServerTimeSync = false;
        let lastSignupScheduledMatchKey = null;
        let lastScheduledPendingMatchKey = null;
        let lastSignupEarlyOverrideMatchKey = null;
        let loggedPlayer = localStorage.getItem('siatka_active_player') || '';
        let isAdmin = (loggedPlayer === ORGANIZER_NAME) || (localStorage.getItem('siatka_is_admin') === 'true');
        
        let showPastMatches = false;
        let hasInitiallySelectedMonth = false;
        let hasUserManuallySelectedMonth = false;
        let hasUserManuallySwitchedTab = false;
        let tabHiddenAtMs = null;
        let tabHiddenDateKey = null;
        let hasLoadedRemoteState = false;
        let countdownTimerInterval = null;
        let toastTimeout = null;
        let currentModalSets = [];
        let teamsViewMode = 'list';
        let currentBillingFilter = 'all';

