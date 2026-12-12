(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ClientLoadEvent = Packages.mindustry.game.EventType.ClientLoadEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const Vars = Packages.mindustry.Vars;
const Log = Packages.arc.util.Log;
const GroundAI = Packages.mindustry.ai.types.GroundAI;
const Turret = Packages.mindustry.world.blocks.defense.turrets.Turret;
const Building = Packages.mindustry.gen.Building;
const Unit = Packages.mindustry.gen.Unit;

Events.on(ClientLoadEvent, function () {
    ["point", "poke"].forEach(function (name) {
        const unit = Vars.content.getByName(ContentType.unit, "ironworld-" + name);
        if (unit == null || unit.region == null || !unit.region.found()) {
            Log.err("[IronWorld] Could not find the body sprite for " + name + "'s shadow.");
            return;
        }

        unit.shadowRegion = unit.region;
    });
});

Events.on(ContentInitEvent, function () {
    ["point", "poke"].forEach(function (name) {
        const unit = Vars.content.getByName(ContentType.unit, "ironworld-" + name);
        if (unit == null) {
            Log.err("[IronWorld] Could not find the " + name + " unit to configure its combat movement.");
            return;
        }

        unit.aiController = function () {
            return extend(GroundAI, {
                updateMovement: function () {
                    const target = this.target;
                    if (target != null &&
                        !this.invalid(target) &&
                        ((target instanceof Building && target.block instanceof Turret) ||
                            (target instanceof Unit && target.isPlayer())) &&
                        this.unit.within(target, this.unit.type.range * 0.9)) {
                        this.unit.vel.setZero();
                        this.faceTarget();
                        return;
                    }

                    this.super$updateMovement();
                }
            });
        };
        Log.info("[IronWorld] " + name + " combat movement configured.");
    });
});
})();
