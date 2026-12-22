        // ================= TAB 5: BILLING =================
        const openBillingDetails = new Set();
        const pendingBillingUpdates = new Set();
        const queuedBillingActions = new Map();
        let pendingDeferredBillingRender = false;

        function flushQueuedBillingAction(lockKey) {
            const nextAction = queuedBillingActions.get(lockKey);
            if (!nextAction) return;
            queuedBillingActions.delete(lockKey);
            setTimeout(() => {
                if (nextAction.type === 'full') {
                    setFullPayment(nextAction.playerName, null, nextAction.targetMonth);
                } else if (nextAction.type === 'amount') {
                    updatePlayerPaidAmount(nextAction.playerName, nextAction.amountStr, null, {
                        targetMonth: nextAction.targetMonth,
                        isResetButton: nextAction.isResetButton
                    });
                }
            }, 0);
        }

        function handleBillingDetailsToggle(detailsEl) {
            if (!detailsEl) return;
            const pName = detailsEl.dataset.billingPlayer;
            const month = detailsEl.dataset.billingMonth || AppState.currentMonth;
            if (!pName) return;
            const key = `${month}::${pName}`;
            if (detailsEl.open) openBillingDetails.add(key);
            else openBillingDetails.delete(key);
        }

        function handleBillingInputBlur() {
            if (!pendingDeferredBillingRender) return;
            setTimeout(() => {
                const activeEl = document.activeElement;
                const listEl = document.getElementById('billingCardsList');
                const stillEditingInput = Boolean(
                    activeEl && listEl && listEl.contains(activeEl) && activeEl.classList.contains('billing-paid-input')
                );
                if (!stillEditingInput && pendingDeferredBillingRender && pendingBillingUpdates.size === 0 && queuedBillingActions.size === 0) {
                    pendingDeferredBillingRender = false;
                    renderBilling();
                }
            }, 150);
        }

        function setBillingFilter(filter) {
            currentBillingFilter = filter;
            renderBilling(true);
        }

        function calculateMonthlyBilling(monthName, stateObj = AppState) {
            const monthData = stateObj?.months?.[monthName];
            if (!monthData) {
                return {
                    playersMap: {},
                    totalHallCost: 0,
                    totalPaid: 0,
                    totalDue: 0,
                    totalCovered: 0,
                    totalOutstanding: 0,
                    totalOverpaid: 0,
                    displayCollected: 0,
                    percent: 0,
                    allCount: 0,
                    unpaidCount: 0,
                    paidCount: 0,
                    allSettled: false,
                    matchesCount: 0
                };
            }

            const matches = Array.isArray(monthData.matches)
                ? monthData.matches
                : (monthData.matches && typeof monthData.matches === 'object' ? Object.values(monthData.matches) : []);
            let totalHallCost = 0;
            const playersMap = {};
            let activeMatchesCount = 0;

            matches.forEach(m => {
                if (!m || m.isCancelled) return;
                const rawMainSquad = getMatchPlayingSquad(m);
                const seenInMatch = new Set();
                const mainSquad = [];
                rawMainSquad.forEach(entry => {
                    if (typeof entry !== 'string') return;
                    const normalizedName = entry.trim();
                    if (!normalizedName || seenInMatch.has(normalizedName)) return;
                    seenInMatch.add(normalizedName);
                    mainSquad.push(normalizedName);
                });
                if (mainSquad.length === 0) return;

                activeMatchesCount++;
                const cost = getMatchCost(m, stateObj);
                totalHallCost = roundMoney(totalHallCost + cost);

                const costPerPerson = cost / mainSquad.length;
                mainSquad.forEach(p => {
                    if (!Object.prototype.hasOwnProperty.call(playersMap, p)) {
                        playersMap[p] = { games: 0, rawCostDue: 0, costDue: 0, paid: 0 };
                    }
                    playersMap[p].games += 1;
                    playersMap[p].rawCostDue += costPerPerson;
                });
            });

            Object.values(playersMap).forEach(info => {
                info.costDue = roundMoney(info.rawCostDue);
            });

            const rozliczenia = (monthData.rozliczenia && typeof monthData.rozliczenia === 'object' && !Array.isArray(monthData.rozliczenia))
                ? monthData.rozliczenia
                : {};
            const resolvedCanonicalKeys = new Set();
            Object.keys(rozliczenia).forEach(rawKey => {
                const p = decodeBillingKey(rawKey).trim();
                if (!p) return;
                const isCanonical = (rawKey === encodeBillingKey(p));
                if (!isCanonical && resolvedCanonicalKeys.has(p)) return;
                const paidRaw = Number(rozliczenia[rawKey]?.paid);
                const paidVal = (Number.isFinite(paidRaw) && paidRaw > 0) ? roundMoney(paidRaw) : 0;
                if (!Object.prototype.hasOwnProperty.call(playersMap, p)) {
                    playersMap[p] = { games: 0, rawCostDue: 0, costDue: 0, paid: 0 };
                }
                if (isCanonical || paidVal > playersMap[p].paid) {
                    playersMap[p].paid = paidVal;
                }
                if (isCanonical) resolvedCanonicalKeys.add(p);
            });

            let totalPaid = 0;
            let totalDue = 0;
            let totalCovered = 0;
            let totalOutstanding = 0;
            let totalOverpaid = 0;
            let allCount = 0;
            let unpaidCount = 0;
            let paidCount = 0;
            let billableCount = 0;

            Object.values(playersMap).forEach(v => {
                const due = v.costDue;
                const paid = v.paid;
                const saldo = roundMoney(paid - due);
                const isPaid = due === 0 ? true : (paid > 0 && saldo >= -BILLING_TOLERANCE);
                const isOverpaid = due === 0 ? (saldo > 0) : (saldo > BILLING_TOLERANCE);
                const shortfall = isPaid ? 0 : roundMoney(due - paid);
                const overpaid = isOverpaid ? saldo : 0;
                const covered = roundMoney(Math.min(due, paid));

                v.saldo = saldo;
                v.isPaid = isPaid;
                v.isOverpaid = isOverpaid;
                v.shortfall = shortfall;
                v.overpaid = overpaid;
                v.covered = covered;

                totalPaid = roundMoney(totalPaid + paid);
                totalDue = roundMoney(totalDue + due);
                totalCovered = roundMoney(totalCovered + covered);
                totalOutstanding = roundMoney(totalOutstanding + shortfall);
                totalOverpaid = roundMoney(totalOverpaid + overpaid);

                if (due > 0) billableCount++;
                if (v.games > 0 || paid > 0) {
                    allCount++;
                    if (isPaid) paidCount++;
                    else unpaidCount++;
                }
            });

            const allSettled = (billableCount > 0 && unpaidCount === 0)
                || (activeMatchesCount > 0 && totalHallCost === 0 && unpaidCount === 0);

            let percent = 0;
            if (totalHallCost === 0 && totalDue === 0) {
                percent = activeMatchesCount > 0 ? 100 : 0;
            } else if (allSettled) {
                percent = 100;
            } else if (totalDue > 0) {
                percent = Math.min(99, Math.max(0, Math.round((totalCovered / totalDue) * 100)));
            }

            const displayCollected = (allSettled && totalHallCost > 0)
                ? Math.max(totalCovered, totalHallCost)
                : totalCovered;

            return {
                playersMap,
                totalHallCost,
                totalPaid,
                totalDue,
                totalCovered,
                totalOutstanding,
                totalOverpaid,
                displayCollected,
                percent,
                allCount,
                unpaidCount,
                paidCount,
                allSettled,
                matchesCount: activeMatchesCount
            };
        }

        function copyBlikNumber() {
            const raw = getConfiguredBlikPhone();
            const blik = raw.replace(/\s+/g, '');
            if (!blik) {
                showToast('Numer BLIK załaduje się po połączeniu z bazą (LIVE).', { type: 'warning' });
                return;
            }
            copyToClipboard(blik, `Skopiowano numer BLIK: ${blik} 📋`);
        }

        function copySinglePlayerBlik(playerName, dueAmount) {
            const raw = getConfiguredBlikPhone();
            const phone = raw.replace(/\s+/g, '');
            if (!phone) {
                showToast('Numer BLIK załaduje się po połączeniu z bazą (LIVE).', { type: 'warning' });
                return;
            }
            copyToClipboard(phone, `Skopiowano numer BLIK: ${phone} (należność: ${dueAmount.toFixed(2)} zł)`);
        }

        function copyTransferTitle(playerName) {
            const monthLabel = (typeof getMonthDisplayLabel === 'function')
                ? getMonthDisplayLabel(AppState.currentMonth)
                : AppState.currentMonth;
            const title = `Siatka ${playerName} ${monthLabel}`;
            copyToClipboard(title, `Skopiowano tytuł przelewu: "${title}" 📋`);
        }

        function renderMyBillingHero(playersMap) {
            const container = document.getElementById('myBillingCardContainer');
            if (!container) return;

            const phoneDisplay = getConfiguredBlikPhone() || 'Ustaw w bazie';
            const blikButtonHtml = `
                <button type="button" onclick="copyBlikNumber()" title="Kliknij, aby skopiować numer BLIK" class="billing-blik-btn active:scale-95 w-full sm:w-auto justify-center sm:justify-start px-3.5 py-2 sm:py-1.5 rounded-2xl text-xs font-bold transition-all duration-150 flex items-center flex-wrap gap-x-2 gap-y-1 shadow-sm group shrink-0">
                    <span class="billing-blik-label text-[11px] font-black whitespace-nowrap">📲 BLIK:</span>
                    <span class="billing-blik-num font-mono font-black text-xs tracking-wider whitespace-nowrap" id="blikPhoneDisplay">${escapeHtml(phoneDisplay)}</span>
                    <span class="billing-blik-badge text-[10px] px-1.5 py-0.5 rounded-md transition font-bold whitespace-nowrap">Kopiuj</span>
                </button>
            `;

            if (!loggedPlayer) {
                container.innerHTML = `
                    <div class="my-billing-hero-card border rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="text-xl shrink-0">💳</span>
                            <div class="min-w-0">
                                <h4 class="text-xs font-black uppercase tracking-wider billing-hero-title whitespace-normal break-words">Numer BLIK do składek</h4>
                                <p class="text-[11px] billing-hero-desc whitespace-normal break-words">Zaloguj się na profilu, aby sprawdzić swoje indywidualne rozliczenie.</p>
                            </div>
                        </div>
                        ${blikButtonHtml}
                    </div>
                `;
                return;
            }

            const normalizedLoggedPlayer = String(loggedPlayer || '').trim();
            const myInfo = Object.prototype.hasOwnProperty.call(playersMap, normalizedLoggedPlayer)
                ? playersMap[normalizedLoggedPlayer]
                : null;
            if (!myInfo || (myInfo.games === 0 && myInfo.paid === 0)) {
                container.innerHTML = `
                    <div class="my-billing-hero-card border rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="text-xl shrink-0">🏐</span>
                            <div class="min-w-0">
                                <h4 class="text-xs font-black uppercase tracking-wider billing-hero-title whitespace-normal break-words">Twoja składka • ${escapeHtml(loggedPlayer)}</h4>
                                <p class="text-[11px] billing-hero-desc whitespace-normal break-words">Brak udziału w meczach w tym miesiącu (0.00 zł). Do zobaczenia na parkiecie!</p>
                            </div>
                        </div>
                        ${blikButtonHtml}
                    </div>
                `;
                return;
            }

            const due = myInfo.costDue;
            const paid = myInfo.paid;
            const saldo = myInfo.saldo;
            const isPaid = myInfo.isPaid;
            const isOverpaid = myInfo.isOverpaid;
            const missing = myInfo.shortfall;
            const title = `Siatka ${loggedPlayer} ${AppState.currentMonth}`;

            let statusIcon = '💳';
            let statusBadgeHtml = `<span class="billing-badge-unpaid text-[10px] font-black px-2.5 py-1 rounded-full font-mono whitespace-nowrap shrink-0 shadow-sm">Do zapłaty: ${missing.toFixed(2)}&nbsp;zł</span>`;
            let descHtml = '';

            if (isOverpaid) {
                statusIcon = '✨';
                statusBadgeHtml = `<span class="billing-badge-overpaid text-[10px] font-black px-2.5 py-1 rounded-full font-mono whitespace-nowrap shrink-0 shadow-sm">Nadpłata (+${saldo.toFixed(2)}&nbsp;zł)</span>`;
                descHtml = due === 0
                    ? `Wpłacono <strong class="billing-accent-text font-mono font-bold whitespace-nowrap">${paid.toFixed(2)}&nbsp;zł</strong> przy braku należności w tym miesiącu (nadpłata <strong class="billing-overpaid-text font-mono font-bold whitespace-nowrap">+${saldo.toFixed(2)}&nbsp;zł</strong>).`
                    : `Opłacone z nadpłatą: <strong class="billing-accent-text font-mono font-bold whitespace-nowrap">${paid.toFixed(2)}&nbsp;zł</strong> / ${due.toFixed(2)}&nbsp;zł (nadpłata <strong class="billing-overpaid-text font-mono font-bold whitespace-nowrap">+${saldo.toFixed(2)}&nbsp;zł</strong>, ${pluralizeGames(myInfo.games)}).`;
            } else if (isPaid) {
                statusIcon = '🎉';
                statusBadgeHtml = `<span class="billing-badge-paid text-[10px] font-black px-2.5 py-1 rounded-full shadow-sm whitespace-nowrap shrink-0">✓ Uregulowane</span>`;
                descHtml = due === 0
                    ? `Mecze bezpłatne (${pluralizeGames(myInfo.games)}). Zero zaległości!&nbsp;✨`
                    : `Opłacono: <strong class="billing-accent-text font-mono font-bold whitespace-nowrap">${paid.toFixed(2)}&nbsp;zł</strong> (${pluralizeGames(myInfo.games)}). Dzięki!&nbsp;✨`;
            } else {
                descHtml = paid > 0
                    ? `Zagrano: <strong class="billing-strong-text">${pluralizeGames(myInfo.games)}</strong> • Należność: <strong class="billing-strong-text font-mono whitespace-nowrap">${due.toFixed(2)}&nbsp;zł</strong> • Wpłacono: <strong class="billing-accent-text font-mono whitespace-nowrap">${paid.toFixed(2)}&nbsp;zł</strong> • Brak: <strong class="billing-due-text font-mono font-bold whitespace-nowrap">${missing.toFixed(2)}&nbsp;zł</strong>`
                    : `Zagrano: <strong class="billing-strong-text">${pluralizeGames(myInfo.games)}</strong> • Należność: <strong class="billing-due-text font-mono font-bold whitespace-nowrap">${due.toFixed(2)}&nbsp;zł</strong>`;
            }

            container.innerHTML = `
                <div class="my-billing-hero-card border rounded-3xl p-4 shadow-xl space-y-3 transition">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-base shrink-0">${statusIcon}</span>
                            <span class="text-xs font-black uppercase tracking-wider whitespace-normal break-words billing-hero-title">Twoja składka</span>
                        </div>
                        ${statusBadgeHtml}
                    </div>

                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-700/50">
                        <div class="text-xs space-y-2 min-w-0 flex-1">
                            <p class="billing-hero-desc whitespace-normal break-words leading-snug">
                                ${descHtml}
                            </p>
                            <div class="space-y-1 text-[11px] min-w-0">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="billing-sub-label">Tytuł przelewu:</span>
                                    <button type="button" onclick="copyTransferTitle(${toInlineArgument(loggedPlayer)})" class="billing-link-copy hover:underline font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer">
                                        📋 Kopiuj tytuł
                                    </button>
                                </div>
                                <div class="billing-transfer-box font-mono px-2.5 py-1 rounded-lg border font-semibold select-all whitespace-normal break-words">${escapeHtml(title)}</div>
                            </div>
                        </div>

                        ${blikButtonHtml}
                    </div>
                </div>
            `;
        }

        function renderBillingPrevMonthBanner(currentMonth) {
            const bannerEl = document.getElementById('billingPrevMonthBanner');
            if (!bannerEl) return;

            const curCalMonth = findCurrentCalendarMonthKey(AppState);
            const sortedMonths = getSortedMonths(AppState);
            const curIdx = sortedMonths.indexOf(currentMonth);

            // Pokaż skrót tylko na bieżącym miesiącu kalendarzowym, gdy poprzedni miesiąc ma jeszcze nieopłacone składki
            if (!curCalMonth || currentMonth !== curCalMonth || curIdx <= 0) {
                bannerEl.classList.add('hidden');
                bannerEl.innerHTML = '';
                return;
            }

            const prevMonth = sortedMonths[curIdx - 1];
            const prevBilling = calculateMonthlyBilling(prevMonth);
            const prevLabel = getMonthDisplayLabel(prevMonth);

            if (isAdmin && prevBilling.unpaidCount > 0 && prevBilling.totalOutstanding > 0) {
                bannerEl.classList.remove('hidden');
                bannerEl.innerHTML = `
                    <div class="billing-prev-banner border rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 shadow-sm">
                        <div class="flex items-center gap-2 min-w-0 flex-1">
                            <span class="text-sm shrink-0">📌</span>
                            <p class="text-[11px] sm:text-xs font-bold leading-snug whitespace-normal break-words billing-prev-banner-text">
                                <strong class="font-black">${escapeHtml(prevLabel)}:</strong> brak ${prevBilling.totalOutstanding.toFixed(2)}&nbsp;zł (${prevBilling.unpaidCount}&nbsp;os.)
                            </p>
                        </div>
                        <button type="button" onclick="changeMonth(${toInlineArgument(prevMonth)})" class="billing-prev-banner-btn active:scale-95 font-black px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs transition whitespace-nowrap shrink-0 cursor-pointer">
                            Rozlicz ➔
                        </button>
                    </div>
                `;
                return;
            }

            const normalizedLogged = String(loggedPlayer || '').trim();
            const myPrevInfo = normalizedLogged && Object.prototype.hasOwnProperty.call(prevBilling.playersMap, normalizedLogged)
                ? prevBilling.playersMap[normalizedLogged]
                : null;
            if (!isAdmin && myPrevInfo && !myPrevInfo.isPaid && myPrevInfo.shortfall > 0) {
                bannerEl.classList.remove('hidden');
                bannerEl.innerHTML = `
                    <div class="billing-prev-banner border rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 shadow-sm">
                        <div class="flex items-center gap-2 min-w-0 flex-1">
                            <span class="text-sm shrink-0">📌</span>
                            <p class="text-[11px] sm:text-xs font-bold leading-snug whitespace-normal break-words billing-prev-banner-text">
                                Zaległość za <strong class="font-black">${escapeHtml(prevLabel)}</strong>: ${myPrevInfo.shortfall.toFixed(2)}&nbsp;zł
                            </p>
                        </div>
                        <button type="button" onclick="changeMonth(${toInlineArgument(prevMonth)})" class="billing-prev-banner-btn active:scale-95 font-black px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs transition whitespace-nowrap shrink-0 cursor-pointer">
                            Pokaż ➔
                        </button>
                    </div>
                `;
                return;
            }

            bannerEl.classList.add('hidden');
            bannerEl.innerHTML = '';
        }

        function renderBilling(forceListRender = false) {
            renderMonthSelector();
            const currentMonth = AppState.currentMonth;
            renderBillingPrevMonthBanner(currentMonth);
            const {
                playersMap,
                totalHallCost,
                totalPaid,
                totalOutstanding,
                totalOverpaid,
                displayCollected,
                percent,
                allCount,
                unpaidCount,
                paidCount,
                matchesCount
            } = calculateMonthlyBilling(currentMonth);

            const costEl = document.getElementById('monthTotalCost');
            const paidEl = document.getElementById('monthTotalPaid');
            const outEl = document.getElementById('monthTotalOutstanding');
            const overWrapEl = document.getElementById('monthTotalOverpaidWrap');
            const overEl = document.getElementById('monthTotalOverpaid');

            if (costEl) costEl.innerHTML = `${totalHallCost.toFixed(2)}&nbsp;zł`;
            if (paidEl) {
                paidEl.innerHTML = `${displayCollected.toFixed(2)}&nbsp;zł`;
                if (Math.abs(totalPaid - displayCollected) > 0.001) {
                    paidEl.title = totalOverpaid > 0
                        ? `Łączna suma wpłat graczy: ${totalPaid.toFixed(2)} zł (w tym nadpłaty: +${totalOverpaid.toFixed(2)} zł)`
                        : (totalPaid < displayCollected
                            ? `Rzeczywista suma wpłat graczy: ${totalPaid.toFixed(2)} zł (wyrównanie groszy do 100%)`
                            : `Łączna suma wpłat graczy: ${totalPaid.toFixed(2)} zł`);
                } else {
                    paidEl.removeAttribute('title');
                }
            }
            if (outEl) {
                outEl.innerHTML = `${totalOutstanding.toFixed(2)}&nbsp;zł`;
                outEl.classList.toggle('billing-outstanding-zero', totalOutstanding === 0);
            }
            if (overWrapEl && overEl) {
                if (totalOverpaid > 0) {
                    overEl.innerHTML = `+${totalOverpaid.toFixed(2)}&nbsp;zł`;
                    overWrapEl.classList.remove('hidden');
                } else {
                    overWrapEl.classList.add('hidden');
                }
            }

            // Update Progress Bar
            const barEl = document.getElementById('billingProgressBar');
            const percentEl = document.getElementById('billingProgressPercent');
            if (barEl) barEl.style.width = `${percent}%`;
            if (percentEl) percentEl.innerText = `${percent}%`;

            const monthDisplay = (typeof getMonthDisplayLabel === 'function')
                ? getMonthDisplayLabel(currentMonth)
                : currentMonth;
            const headingEl = document.getElementById('billingMonthHeading');
            if (headingEl) {
                headingEl.innerText = `Rozliczenie: ${monthDisplay}`;
            }

            const subEl = document.getElementById('billingMonthSubtitle');
            if (subEl) {
                const matchesInfo = matchesCount > 0
                    ? pluralizeMatches(matchesCount)
                    : 'brak meczów ze składem';
                subEl.innerText = matchesInfo;
            }

            const listSubEl = document.getElementById('billingPlayersListSubtitle');
            if (listSubEl) {
                listSubEl.innerText = `Lista obecnych za ${monthDisplay}.`;
            }

            // Render Personal Card for logged player (contains blikPhoneDisplay)
            renderMyBillingHero(playersMap);

            const blikDisp = document.getElementById('blikPhoneDisplay');
            if (blikDisp) blikDisp.innerText = getConfiguredBlikPhone() || 'Ustaw w bazie';

            const billingAdminRow = document.getElementById('billingAdminActionsRow');
            if (billingAdminRow) {
                if (isAdmin) billingAdminRow.classList.remove('hidden');
                else billingAdminRow.classList.add('hidden');
            }

            // Update Filter buttons UI with counts
            const fAll = document.getElementById('billingFilterAll');
            const fUnpaid = document.getElementById('billingFilterUnpaid');
            const fPaid = document.getElementById('billingFilterPaid');
            const filterBaseClass = "billing-filter-btn py-2 px-1.5 sm:px-2.5 rounded-xl font-bold text-center leading-tight whitespace-normal break-words min-w-0 inline-flex items-center justify-center gap-1 flex-wrap text-[11px] sm:text-xs transition-all duration-150 active:scale-95";

            if (fAll) {
                fAll.innerHTML = `<span>Wszyscy</span> <span class="text-[10px] opacity-85 font-mono">(${allCount})</span>`;
                fAll.className = currentBillingFilter === 'all'
                    ? `${filterBaseClass} billing-filter-all-active shadow-sm`
                    : `${filterBaseClass} billing-filter-inactive`;
            }
            if (fUnpaid) {
                fUnpaid.innerHTML = `<span class="billing-filter-dot billing-filter-dot-unpaid"></span><span>Zaległe</span> <span class="text-[10px] opacity-85 font-mono">(${unpaidCount})</span>`;
                fUnpaid.className = currentBillingFilter === 'unpaid'
                    ? `${filterBaseClass} billing-filter-unpaid-active shadow-sm`
                    : `${filterBaseClass} billing-filter-unpaid-inactive`;
            }
            if (fPaid) {
                fPaid.innerHTML = `<span class="billing-filter-dot billing-filter-dot-paid"></span><span>Opłacone</span> <span class="text-[10px] opacity-85 font-mono">(${paidCount})</span>`;
                fPaid.className = currentBillingFilter === 'paid'
                    ? `${filterBaseClass} billing-filter-paid-active shadow-sm`
                    : `${filterBaseClass} billing-filter-paid-inactive`;
            }

            const listEl = document.getElementById('billingCardsList');
            if (!listEl) return;

            // Ochrona aktywnego <input> przed nadpisaniem podczas re-renderu z Firebase
            const activeEl = document.activeElement;
            if (
                !forceListRender &&
                activeEl &&
                listEl.contains(activeEl) &&
                activeEl.classList.contains('billing-paid-input') &&
                activeEl.dataset.billingMonth === currentMonth
            ) {
                pendingDeferredBillingRender = true;
                return;
            }
            pendingDeferredBillingRender = false;

            // Zapamiętaj aktualnie otwarte <details> z DOM zanim przebudujemy listę
            listEl.querySelectorAll('details[data-billing-player]').forEach(det => {
                const pName = det.dataset.billingPlayer;
                const detMonth = det.dataset.billingMonth || currentMonth;
                if (!pName) return;
                const key = `${detMonth}::${pName}`;
                if (det.open) openBillingDetails.add(key);
                else openBillingDetails.delete(key);
            });

            const query = (document.getElementById('billingSearchInput')?.value || '').toLowerCase().trim();
            const playerNames = Object.keys(playersMap).sort((a, b) => a.localeCompare(b, 'pl'));

            const filtered = playerNames.filter(p => {
                const info = playersMap[p];
                if (currentBillingFilter === 'unpaid' && info.isPaid) return false;
                if (currentBillingFilter === 'paid' && !info.isPaid) return false;
                return p.toLowerCase().includes(query) && (info.games > 0 || info.paid > 0);
            });

            if (filtered.length === 0) {
                let emptyMsg = 'Brak wyników dla wybranych filtrów.';
                if (allCount === 0) {
                    emptyMsg = 'Brak rozliczeń za ten miesiąc — nikt nie był jeszcze obecny.';
                } else if (!query && currentBillingFilter === 'unpaid') {
                    emptyMsg = 'Brak zaległych składek — wszystko opłacone!&nbsp;🎉';
                } else if (!query && currentBillingFilter === 'paid') {
                    emptyMsg = 'Brak opłaconych składek w tym miesiącu.';
                }
                listEl.innerHTML = `<div class="p-6 text-center text-xs billing-meta-text whitespace-normal break-words">${emptyMsg}</div>`;
                return;
            }

            const normalizedLoggedPlayer = String(loggedPlayer || '').trim();
            listEl.innerHTML = filtered.map(p => {
                const info = playersMap[p];
                const due = info.costDue;
                const paid = info.paid;
                const saldo = info.saldo;
                const isPaid = info.isPaid;
                const isOverpaid = info.isOverpaid;
                const missing = info.shortfall;
                const isMe = (p === normalizedLoggedPlayer);
                const isGuest = !AppState.all_players.includes(p);
                const showRow2 = isAdmin;
                const isOpen = openBillingDetails.has(`${currentMonth}::${p}`);
                const isPending = pendingBillingUpdates.has(`${currentMonth}::${p}`);
                const paidFormatted = paid.toFixed(2);

                let pillHtml = '';
                if (isOverpaid) {
                    pillHtml = `<span class="billing-pill-overpaid text-[10px] sm:text-[10.5px] font-extrabold px-2 py-1 rounded-xl inline-flex items-center gap-1 whitespace-nowrap shadow-sm font-mono">
                        <span class="billing-pill-dot w-1.5 h-1.5 rounded-full shrink-0"></span> Nadpłata
                    </span>`;
                } else if (isPaid) {
                    pillHtml = `<span class="billing-pill-paid text-[10px] sm:text-[10.5px] font-extrabold px-2 py-1 rounded-xl inline-flex items-center gap-1 whitespace-nowrap shadow-sm font-mono">
                        <span class="billing-pill-dot w-1.5 h-1.5 rounded-full shrink-0"></span> ${due === 0 ? '0 zł' : 'Opłacone'}
                    </span>`;
                } else if (paid > 0) {
                    pillHtml = `<span class="billing-pill-partial text-[10px] sm:text-[10.5px] font-extrabold px-2 py-1 rounded-xl inline-flex items-center gap-1 whitespace-nowrap shadow-sm font-mono">
                        <span class="billing-pill-dot w-1.5 h-1.5 rounded-full shrink-0"></span> Brak: ${missing.toFixed(2)} zł
                    </span>`;
                } else {
                    pillHtml = `<span class="billing-pill-unpaid text-[10px] sm:text-[10.5px] font-extrabold px-2 py-1 rounded-xl inline-flex items-center gap-1 whitespace-nowrap shadow-sm font-mono">
                        <span class="billing-pill-dot w-1.5 h-1.5 rounded-full shrink-0"></span> ${due.toFixed(2)} zł
                    </span>`;
                }

                const saldoClass = isOverpaid
                    ? 'billing-overpaid-text'
                    : (isPaid ? 'billing-paid-amount' : 'billing-outstanding-amount');
                const paidValClass = isOverpaid
                    ? 'billing-overpaid-text'
                    : (isPaid ? 'billing-paid-amount' : 'billing-balance-val');
                const saldoDisplay = saldo > 0 ? `+${saldo.toFixed(2)} zł` : `${saldo.toFixed(2)} zł`;

                return `
                    <details class="group billing-player-card ${isMe ? 'billing-player-card-me' : ''} rounded-2xl overflow-hidden transition shadow-sm" data-billing-player="${escapeHtml(p)}" data-billing-month="${escapeHtml(currentMonth)}" ontoggle="handleBillingDetailsToggle(this)"${isOpen ? ' open' : ''}>
                        <summary class="billing-card-summary p-2.5 sm:p-3 flex items-center justify-between gap-2 cursor-pointer select-none transition">
                            <!-- Lewa strona: Awatar, Imię, Mecze -->
                            <div class="flex items-center gap-2 sm:gap-2.5 min-w-0">
                                ${getPlayerAvatarHtml(p, 'sm')}
                                <div class="min-w-0">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <span class="font-extrabold text-xs sm:text-sm ${isMe ? 'billing-player-name-me font-black' : 'billing-player-name'} whitespace-normal break-words leading-snug">${formatPlayerNameHtml(p)}</span>
                                        ${isMe ? `<span class="billing-ty-badge text-[9px] font-black px-1.5 py-0.5 rounded-md">TY</span>` : ''}
                                        ${isGuest ? '<span class="billing-guest-badge text-[9px] font-bold px-1.5 py-0.5 rounded-md">Gość</span>' : ''}
                                    </div>
                                    <div class="text-[10.5px] billing-meta-text font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
                                        <span>${pluralizeGames(info.games)}</span>
                                        ${isOverpaid ? `<span class="billing-overpaid-text font-bold">• +${saldo.toFixed(2)} zł</span>` : ''}
                                    </div>
                                </div>
                            </div>

                            <!-- Prawa strona: Czysta pigułka statusu + strzałka -->
                            <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                ${pillHtml}
                                <span class="billing-chevron text-[11px] group-open:rotate-180 transition-transform duration-200">▼</span>
                            </div>
                        </summary>

                        <!-- Szufladka: Szczegóły rozliczenia & Szybkie Akcje Organizatora -->
                        <div class="billing-card-body p-2.5 sm:p-3 pt-0 space-y-2.5">
                            <!-- Bilans finansowy -->
                            <div class="grid grid-cols-3 gap-1 sm:gap-1.5 text-center pt-2">
                                <div class="billing-balance-box rounded-xl px-1.5 py-1.5 sm:p-2 min-w-0">
                                    <span class="billing-balance-label text-[9px] sm:text-[9.5px] leading-tight block font-semibold whitespace-nowrap">Należność</span>
                                    <strong class="billing-balance-val font-mono text-[11px] sm:text-xs font-bold whitespace-nowrap">${due.toFixed(2)} zł</strong>
                                </div>
                                <div class="billing-balance-box rounded-xl px-1.5 py-1.5 sm:p-2 min-w-0">
                                    <span class="billing-balance-label text-[9px] sm:text-[9.5px] leading-tight block font-semibold whitespace-nowrap">Wpłacono</span>
                                    <strong class="${paidValClass} font-mono text-[11px] sm:text-xs font-bold whitespace-nowrap">${paid.toFixed(2)} zł</strong>
                                </div>
                                <div class="billing-balance-box rounded-xl px-1.5 py-1.5 sm:p-2 min-w-0">
                                    <span class="billing-balance-label text-[9px] sm:text-[9.5px] leading-tight block font-semibold whitespace-nowrap">${isOverpaid ? 'Nadpłata' : 'Saldo'}</span>
                                    <strong class="${saldoClass} font-mono text-[11px] sm:text-xs font-bold whitespace-nowrap">${saldoDisplay}</strong>
                                </div>
                            </div>

                            ${showRow2 ? `
                            <!-- Akcje Organizatora -->
                            <div class="pt-1.5 billing-admin-divider flex items-center justify-between gap-2 flex-wrap">
                                <div class="billing-paid-input-wrap flex items-center rounded-xl px-2.5 py-1 text-xs shrink-0">
                                    <span class="billing-balance-label text-[10px] mr-1.5 font-semibold whitespace-nowrap">Wpłata:</span>
                                    <input type="text" inputmode="decimal" autocomplete="off"
                                           value="${paidFormatted}"
                                           data-saved-value="${paidFormatted}"
                                           data-billing-player="${escapeHtml(p)}"
                                           data-billing-month="${escapeHtml(currentMonth)}"
                                           ${isPending ? 'disabled' : ''}
                                           onfocus="this.select()"
                                           onblur="handleBillingInputBlur()"
                                           onkeydown="if (event.key === 'Enter') { event.preventDefault(); this.blur(); } else if (event.key === 'Escape') { this.value = this.dataset.savedValue || '0.00'; this.blur(); }"
                                           onchange="updatePlayerPaidAmount(${toInlineArgument(p)}, this.value, this)"
                                           aria-label="Wpisz kwotę wpłaty dla gracza ${escapeHtml(p)}"
                                           class="billing-paid-input w-20 text-xs font-black text-right font-mono">
                                    <span class="billing-balance-label text-[10px] ml-1 whitespace-nowrap">zł</span>
                                </div>
                                <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                                    ${!isPaid && due > 0 ? `
                                        <button type="button" ${isPending ? 'disabled' : ''} data-billing-month="${escapeHtml(currentMonth)}" onclick="setFullPayment(${toInlineArgument(p)}, this)" class="billing-btn-pay active:scale-95 font-black px-3 py-1.5 rounded-xl text-xs transition-all duration-150 flex items-center gap-1 whitespace-nowrap shrink-0">
                                            <span>✅</span> Opłać
                                        </button>
                                    ` : (paid > 0 ? `
                                        <button type="button" ${isPending ? 'disabled' : ''} data-billing-month="${escapeHtml(currentMonth)}" onclick="updatePlayerPaidAmount(${toInlineArgument(p)}, 0, this)" class="billing-btn-reset font-bold px-2.5 py-1.5 rounded-xl text-xs transition-all duration-150 active:scale-95 flex items-center gap-1 whitespace-nowrap shrink-0" title="Wyzeruj wpłatę">
                                            <span>↩️</span> Wyzeruj
                                        </button>
                                    ` : '')}
                                    <button type="button" onclick="openPlayerCardModal(${toInlineArgument(p)})" class="billing-btn-secondary font-bold px-2.5 py-1.5 rounded-xl text-xs transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0" title="Zobacz profil">
                                        👤 Profil
                                    </button>
                                </div>
                            </div>
                            ` : `
                            <div class="pt-1 flex items-center justify-end">
                                <button type="button" onclick="openPlayerCardModal(${toInlineArgument(p)})" class="billing-profile-link text-[11px] font-bold transition flex items-center gap-1 whitespace-nowrap">
                                    <span>👤 Profil gracza ➔</span>
                                </button>
                            </div>
                            `}
                        </div>
                    </details>
                `;
            }).join('');
        }

        function updatePlayerPaidAmount(pName, amountStr, controlEl = null, opts = null) {
            if (!isAdmin) {
                showToast("Tylko Organizator może edytować wpłaty! 🔒");
                renderBilling(true);
                return;
            }
            const playerName = String(pName ?? '').trim();
            if (!playerName) {
                if (controlEl && controlEl.tagName === 'INPUT') {
                    controlEl.value = controlEl.dataset.savedValue || '0.00';
                }
                return;
            }
            const targetMonth = (opts && opts.targetMonth)
                || (controlEl && controlEl.dataset && controlEl.dataset.billingMonth)
                || AppState.currentMonth;
            const currentBilling = calculateMonthlyBilling(targetMonth);
            const prevPaid = Object.prototype.hasOwnProperty.call(currentBilling.playersMap, playerName)
                ? currentBilling.playersMap[playerName].paid
                : 0;

            const val = parseMoneyInput(amountStr);
            if (val === null) {
                showToast("Wpisz poprawną, nieujemną kwotę (np. 20.83 lub 20,83).");
                if (controlEl && controlEl.tagName === 'INPUT') {
                    controlEl.value = prevPaid.toFixed(2);
                    controlEl.dataset.savedValue = prevPaid.toFixed(2);
                }
                return;
            }

            const isResetButton = Boolean(
                (opts && opts.isResetButton) ||
                (controlEl && (controlEl.tagName === 'BUTTON' || controlEl.classList?.contains('billing-btn-reset')))
            );

            const lockKey = `${targetMonth}::${playerName}`;
            if (pendingBillingUpdates.has(lockKey)) {
                if (isResetButton) {
                    queuedBillingActions.set(lockKey, {
                        type: 'amount',
                        playerName,
                        amountStr: val,
                        targetMonth,
                        isResetButton: true
                    });
                    showToast("Zapisuję poprzednią zmianę — za chwilę wyzeruję wpłatę… ⏳");
                } else {
                    if (controlEl && controlEl.tagName === 'INPUT') {
                        controlEl.value = prevPaid.toFixed(2);
                        controlEl.dataset.savedValue = prevPaid.toFixed(2);
                    }
                    showToast("Trwa zapis poprzedniej kwoty — spróbuj ponownie za sekundę. ⏳");
                }
                return;
            }

            const needsMigration = billingEntryNeedsMigration(AppState.months?.[targetMonth]?.rozliczenia, playerName);
            if (val === prevPaid && !isResetButton && !needsMigration) {
                if (controlEl && controlEl.tagName === 'INPUT') {
                    controlEl.value = val.toFixed(2);
                    controlEl.dataset.savedValue = val.toFixed(2);
                }
                return;
            }

            pendingBillingUpdates.add(lockKey);
            if (controlEl) controlEl.disabled = true;

            atomicStateTransaction((state) => {
                const mData = state.months?.[targetMonth];
                if (!mData) return false;
                if (!mData.rozliczenia || typeof mData.rozliczenia !== 'object' || Array.isArray(mData.rozliczenia)) mData.rozliczenia = {};
                setBillingPaidEntry(mData.rozliczenia, playerName, val);
                return state;
            }, (success, err) => {
                pendingBillingUpdates.delete(lockKey);
                const hasQueuedNext = queuedBillingActions.has(lockKey);
                if (!success) {
                    if (controlEl) {
                        controlEl.disabled = false;
                        if (controlEl.tagName === 'INPUT') {
                            controlEl.value = prevPaid.toFixed(2);
                            controlEl.dataset.savedValue = prevPaid.toFixed(2);
                        }
                    }
                    if (!err && !hasQueuedNext) showToast("Dane rozliczenia zmieniły się — odświeżono widok.");
                    renderBilling();
                    flushQueuedBillingAction(lockKey);
                    return;
                }
                if (controlEl) {
                    controlEl.disabled = false;
                    if (controlEl.tagName === 'INPUT') {
                        controlEl.value = val.toFixed(2);
                        controlEl.dataset.savedValue = val.toFixed(2);
                    }
                }
                renderBilling();
                if (currentActiveTab === 'profile') renderProfileTab();
                if (!hasQueuedNext) {
                    const toastMonth = (typeof getMonthDisplayLabel === 'function')
                        ? getMonthDisplayLabel(targetMonth)
                        : targetMonth;
                    showToast(val === 0
                        ? `Wyzerowano wpłatę: ${playerName} (${toastMonth})`
                        : `Zapisano ${val.toFixed(2)} zł: ${playerName} (${toastMonth})`);
                }
                flushQueuedBillingAction(lockKey);
            });
        }

        function setFullPayment(pName, btnEl = null, targetMonthOverride = null) {
            if (!isAdmin) {
                showToast("Tylko Organizator może zatwierdzać wpłaty! 🔒");
                return;
            }
            const playerName = String(pName ?? '').trim();
            if (!playerName) return;
            const targetMonth = targetMonthOverride
                || (btnEl && btnEl.dataset && btnEl.dataset.billingMonth)
                || AppState.currentMonth;
            const lockKey = `${targetMonth}::${playerName}`;
            if (pendingBillingUpdates.has(lockKey)) {
                queuedBillingActions.set(lockKey, {
                    type: 'full',
                    playerName,
                    targetMonth
                });
                showToast("Zapisuję poprzednią kwotę — za chwilę oznaczę jako opłacone… ⏳");
                return;
            }

            pendingBillingUpdates.add(lockKey);
            if (btnEl) btnEl.disabled = true;

            let committedVal = 0;
            atomicStateTransaction((state) => {
                const mData = state.months?.[targetMonth];
                if (!mData) return false;
                const freshBilling = calculateMonthlyBilling(targetMonth, state);
                const freshInfo = Object.prototype.hasOwnProperty.call(freshBilling.playersMap, playerName)
                    ? freshBilling.playersMap[playerName]
                    : null;
                if (!freshInfo || !Number.isFinite(freshInfo.costDue) || freshInfo.costDue <= 0 || freshInfo.isPaid) {
                    return false;
                }
                committedVal = roundMoney(Math.max(0, freshInfo.costDue));
                if (!mData.rozliczenia || typeof mData.rozliczenia !== 'object' || Array.isArray(mData.rozliczenia)) mData.rozliczenia = {};
                setBillingPaidEntry(mData.rozliczenia, playerName, committedVal);
                return state;
            }, (success, err) => {
                pendingBillingUpdates.delete(lockKey);
                const hasQueuedNext = queuedBillingActions.has(lockKey);
                if (!success) {
                    if (btnEl) btnEl.disabled = false;
                    if (!err && !hasQueuedNext) showToast("Dane rozliczenia zmieniły się — odświeżono widok.");
                    renderBilling();
                    flushQueuedBillingAction(lockKey);
                    return;
                }
                if (btnEl) btnEl.disabled = false;
                renderBilling();
                if (currentActiveTab === 'profile') renderProfileTab();
                if (!hasQueuedNext) {
                    const toastMonth = (typeof getMonthDisplayLabel === 'function')
                        ? getMonthDisplayLabel(targetMonth)
                        : targetMonth;
                    showToast(`Opłacono ${committedVal.toFixed(2)} zł: ${playerName} (${toastMonth}) ✅`);
                }
                flushQueuedBillingAction(lockKey);
            });
        }

        function copyDebtorsListMessage() {
            const billingData = calculateMonthlyBilling(AppState.currentMonth);
            if (billingData.allCount === 0) {
                showToast("Brak rozliczeń za ten miesiąc — nikt nie był jeszcze obecny.");
                return;
            }
            const debtors = [];

            Object.keys(billingData.playersMap).forEach(p => {
                const info = billingData.playersMap[p];
                if (info && !info.isPaid && info.shortfall > 0) {
                    debtors.push({ name: p, due: info.shortfall });
                }
            });

            if (debtors.length === 0) {
                showToast("Wszystkie składki na ten miesiąc są w 100% opłacone! 🎉");
                return;
            }

            debtors.sort((a, b) => b.due - a.due || a.name.localeCompare(b.name, 'pl'));

            const monthLabel = (typeof getMonthDisplayLabel === 'function')
                ? getMonthDisplayLabel(AppState.currentMonth)
                : AppState.currentMonth;
            const blikPhone = getConfiguredBlikPhone() || '(brak numeru BLIK w ustawieniach)';
            const msg = `Składki za halę – ${monthLabel} 🏐\n\n` +
                        debtors.map(d => `• ${d.name} – ${d.due.toFixed(2)} zł`).join('\n') +
                        `\n\nBLIK: ${blikPhone}\n` +
                        `Tytuł: Siatka [Imię Nazwisko] ${monthLabel}`;

            copyToClipboard(msg, "Skopiowano listę do opłacenia 📋");
        }

