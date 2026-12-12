export function formatMoney(amount, currency) {
    const major = amount / 100;
    try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(major);
    }
    catch {
        return `${major.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${currency}`;
    }
}
