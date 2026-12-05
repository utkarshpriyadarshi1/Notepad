/* eslint-env node */
const http = require('http');
const fs = require('fs');
const path = require('path');
const appConfig = require('../app.config.json');
const { collectHealthMetrics, formatPrometheusMetrics } = require('./healthController');
const { getTiersPayload, writeActiveTierId } = require('./tiersController');
const { renderBackendWelcomeHtml } = require('./welcomePage');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.wasm': 'application/wasm',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8'
};

function sendJson(res, statusCode, payload) {
    const body = JSON.stringify(payload, null, 2);
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(body);
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let raw = '';
        req.on('data', chunk => {
            raw += chunk;
            if (raw.length > 1024 * 1024) {
                reject(new Error('Payload too large'));
            }
        });
        req.on('end', () => {
            if (!raw) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch (err) {
                reject(err);
            }
        });
        req.on('error', reject);
    });
}

function resolveFrontendDistDir() {
    const candidates = [
        path.join(__dirname, '../frontend/dist'),
        path.join(process.cwd(), 'frontend/dist'),
        path.join(process.cwd(), 'dist')
    ];
    for (const dir of candidates) {
        if (fs.existsSync(path.join(dir, 'index.html'))) {
            return dir;
        }
    }
    return null;
}

function serveStaticFile(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
            return;
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
    });
}

/**
 * Creates a universal Node HTTP request handler (reusable by Cloud Server, Docker, K8s, and Serverless).
 */
function createRequestHandler(options = {}) {
    const frontendDist = options.frontendDistDir !== undefined ? options.frontendDistDir : resolveFrontendDistDir();
    const backendOnly = options.backendOnly ?? (process.env.BACKEND_ONLY === 'true');
    const deploymentMode = options.deploymentMode || process.env.DEPLOYMENT_MODE || 'node-server';

    return async function requestHandler(req, res) {
        const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        const pathname = parsedUrl.pathname;

        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return;
        }

        // 1. Liveness & Readiness Probes (Docker / Kubernetes / Cloud Load Balancer)
        if (pathname === '/health' || pathname === '/healthz') {
            const metrics = await collectHealthMetrics({ deploymentMode });
            const code = metrics.status === 'UNHEALTHY' ? 503 : 200;
            return sendJson(res, code, {
                status: metrics.status,
                app: metrics.app.name,
                version: metrics.app.version,
                uptimeSeconds: metrics.app.uptimeSeconds,
                timestamp: metrics.timestamp,
                checks: metrics.checks
            });
        }

        if (pathname === '/ready' || pathname === '/readyz') {
            const metrics = await collectHealthMetrics({ deploymentMode });
            const ready = metrics.status !== 'UNHEALTHY';
            return sendJson(res, ready ? 200 : 503, {
                ready,
                status: metrics.status,
                timestamp: metrics.timestamp
            });
        }

        // 2. Detailed Health Metrics & Prometheus Exporter
        if (pathname === '/api/health') {
            const metrics = await collectHealthMetrics({ deploymentMode });
            return sendJson(res, 200, metrics);
        }

        if (pathname === '/metrics') {
            const metrics = await collectHealthMetrics({ deploymentMode });
            const wantsJson = parsedUrl.searchParams.get('format') === 'json'
                || (req.headers.accept || '').includes('application/json');
            if (wantsJson) {
                return sendJson(res, 200, metrics);
            }
            res.writeHead(200, {
                'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(formatPrometheusMetrics(metrics));
            return;
        }

        // 3. Pricing Tiers API
        if (pathname === '/api/tiers' && req.method === 'GET') {
            return sendJson(res, 200, getTiersPayload());
        }

        if (pathname === '/api/tiers' && req.method === 'POST') {
            try {
                const body = await readJsonBody(req);
                const result = writeActiveTierId(body.tierId);
                if (!result.ok) {
                    return sendJson(res, 400, result);
                }
                return sendJson(res, 200, { ...result, ...getTiersPayload() });
            } catch (err) {
                return sendJson(res, 400, { ok: false, error: err.message });
            }
        }

        // 4. App Info API
        if (pathname === '/api/info') {
            return sendJson(res, 200, {
                appName: appConfig.appName,
                heading: appConfig.heading,
                subtitle: appConfig.subtitle,
                version: appConfig.appVersion,
                deploymentMode,
                endpoints: ['/welcome', '/health', '/ready', '/metrics', '/api/health', '/api/tiers', '/api/info']
            });
        }

        // 5. Backend Welcome Page (HTML or JSON)
        if (pathname === '/welcome' || pathname === '/backend' || (pathname === '/' && (backendOnly || !frontendDist))) {
            const health = await collectHealthMetrics({ deploymentMode });
            const tiersPayload = getTiersPayload();
            if (parsedUrl.searchParams.get('format') === 'json') {
                return sendJson(res, 200, {
                    message: `Welcome to ${appConfig.appName} Backend Service`,
                    version: appConfig.appVersion,
                    deploymentMode,
                    healthStatus: health.status,
                    activeTier: tiersPayload.activeTierId,
                    endpoints: ['/health', '/ready', '/metrics', '/api/health', '/api/tiers', '/api/info']
                });
            }
            const html = renderBackendWelcomeHtml({
                health,
                tiersPayload,
                hasFrontend: Boolean(frontendDist)
            });
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
            return;
        }

        // 6. Serve Frontend SPA if built
        if (frontendDist) {
            const safeRel = path.normalize(pathname === '/' ? 'index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
            const candidate = path.join(frontendDist, safeRel);
            if (candidate.startsWith(frontendDist) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
                return serveStaticFile(res, candidate);
            }
            // SPA fallback for client routes
            return serveStaticFile(res, path.join(frontendDist, 'index.html'));
        }

        return sendJson(res, 404, { error: 'Route not found', path: pathname });
    };
}

function startServer(options = {}) {
    const port = parseInt(options.port !== undefined ? options.port : (process.env.PORT || '3000'), 10);
    const host = options.host || process.env.HOST || '0.0.0.0';
    const handler = createRequestHandler(options);
    const server = http.createServer(handler);
    server.listen(port, host, () => {
        console.log(`[${appConfig.appName}] Backend server listening on http://${host}:${port} (welcome: /welcome, health: /health, metrics: /metrics)`);
    });
    return server;
}

if (require.main === module) {
    startServer();
}

module.exports = {
    createRequestHandler,
    startServer
};
