        // ================= TAB 6: ROZBUDOWANY SYSTEM ODZNAK I STATYSTYK =================
        function calculatePlayerCareerOutcomes(playerName, beforeMatch = null, stateObj = AppState) {
            if (!playerName) return { all: [], recent: [], totalWins: 0, totalLosses: 0 };
            const allMatches = [];
            Object.keys(stateObj?.months || {}).forEach(mName => {
                (stateObj.months[mName]?.matches || []).forEach(m => {
                    if (!m || m.isCancelled) return;
                    if (beforeMatch) {
                        if (m === beforeMatch || (beforeMatch.date && m.date && m.date >= beforeMatch.date)) return;
                    }
                    allMatches.push(m);
                });
            });

            allMatches.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
            const outcomes = [];

            allMatches.forEach(m => {
                if (!m.score || !m.teams) return;
                const { dark, light } = getCanonicalMatchSquadTeams(m);
                const isDark = dark.includes(playerName);
                const isLight = light.includes(playerName);
                if (!isDark && !isLight) return;

                const parsed = parseMatchOutcome(m.score);
                if (!parsed || !parsed.winner) return;

                if (isDark) {
                    outcomes.push(parsed.winner === 'dark' ? 'W' : 'L');
                } else if (isLight) {
                    outcomes.push(parsed.winner === 'light' ? 'W' : 'L');
                }
            });

            const totalWins = outcomes.filter(o => o === 'W').length;
            const totalLosses = outcomes.filter(o => o === 'L').length;
            return {
                all: outcomes,
                recent: outcomes.slice(-5),
                totalWins,
                totalLosses
            };
        }

        function calculatePlayerForm(playerName) {
            return calculatePlayerCareerOutcomes(playerName).recent;
        }

        // ================= TAB 6: ROZBUDOWANY SYSTEM ODZNAK I STATYSTYK =================
        const ALL_BADGES_DEFINITIONS = [
            {
                id: "orchestra",
                icon: "🎻",
                name: "Człowiek Orkiestra",
                tier: "legendary",
                tierLabel: "Legenda",
                borderClass: "border-purple-500/50 hover:border-purple-300",
                badgePillClass: "bg-purple-950 text-purple-300 border-purple-700/80",
                desc: "Min. 1x nagroda w każdej z 4 kategorii (Blok, Atak, Obrona, Serwis)",
                detailedReq: "Wymaga zdobycia przynajmniej raz nagrody MVP w głosowaniach na Czapę (blok), Gwóźdź (atak), Obronę i Serwis."
            },
            {
                id: "mvp_dominator",
                icon: "🌟",
                name: "Dominator MVP",
                tier: "legendary",
                tierLabel: "Legenda",
                borderClass: "border-amber-500/50 hover:border-amber-300",
                badgePillClass: "bg-amber-950 text-amber-300 border-amber-700/80",
                desc: "Zdobył oficjalny tytuł MVP meczu co najmniej 4 razy w sezonie",
                detailedReq: "Najwyższe indywidualne wyróżnienie ligowe za regularne przewodzenie drużynie do zwycięstw (min. 4x MVP)."
            },
            {
                id: "mvp_star",
                icon: "👑",
                name: "MVP Star",
                tier: "epic",
                tierLabel: "Elitarna",
                borderClass: "border-amber-400/40 hover:border-amber-300",
                badgePillClass: "bg-amber-950/80 text-amber-300 border-amber-800/80",
                desc: "Min. 2 tytuły MVP meczu",
                detailedReq: "Min. 2 wygrane w oficjalnym głosowaniu na MVP."
            },
            {
                id: "voice_of_people",
                icon: "🎯",
                name: "Głos Ludu",
                tier: "epic",
                tierLabel: "Elitarna",
                borderClass: "border-sky-500/40 hover:border-sky-300",
                badgePillClass: "bg-sky-950 text-sky-300 border-sky-700/80",
                desc: "MVP z min. 55% głosów w jednym meczu (min. 4 głosy)",
                detailedReq: "Min. 55% głosów na MVP w jednym meczu (min. 4 głosy)."
            },
            {
                id: "win_streak",
                icon: "🔥",
                name: "W Zwycięskim Cugu",
                tier: "rare",
                tierLabel: "Mistrzowska",
                borderClass: "border-orange-500/40 hover:border-orange-300",
                badgePillClass: "bg-orange-950 text-orange-300 border-orange-700/80",
                desc: "Seria min. 3 wygranych z rzędu w meczach z wynikiem",
                detailedReq: "Min. 3 zwycięstwa z rzędu w meczach z oficjalnym wynikiem."
            },
            {
                id: "tiebreak_king",
                icon: "⚔️",
                name: "Król 5. Seta",
                tier: "rare",
                tierLabel: "Mistrzowska",
                borderClass: "border-rose-500/40 hover:border-rose-300",
                badgePillClass: "bg-rose-950 text-rose-300 border-rose-700/80",
                desc: "Min. 3 wygrane tie-breaki (3:2 / 2:3)",
                detailedReq: "Min. 3 wygrane w decydującym 5. secie."
            },
            {
                id: "chameleon",
                icon: "🔀",
                name: "Kameleon Parkietu",
                tier: "challenge",
                tierLabel: "Wyzwanie",
                borderClass: "border-indigo-500/40 hover:border-indigo-300",
                badgePillClass: "bg-indigo-950 text-indigo-300 border-indigo-700/80",
                desc: "Min. 3 wygrane u Ciemnych i min. 3 u Jasnych",
                detailedReq: "Min. 3 zwycięstwa po obu stronach siatki."
            },
            {
                id: "iron_streak",
                icon: "🦾",
                name: "Żelazna Seria",
                tier: "challenge",
                tierLabel: "Wyzwanie",
                borderClass: "border-teal-500/40 hover:border-teal-300",
                badgePillClass: "bg-teal-950 text-teal-300 border-teal-700/80",
                desc: "Min. 8 meczów z rzędu bez pauzy",
                detailedReq: "8 kolejnych rozegranych piątków bez nieobecności."
            },
            {
                id: "veteran_20",
                icon: "💎",
                name: "Klub 20+",
                tier: "challenge",
                tierLabel: "Prestiż",
                borderClass: "border-cyan-500/40 hover:border-cyan-300",
                badgePillClass: "bg-cyan-950 text-cyan-300 border-cyan-700/80",
                desc: "Min. 20 rozegranych spotkań",
                detailedReq: "Próg 20 rozegranych spotkań w lidze."
            },
            {
                id: "remontada",
                icon: "🔄",
                name: "Wielka Remontada",
                tier: "challenge",
                tierLabel: "Prestiż",
                borderClass: "border-emerald-500/40 hover:border-emerald-300",
                badgePillClass: "bg-emerald-950 text-emerald-300 border-emerald-700/80",
                desc: "Wygrana 3:2 po przegrywaniu 0:2 w setach",
                detailedReq: "Odwrócenie wyniku od 0:2 do 3:2 w jednym meczu."
            },
            {
                id: "oracle",
                icon: "🔮",
                name: "Wyrocznia Parkietu",
                tier: "epic",
                tierLabel: "Elitarna",
                borderClass: "border-purple-500/50 hover:border-purple-300",
                badgePillClass: "bg-purple-950 text-purple-300 border-purple-700/80",
                desc: "Min. 2 trafione dokładne wyniki w Lidze Typerów",
                detailedReq: "Dokładny wynik setów trafiony min. 2 razy w Typerze."
            },
            {
                id: "bad_luck_bettor",
                icon: "📉",
                name: "Pechowy Bukmacher",
                tier: "challenge",
                tierLabel: "Pocieszenie",
                borderClass: "border-rose-500/40 hover:border-rose-300",
                badgePillClass: "bg-rose-950 text-rose-300 border-rose-700/80",
                desc: "Min. 3 nietrafione kupony w Lidze Typerów",
                detailedReq: "Nagroda pocieszenia za co najmniej 3 przegrane typy."
            }
        ];

        // ================= SEZON 2027+: 28 ODZNAK (18 BOISKO + 10 TYPER) =================
        const BADGES_2027_DEFINITIONS = [
            // --- BOISKO, FORMA & NAGRODY (18) ---
            {
                id: "orchestra", category: "court", icon: "🎻", name: "Człowiek Orkiestra",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-purple-500/50 hover:border-purple-300",
                badgePillClass: "bg-purple-950 text-purple-300 border-purple-700/80",
                desc: "Min. 3x w każdej z 4 nagród (Blok, Atak, Obrona, Serwis)"
            },
            {
                id: "mvp_dominator", category: "court", icon: "🌟", name: "Dominator MVP",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-amber-500/50 hover:border-amber-300",
                badgePillClass: "bg-amber-950 text-amber-300 border-amber-700/80",
                desc: "Min. 8 tytułów MVP meczu w sezonie"
            },
            {
                id: "double_crown", category: "court", icon: "🏆", name: "Podwójna Korona",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-amber-500/50 hover:border-amber-300",
                badgePillClass: "bg-amber-950 text-amber-300 border-amber-700/80",
                desc: "Min. 4x w sezonie: MVP meczu + nagroda za akcję w 1 meczu"
            },
            {
                id: "mvp_b2b", category: "court", icon: "🔁", name: "Back-to-Back MVP",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-purple-500/50 hover:border-purple-300",
                badgePillClass: "bg-purple-950 text-purple-300 border-purple-700/80",
                desc: "2x MVP z rzędu w swoich kolejnych występach"
            },
            {
                id: "mvp_star", category: "court", icon: "👑", name: "MVP Star",
                tier: "epic", tierLabel: "Elitarna",
                borderClass: "border-amber-400/40 hover:border-amber-300",
                badgePillClass: "bg-amber-950/80 text-amber-300 border-amber-800/80",
                desc: "Min. 4 tytuły MVP meczu w sezonie"
            },
            {
                id: "voice_of_people", category: "court", icon: "🎯", name: "Głos Ludu",
                tier: "epic", tierLabel: "Elitarna",
                borderClass: "border-sky-500/40 hover:border-sky-300",
                badgePillClass: "bg-sky-950 text-sky-300 border-sky-700/80",
                desc: "MVP z min. 65% głosów w jednym meczu (min. 6 głosów)"
            },
            {
                id: "award_specialist", category: "court", icon: "🧱", name: "Specjalista Parkietu",
                tier: "epic", tierLabel: "Elitarna",
                borderClass: "border-sky-500/40 hover:border-sky-300",
                badgePillClass: "bg-sky-950 text-sky-300 border-sky-700/80",
                desc: "Min. 8x ta sama nagroda za akcję w sezonie"
            },
            {
                id: "win_streak", category: "court", icon: "🔥", name: "W Zwycięskim Cugu",
                tier: "rare", tierLabel: "Mistrzowska",
                borderClass: "border-orange-500/40 hover:border-orange-300",
                badgePillClass: "bg-orange-950 text-orange-300 border-orange-700/80",
                desc: "Seria min. 6 wygranych z rzędu"
            },
            {
                id: "tiebreak_king", category: "court", icon: "⚔️", name: "Król 5. Seta",
                tier: "rare", tierLabel: "Mistrzowska",
                borderClass: "border-rose-500/40 hover:border-rose-300",
                badgePillClass: "bg-rose-950 text-rose-300 border-rose-700/80",
                desc: "Min. 8 wygranych tie-breaków (3:2)"
            },
            {
                id: "giant_killer", category: "court", icon: "🏹", name: "Pogromca Faworytów",
                tier: "rare", tierLabel: "Mistrzowska",
                borderClass: "border-orange-500/40 hover:border-orange-300",
                badgePillClass: "bg-orange-950 text-orange-300 border-orange-700/80",
                desc: "Min. 3 wygrane jako underdog (kurs ≥ 2.15)"
            },
            {
                id: "sweep_master", category: "court", icon: "🚜", name: "Walec 3:0",
                tier: "rare", tierLabel: "Mistrzowska",
                borderClass: "border-emerald-500/40 hover:border-emerald-300",
                badgePillClass: "bg-emerald-950 text-emerald-300 border-emerald-700/80",
                desc: "Min. 4 wygrane do zera (3:0) w sezonie"
            },
            {
                id: "chameleon", category: "court", icon: "🔀", name: "Kameleon Parkietu",
                tier: "challenge", tierLabel: "Wyzwanie",
                borderClass: "border-teal-500/40 hover:border-teal-300",
                badgePillClass: "bg-teal-950 text-teal-300 border-teal-700/80",
                desc: "Min. 8 wygranych u Ciemnych i 8 u Jasnych"
            },
            {
                id: "iron_streak", category: "court", icon: "🦾", name: "Żelazna Seria",
                tier: "challenge", tierLabel: "Wyzwanie",
                borderClass: "border-emerald-500/40 hover:border-emerald-300",
                badgePillClass: "bg-emerald-950 text-emerald-300 border-emerald-700/80",
                desc: "Seria min. 16 meczów z rzędu bez pauzy"
            },
            {
                id: "perfect_months", category: "court", icon: "📅", name: "Żelazne Miesiące",
                tier: "challenge", tierLabel: "Wyzwanie",
                borderClass: "border-teal-500/40 hover:border-teal-300",
                badgePillClass: "bg-teal-950 text-teal-300 border-teal-700/80",
                desc: "4 pełne miesiące ze 100% obecnością (min. 4 mecze)"
            },
            {
                id: "veteran_35", category: "court", icon: "💎", name: "Klub 35+",
                tier: "challenge", tierLabel: "Prestiż",
                borderClass: "border-cyan-500/40 hover:border-cyan-300",
                badgePillClass: "bg-cyan-950 text-cyan-300 border-cyan-700/80",
                desc: "Min. 35 rozegranych meczów w sezonie"
            },
            {
                id: "deuce_nerves", category: "court", icon: "🧊", name: "Nerwy ze Stali",
                tier: "challenge", tierLabel: "Prestiż",
                borderClass: "border-cyan-500/40 hover:border-cyan-300",
                badgePillClass: "bg-cyan-950 text-cyan-300 border-cyan-700/80",
                desc: "Min. 14 wygranych setów na przewagi (26:24+ / 16:14+)"
            },
            {
                id: "golden_duo", category: "court", icon: "🤝", name: "Zgrany Duet",
                tier: "challenge", tierLabel: "Prestiż",
                borderClass: "border-indigo-500/40 hover:border-indigo-300",
                badgePillClass: "bg-indigo-950 text-indigo-300 border-indigo-700/80",
                desc: "Min. 10 wspólnych wygranych z tym samym partnerem"
            },
            {
                id: "remontada", category: "court", icon: "🔄", name: "Wielka Remontada",
                tier: "challenge", tierLabel: "Prestiż",
                borderClass: "border-indigo-500/40 hover:border-indigo-300",
                badgePillClass: "bg-indigo-950 text-indigo-300 border-indigo-700/80",
                desc: "Wygrana 3:2 po przegrywaniu 0:2 w setach"
            },

            // --- LIGA TYPERÓW 2027 (10) ---
            {
                id: "ako_king", category: "typer", icon: "🎰", name: "Król Tasiemek",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-amber-500/50 hover:border-amber-300",
                badgePillClass: "bg-amber-950 text-amber-300 border-amber-700/80",
                desc: "Wygrane AKO z kursem ≥ 8.00 (min. 3 zdarzenia)"
            },
            {
                id: "typer_shark", category: "typer", icon: "💰", name: "Rekin Typera",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-purple-500/50 hover:border-purple-300",
                badgePillClass: "bg-purple-950 text-purple-300 border-purple-700/80",
                desc: "Min. 50.00 pkt w Lidze Typerów w sezonie"
            },
            {
                id: "oracle", category: "typer", icon: "🔮", name: "Wyrocznia Parkietu",
                tier: "epic", tierLabel: "Elitarna",
                borderClass: "border-fuchsia-500/40 hover:border-fuchsia-300",
                badgePillClass: "bg-fuchsia-950 text-fuchsia-300 border-fuchsia-700/80",
                desc: "Min. 6 trafionych dokładnych wyników setów"
            },
            {
                id: "superkurs_sniper", category: "typer", icon: "⚡", name: "Snajper Superkursu",
                tier: "epic", tierLabel: "Elitarna",
                borderClass: "border-amber-400/40 hover:border-amber-300",
                badgePillClass: "bg-amber-950/80 text-amber-300 border-amber-800/80",
                desc: "Min. 5x trafiony Superkurs / Hit Kolejki"
            },
            {
                id: "mvp_prophet", category: "typer", icon: "🧠", name: "Jasnowidz MVP",
                tier: "epic", tierLabel: "Elitarna",
                borderClass: "border-fuchsia-500/40 hover:border-fuchsia-300",
                badgePillClass: "bg-fuchsia-950 text-fuchsia-300 border-fuchsia-700/80",
                desc: "Min. 3x trafiony dokładny zawodnik MVP"
            },
            {
                id: "hot_hand", category: "typer", icon: "🔥", name: "Gorąca Ręka",
                tier: "rare", tierLabel: "Mistrzowska",
                borderClass: "border-orange-500/40 hover:border-orange-300",
                badgePillClass: "bg-orange-950 text-orange-300 border-orange-700/80",
                desc: "Seria min. 4 wygranych kuponów z rzędu"
            },
            {
                id: "cool_head", category: "typer", icon: "🎯", name: "Chłodna Głowa",
                tier: "rare", tierLabel: "Mistrzowska",
                borderClass: "border-sky-500/40 hover:border-sky-300",
                badgePillClass: "bg-sky-950 text-sky-300 border-sky-700/80",
                desc: "Skuteczność ≥ 55% przy min. 18 kuponach"
            },
            {
                id: "h2h_hunter", category: "typer", icon: "🥊", name: "Łowca H2H",
                tier: "challenge", tierLabel: "Wyzwanie",
                borderClass: "border-teal-500/40 hover:border-teal-300",
                badgePillClass: "bg-teal-950 text-teal-300 border-teal-700/80",
                desc: "Min. 7x trafiony pojedynek 1v1 (H2H)"
            },
            {
                id: "typer_veteran", category: "typer", icon: "🎟️", name: "Weteran Typera",
                tier: "challenge", tierLabel: "Prestiż",
                borderClass: "border-cyan-500/40 hover:border-cyan-300",
                badgePillClass: "bg-cyan-950 text-cyan-300 border-cyan-700/80",
                desc: "Min. 30 rozliczonych kuponów w sezonie"
            },
            {
                id: "bad_luck_bettor", category: "typer", icon: "📉", name: "Pechowy Bukmacher",
                tier: "challenge", tierLabel: "Pocieszenie",
                borderClass: "border-rose-500/40 hover:border-rose-300",
                badgePillClass: "bg-rose-950 text-rose-300 border-rose-700/80",
                desc: "Seria min. 6 przegranych kuponów z rzędu"
            }
        ];

        // ================= KAMIENIE MILOWE KARIERY (ALL-TIME — 6 ODZNAK) =================
        const CAREER_MILESTONE_BADGES_DEFINITIONS = [
            {
                id: "career_50", category: "court", icon: "🏛️", name: "Klub 50+",
                tier: "challenge", tierLabel: "Kariera",
                borderClass: "border-cyan-500/50 hover:border-cyan-300",
                badgePillClass: "bg-cyan-950 text-cyan-300 border-cyan-700/80",
                desc: "Min. 50 rozegranych meczów w karierze"
            },
            {
                id: "career_100", category: "court", icon: "🏟️", name: "Klub 100+",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-amber-500/50 hover:border-amber-300",
                badgePillClass: "bg-amber-950 text-amber-300 border-amber-700/80",
                desc: "Min. 100 rozegranych meczów w karierze"
            },
            {
                id: "career_mvp_10", category: "court", icon: "👑", name: "Legenda Hali",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-purple-500/50 hover:border-purple-300",
                badgePillClass: "bg-purple-950 text-purple-300 border-purple-700/80",
                desc: "Min. 10 tytułów MVP meczu w karierze"
            },
            {
                id: "career_awards_20", category: "court", icon: "🏅", name: "Kolekcjoner Nagród",
                tier: "epic", tierLabel: "Kariera",
                borderClass: "border-sky-500/40 hover:border-sky-300",
                badgePillClass: "bg-sky-950 text-sky-300 border-sky-700/80",
                desc: "Min. 20 nagród za akcję w karierze"
            },
            {
                id: "career_typer_100", category: "typer", icon: "🎯", name: "Mistrz Typera All-Time",
                tier: "legendary", tierLabel: "Legenda",
                borderClass: "border-fuchsia-500/50 hover:border-fuchsia-300",
                badgePillClass: "bg-fuchsia-950 text-fuchsia-300 border-fuchsia-700/80",
                desc: "Min. 100.00 pkt w Lidze Typerów w karierze"
            },
            {
                id: "career_seasons_2", category: "court", icon: "🗓️", name: "Weteran Sezonów",
                tier: "challenge", tierLabel: "Kariera",
                borderClass: "border-emerald-500/40 hover:border-emerald-300",
                badgePillClass: "bg-emerald-950 text-emerald-300 border-emerald-700/80",
                desc: "Rozegrane mecze w min. 2 sezonach ligowych"
            }
        ];

        // ================= USTANDARYZOWANA PALETA KOLORÓW RANG ODZNAK (100% SPÓJNA W 2026, 2027 I ALL-TIME) =================
        const BADGE_TIER_STYLE_MAP = {
            'Legenda': {
                borderClass: 'badge-tier-legenda border-amber-500/55 hover:border-amber-300',
                badgePillClass: 'bg-amber-950 text-amber-300 border-amber-600/80'
            },
            'Elitarna': {
                borderClass: 'badge-tier-elitarna border-purple-500/50 hover:border-purple-300',
                badgePillClass: 'bg-purple-950 text-purple-300 border-purple-700/80'
            },
            'Mistrzowska': {
                borderClass: 'badge-tier-mistrzowska border-orange-500/50 hover:border-orange-300',
                badgePillClass: 'bg-orange-950 text-orange-300 border-orange-700/80'
            },
            'Wyzwanie': {
                borderClass: 'badge-tier-wyzwanie border-teal-500/45 hover:border-teal-300',
                badgePillClass: 'bg-teal-950 text-teal-300 border-teal-700/80'
            },
            'Prestiż': {
                borderClass: 'badge-tier-prestiz border-cyan-500/45 hover:border-cyan-300',
                badgePillClass: 'bg-cyan-950 text-cyan-300 border-cyan-700/80'
            },
            'Kariera': {
                borderClass: 'badge-tier-kariera border-fuchsia-500/50 hover:border-fuchsia-300',
                badgePillClass: 'bg-fuchsia-950 text-fuchsia-300 border-fuchsia-700/80'
            },
            'Pocieszenie': {
                borderClass: 'badge-tier-pocieszenie border-rose-500/45 hover:border-rose-300',
                badgePillClass: 'bg-rose-950 text-rose-300 border-rose-700/80'
            }
        };

        function getStandardBadgeTierStyle(def) {
            const label = String(def?.tierLabel || '').trim();
            return BADGE_TIER_STYLE_MAP[label] || {
                borderClass: def?.borderClass || 'border-slate-700',
                badgePillClass: def?.badgePillClass || 'bg-slate-900 text-slate-300 border-slate-700'
            };
        }

        function isSeason2027BadgeRuleYear(yearKey) {
            if (!yearKey || yearKey === 'all') return false;
            const n = parseInt(String(yearKey), 10);
            return !isNaN(n) && n >= 2027;
        }

        function getBadgeDefinitionsForYear(yearKey) {
            if (isSeason2027BadgeRuleYear(yearKey)) return BADGES_2027_DEFINITIONS;
            if (yearKey === '2026') {
                return ALL_BADGES_DEFINITIONS.map(d => ({
                    ...d,
                    category: (d.id === 'oracle' || d.id === 'bad_luck_bettor') ? 'typer' : 'court'
                }));
            }
            // Dla 'all' (Kariera): pełny katalog sezonowy (2027+ uzupełniony o stare ID z 2026 jak veteran_20)
            const merged = [...BADGES_2027_DEFINITIONS];
            const seen = new Set(merged.map(d => d.id));
            ALL_BADGES_DEFINITIONS.forEach(d => {
                if (!seen.has(d.id)) {
                    merged.push({
                        ...d,
                        category: (d.id === 'oracle' || d.id === 'bad_luck_bettor') ? 'typer' : 'court'
                    });
                    seen.add(d.id);
                }
            });
            return merged;
        }

        function getMatchSpecialAwardWinnersSet(match) {
            const winnersSet = new Set();
            if (!match || !isMvpVotingFinished(match) || !match.specialVotes || typeof match.specialVotes !== 'object') {
                return winnersSet;
            }
            const attendees = getMatchPlayingSquad(match);
            const cats = ['block', 'spike', 'defense', 'serve'];
            const tallies = { block: {}, spike: {}, defense: {}, serve: {} };
            Object.entries(match.specialVotes).forEach(([voter, vObj]) => {
                if (!attendees.includes(voter) || !vObj || typeof vObj !== 'object') return;
                cats.forEach(cat => {
                    const cand = vObj[cat];
                    if (cand && cand !== voter && attendees.includes(cand)) {
                        tallies[cat][cand] = (tallies[cat][cand] || 0) + 1;
                    }
                });
            });
            cats.forEach(cat => {
                let maxV = 0;
                Object.values(tallies[cat]).forEach(v => { if (v > maxV) maxV = v; });
                if (maxV > 0) {
                    Object.entries(tallies[cat]).forEach(([p, cnt]) => {
                        if (cnt === maxV) winnersSet.add(p);
                    });
                }
            });
            return winnersSet;
        }

        function inferYearKeyFromState(stateObj) {
            if (!stateObj || stateObj === AppState) return 'all';
            const yrs = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(stateObj) : [];
            return yrs.length === 1 ? yrs[0] : 'all';
        }

        function calculatePlayerBadgesForSingleSeason(playerName, yearKey, sharedCtx = null) {
            const badges = [];
            if (!playerName) return { badges, totalGames: 0, mvpWins: 0, attendedMatches: 0, attendancePercent: 0 };

            const stateObj = sharedCtx?.state || AppState;
            const use2027Rules = isSeason2027BadgeRuleYear(yearKey);
            const baseGames = (stateObj.base_games && stateObj.base_games[playerName]) || 0;
            let attendedMatches = 0;
            let totalAvailableSeasonMatches = 0;
            let mvpWins = 0;
            let hasUnanimousMvp = false;
            let doubleCrownCount = 0;
            let perfectMonthsCount = 0;

            const todayStr = getLocalDateKey();
            const allSeasonMatches = [];

            // 1. Frekwencja, pełne miesiące 100% i chronologia MVP
            Object.keys(stateObj.months || {}).forEach(mName => {
                const matches = stateObj.months[mName]?.matches || [];
                let heldInMonth = 0;
                let attendedInMonth = 0;
                matches.forEach(m => {
                    if (!m || m.isCancelled) return;
                    allSeasonMatches.push(m);
                    const isPlayedMatch = isMatchHeld(m, todayStr);
                    if (isPlayedMatch) {
                        totalAvailableSeasonMatches++;
                        heldInMonth++;
                        const mainSquad = getMatchPlayingSquad(m);
                        if (mainSquad.includes(playerName)) {
                            attendedMatches++;
                            attendedInMonth++;
                        }
                    }

                    const mWinners = getMatchMvpWinners(m);
                    if (mWinners.includes(playerName)) {
                        mvpWins++;
                        const mvpTally = getMatchMvpTally(m);
                        const totalVotes = mvpTally.totalVotes;
                        const playerVotes = mvpTally.tally[playerName] || 0;
                        const minVotesReq = use2027Rules ? 6 : 4;
                        const minPctReq = use2027Rules ? 0.65 : 0.55;
                        if (totalVotes >= minVotesReq && (playerVotes / totalVotes) >= minPctReq) {
                            hasUnanimousMvp = true;
                        }
                        if (use2027Rules) {
                            const specWinners = getMatchSpecialAwardWinnersSet(m);
                            if (specWinners.has(playerName)) {
                                doubleCrownCount++;
                            }
                        }
                    }
                });
                if (heldInMonth >= 4 && attendedInMonth === heldInMonth) {
                    perfectMonthsCount++;
                }
            });

            // Back-to-Back MVP (2x MVP z rzędu w swoich kolejnych występach z zakończonym głosowaniem)
            let maxMvpStreak = 0;
            if (use2027Rules) {
                allSeasonMatches.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
                let curMvpStreak = 0;
                allSeasonMatches.forEach(m => {
                    if (!isMvpVotingFinished(m)) return;
                    const mainSquad = getMatchPlayingSquad(m);
                    if (!mainSquad.includes(playerName)) return;
                    const mWinners = getMatchMvpWinners(m);
                    if (mWinners.includes(playerName)) {
                        curMvpStreak++;
                        if (curMvpStreak > maxMvpStreak) maxMvpStreak = curMvpStreak;
                    } else if (mWinners.length > 0) {
                        curMvpStreak = 0;
                    }
                });
            }

            const totalGames = baseGames + attendedMatches;
            const attendancePercent = totalAvailableSeasonMatches > 0 ? Math.round((attendedMatches / totalAvailableSeasonMatches) * 100) : 0;

            // 2. Nagrody specjalne (Człowiek Orkiestra & Specjalista Parkietu)
            const seasonAwards = sharedCtx?.seasonAwards
                || ((typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(stateObj) : null);
            const pAwards = seasonAwards?.playerStats?.[playerName];
            const orchMin = use2027Rules ? 3 : 1;
            const isOrchestra = Boolean(pAwards &&
                pAwards.block?.wins >= orchMin &&
                pAwards.spike?.wins >= orchMin &&
                pAwards.defense?.wins >= orchMin &&
                pAwards.serve?.wins >= orchMin
            );
            let bestSpecCatLabel = '';
            let bestSpecCatWins = 0;
            if (pAwards) {
                const specMeta = [
                    { key: 'block', label: 'Czapa (Blok)' },
                    { key: 'spike', label: 'Gwóźdź (Atak)' },
                    { key: 'defense', label: 'Obrona (Ryba)' },
                    { key: 'serve', label: 'Serwis' }
                ];
                specMeta.forEach(sm => {
                    const w = pAwards[sm.key]?.wins || 0;
                    if (w > bestSpecCatWins) {
                        bestSpecCatWins = w;
                        bestSpecCatLabel = sm.label;
                    }
                });
            }

            // 3. Wyniki z oficjalnych meczów (Ciemni/Jaśni, tie-breaki, 3:0, przewagi, underdog, duet, remontada)
            let darkWins = 0;
            let lightWins = 0;
            let tieBreakWins = 0;
            let remontadaWins = 0;
            let sweep30Wins = 0;
            let underdogWins = 0;
            let deuceSetsWon = 0;
            const duoWinCounts = {};

            allSeasonMatches.forEach(m => {
                if (!m || m.isCancelled || !m.score || !m.teams) return;
                const { dark, light } = getCanonicalMatchSquadTeams(m);
                const isDark = dark.includes(playerName);
                const isLight = light.includes(playerName);
                if (!isDark && !isLight) return;

                const parsed = parseMatchOutcome(m.score);
                if (!parsed || !parsed.winner) return;

                const setsDark = parsed.sDark;
                const setsLight = parsed.sLight;
                const darkWon = parsed.winner === 'dark';
                const lightWon = parsed.winner === 'light';
                const playerWon = (isDark && darkWon) || (isLight && lightWon);
                const isTieBreak = (setsDark === 3 && setsLight === 2) || (setsDark === 2 && setsLight === 3);
                const isSweep30 = (setsDark === 3 && setsLight === 0) || (setsDark === 0 && setsLight === 3);

                if (isDark && darkWon) {
                    darkWins++;
                    if (isTieBreak) tieBreakWins++;
                    if (isSweep30) sweep30Wins++;
                } else if (isLight && lightWon) {
                    lightWins++;
                    if (isTieBreak) tieBreakWins++;
                    if (isSweep30) sweep30Wins++;
                }

                if (use2027Rules && playerWon) {
                    const savedOdds = m.typerSnapshot?.odds || m.odds || null;
                    const myOdds = savedOdds
                        ? Number(isDark ? savedOdds.darkOdds : savedOdds.lightOdds)
                        : 0;
                    if (myOdds >= 2.15) {
                        underdogWins++;
                    }
                    const teammates = isDark ? dark : light;
                    teammates.forEach(tm => {
                        if (tm && tm !== playerName) {
                            duoWinCounts[tm] = (duoWinCounts[tm] || 0) + 1;
                        }
                    });
                }

                // Analiza setów (Remontada + Sety na przewagi)
                const scoreStr = typeof m.score === 'string' ? m.score : '';
                const parenMatch = scoreStr.match(/\(([^()]*)\)\s*$/);
                if (parenMatch && parenMatch[1].trim()) {
                    const setStrings = parenMatch[1].split(',');
                    const validSets = [];
                    for (const sStr of setStrings) {
                        const parts = sStr.trim().split(':');
                        if (parts.length !== 2) continue;
                        const pDark = parseInt(parts[0], 10);
                        const pLight = parseInt(parts[1], 10);
                        if (isNaN(pDark) || isNaN(pLight) || pDark === pLight) continue;
                        validSets.push({ pDark, pLight, darkWon: pDark > pLight, lightWon: pLight > pDark });
                    }
                    if (use2027Rules) {
                        validSets.forEach((st, idx) => {
                            const isDeuce = (typeof isSetDeuceScore === 'function')
                                ? isSetDeuceScore({ scoreA: st.pDark, scoreB: st.pLight }, idx)
                                : (() => {
                                    const hi = Math.max(st.pDark, st.pLight);
                                    const lo = Math.min(st.pDark, st.pLight);
                                    if (idx === 4) return (hi > 15 && lo >= 14 && (hi <= 24 || lo >= 24 || (hi - lo) === 2));
                                    return hi >= 26 && lo >= 24;
                                })();
                            if (isDeuce && ((isDark && st.darkWon) || (isLight && st.lightWon))) {
                                deuceSetsWon++;
                            }
                        });
                    }
                    if (isTieBreak && playerWon && validSets.length >= 5) {
                        if (isDark && darkWon && validSets[0].lightWon && validSets[1].lightWon) {
                            remontadaWins++;
                        } else if (isLight && lightWon && validSets[0].darkWon && validSets[1].darkWon) {
                            remontadaWins++;
                        }
                    }
                }
            });

            let bestDuoPartner = '';
            let bestDuoWins = 0;
            Object.entries(duoWinCounts).forEach(([tm, cnt]) => {
                if (cnt > bestDuoWins) {
                    bestDuoWins = cnt;
                    bestDuoPartner = tm;
                }
            });

            // 4. Seria wygranych
            const careerOutcomes = calculatePlayerCareerOutcomes(playerName, null, stateObj);
            let maxWinStreak = 0;
            let curStreak = 0;
            (careerOutcomes.all || []).forEach(res => {
                if (res === 'W') {
                    curStreak++;
                    if (curStreak > maxWinStreak) maxWinStreak = curStreak;
                } else {
                    curStreak = 0;
                }
            });

            // 5. Seria frekwencji (bez pauzy)
            const pStreaks = sharedCtx?.allStreaks?.[playerName]
                || ((typeof calculatePlayerStreaks === 'function') ? calculatePlayerStreaks(playerName, stateObj) : { current: 0, max: 0 });
            const bestIronStreak = Math.max(pStreaks.max || 0, pStreaks.current || 0);

            // 6. Liga Typerów (wykorzystuje cache z sharedCtx, jeśli dostępny)
            const emptyTyperRecord = { exactSets: 0, lostBets: 0, totalBets: 0, wonBets: 0, totalPoints: 0, bestWinStreak: 0, bestLossStreak: 0, accuracy: 0, superkursHits: 0, mvpHits: 0, h2hHits: 0, bestAko3LegsWin: null };
            const typerRecord = sharedCtx?.typerRecordsMap
                ? (sharedCtx.typerRecordsMap[playerName] || emptyTyperRecord)
                : ((typeof calculatePlayerTyperRecord === 'function')
                    ? calculatePlayerTyperRecord(playerName, stateObj)
                    : emptyTyperRecord);

            if (!use2027Rules) {
                // === KLASYCZNY ZESTAW 2026 (12 ODZNAK — HISTORIA NIENARUSZONA) ===
                if (isOrchestra) {
                    badges.push({
                        id: "orchestra", category: "court", icon: "🎻", name: "Człowiek Orkiestra",
                        tier: "legendary", tierLabel: "Legenda",
                        desc: "Min. 1x nagroda w 4 kategoriach (Blok, Atak, Obrona, Serwis)",
                        title: "Człowiek Orkiestra: Wszechstronny mistrz parkietu (Blok, Atak, Obrona, Serwis)"
                    });
                }
                if (mvpWins >= 4) {
                    badges.push({
                        id: "mvp_dominator", category: "court", icon: "🌟", name: "Dominator MVP",
                        tier: "legendary", tierLabel: "Legenda",
                        desc: `Min. 4x MVP meczu w sezonie (${mvpWins} zdobytych)`,
                        title: `Dominator MVP: ${mvpWins}x MVP meczu w sezonie`
                    });
                }
                if (mvpWins >= 2) {
                    badges.push({
                        id: "mvp_star", category: "court", icon: "👑", name: "MVP Star",
                        tier: "epic", tierLabel: "Elitarna",
                        desc: `Min. 2x MVP meczu w sezonie (${mvpWins} zdobytych)`,
                        title: `MVP Star: ${mvpWins}x MVP meczu`
                    });
                }
                if (hasUnanimousMvp) {
                    badges.push({
                        id: "voice_of_people", category: "court", icon: "🎯", name: "Głos Ludu",
                        tier: "epic", tierLabel: "Elitarna",
                        desc: "Dominujące zwycięstwo w głosowaniu (≥55% głosów w meczu)",
                        title: "Głos Ludu: ≥55% głosów na MVP w meczu"
                    });
                }
                if (maxWinStreak >= 3) {
                    badges.push({
                        id: "win_streak", category: "court", icon: "🔥", name: "W Zwycięskim Cugu",
                        tier: "rare", tierLabel: "Mistrzowska",
                        desc: `Seria min. 3 wygranych z rzędu (${maxWinStreak} z rzędu)`,
                        title: `W Zwycięskim Cugu: ${maxWinStreak} wygranych z rzędu`
                    });
                }
                if (tieBreakWins >= 3) {
                    badges.push({
                        id: "tiebreak_king", category: "court", icon: "⚔️", name: "Król 5. Seta",
                        tier: "rare", tierLabel: "Mistrzowska",
                        desc: `Min. 3 wygrane tie-breaki 3:2 (${tieBreakWins} wygranych)`,
                        title: `Król 5. Seta: ${tieBreakWins} wygranych tie-breaków (3:2)`
                    });
                }
                if (darkWins >= 3 && lightWins >= 3) {
                    badges.push({
                        id: "chameleon", category: "court", icon: "🔀", name: "Kameleon Parkietu",
                        tier: "challenge", tierLabel: "Wyzwanie",
                        desc: `Min. 3 wygrane u Ciemnych i Jasnych (${darkWins}W / ${lightWins}W)`,
                        title: `Kameleon Parkietu: ${darkWins}W Ciemni / ${lightWins}W Jaśni`
                    });
                }
                if (bestIronStreak >= 8) {
                    badges.push({
                        id: "iron_streak", category: "court", icon: "🦾", name: "Żelazna Seria",
                        tier: "challenge", tierLabel: "Wyzwanie",
                        desc: `Seria min. 8 meczów ligowych z rzędu (${bestIronStreak} z rzędu)`,
                        title: `Żelazna Seria: ${bestIronStreak} meczów z rzędu bez pauzy`
                    });
                }
                if (totalGames >= 20) {
                    badges.push({
                        id: "veteran_20", category: "court", icon: "💎", name: "Klub 20+",
                        tier: "challenge", tierLabel: "Prestiż",
                        desc: `Min. 20 rozegranych spotkań w sezonie (${totalGames} gier)`,
                        title: `Klub 20+: ${totalGames} rozegranych gier w sezonie`
                    });
                }
                if (remontadaWins >= 1) {
                    badges.push({
                        id: "remontada", category: "court", icon: "🔄", name: "Wielka Remontada",
                        tier: "challenge", tierLabel: "Prestiż",
                        desc: remontadaWins === 1 ? "Wygrana po odwróceniu z 0:2 na 3:2" : `Wygrana po odwróceniu z 0:2 na 3:2 (${remontadaWins}x)`,
                        title: `Wielka Remontada: Wygrana z 0:2 na 3:2 (${remontadaWins}x)`
                    });
                }
                if (typerRecord.exactSets >= 2) {
                    badges.push({
                        id: "oracle", category: "typer", icon: "🔮", name: "Wyrocznia Parkietu",
                        tier: "epic", tierLabel: "Elitarna",
                        desc: `Min. 2 trafione dokładne wyniki setów (${typerRecord.exactSets} trafionych)`,
                        title: `Wyrocznia Parkietu: ${typerRecord.exactSets}x dokładny wynik setów`
                    });
                }
                if (typerRecord.lostBets >= 3) {
                    badges.push({
                        id: "bad_luck_bettor", category: "typer", icon: "📉", name: "Pechowy Bukmacher",
                        tier: "challenge", tierLabel: "Pocieszenie",
                        desc: `Min. 3 nietrafione kupony w sezonie (${typerRecord.lostBets} pudeł)`,
                        title: `Pechowy Bukmacher: ${typerRecord.lostBets}x nietrafione kupony`
                    });
                }
                return { badges, totalGames, mvpWins, attendedMatches, attendancePercent };
            }

            // === ZESTAW SEZONU 2027+ (28 ODZNAK: 18 BOISKO + 10 TYPER) ===
            if (isOrchestra) {
                badges.push({
                    id: "orchestra", category: "court", icon: "🎻", name: "Człowiek Orkiestra",
                    tier: "legendary", tierLabel: "Legenda",
                    desc: "Min. 3x w każdej z 4 nagród (Blok, Atak, Obrona, Serwis)",
                    title: "Człowiek Orkiestra: Min. 3x Blok, Atak, Obrona i Serwis"
                });
            }
            if (mvpWins >= 8) {
                badges.push({
                    id: "mvp_dominator", category: "court", icon: "🌟", name: "Dominator MVP",
                    tier: "legendary", tierLabel: "Legenda",
                    desc: `Min. 8x MVP w sezonie (${mvpWins} zdobytych)`,
                    title: `Dominator MVP: ${mvpWins}x MVP meczu w sezonie`
                });
            }
            if (doubleCrownCount >= 4) {
                badges.push({
                    id: "double_crown", category: "court", icon: "🏆", name: "Podwójna Korona",
                    tier: "legendary", tierLabel: "Legenda",
                    desc: `Min. 4x MVP + nagroda za akcję w 1 meczu (${doubleCrownCount}x)`,
                    title: `Podwójna Korona: ${doubleCrownCount}x dublet MVP + wyróżnienie`
                });
            }
            if (maxMvpStreak >= 2) {
                badges.push({
                    id: "mvp_b2b", category: "court", icon: "🔁", name: "Back-to-Back MVP",
                    tier: "legendary", tierLabel: "Legenda",
                    desc: `Seria ${maxMvpStreak}x MVP z rzędu w swoich występach`,
                    title: `Back-to-Back MVP: ${maxMvpStreak}x MVP z rzędu`
                });
            }
            if (mvpWins >= 4) {
                badges.push({
                    id: "mvp_star", category: "court", icon: "👑", name: "MVP Star",
                    tier: "epic", tierLabel: "Elitarna",
                    desc: `Min. 4x MVP w sezonie (${mvpWins} zdobytych)`,
                    title: `MVP Star: ${mvpWins}x MVP meczu w sezonie`
                });
            }
            if (hasUnanimousMvp) {
                badges.push({
                    id: "voice_of_people", category: "court", icon: "🎯", name: "Głos Ludu",
                    tier: "epic", tierLabel: "Elitarna",
                    desc: "MVP z min. 65% głosów w meczu (min. 6 głosów)",
                    title: "Głos Ludu: ≥65% głosów na MVP w meczu"
                });
            }
            if (bestSpecCatWins >= 8) {
                badges.push({
                    id: "award_specialist", category: "court", icon: "🧱", name: "Specjalista Parkietu",
                    tier: "epic", tierLabel: "Elitarna",
                    desc: `${bestSpecCatLabel}: ${bestSpecCatWins}x w sezonie`,
                    title: `Specjalista Parkietu: ${bestSpecCatWins}x ${bestSpecCatLabel}`
                });
            }
            if (maxWinStreak >= 6) {
                badges.push({
                    id: "win_streak", category: "court", icon: "🔥", name: "W Zwycięskim Cugu",
                    tier: "rare", tierLabel: "Mistrzowska",
                    desc: `Seria min. 6 wygranych z rzędu (${maxWinStreak} z rzędu)`,
                    title: `W Zwycięskim Cugu: ${maxWinStreak} wygranych z rzędu`
                });
            }
            if (tieBreakWins >= 8) {
                badges.push({
                    id: "tiebreak_king", category: "court", icon: "⚔️", name: "Król 5. Seta",
                    tier: "rare", tierLabel: "Mistrzowska",
                    desc: `Min. 8 wygranych tie-breaków (${tieBreakWins} wygranych)`,
                    title: `Król 5. Seta: ${tieBreakWins} wygranych tie-breaków`
                });
            }
            if (underdogWins >= 3) {
                badges.push({
                    id: "giant_killer", category: "court", icon: "🏹", name: "Pogromca Faworytów",
                    tier: "rare", tierLabel: "Mistrzowska",
                    desc: `Min. 3 wygrane jako underdog przy kursie ≥2.15 (${underdogWins}x)`,
                    title: `Pogromca Faworytów: ${underdogWins}x wygrana jako underdog`
                });
            }
            if (sweep30Wins >= 4) {
                badges.push({
                    id: "sweep_master", category: "court", icon: "🚜", name: "Walec 3:0",
                    tier: "rare", tierLabel: "Mistrzowska",
                    desc: `Min. 4 wygrane do zera 3:0 (${sweep30Wins}x)`,
                    title: `Walec 3:0: ${sweep30Wins} wygranych 3:0 w sezonie`
                });
            }
            if (darkWins >= 8 && lightWins >= 8) {
                badges.push({
                    id: "chameleon", category: "court", icon: "🔀", name: "Kameleon Parkietu",
                    tier: "challenge", tierLabel: "Wyzwanie",
                    desc: `Min. 8W Ciemni i 8W Jaśni (${darkWins}W / ${lightWins}W)`,
                    title: `Kameleon Parkietu: ${darkWins}W Ciemni / ${lightWins}W Jaśni`
                });
            }
            if (bestIronStreak >= 16) {
                badges.push({
                    id: "iron_streak", category: "court", icon: "🦾", name: "Żelazna Seria",
                    tier: "challenge", tierLabel: "Wyzwanie",
                    desc: `Seria min. 16 meczów z rzędu (${bestIronStreak} z rzędu)`,
                    title: `Żelazna Seria: ${bestIronStreak} meczów z rzędu bez pauzy`
                });
            }
            if (perfectMonthsCount >= 4) {
                badges.push({
                    id: "perfect_months", category: "court", icon: "📅", name: "Żelazne Miesiące",
                    tier: "challenge", tierLabel: "Wyzwanie",
                    desc: `Min. 4 pełne miesiące na 100% (${perfectMonthsCount} mies.)`,
                    title: `Żelazne Miesiące: ${perfectMonthsCount} mies. ze 100% obecnością`
                });
            }
            if (totalGames >= 35) {
                badges.push({
                    id: "veteran_35", category: "court", icon: "💎", name: "Klub 35+",
                    tier: "challenge", tierLabel: "Prestiż",
                    desc: `Min. 35 rozegranych meczów w sezonie (${totalGames} gier)`,
                    title: `Klub 35+: ${totalGames} rozegranych meczów w sezonie`
                });
            }
            if (deuceSetsWon >= 14) {
                badges.push({
                    id: "deuce_nerves", category: "court", icon: "🧊", name: "Nerwy ze Stali",
                    tier: "challenge", tierLabel: "Prestiż",
                    desc: `Min. 14 wygranych setów na przewagi (${deuceSetsWon} setów)`,
                    title: `Nerwy ze Stali: ${deuceSetsWon} wygranych setów na przewagi`
                });
            }
            if (bestDuoWins >= 10) {
                badges.push({
                    id: "golden_duo", category: "court", icon: "🤝", name: "Zgrany Duet",
                    tier: "challenge", tierLabel: "Prestiż",
                    desc: `${bestDuoWins} wspólnych wygranych z: ${bestDuoPartner}`,
                    title: `Zgrany Duet: ${bestDuoWins}W razem z ${bestDuoPartner}`
                });
            }
            if (remontadaWins >= 1) {
                badges.push({
                    id: "remontada", category: "court", icon: "🔄", name: "Wielka Remontada",
                    tier: "challenge", tierLabel: "Prestiż",
                    desc: remontadaWins === 1 ? "Wygrana po odwróceniu z 0:2 na 3:2" : `Wygrana z 0:2 na 3:2 (${remontadaWins}x)`,
                    title: `Wielka Remontada: Wygrana z 0:2 na 3:2 (${remontadaWins}x)`
                });
            }

            // Liga Typerów 2027 (10)
            if (typerRecord.bestAko3LegsWin && typerRecord.bestAko3LegsWin.odds >= 8.0) {
                badges.push({
                    id: "ako_king", category: "typer", icon: "🎰", name: "Król Tasiemek",
                    tier: "legendary", tierLabel: "Legenda",
                    desc: `Wygrane AKO kurs ${typerRecord.bestAko3LegsWin.odds.toFixed(2)} (${typerRecord.bestAko3LegsWin.legs} zd.)`,
                    title: `Król Tasiemek: Trafione AKO ${typerRecord.bestAko3LegsWin.odds.toFixed(2)}`
                });
            }
            if (typerRecord.totalPoints >= 50.0) {
                badges.push({
                    id: "typer_shark", category: "typer", icon: "💰", name: "Rekin Typera",
                    tier: "legendary", tierLabel: "Legenda",
                    desc: `Min. 50.00 pkt w Typerze (${typerRecord.totalPoints.toFixed(2)} pkt)`,
                    title: `Rekin Typera: ${typerRecord.totalPoints.toFixed(2)} pkt w sezonie`
                });
            }
            if (typerRecord.exactSets >= 6) {
                badges.push({
                    id: "oracle", category: "typer", icon: "🔮", name: "Wyrocznia Parkietu",
                    tier: "epic", tierLabel: "Elitarna",
                    desc: `Min. 6 dokładnych wyników setów (${typerRecord.exactSets}x)`,
                    title: `Wyrocznia Parkietu: ${typerRecord.exactSets}x dokładny wynik setów`
                });
            }
            if (typerRecord.superkursHits >= 5) {
                badges.push({
                    id: "superkurs_sniper", category: "typer", icon: "⚡", name: "Snajper Superkursu",
                    tier: "epic", tierLabel: "Elitarna",
                    desc: `Min. 5x trafiony Superkurs (${typerRecord.superkursHits}x)`,
                    title: `Snajper Superkursu: ${typerRecord.superkursHits}x Hit Kolejki`
                });
            }
            if (typerRecord.mvpHits >= 3) {
                badges.push({
                    id: "mvp_prophet", category: "typer", icon: "🧠", name: "Jasnowidz MVP",
                    tier: "epic", tierLabel: "Elitarna",
                    desc: `Min. 3x trafiony dokładny MVP (${typerRecord.mvpHits}x)`,
                    title: `Jasnowidz MVP: ${typerRecord.mvpHits}x trafiony MVP meczu`
                });
            }
            if (typerRecord.bestWinStreak >= 4) {
                badges.push({
                    id: "hot_hand", category: "typer", icon: "🔥", name: "Gorąca Ręka",
                    tier: "rare", tierLabel: "Mistrzowska",
                    desc: `Seria min. 4 wygranych kuponów (${typerRecord.bestWinStreak} z rzędu)`,
                    title: `Gorąca Ręka: ${typerRecord.bestWinStreak} trafionych kuponów z rzędu`
                });
            }
            if (typerRecord.totalBets >= 18 && typerRecord.accuracy >= 55) {
                badges.push({
                    id: "cool_head", category: "typer", icon: "🎯", name: "Chłodna Głowa",
                    tier: "rare", tierLabel: "Mistrzowska",
                    desc: `${typerRecord.accuracy}% trafień przy ${typerRecord.totalBets} kuponach`,
                    title: `Chłodna Głowa: ${typerRecord.accuracy}% skuteczności (${typerRecord.wonBets}/${typerRecord.totalBets})`
                });
            }
            if (typerRecord.h2hHits >= 7) {
                badges.push({
                    id: "h2h_hunter", category: "typer", icon: "🥊", name: "Łowca H2H",
                    tier: "challenge", tierLabel: "Wyzwanie",
                    desc: `Min. 7x trafiony pojedynek H2H (${typerRecord.h2hHits}x)`,
                    title: `Łowca H2H: ${typerRecord.h2hHits}x trafiony zakład 1v1`
                });
            }
            if (typerRecord.totalBets >= 30) {
                badges.push({
                    id: "typer_veteran", category: "typer", icon: "🎟️", name: "Weteran Typera",
                    tier: "challenge", tierLabel: "Prestiż",
                    desc: `Min. 30 rozliczonych kuponów (${typerRecord.totalBets} kuponów)`,
                    title: `Weteran Typera: ${typerRecord.totalBets} rozliczonych kuponów w sezonie`
                });
            }
            if (typerRecord.bestLossStreak >= 6) {
                badges.push({
                    id: "bad_luck_bettor", category: "typer", icon: "📉", name: "Pechowy Bukmacher",
                    tier: "challenge", tierLabel: "Pocieszenie",
                    desc: `Seria min. 6 pudeł z rzędu (${typerRecord.bestLossStreak} z rzędu)`,
                    title: `Pechowy Bukmacher: ${typerRecord.bestLossStreak} przegranych kuponów z rzędu`
                });
            }

            return { badges, totalGames, mvpWins, attendedMatches, attendancePercent };
        }

        function calculatePlayerBadges(playerName, sharedCtx = null) {
            if (!playerName) {
                return { badges: [], careerMilestones: [], careerMilestonesProgress: [], seasonalBadges: [], totalGames: 0, mvpWins: 0, attendedMatches: 0, attendancePercent: 0 };
            }
            const stateObj = sharedCtx?.state || AppState;
            const yearKey = (sharedCtx && sharedCtx.yearKey) ? String(sharedCtx.yearKey) : inferYearKeyFromState(stateObj);

            if (yearKey !== 'all') {
                const res = calculatePlayerBadgesForSingleSeason(playerName, yearKey, sharedCtx);
                return { ...res, careerMilestones: [], careerMilestonesProgress: [], seasonalBadges: res.badges };
            }

            // === WIDOK KARIERY ('all'): KAMIENIE MILOWE KARIERY + GABLOTA ODZNAK SEZONOWYCH ===
            const todayStr = getLocalDateKey();
            const baseGames = (stateObj.base_games && stateObj.base_games[playerName]) || 0;
            let attendedMatches = 0;
            let totalAvailableMatches = 0;
            let mvpWins = 0;
            const activeSeasonsSet = new Set();
            if (baseGames > 0) activeSeasonsSet.add('2026');
            Object.keys(stateObj.months || {}).forEach(mName => {
                (stateObj.months[mName]?.matches || []).forEach(m => {
                    if (!m || m.isCancelled) return;
                    if (isMatchHeld(m, todayStr)) {
                        totalAvailableMatches++;
                        if (getMatchPlayingSquad(m).includes(playerName)) {
                            attendedMatches++;
                            if (typeof m.date === 'string' && /^\d{4}-/.test(m.date)) {
                                activeSeasonsSet.add(m.date.slice(0, 4));
                            }
                        }
                    }
                    if (getMatchMvpWinners(m).includes(playerName)) mvpWins++;
                });
            });
            const totalGames = baseGames + attendedMatches;
            const attendancePercent = totalAvailableMatches > 0 ? Math.round((attendedMatches / totalAvailableMatches) * 100) : 0;
            const seasonsPlayedCount = activeSeasonsSet.size;

            const seasonAwards = sharedCtx?.seasonAwards
                || ((typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(stateObj) : null);
            const totalSpecAwards = seasonAwards?.playerStats?.[playerName]?.totalWins || 0;
            const careerTyper = sharedCtx?.typerRecordsMap
                ? (sharedCtx.typerRecordsMap[playerName] || { totalPoints: 0 })
                : ((typeof calculatePlayerTyperRecord === 'function')
                    ? calculatePlayerTyperRecord(playerName, stateObj)
                    : { totalPoints: 0 });

            // 1. 6 Kamieni Milowych Kariery (All-Time) + postęp dla Karty Gracza / Profilu
            const careerMilestonesProgress = [
                {
                    id: "career_50", category: "court", isCareerMilestone: true, icon: "🏛️", name: "Klub 50+",
                    tier: "challenge", tierLabel: "Kariera",
                    unlocked: totalGames >= 50,
                    progressLabel: `${totalGames}/50 gier`,
                    desc: `Min. 50 meczów w karierze (${totalGames}/50)`,
                    title: `Klub 50+: ${totalGames}/50 rozegranych meczów w karierze`
                },
                {
                    id: "career_100", category: "court", isCareerMilestone: true, icon: "🏟️", name: "Klub 100+",
                    tier: "legendary", tierLabel: "Legenda",
                    unlocked: totalGames >= 100,
                    progressLabel: `${totalGames}/100 gier`,
                    desc: `Min. 100 meczów w karierze (${totalGames}/100)`,
                    title: `Klub 100+: ${totalGames}/100 rozegranych meczów w karierze`
                },
                {
                    id: "career_mvp_10", category: "court", isCareerMilestone: true, icon: "👑", name: "Legenda Hali",
                    tier: "legendary", tierLabel: "Legenda",
                    unlocked: mvpWins >= 10,
                    progressLabel: `${mvpWins}/10 MVP`,
                    desc: `Min. 10x MVP w karierze (${mvpWins}/10)`,
                    title: `Legenda Hali: ${mvpWins}/10 tytułów MVP w karierze`
                },
                {
                    id: "career_awards_20", category: "court", isCareerMilestone: true, icon: "🏅", name: "Kolekcjoner Nagród",
                    tier: "epic", tierLabel: "Kariera",
                    unlocked: totalSpecAwards >= 20,
                    progressLabel: `${totalSpecAwards}/20 nagr.`,
                    desc: `Min. 20 nagród za akcję (${totalSpecAwards}/20)`,
                    title: `Kolekcjoner Nagród: ${totalSpecAwards}/20 wyróżnień w karierze`
                },
                {
                    id: "career_typer_100", category: "typer", isCareerMilestone: true, icon: "🎯", name: "Mistrz Typera All-Time",
                    tier: "legendary", tierLabel: "Legenda",
                    unlocked: careerTyper.totalPoints >= 100.0,
                    progressLabel: `${careerTyper.totalPoints.toFixed(1)}/100 pkt`,
                    desc: `Min. 100 pkt w Typerze (${careerTyper.totalPoints.toFixed(2)}/100)`,
                    title: `Mistrz Typera All-Time: ${careerTyper.totalPoints.toFixed(2)}/100 pkt w karierze`
                },
                {
                    id: "career_seasons_2", category: "court", isCareerMilestone: true, icon: "🗓️", name: "Weteran Sezonów",
                    tier: "challenge", tierLabel: "Kariera",
                    unlocked: seasonsPlayedCount >= 2,
                    progressLabel: `${seasonsPlayedCount}/2 sez.`,
                    desc: `Rozegrane mecze w min. 2 sezonach (${seasonsPlayedCount}/2)`,
                    title: `Weteran Sezonów: Aktywny w ${seasonsPlayedCount}/2 sezonach`
                }
            ];
            const careerMilestones = careerMilestonesProgress.filter(m => m.unlocked);

            // 2. Gablota zdobytych odznak sezonowych (ze znacznikami lat i licznikiem x2, x3...)
            const yearsAsc = (typeof getAvailableRankingYears === 'function')
                ? [...getAvailableRankingYears(stateObj)].sort((a, b) => a.localeCompare(b))
                : [];
            const mergedSeasonalMap = new Map();
            yearsAsc.forEach(yr => {
                const yrState = sharedCtx?.yearStatesMap?.[yr] || buildFilteredStateForYear(yr, stateObj);
                const yrCtx = sharedCtx?.yearCtxMap?.[yr] || { state: yrState, yearKey: yr };
                const yrRes = calculatePlayerBadgesForSingleSeason(playerName, yr, yrCtx);
                yrRes.badges.forEach(b => {
                    if (!mergedSeasonalMap.has(b.id)) {
                        mergedSeasonalMap.set(b.id, {
                            ...b,
                            years: [yr],
                            count: 1
                        });
                    } else {
                        const ex = mergedSeasonalMap.get(b.id);
                        ex.years.push(yr);
                        ex.count = ex.years.length;
                        ex.desc = b.desc;
                        ex.name = b.name;
                    }
                });
            });

            const seasonalBadges = Array.from(mergedSeasonalMap.values()).map(b => {
                const yrsTxt = b.years.join(', ');
                const multSuffix = b.count > 1 ? ` (×${b.count})` : '';
                return {
                    ...b,
                    seasonTag: b.count > 1 ? `${yrsTxt} · ×${b.count}` : yrsTxt,
                    title: `${b.name} [${yrsTxt}]${multSuffix}: ${b.desc}`
                };
            });

            return {
                badges: [...careerMilestones, ...seasonalBadges],
                careerMilestones,
                careerMilestonesProgress,
                seasonalBadges,
                totalGames,
                mvpWins,
                attendedMatches,
                attendancePercent
            };
        }

        function getBadgeSortPriority(b) {
            if (!b) return 99;
            if (b.isCareerMilestone) return 0;
            const tierRank = { legendary: 1, epic: 2, rare: 3, challenge: 4 };
            return tierRank[b.tier] || 5;
        }

        function getPlayerBadgesHtml(playerName, maxCount = null, sharedCtx = null) {
            const { badges } = calculatePlayerBadges(playerName, sharedCtx);
            if (!badges.length) return "";
            const sorted = [...badges].sort((a, b) => getBadgeSortPriority(a) - getBadgeSortPriority(b));
            if (maxCount && sorted.length > maxCount) {
                const showLimit = Math.max(1, maxCount - 2);
                const visible = sorted.slice(0, showLimit);
                const remaining = sorted.slice(showLimit);
                const allTooltip = `Wszystkie odznaki (${sorted.length}) — dotknij, aby otworzyć:\n` + sorted.map(b => `${b.icon} ${b.title}`).join('\n');
                return visible.map(b => `<span onclick="event.stopPropagation(); showToast(${toInlineArgument(`${b.icon} ${b.title}`)});" title="${escapeHtml(b.title)}" class="text-xs cursor-pointer select-none inline-flex items-center justify-center hover:scale-125 active:scale-90 transition transform">${b.icon}</span>`).join(' ') +
                    ` <button type="button" onclick="event.stopPropagation(); openPlayerCardModal(${toInlineArgument(playerName)}, undefined, { focusBadges: true });" title="${escapeHtml(allTooltip)}" class="text-[9.5px] font-black text-amber-300 bg-amber-950/70 hover:bg-amber-900/70 px-1.5 py-0.5 rounded-md cursor-pointer border border-amber-700/60 select-none inline-flex items-center gap-0.5 leading-none whitespace-nowrap active:scale-95 transition"><span>🏅</span><span>+${remaining.length}</span></button>`;
            }
            return sorted.map(b => `<span onclick="event.stopPropagation(); showToast(${toInlineArgument(`${b.icon} ${b.title}`)});" title="${escapeHtml(b.title)}" class="text-xs cursor-pointer select-none inline-flex items-center justify-center hover:scale-125 active:scale-90 transition transform">${b.icon}</span>`).join(' ');
        }

        function togglePlayerBadgesExpand(gridId, btnEl, totalCount) {
            const grid = document.getElementById(gridId);
            if (!grid || !btnEl) return;
            const expanded = btnEl.dataset.expanded === '1';
            const extras = grid.querySelectorAll('.extra-badge-item');
            extras.forEach(el => el.classList.toggle('hidden', expanded));
            btnEl.dataset.expanded = expanded ? '0' : '1';
            btnEl.innerText = expanded ? `Pokaż wszystkie (${totalCount}) ▼` : 'Zwiń ▲';
        }

        function pluralizeMatches(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} mecz`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} mecze`;
            }
            return `${count} meczów`;
        }

        function pluralizeGames(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} gra`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} gry`;
            }
            return `${count} gier`;
        }

        function pluralizeVotes(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} głos`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} głosy`;
            }
            return `${count} głosów`;
        }

        function pluralizeSets(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} set`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} sety`;
            }
            return `${count} setów`;
        }

        function pluralizePlayers(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} gracz`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} gracze`;
            }
            return `${count} graczy`;
        }

        function pluralizeCrowns(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} korona`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} korony`;
            }
            return `${count} koron`;
        }

        function pluralizeTieBreaks(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return `${count} tie-break`;
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} tie-breaki`;
            }
            return `${count} tie-breaków`;
        }

        function pluralizeWonTieBreaks(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return '1 wygrany tie-break';
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} wygrane tie-breaki`;
            }
            return `${count} wygranych tie-breaków`;
        }

        function pluralizeWins(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return '1 wygrana';
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} wygrane`;
            }
            return `${count} wygranych`;
        }

        function pluralizeLosses(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return '1 porażka';
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} porażki`;
            }
            return `${count} porażek`;
        }

        function pluralizeBadges(count) {
            const n = Math.abs(Number(count) || 0);
            if (n === 1) return '1 odznaka';
            const mod10 = n % 10;
            const mod100 = n % 100;
            if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
                return `${count} odznaki`;
            }
            return `${count} odznak`;
        }

        function isPhotoAvatarValue(val) {
            if (typeof val !== 'string') return false;
            const trimmed = val.trim();
            return (
                /^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=\s]+$/i.test(trimmed) ||
                /^(?:\.\/)?assets\/avatars\/[a-z0-9._-]+$/i.test(trimmed)
            );
        }

        function getPlayerAvatarHtml(playerName, size = 'sm', extraClasses = '') {
            if (!playerName) return '';
            const avatarVal = AppState.player_avatars?.[playerName];
            const isOrganizer = (playerName === ORGANIZER_NAME);
            const borderClass = isOrganizer ? 'border-amber-400/80 ring-1 ring-amber-400/40' : 'border-slate-700';

            let sizeClass = 'w-6 h-6'; // 24px
            let textSize = 'text-[10px]';
            let imgRadius = 'rounded-full';
            if (size === 'xs') {
                sizeClass = 'w-5 h-5';
                textSize = 'text-[9px]';
            } else if (size === 'md') {
                sizeClass = 'w-9 h-9';
                textSize = 'text-sm';
            } else if (size === 'lg') {
                sizeClass = 'w-14 h-14';
                textSize = 'text-xl';
                imgRadius = 'rounded-2xl';
            }

            if (isPhotoAvatarValue(avatarVal)) {
                return `<img src="${escapeHtml(avatarVal)}" alt="${escapeHtml(playerName)}" loading="lazy" decoding="async" class="${sizeClass} ${imgRadius} object-cover ${borderClass} shadow-sm shrink-0 select-none ${extraClasses}">`;
            }

            if (avatarVal && typeof avatarVal === 'string' && !isPhotoAvatarValue(avatarVal)) {
                const emojiTextSize = size === 'lg' ? 'text-2xl' : (size === 'md' ? 'text-base' : (size === 'xs' ? 'text-[11px]' : 'text-xs'));
                return `<div class="${sizeClass} ${imgRadius} flex items-center justify-center bg-slate-800 border ${borderClass} select-none shrink-0 shadow-sm leading-none ${extraClasses}"><span class="${emojiTextSize}">${escapeHtml(avatarVal)}</span></div>`;
            }

            // Domyślne: Inicjały
            const initials = playerName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
            const bgGradient = isOrganizer ? 'bg-gradient-to-tr from-amber-600 to-rose-600' : 'bg-gradient-to-tr from-slate-800 to-slate-700';
            return `<div class="${sizeClass} ${imgRadius} flex items-center justify-center ${bgGradient} text-white font-black ${textSize} border ${borderClass} select-none shrink-0 shadow-sm leading-none ${extraClasses}"><span>${escapeHtml(initials)}</span></div>`;
        }

        const AVATAR_PRESETS = ['🏐', '👑', '🔥', '⚡', '🦁', '🐺', '🦅', '🦈', '🚀', '🎯', '🥷', '🦾', '🏆', '⭐', '💣', '🥇', '💥', '🛡️'];

        function openAvatarPickerModal() {
            if (!loggedPlayer) {
                showToast('Zaloguj się najpierw swoim kodem PIN.');
                return;
            }
            const modal = document.getElementById('avatarPickerModal');
            if (!modal) return;

            const previewContainer = document.getElementById('avatarModalPreviewContainer');
            if (previewContainer) {
                const hasPhoto = isPhotoAvatarValue(AppState.player_avatars?.[loggedPlayer]);
                previewContainer.innerHTML = hasPhoto
                    ? `<button type="button" onclick="openAvatarLightbox(${toInlineArgument(loggedPlayer)})" title="Powiększ zdjęcie" class="relative cursor-pointer active:scale-95 transition block">${getPlayerAvatarHtml(loggedPlayer, 'lg')}<span class="absolute -bottom-1 -right-1 w-5 h-5 bg-slate-900 text-sky-300 rounded-full flex items-center justify-center text-[10px] shadow-md border border-slate-700">🔍</span></button>`
                    : getPlayerAvatarHtml(loggedPlayer, 'lg');
            }

            const presetsGrid = document.getElementById('avatarPresetsGrid');
            if (presetsGrid) {
                presetsGrid.innerHTML = AVATAR_PRESETS.map(emoji => `
                    <button type="button" onclick="selectPresetAvatar('${emoji}')" class="p-2 bg-slate-950 hover:bg-slate-800 active:scale-90 rounded-xl border border-slate-800 hover:border-emerald-500/60 text-lg transition flex items-center justify-center">
                        ${emoji}
                    </button>
                `).join('');
            }

            modal.classList.remove('hidden');
        }

        function closeAvatarPickerModal() {
            const modal = document.getElementById('avatarPickerModal');
            if (modal) modal.classList.add('hidden');
        }

        function selectPresetAvatar(emoji) {
            if (!loggedPlayer) return;
            const player = loggedPlayer;
            commitProfileCloudMutation((stateObj) => {
                if (!stateObj.player_avatars || typeof stateObj.player_avatars !== 'object') stateObj.player_avatars = {};
                stateObj.player_avatars[player] = emoji;
                return stateObj;
            }, {
                requireCloud: false,
                onDone: (ok) => {
                    if (!ok) return;
                    closeAvatarPickerModal();
                    showToast(`Ustawiono awatar ${emoji} 🎉`);
                }
            });
        }

        function resetPlayerAvatar() {
            if (!loggedPlayer) return;
            const player = loggedPlayer;
            commitProfileCloudMutation((stateObj) => {
                if (stateObj.player_avatars && stateObj.player_avatars[player]) {
                    delete stateObj.player_avatars[player];
                }
                return stateObj;
            }, {
                requireCloud: false,
                onDone: (ok) => {
                    if (!ok) return;
                    closeAvatarPickerModal();
                    showToast('Przywrócono domyślne inicjały.');
                }
            });
        }

        function openAvatarLightbox(playerName) {
            if (!playerName) return;
            const avatarVal = AppState.player_avatars?.[playerName];
            if (!isPhotoAvatarValue(avatarVal)) return;

            const modal = document.getElementById('avatarLightboxModal');
            const imgEl = document.getElementById('avatarLightboxImg');
            const titleEl = document.getElementById('avatarLightboxTitle');
            const hintEl = document.getElementById('avatarLightboxHint');
            if (!modal || !imgEl) return;

            if (titleEl) titleEl.innerText = playerName;
            imgEl.src = avatarVal;
            imgEl.alt = playerName;
            if (hintEl) {
                hintEl.innerText = (playerName === loggedPlayer && avatarVal.length < 18000)
                    ? 'Stare zdjęcie w niskiej rozdzielczości — wgraj je ponownie w Profilu, by mieć jakość HD.'
                    : 'Dotknij tło lub ✕, aby zamknąć.';
            }
            modal.classList.remove('hidden');
        }

        function closeAvatarLightbox() {
            const modal = document.getElementById('avatarLightboxModal');
            if (modal) modal.classList.add('hidden');
        }

        function handleAvatarUpload(event) {
            const file = event.target.files?.[0];
            if (!file || !loggedPlayer) return;
            event.target.value = '';

            if (!file.type.startsWith('image/')) {
                showToast('Wybierz plik graficzny (JPG, PNG lub WebP).');
                return;
            }

            const player = loggedPlayer;
            const reader = new FileReader();
            reader.onload = function(e) {
                const img = new Image();
                img.onload = function() {
                    try {
                        const canvas = document.createElement('canvas');
                        const minDim = Math.min(img.width, img.height);
                        // Jakość HD do 512x512 (bez sztucznego powiększania małych zdjęć źródłowych)
                        const targetSize = Math.max(120, Math.min(512, minDim));
                        canvas.width = targetSize;
                        canvas.height = targetSize;
                        const ctx = canvas.getContext('2d');
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'high';

                        const sx = (img.width - minDim) / 2;
                        const sy = (img.height - minDim) / 2;

                        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, targetSize, targetSize);

                        const encodeCanvas = (q) => {
                            let url = canvas.toDataURL('image/webp', q);
                            if (!url.startsWith('data:image/webp')) {
                                url = canvas.toDataURL('image/jpeg', q);
                            }
                            return url;
                        };

                        // Adaptacyjna kompresja: wysoka ostrość HD przy rozsądnym rozmiarze w bazie (<= ~95 KB)
                        let dataUrl = encodeCanvas(0.86);
                        if (dataUrl.length > 98000) dataUrl = encodeCanvas(0.78);
                        if (dataUrl.length > 98000) dataUrl = encodeCanvas(0.70);

                        commitProfileCloudMutation((stateObj) => {
                            if (!stateObj.player_avatars || typeof stateObj.player_avatars !== 'object') stateObj.player_avatars = {};
                            stateObj.player_avatars[player] = dataUrl;
                            return stateObj;
                        }, {
                            requireCloud: false,
                            onDone: (ok) => {
                                if (!ok) return;
                                closeAvatarPickerModal();
                                showToast('Zapisano nowe zdjęcie profilowe HD 📸');
                            }
                        });
                    } catch (err) {
                        console.error('Błąd zapisu zdjęcia:', err);
                        showToast('Nie udało się przetworzyć zdjęcia.');
                    }
                };
                img.onerror = function() {
                    showToast('Nie udało się wczytać wybranego obrazka.');
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }

        // ================= PAMIĄTKOWE TROFEA ZAKOŃCZONYCH SEZONÓW =================
        function computeCompletedSeasonTrophies(stateObj = AppState) {
            const byPlayer = {};
            const summaries = {};
            const addTrophy = (pName, trophy) => {
                if (!pName) return;
                if (!byPlayer[pName]) byPlayer[pName] = [];
                byPlayer[pName].push(trophy);
            };

            const curYearNum = parseInt(getCurrentSeasonYear(), 10);
            const yearsAsc = (typeof getAvailableRankingYears === 'function')
                ? [...getAvailableRankingYears(stateObj)].sort((a, b) => a.localeCompare(b))
                : [];
            const todayStr = getLocalDateKey();

            yearsAsc.forEach(yr => {
                const yrNum = parseInt(yr, 10);
                if (isNaN(yrNum) || yrNum >= curYearNum) return;

                const yrState = buildFilteredStateForYear(yr, stateObj);
                let heldCount = 0;
                const mvpCounts = {};
                const appCounts = {};
                const allPlayersSet = new Set(yrState.all_players || []);
                Object.keys(yrState.base_games || {}).forEach(p => allPlayersSet.add(p));

                Object.keys(yrState.months || {}).forEach(mName => {
                    (yrState.months[mName]?.matches || []).forEach(m => {
                        if (!m || m.isCancelled) return;
                        if (isMatchHeld(m, todayStr)) {
                            heldCount++;
                            getMatchPlayingSquad(m).forEach(p => {
                                allPlayersSet.add(p);
                                appCounts[p] = (appCounts[p] || 0) + 1;
                            });
                        }
                        getMatchMvpWinners(m).forEach(w => {
                            allPlayersSet.add(w);
                            mvpCounts[w] = (mvpCounts[w] || 0) + 1;
                        });
                    });
                });

                const hasBase = Object.values(yrState.base_games || {}).some(v => Number(v) > 0);
                if (heldCount < 3 && !hasBase) return;

                // 1. Podium Hall of Fame (Frekwencja / mecze, tiebreak wygrane — obsługa remisów ex aequo!)
                const hofBoard = Array.from(allPlayersSet).map(p => {
                    const base = Number(yrState.base_games?.[p] || 0);
                    const total = base + (appCounts[p] || 0);
                    const out = calculatePlayerCareerOutcomes(p, null, yrState);
                    return { name: p, total, totalWins: out.totalWins };
                }).filter(r => r.total > 0)
                  .sort((a, b) => b.total - a.total || b.totalWins - a.totalWins || a.name.localeCompare(b.name, 'pl'));

                const hallChampions = [];
                let prevHofRow = null;
                let currentHofRank = 0;
                hofBoard.forEach((row, idx) => {
                    if (!prevHofRow || row.total !== prevHofRow.total || row.totalWins !== prevHofRow.totalWins) {
                        currentHofRank = idx + 1;
                    }
                    prevHofRow = row;
                    if (currentHofRank === 1) {
                        hallChampions.push(row);
                        addTrophy(row.name, {
                            year: yr, key: `hof1_${yr}`, icon: '🥇', tier: 'gold',
                            label: `Mistrz Hali ${yr}`,
                            desc: `1. miejsce Hall of Fame ${yr} (${pluralizeMatches(row.total)})`
                        });
                    } else if (currentHofRank === 2) {
                        addTrophy(row.name, {
                            year: yr, key: `hof2_${yr}`, icon: '🥈', tier: 'silver',
                            label: `Wicemistrz ${yr}`,
                            desc: `2. miejsce Hall of Fame ${yr} (${pluralizeMatches(row.total)})`
                        });
                    } else if (currentHofRank === 3) {
                        addTrophy(row.name, {
                            year: yr, key: `hof3_${yr}`, icon: '🥉', tier: 'bronze',
                            label: `Top 3 ${yr}`,
                            desc: `3. miejsce Hall of Fame ${yr} (${pluralizeMatches(row.total)})`
                        });
                    }
                });
                const hallChampion = hallChampions[0] || null;

                // 2. Król MVP sezonu (obsługuje remisy!)
                let maxMvp = 0;
                Object.values(mvpCounts).forEach(v => { if (v > maxMvp) maxMvp = v; });
                const mvpKings = maxMvp >= 2
                    ? Object.keys(mvpCounts).filter(p => mvpCounts[p] === maxMvp).sort((a, b) => a.localeCompare(b, 'pl'))
                    : [];
                mvpKings.forEach(p => {
                    addTrophy(p, {
                        year: yr, key: `mvp_${yr}`, icon: '👑', tier: 'gold',
                        label: `Król MVP ${yr}`,
                        desc: `Najwięcej tytułów MVP w sezonie ${yr} (${maxMvp}x)`
                    });
                });

                // 3. Król Typera sezonu (obsługuje remisy punktowe!)
                const typerBoard = (typeof calculateTyperLeaderboard === 'function') ? calculateTyperLeaderboard(yrState) : [];
                const topTyperPts = (typerBoard.length > 0 && typerBoard[0].totalPoints > 0) ? typerBoard[0].totalPoints : 0;
                const typerKings = topTyperPts > 0
                    ? typerBoard.filter(r => r.totalPoints === topTyperPts)
                    : [];
                typerKings.forEach(tk => {
                    addTrophy(tk.playerName, {
                        year: yr, key: `typer_${yr}`, icon: '🎯', tier: 'purple',
                        label: `Król Typera ${yr}`,
                        desc: `1. miejsce w Lidze Typerów ${yr} (${tk.totalPoints.toFixed(2)} pkt)`
                    });
                });
                const typerKing = typerKings[0] || null;

                summaries[yr] = {
                    year: yr,
                    hallChampion,
                    hallChampions,
                    mvpKings,
                    maxMvp,
                    typerKing,
                    typerKings
                };
            });

            return { byPlayer, summaries };
        }

        function getPlayerSeasonTrophies(playerName, stateObj = AppState) {
            if (!playerName) return [];
            const data = computeCompletedSeasonTrophies(stateObj);
            return data.byPlayer[playerName] || [];
        }

        function renderPlayerSeasonTrophiesBarHtml(playerName, stateObj = AppState) {
            const trophies = getPlayerSeasonTrophies(playerName, stateObj);
            if (!trophies.length) return '';
            const tierCls = {
                gold: 'bg-amber-500/15 text-amber-300 border-amber-500/50',
                silver: 'bg-slate-700/40 text-slate-200 border-slate-500/50',
                bronze: 'bg-orange-950/60 text-amber-400 border-amber-700/60',
                purple: 'bg-fuchsia-950/60 text-fuchsia-300 border-fuchsia-600/50'
            };
            return trophies.map(t => `
                <button type="button" onclick="event.stopPropagation(); if(typeof showToast==='function') showToast(${toInlineArgument(`${t.icon} ${t.label}: ${t.desc}`)});"
                        title="${escapeHtml(t.desc)}"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9.5px] font-black transition active:scale-95 whitespace-nowrap cursor-pointer ${tierCls[t.tier] || tierCls.gold}">
                    <span>${t.icon}</span>
                    <span>${escapeHtml(t.label)}</span>
                </button>
            `).join('');
        }

        // ================= PRZEŁĄCZNIK SEZONU W PROFILU I KARCIE GRACZA =================
        let currentProfileYearFilter = null;
        let currentPlayerCardYearFilter = null;

        function getProfileActiveYearKey(stateObj = AppState) {
            return (typeof resolveEffectiveYearFilter === 'function')
                ? resolveEffectiveYearFilter(currentProfileYearFilter, stateObj)
                : (currentProfileYearFilter || 'all');
        }

        function setProfileYearFilter(yearKey) {
            currentProfileYearFilter = String(yearKey || 'all');
            renderProfileTab();
        }

        function getPlayerCardActiveYearKey(stateObj = AppState) {
            return (typeof resolveEffectiveYearFilter === 'function')
                ? resolveEffectiveYearFilter(currentPlayerCardYearFilter, stateObj)
                : (currentPlayerCardYearFilter || 'all');
        }

        function setPlayerCardYearFilter(yearKey) {
            currentPlayerCardYearFilter = String(yearKey || 'all');
            if (activePlayerCardName) {
                openPlayerCardModal(activePlayerCardName, currentPlayerCardYearFilter);
            }
        }

        function renderCompactYearSwitcherHtml(activeYearKey, onClickFnName, stateObj = AppState) {
            const years = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(stateObj) : [];
            if (years.length < 2) return '';
            const options = getOrderedYearFilterOptions(stateObj, 'Kariera');
            const gridCols = options.length === 3 ? 'grid grid-cols-3 gap-1' : 'flex flex-wrap items-center gap-1';
            return `
                <div class="bg-slate-950/90 border border-slate-800/90 p-1 rounded-2xl ${gridCols} text-[11px] font-bold shadow-inner">
                    ${options.map(opt => {
                        const active = String(activeYearKey) === String(opt.key);
                        return `
                            <button type="button" onclick="${onClickFnName}(${toInlineArgument(opt.key)})"
                                    class="py-1.5 px-2 rounded-xl transition active:scale-95 whitespace-nowrap cursor-pointer text-center ${active ? 'hof-year-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                ${escapeHtml(opt.label)}
                            </button>
                        `;
                    }).join('')}
                </div>
            `;
        }

        // ================= WSPÓLNY KOMPONENT STATYSTYK GRACZA (PROFIL + KARTA GRACZA + RANKING) =================
        function getPlayerUnifiedStatsBundle(playerName, yearKey = null) {
            const effYear = (typeof resolveEffectiveYearFilter === 'function')
                ? resolveEffectiveYearFilter(yearKey, AppState)
                : (yearKey || 'all');
            const yearState = (typeof buildFilteredStateForYear === 'function')
                ? buildFilteredStateForYear(effYear, AppState)
                : AppState;

            const advStats = (typeof calculateAdvancedMatchStats === 'function') ? calculateAdvancedMatchStats(yearState) : null;
            const seasonAwards = (typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(yearState) : null;
            const pStreak = (typeof calculatePlayerStreaks === 'function') ? calculatePlayerStreaks(playerName, yearState) : { current: 0, max: 0 };
            const typerCache = buildTyperRecordsCacheMap(yearState);
            const sharedCtx = {
                state: yearState,
                yearKey: effYear,
                advStats,
                seasonAwards,
                allStreaks: { [playerName]: pStreak },
                typerBoard: typerCache.board,
                typerRecordsMap: typerCache.byPlayer
            };
            if (effYear === 'all') {
                sharedCtx.yearStatesMap = {};
                sharedCtx.yearCtxMap = {};
                const yrs = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(yearState) : [];
                yrs.forEach(yr => {
                    const yState = buildFilteredStateForYear(yr, yearState);
                    const yTyperCache = buildTyperRecordsCacheMap(yState);
                    sharedCtx.yearStatesMap[yr] = yState;
                    sharedCtx.yearCtxMap[yr] = {
                        state: yState,
                        yearKey: yr,
                        seasonAwards: (typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(yState) : null,
                        allStreaks: { [playerName]: (typeof calculatePlayerStreaks === 'function') ? calculatePlayerStreaks(playerName, yState) : { current: 0, max: 0 } },
                        typerBoard: yTyperCache.board,
                        typerRecordsMap: yTyperCache.byPlayer
                    };
                });
            }
            const badgeInfo = calculatePlayerBadges(playerName, sharedCtx);
            const career = calculatePlayerCareerOutcomes(playerName, null, yearState);
            const pAdv = advStats?.playerAdvMap?.[playerName] || null;
            const bestPartner = pAdv?.bestPartner || null;
            const pAwards = seasonAwards?.playerStats?.[playerName] || null;

            let typerSummary = null;
            if (typerCache.board.length > 0) {
                const idx = typerCache.board.findIndex(r => r.playerName === playerName);
                if (idx !== -1) {
                    typerSummary = { ...typerCache.board[idx], rank: idx + 1, totalTypers: typerCache.board.length };
                }
            } else if (typeof calculatePlayerTyperRecord === 'function') {
                const rec = typerCache.byPlayer[playerName] || calculatePlayerTyperRecord(playerName, yearState);
                if (rec && (rec.totalBets > 0 || rec.pendingBets > 0 || rec.totalPoints > 0)) {
                    typerSummary = { ...rec, rank: null, totalTypers: 0 };
                }
            }

            return {
                yearKey: effYear,
                yearState,
                badgeInfo,
                career,
                pAdv,
                bestPartner,
                pAwards,
                pStreak,
                typerSummary
            };
        }

        function renderPlayerStatsPanelHtml(playerName, options = {}) {
            const { includeKpiBoxes = false, isModal = false, bundle = null, yearKey = null, switchYearFn = null, expandBadges = false } = options;
            const data = bundle || getPlayerUnifiedStatsBundle(playerName, yearKey);
            const { badgeInfo, career, pAdv, bestPartner, pAwards, pStreak, typerSummary } = data;
            const { badges, careerMilestones = [], careerMilestonesProgress = [], seasonalBadges = [], totalGames, mvpWins, attendancePercent } = badgeInfo;
            const effYear = data.yearKey || 'all';
            const isCareerView = (effYear === 'all');

            const formOutcomes = career.recent || [];
            const totalScored = career.totalWins + career.totalLosses;
            const winPct = totalScored > 0 ? Math.round((career.totalWins / totalScored) * 100) : 0;
            const streakText = pStreak.current >= 2 ? `🔥 ${pluralizeMatches(pStreak.current)} z rzędu` : '';

            // Elegancki komunikat startowy nowego sezonu (gdy 0 meczów i 0 kuponów w nowym roku)
            const availYears = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(AppState) : [];
            const showFreshSeasonNotice = Boolean(!isCareerView && totalGames === 0 && !typerSummary && Number(effYear) >= 2027);
            const freshSeasonHtml = showFreshSeasonNotice ? `
                <div class="bg-slate-950/80 border border-emerald-700/50 rounded-2xl p-3 flex items-center justify-between gap-2 flex-wrap">
                    <div class="min-w-0 flex-1">
                        <p class="text-xs font-black text-emerald-400 leading-tight">🚀 Sezon ${escapeHtml(effYear)} startuje!</p>
                        <p class="text-[11px] text-slate-400 leading-snug mt-0.5">Licznik czeka na pierwszy piątek.</p>
                    </div>
                    ${switchYearFn && availYears.includes('2026') ? `
                        <button type="button" onclick="${switchYearFn}('2026')" class="shrink-0 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold text-[11px] transition active:scale-95 whitespace-nowrap cursor-pointer">
                            🏆 Sezon 2026 ➔
                        </button>
                    ` : ''}
                </div>
            ` : '';

            const kpiBoxesHtml = includeKpiBoxes ? `
                <div class="grid grid-cols-3 gap-2 text-center text-xs">
                    <div class="profile-kpi-box bg-slate-950/90 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5">
                        <span class="text-[10px] font-bold text-slate-400 block leading-tight">Mecze</span>
                        <strong class="text-base font-black text-emerald-400 font-mono block mt-0.5">${totalGames}</strong>
                    </div>
                    <div class="profile-kpi-box bg-slate-950/90 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5">
                        <span class="text-[10px] font-bold text-slate-400 block leading-tight">MVP</span>
                        <strong class="text-base font-black text-amber-300 font-mono block mt-0.5">${mvpWins} 👑</strong>
                    </div>
                    <div class="profile-kpi-box bg-slate-950/90 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5">
                        <span class="text-[10px] font-bold text-slate-400 block leading-tight">Frekwencja</span>
                        <strong class="text-base font-black text-sky-400 font-mono block mt-0.5">${attendancePercent}%</strong>
                    </div>
                </div>
            ` : '';

            // Kafelek 4: Sety i Małe Punkty (czytelny także na 360px)
            const hasSets = Boolean(pAdv?.setBalance && pAdv.setBalance.total > 0);
            const hasPts = Boolean(pAdv?.pointBalance && pAdv.pointBalance.total > 0);
            const setsBadgeHtml = hasPts ? `
                <span class="font-mono font-black px-1.5 py-0.5 rounded text-[9.5px] border shrink-0 whitespace-nowrap ${pAdv.pointBalance.diff > 0 ? 'text-emerald-400 bg-emerald-950/80 border-emerald-800/60' : pAdv.pointBalance.diff < 0 ? 'text-rose-400 bg-rose-950/80 border-rose-800/60' : 'text-slate-400 bg-slate-900 border-slate-800'}">
                    ${pAdv.pointBalance.diff > 0 ? '+' : ''}${pAdv.pointBalance.diff} pkt
                </span>
            ` : `
                <span class="text-cyan-400 font-mono font-bold text-[10px] shrink-0 whitespace-nowrap">${hasSets ? `${pAdv.setBalance.diff > 0 ? '+' : ''}${pAdv.setBalance.diff}` : '-'}</span>
            `;

            // Kapsuła Ligi Typerów (widoczna, gdy gracz bierze udział w Lidze Typerów)
            let typerCardHtml = '';
            if (typerSummary) {
                const openTyperAction = isModal
                    ? `closePlayerCardModal(); switchTab('typer');`
                    : `switchTab('typer');`;
                const rankPill = typerSummary.rank
                    ? `<span class="text-[10px] font-mono font-black px-1.5 py-0.5 rounded-md bg-amber-950/80 text-amber-300 border border-amber-700/60 whitespace-nowrap shrink-0">#${typerSummary.rank}</span>`
                    : '';
                const akoPill = typerSummary.bestAkoWin
                    ? `<span class="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-950/70 text-emerald-300 border border-emerald-800/60 whitespace-nowrap">🔥 AKO ${Number(typerSummary.bestAkoWin.odds).toFixed(2)}</span>`
                    : '';
                const pendingPill = typerSummary.pendingBets > 0
                    ? `<span class="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-sky-950/70 text-sky-300 border border-sky-800/60 whitespace-nowrap">⏳ ${typerSummary.pendingBets} w grze</span>`
                    : '';

                typerCardHtml = `
                    <div onclick="${openTyperAction}" class="profile-typer-card bg-slate-950/80 hover:bg-slate-900 border border-slate-800/80 hover:border-amber-500/40 rounded-2xl p-2.5 sm:p-3 cursor-pointer transition active:scale-[0.99] shadow-sm space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="text-sm shrink-0">🎯</span>
                                <span class="text-[11px] font-black text-white uppercase tracking-wider leading-tight">Liga Typerów</span>
                                ${rankPill}
                            </div>
                            <span class="font-mono font-black text-xs sm:text-sm text-amber-300 whitespace-nowrap shrink-0">${typerSummary.totalPoints.toFixed(2)} pkt</span>
                        </div>
                        <div class="flex items-center justify-between gap-2 flex-wrap text-[10.5px] text-slate-400">
                            <span class="font-mono">
                                ${typerSummary.totalBets > 0
                                    ? `Trafione: <strong class="text-slate-200">${typerSummary.wonBets}/${typerSummary.totalBets}</strong> (${typerSummary.accuracy}%)`
                                    : 'Oczekuje na rozliczenie'}
                                ${typerSummary.exactSets > 0 ? ` • <span class="text-purple-300 font-bold">🔮 ${typerSummary.exactSets}x dokł.</span>` : ''}
                            </span>
                            <div class="flex items-center gap-1 flex-wrap">
                                ${akoPill}
                                ${pendingPill}
                            </div>
                        </div>
                    </div>
                `;
            }

            // Wyróżnienia ligowe (4 mini-kafelki ze spójnymi ikonami 🧱 🔨 🐟 🚀)
            let specialAwardsHtml = '';
            if (pAwards && (pAwards.totalWins > 0 || (pAwards.titles && pAwards.titles.length > 0))) {
                const totalWins = pAwards.totalWins || 0;
                const titles = pAwards.titles || [];
                const catMeta = [
                    { key: 'block', icon: '🧱', name: 'Czapa', sub: 'Blok' },
                    { key: 'spike', icon: '🔨', name: 'Gwóźdź', sub: 'Atak' },
                    { key: 'defense', icon: '🐟', name: 'Obrona', sub: 'Ryba' },
                    { key: 'serve', icon: '🚀', name: 'Serwis', sub: 'Zagrywka' }
                ];
                specialAwardsHtml = `
                    <div class="space-y-1.5 pt-0.5">
                        <div class="flex items-center justify-between px-0.5">
                            <span class="text-[10px] font-black uppercase text-amber-300 tracking-wider flex items-center gap-1">
                                <span>✨</span> Wyróżnienia ligowe
                            </span>
                            <span class="text-[9.5px] text-slate-400 font-bold font-mono">Suma: ${totalWins}</span>
                        </div>
                        <div class="grid grid-cols-4 gap-1.5 text-center">
                            ${catMeta.map(c => {
                                const wins = pAwards[c.key]?.wins || 0;
                                const leaderTitleObj = titles.find(t => t.cat === c.key);
                                const isLeader = Boolean(leaderTitleObj);
                                const leaderTitle = leaderTitleObj ? `${leaderTitleObj.icon} ${leaderTitleObj.title}` : '';
                                const hasWins = wins > 0;
                                const tooltipText = isLeader
                                    ? `${leaderTitle} (${wins}x ${c.name})`
                                    : `${c.name} (${c.sub}): ${wins}x`;

                                return `
                                    <div onclick="if(typeof showToast==='function') showToast(${toInlineArgument(tooltipText)})"
                                         title="${escapeHtml(tooltipText)}"
                                         class="relative rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between transition cursor-pointer active:scale-95 shadow-sm ${
                                             isLeader
                                                 ? 'bg-slate-950/90 border border-amber-500/60 ring-1 ring-amber-500/30'
                                                 : (hasWins
                                                     ? 'bg-slate-950/90 border border-slate-800 hover:border-slate-700'
                                                     : 'bg-slate-950/40 border border-slate-800/50 opacity-45 hover:opacity-75')
                                         }">
                                        ${isLeader ? `<span class="absolute -top-1.5 -right-1 text-xs" title="${escapeHtml(leaderTitle)}">👑</span>` : ''}
                                        <span class="text-base shrink-0 leading-none mt-0.5">${c.icon}</span>
                                        <span class="text-sm sm:text-base font-black font-mono my-0.5 ${hasWins ? (isLeader ? 'text-amber-300' : 'text-white') : 'text-slate-500'} leading-none">${wins}</span>
                                        <div class="w-full min-w-0">
                                            <span class="text-[9.5px] font-bold ${hasWins ? 'text-slate-200' : 'text-slate-500'} block whitespace-normal break-words leading-tight">${c.name}</span>
                                            <span class="text-[8px] text-slate-500 block whitespace-normal break-words leading-tight mt-0.5">${c.sub}</span>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            // Zdobyte Odznaki (2 kolumny, zero obcinania; w widoku Kariera z tagami sezonów)
            const renderBadgeTile = (b, extraHidden = false) => {
                const colonIdx = b.title.indexOf(':');
                const badgeName = b.name || (colonIdx !== -1 ? b.title.slice(0, colonIdx).trim() : b.title);
                const badgeShort = b.desc || (colonIdx !== -1 ? b.title.slice(colonIdx + 1).trim() : '');
                const seasonPill = b.seasonTag
                    ? `<span class="text-[8.5px] font-mono font-black px-1 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60 shrink-0 whitespace-nowrap">${escapeHtml(b.seasonTag)}</span>`
                    : (b.isCareerMilestone
                        ? '<span class="text-[8.5px] font-black px-1 py-0.5 rounded bg-purple-950/80 text-purple-300 border border-purple-700/60 shrink-0 whitespace-nowrap">Kariera</span>'
                        : '');
                return `
                    <div onclick="if(typeof showToast==='function') showToast(${toInlineArgument(`${b.icon} ${b.title || badgeName}`)})"
                         title="${escapeHtml(b.title || badgeName)}"
                         class="${extraHidden ? 'hidden extra-badge-item ' : ''}bg-slate-950/90 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 rounded-xl p-2 flex items-center gap-2 cursor-pointer transition active:scale-95 shadow-sm">
                        <span class="text-lg shrink-0 leading-none">${b.icon}</span>
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-1 flex-wrap">
                                <strong class="text-[11px] font-bold text-white leading-tight whitespace-normal break-words">${escapeHtml(badgeName)}</strong>
                                ${seasonPill}
                            </div>
                            ${!isModal && badgeShort ? `<span class="text-[9px] text-slate-400 block whitespace-normal break-words leading-snug mt-0.5">${escapeHtml(badgeShort)}</span>` : ''}
                        </div>
                    </div>
                `;
            };

            const renderCollapsibleBadgesBlock = (list, gridId, emptyText) => {
                if (!list.length) {
                    return `
                        <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3 text-center text-xs text-slate-500">
                            ${escapeHtml(emptyText)}
                        </div>
                    `;
                }
                const sorted = [...list].sort((a, b) => getBadgeSortPriority(a) - getBadgeSortPriority(b));
                const COLLAPSE_LIMIT = 6;
                const hasMore = !expandBadges && sorted.length > COLLAPSE_LIMIT;
                return `
                    <div id="${gridId}" class="grid grid-cols-2 gap-1.5">
                        ${sorted.map((b, i) => renderBadgeTile(b, hasMore && i >= COLLAPSE_LIMIT)).join('')}
                    </div>
                    ${hasMore ? `
                        <button type="button" data-expanded="0" onclick="togglePlayerBadgesExpand(${toInlineArgument(gridId)}, this, ${sorted.length})" class="w-full py-1.5 px-3 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800 text-[11px] font-bold text-slate-300 hover:text-white transition active:scale-95 cursor-pointer">
                            Pokaż wszystkie (${sorted.length}) ▼
                        </button>
                    ` : ''}
                `;
            };

            const renderCareerMilestoneTile = (m) => {
                const isDone = Boolean(m.unlocked);
                return `
                    <div onclick="if(typeof showToast==='function') showToast(${toInlineArgument(`${m.icon} ${m.title}`)})"
                         title="${escapeHtml(m.title)}"
                         class="${isDone ? 'bg-slate-950/90 border-amber-500/50 hover:border-amber-400' : 'bg-slate-950/45 border-slate-800/70 opacity-75 hover:opacity-100'} border rounded-xl p-2 flex items-center gap-2 cursor-pointer transition active:scale-95 shadow-sm">
                        <span class="text-lg shrink-0 leading-none ${isDone ? '' : 'grayscale opacity-70'}">${m.icon}</span>
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-1 flex-wrap">
                                <strong class="text-[11px] font-bold ${isDone ? 'text-white' : 'text-slate-300'} leading-tight whitespace-normal break-words">${escapeHtml(m.name)}</strong>
                                ${isDone ? '<span class="text-[8.5px] font-black px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0 whitespace-nowrap">✓</span>' : ''}
                            </div>
                            <span class="text-[9.5px] font-mono font-bold block mt-0.5 leading-tight ${isDone ? 'text-amber-300' : 'text-slate-400'}">${escapeHtml(m.progressLabel)}</span>
                        </div>
                    </div>
                `;
            };

            const ctxPrefix = isModal ? 'modal' : 'profile';
            const totalSeasonPool = !isCareerView ? getBadgeDefinitionsForYear(effYear).length : 0;
            const seasonCourtWon = !isCareerView ? badges.filter(b => b.category !== 'typer').length : 0;
            const seasonTyperWon = !isCareerView ? badges.filter(b => b.category === 'typer').length : 0;

            const badgesHtml = isCareerView ? `
                <div id="${ctxPrefix}PlayerBadgesSection" class="space-y-3 pt-0.5 scroll-mt-2">
                    <!-- BOKS 1: STAŁE ODZNAKI ALL-TIME (KAMIENIE MILOWE KARIERY) -->
                    <div class="bg-slate-950/55 border border-purple-500/35 rounded-2xl p-2.5 sm:p-3 space-y-2">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                            <span class="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-1">
                                <span>🏛️</span> Odznaki All-Time (${careerMilestones.length}/${careerMilestonesProgress.length || 6})
                            </span>
                            <span class="text-[9.5px] font-bold text-purple-300/80 bg-purple-950/60 border border-purple-700/50 px-1.5 py-0.5 rounded-md whitespace-nowrap">Stałe · bez resetu</span>
                        </div>
                        <div class="grid grid-cols-2 gap-1.5">
                            ${careerMilestonesProgress.map(renderCareerMilestoneTile).join('')}
                        </div>
                    </div>

                    <!-- BOKS 2: GABLOTA ODZNAK SEZONOWYCH (ZDOBYTE W KONKRETNYCH LATACH) -->
                    <div class="bg-slate-950/55 border border-amber-500/30 rounded-2xl p-2.5 sm:p-3 space-y-2">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                            <span class="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                                <span>🏅</span> Odznaki z Sezonów (${seasonalBadges.length})
                            </span>
                            <span class="text-[9.5px] font-bold text-amber-300/80 bg-amber-950/60 border border-amber-800/50 px-1.5 py-0.5 rounded-md whitespace-nowrap">Historia lat</span>
                        </div>
                        ${renderCollapsibleBadgesBlock(seasonalBadges, `${ctxPrefix}CareerSeasonalBadgesGrid`, 'Brak zdobytych odznak sezonowych.')}
                    </div>
                </div>
            ` : `
                <div id="${ctxPrefix}PlayerBadgesSection" class="space-y-2 pt-0.5 scroll-mt-2">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                        <span class="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                            <span>🏅</span> Odznaki ${escapeHtml(effYear)} (${badges.length}/${totalSeasonPool})
                        </span>
                        ${badges.length ? `<span class="text-[10px] font-mono font-bold text-slate-400">🏐 ${seasonCourtWon} · 🎯 ${seasonTyperWon}</span>` : ''}
                    </div>
                    ${renderCollapsibleBadgesBlock(badges, `${ctxPrefix}SeasonBadgesGrid_${effYear}`, `Brak zdobytych odznak w sezonie ${effYear}.`)}
                </div>
            `;

            const clutchObj = pAdv?.clutch;
            const hasClutch = Boolean(clutchObj && clutchObj.clutchTotal > 0);
            const kryptoObj = pAdv?.kryptonite;

            return `
                ${freshSeasonHtml}
                ${kpiBoxesHtml}

                <!-- Bilans i ostatnie 5 meczów -->
                <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3 space-y-2 shadow-sm text-xs">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                        <span class="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                            <span>⚖️</span> Bilans
                        </span>
                        <div class="flex items-center gap-1.5 font-mono text-xs font-bold text-slate-200">
                            ${totalScored > 0 ? `
                                <span class="text-emerald-400 font-extrabold">${career.totalWins}W</span>
                                <span class="text-slate-500">–</span>
                                <span class="text-rose-400 font-extrabold">${career.totalLosses}L</span>
                                <span class="text-amber-300 font-extrabold ml-1 text-[10.5px] bg-amber-950/80 border border-amber-800/60 px-1.5 py-0.5 rounded-md font-mono">${winPct}%</span>
                            ` : '<span class="text-slate-500 font-medium text-[11px]">Brak meczów z wynikiem</span>'}
                        </div>
                    </div>
                    <div class="flex items-center justify-between border-t border-slate-800/60 pt-2 gap-2 flex-wrap">
                        <span class="text-[11px] font-bold text-slate-400">Ostatnie 5:</span>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <div class="flex items-center gap-1">
                                ${formOutcomes.length ? formOutcomes.map(o => `
                                    <span class="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black shadow-sm" style="background-color: ${o === 'W' ? '#10b981' : '#ef4444'} !important; color: ${o === 'W' ? '#022c22' : '#ffffff'} !important;">${o}</span>
                                `).join('') : '<span class="text-slate-500 text-[11px]">-</span>'}
                            </div>
                            ${streakText ? `<span class="text-[10px] font-extrabold text-amber-300 bg-amber-950/50 border border-amber-800/50 px-1.5 py-0.5 rounded whitespace-nowrap">${streakText}</span>` : ''}
                        </div>
                    </div>
                </div>

                <!-- Kafelki Bento 2x2 -->
                <div class="grid grid-cols-2 gap-2 text-xs">
                    <!-- Najlepszy Duet -->
                    <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-2.5 flex flex-col justify-between gap-1.5">
                        <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold">
                            <span class="flex items-center gap-1 min-w-0"><span>🤝</span> <span class="whitespace-normal leading-tight">Duet</span></span>
                            <span class="text-emerald-400 font-mono shrink-0 whitespace-nowrap">${bestPartner ? `${bestPartner.winPct}%` : '-'}</span>
                        </div>
                        <div class="min-w-0">
                            <strong class="text-white text-xs block leading-tight whitespace-normal break-words">${bestPartner ? escapeHtml(bestPartner.name) : 'Brak danych'}</strong>
                            <span class="text-[10px] text-slate-500 mt-0.5 block font-mono leading-tight">${bestPartner ? `${pluralizeWins(bestPartner.wins)} / ${bestPartner.together} m.` : 'Min. 2 mecze razem'}</span>
                        </div>
                    </div>

                    <!-- Koszmar (Rywal) -->
                    <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-2.5 flex flex-col justify-between gap-1.5">
                        <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold">
                            <span class="flex items-center gap-1 min-w-0"><span>🥊</span> <span class="whitespace-normal leading-tight">Koszmar</span></span>
                            <span class="text-rose-400 font-mono shrink-0 whitespace-nowrap">${kryptoObj ? `${kryptoObj.lossPct}% L` : '-'}</span>
                        </div>
                        <div class="min-w-0">
                            <strong class="text-white text-xs block leading-tight whitespace-normal break-words">${kryptoObj ? escapeHtml(kryptoObj.rival) : 'Brak rywala'}</strong>
                            <span class="text-[10px] text-slate-500 mt-0.5 block font-mono leading-tight">${kryptoObj ? `${pluralizeLosses(kryptoObj.losses)} / ${kryptoObj.against} m.` : 'Min. 3 mecze H2H'}</span>
                        </div>
                    </div>

                    <!-- Tie-breaki (5. sety) -->
                    <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-2.5 flex flex-col justify-between gap-1.5">
                        <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold">
                            <span class="flex items-center gap-1 min-w-0"><span>⚔️</span> <span class="whitespace-normal leading-tight">5. sety</span></span>
                            <span class="text-amber-400 font-mono shrink-0 whitespace-nowrap">${hasClutch ? `${clutchObj.clutchPct}%` : '-'}</span>
                        </div>
                        <div class="min-w-0">
                            <strong class="text-white text-xs block leading-tight font-mono">${hasClutch ? `${clutchObj.clutchWon}W – ${clutchObj.clutchTotal - clutchObj.clutchWon}L` : '0W – 0L'}</strong>
                            <span class="text-[10px] text-slate-500 mt-0.5 block leading-tight">${hasClutch ? pluralizeWonTieBreaks(clutchObj.clutchWon) : 'Brak tie-breaków'}</span>
                        </div>
                    </div>

                    <!-- Bilans Setów i Małych Punktów -->
                    <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-2.5 flex flex-col justify-between gap-1.5">
                        <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold">
                            <span class="flex items-center gap-1 min-w-0"><span class="text-cyan-400">📈</span> <span class="whitespace-normal leading-tight">Sety</span></span>
                            ${setsBadgeHtml}
                        </div>
                        <div class="space-y-1 min-w-0">
                            <div class="flex items-baseline justify-between gap-1 flex-wrap">
                                <strong class="text-white text-xs leading-tight font-mono">${hasSets ? `${pAdv.setBalance.won}W–${pAdv.setBalance.lost}L` : '0W–0L'}</strong>
                                <span class="text-[9.5px] text-cyan-300 font-mono font-semibold">${hasSets ? `${pAdv.setBalance.setPct}%` : '-'}</span>
                            </div>
                            <div class="pt-1 border-t border-slate-800/80 flex items-center justify-between gap-1 flex-wrap text-[9.5px] font-mono leading-tight">
                                <span class="text-slate-400">${hasPts ? `${pAdv.pointBalance.won}:${pAdv.pointBalance.lost}` : '0:0 pkt'}</span>
                                <span class="${hasPts ? (pAdv.pointBalance.ratio >= 1.0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold') : 'text-slate-500 font-bold'}">${hasPts ? `r. ${pAdv.pointBalance.ratioFormatted}` : 'r. -'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                ${typerCardHtml}
                ${specialAwardsHtml}
                ${badgesHtml}
            `;
        }

        function openPlayerCardModal(playerName, initialYearKey = undefined, modalOpts = {}) {
            if (!playerName) return;
            const modal = document.getElementById('playerCardModal');
            if (!modal) return;

            const isSwitchingPlayer = (activePlayerCardName !== playerName);
            activePlayerCardName = playerName;
            if (initialYearKey !== undefined) {
                currentPlayerCardYearFilter = initialYearKey ? String(initialYearKey) : null;
            } else if (isSwitchingPlayer) {
                if (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'halloffame') {
                    currentPlayerCardYearFilter = getHofActiveYearKey(AppState);
                } else if (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'typer' && typeof currentTyperSubtab !== 'undefined' && currentTyperSubtab === 'leaderboard') {
                    currentPlayerCardYearFilter = getTyperActiveYearKey(AppState);
                } else {
                    currentPlayerCardYearFilter = null;
                }
            }

            const activeCardYear = getPlayerCardActiveYearKey(AppState);
            const isOrg = (playerName === ORGANIZER_NAME);

            const avatarEl = document.getElementById('playerCardAvatarContainer');
            if (avatarEl) {
                const hasPhotoAvatar = isPhotoAvatarValue(AppState.player_avatars?.[playerName]);
                avatarEl.innerHTML = hasPhotoAvatar
                    ? `<button type="button" onclick="openAvatarLightbox(${toInlineArgument(playerName)})" title="Powiększ zdjęcie" class="relative cursor-pointer active:scale-95 transition block">${getPlayerAvatarHtml(playerName, 'lg')}<span class="absolute -bottom-1 -right-1 w-5 h-5 bg-slate-900 text-sky-300 rounded-full flex items-center justify-center text-[10px] shadow-md border border-slate-700">🔍</span></button>`
                    : getPlayerAvatarHtml(playerName, 'lg');
            }

            const nameEl = document.getElementById('playerCardName');
            if (nameEl) nameEl.innerText = playerName;

            const roleBadgeEl = document.getElementById('playerCardRoleBadge');
            if (roleBadgeEl) {
                if (isOrg) {
                    roleBadgeEl.className = "text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800 whitespace-nowrap";
                    roleBadgeEl.innerText = "👑 Organizator";
                } else {
                    roleBadgeEl.className = "text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 whitespace-nowrap";
                    roleBadgeEl.innerText = "🏐 Zawodnik";
                }
            }

            const subEl = document.getElementById('playerCardSubtext');
            if (subEl) {
                const availYears = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(AppState) : [];
                if (activeCardYear !== 'all') {
                    subEl.innerText = `Statystyki • Sezon ${activeCardYear}`;
                } else {
                    subEl.innerText = availYears.length >= 2
                        ? `Statystyki kariery • ${availYears[availYears.length - 1]}–${availYears[0]}`
                        : (availYears.length === 1 ? `Statystyki kariery • Sezon ${availYears[0]}` : 'Statystyki kariery');
                }
            }

            const trophiesRowEl = document.getElementById('playerCardTrophiesRow');
            if (trophiesRowEl) {
                const trophiesHtml = renderPlayerSeasonTrophiesBarHtml(playerName, AppState);
                if (trophiesHtml) {
                    trophiesRowEl.innerHTML = trophiesHtml;
                    trophiesRowEl.classList.remove('hidden');
                } else {
                    trophiesRowEl.innerHTML = '';
                    trophiesRowEl.classList.add('hidden');
                }
            }

            const bodyEl = document.getElementById('playerCardBodyContainer');
            if (bodyEl) {
                const switcherHtml = renderCompactYearSwitcherHtml(activeCardYear, 'setPlayerCardYearFilter', AppState);
                bodyEl.innerHTML = switcherHtml + renderPlayerStatsPanelHtml(playerName, {
                    includeKpiBoxes: true,
                    isModal: true,
                    yearKey: activeCardYear,
                    switchYearFn: 'setPlayerCardYearFilter',
                    expandBadges: Boolean(modalOpts && modalOpts.focusBadges)
                });
            }

            modal.classList.remove('hidden');

            if (modalOpts && modalOpts.focusBadges) {
                requestAnimationFrame(() => {
                    const targetEl = document.getElementById('modalPlayerBadgesSection');
                    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
                        targetEl.scrollIntoView({ behavior: (typeof getPreferredScrollBehavior === 'function') ? getPreferredScrollBehavior() : 'auto', block: 'start' });
                    }
                });
            }
        }

        function closePlayerCardModal() {
            const modal = document.getElementById('playerCardModal');
            if (modal) modal.classList.add('hidden');
            activePlayerCardName = null;
            currentPlayerCardYearFilter = null;
        }

        let currentHofYearFilter = null;
        let currentHofSubtab = 'ranking';

        function getHofActiveYearKey(stateObj = AppState) {
            return (typeof resolveEffectiveYearFilter === 'function')
                ? resolveEffectiveYearFilter(currentHofYearFilter, stateObj)
                : (currentHofYearFilter || 'all');
        }

        function getHofFilteredState() {
            const activeYear = getHofActiveYearKey(AppState);
            return buildFilteredStateForYear(activeYear, AppState);
        }

        function getHofPeriodBadgeText() {
            const years = getAvailableRankingYears(AppState);
            const activeYear = getHofActiveYearKey(AppState);
            if (activeYear !== 'all') return `Sezon ${activeYear}`;
            if (years.length === 1) return `Sezon ${years[0]}`;
            if (years.length >= 2) return `Kariera (${years[years.length - 1]}–${years[0]})`;
            return 'Wszystkie';
        }

        function setHallOfFameYearFilter(yearKey) {
            currentHofYearFilter = String(yearKey || 'all');
            if (typeof currentArchiveMonthFilter !== 'undefined' && currentArchiveMonthFilter !== 'all') {
                const filtered = getHofFilteredState();
                if (!filtered.months || !filtered.months[currentArchiveMonthFilter]) {
                    currentArchiveMonthFilter = 'all';
                }
            }
            renderHallOfFame();
        }

        function renderHallOfFameYearFilterBar() {
            const bar = document.getElementById('hofYearFilterBar');
            if (!bar) return;
            const years = getAvailableRankingYears(AppState);
            if (years.length < 2) {
                bar.classList.add('hidden');
                bar.classList.remove('inline-flex');
                bar.innerHTML = '';
                return;
            }
            const activeYear = getHofActiveYearKey(AppState);
            const options = (typeof getOrderedYearFilterOptions === 'function')
                ? getOrderedYearFilterOptions(AppState, 'Wszystkie')
                : [...years.map(y => ({ key: y, label: y })), { key: 'all', label: 'Wszystkie' }];
            bar.innerHTML = options.map(opt => {
                const active = activeYear === opt.key;
                return `
                    <button type="button" onclick="setHallOfFameYearFilter(${toInlineArgument(opt.key)})"
                            class="px-2 py-1 rounded-lg transition active:scale-95 whitespace-nowrap cursor-pointer ${active ? 'hof-year-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white font-bold'}">
                        ${escapeHtml(opt.label)}
                    </button>
                `;
            }).join('');
            bar.classList.remove('hidden');
            bar.classList.add('inline-flex');
        }

        function renderTop3PodiumHtml(entries) {
            if (!Array.isArray(entries) || entries.length < 3) return '';
            const [first, second, third] = entries;
            // Kolejność DOM: 2. miejsce (Srebro), 1. miejsce (Złoto), 3. miejsce (Brąz) — spójna z CSS :nth-child
            const renderCard = (item, place) => {
                const isFirst = place === 1;
                const isSecond = place === 2;
                const cardCls = isFirst
                    ? 'bg-gradient-to-b from-amber-500/20 via-slate-900/90 to-slate-950 border border-amber-500/60 hover:border-amber-400 p-2 sm:p-3 shadow-xl shadow-amber-500/10 -translate-y-1.5 sm:-translate-y-2'
                    : isSecond
                        ? 'bg-gradient-to-b from-slate-800/40 via-slate-900/80 to-slate-950 border border-slate-700/60 hover:border-slate-500 p-1.5 sm:p-3 shadow-md'
                        : 'bg-gradient-to-b from-amber-900/25 via-slate-900/80 to-slate-950 border border-amber-800/60 hover:border-amber-700 p-1.5 sm:p-3 shadow-md';
                const pillCls = isFirst
                    ? 'bg-amber-500/20 border border-amber-400/70 text-amber-300 px-2 text-[9px] sm:text-[10px] shadow-sm'
                    : isSecond
                        ? 'bg-slate-700/60 border border-slate-500/50 text-slate-200 px-1.5 text-[8.5px] sm:text-[9.5px]'
                        : 'bg-amber-900/40 border border-amber-700/50 text-amber-400 px-1.5 text-[8.5px] sm:text-[9.5px]';
                const pillLabel = isFirst ? '👑 #1' : isSecond ? '🥈 #2' : '🥉 #3';
                const ringCls = isFirst
                    ? 'ring-2 ring-amber-400 shadow-md shadow-amber-400/30'
                    : isSecond
                        ? 'ring-2 ring-slate-400/80'
                        : 'ring-2 ring-amber-700/80';
                const valueCls = isFirst
                    ? 'text-amber-400 text-sm sm:text-base'
                    : isSecond
                        ? 'text-slate-300 text-xs sm:text-sm'
                        : 'text-amber-300 text-xs sm:text-sm';
                const unitCls = isFirst ? 'text-[9.5px] text-slate-300' : 'text-[9px] text-slate-400';

                return `
                    <div onclick="openPlayerCardModal(${toInlineArgument(item.name)})" class="cursor-pointer group rounded-2xl text-center flex flex-col items-center justify-between transition-all duration-200 active:scale-95 min-w-0 ${cardCls}">
                        <span class="inline-flex items-center gap-0.5 py-0.5 rounded-full font-black mb-1 tracking-wider uppercase whitespace-nowrap ${pillCls}">
                            ${pillLabel}
                        </span>
                        <div class="relative my-1">
                            <div class="rounded-full p-0.5 bg-slate-950 ${ringCls}">
                                ${getPlayerAvatarHtml(item.name, isFirst ? 'md' : 'sm')}
                            </div>
                            ${isFirst ? '<span class="absolute -top-1.5 -right-1.5 text-xs drop-shadow">🥇</span>' : ''}
                        </div>
                        <div class="w-full min-w-0">
                            ${formatPodiumPlayerNameHtml(item.name, isFirst)}
                            <div class="font-black mt-0.5 leading-tight ${valueCls}">${item.count} <span class="font-normal ${unitCls}">${escapeHtml(item.unitWord || '')}</span></div>
                            ${item.secondaryHtml ? `<div class="mt-0.5">${item.secondaryHtml}</div>` : ''}
                        </div>
                    </div>
                `;
            };

            return renderCard(second, 2) + renderCard(first, 1) + renderCard(third, 3);
        }

        function findClosestClashMatch(stateObj = AppState) {
            let best = null;
            const months = stateObj?.months || {};
            Object.keys(months).forEach(mName => {
                (months[mName]?.matches || []).forEach(m => {
                    if (!m || m.isCancelled || !m.score) return;
                    const outcome = parseMatchOutcome(m.score);
                    if (!outcome) return;

                    const sDark = outcome.sDark;
                    const sLight = outcome.sLight;
                    const isTieBreak = (sDark === 3 && sLight === 2) || (sDark === 2 && sLight === 3);
                    const totalSets = sDark + sLight;

                    let totalSmallPoints = 0;
                    let deuceSetsCount = 0;
                    let fifthSetMargin = 99;
                    let totalMargin = 0;
                    const validSets = [];

                    const parenMatch = String(m.score).match(/\(([^()]*)\)\s*$/);
                    if (parenMatch && parenMatch[1].trim()) {
                        parenMatch[1].split(',').forEach(sStr => {
                            const parts = sStr.trim().split(':');
                            if (parts.length !== 2) return;
                            const a = parseInt(parts[0], 10);
                            const b = parseInt(parts[1], 10);
                            if (isNaN(a) || isNaN(b) || (a === 0 && b === 0)) return;
                            validSets.push({ a, b });
                            totalSmallPoints += (a + b);
                            totalMargin += Math.abs(a - b);
                        });
                    }

                    validSets.forEach((st, idx) => {
                        const hi = Math.max(st.a, st.b);
                        const lo = Math.min(st.a, st.b);
                        const isFifth = (idx === 4) || (isTieBreak && idx === validSets.length - 1 && hi <= 22);
                        if (isFifth) {
                            fifthSetMargin = Math.abs(st.a - st.b);
                        }
                        const isDeuce = (typeof isSetDeuceScore === 'function')
                            ? isSetDeuceScore({ scoreA: st.a, scoreB: st.b }, idx)
                            : (idx === 4
                                ? (hi > 15 && lo >= 14 && (hi <= 24 || lo >= 24 || (hi - lo) === 2))
                                : (hi >= 26 && lo >= 24));
                        if (isDeuce) deuceSetsCount++;
                    });

                    const candidate = {
                        match: m,
                        monthName: mName,
                        sDark,
                        sLight,
                        isTieBreak,
                        totalSets,
                        totalSmallPoints,
                        deuceSetsCount,
                        fifthSetMargin,
                        totalMargin,
                        setsDetail: parenMatch ? parenMatch[1].trim() : ''
                    };

                    if (!best) {
                        best = candidate;
                        return;
                    }
                    const isBetter =
                        (candidate.isTieBreak !== best.isTieBreak) ? candidate.isTieBreak :
                        (candidate.totalSets !== best.totalSets) ? (candidate.totalSets > best.totalSets) :
                        (candidate.totalSmallPoints !== best.totalSmallPoints) ? (candidate.totalSmallPoints > best.totalSmallPoints) :
                        (candidate.deuceSetsCount !== best.deuceSetsCount) ? (candidate.deuceSetsCount > best.deuceSetsCount) :
                        (candidate.fifthSetMargin !== best.fifthSetMargin) ? (candidate.fifthSetMargin < best.fifthSetMargin) :
                        (candidate.totalMargin !== best.totalMargin) ? (candidate.totalMargin < best.totalMargin) :
                        String(candidate.match.date || '') > String(best.match.date || '');

                    if (isBetter) best = candidate;
                });
            });
            return best;
        }

        function renderRecordPlayerChipsHtml(names, accentClass = 'text-white') {
            if (!Array.isArray(names) || names.length === 0) {
                return '<span class="text-xs font-bold text-slate-500">Sezon w toku</span>';
            }
            return `
                <div class="flex flex-wrap items-center gap-1.5 mt-1">
                    ${names.map(pName => `
                        <button type="button" onclick="openPlayerCardModal(${toInlineArgument(pName)})"
                                class="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 text-xs font-bold ${accentClass} transition active:scale-95 max-w-full text-left">
                            <span class="shrink-0">${getPlayerAvatarHtml(pName, 'xs')}</span>
                            <span class="whitespace-normal break-words leading-tight">${escapeHtml(pName)}</span>
                        </button>
                    `).join('')}
                </div>
            `;
        }

        function renderSeasonRecords(stateObj = getHofFilteredState()) {
            const container = document.getElementById('seasonRecordsContainer');
            if (!container) return;

            const periodLabel = getHofPeriodBadgeText();
            const showYearInDates = hasMultipleYearsInState(stateObj);
            const formatShortDate = (dateStr) => {
                if (!dateStr || dateStr.length < 10) return dateStr || '';
                const dd = dateStr.slice(8, 10);
                const mm = dateStr.slice(5, 7);
                const yy = dateStr.slice(2, 4);
                return showYearInDates ? `${dd}.${mm}.${yy}` : `${dd}.${mm}`;
            };

            // 1. Król MVP
            const mvpTally = {};
            Object.keys(stateObj.months || {}).forEach(mName => {
                (stateObj.months[mName]?.matches || []).forEach(m => {
                    getMatchMvpWinners(m).forEach(w => {
                        mvpTally[w] = (mvpTally[w] || 0) + 1;
                    });
                });
            });
            let topMvpCount = 0;
            Object.values(mvpTally).forEach(c => { if (c > topMvpCount) topMvpCount = c; });
            const topMvpNominees = Object.entries(mvpTally)
                .filter(([_, c]) => c === topMvpCount && c > 0)
                .map(([nom]) => nom)
                .sort((a, b) => a.localeCompare(b, 'pl'));

            // 2. Lider Frekwencji
            const todayStr = getLocalDateKey();
            const isPlayed = m => isMatchHeld(m, todayStr);
            const attScores = (stateObj.all_players || []).map(p => {
                const base = (stateObj.base_games && stateObj.base_games[p]) || 0;
                let games = 0;
                Object.keys(stateObj.months || {}).forEach(m => {
                    games += (stateObj.months[m]?.matches || []).filter(x => isPlayed(x) && getMatchPlayingSquad(x).includes(p)).length;
                });
                return { name: p, total: base + games };
            }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pl'));
            const topAttendance = attScores.length ? attScores[0].total : 0;
            const topAttLeaders = attScores.filter(s => s.total === topAttendance && s.total > 0).map(s => s.name);

            // 3. Zacięty Mecz (prawdziwy algorytm z punktacją setów i małych punktów)
            const clash = findClosestClashMatch(stateObj);

            // 4. Najdłuższa Seria Obecności
            const allStreaks = (typeof getAllPlayersStreaks === 'function') ? getAllPlayersStreaks(stateObj) : {};
            let bestStreakVal = 0;
            Object.values(allStreaks).forEach(st => {
                if ((st?.max || 0) > bestStreakVal) bestStreakVal = st.max;
            });
            const bestStreakPlayers = Object.entries(allStreaks)
                .filter(([_, st]) => (st?.max || 0) === bestStreakVal && bestStreakVal > 0)
                .map(([name]) => name)
                .sort((a, b) => a.localeCompare(b, 'pl'));
            const isBestStreakLive = bestStreakPlayers.some(p => (allStreaks[p]?.current || 0) === bestStreakVal);

            // 5. Rekord Tasiemki AKO (Liga Typerów)
            const typerBoard = (typeof calculateTyperLeaderboard === 'function') ? calculateTyperLeaderboard(stateObj) : [];
            let bestAkoRecord = null;
            typerBoard.forEach(rec => {
                if (!rec.bestAkoWin) return;
                if (!bestAkoRecord || rec.bestAkoWin.odds > bestAkoRecord.odds) {
                    bestAkoRecord = {
                        playerName: rec.playerName,
                        odds: rec.bestAkoWin.odds,
                        legs: rec.bestAkoWin.legs,
                        date: rec.bestAkoWin.date,
                        boosted: rec.bestAkoWin.boosted
                    };
                }
            });

            // 6. Władcy Parkietu (4 kategorie specjalne)
            const specialAwards = (typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(stateObj) : null;
            const specialDefs = [
                { key: 'block', icon: '🧱', fallbackTitle: 'Król Bloków' },
                { key: 'spike', icon: '🔨', fallbackTitle: 'Król Ataku' },
                { key: 'defense', icon: '🐟', fallbackTitle: 'Król Obron' },
                { key: 'serve', icon: '🚀', fallbackTitle: 'Serwis Turbo' }
            ];

            const specialCardsHtml = specialDefs.map(def => {
                const l = specialAwards?.leaders?.[def.key];
                const title = l?.title || def.fallbackTitle;
                const wins = l?.wins || 0;
                const leaderList = (wins > 0 && Array.isArray(l?.leaderList) && l.leaderList.length)
                    ? l.leaderList
                    : (wins > 0 && l?.leadersStr && l.leadersStr !== '-' ? [l.leadersStr] : []);

                return `
                    <div class="hof-record-card bg-slate-950/80 border border-slate-800/80 p-3 rounded-2xl space-y-1.5 shadow-sm">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="w-7 h-7 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-sm shrink-0">${def.icon}</span>
                                <span class="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider leading-tight whitespace-normal break-words">${escapeHtml(title)}</span>
                            </div>
                            ${wins > 0 ? `<span class="text-[10px] font-mono font-black text-amber-300 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">${wins}x</span>` : ''}
                        </div>
                        ${renderRecordPlayerChipsHtml(leaderList, 'text-white')}
                    </div>
                `;
            }).join('');

            container.innerHTML = `
                <div class="bg-gradient-to-br from-slate-900 via-amber-950/15 to-slate-950 border border-amber-800/30 rounded-3xl p-3.5 sm:p-5 shadow-xl space-y-4">
                    <div class="flex items-center justify-between gap-2 border-b border-amber-900/30 pb-2.5">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-xl shrink-0">📖</span>
                            <h3 class="font-black text-xs sm:text-sm text-amber-300 uppercase tracking-wider leading-tight whitespace-normal break-words">Księga Rekordów</h3>
                        </div>
                        <span class="text-[10px] text-amber-400/90 font-bold font-mono bg-amber-950/60 border border-amber-800/50 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">${escapeHtml(periodLabel)}</span>
                    </div>

                    <div class="space-y-2.5">
                        <!-- Hero Card: Król MVP -->
                        <div id="recordKingMvpCard" class="bg-gradient-to-r from-amber-950/40 via-slate-950 to-amber-950/20 border border-amber-500/30 rounded-2xl p-3 sm:p-4 shadow-md space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <div class="flex items-center gap-2 min-w-0">
                                    <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-base shrink-0 shadow-sm">
                                        👑
                                    </div>
                                    <div class="min-w-0">
                                        <span class="text-[10px] text-amber-300/90 font-black uppercase tracking-wider block leading-tight">${topMvpNominees.length > 1 ? 'Królowie MVP' : 'Król MVP'}</span>
                                        <span class="text-[9.5px] text-slate-400 font-medium block leading-tight">Najwięcej statuetek gracza meczu</span>
                                    </div>
                                </div>
                                <span id="recordKingMvpBadge" class="bg-amber-950 border border-amber-700/80 text-amber-300 text-[10.5px] sm:text-xs font-black px-2.5 py-0.5 rounded-full font-mono shadow-sm shrink-0 whitespace-nowrap">${topMvpCount > 0 ? `${topMvpCount}x 👑` : '-'}</span>
                            </div>
                            <div class="pt-1.5 border-t border-amber-950/80">
                                ${renderRecordPlayerChipsHtml(topMvpNominees, 'text-amber-200')}
                            </div>
                        </div>

                        <!-- Bento 2x2: Frekwencja, Zacięty Mecz, Seria, Tasiemka AKO -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <!-- Lider Frekwencji -->
                            <div class="hof-record-card bg-slate-950/80 border border-slate-800/90 p-3 rounded-2xl space-y-1.5 shadow-sm">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="w-7 h-7 rounded-xl bg-emerald-950/60 border border-emerald-800/60 flex items-center justify-center text-sm shrink-0">⚡</span>
                                        <span class="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider leading-tight">Lider Frekwencji</span>
                                    </div>
                                    ${topAttendance > 0 ? `<span class="text-[10px] font-mono font-black text-emerald-300 bg-emerald-950/70 border border-emerald-800/60 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">${pluralizeMatches(topAttendance)}</span>` : ''}
                                </div>
                                ${renderRecordPlayerChipsHtml(topAttLeaders, 'text-emerald-300')}
                            </div>

                            <!-- Zacięty Mecz (klikalny -> raport meczu) -->
                            <div ${clash ? `onclick="openArchivedMatchModal(${toInlineArgument(clash.match.date)}, ${toInlineArgument(clash.monthName)})"` : ''}
                                 class="hof-record-card bg-slate-950/80 border border-slate-800/90 ${clash ? 'hover:border-amber-500/60 cursor-pointer active:scale-[0.99]' : ''} p-3 rounded-2xl space-y-1.5 shadow-sm transition">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="w-7 h-7 rounded-xl bg-amber-950/60 border border-amber-800/60 flex items-center justify-center text-sm shrink-0">⚔️</span>
                                        <span class="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider leading-tight">Najbardziej Zacięty</span>
                                    </div>
                                    ${clash ? `<span class="text-[10px] font-mono font-black text-amber-300 bg-amber-950/70 border border-amber-800/60 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">${clash.sDark}:${clash.sLight}</span>` : ''}
                                </div>
                                ${clash ? `
                                    <div class="pt-0.5 space-y-0.5">
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="font-black text-xs sm:text-sm text-amber-200 leading-tight">${escapeHtml(formatShortDate(clash.match.date))}${clash.totalSmallPoints > 0 ? ` • ${clash.totalSmallPoints} pkt` : ''}</span>
                                            <span class="text-[10px] font-bold text-emerald-400 shrink-0 whitespace-nowrap">Raport ›</span>
                                        </div>
                                        ${clash.setsDetail ? `<p class="text-[10px] font-mono text-slate-400 leading-snug whitespace-normal break-words">${escapeHtml(clash.setsDetail)}</p>` : ''}
                                    </div>
                                ` : '<span class="text-xs font-bold text-slate-500 block pt-1">Brak meczów z wynikiem</span>'}
                            </div>

                            <!-- Najdłuższa Seria Obecności -->
                            <div class="hof-record-card bg-slate-950/80 border border-slate-800/90 p-3 rounded-2xl space-y-1.5 shadow-sm">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="w-7 h-7 rounded-xl bg-orange-950/60 border border-orange-800/60 flex items-center justify-center text-sm shrink-0">🔥</span>
                                        <span class="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider leading-tight">Najdłuższa Seria</span>
                                    </div>
                                    ${bestStreakVal > 0 ? `<span class="text-[10px] font-mono font-black text-orange-300 bg-orange-950/70 border border-orange-800/60 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">${pluralizeMatches(bestStreakVal)}${isBestStreakLive ? ' • trwa' : ''}</span>` : ''}
                                </div>
                                ${renderRecordPlayerChipsHtml(bestStreakPlayers, 'text-orange-200')}
                            </div>

                            <!-- Rekord Tasiemki AKO -->
                            <div class="hof-record-card bg-slate-950/80 border border-slate-800/90 p-3 rounded-2xl space-y-1.5 shadow-sm">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="w-7 h-7 rounded-xl bg-purple-950/60 border border-purple-800/60 flex items-center justify-center text-sm shrink-0">🎯</span>
                                        <span class="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider leading-tight">Rekord Tasiemki AKO</span>
                                    </div>
                                    ${bestAkoRecord ? `<span class="text-[10px] font-mono font-black text-purple-300 bg-purple-950/70 border border-purple-800/60 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">@${bestAkoRecord.odds.toFixed(2)}</span>` : ''}
                                </div>
                                ${bestAkoRecord ? `
                                    <div>
                                        ${renderRecordPlayerChipsHtml([bestAkoRecord.playerName], 'text-purple-200')}
                                        <p class="text-[10px] text-slate-400 font-mono mt-1 leading-tight">${bestAkoRecord.legs} ${bestAkoRecord.legs === 1 ? 'zdarzenie' : (((bestAkoRecord.legs % 10 >= 2 && bestAkoRecord.legs % 10 <= 4) && !(bestAkoRecord.legs % 100 >= 12 && bestAkoRecord.legs % 100 <= 14)) ? 'zdarzenia' : 'zdarzeń')} • ${escapeHtml(formatShortDate(bestAkoRecord.date))}${bestAkoRecord.boosted ? ' • Boost' : ''}</p>
                                    </div>
                                ` : '<span class="text-xs font-bold text-slate-500 block pt-1">Brak trafionej tasiemki</span>'}
                            </div>
                        </div>
                    </div>

                    <!-- Władcy Parkietu -->
                    <div class="pt-3 border-t border-slate-800/80 space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[11px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5 min-w-0">
                                <span>✨</span> <span>Władcy Parkietu</span>
                            </span>
                            <span class="text-[9.5px] text-slate-400 font-semibold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">🗳️ Głosy hali</span>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            ${specialCardsHtml}
                        </div>
                    </div>
                </div>
            `;
        }

        function setHallOfFameSubtab(subtab) {
            const validSubtabs = ['ranking', 'badges', 'records', 'stats', 'archive'];
            currentHofSubtab = validSubtabs.includes(subtab) ? subtab : 'ranking';

            validSubtabs.forEach(t => {
                const btn = document.getElementById(`hofSubtabBtn-${t}`);
                const container = document.getElementById(`hofSubtabContainer-${t}`);
                const isActive = (t === currentHofSubtab);
                if (container) {
                    container.classList.toggle('hidden', !isActive);
                }
                if (btn) {
                    if (isActive) {
                        btn.className = "hof-subtab-active py-1.5 sm:py-2 px-0.5 sm:px-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition-all duration-150 active:scale-95 min-w-0";
                    } else {
                        btn.className = "py-1.5 sm:py-2 px-0.5 sm:px-1.5 rounded-xl text-slate-400 hover:text-white font-extrabold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition-all duration-150 active:scale-95 min-w-0";
                    }
                }
            });

            const filteredState = getHofFilteredState();
            if (currentHofSubtab === 'ranking') {
                renderHallOfFameTable(filteredState);
            } else if (currentHofSubtab === 'badges' && typeof renderBadgesGallery === 'function') {
                renderBadgesGallery(filteredState);
            } else if (currentHofSubtab === 'records' && typeof renderSeasonRecords === 'function') {
                renderSeasonRecords(filteredState);
            } else if (currentHofSubtab === 'stats' && typeof renderAdvancedStatsSection === 'function') {
                renderAdvancedStatsSection(false, filteredState);
            } else if (currentHofSubtab === 'archive' && typeof renderArchiveTab === 'function') {
                renderArchiveTab(filteredState);
            }
        }

        function formatPodiumPlayerNameHtml(fullName, isFirst = false) {
            if (!fullName) return '';
            const clean = String(fullName).trim();
            const parenMatch = clean.match(/^(.*?)\s*(\(.*?\))$/);
            let mainName = clean;
            let note = '';
            if (parenMatch) {
                mainName = parenMatch[1].trim();
                note = parenMatch[2].trim();
            }
            const parts = mainName.split(/\s+/);
            const firstName = parts[0] || '';
            const lastName = parts.slice(1).join(' ');

            const firstColor = isFirst ? 'text-amber-200' : 'text-white';
            const lastColor = isFirst ? 'text-amber-300/90' : 'text-slate-200';

            if (lastName) {
                return `
                    <div class="min-h-[34px] sm:min-h-[38px] flex flex-col items-center justify-center leading-tight text-center px-0.5 my-1 w-full" title="${escapeHtml(clean)}">
                        <span class="font-black ${firstColor} text-[11px] sm:text-xs leading-none whitespace-normal break-words">${escapeHtml(firstName)}</span>
                        <span class="font-bold ${lastColor} text-[10px] sm:text-[11px] leading-tight whitespace-normal break-words mt-0.5">${escapeHtml(lastName)}</span>
                        ${note ? `<span class="text-[8px] sm:text-[9px] text-slate-400 leading-none whitespace-normal break-words mt-0.5">${escapeHtml(note)}</span>` : ''}
                    </div>
                `;
            }

            return `
                <div class="min-h-[34px] sm:min-h-[38px] flex flex-col items-center justify-center leading-tight text-center px-0.5 my-1 w-full" title="${escapeHtml(clean)}">
                    <span class="font-black ${firstColor} text-[11px] sm:text-xs leading-tight whitespace-normal break-words">${escapeHtml(firstName)}</span>
                    ${note ? `<span class="text-[8px] sm:text-[9px] text-slate-400 leading-none whitespace-normal break-words mt-0.5">${escapeHtml(note)}</span>` : ''}
                </div>
            `;
        }

        let currentBadgesCategoryFilter = 'all';
        let currentCareerBadgesMode = 'alltime';

        function setBadgesCategoryFilter(cat) {
            currentBadgesCategoryFilter = ['all', 'court', 'typer'].includes(cat) ? cat : 'all';
            renderBadgesGallery();
        }

        function setCareerBadgesMode(mode) {
            currentCareerBadgesMode = (mode === 'seasonal') ? 'seasonal' : 'alltime';
            renderBadgesGallery();
        }

        function buildTyperRecordsCacheMap(stateObj) {
            const board = (typeof calculateTyperLeaderboard === 'function') ? calculateTyperLeaderboard(stateObj) : [];
            const byPlayer = {};
            board.forEach(rec => {
                if (rec && rec.playerName) byPlayer[rec.playerName] = rec;
            });
            return { board, byPlayer };
        }

        function buildSharedBadgesContext(stateObj, yearKey) {
            const rootTyper = buildTyperRecordsCacheMap(stateObj);
            const ctx = {
                state: stateObj,
                yearKey: String(yearKey || 'all'),
                seasonAwards: (typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(stateObj) : null,
                allStreaks: (typeof getAllPlayersStreaks === 'function') ? getAllPlayersStreaks(stateObj) : {},
                typerBoard: rootTyper.board,
                typerRecordsMap: rootTyper.byPlayer
            };
            if (ctx.yearKey === 'all') {
                ctx.yearStatesMap = {};
                ctx.yearCtxMap = {};
                const yrs = (typeof getAvailableRankingYears === 'function') ? getAvailableRankingYears(stateObj) : [];
                yrs.forEach(yr => {
                    const yState = buildFilteredStateForYear(yr, stateObj);
                    const yTyper = buildTyperRecordsCacheMap(yState);
                    ctx.yearStatesMap[yr] = yState;
                    ctx.yearCtxMap[yr] = {
                        state: yState,
                        yearKey: yr,
                        seasonAwards: (typeof calculateSeasonSpecialAwards === 'function') ? calculateSeasonSpecialAwards(yState) : null,
                        allStreaks: (typeof getAllPlayersStreaks === 'function') ? getAllPlayersStreaks(yState) : {},
                        typerBoard: yTyper.board,
                        typerRecordsMap: yTyper.byPlayer
                    };
                });
            }
            return ctx;
        }

        function renderBadgesGallery(stateObj = getHofFilteredState()) {
            const container = document.getElementById('hofSubtabContainer-badges');
            if (!container) return;

            const allPlayers = stateObj.all_players || [];
            const activeYearKey = getHofActiveYearKey(AppState);
            const isCareerMode = (activeYearKey === 'all');
            const is2027Rules = isSeason2027BadgeRuleYear(activeYearKey);
            const periodLabel = getHofPeriodBadgeText();

            const seasonalDefs = getBadgeDefinitionsForYear(activeYearKey);
            const milestoneDefs = isCareerMode ? CAREER_MILESTONE_BADGES_DEFINITIONS : [];
            const allCatalogDefs = [...milestoneDefs, ...seasonalDefs];

            // 1. Oblicz odznaki dla wszystkich graczy ze wspólnym kontekstem dla wybranego okresu
            const sharedBadgesCtx = buildSharedBadgesContext(stateObj, activeYearKey);
            const playerBadgesMap = {};
            const badgeHoldersMap = {};
            allCatalogDefs.forEach(def => {
                badgeHoldersMap[def.id] = [];
            });

            allPlayers.forEach(p => {
                const res = calculatePlayerBadges(p, sharedBadgesCtx);
                playerBadgesMap[p] = res.badges;
                res.badges.forEach(b => {
                    if (badgeHoldersMap[b.id]) {
                        badgeHoldersMap[b.id].push({
                            name: p,
                            seasonTag: b.seasonTag || '',
                            count: b.count || 1
                        });
                    }
                });
            });

            // 2. Statystyki sumaryczne
            let totalBadgesUnlocked = 0;
            allCatalogDefs.forEach(def => {
                totalBadgesUnlocked += (badgeHoldersMap[def.id] || []).length;
            });

            const collectors = allPlayers
                .map(p => ({
                    name: p,
                    count: playerBadgesMap[p]?.length || 0,
                    badges: playerBadgesMap[p] || []
                }))
                .filter(c => c.count > 0)
                .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pl'));

            const topCollector = collectors.length > 0 ? collectors[0] : null;

            let rarestBadgeDef = allCatalogDefs[0];
            const badgesWithHolders = allCatalogDefs.filter(d => (badgeHoldersMap[d.id] || []).length > 0);
            if (badgesWithHolders.length > 0) {
                badgesWithHolders.sort((a, b) => badgeHoldersMap[a.id].length - badgeHoldersMap[b.id].length);
                rarestBadgeDef = badgesWithHolders[0];
            }
            const rarestCount = rarestBadgeDef ? (badgeHoldersMap[rarestBadgeDef.id]?.length || 0) : 0;

            // Top 3 Kolekcjonerów (wspólny komponent Podium TOP 3)
            let topCollectorsHtml = '';
            if (collectors.length >= 3) {
                const podiumEntries = collectors.slice(0, 3).map(c => ({
                    name: c.name,
                    count: c.count,
                    unitWord: pluralizeBadges(c.count).replace(/^\d+\s*/, ''),
                    secondaryHtml: ''
                }));
                topCollectorsHtml = `
                    <div class="gablota-badge-card border border-slate-800/90 rounded-2xl p-3 sm:p-3.5 space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                                <span>👑</span> TOP Kolekcjonerzy
                            </span>
                            <span class="text-[10px] text-slate-500 font-semibold font-mono shrink-0">TOP 3</span>
                        </div>
                        <div id="badgesPodiumContainer" class="grid grid-cols-3 gap-1.5 sm:gap-3 items-end pt-1">
                            ${renderTop3PodiumHtml(podiumEntries)}
                        </div>
                    </div>
                `;
            }

            const def2026Map = {};
            const def2027Map = {};
            (ALL_BADGES_DEFINITIONS || []).forEach(d => { if (d && d.id) def2026Map[d.id] = d; });
            (BADGES_2027_DEFINITIONS || []).forEach(d => { if (d && d.id) def2027Map[d.id] = d; });

            const renderBadgeCard = (def) => {
                const holders = badgeHoldersMap[def.id] || [];
                const holdersCount = holders.length;
                const iHaveIt = Boolean(loggedPlayer && holders.some(h => h.name === loggedPlayer));
                const holdersWord = holdersCount === 1 ? 'osoba' : (holdersCount >= 2 && holdersCount <= 4 ? 'osoby' : 'osób');
                const tierStyle = getStandardBadgeTierStyle(def);

                let seasonRulePillHtml = '';
                let descHtml = `<p class="text-[11px] text-slate-300 font-medium leading-snug mt-1 whitespace-normal break-words">${escapeHtml(def.desc)}</p>`;
                if (isCareerMode && !def.isCareerMilestone) {
                    const d26 = def2026Map[def.id];
                    const d27 = def2027Map[def.id];
                    if (d26 && d27 && d26.desc !== d27.desc) {
                        seasonRulePillHtml = `<span class="text-[8.5px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-slate-800 text-amber-300 border border-amber-700/60 shrink-0 whitespace-nowrap">Progi 26/27+</span>`;
                        descHtml = `
                            <div class="mt-1 space-y-0.5 text-[10.5px] leading-snug">
                                <p class="text-slate-300 font-medium whitespace-normal break-words"><span class="font-mono font-black text-amber-300">2026:</span> ${escapeHtml(d26.desc)}</p>
                                <p class="text-slate-300 font-medium whitespace-normal break-words"><span class="font-mono font-black text-sky-300">2027+:</span> ${escapeHtml(d27.desc)}</p>
                            </div>
                        `;
                    } else if (d26 && !d27) {
                        seasonRulePillHtml = `<span class="text-[8.5px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-amber-950/70 text-amber-300 border border-amber-800/60 shrink-0 whitespace-nowrap">Tylko 2026</span>`;
                    } else if (!d26 && d27) {
                        seasonRulePillHtml = `<span class="text-[8.5px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-sky-950/70 text-sky-300 border border-sky-800/60 shrink-0 whitespace-nowrap">Od 2027</span>`;
                    }
                }

                return `
                    <div class="gablota-badge-card border ${tierStyle.borderClass} rounded-2xl p-3.5 sm:p-4 shadow-lg space-y-2.5 transition-all">
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex items-start gap-2.5 min-w-0 flex-1">
                                <div class="gablota-icon-box w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-center text-xl sm:text-2xl shrink-0 shadow-inner mt-0.5">
                                    ${def.icon}
                                </div>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <strong class="text-white text-xs sm:text-sm font-black leading-tight whitespace-normal break-words">${escapeHtml(def.name)}</strong>
                                        <span class="text-[8.5px] uppercase font-black px-1.5 py-0.5 rounded-full border shrink-0 ${tierStyle.badgePillClass}">
                                            ${escapeHtml(def.tierLabel)}
                                        </span>
                                        ${seasonRulePillHtml}
                                        ${iHaveIt ? '<span class="text-[8.5px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">✓ Masz</span>' : ''}
                                    </div>
                                    ${descHtml}
                                </div>
                            </div>
                            <span class="shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-950/80 border border-slate-800 whitespace-nowrap ${holdersCount > 0 ? 'text-amber-300 border-amber-900/60' : 'text-slate-500'}">
                                ${holdersCount} ${holdersWord}
                            </span>
                        </div>

                        ${holdersCount > 0 ? `
                            <div class="pt-2 border-t border-slate-800/60">
                                <div class="flex flex-wrap items-center gap-1.5">
                                    ${holders.map(h => {
                                        const isMe = (h.name === loggedPlayer);
                                        return `
                                            <button type="button" onclick="openPlayerCardModal(${toInlineArgument(h.name)}, ${toInlineArgument(activeYearKey)})" title="Otwórz profil: ${escapeHtml(h.name)}" class="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl ${isMe ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-200' : 'bg-slate-950/90 hover:bg-slate-800 border-slate-800/90 hover:border-slate-600 text-white'} border text-xs font-bold transition active:scale-95 shadow-sm group max-w-full text-left cursor-pointer">
                                                <span class="shrink-0">${getPlayerAvatarHtml(h.name, 'xs')}</span>
                                                <span class="whitespace-normal break-words leading-tight group-hover:text-emerald-300">${escapeHtml(h.name)}</span>
                                                ${h.seasonTag ? `<span class="text-[9px] font-mono font-black px-1 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60 shrink-0 whitespace-nowrap">${escapeHtml(h.seasonTag)}</span>` : ''}
                                            </button>
                                        `;
                                    }).join('')}
                                </div>
                            </div>
                        ` : `
                            <div class="flex items-center gap-2 pt-2 border-t border-amber-900/30 text-[11px] text-amber-300/90 font-medium">
                                <span class="text-sm shrink-0">🔒</span>
                                <span class="leading-tight">${is2027Rules ? 'Czeka na pierwszego zdobywcę w nowym sezonie.' : 'Jeszcze nikt nie odblokował tej odznaki.'}</span>
                            </div>
                        `}
                    </div>
                `;
            };

            const courtCount = seasonalDefs.filter(d => d.category !== 'typer').length;
            const typerCount = seasonalDefs.filter(d => d.category === 'typer').length;
            const showCategoryFilter = (courtCount > 0 && typerCount > 0);
            const activeCat = showCategoryFilter ? currentBadgesCategoryFilter : 'all';

            const filteredSeasonalDefs = seasonalDefs.filter(d => {
                if (activeCat === 'court') return d.category !== 'typer';
                if (activeCat === 'typer') return d.category === 'typer';
                return true;
            });

            const categoryFilterHtml = showCategoryFilter ? `
                <div class="grid grid-cols-3 gap-1.5 bg-slate-900/90 border border-slate-800/80 p-1 rounded-2xl text-[11px] sm:text-xs font-bold shadow-sm">
                    <button type="button" onclick="setBadgesCategoryFilter('all')" class="py-1.5 px-2 rounded-xl transition active:scale-95 whitespace-nowrap cursor-pointer ${activeCat === 'all' ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                        Wszystkie (${seasonalDefs.length})
                    </button>
                    <button type="button" onclick="setBadgesCategoryFilter('court')" class="py-1.5 px-2 rounded-xl transition active:scale-95 whitespace-nowrap cursor-pointer ${activeCat === 'court' ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                        🏐 Boisko (${courtCount})
                    </button>
                    <button type="button" onclick="setBadgesCategoryFilter('typer')" class="py-1.5 px-2 rounded-xl transition active:scale-95 whitespace-nowrap cursor-pointer ${activeCat === 'typer' ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                        🎯 Typer (${typerCount})
                    </button>
                </div>
            ` : '';

            const showCareerModeSwitch = isCareerMode;
            const showingAllTimeCards = isCareerMode && currentCareerBadgesMode === 'alltime';

            const careerModeSwitchHtml = showCareerModeSwitch ? `
                <div class="grid grid-cols-2 gap-1.5 bg-slate-900/90 border border-slate-800/80 p-1 rounded-2xl text-xs font-bold shadow-sm">
                    <button type="button" onclick="setCareerBadgesMode('alltime')" class="py-2 px-2 rounded-xl transition active:scale-95 whitespace-nowrap cursor-pointer ${showingAllTimeCards ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                        🏛️ All-Time (${milestoneDefs.length})
                    </button>
                    <button type="button" onclick="setCareerBadgesMode('seasonal')" class="py-2 px-2 rounded-xl transition active:scale-95 whitespace-nowrap cursor-pointer ${!showingAllTimeCards ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                        🏅 Z Sezonów (${seasonalDefs.length})
                    </button>
                </div>
            ` : '';

            const cardsToRenderHtml = showingAllTimeCards
                ? `
                    <p class="text-[11px] text-slate-400 px-1 leading-snug">Stałe kamienie milowe całej kariery — nigdy się nie resetują.</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${milestoneDefs.map(renderBadgeCard).join('')}
                    </div>
                `
                : `
                    ${isCareerMode ? '<p class="text-[11px] text-slate-400 px-1 leading-snug">Wybrane odznaki mają różne progi w sezonie 2026 i od 2027 — różnice zaznaczono na kartach.</p>' : ''}
                    ${categoryFilterHtml}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${filteredSeasonalDefs.map(renderBadgeCard).join('')}
                    </div>
                `;

            const subtitleText = isCareerMode
                ? `${milestoneDefs.length} stałych All-Time + historia sezonów`
                : `${seasonalDefs.length} odznak sezonu ${activeYearKey} (${courtCount} boisko + ${typerCount} Typer)`;

            container.innerHTML = `
                <div class="space-y-3.5">
                    <!-- Hero Header Card -->
                    <div class="bg-gradient-to-br from-slate-900 via-amber-950/20 to-slate-950 border border-amber-800/40 rounded-3xl p-3.5 sm:p-5 shadow-xl space-y-3.5">
                        <div class="flex items-start justify-between border-b border-amber-900/30 pb-3 gap-2">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-lg sm:text-xl shrink-0 shadow-sm">
                                    🏅
                                </div>
                                <div class="min-w-0">
                                    <h3 class="font-black text-sm sm:text-base text-white tracking-wide leading-tight">Gablota Odznak</h3>
                                    <p class="text-[10.5px] text-slate-400 leading-snug mt-0.5">${escapeHtml(subtitleText)}</p>
                                </div>
                            </div>
                            <span class="text-[9.5px] sm:text-[10px] text-amber-400/90 font-bold font-mono bg-amber-950/60 border border-amber-800/50 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                ${escapeHtml(periodLabel)}
                            </span>
                        </div>

                        <!-- Bento Statystyki Gabloty -->
                        <div class="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between">
                                <span class="text-[9px] sm:text-[10px] text-slate-400 font-semibold block leading-tight">Zdobyte</span>
                                <span class="text-base sm:text-xl font-black text-amber-400 font-mono my-0.5">${totalBadgesUnlocked}</span>
                                <span class="text-[9px] text-slate-500 block leading-tight">łącznie</span>
                            </div>
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between min-w-0">
                                <span class="text-[9px] sm:text-[10px] text-slate-400 font-semibold block leading-tight">Najrzadsza</span>
                                <span class="text-[9.5px] sm:text-xs font-black text-purple-300 block my-0.5 leading-tight whitespace-normal break-words">${rarestBadgeDef ? `${rarestBadgeDef.icon} ${escapeHtml(rarestBadgeDef.name)}` : '-'}</span>
                                <span class="text-[9px] text-purple-400/80 font-bold block font-mono">${rarestCount} os.</span>
                            </div>
                            <div ${topCollector ? `onclick="openPlayerCardModal(${toInlineArgument(topCollector.name)}, ${toInlineArgument(activeYearKey)})"` : ''} class="bg-slate-950/80 border border-slate-800/90 ${topCollector ? 'cursor-pointer hover:border-emerald-500/50 active:scale-95 transition' : ''} rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between min-w-0">
                                <span class="text-[9px] sm:text-[10px] text-slate-400 font-semibold block leading-tight">Lider</span>
                                <span class="text-[10px] sm:text-xs font-black text-emerald-300 block my-0.5 leading-tight whitespace-normal break-words">${topCollector ? escapeHtml(topCollector.name.split(' ')[0]) : '-'}</span>
                                <span class="text-[9px] text-emerald-400 font-bold block font-mono">${topCollector ? pluralizeBadges(topCollector.count) : '0 odznak'}</span>
                            </div>
                        </div>

                        <!-- Podium TOP 3 Kolekcjonerów -->
                        ${topCollectorsHtml}
                    </div>

                    ${careerModeSwitchHtml}
                    ${cardsToRenderHtml}
                </div>
            `;
        }

        function renderHallOfFameTable(stateObj = getHofFilteredState()) {
            const thead = document.getElementById('hallOfFameTableHead');
            const tbody = document.getElementById('hallOfFameTableBody');
            if (!tbody) return;

            const todayStr = getLocalDateKey();
            const isPlayed = m => isMatchHeld(m, todayStr);
            const sortedMonths = getSortedMonths(stateObj);
            const monthsWithPlayed = sortedMonths.filter(mName => (stateObj.months[mName]?.matches || []).some(isPlayed));
            const activeMonthList = monthsWithPlayed.length > 0 ? monthsWithPlayed : sortedMonths;
            const totalHeldInPeriod = sortedMonths.reduce((acc, mName) => acc + (stateObj.months[mName]?.matches || []).filter(isPlayed).length, 0);

            const hasBaseGames = Object.values(stateObj.base_games || {}).some(v => Number(v) > 0);
            const earlierMonths = activeMonthList.length > 4 ? activeMonthList.slice(0, -4) : [];
            const recentMonths = activeMonthList.slice(-4);
            const multiYearInScope = hasMultipleYearsInState(stateObj);

            const titleEl = document.getElementById('hofRankingTitle');
            const metaEl = document.getElementById('hofRankingMeta');
            const periodBadgeEl = document.getElementById('hofRankingPeriodBadge');
            if (titleEl) titleEl.innerText = 'Hall of Fame';
            if (metaEl) {
                metaEl.innerText = totalHeldInPeriod > 0
                    ? `${pluralizeMatches(totalHeldInPeriod)} • Kliknij gracza po profil`
                    : 'Brak rozegranych meczów w wybranym okresie';
            }
            if (periodBadgeEl) periodBadgeEl.innerText = getHofPeriodBadgeText();

            if (thead) {
                thead.innerHTML = `
                    <tr>
                        <th class="py-2.5 px-1.5 text-center w-7 sm:w-8">#</th>
                        <th class="py-2.5 px-2 text-left">Zawodnik</th>
                        <th class="py-2.5 px-1 text-center w-16 sm:w-24">Bilans</th>
                        ${hasBaseGames ? '<th class="hidden sm:table-cell py-2.5 px-1.5 text-center" title="Baza rozegranych gier">Baza</th>' : ''}
                        ${earlierMonths.length > 0 ? `<th class="hidden sm:table-cell py-2.5 px-1.5 text-center" title="${escapeHtml(earlierMonths.map(m => getMonthDisplayLabel(m, stateObj)).join(', '))}">Wcześn.</th>` : ''}
                        ${recentMonths.map((mName, idx) => {
                            const isLast = idx === recentMonths.length - 1;
                            return `<th class="hidden sm:table-cell py-2.5 px-1.5 text-center ${isLast ? 'text-cyan-300 font-black' : ''}" title="${escapeHtml(getMonthDisplayLabel(mName, stateObj))}">${escapeHtml(getMonthShortColLabel(mName, multiYearInScope, stateObj))}</th>`;
                        }).join('')}
                        <th class="py-2.5 px-1.5 text-right font-extrabold text-emerald-400 w-11 sm:w-16">Mecze</th>
                    </tr>
                `;
            }

            const scores = (stateObj.all_players || []).map(p => {
                const base = (stateObj.base_games && stateObj.base_games[p]) || 0;
                const monthCounts = {};
                let periodGames = 0;
                sortedMonths.forEach(mName => {
                    const cnt = (stateObj.months[mName]?.matches || []).filter(m => isPlayed(m) && getMatchPlayingSquad(m).includes(p)).length;
                    monthCounts[mName] = cnt;
                    periodGames += cnt;
                });
                const earlierCount = earlierMonths.reduce((acc, mName) => acc + (monthCounts[mName] || 0), 0);
                const total = base + periodGames;
                const career = calculatePlayerCareerOutcomes(p, null, stateObj);
                return {
                    name: p,
                    base,
                    earlierCount,
                    monthCounts,
                    total,
                    form: career.recent,
                    totalWins: career.totalWins,
                    totalLosses: career.totalLosses
                };
            });

            scores.sort((a, b) => b.total - a.total || b.totalWins - a.totalWins || a.name.localeCompare(b.name, 'pl'));

            // Podium TOP 3 (wspólny komponent)
            const podiumEl = document.getElementById('hallOfFamePodiumContainer');
            if (podiumEl) {
                const activeScores = scores.filter(s => s.total > 0);
                if (activeScores.length >= 3) {
                    const podiumEntries = activeScores.slice(0, 3).map(s => ({
                        name: s.name,
                        count: s.total,
                        unitWord: pluralizeMatches(s.total).replace(/^\d+\s*/, ''),
                        secondaryHtml: `<span class="text-[8.5px] sm:text-[9.5px] font-mono text-slate-400"><span class="text-emerald-400 font-bold">${s.totalWins}W</span>–<span class="text-rose-400 font-bold">${s.totalLosses}L</span></span>`
                    }));
                    podiumEl.innerHTML = renderTop3PodiumHtml(podiumEntries);
                    podiumEl.classList.remove('hidden');
                } else {
                    podiumEl.innerHTML = '';
                    podiumEl.classList.add('hidden');
                }
            }

            const activeHofYear = getHofActiveYearKey(AppState);
            const hofSharedCtx = buildSharedBadgesContext(stateObj, activeHofYear);
            const allStreaks = hofSharedCtx.allStreaks || {};

            const totalCols = 4 + (hasBaseGames ? 1 : 0) + (earlierMonths.length > 0 ? 1 : 0) + recentMonths.length;
            if (scores.length === 0 || (totalHeldInPeriod === 0 && !hasBaseGames)) {
                const availYears = getAvailableRankingYears(AppState);
                tbody.innerHTML = `
                    <tr>
                        <td colspan="${totalCols}" class="py-6 px-4 text-center text-xs text-slate-400 space-y-2">
                            <span class="text-xl block mb-1">📅</span>
                            <p>Brak rozegranych spotkań w okresie <strong class="text-white">${escapeHtml(getHofPeriodBadgeText())}</strong>.</p>
                            ${activeHofYear !== '2026' && availYears.includes('2026') ? `
                                <button type="button" onclick="setHallOfFameYearFilter('2026')" class="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold text-[11px] transition active:scale-95 cursor-pointer">
                                    🏆 Zobacz ranking 2026 ➔
                                </button>
                            ` : ''}
                        </td>
                    </tr>
                `;
                return;
            }

            tbody.innerHTML = scores.map((s, idx) => {
                let rank = `${idx + 1}`;
                if (s.total > 0) {
                    if (idx === 0) rank = '🥇';
                    else if (idx === 1) rank = '🥈';
                    else if (idx === 2) rank = '🥉';
                }

                const isMe = (s.name === loggedPlayer);
                const formHtml = (s.form.length || s.totalWins > 0 || s.totalLosses > 0) ? `
                    <div class="flex flex-col items-center justify-center">
                        <div class="hidden sm:flex items-center gap-0.5">
                            ${s.form.map(o => `
                                <span class="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex items-center justify-center text-[6px] sm:text-[7px] font-black shadow-sm shrink-0" style="background-color: ${o === 'W' ? '#10b981' : '#ef4444'} !important; color: ${o === 'W' ? '#022c22' : '#ffffff'} !important;">${o}</span>
                            `).join('')}
                        </div>
                        <span class="text-[9.5px] sm:text-[10px] font-mono font-bold sm:mt-0.5 whitespace-nowrap bg-slate-950/80 sm:bg-transparent px-1.5 py-0.5 sm:p-0 rounded-md border border-slate-800/80 sm:border-0" title="Bilans: ${s.totalWins}W–${s.totalLosses}L">
                            <span class="text-emerald-400 font-black">${s.totalWins}W</span><span class="text-slate-600 sm:text-slate-500">–</span><span class="text-rose-400 font-black">${s.totalLosses}L</span>
                        </span>
                    </div>
                ` : `<span class="text-slate-500 font-mono text-[9.5px]">-</span>`;

                const pStreak = (allStreaks[s.name]?.current) || 0;
                const streakBadge = pStreak >= 2 ? `
                    <span class="inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[8.5px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0" title="Seria: ${pluralizeMatches(pStreak)} z rzędu">🔥 ${pStreak}</span>
                ` : '';

                const badgesHtml = getPlayerBadgesHtml(s.name, 6, hofSharedCtx);

                return `
                    <tr onclick="openPlayerCardModal(${toInlineArgument(s.name)}, ${toInlineArgument(activeHofYear)})" title="Kliknij, aby otworzyć kartę gracza" class="hover:bg-slate-800/60 cursor-pointer transition active:bg-slate-800 ${isMe ? 'bg-emerald-950/25' : ''} ${s.total === 0 ? 'opacity-60' : ''}">
                        <td class="py-2.5 px-1.5 text-center font-bold font-mono text-slate-400 text-xs">${rank}</td>
                        <td class="py-2.5 px-2 font-semibold text-white min-w-0">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="shrink-0">${getPlayerAvatarHtml(s.name, 'xs')}</span>
                                <div class="min-w-0 flex-1 leading-tight">
                                    <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                                        <span class="${isMe ? 'text-emerald-300 font-bold' : 'text-slate-100 font-semibold'} text-xs whitespace-normal break-words leading-tight">${formatPlayerNameHtml(s.name)}</span>
                                        ${isMe ? '<span class="text-[8.5px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-1 py-0.5 rounded shrink-0 leading-none">TY</span>' : ''}
                                        ${streakBadge}
                                    </div>
                                    ${badgesHtml ? `
                                        <div class="flex flex-wrap items-center gap-1 text-[11px] mt-0.5 opacity-95">
                                            ${badgesHtml}
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        </td>
                        <td class="py-2.5 px-1 text-center shrink-0 w-16 sm:w-24">${formHtml}</td>
                        ${hasBaseGames ? `<td class="hidden sm:table-cell py-2.5 px-1.5 text-center font-mono text-slate-400">${s.base > 0 ? s.base : '<span class="text-slate-600 font-normal">-</span>'}</td>` : ''}
                        ${earlierMonths.length > 0 ? `<td class="hidden sm:table-cell py-2.5 px-1.5 text-center font-mono text-slate-400">${s.earlierCount > 0 ? s.earlierCount : '<span class="text-slate-600 font-normal">-</span>'}</td>` : ''}
                        ${recentMonths.map((mName, mIdx) => {
                            const cnt = s.monthCounts[mName] || 0;
                            const isLast = mIdx === recentMonths.length - 1;
                            return `<td class="hidden sm:table-cell py-2.5 px-1.5 text-center font-mono ${isLast ? 'font-bold text-cyan-300' : 'text-slate-300'}">${cnt > 0 ? cnt : '<span class="text-slate-600 font-normal">-</span>'}</td>`;
                        }).join('')}
                        <td class="py-2.5 px-1.5 text-right font-mono font-extrabold text-emerald-400 text-xs sm:text-sm shrink-0 w-11 sm:w-16">${s.total}</td>
                    </tr>
                `;
            }).join('');
        }

        function renderHallOfFame() {
            renderHallOfFameYearFilterBar();
            setHallOfFameSubtab(currentHofSubtab);
        }

        let currentProfileSubtab = 'stats';
        function setProfileSubtab(subtab) {
            currentProfileSubtab = subtab;
            const subtabs = ['stats', 'chronicle', 'settings', 'admin'];
            subtabs.forEach(t => {
                const btn = document.getElementById(`profileSubtabBtn-${t}`);
                const container = document.getElementById(`profileSubtabContainer-${t}`);
                const isActive = (t === subtab);
                if (container) {
                    container.classList.toggle('hidden', !isActive);
                }
                if (btn) {
                    if (isActive) {
                        btn.className = "profile-subtab-active py-2 px-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 text-[11px] sm:text-xs whitespace-nowrap min-w-0 shrink-0";
                    } else {
                        btn.className = "py-2 px-1 rounded-xl text-slate-400 hover:text-white font-extrabold flex items-center justify-center gap-1 transition-all duration-150 active:scale-95 text-[11px] sm:text-xs whitespace-nowrap min-w-0 shrink-0";
                    }
                }
            });
        }

        function renderPersonalSettingsCardsHtml(playerName, activeThemeInfo, isAdminView = false) {
            const title = isAdminView ? 'Moje konto' : 'Ustawienia konta';
            return `
                <div class="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
                    <div class="flex items-center justify-between border-b border-slate-800/70 pb-2.5 gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-lg shrink-0">⚙️</span>
                            <h3 class="font-black text-xs sm:text-sm text-white uppercase tracking-wider leading-tight">${title}</h3>
                        </div>
                        <span class="text-[10px] font-bold text-slate-400 whitespace-nowrap shrink-0">Motyw, PIN, awatar</span>
                    </div>

                    <div class="grid grid-cols-2 gap-2 text-xs">
                        <!-- Motyw -->
                        <button type="button" onclick="openThemePickerModal()" class="profile-setting-tile text-left bg-slate-950/80 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-2 cursor-pointer transition active:scale-95 shadow-sm group">
                            <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold w-full">
                                <span class="flex items-center gap-1 text-white"><span>🎨</span> Motyw</span>
                                <span class="text-slate-500 group-hover:text-amber-400 transition shrink-0">➔</span>
                            </div>
                            <div class="min-w-0 w-full">
                                <strong class="text-white text-xs leading-tight flex items-center gap-1 min-w-0">
                                    <span class="profile-theme-display-icon shrink-0">${activeThemeInfo.icon}</span>
                                    <span class="profile-theme-display-name whitespace-normal break-words leading-tight">${escapeHtml(activeThemeInfo.name)}</span>
                                </strong>
                                <span class="text-[9.5px] text-slate-500 block mt-0.5 leading-tight">Wygląd apki</span>
                            </div>
                        </button>

                        <!-- Awatar -->
                        <button type="button" onclick="openAvatarPickerModal()" class="profile-setting-tile text-left bg-slate-950/80 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-2 cursor-pointer transition active:scale-95 shadow-sm group">
                            <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold w-full">
                                <span class="flex items-center gap-1 text-white"><span>📷</span> Awatar</span>
                                <span class="text-slate-500 group-hover:text-emerald-400 transition shrink-0">➔</span>
                            </div>
                            <div class="flex items-center gap-2 min-w-0 w-full">
                                <div class="shrink-0">${getPlayerAvatarHtml(playerName, 'xs')}</div>
                                <div class="min-w-0">
                                    <strong class="text-white text-xs block leading-tight">Zmień zdjęcie</strong>
                                    <span class="text-[9.5px] text-slate-500 block leading-tight mt-0.5">Boisko i ranking</span>
                                </div>
                            </div>
                        </button>

                        <!-- Kod PIN -->
                        <button type="button" onclick="changeMyPinPrompt()" class="profile-setting-tile text-left bg-slate-950/80 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-2 cursor-pointer transition active:scale-95 shadow-sm group">
                            <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold w-full">
                                <span class="flex items-center gap-1 text-white"><span>🔑</span> Kod PIN</span>
                                <span class="text-slate-500 group-hover:text-indigo-300 transition shrink-0">➔</span>
                            </div>
                            <div class="min-w-0 w-full">
                                <strong class="text-white text-xs block leading-tight">Zmień PIN</strong>
                                <span class="text-[9.5px] text-slate-500 block mt-0.5 leading-tight">4–6 cyfr</span>
                            </div>
                        </button>

                        <!-- Imię i nazwisko -->
                        <button type="button" onclick="changeMyPlayerNamePrompt()" class="profile-setting-tile text-left bg-slate-950/80 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-2 cursor-pointer transition active:scale-95 shadow-sm group">
                            <div class="flex items-center justify-between gap-1 text-slate-400 text-[10px] font-bold w-full">
                                <span class="flex items-center gap-1 text-white"><span>✏️</span> Imię</span>
                                <span class="text-slate-500 group-hover:text-indigo-300 transition shrink-0">➔</span>
                            </div>
                            <div class="min-w-0 w-full">
                                <strong class="text-white text-xs block whitespace-normal break-words leading-tight">${escapeHtml(playerName)}</strong>
                                <span class="text-[9.5px] text-slate-500 block mt-0.5 leading-tight">Zmień podpis</span>
                            </div>
                        </button>
                    </div>
                </div>
            `;
        }

