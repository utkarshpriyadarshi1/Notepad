# Serverless Deployment (AWS Lambda / Vercel / Netlify)

Deploy Notepad's Frontend SPA and Backend Welcome, Health Metrics, and Pricing Tiers API as serverless functions.

## AWS Lambda (Serverless Framework)
```bash
cd frontend && npm ci && npm run build && cd ..
npx serverless deploy --config deployments/serverless/serverless.yml
```

## Vercel
Copy `deployments/serverless/vercel.json` to the repository root (or pass `--local-config deployments/serverless/vercel.json`):
```bash
vercel --local-config deployments/serverless/vercel.json --prod
```

## Netlify
```bash
netlify deploy --prod --dir=frontend/dist
```
