import { useState, useEffect, useCallback } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faHeartPulse,
    faRotate,
    faMicrochip,
    faMemory,
    faDatabase,
    faClock,
    faCheckCircle,
    faTriangleExclamation,
    faCircleXmark,
    faServer,
    faChartLine
} from '@fortawesome/free-solid-svg-icons';

function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${units[i]}`;
}

function formatDuration(sec) {
    if (!sec || sec < 0) return '0s';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
}

function queryTableCounts(db) {
    const tables = [
        { key: 'sticky_folders', label: 'Folders' },
        { key: 'sticky_notes', label: 'Notes' },
        { key: 'task_items', label: 'Tasks' },
        { key: 'events_log', label: 'Events' },
        { key: 'expense_log', label: 'Expenses' },
        { key: 'vcs_commits', label: 'VCS Snapshots' }
    ];
    if (!db) return tables.map(t => ({ ...t, count: 0 }));

    return tables.map(t => {
        try {
            const res = db.exec(`SELECT COUNT(*) FROM ${t.key}`);
            const count = res?.[0]?.values?.[0]?.[0] ?? 0;
            return { ...t, count };
        } catch {
            return { ...t, count: 0 };
        }
    });
}

export default function HealthDashboardTab({ db, ipcRenderer, serviceStatus }) {
    const [metrics, setMetrics] = useState(null);
    const [dbTelemetry, setDbTelemetry] = useState({ latencyMs: 0, tables: [] });
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [autoRefresh, setAutoRefresh] = useState(true);

    const collectClientFallbackMetrics = useCallback((latencyMs) => {
        const jsHeap = performance?.memory || null;
        const heapUsed = jsHeap ? jsHeap.usedJSHeapSize : 0;
        const heapTotal = jsHeap ? jsHeap.totalJSHeapSize : 0;
        const heapLimit = jsHeap ? jsHeap.jsHeapSizeLimit : 0;
        const heapPct = heapLimit > 0 ? Math.round((heapUsed / heapLimit) * 1000) / 10 : 0;

        let localStorageBytes = 0;
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i) || '';
                const v = localStorage.getItem(k) || '';
                localStorageBytes += (k.length + v.length) * 2;
            }
        } catch {
            localStorageBytes = 0;
        }

        const checks = [
            {
                id: 'sqlite',
                name: 'SQLite WASM Engine',
                status: db ? 'HEALTHY' : 'UNHEALTHY',
                detail: db ? `Responsive (${latencyMs}ms query ping)` : 'Database instance not initialized',
                latencyMs
            },
            {
                id: 'browserStorage',
                name: 'Browser LocalStorage',
                status: 'HEALTHY',
                detail: `${formatBytes(localStorageBytes)} allocated`,
                latencyMs: 0
            },
            {
                id: 'syncEngine',
                name: 'Background Sync Worker',
                status: serviceStatus === 'RUNNING' ? 'HEALTHY' : 'IDLE',
                detail: serviceStatus || 'Browser standalone mode',
                latencyMs: 0
            }
        ];

        return {
            status: db ? 'HEALTHY' : 'DEGRADED',
            timestamp: new Date().toISOString(),
            app: {
                name: 'Notepad',
                version: '1.0.4',
                deploymentMode: 'web-browser',
                nodeVersion: 'Browser Runtime',
                uptimeSeconds: Math.round(performance.now() / 1000)
            },
            system: {
                platform: navigator.platform || 'Web',
                arch: 'wasm',
                cpuCount: navigator.hardwareConcurrency || 1,
                usedMemPercent: heapPct
            },
            process: {
                rssBytes: heapTotal,
                heapUsedBytes: heapUsed,
                heapLimitBytes: heapLimit,
                heapUsedPercent: heapPct,
                openWindows: 1
            },
            storage: {
                dbSizeBytes: localStorageBytes,
                logSizeBytes: 0,
                webCacheBytes: 0
            },
            logs: { total: 0, info: 0, warn: 0, error: 0, critical: 0 },
            workerStatus: serviceStatus || 'STOPPED',
            checks
        };
    }, [db, serviceStatus]);

    const refreshHealth = useCallback(async () => {
        setLoading(true);
        const pingStart = performance.now();
        if (db) {
            try {
                db.exec('SELECT 1');
            } catch {
                // Ignore query ping failure
            }
        }
        const dbLatencyMs = Math.max(0, Math.round((performance.now() - pingStart) * 10) / 10);
        const tables = queryTableCounts(db);
        setDbTelemetry({ latencyMs: dbLatencyMs, tables });

        let nextMetrics = null;
        if (ipcRenderer) {
            try {
                nextMetrics = await ipcRenderer.invoke('get-health-metrics');
            } catch (err) {
                console.error('Failed to collect Electron health metrics:', err);
            }
        } else {
            try {
                const res = await fetch('/api/health');
                if (res.ok) {
                    nextMetrics = await res.json();
                }
            } catch {
                // Static web fallback
            }
        }

        if (!nextMetrics) {
            nextMetrics = collectClientFallbackMetrics(dbLatencyMs);
        }

        setMetrics(nextMetrics);
        setHistory(prev => [
            ...prev.slice(-11),
            {
                time: new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
                heapMb: Math.round((nextMetrics.process?.heapUsedBytes || 0) / 1024 / 1024),
                latencyMs: dbLatencyMs
            }
        ]);
        setLoading(false);
    }, [db, ipcRenderer, collectClientFallbackMetrics]);

    useEffect(() => {
        refreshHealth();
    }, [refreshHealth]);

    useEffect(() => {
        if (!autoRefresh) return undefined;
        const timer = setInterval(refreshHealth, 5000);
        return () => clearInterval(timer);
    }, [autoRefresh, refreshHealth]);

    const status = metrics?.status || 'HEALTHY';
    const statusBadgeClass =
        status === 'HEALTHY'
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
            : status === 'DEGRADED'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';

    const StatusIcon = status === 'HEALTHY' ? faCheckCircle : status === 'DEGRADED' ? faTriangleExclamation : faCircleXmark;
    const maxHeapSample = Math.max(1, ...history.map(h => h.heapMb || 1));

    return (
        <div className="flex-1 flex flex-col overflow-y-auto text-xs select-none p-4 space-y-4 scrollbar-none bg-slate-50/30 dark:bg-slate-950/20">
            {/* Top Status Banner */}
            <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg ${statusBadgeClass}`}>
                        <FontAwesomeIcon icon={faHeartPulse} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                                Application Health Dashboard
                            </h3>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border inline-flex items-center gap-1 ${statusBadgeClass}`}>
                                <FontAwesomeIcon icon={StatusIcon} />
                                {status}
                            </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Mode: <span className="font-mono font-bold">{metrics?.app?.deploymentMode || 'detecting'}</span> · Last sample:{' '}
                            {metrics?.timestamp ? new Date(metrics.timestamp).toLocaleTimeString() : '—'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 px-2.5 py-1.5 rounded-lg border border-black/5 dark:border-white/10 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={autoRefresh}
                            onChange={(e) => setAutoRefresh(e.target.checked)}
                            className="rounded text-indigo-600 w-3 h-3 cursor-pointer"
                        />
                        Live (5s)
                    </label>
                    <button
                        onClick={refreshHealth}
                        disabled={loading}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
                    >
                        <FontAwesomeIcon icon={faRotate} className={loading ? 'animate-spin' : ''} />
                        Run Health Check
                    </button>
                </div>
            </div>

            {/* Primary KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-3 shadow-sm">
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>Heap / RSS Memory</span>
                        <FontAwesomeIcon icon={faMemory} className="text-indigo-500" />
                    </div>
                    <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                        {formatBytes(metrics?.process?.heapUsedBytes)} / {formatBytes(metrics?.process?.rssBytes)}
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                        <div
                            className="h-full bg-indigo-500 transition-all duration-300"
                            style={{ width: `${Math.min(100, metrics?.process?.heapUsedPercent || 0)}%` }}
                        />
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-3 shadow-sm">
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>System RAM &amp; CPU</span>
                        <FontAwesomeIcon icon={faMicrochip} className="text-sky-500" />
                    </div>
                    <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                        {metrics?.system?.usedMemPercent ?? 0}% RAM · {metrics?.system?.cpuCount ?? 1} Cores
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {metrics?.system?.platform} ({metrics?.system?.arch})
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-3 shadow-sm">
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>Uptime &amp; Windows</span>
                        <FontAwesomeIcon icon={faClock} className="text-emerald-500" />
                    </div>
                    <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                        {formatDuration(metrics?.app?.uptimeSeconds)}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        Active Windows: {metrics?.process?.openWindows ?? 1} · Worker: {metrics?.workerStatus || 'STOPPED'}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-3 shadow-sm">
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>SQLite &amp; Latency</span>
                        <FontAwesomeIcon icon={faDatabase} className="text-amber-500" />
                    </div>
                    <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                        {dbTelemetry.latencyMs} ms · {formatBytes(metrics?.storage?.dbSizeBytes)}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        Errors: {metrics?.logs?.error ?? 0} · Critical: {metrics?.logs?.critical ?? 0}
                    </div>
                </div>
            </div>

            {/* Rolling Telemetry Trend + SQLite Record Counts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-4 shadow-sm space-y-3">
                    <h4 className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 border-b border-black/5 dark:border-white/5 pb-2">
                        <FontAwesomeIcon icon={faChartLine} className="text-indigo-500" /> Live Heap Memory Trend (MB)
                    </h4>
                    <div className="h-24 flex items-end gap-1.5 pt-2">
                        {history.length === 0 ? (
                            <div className="text-[10px] text-slate-400 m-auto">Collecting samples...</div>
                        ) : (
                            history.map((pt, idx) => {
                                const heightPct = Math.max(12, Math.round(((pt.heapMb || 1) / maxHeapSample) * 100));
                                return (
                                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                                        <div
                                            title={`${pt.time}: ${pt.heapMb} MB (${pt.latencyMs}ms SQLite)`}
                                            className="w-full rounded-t bg-indigo-500/75 hover:bg-indigo-500 transition-all"
                                            style={{ height: `${heightPct}%` }}
                                        />
                                        <span className="text-[8px] font-mono text-slate-400 truncate max-w-full">
                                            {pt.heapMb}
                                        </span>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-4 shadow-sm space-y-3">
                    <h4 className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 border-b border-black/5 dark:border-white/5 pb-2">
                        <FontAwesomeIcon icon={faDatabase} className="text-amber-500" /> SQLite Table Telemetry
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                        {dbTelemetry.tables.map(t => (
                            <div
                                key={t.key}
                                className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/40 border border-black/5 dark:border-white/5"
                            >
                                <div className="text-[9px] font-bold uppercase text-slate-400 truncate">{t.label}</div>
                                <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">{t.count}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Subsystem Health Probes Table */}
            <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-4 shadow-sm space-y-3">
                <h4 className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 border-b border-black/5 dark:border-white/5 pb-2">
                    <FontAwesomeIcon icon={faServer} className="text-emerald-500" /> Subsystem Health Checks
                </h4>
                <div className="divide-y divide-black/5 dark:divide-white/5">
                    {(metrics?.checks || []).map(chk => {
                        const pill =
                            chk.status === 'HEALTHY'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : chk.status === 'DEGRADED'
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : chk.status === 'IDLE'
                                        ? 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400';
                        return (
                            <div key={chk.id} className="py-2 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">{chk.name}</div>
                                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">{chk.detail}</div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <span className="text-[9px] font-mono text-slate-400">{chk.latencyMs}ms</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${pill}`}>
                                        {chk.status}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
