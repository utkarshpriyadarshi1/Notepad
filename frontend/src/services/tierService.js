import tiersConfig from '../../../tiers.config.json';

const STORAGE_KEY = 'notepad_active_tier';

export function getAllTiers() {
    return tiersConfig.tiers;
}

export function getCurrencySymbol() {
    return tiersConfig.currencySymbol || '$';
}

export function getTierById(tierId) {
    return tiersConfig.tiers.find(t => t.id === tierId) || tiersConfig.tiers[0];
}

export function readStoredTierId() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored && tiersConfig.tiers.some(t => t.id === stored)) {
            return stored;
        }
    } catch {
        // Ignore storage error
    }
    return tiersConfig.defaultTier || 'freemium';
}

export async function fetchActiveTier(ipcRenderer = null) {
    if (ipcRenderer) {
        try {
            const payload = await ipcRenderer.invoke('get-tier-info');
            if (payload?.activeTierId) {
                localStorage.setItem(STORAGE_KEY, payload.activeTierId);
                return payload.activeTierId;
            }
        } catch {
            // Fall through
        }
    } else {
        try {
            const res = await fetch('/api/tiers');
            if (res.ok) {
                const payload = await res.json();
                if (payload?.activeTierId) {
                    localStorage.setItem(STORAGE_KEY, payload.activeTierId);
                    return payload.activeTierId;
                }
            }
        } catch {
            // Offline or static SPA mode without backend API
        }
    }
    return readStoredTierId();
}

export async function updateActiveTier(tierId, ipcRenderer = null) {
    const tier = getTierById(tierId);
    try {
        localStorage.setItem(STORAGE_KEY, tier.id);
    } catch {
        // Ignore storage errors
    }

    if (ipcRenderer) {
        try {
            await ipcRenderer.invoke('set-active-tier', tier.id);
        } catch (err) {
            console.warn('Failed to persist active tier via IPC:', err);
        }
    } else {
        try {
            await fetch('/api/tiers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tierId: tier.id })
            });
        } catch {
            // Ignore when running purely static
        }
    }
    return tier;
}

export function getTierUsage(tier, { noteCount = 0, folderCount = 0 } = {}) {
    const maxNotes = tier.limits?.maxNotes ?? -1;
    const maxFolders = tier.limits?.maxFolders ?? -1;
    return {
        noteCount,
        maxNotes,
        notesPct: maxNotes > 0 ? Math.min(100, Math.round((noteCount / maxNotes) * 100)) : 0,
        folderCount,
        maxFolders,
        foldersPct: maxFolders > 0 ? Math.min(100, Math.round((folderCount / maxFolders) * 100)) : 0
    };
}
