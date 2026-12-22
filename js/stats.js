        function getCanonicalMatchSquadTeams(match) {
            if (!match || !match.teams) return { dark: [], light: [] };
            const playingSquad = (typeof getMatchPlayingSquad === 'function') ? getMatchPlayingSquad(match) : [];
            const squadSet = playingSquad.length > 0 ? new Set(playingSquad) : null;
            const dark = [...new Set((Array.isArray(match.teams.dark) ? match.teams.dark : []).filter(p => Boolean(p) && (!squadSet || squadSet.has(p))))];
            const darkSet = new Set(dark);
            const light = [...new Set((Array.isArray(match.teams.light) ? match.teams.light : []).filter(p => Boolean(p) && !darkSet.has(p) && (!squadSet || squadSet.has(p))))];
            return { dark, light };
        }

        function calculatePlayerChemistry(playerName, existingAdvStats = null) {
            if (!playerName) return { bestPartner: null, topRival: null };
            const adv = existingAdvStats || ((typeof calculateAdvancedMatchStats === 'function') ? calculateAdvancedMatchStats(AppState) : null);
            if (!adv) return { bestPartner: null, topRival: null };

            const bestPartner = adv.playerAdvMap?.[playerName]?.bestPartner || null;

            let topRival = null;
            const oppMap = adv.h2hStats?.[playerName] || {};
            Object.entries(oppMap).forEach(([name, st]) => {
                if (st.against > 0 && (!topRival || st.against > topRival.against)) {
                    const winPct = Math.round((st.wins / st.against) * 100);
                    topRival = { name, against: st.against, winsAgainst: st.wins, winPct };
                }
            });

            return { bestPartner, topRival };
        }

        // ================= ZAAWANSOWANE STATYSTYKI MECZOWE (READ-ONLY) =================
        function calculateAdvancedMatchStats(state = AppState, matchToExclude = null, strictlyBefore = false) {
            try {
                if (!state || !state.months) {
                    return {
                        winImpactRanking: [],
                        duoRanking: [],
                        duoAntiRanking: [],
                        duoAllMin3: [],
                        duoMinMatches: 3,
                        duoPlayers: [],
                        kryptoniteRanking: [],
                        kryptoniteAllMin3: [],
                        favoriteRivalsAllMin3: [],
                        kryptoniteMinMatches: 3,
                        kryptonitePlayers: [],
                        kryptoniteNemesisLeaders: [],
                        clutchRanking: [],
                        setBalanceRanking: [],
                        pointBalanceRanking: [],
                        playerAdvMap: {},
                        h2hStats: {},
                        duoStats: {}
                    };
                }

                const playerMatchStats = {}; // name -> { played: 0, won: 0 }
                const duoStats = {};        // "p1|||p2" -> { p1, p2, together: 0, wins: 0 }
                const h2hStats = {};        // p1 -> p2 -> { against: 0, losses: 0, wins: 0 }
                const clutchStats = {};     // name -> { clutchWon: 0, clutchTotal: 0 }
                const setStats = {};        // name -> { won: 0, lost: 0 }
                const pointStats = {};      // name -> { won: 0, lost: 0, sets: 0 }
                let scoredMatchesCount = 0;

                const ensurePlayer = (p) => {
                    if (!p) return;
                    if (!playerMatchStats[p]) playerMatchStats[p] = { played: 0, won: 0 };
                    if (!h2hStats[p]) h2hStats[p] = {};
                    if (!clutchStats[p]) clutchStats[p] = { clutchWon: 0, clutchTotal: 0 };
                    if (!setStats[p]) setStats[p] = { won: 0, lost: 0 };
                    if (!pointStats[p]) pointStats[p] = { won: 0, lost: 0, sets: 0 };
                };

                (state.all_players || []).forEach(p => ensurePlayer(p));

                const months = state.months || {};
                for (const mName of Object.keys(months)) {
                    const matches = months[mName]?.matches || [];
                    for (const m of matches) {
                        if (!m || m.isCancelled || !m.score || !m.teams) continue;
                        if (matchToExclude) {
                            if (m === matchToExclude || (m.date && matchToExclude.date && m.date === matchToExclude.date)) continue;
                            if (strictlyBefore && m.date && matchToExclude.date && m.date >= matchToExclude.date) continue;
                        }

                        const { dark, light } = getCanonicalMatchSquadTeams(m);
                        if (!dark.length && !light.length) continue;

                        const outcome = parseMatchOutcome(m.score);
                        if (!outcome || !outcome.winner) continue;
                        scoredMatchesCount++;

                        const matchSetsA = outcome.sDark;
                        const matchSetsB = outcome.sLight;
                        const darkWonMatch = outcome.winner === 'dark';
                        const lightWonMatch = outcome.winner === 'light';

                        // 1. Wpływ na wygraną & Bilans H2H (dla Kryptonitu)
                        dark.forEach(p => {
                            ensurePlayer(p);
                            playerMatchStats[p].played++;
                            if (darkWonMatch) playerMatchStats[p].won++;

                            light.forEach(opp => {
                                ensurePlayer(opp);
                                if (!h2hStats[p][opp]) h2hStats[p][opp] = { against: 0, losses: 0, wins: 0 };
                                h2hStats[p][opp].against++;
                                if (darkWonMatch) h2hStats[p][opp].wins++;
                                else h2hStats[p][opp].losses++;
                            });
                        });

                        light.forEach(p => {
                            ensurePlayer(p);
                            playerMatchStats[p].played++;
                            if (lightWonMatch) playerMatchStats[p].won++;

                            dark.forEach(opp => {
                                ensurePlayer(opp);
                                if (!h2hStats[p][opp]) h2hStats[p][opp] = { against: 0, losses: 0, wins: 0 };
                                h2hStats[p][opp].against++;
                                if (lightWonMatch) h2hStats[p][opp].wins++;
                                else h2hStats[p][opp].losses++;
                            });
                        });

                        // 2. Ranking Najlepszych Duetów (Synergia) - pary w tej samej drużynie
                        const processDuo = (teamArr, isWin) => {
                            for (let i = 0; i < teamArr.length; i++) {
                                for (let j = i + 1; j < teamArr.length; j++) {
                                    const p1 = teamArr[i];
                                    const p2 = teamArr[j];
                                    if (p1 === p2) continue;
                                    const key = p1 < p2 ? `${p1}|||${p2}` : `${p2}|||${p1}`;
                                    if (!duoStats[key]) {
                                        duoStats[key] = {
                                            p1: p1 < p2 ? p1 : p2,
                                            p2: p1 < p2 ? p2 : p1,
                                            together: 0,
                                            wins: 0
                                        };
                                    }
                                    duoStats[key].together++;
                                    if (isWin) duoStats[key].wins++;
                                }
                            }
                        };
                        processDuo(dark, darkWonMatch);
                        processDuo(light, lightWonMatch);

                        // 3 & 4. Bilans małych setów, małych punktów oraz Mistrz 5. Setów (Tie-break 3:2 / 2:3)
                        const scoreStr = typeof m.score === 'string' ? m.score : '';
                        const parenMatch = scoreStr.match(/\(([^()]*)\)\s*$/);
                        const isFiveSetMatch = (matchSetsA === 3 && matchSetsB === 2) || (matchSetsA === 2 && matchSetsB === 3);
                        let tieBreakDarkWon = darkWonMatch;

                        if (parenMatch && parenMatch[1].trim()) {
                            const setStrings = parenMatch[1].split(',');
                            let validSetIdx = 0;

                            for (const sStr of setStrings) {
                                const parts = sStr.trim().split(':');
                                if (parts.length !== 2) continue;
                                const pDark = parseInt(parts[0], 10);
                                const pLight = parseInt(parts[1], 10);
                                if (isNaN(pDark) || isNaN(pLight)) continue;
                                if (pDark === 0 && pLight === 0) continue;
                                if (pDark === pLight) continue;

                                const darkWonSet = pDark > pLight;
                                const lightWonSet = pLight > pDark;

                                dark.forEach(p => {
                                    ensurePlayer(p);
                                    if (darkWonSet) setStats[p].won++;
                                    else setStats[p].lost++;
                                    pointStats[p].won += pDark;
                                    pointStats[p].lost += pLight;
                                    pointStats[p].sets++;
                                });
                                light.forEach(p => {
                                    ensurePlayer(p);
                                    if (lightWonSet) setStats[p].won++;
                                    else setStats[p].lost++;
                                    pointStats[p].won += pLight;
                                    pointStats[p].lost += pDark;
                                    pointStats[p].sets++;
                                });

                                if (isFiveSetMatch && validSetIdx === 4) {
                                    tieBreakDarkWon = darkWonSet;
                                }

                                validSetIdx++;
                            }
                        } else {
                            dark.forEach(p => {
                                ensurePlayer(p);
                                setStats[p].won += matchSetsA;
                                setStats[p].lost += matchSetsB;
                            });
                            light.forEach(p => {
                                ensurePlayer(p);
                                setStats[p].won += matchSetsB;
                                setStats[p].lost += matchSetsA;
                            });
                        }

                        if (isFiveSetMatch) {
                            dark.forEach(p => {
                                ensurePlayer(p);
                                clutchStats[p].clutchTotal++;
                                if (tieBreakDarkWon) clutchStats[p].clutchWon++;
                            });
                            light.forEach(p => {
                                ensurePlayer(p);
                                clutchStats[p].clutchTotal++;
                                if (!tieBreakDarkWon) clutchStats[p].clutchWon++;
                            });
                        }
                    }
                }

                // 1. Ranking Wpływu na wygraną (min. 4 mecze)
                const winImpactRanking = Object.entries(playerMatchStats)
                    .filter(([_, st]) => st.played >= 4)
                    .map(([name, st]) => {
                        const winPct = st.played > 0 ? Math.round((st.won / st.played) * 100) : 0;
                        return {
                            name,
                            played: st.played,
                            won: st.won,
                            lost: st.played - st.won,
                            winPct
                        };
                    })
                    .sort((a, b) => b.winPct - a.winPct || b.won - a.won || b.played - a.played || a.name.localeCompare(b.name, 'pl'));

                // 2. Ranking Najlepszych Duetów (adaptacyjny próg meczów + wygładzone sortowanie bayesowskie)
                const mapDuoEntry = (d) => {
                    const losses = d.together - d.wins;
                    const winPct = d.together > 0 ? Math.round((d.wins / d.together) * 100) : 0;
                    const bayesScore = (d.wins + 1.5) / (d.together + 3);
                    const antiBayesScore = (losses + 1.5) / (d.together + 3);
                    return {
                        p1: d.p1,
                        p2: d.p2,
                        together: d.together,
                        wins: d.wins,
                        losses,
                        winPct,
                        bayesScore,
                        antiBayesScore
                    };
                };

                const compareBestDuos = (a, b) =>
                    b.bayesScore - a.bayesScore ||
                    b.winPct - a.winPct ||
                    b.wins - a.wins ||
                    b.together - a.together ||
                    a.p1.localeCompare(b.p1, 'pl') ||
                    a.p2.localeCompare(b.p2, 'pl');

                const compareAntiDuos = (a, b) =>
                    b.antiBayesScore - a.antiBayesScore ||
                    a.winPct - b.winPct ||
                    b.losses - a.losses ||
                    b.together - a.together ||
                    a.p1.localeCompare(b.p1, 'pl') ||
                    a.p2.localeCompare(b.p2, 'pl');

                const duoAllMin3 = Object.values(duoStats)
                    .filter(d => d.together >= 3)
                    .map(mapDuoEntry)
                    .sort(compareBestDuos);

                const targetDuoMin = Math.min(7, Math.max(3, Math.floor(scoredMatchesCount / 5) + 1));
                let duoMinMatches = targetDuoMin;
                while (duoMinMatches > 3 && duoAllMin3.filter(d => d.together >= duoMinMatches && d.wins >= d.losses).length < 5) {
                    duoMinMatches--;
                }

                const duoRanking = duoAllMin3
                    .filter(d => d.together >= duoMinMatches && d.wins >= d.losses)
                    .sort(compareBestDuos);

                const duoAntiRanking = duoAllMin3
                    .filter(d => d.together >= duoMinMatches && d.losses > d.wins)
                    .sort(compareAntiDuos);

                const duoPlayers = Array.from(new Set(duoAllMin3.flatMap(d => [d.p1, d.p2])))
                    .sort((a, b) => a.localeCompare(b, 'pl'));

                // Najlepszy duet per gracz (spójny z Ranking -> Duety: wygładzone sortowanie, najpierw min. 3 mecze, fallback min. 2 mecze)
                const playerBestPartnerMap = {};
                const comparePartnerCand = (a, b) =>
                    b.bayesScore - a.bayesScore || b.winPct - a.winPct || b.wins - a.wins || b.together - a.together || a.name.localeCompare(b.name, 'pl');

                const perPlayerDuos = {};
                Object.values(duoStats).forEach(d => {
                    if (d.together < 2) return;
                    const winPct = Math.round((d.wins / d.together) * 100);
                    const bayesScore = (d.wins + 1.5) / (d.together + 3);
                    if (!perPlayerDuos[d.p1]) perPlayerDuos[d.p1] = [];
                    if (!perPlayerDuos[d.p2]) perPlayerDuos[d.p2] = [];
                    perPlayerDuos[d.p1].push({ name: d.p2, together: d.together, wins: d.wins, losses: d.together - d.wins, winPct, bayesScore });
                    perPlayerDuos[d.p2].push({ name: d.p1, together: d.together, wins: d.wins, losses: d.together - d.wins, winPct, bayesScore });
                });
                Object.entries(perPlayerDuos).forEach(([pName, list]) => {
                    const tier3 = list.filter(item => item.together >= 3).sort(comparePartnerCand);
                    if (tier3.length > 0) {
                        playerBestPartnerMap[pName] = tier3[0];
                    } else {
                        const tier2 = list.sort(comparePartnerCand);
                        if (tier2.length > 0) playerBestPartnerMap[pName] = tier2[0];
                    }
                });

                // 3. Ranking Kryptonitów (Koszmar) — prawdziwe koszmary (losses > wins), adaptacyjny próg + wygładzanie bayesowskie
                const playerKryptoniteMap = {};
                const kryptoniteAllMin3 = [];
                const favoriteRivalsAllMin3 = [];

                const compareKryptonites = (a, b) =>
                    b.bayesLossScore - a.bayesLossScore ||
                    b.lossPct - a.lossPct ||
                    b.losses - a.losses ||
                    b.against - a.against ||
                    a.victim.localeCompare(b.victim, 'pl') ||
                    a.rival.localeCompare(b.rival, 'pl');

                const compareFavoriteRivals = (a, b) =>
                    b.bayesWinScore - a.bayesWinScore ||
                    b.winPct - a.winPct ||
                    b.wins - a.wins ||
                    b.against - a.against ||
                    a.rival.localeCompare(b.rival, 'pl');

                Object.entries(h2hStats).forEach(([victim, oppMap]) => {
                    const victimKryptos = [];
                    Object.entries(oppMap).forEach(([opp, st]) => {
                        if (st.against < 3) return;
                        if (st.losses > st.wins) {
                            const lossPct = Math.round((st.losses / st.against) * 100);
                            const bayesLossScore = (st.losses + 1.5) / (st.against + 3);
                            const entry = {
                                victim,
                                rival: opp,
                                against: st.against,
                                losses: st.losses,
                                wins: st.wins,
                                lossPct,
                                bayesLossScore
                            };
                            kryptoniteAllMin3.push(entry);
                            victimKryptos.push(entry);
                        } else if (st.wins > st.losses) {
                            const winPct = Math.round((st.wins / st.against) * 100);
                            const bayesWinScore = (st.wins + 1.5) / (st.against + 3);
                            favoriteRivalsAllMin3.push({
                                player: victim,
                                rival: opp,
                                against: st.against,
                                wins: st.wins,
                                losses: st.losses,
                                winPct,
                                bayesWinScore
                            });
                        }
                    });
                    if (victimKryptos.length > 0) {
                        victimKryptos.sort(compareKryptonites);
                        playerKryptoniteMap[victim] = victimKryptos[0];
                    }
                });

                kryptoniteAllMin3.sort(compareKryptonites);
                favoriteRivalsAllMin3.sort(compareFavoriteRivals);

                const targetKryptoMin = Math.min(7, Math.max(3, Math.floor(scoredMatchesCount / 5) + 1));
                let kryptoniteMinMatches = targetKryptoMin;
                while (kryptoniteMinMatches > 3 && kryptoniteAllMin3.filter(e => e.against >= kryptoniteMinMatches).length < 5) {
                    kryptoniteMinMatches--;
                }

                const kryptoniteRanking = kryptoniteAllMin3
                    .filter(e => e.against >= kryptoniteMinMatches)
                    .sort(compareKryptonites);

                const kryptonitePlayers = Array.from(new Set([
                    ...kryptoniteAllMin3.map(e => e.victim),
                    ...favoriteRivalsAllMin3.map(e => e.player)
                ])).sort((a, b) => a.localeCompare(b, 'pl'));

                // Postrach Hali: gracze będący głównym koszmarem dla największej liczby osób
                const nemesisCountMap = {};
                Object.values(playerKryptoniteMap).forEach(entry => {
                    if (!entry || !entry.rival) return;
                    if (!nemesisCountMap[entry.rival]) {
                        nemesisCountMap[entry.rival] = { rival: entry.rival, victims: [], totalWins: 0, totalAgainst: 0 };
                    }
                    nemesisCountMap[entry.rival].victims.push(entry.victim);
                    nemesisCountMap[entry.rival].totalWins += entry.losses;
                    nemesisCountMap[entry.rival].totalAgainst += entry.against;
                });
                const kryptoniteNemesisLeaders = Object.values(nemesisCountMap)
                    .filter(item => item.victims.length >= 2)
                    .map(item => ({
                        rival: item.rival,
                        victimsCount: item.victims.length,
                        totalWins: item.totalWins,
                        totalAgainst: item.totalAgainst,
                        winPct: item.totalAgainst > 0 ? Math.round((item.totalWins / item.totalAgainst) * 100) : 0
                    }))
                    .sort((a, b) => b.victimsCount - a.victimsCount || b.winPct - a.winPct || b.totalWins - a.totalWins || a.rival.localeCompare(b.rival, 'pl'));

                // 4. Ranking Mistrza Piątych Setów (Clutch Player, min. 2 tie-breaki)
                const clutchRanking = Object.entries(clutchStats)
                    .filter(([_, st]) => st.clutchTotal >= 2)
                    .map(([name, st]) => {
                        const clutchPct = st.clutchTotal > 0 ? Math.round((st.clutchWon / st.clutchTotal) * 100) : 0;
                        return {
                            name,
                            clutchWon: st.clutchWon,
                            clutchTotal: st.clutchTotal,
                            clutchPct
                        };
                    })
                    .sort((a, b) => b.clutchPct - a.clutchPct || b.clutchWon - a.clutchWon || b.clutchTotal - a.clutchTotal || a.name.localeCompare(b.name, 'pl'));

                // 5. Ranking Bilansu Małych Setów (min. 4 rozegrane sety)
                const setBalanceRanking = Object.entries(setStats)
                    .filter(([_, st]) => (st.won + st.lost) >= 4)
                    .map(([name, st]) => {
                        const total = st.won + st.lost;
                        const diff = st.won - st.lost;
                        const setPct = total > 0 ? Math.round((st.won / total) * 100) : 0;
                        return {
                            name,
                            won: st.won,
                            lost: st.lost,
                            total,
                            diff,
                            setPct
                        };
                    })
                    .sort((a, b) => b.diff - a.diff || b.setPct - a.setPct || b.won - a.won || a.name.localeCompare(b.name, 'pl'));

                // 6. Ranking Bilansu Małych Punktów (min. 4 rozegrane sety ze szczegółowymi punktami)
                const pointBalanceRanking = Object.entries(pointStats)
                    .filter(([_, st]) => st.sets >= 4 && (st.won + st.lost) > 0)
                    .map(([name, st]) => {
                        const diff = st.won - st.lost;
                        const total = st.won + st.lost;
                        const ratio = st.lost > 0 ? (st.won / st.lost) : (st.won > 0 ? 9.999 : 1.000);
                        return {
                            name,
                            won: st.won,
                            lost: st.lost,
                            diff,
                            total,
                            sets: st.sets,
                            ratio,
                            ratioFormatted: ratio.toFixed(3)
                        };
                    })
                    .sort((a, b) => b.diff - a.diff || b.ratio - a.ratio || b.won - a.won || a.name.localeCompare(b.name, 'pl'));

                // Mapa statystyk dla profili graczy
                const playerAdvMap = {};
                const allPlayers = Array.from(new Set([
                    ...(state.all_players || []),
                    ...Object.keys(playerMatchStats),
                    ...Object.keys(setStats),
                    ...Object.keys(pointStats)
                ]));

                allPlayers.forEach(p => {
                    const mSt = playerMatchStats[p] || { played: 0, won: 0 };
                    const winPct = mSt.played > 0 ? Math.round((mSt.won / mSt.played) * 100) : 0;
                    const winImpactFormatted = mSt.played > 0 ? `${winPct}%` : "-";
                    const winImpactSub = mSt.played >= 4 ? `${mSt.won}/${mSt.played} W` : (mSt.played > 0 ? `${mSt.won}/${mSt.played} (min. 4 mecze)` : "Brak meczów");

                    const krypto = playerKryptoniteMap[p] || null;
                    const kryptoniteRival = krypto ? krypto.rival : "Brak";
                    const kryptoniteSub = krypto ? `${krypto.losses}/${krypto.against} porażek (${krypto.lossPct}%)` : "Brak rywala (min. 3 mecze)";

                    const cSt = clutchStats[p] || { clutchWon: 0, clutchTotal: 0 };
                    const clutchPct = cSt.clutchTotal > 0 ? Math.round((cSt.clutchWon / cSt.clutchTotal) * 100) : 0;
                    const clutchFormatted = cSt.clutchTotal > 0 ? `${clutchPct}%` : "-";
                    const clutchSub = cSt.clutchTotal >= 2 ? `${cSt.clutchWon}/${cSt.clutchTotal} TB` : (cSt.clutchTotal > 0 ? `${cSt.clutchWon}/${cSt.clutchTotal} TB (min. 2)` : "Brak tie-breaków");

                    const sSt = setStats[p] || { won: 0, lost: 0 };
                    const sTotal = sSt.won + sSt.lost;
                    const sDiff = sSt.won - sSt.lost;
                    const sPct = sTotal > 0 ? Math.round((sSt.won / sTotal) * 100) : 0;
                    const setsDiffFormatted = sTotal > 0 ? `${sDiff > 0 ? '+' : ''}${sDiff}` : "-";
                    const setsSub = sTotal > 0 ? `${sSt.won}W - ${sSt.lost}L (${sPct}%)` : "0-0";

                    const ptSt = pointStats[p] || { won: 0, lost: 0, sets: 0 };
                    const ptTotal = ptSt.won + ptSt.lost;
                    const ptDiff = ptSt.won - ptSt.lost;
                    const ptRatio = ptSt.lost > 0 ? (ptSt.won / ptSt.lost) : (ptSt.won > 0 ? 9.999 : 1.000);
                    const ptRatioFormatted = ptTotal > 0 ? ptRatio.toFixed(3) : "-";
                    const pointsDiffFormatted = ptTotal > 0 ? `${ptDiff > 0 ? '+' : ''}${ptDiff} pkt` : "-";
                    const pointsScoreFormatted = ptTotal > 0 ? `${ptSt.won} : ${ptSt.lost}` : "0 : 0";

                    playerAdvMap[p] = {
                        name: p,
                        bestPartner: playerBestPartnerMap[p] || null,
                        winImpact: { played: mSt.played, won: mSt.won, lost: (mSt.played - mSt.won), winPct, isQualified: mSt.played >= 4 },
                        winImpactFormatted,
                        winImpactSub,
                        kryptonite: krypto,
                        kryptoniteRival,
                        kryptoniteSub,
                        clutch: { clutchWon: cSt.clutchWon, clutchTotal: cSt.clutchTotal, clutchPct, isQualified: cSt.clutchTotal >= 2 },
                        clutchFormatted,
                        clutchSub,
                        setBalance: { won: sSt.won, lost: sSt.lost, total: sTotal, diff: sDiff, setPct: sPct, isQualified: sTotal >= 4 },
                        setsDiffFormatted,
                        setsSub,
                        pointBalance: { won: ptSt.won, lost: ptSt.lost, total: ptTotal, diff: ptDiff, sets: ptSt.sets, ratio: ptRatio, ratioFormatted: ptRatioFormatted, isQualified: ptSt.sets >= 4 },
                        pointsDiffFormatted,
                        pointsScoreFormatted
                    };
                });

                return {
                    winImpactRanking,
                    duoRanking,
                    duoAntiRanking,
                    duoAllMin3,
                    duoMinMatches,
                    duoPlayers,
                    kryptoniteRanking,
                    kryptoniteAllMin3,
                    favoriteRivalsAllMin3,
                    kryptoniteMinMatches,
                    kryptonitePlayers,
                    kryptoniteNemesisLeaders,
                    clutchRanking,
                    setBalanceRanking,
                    pointBalanceRanking,
                    playerAdvMap,
                    h2hStats,
                    duoStats
                };
            } catch (err) {
                console.error("Błąd w calculateAdvancedMatchStats:", err);
                return {
                    winImpactRanking: [],
                    duoRanking: [],
                    duoAntiRanking: [],
                    duoAllMin3: [],
                    duoMinMatches: 3,
                    duoPlayers: [],
                    kryptoniteRanking: [],
                    kryptoniteAllMin3: [],
                    favoriteRivalsAllMin3: [],
                    kryptoniteMinMatches: 3,
                    kryptonitePlayers: [],
                    kryptoniteNemesisLeaders: [],
                    clutchRanking: [],
                    setBalanceRanking: [],
                    pointBalanceRanking: [],
                    playerAdvMap: {},
                    h2hStats: {},
                    duoStats: {}
                };
            }
        }

        // ================= WYRÓŻNIENIA MECZOWE & TYTUŁY SEZONOWE =================
        function getGenderTitle(playerName, maleTitle, femaleTitle) {
            if (!playerName) return maleTitle;
            if (typeof detectFemalePlayer === 'function') {
                return detectFemalePlayer(playerName) ? femaleTitle : maleTitle;
            }
            if (AppState?.player_genders && AppState.player_genders[playerName]) {
                return AppState.player_genders[playerName] === 'F' ? femaleTitle : maleTitle;
            }
            const clean = String(playerName).replace(/\(.*?\)/g, '').trim();
            if (!clean) return maleTitle;
            const firstName = clean.split(/\s+/)[0].toLowerCase();
            const maleExceptions = ['kuba', 'jakub', 'barnaba', 'kosma', 'jarema', 'bonawentura'];
            if (maleExceptions.includes(firstName)) return maleTitle;
            if (firstName.endsWith('a')) return femaleTitle;
            return maleTitle;
        }

        function handleSpecialAwardChange(prefix = '') {
            const badgeId = prefix === 'ded' ? 'dedAwardsCounterBadge' : 'awardsCounterBadge';
            const badgeEl = document.getElementById(badgeId);

            const awards = [
                prefix === 'ded' ? 'dedVoteAwardBlock' : 'voteAwardBlock',
                prefix === 'ded' ? 'dedVoteAwardSpike' : 'voteAwardSpike',
                prefix === 'ded' ? 'dedVoteAwardDefense' : 'voteAwardDefense',
                prefix === 'ded' ? 'dedVoteAwardServe' : 'voteAwardServe'
            ];

            let selectedCount = 0;
            awards.forEach(id => {
                const sel = document.getElementById(id);
                if (sel && sel.value && sel.value.trim() !== '') {
                    selectedCount++;
                }
            });

            if (badgeEl) {
                if (selectedCount > 0) {
                    badgeEl.innerText = `${selectedCount}/4 wybrane`;
                    badgeEl.classList.remove('hidden');
                    if (selectedCount === 4) {
                        badgeEl.classList.add('bg-emerald-950/80', 'border-emerald-600/70', 'text-emerald-300');
                        badgeEl.classList.remove('bg-amber-950/80', 'border-amber-800/60', 'text-amber-300');
                    } else {
                        badgeEl.classList.add('bg-amber-950/80', 'border-amber-800/60', 'text-amber-300');
                        badgeEl.classList.remove('bg-emerald-950/80', 'border-emerald-600/70', 'text-emerald-300');
                    }
                } else {
                    badgeEl.innerText = '0/4 wybrane';
                    badgeEl.classList.add('hidden');
                }
            }
        }

        const lastSpecialAwardSelectCtxByPrefix = {};

        function populateSpecialAwardSelects(match, voter, prefix = '') {
            if (!match) return;
            const attendees = getMatchPlayingSquad(match);
            const availableCandidates = attendees.filter(p => !voter || p !== voter);
            const existingVotes = (voter && match.specialVotes && typeof match.specialVotes === 'object') ? (match.specialVotes[voter] || {}) : {};

            const ctxMonth = (prefix === 'ded' && window.dedicatedMvpMatchInfo?.monthName)
                ? window.dedicatedMvpMatchInfo.monthName
                : AppState.currentMonth;
            const ctxIdx = (prefix === 'ded' && window.dedicatedMvpMatchInfo?.matchIndex !== undefined)
                ? window.dedicatedMvpMatchInfo.matchIndex
                : AppState.currentMatchIndex;
            const ctxKey = `${ctxMonth}_${ctxIdx}_${match.date || ''}::${voter || ''}`;
            const ctxChanged = (lastSpecialAwardSelectCtxByPrefix[prefix] !== ctxKey);
            lastSpecialAwardSelectCtxByPrefix[prefix] = ctxKey;

            const awards = [
                { id: prefix === 'ded' ? 'dedVoteAwardBlock' : 'voteAwardBlock', key: 'block' },
                { id: prefix === 'ded' ? 'dedVoteAwardSpike' : 'voteAwardSpike', key: 'spike' },
                { id: prefix === 'ded' ? 'dedVoteAwardDefense' : 'voteAwardDefense', key: 'defense' },
                { id: prefix === 'ded' ? 'dedVoteAwardServe' : 'voteAwardServe', key: 'serve' }
            ];

            awards.forEach(a => {
                const select = document.getElementById(a.id);
                if (!select) return;
                const savedVal = (existingVotes[a.key] && availableCandidates.includes(existingVotes[a.key])) ? existingVotes[a.key] : '';
                const curVal = (!ctxChanged && select.value && availableCandidates.includes(select.value)) ? select.value : '';
                const currentVal = curVal || savedVal;
                select.innerHTML = `<option value="">-- Pomiń --</option>` + availableCandidates.map(p => {
                    return `<option value="${escapeHtml(p)}" ${p === currentVal ? 'selected' : ''}>${escapeHtml(p)}</option>`;
                }).join('');
                select.value = currentVal;
            });

            handleSpecialAwardChange(prefix);

            const detailsId = prefix === 'ded' ? 'dedAwardsDetails' : 'awardsDetails';
            const detailsEl = document.getElementById(detailsId);
            const badgeId = prefix === 'ded' ? 'dedAwardsCounterBadge' : 'awardsCounterBadge';
            const badgeEl = document.getElementById(badgeId);
            const hasSelected = badgeEl && !badgeEl.classList.contains('hidden');
            if (detailsEl) {
                if (hasSelected) detailsEl.open = true;
                else if (ctxChanged) detailsEl.open = false;
            }
        }

        function getMatchSpecialAwardWinners(match) {
            const attendees = getMatchPlayingSquad(match);
            const result = {
                block: { winners: [], maxVotes: 0 },
                spike: { winners: [], maxVotes: 0 },
                defense: { winners: [], maxVotes: 0 },
                serve: { winners: [], maxVotes: 0 }
            };

            if (!match || !match.specialVotes || typeof match.specialVotes !== 'object') {
                return result;
            }

            const tallies = { block: {}, spike: {}, defense: {}, serve: {} };
            attendees.forEach(p => {
                tallies.block[p] = 0;
                tallies.spike[p] = 0;
                tallies.defense[p] = 0;
                tallies.serve[p] = 0;
            });

            Object.entries(match.specialVotes).forEach(([voter, vObj]) => {
                if (!attendees.includes(voter) || !vObj || typeof vObj !== 'object') return;
                ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                    const cand = vObj[cat];
                    if (cand && cand !== voter && attendees.includes(cand)) {
                        tallies[cat][cand] = (tallies[cat][cand] || 0) + 1;
                    }
                });
            });

            ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                let maxV = 0;
                Object.entries(tallies[cat]).forEach(([_, count]) => {
                    if (count > maxV) maxV = count;
                });
                if (maxV > 0) {
                    const winners = Object.entries(tallies[cat])
                        .filter(([_, count]) => count === maxV)
                        .map(([name]) => name);
                    result[cat] = { winners, maxVotes: maxV };
                }
            });

            return result;
        }

        let activeMvpCategory = 'mvp';
        let isMvpVotersViewMode = false;

        function setMvpActiveCategory(cat) {
            activeMvpCategory = cat;
            isMvpVotersViewMode = false;
            renderIntegratedMvpCard();
        }

        function toggleMvpVotersViewMode() {
            isMvpVotersViewMode = !isMvpVotersViewMode;
            renderIntegratedMvpCard();
        }

        function renderMatchVotingBreakdownHtml(match, activeCat = 'mvp', isVotersMode = false, isArchived = false) {
            if (!match || !isMvpVotingFinished(match)) return '';
            const attendees = getMatchPlayingSquad(match);
            const votes = getValidMatchMvpVotes(match);
            const rawSpecVotes = (match.specialVotes && typeof match.specialVotes === 'object') ? match.specialVotes : {};
            const specVotes = {};
            Object.entries(rawSpecVotes).forEach(([voter, vObj]) => {
                if (!attendees.includes(voter) || !vObj || typeof vObj !== 'object') return;
                const cleanObj = {};
                ['block', 'spike', 'defense', 'serve'].forEach(cat => {
                    const cand = vObj[cat];
                    if (cand && cand !== voter && attendees.includes(cand)) {
                        cleanObj[cat] = cand;
                    }
                });
                specVotes[voter] = cleanObj;
            });

            const isArekApp = (typeof isFemalePlayer === 'function');
            const femaleAttendees = isArekApp ? attendees.filter(p => isFemalePlayer(p)) : [];
            const hasFemaleMvp = isArekApp && femaleAttendees.length >= 2 && Boolean(match.votesWomen);
            const validWomenVotes = {};
            if (hasFemaleMvp && match.votesWomen && typeof match.votesWomen === 'object') {
                Object.entries(match.votesWomen).forEach(([voter, nom]) => {
                    if (attendees.includes(voter) && nom && nom !== voter && femaleAttendees.includes(nom)) {
                        validWomenVotes[voter] = nom;
                    }
                });
            }

            const cats = [
                { key: 'mvp', title: isArekApp ? 'MTV Spotkania' : 'MVP Spotkania', icon: '🏆', short: isArekApp ? 'MTV' : 'MVP' },
                ...(hasFemaleMvp ? [{ key: 'mvpWomen', title: 'MTV Kobiet', icon: '🌸', short: 'Kobiet' }] : []),
                { key: 'block', title: 'Czapa Meczu (Blok)', icon: '🧱', short: 'Czapa' },
                { key: 'spike', title: 'Gwóźdź Meczu (Atak)', icon: '🔨', short: 'Gwóźdź' },
                { key: 'defense', title: 'Obrona Życia (Obrona)', icon: '🐟', short: 'Obrona' },
                { key: 'serve', title: 'Serwis Turbo (Zagrywka)', icon: '🚀', short: 'Serwis' }
            ];

            const currentCatMeta = cats.find(c => c.key === activeCat) || cats[0];
            const toggleFn = `toggleMvpVotersViewMode()`;

            const gridColsClass = cats.length === 6 ? 'grid-cols-6' : 'grid-cols-5';

            const tabsHtml = `
                <div class="grid ${gridColsClass} gap-1 p-0.5 bg-slate-900 border border-slate-800/80 rounded-xl text-center">
                    ${cats.map(c => {
                        const isActive = (c.key === currentCatMeta.key);
                        const onclickStr = `setMvpActiveCategory('${c.key}')`;
                        return `
                            <button type="button" onclick="${onclickStr}" class="py-1 px-0.5 rounded-lg text-[9.5px] sm:text-[10px] font-black transition cursor-pointer ${isActive ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'}">
                                <span class="block text-xs">${c.icon}</span> ${c.short}
                            </button>
                        `;
                    }).join('')}
                </div>
            `;

            if (isVotersMode) {
                const votersListHtml = attendees.map(player => {
                    const mvpChoice = votes[player] || '—';
                    const s = specVotes[player] || {};
                    const womenChoice = hasFemaleMvp ? (validWomenVotes[player] || '—') : null;
                    return `
                        <div class="bg-slate-900/90 border border-slate-800/80 rounded-xl px-2.5 py-1.5 text-xs space-y-1">
                            <div class="flex items-center justify-between gap-x-2 gap-y-0.5 flex-wrap border-b border-slate-800/60 pb-1">
                                <strong class="text-white font-bold text-[11px] whitespace-normal break-words leading-tight">${formatPlayerNameHtml(player)}</strong>
                                <span class="text-[9.5px] text-amber-400 font-mono font-bold whitespace-normal break-words leading-tight">Wybór ➔ 🏆 ${formatPlayerNameHtml(mvpChoice)}</span>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] text-slate-400">
                                ${womenChoice ? `<div class="col-span-1 sm:col-span-2 text-pink-300 font-semibold break-words">🌸 ${isArekApp ? 'MTV Kobiet' : 'MVP Kobiet'}: <span class="text-white">${formatPlayerNameHtml(womenChoice)}</span></div>` : ''}
                                <div class="break-words">🧱 Czapa: <span class="text-slate-200 font-semibold">${formatPlayerNameHtml(s.block || '—')}</span></div>
                                <div class="break-words">🔨 Gwóźdź: <span class="text-slate-200 font-semibold">${formatPlayerNameHtml(s.spike || '—')}</span></div>
                                <div class="break-words">🐟 Obrona: <span class="text-slate-200 font-semibold">${formatPlayerNameHtml(s.defense || '—')}</span></div>
                                <div class="break-words">🌪️ Serwis: <span class="text-slate-200 font-semibold">${formatPlayerNameHtml(s.serve || '—')}</span></div>
                            </div>
                        </div>
                    `;
                }).join('');

                return `
                    <div class="bg-slate-950 border border-slate-800/90 rounded-2xl p-3 space-y-2.5 shadow-inner text-xs">
                        ${tabsHtml}
                        <div class="flex items-center justify-between text-xs border-b border-slate-800/70 pb-1.5 pt-0.5">
                            <span class="font-bold text-slate-300 flex items-center gap-1.5">
                                <span>👥</span> Karty wyborów graczy (${attendees.length})
                            </span>
                            <button type="button" onclick="${toggleFn}" class="text-[9.5px] font-bold text-amber-300 hover:text-amber-200 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md transition shrink-0 active:scale-95 cursor-pointer">
                                📊 Pokaż ranking kategorii
                            </button>
                        </div>
                        <div class="space-y-1 animate-fade-in">
                            ${votersListHtml}
                        </div>
                    </div>
                `;
            }

            const tallies = {};
            const votersMap = {};

            if (currentCatMeta.key === 'mvp') {
                Object.entries(votes).forEach(([voter, nominee]) => {
                    if (!nominee) return;
                    tallies[nominee] = (tallies[nominee] || 0) + 1;
                    if (!votersMap[nominee]) votersMap[nominee] = [];
                    votersMap[nominee].push(voter);
                });
            } else if (currentCatMeta.key === 'mvpWomen') {
                Object.entries(validWomenVotes).forEach(([voter, nominee]) => {
                    if (!nominee) return;
                    tallies[nominee] = (tallies[nominee] || 0) + 1;
                    if (!votersMap[nominee]) votersMap[nominee] = [];
                    votersMap[nominee].push(voter);
                });
            } else {
                const catKey = currentCatMeta.key;
                Object.entries(specVotes).forEach(([voter, vObj]) => {
                    const nominee = vObj?.[catKey];
                    if (!nominee) return;
                    tallies[nominee] = (tallies[nominee] || 0) + 1;
                    if (!votersMap[nominee]) votersMap[nominee] = [];
                    votersMap[nominee].push(voter);
                });
            }

            const catTotalVotes = Object.values(tallies).reduce((a, b) => a + b, 0);
            const sorted = Object.entries(tallies).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl'));
            const maxV = sorted.length ? sorted[0][1] : 0;

            const rankingItemsHtml = sorted.length ? sorted.map(([name, count], index) => {
                const isWinner = (count === maxV && maxV > 0);
                const pct = catTotalVotes > 0 ? Math.round((count / catTotalVotes) * 100) : 0;
                const voters = votersMap[name] || [];
                const voteWord = (typeof pluralizeVotes === 'function') ? pluralizeVotes(count) : `${count} głosów`;

                return `
                    <div class="py-1.5 border-b border-slate-800/60 last:border-0 space-y-1">
                        <div class="flex items-center justify-between text-xs">
                            <div class="flex items-center gap-1.5 min-w-0 pr-2">
                                <span class="text-xs shrink-0">${isWinner ? '👑' : `${index + 1}.`}</span>
                                ${(typeof getPlayerAvatarHtml === 'function') ? getPlayerAvatarHtml(name, 'xs') : ''}
                                <span class="font-bold ${isWinner ? 'text-amber-300 font-black' : 'text-slate-200'} whitespace-normal break-words leading-tight">
                                    ${formatPlayerNameHtml(name)}
                                </span>
                            </div>
                            <div class="flex items-center gap-1 font-mono text-[11px] shrink-0">
                                <span class="font-black ${isWinner ? 'text-amber-400' : 'text-slate-300'}">${voteWord}</span>
                                <span class="text-slate-500 text-[10px] font-semibold">(${pct}%)</span>
                            </div>
                        </div>
                        <div class="app-progress-track w-full bg-slate-950 rounded-full h-1 overflow-hidden border border-slate-800/60">
                            <div class="app-progress-fill ${isWinner ? 'bg-gradient-to-r from-amber-500 to-amber-300' : 'bg-slate-600'} h-1 rounded-full transition-all duration-300" style="width: ${pct}%"></div>
                        </div>
                        <div class="text-[9.5px] leading-tight flex items-baseline gap-1 text-slate-400">
                            <span class="text-slate-500 font-bold uppercase tracking-wider text-[8.5px] shrink-0">Głosy:</span>
                            <span class="text-slate-300 font-medium whitespace-normal break-words">${voters.map(v => formatPlayerNameHtml(v)).join(', ')}</span>
                        </div>
                    </div>
                `;
            }).join('') : `
                <div class="py-3 text-center text-slate-500 text-[11px] italic">
                    Brak zarejestrowanych głosów w tej kategorii.
                </div>
            `;

            return `
                <div class="bg-slate-950 border border-slate-800/90 rounded-2xl p-3 space-y-2 shadow-inner text-xs">
                    ${tabsHtml}
                    <div class="flex items-center justify-between flex-wrap gap-1.5 text-xs border-b border-slate-800/70 pb-1.5 pt-0.5">
                        <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span class="text-sm shrink-0">${currentCatMeta.icon}</span>
                            <strong class="text-amber-300 font-black text-xs whitespace-normal leading-tight">${currentCatMeta.title}</strong>
                            <span class="text-[10px] font-mono text-slate-400 font-bold whitespace-nowrap">(${catTotalVotes} głosów)</span>
                        </div>
                        <button type="button" onclick="${toggleFn}" class="text-[9.5px] font-bold text-slate-300 hover:text-amber-300 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md transition shrink-0 active:scale-95 cursor-pointer">
                            👥 Kto jak głosował ze składu
                        </button>
                    </div>
                    <div class="space-y-1 animate-fade-in">
                        ${rankingItemsHtml}
                    </div>
                </div>
            `;
        }

        function renderMatchSpecialAwardsSectionHtml(match, compact = false, activeCat = '', isArchived = false) {
            if (!match) return '';
            const aw = getMatchSpecialAwardWinners(match);
            const catMeta = [
                { key: 'block', title: 'Czapa Meczu', icon: '🧱' },
                { key: 'spike', title: 'Gwóźdź Meczu', icon: '🔨' },
                { key: 'defense', title: 'Obrona Życia', icon: '🐟' },
                { key: 'serve', title: 'Serwis Turbo', icon: '🚀' }
            ];

            const hasAny = catMeta.some(c => aw[c.key].winners.length > 0);

            if (compact) {
                if (!hasAny) {
                    return `
                        <div class="bg-slate-900/60 border border-slate-800 rounded-xl p-2 text-center text-slate-500 text-[10px] italic">
                            Brak oddanych głosów na wyróżnienia meczowe
                        </div>
                    `;
                }
                return `
                    <div class="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 space-y-1 text-xs">
                        <div class="flex items-center justify-between">
                            <span class="text-[9.5px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                                <span>✨</span> Wyróżnienia Meczowe
                            </span>
                            <span class="text-[8.5px] text-slate-400 font-semibold bg-slate-950 border border-slate-800 px-1.5 py-0.2 rounded">Dotknij kafelka, by poznać głosy</span>
                        </div>
                        <div class="grid grid-cols-2 gap-1.5">
                            ${catMeta.map(c => {
                                const info = aw[c.key];
                                const winCount = info.winners.length;
                                const winStr = winCount > 0 ? info.winners.map(w => escapeHtml(w)).join(' & ') : '—';
                                const voteStr = info.maxVotes > 0 ? pluralizeVotes(info.maxVotes) : '';
                                const isActive = (activeCat === c.key);
                                const onclickStr = `setMvpActiveCategory('${c.key}')`;
                                return `
                                    <div onclick="${onclickStr}" class="award-card cursor-pointer ${isActive ? 'bg-amber-950/40 border-amber-400 ring-1 ring-amber-400/50' : 'bg-slate-950/80 hover:bg-slate-800/80 border-slate-800/80'} border p-1.5 rounded-xl flex flex-col justify-between transition active:scale-95 shadow-sm">
                                        <div class="flex items-center justify-between flex-wrap gap-x-1 gap-y-0.5 text-[9px] text-slate-400 font-bold">
                                            <span class="leading-tight">${c.icon} ${c.title}</span>
                                            ${voteStr ? `<span class="text-amber-400 font-mono shrink-0 whitespace-nowrap">${voteStr}</span>` : ''}
                                        </div>
                                        <div class="text-[10px] sm:text-[11px] font-extrabold ${winCount > 0 ? 'text-white' : 'text-slate-500'} whitespace-normal break-words mt-0.5 leading-tight">
                                            ${winStr}
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }

            return `
                <div class="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-2 text-xs">
                    <div class="flex items-center justify-between">
                        <span class="text-[11px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                            <span>✨</span> Wyróżnienia Meczowe
                        </span>
                        <span class="text-[9px] text-slate-400 font-semibold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-full">Dotknij kafelka, by poznać głosy</span>
                    </div>
                    ${!hasAny ? `
                        <div class="p-2 text-center text-slate-500 text-[11px] italic">
                            Brak oddanych głosów na wyróżnienia w tym meczu.
                        </div>
                    ` : `
                        <div class="grid grid-cols-2 gap-1.5 sm:gap-2">
                            ${catMeta.map(c => {
                                const info = aw[c.key];
                                const winCount = info.winners.length;
                                const voteStr = info.maxVotes > 0 ? pluralizeVotes(info.maxVotes) : '';
                                const isActive = (activeCat === c.key);
                                const onclickStr = `setMvpActiveCategory('${c.key}')`;

                                let winnersHtml = '<div class="text-xs font-black text-slate-500 leading-tight">Brak nominacji</div>';
                                if (winCount === 1) {
                                    winnersHtml = `
                                        <div class="text-xs font-black text-white whitespace-normal break-words leading-tight" title="${escapeHtml(info.winners[0])}">
                                            ${escapeHtml(info.winners[0])}
                                        </div>
                                    `;
                                } else if (winCount > 1) {
                                    winnersHtml = `
                                        <div class="flex flex-col gap-0.5">
                                            ${info.winners.map(w => `
                                                <div class="text-[10px] sm:text-[11px] font-black text-white leading-tight flex items-center gap-1 min-w-0" title="${escapeHtml(w)}">
                                                    <span class="w-1 h-1 rounded-full bg-amber-400 shrink-0"></span>
                                                    <span class="whitespace-normal break-words leading-tight">${escapeHtml(w)}</span>
                                                </div>
                                            `).join('')}
                                        </div>
                                    `;
                                }

                                return `
                                    <div onclick="${onclickStr}" class="award-card cursor-pointer ${isActive ? 'bg-amber-950/30 border-2 border-amber-400/80 ring-1 ring-amber-400/30 shadow-sm' : 'bg-slate-900/90 hover:bg-slate-800/80 border border-slate-800'} p-2 rounded-xl flex flex-col justify-between min-h-[50px] space-y-1 transition active:scale-95">
                                        <div class="flex items-center justify-between gap-1">
                                            <span class="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                                <span>${c.icon}</span> <span class="leading-tight">${c.title}</span>
                                            </span>
                                            ${voteStr ? `<span class="text-[9px] font-mono font-bold text-amber-400 shrink-0">${voteStr}</span>` : ''}
                                        </div>
                                        ${winnersHtml}
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    `}
                </div>
            `;
        }

        function calculateSeasonSpecialAwards(state = AppState) {
            const cats = ['block', 'spike', 'defense', 'serve'];
            const catLabels = {
                block: { m: "Król Bloków", f: "Królowa Bloków", icon: "🧱" },
                spike: { m: "Król Ataku", f: "Królowa Ataku", icon: "🔨" },
                defense: { m: "Król Obron", f: "Królowa Obron", icon: "🐟" },
                serve: { m: "Serwis Turbo", f: "Serwis Turbo", icon: "🚀" }
            };

            const defaultResult = {
                leaders: {
                    block: { title: "Król Bloków", leadersStr: "-", wins: 0, votes: 0, isTied: false },
                    spike: { title: "Król Ataku", leadersStr: "-", wins: 0, votes: 0, isTied: false },
                    defense: { title: "Król Obron", leadersStr: "-", wins: 0, votes: 0, isTied: false },
                    serve: { title: "Serwis Turbo", leadersStr: "-", wins: 0, votes: 0, isTied: false }
                },
                playerStats: {}
            };

            try {
                if (!state || !state.months) return defaultResult;

                const playerStats = {};
                (state.all_players || []).forEach(p => {
                    playerStats[p] = {
                        block: { wins: 0, votes: 0 },
                        spike: { wins: 0, votes: 0 },
                        defense: { wins: 0, votes: 0 },
                        serve: { wins: 0, votes: 0 },
                        totalWins: 0,
                        totalVotes: 0,
                        titles: []
                    };
                });

                Object.keys(state.months).forEach(mName => {
                    const matches = state.months[mName]?.matches || [];
                    matches.forEach(m => {
                        if (!isMvpVotingFinished(m) || !m.specialVotes || typeof m.specialVotes !== 'object') return;
                        const attendees = getMatchPlayingSquad(m);

                        const matchTallies = { block: {}, spike: {}, defense: {}, serve: {} };
                        attendees.forEach(p => {
                            cats.forEach(c => { matchTallies[c][p] = 0; });
                        });

                        Object.entries(m.specialVotes).forEach(([voter, vObj]) => {
                            if (!attendees.includes(voter) || !vObj || typeof vObj !== 'object') return;
                            cats.forEach(cat => {
                                const cand = vObj[cat];
                                if (cand && cand !== voter && attendees.includes(cand)) {
                                    matchTallies[cat][cand] = (matchTallies[cat][cand] || 0) + 1;
                                    if (!playerStats[cand]) {
                                        playerStats[cand] = {
                                            block: { wins: 0, votes: 0 },
                                            spike: { wins: 0, votes: 0 },
                                            defense: { wins: 0, votes: 0 },
                                            serve: { wins: 0, votes: 0 },
                                            totalWins: 0,
                                            totalVotes: 0,
                                            titles: []
                                        };
                                    }
                                    playerStats[cand][cat].votes++;
                                    playerStats[cand].totalVotes++;
                                }
                            });
                        });

                        cats.forEach(cat => {
                            let maxV = 0;
                            Object.values(matchTallies[cat]).forEach(v => { if (v > maxV) maxV = v; });
                            if (maxV > 0) {
                                Object.entries(matchTallies[cat]).forEach(([player, cnt]) => {
                                    if (cnt === maxV) {
                                        if (!playerStats[player]) {
                                            playerStats[player] = {
                                                block: { wins: 0, votes: 0 },
                                                spike: { wins: 0, votes: 0 },
                                                defense: { wins: 0, votes: 0 },
                                                serve: { wins: 0, votes: 0 },
                                                totalWins: 0,
                                                totalVotes: 0,
                                                titles: []
                                            };
                                        }
                                        playerStats[player][cat].wins++;
                                        playerStats[player].totalWins++;
                                    }
                                });
                            }
                        });
                    });
                });

                const leaders = {};
                cats.forEach(cat => {
                    const eligiblePlayers = Object.entries(playerStats)
                        .map(([p, data]) => ({ name: p, wins: data[cat].wins, votes: data[cat].votes }))
                        .filter(item => item.wins > 0 || item.votes > 0)
                        .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name, 'pl'));

                    if (eligiblePlayers.length === 0 || eligiblePlayers[0].wins === 0) {
                        leaders[cat] = {
                            title: catLabels[cat].m,
                            leadersStr: "-",
                            wins: 0,
                            votes: 0,
                            isTied: false,
                            leaderList: []
                        };
                    } else {
                        const topWins = eligiblePlayers[0].wins;
                        const topContenders = eligiblePlayers.filter(p => p.wins === topWins);
                        const firstLeader = topContenders[0].name;
                        const title = getGenderTitle(firstLeader, catLabels[cat].m, catLabels[cat].f);
                        const leadersStr = topContenders.map(c => c.name).join(' & ');

                        leaders[cat] = {
                            title,
                            leadersStr,
                            wins: topWins,
                            votes: topContenders.reduce((sum, c) => sum + c.votes, 0),
                            isTied: topContenders.length > 1,
                            leaderList: topContenders.map(c => c.name)
                        };

                        topContenders.forEach(c => {
                            const indivTitle = getGenderTitle(c.name, catLabels[cat].m, catLabels[cat].f);
                            playerStats[c.name].titles.push({
                                cat,
                                title: indivTitle,
                                icon: catLabels[cat].icon,
                                wins: topWins,
                                votes: c.votes
                            });
                        });
                    }
                });

                return { leaders, playerStats };
            } catch (e) {
                console.error("calculateSeasonSpecialAwards error:", e);
                return defaultResult;
            }
        }

        let currentAdvancedStatsTab = 'winimpact';
        let currentPointsSortMode = 'diff';
        let currentDuosFilterPlayer = '';
        let showAllDuosExpanded = false;
        let currentKryptoniteFilterPlayer = '';
        let showAllKryptonitesExpanded = false;

        function switchAdvancedStatsSubTab(tabName) {
            currentAdvancedStatsTab = tabName;
            renderAdvancedStatsSection(true);
        }

        function setPointsSortMode(mode) {
            currentPointsSortMode = mode;
            renderAdvancedStatsSection(true);
        }

        function setDuosFilterPlayer(playerName) {
            currentDuosFilterPlayer = String(playerName || '').trim();
            showAllDuosExpanded = false;
            renderAdvancedStatsSection(true);
        }

        function toggleShowAllDuos() {
            showAllDuosExpanded = !showAllDuosExpanded;
            renderAdvancedStatsSection(true);
        }

        function setKryptoniteFilterPlayer(playerName) {
            currentKryptoniteFilterPlayer = String(playerName || '').trim();
            showAllKryptonitesExpanded = false;
            renderAdvancedStatsSection(true);
        }

        function toggleShowAllKryptonites() {
            showAllKryptonitesExpanded = !showAllKryptonitesExpanded;
            renderAdvancedStatsSection(true);
        }

        function renderAdvancedStatsSection(isTabClick = false, stateObj = null) {
            const container = document.getElementById('advancedStatsContainer');
            if (!container) return;

            const activeState = stateObj || (typeof getHofFilteredState === 'function' ? getHofFilteredState() : AppState);
            const periodLabel = (typeof getHofPeriodBadgeText === 'function') ? getHofPeriodBadgeText() : '';
            const stats = calculateAdvancedMatchStats(activeState);

            const renderRankMedal = (idx) => idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : (idx + 1);
            const rankColor = (idx) => idx === 0 ? 'text-amber-300' : idx === 1 ? 'text-slate-300' : idx === 2 ? 'text-amber-600' : 'text-slate-500';

            let subTabContentHtml = '';

            if (currentAdvancedStatsTab === 'winimpact') {
                const list = stats.winImpactRanking;
                subTabContentHtml = `
                    <div class="space-y-2.5">
                        <div class="flex items-center justify-between flex-wrap gap-1.5 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                            <span>% wygranych meczów z udziałem gracza</span>
                            <span class="text-[9.5px] text-slate-400 font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md shrink-0">Min. 4 mecze</span>
                        </div>
                        ${list.length === 0 ? `
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 text-center space-y-1">
                                <span class="text-2xl block">⏳</span>
                                <strong class="text-xs text-slate-300 font-bold block">Za mało meczów z wynikiem</strong>
                                <p class="text-[11px] text-slate-500">Wymagane min. 4 mecze z wynikiem (${escapeHtml(periodLabel)}).</p>
                            </div>
                        ` : `
                            <div class="overflow-x-auto rounded-xl border border-slate-800">
                                <table class="w-full text-left text-xs text-slate-300">
                                    <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-slate-800">
                                        <tr>
                                            <th class="py-2 px-1.5 text-center w-7">#</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-left">Zawodnik</th>
                                            <th class="py-2 px-1.5 text-center whitespace-nowrap">Bilans</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-emerald-400 whitespace-nowrap">Win %</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                        ${list.map((item, idx) => {
                                            const isMe = (item.name === loggedPlayer);
                                            return `
                                                <tr onclick="openPlayerCardModal(${toInlineArgument(item.name)})" class="hover:bg-slate-800/50 cursor-pointer transition active:bg-slate-800 ${isMe ? 'bg-emerald-950/25' : ''}">
                                                    <td class="py-2 px-1.5 text-center font-bold font-mono ${rankColor(idx)}">${renderRankMedal(idx)}</td>
                                                    <td class="py-2 px-1.5 sm:px-2 min-w-0">
                                                        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                                            <span class="shrink-0">${getPlayerAvatarHtml(item.name, 'xs')}</span>
                                                            <span class="font-bold ${isMe ? 'text-emerald-300' : 'text-white'} whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.name)}</span>
                                                            ${isMe ? '<span class="text-[8px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-1 py-0.5 rounded shrink-0 leading-none">TY</span>' : ''}
                                                        </div>
                                                    </td>
                                                    <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                        <span class="text-emerald-400 font-bold">${item.won}W</span>–<span class="text-rose-400 font-bold">${item.lost}L</span>
                                                        <span class="text-[9.5px] text-slate-500 block leading-tight">${pluralizeMatches(item.played)}</span>
                                                    </td>
                                                    <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black text-emerald-400 text-xs sm:text-sm whitespace-nowrap">${item.winPct}%</td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}
                    </div>
                `;
            } else if (currentAdvancedStatsTab === 'duos') {
                const duoMinMatches = stats.duoMinMatches || 3;
                const duoPlayers = stats.duoPlayers || [];
                const activePlayerFilter = currentDuosFilterPlayer || '';
                const isPlayerFiltered = Boolean(activePlayerFilter);
                const isMyFilterActive = Boolean(loggedPlayer && activePlayerFilter === loggedPlayer);

                const fullList = isPlayerFiltered
                    ? (stats.duoAllMin3 || []).filter(d => d.p1 === activePlayerFilter || d.p2 === activePlayerFilter)
                    : (stats.duoRanking || []);

                const defaultLimit = 10;
                const hasMoreDuos = fullList.length > defaultLimit;
                const visibleList = showAllDuosExpanded ? fullList : fullList.slice(0, defaultLimit);
                const antiTop = !isPlayerFiltered ? (stats.duoAntiRanking || []).slice(0, 3) : [];
                const minBadgeText = isPlayerFiltered ? 'Min. 3 mecze' : `Min. ${pluralizeMatches(duoMinMatches)}`;

                const selectPlayers = (activePlayerFilter && !duoPlayers.includes(activePlayerFilter))
                    ? [activePlayerFilter, ...duoPlayers]
                    : duoPlayers;

                const renderDuoRow = (item, idx, isAnti = false) => {
                    const isMeRow = (item.p1 === loggedPlayer || item.p2 === loggedPlayer);
                    const pctCls = isAnti
                        ? 'text-rose-400'
                        : (item.winPct >= 50 ? 'text-emerald-400' : 'text-rose-400');
                    const rankText = isAnti ? `${idx + 1}.` : renderRankMedal(idx);
                    const rankCls = isAnti ? 'text-rose-400' : rankColor(idx);

                    const partnerName = isPlayerFiltered
                        ? (item.p1 === activePlayerFilter ? item.p2 : item.p1)
                        : null;

                    const duoCellHtml = isPlayerFiltered ? `
                        <button type="button" onclick="openPlayerCardModal(${toInlineArgument(partnerName)})" class="flex items-center gap-1.5 min-w-0 text-left group">
                            <span class="shrink-0">${getPlayerAvatarHtml(partnerName, 'xs')}</span>
                            <span class="font-bold ${partnerName === loggedPlayer ? 'text-emerald-300' : 'text-white'} group-hover:text-emerald-300 whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(partnerName)}</span>
                        </button>
                    ` : `
                        <div class="flex items-center gap-x-1 gap-y-0.5 flex-wrap text-[11.5px] sm:text-xs">
                            <button type="button" onclick="openPlayerCardModal(${toInlineArgument(item.p1)})" class="font-bold ${item.p1 === loggedPlayer ? 'text-emerald-300' : 'text-white'} hover:text-emerald-300 whitespace-normal break-words leading-tight text-left">${escapeHtml(item.p1)}</button>
                            <span class="text-slate-500 font-bold">&amp;</span>
                            <button type="button" onclick="openPlayerCardModal(${toInlineArgument(item.p2)})" class="font-bold ${item.p2 === loggedPlayer ? 'text-emerald-300' : 'text-white'} hover:text-emerald-300 whitespace-normal break-words leading-tight text-left">${escapeHtml(item.p2)}</button>
                        </div>
                    `;

                    return `
                        <tr class="hover:bg-slate-800/50 transition ${isMeRow ? 'bg-emerald-950/25' : ''}">
                            <td class="py-2 px-1.5 text-center font-bold font-mono ${rankCls}">${rankText}</td>
                            <td class="py-2 px-1.5 sm:px-2 min-w-0">${duoCellHtml}</td>
                            <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                <span class="text-emerald-400 font-bold">${item.wins}W</span>–<span class="text-rose-400 font-bold">${item.losses}L</span>
                                <span class="text-[9.5px] text-slate-500 block leading-tight">${pluralizeMatches(item.together)}</span>
                            </td>
                            <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black ${pctCls} text-xs sm:text-sm whitespace-nowrap">${item.winPct}%</td>
                        </tr>
                    `;
                };

                subTabContentHtml = `
                    <div class="space-y-2.5">
                        <!-- Info + Adaptacyjny próg -->
                        <div class="flex items-center justify-between flex-wrap gap-1.5 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                            <span class="whitespace-normal break-words leading-snug">${isPlayerFiltered ? `Pary z udziałem: <strong class="text-white">${escapeHtml(activePlayerFilter)}</strong>` : 'TOP zgrane pary (ważone liczbą meczów)'}</span>
                            <span class="text-[9.5px] text-slate-400 font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">${escapeHtml(minBadgeText)}</span>
                        </div>

                        <!-- Filtry: TOP 10 / Moje + pełnoszerokościowy wybór gracza -->
                        <div class="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2 items-center">
                            ${loggedPlayer ? `
                                <div class="inline-flex rounded-xl bg-slate-950/80 border border-slate-800 p-0.5 text-[11px] font-bold w-full sm:w-auto">
                                    <button type="button" onclick="setDuosFilterPlayer('')" class="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${!isPlayerFiltered ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                        🏆 TOP 10
                                    </button>
                                    <button type="button" onclick="setDuosFilterPlayer(${toInlineArgument(loggedPlayer)})" class="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${isMyFilterActive ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                        👤 Moje
                                    </button>
                                </div>
                            ` : ''}
                            <div class="relative min-w-0">
                                <select id="duosPlayerFilterSelect" onchange="setDuosFilterPlayer(this.value)" aria-label="Filtruj duety według gracza" class="w-full min-w-0 appearance-none bg-slate-950/90 border border-slate-800 text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer">
                                    <option value="">-- Wszyscy (TOP 10) --</option>
                                    ${selectPlayers.map(p => `<option value="${escapeHtml(p)}" ${p === activePlayerFilter ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
                                </select>
                                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                            </div>
                        </div>

                        ${visibleList.length === 0 ? `
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 text-center space-y-2">
                                <span class="text-2xl block">🤝</span>
                                <strong class="text-xs text-slate-300 font-bold block">Za mało wspólnych meczów</strong>
                                <p class="text-[11px] text-slate-500">${isPlayerFiltered ? `Wymagane min. 3 wspólne mecze dla gracza ${escapeHtml(activePlayerFilter)} (${escapeHtml(periodLabel)}).` : `Wymagane min. ${pluralizeMatches(duoMinMatches)} w jednej drużynie (${escapeHtml(periodLabel)}).`}</p>
                                ${isPlayerFiltered ? `
                                    <button type="button" onclick="setDuosFilterPlayer('')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition active:scale-95 cursor-pointer">
                                        ← Wróć do TOP 10
                                    </button>
                                ` : ''}
                            </div>
                        ` : `
                            <div class="overflow-x-auto rounded-xl border border-slate-800">
                                <table class="w-full text-left text-xs text-slate-300">
                                    <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-slate-800">
                                        <tr>
                                            <th class="py-2 px-1.5 text-center w-7">#</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-left">${isPlayerFiltered ? 'Partner' : 'Duet'}</th>
                                            <th class="py-2 px-1.5 text-center whitespace-nowrap">Bilans</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-emerald-400 whitespace-nowrap">Win %</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                        ${visibleList.map((item, idx) => renderDuoRow(item, idx, false)).join('')}
                                    </tbody>
                                </table>
                            </div>
                            ${hasMoreDuos ? `
                                <button type="button" onclick="toggleShowAllDuos()" class="w-full py-2 px-3 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800 text-[11px] font-bold text-slate-300 hover:text-white transition active:scale-[0.99] cursor-pointer">
                                    ${showAllDuosExpanded ? 'Zwiń do TOP 10 ▲' : `Pokaż więcej (${visibleList.length} z ${fullList.length}) ▼`}
                                </button>
                            ` : ''}
                        `}

                        ${antiTop.length > 0 ? `
                            <div class="pt-1.5 space-y-2">
                                <div class="flex items-center justify-between gap-2 px-1">
                                    <span class="text-[11px] font-black text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                                        <span>😅</span> <span>Lepiej nie razem</span>
                                    </span>
                                    <span class="text-[9.5px] font-mono font-bold text-rose-300 bg-rose-950/60 border border-rose-900/60 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">TOP ${antiTop.length}</span>
                                </div>
                                <div class="overflow-x-auto rounded-xl border border-rose-900/50">
                                    <table class="w-full text-left text-xs text-slate-300">
                                        <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-rose-900/40">
                                            <tr>
                                                <th class="py-2 px-1.5 text-center w-7">#</th>
                                                <th class="py-2 px-1.5 sm:px-2 text-left">Duet</th>
                                                <th class="py-2 px-1.5 text-center whitespace-nowrap">Bilans</th>
                                                <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-rose-400 whitespace-nowrap">Win %</th>
                                            </tr>
                                        </thead>
                                        <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                            ${antiTop.map((item, idx) => renderDuoRow(item, idx, true)).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ` : ''}
                    </div>
                `;
            } else if (currentAdvancedStatsTab === 'kryptonite') {
                const kryptoMinMatches = stats.kryptoniteMinMatches || 3;
                const kryptoPlayers = stats.kryptonitePlayers || [];
                const activePlayerFilter = currentKryptoniteFilterPlayer || '';
                const isPlayerFiltered = Boolean(activePlayerFilter);
                const isMyFilterActive = Boolean(loggedPlayer && activePlayerFilter === loggedPlayer);

                const fullList = isPlayerFiltered
                    ? (stats.kryptoniteAllMin3 || []).filter(item => item.victim === activePlayerFilter)
                    : (stats.kryptoniteRanking || []);

                const defaultLimit = 10;
                const hasMoreKryptos = fullList.length > defaultLimit;
                const visibleList = showAllKryptonitesExpanded ? fullList : fullList.slice(0, defaultLimit);
                const favRivalsTop = isPlayerFiltered
                    ? (stats.favoriteRivalsAllMin3 || []).filter(item => item.player === activePlayerFilter).slice(0, 3)
                    : [];
                const nemesisTop = !isPlayerFiltered ? (stats.kryptoniteNemesisLeaders || []).slice(0, 3) : [];
                const minBadgeText = isPlayerFiltered ? 'Min. 3 mecze H2H' : `Min. ${pluralizeMatches(kryptoMinMatches)} H2H`;

                const selectPlayers = (activePlayerFilter && !kryptoPlayers.includes(activePlayerFilter))
                    ? [activePlayerFilter, ...kryptoPlayers]
                    : kryptoPlayers;

                subTabContentHtml = `
                    <div class="space-y-2.5">
                        <!-- Info + Adaptacyjny próg -->
                        <div class="flex items-center justify-between flex-wrap gap-1.5 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                            <span class="whitespace-normal break-words leading-snug">${isPlayerFiltered ? `Koszmary gracza: <strong class="text-white">${escapeHtml(activePlayerFilter)}</strong>` : 'Najtrudniejsi rywale po drugiej stronie siatki'}</span>
                            <span class="text-[9.5px] text-slate-400 font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">${escapeHtml(minBadgeText)}</span>
                        </div>

                        <!-- Filtry: TOP 10 / Moje + pełnoszerokościowy wybór gracza -->
                        <div class="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2 items-center">
                            ${loggedPlayer ? `
                                <div class="inline-flex rounded-xl bg-slate-950/80 border border-slate-800 p-0.5 text-[11px] font-bold w-full sm:w-auto">
                                    <button type="button" onclick="setKryptoniteFilterPlayer('')" class="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${!isPlayerFiltered ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                        🥊 TOP 10
                                    </button>
                                    <button type="button" onclick="setKryptoniteFilterPlayer(${toInlineArgument(loggedPlayer)})" class="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${isMyFilterActive ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                        👤 Moje
                                    </button>
                                </div>
                            ` : ''}
                            <div class="relative min-w-0">
                                <select id="kryptonitePlayerFilterSelect" onchange="setKryptoniteFilterPlayer(this.value)" aria-label="Filtruj koszmary według gracza" class="w-full min-w-0 appearance-none bg-slate-950/90 border border-slate-800 text-xs font-semibold text-white rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer">
                                    <option value="">-- Wszyscy (TOP 10) --</option>
                                    ${selectPlayers.map(p => `<option value="${escapeHtml(p)}" ${p === activePlayerFilter ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
                                </select>
                                <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                            </div>
                        </div>

                        ${visibleList.length === 0 ? `
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 text-center space-y-2">
                                <span class="text-2xl block">🥊</span>
                                <strong class="text-xs text-slate-300 font-bold block">Brak kryptonitów</strong>
                                <p class="text-[11px] text-slate-500">${isPlayerFiltered ? `Gracz ${escapeHtml(activePlayerFilter)} nie ma rywala z ponad 50% porażek (min. 3 mecze H2H, ${escapeHtml(periodLabel)}).` : `Wymagane min. ${pluralizeMatches(kryptoMinMatches)} H2H i ponad 50% porażek (${escapeHtml(periodLabel)}).`}</p>
                                ${isPlayerFiltered ? `
                                    <button type="button" onclick="setKryptoniteFilterPlayer('')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition active:scale-95 cursor-pointer">
                                        ← Wróć do TOP 10
                                    </button>
                                ` : ''}
                            </div>
                        ` : `
                            <div class="overflow-x-auto rounded-xl border border-slate-800">
                                <table class="w-full text-left text-xs text-slate-300">
                                    <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-slate-800">
                                        <tr>
                                            <th class="py-2 px-1.5 text-center w-7">#</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-left">${isPlayerFiltered ? 'Koszmar (rywal)' : 'Gracz → Koszmar'}</th>
                                            <th class="py-2 px-1.5 text-center whitespace-nowrap">H2H</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-rose-400 whitespace-nowrap">% por.</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                        ${visibleList.map((item, idx) => {
                                            const isMeRow = (item.victim === loggedPlayer || item.rival === loggedPlayer);
                                            const pairCellHtml = isPlayerFiltered ? `
                                                <button type="button" onclick="openPlayerCardModal(${toInlineArgument(item.rival)})" class="flex items-center gap-1.5 min-w-0 text-left group">
                                                    <span class="shrink-0">${getPlayerAvatarHtml(item.rival, 'xs')}</span>
                                                    <span class="font-bold text-rose-300 group-hover:text-rose-200 whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.rival)}</span>
                                                </button>
                                            ` : `
                                                <div class="flex items-center gap-x-1 gap-y-0.5 flex-wrap text-[11.5px] sm:text-xs">
                                                    <button type="button" onclick="openPlayerCardModal(${toInlineArgument(item.victim)})" class="font-bold ${item.victim === loggedPlayer ? 'text-emerald-300' : 'text-white'} hover:text-emerald-300 whitespace-normal break-words leading-tight text-left">${escapeHtml(item.victim)}</button>
                                                    <span class="text-rose-400 font-bold">→</span>
                                                    <button type="button" onclick="openPlayerCardModal(${toInlineArgument(item.rival)})" class="font-bold text-rose-300 hover:text-rose-200 whitespace-normal break-words leading-tight text-left">${escapeHtml(item.rival)}</button>
                                                </div>
                                            `;
                                            return `
                                                <tr class="hover:bg-slate-800/50 transition ${isMeRow ? 'bg-emerald-950/25' : ''}">
                                                    <td class="py-2 px-1.5 text-center font-bold font-mono ${rankColor(idx)}">${renderRankMedal(idx)}</td>
                                                    <td class="py-2 px-1.5 sm:px-2 min-w-0">${pairCellHtml}</td>
                                                    <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                        <span class="text-emerald-400 font-bold">${item.wins}W</span>–<span class="text-rose-400 font-bold">${item.losses}L</span>
                                                        <span class="text-[9.5px] text-slate-500 block leading-tight">${pluralizeMatches(item.against)}</span>
                                                    </td>
                                                    <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black text-rose-400 text-xs sm:text-sm whitespace-nowrap">${item.lossPct}%</td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                            ${hasMoreKryptos ? `
                                <button type="button" onclick="toggleShowAllKryptonites()" class="w-full py-2 px-3 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800 text-[11px] font-bold text-slate-300 hover:text-white transition active:scale-[0.99] cursor-pointer">
                                    ${showAllKryptonitesExpanded ? 'Zwiń do TOP 10 ▲' : `Pokaż więcej (${visibleList.length} z ${fullList.length}) ▼`}
                                </button>
                            ` : ''}
                        `}

                        ${isPlayerFiltered && favRivalsTop.length > 0 ? `
                            <div class="pt-1.5 space-y-2">
                                <div class="flex items-center justify-between gap-2 px-1">
                                    <span class="text-[11px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                                        <span>🎯</span> <span>Ulubieni rywale</span>
                                    </span>
                                    <span class="text-[9.5px] font-mono font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-900/60 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">TOP ${favRivalsTop.length}</span>
                                </div>
                                <div class="overflow-x-auto rounded-xl border border-emerald-900/50">
                                    <table class="w-full text-left text-xs text-slate-300">
                                        <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-emerald-900/40">
                                            <tr>
                                                <th class="py-2 px-1.5 text-center w-7">#</th>
                                                <th class="py-2 px-1.5 sm:px-2 text-left">Rywal</th>
                                                <th class="py-2 px-1.5 text-center whitespace-nowrap">H2H</th>
                                                <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-emerald-400 whitespace-nowrap">Win %</th>
                                            </tr>
                                        </thead>
                                        <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                            ${favRivalsTop.map((item, idx) => `
                                                <tr class="hover:bg-slate-800/50 transition">
                                                    <td class="py-2 px-1.5 text-center font-bold font-mono text-emerald-400">${idx + 1}.</td>
                                                    <td class="py-2 px-1.5 sm:px-2 min-w-0">
                                                        <button type="button" onclick="openPlayerCardModal(${toInlineArgument(item.rival)})" class="flex items-center gap-1.5 min-w-0 text-left group">
                                                            <span class="shrink-0">${getPlayerAvatarHtml(item.rival, 'xs')}</span>
                                                            <span class="font-bold text-white group-hover:text-emerald-300 whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.rival)}</span>
                                                        </button>
                                                    </td>
                                                    <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                        <span class="text-emerald-400 font-bold">${item.wins}W</span>–<span class="text-rose-400 font-bold">${item.losses}L</span>
                                                        <span class="text-[9.5px] text-slate-500 block leading-tight">${pluralizeMatches(item.against)}</span>
                                                    </td>
                                                    <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black text-emerald-400 text-xs sm:text-sm whitespace-nowrap">${item.winPct}%</td>
                                                </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ` : ''}

                        ${!isPlayerFiltered && nemesisTop.length > 0 ? `
                            <div class="pt-1.5 space-y-2">
                                <div class="flex items-center justify-between gap-2 px-1">
                                    <span class="text-[11px] font-black text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                                        <span>🔥</span> <span>Postrach Hali</span>
                                    </span>
                                    <span class="text-[9.5px] font-mono font-bold text-rose-300 bg-rose-950/60 border border-rose-900/60 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">TOP ${nemesisTop.length}</span>
                                </div>
                                <div class="overflow-x-auto rounded-xl border border-rose-900/50">
                                    <table class="w-full text-left text-xs text-slate-300">
                                        <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-rose-900/40">
                                            <tr>
                                                <th class="py-2 px-1.5 text-center w-7">#</th>
                                                <th class="py-2 px-1.5 sm:px-2 text-left">Zawodnik</th>
                                                <th class="py-2 px-1.5 text-center whitespace-nowrap">Bilans</th>
                                                <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-rose-400 whitespace-nowrap">Ofiary</th>
                                            </tr>
                                        </thead>
                                        <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                            ${nemesisTop.map((item, idx) => {
                                                const isMeRow = (item.rival === loggedPlayer);
                                                return `
                                                    <tr onclick="openPlayerCardModal(${toInlineArgument(item.rival)})" class="hover:bg-slate-800/50 cursor-pointer transition ${isMeRow ? 'bg-emerald-950/25' : ''}">
                                                        <td class="py-2 px-1.5 text-center font-bold font-mono text-rose-400">${idx + 1}.</td>
                                                        <td class="py-2 px-1.5 sm:px-2 min-w-0">
                                                            <div class="flex items-center gap-1.5 min-w-0">
                                                                <span class="shrink-0">${getPlayerAvatarHtml(item.rival, 'xs')}</span>
                                                                <span class="font-bold ${isMeRow ? 'text-emerald-300' : 'text-white'} whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.rival)}</span>
                                                            </div>
                                                        </td>
                                                        <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                            <span class="text-emerald-400 font-bold">${item.totalWins}W</span>–<span class="text-rose-400 font-bold">${item.totalAgainst - item.totalWins}L</span>
                                                            <span class="text-[9.5px] text-slate-500 block leading-tight">${item.winPct}%</span>
                                                        </td>
                                                        <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black text-rose-400 text-xs sm:text-sm whitespace-nowrap">${pluralizePlayers(item.victimsCount)}</td>
                                                    </tr>
                                                `;
                                            }).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ` : ''}
                    </div>
                `;
            } else if (currentAdvancedStatsTab === 'clutch') {
                const list = stats.clutchRanking;
                subTabContentHtml = `
                    <div class="space-y-2.5">
                        <div class="flex items-center justify-between flex-wrap gap-1.5 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                            <span>Skuteczność w decydującym 5. secie (3:2 / 2:3)</span>
                            <span class="text-[9.5px] text-slate-400 font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md shrink-0">Min. 2 tie-breaki</span>
                        </div>
                        ${list.length === 0 ? `
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 text-center space-y-1">
                                <span class="text-2xl block">🔥</span>
                                <strong class="text-xs text-slate-300 font-bold block">Za mało tie-breaków</strong>
                                <p class="text-[11px] text-slate-500">Wymagane min. 2 mecze rozstrzygnięte w 5. secie (${escapeHtml(periodLabel)}).</p>
                            </div>
                        ` : `
                            <div class="overflow-x-auto rounded-xl border border-slate-800">
                                <table class="w-full text-left text-xs text-slate-300">
                                    <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-slate-800">
                                        <tr>
                                            <th class="py-2 px-1.5 text-center w-7">#</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-left">Zawodnik</th>
                                            <th class="py-2 px-1.5 text-center whitespace-nowrap">5. sety</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-amber-300 whitespace-nowrap">Win %</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                        ${list.map((item, idx) => {
                                            const isMe = (item.name === loggedPlayer);
                                            return `
                                                <tr onclick="openPlayerCardModal(${toInlineArgument(item.name)})" class="hover:bg-slate-800/50 cursor-pointer transition active:bg-slate-800 ${isMe ? 'bg-emerald-950/25' : ''}">
                                                    <td class="py-2 px-1.5 text-center font-bold font-mono ${rankColor(idx)}">${renderRankMedal(idx)}</td>
                                                    <td class="py-2 px-1.5 sm:px-2 min-w-0">
                                                        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                                            <span class="shrink-0">${getPlayerAvatarHtml(item.name, 'xs')}</span>
                                                            <span class="font-bold ${isMe ? 'text-emerald-300' : 'text-white'} whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.name)}</span>
                                                            ${isMe ? '<span class="text-[8px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-1 py-0.5 rounded shrink-0 leading-none">TY</span>' : ''}
                                                        </div>
                                                    </td>
                                                    <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                        <span class="text-amber-300 font-bold">${item.clutchWon}W</span>–<span class="text-slate-400 font-bold">${item.clutchTotal - item.clutchWon}L</span>
                                                        <span class="text-[9.5px] text-slate-500 block leading-tight">${pluralizeTieBreaks(item.clutchTotal)}</span>
                                                    </td>
                                                    <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black text-amber-300 text-xs sm:text-sm whitespace-nowrap">${item.clutchPct}%</td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}
                    </div>
                `;
            } else if (currentAdvancedStatsTab === 'sets') {
                const list = stats.setBalanceRanking;
                subTabContentHtml = `
                    <div class="space-y-2.5">
                        <div class="flex items-center justify-between flex-wrap gap-1.5 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                            <span>Wygrane i przegrane sety oraz bilans +/-</span>
                            <span class="text-[9.5px] text-slate-400 font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md shrink-0">Min. 4 sety</span>
                        </div>
                        ${list.length === 0 ? `
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 text-center space-y-1">
                                <span class="text-2xl block">📈</span>
                                <strong class="text-xs text-slate-300 font-bold block">Za mało rozegranych setów</strong>
                                <p class="text-[11px] text-slate-500">Wymagane min. 4 rozegrane sety (${escapeHtml(periodLabel)}).</p>
                            </div>
                        ` : `
                            <div class="overflow-x-auto rounded-xl border border-slate-800">
                                <table class="w-full text-left text-xs text-slate-300">
                                    <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-slate-800">
                                        <tr>
                                            <th class="py-2 px-1.5 text-center w-7">#</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-left">Zawodnik</th>
                                            <th class="py-2 px-1.5 text-center whitespace-nowrap">Sety</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-cyan-400 whitespace-nowrap">%</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                        ${list.map((item, idx) => {
                                            const isMe = (item.name === loggedPlayer);
                                            const diffCls = item.diff > 0 ? 'text-emerald-400' : item.diff < 0 ? 'text-rose-400' : 'text-slate-400';
                                            return `
                                                <tr onclick="openPlayerCardModal(${toInlineArgument(item.name)})" class="hover:bg-slate-800/50 cursor-pointer transition active:bg-slate-800 ${isMe ? 'bg-emerald-950/25' : ''}">
                                                    <td class="py-2 px-1.5 text-center font-bold font-mono ${rankColor(idx)}">${renderRankMedal(idx)}</td>
                                                    <td class="py-2 px-1.5 sm:px-2 min-w-0">
                                                        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                                            <span class="shrink-0">${getPlayerAvatarHtml(item.name, 'xs')}</span>
                                                            <span class="font-bold ${isMe ? 'text-emerald-300' : 'text-white'} whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.name)}</span>
                                                            ${isMe ? '<span class="text-[8px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-1 py-0.5 rounded shrink-0 leading-none">TY</span>' : ''}
                                                        </div>
                                                    </td>
                                                    <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                        <span class="text-emerald-400 font-bold">${item.won}W</span>–<span class="text-rose-400 font-bold">${item.lost}L</span>
                                                        <span class="text-[9.5px] block leading-tight"><span class="${diffCls} font-bold">${item.diff > 0 ? `+${item.diff}` : item.diff}</span> <span class="text-slate-500">(${pluralizeSets(item.total)})</span></span>
                                                    </td>
                                                    <td class="py-2 px-1.5 sm:px-2 text-right font-mono font-black text-cyan-400 text-xs sm:text-sm whitespace-nowrap">${item.setPct}%</td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}
                    </div>
                `;
            } else if (currentAdvancedStatsTab === 'points') {
                const rawList = stats.pointBalanceRanking || [];
                const isRatio = currentPointsSortMode === 'ratio';
                const list = isRatio
                    ? [...rawList].sort((a, b) => b.ratio - a.ratio || b.diff - a.diff || b.won - a.won || a.name.localeCompare(b.name, 'pl'))
                    : rawList;

                subTabContentHtml = `
                    <div class="space-y-2.5">
                        <div class="flex items-center justify-between flex-wrap gap-1.5 text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="text-slate-500 font-semibold text-[10px]">Sortuj:</span>
                                <div class="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[10px] font-bold">
                                    <button type="button" onclick="setPointsSortMode('diff')" class="px-2 py-0.5 rounded-md transition ${!isRatio ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                        Bilans +/-
                                    </button>
                                    <button type="button" onclick="setPointsSortMode('ratio')" class="px-2 py-0.5 rounded-md transition ${isRatio ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-sm' : 'text-slate-400 hover:text-white'}">
                                        Ratio
                                    </button>
                                </div>
                            </div>
                            <span class="text-[9.5px] text-slate-400 font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md shrink-0">Min. 4 sety</span>
                        </div>
                        ${list.length === 0 ? `
                            <div class="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-5 text-center space-y-1">
                                <span class="text-2xl block">🔢</span>
                                <strong class="text-xs text-slate-300 font-bold block">Brak małych punktów</strong>
                                <p class="text-[11px] text-slate-500">Wymagane min. 4 sety ze szczegółowym wynikiem np. 25:21 (${escapeHtml(periodLabel)}).</p>
                            </div>
                        ` : `
                            <div class="overflow-x-auto rounded-xl border border-slate-800">
                                <table class="w-full text-left text-xs text-slate-300">
                                    <thead class="bg-slate-950 text-slate-400 uppercase font-bold text-[9px] tracking-wider border-b border-slate-800">
                                        <tr>
                                            <th class="py-2 px-1.5 text-center w-7">#</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-left">Zawodnik</th>
                                            <th class="py-2 px-1.5 text-center whitespace-nowrap">Punkty</th>
                                            <th class="py-2 px-1.5 sm:px-2 text-right font-extrabold text-emerald-400 whitespace-nowrap">${isRatio ? 'Ratio' : 'Bilans'}</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 bg-slate-900/60">
                                        ${list.map((item, idx) => {
                                            const isMe = (item.name === loggedPlayer);
                                            const diffText = item.diff > 0 ? `+${item.diff}` : `${item.diff}`;
                                            const diffCls = item.diff > 0 ? 'text-emerald-400' : item.diff < 0 ? 'text-rose-400' : 'text-slate-400';
                                            const ratioCls = item.ratio >= 1.0 ? 'text-emerald-400' : 'text-rose-400';
                                            return `
                                                <tr onclick="openPlayerCardModal(${toInlineArgument(item.name)})" class="hover:bg-slate-800/50 cursor-pointer transition active:bg-slate-800 ${isMe ? 'bg-emerald-950/25' : ''}">
                                                    <td class="py-2 px-1.5 text-center font-bold font-mono ${rankColor(idx)}">${renderRankMedal(idx)}</td>
                                                    <td class="py-2 px-1.5 sm:px-2 min-w-0">
                                                        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                                            <span class="shrink-0">${getPlayerAvatarHtml(item.name, 'xs')}</span>
                                                            <span class="font-bold ${isMe ? 'text-emerald-300' : 'text-white'} whitespace-normal break-words leading-tight text-[11.5px] sm:text-xs">${escapeHtml(item.name)}</span>
                                                            ${isMe ? '<span class="text-[8px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-1 py-0.5 rounded shrink-0 leading-none">TY</span>' : ''}
                                                        </div>
                                                    </td>
                                                    <td class="py-2 px-1.5 text-center font-mono text-[10.5px] sm:text-[11px] text-slate-300 whitespace-nowrap">
                                                        <span class="text-emerald-400 font-bold">${item.won}</span>:<span class="text-rose-400 font-bold">${item.lost}</span>
                                                        <span class="text-[9.5px] text-slate-500 block leading-tight">${pluralizeSets(item.sets)}</span>
                                                    </td>
                                                    <td class="py-2 px-1.5 sm:px-2 text-right font-mono whitespace-nowrap">
                                                        ${isRatio ? `
                                                            <span class="font-black text-xs sm:text-sm block leading-tight ${ratioCls}">${item.ratioFormatted}</span>
                                                            <span class="text-[9.5px] font-bold block leading-tight ${diffCls}">${diffText}</span>
                                                        ` : `
                                                            <span class="font-black text-xs sm:text-sm block leading-tight ${diffCls}">${diffText}</span>
                                                            <span class="text-[9.5px] text-slate-400 block leading-tight">r. ${item.ratioFormatted}</span>
                                                        `}
                                                    </td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            </div>
                        `}
                    </div>
                `;
            }

            const advTabs = [
                { key: 'winimpact', icon: '🎯', label: 'Win %' },
                { key: 'duos', icon: '🤝', label: 'Duety' },
                { key: 'kryptonite', icon: '🥊', label: 'Koszmar' },
                { key: 'clutch', icon: '🔥', label: '5. sety' },
                { key: 'sets', icon: '📈', label: 'Sety' },
                { key: 'points', icon: '🔢', label: 'Punkty' }
            ];

            container.innerHTML = `
                <div class="flex items-center justify-between border-b border-slate-800 pb-2.5 gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="text-xl shrink-0">📊</span>
                        <div class="min-w-0">
                            <h3 class="font-black text-xs sm:text-sm uppercase tracking-wider text-white leading-tight whitespace-normal break-words">Statystyki Meczowe</h3>
                            <p class="text-[10px] text-slate-400 leading-tight mt-0.5">Wyliczane z oficjalnych wyników i składów</p>
                        </div>
                    </div>
                    <span class="text-[10px] text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded-full font-bold font-mono whitespace-nowrap shrink-0 shadow-sm">
                        ${escapeHtml(periodLabel || 'Auto')}
                    </span>
                </div>

                <!-- Sub-tab Bento Grid (6 krótkich etykiet bez obcinania na 360px) -->
                <div class="grid grid-cols-3 md:grid-cols-6 gap-1.5 text-[10.5px] sm:text-xs font-bold pt-0.5">
                    ${advTabs.map(t => {
                        const active = currentAdvancedStatsTab === t.key;
                        return `
                            <button type="button" data-adv-tab="${t.key}" onclick="switchAdvancedStatsSubTab(${toInlineArgument(t.key)})"
                                    class="py-2 px-1.5 rounded-xl transition flex items-center justify-center gap-1 min-w-0 active:scale-95 leading-tight ${active ? 'hof-adv-tab-active bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20' : 'bg-slate-950/80 text-slate-400 hover:text-white border border-slate-800 font-bold'}">
                                <span class="shrink-0">${t.icon}</span>
                                <span class="whitespace-normal break-words">${escapeHtml(t.label)}</span>
                            </button>
                        `;
                    }).join('')}
                </div>

                <!-- Sub-tab Body -->
                ${subTabContentHtml}
            `;
        }

        function calculatePlayerMatchHistory(playerName, stateObj = AppState) {
            if (!playerName) return [];
            const history = [];
            const todayStr = getLocalDateKey();

            Object.keys(stateObj?.months || {}).forEach(mName => {
                (stateObj.months[mName]?.matches || []).forEach((m) => {
                    if (!m || m.isCancelled) return;
                    const attendees = getMatchPlayingSquad(m);
                    if (!attendees.includes(playerName)) return;

                    const teams = m.teams || null;
                    const { dark, light } = getCanonicalMatchSquadTeams(m);
                    let teamName = "";
                    let isDark = false;
                    let isLight = false;

                    if (dark.includes(playerName)) {
                        teamName = teams?.darkName || "Drużyna Ciemna";
                        isDark = true;
                    } else if (light.includes(playerName)) {
                        teamName = teams?.lightName || "Drużyna Jasna";
                        isLight = true;
                    }

                    const isPast = isMatchHeld(m, todayStr);
                    const parsedOutcome = m.score ? parseMatchOutcome(m.score) : null;
                    let outcome = "pending";

                    if (parsedOutcome && (isDark || isLight)) {
                        if (parsedOutcome.winner === null) outcome = "draw";
                        else if (isDark) outcome = parsedOutcome.winner === 'dark' ? "win" : "loss";
                        else if (isLight) outcome = parsedOutcome.winner === 'light' ? "win" : "loss";
                    } else if (isPast) {
                        outcome = "archived";
                    }

                    const isMvpWinner = getMatchMvpWinners(m).includes(playerName);

                    let displayScore = "";
                    if (!m.score) {
                        displayScore = isPast ? "Rozegrany" : "Zaplanowany";
                    } else if (parsedOutcome) {
                        displayScore = `Wynik ${parsedOutcome.sDark}:${parsedOutcome.sLight}`;
                    } else {
                        displayScore = String(m.score);
                    }

                    history.push({
                        date: m.date,
                        monthName: mName,
                        score: displayScore,
                        teamName: teamName || (isPast ? "Skład główny" : "Zapisany"),
                        isDark,
                        isLight,
                        hasTeams: isDark || isLight,
                        outcome,
                        isMvpWinner
                    });
                });
            });

            history.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            return history;
        }

