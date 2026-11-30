(function () {
const Events = Packages.arc.Events;
const Core = Packages.arc.Core;
const Trigger = Packages.mindustry.game.EventType.Trigger;
const Groups = Packages.mindustry.gen.Groups;
const Log = Packages.arc.util.Log;
const Time = Packages.arc.util.Time;
const Vars = Packages.mindustry.Vars;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const GroundAI = Packages.mindustry.ai.types.GroundAI;
const Units = Packages.mindustry.entities.Units;
const Mathf = Packages.arc.math.Mathf;
const UnitType = Packages.mindustry.type.UnitType;
const CrawlUnit = Packages.mindustry.gen.CrawlUnit;
const EntityMapping = Packages.mindustry.gen.EntityMapping;
const Blocks = Packages.mindustry.content.Blocks;
const Liquids = Packages.mindustry.content.Liquids;
const Angles = Packages.arc.math.Angles;
const Draw = Packages.arc.graphics.g2d.Draw;
const Layer = Packages.mindustry.graphics.Layer;

const crawlerBodies = new java.util.WeakHashMap();
const crawlerSegmentSpacing = 3;
const crawlerResetDistance = 24;
const crawlerSubmergedAlpha = 0.3;
const crawlerMaxDrowning = 0.98;
const crawlerLavaDrownTime = 345;
const centipedeLegRegions = {};

function crawlerSegmentCount(unit) {
    if (unit.type.id !== ironCrawlerType.id) return unit.type.segments;
    return Mathf["randomSeed(long,int,int)"](unit.id, 5, unit.type.segments);
}

function crawlerSpacing(unit) {
    if (unit.type.id === ironLeviathanType.id) return crawlerSegmentSpacing * 4;
    return unit.type.id === ironCentipedeType.id ? crawlerSegmentSpacing * 2 : crawlerSegmentSpacing;
}

function crawlerBody(unit) {
    let body = crawlerBodies.get(unit);
    if (body == null || body.id !== unit.id) {
        const segments = [];
        const segmentCount = crawlerSegmentCount(unit);
        for (let i = 0; i < segmentCount; i++) {
            var distance = (segmentCount - i) * crawlerSpacing(unit);
            segments.push({
                x: unit.x + Angles.trnsx(unit.rotation + 180, distance),
                y: unit.y + Angles.trnsy(unit.rotation + 180, distance),
                rotation: unit.rotation,
                submersion: 0,
                lavaFloor: null
            });
        }
        body = {id: unit.id, x: unit.x, y: unit.y, segments: segments, submersion: 0, lavaFloor: null};
        crawlerBodies.put(unit, body);
    }
    return body;
}

function prepareCocoonCrawler(unit, cocoon) {
    if (unit.type.id !== ironCrawlerType.id || crawlerBodies.get(unit) != null) return;

    const segments = [];
    const count = crawlerSegmentCount(unit);
    const angle = cocoon.rotdeg() * Math.PI / 180;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const radius = 4.5;
    // A circular coil keeps the full tail within the cocoon until it is pulled out.
    let parentX = cocoon.x;
    let parentY = cocoon.y;
    for (let i = count - 1; i >= 0; i--) {
        var turn = (count - i) * 2 * Math.asin(crawlerSegmentSpacing / (2 * radius));
        var along = -radius * Math.sin(turn);
        var across = radius * (1 - Math.cos(turn));
        var x = cocoon.x + along * cosine - across * sine;
        var y = cocoon.y + along * sine + across * cosine;
        segments[i] = {
            x: x, y: y, rotation: Angles.angle(x, y, parentX, parentY),
            submersion: 0, lavaFloor: null
        };
        parentX = x;
        parentY = y;
    }
    crawlerBodies.put(unit, {
        id: unit.id, x: cocoon.x + cocoon.payVector.x, y: cocoon.y + cocoon.payVector.y,
        segments: segments, submersion: 0, lavaFloor: null, cocoon: cocoon
    });
}

function insideCocoon(cocoon, x, y) {
    const halfSize = cocoon.block.size * Vars.tilesize / 2;
    return Math.abs(x - cocoon.x) <= halfSize && Math.abs(y - cocoon.y) <= halfSize;
}

function crawlerEmerging(unit, cocoon) {
    const body = crawlerBodies.get(unit);
    return body != null && body.cocoon != null && body.cocoon.equals(cocoon) && unit.isValid();
}

function updateCrawlerBody(unit) {
    let body = crawlerBody(unit);
    const spacing = crawlerSpacing(unit);
    const dx = unit.x - body.x;
    const dy = unit.y - body.y;
    if (dx * dx + dy * dy > crawlerResetDistance * crawlerResetDistance) {
        crawlerBodies.remove(unit);
        body = crawlerBody(unit);
    }
    body.x = unit.x;
    body.y = unit.y;

    let parentX = unit.x;
    let parentY = unit.y;
    for (let i = body.segments.length - 1; i >= 0; i--) {
        var segment = body.segments[i];
        var x = parentX - segment.x;
        var y = parentY - segment.y;
        var distance = Math.sqrt(x * x + y * y);
        if (distance > 0.001) {
            segment.x = parentX - x * spacing / distance;
            segment.y = parentY - y * spacing / distance;
            segment.rotation = Angles.angle(segment.x, segment.y, parentX, parentY);
        } else {
            segment.x = parentX + Angles.trnsx(segment.rotation + 180, spacing);
            segment.y = parentY + Angles.trnsy(segment.rotation + 180, spacing);
        }
        parentX = segment.x;
        parentY = segment.y;
    }
    if (body.cocoon != null) {
        let inside = insideCocoon(body.cocoon, unit.x, unit.y);
        for (let i = 0; i < body.segments.length && !inside; i++) {
            var part = body.segments[i];
            inside = insideCocoon(body.cocoon, part.x, part.y);
        }
        if (!body.cocoon.isValid() || (unit.isAdded() && !inside)) body.cocoon = null;
    }
    return body;
}

function crawlerLavaFloor(x, y) {
    const tile = Vars.world.tileWorld(x, y);
    if (tile == null || tile.block() !== Blocks.air) return null;
    const floor = tile.floor();
    const lava = (floor.isLiquid && floor.liquidDrop === Liquids.slag) ||
        floor.name === "ironworld-molten-iron" ||
        floor.name === "ironworld-molten-iron-hot" ||
        floor.name === "ironworld-molten-iron-warm";
    return lava ? floor : null;
}

function updateCrawlerSubmersion(state, x, y) {
    const floor = crawlerLavaFloor(x, y);
    if (floor != null) {
        state.lavaFloor = floor;
        state.submersion = Math.min(crawlerMaxDrowning, state.submersion + Time.delta / crawlerLavaDrownTime);
    } else {
        state.submersion = Math.max(0, state.submersion - Time.delta / 50);
        if (state.submersion === 0) state.lavaFloor = null;
    }
}

function crawlerDrowningAlpha(progress) {
    return 1 - (1 - crawlerSubmergedAlpha) * progress / crawlerMaxDrowning;
}

function createCrawlerType(name, lengthHealth) {
    return extend(UnitType, name, {
        load: function () {
            this.super$load();
            if (!lengthHealth) centipedeLegRegions[name] = Core.atlas.find(this.name + "-legs");
        },
        create: function (team) {
            const unit = this.super$create(team);
            if (lengthHealth) {
                unit.maxHealth = crawlerSegmentCount(unit) * 3;
                unit.health = unit.maxHealth;
            }
            return unit;
        },
        update: function (unit) {
            this.super$update(unit);
            if (lengthHealth) {
                unit.maxHealth = crawlerSegmentCount(unit) * 3;
                unit.health = Math.min(unit.health, unit.maxHealth);
            } else if (!Vars.net.client() && unit.moving()) {
                const radius = unit.hitSize / 2 + 2;
                Units.nearbyEnemies(unit.team, unit.x - radius, unit.y - radius, radius * 2, radius * 2,
                    cons(function (other) {
                        if (other.isGrounded() && other.hittable() && other.targetable(unit.team) &&
                            other.within(unit.x, unit.y, radius + other.hitSize / 2)) {
                            const ramDamage = name === "iron-leviathan" ? 24 : 6;
                            other.damageContinuous(ramDamage * Vars.state.rules.unitDamage(unit.team));
                        }
                    }));
            }
        },
        applyColor: function (unit) {
            this.super$applyColor(unit);
            if (unit.drownTime > 0) Draw.alpha(crawlerDrowningAlpha(unit.drownTime));
        },
        applyOutlineColor: function (unit) {
            this.super$applyOutlineColor(unit);
            if (unit.drownTime > 0) Draw.alpha(crawlerDrowningAlpha(unit.drownTime));
        },
        drawCrawl: function (unit) {
            const body = updateCrawlerBody(unit);
            const headDrowning = unit.drownTime;
            const headFloor = unit.lastDrownFloor;
            const layer = Draw.z();
            try {
                if (!lengthHealth) {
                    for (let i = 0; i < body.segments.length; i++) {
                        var legSegment = body.segments[i];
                        Draw.z(body.cocoon != null && insideCocoon(body.cocoon, legSegment.x, legSegment.y) ? Layer.blockOver : layer);
                        unit.drownTime = legSegment.submersion;
                        unit.lastDrownFloor = legSegment.lavaFloor;
                        this.super$applyColor(unit);
                        if (legSegment.submersion > 0) Draw.alpha(crawlerDrowningAlpha(legSegment.submersion));
                        for (let pair = 0; pair < 2; pair++) {
                            var offset = (pair - 0.5) * crawlerSpacing(unit) / 2;
                            var legSwing = Math.sin(unit.crawlTime / 8 + (i * 2 + pair) * 0.8) * 10;
                            Draw.rect(centipedeLegRegions[name],
                                legSegment.x + Angles.trnsx(legSegment.rotation, offset),
                                legSegment.y + Angles.trnsy(legSegment.rotation, offset),
                                legSegment.rotation - 90 + legSwing);
                        }
                    }
                }
                for (let pass = 0; pass < 2; pass++) {
                    var regions = pass === 0 ? this.segmentOutlineRegions : this.segmentRegions;
                    for (let i = 0; i < body.segments.length; i++) {
                        var segment = body.segments[i];
                        Draw.z(body.cocoon != null && insideCocoon(body.cocoon, segment.x, segment.y) ? Layer.blockOver : layer);
                        unit.drownTime = segment.submersion;
                        unit.lastDrownFloor = segment.lavaFloor;
                        this.super$applyColor(unit);
                        if (pass === 0) this.super$applyOutlineColor(unit);
                        if (segment.submersion > 0) Draw.alpha(crawlerDrowningAlpha(segment.submersion));
                        Draw.rect(regions[i], segment.x, segment.y, segment.rotation - 90);
                        if (this.drawCell && pass !== 0 && this.segmentCellRegions[i].found()) {
                            Draw.color(this.cellColor(unit));
                            if (segment.submersion > 0) Draw.alpha(crawlerDrowningAlpha(segment.submersion));
                            Draw.rect(this.segmentCellRegions[i], segment.x, segment.y, segment.rotation - 90);
                        }
                    }
                }
            } finally {
                unit.drownTime = headDrowning;
                unit.lastDrownFloor = headFloor;
                Draw.reset();
                Draw.z(layer);
            }
        }
    });
}

const ironCrawlerType = createCrawlerType("iron-crawler", true);
const ironCentipedeType = createCrawlerType("iron-centipede", false);
const ironLeviathanType = createCrawlerType("iron-leviathan", false);
const crawlerEntityProvider = prov(function () {
    return CrawlUnit.create();
});
ironCrawlerType.constructor = crawlerEntityProvider;
ironCentipedeType.constructor = crawlerEntityProvider;
ironLeviathanType.constructor = crawlerEntityProvider;
EntityMapping.register("ironworld-crawler-hitbox", crawlerEntityProvider);

Events.on(Packages.mindustry.game.EventType.ResetEvent, function () {
    crawlerBodies.clear();
});

Events.run(Trigger.update, function () {
    if (Vars.headless || !Vars.state.isGame() || Vars.state.isPaused()) return;
    Groups.unit.each(function (unit) {
        if (unit.type.id !== ironCrawlerType.id && unit.type.id !== ironCentipedeType.id &&
            unit.type.id !== ironLeviathanType.id) return;
        const body = updateCrawlerBody(unit);
        updateCrawlerSubmersion(body, unit.x, unit.y);
        for (let i = 0; i < body.segments.length; i++) {
            var segment = body.segments[i];
            updateCrawlerSubmersion(segment, segment.x, segment.y);
        }
        unit.drownTime = body.submersion;
        unit.lastDrownFloor = body.lavaFloor;
    });
});

let invalidCrawlerEntityLogged = false;

function createCrawlerAI() {
    let previousOffset = 0;
    return extend(GroundAI, {
        updateMovement: function () {
            const unit = this.unit;
            if (!(unit instanceof CrawlUnit)) {
                if (!invalidCrawlerEntityLogged) {
                    Log.warn("[IronWorld] A saved Iron Crawler has the wrong entity type. Replace it to restore its body.");
                    invalidCrawlerEntityLogged = true;
                }
                this.super$updateMovement();
                this.super$faceTarget();
                return;
            }
            unit.vel.rotate(-previousOffset);
            this.super$updateMovement();
            previousOffset = unit.vel.isZero(0.01) ? 0 : Mathf.sin(unit.crawlTime, 10, 75);
            unit.vel.rotate(previousOffset);
            this.super$faceTarget();
        },
        faceTarget: function () {}
    });
}

Events.on(ContentInitEvent, function () {
    const ironCrawler = Vars.content.getByName(ContentType.unit, "ironworld-iron-crawler");
    if (ironCrawler == null) {
        Log.err("[IronWorld] Could not find the Iron Crawler to configure its movement.");
    } else {
        ironCrawler.aiController = createCrawlerAI;
    }
    ironCentipedeType.aiController = createCrawlerAI;
    ironLeviathanType.aiController = createCrawlerAI;
});

module.exports = {
    prepareCocoonCrawler: prepareCocoonCrawler,
    crawlerEmerging: crawlerEmerging
};
})();
