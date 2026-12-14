export const ROLES = ["OWNER", "ADULT", "CHILD"];
export function isAdultRole(role) {
    return role === "OWNER" || role === "ADULT";
}
export function canManageInvites(role) {
    return role === "OWNER";
}
export function canAccessWork(role) {
    return isAdultRole(role);
}
export function canAccessPlan(role) {
    return isAdultRole(role);
}
export function canAccessSavings(role) {
    return isAdultRole(role);
}
export function canAccessReports(role) {
    return isAdultRole(role);
}
export function canAddIncome(role) {
    return isAdultRole(role);
}
export function canManageDebts(role) {
    return isAdultRole(role);
}
