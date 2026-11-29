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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path = __importStar(require("path"));
const nodeEnv = process.env.NODE_ENV || 'development';
dotenv_1.default.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`), override: true });
dotenv_1.default.config({ path: path.resolve(process.cwd(), '.env') });
const database_1 = require("../config/database");
const brainsSyncService_1 = require("../services/brainsSyncService");
const brainsSyncControl_1 = require("../services/brainsSyncControl");
async function main() {
    const manual = process.argv.includes('--now');
    if (!manual) {
        const schedule = await (0, brainsSyncControl_1.readBrainsSchedule)();
        const now = (0, brainsSyncControl_1.beirutParts)();
        const due = schedule.enabled && now.hour === schedule.hour && !(0, brainsSyncControl_1.alreadyRanToday)((0, brainsSyncControl_1.readBrainsStatus)(), now.day);
        if (!due) {
            await database_1.db.close();
            process.exit(0);
        }
    }
    if (!(0, brainsSyncControl_1.acquireBrainsLock)()) {
        console.error('Brains sync is already running');
        await database_1.db.close();
        process.exit(0);
    }
    try {
        await (0, brainsSyncService_1.syncBrainsStock)();
        const tail = (0, brainsSyncControl_1.readBrainsLogTail)(800);
        const updatedMatch = tail.match(/API END updated (\d+)/);
        (0, brainsSyncControl_1.writeBrainsStatus)({
            finishedAt: new Date().toISOString(),
            ok: true,
            updated: updatedMatch ? Number(updatedMatch[1]) : 0,
            message: updatedMatch ? updatedMatch[0] : 'Finished'
        });
        await database_1.db.close();
        process.exit(0);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Sync failed';
        (0, brainsSyncControl_1.writeBrainsStatus)({
            finishedAt: new Date().toISOString(),
            ok: false,
            updated: 0,
            message
        });
        console.error(error);
        await database_1.db.close();
        process.exit(1);
    }
    finally {
        (0, brainsSyncControl_1.releaseBrainsLock)();
    }
}
main().catch(async (error) => {
    console.error(error);
    try {
        await database_1.db.close();
    }
    catch {
    }
    process.exit(1);
});
//# sourceMappingURL=sync-brains-stock.js.map