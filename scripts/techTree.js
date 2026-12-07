(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const Vars = Packages.mindustry.Vars;
const TechTreeNode = Packages.mindustry.content.TechTree.TechNode;
const Produce = Packages.mindustry.game.Objectives.Produce;
const Log = Packages.arc.util.Log;

Events.on(ContentInitEvent, function () {
    const permendur = Vars.content.getByName(ContentType.item, "ironworld-Permendur");
    const slag = Vars.content.getByName(ContentType.liquid, "slag");
    const ironWorld = Vars.content.getByName(ContentType.planet, "ironworld-IronWorld");
    if (slag == null || ironWorld == null) {
        Log.err("[IronWorld] Could not find vanilla Slag or IronWorld to update liquid visibility.");
    } else if (!slag.shownPlanets.isEmpty()) {
        slag.shownPlanets.add(ironWorld);
    }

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

    const gravel = Vars.content.getByName(ContentType.item, "ironworld-gravel");
    const sporePod = Vars.content.getByName(ContentType.item, "spore-pod");
    if (gravel == null || sporePod == null) {
        Log.err("[IronWorld] Could not find Gravel or vanilla Spore Pod to add the IronWorld tech-tree node.");
    } else if (gravel.techNode == null) {
        Log.err("[IronWorld] Gravel has no tech-tree node; could not add Spore Pod after it.");
    } else {
        const existingSporeNode = sporePod.techNode;
        const sporeNode = new TechTreeNode(gravel.techNode, sporePod, sporePod.researchRequirements());
        sporeNode.objectives.add(new Produce(sporePod));
        if (existingSporeNode != null) {
            sporePod.techNode = existingSporeNode;
        }
        Log.info("[IronWorld] Added a Spore Pod node after Gravel without replacing existing tech-tree nodes.");
    }
});
})();
