(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const Vars = Packages.mindustry.Vars;
const TechTreeNode = Packages.mindustry.content.TechTree.TechNode;
const Log = Packages.arc.util.Log;

Events.on(ContentInitEvent, function () {
    const permendur = Vars.content.getByName(ContentType.item, "ironworld-Permendur");
    const slag = Vars.content.getByName(ContentType.liquid, "slag");
    if (permendur == null || slag == null) {
        Log.err("[IronWorld] Could not find Permendur or vanilla Slag to add the IronWorld tech-tree node.");
    } else if (permendur.techNode == null) {
        Log.err("[IronWorld] Permendur has no tech-tree node; could not add Slag after it.");
    } else {
        const existingSlagNode = slag.techNode;
        new TechTreeNode(permendur.techNode, slag, slag.researchRequirements());
        if (existingSlagNode != null) {
            slag.techNode = existingSlagNode;
        }
        Log.info("[IronWorld] Added a Slag node after Permendur without replacing existing tech-tree nodes.");
    }
});
})();
