import { registerGateSymbols } from "./defs/gates";
import { registerIcSymbols } from "./defs/ic";
import { registerMiscSymbols } from "./defs/misc";
import { registerPassiveSymbols } from "./defs/passives";
import { registerSemiconductorSymbols } from "./defs/semiconductors";
import { registerSourceSymbols } from "./defs/sources";

let initialized = false;

export function initSymbols(): void {
  if (initialized) return;
  initialized = true;
  registerPassiveSymbols();
  registerSemiconductorSymbols();
  registerSourceSymbols();
  registerGateSymbols();
  registerIcSymbols();
  registerMiscSymbols();
}

export * from "./registry";
