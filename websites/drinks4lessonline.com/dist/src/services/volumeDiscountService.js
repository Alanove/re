"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseTiers = parseTiers;
exports.unitPriceAfterDiscount = unitPriceAfterDiscount;
exports.hasVolumeTiers = hasVolumeTiers;
function roundMoney(value) {
    return Math.round(value * 100) / 100;
}
function parseTiers(raw) {
    if (raw === null || raw === undefined || raw === '') {
        return [];
    }
    let data = raw;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed) {
            return [];
        }
        try {
            data = JSON.parse(trimmed);
        }
        catch {
            return [];
        }
    }
    if (!Array.isArray(data)) {
        return [];
    }
    const tiers = [];
    for (const entry of data) {
        if (!entry || typeof entry !== 'object') {
            continue;
        }
        const from = Number(entry.from);
        const toRaw = entry.to;
        const to = toRaw === null || toRaw === undefined ? null : Number(toRaw);
        const type = entry.type;
        const value = Number(entry.value);
        if (!Number.isFinite(from) || from < 1) {
            continue;
        }
        if (type !== 'percent' && type !== 'amount') {
            continue;
        }
        if (!Number.isFinite(value) || value < 0) {
            continue;
        }
        if (to !== null && (!Number.isFinite(to) || to < from)) {
            continue;
        }
        tiers.push({
            from,
            to,
            type,
            value
        });
    }
    return tiers.sort((a, b) => a.from - b.from);
}
function tierMatchesQuantity(qty, tier) {
    if (qty < tier.from) {
        return false;
    }
    if (tier.to !== null && qty > tier.to) {
        return false;
    }
    return true;
}
function unitPriceAfterDiscount(listPrice, qty, tiers) {
    const list = roundMoney(Number(listPrice) || 0);
    const quantity = Math.max(0, Math.floor(Number(qty) || 0));
    const tier = tiers.find((t) => tierMatchesQuantity(quantity, t));
    if (!tier || quantity < 1) {
        return {
            listPrice: list,
            unitPrice: list,
            unitDiscount: 0,
            discountPercent: 0
        };
    }
    let unitPrice = list;
    if (tier.type === 'percent') {
        unitPrice = list * (1 - tier.value / 100);
    }
    else {
        unitPrice = list - tier.value;
    }
    unitPrice = Math.max(0, roundMoney(unitPrice));
    const unitDiscount = roundMoney(Math.max(0, list - unitPrice));
    const discountPercent = tier.type === 'percent'
        ? roundMoney(tier.value)
        : (list > 0 ? roundMoney((unitDiscount / list) * 100) : 0);
    return {
        listPrice: list,
        unitPrice,
        unitDiscount,
        discountPercent
    };
}
function hasVolumeTiers(raw) {
    return parseTiers(raw).length > 0;
}
//# sourceMappingURL=volumeDiscountService.js.map