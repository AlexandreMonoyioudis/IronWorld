(function () {
const Events = Packages.arc.Events;
const ClientLoadEvent = Packages.mindustry.game.EventType.ClientLoadEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const Vars = Packages.mindustry.Vars;
const Log = Packages.arc.util.Log;

Events.on(ClientLoadEvent, function () {
    [
        "cage-guard", "point", "poke", "scourer", "skimmer", "sweeper",
        "brood-keeper", "iron-beetle", "iron-centipede", "iron-crawler",
        "iron-leviathan", "iron-mite"
    ].forEach(function (name) {
        const unit = Vars.content.getByName(ContentType.unit, "ironworld-" + name);
        if (unit == null || unit.region == null || !unit.region.found()) {
            Log.err("[IronWorld] Could not find the body sprite for " + name + "'s shadow.");
            return;
        }

        unit.shadowRegion = unit.region;
    });
});
})();
