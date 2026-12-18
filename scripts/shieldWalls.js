(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const Vars = Packages.mindustry.Vars;
const Log = Packages.arc.util.Log;
const Mathf = Packages.arc.math.Mathf;
const Fx = Packages.mindustry.content.Fx;
const Seq = Packages.arc.struct.Seq;
const Consume = Packages.mindustry.world.consumers.Consume;
const ConsumeLiquid = Packages.mindustry.world.consumers.ConsumeLiquid;
const MendProjector = Packages.mindustry.world.blocks.defense.MendProjector;

Events.on(ContentInitEvent, function () {
    const alloyShieldWall = Vars.content.getByName(ContentType.block, "ironworld-alloy-shield-wall");
    const reinforcedAlloyShieldWall = Vars.content.getByName(ContentType.block, "ironworld-reinforced-alloy-shield-wall");
    const windAir = Vars.content.getByName(ContentType.liquid, "ironworld-wind-air");
    if (windAir == null) {
        Log.err("[IronWorld] Could not find Wind Air to configure mend-cycle consumption.");
        return;
    }

    const windAirPerMend = 5;
    function configureShieldWall(block) {
        block.liquidFilter[windAir.id] = true;
        const airConsumer = extend(ConsumeLiquid, windAir, windAirPerMend, {
            efficiency: function (build) {
                return build.liquids.get(windAir) >= windAirPerMend ? 1 : 0;
            }
        });
        airConsumer.update = false;
        block.consumers = Seq.with(block.consumers).add(airConsumer).toArray(Consume);
        block.nonOptionalConsumers = Seq.with(block.nonOptionalConsumers).add(airConsumer).toArray(Consume);
        block.hasConsumers = true;

        block.buildType = function () {
            return extend(MendProjector.MendBuild, block, {
                updateTile: function () {
                    const canHeal = !this.checkSuppression();
                    const hasMendAir = this.liquids.get(windAir) >= windAirPerMend;

                    this.smoothEfficiency = Mathf.lerpDelta(this.smoothEfficiency, this.efficiency, 0.08);
                    this.heat = Mathf.lerpDelta(
                        this.heat,
                        this.efficiency > 0 && canHeal && this.damaged() && hasMendAir ? 1 : 0,
                        0.08
                    );
                    this.charge += this.heat * this.delta();
                    this.phaseHeat = Mathf.lerpDelta(this.phaseHeat, this.optionalEfficiency, 0.1);

                    if (this.optionalEfficiency > 0 &&
                        this.timer.get(block.timerUse, block.useTime / this.timeScale) &&
                        canHeal) {
                        this.consume();
                    }

                    if (this.charge >= block.reload && canHeal) {
                        if (!this.damaged() || this.isHealSuppressed()) {
                            this.charge = 0;
                            return;
                        }

                        if (this.efficiency <= 0 || this.liquids.get(windAir) < windAirPerMend) {
                            this.charge = block.reload;
                            return;
                        }

                        this.liquids.remove(windAir, windAirPerMend);
                        this.charge = 0;
                        this.heal(
                            this.maxHealth *
                            (block.healPercent + this.phaseHeat) /
                            100 * this.efficiency
                        );
                        this.recentlyHealed();
                        Fx.healBlockFull.at(
                            this.x,
                            this.y,
                            block.size,
                            block.baseColor,
                            block
                        );
                        block.mendSound.at(
                            this,
                            1 + Mathf.range(0.1),
                            block.mendSoundVolume
                        );
                    }
                }
            });
        };
    }

    if (alloyShieldWall == null) {
        Log.err("[IronWorld] Could not find the Alloy Shield Wall to configure mend-cycle consumption.");
    } else {
        configureShieldWall(alloyShieldWall);
        Log.info("[IronWorld] Alloy Shield Wall configured to consume Wind Air per mend.");
    }

    if (reinforcedAlloyShieldWall == null) {
        Log.err("[IronWorld] Could not find the Reinforced Alloy Shield Wall to configure mend-cycle consumption.");
    } else {
        configureShieldWall(reinforcedAlloyShieldWall);
        Log.info("[IronWorld] Reinforced Alloy Shield Wall configured to consume Wind Air per mend.");
    }
});
})();
