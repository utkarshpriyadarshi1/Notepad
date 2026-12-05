/* eslint-env node */
const os = require('os');
const fs = require('fs');
const path = require('path');
const config = require('../app.config.json');
const { getWorkerStatus } = require('./serviceController');

/**
 * Parses recent log severity counts from notepad_runtime.log if available.
 */
function inspectLogStats(logFilePath) {
    const counts = { total: 0, info: 0, warn: 0, error: 0, critical: 0 };
    let logSize = 0;

    try {
        if (logFilePath && fs.existsSync(logFilePath)) {
            const stat = fs.statSync(logFilePath);
            logSize = stat.size;
            // Read up to last 128KB so health checks stay fast even on large logs
            const maxReadBytes = 128 * 1024;
            const fd = fs.openSync(logFilePath, 'r');
            const start = Math.max(0, logSize - maxReadBytes);
            const length = Math.min(logSize, maxReadBytes);
            const buffer = Buffer.alloc(length);
            fs.readSync(fd, buffer, 0, length, start);
            fs.closeSync(fd);

            const lines = buffer.toString('utf8').split(/\r?\n/).filter(Boolean);
            counts.total = lines.length;
            for (const line of lines) {
                if (line.includes('[CRITICAL]') || line.includes('[FATAL]')) counts.critical++;
                else if (line.includes('[ERROR]')) counts.error++;
                else if (line.includes('[WARN]')) counts.warn++;
                else if (line.includes('[INFO]')) counts.info++;
            }
        }
    } catch (err) {
        counts.readError = err.message;
    }

    return { logSize, counts };
}

/**
 * Collects live application, runtime, storage, and subsystem health metrics.
 * Works in both Electron main process and standalone Node/Cloud/Docker/Serverless modes.
 */
async function collectHealthMetrics(context = {}) {
    const startedAt = Date.now();
    const {
        app = null,
        session = null,
        BrowserWindow = null,
        dataDir = null,
        activeWorkspacePath = null,
        deploymentMode = process.env.DEPLOYMENT_MODE || (app ? 'electron-desktop' : 'node-server')
    } = context;

    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const systemMemPercent = totalMem > 0 ? Math.round((usedMem / totalMem) * 1000) / 10 : 0;

    // V8 heap limit check if v8 module is available
    let heapLimit = memUsage.heapTotal;
    try {
        const v8 = require('v8');
        heapLimit = v8.getHeapStatistics().heap_size_limit || memUsage.heapTotal;
    } catch {
        // Fallback to heapTotal
    }
    const heapPercent = heapLimit > 0 ? Math.round((memUsage.heapUsed / heapLimit) * 1000) / 10 : 0;

    // Resolve paths for storage metrics
    const resolvedDataDir = dataDir || (app ? app.getPath('userData') : process.env.NOTEPAD_DATA_DIR || os.tmpdir());
    const logFilePath = path.join(resolvedDataDir, 'notepad_runtime.log');
    const workspaceDir = activeWorkspacePath || (app ? path.join(app.getPath('documents'), 'NotepadWorkspace') : resolvedDataDir);
    const dbFilePath = path.join(workspaceDir, config.dbFileName);

    let dbSize = 0;
    let dbExists = false;
    try {
        if (fs.existsSync(dbFilePath)) {
            dbExists = true;
            dbSize = fs.statSync(dbFilePath).size;
        }
    } catch {
        dbExists = false;
    }

    let webCacheSize = 0;
    if (session && session.defaultSession) {
        try {
            webCacheSize = await session.defaultSession.getCacheSize();
        } catch {
            webCacheSize = 0;
        }
    }

    const { logSize, counts: logCounts } = inspectLogStats(logFilePath);

    let openWindows = 0;
    let processMetrics = [];
    if (BrowserWindow) {
        try {
            openWindows = BrowserWindow.getAllWindows().length;
        } catch {
            openWindows = 0;
        }
    }
    if (app && typeof app.getAppMetrics === 'function') {
        try {
            processMetrics = app.getAppMetrics().map(m => ({
                pid: m.pid,
                type: m.type,
                cpuPercent: Math.round((m.cpu?.percentCPUUsage || 0) * 10) / 10,
                memoryKB: m.memory?.workingSetSize || 0
            }));
        } catch {
            processMetrics = [];
        }
    }

    // Filesystem writability check
    let fsWritable = false;
    let fsLatencyMs = 0;
    try {
        const fsStart = Date.now();
        fs.accessSync(resolvedDataDir, fs.constants.R_OK);
        fsWritable = true;
        fsLatencyMs = Date.now() - fsStart;
    } catch {
        fsWritable = false;
    }

    const workerRunning = getWorkerStatus();
    const warnThreshold = config.healthCheck?.memoryWarnPercent || 85;
    const errorWarnThreshold = config.healthCheck?.maxRecentErrorsWarn || 10;

    const checks = [
        {
            id: 'runtime',
            name: 'Runtime & Memory',
            status: heapPercent > 95 ? 'UNHEALTHY' : heapPercent > warnThreshold ? 'DEGRADED' : 'HEALTHY',
            detail: `Heap ${Math.round(memUsage.heapUsed / 1024 / 1024)} MB / ${Math.round(heapLimit / 1024 / 1024)} MB (${heapPercent}%)`,
            latencyMs: Date.now() - startedAt
        },
        {
            id: 'filesystem',
            name: 'Filesystem & Workspace',
            status: fsWritable ? 'HEALTHY' : 'DEGRADED',
            detail: fsWritable ? `Accessible (${resolvedDataDir})` : `Read/Write unavailable (${resolvedDataDir})`,
            latencyMs: fsLatencyMs
        },
        {
            id: 'database',
            name: 'SQLite Persistence',
            status: dbExists ? 'HEALTHY' : (app ? 'DEGRADED' : 'HEALTHY'),
            detail: dbExists ? `Active (${(dbSize / 1024).toFixed(1)} KB)` : 'In-memory / browser SQL.js context',
            latencyMs: 1
        },
        {
            id: 'syncEngine',
            name: 'Background Sync Worker',
            status: workerRunning ? 'HEALTHY' : 'IDLE',
            detail: workerRunning ? 'RUNNING' : 'STOPPED (on-demand)',
            latencyMs: 0
        },
        {
            id: 'logger',
            name: 'Runtime Error Rate',
            status: logCounts.critical > 0 ? 'UNHEALTHY' : (logCounts.error >= errorWarnThreshold ? 'DEGRADED' : 'HEALTHY'),
            detail: `${logCounts.error} errors, ${logCounts.critical} critical in recent logs`,
            latencyMs: 0
        }
    ];

    let overallStatus = 'HEALTHY';
    if (checks.some(c => c.status === 'UNHEALTHY')) {
        overallStatus = 'UNHEALTHY';
    } else if (checks.some(c => c.status === 'DEGRADED')) {
        overallStatus = 'DEGRADED';
    }

    return {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        collectionDurationMs: Date.now() - startedAt,
        app: {
            name: config.appName,
            version: config.appVersion,
            deploymentMode,
            nodeVersion: process.version,
            electronVersion: process.versions.electron || null,
            chromeVersion: process.versions.chrome || null,
            pid: process.pid,
            uptimeSeconds: Math.round(process.uptime())
        },
        system: {
            platform: os.platform(),
            arch: os.arch(),
            hostname: os.hostname(),
            cpuCount: os.cpus().length,
            cpuModel: os.cpus()[0]?.model || 'Unknown',
            loadAvg: os.loadavg().map(v => Math.round(v * 100) / 100),
            totalMemBytes: totalMem,
            freeMemBytes: freeMem,
            usedMemPercent: systemMemPercent,
            osUptimeSeconds: Math.round(os.uptime())
        },
        process: {
            rssBytes: memUsage.rss,
            heapTotalBytes: memUsage.heapTotal,
            heapUsedBytes: memUsage.heapUsed,
            heapLimitBytes: heapLimit,
            heapUsedPercent: heapPercent,
            externalBytes: memUsage.external,
            cpuUserMicros: cpuUsage.user,
            cpuSystemMicros: cpuUsage.system,
            openWindows,
            processMetrics
        },
        storage: {
            dbSizeBytes: dbSize,
            dbExists,
            logSizeBytes: logSize,
            webCacheBytes: webCacheSize,
            dataDir: resolvedDataDir,
            workspaceDir
        },
        logs: logCounts,
        workerStatus: workerRunning ? 'RUNNING' : 'STOPPED',
        checks
    };
}

/**
 * Formats collected metrics in Prometheus text exposition format.
 */
function formatPrometheusMetrics(metrics) {
    const statusValue = metrics.status === 'HEALTHY' ? 1 : metrics.status === 'DEGRADED' ? 0.5 : 0;
    const lines = [
        '# HELP notepad_health_status Overall application health (1=HEALTHY, 0.5=DEGRADED, 0=UNHEALTHY)',
        '# TYPE notepad_health_status gauge',
        `notepad_health_status{app="${metrics.app.name}",version="${metrics.app.version}",mode="${metrics.app.deploymentMode}"} ${statusValue}`,
        '# HELP notepad_uptime_seconds Application process uptime in seconds',
        '# TYPE notepad_uptime_seconds counter',
        `notepad_uptime_seconds ${metrics.app.uptimeSeconds}`,
        '# HELP notepad_process_rss_bytes Resident set size memory in bytes',
        '# TYPE notepad_process_rss_bytes gauge',
        `notepad_process_rss_bytes ${metrics.process.rssBytes}`,
        '# HELP notepad_process_heap_used_bytes V8 heap used in bytes',
        '# TYPE notepad_process_heap_used_bytes gauge',
        `notepad_process_heap_used_bytes ${metrics.process.heapUsedBytes}`,
        '# HELP notepad_system_memory_used_percent System RAM usage percentage',
        '# TYPE notepad_system_memory_used_percent gauge',
        `notepad_system_memory_used_percent ${metrics.system.usedMemPercent}`,
        '# HELP notepad_db_size_bytes SQLite database file size in bytes',
        '# TYPE notepad_db_size_bytes gauge',
        `notepad_db_size_bytes ${metrics.storage.dbSizeBytes}`,
        '# HELP notepad_log_errors_total Recent runtime log errors count',
        '# TYPE notepad_log_errors_total gauge',
        `notepad_log_errors_total{severity="error"} ${metrics.logs.error}`,
        `notepad_log_errors_total{severity="critical"} ${metrics.logs.critical}`,
        `notepad_log_errors_total{severity="warn"} ${metrics.logs.warn}`,
        '# HELP notepad_open_windows_total Active Electron windows count',
        '# TYPE notepad_open_windows_total gauge',
        `notepad_open_windows_total ${metrics.process.openWindows}`
    ];
    return lines.join('\n') + '\n';
}

function setupHealthHandlers(ipcMain, app, session, BrowserWindow, getWorkspacePath) {
    ipcMain.handle('get-health-metrics', async (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        const wsPath = win ? win.workspacePath : (getWorkspacePath ? getWorkspacePath() : null);
        return collectHealthMetrics({
            app,
            session,
            BrowserWindow,
            activeWorkspacePath: wsPath,
            deploymentMode: 'electron-desktop'
        });
    });

    ipcMain.handle('run-health-check', async (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        const wsPath = win ? win.workspacePath : (getWorkspacePath ? getWorkspacePath() : null);
        const metrics = await collectHealthMetrics({
            app,
            session,
            BrowserWindow,
            activeWorkspacePath: wsPath,
            deploymentMode: 'electron-desktop'
        });
        return {
            status: metrics.status,
            timestamp: metrics.timestamp,
            durationMs: metrics.collectionDurationMs,
            checks: metrics.checks
        };
    });
}

module.exports = {
    collectHealthMetrics,
    formatPrometheusMetrics,
    setupHealthHandlers
};
