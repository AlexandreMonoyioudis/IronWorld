(function () {
const Events = Packages.arc.Events;
const Core = Packages.arc.Core;
const Draw = Packages.arc.graphics.g2d.Draw;
const Time = Packages.arc.util.Time;
const Vars = Packages.mindustry.Vars;
const Layer = Packages.mindustry.graphics.Layer;
const ContentType = Packages.mindustry.ctype.ContentType;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const AttributeCrafter = Packages.mindustry.world.blocks.production.AttributeCrafter;
const DrawBlock = Packages.mindustry.world.draw.DrawBlock;
const Log = Packages.arc.util.Log;

Events.on(ContentInitEvent, function () {
    const cultivator = Vars.content.getByName(ContentType.block, "ironworld-spore-cultivator");
    if (cultivator == null) {
        Log.err("[IronWorld] Could not find the Geothermal Spore Cultivator.");
        return;
    }
    const biospore = Vars.content.getByName(ContentType.item, "ironworld-biospore");
    if (biospore == null) Log.err("[IronWorld] Could not find Biospores for the Geothermal Spore Cultivator.");
    if (!Vars.headless) {
        const bottom = Core.atlas.find(cultivator.name + "-bottom1");
        if (!bottom.found()) {
            Log.err("[IronWorld] Could not find the Geothermal Spore Cultivator bottom sprite.");
        } else {
            const original = cultivator.drawer;
            cultivator.drawer = extend(DrawBlock, {
                draw: function (build) {
                    const activity = build.warmup;
                    const phase = Time.time / 7;
                    const pulse = Math.sin(phase);
                    const squash = 1 + pulse * 0.02 * activity;
                    const width = bottom.width * bottom.scl() * squash;
                    const height = bottom.height * bottom.scl() * (2 - squash);
                    const x = build.x + Math.sin(phase * 1.3) * 0.2 * activity;
                    const y = build.y + Math.cos(phase) * 0.15 * activity;
                    const previousZ = Draw.z();
                    Draw.z(Layer.blockUnder);
                    if (activity > 0.001) {
                        Draw.alpha(activity);
                        Draw.rect(bottom, x, y, width, height, pulse * 3.5 * activity);
                    }
                    Draw.z(previousZ);
                    Draw.reset();
                    original.draw(build);
                    Draw.reset();
                },
                drawPlan: function (block, plan, list) {
                    original.drawPlan(block, plan, list);
                },
                drawLight: function (build) {
                    original.drawLight(build);
                },
                load: function (block) {
                    original.load(block);
                },
                icons: function (block) {
                    return original.finalIcons(block);
                },
                getRegionsToOutline: function (block, out) {
                    original.getRegionsToOutline(block, out);
                }
            });
        }
    }
    cultivator.buildType = function () {
        return extend(AttributeCrafter.AttributeCrafterBuild, cultivator, {
            efficiencyMultiplier: function () {
                return Math.min(cultivator.maxBoost, cultivator.boostScale * this.attrsum);
            },
            shouldConsume: function () {
                return this.attrsum > 0 && this.super$shouldConsume();
            },
            offload: function (item) {
                if (biospore == null || !biospore.equals(item)) {
                    this.super$offload(item);
                    return;
                }
                this.produced(item, 1);
                this.handleItem(this, item);
            },
            dumpOutputs: function () {
                if (biospore == null || this.items.get(biospore) > 10) {
                    this.super$dumpOutputs();
                }
            }
        });
    };
});
})();
