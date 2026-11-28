(function () {
const Events = Packages.arc.Events;
const Core = Packages.arc.Core;
const Trigger = Packages.mindustry.game.EventType.Trigger;
const Vars = Packages.mindustry.Vars;
const Fonts = Packages.mindustry.ui.Fonts;
const Log = Packages.arc.util.Log;

let windAirIconRegistered = false;

Events.run(Trigger.uiDrawBegin, function () {
    if (windAirIconRegistered || Vars.headless) return;
    windAirIconRegistered = true;

    const iconRegion = Core.atlas.find("ironworld-wind-air-inline-ui");
    const uiRegion = Core.atlas.find("logo");
    if (!iconRegion.found() || iconRegion.texture != uiRegion.texture) {
        Log.err("[IronWorld] Could not register the Wind Air text icon from the UI atlas.");
        return;
    }

    let iconCode = 0xe000;
    while (iconCode <= 0xf8ff && Fonts.unicodeToName(iconCode) != null) {
        iconCode++;
    }
    if (iconCode > 0xf8ff) {
        Log.err("[IronWorld] No free private-use font character is available for the Wind Air text icon.");
        return;
    }

    Fonts.registerIcon("ironworld-wind-air", "ironworld-wind-air-inline-ui", iconCode, iconRegion);
    Log.info("[IronWorld] Registered the Wind Air text icon.");
});
})();
