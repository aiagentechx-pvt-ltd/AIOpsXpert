/**
 * OpenTelemetry bootstrap for AIOpsXpert API.
 *
 * Import this module FIRST in main.ts (before any other import) to ensure
 * instrumentation patches run before the modules they wrap.
 *
 * VENDOR NEUTRALITY: this file only depends on OTel SDK + OTLP HTTP
 * exporters. The OTLP endpoint can point at any OTLP receiver — SigNoz,
 * Grafana Tempo, Jaeger, Honeycomb, Datadog (with otelcol), self-hosted
 * Tempo, otelcol-contrib, etc. Do not import vendor-specific SDKs here.
 *
 * Requires these packages (already in root package.json):
 *   @opentelemetry/sdk-node
 *   @opentelemetry/auto-instrumentations-node
 *   @opentelemetry/exporter-trace-otlp-http
 *   @opentelemetry/sdk-metrics
 *   @opentelemetry/exporter-metrics-otlp-http
 *   @opentelemetry/resources
 *   @opentelemetry/semantic-conventions
 *
 * If any package is absent the function is a no-op — safe to call in all envs.
 *
 * Environment variables:
 *   OTEL_ENABLED=true             — must be set to activate tracing+metrics export
 *   OTEL_EXPORTER_OTLP_ENDPOINT   — base URL, e.g. http://signoz-otelcol:4318
 *                                    (the standard OTel env var, recognised by all backends)
 *   OTEL_SERVICE_NAME             — defaults to "mms-api"
 *   OTEL_METRICS_ENABLED=true     — opt-in metrics push (defaults to off — Prometheus
 *                                    /metrics endpoint stays the primary path for
 *                                    Grafana/Prometheus; flip this on when you want
 *                                    SigNoz-style native OTLP metrics ingest)
 *   OTEL_METRICS_INTERVAL_MS      — export interval (default 60000)
 */

export function setupTracing(): void {
  if (process.env.OTEL_ENABLED !== 'true') return;

  try {
    // Dynamic require so the application starts even without OTel installed.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { NodeSDK } = require('@opentelemetry/sdk-node');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Resource } = require('@opentelemetry/resources');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { SEMRESATTRS_SERVICE_NAME, SEMRESATTRS_SERVICE_VERSION } = require('@opentelemetry/semantic-conventions');

    const otlpBase = process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'http://localhost:4318';

    const sdkConfig: Record<string, unknown> = {
      resource: new Resource({
        [SEMRESATTRS_SERVICE_NAME]: process.env.OTEL_SERVICE_NAME ?? 'mms-api',
        [SEMRESATTRS_SERVICE_VERSION]: process.env.npm_package_version ?? '0.0.0',
        'deployment.environment': process.env.NODE_ENV ?? 'development',
      }),
      traceExporter: new OTLPTraceExporter({
        url: `${otlpBase}/v1/traces`,
      }),
      instrumentations: [
        getNodeAutoInstrumentations({
          '@opentelemetry/instrumentation-fs': { enabled: false }, // too noisy
          '@opentelemetry/instrumentation-dns': { enabled: false },
        }),
      ],
    };

    // Opt-in OTLP metrics export. Default off so Prometheus /metrics stays
    // the canonical metrics surface for backends that scrape (Grafana,
    // self-hosted Prometheus). Enable for backends that prefer push (SigNoz,
    // otelcol pipelines).
    if (process.env.OTEL_METRICS_ENABLED === 'true') {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { PeriodicExportingMetricReader } = require('@opentelemetry/sdk-metrics');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { OTLPMetricExporter } = require('@opentelemetry/exporter-metrics-otlp-http');
      sdkConfig.metricReader = new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
          url: `${otlpBase}/v1/metrics`,
        }),
        exportIntervalMillis: Number(process.env.OTEL_METRICS_INTERVAL_MS ?? 60_000),
      });
    }

    const sdk = new NodeSDK(sdkConfig);
    sdk.start();

    process.on('SIGTERM', () => {
      sdk.shutdown().catch(console.error);
    });

    // eslint-disable-next-line no-console
    console.log(
      '[OTel] Tracing active →',
      otlpBase,
      process.env.OTEL_METRICS_ENABLED === 'true' ? '(+ metrics push)' : '(traces only)',
    );
  } catch (err: unknown) {
    // eslint-disable-next-line no-console
    console.warn('[OTel] Packages not installed, tracing disabled:', (err as Error).message);
  }
}
