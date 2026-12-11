import { App, PluginSettingTab, Setting } from "obsidian";
import type CircuitSketchPlugin from "./main";
import type { GateStandard, ResistorStyle } from "./symbols/registry";

export interface CircuitSketchSettings {
  defaultGridSize: number;
  snapToGrid: boolean;
  wireCrossingStyle: "plain" | "hop";
  gateStandard: GateStandard;
  resistorStyle: ResistorStyle;
  showUnconnectedPins: boolean;
  showLiveDrcInEditor: boolean;
  defaultExportScale: number;
  exportFolder: string;
}

export const DEFAULT_SETTINGS: CircuitSketchSettings = {
  defaultGridSize: 20,
  snapToGrid: true,
  wireCrossingStyle: "plain",
  gateStandard: "ansi",
  resistorStyle: "ieee",
  showUnconnectedPins: false,
  showLiveDrcInEditor: true,
  defaultExportScale: 2,
  exportFolder: "attachments",
};

export class CircuitSketchSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: CircuitSketchPlugin,
  ) {
    super(app, plugin);
  }

  override display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Default grid size")
      .setDesc(
        "Grid spacing in pixels for newly inserted diagrams (default 20).",
      )
      .addSlider((slider) =>
        slider
          .setLimits(10, 40, 2)
          .setValue(this.plugin.settings.defaultGridSize)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.defaultGridSize = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Snap to grid")
      .setDesc("Snap parts, wires, and labels to the grid in the editor.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.snapToGrid)
          .onChange(async (value) => {
            this.plugin.settings.snapToGrid = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Wire crossing style")
      .setDesc("Choose whether non-connected crossing wires show a hop bridge.")
      .addDropdown((dd) =>
        dd
          .addOption("plain", "Plain crossing")
          .addOption("hop", "Bridge hop")
          .setValue(this.plugin.settings.wireCrossingStyle)
          .onChange(async (value) => {
            this.plugin.settings.wireCrossingStyle = value as "plain" | "hop";
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Logic gate standard")
      .setDesc("ANSI distinctive shapes or IEC rectangular symbols.")
      .addDropdown((dd) =>
        dd
          .addOption("ansi", "ANSI / IEEE (distinctive)")
          .addOption("iec", "IEC (rectangular)")
          .setValue(this.plugin.settings.gateStandard)
          .onChange(async (value) => {
            this.plugin.settings.gateStandard = value as GateStandard;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Resistor style")
      .setDesc("IEEE zigzag or IEC rectangular resistor symbol.")
      .addDropdown((dd) =>
        dd
          .addOption("ieee", "IEEE (zigzag)")
          .addOption("iec", "IEC (box)")
          .setValue(this.plugin.settings.resistorStyle)
          .onChange(async (value) => {
            this.plugin.settings.resistorStyle = value as ResistorStyle;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Show unconnected pin markers in notes")
      .setDesc(
        "Render small hollow circles on unconnected pins in inline diagrams.",
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showUnconnectedPins)
          .onChange(async (value) => {
            this.plugin.settings.showUnconnectedPins = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Show live DRC hints in editor")
      .setDesc(
        "Highlight unconnected pins and overlapping components while editing.",
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showLiveDrcInEditor)
          .onChange(async (value) => {
            this.plugin.settings.showLiveDrcInEditor = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Default PNG export scale")
      .setDesc("Resolution multiplier when exporting diagrams as PNG.")
      .addDropdown((dd) =>
        dd
          .addOption("1", "1x")
          .addOption("2", "2x (Retina)")
          .addOption("3", "3x")
          .addOption("4", "4x")
          .setValue(String(this.plugin.settings.defaultExportScale))
          .onChange(async (value) => {
            this.plugin.settings.defaultExportScale = Number(value) || 2;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Export folder")
      .setDesc("Default vault folder for exported SVG and PNG files.")
      .addText((text) =>
        text
          .setPlaceholder("attachments")
          .setValue(this.plugin.settings.exportFolder)
          .onChange(async (value) => {
            this.plugin.settings.exportFolder = value.trim() || "attachments";
            await this.plugin.saveSettings();
          }),
      );
  }
}
