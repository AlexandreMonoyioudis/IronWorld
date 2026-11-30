(function () {
const Events = Packages.arc.Events;
const Vars = Packages.mindustry.Vars;
const ContentType = Packages.mindustry.ctype.ContentType;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const AttributeCrafter = Packages.mindustry.world.blocks.production.AttributeCrafter;
const Log = Packages.arc.util.Log;

Events.on(ContentInitEvent, function () {
    const cultivator = Vars.content.getByName(ContentType.block, "ironworld-spore-cultivator");
    if (cultivator == null) {
        Log.err("[IronWorld] Could not find the Geothermal Spore Cultivator.");
        return;
    }
    cultivator.buildType = function () {
        return extend(AttributeCrafter.AttributeCrafterBuild, cultivator, {
            efficiencyMultiplier: function () {
                return Math.min(cultivator.maxBoost, cultivator.boostScale * this.attrsum);
            },
            shouldConsume: function () {
                return this.attrsum > 0 && this.super$shouldConsume();
            }
        });
    };
});
})();
