import { registerGateSymbols } from "./defs/gates";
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
}

export * from "./registry";
