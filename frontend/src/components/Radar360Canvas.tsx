import React, { useEffect, useRef } from 'react';
import type {
  CollisionAssessmentFrame,
  DetectedObject,
  ObjectsSnapshot,
  RiskLevel,
} from '@roadguard/shared';

interface Props {
  objectsSnapshot: ObjectsSnapshot | null;
  collision?: CollisionAssessmentFrame | null;
  accentHex?: string;
  showTrajectories?: boolean;
  compact?: boolean;
  rangeM?: number;
}

function getRiskStroke(risk: RiskLevel): string {
  switch (risk) {
    case 'CRITICAL':
      return '#ef4444';
    case 'HIGH':
      return '#f97316';
    case 'MODERATE':
      return '#f59e0b';
    case 'UNKNOWN':
      return '#64748b';
    default:
      return '#22d3ee';
  }
}

function drawObjectGlyph(
  ctx: CanvasRenderingContext2D,
  obj: DetectedObject,
  x: number,
  y: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.5;

  switch (obj.type) {
    case 'TRUCK':
      // Elongated cab + trailer box
      ctx.fillRect(-7, -12, 14, 24);
      ctx.strokeRect(-7, -12, 14, 24);
      ctx.fillStyle = '#020617';
      ctx.fillRect(-5, -9, 10, 4);
      break;
    case 'BUS':
      // Wide transit coach with double roof bars
      ctx.beginPath();
      ctx.roundRect(-8, -13, 16, 26, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(4, -5);
      ctx.moveTo(-4, 4);
      ctx.lineTo(4, 4);
      ctx.stroke();
      break;
    case 'CAR':
      // Rounded sedan with windshield accent
      ctx.beginPath();
      ctx.roundRect(-6, -9, 12, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -5, 8, 3);
      break;
    case 'AUTO_RICKSHAW':
      // Distinctive 3-wheeler canopy wedge
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(6, 7);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'MOTORCYCLE':
      // Twin-wheel delta + handlebar bar
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -4);
      ctx.lineTo(5, -4);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-2.5, -8, 5, 16, 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'BICYCLE':
      // Slender twin-circle cycle icon
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -5, 2.8, 0, Math.PI * 2);
      ctx.arc(0, 5, 2.8, 0, Math.PI * 2);
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 5);
      ctx.stroke();
      break;
    case 'PEDESTRIAN':
      // Circle head + shoulder crossbar
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'STATIONARY_OBSTACLE':
      // Hazard diamond with X
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-3, -3);
      ctx.lineTo(3, 3);
      ctx.moveTo(3, -3);
      ctx.lineTo(-3, 3);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

export const Radar360Canvas: React.FC<Props> = ({
  objectsSnapshot,
  collision = null,
  accentHex = '#06b6d4',
  showTrajectories = true,
  compact = false,
  rangeM = 50,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = compact ? 240 : 460;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const maxR = size / 2 - (compact ? 16 : 28);
    const scale = maxR / rangeM; // px per meter

    // Clear
    ctx.clearRect(0, 0, size, size);

    // Subtle radar sweep backdrop
    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR);
    bgGrad.addColorStop(0, `${accentHex}22`);
    bgGrad.addColorStop(1, 'rgba(6, 9, 15, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.fill();

    // Distance rings (10m, 25m, 50m)
    const rings = rangeM >= 50 ? [10, 25, 50] : [10, 20, 35];
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    for (const rM of rings) {
      if (rM > rangeM) continue;
      const rPx = rM * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();

      if (!compact) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.font = '10px monospace';
        ctx.fillText(`${rM}m`, cx + 4, cy - rPx + 11);
      }
    }

    // 8 directional sector dividers
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    for (let i = 0; i < 8; i++) {
      const ang = ((i * 45 - 22.5 - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + maxR * Math.cos(ang), cy + maxR * Math.sin(ang));
      ctx.stroke();
    }

    // Sector cardinal labels
    if (!compact) {
      const labels = [
        { text: 'F', deg: -90 },
        { text: 'FR', deg: -45 },
        { text: 'R', deg: 0 },
        { text: 'RR', deg: 45 },
        { text: 'REAR', deg: 90 },
        { text: 'RL', deg: 135 },
        { text: 'L', deg: 180 },
        { text: 'FL', deg: 225 },
      ];
      ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const l of labels) {
        const rad = (l.deg * Math.PI) / 180;
        ctx.fillText(l.text, cx + (maxR + 14) * Math.cos(rad), cy + (maxR + 14) * Math.sin(rad));
      }
    }

    // Ego predicted trajectory + uncertainty corridor
    if (showTrajectories && objectsSnapshot?.egoPredictedTrajectory?.length) {
      if (!compact) {
        ctx.fillStyle = `${accentHex}16`;
        for (let i = 1; i < objectsSnapshot.egoPredictedTrajectory.length; i += 2) {
          const pt = objectsSnapshot.egoPredictedTrajectory[i];
          const uPx = Math.max(2, (pt.uncertaintyRadiusM ?? 0.5) * scale);
          ctx.beginPath();
          ctx.arc(cx + pt.rightM * scale, cy - pt.forwardM * scale, uPx, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = `${accentHex}99`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      objectsSnapshot.egoPredictedTrajectory.forEach((pt, idx) => {
        const px = cx + pt.rightM * scale;
        const py = cy - pt.forwardM * scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // If camera unavailable
    if (objectsSnapshot && !objectsSnapshot.cameraAvailable) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = compact ? 'bold 11px monospace' : 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CAMERA FEED LOST', cx, cy - 28);
    } else if (objectsSnapshot) {
      const riskMap = new Map(
        (collision?.objectRisks ?? []).map((r) => [r.trackingId, r])
      );
      const placedLabels: Array<{ x: number; y: number }> = [];
      const drawLabel = (
        text: string,
        lx: number,
        ly: number,
        fill: string,
        font = '10px monospace'
      ) => {
        let adjustedY = ly;
        for (let attempt = 0; attempt < 5; attempt++) {
          const overlaps = placedLabels.some(
            (p) => Math.abs(p.x - lx) < 70 && Math.abs(p.y - adjustedY) < 11
          );
          if (!overlaps) break;
          adjustedY += 11;
        }
        placedLabels.push({ x: lx, y: adjustedY });
        ctx.fillStyle = fill;
        ctx.font = font;
        ctx.textAlign = 'left';
        ctx.fillText(text, lx, adjustedY);
      };

      // Draw detected objects + trajectories + uncertainty + CPA + conflict points
      for (const obj of objectsSnapshot.objects) {
        const objRisk = riskMap.get(obj.trackingId);
        const conflictStatus = objRisk?.intersectionStatus ?? 'NONE';
        const color = getRiskStroke(obj.riskLevel);
        const px = cx + obj.relativePosition.rightM * scale;
        const py = cy - obj.relativePosition.forwardM * scale;

        // Clamp inside outer ring visually if beyond rangeM
        const distPx = Math.hypot(px - cx, py - cy);
        const clampedX =
          distPx > maxR ? cx + ((px - cx) / distPx) * (maxR - 4) : px;
        const clampedY =
          distPx > maxR ? cy + ((py - cy) / distPx) * (maxR - 4) : py;

        // Predicted trajectory with non-color dash style differentiation
        if (showTrajectories && !compact && obj.predictedTrajectory.length > 1) {
          ctx.strokeStyle = `${color}aa`;
          ctx.lineWidth =
            conflictStatus === 'TIME_ALIGNED_CONFLICT' ||
            conflictStatus === 'PROXIMITY_CONFLICT'
              ? 2.2
              : 1.5;
          if (conflictStatus === 'SPATIAL_PATH_INTERSECTION') {
            ctx.setLineDash([2, 4]);
          } else if (
            conflictStatus === 'SAFE_PASSING' ||
            conflictStatus === 'PARALLEL_MOVEMENT'
          ) {
            ctx.setLineDash([6, 4]);
          } else {
            ctx.setLineDash([]);
          }
          ctx.beginPath();
          obj.predictedTrajectory.forEach((pt, idx) => {
            const tx = cx + pt.rightM * scale;
            const ty = cy - pt.forwardM * scale;
            if (idx === 0) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          });
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // CPA diamond marker + label
        const cpaPt = objRisk?.cpaPoint;
        if (
          showTrajectories &&
          !compact &&
          cpaPt &&
          objRisk?.tcpaSec !== null &&
          objRisk.tcpaSec >= 0 &&
          objRisk.cpaDistanceM < rangeM
        ) {
          const cpax = cx + cpaPt.rightM * scale;
          const cpay = cy - cpaPt.forwardM * scale;
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cpax, cpay - 4.5);
          ctx.lineTo(cpax + 4.5, cpay);
          ctx.lineTo(cpax, cpay + 4.5);
          ctx.lineTo(cpax - 4.5, cpay);
          ctx.closePath();
          ctx.stroke();
          if (objRisk.riskLevel !== 'LOW') {
            drawLabel(
              `CPA ${objRisk.cpaDistanceM.toFixed(1)}m`,
              cpax + 6,
              cpay + 9,
              '#fde68a',
              '9px monospace'
            );
          }
        }

        // Conflict point X marker + TTC label
        if (showTrajectories && !compact && obj.conflictPoint) {
          const cpx = cx + obj.conflictPoint.rightM * scale;
          const cpy = cy - obj.conflictPoint.forwardM * scale;
          ctx.strokeStyle =
            conflictStatus === 'SPATIAL_PATH_INTERSECTION' ? '#38bdf8' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cpx - 5, cpy - 5);
          ctx.lineTo(cpx + 5, cpy + 5);
          ctx.moveTo(cpx + 5, cpy - 5);
          ctx.lineTo(cpx - 5, cpy + 5);
          ctx.stroke();
          if (obj.ttcSec !== null) {
            drawLabel(
              `TTC ${obj.ttcSec.toFixed(1)}s`,
              cpx + 7,
              cpy - 6,
              '#fca5a5',
              'bold 9px monospace'
            );
          }
        }

        // Halo for elevated risks
        if (obj.riskLevel === 'CRITICAL' || obj.riskLevel === 'HIGH') {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(clampedX, clampedY, 12, 0, Math.PI * 2);
          ctx.stroke();
        }

        drawObjectGlyph(ctx, obj, clampedX, clampedY, color);

        // Current relative movement vector arrow (proportional to velocity)
        const vMag = Math.hypot(
          obj.relativeVelocity.vForwardMs,
          obj.relativeVelocity.vRightMs
        );
        if (!compact && vMag > 0.35) {
          const vxPx = (obj.relativeVelocity.vRightMs / vMag) * Math.min(24, 8 + vMag * 0.9);
          const vyPx = (-obj.relativeVelocity.vForwardMs / vMag) * Math.min(24, 8 + vMag * 0.9);
          ctx.strokeStyle = `${color}dd`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(clampedX, clampedY);
          ctx.lineTo(clampedX + vxPx, clampedY + vyPx);
          ctx.stroke();
        }

        if (!compact) {
          drawLabel(
            `${obj.trackingId} ${obj.type.slice(0, 3)} (${obj.distanceM.toFixed(0)}m)`,
            clampedX + 10,
            clampedY + 3,
            '#e2e8f0',
            '10px monospace'
          );
        }
      }
    }

    // Center Ego Top-Down Motorcycle representation
    ctx.save();
    ctx.translate(cx, cy);
    // Handlebars
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(7, -5);
    ctx.stroke();
    // Chassis & tires
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(-3.5, -11, 7, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(3, -8);
    ctx.lineTo(-3, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [objectsSnapshot, collision, accentHex, showTrajectories, compact, rangeM]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: compact ? 240 : 460, height: compact ? 240 : 460 }}
      className="max-w-full h-auto block mx-auto"
    />
  );
};
