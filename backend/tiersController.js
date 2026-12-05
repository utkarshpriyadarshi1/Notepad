/* eslint-env node */
const fs = require('fs');
const path = require('path');
const os = require('os');
const tiersConfig = require('../tiers.config.json');
const appConfig = require('../app.config.json');

let memoryTierOverride = null;

function getConfigPath(app = null) {
    const dir = app ? app.getPath('userData') : (process.env.NOTEPAD_DATA_DIR || os.tmpdir());
    return path.join(dir, 'global.config.json');
}

function readActiveTierId(app = null) {
    if (memoryTierOverride) return memoryTierOverride;
    try {
        const cfgPath = getConfigPath(app);
        if (fs.existsSync(cfgPath)) {
            const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
            if (parsed && parsed.activeTier && tiersConfig.tiers.some(t => t.id === parsed.activeTier)) {
                return parsed.activeTier;
            }
        }
    } catch {
        // Ignore read error and fall back to default
    }
    return process.env.NOTEPAD_TIER || appConfig.defaultTier || tiersConfig.defaultTier || 'freemium';
}

function writeActiveTierId(tierId, app = null) {
    const valid = tiersConfig.tiers.find(t => t.id === tierId);
    if (!valid) {
        return { ok: false, error: `Invalid tier '${tierId}'. Expected one of: ${tiersConfig.tiers.map(t => t.id).join(', ')}` };
    }

    memoryTierOverride = tierId;
    try {
        const cfgPath = getConfigPath(app);
        const dir = path.dirname(cfgPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        let data = {};
        if (fs.existsSync(cfgPath)) {
            data = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
        }
        data.activeTier = tierId;
        data.tierUpdatedAt = new Date().toISOString();
        fs.writeFileSync(cfgPath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
        // Still keep in-memory override for read-only/serverless environments
        console.warn('Could not persist tier to disk (using runtime state):', err.message);
    }
    return { ok: true, activeTier: tierId, tier: valid };
}

function getTiersPayload(app = null) {
    const activeTierId = readActiveTierId(app);
    const activeTier = tiersConfig.tiers.find(t => t.id === activeTierId) || tiersConfig.tiers[0];
    return {
        currency: tiersConfig.currency,
        currencySymbol: tiersConfig.currencySymbol,
        activeTierId: activeTier.id,
        activeTier,
        tiers: tiersConfig.tiers
    };
}

function setupTierHandlers(ipcMain, app) {
    ipcMain.handle('get-tier-info', async () => {
        return getTiersPayload(app);
    });

    ipcMain.handle('set-active-tier', async (event, tierId) => {
        const result = writeActiveTierId(tierId, app);
        return { ...result, ...getTiersPayload(app) };
    });
}

module.exports = {
    getTiersPayload,
    writeActiveTierId,
    readActiveTierId,
    setupTierHandlers
};
