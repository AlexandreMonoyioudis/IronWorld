(function () {
const Events = Packages.arc.Events;
const Core = Packages.arc.Core;
const Time = Packages.arc.util.Time;
const Log = Packages.arc.util.Log;
const Vars = Packages.mindustry.Vars;
const Mathf = Packages.arc.math.Mathf;
const ContentType = Packages.mindustry.ctype.ContentType;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const Draw = Packages.arc.graphics.g2d.Draw;
const Layer = Packages.mindustry.graphics.Layer;
const Drill = Packages.mindustry.world.blocks.production.Drill;
const UnitFactory = Packages.mindustry.world.blocks.units.UnitFactory;
const Conveyor = Packages.mindustry.world.blocks.distribution.Conveyor;
const SliceMode = Packages.mindustry.world.blocks.Autotiler.SliceMode;
const UnitPayload = Packages.mindustry.world.blocks.payloads.UnitPayload;
const crawlers = require("bios/crawlers");
const directionX = [1, 0, -1, 0];
const directionY = [0, 1, 0, -1];

Events.on(ContentInitEvent, function () {
    const drill = Vars.content.getByName(ContentType.block, "ironworld-marrow-drill");
    const vein = Vars.content.getByName(ContentType.block, "ironworld-vein-conveyor");
    if (vein == null) Log.err("[IronWorld] Could not find the Vein Conveyor.");

    function frameFor(build) {
        // Rhino exposes the adapter's protected field, but ordinary Java wrappers expose the getter.
        const timeScale = typeof build.timeScale === "number" ? build.timeScale : build.timeScale();
        return build.enabled && build.clogHeat <= 0.5 && !Vars.state.rules.editor
            ? Math.floor(Time.time * vein.speed * 8 * timeScale * build.efficiency) % 4
            : 0;
    }

    function drawConnections(build, input) {
        if (vein == null) return;
        Draw.z(Layer.blockUnder);
        // Mindustry's Rhino retains const bindings across loop iterations.
        for (let direction = 0; direction < 4; direction++) {
            var dx = directionX[direction];
            var dy = directionY[direction];
            for (let offset = -1; offset <= 1; offset++) {
                var other = Vars.world.build(build.tileX() + dx * 2 - dy * offset, build.tileY() + dy * 2 + dx * offset);
                if (other == null || !vein.equals(other.block) || !build.team.equals(other.team)) continue;
                var front = other.front();
                var facesOrgan = front != null && front.pos() === build.pos();
                if (facesOrgan !== input) continue;
                Draw.rect(vein.regions[0][frameFor(other)],
                    build.x + dx * Vars.tilesize * 0.75 - dy * offset * Vars.tilesize,
                    build.y + dy * Vars.tilesize * 0.75 + dx * offset * Vars.tilesize,
                    Vars.tilesize * 1.5, Vars.tilesize, direction * 90 + (input ? 180 : 0));
            }
        }
        Draw.z(Layer.block);
    }

    if (vein != null) {
        vein.buildType = function () {
            return extend(Conveyor.ConveyorBuild, vein, {
                draw: function () {
                    const frame = frameFor(this);
                    Draw.z(Layer.blockUnder);
                    for (let i = 0; i < 4; i++) {
                        if ((this.blending & (1 << i)) === 0) continue;
                        var direction = this.rotation - i;
                        var index = (direction + 4) % 4;
                        Draw.rect(vein.sliced(vein.regions[0][frame], i === 0 ? SliceMode.top : SliceMode.bottom),
                            this.x + directionX[index] * Vars.tilesize * 0.75,
                            this.y + directionY[index] * Vars.tilesize * 0.75, direction * 90);
                    }

                    const region = vein.regions[this.blendbits][frame];
                    Draw.z(Layer.block - 0.2);
                    Draw.rect(region, this.x, this.y, Vars.tilesize * this.blendsclx, Vars.tilesize * this.blendscly, this.rotation * 90);

                    const dx = directionX[this.rotation];
                    const dy = directionY[this.rotation];
                    for (let i = 0; i < this.len; i++) {
                        var along = Vars.tilesize * (this.ys[i] - 0.5);
                        var across = Vars.tilesize * this.xs[i] / 2;
                        var x = this.x + dx * along - dy * across;
                        var y = this.y + dy * along + dx * across;
                        Draw.z(Layer.block - 0.1 + (x / Vars.world.unitWidth() + y / Vars.world.unitHeight()) * 0.01);
                        Draw.rect(this.ids[i].fullIcon, x, y, Vars.itemSize * 0.55, Vars.itemSize * 0.55);
                    }
                    if (this.len > 0) {
                        Draw.z(Layer.block - 0.07);
                        Draw.alpha(0.35);
                        Draw.rect(region, this.x, this.y, Vars.tilesize * this.blendsclx, Vars.tilesize * this.blendscly, this.rotation * 90);
                        Draw.reset();
                    }
                }
            });
        };
    }

    if (drill == null) {
        Log.err("[IronWorld] Could not find the Marrow Drill.");
    } else {
        const organ = Vars.headless ? null : Core.atlas.find(drill.name + "-organ");
        if (!Vars.headless && !organ.found()) Log.err("[IronWorld] Could not find the Marrow Drill organ sprite.");
        drill.buildType = function () {
            return extend(Drill.DrillBuild, drill, {
                draw: function () {
                    drawConnections(this, false);
                    const pulse = 1 + (0.035 + this.warmup * 0.04) * Math.sin(Time.time / 9);
                    Draw.rect(organ, this.x, this.y, organ.width * organ.scl() * pulse, organ.height * organ.scl() * pulse);
                    Draw.reset();
                }
            });
        };
    }

    function configureCocoon(name, segmented) {
        const cocoon = Vars.content.getByName(ContentType.block, "ironworld-" + name);
        if (cocoon == null) {
            Log.err("[IronWorld] Could not find " + name + ".");
            return;
        }
        const interior = Vars.headless ? null : Core.atlas.find(cocoon.name + "-interior");
        const upper = Vars.headless ? null : Core.atlas.find(cocoon.name + "-upper");
        const lower = Vars.headless ? null : Core.atlas.find(cocoon.name + "-lower");
        if (!Vars.headless && (!interior.found() || !upper.found() || !lower.found())) Log.err("[IronWorld] Could not find shell sprites for " + name + ".");
        cocoon.buildType = function () {
            let opening = 0;
            let hatchlingRef = null;
            return extend(UnitFactory.UnitFactoryBuild, cocoon, {
                updateTile: function () {
                    this.super$updateTile();
                    if (Vars.headless) return;
                    let hatchling = hatchlingRef == null ? null : hatchlingRef.get();
                    if (this.payload instanceof UnitPayload) {
                        hatchling = this.payload.unit;
                        if (hatchlingRef == null || !hatchling.equals(hatchlingRef.get())) {
                            hatchlingRef = new java.lang.ref.WeakReference(hatchling);
                        }
                        if (segmented) crawlers.prepareCocoonCrawler(hatchling, this);
                    } else if (hatchling != null) {
                        const halfSize = cocoon.size * Vars.tilesize / 2 + hatchling.hitSize / 2;
                        const emerging = segmented ? crawlers.crawlerEmerging(hatchling, this) :
                            hatchling.isValid() &&
                            Math.abs(hatchling.x - this.x) <= halfSize &&
                            Math.abs(hatchling.y - this.y) <= halfSize;
                        if (!emerging) {
                            hatchling = null;
                            hatchlingRef = null;
                        }
                    }
                    const target = hatchling != null ? 1 : 0;
                    opening = Mathf.approachDelta(opening, target, 0.08);
                },
                draw: function () {
                    drawConnections(this, true);
                    Draw.rect(cocoon.region, this.x, this.y);
                    Draw.rect(interior, this.x, this.y, this.rotdeg());
                    this.payRotation = this.rotdeg();
                    Draw.z(Layer.blockOver);
                    this.drawPayload();
                    Draw.z(Layer.blockOver + 0.1);
                    const dx = -directionY[this.rotation] * opening * 4;
                    const dy = directionX[this.rotation] * opening * 4;
                    Draw.rect(upper, this.x + dx, this.y + dy, this.rotdeg());
                    Draw.rect(lower, this.x - dx, this.y - dy, this.rotdeg());
                    Draw.rect(cocoon.outRegion, this.x, this.y, this.rotdeg());
                    Draw.reset();
                }
            });
        };
    }
    configureCocoon("crawler-cocoon", true);
    configureCocoon("brood-chamber", false);
});
})();
