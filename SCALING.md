# AIOpsXpert Infrastructure Scaling Guide

## Architecture Overview
The system is designed as a modular monorepo that can be deployed as independent microservices or a unified containerized stack.

## Vertical Scaling
For initial production growth, vertical scaling of the DigitalOcean Droplet or equivalent VM is recommended:
- **Small (Starter)**: 2 vCPU, 4GB RAM (Up to 50 concurrent users)
- **Medium (Growth)**: 4 vCPU, 8GB RAM (Up to 200 concurrent users)
- **Large (Scale)**: 8 vCPU, 16GB RAM (Up to 500 concurrent users)

## Horizontal Scaling
When traffic exceeds a single node's capacity:

### 1. Database Decoupling
Move from the internal Postgres container to a Managed Database Service (e.g., DigitalOcean Managed Databases, AWS RDS).
- Enables automated backups, point-in-time recovery, and read replicas.

### 2. API Load Balancing
Deploy multiple instances of the `api` container behind a load balancer (Nginx, Traefik, or Cloud LB).
- Use `DistributedLockService` (Redis) to coordinate background crons (OEE, PM generation) across nodes.

### 3. File Storage
Ensure `STORAGE_PROVIDER` is set to `s3` or `do-spaces` so that uploaded photos and reports are accessible across all API instances.

### 4. Background Processing
For very high volume, move the `AutomationEventHandlerService` and `PmCronService` into a dedicated "Worker" service to offload the main API thread.

## Monitoring & Alerts
- Use **Prometheus/Grafana** or **Datadog** for resource monitoring.
- Set up alerts for:
  - High CPU/RAM usage (>80%).
  - Database connection pool exhaustion.
  - S3/Cloud Storage latency.
  - Sync queue growth in mobile clients (indicating API bottlenecks).
