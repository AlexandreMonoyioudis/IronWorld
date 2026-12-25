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

    function sectorNameKey(name) {
        const key = String(name).toLowerCase();
        return key.indexOf("ironworld-") === 0 ? key.substring("ironworld-".length) : key;
    }

    function loadOpponents() {
        const mod = Vars.mods.getMod("ironworld");
        if (mod == null) {
            Log.err("[IronWorld] Could not find mod files for sector opponent labels.");
            return {byId: {}, byName: {}};
        }

        const files = mod.root.child("content/sectors").list();
        const opponents = {byId: {}, byName: {}};
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (!file.extension().equals("hjson")) continue;

            const data = Jval.read(file.readString());
            const opponent = data.getString("opponent", null);
            if (opponent != null && opponent.trim().length > 0) {
                const value = opponent.trim();
                const sectorId = data.getInt("sector", -1);
                if (sectorId >= 0) opponents.byId[sectorId] = value;
                opponents.byName[sectorNameKey(file.nameWithoutExtension())] = value;
            }
        }
        return opponents;
    }

    Events.on(ClientLoadEvent, function () {
        const opponents = loadOpponents();
        const presetOpponentCache = {};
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
            let opponent = presetOpponentCache[presetName];
            if (opponent == null) {
                const sourceFile = sector.preset.minfo.sourceFile;
                if (sourceFile != null) {
                    const configuredOpponent = Jval.read(sourceFile.readString()).getString("opponent", null);
                    if (configuredOpponent != null && configuredOpponent.trim().length > 0) {
                        opponent = configuredOpponent.trim();
                        presetOpponentCache[presetName] = opponent;
                    }
                }
            }
            opponent = opponent ||
                opponents.byId[sector.id] ||
                opponents.byName[sectorNameKey(presetName)] ||
                Team.crux.localized();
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
