        // ================= LIGA TYPERÓW 2.1 & SYSTEM OBSTAWIANIA (STS / BETCLIC ENGINE) =================
        const TYPER_V2_VERSION = 2;
        const TYPER_SNAPSHOT_SCHEMA = '2.1';
        const TYPER_AKO_BOOST_MIN_LEGS = 3;
        const TYPER_AKO_BOOST_MULT = 1.10;
        const TYPER_MVP_CORRELATION_MULT = 0.90;
        const TYPER_SUPERKURS_MULT = 1.15;

        let currentTyperSubtab = 'bet';
        let typerActiveCategory = 'all'; // 'all' | 'match' | 'points' | 'mvp' | 'special'
        let typerMarket1Tab = 'winner';  // 'winner' | 'score' | 'set_handicap'
        let typerTotalPointsTier = 'main'; // 'low' | 'main' | 'high'
        let typerTeamPointsTab = 'dark'; // 'dark' | 'light'
        let typerSlipMode = 'ako';       // 'ako' | 'single'
        let typerIsDrawerOpen = false;
        let typerSelectedVoter = localStorage.getItem('siatka_typer_voter') || null;
        let typerLastSyncedMatchId = null;
        let typerLastSyncedVoter = null;
        let typerIsChanging = false;
        let isTyperActionPending = false;
        let typerLeaderboardYearFilter = null;
        let currentRenderedTyperMarkets = null;

        function getTyperActiveYearKey(stateObj = AppState) {
            return (typeof resolveEffectiveYearFilter === 'function')
                ? resolveEffectiveYearFilter(typerLeaderboardYearFilter, stateObj)
                : (typerLeaderboardYearFilter || 'all');
        }

        function setTyperLeaderboardYearFilter(yearKey) {
            typerLeaderboardYearFilter = String(yearKey || 'all');
            renderTyperTab();
        }

        function pluralizeTyperPl(n, one, few, many) {
            const abs = Math.abs(Number(n) || 0);
            if (abs === 1) return one;
            const mod10 = abs % 10;
            const mod100 = abs % 100;
            if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
            return many;
        }

        function createEmptyTyperBetState() {
            return {
                matchPick: null,        // { type: 'winner'|'score'|'set_handicap', id, team, line?, label, odds, cat: 'match' }
                set1: null,             // { type: 'set1', id: 'dark'|'light', team, label, odds, cat: 'match' }
                after2Sets: null,       // { type: 'after_2_sets', id: '1:1'|'2:0', label, odds, cat: 'match' }
                setCount: null,         // { type: 'both_win_set'|'tiebreak', id: 'yes'|'no', label, odds, cat: 'match' }
                totalPoints: null,      // { type: 'total_points', id: 'under'|'over', line, tier?, label, odds, cat: 'points' }
                teamPoints: null,       // { type: 'team_points', id: 'dark_under'|'dark_over'|'light_under'|'light_over', team, side, line, label, odds, cat: 'points' }
                pointHandicap: null,    // { type: 'point_handicap', id, team, line, label, odds, cat: 'points' }
                set1Points: null,       // { type: 'set1_points', id: 'under'|'over', line, label, odds, cat: 'points' }
                deuce: null,            // { type: 'deuce', id: 'yes'|'no', label, odds, cat: 'points' }
                blowout: null,          // { type: 'blowout', id: 'yes'|'no', label, odds, cat: 'points' }
                mvpPick: null,          // { type: 'mvp'|'mvp_team', id, team, label, odds, cat: 'mvp' }
                awardDoubleCrown: null, // { type: 'award_double_crown', id: 'yes'|'no', label, odds, cat: 'mvp' }
                awardDomination: null,  // { type: 'award_team_domination', id: 'dark'|'draw'|'light', label, odds, cat: 'mvp' }
                specials: {}            // { [marketId]: { type: 'special', marketId, choiceId, label, odds, cat: 'special', ...meta } }
            };
        }

        let typerBetState = createEmptyTyperBetState();

        function stripUndefinedForFirebase(obj) {
            try {
                return JSON.parse(JSON.stringify(obj));
            } catch (e) {
                return obj;
            }
        }

        function getMatchBettingLockTime() {
            const raw = String(AppState?.settings?.startTime || '20:00').trim();
            const m = raw.match(/^(\d{1,2}):(\d{2})$/);
            let hour = 20;
            let minute = 0;
            if (m) {
                const h = parseInt(m[1], 10);
                const min = parseInt(m[2], 10);
                if (!isNaN(h) && h >= 0 && h <= 23) hour = h;
                if (!isNaN(min) && min >= 0 && min <= 59) minute = min;
            }
            const label = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
            return { hour, minute, label };
        }

        function getMatchBettingLockTimeLabel() {
            return getMatchBettingLockTime().label;
        }

        function renderTyperYearFilterBar() {
            const bar = document.getElementById('typerYearFilterBar');
            const actions = document.getElementById('typerHeaderActions');
            const years = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(AppState) : [];
            const showYearBar = (currentTyperSubtab === 'leaderboard' && years.length >= 2);
            if (!bar) return;
            if (!showYearBar) {
                bar.classList.add('hidden');
                bar.classList.remove('inline-flex');
                bar.innerHTML = '';
                if (actions) {
                    actions.classList.remove('hidden');
                    actions.classList.add('flex');
                }
                return;
            }
            const activeYearKey = getTyperActiveYearKey(AppState);
            const options = (typeof getOrderedYearFilterOptions === 'function')
                ? getOrderedYearFilterOptions(AppState, 'Wszystkie')
                : [...years.map(y => ({ key: y, label: y })), { key: 'all', label: 'Wszystkie' }];
            bar.innerHTML = options.map(opt => {
                const active = activeYearKey === opt.key;
                return `
                    <button type="button" onclick="setTyperLeaderboardYearFilter(${toInlineArgument(opt.key)})"
                            class="px-2 py-1 rounded-lg transition active:scale-95 whitespace-nowrap cursor-pointer ${active ? 'typer-year-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white font-bold'}">
                        ${escapeHtml(opt.label)}
                    </button>
                `;
            }).join('');
            bar.classList.remove('hidden');
            bar.classList.add('inline-flex');
            if (actions) {
                actions.classList.add('hidden');
                actions.classList.remove('flex');
            }
        }

        function setTyperSubtab(subtab) {
            currentTyperSubtab = subtab;
            const subtabs = ['bet', 'leaderboard', 'rules'];
            subtabs.forEach(t => {
                const btn = document.getElementById(`typerSubtabBtn-${t}`);
                const container = document.getElementById(`typerSubtabContainer-${t}`);
                const isActive = (t === subtab);
                if (container) container.classList.toggle('hidden', !isActive);
                if (btn) {
                    if (isActive) {
                        btn.className = "py-2 px-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md flex items-center justify-center gap-1.5 transition active:scale-95 text-[11.5px] sm:text-xs whitespace-nowrap min-w-0";
                    } else {
                        btn.className = "py-2 px-1 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1.5 transition active:scale-95 text-[11.5px] sm:text-xs whitespace-nowrap min-w-0";
                    }
                }
            });
            const rulesLockEl = document.getElementById('typerRulesLockTime');
            if (rulesLockEl) rulesLockEl.innerText = getMatchBettingLockTimeLabel();
            renderTyperYearFilterBar();
            if (subtab !== 'bet') {
                const miniSlip = document.getElementById('stickyMiniSlip');
                if (miniSlip) miniSlip.classList.add('hidden', 'translate-y-36');
                if (typerIsDrawerOpen) toggleTyperSlipDrawer(false);
            } else {
                renderTyperSlip();
            }
        }

        function setTyperCategory(cat) {
            typerActiveCategory = cat || 'all';
            const sections = document.querySelectorAll('.typer-cat-section');
            sections.forEach(sec => {
                const secCat = sec.getAttribute('data-typer-cat');
                const show = (typerActiveCategory === 'all' || secCat === typerActiveCategory);
                sec.classList.toggle('hidden', !show);
            });
            ['all', 'match', 'points', 'mvp', 'special'].forEach(c => {
                const pill = document.getElementById(`typerCatPill-${c}`);
                if (pill) pill.classList.toggle('typer-cat-pill-active', c === typerActiveCategory);
            });
        }

        function setTyperMarket1Tab(tab) {
            typerMarket1Tab = ['winner', 'score', 'set_handicap'].includes(tab) ? tab : 'winner';
            ['winner', 'score', 'set_handicap'].forEach(t => {
                const panel = document.getElementById(`typerM1Panel-${t}`);
                const btn = document.getElementById(`typerM1Tab-${t}`);
                if (panel) panel.classList.toggle('hidden', t !== typerMarket1Tab);
                if (btn) btn.classList.toggle('typer-seg-btn-active', t === typerMarket1Tab);
            });
        }

        function setTyperTotalPointsTier(tier) {
            typerTotalPointsTier = ['low', 'main', 'high'].includes(tier) ? tier : 'main';
            ['low', 'main', 'high'].forEach(t => {
                const panel = document.getElementById(`typerTpPanel-${t}`);
                const btn = document.getElementById(`typerTpTab-${t}`);
                if (panel) panel.classList.toggle('hidden', t !== typerTotalPointsTier);
                if (btn) btn.classList.toggle('typer-seg-btn-active', t === typerTotalPointsTier);
            });
            const badge = document.getElementById('totalPointsLineBadge');
            const activeTab = document.getElementById(`typerTpTab-${typerTotalPointsTier}`);
            if (badge && activeTab) {
                const lineAttr = activeTab.getAttribute('data-line');
                if (lineAttr) badge.innerText = `Linia ${lineAttr}`;
            }
        }

        function setTyperTeamPointsTab(team) {
            typerTeamPointsTab = team === 'light' ? 'light' : 'dark';
            ['dark', 'light'].forEach(t => {
                const panel = document.getElementById(`typerTeamPtsPanel-${t}`);
                const btn = document.getElementById(`typerTeamPtsTab-${t}`);
                if (panel) panel.classList.toggle('hidden', t !== typerTeamPointsTab);
                if (btn) btn.classList.toggle('typer-seg-btn-active', t === typerTeamPointsTab);
            });
        }

        function copyTyperShareLink() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            const dateStr = currentMatch ? currentMatch.date : '';
            
            let baseUrl = window.location.href.split('?')[0].split('#')[0];
            const link = dateStr 
                ? `${baseUrl}?tab=typer&date=${encodeURIComponent(dateStr)}&guest=1` 
                : `${baseUrl}?tab=typer&guest=1`;

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(link).then(() => {
                    showToast("Skopiowano link do typowania do schowka! 📋");
                }).catch(() => {
                    prompt("Skopiuj link do typowania:", link);
                });
            } else {
                prompt("Skopiuj link do typowania:", link);
            }
        }

        function parseMatchOutcome(score) {
            if (!score) return null;
            let sDark = null;
            let sLight = null;
            if (typeof score === 'object' && score.dark !== undefined && score.light !== undefined) {
                sDark = parseInt(score.dark, 10);
                sLight = parseInt(score.light, 10);
            } else if (typeof score === 'string') {
                const withoutSets = score.replace(/\s*\(([^()]*)\)\s*$/, '').trim();
                const m = withoutSets.match(/(?:^|\s)(\d+)\s+:\s+(\d+)(?:\s|$)/)
                    || withoutSets.match(/(?:^|\s)(\d+)\s*:\s*(\d+)(?:\s|$)/)
                    || withoutSets.match(/(\d+)\s*:\s*(\d+)/);
                if (m) {
                    sDark = parseInt(m[1], 10);
                    sLight = parseInt(m[2], 10);
                }
            }
            if (sDark === null || sLight === null || isNaN(sDark) || isNaN(sLight)) return null;
            const winner = sDark > sLight ? 'dark' : (sLight > sDark ? 'light' : null);
            const setsStr = `${sDark}:${sLight}`;
            return { sDark, sLight, winner, setsStr };
        }

        function isMatchBettingLocked(match) {
            if (!match || match.isCancelled) return true;
            if (match.score) return true; // Wynik już jest wpisany
            if (!isValidDateKey(match.date)) return true;

            const [y, m, d] = match.date.split('-').map(Number);
            const lock = getMatchBettingLockTime();
            const lockMs = getLeagueTimestampMs(y, m, d, lock.hour, lock.minute, 0);
            return getAuthoritativeNow().getTime() >= lockMs;
        }

        // ================= STATYSTYKI PRZEDMECZOWE (TIME-INVARIANT) I KURSY MVP =================
        function getPlayerSeasonMvpCount(playerName, beforeMatch = null, sameYearOnly = false) {
            let count = 0;
            const targetYear = (sameYearOnly && beforeMatch && typeof beforeMatch.date === 'string' && beforeMatch.date.length >= 4)
                ? beforeMatch.date.slice(0, 4)
                : null;
            const months = AppState.months || {};
            Object.values(months).forEach(mObj => {
                (mObj?.matches || []).forEach(m => {
                    if (!m || m.isCancelled) return;
                    if (targetYear && (!m.date || !String(m.date).startsWith(`${targetYear}-`))) return;
                    if (beforeMatch) {
                        if (m === beforeMatch) return;
                        if (beforeMatch.date && m.date && m.date >= beforeMatch.date) return;
                    }
                    if (typeof isMvpVotingFinished === 'function' && isMvpVotingFinished(m)) {
                        const winners = (typeof getMatchMvpWinners === 'function') ? getMatchMvpWinners(m) : [];
                        if (winners.includes(playerName)) count++;
                    }
                });
            });
            return count;
        }

        function getPlayerSeasonWinPct(playerName, beforeMatch = null) {
            let played = 0;
            let won = 0;
            const months = AppState.months || {};
            Object.values(months).forEach(mObj => {
                (mObj?.matches || []).forEach(m => {
                    if (!m || m.isCancelled || !m.score) return;
                    if (beforeMatch) {
                        if (m === beforeMatch) return;
                        if (beforeMatch.date && m.date && m.date >= beforeMatch.date) return;
                    }
                    const outcome = parseMatchOutcome(m.score);
                    if (!outcome || !outcome.winner) return;
                    const inDark = (m.teams?.dark || []).includes(playerName);
                    const inLight = (m.teams?.light || []).includes(playerName);
                    if (inDark || inLight) {
                        played++;
                        if ((inDark && outcome.winner === 'dark') || (inLight && outcome.winner === 'light')) {
                            won++;
                        }
                    }
                });
            });
            return played > 0 ? Math.round((won / played) * 100) : 50;
        }

        function getPlayerRecentFormBonus(playerName, beforeMatch = null) {
            const played = [];
            const months = AppState.months || {};
            Object.values(months).forEach(mObj => {
                (mObj?.matches || []).forEach(m => {
                    if (!m || m.isCancelled || !m.score) return;
                    if (beforeMatch) {
                        if (m === beforeMatch) return;
                        if (beforeMatch.date && m.date && m.date >= beforeMatch.date) return;
                    }
                    const inDark = (m.teams?.dark || []).includes(playerName);
                    const inLight = (m.teams?.light || []).includes(playerName);
                    if (inDark || inLight) {
                        played.push({ m, team: inDark ? 'dark' : 'light' });
                    }
                });
            });
            played.sort((a, b) => (a.m.date || '').localeCompare(b.m.date || ''));
            const recent3 = played.slice(-3);
            let bonus = 0;
            recent3.forEach(({ m, team }) => {
                const out = parseMatchOutcome(m.score);
                if (out && out.winner === team) bonus += 6;
                if (typeof isMvpVotingFinished === 'function' && isMvpVotingFinished(m)) {
                    const mvpW = (typeof getMatchMvpWinners === 'function') ? getMatchMvpWinners(m) : [];
                    if (mvpW.includes(playerName)) bonus += 12;
                }
            });
            return Math.min(30, bonus);
        }

        function calculatePlayerMvpScore(stats) {
            const starPoints = { 5: 75, 4: 50, 3: 30, 2: 15, 1: 10 }[stats.skill] || 30;
            const mvpBonus = (stats.mvp || 0) * 15;
            const winBonus = Math.max(0, ((stats.winPct || 50) - 30) * 0.5);
            const formBonus = stats.formBonus || 0;
            const teamBonus = stats.teamBonus || 0;
            return starPoints + mvpBonus + winBonus + formBonus + teamBonus;
        }

        function calculateMvpOddsForMatch(darkSquad, lightSquad, match = null, oddsObj = null) {
            const all = [
                ...(darkSquad || []).map(name => ({ name, team: 'dark' })),
                ...(lightSquad || []).map(name => ({ name, team: 'light' }))
            ];
            if (all.length === 0) return { dark: [], light: [] };

            const darkProb = (Number(oddsObj?.darkProb) || 50) / 100;
            const lightProb = 1 - darkProb;

            const scored = all.map(p => {
                const skill = (AppState.player_skills && AppState.player_skills[p.name]) ? AppState.player_skills[p.name] : 3;
                const mvp = getPlayerSeasonMvpCount(p.name, match);
                const winPct = getPlayerSeasonWinPct(p.name, match);
                const formBonus = getPlayerRecentFormBonus(p.name, match);
                const teamProb = p.team === 'dark' ? darkProb : lightProb;
                const teamBonus = (teamProb - 0.5) * 18;
                return {
                    ...p,
                    skill,
                    mvp,
                    winPct,
                    formBonus,
                    score: calculatePlayerMvpScore({ skill, mvp, winPct, formBonus, teamBonus })
                };
            });

            const minScore = Math.min(...scored.map(p => p.score));
            const maxScore = Math.max(...scored.map(p => p.score));
            const scoreRange = Math.max(12, maxScore - minScore);

            const calculated = scored.map(p => {
                const ratio = (p.score - minScore) / scoreRange;
                const rawOdd = 2.40 + Math.pow(1.0 - ratio, 1.2) * (8.40 - 2.40);
                const odds = Number((Math.round(rawOdd * 10) / 10).toFixed(2));
                return { ...p, odds };
            });

            return {
                dark: calculated.filter(p => p.team === 'dark').sort((a, b) => a.odds - b.odds),
                light: calculated.filter(p => p.team === 'light').sort((a, b) => a.odds - b.odds)
            };
        }

        // ================= KUPON: ITEMS, BILANS SINGLE (OPCJA B) & ANTI-CONFLICT 2.1 =================
        function getTyperBetItems(state = typerBetState) {
            const items = [];
            if (!state) return items;
            if (state.matchPick) items.push({ ...state.matchPick, key: 'matchPick' });
            if (state.set1) items.push({ ...state.set1, key: 'set1' });
            if (state.after2Sets) items.push({ ...state.after2Sets, key: 'after2Sets' });
            if (state.setCount) items.push({ ...state.setCount, key: 'setCount' });
            if (state.totalPoints) items.push({ ...state.totalPoints, key: 'totalPoints' });
            if (state.teamPoints) items.push({ ...state.teamPoints, key: 'teamPoints' });
            if (state.pointHandicap) items.push({ ...state.pointHandicap, key: 'pointHandicap' });
            if (state.set1Points) items.push({ ...state.set1Points, key: 'set1Points' });
            if (state.deuce) items.push({ ...state.deuce, key: 'deuce' });
            if (state.blowout) items.push({ ...state.blowout, key: 'blowout' });
            if (state.mvpPick) items.push({ ...state.mvpPick, key: 'mvpPick' });
            if (state.awardDoubleCrown) items.push({ ...state.awardDoubleCrown, key: 'awardDoubleCrown' });
            if (state.awardDomination) items.push({ ...state.awardDomination, key: 'awardDomination' });
            if (state.specials && typeof state.specials === 'object') {
                Object.keys(state.specials).forEach(mId => {
                    if (state.specials[mId]) {
                        items.push({ ...state.specials[mId], key: `special:${mId}` });
                    }
                });
            }
            return items;
        }

        function getTyperOppositeTeam(team) {
            if (team === 'dark') return 'light';
            if (team === 'light') return 'dark';
            return null;
        }

        function getMatchPickWinnerTeamFromItem(item) {
            if (!item) return null;
            if (item.type === 'winner' || item.type === 'score') return item.team || null;
            if (item.type === 'set_handicap' && Number(item.line) < 0) return item.team || null;
            return null;
        }

        function getEffectiveSet1WinnerTeamFromItems(items) {
            if (!Array.isArray(items)) return null;
            const set1It = items.find(it => it.type === 'set1');
            if (set1It) return set1It.team || set1It.id || null;
            const streakIt = items.find(it => it.marketId === 'spec_streak_set1' || it.specialType === 'streak_set1');
            if (streakIt && streakIt.targetTeam) {
                return streakIt.choiceId === 'no' ? getTyperOppositeTeam(streakIt.targetTeam) : streakIt.targetTeam;
            }
            return null;
        }

        function getDerivedWinnerFromSet1AndComebackItems(items) {
            if (!Array.isArray(items)) return null;
            const s1Team = getEffectiveSet1WinnerTeamFromItems(items);
            if (!s1Team) return null;
            const cbIt = items.find(it => it.marketId === 'spec_comeback' || it.specialType === 'match_comeback');
            if (cbIt) {
                return cbIt.choiceId === 'yes' ? getTyperOppositeTeam(s1Team) : s1Team;
            }
            const a2It = items.find(it => it.type === 'after_2_sets' && it.id === '2:0');
            const tbNoIt = items.find(it => it.type === 'tiebreak' && it.id === 'no');
            if (a2It && tbNoIt) return s1Team;
            return null;
        }

        function hasMatchAndMvpCorrelation(items) {
            if (!Array.isArray(items) || items.length < 2) return false;
            const matchIt = items.find(it => it.type === 'winner' || it.type === 'score' || (it.type === 'set_handicap' && Number(it.line) < 0));
            const mvpIt = items.find(it => it.type === 'mvp' || it.type === 'mvp_team');
            if (!mvpIt || !mvpIt.team) return false;
            const matchTeam = getMatchPickWinnerTeamFromItem(matchIt) || getDerivedWinnerFromSet1AndComebackItems(items);
            return Boolean(matchTeam && matchTeam === mvpIt.team);
        }

        function calculateTyperSlipPreview(items, mode = typerSlipMode) {
            const count = Array.isArray(items) ? items.length : 0;
            const rawAko = count > 0 ? items.reduce((acc, it) => acc * Number(it.odds || 1), 1.0) : 1.0;
            const hasMvpCorr = hasMatchAndMvpCorrelation(items);
            const correlationMult = (mode === 'ako' && hasMvpCorr) ? TYPER_MVP_CORRELATION_MULT : 1.0;
            const akoBoostApplied = (mode === 'ako' && count >= TYPER_AKO_BOOST_MIN_LEGS);
            const akoBoostMult = akoBoostApplied ? TYPER_AKO_BOOST_MULT : 1.0;
            const finalAko = count > 0 ? Number((rawAko * correlationMult * akoBoostMult).toFixed(2)) : 1.00;
            const singleNetMax = items.reduce((acc, it) => acc + Math.max(0, Number(it.odds || 1) - 1.0), 0.0);
            const singleStakePerPick = 1.0;
            const singleMaxPayout = count > 0 ? Number(singleNetMax.toFixed(2)) : 0.00;

            return {
                count,
                rawAko: Number(rawAko.toFixed(2)),
                hasMvpCorrelation: hasMvpCorr,
                correlationMult,
                akoBoostApplied,
                akoBoostMult,
                finalAko,
                singleStakePerPick,
                singleMaxPayout
            };
        }

        function isPointHandicapBlockedByMatchPick(matchPick, team, line) {
            if (!matchPick || !team) return null;
            const numLine = Number(line);
            if (isNaN(numLine)) return null;
            const mpType = matchPick.type;
            const mpTeam = matchPick.team || (mpType === 'winner' ? matchPick.id : null);
            if (!mpTeam) return null;
            const mpTeamLabel = mpTeam === 'dark' ? 'Ciemni' : 'Jaśni';

            // 1. Ta sama drużyna w Rynku 1 i Handicap pkt: dublowanie kierunku / pewniak (np. Jaśni -1.5 + Jaśni +14.5)
            if (team === mpTeam) {
                if (mpType === 'score') {
                    return `Wynik ${matchPick.id} dubluje handicap dla ekipy ${mpTeamLabel}`;
                }
                if (mpType === 'set_handicap') {
                    const setLine = Number(matchPick.line);
                    const setStr = `${setLine > 0 ? '+' : ''}${setLine.toFixed(1)}`;
                    return `Handicap sety ${mpTeamLabel} ${setStr} wyklucza handicap pkt dla tej samej ekipy`;
                }
                if (mpType === 'winner') {
                    return `Typ na ${mpTeamLabel} (1/2) dubluje handicap pkt dla ${mpTeamLabel}`;
                }
            }

            // 2. Drużyna przeciwna (team !== mpTeam)
            // 2A. Ujemny handicap punktowy dla przegranego z Rynku 1 = sprzeczność (np. Jaśni -1.5 + Ciemni -14.5)
            //     Uwaga: przy handicapie dodatnim +1.5 rywal może wygrać 3:2 i pokryć swój ujemny handicap punktowy!
            if (numLine < 0) {
                if (mpType === 'score') {
                    return `Wynik ${matchPick.id} wyklucza ujemny handicap rywala`;
                }
                if (mpType === 'set_handicap' && Number(matchPick.line) < 0) {
                    const setLine = Number(matchPick.line);
                    const setStr = `${setLine > 0 ? '+' : ''}${setLine.toFixed(1)}`;
                    return `Handicap sety ${mpTeamLabel} ${setStr} wyklucza ujemny handicap rywala`;
                }
                if (mpType === 'winner') {
                    return `Zwycięstwo ${mpTeamLabel} wyklucza ujemny handicap rywala`;
                }
            }

            // 2B. Dodatni handicap punktowy dla rywala (numLine > 0) — progi matematyczne/setowe
            if (mpType === 'score') {
                if (matchPick.id === '3:0' || matchPick.id === '0:3') {
                    // 3:0 daje zwycięzcy min. +6 pkt (3x 25:23), więc rywal < +6 jest matematycznie niemożliwy
                    if (numLine < 6) {
                        return `Wynik ${matchPick.id} (min. +6 pkt) wyklucza linię +${numLine.toFixed(1)}`;
                    }
                } else if (matchPick.id === '3:2' || matchPick.id === '2:3') {
                    // W tie-breaku (3:2 / 2:3) wysoki dodatni handicap rywala (+8.5+) to niemal pewniak
                    if (numLine >= 8.5) {
                        return `Wynik ${matchPick.id} wyklucza wysoki handicap +${numLine.toFixed(1)}`;
                    }
                }
            } else if (mpType === 'set_handicap' && Number(matchPick.line) < 0) {
                // Handicap setowy -1.5 (3:0 lub 3:1) i niska linia rywala (< +6) niemal się wykluczają
                if (numLine < 6) {
                    return `Handicap sety ${mpTeamLabel} -1.5 wyklucza linię +${numLine.toFixed(1)}`;
                }
            }

            return null;
        }

        function getPointHandicapOptionBlockReason(blocked, team, line) {
            if (!blocked) return null;
            if (blocked.pointHandicapAll) return blocked.pointHandicapAll;
            const numLine = Number(line);
            if (blocked.pointHandicapTiebreak && !isNaN(numLine) && Math.abs(numLine) >= 8.5) {
                return 'Tie-break wyklucza wysoki handicap małych pkt (±8.5+)';
            }
            if (blocked.pointHandicapMatchPick) {
                const reason = isPointHandicapBlockedByMatchPick(blocked.pointHandicapMatchPick, team, numLine);
                if (reason) return reason;
            }
            if (blocked.pointHandicapDerivedWinner) {
                const reason = isPointHandicapBlockedByMatchPick(blocked.pointHandicapDerivedWinner, team, numLine);
                if (reason) return reason;
            }
            if (blocked.pointHandicapSweepBounds && !isNaN(numLine) && team && team !== blocked.pointHandicapSweepBounds.winner && numLine > 0) {
                const sb = blocked.pointHandicapSweepBounds;
                if (sb.minDiff && numLine < sb.minDiff) {
                    return `Przy 3:0 z wybranymi typami przewaga to min. +${sb.minDiff} pkt`;
                }
                if (sb.maxDiff && numLine > sb.maxDiff) {
                    return `Przy 3:0 bez wysokich setów przewaga to maks. +${sb.maxDiff} pkt`;
                }
            }
            if (blocked.pointHandicapDuoNoMax && !isNaN(numLine) && team) {
                const dm = blocked.pointHandicapDuoNoMax;
                if ((team === dm.duoTeam && numLine <= -(dm.maxDiff + 0.5)) || (team !== dm.duoTeam && numLine >= (dm.maxDiff + 0.5))) {
                    return dm.reason;
                }
            }
            return null;
        }

        function getTotalPointsOptionBlockReason(blocked, tier, side, line) {
            if (!blocked) return null;
            if (blocked.totalPoints) return blocked.totalPoints;
            if (tier === 'low' && blocked.totalPointsLow) return blocked.totalPointsLow;
            if (tier === 'low' && side === 'under' && blocked.totalPointsLowUnder) return blocked.totalPointsLowUnder;
            if (side === 'over' && blocked.totalPointsOver) return blocked.totalPointsOver;
            const numLine = Number(line);
            if (side === 'under' && blocked.totalPointsUnderMaxLine && !isNaN(numLine) && numLine <= blocked.totalPointsUnderMaxLine) {
                return blocked.totalPointsUnderReason || 'Niska suma pkt wyklucza już tie-break';
            }
            return null;
        }

        function getTeamPointsOptionBlockReason(blocked, team, side, line) {
            if (!blocked) return null;
            if (blocked.teamPoints) return blocked.teamPoints;
            if (blocked.teamPointsTeam?.[team]) return blocked.teamPointsTeam[team];
            if (blocked.teamPointsOption?.[team]?.[side]) return blocked.teamPointsOption[team][side];
            return null;
        }

        function getActiveTyperMatchForRules() {
            const monthData = AppState?.months?.[AppState?.currentMonth];
            return monthData?.matches?.[AppState?.currentMatchIndex] || null;
        }

        function getEffectiveSet1WinnerTeam(state) {
            if (!state) return null;
            if (state.set1) return state.set1.team || state.set1.id || null;
            const streak = state.specials?.spec_streak_set1;
            if (streak && streak.targetTeam) {
                return streak.choiceId === 'no' ? getTyperOppositeTeam(streak.targetTeam) : streak.targetTeam;
            }
            return null;
        }

        function getTyperBlockedMarkets(state = typerBetState, marketsCtx = null, matchCtx = null) {
            const mCtx = marketsCtx || currentRenderedTyperMarkets || null;
            const activeMatch = matchCtx || getActiveTyperMatchForRules();
            const hasScore = Boolean(state.matchPick && state.matchPick.type === 'score');
            const scoreId = hasScore ? state.matchPick.id : null;
            const isSweepScore = (scoreId === '3:0' || scoreId === '0:3');
            const isScoreTiebreak = (scoreId === '3:2' || scoreId === '2:3');
            const hasSetHandicap = Boolean(state.matchPick && state.matchPick.type === 'set_handicap');
            const isNegSetHcp = Boolean(hasSetHandicap && Number(state.matchPick.line) < 0);
            const isPosSetHcp = Boolean(hasSetHandicap && Number(state.matchPick.line) > 0);
            const posSetHcpTeam = isPosSetHcp ? state.matchPick.team : null;
            const hasWinnerPick = Boolean(state.matchPick && state.matchPick.type === 'winner');
            const directWinner = getMatchPickWinnerTeamFromItem(state.matchPick);

            const isNoBothWin = Boolean(state.setCount && state.setCount.type === 'both_win_set' && state.setCount.id === 'no');
            const isYesBothWin = Boolean(state.setCount && state.setCount.type === 'both_win_set' && state.setCount.id === 'yes');
            const isYesTb = Boolean(state.setCount && state.setCount.type === 'tiebreak' && state.setCount.id === 'yes');
            const isNoTb = Boolean(state.setCount && state.setCount.type === 'tiebreak' && state.setCount.id === 'no');
            const after2Id = state.after2Sets ? state.after2Sets.id : null;
            const hasTotalPoints = Boolean(state.totalPoints);
            const isLowTotalPoints = Boolean(state.totalPoints && state.totalPoints.tier === 'low');
            const hasTeamPoints = Boolean(state.teamPoints);
            const hasPointHandicap = Boolean(state.pointHandicap);
            const hasMvpPlayer = Boolean(state.mvpPick && state.mvpPick.type === 'mvp');
            const hasAnyMvpPick = Boolean(state.mvpPick && (state.mvpPick.type === 'mvp' || state.mvpPick.type === 'mvp_team'));
            const mvpTeam = state.mvpPick?.team || null;

            const streakPick = state.specials?.spec_streak_set1 || null;
            const comebackPick = state.specials?.spec_comeback || null;
            const loserMvpPick = state.specials?.spec_loser_mvp || null;
            const closeSetsPick = state.specials?.spec_close_sets || null;
            const hasStreakSet1 = Boolean(streakPick);
            const hasComeback = Boolean(comebackPick);
            const hasAnySet1 = Boolean(state.set1 || hasStreakSet1);
            const set1Team = getEffectiveSet1WinnerTeam(state);
            const isLowTotalUnder = Boolean(state.totalPoints && state.totalPoints.tier === 'low' && state.totalPoints.id === 'under');

            // Wnioskowany zwycięzca meczu z innych par/trójek (deterministyczne zależności)
            const set1ComebackWinner = (set1Team && comebackPick)
                ? (comebackPick.choiceId === 'yes' ? getTyperOppositeTeam(set1Team) : set1Team)
                : null;
            const set1After2NoTbWinner = (set1Team && after2Id === '2:0' && isNoTb) ? set1Team : null;
            const mvpLoserWinner = (mvpTeam && loserMvpPick)
                ? (loserMvpPick.choiceId === 'yes' ? getTyperOppositeTeam(mvpTeam) : mvpTeam)
                : null;
            const winnerWithoutSet1Comeback = directWinner || mvpLoserWinner;
            const winnerWithoutMvpLoser = directWinner || set1ComebackWinner || set1After2NoTbWinner;
            const effectiveWinner = directWinner || set1ComebackWinner || set1After2NoTbWinner || mvpLoserWinner;

            // Czy zachodzi łamak (zwycięzca meczu przegrał 1. seta)
            const isEffectiveComebackYes = Boolean(
                comebackPick?.choiceId === 'yes' ||
                (set1Team && winnerWithoutSet1Comeback && set1Team !== winnerWithoutSet1Comeback)
            );

            // Czy wynik to gwarantowane 3:0 / 0:3 konkretnej drużyny
            const effectiveSweepWinner = isSweepScore
                ? (scoreId === '3:0' ? 'dark' : 'light')
                : (isNoBothWin ? (effectiveWinner || posSetHcpTeam || set1Team || null) : null);

            // Oferta smaczków (potrzebna m.in. do duoTeam i H2H)
            const specialsOffer = mCtx?.specialMarkets || [];
            const findSpecialOffer = (mId) => specialsOffer.find(m => m.id === mId) || null;
            const duoOffer = findSpecialOffer('spec_golden_duo');
            const duoTeam = duoOffer?.options?.[0]?.duoTeam || state.specials?.spec_golden_duo?.duoTeam || null;
            const duoPick = state.specials?.spec_golden_duo || null;
            const hasDuoYes = Boolean(duoPick?.choiceId === 'yes' && duoTeam);
            const hasDuoNo = Boolean(duoPick?.choiceId === 'no' && duoTeam);
            const s1PtsLineRaw = mCtx?.marketOdds?.set1Points?.line !== undefined
                ? Number(mCtx.marketOdds.set1Points.line)
                : (state.set1Points?.line !== undefined ? Number(state.set1Points.line) : NaN);
            const hasS1PtsUnder = Boolean(state.set1Points && state.set1Points.id === 'under');
            const s1PtsLineActive = state.set1Points?.line !== undefined ? Number(state.set1Points.line) : s1PtsLineRaw;
            const isS1BlowoutImplied = Boolean(hasS1PtsUnder && !isNaN(s1PtsLineActive) && s1PtsLineActive <= 42.5);
            const isS1Margin6Implied = Boolean(hasS1PtsUnder && !isNaN(s1PtsLineActive) && s1PtsLineActive <= 44.5);
            const effSet1ForDuo = set1Team || effectiveSweepWinner;

            // Granice arytmetyczne różnicy małych pkt przy 3:0 oraz przy Duet: NIE
            let pointHandicapSweepBounds = null;
            if (effectiveSweepWinner) {
                let minDiff = 6;
                let maxDiff = null;
                if (state.blowout?.id === 'yes') minDiff = 12;
                else if (hasDuoYes && duoTeam === effectiveSweepWinner) minDiff = 10;
                if (closeSetsPick?.choiceId === 'yes') {
                    if (hasDuoNo && duoTeam === effectiveSweepWinner) maxDiff = 9;
                    else if (state.blowout?.id === 'no') maxDiff = 11;
                }
                if (minDiff > 6 || maxDiff !== null) {
                    pointHandicapSweepBounds = { winner: effectiveSweepWinner, minDiff, maxDiff };
                }
            }
            let pointHandicapDuoNoMax = null;
            if (hasDuoNo && duoTeam) {
                if (state.blowout?.id === 'yes') {
                    pointHandicapDuoNoMax = { duoTeam, maxDiff: 7, reason: 'Bez seta +6 dla tej ekipy przy pogromie rywala maks. przewaga to +7 pkt' };
                } else if (closeSetsPick?.choiceId === 'yes') {
                    pointHandicapDuoNoMax = { duoTeam, maxDiff: 11, reason: 'Bez seta +6 przy min. 2 setach na styku maks. przewaga to +11 pkt' };
                }
            }

            // Gwarantowany min. 1 wygrany set dla każdej drużyny (zamyka ukryte implikacje Obie wygrają seta!)
            const darkWinSetNoSet1 = Boolean(effectiveWinner === 'dark' || posSetHcpTeam === 'dark' || (hasDuoYes && duoTeam === 'dark'));
            const lightWinSetNoSet1 = Boolean(effectiveWinner === 'light' || posSetHcpTeam === 'light' || (hasDuoYes && duoTeam === 'light'));
            const darkWinSetNoDuo = Boolean(effectiveWinner === 'dark' || posSetHcpTeam === 'dark' || set1Team === 'dark');
            const lightWinSetNoDuo = Boolean(effectiveWinner === 'light' || posSetHcpTeam === 'light' || set1Team === 'light');
            const darkWinsSetGuaranteed = Boolean(darkWinSetNoSet1 || set1Team === 'dark');
            const lightWinsSetGuaranteed = Boolean(lightWinSetNoSet1 || set1Team === 'light');
            const bothTeamsWinSetGuaranteed = Boolean(darkWinsSetGuaranteed && lightWinsSetGuaranteed);

            // Czy gwarantowany jest tie-break (5 setów)
            const isHiddenPosHcpTiebreak = Boolean(posSetHcpTeam && effectiveWinner && effectiveWinner !== posSetHcpTeam);
            const isEffectiveTiebreak = Boolean(
                isYesTb ||
                isScoreTiebreak ||
                (after2Id === '2:0' && isEffectiveComebackYes) ||
                isHiddenPosHcpTiebreak
            );

            // Czy gwarantowane są co najmniej 4 sety (3:1, 1:3, 3:2, 2:3)
            const isMinFourSetsGuaranteed = Boolean(
                (hasScore && !isSweepScore) ||
                isYesBothWin ||
                isEffectiveTiebreak ||
                after2Id === '1:1' ||
                isEffectiveComebackYes ||
                bothTeamsWinSetGuaranteed
            );

            const blocked = {
                set1: null,
                set1Option: { dark: null, light: null },
                after2Sets: null,
                after2SetsOption: { '1:1': null, '2:0': null },
                bothWinSet: null,
                bothWinSetOption: { yes: null, no: null },
                tiebreak: null,
                tiebreakOption: { yes: null, no: null },
                totalPoints: null,
                totalPointsLow: null,
                totalPointsLowUnder: null,
                totalPointsOver: null,
                totalPointsUnderMaxLine: null,
                totalPointsUnderReason: null,
                teamPoints: null,
                teamPointsTeam: { dark: null, light: null },
                teamPointsOption: { dark: { under: null, over: null }, light: { under: null, over: null } },
                pointHandicapAll: null,
                pointHandicapMatchPick: state.matchPick || null,
                pointHandicapDerivedWinner: (!directWinner && effectiveWinner)
                    ? (effectiveSweepWinner
                        ? { type: 'score', id: effectiveSweepWinner === 'dark' ? '3:0' : '0:3', team: effectiveSweepWinner }
                        : (set1After2NoTbWinner
                            ? { type: 'set_handicap', id: `${set1After2NoTbWinner}_-1.5`, team: set1After2NoTbWinner, line: -1.5 }
                            : { type: 'winner', id: effectiveWinner, team: effectiveWinner }))
                    : null,
                pointHandicapTiebreak: isEffectiveTiebreak,
                pointHandicapSweepBounds,
                pointHandicapDuoNoMax,
                set1Points: null,
                set1PointsOption: { under: null, over: null },
                deuce: null,
                blowout: null,
                blowoutOption: { yes: null, no: null },
                specialBlocked: {},        // { [marketId]: reason }
                specialOptionBlocked: {}   // { [marketId]: { [choiceId]: reason } }
            };

            const blockSpecialOpt = (mId, cId, reason) => {
                if (!blocked.specialOptionBlocked[mId]) blocked.specialOptionBlocked[mId] = {};
                if (!blocked.specialOptionBlocked[mId][cId]) blocked.specialOptionBlocked[mId][cId] = reason;
            };

            // === 1. 1. SET ===
            if (isSweepScore) {
                blocked.set1 = `Zawarte w wyniku ${scoreId}`;
            } else if (isNoBothWin) {
                blocked.set1 = 'Dla 3:0 użyj dokładnego wyniku 3:0 / 0:3';
            } else if (hasStreakSet1) {
                blocked.set1 = 'Wybrano już 1. seta w Smaczkach';
            } else if (winnerWithoutSet1Comeback && hasComeback && !state.set1) {
                blocked.set1 = 'Zwycięzca i Łamak wyznaczają już 1. seta';
            } else if (after2Id === '2:0' && isNoTb && winnerWithoutSet1Comeback && !state.set1) {
                blocked.set1 = 'Po 2:0 bez tie-breaka 1. set należy do zwycięzcy';
            } else if (!state.set1) {
                if (posSetHcpTeam && comebackPick) {
                    ['dark', 'light'].forEach(t => {
                        const impliedW = comebackPick.choiceId === 'yes' ? getTyperOppositeTeam(t) : t;
                        if (impliedW === posSetHcpTeam) {
                            blocked.set1Option[t] = 'Z Łamakiem pokrywa już handicap +1.5';
                        }
                    });
                }
                if (isYesBothWin) {
                    if (lightWinSetNoSet1 && !blocked.set1Option.dark) {
                        blocked.set1Option.dark = 'Z wybranymi typami pokrywa już „Obie wygrają seta”';
                    }
                    if (darkWinSetNoSet1 && !blocked.set1Option.light) {
                        blocked.set1Option.light = 'Z wybranymi typami pokrywa już „Obie wygrają seta”';
                    }
                }
                if (hasDuoNo && duoTeam && isS1Margin6Implied && !blocked.set1Option[duoTeam]) {
                    blocked.set1Option[duoTeam] = '1. set poniżej 44.5 daje różnicę ≥ 6 pkt — sprzeczne z brakiem seta +6';
                }
            }

            // === 2. STAN PO 2 SETACH ===
            const isComebackOnlyFromSpecial = Boolean(
                comebackPick?.choiceId === 'yes' &&
                !(set1Team && winnerWithoutSet1Comeback && set1Team !== winnerWithoutSet1Comeback)
            );
            if (hasScore) {
                blocked.after2Sets = `Dokładny wynik ${scoreId} ogranicza stan po 2 setach`;
            } else if (hasSetHandicap) {
                blocked.after2Sets = 'Handicap setowy koliduje ze stanem po 2 setach';
            } else if (isNoBothWin) {
                blocked.after2Sets = 'Typ 3:0 wymusza prowadzenie 2:0';
            } else if (isLowTotalUnder && !state.after2Sets) {
                blocked.after2Sets = 'Niska suma pkt (Poniżej) sugeruje 3:0 (prowadzenie 2:0)';
            } else if (isNoTb && isEffectiveComebackYes && !(after2Id === '1:1' && isComebackOnlyFromSpecial)) {
                blocked.after2Sets = 'Łamak bez tie-breaka wymusza 1:1 po 2 setach';
            } else {
                if (isYesBothWin) {
                    blocked.after2SetsOption['1:1'] = '1:1 automatycznie pokrywa „Obie wygrają seta” (2:0 dostępne)';
                }
                if (winnerWithoutSet1Comeback && hasAnySet1 && isNoTb && !state.after2Sets) {
                    blocked.after2SetsOption['2:0'] = 'Zwycięzca, 1. set i brak TB z 2:0 dublują się (1:1 dostępne)';
                }
            }

            // === 3. LICZBA SETÓW (Obie wygrają seta + Tie-break) ===
            if (hasScore) {
                blocked.bothWinSet = `Zawarte w wyniku ${scoreId}`;
                blocked.tiebreak = `Zawarte w wyniku ${scoreId}`;
            } else if (isNegSetHcp) {
                blocked.bothWinSet = 'Przy handicapie -1.5 użyj dokładnego wyniku 3:0 lub 3:1';
                blocked.tiebreak = 'Handicap -1.5 wyklucza tie-break';
            } else {
                if (hasSetHandicap) {
                    blocked.tiebreak = 'Tie-break (3:2 / 2:3) automatycznie pokrywa handicap +1.5';
                } else if (after2Id === '2:0' && isEffectiveComebackYes) {
                    blocked.tiebreak = 'Powrót z 0:2 wymusza tie-break';
                } else if (after2Id === '2:0' && winnerWithoutSet1Comeback && hasAnySet1) {
                    blocked.tiebreakOption.no = 'Zwycięzca, 1. set i 2:0 bez tie-breaka dublują się (Tie-break TAK dostępny)';
                }

                if (after2Id === '1:1') {
                    blocked.bothWinSet = 'Po 2 setach 1:1 obie ekipy już wygrały seta';
                } else if (isEffectiveComebackYes) {
                    blocked.bothWinSet = 'Łamak wymusza wygraną seta przez obie ekipy';
                } else if (bothTeamsWinSetGuaranteed) {
                    blocked.bothWinSet = 'Wybrane typy wymuszają wygraną seta przez obie ekipy';
                } else {
                    if (hasWinnerPick || hasSetHandicap || hasAnySet1) {
                        blocked.bothWinSetOption.no = 'Dla 3:0 użyj dokładnego wyniku 3:0 / 0:3';
                    } else if (after2Id === '2:0') {
                        blocked.bothWinSetOption.no = 'Typ 3:0 automatycznie pokrywa prowadzenie 2:0';
                    } else if (hasComeback) {
                        blocked.bothWinSetOption.no = 'Typ 3:0 wyklucza zakład na łamaka';
                    }
                }
            }

            // === 4. SUMA MAŁYCH PUNKTÓW ===
            if (hasScore) {
                blocked.totalPoints = `Dokładny wynik ${scoreId} wyznacza sumę pkt`;
            } else if (isNoBothWin) {
                blocked.totalPoints = 'Typ 3:0 wyznacza niską sumę pkt';
            } else if (isEffectiveTiebreak) {
                blocked.totalPoints = 'Tie-break wyznacza wysoką sumę pkt';
            } else if (hasTeamPoints) {
                blocked.totalPoints = 'Wybrano już małe punkty drużyny';
            } else {
                if (isMinFourSetsGuaranteed) {
                    blocked.totalPointsLow = 'Min. 4 sety wykluczają niski próg sumy pkt (Bezpieczny)';
                } else if (after2Id === '2:0' || hasComeback) {
                    blocked.totalPointsLowUnder = 'Niska suma „Poniżej” (Bezpieczny) niemal pokrywa już wybrany typ';
                }
                if (isYesBothWin) {
                    blocked.totalPointsOver = 'Suma „Powyżej” pokrywa już „Obie wygrają seta” (Poniżej dostępne)';
                }
                if (isNoTb) {
                    blocked.totalPointsUnderMaxLine = 182;
                    blocked.totalPointsUnderReason = 'Niska suma pkt automatycznie wyklucza tie-break';
                }
            }

            // === 5. MAŁE PUNKTY DRUŻYNY ===
            if (hasScore) {
                blocked.teamPoints = `Dokładny wynik ${scoreId} ogranicza pkt drużyny`;
            } else if (isNoBothWin) {
                blocked.teamPoints = 'Typ 3:0 ogranicza małe pkt drużyny';
            } else if (isEffectiveTiebreak) {
                blocked.teamPoints = 'Tie-break wyznacza wysokie pkt drużyny';
            } else if (hasTotalPoints) {
                blocked.teamPoints = 'Wybrano już sumę małych pkt';
            } else if (hasPointHandicap) {
                blocked.teamPoints = 'Wybrano już handicap małych pkt';
            } else {
                const tpOdds = mCtx?.marketOdds?.teamPoints;
                ['dark', 'light'].forEach(t => {
                    const tLine = tpOdds?.[t]?.line !== undefined
                        ? Number(tpOdds[t].line)
                        : (state.teamPoints?.team === t ? Number(state.teamPoints.line) : NaN);
                    const tLabel = t === 'dark' ? 'Ciemni' : 'Jaśni';
                    const tWinsSet = (t === 'dark') ? darkWinsSetGuaranteed : lightWinsSetGuaranteed;
                    const oppT = getTyperOppositeTeam(t);
                    const oppWinsSet = (oppT === 'dark') ? darkWinsSetGuaranteed : lightWinsSetGuaranteed;

                    if (!isNaN(tLine) && tLine < 75) {
                        if (tWinsSet || isMinFourSetsGuaranteed) {
                            blocked.teamPointsTeam[t] = `${tLabel} (${tLine.toFixed(1)}): przy wygranym secie niemal zawsze ≥ 75 pkt`;
                        } else if (oppWinsSet || after2Id === '2:0' || hasComeback) {
                            blocked.teamPointsOption[t].under = `${tLabel} poniżej ${tLine.toFixed(1)} niemal pokrywa już wybrany typ`;
                        }
                    }
                    if (!blocked.teamPointsTeam[t]) {
                        if (isYesBothWin && (!isNaN(tLine) ? tLine >= 78 : true)) {
                            blocked.teamPointsOption[t].over = `Pkt „Powyżej” pokrywa już „Obie wygrają seta”`;
                        }
                        if (isNoTb && (!isNaN(tLine) ? tLine <= 84 : true)) {
                            blocked.teamPointsOption[t].under = `Niskie pkt drużyny wykluczają już tie-break`;
                        }
                    }
                });
            }

            // === 6. HANDICAP MAŁYCH PUNKTÓW & TEMPERATURA SETÓW ===
            if (hasTeamPoints) {
                blocked.pointHandicapAll = 'Wybrano już małe punkty drużyny';
            }

            // 6A. 1. Set — Suma punktów (<= 42.5 oznacza różnicę >= 8 pkt; <= 44.5 oznacza >= 6 pkt)
            if (!isNaN(s1PtsLineRaw)) {
                if (s1PtsLineRaw <= 42.5) {
                    if (state.blowout?.id === 'no') {
                        blocked.set1Points = 'Brak pogromu (8+) wyklucza 1. set poniżej 42.5';
                    } else if (state.blowout?.id === 'yes') {
                        blocked.set1PointsOption.under = '1. set poniżej 42.5 automatycznie pokrywa pogrom (8+)';
                    }
                }
                if (s1PtsLineRaw <= 44.5 && hasDuoNo && duoTeam && effSet1ForDuo === duoTeam) {
                    blocked.set1Points = 'Brak seta +6 pkt dla tej ekipy wyklucza 1. set poniżej 44.5';
                }
            }

            // 6B. Pogrom w secie (8+)
            if (isS1BlowoutImplied) {
                blocked.blowout = '1. set poniżej 42.5 oznacza już pogrom (≥ 8 pkt)';
            } else {
                const ph = state.pointHandicap;
                if (effectiveSweepWinner && ph && ph.team !== effectiveSweepWinner && Number(ph.line) > 0) {
                    const phLine = Number(ph.line);
                    if (phLine < 12) {
                        blocked.blowoutOption.yes = `Przy 3:0 i handicapie +${phLine.toFixed(1)} pogrom (8+) jest niemożliwy`;
                    }
                    if (phLine > 11 && closeSetsPick?.choiceId === 'yes') {
                        blocked.blowoutOption.no = `Przy 3:0 i 2 setach na styku brak pogromu pokrywa już +${phLine.toFixed(1)}`;
                    }
                }
                if (hasDuoNo && duoTeam && ph) {
                    const phLine = Number(ph.line);
                    if ((ph.team === duoTeam && phLine <= -7.5) || (ph.team !== duoTeam && phLine >= 7.5)) {
                        blocked.blowoutOption.yes = 'Z brakiem seta +6 i wybranym handicapem pogrom rywala jest sprzeczny/pewny';
                    }
                }
                if (blocked.blowoutOption.yes && blocked.blowoutOption.no) {
                    blocked.blowout = blocked.blowoutOption.yes;
                }
            }

            // === 7. SMACZKI DNIA ===
            // (Przewagi ↔ Mecz na żyletki nie wykluczają się — obie opcje są dostępne!)

            // 7A. Łamak & 1. Set (Smaczek)
            if (isSweepScore || isNoBothWin) {
                blocked.specialBlocked.spec_comeback = 'Niemożliwy przy wyniku 3:0';
                blocked.specialBlocked.spec_streak_set1 = 'Zawarte w wyniku 3:0';
            } else {
                if (after2Id === '2:0' && isNoTb) {
                    blocked.specialBlocked.spec_comeback = 'Po 2:0 bez tie-breaka łamak jest niemożliwy';
                } else if (isLowTotalUnder) {
                    blocked.specialBlocked.spec_comeback = 'Niska suma pkt (Poniżej) sugeruje 3:0 — bez łamaka';
                } else if (winnerWithoutSet1Comeback && hasAnySet1) {
                    blocked.specialBlocked.spec_comeback = 'Zwycięzca i 1. set wyznaczają już łamaka';
                } else {
                    if (isYesBothWin) {
                        blockSpecialOpt('spec_comeback', 'yes', 'Łamak (TAK) automatycznie pokrywa „Obie wygrają seta”');
                    }
                    if (after2Id === '1:1' && isNoTb) {
                        blockSpecialOpt('spec_comeback', 'yes', 'Z Tie-break NIE pokrywa już stan 1:1 po 2 setach');
                    }
                    if (isLowTotalPoints && !comebackPick) {
                        blockSpecialOpt('spec_comeback', 'yes', 'Łamak (min. 4 sety) koliduje z niskim progiem sumy pkt');
                    }
                    if (posSetHcpTeam && set1Team) {
                        if (set1Team === posSetHcpTeam) {
                            blockSpecialOpt('spec_comeback', 'no', 'Z 1. setem pokrywa już handicap +1.5');
                        } else {
                            blockSpecialOpt('spec_comeback', 'yes', 'Z 1. setem pokrywa już handicap +1.5');
                        }
                    }
                    if (blocked.specialOptionBlocked.spec_comeback?.yes && blocked.specialOptionBlocked.spec_comeback?.no) {
                        blocked.specialBlocked.spec_comeback = blocked.specialOptionBlocked.spec_comeback.yes;
                    }
                }

                if (state.set1) {
                    blocked.specialBlocked.spec_streak_set1 = 'Wybrano już zwycięzcę 1. seta';
                } else if (winnerWithoutSet1Comeback && hasComeback && !hasStreakSet1) {
                    blocked.specialBlocked.spec_streak_set1 = 'Zwycięzca i Łamak wyznaczają już 1. seta';
                } else if (after2Id === '2:0' && isNoTb && winnerWithoutSet1Comeback && !hasStreakSet1) {
                    blocked.specialBlocked.spec_streak_set1 = 'Po 2:0 bez tie-breaka 1. set należy do zwycięzcy';
                } else if (!hasStreakSet1) {
                    const stOffer = findSpecialOffer('spec_streak_set1');
                    const targetTeam = stOffer?.options?.[0]?.targetTeam || streakPick?.targetTeam || null;
                    if (targetTeam) {
                        if (posSetHcpTeam && comebackPick) {
                            ['yes', 'no'].forEach(cId => {
                                const s1T = cId === 'yes' ? targetTeam : getTyperOppositeTeam(targetTeam);
                                const impliedW = comebackPick.choiceId === 'yes' ? getTyperOppositeTeam(s1T) : s1T;
                                if (impliedW === posSetHcpTeam) {
                                    blockSpecialOpt('spec_streak_set1', cId, 'Z Łamakiem pokrywa już handicap +1.5');
                                }
                            });
                        }
                        if (isYesBothWin) {
                            ['yes', 'no'].forEach(cId => {
                                const s1T = cId === 'yes' ? targetTeam : getTyperOppositeTeam(targetTeam);
                                const oppHasSet = s1T === 'dark' ? lightWinSetNoSet1 : darkWinSetNoSet1;
                                if (oppHasSet) {
                                    blockSpecialOpt('spec_streak_set1', cId, 'Z wybranymi typami pokrywa już „Obie wygrają seta”');
                                }
                            });
                        }
                        if (hasDuoNo && duoTeam && isS1Margin6Implied) {
                            ['yes', 'no'].forEach(cId => {
                                const s1T = cId === 'yes' ? targetTeam : getTyperOppositeTeam(targetTeam);
                                if (s1T === duoTeam) {
                                    blockSpecialOpt('spec_streak_set1', cId, '1. set poniżej 44.5 daje różnicę ≥ 6 pkt — sprzeczne z brakiem seta +6');
                                }
                            });
                        }
                    }
                }
            }

            // 7B. Nowy Król MVP
            if (hasMvpPlayer) {
                blocked.specialBlocked.spec_rookie_mvp = 'Wybrano już konkretnego MVP';
            } else if (state.mvpPick?.type === 'mvp_team' && mvpTeam) {
                const squadFromMatch = (activeMatch?.teams?.[mvpTeam] || []).filter(Boolean);
                const squadFromCtx = (mCtx?.mvpSquads?.[mvpTeam] || []).map(p => p.name).filter(Boolean);
                const teamPlayers = squadFromMatch.length > 0 ? squadFromMatch : squadFromCtx;
                if (teamPlayers.length > 0 && typeof getPlayerSeasonMvpCount === 'function') {
                    const rookieCnt = teamPlayers.filter(p => getPlayerSeasonMvpCount(p, activeMatch, true) === 0).length;
                    if (rookieCnt === teamPlayers.length) {
                        blocked.specialBlocked.spec_rookie_mvp = 'Wszyscy w tej drużynie to debiutanci MVP';
                    } else if (rookieCnt === 0) {
                        blocked.specialBlocked.spec_rookie_mvp = 'Wszyscy w tej drużynie byli już MVP';
                    }
                }
            }

            // 7C. Pojedynek o głosy MVP (H2H)
            if (hasMvpPlayer) {
                const h2hOffer = findSpecialOffer('spec_mvp_h2h');
                const h2hPlayers = [];
                if (h2hOffer && Array.isArray(h2hOffer.options)) {
                    h2hOffer.options.forEach(o => {
                        if (o.pickPlayer) h2hPlayers.push(o.pickPlayer);
                        if (o.oppPlayer) h2hPlayers.push(o.oppPlayer);
                    });
                }
                const savedH2h = state.specials?.spec_mvp_h2h;
                if (savedH2h) {
                    if (savedH2h.pickPlayer) h2hPlayers.push(savedH2h.pickPlayer);
                    if (savedH2h.oppPlayer) h2hPlayers.push(savedH2h.oppPlayer);
                }
                if (h2hPlayers.includes(state.mvpPick.id)) {
                    blocked.specialBlocked.spec_mvp_h2h = 'Wybrany MVP bierze udział w tym pojedynku H2H';
                }
            }

            // 7D. Test Złotego Duetu (+6 pkt)
            if (duoTeam) {
                if (isS1Margin6Implied && effSet1ForDuo === duoTeam) {
                    blocked.specialBlocked.spec_golden_duo = '1. set poniżej 44.5 dla tej ekipy daje już różnicę ≥ 6 pkt';
                } else if (effectiveSweepWinner) {
                    if (effectiveSweepWinner !== duoTeam) {
                        blocked.specialBlocked.spec_golden_duo = 'Przy 3:0 dla rywala duet nie wygrywa seta';
                    } else if (state.blowout?.id === 'yes') {
                        blocked.specialBlocked.spec_golden_duo = 'Wygrana 3:0 z pogromem (8+) zawiera już set +6 pkt';
                    } else {
                        if (state.blowout?.id === 'no') {
                            blockSpecialOpt('spec_golden_duo', 'no', 'Bez seta +6 przy 3:0 pokrywa już „Pogrom: NIE”');
                        }
                        const ph = state.pointHandicap;
                        if (ph && ph.team !== effectiveSweepWinner && Number(ph.line) > 0) {
                            const phLine = Number(ph.line);
                            if (phLine < 10) {
                                blockSpecialOpt('spec_golden_duo', 'yes', `Przy 3:0 i handicapie +${phLine.toFixed(1)} set +6 pkt jest niemożliwy`);
                            }
                            if (phLine > 9 && closeSetsPick?.choiceId === 'yes') {
                                blockSpecialOpt('spec_golden_duo', 'no', `Przy 3:0 i 2 setach na styku brak seta +6 pokrywa już +${phLine.toFixed(1)}`);
                            }
                        }
                    }
                } else {
                    if (isYesBothWin) {
                        const oppHasSet = duoTeam === 'dark' ? lightWinSetNoDuo : darkWinSetNoDuo;
                        if (oppHasSet) {
                            blockSpecialOpt('spec_golden_duo', 'yes', 'Z wybranymi typami pokrywa już „Obie wygrają seta”');
                        }
                    }
                    const ph = state.pointHandicap;
                    if (ph) {
                        const phLine = Number(ph.line);
                        if (state.blowout?.id === 'yes' && ((ph.team === duoTeam && phLine <= -7.5) || (ph.team !== duoTeam && phLine >= 7.5))) {
                            blockSpecialOpt('spec_golden_duo', 'no', 'Bez seta +6 przy pogromie rywala maks. przewaga to +7 pkt');
                        } else if (closeSetsPick?.choiceId === 'yes' && ((ph.team === duoTeam && phLine <= -11.5) || (ph.team !== duoTeam && phLine >= 11.5))) {
                            blockSpecialOpt('spec_golden_duo', 'no', 'Bez seta +6 przy 2 setach na styku maks. przewaga to +11 pkt');
                        }
                    }
                }
                if (blocked.specialOptionBlocked.spec_golden_duo?.yes && blocked.specialOptionBlocked.spec_golden_duo?.no) {
                    blocked.specialBlocked.spec_golden_duo = blocked.specialOptionBlocked.spec_golden_duo.yes;
                }
            }

            // 7E. MVP z przegranej ekipy
            if (winnerWithoutMvpLoser && hasAnyMvpPick) {
                blocked.specialBlocked.spec_loser_mvp = 'Zwycięzca meczu i MVP wyznaczają już drużynę MVP';
            } else if (posSetHcpTeam && mvpTeam) {
                ['yes', 'no'].forEach(cId => {
                    const impliedW = cId === 'yes' ? getTyperOppositeTeam(mvpTeam) : mvpTeam;
                    if (impliedW === posSetHcpTeam) {
                        blockSpecialOpt('spec_loser_mvp', cId, 'Z MVP pokrywa już handicap +1.5');
                    }
                });
            }

            return blocked;
        }

        function enforceTyperAntiConflict(marketsCtx = null, matchCtx = null) {
            const removed = [];
            const pushRemoved = (name) => {
                if (name && !removed.includes(name)) removed.push(name);
            };
            const specialNames = {
                spec_mvp_h2h: 'Pojedynek MVP H2H',
                spec_golden_duo: 'Test Złotego Duetu',
                spec_comeback: 'Łamak',
                spec_streak_set1: '1. Set (Smaczek)',
                spec_rookie_mvp: 'Nowy Król MVP',
                spec_close_sets: 'Mecz na żyletki',
                spec_loser_mvp: 'MVP z przegranej ekipy',
                spec_mvp_landslide: 'Wyraźny Król MVP',
                spec_four_winners: '4 różnych laureatów'
            };

            for (let pass = 0; pass < 4; pass++) {
                let changed = false;
                let b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);

                // 1. Tie-break (sprawdzany przed 1. Set / Stan po 2 setach, by przy powrocie z 0:2 lub 2:0+S1+Win odpadł sam Tie-break)
                if (typerBetState.setCount?.type === 'tiebreak') {
                    const tbId = typerBetState.setCount.id;
                    if (b.tiebreak || b.tiebreakOption?.[tbId]) {
                        typerBetState.setCount = null;
                        pushRemoved('Tie-break');
                        changed = true;
                        b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                    }
                }

                // 2. Obie wygrają seta
                if (typerBetState.setCount?.type === 'both_win_set') {
                    const cid = typerBetState.setCount.id;
                    if (b.bothWinSet || b.bothWinSetOption?.[cid]) {
                        typerBetState.setCount = null;
                        pushRemoved('Obie wygrają seta');
                        changed = true;
                        b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                    }
                }

                // 3. 1. Set
                if (typerBetState.set1 && (b.set1 || b.set1Option?.[typerBetState.set1.id])) {
                    typerBetState.set1 = null;
                    pushRemoved('1. Set');
                    changed = true;
                    b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                }

                // 4. Stan po 2 setach
                if (typerBetState.after2Sets && (b.after2Sets || b.after2SetsOption?.[typerBetState.after2Sets.id])) {
                    typerBetState.after2Sets = null;
                    pushRemoved('Stan po 2 setach');
                    changed = true;
                    b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                }

                // 5. Pkt drużyny
                if (typerBetState.teamPoints) {
                    const tp = typerBetState.teamPoints;
                    if (getTeamPointsOptionBlockReason(b, tp.team, tp.side, tp.line)) {
                        typerBetState.teamPoints = null;
                        pushRemoved('Pkt drużyny');
                        changed = true;
                        b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                    }
                }

                // 6. Suma małych pkt
                if (typerBetState.totalPoints) {
                    const tot = typerBetState.totalPoints;
                    if (getTotalPointsOptionBlockReason(b, tot.tier || 'main', tot.id, tot.line)) {
                        typerBetState.totalPoints = null;
                        pushRemoved('Suma małych pkt');
                        changed = true;
                        b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                    }
                }

                // 7. Handicap pkt
                if (typerBetState.pointHandicap) {
                    const ph = typerBetState.pointHandicap;
                    if (getPointHandicapOptionBlockReason(b, ph.team, ph.line)) {
                        typerBetState.pointHandicap = null;
                        pushRemoved('Handicap pkt');
                        changed = true;
                        b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                    }
                }

                // 8. Temperatura setów (1. Set pkt, Przewagi, Pogrom)
                if (typerBetState.set1Points && (b.set1Points || b.set1PointsOption?.[typerBetState.set1Points.id])) {
                    typerBetState.set1Points = null;
                    pushRemoved('1. Set pkt');
                    changed = true;
                    b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                }
                if (b.deuce && typerBetState.deuce) {
                    typerBetState.deuce = null;
                    pushRemoved('Przewagi');
                    changed = true;
                    b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                }
                if (typerBetState.blowout && (b.blowout || b.blowoutOption?.[typerBetState.blowout.id])) {
                    typerBetState.blowout = null;
                    pushRemoved('Pogrom');
                    changed = true;
                    b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                }

                // 9. Smaczki (cały rynek lub konkretna opcja — przeliczamy blokady po każdym usunięciu, by nie kasować kaskadowo dwóch naraz)
                if (typerBetState.specials && typeof typerBetState.specials === 'object') {
                    const specOrder = Object.keys(typerBetState.specials).sort((a, bKey) => {
                        if (a === 'spec_loser_mvp') return -1;
                        if (bKey === 'spec_loser_mvp') return 1;
                        return a.localeCompare(bKey);
                    });
                    for (const mId of specOrder) {
                        const sp = typerBetState.specials[mId];
                        if (!sp) continue;
                        if (b.specialBlocked[mId] || b.specialOptionBlocked?.[mId]?.[sp.choiceId]) {
                            delete typerBetState.specials[mId];
                            pushRemoved(specialNames[mId] || 'Smaczek');
                            changed = true;
                            b = getTyperBlockedMarkets(typerBetState, marketsCtx, matchCtx);
                        }
                    }
                }

                if (!changed) break;
            }

            if (removed.length > 0 && typeof showToast === 'function') {
                showToast(`Kupon zaktualizowany: usunięto sprzeczny typ (${removed.join(', ')}).`);
            }
        }

        // ================= AKCJE INTERAKTYWNE KUPONU =================
        function getCurrentActiveMatchForBetting() {
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            if (!currentMatch) return null;
            if (isMatchBettingLocked(currentMatch)) {
                if (typeof showToast === 'function') {
                    showToast(`⏰ Typowanie zostało zablokowane o ${getMatchBettingLockTimeLabel()}!`);
                }
                if (typeof renderTyperTab === 'function') renderTyperTab();
                return null;
            }
            return currentMatch;
        }

        function selectTyperWinner(team, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            if (typerBetState.matchPick && typerBetState.matchPick.type === 'winner' && typerBetState.matchPick.id === team) {
                typerBetState.matchPick = null;
            } else {
                typerBetState.matchPick = {
                    type: 'winner',
                    id: team,
                    team: team,
                    label: team === 'dark' ? 'Zwycięzca: Ciemni' : 'Zwycięzca: Jaśni',
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperScore(score, winnerTeam, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            if (typerBetState.matchPick && typerBetState.matchPick.type === 'score' && typerBetState.matchPick.id === score) {
                typerBetState.matchPick = null;
            } else {
                typerBetState.matchPick = {
                    type: 'score',
                    id: score,
                    team: winnerTeam,
                    label: `Wynik: ${winnerTeam === 'dark' ? 'Ciemni' : 'Jaśni'} ${score}`,
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperSetHandicap(team, line, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const numLine = Number(line);
            const id = `${team}_${numLine > 0 ? '+' : ''}${numLine.toFixed(1)}`;
            const lineLabel = `${numLine > 0 ? '+' : ''}${numLine.toFixed(1)}`;
            const teamLabel = team === 'dark' ? 'Ciemni' : 'Jaśni';

            if (typerBetState.matchPick && typerBetState.matchPick.type === 'set_handicap' && typerBetState.matchPick.id === id) {
                typerBetState.matchPick = null;
            } else {
                typerBetState.matchPick = {
                    type: 'set_handicap',
                    id,
                    team,
                    line: numLine,
                    label: `Handicap sety: ${teamLabel} ${lineLabel}`,
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperSet1(team, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.set1 || blocked.set1Option?.[team]) return;
            if (typerBetState.set1 && typerBetState.set1.id === team) {
                typerBetState.set1 = null;
            } else {
                typerBetState.set1 = {
                    type: 'set1',
                    id: team,
                    team: team,
                    label: team === 'dark' ? '1. Set: Ciemni' : '1. Set: Jaśni',
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperAfter2Sets(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.after2Sets || blocked.after2SetsOption?.[choice]) return;
            if (typerBetState.after2Sets && typerBetState.after2Sets.id === choice) {
                typerBetState.after2Sets = null;
            } else {
                typerBetState.after2Sets = {
                    type: 'after_2_sets',
                    id: choice,
                    label: choice === '1:1' ? 'Po 2 setach: 1:1 Remis' : 'Po 2 setach: 2:0 Prowadzenie',
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperBothWinSet(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.bothWinSet || blocked.bothWinSetOption?.[choice]) return;
            if (typerBetState.setCount && typerBetState.setCount.type === 'both_win_set' && typerBetState.setCount.id === choice) {
                typerBetState.setCount = null;
            } else {
                typerBetState.setCount = {
                    type: 'both_win_set',
                    id: choice,
                    label: choice === 'yes' ? 'Obie wygrają seta: TAK' : 'Obie wygrają seta: NIE (3:0)',
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperTieBreak(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.tiebreak || blocked.tiebreakOption?.[choice]) return;
            if (typerBetState.setCount && typerBetState.setCount.type === 'tiebreak' && typerBetState.setCount.id === choice) {
                typerBetState.setCount = null;
            } else {
                typerBetState.setCount = {
                    type: 'tiebreak',
                    id: choice,
                    label: choice === 'yes' ? 'Tie-break: TAK' : 'Tie-break: NIE',
                    odds: Number(odds),
                    cat: 'match'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperTotalPoints(choice, line, odds, tier = 'main') {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            const resolvedTier = ['low', 'main', 'high'].includes(tier) ? tier : typerTotalPointsTier;
            if (getTotalPointsOptionBlockReason(blocked, resolvedTier, choice, line)) return;
            const numLine = Number(line);
            const samePick = Boolean(
                typerBetState.totalPoints &&
                typerBetState.totalPoints.id === choice &&
                Math.abs(Number(typerBetState.totalPoints.line) - numLine) < 0.01
            );
            if (samePick) {
                typerBetState.totalPoints = null;
            } else {
                typerTotalPointsTier = resolvedTier;
                typerBetState.totalPoints = {
                    type: 'total_points',
                    id: choice,
                    line: numLine,
                    tier: typerTotalPointsTier,
                    label: choice === 'over' ? `Suma pkt: Powyżej ${numLine.toFixed(1)}` : `Suma pkt: Poniżej ${numLine.toFixed(1)}`,
                    odds: Number(odds),
                    cat: 'points'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperTeamPoints(team, side, line, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const cleanTeam = team === 'light' ? 'light' : 'dark';
            const cleanSide = side === 'over' ? 'over' : 'under';
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (getTeamPointsOptionBlockReason(blocked, cleanTeam, cleanSide, line)) return;
            const numLine = Number(line);
            const id = `${cleanTeam}_${cleanSide}`;
            const teamLabel = cleanTeam === 'dark' ? 'Ciemni' : 'Jaśni';

            if (typerBetState.teamPoints && typerBetState.teamPoints.id === id) {
                typerBetState.teamPoints = null;
            } else {
                typerTeamPointsTab = cleanTeam;
                typerBetState.teamPoints = {
                    type: 'team_points',
                    id,
                    team: cleanTeam,
                    side: cleanSide,
                    line: numLine,
                    label: cleanSide === 'over'
                        ? `Pkt ${teamLabel}: Powyżej ${numLine.toFixed(1)}`
                        : `Pkt ${teamLabel}: Poniżej ${numLine.toFixed(1)}`,
                    odds: Number(odds),
                    cat: 'points'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperPointHandicap(team, line, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const numLine = Number(line);
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (getPointHandicapOptionBlockReason(blocked, team, numLine)) {
                return;
            }
            const id = `${team}_${numLine > 0 ? '+' : ''}${numLine.toFixed(1)}`;
            const lineLabel = `${numLine > 0 ? '+' : ''}${numLine.toFixed(1)}`;
            const teamLabel = team === 'dark' ? 'Ciemni' : 'Jaśni';

            if (typerBetState.pointHandicap && typerBetState.pointHandicap.id === id) {
                typerBetState.pointHandicap = null;
            } else {
                typerBetState.pointHandicap = {
                    type: 'point_handicap',
                    id,
                    team,
                    line: numLine,
                    label: `Handicap pkt: ${teamLabel} ${lineLabel}`,
                    odds: Number(odds),
                    cat: 'points'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperSet1Points(choice, line, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.set1Points || blocked.set1PointsOption?.[choice]) return;
            const numLine = Number(line);
            if (typerBetState.set1Points && typerBetState.set1Points.id === choice) {
                typerBetState.set1Points = null;
            } else {
                typerBetState.set1Points = {
                    type: 'set1_points',
                    id: choice,
                    line: numLine,
                    label: choice === 'over' ? `1. Set pkt: Powyżej ${numLine.toFixed(1)}` : `1. Set pkt: Poniżej ${numLine.toFixed(1)}`,
                    odds: Number(odds),
                    cat: 'points'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperDeuce(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.deuce) return;
            if (typerBetState.deuce && typerBetState.deuce.id === choice) {
                typerBetState.deuce = null;
            } else {
                typerBetState.deuce = {
                    type: 'deuce',
                    id: choice,
                    label: choice === 'yes' ? 'Przewagi: TAK' : 'Przewagi: NIE',
                    odds: Number(odds),
                    cat: 'points'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperBlowout(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.blowout || blocked.blowoutOption?.[choice]) return;
            if (typerBetState.blowout && typerBetState.blowout.id === choice) {
                typerBetState.blowout = null;
            } else {
                typerBetState.blowout = {
                    type: 'blowout',
                    id: choice,
                    label: choice === 'yes' ? 'Pogrom w secie (8+): TAK' : 'Pogrom w secie (8+): NIE',
                    odds: Number(odds),
                    cat: 'points'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function onTyperMvpSelectChanged(val) {
            if (!getCurrentActiveMatchForBetting()) return;
            if (!val) {
                clearTyperMvp();
                return;
            }
            const parts = val.split('|');
            const name = parts[0] || '';
            const odds = parseFloat(parts[1]) || 2.50;
            const team = parts[2] || '';

            typerBetState.mvpPick = {
                type: 'mvp',
                id: name,
                team: team || null,
                label: `MVP: ${name}`,
                odds: Number(odds.toFixed(2)),
                cat: 'mvp'
            };

            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function clearTyperMvp() {
            if (typerBetState.mvpPick?.type === 'mvp') {
                typerBetState.mvpPick = null;
            }
            const selectBox = document.getElementById('mvpSelectBox');
            if (selectBox) selectBox.value = "";
            syncTyperBetUI();
        }

        function selectTyperMvpTeam(team, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            if (typerBetState.mvpPick && typerBetState.mvpPick.type === 'mvp_team' && typerBetState.mvpPick.id === team) {
                typerBetState.mvpPick = null;
            } else {
                typerBetState.mvpPick = {
                    type: 'mvp_team',
                    id: team,
                    team: team,
                    label: team === 'dark' ? 'Drużyna MVP: Ciemni' : 'Drużyna MVP: Jaśni',
                    odds: Number(odds),
                    cat: 'mvp'
                };
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        function selectTyperAwardDoubleCrown(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            if (typerBetState.awardDoubleCrown && typerBetState.awardDoubleCrown.id === choice) {
                typerBetState.awardDoubleCrown = null;
            } else {
                typerBetState.awardDoubleCrown = {
                    type: 'award_double_crown',
                    id: choice,
                    label: choice === 'yes' ? 'Podwójna Korona: TAK' : 'Podwójna Korona: NIE',
                    odds: Number(odds),
                    cat: 'mvp'
                };
            }
            syncTyperBetUI();
        }

        function selectTyperAwardDomination(choice, odds) {
            if (!getCurrentActiveMatchForBetting()) return;
            if (typerBetState.awardDomination && typerBetState.awardDomination.id === choice) {
                typerBetState.awardDomination = null;
            } else {
                const mapLabel = { dark: 'Ciemni', draw: 'Remis', light: 'Jaśni' };
                typerBetState.awardDomination = {
                    type: 'award_team_domination',
                    id: choice,
                    label: `Wyróżnienia: ${mapLabel[choice] || choice}`,
                    odds: Number(odds),
                    cat: 'mvp'
                };
            }
            syncTyperBetUI();
        }

        function selectTyperSpecial(marketId, choiceId) {
            if (!getCurrentActiveMatchForBetting()) return;
            const blocked = getTyperBlockedMarkets(typerBetState);
            if (blocked.specialBlocked[marketId] || blocked.specialOptionBlocked?.[marketId]?.[choiceId]) return;
            const specials = currentRenderedTyperMarkets?.specialMarkets || [];
            const market = specials.find(m => m.id === marketId);
            if (!market) return;
            const opt = (market.options || []).find(o => o.id === choiceId);
            if (!opt) return;

            if (!typerBetState.specials || typeof typerBetState.specials !== 'object') {
                typerBetState.specials = {};
            }

            if (typerBetState.specials[marketId] && typerBetState.specials[marketId].choiceId === choiceId) {
                delete typerBetState.specials[marketId];
            } else {
                const emoji = (market.category || '⚡').split(' ')[0];
                const newItem = {
                    type: 'special',
                    marketId: market.id,
                    specialType: market.type || market.id,
                    choiceId: opt.id,
                    label: `${emoji} ${opt.slipLabel || opt.label}`,
                    odds: Number(opt.odds),
                    cat: 'special'
                };
                // Dodatkowe metadane do 100% deterministycznego rozliczania
                if (opt.pickPlayer) newItem.pickPlayer = opt.pickPlayer;
                if (opt.oppPlayer) newItem.oppPlayer = opt.oppPlayer;
                if (opt.duoTeam) newItem.duoTeam = opt.duoTeam;
                if (opt.minMargin) newItem.minMargin = opt.minMargin;
                if (opt.targetTeam) newItem.targetTeam = opt.targetTeam;
                if (opt.teamReq) newItem.teamReq = opt.teamReq;
                if (opt.isSuperkurs || market.isSuperkurs) newItem.isSuperkurs = true;

                typerBetState.specials[marketId] = newItem;
            }
            enforceTyperAntiConflict();
            syncTyperBetUI();
        }

        const TYPER_DRAFT_STORAGE_KEY = 'siatka_typer_draft_v1';

        function saveTyperDraftToStorage() {
            try {
                const monthData = AppState.months?.[AppState.currentMonth];
                const currentMatch = monthData?.matches?.[AppState.currentMatchIndex];
                if (!currentMatch || !currentMatch.date || isMatchBettingLocked(currentMatch)) {
                    localStorage.removeItem(TYPER_DRAFT_STORAGE_KEY);
                    return;
                }
                const items = getTyperBetItems(typerBetState);
                if (items.length === 0) {
                    localStorage.removeItem(TYPER_DRAFT_STORAGE_KEY);
                    return;
                }
                const teamsSig = currentRenderedTyperMarkets?.teamsSig || getMatchTeamsSignature(currentMatch, true);
                const payload = {
                    date: currentMatch.date,
                    teamsSig,
                    mode: typerSlipMode,
                    betState: typerBetState,
                    updatedAt: Date.now()
                };
                localStorage.setItem(TYPER_DRAFT_STORAGE_KEY, JSON.stringify(payload));
            } catch (e) {}
        }

        function clearTyperDraftFromStorage() {
            try {
                localStorage.removeItem(TYPER_DRAFT_STORAGE_KEY);
            } catch (e) {}
        }

        function restoreTyperDraftIfValid(match) {
            if (!match || !match.date) return false;
            try {
                const raw = localStorage.getItem(TYPER_DRAFT_STORAGE_KEY);
                if (!raw) return false;
                const parsed = JSON.parse(raw);
                if (!parsed || parsed.date !== match.date) return false;
                if (!parsed.updatedAt || (Date.now() - Number(parsed.updatedAt)) > 72 * 60 * 60 * 1000) {
                    localStorage.removeItem(TYPER_DRAFT_STORAGE_KEY);
                    return false;
                }
                const currentSig = currentRenderedTyperMarkets?.teamsSig || getMatchTeamsSignature(match, true);
                if (parsed.teamsSig && currentSig && parsed.teamsSig !== currentSig) {
                    localStorage.removeItem(TYPER_DRAFT_STORAGE_KEY);
                    return false;
                }
                if (parsed.betState && typeof parsed.betState === 'object') {
                    const base = createEmptyTyperBetState();
                    typerBetState = {
                        ...base,
                        ...parsed.betState,
                        specials: (parsed.betState.specials && typeof parsed.betState.specials === 'object') ? parsed.betState.specials : {}
                    };
                    typerSlipMode = parsed.mode === 'single' ? 'single' : 'ako';
                    enforceTyperAntiConflict();
                    return getTyperBetItems(typerBetState).length > 0;
                }
            } catch (e) {}
            return false;
        }

        function scrollToTyperCoupon() {
            const target = document.getElementById('typerLiveCouponSection');
            if (target) {
                target.scrollIntoView({ behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto', block: 'center' });
            }
        }

        function setTyperSlipMode(m) {
            typerSlipMode = m === 'single' ? 'single' : 'ako';
            const bSingle = document.getElementById('btn-mode-single');
            const bAko = document.getElementById('btn-mode-ako');
            if (bAko && bSingle) {
                if (typerSlipMode === 'ako') {
                    bAko.className = "px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black transition whitespace-nowrap";
                    bSingle.className = "px-2.5 py-1 rounded-lg text-slate-400 transition whitespace-nowrap";
                } else {
                    bSingle.className = "px-2.5 py-1 rounded-lg bg-sky-600 text-white font-black transition whitespace-nowrap";
                    bAko.className = "px-2.5 py-1 rounded-lg text-slate-400 transition whitespace-nowrap";
                }
            }
            const liveSingle = document.getElementById('live-btn-mode-single');
            const liveAko = document.getElementById('live-btn-mode-ako');
            if (liveAko && liveSingle) {
                if (typerSlipMode === 'ako') {
                    liveAko.className = "px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black transition whitespace-nowrap shrink-0";
                    liveSingle.className = "px-2.5 py-1 rounded-lg text-slate-400 transition whitespace-nowrap shrink-0";
                } else {
                    liveSingle.className = "px-2.5 py-1 rounded-lg bg-sky-600 text-white font-black transition whitespace-nowrap shrink-0";
                    liveAko.className = "px-2.5 py-1 rounded-lg text-slate-400 transition whitespace-nowrap shrink-0";
                }
            }
            renderTyperSlip();
            saveTyperDraftToStorage();
        }

        let typerDrawerAnimTimeout = null;

        function toggleTyperSlipDrawer(forceState) {
            const drawer = document.getElementById('fullSlipDrawer');
            const backdrop = document.getElementById('typerDrawerBackdrop');
            if (!drawer) return;
            if (typerDrawerAnimTimeout) {
                clearTimeout(typerDrawerAnimTimeout);
                typerDrawerAnimTimeout = null;
            }
            if (typeof forceState === 'boolean') {
                typerIsDrawerOpen = forceState;
            } else {
                typerIsDrawerOpen = !typerIsDrawerOpen;
            }
            if (typerIsDrawerOpen) {
                drawer.classList.remove('hidden');
                if (backdrop) {
                    backdrop.classList.remove('hidden');
                    backdrop.classList.remove('pointer-events-none');
                }
                if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
                typerDrawerAnimTimeout = setTimeout(() => {
                    typerDrawerAnimTimeout = null;
                    if (!typerIsDrawerOpen) return;
                    drawer.classList.remove('translate-y-full');
                    if (backdrop) backdrop.classList.remove('opacity-0');
                }, 20);
            } else {
                drawer.classList.add('translate-y-full');
                if (backdrop) backdrop.classList.add('opacity-0');
                if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
                typerDrawerAnimTimeout = setTimeout(() => {
                    typerDrawerAnimTimeout = null;
                    if (typerIsDrawerOpen) return;
                    drawer.classList.add('hidden');
                    if (backdrop) {
                        backdrop.classList.add('hidden');
                        backdrop.classList.add('pointer-events-none');
                    }
                    if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
                }, 300);
            }
        }

        function syncTyperBetUI() {
            const mp = typerBetState.matchPick;
            const hasWinner = Boolean(mp && mp.type === 'winner');
            const hasScore = Boolean(mp && mp.type === 'score');
            const hasSetHcp = Boolean(mp && mp.type === 'set_handicap');
            const blocked = getTyperBlockedMarkets(typerBetState);

            // Aktywny tab Market 1 + kropka wybranego typu
            setTyperMarket1Tab(typerMarket1Tab);
            ['winner', 'score', 'set_handicap'].forEach(t => {
                const dot = document.getElementById(`typerM1Dot-${t}`);
                if (dot) dot.classList.toggle('hidden', !(mp && mp.type === t));
            });

            // 1A. Zwycięzca (1/2)
            ['dark', 'light'].forEach(t => {
                const btn = document.getElementById(`btn-win-${t}`);
                if (btn) btn.classList.toggle('bet-btn-active', hasWinner && mp.id === t);
            });

            // 1B. Dokładny wynik
            ['3:0', '3:1', '3:2', '0:3', '1:3', '2:3'].forEach(s => {
                const btn = document.getElementById(`btn-score-${s}`);
                if (btn) btn.classList.toggle('bet-btn-active', hasScore && mp.id === s);
            });

            // 1C. Handicap setowy
            ['dark_-1.5', 'light_+1.5', 'light_-1.5', 'dark_+1.5'].forEach(id => {
                const btn = document.getElementById(`btn-sethcp-${id}`);
                if (btn) btn.classList.toggle('bet-btn-active', hasSetHcp && mp.id === id);
            });

            // 2. 1. Set
            const set1Grid = document.getElementById('set1BtnGrid');
            const set1Notice = document.getElementById('set1BlockedNotice');
            const set1Badge = document.getElementById('set1BadgeText');
            const set1OptReason = blocked.set1Option?.dark || blocked.set1Option?.light || null;
            if (set1Grid) set1Grid.classList.toggle('bet-btn-disabled', Boolean(blocked.set1));
            if (set1Notice) {
                const msg = blocked.set1 || set1OptReason;
                if (msg) {
                    set1Notice.innerText = `🔒 ${msg}`;
                    set1Notice.classList.remove('hidden');
                } else {
                    set1Notice.classList.add('hidden');
                }
            }
            if (set1Badge) {
                if (blocked.set1) {
                    set1Badge.innerText = '🔒 Zablokowane';
                    set1Badge.className = 'text-[10px] font-mono font-bold text-amber-400';
                } else if (set1OptReason) {
                    set1Badge.innerText = '1 opcja';
                    set1Badge.className = 'text-[10px] font-mono font-bold text-amber-400';
                } else {
                    set1Badge.innerText = 'Niezależny';
                    set1Badge.className = 'text-[10px] font-mono font-bold text-emerald-400';
                }
            }
            ['dark', 'light'].forEach(t => {
                const btn = document.getElementById(`btn-set1-${t}`);
                if (btn) {
                    const isOptBlocked = Boolean(blocked.set1 || blocked.set1Option?.[t]);
                    btn.disabled = isOptBlocked;
                    btn.classList.toggle('bet-btn-disabled', Boolean(!blocked.set1 && blocked.set1Option?.[t]));
                    btn.classList.toggle('bet-btn-active', Boolean(typerBetState.set1 && typerBetState.set1.id === t));
                }
            });

            // 2B. Stan po 2 setach (1:1 Remis vs 2:0 Prowadzenie)
            const after2Grid = document.getElementById('after2SetsBtnGrid');
            const after2Notice = document.getElementById('after2SetsBlockedNotice');
            const after2Badge = document.getElementById('after2SetsBadgeText');
            const after2OptReason = blocked.after2SetsOption?.['1:1'] || blocked.after2SetsOption?.['2:0'] || null;
            if (after2Grid) after2Grid.classList.toggle('bet-btn-disabled', Boolean(blocked.after2Sets));
            if (after2Notice) {
                const msg = blocked.after2Sets || after2OptReason;
                if (msg) {
                    after2Notice.innerText = `🔒 ${msg}`;
                    after2Notice.classList.remove('hidden');
                } else {
                    after2Notice.classList.add('hidden');
                }
            }
            if (after2Badge) {
                if (blocked.after2Sets) {
                    after2Badge.innerText = '🔒 Zablokowane';
                    after2Badge.className = 'text-[10px] font-mono font-bold text-amber-400 whitespace-nowrap';
                } else if (after2OptReason) {
                    after2Badge.innerText = '2:0 dostępne';
                    after2Badge.className = 'text-[10px] font-mono font-bold text-amber-400 whitespace-nowrap';
                } else {
                    after2Badge.innerText = 'Po 2. secie';
                    after2Badge.className = 'text-[10px] font-mono font-bold text-emerald-400 whitespace-nowrap';
                }
            }
            ['1:1', '2:0'].forEach(c => {
                const btn = document.getElementById(`btn-after2-${c}`);
                if (btn) {
                    const isOptBlocked = Boolean(blocked.after2Sets || blocked.after2SetsOption?.[c]);
                    btn.disabled = isOptBlocked;
                    btn.classList.toggle('bet-btn-disabled', Boolean(!blocked.after2Sets && blocked.after2SetsOption?.[c]));
                    btn.classList.toggle('bet-btn-active', Boolean(typerBetState.after2Sets && typerBetState.after2Sets.id === c));
                }
            });

            // 3. Liczba setów (Obie wygrają seta + Tie-break)
            const bothGrid = document.getElementById('bothWinSetBtnGrid');
            const tbGrid = document.getElementById('tbBtnGrid');
            const setCountNotice = document.getElementById('setCountBlockedNotice');
            const bothOptReason = blocked.bothWinSetOption?.yes || blocked.bothWinSetOption?.no || null;
            const tbOptReason = blocked.tiebreakOption?.yes || blocked.tiebreakOption?.no || null;
            if (bothGrid) bothGrid.classList.toggle('bet-btn-disabled', Boolean(blocked.bothWinSet));
            if (tbGrid) tbGrid.classList.toggle('bet-btn-disabled', Boolean(blocked.tiebreak));
            if (setCountNotice) {
                const msg = blocked.bothWinSet || blocked.tiebreak || tbOptReason || bothOptReason;
                if (msg) {
                    setCountNotice.innerText = `🔒 ${msg}`;
                    setCountNotice.classList.remove('hidden');
                } else {
                    setCountNotice.classList.add('hidden');
                }
            }
            ['yes', 'no'].forEach(c => {
                const btnB = document.getElementById(`btn-bothset-${c}`);
                if (btnB) {
                    const isOptBlocked = Boolean(blocked.bothWinSet || blocked.bothWinSetOption?.[c]);
                    btnB.disabled = isOptBlocked;
                    btnB.classList.toggle('bet-btn-disabled', Boolean(!blocked.bothWinSet && blocked.bothWinSetOption?.[c]));
                    btnB.classList.toggle('bet-btn-active', Boolean(typerBetState.setCount?.type === 'both_win_set' && typerBetState.setCount.id === c));
                }
                const btnT = document.getElementById(`btn-tb-${c}`);
                if (btnT) {
                    const isTbOptBlocked = Boolean(blocked.tiebreak || blocked.tiebreakOption?.[c]);
                    btnT.disabled = isTbOptBlocked;
                    btnT.classList.toggle('bet-btn-disabled', Boolean(!blocked.tiebreak && blocked.tiebreakOption?.[c]));
                    btnT.classList.toggle('bet-btn-active', Boolean(typerBetState.setCount?.type === 'tiebreak' && typerBetState.setCount.id === c));
                }
            });

            // 4. Małe punkty: Suma U/O (3 progi linii: Bezpieczny / Główny / Ryzykowny)
            if (blocked.totalPointsLow && typerTotalPointsTier === 'low') {
                typerTotalPointsTier = 'main';
            }
            setTyperTotalPointsTier(typerTotalPointsTier);
            const tpWrap = document.getElementById('totalPointsBtnWrap');
            const tpNotice = document.getElementById('totalPointsBlockedNotice');
            if (tpWrap) tpWrap.classList.toggle('bet-btn-disabled', Boolean(blocked.totalPoints));
            let tpFirstOptReason = null;
            ['low', 'main', 'high'].forEach(tier => {
                const tabBtn = document.getElementById(`typerTpTab-${tier}`);
                const tabLine = tabBtn ? parseFloat(tabBtn.getAttribute('data-line') || 'NaN') : NaN;
                const underReason = getTotalPointsOptionBlockReason(blocked, tier, 'under', tabLine);
                const overReason = getTotalPointsOptionBlockReason(blocked, tier, 'over', tabLine);
                const isWholeTierBlocked = Boolean(underReason && overReason);
                if (tabBtn) {
                    tabBtn.disabled = isWholeTierBlocked;
                    tabBtn.classList.toggle('bet-btn-disabled', Boolean(!blocked.totalPoints && isWholeTierBlocked));
                }
                const tierSelected = Boolean(
                    typerBetState.totalPoints &&
                    ((typerBetState.totalPoints.tier && typerBetState.totalPoints.tier === tier) ||
                     (!isNaN(tabLine) && Math.abs(Number(typerBetState.totalPoints.line) - tabLine) < 0.01))
                );
                const dot = document.getElementById(`typerTpDot-${tier}`);
                if (dot) dot.classList.toggle('hidden', !tierSelected);
                ['under', 'over'].forEach(c => {
                    const btn = document.getElementById(`btn-tpts-${tier}-${c}`);
                    if (btn) {
                        const btnLine = parseFloat(btn.getAttribute('data-line') || 'NaN');
                        const optReason = getTotalPointsOptionBlockReason(blocked, tier, c, isNaN(btnLine) ? tabLine : btnLine);
                        if (optReason && !tpFirstOptReason) tpFirstOptReason = optReason;
                        const isActive = Boolean(
                            typerBetState.totalPoints &&
                            typerBetState.totalPoints.id === c &&
                            (!isNaN(btnLine) ? Math.abs(Number(typerBetState.totalPoints.line) - btnLine) < 0.01 : tier === 'main')
                        );
                        btn.disabled = Boolean(optReason);
                        btn.classList.toggle('bet-btn-disabled', Boolean(!blocked.totalPoints && optReason));
                        btn.classList.toggle('bet-btn-active', isActive);
                    }
                });
            });
            if (tpNotice) {
                const msg = blocked.totalPoints || blocked.totalPointsOver || blocked.totalPointsLow || tpFirstOptReason;
                if (msg) {
                    tpNotice.innerText = `🔒 ${msg}`;
                    tpNotice.classList.remove('hidden');
                } else {
                    tpNotice.classList.add('hidden');
                }
            }

            // 4B. Małe punkty drużyny (Team Total U/O)
            setTyperTeamPointsTab(typerTeamPointsTab);
            const teamPtsWrap = document.getElementById('teamPointsBtnWrap');
            const teamPtsNotice = document.getElementById('teamPointsBlockedNotice');
            if (teamPtsWrap) teamPtsWrap.classList.toggle('bet-btn-disabled', Boolean(blocked.teamPoints));
            let teamPtsFirstReason = null;
            ['dark', 'light'].forEach(team => {
                const dot = document.getElementById(`typerTeamPtsDot-${team}`);
                if (dot) dot.classList.toggle('hidden', !(typerBetState.teamPoints && typerBetState.teamPoints.team === team));
                const teamLine = currentRenderedTyperMarkets?.marketOdds?.teamPoints?.[team]?.line;
                ['under', 'over'].forEach(side => {
                    const btn = document.getElementById(`btn-teampts-${team}-${side}`);
                    const optReason = getTeamPointsOptionBlockReason(blocked, team, side, teamLine);
                    if (optReason && (!teamPtsFirstReason || team === typerTeamPointsTab)) {
                        teamPtsFirstReason = optReason;
                    }
                    if (btn) {
                        btn.disabled = Boolean(optReason);
                        btn.classList.toggle('bet-btn-disabled', Boolean(!blocked.teamPoints && optReason));
                        btn.classList.toggle('bet-btn-active', Boolean(typerBetState.teamPoints && typerBetState.teamPoints.id === `${team}_${side}`));
                    }
                });
            });
            if (teamPtsNotice) {
                const msg = blocked.teamPoints || teamPtsFirstReason;
                if (msg) {
                    teamPtsNotice.innerText = `🔒 ${msg}`;
                    teamPtsNotice.classList.remove('hidden');
                } else {
                    teamPtsNotice.classList.add('hidden');
                }
            }

            // 5. Małe punkty: Handicap pkt
            const ptHcpBlockReasons = [];
            let blockedPtHcpCount = 0;
            let totalPtHcpBtns = 0;
            document.querySelectorAll('[id^="btn-pthcp-"]').forEach(btn => {
                totalPtHcpBtns++;
                const pickId = btn.getAttribute('data-pick-id');
                const pickTeam = btn.getAttribute('data-pick-team');
                const pickLine = parseFloat(btn.getAttribute('data-pick-line') || '0');
                const blockReason = getPointHandicapOptionBlockReason(blocked, pickTeam, pickLine);
                const isBlocked = Boolean(blockReason);
                if (isBlocked) {
                    blockedPtHcpCount++;
                    if (!ptHcpBlockReasons.includes(blockReason)) ptHcpBlockReasons.push(blockReason);
                }
                btn.disabled = isBlocked;
                btn.classList.toggle('bet-btn-disabled', isBlocked);
                btn.classList.toggle('bet-btn-active', Boolean(typerBetState.pointHandicap && typerBetState.pointHandicap.id === pickId));
            });
            const ptHcpNotice = document.getElementById('pointHandicapBlockedNotice');
            if (ptHcpNotice) {
                if (blocked.pointHandicapAll) {
                    ptHcpNotice.innerText = `🔒 ${blocked.pointHandicapAll}`;
                    ptHcpNotice.classList.remove('hidden');
                } else if (blockedPtHcpCount > 0) {
                    const noticeText = (blockedPtHcpCount === totalPtHcpBtns && ptHcpBlockReasons.length > 1)
                        ? '🔒 Wybrany typ z Rynku 1 wyklucza obie linie handicapu pkt'
                        : `🔒 ${ptHcpBlockReasons[0]}`;
                    ptHcpNotice.innerText = noticeText;
                    ptHcpNotice.classList.remove('hidden');
                } else {
                    ptHcpNotice.classList.add('hidden');
                }
            }

            // 6. Temperatura setów (1. set U/O, Przewagi, Pogrom)
            const s1PtsGrid = document.getElementById('set1PointsBtnGrid');
            const s1PtsNotice = document.getElementById('set1PointsBlockedNotice');
            const s1PtsOptReason = blocked.set1PointsOption?.under || blocked.set1PointsOption?.over || null;
            if (s1PtsGrid) s1PtsGrid.classList.toggle('bet-btn-disabled', Boolean(blocked.set1Points));
            if (s1PtsNotice) {
                const msg = blocked.set1Points || s1PtsOptReason;
                if (msg) {
                    s1PtsNotice.innerText = `🔒 ${msg}`;
                    s1PtsNotice.classList.remove('hidden');
                } else {
                    s1PtsNotice.classList.add('hidden');
                }
            }
            ['under', 'over'].forEach(c => {
                const btn = document.getElementById(`btn-s1pts-${c}`);
                if (btn) {
                    const isOptBlocked = Boolean(blocked.set1Points || blocked.set1PointsOption?.[c]);
                    btn.disabled = isOptBlocked;
                    btn.classList.toggle('bet-btn-disabled', Boolean(!blocked.set1Points && blocked.set1PointsOption?.[c]));
                    btn.classList.toggle('bet-btn-active', Boolean(typerBetState.set1Points && typerBetState.set1Points.id === c));
                }
            });
            const deuceGrid = document.getElementById('deuceBtnGrid');
            const deuceNotice = document.getElementById('deuceBlockedNotice');
            if (deuceGrid) deuceGrid.classList.toggle('bet-btn-disabled', Boolean(blocked.deuce));
            if (deuceNotice) {
                if (blocked.deuce) {
                    deuceNotice.innerText = `🔒 ${blocked.deuce}`;
                    deuceNotice.classList.remove('hidden');
                } else {
                    deuceNotice.classList.add('hidden');
                }
            }
            const blowoutGrid = document.getElementById('blowoutBtnGrid');
            const blowoutNotice = document.getElementById('blowoutBlockedNotice');
            const blowoutOptReason = blocked.blowoutOption?.yes || blocked.blowoutOption?.no || null;
            if (blowoutGrid) blowoutGrid.classList.toggle('bet-btn-disabled', Boolean(blocked.blowout));
            if (blowoutNotice) {
                const msg = blocked.blowout || blowoutOptReason;
                if (msg) {
                    blowoutNotice.innerText = `🔒 ${msg}`;
                    blowoutNotice.classList.remove('hidden');
                } else {
                    blowoutNotice.classList.add('hidden');
                }
            }
            ['yes', 'no'].forEach(c => {
                const btnD = document.getElementById(`btn-deuce-${c}`);
                if (btnD) {
                    btnD.disabled = Boolean(blocked.deuce);
                    btnD.classList.toggle('bet-btn-active', Boolean(typerBetState.deuce && typerBetState.deuce.id === c));
                }
                const btnB = document.getElementById(`btn-blowout-${c}`);
                if (btnB) {
                    const isBBlocked = Boolean(blocked.blowout || blocked.blowoutOption?.[c]);
                    btnB.disabled = isBBlocked;
                    btnB.classList.toggle('bet-btn-disabled', Boolean(!blocked.blowout && blocked.blowoutOption?.[c]));
                    btnB.classList.toggle('bet-btn-active', Boolean(typerBetState.blowout && typerBetState.blowout.id === c));
                }
            });

            // 7. MVP (Gracz + Drużyna MVP)
            const mvpSelect = document.getElementById('mvpSelectBox');
            const mvpCard = document.getElementById('selectedMvpCard');
            const mvpNameEl = document.getElementById('selectedMvpName');
            const mvpOddsEl = document.getElementById('selectedMvpOdds');
            if (typerBetState.mvpPick && typerBetState.mvpPick.type === 'mvp') {
                if (mvpSelect) {
                    const targetPrefix = `${typerBetState.mvpPick.id}|`;
                    const matchOpt = Array.from(mvpSelect.options).find(o => o.value.startsWith(targetPrefix));
                    if (matchOpt) mvpSelect.value = matchOpt.value;
                }
                if (mvpNameEl) mvpNameEl.innerText = typerBetState.mvpPick.id;
                if (mvpOddsEl) mvpOddsEl.innerText = `Kurs: ${Number(typerBetState.mvpPick.odds).toFixed(2)}`;
                if (mvpCard) mvpCard.classList.remove('hidden');
            } else {
                if (mvpSelect) mvpSelect.value = '';
                if (mvpCard) mvpCard.classList.add('hidden');
            }
            ['dark', 'light'].forEach(t => {
                const btn = document.getElementById(`btn-mvpteam-${t}`);
                if (btn) btn.classList.toggle('bet-btn-active', Boolean(typerBetState.mvpPick?.type === 'mvp_team' && typerBetState.mvpPick.id === t));
            });

            // 8. Nagrody za akcje
            ['yes', 'no'].forEach(c => {
                const btn = document.getElementById(`btn-dcrown-${c}`);
                if (btn) btn.classList.toggle('bet-btn-active', Boolean(typerBetState.awardDoubleCrown && typerBetState.awardDoubleCrown.id === c));
            });
            ['dark', 'draw', 'light'].forEach(c => {
                const btn = document.getElementById(`btn-awdom-${c}`);
                if (btn) btn.classList.toggle('bet-btn-active', Boolean(typerBetState.awardDomination && typerBetState.awardDomination.id === c));
            });

            // 9. Smaczki (wiele jednocześnie + blokady logiczne całego rynku lub opcji)
            const specialsState = typerBetState.specials || {};
            document.querySelectorAll('[id^="spec-card-"]').forEach(card => {
                const mId = card.getAttribute('data-market-id');
                const blockReason = blocked.specialBlocked[mId];
                const optReasonsMap = blocked.specialOptionBlocked?.[mId] || null;
                const firstOptReason = optReasonsMap ? Object.values(optReasonsMap).find(Boolean) : null;
                const grid = document.getElementById(`spec-grid-${mId}`);
                const notice = document.getElementById(`spec-notice-${mId}`);
                if (grid) grid.classList.toggle('bet-btn-disabled', Boolean(blockReason));
                if (notice) {
                    const msg = blockReason || firstOptReason;
                    if (msg) {
                        notice.innerText = `🔒 ${msg}`;
                        notice.classList.remove('hidden');
                    } else {
                        notice.classList.add('hidden');
                    }
                }
            });
            document.querySelectorAll('[id^="btn-spec-"]').forEach(btn => {
                const mId = btn.getAttribute('data-market-id');
                const cId = btn.getAttribute('data-choice-id');
                const isCardBlocked = Boolean(blocked.specialBlocked[mId]);
                const isOptBlocked = Boolean(blocked.specialOptionBlocked?.[mId]?.[cId]);
                const isBlocked = isCardBlocked || isOptBlocked;
                const isActive = Boolean(specialsState[mId] && specialsState[mId].choiceId === cId);
                btn.disabled = isBlocked;
                btn.classList.toggle('bet-btn-disabled', Boolean(!isCardBlocked && isOptBlocked));
                btn.classList.toggle('bet-btn-active', isActive);
            });

            // Liczniki na pigułkach kategorii + zachowanie aktywnej kategorii
            const items = getTyperBetItems(typerBetState);
            const catCounts = { all: items.length, match: 0, points: 0, mvp: 0, special: 0 };
            items.forEach(it => {
                if (it.cat && catCounts[it.cat] !== undefined) catCounts[it.cat]++;
            });
            ['all', 'match', 'points', 'mvp', 'special'].forEach(c => {
                const badge = document.getElementById(`typerCatCount-${c}`);
                if (badge) {
                    if (catCounts[c] > 0) {
                        badge.innerText = String(catCounts[c]);
                        badge.classList.remove('hidden');
                    } else {
                        badge.classList.add('hidden');
                    }
                }
            });
            setTyperCategory(typerActiveCategory);

            // Synchronizuj przyciski trybu Single/AKO
            setTyperSlipMode(typerSlipMode);
        }

        function removeTyperItem(typeKey) {
            if (typeKey === 'matchPick') typerBetState.matchPick = null;
            else if (typeKey === 'set1') typerBetState.set1 = null;
            else if (typeKey === 'after2Sets') typerBetState.after2Sets = null;
            else if (typeKey === 'setCount') typerBetState.setCount = null;
            else if (typeKey === 'totalPoints') typerBetState.totalPoints = null;
            else if (typeKey === 'teamPoints') typerBetState.teamPoints = null;
            else if (typeKey === 'pointHandicap') typerBetState.pointHandicap = null;
            else if (typeKey === 'set1Points') typerBetState.set1Points = null;
            else if (typeKey === 'deuce') typerBetState.deuce = null;
            else if (typeKey === 'blowout') typerBetState.blowout = null;
            else if (typeKey === 'mvpPick') typerBetState.mvpPick = null;
            else if (typeKey === 'awardDoubleCrown') typerBetState.awardDoubleCrown = null;
            else if (typeKey === 'awardDomination') typerBetState.awardDomination = null;
            else if (typeof typeKey === 'string' && typeKey.startsWith('special:')) {
                const mId = typeKey.slice(8);
                if (typerBetState.specials) delete typerBetState.specials[mId];
            }
            syncTyperBetUI();
        }

        function renderTyperSlip() {
            const items = getTyperBetItems(typerBetState);
            const preview = calculateTyperSlipPreview(items, typerSlipMode);
            const count = preview.count;
            const countWord = pluralizeTyperPl(count, 'typ', 'typy', 'typów');

            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            const isLocked = isMatchBettingLocked(currentMatch);

            // Wiadomość informacyjna (AKO Boost / Korelacja / Stawka Single)
            let boostInfoText = '';
            let boostInfoClass = '';
            if (count > 0) {
                if (typerSlipMode === 'ako') {
                    const parts = [];
                    if (preview.akoBoostApplied) {
                        parts.push(`🔥 AKO Boost +10% aktywny (baza ${preview.rawAko.toFixed(2)})`);
                        boostInfoClass = 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300';
                    } else {
                        const need = TYPER_AKO_BOOST_MIN_LEGS - count;
                        parts.push(`⚡ Dodaj jeszcze ${need} ${need === 1 ? 'typ' : 'typy'} po +10% AKO Boost`);
                        boostInfoClass = 'bg-amber-950/40 border-amber-500/30 text-amber-300';
                    }
                    if (preview.hasMvpCorrelation) {
                        parts.push('⚖️ Korelacja Mecz+MVP: ×0.90');
                    }
                    boostInfoText = parts.join(' • ');
                } else {
                    if (count === 1) {
                        boostInfoText = `💡 Przy 1 typie lepiej wybrać AKO (${preview.finalAko.toFixed(2)} pkt zamiast +${preview.singleMaxPayout.toFixed(2)} pkt)`;
                        boostInfoClass = 'bg-amber-950/40 border-amber-500/30 text-amber-300';
                    } else {
                        boostInfoText = '🛡️ Bilans Single: trafienie +(kurs − 1) • pudło −1.00 pkt (min. 0)';
                        boostInfoClass = 'bg-sky-950/50 border-sky-500/30 text-sky-300';
                    }
                }
            }

            // 1. KARTA KUPONU W TREŚCI STRONY (#typerLiveCouponSection)
            const liveSection = document.getElementById('typerLiveCouponSection');
            if (liveSection) {
                liveSection.classList.toggle('hidden', count === 0 || isLocked);
            }

            const liveTitle = document.getElementById('liveCouponTitle');
            const liveList = document.getElementById('liveCouponItemsList');
            const liveBoostInfo = document.getElementById('liveCouponBoostInfo');
            const liveOddsLabel = document.getElementById('liveCouponOddsLabel');
            const liveOddsVal = document.getElementById('liveCouponOddsVal');
            const liveStatusBadge = document.getElementById('liveCouponStatusBadge');
            const liveSubmitBtn = document.getElementById('btnLiveSubmitSlip');

            if (liveTitle) liveTitle.innerText = `Twój Kupon (${count} ${countWord})`;
            if (liveBoostInfo) {
                if (boostInfoText) {
                    liveBoostInfo.innerText = boostInfoText;
                    liveBoostInfo.className = `text-[11px] font-bold px-3 py-1.5 rounded-xl border leading-snug ${boostInfoClass}`;
                    liveBoostInfo.classList.remove('hidden');
                } else {
                    liveBoostInfo.classList.add('hidden');
                }
            }
            const singleSign = preview.singleMaxPayout > 0 ? '+' : '';
            if (liveOddsLabel) {
                liveOddsLabel.innerText = typerSlipMode === 'ako'
                    ? (preview.akoBoostApplied ? 'WYGRANA AKO (+10% BOOST):' : 'KURS AKO (STAWKA 1.00 J.):')
                    : 'MAKS. ZYSK SINGLE (100% TRAFIEŃ):';
            }
            if (liveOddsVal) {
                liveOddsVal.innerText = typerSlipMode === 'ako'
                    ? `${preview.finalAko.toFixed(2)} pkt`
                    : `${singleSign}${preview.singleMaxPayout.toFixed(2)} pkt`;
            }
            if (liveStatusBadge) {
                if (count === 0) {
                    liveStatusBadge.innerText = 'Wybierz typy';
                    liveStatusBadge.className = 'text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 whitespace-nowrap';
                } else if (typerSlipMode === 'ako') {
                    liveStatusBadge.innerText = preview.akoBoostApplied ? '🔥 AKO +10%' : '⚡ AKO';
                    liveStatusBadge.className = preview.akoBoostApplied
                        ? 'text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap'
                        : 'text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 whitespace-nowrap';
                } else {
                    liveStatusBadge.innerText = '🛡️ Single';
                    liveStatusBadge.className = 'text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 whitespace-nowrap';
                }
            }
            if (liveSubmitBtn) {
                liveSubmitBtn.disabled = (count === 0);
                if (count === 0) {
                    liveSubmitBtn.innerHTML = `<span>Wybierz typy z rynków</span><span class="text-base leading-none">➔</span>`;
                } else if (typerSlipMode === 'ako') {
                    liveSubmitBtn.innerHTML = `<span>Postaw AKO (${preview.finalAko.toFixed(2)} pkt)</span><span class="text-base leading-none">➔</span>`;
                } else {
                    liveSubmitBtn.innerHTML = `<span>Postaw Single (maks. ${singleSign}${preview.singleMaxPayout.toFixed(2)} pkt)</span><span class="text-base leading-none">➔</span>`;
                }
            }
            const slipItemsMarkup = items.map(it => `
                <div class="flex items-center justify-between gap-2 themed-slip-item p-2.5 px-3 rounded-2xl border bg-slate-950/70 border-slate-800/80 transition shadow-sm">
                    <div class="flex items-center gap-2 min-w-0">
                        <button type="button" onclick="removeTyperItem(${toInlineArgument(it.key)})" aria-label="Usuń ten typ z kuponu" class="w-9 h-9 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-400 hover:text-white font-black text-xs flex items-center justify-center shrink-0 border border-rose-800/40 transition active:scale-90 cursor-pointer" title="Usuń ten typ">✕</button>
                        <span class="font-bold text-xs text-white whitespace-normal break-words leading-tight">${escapeHtml(it.label)}</span>
                    </div>
                    <span class="font-mono text-amber-400 font-black text-xs shrink-0 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 whitespace-nowrap">${it.isSuperkurs ? '🔥 ' : ''}${Number(it.odds).toFixed(2)}</span>
                </div>
            `).join('');

            if (liveList && count > 0) {
                liveList.innerHTML = slipItemsMarkup;
            }

            // 2. PŁYWAJĄCY MINI-SLIP & ROZWIJANA SZUFLADA (Tylko gdy aktywna zakładka Typer -> Typowanie!)
            const miniSlip = document.getElementById('stickyMiniSlip');
            const drawer = document.getElementById('fullSlipDrawer');
            const backdrop = document.getElementById('typerDrawerBackdrop');
            const hasSquadsNow = Boolean((currentMatch?.teams?.dark || []).filter(Boolean).length > 0 && (currentMatch?.teams?.light || []).filter(Boolean).length > 0);
            const voterNow = loggedPlayer || typerSelectedVoter || '';
            const hasActiveBetNotEditing = Boolean(voterNow && currentMatch?.predictions?.[voterNow] && !typerIsChanging);
            const shouldShowBar = (count > 0 && hasSquadsNow && !isLocked && !hasActiveBetNotEditing && currentActiveTab === 'typer' && currentTyperSubtab === 'bet');

            if (!shouldShowBar) {
                if (miniSlip) miniSlip.classList.add('hidden', 'translate-y-36');
                if (count === 0 || isLocked || !hasSquadsNow || hasActiveBetNotEditing || currentActiveTab !== 'typer') {
                    if (drawer) drawer.classList.add('translate-y-full', 'hidden');
                    if (backdrop) backdrop.classList.add('opacity-0', 'hidden', 'pointer-events-none');
                    typerIsDrawerOpen = false;
                }
                return;
            }

            if (miniSlip) miniSlip.classList.remove('hidden', 'translate-y-36');

            const miniCountText = document.getElementById('miniCountText');
            const miniOddsText = document.getElementById('miniOddsText');
            const miniBoostBadge = document.getElementById('miniBoostBadge');
            if (miniCountText) miniCountText.innerText = `Kupon (${count})`;
            if (miniBoostBadge) miniBoostBadge.classList.toggle('hidden', !preview.akoBoostApplied);
            if (miniOddsText) {
                miniOddsText.innerText = typerSlipMode === 'ako'
                    ? `AKO: ${preview.finalAko.toFixed(2)} pkt`
                    : `Single: ${singleSign}${preview.singleMaxPayout.toFixed(2)} pkt`;
            }

            // 3. SZUFLADA (Bottom Sheet)
            const drawerTitle = document.getElementById('drawerTitle');
            const drawerBoostInfo = document.getElementById('drawerBoostInfo');
            const drawerOddsLabel = document.getElementById('drawerOddsLabel');
            const drawerOddsVal = document.getElementById('drawerOddsVal');
            const drawerListEl = document.getElementById('drawerItemsList');
            const drawerStatusBadge = document.getElementById('drawerStatusBadge');

            if (drawerTitle) drawerTitle.innerText = `Twój Kupon (${count} ${countWord})`;
            if (drawerBoostInfo) {
                if (boostInfoText) {
                    drawerBoostInfo.innerText = boostInfoText;
                    drawerBoostInfo.className = `text-[11px] font-bold px-3 py-1.5 rounded-xl border leading-snug ${boostInfoClass}`;
                    drawerBoostInfo.classList.remove('hidden');
                } else {
                    drawerBoostInfo.classList.add('hidden');
                }
            }
            if (drawerOddsLabel) {
                drawerOddsLabel.innerText = typerSlipMode === 'ako'
                    ? (preview.akoBoostApplied ? 'WYGRANA AKO (+10% BOOST):' : 'KURS AKO (STAWKA 1.00 J.):')
                    : 'MAKS. ZYSK SINGLE (100% TRAFIEŃ):';
            }
            if (drawerOddsVal) {
                drawerOddsVal.innerText = typerSlipMode === 'ako'
                    ? `${preview.finalAko.toFixed(2)} pkt`
                    : `${singleSign}${preview.singleMaxPayout.toFixed(2)} pkt`;
            }
            if (drawerStatusBadge) {
                if (typerSlipMode === 'ako') {
                    drawerStatusBadge.innerText = preview.akoBoostApplied ? '🔥 AKO +10%' : '⚡ AKO';
                    drawerStatusBadge.className = preview.akoBoostApplied
                        ? 'text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap'
                        : 'text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 whitespace-nowrap';
                } else {
                    drawerStatusBadge.innerText = '🛡️ Single';
                    drawerStatusBadge.className = 'text-[10px] font-black px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 whitespace-nowrap';
                }
            }
            if (drawerListEl) {
                drawerListEl.innerHTML = slipItemsMarkup;
            }
            if (hasSquadsNow && !isLocked && !hasActiveBetNotEditing) {
                saveTyperDraftToStorage();
            }
        }

        function onTyperVoterChanged(voterName) {
            typerSelectedVoter = voterName;
            if (voterName) {
                try { localStorage.setItem('siatka_typer_voter', voterName); } catch(e) {}
            } else {
                try { localStorage.removeItem('siatka_typer_voter'); } catch(e) {}
            }
            renderTyperTab();
        }

        function verifyTyperGuestPinIfNeeded(voter) {
            if (!voter) return false;
            if (loggedPlayer && loggedPlayer === voter) return true;
            if (isAdmin) return true;
            const pinHash = AppState.player_pins?.[voter];
            if (!pinHash) return true;
            const pinEl = document.getElementById('typerGuestPinInput');
            const pinVal = pinEl?.value?.trim() || '';
            if (!pinVal) {
                setInlineAuthError('typerGuestPinError', `Profil ${voter} ma PIN — wpisz 4–6 cyfr powyżej.`);
                showToast(`🔐 Profil ${voter} wymaga kodu PIN!`);
                if (typerIsDrawerOpen) toggleTyperSlipDrawer(false);
                pinEl?.scrollIntoView({ behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto', block: 'center' });
                setTimeout(() => pinEl?.focus(), 180);
                return false;
            }
            const usedOwnPin = verifyPin(pinVal, pinHash);
            const usedAdminPin = !usedOwnPin && verifyAdminPin(pinVal);
            if (!usedOwnPin && !usedAdminPin) {
                setInlineAuthError('typerGuestPinError', `Nieprawidłowy kod PIN dla gracza ${voter}.`);
                showToast(`🔒 Nieprawidłowy kod PIN dla ${voter}!`);
                if (typerIsDrawerOpen) toggleTyperSlipDrawer(false);
                pinEl?.scrollIntoView({ behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto', block: 'center' });
                setTimeout(() => pinEl?.focus(), 180);
                return false;
            }
            setInlineAuthError('typerGuestPinError', '');
            if (usedOwnPin) {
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
            return true;
        }

        function unlockTyperGuestWithPin() {
            const voter = loggedPlayer || typerSelectedVoter;
            if (!voter) {
                showToast('Wybierz swoje nazwisko z listy.');
                return;
            }
            if (verifyTyperGuestPinIfNeeded(voter)) {
                showToast(loggedPlayer === voter
                    ? `Zalogowano jako ${voter}! 🔓`
                    : `Autoryzowano jednorazowo (PIN Organizatora) 🔓`);
                renderTyperTab();
            }
        }

        function startTyperChange() {
            const voterCheck = loggedPlayer || typerSelectedVoter;
            if (!voterCheck) {
                showToast("Wybierz swoje nazwisko lub zaloguj się!");
                return;
            }
            if (!verifyTyperGuestPinIfNeeded(voterCheck)) return;
            typerIsChanging = true;
            const monthData = AppState.months[AppState.currentMonth];
            const currentMatch = monthData?.matches[AppState.currentMatchIndex];
            const voter = loggedPlayer || typerSelectedVoter;
            const userBet = (voter && currentMatch?.predictions && currentMatch.predictions[voter]) || null;

            if (!currentRenderedTyperMarkets && currentMatch) {
                currentRenderedTyperMarkets = getMatchTyperMarkets(currentMatch);
            }
            const darkListForEdit = (currentMatch?.teams?.dark || []).filter(Boolean);
            const lightListForEdit = (currentMatch?.teams?.light || []).filter(Boolean);

            typerBetState = createEmptyTyperBetState();
            if (userBet) {
                typerSlipMode = userBet.mode === 'single' ? 'single' : 'ako';
                if (Array.isArray(userBet.items)) {
                    userBet.items.forEach(rawIt => {
                        const it = { ...rawIt };
                        const t = it.type || '';
                        const lbl = String(it.label || '');
                        if (t === 'winner' || t === 'score' || t === 'set_handicap') {
                            const inferredTeam = it.team || (t === 'score'
                                ? (['3:0', '3:1', '3:2'].includes(it.id) ? 'dark' : 'light')
                                : (t === 'winner' ? it.id : null));
                            typerBetState.matchPick = { ...it, team: inferredTeam, cat: 'match' };
                            typerMarket1Tab = t;
                        } else if (t === 'set1' || (!t && lbl.startsWith('1. Set'))) {
                            typerBetState.set1 = { ...it, type: 'set1', cat: 'match' };
                        } else if (t === 'after_2_sets') {
                            typerBetState.after2Sets = { ...it, cat: 'match' };
                        } else if (t === 'both_win_set' || t === 'tiebreak' || (!t && lbl.startsWith('Tie-break'))) {
                            typerBetState.setCount = { ...it, type: t || 'tiebreak', cat: 'match' };
                        } else if (t === 'total_points') {
                            let matchedTier = ['low', 'main', 'high'].includes(it.tier) ? it.tier : 'main';
                            const alt = currentRenderedTyperMarkets?.marketOdds?.totalPoints?.altLines;
                            if (alt && it.line !== undefined) {
                                const ln = Number(it.line);
                                if (alt.low && Math.abs(Number(alt.low.line) - ln) < 0.01) matchedTier = 'low';
                                else if (alt.high && Math.abs(Number(alt.high.line) - ln) < 0.01) matchedTier = 'high';
                                else matchedTier = 'main';
                            }
                            typerTotalPointsTier = matchedTier;
                            typerBetState.totalPoints = { ...it, tier: matchedTier, cat: 'points' };
                        } else if (t === 'team_points') {
                            const tpTeam = it.team || (String(it.id || '').startsWith('light') ? 'light' : 'dark');
                            const tpSide = it.side || (String(it.id || '').endsWith('over') ? 'over' : 'under');
                            typerTeamPointsTab = tpTeam;
                            typerBetState.teamPoints = { ...it, team: tpTeam, side: tpSide, id: `${tpTeam}_${tpSide}`, cat: 'points' };
                        } else if (t === 'point_handicap') {
                            typerBetState.pointHandicap = { ...it, cat: 'points' };
                        } else if (t === 'set1_points') {
                            typerBetState.set1Points = { ...it, cat: 'points' };
                        } else if (t === 'deuce' || (!t && lbl.startsWith('Przewagi'))) {
                            typerBetState.deuce = { ...it, type: 'deuce', cat: 'points' };
                        } else if (t === 'blowout') {
                            typerBetState.blowout = { ...it, cat: 'points' };
                        } else if (t === 'mvp' || t === 'mvp_team' || (!t && lbl.startsWith('MVP'))) {
                            const inferredType = t || 'mvp';
                            const inferredTeam = it.team || (inferredType === 'mvp'
                                ? (darkListForEdit.includes(it.id) ? 'dark' : (lightListForEdit.includes(it.id) ? 'light' : null))
                                : it.id);
                            typerBetState.mvpPick = { ...it, type: inferredType, team: inferredTeam, cat: 'mvp' };
                        } else if (t === 'award_double_crown') {
                            typerBetState.awardDoubleCrown = { ...it, cat: 'mvp' };
                        } else if (t === 'award_team_domination') {
                            typerBetState.awardDomination = { ...it, cat: 'mvp' };
                        } else if (t === 'special' || it.marketId) {
                            const mId = it.marketId || 'spec_legacy';
                            // Przy edycji przywracamy tylko smaczki pasujące do bieżącej oferty meczu
                            const avail = currentRenderedTyperMarkets?.specialMarkets || [];
                            if (avail.some(m => m.id === mId)) {
                                typerBetState.specials[mId] = { ...it, type: 'special', marketId: mId, cat: 'special' };
                            }
                        }
                    });
                } else if (userBet.team) {
                    typerBetState.matchPick = {
                        type: 'winner',
                        id: userBet.team,
                        team: userBet.team,
                        label: userBet.team === 'dark' ? 'Zwycięzca: Ciemni' : 'Zwycięzca: Jaśni',
                        odds: Number(userBet.odds) || 1.85,
                        cat: 'match'
                    };
                    typerMarket1Tab = 'winner';
                }
            }

            enforceTyperAntiConflict();
            typerLastSyncedMatchId = `${AppState.currentMonth}_${AppState.currentMatchIndex}`;
            typerLastSyncedVoter = voter || '';
            renderTyperTab();
            const target = document.getElementById('typerOptionsSection');
            if (target) {
                target.scrollIntoView({ behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto', block: 'start' });
            }
        }

        function cancelTyperChange() {
            typerIsChanging = false;
            typerBetState = createEmptyTyperBetState();
            clearTyperDraftFromStorage();
            typerTotalPointsTier = 'main';
            typerTeamPointsTab = 'dark';
            renderTyperTab();
        }

        function submitTyperBet() {
            if (isTyperActionPending) return;
            const targetMonth = AppState.currentMonth;
            const targetMatchIdx = AppState.currentMatchIndex;
            const monthData = AppState.months[targetMonth];
            const currentMatch = monthData?.matches[targetMatchIdx];
            if (!currentMatch) {
                showToast("Brak wybranego meczu!");
                return;
            }

            if (isMatchBettingLocked(currentMatch)) {
                showToast(`⏰ Typowanie na ten mecz zostało zablokowane o ${getMatchBettingLockTimeLabel()}!`);
                renderTyperTab();
                return;
            }

            const voter = loggedPlayer || typerSelectedVoter;
            if (!voter) {
                showToast("Wybierz swoje nazwisko lub zaloguj się przed zapisaniem kuponu!");
                return;
            }
            if (!verifyTyperGuestPinIfNeeded(voter)) return;
            try { localStorage.setItem('siatka_typer_voter', voter); } catch(e) {}

            enforceTyperAntiConflict();
            const items = getTyperBetItems(typerBetState).map(it => {
                const copy = { ...it };
                delete copy.key;
                return copy;
            });

            if (items.length === 0) {
                showToast("Wybierz przynajmniej jedno zdarzenie do kuponu!");
                return;
            }

            const canUseCloudTx = Boolean(db && isOnlineSync && hasLoadedRemoteState && typeof atomicStateTransaction === 'function');
            if (db && !canUseCloudTx) {
                showToast("Brak połączenia z bazą — poczekaj na diodę LIVE i spróbuj ponownie.");
                return;
            }

            const isModifying = Boolean(currentMatch.predictions && currentMatch.predictions[voter]);
            const preview = calculateTyperSlipPreview(items, typerSlipMode);
            const finalPayout = (typerSlipMode === 'ako') ? preview.finalAko : preview.singleMaxPayout;

            // Zamrożenie pełnego snapshotu kursów przy pierwszym kuponie na mecz
            const snapshot = (typeof freezeMatchTyperSnapshot === 'function')
                ? freezeMatchTyperSnapshot(currentMatch)
                : null;
            const frozenOdds = snapshot?.odds || currentMatch.odds || ((typeof getMatchOdds === 'function') ? getMatchOdds(currentMatch) : null);

            // Zapis team/sets wyłącznie gdy kupon faktycznie zawiera typ na zwycięzcę/wynik
            const winnerTeam = getMatchPickWinnerTeamFromItem(typerBetState.matchPick);
            const exactScoreStr = (typerBetState.matchPick?.type === 'score') ? typerBetState.matchPick.id : null;

            const newPrediction = stripUndefinedForFirebase({
                version: TYPER_V2_VERSION,
                scoringModel: typerSlipMode === 'single' ? 'net_balance_v2' : 'ako_v2',
                mode: typerSlipMode,
                stake: typerSlipMode === 'single' ? items.length : 1.00,
                items: items,
                rawAkoOdds: preview.rawAko,
                akoBoostApplied: preview.akoBoostApplied,
                correlationFactor: preview.correlationMult,
                totalOdds: Number(finalPayout.toFixed(2)),
                odds: Number(finalPayout.toFixed(2)),
                team: winnerTeam,
                sets: exactScoreStr,
                timestamp: getAuthoritativeNow().toISOString()
            });

            const modeLabel = typerSlipMode === 'ako'
                ? (preview.akoBoostApplied ? '🔥 AKO +10%' : '⚡ Tasiemkę AKO')
                : '🛡️ Kupon Single';
            const itemsCountLabel = `${items.length} ${pluralizeTyperPl(items.length, 'typ', 'typy', 'typów')}`;
            const payoutToastStr = typerSlipMode === 'single'
                ? `maks. ${finalPayout > 0 ? '+' : ''}${finalPayout.toFixed(2)} pkt`
                : `${finalPayout.toFixed(2)} pkt`;
            const finishUi = () => {
                typerIsChanging = false;
                typerBetState = createEmptyTyperBetState();
                clearTyperDraftFromStorage();
                typerTotalPointsTier = 'main';
                typerTeamPointsTab = 'dark';
                if (typerIsDrawerOpen) toggleTyperSlipDrawer(false);
                if (typeof markAllTabsDirty === 'function') markAllTabsDirty('typer');
                renderTyperTab();
                if (isModifying) {
                    showToast(`🎯 Zaktualizowano kupon (${itemsCountLabel}, ${payoutToastStr})!`, { type: 'success' });
                } else {
                    showToast(`🎯 Postawiono ${modeLabel} dla ${voter} (${itemsCountLabel}, ${payoutToastStr})!`, { type: 'success' });
                }
            };

            const setTyperSubmitButtonsBusy = (busy) => {
                ['#btnLiveSubmitSlip', '#miniSlipSubmitBtn', '#drawerSlipSubmitBtn'].forEach(sel => {
                    if (typeof setButtonLoadingState === 'function') {
                        setButtonLoadingState(sel, busy, '⏳ Zapisywanie...');
                    }
                });
            };

            if (canUseCloudTx) {
                const snapSafe = snapshot ? stripUndefinedForFirebase(snapshot) : null;
                const oddsSafe = frozenOdds ? stripUndefinedForFirebase(frozenOdds) : null;
                const expectedTeamsSig = currentRenderedTyperMarkets?.teamsSig || getMatchTeamsSignature(currentMatch, true);
                let betRejectedLocked = false;
                let betRejectedTeamsChanged = false;
                isTyperActionPending = true;
                setTyperSubmitButtonsBusy(true);
                atomicStateTransaction((remoteState) => {
                    betRejectedLocked = false;
                    betRejectedTeamsChanged = false;
                    const m = remoteState.months?.[targetMonth]?.matches?.[targetMatchIdx];
                    if (!m) return false;
                    if (isMatchBettingLocked(m)) {
                        betRejectedLocked = true;
                        return false;
                    }
                    const remoteTeamsSig = getMatchTeamsSignature(m, true);
                    if (expectedTeamsSig && remoteTeamsSig !== expectedTeamsSig) {
                        betRejectedTeamsChanged = true;
                        return false;
                    }
                    if (!m.predictions || typeof m.predictions !== 'object') m.predictions = {};
                    const remoteHasPreds = Boolean(m.predictions && Object.keys(m.predictions).length > 0);
                    const remoteSnapValid = doesSnapshotMatchCurrentTeams(m, m.typerSnapshot);
                    if (snapSafe && (!m.typerSnapshot || !remoteSnapValid || (!remoteHasPreds && m.typerSnapshot.schema !== snapSafe.schema))) {
                        m.typerSnapshot = snapSafe;
                        if (Array.isArray(snapSafe.specialMarkets) && snapSafe.specialMarkets.length > 0) {
                            m.specialMarkets = snapSafe.specialMarkets;
                        }
                    }
                    if (oddsSafe && (!m.odds || !remoteHasPreds || !remoteSnapValid)) m.odds = oddsSafe;
                    m.predictions[voter] = newPrediction;
                    return remoteState;
                }, (success) => {
                    isTyperActionPending = false;
                    setTyperSubmitButtonsBusy(false);
                    if (success) {
                        finishUi();
                    } else if (betRejectedLocked) {
                        typerIsChanging = false;
                        clearTyperDraftFromStorage();
                        if (typerIsDrawerOpen) toggleTyperSlipDrawer(false);
                        renderTyperTab();
                        showToast(`⏰ Typowanie na ten mecz zostało już zablokowane (${getMatchBettingLockTimeLabel()})!`, { type: 'warning' });
                    } else if (betRejectedTeamsChanged) {
                        typerIsChanging = false;
                        typerBetState = createEmptyTyperBetState();
                        clearTyperDraftFromStorage();
                        if (typerIsDrawerOpen) toggleTyperSlipDrawer(false);
                        renderTyperTab();
                        showToast("Składy właśnie się zmieniły — kursy zostały odświeżone! Wybierz typy ponownie 🔄", { type: 'warning' });
                    } else {
                        showToast("Nie udało się zapisać kuponu w chmurze. Sprawdź połączenie i spróbuj ponownie.", { type: 'error' });
                    }
                });
            } else if (!db) {
                if (!currentMatch.predictions) currentMatch.predictions = {};
                currentMatch.predictions[voter] = newPrediction;
                syncState();
                finishUi();
            }
        }

        async function removeTyperBet(playerName) {
            if (isTyperActionPending) return;
            const targetMonth = AppState.currentMonth;
            const targetMatchIdx = AppState.currentMatchIndex;
            const monthData = AppState.months[targetMonth];
            const currentMatch = monthData?.matches[targetMatchIdx];
            if (!currentMatch || !currentMatch.predictions || !currentMatch.predictions[playerName]) return;

            if (isMatchBettingLocked(currentMatch)) {
                showToast(`⏰ Nie można wycofać kuponu — typowanie zamknięte o ${getMatchBettingLockTimeLabel()}.`, { type: 'warning' });
                renderTyperTab();
                return;
            }
            const canUseCloudTx = Boolean(db && isOnlineSync && hasLoadedRemoteState && typeof atomicStateTransaction === 'function');
            if (db && !canUseCloudTx) {
                showToast(navigator.onLine === false
                    ? "Brak internetu — nie można wycofać kuponu."
                    : "Brak połączenia z bazą — poczekaj na diodę LIVE i spróbuj ponownie.", { type: 'error' });
                return;
            }
            if (!verifyTyperGuestPinIfNeeded(playerName)) return;
            const confirmed = await showConfirmModal({
                title: 'Wycofaj kupon',
                message: `Czy na pewno wycofać kupon gracza ${playerName} na ten mecz?`,
                confirmText: 'Wycofaj',
                danger: true
            });
            if (!confirmed) return;

            const finishRemove = () => {
                typerIsChanging = false;
                typerBetState = createEmptyTyperBetState();
                clearTyperDraftFromStorage();
                if (typeof markAllTabsDirty === 'function') markAllTabsDirty('typer');
                renderTyperTab();
                showToast(`Wycofano kupon dla ${playerName}.`, { type: 'info' });
            };

            if (canUseCloudTx) {
                let removeRejectedLocked = false;
                isTyperActionPending = true;
                atomicStateTransaction((remoteState) => {
                    removeRejectedLocked = false;
                    const m = remoteState.months?.[targetMonth]?.matches?.[targetMatchIdx];
                    if (!m || !m.predictions) return false;
                    if (isMatchBettingLocked(m)) {
                        removeRejectedLocked = true;
                        return false;
                    }
                    delete m.predictions[playerName];
                    if (Object.keys(m.predictions).length === 0 && typeof invalidateMatchPreLockOddsCache === 'function') {
                        invalidateMatchPreLockOddsCache(m);
                    }
                    return remoteState;
                }, (success) => {
                    isTyperActionPending = false;
                    if (success) {
                        finishRemove();
                    } else if (removeRejectedLocked) {
                        renderTyperTab();
                        showToast(`⏰ Nie można wycofać kuponu — typowanie zamknięte o ${getMatchBettingLockTimeLabel()}.`);
                    } else {
                        showToast("Nie udało się wycofać kuponu w chmurze. Sprawdź połączenie i spróbuj ponownie.");
                    }
                });
            } else if (!db) {
                delete currentMatch.predictions[playerName];
                if (Object.keys(currentMatch.predictions).length === 0 && typeof invalidateMatchPreLockOddsCache === 'function') {
                    invalidateMatchPreLockOddsCache(currentMatch);
                }
                syncState();
                finishRemove();
            }
        }

        // ================= JEDNOLITY SILNIK ROZLICZEŃ TYPER 2.0 (100% KOMPATYBILNOŚĆ WSTECZNA) =================
        function isSetDeuceScore(s, idx) {
            if (!s) return false;
            const hi = Math.max(Number(s.scoreA) || 0, Number(s.scoreB) || 0);
            const lo = Math.min(Number(s.scoreA) || 0, Number(s.scoreB) || 0);
            if (idx === 4) {
                // Tie-break do 15 (16:14+) lub rzadki 5. set do 25 (26:24+)
                return (hi > 15 && lo >= 14 && (hi <= 24 || lo >= 24 || (hi - lo) === 2));
            }
            return hi > 25;
        }

        function getMatchSettlementContext(match) {
            const outcome = parseMatchOutcome(match?.score);
            const setsList = (match?.score && typeof parseExistingScoreString === 'function')
                ? parseExistingScoreString(match.score)
                : [];
            const set1Winner = setsList.length > 0
                ? (setsList[0].scoreA > setsList[0].scoreB ? 'dark' : (setsList[0].scoreB > setsList[0].scoreA ? 'light' : null))
                : null;

            let darkPoints = 0;
            let lightPoints = 0;
            setsList.forEach(s => {
                darkPoints += Number(s.scoreA) || 0;
                lightPoints += Number(s.scoreB) || 0;
            });
            const totalPoints = darkPoints + lightPoints;
            const set1TotalPoints = setsList.length > 0 ? ((Number(setsList[0].scoreA) || 0) + (Number(setsList[0].scoreB) || 0)) : 0;

            const hasTieBreak = Boolean(outcome && ((outcome.sDark + outcome.sLight >= 5) || setsList.length >= 5));
            const bothWonSet = Boolean(outcome && outcome.sDark >= 1 && outcome.sLight >= 1);
            const hasDeuce = setsList.some((s, idx) => isSetDeuceScore(s, idx));
            const hasBlowout = setsList.some(s => Math.abs((Number(s.scoreA) || 0) - (Number(s.scoreB) || 0)) >= 8);
            const isComeback = Boolean(set1Winner && outcome && outcome.winner && set1Winner !== outcome.winner);

            const mvpFinished = Boolean(match && typeof isMvpVotingFinished === 'function' && isMvpVotingFinished(match));
            const mvpWinners = (mvpFinished && typeof getMatchMvpWinners === 'function') ? getMatchMvpWinners(match) : [];

            const mvpTallyInfo = (mvpFinished && typeof getMatchMvpTally === 'function')
                ? getMatchMvpTally(match)
                : { tally: {}, totalVotes: 0, maxVotes: 0 };
            const mvpVoteCounts = mvpTallyInfo.tally || {};
            const totalMvpVotes = mvpTallyInfo.totalVotes || 0;
            const maxMvpVotes = mvpTallyInfo.maxVotes || 0;

            const specialAwards = (mvpFinished && typeof getMatchSpecialAwardWinners === 'function')
                ? getMatchSpecialAwardWinners(match)
                : { block: { winners: [], maxVotes: 0 }, spike: { winners: [], maxVotes: 0 }, defense: { winners: [], maxVotes: 0 }, serve: { winners: [], maxVotes: 0 } };
            const hasAnySpecialAwardVotes = ['block', 'spike', 'defense', 'serve'].some(cat => (specialAwards?.[cat]?.maxVotes || 0) > 0);

            const darkPlayers = (match?.teams?.dark || []).filter(Boolean);
            const lightPlayers = (match?.teams?.light || []).filter(Boolean);

            return {
                outcome,
                setsList,
                set1Winner,
                darkPoints,
                lightPoints,
                totalPoints,
                set1TotalPoints,
                hasTieBreak,
                bothWonSet,
                hasDeuce,
                hasBlowout,
                isComeback,
                mvpFinished,
                mvpWinners,
                mvpVoteCounts,
                totalMvpVotes,
                maxMvpVotes,
                specialAwards,
                hasAnySpecialAwardVotes,
                darkPlayers,
                lightPlayers
            };
        }

        function evaluateTyperItem(item, match, ctx) {
            const odds = Number(item?.odds) || 1.0;
            const makeRes = (status, effectiveOdds = odds, isExactScoreHit = false) => ({
                item,
                status, // 'won' | 'lost' | 'pending' | 'push'
                effectiveOdds: status === 'push' ? 1.00 : effectiveOdds,
                isExactScoreHit
            });

            if (!item || !ctx || !ctx.outcome || !ctx.outcome.winner) {
                return makeRes('pending', odds);
            }

            const outcome = ctx.outcome;
            const t = item.type || '';
            const lbl = String(item.label || '');

            // 1. Zwycięzca (1/2)
            if (t === 'winner') {
                const pickTeam = item.team || item.id;
                return makeRes(pickTeam === outcome.winner ? 'won' : 'lost');
            }

            // 2. Dokładny wynik
            if (t === 'score') {
                const hit = (item.id === outcome.setsStr);
                return makeRes(hit ? 'won' : 'lost', odds, hit);
            }

            // 3. Handicap setowy
            if (t === 'set_handicap') {
                const diff = (item.team === 'dark') ? (outcome.sDark - outcome.sLight) : (outcome.sLight - outcome.sDark);
                const hit = (diff + Number(item.line)) > 0;
                return makeRes(hit ? 'won' : 'lost');
            }

            // 4. 1. Set (v2 + legacy v1)
            if (t === 'set1' || (!t && lbl.startsWith('1. Set'))) {
                const pickTeam = item.team || item.id;
                if (ctx.set1Winner) {
                    return makeRes(pickTeam === ctx.set1Winner ? 'won' : 'lost');
                }
                if (outcome.sDark === 3 && outcome.sLight === 0) {
                    return makeRes(pickTeam === 'dark' ? 'won' : 'lost');
                }
                if (outcome.sLight === 3 && outcome.sDark === 0) {
                    return makeRes(pickTeam === 'light' ? 'won' : 'lost');
                }
                // Brak rozbicia na sety: legacy v1 spadał do zwycięzcy, v2 daje uczciwy zwrot 1.00
                if (!t) return makeRes(pickTeam === outcome.winner ? 'won' : 'lost');
                return makeRes('push', 1.00);
            }

            // 4B. Stan po 2 setach (1:1 Remis vs 2:0 Prowadzenie)
            if (t === 'after_2_sets') {
                if (ctx.setsList.length < 2) return makeRes('push', 1.00);
                const s1 = ctx.setsList[0];
                const s2 = ctx.setsList[1];
                const w1 = s1.scoreA > s1.scoreB ? 'dark' : (s1.scoreB > s1.scoreA ? 'light' : null);
                const w2 = s2.scoreA > s2.scoreB ? 'dark' : (s2.scoreB > s2.scoreA ? 'light' : null);
                if (!w1 || !w2) return makeRes('push', 1.00);
                const isDraw11 = (w1 !== w2);
                const hit = (item.id === '1:1') === isDraw11;
                return makeRes(hit ? 'won' : 'lost');
            }

            // 5. Obie wygrają seta (Powyżej 3.5 seta)
            if (t === 'both_win_set') {
                const hit = (item.id === 'yes') === ctx.bothWonSet;
                return makeRes(hit ? 'won' : 'lost');
            }

            // 6. Tie-break (v2 + legacy v1)
            if (t === 'tiebreak' || (!t && lbl.startsWith('Tie-break'))) {
                const hit = (item.id === (ctx.hasTieBreak ? 'yes' : 'no'));
                return makeRes(hit ? 'won' : 'lost');
            }

            // 7. Suma małych punktów w meczu
            if (t === 'total_points') {
                if (ctx.setsList.length === 0) return makeRes('push', 1.00);
                const line = Number(item.line);
                if (isNaN(line) || ctx.totalPoints === line) return makeRes('push', 1.00);
                const hit = (item.id === 'over') ? (ctx.totalPoints > line) : (ctx.totalPoints < line);
                return makeRes(hit ? 'won' : 'lost');
            }

            // 7B. Małe punkty drużyny (Team Total U/O)
            if (t === 'team_points') {
                if (ctx.setsList.length === 0) return makeRes('push', 1.00);
                const team = item.team || (String(item.id || '').startsWith('light') ? 'light' : 'dark');
                const side = item.side || (String(item.id || '').endsWith('over') ? 'over' : 'under');
                const pts = team === 'dark' ? ctx.darkPoints : ctx.lightPoints;
                const line = Number(item.line);
                if (isNaN(line) || pts === line) return makeRes('push', 1.00);
                const hit = (side === 'over') ? (pts > line) : (pts < line);
                return makeRes(hit ? 'won' : 'lost');
            }

            // 8. Handicap małych punktów
            if (t === 'point_handicap') {
                if (ctx.setsList.length === 0) return makeRes('push', 1.00);
                const diff = (item.team === 'dark') ? (ctx.darkPoints - ctx.lightPoints) : (ctx.lightPoints - ctx.darkPoints);
                const adj = diff + Number(item.line);
                if (adj === 0) return makeRes('push', 1.00);
                return makeRes(adj > 0 ? 'won' : 'lost');
            }

            // 9. 1. Set — suma punktów
            if (t === 'set1_points') {
                if (ctx.setsList.length === 0) return makeRes('push', 1.00);
                const line = Number(item.line);
                if (ctx.set1TotalPoints === line) return makeRes('push', 1.00);
                const hit = (item.id === 'over') ? (ctx.set1TotalPoints > line) : (ctx.set1TotalPoints < line);
                return makeRes(hit ? 'won' : 'lost');
            }

            // 10. Gra na przewagi (v2 + legacy v1)
            if (t === 'deuce' || (!t && lbl.startsWith('Przewagi'))) {
                if (ctx.setsList.length === 0 && t === 'deuce') return makeRes('push', 1.00);
                const hit = (item.id === (ctx.hasDeuce ? 'yes' : 'no'));
                return makeRes(hit ? 'won' : 'lost');
            }

            // 11. Pogrom w secie (różnica >= 8 pkt)
            if (t === 'blowout') {
                if (ctx.setsList.length === 0) return makeRes('push', 1.00);
                const hit = (item.id === (ctx.hasBlowout ? 'yes' : 'no'));
                return makeRes(hit ? 'won' : 'lost');
            }

            // 12. MVP — konkretny gracz (v2 + legacy v1, dwuetapowe rozliczanie!)
            if (t === 'mvp' || (!t && lbl.startsWith('MVP'))) {
                if (!ctx.mvpFinished) return makeRes('pending');
                if (ctx.mvpWinners.length === 0) return makeRes('push', 1.00);
                return makeRes(ctx.mvpWinners.includes(item.id) ? 'won' : 'lost');
            }

            // 13. Drużyna MVP
            if (t === 'mvp_team') {
                if (!ctx.mvpFinished) return makeRes('pending');
                if (ctx.mvpWinners.length === 0) return makeRes('push', 1.00);
                const hasDarkMvp = ctx.mvpWinners.some(p => ctx.darkPlayers.includes(p));
                const hasLightMvp = ctx.mvpWinners.some(p => ctx.lightPlayers.includes(p));
                if ((hasDarkMvp && hasLightMvp) || (!hasDarkMvp && !hasLightMvp)) return makeRes('push', 1.00);
                const mvpTeam = hasDarkMvp ? 'dark' : 'light';
                return makeRes((item.team || item.id) === mvpTeam ? 'won' : 'lost');
            }

            // 14. Podwójna Korona (MVP + min. 1 wyróżnienie za akcję)
            if (t === 'award_double_crown') {
                if (!ctx.mvpFinished) return makeRes('pending');
                if (!ctx.hasAnySpecialAwardVotes || ctx.mvpWinners.length === 0) return makeRes('push', 1.00);
                const awardWinnersSet = new Set();
                ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                    (ctx.specialAwards?.[cat]?.winners || []).forEach(w => awardWinnersSet.add(w));
                });
                const doubleHit = ctx.mvpWinners.some(p => awardWinnersSet.has(p));
                return makeRes((item.id === 'yes') === doubleHit ? 'won' : 'lost');
            }

            // 15. Dominacja wyróżnień (Ciemni / Remis / Jaśni)
            if (t === 'award_team_domination') {
                if (!ctx.mvpFinished) return makeRes('pending');
                if (!ctx.hasAnySpecialAwardVotes) return makeRes('push', 1.00);
                let darkAwards = 0;
                let lightAwards = 0;
                ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                    const ws = ctx.specialAwards?.[cat]?.winners || [];
                    if (ws.length === 0) return;
                    const dCnt = ws.filter(p => ctx.darkPlayers.includes(p)).length;
                    const lCnt = ws.filter(p => ctx.lightPlayers.includes(p)).length;
                    if (dCnt > 0 && lCnt === 0) darkAwards += 1;
                    else if (lCnt > 0 && dCnt === 0) lightAwards += 1;
                    else if (dCnt > 0 && lCnt > 0) { darkAwards += 0.5; lightAwards += 0.5; }
                });
                if (darkAwards === 0 && lightAwards === 0) return makeRes('push', 1.00);
                const domWinner = darkAwards > lightAwards ? 'dark' : (lightAwards > darkAwards ? 'light' : 'draw');
                return makeRes(item.id === domWinner ? 'won' : 'lost');
            }

            // 16. Zdarzenia Specjalne / Smaczki (v2/v2.1 + 100% wsteczna kompatybilność v1!)
            if (t === 'special' || item.marketId || lbl.startsWith('🥊') || lbl.startsWith('🔥') || lbl.startsWith('👑') || lbl.startsWith('🔄') || lbl.startsWith('🤝') || lbl.startsWith('🔪') || lbl.startsWith('💣') || lbl.startsWith('🗳') || lbl.startsWith('🌈')) {
                const mId = item.marketId || '';

                // 16A. H2H Głosy MVP (remis = zwrot 1.00!)
                if (mId === 'spec_mvp_h2h' || item.specialType === 'mvp_votes_h2h') {
                    if (!ctx.mvpFinished) return makeRes('pending');
                    const vPick = ctx.mvpVoteCounts[item.pickPlayer] || 0;
                    const vOpp = ctx.mvpVoteCounts[item.oppPlayer] || 0;
                    if (vPick === vOpp) return makeRes('push', 1.00);
                    return makeRes(vPick > vOpp ? 'won' : 'lost');
                }

                // 16B. Test Złotego Duetu (ekipa duetu wygra min. 1 set różnicą >= 6 pkt)
                if (mId === 'spec_golden_duo' || item.specialType === 'golden_duo_margin') {
                    if (ctx.setsList.length === 0) return makeRes('push', 1.00);
                    const minMargin = Number(item.minMargin) || 6;
                    const duoHit = ctx.setsList.some(s => {
                        const diff = (item.duoTeam === 'dark') ? (s.scoreA - s.scoreB) : (s.scoreB - s.scoreA);
                        return diff >= minMargin;
                    });
                    return makeRes((item.choiceId === 'yes') === duoHit ? 'won' : 'lost');
                }

                // 16C. Łamak (Comeback meczu)
                if (mId === 'spec_comeback' || item.specialType === 'match_comeback') {
                    if (ctx.setsList.length === 0 || !ctx.set1Winner) return makeRes('push', 1.00);
                    return makeRes((item.choiceId === 'yes') === ctx.isComeback ? 'won' : 'lost');
                }

                // 16D. Nowy Król MVP (v2 + naprawiony Bug #2 również dla starych kuponów!)
                if (mId === 'spec_rookie_mvp' || item.specialType === 'rookie_mvp' || t === 'rookie_mvp' || (!mId && lbl.includes('👑'))) {
                    if (!ctx.mvpFinished) return makeRes('pending');
                    if (ctx.mvpWinners.length === 0) return makeRes('push', 1.00);
                    const anyRookieWon = ctx.mvpWinners.some(p => getPlayerSeasonMvpCount(p, match, true) === 0);
                    return makeRes((item.choiceId === 'yes') === anyRookieWon ? 'won' : 'lost');
                }

                // 16E. Seria w 1. Secie
                if (mId === 'spec_streak_set1' || item.specialType === 'streak_set1') {
                    if (!ctx.set1Winner) return makeRes('push', 1.00);
                    const hit = (ctx.set1Winner === item.targetTeam);
                    return makeRes((item.choiceId === 'yes') === hit ? 'won' : 'lost');
                }

                // 16F. Mecz na żyletki (min. 2 sety zakończone różnicą <= 2 pkt)
                if (mId === 'spec_close_sets' || item.specialType === 'close_sets') {
                    if (ctx.setsList.length < 2) return makeRes('push', 1.00);
                    const closeCount = ctx.setsList.filter(s => {
                        const diff = Math.abs((Number(s.scoreA) || 0) - (Number(s.scoreB) || 0));
                        return diff > 0 && diff <= 2;
                    }).length;
                    return makeRes((item.choiceId === 'yes') === (closeCount >= 2) ? 'won' : 'lost');
                }

                // 16G. MVP z przegranej ekipy
                if (mId === 'spec_loser_mvp' || item.specialType === 'loser_mvp') {
                    if (!ctx.mvpFinished) return makeRes('pending');
                    if (ctx.mvpWinners.length === 0) return makeRes('push', 1.00);
                    const hasDarkMvp = ctx.mvpWinners.some(p => ctx.darkPlayers.includes(p));
                    const hasLightMvp = ctx.mvpWinners.some(p => ctx.lightPlayers.includes(p));
                    if ((hasDarkMvp && hasLightMvp) || (!hasDarkMvp && !hasLightMvp)) return makeRes('push', 1.00);
                    const mvpTeam = hasDarkMvp ? 'dark' : 'light';
                    const isFromLoser = (mvpTeam !== outcome.winner);
                    return makeRes((item.choiceId === 'yes') === isFromLoser ? 'won' : 'lost');
                }

                // 16H. Wyraźny Król MVP (> 40% wszystkich głosów MVP)
                if (mId === 'spec_mvp_landslide' || item.specialType === 'mvp_landslide') {
                    if (!ctx.mvpFinished) return makeRes('pending');
                    if (!ctx.totalMvpVotes || ctx.totalMvpVotes <= 0 || ctx.mvpWinners.length === 0) return makeRes('push', 1.00);
                    const isLandslide = (ctx.maxMvpVotes * 5) > (ctx.totalMvpVotes * 2);
                    return makeRes((item.choiceId === 'yes') === isLandslide ? 'won' : 'lost');
                }

                // 16I. 4 różnych laureatów nagród za akcje (nikt nie wygrywa w >= 2 kategoriach)
                if (mId === 'spec_four_winners' || item.specialType === 'four_winners') {
                    if (!ctx.mvpFinished) return makeRes('pending');
                    const cats = ['block', 'spike', 'defense', 'serve'];
                    if (cats.some(cat => (ctx.specialAwards?.[cat]?.maxVotes || 0) <= 0)) {
                        return makeRes('push', 1.00);
                    }
                    const winCatCount = {};
                    cats.forEach(cat => {
                        (ctx.specialAwards?.[cat]?.winners || []).forEach(w => {
                            winCatCount[w] = (winCatCount[w] || 0) + 1;
                        });
                    });
                    const winKeys = Object.keys(winCatCount);
                    if (winKeys.length === 0) return makeRes('push', 1.00);
                    const allDistinct = winKeys.length === 4 && winKeys.every(w => winCatCount[w] === 1);
                    return makeRes((item.choiceId === 'yes') === allDistinct ? 'won' : 'lost');
                }

                // 16J. Kompatybilność wsteczna ze starymi smaczkami v1 (spec_kryptonite, spec_streak, spec_revenge)
                if (item.teamReq === 'dark' || item.teamReq === 'light') {
                    return makeRes(outcome.winner === item.teamReq ? 'won' : 'lost');
                }
            }

            return makeRes('lost');
        }

        // Zachowanie wstecznej sygnatury helpera
        function evaluateSpecialBetHit(item, match, outcome, setsList, mvpWinners) {
            const ctx = getMatchSettlementContext(match);
            return evaluateTyperItem(item, match, ctx).status === 'won';
        }

        function settleTyperSlip(pred, match, existingCtx = null) {
            const ctx = existingCtx || getMatchSettlementContext(match);
            const mode = pred?.mode === 'single' ? 'single' : 'ako';
            const isV2 = Number(pred?.version || 0) >= 2;
            const hasItems = Boolean(pred && Array.isArray(pred.items) && pred.items.length > 0);

            if (!pred || !ctx.outcome || !ctx.outcome.winner) {
                return {
                    status: 'pending_match',
                    isSettled: false,
                    isLegacyV0: !hasItems,
                    isV2,
                    mode,
                    earnedPoints: 0,
                    potentialPoints: Number(pred?.totalOdds || pred?.odds || 0),
                    akoBoostApplied: false,
                    correlationApplied: false,
                    exactSetsHits: 0,
                    itemResults: hasItems ? pred.items.map(it => ({ item: it, status: 'pending', effectiveOdds: Number(it.odds) || 1, isExactScoreHit: false })) : []
                };
            }

            // Legacy v0 (sprzed BetBuildera — brak tablicy items)
            if (!hasItems) {
                const isWinnerCorrect = (pred.team === ctx.outcome.winner);
                const isSetsCorrect = (pred.sets === ctx.outcome.setsStr);
                const finalOdds = (Number(pred.odds) > 0)
                    ? Number(pred.odds)
                    : ((match?.odds && (pred.team === 'dark' ? match.odds.darkOdds : match.odds.lightOdds))
                        ? Number(pred.team === 'dark' ? match.odds.darkOdds : match.odds.lightOdds)
                        : 1.85);
                const pts = isWinnerCorrect ? Number((finalOdds + (isSetsCorrect ? 2.0 : 0)).toFixed(2)) : 0;
                return {
                    status: isWinnerCorrect ? 'won' : 'lost',
                    isSettled: true,
                    isLegacyV0: true,
                    isV2: false,
                    mode: 'legacy',
                    earnedPoints: pts,
                    potentialPoints: finalOdds,
                    akoBoostApplied: false,
                    correlationApplied: false,
                    exactSetsHits: (isWinnerCorrect && isSetsCorrect) ? 1 : 0,
                    itemResults: []
                };
            }

            const itemResults = pred.items.map(it => evaluateTyperItem(it, match, ctx));
            let wonCount = 0;
            let lostCount = 0;
            let pendingCount = 0;
            let pushCount = 0;
            let exactSetsHits = 0;

            itemResults.forEach(r => {
                if (r.status === 'won') wonCount++;
                else if (r.status === 'lost') lostCount++;
                else if (r.status === 'pending') pendingCount++;
                else if (r.status === 'push') pushCount++;
                if (r.isExactScoreHit) exactSetsHits++;
            });

            if (mode === 'single') {
                const isEqualStakeV2 = isV2 && pred.scoringModel === 'equal_stake_v2';
                const isNetBalanceV2 = isV2 && !isEqualStakeV2;
                let roundedPts = 0;

                if (isNetBalanceV2) {
                    // Opcja B (net_balance_v2): każdy typ za 1.00 j. — trafienie +(kurs - 1), pudło -1.00, zwrot 0.00 (min. 0.00 pkt za mecz)
                    const rawNet = itemResults.reduce((acc, r) => {
                        if (r.status === 'won') return acc + Math.max(0, (Number(r.item.odds) || 1.0) - 1.0);
                        if (r.status === 'lost') return acc - 1.0;
                        return acc;
                    }, 0.0);
                    roundedPts = Math.max(0, Number(rawNet.toFixed(2)));
                } else {
                    // Wsteczna kompatybilność: legacy v1 (1.00 j. / typ) oraz zapisane wcześniej equal_stake_v2 (1.00 / n)
                    const n = itemResults.length || 1;
                    const stakePerPick = isEqualStakeV2 ? (1.0 / n) : 1.0;
                    const confirmedPts = itemResults.reduce((acc, r) => {
                        if (r.status === 'won') return acc + stakePerPick * (Number(r.item.odds) || 1.0);
                        if (r.status === 'push') return acc + stakePerPick * 1.0;
                        return acc;
                    }, 0.0);
                    roundedPts = Number(confirmedPts.toFixed(2));
                }

                if (pendingCount > 0) {
                    return {
                        status: 'pending_mvp',
                        isSettled: false,
                        isLegacyV0: false,
                        isV2,
                        isNetBalanceSingle: isNetBalanceV2,
                        mode,
                        earnedPoints: roundedPts,
                        potentialPoints: Number(pred.totalOdds || pred.odds || 0),
                        akoBoostApplied: false,
                        correlationApplied: false,
                        exactSetsHits,
                        itemResults
                    };
                }

                let finalStatus;
                if (isNetBalanceV2) {
                    if (wonCount === 0 && lostCount === 0 && pushCount > 0) {
                        finalStatus = 'push';
                    } else if (roundedPts > 0) {
                        finalStatus = 'won';
                    } else {
                        finalStatus = 'lost';
                    }
                } else {
                    finalStatus = wonCount > 0 ? 'won' : (pushCount > 0 ? 'push' : 'lost');
                }

                return {
                    status: finalStatus,
                    isSettled: true,
                    isLegacyV0: false,
                    isV2,
                    isNetBalanceSingle: isNetBalanceV2,
                    mode,
                    earnedPoints: roundedPts,
                    potentialPoints: Number(pred.totalOdds || pred.odds || 0),
                    akoBoostApplied: false,
                    correlationApplied: false,
                    exactSetsHits,
                    itemResults
                };
            }

            // Tryb AKO
            if (lostCount > 0) {
                return {
                    status: 'lost',
                    isSettled: true,
                    isLegacyV0: false,
                    isV2,
                    mode,
                    earnedPoints: 0,
                    potentialPoints: Number(pred.totalOdds || pred.odds || 0),
                    akoBoostApplied: false,
                    correlationApplied: false,
                    exactSetsHits,
                    itemResults
                };
            }

            if (pendingCount > 0) {
                return {
                    status: 'pending_mvp',
                    isSettled: false,
                    isLegacyV0: false,
                    isV2,
                    mode,
                    earnedPoints: 0,
                    potentialPoints: Number(pred.totalOdds || pred.odds || 0),
                    akoBoostApplied: false,
                    correlationApplied: false,
                    exactSetsHits,
                    itemResults
                };
            }

            if (wonCount === 0 && pushCount > 0) {
                return {
                    status: 'push',
                    isSettled: true,
                    isLegacyV0: false,
                    isV2,
                    mode,
                    earnedPoints: 1.00,
                    potentialPoints: Number(pred.totalOdds || pred.odds || 1.0),
                    akoBoostApplied: false,
                    correlationApplied: false,
                    exactSetsHits,
                    itemResults
                };
            }

            const rawProduct = itemResults.reduce((acc, r) => acc * (r.status === 'push' ? 1.0 : (Number(r.effectiveOdds) || 1.0)), 1.0);
            let akoBoostApplied = false;
            let correlationApplied = false;
            let earnedPoints = 0;

            if (isV2) {
                let mult = 1.0;
                const savedCorr = Number(pred.correlationFactor || 1.0);
                if (savedCorr > 0 && savedCorr < 1) {
                    const directMatchWon = itemResults.some(r => r.status === 'won' && (r.item.type === 'winner' || r.item.type === 'score' || (r.item.type === 'set_handicap' && Number(r.item.line) < 0)));
                    const set1Won = itemResults.some(r => r.status === 'won' && (r.item.type === 'set1' || r.item.marketId === 'spec_streak_set1'));
                    const comebackWon = itemResults.some(r => r.status === 'won' && r.item.marketId === 'spec_comeback');
                    const after2LeadWon = itemResults.some(r => r.status === 'won' && r.item.type === 'after_2_sets' && r.item.id === '2:0');
                    const tbNoWon = itemResults.some(r => r.status === 'won' && r.item.type === 'tiebreak' && r.item.id === 'no');
                    const matchWon = directMatchWon || (set1Won && comebackWon) || (set1Won && after2LeadWon && tbNoWon);
                    const mvpWon = itemResults.some(r => r.status === 'won' && (r.item.type === 'mvp' || r.item.type === 'mvp_team'));
                    if (matchWon && mvpWon) {
                        mult *= savedCorr;
                        correlationApplied = true;
                    }
                }
                if (wonCount >= TYPER_AKO_BOOST_MIN_LEGS) {
                    mult *= TYPER_AKO_BOOST_MULT;
                    akoBoostApplied = true;
                }
                earnedPoints = Number((rawProduct * mult).toFixed(2));
            } else {
                // Legacy v1 AKO: dokładnie historyczna wypłata bez wstecznego boosta
                earnedPoints = (pushCount === 0 && pred.totalOdds)
                    ? Number(Number(pred.totalOdds).toFixed(2))
                    : Number(rawProduct.toFixed(2));
            }

            return {
                status: 'won',
                isSettled: true,
                isLegacyV0: false,
                isV2,
                mode,
                earnedPoints,
                potentialPoints: Number(pred.totalOdds || pred.odds || earnedPoints),
                akoBoostApplied,
                correlationApplied,
                exactSetsHits,
                itemResults
            };
        }

        function calculatePlayerTyperRecord(playerName, stateObj = AppState) {
            let totalBets = 0;
            let wonBets = 0;
            let lostBets = 0;
            let exactSets = 0;
            let totalPoints = 0.0;
            let pendingBets = 0;
            let currentWinStreak = 0;
            let bestWinStreak = 0;
            let currentLossStreak = 0;
            let bestLossStreak = 0;
            let bestAkoWin = null;
            let bestAko3LegsWin = null;
            let superkursHits = 0;
            let mvpHits = 0;
            let h2hHits = 0;

            const allPlayersList = stateObj?.all_players || AppState?.all_players || [];
            const playerEntries = [];
            const months = stateObj?.months || {};
            Object.keys(months).forEach(mName => {
                const matches = months[mName]?.matches || [];
                matches.forEach(m => {
                    if (!m || m.isCancelled || !m.predictions) return;
                    const pred = m.predictions[playerName];
                    if (!pred) return;
                    playerEntries.push({ m, pred });
                });
            });

            // Chronologiczne sortowanie meczów (kluczowe dla poprawnej serii trafień!)
            playerEntries.sort((a, b) => String(a.m.date || '').localeCompare(String(b.m.date || '')));

            const countItemAchievements = (settled) => {
                (settled.itemResults || []).forEach(r => {
                    if (!r || r.status !== 'won' || !r.item) return;
                    const it = r.item;
                    if (it.isSuperkurs) superkursHits++;
                    const t = String(it.type || '').toLowerCase();
                    const mId = String(it.marketId || '').toLowerCase();
                    const sType = String(it.specialType || '').toLowerCase();
                    if (t === 'mvp' || (!t && it.id && allPlayersList.includes(it.id))) {
                        mvpHits++;
                    }
                    if (t === 'h2h' || mId.includes('h2h') || sType.includes('h2h')) {
                        h2hHits++;
                    }
                });
            };

            playerEntries.forEach(({ m, pred }) => {
                const settled = settleTyperSlip(pred, m);
                if (settled.status === 'pending_match' || settled.status === 'pending_mvp') {
                    pendingBets++;
                } else if (settled.status === 'won') {
                    totalBets++;
                    wonBets++;
                    totalPoints += settled.earnedPoints;
                    exactSets += settled.exactSetsHits;
                    countItemAchievements(settled);
                    currentWinStreak++;
                    currentLossStreak = 0;
                    if (currentWinStreak > bestWinStreak) bestWinStreak = currentWinStreak;

                    // Rekord Tasiemki AKO Sezonu (wygrany wielozdarzeniowy kupon AKO z min. 2 trafionymi typami)
                    const wonLegsCount = (settled.itemResults || []).filter(r => r.status === 'won').length;
                    if (settled.mode === 'ako' && wonLegsCount >= 2 && settled.earnedPoints > 0) {
                        const akoOdds = Number(settled.earnedPoints.toFixed(2));
                        if (!bestAkoWin || akoOdds > bestAkoWin.odds || (akoOdds === bestAkoWin.odds && String(m.date || '') > String(bestAkoWin.date || ''))) {
                            bestAkoWin = {
                                odds: akoOdds,
                                date: m.date || '',
                                legs: wonLegsCount,
                                boosted: Boolean(settled.akoBoostApplied)
                            };
                        }
                        if (wonLegsCount >= 3) {
                            if (!bestAko3LegsWin || akoOdds > bestAko3LegsWin.odds || (akoOdds === bestAko3LegsWin.odds && String(m.date || '') > String(bestAko3LegsWin.date || ''))) {
                                bestAko3LegsWin = {
                                    odds: akoOdds,
                                    date: m.date || '',
                                    legs: wonLegsCount,
                                    boosted: Boolean(settled.akoBoostApplied)
                                };
                            }
                        }
                    }
                } else if (settled.status === 'lost') {
                    totalBets++;
                    lostBets++;
                    exactSets += settled.exactSetsHits;
                    countItemAchievements(settled);
                    currentWinStreak = 0;
                    currentLossStreak++;
                    if (currentLossStreak > bestLossStreak) bestLossStreak = currentLossStreak;
                } else if (settled.status === 'push') {
                    totalPoints += settled.earnedPoints;
                    countItemAchievements(settled);
                    // Zwrot (push) nie przerywa serii trafień ani pudeł!
                }
            });

            return {
                playerName,
                totalBets,
                wonBets,
                lostBets,
                exactSets,
                totalPoints: Number(totalPoints.toFixed(2)),
                pendingBets,
                currentWinStreak,
                bestWinStreak,
                bestLossStreak,
                bestAkoWin,
                bestAko3LegsWin,
                superkursHits,
                mvpHits,
                h2hHits,
                accuracy: totalBets > 0 ? Math.round((wonBets / totalBets) * 100) : 0
            };
        }

        function calculateTyperLeaderboard(stateObj = AppState) {
            const records = [];
            const playerSet = new Set(stateObj?.all_players || []);
            Object.values(stateObj?.months || {}).forEach(mObj => {
                (mObj?.matches || []).forEach(m => {
                    if (m && !m.isCancelled && m.predictions) {
                        Object.keys(m.predictions).forEach(p => playerSet.add(p));
                    }
                });
            });

            Array.from(playerSet).forEach(p => {
                const rec = calculatePlayerTyperRecord(p, stateObj);
                if (rec.totalBets > 0 || rec.pendingBets > 0 || rec.totalPoints > 0) {
                    records.push(rec);
                }
            });

            records.sort((a, b) => {
                if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
                if (b.exactSets !== a.exactSets) return b.exactSets - a.exactSets;
                if (b.wonBets !== a.wonBets) return b.wonBets - a.wonBets;
                return a.playerName.localeCompare(b.playerName, 'pl');
            });

            return records;
        }

        function getPredictionWinnerTeam(pBet) {
            if (!pBet) return null;
            if (Array.isArray(pBet.items)) {
                // Dla kuponów z listą zdarzeń sprawdzamy WYŁĄCZNIE rzeczywisty typ na zwycięzcę/wynik/handicap -1.5 (naprawa Bug #5!)
                for (const it of pBet.items) {
                    if (it.type === 'winner') return it.team || it.id;
                    if (it.type === 'score') return it.team || (['3:0', '3:1', '3:2'].includes(it.id) ? 'dark' : 'light');
                    if (it.type === 'set_handicap' && Number(it.line) < 0) return it.team || null;
                    if (!it.type && it.label && typeof it.label === 'string') {
                        const low = it.label.toLowerCase();
                        if (low.includes('ciemni') && (low.includes('zwycięzca') || low.includes('wynik'))) return 'dark';
                        if (low.includes('jaśni') && (low.includes('zwycięzca') || low.includes('wynik'))) return 'light';
                    }
                }
                return null;
            }
            if (pBet.team === 'dark' || pBet.team === 'light') return pBet.team;
            if (pBet.winner === 'dark' || pBet.winner === 'light') return pBet.winner;
            if (pBet.sets) {
                if (['3:0', '3:1', '3:2'].includes(pBet.sets)) return 'dark';
                if (['0:3', '1:3', '2:3'].includes(pBet.sets)) return 'light';
            }
            return null;
        }

        // ================= KALIBRACJA LIGOWA & KURSY WSZYSTKICH RYNKÓW TYPER 2.1 =================
        function approxNormalCdf(z) {
            const sign = z < 0 ? -1 : 1;
            const x = Math.abs(z) / Math.SQRT2;
            const t = 1 / (1 + 0.3275911 * x);
            const a1 = 0.254829592;
            const a2 = -0.284496736;
            const a3 = 1.421413741;
            const a4 = -1.453152027;
            const a5 = 1.061405429;
            const erf = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
            return 0.5 * (1 + sign * erf);
        }

        function calculateLeaguePointsBaseline(beforeMatch = null) {
            let matchTotalSum = 0;
            let matchTotalCount = 0;
            let set1TotalSum = 0;
            let set1TotalCount = 0;
            let deuceHits = 0;
            let blowoutHits = 0;
            let closeSetsHits = 0;
            let setsMatchCount = 0;
            let doubleCrownHits = 0;
            let awardsMatchCount = 0;
            let mvpLandslideHits = 0;
            let mvpVoteMatchCount = 0;
            let fourWinnersHits = 0;
            let fourWinnersMatchCount = 0;

            Object.values(AppState.months || {}).forEach(mObj => {
                (mObj?.matches || []).forEach(m => {
                    if (!m || m.isCancelled || !m.score) return;
                    if (beforeMatch) {
                        if (m === beforeMatch) return;
                        if (beforeMatch.date && m.date && m.date >= beforeMatch.date) return;
                    }
                    const sets = (typeof parseExistingScoreString === 'function') ? parseExistingScoreString(m.score) : [];
                    if (sets.length >= 3) {
                        const tot = sets.reduce((acc, s) => acc + (Number(s.scoreA) || 0) + (Number(s.scoreB) || 0), 0);
                        if (tot >= 100 && tot <= 270) {
                            matchTotalSum += tot;
                            matchTotalCount++;
                        }
                        setsMatchCount++;
                        if (sets.some((s, idx) => isSetDeuceScore(s, idx))) deuceHits++;
                        if (sets.some(s => Math.abs((Number(s.scoreA) || 0) - (Number(s.scoreB) || 0)) >= 8)) blowoutHits++;
                        const closeCnt = sets.filter(s => {
                            const diff = Math.abs((Number(s.scoreA) || 0) - (Number(s.scoreB) || 0));
                            return diff > 0 && diff <= 2;
                        }).length;
                        if (closeCnt >= 2) closeSetsHits++;
                    }
                    if (sets.length >= 1) {
                        const s1 = (Number(sets[0].scoreA) || 0) + (Number(sets[0].scoreB) || 0);
                        if (s1 >= 30 && s1 <= 65) {
                            set1TotalSum += s1;
                            set1TotalCount++;
                        }
                    }
                    if (typeof isMvpVotingFinished === 'function' && isMvpVotingFinished(m)) {
                        if (typeof getMatchMvpTally === 'function') {
                            const mvpTally = getMatchMvpTally(m);
                            if (mvpTally.totalVotes > 0) {
                                mvpVoteMatchCount++;
                                if ((mvpTally.maxVotes * 5) > (mvpTally.totalVotes * 2)) mvpLandslideHits++;
                            }
                        }
                        if (typeof getMatchSpecialAwardWinners === 'function') {
                            const aw = getMatchSpecialAwardWinners(m);
                            const cats = ['block', 'spike', 'defense', 'serve'];
                            const hasAw = cats.some(c => (aw?.[c]?.maxVotes || 0) > 0);
                            const mvps = (typeof getMatchMvpWinners === 'function') ? getMatchMvpWinners(m) : [];
                            if (hasAw && mvps.length > 0) {
                                awardsMatchCount++;
                                const awSet = new Set();
                                cats.forEach(c => (aw?.[c]?.winners || []).forEach(w => awSet.add(w)));
                                if (mvps.some(p => awSet.has(p))) doubleCrownHits++;
                            }
                            if (cats.every(c => (aw?.[c]?.maxVotes || 0) > 0)) {
                                fourWinnersMatchCount++;
                                const winCnt = {};
                                cats.forEach(c => (aw?.[c]?.winners || []).forEach(w => { winCnt[w] = (winCnt[w] || 0) + 1; }));
                                const winKeys = Object.keys(winCnt);
                                if (winKeys.length === 4 && winKeys.every(w => winCnt[w] === 1)) fourWinnersHits++;
                            }
                        }
                    }
                });
            });

            // Wygładzanie bayesowskie (waga prior = 3 mecze), by linie były stabilne od początku sezonu
            const priorW = 3;
            return {
                avgMatchPts: (priorW * 174 + matchTotalSum) / (priorW + matchTotalCount),
                avgSet1Pts: (priorW * 45.2 + set1TotalSum) / (priorW + set1TotalCount),
                deuceRate: (priorW * 0.44 + deuceHits) / (priorW + setsMatchCount),
                blowoutRate: (priorW * 0.56 + blowoutHits) / (priorW + setsMatchCount),
                closeSetsRate: (priorW * 0.34 + closeSetsHits) / (priorW + setsMatchCount),
                doubleCrownRate: (priorW * 0.58 + doubleCrownHits) / (priorW + awardsMatchCount),
                mvpLandslideRate: (priorW * 0.42 + mvpLandslideHits) / (priorW + mvpVoteMatchCount),
                fourWinnersRate: (priorW * 0.48 + fourWinnersHits) / (priorW + fourWinnersMatchCount),
                sampleMatches: matchTotalCount
            };
        }

        function calculateMatchMarketsOdds(darkWinOdds, lightWinOdds, match = null, oddsObj = null) {
            const d = Number(darkWinOdds) || 1.85;
            const l = Number(lightWinOdds) || 1.85;
            const clampOdd = (val, minV, maxV) => Number(Math.max(minV, Math.min(maxV, val)).toFixed(2));

            const invD = 1 / d;
            const invL = 1 / l;
            const sumInv = invD + invL;
            const pDark = invD / sumInv;
            const pLight = invL / sumInv;
            const disparity = Math.abs(pDark - pLight);
            const baseline = calculateLeaguePointsBaseline(match);

            // 1. Dokładny wynik w setach (realistyczny rozkład: mocny faworyt częściej 3:0/3:1, duży underdog częściej 3:2 niż 3:1/3:0)
            const getScoreMultipliers = (winOdds) => {
                if (winOdds <= 1.35) return { m30: 1.90, m31: 2.05, m32: 3.30 };
                if (winOdds <= 1.60) return { m30: 2.20, m31: 1.95, m32: 2.75 };
                if (winOdds >= 2.60) return { m30: 3.10, m31: 2.25, m32: 1.95 };
                if (winOdds >= 2.15) return { m30: 2.75, m31: 2.10, m32: 2.00 };
                return { m30: 2.40, m31: 1.85, m32: 2.25 };
            };
            const dMult = getScoreMultipliers(d);
            const lMult = getScoreMultipliers(l);
            const scores = {
                '3:0': Number((d * dMult.m30).toFixed(2)),
                '3:1': Number((d * dMult.m31).toFixed(2)),
                '3:2': Number((d * dMult.m32).toFixed(2)),
                '0:3': Number((l * lMult.m30).toFixed(2)),
                '1:3': Number((l * lMult.m31).toFixed(2)),
                '2:3': Number((l * lMult.m32).toFixed(2))
            };

            // Znormalizowane prawdopodobieństwa z wyników dokładnych (gwarancja spójności handicapu i liczby setów)
            const rawProbs = {};
            let probSum = 0;
            Object.keys(scores).forEach(k => {
                rawProbs[k] = 1 / scores[k];
                probSum += rawProbs[k];
            });
            const normP = {};
            Object.keys(rawProbs).forEach(k => { normP[k] = rawProbs[k] / probSum; });

            // 1C. Handicap setowy (-1.5 / +1.5)
            const pDarkM15 = Math.max(0.14, Math.min(0.82, normP['3:0'] + normP['3:1']));
            const pLightP15 = 1 - pDarkM15;
            const pLightM15 = Math.max(0.14, Math.min(0.82, normP['0:3'] + normP['1:3']));
            const pDarkP15 = 1 - pLightM15;

            const setHandicap = {
                darkMinus15: clampOdd(0.93 / pDarkM15, 1.22, 6.20),
                lightPlus15: clampOdd(0.93 / pLightP15, 1.12, 4.50),
                lightMinus15: clampOdd(0.93 / pLightM15, 1.22, 6.20),
                darkPlus15: clampOdd(0.93 / pDarkP15, 1.12, 4.50)
            };

            // 2. Kto wygra 1. seta
            const pSetDark = Math.max(0.18, Math.min(0.82, 0.5 + 0.65 * (pDark - 0.5)));
            const pSetLight = 1 - pSetDark;
            const set1 = {
                dark: clampOdd(0.93 / pSetDark, 1.16, 4.50),
                light: clampOdd(0.93 / pSetLight, 1.16, 4.50)
            };

            // 2B. Stan po 2 setach (1:1 Remis vs 2:0 Prowadzenie)
            const pDrawAfter2 = Math.max(0.32, Math.min(0.54, 2 * pSetDark * pSetLight));
            const pLeadAfter2 = 1 - pDrawAfter2;
            const after2Sets = {
                draw11: clampOdd(0.93 / pDrawAfter2, 1.72, 2.85),
                lead20: clampOdd(0.93 / pLeadAfter2, 1.45, 2.15)
            };

            // 3A. Obie wygrają seta (Powyżej 3.5 seta)
            const pSweep = Math.max(0.16, Math.min(0.55, normP['3:0'] + normP['0:3']));
            const bothWinSet = {
                yes: clampOdd(0.93 / (1 - pSweep), 1.16, 2.80),
                no: clampOdd(0.93 / pSweep, 1.65, 5.20)
            };

            // 3B. Tie-break (5. set)
            const pTb = Math.max(0.18, Math.min(0.42, 0.37 - 0.35 * disparity));
            const tiebreak = {
                yes: clampOdd(0.93 / pTb, 1.25, 5.20),
                no: clampOdd(0.93 / (1 - pTb), 1.14, 3.80)
            };

            // 4. Małe punkty — Suma w meczu (3 progi linii: Bezpieczny / Główny / Ryzykowny, σ ≈ 21)
            const rawTotalLine = baseline.avgMatchPts - disparity * 34;
            const totalLine = Math.max(154.5, Math.min(192.5, Math.floor(rawTotalLine) + 0.5));
            const clampedMean = Math.max(154.0, Math.min(192.5, rawTotalLine));
            const fracTotal = rawTotalLine - Math.floor(rawTotalLine);
            const pOverTotal = Math.max(0.45, Math.min(0.55, 0.5 + (fracTotal - 0.5) * 0.08));
            const mainUnder = clampOdd(0.93 / (1 - pOverTotal), 1.78, 1.94);
            const mainOver = clampOdd(0.93 / pOverTotal, 1.78, 1.94);

            const totalSigma = 21;
            const lowLine = Number((totalLine - 14).toFixed(1));
            const highLine = Number((totalLine + 14).toFixed(1));
            const pUnderLow = Math.max(0.18, Math.min(0.42, approxNormalCdf((lowLine - clampedMean) / totalSigma)));
            const pOverLow = 1 - pUnderLow;
            const pUnderHigh = Math.max(0.58, Math.min(0.82, approxNormalCdf((highLine - clampedMean) / totalSigma)));
            const pOverHigh = 1 - pUnderHigh;

            const totalPoints = {
                line: totalLine,
                under: mainUnder,
                over: mainOver,
                altLines: {
                    low: {
                        key: 'low',
                        label: 'Bezpieczny',
                        line: lowLine,
                        under: clampOdd(0.93 / pUnderLow, 2.20, 4.80),
                        over: clampOdd(0.93 / pOverLow, 1.14, 1.55)
                    },
                    main: {
                        key: 'main',
                        label: 'Główny',
                        line: totalLine,
                        under: mainUnder,
                        over: mainOver
                    },
                    high: {
                        key: 'high',
                        label: 'Ryzykowny',
                        line: highLine,
                        under: clampOdd(0.93 / pUnderHigh, 1.14, 1.55),
                        over: clampOdd(0.93 / pOverHigh, 2.20, 4.80)
                    }
                }
            };

            // 5. Małe punkty — Handicap punktowy
            const favTeam = pDark >= pLight ? 'dark' : 'light';
            const dogTeam = favTeam === 'dark' ? 'light' : 'dark';
            const ptDiffEdge = (favTeam === 'dark' ? 1 : -1) * ((Number(oddsObj?.darkPointDiffAvg) || 0) - (Number(oddsObj?.lightPointDiffAvg) || 0));
            const rawHcp = disparity * 30 + Math.max(-2, Math.min(4, ptDiffEdge * 0.8));
            const absHcpLine = Math.max(2.5, Math.min(14.5, Math.max(2, Math.round(rawHcp)) + 0.5));
            const pointHandicap = {
                favTeam,
                dogTeam,
                favLine: -absHcpLine,
                dogLine: absHcpLine,
                favOdds: 1.85,
                dogOdds: 1.85
            };

            // 4B. Małe punkty drużyny (Team Total U/O — kalibrowane z (rawTotalLine/2) ± (rawHcp/2))
            const signedDarkHcp = (favTeam === 'dark' ? 1 : -1) * Math.max(0, rawHcp);
            const rawDarkTeamPts = (rawTotalLine / 2) + (signedDarkHcp / 2);
            const rawLightTeamPts = (rawTotalLine / 2) - (signedDarkHcp / 2);
            const darkTeamLine = Math.max(68.5, Math.min(104.5, Math.floor(rawDarkTeamPts) + 0.5));
            const lightTeamLine = Math.max(68.5, Math.min(104.5, Math.floor(rawLightTeamPts) + 0.5));
            const pOverDarkTeam = Math.max(0.46, Math.min(0.54, 0.5 + (rawDarkTeamPts - darkTeamLine) * 0.04));
            const pOverLightTeam = Math.max(0.46, Math.min(0.54, 0.5 + (rawLightTeamPts - lightTeamLine) * 0.04));
            const teamPoints = {
                dark: {
                    line: darkTeamLine,
                    under: clampOdd(0.93 / (1 - pOverDarkTeam), 1.80, 1.92),
                    over: clampOdd(0.93 / pOverDarkTeam, 1.80, 1.92)
                },
                light: {
                    line: lightTeamLine,
                    under: clampOdd(0.93 / (1 - pOverLightTeam), 1.80, 1.92),
                    over: clampOdd(0.93 / pOverLightTeam, 1.80, 1.92)
                }
            };

            // 6A. 1. Set — Suma punktów
            const rawS1Line = baseline.avgSet1Pts - disparity * 3.0;
            const set1Line = Math.max(42.5, Math.min(47.5, Math.floor(rawS1Line) + 0.5));
            const set1Points = {
                line: set1Line,
                under: 1.85,
                over: 1.85
            };

            // 6B. Gra na przewagi (26:24+ lub TB 16:14+)
            const pDeuce = Math.max(0.24, Math.min(0.55, baseline.deuceRate - 0.25 * disparity));
            const deuce = {
                yes: clampOdd(0.93 / pDeuce, 1.35, 4.20),
                no: clampOdd(0.93 / (1 - pDeuce), 1.20, 3.40)
            };

            // 6C. Pogrom w secie (różnica >= 8 pkt)
            const pBlowout = Math.max(0.32, Math.min(0.78, baseline.blowoutRate + 0.30 * disparity));
            const blowout = {
                yes: clampOdd(0.93 / pBlowout, 1.22, 3.20),
                no: clampOdd(0.93 / (1 - pBlowout), 1.35, 3.80)
            };

            // 7B. Drużyna MVP
            const pMvpDark = Math.max(0.24, Math.min(0.76, 0.5 + 0.72 * (pDark - 0.5)));
            const mvpTeam = {
                dark: clampOdd(0.93 / pMvpDark, 1.22, 3.90),
                light: clampOdd(0.93 / (1 - pMvpDark), 1.22, 3.90)
            };

            // 8A. Podwójna Korona (MVP + wyróżnienie za akcję)
            const pDoubleCrown = Math.max(0.35, Math.min(0.75, baseline.doubleCrownRate));
            const doubleCrown = {
                yes: clampOdd(0.93 / pDoubleCrown, 1.25, 2.80),
                no: clampOdd(0.93 / (1 - pDoubleCrown), 1.35, 3.20)
            };

            // 8B. Dominacja wyróżnień (Ciemni / Remis / Jaśni)
            const pDomDraw = Math.max(0.22, Math.min(0.32, 0.30 - 0.12 * disparity));
            const remDom = 1 - pDomDraw;
            const pDomDark = remDom * Math.max(0.28, Math.min(0.72, 0.5 + 0.65 * (pDark - 0.5)));
            const pDomLight = remDom - pDomDark;
            const awardDomination = {
                dark: clampOdd(0.92 / pDomDark, 1.65, 4.50),
                draw: clampOdd(0.92 / pDomDraw, 2.75, 4.20),
                light: clampOdd(0.92 / pDomLight, 1.65, 4.50)
            };

            return {
                scores,
                setHandicap,
                set1,
                after2Sets,
                bothWinSet,
                tiebreak,
                totalPoints,
                teamPoints,
                pointHandicap,
                set1Points,
                deuce,
                blowout,
                mvpTeam,
                doubleCrown,
                awardDomination,
                baselineSampleMatches: baseline.sampleMatches
            };
        }

        function calculateExactScoreOdds(darkWinOdds, lightWinOdds) {
            return calculateMatchMarketsOdds(darkWinOdds, lightWinOdds).scores;
        }

        // ================= SILNIK NIEZALEŻNYCH SMACZKÓW DNIA (TYPER 2.0) =================
        function getShortUniquePlayerLabel(playerName, contextList = []) {
            const clean = String(playerName || '').trim();
            if (!clean) return '';
            const parts = clean.split(/\s+/);
            const first = parts[0];
            const firstLow = first.toLowerCase();
            const hasDup = (contextList || []).some(other => {
                if (!other || other === clean) return false;
                const oFirst = String(other).trim().split(/\s+/)[0] || '';
                return oFirst.toLowerCase() === firstLow;
            });
            if (!hasDup || parts.length < 2) return first;
            const secondClean = parts[1].replace(/[()]/g, '');
            const init1 = secondClean.slice(0, 1).toUpperCase();
            const hasInitDup = (contextList || []).some(other => {
                if (!other || other === clean) return false;
                const op = String(other).trim().split(/\s+/);
                if ((op[0] || '').toLowerCase() !== firstLow) return false;
                const oSec = (op[1] || '').replace(/[()]/g, '');
                return oSec.slice(0, 1).toUpperCase() === init1;
            });
            return hasInitDup ? `${first} ${secondClean.slice(0, 2)}.` : `${first} ${init1}.`;
        }

        function generateSpecialMatchMarkets(match, darkPlayers, lightPlayers, matchOdds, mvpSquads = null, marketOdds = null) {
            if (!match || !Array.isArray(darkPlayers) || !Array.isArray(lightPlayers) || darkPlayers.length === 0 || lightPlayers.length === 0) {
                return [];
            }

            const dark = darkPlayers.filter(Boolean);
            const light = lightPlayers.filter(Boolean);
            const allPlayers = [...dark, ...light];
            const pDark = (Number(matchOdds?.darkProb) || 50) / 100;
            const pLight = 1 - pDark;
            const disparity = Math.abs(pDark - pLight);
            const clampOdd = (val, minV, maxV) => Number(Math.max(minV, Math.min(maxV, val)).toFixed(2));

            const adv = (typeof calculateAdvancedMatchStats === 'function') ? calculateAdvancedMatchStats(AppState, match, true) : null;
            const h2hStats = adv?.h2hStats || {};
            const duoStats = adv?.duoStats || {};
            const mvpData = mvpSquads || calculateMvpOddsForMatch(dark, light, match, matchOdds);
            const mOdds = marketOdds || calculateMatchMarketsOdds(matchOdds?.darkOdds, matchOdds?.lightOdds, match, matchOdds);
            const baseline = calculateLeaguePointsBaseline(match);

            const candidates = [];
            const dateSeedStr = String(match.date || '2026-01-01');
            const dateSeed = dateSeedStr
                .split('')
                .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
            const specialRelevance = (id, bonus = 0) => {
                const str = `${dateSeedStr}|${id}|typer21`;
                let h = 2166136261 >>> 0;
                for (let i = 0; i < str.length; i++) {
                    h ^= str.charCodeAt(i);
                    h = Math.imul(h, 16777619) >>> 0;
                }
                return (h % 1000) + bonus;
            };

            // 1. 🥊 POJEDYNEK O GŁOSY MVP (H2H) — 100% niezależny od zwycięzcy meczu, remis = zwrot 1.00!
            const topDark = (mvpData.dark || []).slice(0, 3);
            const topLight = (mvpData.light || []).slice(0, 3);
            let h2hPair = null;
            topDark.forEach(pD => {
                topLight.forEach(pL => {
                    const st = h2hStats[pD.name]?.[pL.name];
                    const against = st?.against || 0;
                    const scoreClose = 100 - Math.abs((pD.score || 50) - (pL.score || 50));
                    const rank = against * 12 + scoreClose;
                    if (!h2hPair || rank > h2hPair.rank) {
                        h2hPair = { pD, pL, against, rank };
                    }
                });
            });

            if (h2hPair) {
                const labelA = getShortUniquePlayerLabel(h2hPair.pD.name, [h2hPair.pD.name, h2hPair.pL.name]);
                const labelB = getShortUniquePlayerLabel(h2hPair.pL.name, [h2hPair.pD.name, h2hPair.pL.name]);
                const pA = Math.max(0.36, Math.min(0.64, 0.5 + ((h2hPair.pD.score || 50) - (h2hPair.pL.score || 50)) / 140));
                const oddA = clampOdd(0.93 / pA, 1.48, 2.55);
                const oddB = clampOdd(0.93 / (1 - pA), 1.48, 2.55);

                candidates.push({
                    id: 'spec_mvp_h2h',
                    version: 2,
                    category: '🥊 POJEDYNEK O GŁOSY MVP',
                    type: 'mvp_votes_h2h',
                    title: `Więcej głosów MVP: ${labelA} vs ${labelB}`,
                    desc: 'Remis w liczbie głosów = zwrot (kurs 1.00).',
                    relevance: specialRelevance('spec_mvp_h2h'),
                    options: [
                        { id: 'a', label: labelA, slipLabel: `Głosy MVP: ${labelA} > ${labelB}`, odds: oddA, pickPlayer: h2hPair.pD.name, oppPlayer: h2hPair.pL.name },
                        { id: 'b', label: labelB, slipLabel: `Głosy MVP: ${labelB} > ${labelA}`, odds: oddB, pickPlayer: h2hPair.pL.name, oppPlayer: h2hPair.pD.name }
                    ]
                });
            }

            // 2. 🤝 TEST ZŁOTEGO DUETU — warunek boiskowy (wygrany min. 1 set różnicą >= 6 pkt), niezależny od wygranej meczu!
            let bestDuo = null;
            const scanTeamDuos = (teamArr, teamKey) => {
                for (let i = 0; i < teamArr.length; i++) {
                    for (let j = i + 1; j < teamArr.length; j++) {
                        const a = teamArr[i];
                        const b = teamArr[j];
                        const key = a < b ? `${a}|||${b}` : `${b}|||${a}`;
                        const st = duoStats[key];
                        if (st && st.together >= 2) {
                            const winPct = st.wins / st.together;
                            const rank = winPct * 100 + st.together * 5;
                            if (!bestDuo || rank > bestDuo.rank) {
                                bestDuo = { p1: a, p2: b, team: teamKey, wins: st.wins, together: st.together, rank };
                            }
                        }
                    }
                }
            };
            scanTeamDuos(dark, 'dark');
            scanTeamDuos(light, 'light');

            if (!bestDuo && (topDark.length >= 2 || topLight.length >= 2)) {
                const useDark = pDark >= pLight ? (topDark.length >= 2) : (topLight.length < 2);
                const src = useDark ? topDark : topLight;
                if (src.length >= 2) {
                    bestDuo = { p1: src[0].name, p2: src[1].name, team: useDark ? 'dark' : 'light', wins: 0, together: 0, rank: 40 };
                }
            }

            if (bestDuo) {
                const n1 = getShortUniquePlayerLabel(bestDuo.p1, allPlayers);
                const n2 = getShortUniquePlayerLabel(bestDuo.p2, allPlayers);
                const duoTeamProb = bestDuo.team === 'dark' ? pDark : pLight;
                const pHit = Math.max(0.36, Math.min(0.72, 0.54 + 0.35 * (duoTeamProb - 0.5)));
                const oddYes = clampOdd(0.93 / pHit, 1.32, 2.55);
                const oddNo = clampOdd(0.93 / (1 - pHit), 1.42, 3.10);
                const duoStatsNote = bestDuo.together >= 2
                    ? `Bilans razem: ${bestDuo.wins}/${bestDuo.together} W. `
                    : '';

                const duoRelevance = specialRelevance('spec_golden_duo', bestDuo.together >= 2 ? 0 : -150);

                candidates.push({
                    id: 'spec_golden_duo',
                    version: 2,
                    category: '🤝 TEST ZŁOTEGO DUETU',
                    type: 'golden_duo_margin',
                    title: `Duet ${n1} & ${n2}: set różnicą ≥ 6 pkt`,
                    desc: `${duoStatsNote}Czy ich drużyna wygra min. 1 set przewagą 6+ pkt?`,
                    relevance: duoRelevance,
                    options: [
                        { id: 'yes', label: 'TAK', slipLabel: `Duet ${n1}&${n2}: set +6 pkt`, odds: oddYes, duoTeam: bestDuo.team, minMargin: 6 },
                        { id: 'no', label: 'NIE', slipLabel: `Duet ${n1}&${n2}: bez seta +6`, odds: oddNo, duoTeam: bestDuo.team, minMargin: 6 }
                    ]
                });
            }

            // 3. 🔄 ŁAMAK (COMEBACK MECZU) — wysoki kurs, 100% niezależny od Zwycięzcy 1/2!
            const pComeback = Math.max(0.18, Math.min(0.28, 0.25 - 0.14 * disparity));
            const oddCbYes = clampOdd(0.93 / pComeback, 3.30, 4.80);
            const oddCbNo = clampOdd(0.93 / (1 - pComeback), 1.18, 1.35);
            candidates.push({
                id: 'spec_comeback',
                version: 2,
                category: '🔄 ŁAMAK (COMEBACK)',
                type: 'match_comeback',
                title: 'Przegra 1. seta i wygra mecz?',
                desc: 'Zespół oddaje 1. partię, ale odwraca losy spotkania.',
                relevance: specialRelevance('spec_comeback'),
                options: [
                    { id: 'yes', label: 'TAK', slipLabel: 'Łamak (comeback): TAK', odds: oddCbYes },
                    { id: 'no', label: 'NIE', slipLabel: 'Łamak (comeback): NIE', odds: oddCbNo }
                ]
            });

            // 4. 👑 NOWY KRÓL MVP (Naprawiony Bug #2 — liczy MVP ściśle sprzed meczu!)
            const rookies = allPlayers.filter(p => getPlayerSeasonMvpCount(p, match, true) === 0);
            const veterans = allPlayers.filter(p => getPlayerSeasonMvpCount(p, match, true) > 0);
            if (rookies.length >= 2 && veterans.length >= 1) {
                const rookieRatio = rookies.length / allPlayers.length;
                const pRookie = Math.max(0.32, Math.min(0.65, rookieRatio * 0.85));
                const oddRookie = clampOdd(0.93 / pRookie, 1.42, 2.90);
                const oddVeteran = clampOdd(0.93 / (1 - pRookie), 1.42, 2.90);
                candidates.push({
                    id: 'spec_rookie_mvp',
                    version: 2,
                    category: '👑 NOWY KRÓL MVP',
                    type: 'rookie_mvp',
                    title: 'Czy MVP trafi do debiutanta sezonu?',
                    desc: `${rookies.length} graczy czeka na pierwszą statuetkę w tym sezonie.`,
                    relevance: specialRelevance('spec_rookie_mvp'),
                    options: [
                        { id: 'yes', label: 'Nowy MVP', slipLabel: 'Nowy Król MVP: TAK', odds: oddRookie },
                        { id: 'no', label: 'Były MVP', slipLabel: 'Nowy Król MVP: NIE', odds: oddVeteran }
                    ]
                });
            }

            // 5. 🔥 SERIA W 1. SECIE (tylko jeśli ktoś ma mocną passę 3+ W lub brakuje do 3 smaczków)
            let bestStreak = null;
            const checkStreak = (player, team) => {
                const outcomes = (typeof calculatePlayerCareerOutcomes === 'function') ? calculatePlayerCareerOutcomes(player, match)?.all || [] : [];
                let cur = 0;
                for (let i = outcomes.length - 1; i >= 0; i--) {
                    if (outcomes[i] === 'W') cur++;
                    else break;
                }
                if (cur >= 2 && (!bestStreak || cur > bestStreak.streak)) {
                    bestStreak = { player, streak: cur, team };
                }
            };
            dark.forEach(p => checkStreak(p, 'dark'));
            light.forEach(p => checkStreak(p, 'light'));

            if (bestStreak) {
                const pShort = getShortUniquePlayerLabel(bestStreak.player, allPlayers);
                const isDark = bestStreak.team === 'dark';
                const oddYes = isDark ? mOdds.set1.dark : mOdds.set1.light;
                const oddNo = isDark ? mOdds.set1.light : mOdds.set1.dark;
                candidates.push({
                    id: 'spec_streak_set1',
                    version: 2,
                    category: '🔥 OTWARCIE NA FALI',
                    type: 'streak_set1',
                    title: `Seria ${pShort} (${bestStreak.streak}W): wygra 1. seta?`,
                    desc: `${pShort} ma ${bestStreak.streak} wygrane z rzędu — czy jego ekipa otworzy mecz 1. setem?`,
                    relevance: specialRelevance('spec_streak_set1', bestStreak.streak >= 3 ? 0 : -120),
                    options: [
                        { id: 'yes', label: 'TAK', slipLabel: `${pShort}: 1. Set (TAK)`, odds: oddYes, targetTeam: bestStreak.team },
                        { id: 'no', label: 'NIE', slipLabel: `${pShort}: 1. Set (NIE)`, odds: oddNo, targetTeam: bestStreak.team }
                    ]
                });
            }

            // 6. 🔪 MECZ NA ŻYLETKI (min. 2 sety zakończone różnicą <= 2 pkt — kalibrowane z historii ligi)
            const pCloseSets = Math.max(0.20, Math.min(0.55, baseline.closeSetsRate - 0.28 * disparity));
            const oddCloseYes = clampOdd(0.93 / pCloseSets, 1.65, 4.40);
            const oddCloseNo = clampOdd(0.93 / (1 - pCloseSets), 1.18, 2.20);
            candidates.push({
                id: 'spec_close_sets',
                version: 2,
                category: '🔪 MECZ NA ŻYLETKI',
                type: 'close_sets',
                title: 'Min. 2 sety różnicą ≤ 2 pkt?',
                desc: 'Co najmniej dwie partie kończą się na styku (np. 25:23, 26:24, 15:13).',
                relevance: specialRelevance('spec_close_sets'),
                options: [
                    { id: 'yes', label: 'TAK', slipLabel: 'Mecz na żyletki: TAK', odds: oddCloseYes },
                    { id: 'no', label: 'NIE', slipLabel: 'Mecz na żyletki: NIE', odds: oddCloseNo }
                ]
            });

            // 7. 💣 MVP Z PRZEGRANEJ EKIPY
            const pLoserMvp = Math.max(0.14, Math.min(0.28, 0.22 - 0.16 * disparity));
            const oddLoserYes = clampOdd(0.93 / pLoserMvp, 3.10, 5.80);
            const oddLoserNo = clampOdd(0.93 / (1 - pLoserMvp), 1.14, 1.32);
            candidates.push({
                id: 'spec_loser_mvp',
                version: 2,
                category: '💣 MVP Z PRZEGRANEJ EKIPY',
                type: 'loser_mvp',
                title: 'Czy MVP trafi do przegranej drużyny?',
                desc: 'Brak głosów lub remis MVP między ekipami = zwrot (1.00).',
                relevance: specialRelevance('spec_loser_mvp'),
                options: [
                    { id: 'yes', label: 'TAK', slipLabel: 'MVP z przegranej ekipy: TAK', odds: oddLoserYes },
                    { id: 'no', label: 'NIE', slipLabel: 'MVP z przegranej ekipy: NIE', odds: oddLoserNo }
                ]
            });

            // 8. 🗳️ WYRAŹNY KRÓL MVP (> 40% wszystkich głosów MVP)
            const pLandslide = Math.max(0.28, Math.min(0.62, baseline.mvpLandslideRate));
            const oddLandYes = clampOdd(0.93 / pLandslide, 1.48, 3.20);
            const oddLandNo = clampOdd(0.93 / (1 - pLandslide), 1.38, 2.65);
            candidates.push({
                id: 'spec_mvp_landslide',
                version: 2,
                category: '🗳️ WYRAŹNY KRÓL MVP',
                type: 'mvp_landslide',
                title: 'Zwycięzca MVP zgarnie > 40% głosów?',
                desc: 'Niezależne od wyniku meczu • 0 głosów = zwrot (1.00).',
                relevance: specialRelevance('spec_mvp_landslide'),
                options: [
                    { id: 'yes', label: 'TAK', slipLabel: 'Król MVP (>40% gł.): TAK', odds: oddLandYes },
                    { id: 'no', label: 'NIE', slipLabel: 'Król MVP (>40% gł.): NIE', odds: oddLandNo }
                ]
            });

            // 9. 🌈 4 RÓŻNYCH LAUREATÓW (Czapa, Gwóźdź, Ryba, Serwis — każdy ktoś inny)
            const pFour = Math.max(0.28, Math.min(0.68, baseline.fourWinnersRate));
            const oddFourYes = clampOdd(0.93 / pFour, 1.38, 3.15);
            const oddFourNo = clampOdd(0.93 / (1 - pFour), 1.40, 3.10);
            candidates.push({
                id: 'spec_four_winners',
                version: 2,
                category: '🌈 4 RÓŻNYCH LAUREATÓW',
                type: 'four_winners',
                title: 'Każda z 4 nagród za akcje dla innej osoby?',
                desc: 'Czapa, Gwóźdź, Ryba i Serwis bez dubletu • brak głosów w kategorii = zwrot.',
                relevance: specialRelevance('spec_four_winners'),
                options: [
                    { id: 'yes', label: 'TAK', slipLabel: '4 różnych laureatów: TAK', odds: oddFourYes },
                    { id: 'no', label: 'NIE', slipLabel: '4 różnych laureatów: NIE', odds: oddFourNo }
                ]
            });

            candidates.sort((a, b) => {
                if (b.relevance !== a.relevance) return b.relevance - a.relevance;
                return String(a.id).localeCompare(String(b.id));
            });
            const selected = candidates.slice(0, 3);

            // 🔥 SUPERKURS DNIA (+15%): deterministycznie dokładnie 1 z 3 smaczków dostaje podbite kursy ×1.15!
            if (selected.length > 0) {
                const superIdx = dateSeed % selected.length;
                const boostTarget = selected[superIdx];
                boostTarget.isSuperkurs = true;
                boostTarget.superkursPct = 15;
                boostTarget.options = (boostTarget.options || []).map(opt => {
                    const baseOdds = Number(opt.odds) || 1.85;
                    const boostedOdds = Number((baseOdds * TYPER_SUPERKURS_MULT).toFixed(2));
                    return {
                        ...opt,
                        baseOdds,
                        odds: boostedOdds,
                        isSuperkurs: true
                    };
                });
            }

            return selected;
        }

        // ================= PEŁNE MROŻENIE KURSÓW PRZEDMECZOWYCH (SNAPSHOT) =================
        function getMatchTyperMarkets(match) {
            if (!match) return null;
            const darkPlayers = (match.teams?.dark || []).filter(Boolean);
            const lightPlayers = (match.teams?.light || []).filter(Boolean);
            const hasSquads = (darkPlayers.length > 0 && lightPlayers.length > 0);
            const teamsSig = getMatchTeamsSignature(match, true);
            const isLocked = isMatchBettingLocked(match);
            const hasScore = Boolean(match.score);
            const hasPredictions = Boolean(match.predictions && Object.keys(match.predictions).length > 0);
            const snapMatchesTeams = doesSnapshotMatchCurrentTeams(match, match.typerSnapshot);

            if (match.typerSnapshot && match.typerSnapshot.version === TYPER_V2_VERSION && match.typerSnapshot.marketOdds?.setHandicap && match.typerSnapshot.marketOdds?.pointHandicap) {
                const isSchema21 = Boolean(
                    match.typerSnapshot.schema === TYPER_SNAPSHOT_SCHEMA &&
                    match.typerSnapshot.marketOdds?.after2Sets &&
                    match.typerSnapshot.marketOdds?.teamPoints &&
                    match.typerSnapshot.marketOdds?.totalPoints?.altLines
                );
                if (isLocked || hasScore || (hasPredictions && snapMatchesTeams)) {
                    if (isSchema21) return match.typerSnapshot;
                    // Zachowaj 100% zamrożonych kursów z v2, dograj bezpieczne fallbacki 2.1 tylko do wyświetlenia bez mutacji
                    const snapOdds = match.typerSnapshot.odds || { darkOdds: 1.85, lightOdds: 1.85 };
                    const fallbackMkt = calculateMatchMarketsOdds(snapOdds.darkOdds, snapOdds.lightOdds, match, snapOdds);
                    const snapTp = match.typerSnapshot.marketOdds.totalPoints || fallbackMkt.totalPoints;
                    let mergedAltLines = snapTp.altLines;
                    if (!mergedAltLines) {
                        const baseLine = Number(snapTp.line) || Number(fallbackMkt.totalPoints.line) || 174.5;
                        const sigma = 21;
                        const lowL = Number((baseLine - 14).toFixed(1));
                        const highL = Number((baseLine + 14).toFixed(1));
                        const pULow = Math.max(0.18, Math.min(0.42, approxNormalCdf((lowL - baseLine) / sigma)));
                        const pUHigh = Math.max(0.58, Math.min(0.82, approxNormalCdf((highL - baseLine) / sigma)));
                        const clampO = (val, minV, maxV) => Number(Math.max(minV, Math.min(maxV, val)).toFixed(2));
                        mergedAltLines = {
                            low: { key: 'low', label: 'Bezpieczny', line: lowL, under: clampO(0.93 / pULow, 2.20, 4.80), over: clampO(0.93 / (1 - pULow), 1.14, 1.55) },
                            main: { key: 'main', label: 'Główny', line: baseLine, under: Number(snapTp.under) || 1.85, over: Number(snapTp.over) || 1.85 },
                            high: { key: 'high', label: 'Ryzykowny', line: highL, under: clampO(0.93 / pUHigh, 1.14, 1.55), over: clampO(0.93 / (1 - pUHigh), 2.20, 4.80) }
                        };
                    }
                    return {
                        ...match.typerSnapshot,
                        marketOdds: {
                            ...fallbackMkt,
                            ...match.typerSnapshot.marketOdds,
                            after2Sets: match.typerSnapshot.marketOdds.after2Sets || fallbackMkt.after2Sets,
                            teamPoints: match.typerSnapshot.marketOdds.teamPoints || fallbackMkt.teamPoints,
                            totalPoints: {
                                ...fallbackMkt.totalPoints,
                                ...snapTp,
                                altLines: mergedAltLines
                            }
                        }
                    };
                }
                if (hasPredictions && isSchema21 && snapMatchesTeams) {
                    return match.typerSnapshot;
                }
            }

            const odds = (typeof getMatchOdds === 'function')
                ? getMatchOdds(match)
                : { darkProb: 50, lightProb: 50, darkOdds: 1.85, lightOdds: 1.85, isBalanced: true, favourite: 'even' };
            const marketOdds = calculateMatchMarketsOdds(odds.darkOdds, odds.lightOdds, match, odds);
            const mvpSquads = hasSquads ? calculateMvpOddsForMatch(darkPlayers, lightPlayers, match, odds) : { dark: [], light: [] };

            let specialMarkets = [];
            if (hasSquads) {
                if ((isLocked || hasScore) && Array.isArray(match.specialMarkets) && match.specialMarkets.length > 0) {
                    specialMarkets = match.specialMarkets;
                } else {
                    specialMarkets = generateSpecialMatchMarkets(match, darkPlayers, lightPlayers, odds, mvpSquads, marketOdds);
                }
            }

            return {
                version: TYPER_V2_VERSION,
                schema: TYPER_SNAPSHOT_SCHEMA,
                teamsSig,
                odds,
                marketOdds,
                mvpSquads,
                specialMarkets
            };
        }

        function freezeMatchTyperSnapshot(match) {
            if (!match) return null;
            const darkPlayers = (match.teams?.dark || []).filter(Boolean);
            const lightPlayers = (match.teams?.light || []).filter(Boolean);
            if (darkPlayers.length === 0 || lightPlayers.length === 0) return null;

            const isLocked = (typeof isMatchBettingLocked === 'function') ? isMatchBettingLocked(match) : false;
            const hasPredictions = Boolean(match.predictions && Object.keys(match.predictions).length > 0);
            const snapMatchesTeams = doesSnapshotMatchCurrentTeams(match, match.typerSnapshot);
            if (match.typerSnapshot && match.typerSnapshot.version === TYPER_V2_VERSION) {
                const isSchema21 = match.typerSnapshot.schema === TYPER_SNAPSHOT_SCHEMA;
                if (isLocked || match.score || (snapMatchesTeams && (hasPredictions || isSchema21))) {
                    if (!match.odds && match.typerSnapshot.odds) match.odds = match.typerSnapshot.odds;
                    return match.typerSnapshot;
                }
            }

            const snap = getMatchTyperMarkets(match);
            if (snap) {
                snap.frozenAt = getAuthoritativeNow().toISOString();
                if (snap.odds) {
                    snap.odds = { ...snap.odds, teamsSig: snap.teamsSig || getMatchTeamsSignature(match, true) };
                }
                const cleanSnap = stripUndefinedForFirebase(snap);
                match.typerSnapshot = cleanSnap;
                if (cleanSnap.odds) {
                    match.odds = cleanSnap.odds;
                }
                if (Array.isArray(cleanSnap.specialMarkets) && cleanSnap.specialMarkets.length > 0) {
                    match.specialMarkets = cleanSnap.specialMarkets;
                }
                return cleanSnap;
            }
            return null;
        }

