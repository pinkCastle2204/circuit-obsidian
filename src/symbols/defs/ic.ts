import type { Part } from "../../model/types";
import { registerSymbol, type SymbolDef, type SymbolPin } from "../registry";

function parsePinList(raw: unknown, fallback: string[]): string[] {
  if (typeof raw === "string") {
    const items = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (items.length > 0) return items.slice(0, 12);
  }
  return fallback;
}

function resolveIcLayout(part?: Part): {
  left: string[];
  right: string[];
  halfW: number;
  halfH: number;
  pins: SymbolPin[];
} {
  const left = parsePinList(part?.props?.leftPins, [
    "IN1",
    "IN2",
    "CLK",
    "GND",
  ]);
  const right = parsePinList(part?.props?.rightPins, ["OUT1", "OUT2", "VCC"]);
  const rows = Math.max(left.length, right.length, 2);

  const halfW = 3; // total pin span = 6 (-3 to +3), body -2 to +2
  const startY = -Math.floor((rows - 1) / 2);
  const endY = startY + rows - 1;
  const halfH = Math.max(2, Math.max(Math.abs(startY), Math.abs(endY)) + 1);

  const pins: SymbolPin[] = [];
  left.forEach((name, idx) => {
    pins.push({
      id: `l${idx + 1}`,
      name,
      x: -halfW,
      y: startY + idx,
      dir: "l",
    });
  });
  right.forEach((name, idx) => {
    pins.push({
      id: `r${idx + 1}`,
      name,
      x: halfW,
      y: startY + idx,
      dir: "r",
    });
  });

  return { left, right, halfW, halfH, pins };
}

export const genericIcSymbol: SymbolDef = {
  type: "ic",
  category: "ic",
  name: "Generic IC",
  size: { w: 6, h: 6 },
  pins: resolveIcLayout().pins,
  defaultRef: "U",
  defaultValue: "IC",
  netlist: { spice: "X{ref} {l1} {r1} {value}" },
  propSchema: [
    {
      key: "leftPins",
      label: "Left pins (comma-sep)",
      kind: "string",
      defaultValue: "IN1,IN2,CLK,GND",
    },
    {
      key: "rightPins",
      label: "Right pins (comma-sep)",
      kind: "string",
      defaultValue: "OUT1,OUT2,VCC",
    },
  ],
  resolvePins: (part) => resolveIcLayout(part).pins,
  resolveSize: (part) => {
    const layout = resolveIcLayout(part);
    return { w: layout.halfW * 2, h: layout.halfH * 2 };
  },
  draw(g, ctx) {
    const layout = resolveIcLayout(ctx?.part);
    const bodyX = -layout.halfW + 1;
    const bodyW = (layout.halfW - 1) * 2;
    const bodyY = -layout.halfH + 0.35;
    const bodyH = (layout.halfH - 0.35) * 2;

    g.rect(bodyX, bodyY, bodyW, bodyH);
    // Notch at top
    g.path(`M -0.4 ${bodyY} A 0.4 0.35 0 0 0 0.4 ${bodyY}`);

    for (const pin of layout.pins) {
      if (pin.dir === "l") {
        g.line(pin.x, pin.y, bodyX, pin.y);
        if (pin.name) {
          g.text(bodyX + 0.25, pin.y, pin.name, {
            size: 0.42,
            align: "left",
            mono: true,
          });
        }
      } else {
        g.line(bodyX + bodyW, pin.y, pin.x, pin.y);
        if (pin.name) {
          g.text(bodyX + bodyW - 0.25, pin.y, pin.name, {
            size: 0.42,
            align: "right",
            mono: true,
          });
        }
      }
    }
  },
};

export function registerIcSymbols(): void {
  registerSymbol(genericIcSymbol);
}
