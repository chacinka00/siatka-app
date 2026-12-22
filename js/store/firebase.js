        let isAppBootstrapDone = false;

        // ================= INITIALIZATION & REALTIME SYNC =================
        function initApp() {
            if (isAppBootstrapDone) return;
            isAppBootstrapDone = true;

            applyAppTheme(localStorage.getItem('siatka_app_theme') || 'haaland-dark');
            document.body.classList.remove('overflow-hidden');
            document.body.style.overflow = '';
            checkUserAuthSession();

            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get('recover') === '1' || urlParams.get('restore') === 'local') {
                setTimeout(checkEmergencyLocalStorageBackup, 300);
            }

            loadLocalState();
            autoSelectUpcomingMatchOnLoad();
            handleUrlNavigationParams();
            try {
                renderCurrentView(true);
            } catch (renderErr) {
                console.error("Błąd wstępnego renderowania widoku:", renderErr);
            }
            setSyncStatus(navigator.onLine === false ? 'offline' : 'connecting');

            window.addEventListener('offline', () => {
                isOnlineSync = false;
                setSyncStatus('offline');
            });
            window.addEventListener('online', () => {
                if (!isOnlineSync) {
                    setSyncStatus('connecting');
                }
            });

            // Fallback timeout na wypadek braku odpowiedzi z sieci (np. słaby zasięg / offline)
            setTimeout(() => {
                if (!hasLoadedRemoteState) {
                    if (!isOnlineSync) setSyncStatus(navigator.onLine === false ? 'offline' : 'local');
                    renderCurrentView(true);
                }
            }, 4500);

            try {
                if (!window.firebase?.database) throw new Error('Firebase SDK unavailable');
                if (!firebase.apps.length) {
                    firebase.initializeApp(FIREBASE_CONFIG);
                }
                db = firebase.database();

                try {
                    if (firebase.analytics) firebase.analytics();
                } catch(err) {
                    console.info("Analytics info:", err);
                }

                function setupDatabaseListeners() {
                    db.ref('.info/connected').off('value');
                    db.ref('.info/connected').on('value', snapshot => {
                        isOnlineSync = snapshot.val() === true;
                        setSyncStatus(isOnlineSync ? 'live' : (navigator.onLine === false ? 'offline' : 'local'));
                    }, error => {
                        console.warn('.info/connected listener error:', error);
                        isOnlineSync = false;
                        setSyncStatus(navigator.onLine === false ? 'offline' : 'local');
                    });

                    db.ref('.info/serverTimeOffset').off('value');
                    db.ref('.info/serverTimeOffset').on('value', snapshot => {
                        const offset = Number(snapshot.val());
                        if (!isNaN(offset)) {
                            const prevOffset = firebaseServerTimeOffset;
                            const wasSynced = hasServerTimeSync;
                            firebaseServerTimeOffset = offset;
                            hasServerTimeSync = true;
                            updateCountdownDisplay();
                            if (hasLoadedRemoteState && (!wasSynced || Math.abs(offset - prevOffset) >= 1500)) {
                                if (currentActiveTab === 'matches') renderMatchesTab();
                                if (currentActiveTab === 'typer') renderTyperTab();
                            }
                        }
                    }, error => {
                        console.warn('.info/serverTimeOffset listener error:', error);
                    });

                    db.ref('siatka_master_state').off('value');
                    db.ref('siatka_master_state').on('value', (snapshot) => {
                        const val = snapshot.val();
                        if (val) {
                            const activeMonth = AppState.currentMonth;
                            const activeMatchIdx = AppState.currentMatchIndex;
                            const shouldPreserveMonth = Boolean(
                                (hasLoadedRemoteState || hasUserManuallySelectedMonth) &&
                                activeMonth &&
                                val.months &&
                                val.months[activeMonth]
                            );
                            AppState = val;
                            if (shouldPreserveMonth) {
                                AppState.currentMonth = activeMonth;
                                const matchCount = AppState.months[activeMonth]?.matches?.length || 0;
                                if (typeof activeMatchIdx === 'number' && activeMatchIdx >= 0 && activeMatchIdx < matchCount) {
                                    AppState.currentMatchIndex = activeMatchIdx;
                                }
                            }
                            ensureValidState(true);
                            saveLocalStateCache(AppState);
                            checkUserAuthSession();
                            if (!hasLoadedRemoteState) {
                                if (!shouldPreserveMonth) {
                                    hasInitiallySelectedMonth = false;
                                    autoSelectUpcomingMatchOnLoad();
                                }
                                handleUrlNavigationParams({ preserveManualSelection: true });
                                hasLoadedRemoteState = true;
                                renderCurrentView(true);
                            } else {
                                renderCurrentView();
                            }
                        } else {
                            console.warn("Węzeł siatka_master_state jest pusty w chmurze.");
                            hasLoadedRemoteState = true;
                            renderCurrentView(true);
                        }
                    }, error => {
                        console.error("Firebase read error, dostęp zablokowany lub brak sieci:", error);
                        isOnlineSync = false;
                        setSyncStatus('error');
                        // KRYTYCZNE: NIE ustawiamy hasLoadedRemoteState = true w razie błędu odczytu,
                        // aby stary stan z localStorage nie nadpisał bazy w chmurze!
                    });
                }

                if (window.firebase?.auth) {
                    let authInitiated = false;
                    let authRetryBound = false;
                    const attemptAnonymousSignIn = () => {
                        if (firebase.auth().currentUser) return;
                        firebase.auth().signInAnonymously().catch(authErr => {
                            console.error("Błąd logowania anonimowego:", authErr);
                            isOnlineSync = false;
                            setSyncStatus('error');
                            if (!authRetryBound) {
                                authRetryBound = true;
                                window.addEventListener('online', () => {
                                    if (!firebase.auth().currentUser) {
                                        setSyncStatus('connecting');
                                        attemptAnonymousSignIn();
                                    }
                                });
                            }
                        });
                    };
                    firebase.auth().onAuthStateChanged((user) => {
                        if (user) {
                            console.info("Firebase Auth aktywny (UID:", user.uid, ")");
                            setupDatabaseListeners();
                        } else if (!authInitiated) {
                            authInitiated = true;
                            attemptAnonymousSignIn();
                        }
                    });
                } else {
                    setupDatabaseListeners();
                }
            } catch(e) {
                console.warn("Firebase offline or local fallback:", e);
                isOnlineSync = false;
                setSyncStatus('local');
            }

            startCountdownTicker();
        }

        function checkUserAuthSession() {
            try {
                loggedPlayer = localStorage.getItem('siatka_active_player') || '';
                isAdmin = (loggedPlayer === ORGANIZER_NAME) || (localStorage.getItem('siatka_is_admin') === 'true');
            } catch (e) {
                loggedPlayer = '';
                isAdmin = false;
            }
            updateAdminUI();
            if (typeof checkWelcomeGate === 'function') {
                checkWelcomeGate();
            }
        }

        function loadLocalState() {
            let saved = null;
            try {
                saved = localStorage.getItem('siatka_master_app_state');
            } catch (e) {}
            if (saved) {
                try { 
                    AppState = JSON.parse(saved); 
                } catch(e) { 
                    AppState = JSON.parse(JSON.stringify(INITIAL_STATE)); 
                }
            } else {
                AppState = JSON.parse(JSON.stringify(INITIAL_STATE));
            }
            ensureValidState();
        }

        function ensureValidState(fromCloud = false) {
            const isCloudAuthoritative = Boolean(fromCloud || hasLoadedRemoteState);

            if (!Array.isArray(AppState.all_players) || (!isCloudAuthoritative && AppState.all_players.length === 0)) {
                AppState.all_players = isCloudAuthoritative
                    ? []
                    : JSON.parse(JSON.stringify(INITIAL_STATE.all_players || []));
            }
            AppState.all_players = [...new Set(AppState.all_players.map(normalizePlayerName).filter(Boolean))];

            if (!AppState.player_pins || typeof AppState.player_pins !== 'object') {
                AppState.player_pins = isCloudAuthoritative
                    ? {}
                    : JSON.parse(JSON.stringify(INITIAL_STATE.player_pins || {}));
            }
            if (!AppState.player_pins[ORGANIZER_NAME] || !/^[0-9a-f]{64}$/i.test(AppState.player_pins[ORGANIZER_NAME])) {
                AppState.player_pins[ORGANIZER_NAME] = ADMIN_PIN_HASH;
            }
            // Automatyczna bezpieczna migracja starych kodów tekstowych na hashe SHA-256
            Object.keys(AppState.player_pins).forEach(player => {
                const val = String(AppState.player_pins[player] || '').trim();
                if (val && !/^[0-9a-f]{64}$/i.test(val)) {
                    AppState.player_pins[player] = hashPin(val);
                }
            });

            if (!AppState.base_games || typeof AppState.base_games !== 'object' || (!isCloudAuthoritative && Object.keys(AppState.base_games).length === 0)) {
                AppState.base_games = isCloudAuthoritative
                    ? {}
                    : JSON.parse(JSON.stringify(INITIAL_STATE.base_games || {}));
            }

            if (!AppState.months || typeof AppState.months !== 'object') {
                AppState.months = isCloudAuthoritative
                    ? {}
                    : JSON.parse(JSON.stringify(INITIAL_STATE.months));
            }

            if (!isCloudAuthoritative) {
                Object.keys(INITIAL_STATE.months).forEach(mName => {
                    if (!AppState.months[mName]) {
                        AppState.months[mName] = JSON.parse(JSON.stringify(INITIAL_STATE.months[mName]));
                    } else {
                        const currentMatches = Array.isArray(AppState.months[mName].matches) ? AppState.months[mName].matches : [];
                        const initMatches = INITIAL_STATE.months[mName].matches || [];

                        initMatches.forEach(initM => {
                            const existingM = currentMatches.find(m => m && m.date === initM.date);
                            if (!existingM) {
                                currentMatches.push(JSON.parse(JSON.stringify(initM)));
                            } else if (!Array.isArray(existingM.attendees)) {
                                existingM.attendees = [];
                            }
                        });
                        currentMatches.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
                        AppState.months[mName].matches = currentMatches;

                        if (!AppState.months[mName].rozliczenia || typeof AppState.months[mName].rozliczenia !== 'object' || Array.isArray(AppState.months[mName].rozliczenia)) {
                            AppState.months[mName].rozliczenia = JSON.parse(JSON.stringify(INITIAL_STATE.months[mName].rozliczenia || {}));
                        }
                    }
                });
            }

            Object.keys(AppState.months).forEach(mName => {
                const mObj = AppState.months[mName];
                if (!mObj || typeof mObj !== 'object') return;
                if (!Array.isArray(mObj.matches)) {
                    mObj.matches = (mObj.matches && typeof mObj.matches === 'object') ? Object.values(mObj.matches).filter(Boolean) : [];
                }
                mObj.matches.forEach(m => {
                    if (m && !Array.isArray(m.attendees)) m.attendees = [];
                });
                if (!mObj.rozliczenia || typeof mObj.rozliczenia !== 'object' || Array.isArray(mObj.rozliczenia)) {
                    mObj.rozliczenia = {};
                }
                mObj.rozliczenia = sanitizeRozliczeniaObject(mObj.rozliczenia);
            });
            // Ensure settings object exists
            if (!AppState.settings || typeof AppState.settings !== 'object') {
                AppState.settings = {};
            }
            AppState.settings.hallCost = getDefaultHallCost(AppState);
            if (typeof AppState.settings.blikPhone !== 'string') AppState.settings.blikPhone = DEFAULT_SETTINGS.blikPhone;
            if (!AppState.settings.warmupTime) AppState.settings.warmupTime = DEFAULT_SETTINGS.warmupTime;
            if (!AppState.settings.startTime) AppState.settings.startTime = DEFAULT_SETTINGS.startTime;
            if (!AppState.settings.gameEndTime) AppState.settings.gameEndTime = DEFAULT_SETTINGS.gameEndTime;
            if (!AppState.settings.hallAddress) AppState.settings.hallAddress = DEFAULT_SETTINGS.hallAddress;

            if (!AppState.player_skills || typeof AppState.player_skills !== 'object') {
                AppState.player_skills = {};
            }
            AppState.all_players.forEach(p => {
                if (AppState.player_skills[p] === undefined) AppState.player_skills[p] = 3;
            });

            if (!AppState.player_avatars || typeof AppState.player_avatars !== 'object') {
                AppState.player_avatars = isCloudAuthoritative
                    ? {}
                    : JSON.parse(JSON.stringify(INITIAL_STATE.player_avatars || {}));
            }

            const sortedMonths = getSortedMonths(AppState);
            const curCalMonth = findCurrentCalendarMonthKey(AppState);
            if (!AppState.months[AppState.currentMonth]) {
                AppState.currentMonth = (curCalMonth && AppState.months[curCalMonth]) ? curCalMonth : (sortedMonths[sortedMonths.length - 1] || 'Grudzień');
            }
            const matchCount = AppState.months[AppState.currentMonth]?.matches?.length || 0;
            if (AppState.currentMatchIndex >= matchCount) {
                AppState.currentMatchIndex = Math.max(0, matchCount - 1);
            }
        }

        function saveLocalStateCache(stateObj) {
            if (!stateObj || typeof stateObj !== 'object') return false;
            try {
                localStorage.setItem('siatka_master_app_state', JSON.stringify(stateObj));
                return true;
            } catch (e) {
                // Fallback przy QuotaExceededError (np. dużo awatarów base64) — zachowaj kluczowy stan bez ciężkich zdjęć data:image
                try {
                    const slimAvatars = {};
                    if (stateObj.player_avatars && typeof stateObj.player_avatars === 'object') {
                        Object.keys(stateObj.player_avatars).forEach(k => {
                            const v = stateObj.player_avatars[k];
                            if (typeof v === 'string' && !v.startsWith('data:image')) {
                                slimAvatars[k] = v;
                            }
                        });
                    }
                    const slimState = { ...stateObj, player_avatars: slimAvatars };
                    localStorage.setItem('siatka_master_app_state', JSON.stringify(slimState));
                    return true;
                } catch (slimErr) {
                    console.warn('LocalStorage cache save error:', slimErr);
                    return false;
                }
            }
        }

        function syncState() {
            ensureValidState();
            saveLocalStateCache(AppState);
            if (db) {
                if (!hasLoadedRemoteState || !isOnlineSync) {
                    console.warn('Sync pominięty: brak załadowanego stanu zdalnego lub brak aktywnego połączenia online. Pomijanie nadpisania chmury.');
                    return;
                }
                const cloudPayload = { ...AppState };
                delete cloudPayload.currentMonth;
                delete cloudPayload.currentMatchIndex;
                db.ref('siatka_master_state').set(cloudPayload).catch(error => {
                    console.warn('Firebase write fallback:', error);
                    setSyncStatus('error');
                    showToast('Zapisano lokalnie — błąd synchronizacji z chmurą.');
                });
            }
        }

        function atomicStateTransaction(mutatorFn, onDone) {
            ensureValidState();
            if (db && isOnlineSync && hasLoadedRemoteState) {
                try {
                    db.ref('siatka_master_state').transaction((remoteData) => {
                        if (!remoteData) return remoteData;
                        const res = mutatorFn(remoteData);
                        if (res === false) return undefined; // Anuluj transakcję
                        return remoteData;
                    }, (error, committed, snapshot) => {
                        if (error) {
                            console.warn('Firebase transaction error:', error);
                            showToast('Błąd zapisu w chmurze: ' + (error.message || 'Spróbuj ponownie'));
                            if (onDone) onDone(false, error);
                        } else if (!committed) {
                            if (onDone) onDone(false, null);
                        } else {
                            if (snapshot && snapshot.val()) {
                                const activeMonth = AppState.currentMonth;
                                const activeMatchIdx = AppState.currentMatchIndex;
                                AppState = snapshot.val();
                                if (activeMonth && AppState.months && AppState.months[activeMonth]) {
                                    AppState.currentMonth = activeMonth;
                                    const matchCount = AppState.months[activeMonth].matches?.length || 0;
                                    if (typeof activeMatchIdx === 'number' && activeMatchIdx >= 0 && activeMatchIdx < matchCount) {
                                        AppState.currentMatchIndex = activeMatchIdx;
                                    }
                                }
                                ensureValidState(true);
                            }
                            saveLocalStateCache(AppState);
                            renderCurrentView();
                            if (onDone) onDone(true, null);
                        }
                    });
                } catch (syncErr) {
                    console.error('Firebase transaction invocation error:', syncErr);
                    showToast('Błąd zapisu w chmurze: ' + (syncErr?.message || 'Nieprawidłowe dane'));
                    if (onDone) onDone(false, syncErr);
                }
            } else {
                console.warn('atomicStateTransaction odrzucone: brak połączenia z bazą.');
                if (navigator.onLine === false) {
                    showToast('Brak internetu — zmiana nie została zapisana. Sprawdź zasięg.', { type: 'error' });
                } else {
                    showToast('Chwileczkę, trwa łączenie z chmurą... Spróbuj za sekundę.', { type: 'warning' });
                }
                if (onDone) onDone(false, new Error(navigator.onLine === false ? 'Brak połączenia z internetem' : 'Brak połączenia z chmurą'));
            }
        }

        let currentActiveTab = 'matches';
        const dirtyTabs = new Set(['matches', 'teams', 'typer', 'billing', 'halloffame', 'profile']);
        let isMatchActionPending = false;
        let activePlayerCardName = null;

        function markAllTabsDirty(exceptTab = null) {
            ['matches', 'teams', 'typer', 'billing', 'halloffame', 'profile'].forEach(t => {
                if (t !== exceptTab) dirtyTabs.add(t);
            });
        }

        function isProfileUserInteracting() {
            const tabEl = document.getElementById('tab-profile');
            const activeEl = document.activeElement;
            if (!tabEl || !activeEl || !tabEl.contains(activeEl)) return false;
            const tag = activeEl.tagName;
            return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
        }

        function isMvpUserInteracting(scope = 'integrated') {
            const activeEl = document.activeElement;
            if (scope === 'dedicated') {
                const modalEl = document.getElementById('dedicatedMvpModal');
                if (!modalEl || modalEl.classList.contains('hidden')) return false;
                if (activeEl && modalEl.contains(activeEl) && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')) {
                    return true;
                }
                const fields = ['dedicatedMvpNomineeSelect', 'dedVoteAwardBlock', 'dedVoteAwardSpike', 'dedVoteAwardDefense', 'dedVoteAwardServe', 'dedicatedMvpPinInput', 'dedRunoffVoterSelect', 'dedRunoffPinInput'];
                return fields.some(id => {
                    const el = document.getElementById(id);
                    return Boolean(el && el.value && String(el.value).trim() !== '');
                });
            }
            const cardEl = document.getElementById('votingFormCard');
            if (!cardEl) return false;
            if (activeEl && cardEl.contains(activeEl) && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')) {
                return true;
            }
            const formFields = document.getElementById('votingFormFields');
            const runoffBox = document.getElementById('mvpRunoffContainer');
            const fieldsVisible = Boolean(formFields && !formFields.classList.contains('hidden'));
            const runoffVisible = Boolean(runoffBox && !runoffBox.classList.contains('hidden'));
            if (fieldsVisible) {
                const ids = ['nomineeSelect', 'voteAwardBlock', 'voteAwardSpike', 'voteAwardDefense', 'voteAwardServe', 'mvpVoterPinInput'];
                if (ids.some(id => { const el = document.getElementById(id); return Boolean(el && el.value && String(el.value).trim() !== ''); })) {
                    return true;
                }
            }
            if (runoffVisible) {
                const ids = ['runoffVoterSelect', 'mvpRunoffPinInput'];
                if (ids.some(id => { const el = document.getElementById(id); return Boolean(el && el.value && String(el.value).trim() !== ''); })) {
                    return true;
                }
            }
            return false;
        }

        function isTyperUserInteracting() {
            const tabEl = document.getElementById('tab-typer');
            if (!tabEl || tabEl.classList.contains('hidden')) return false;
            if (typeof typerIsDrawerOpen !== 'undefined' && typerIsDrawerOpen) return true;
            const activeEl = document.activeElement;
            if (activeEl && tabEl.contains(activeEl) && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')) {
                return true;
            }
            const pinEl = document.getElementById('typerGuestPinInput');
            if (pinEl && pinEl.value && pinEl.value.trim() !== '') return true;
            if (typeof typerIsChanging !== 'undefined' && typerIsChanging) return true;
            if (typeof getTyperBetItems === 'function' && typeof typerBetState !== 'undefined') {
                if (getTyperBetItems(typerBetState).length > 0) return true;
            }
            return false;
        }

        function renderCurrentView(forceAll = false) {
            updateAdminUI();
            renderMonthSelector();
            // Leniwe renderowanie: nieaktywne zakładki oznaczamy jako nieaktualne (renderują się przy przełączeniu w switchTab)
            markAllTabsDirty(currentActiveTab);
            dirtyTabs.delete(currentActiveTab);

            if (currentActiveTab === 'matches') {
                renderMatchesTab();
                if (forceAll || !isMvpUserInteracting('integrated')) {
                    renderIntegratedMvpCard();
                }
            } else if (currentActiveTab === 'teams') {
                renderTeamsTab();
            } else if (currentActiveTab === 'typer') {
                const curTyperMatch = AppState.months?.[AppState.currentMonth]?.matches?.[AppState.currentMatchIndex];
                const typerMustRefresh = forceAll || !curTyperMatch || Boolean(curTyperMatch.isCancelled) || Boolean(curTyperMatch.score) || (typeof isMatchBettingLocked === 'function' && isMatchBettingLocked(curTyperMatch));
                const typerTeamsChanged = Boolean(curTyperMatch && typeof currentRenderedTyperMarkets !== 'undefined' && currentRenderedTyperMarkets && typeof doesSnapshotMatchCurrentTeams === 'function' && !doesSnapshotMatchCurrentTeams(curTyperMatch, currentRenderedTyperMarkets));
                if (typerMustRefresh || typerTeamsChanged || !isTyperUserInteracting()) {
                    renderTyperTab();
                }
            } else if (currentActiveTab === 'billing') {
                renderBilling();
            } else if (currentActiveTab === 'halloffame') {
                renderHallOfFame();
            } else if (currentActiveTab === 'profile') {
                if (!forceAll && (Date.now() - lastSkillUpdateTime < 3000 || isProfileUserInteracting())) {
                    // Ochrona przed resetem wpisów i skakaniem widoku przy live-syncu z Firebase
                } else {
                    renderProfileTab();
                }
            }
            updateCountdownDisplay();
            const dedModal = document.getElementById('dedicatedMvpModal');
            if (dedModal && !dedModal.classList.contains('hidden')) {
                const dedInfo = window.dedicatedMvpMatchInfo;
                const dedMatch = (dedInfo && AppState.months?.[dedInfo.monthName]?.matches?.[dedInfo.matchIndex]) || dedInfo?.match;
                const dedFinishedNow = Boolean(dedMatch && isMvpVotingFinished(dedMatch));
                if (forceAll || dedFinishedNow || !isMvpUserInteracting('dedicated')) {
                    renderDedicatedMvpModal();
                }
            }
            const pCardModal = document.getElementById('playerCardModal');
            if (pCardModal && !pCardModal.classList.contains('hidden') && activePlayerCardName && typeof openPlayerCardModal === 'function') {
                openPlayerCardModal(activePlayerCardName);
            }
        }

