/* eslint-env node */
const { EventEmitter } = require('events');
const { createRequestHandler } = require('../../backend/server');

const appHandler = createRequestHandler({
    deploymentMode: process.env.DEPLOYMENT_MODE || 'serverless',
    backendOnly: process.env.BACKEND_ONLY === 'true'
});

/**
 * Invokes the universal Node HTTP request handler on a simulated req/res pair
 * for AWS Lambda (API Gateway v1/v2) and Netlify Functions.
 */
function invokeNodeHandler(method, rawPath, headers = {}, body = '', queryString = '') {
    return new Promise((resolve, reject) => {
        const req = new EventEmitter();
        req.method = method || 'GET';
        req.url = queryString ? `${rawPath}?${queryString}` : rawPath;
        req.headers = Object.fromEntries(
            Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])
        );

        let statusCode = 200;
        const responseHeaders = {};
        const chunks = [];

        const res = {
            writeHead(code, hdrs = {}) {
                statusCode = code;
                Object.assign(responseHeaders, hdrs);
            },
            setHeader(k, v) {
                responseHeaders[k.toLowerCase()] = v;
            },
            end(chunk) {
                if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
                const buffer = Buffer.concat(chunks);
                const contentType = responseHeaders['Content-Type'] || responseHeaders['content-type'] || '';
                const isBinary = contentType.includes('wasm') || contentType.includes('image/png') || contentType.includes('image/x-icon');
                resolve({
                    statusCode,
                    headers: responseHeaders,
                    isBase64Encoded: isBinary,
                    body: isBinary ? buffer.toString('base64') : buffer.toString('utf8')
                });
            }
        };

        Promise.resolve(appHandler(req, res)).catch(reject);

        if (body) {
            req.emit('data', Buffer.from(body));
        }
        req.emit('end');
    });
}

/**
 * AWS Lambda / API Gateway v1 & v2 + Netlify Function handler
 */
exports.handler = async (event) => {
    const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET';
    const rawPath = event?.rawPath || event?.path || '/';
    const qs = event?.rawQueryString || '';
    const body = event?.isBase64Encoded && event?.body
        ? Buffer.from(event.body, 'base64').toString('utf8')
        : (event?.body || '');

    return invokeNodeHandler(method, rawPath, event?.headers || {}, body, qs);
};

/**
 * Vercel Serverless Function handler (req, res)
 */
module.exports.vercel = appHandler;
