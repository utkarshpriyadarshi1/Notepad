# Kubernetes Pod & Cluster Deployment

Deploy Notepad as a standalone Kubernetes Pod (`pod.yaml`) or replicated Deployment (`deployment.yaml`) with `/health` liveness and `/ready` readiness probes.

## Quick Start (Standalone Pod)
```bash
kubectl apply -f deployments/kubernetes/configmap.yaml
kubectl apply -f deployments/kubernetes/pod.yaml
kubectl apply -f deployments/kubernetes/service.yaml
kubectl port-forward pod/notepad-pod 3000:3000
```

## Kustomize Apply
```bash
kubectl apply -k deployments/kubernetes
```

## Production Replicated Deployment
Replace `pod.yaml` with `deployment.yaml` (and optionally `ingress.yaml`):
```bash
kubectl apply -f deployments/kubernetes/configmap.yaml
kubectl apply -f deployments/kubernetes/deployment.yaml
kubectl apply -f deployments/kubernetes/service.yaml
```
