(function () {
    const Events = Packages.arc.Events;
    const Core = Packages.arc.Core;
    const Jval = Packages.arc.util.serialization.Jval;
    const Align = Packages.arc.util.Align;
    const ClientLoadEvent = Packages.mindustry.game.EventType.ClientLoadEvent;
    const Trigger = Packages.mindustry.game.EventType.Trigger;
    const Team = Packages.mindustry.game.Team;
    const Vars = Packages.mindustry.Vars;
    const Log = Packages.arc.util.Log;

    function loadOpponents() {
        const mod = Vars.mods.getMod("ironworld");
        if (mod == null) {
            Log.err("[IronWorld] Could not find mod files for sector opponent labels.");
            return {};
        }

        const files = mod.root.child("content/sectors").list();
        const opponents = {};
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (!file.extension().equals("hjson")) continue;

            const opponent = Jval.read(file.readString()).getString("opponent", null);
            if (opponent != null && opponent.trim().length > 0) {
                opponents[file.nameWithoutExtension()] = opponent.trim();
            }
        }
        return opponents;
    }

    Events.on(ClientLoadEvent, function () {
        const opponents = loadOpponents();
        let previousSectorKey = null;
        let threatLabel = null;
        let originalThreatText = null;

        Events.run(Trigger.update, function () {
            const dialog = Vars.ui.planet;
            const sector = dialog.selected;
            const sectorKey = sector == null ? null : sector.planet.name + ":" + sector.id + ":" + sector.hasBase();
            if (sectorKey === previousSectorKey) return;
            previousSectorKey = sectorKey;

            const table = dialog.sectorTop;

            if (threatLabel != null && originalThreatText != null) threatLabel.setText(originalThreatText);
            threatLabel = null;
            originalThreatText = null;

            if (sector == null || sector.preset == null || sector.planet.name !== "ironworld-IronWorld" || sector.hasBase()) return;
            if (sector.preset.locked() && sector.preset.techNode != null) return;

            const presetName = sector.preset.name;
            const separator = presetName.indexOf("-");
            const sectorName = separator < 0 ? presetName : presetName.substring(separator + 1);
            const opponent = opponents[sectorName] || Team.crux.localized();
            const opponentText = Core.bundle.format("sector.opponent", opponent);
            const cells = table.getCells();
            if (cells.size <= 2) return;
            const threatCell = cells.get(2);
            threatLabel = threatCell.get();
            originalThreatText = String(threatLabel.getText());
            threatLabel.setText(originalThreatText + "\n" + opponentText);
            threatLabel.setAlignment(Align.center);
            table.pack();
            table.act(0);
        });
    });
})();
