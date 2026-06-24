/**
 * K-means clustering of an asset's operating-state space.
 *
 * Phase-4 hardening calls for HDBSCAN-style state discovery; for v1 we use
 * k-means with an elbow heuristic (k = 2..5) — orders of magnitude simpler,
 * still good enough for the "idle vs. low-load vs. high-load" split that
 * fixes ~80% of false-positive anomalies on factory lines.
 *
 * The classifier exposes the cluster centroids so the pipeline can persist
 * them as `AssetOperatingStateV2.centroidVector` and reuse them at scoring
 * time without a re-fit.
 */

export interface OperatingStateCluster {
  label: string;
  centroid: number[];
  size: number;
}

export class OperatingStateClassifier {
  /**
   * Fit clusters on a 2-D matrix `points[i][d]`. Returns clusters sorted by
   * descending size, with labels assigned in that order ('cluster_0',
   * 'cluster_1', ...). The caller maps to semantic labels (idle/load/…)
   * based on centroid position.
   */
  fit(points: number[][], kRange: [number, number] = [2, 5]): OperatingStateCluster[] {
    if (points.length === 0) return [];
    if (points.length < kRange[0]) {
      return [{ label: 'cluster_0', centroid: meanRow(points), size: points.length }];
    }

    let bestClusters: OperatingStateCluster[] = [];
    let bestScore = Infinity;
    let bestK = kRange[0];

    for (let k = kRange[0]; k <= Math.min(kRange[1], points.length); k++) {
      const clusters = this.kmeans(points, k);
      const inertia = totalInertia(points, clusters);
      // Elbow heuristic: pick the smallest k whose inertia is within 80% of
      // the previous best.
      if (inertia < bestScore * 0.8) {
        bestScore = inertia;
        bestClusters = clusters;
        bestK = k;
      }
    }

    return bestClusters
      .sort((a, b) => b.size - a.size)
      .map((c, i) => ({ ...c, label: `cluster_${i}` }));
  }

  /**
   * Classify a new point against an existing centroid set. Returns the
   * label of the nearest centroid.
   */
  classify(point: number[], clusters: OperatingStateCluster[]): string {
    if (clusters.length === 0) return 'unknown';
    let bestLabel = clusters[0].label;
    let bestDist = Infinity;
    for (const c of clusters) {
      const d = euclidean(point, c.centroid);
      if (d < bestDist) {
        bestDist = d;
        bestLabel = c.label;
      }
    }
    return bestLabel;
  }

  private kmeans(points: number[][], k: number): OperatingStateCluster[] {
    const dims = points[0].length;
    // Init centroids via k-means++ (deterministic with a seeded RNG would be
    // nicer; for now Math.random is fine — fit is run rarely and the elbow
    // step smooths out the choice).
    const centroids: number[][] = [];
    centroids.push([...points[Math.floor(Math.random() * points.length)]]);
    while (centroids.length < k) {
      let pick = 0;
      let maxDist = -1;
      for (let i = 0; i < points.length; i++) {
        const d = Math.min(...centroids.map((c) => euclidean(points[i], c)));
        if (d > maxDist) {
          maxDist = d;
          pick = i;
        }
      }
      centroids.push([...points[pick]]);
    }

    const assignments = new Array<number>(points.length).fill(0);
    for (let iter = 0; iter < 30; iter++) {
      // Assign
      let changed = false;
      for (let i = 0; i < points.length; i++) {
        let best = 0;
        let bestDist = Infinity;
        for (let c = 0; c < centroids.length; c++) {
          const d = euclidean(points[i], centroids[c]);
          if (d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
        if (assignments[i] !== best) {
          assignments[i] = best;
          changed = true;
        }
      }
      if (!changed) break;
      // Update centroids
      for (let c = 0; c < k; c++) {
        const members = points.filter((_, i) => assignments[i] === c);
        if (members.length > 0) {
          for (let d = 0; d < dims; d++) {
            centroids[c][d] = members.reduce((s, p) => s + p[d], 0) / members.length;
          }
        }
      }
    }

    const clusters: OperatingStateCluster[] = centroids.map((centroid, c) => ({
      label: `cluster_${c}`,
      centroid,
      size: assignments.filter((a) => a === c).length,
    }));
    return clusters.filter((c) => c.size > 0);
  }
}

function meanRow(points: number[][]): number[] {
  if (points.length === 0) return [];
  const dims = points[0].length;
  const out = new Array<number>(dims).fill(0);
  for (const p of points) {
    for (let d = 0; d < dims; d++) out[d] += p[d];
  }
  for (let d = 0; d < dims; d++) out[d] /= points.length;
  return out;
}

function euclidean(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

function totalInertia(points: number[][], clusters: OperatingStateCluster[]): number {
  let total = 0;
  for (const p of points) {
    let best = Infinity;
    for (const c of clusters) {
      const d = euclidean(p, c.centroid);
      if (d * d < best) best = d * d;
    }
    total += best;
  }
  return total;
}
