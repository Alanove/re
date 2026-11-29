"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.BRAINS_LOG_PATH = exports.BRAINS_STATUS_PATH = exports.BRAINS_LOCK_PATH = exports.BRAINS_LOG_DIR = void 0;
exports.beirutParts = beirutParts;
exports.brainsLockHeld = brainsLockHeld;
exports.acquireBrainsLock = acquireBrainsLock;
exports.releaseBrainsLock = releaseBrainsLock;
exports.readBrainsSchedule = readBrainsSchedule;
exports.saveBrainsSchedule = saveBrainsSchedule;
exports.readBrainsStatus = readBrainsStatus;
exports.writeBrainsStatus = writeBrainsStatus;
exports.readBrainsLogTail = readBrainsLogTail;
exports.readBrainsLogLines = readBrainsLogLines;
exports.alreadyRanToday = alreadyRanToday;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const database_1 = require("../config/database");
exports.BRAINS_LOG_DIR = path.resolve(process.cwd(), 'logs');
exports.BRAINS_LOCK_PATH = path.join(exports.BRAINS_LOG_DIR, 'brains-sync.lock');
exports.BRAINS_STATUS_PATH = path.join(exports.BRAINS_LOG_DIR, 'brains-sync-status.json');
exports.BRAINS_LOG_PATH = path.join(exports.BRAINS_LOG_DIR, 'brains-sync.log');
function beirutParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Beirut',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(date);
    const read = (type) => parts.find((part) => part.type === type)?.value || '';
    const hour = Number(read('hour'));
    return {
        hour: Number.isFinite(hour) ? hour % 24 : 0,
        day: `${read('year')}-${read('month')}-${read('day')}`
    };
}
function pidAlive(pid) {
    if (!Number.isFinite(pid) || pid <= 0)
        return false;
    try {
        process.kill(pid, 0);
        return true;
    }
    catch {
        return false;
    }
}
function brainsLockHeld() {
    if (!fs.existsSync(exports.BRAINS_LOCK_PATH))
        return false;
    const pid = Number(fs.readFileSync(exports.BRAINS_LOCK_PATH, 'utf8'));
    if (pidAlive(pid))
        return true;
    try {
        fs.unlinkSync(exports.BRAINS_LOCK_PATH);
    }
    catch {
        return true;
    }
    return false;
}
function acquireBrainsLock() {
    fs.mkdirSync(exports.BRAINS_LOG_DIR, { recursive: true });
    if (brainsLockHeld())
        return false;
    try {
        const fd = fs.openSync(exports.BRAINS_LOCK_PATH, 'wx');
        fs.writeFileSync(fd, String(process.pid));
        fs.closeSync(fd);
        return true;
    }
    catch {
        return false;
    }
}
function releaseBrainsLock() {
    try {
        fs.unlinkSync(exports.BRAINS_LOCK_PATH);
    }
    catch {
    }
}
async function readBrainsSchedule() {
    const [rows] = await database_1.db.query(`SELECT setting_key, setting_value FROM site_settings
     WHERE setting_key IN ('ecommerce_brains_sync_enabled', 'ecommerce_brains_sync_hour')`);
    let enabled = true;
    let hour = 10;
    for (const row of rows) {
        if (row.setting_key === 'ecommerce_brains_sync_enabled') {
            enabled = row.setting_value !== '0' && row.setting_value !== 'false';
        }
        if (row.setting_key === 'ecommerce_brains_sync_hour') {
            const parsed = Number(row.setting_value);
            if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 23)
                hour = parsed;
        }
    }
    return { enabled, hour };
}
async function saveBrainsSchedule(schedule) {
    const pairs = [
        ['ecommerce_brains_sync_enabled', schedule.enabled ? '1' : '0'],
        ['ecommerce_brains_sync_hour', String(schedule.hour)]
    ];
    for (const [key, value] of pairs) {
        await database_1.db.query(`INSERT INTO site_settings (setting_key, setting_value, updated_at)
       VALUES (?, ?, NOW())
       ON DUPLICATE KEY UPDATE setting_value = ?, updated_at = NOW()`, [key, value, value]);
    }
}
function readBrainsStatus() {
    try {
        const parsed = JSON.parse(fs.readFileSync(exports.BRAINS_STATUS_PATH, 'utf8'));
        if (!parsed || typeof parsed.finishedAt !== 'string')
            return null;
        return parsed;
    }
    catch {
        return null;
    }
}
function writeBrainsStatus(status) {
    fs.mkdirSync(exports.BRAINS_LOG_DIR, { recursive: true });
    fs.writeFileSync(exports.BRAINS_STATUS_PATH, `${JSON.stringify(status)}\n`);
}
function readBrainsLogChunk(maxBytes) {
    const stat = fs.statSync(exports.BRAINS_LOG_PATH);
    const start = Math.max(0, stat.size - maxBytes);
    const fd = fs.openSync(exports.BRAINS_LOG_PATH, 'r');
    try {
        const length = stat.size - start;
        const buffer = Buffer.alloc(length);
        fs.readSync(fd, buffer, 0, length, start);
        const text = buffer.toString('utf8');
        const cut = text.indexOf('\n');
        return start > 0 && cut >= 0 ? text.slice(cut + 1) : text;
    }
    finally {
        fs.closeSync(fd);
    }
}
function readBrainsLogTail(maxBytes = 4000) {
    try {
        return readBrainsLogChunk(maxBytes);
    }
    catch {
        return '';
    }
}
function readBrainsLogLines(maxLines = 500) {
    try {
        const cappedLines = Math.max(1, Math.min(maxLines, 500));
        const text = readBrainsLogChunk(Math.min(1024 * 1024, cappedLines * 2048));
        const lines = text.split(/\r?\n/).filter((line, index, all) => line.length > 0 || index < all.length - 1);
        if (lines.length <= cappedLines)
            return lines.join('\n');
        return lines.slice(-cappedLines).join('\n');
    }
    catch {
        return '';
    }
}
function alreadyRanToday(status, day) {
    if (!status?.ok)
        return false;
    const finished = new Date(status.finishedAt);
    if (Number.isNaN(finished.getTime()))
        return false;
    return beirutParts(finished).day === day;
}
//# sourceMappingURL=brainsSyncControl.js.map