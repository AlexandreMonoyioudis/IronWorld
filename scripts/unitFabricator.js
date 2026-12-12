(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const Vars = Packages.mindustry.Vars;
const Core = Packages.arc.Core;
const Draw = Packages.arc.graphics.g2d.Draw;
const Fill = Packages.arc.graphics.g2d.Fill;
const Lines = Packages.arc.graphics.g2d.Lines;
const Color = Packages.arc.graphics.Color;
const Mathf = Packages.arc.math.Mathf;
const Time = Packages.arc.util.Time;
const Log = Packages.arc.util.Log;
const Layer = Packages.mindustry.graphics.Layer;
const UnitFactory = Packages.mindustry.world.blocks.units.UnitFactory;
const Reconstructor = Packages.mindustry.world.blocks.units.Reconstructor;
const Effect = Packages.mindustry.entities.Effect;

Events.on(ContentInitEvent, function () {
    const unitFabricator = Vars.content.getByName(ContentType.block, "ironworld-unit-fabricator");
    if (unitFabricator == null) {
        Log.err("[IronWorld] Could not find the unit Fabricator to add its print-head animation.");
        return;
    }

    const upgrader = Vars.content.getByName(ContentType.block, "ironworld-unit-upgrader");
    if (upgrader == null) {
        Log.err("[IronWorld] Could not find the Unit Upgrader to add its print-head animation.");
    }

    const laserColor = Color.valueOf("ffa836");
    const missingTeamSpriteLogged = {};
    const outlineCache = {};

    function traceIconOutline(pixmap) {
        const edges = [];
        const starts = {};
        function filled(x, y) {
            return x >= 0 && y >= 0 && x < pixmap.width && y < pixmap.height &&
                pixmap.getA(x, y) >= 128;
        }
        function addEdge(x, y, endX, endY, direction) {
            const edge = {x: x, y: y, endX: endX, endY: endY, direction: direction, used: false};
            const key = x + "," + y;
            if (!starts[key]) starts[key] = [];
            starts[key].push(edge);
            edges.push(edge);
        }
        for (let y = 0; y < pixmap.height; y++) {
            for (let x = 0; x < pixmap.width; x++) {
                if (!filled(x, y)) continue;
                if (!filled(x, y - 1)) addEdge(x, y, x + 1, y, 0);
                if (!filled(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1, 1);
                if (!filled(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1, 2);
                if (!filled(x - 1, y)) addEdge(x, y + 1, x, y, 3);
            }
        }
        let outline = null;
        let largestArea = 0;
        for (let i = 0; i < edges.length; i++) {
            if (edges[i].used) continue;
            let first = edges[i];
            let edge = first;
            let points = [];
            let area = 0;
            while (edge && !edge.used) {
                edge.used = true;
                points.push([edge.x, edge.y]);
                area += edge.x * edge.endY - edge.endX * edge.y;
                if (edge.endX == first.x && edge.endY == first.y) {
                    points.push([first.x, first.y]);
                    if (Math.abs(area) > largestArea) {
                        largestArea = Math.abs(area);
                        outline = points;
                    }
                    break;
                }
                let choices = starts[edge.endX + "," + edge.endY] || [];
                let next = null;
                let bestTurn = 5;
                for (let j = 0; j < choices.length; j++) {
                    let candidate = choices[j];
                    let turn = (candidate.direction - edge.direction + 4) % 4;
                    let rank = (turn + 3) % 4;
                    if (!candidate.used && rank < bestTurn) {
                        next = candidate;
                        bestTurn = rank;
                    }
                }
                edge = next;
            }
        }
        return outline;
    }

    function findSprite(directory, filename) {
        if (!directory.exists()) return null;
        const pending = [directory];
        while (pending.length > 0) {
            var files = pending.pop().list();
            for (var i = 0; i < files.length; i++) {
                if (files[i].isDirectory()) {
                    pending.push(files[i]);
                } else if (String(files[i].name()) == filename) {
                    return files[i];
                }
            }
        }
        return null;
    }

    function getPrintIcon(unit) {
        return unit.name == "ironworld-scrap-abomination" || unit.name == "ironworld-bolt-abomination"
            ? unit.region : unit.fullIcon;
    }

    function getUnitOutline(unit, icon) {
        const cached = outlineCache[unit.name];
        if (cached && cached.icon.equals(icon)) return cached;
        const mod = unit.minfo.mod;
        let sprite = null;
        if (mod != null) {
            const name = String(unit.name);
            const prefix = String(mod.name) + "-";
            const spriteName = name.indexOf(prefix) == 0 ? name.substring(prefix.length) : name;
            const spriteDirectory = mod.root.child("sprites");
            const fullSprite = Core.atlas.find(name + "-full");
            if (fullSprite.found() && fullSprite.equals(icon)) {
                sprite = findSprite(spriteDirectory, spriteName + "-full.png");
            }
            if (sprite == null) sprite = findSprite(spriteDirectory, spriteName + ".png");
        }
        let outline = null;
        if (sprite != null) {
            const pixmap = new Packages.arc.graphics.Pixmap(sprite);
            try {
                const points = traceIconOutline(pixmap);
                if (points != null) {
                    outline = {icon: icon, points: points, width: pixmap.width, height: pixmap.height};
                }
            } finally {
                pixmap.dispose();
            }
        } else if (mod == null) {
            const atlasPixmap = Core.atlas.getPixmaps().get(icon.texture);
            if (atlasPixmap != null && !atlasPixmap.isDisposed()) {
                const pixmap = Core.atlas.getPixmap(icon);
                const points = traceIconOutline(pixmap);
                if (points != null) {
                    outline = {icon: icon, points: points, width: pixmap.width, height: pixmap.height};
                }
            }
        }
        if (outline == null) {
            if (mod != null) {
                Log.err("[IronWorld] Could not find a drawable source sprite for @; using a rectangular print path.", unit.name);
            }
            outline = {
                icon: icon, width: icon.width, height: icon.height,
                points: [[0, 0], [icon.width, 0], [icon.width, icon.height], [0, icon.height], [0, 0]]
            };
        }
        outlineCache[unit.name] = outline;
        return outline;
    }

    const nozzleSpark = new Effect(3, function (e) {
        Draw.color(Color.valueOf("ffa836"), Color.white, e.fin());
        Lines.stroke(e.fout() * 0.4 + 0.2);
        for (let i = 0; i < 3; i++) {
            Mathf.rand.setSeed(e.id * 31 + i);
            const angle = Mathf.rand.random(360);
            const dist = e.finpow() * 8 * Mathf.rand.random(0.5, 1);
            Lines.lineAngle(
                e.x + Mathf.cosDeg(angle) * dist,
                e.y + Mathf.sinDeg(angle) * dist,
                angle,
                e.fout() * 1.7 + 0.2
            );
        }
        Draw.reset();
    });

    function configurePrinter(block, upgrading) {
        block.buildType = function () {
            return extend(upgrading ? Reconstructor.ReconstructorBuild : UnitFactory.UnitFactoryBuild, block, {
                printWarm: 0,
                updateTile: function () {
                    this.super$updateTile();
                    const printing = this.efficiency > 0 && (upgrading
                        ? this.constructing() && this.hasArrived()
                        : this.currentPlan != -1 && this.payload == null);
                    this.printWarm = Mathf.lerpDelta(this.printWarm, printing ? 1 : 0, 0.05);
                    if (printing && this.printWarm > 0.5 && this.printingPass && this.nozzleX !== undefined && Mathf.chance(0.35 * Time.delta)) {
                        nozzleSpark.at(this.nozzleX, this.nozzleY);
                    }
                },
                draw: function () {
                    const realPlan = upgrading ? -1 : this.currentPlan;
                    const targetUnit = upgrading ? this.unit() : (realPlan != -1 ? this.unit() : null);
                    const working = upgrading && targetUnit != null && this.constructing() && this.hasArrived();
                    if (upgrading) {
                        Draw.rect(block.region, this.x, this.y);
                        let inputDrawn = false;
                        for (let i = 0; i < 4; i++) {
                            if (this.blends(i) && i != this.rotation) {
                                Draw.rect(block.inRegion, this.x, this.y, i * 90 - 180);
                                inputDrawn = true;
                            }
                        }
                        if (!inputDrawn) Draw.rect(block.inRegion, this.x, this.y, this.rotdeg());
                        Draw.rect(block.outRegion, this.x, this.y, this.rotdeg());
                        if (working) {
                            Draw.z(Layer.blockOver);
                            Draw.alpha(1 - Mathf.clamp(this.fraction()));
                            Draw.rect(getPrintIcon(this.payload.unit.type), this.x, this.y, this.payRotation - 90);
                            Draw.reset();
                        } else {
                            this.drawPayload();
                        }
                        Draw.z(Layer.blockOver + 0.1);
                        Draw.rect(block.topRegion, this.x, this.y);
                    } else {
                        this.currentPlan = -1;
                        try {
                            this.super$draw();
                        } finally {
                            this.currentPlan = realPlan;
                        }
                    }

                    const teamRegion = Core.atlas.find(block.name + "-team");
                    if (teamRegion.found()) {
                        const progress = Mathf.clamp(this.fraction());
                        if (progress > 0) {
                            const visible = (31 + (teamRegion.width - 62) * progress) / teamRegion.width;
                            const partial = new Packages.arc.graphics.g2d.TextureRegion(teamRegion);
                            partial.setU2(teamRegion.u + (teamRegion.u2 - teamRegion.u) * visible);
                            const width = teamRegion.width * teamRegion.scl();
                            const height = teamRegion.height * teamRegion.scl();
                            Draw.z(Layer.blockOver + 0.3);
                            Draw.color(this.team.color);
                            Draw.rect(partial, this.x - width * (1 - visible) / 2, this.y, width * visible, height);
                            Draw.color();
                        }
                    } else if (!missingTeamSpriteLogged[block.name]) {
                        Log.err("[IronWorld] Could not find the team sprite for @.", block.name);
                        missingTeamSpriteLogged[block.name] = true;
                    }

                    if ((upgrading && working) || (!upgrading && realPlan != -1 && this.payload == null)) {
                        Draw.z(Layer.blockOver);
                        Draw.alpha(this.fraction());
                        Draw.rect(getPrintIcon(targetUnit), this.x, this.y, this.rotdeg() - 90);
                        Draw.reset();
                    }

                    const warm = this.printWarm;
                    const rot = 0;
                    const sweepAngle = (rot - 90) * Mathf.degRad;
                    const beamAngle = rot * Mathf.degRad;
                    const sweepX = Math.cos(sweepAngle);
                    const sweepY = Math.sin(sweepAngle);
                    const beamX = Math.cos(beamAngle);
                    const beamYDir = Math.sin(beamAngle);

                    const unit = targetUnit != null ? targetUnit :
                        (upgrading ? unitFabricator : block).plans.get(0).unit;
                    const icon = getPrintIcon(unit);
                    const width = icon.width * icon.scl();
                    const height = icon.height * icon.scl();
                    const unitAngle = (this.rotdeg() - 90) * Mathf.degRad;
                    const cos = Math.cos(unitAngle);
                    const sin = Math.sin(unitAngle);
                    const outline = getUnitOutline(unit, icon);
                    const beamWidth = upgrading ? 27 : 19;
                    const headSize = 3.5;
                    const nozzleOffset = 1.6;
                    const maxAlong = upgrading ? 12.5 : 8.5;
                    const maxAcross = (beamWidth - headSize) / 2;
                    const path = outline.points.map(function (point) {
                        const x = (point[0] / outline.width - 0.5) * width;
                        const y = (0.5 - point[1] / outline.height) * height;
                        return [
                            Mathf.clamp(x * cos - y * sin, -maxAcross, maxAcross),
                            Mathf.clamp(-(x * sin + y * cos), -maxAlong + nozzleOffset, maxAlong + nozzleOffset)
                        ];
                    });
                const halfW = Mathf.clamp(width / 2, 3, upgrading ? 12 : 8);
                const inner = halfW - 1.5;
                const legs = 8;
                for (let i = 0; i <= legs; i++) {
                    path.push([i % 2 == 0 ? -inner : inner, -inner + (2 * inner * i) / legs]);
                }

                let pathLength = 0;
                for (let i = 1; i < path.length; i++) {
                    pathLength += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
                }
                const printShare = 0.85;
                const cycle = (this.time / 240) % 1;
                let pathA;
                let pathB;
                let printingPass = false;
                if (cycle < printShare) {
                    printingPass = true;
                    let remaining = (cycle / printShare) * pathLength;
                    pathA = path[path.length - 1][0];
                    pathB = path[path.length - 1][1];
                    for (let i = 1; i < path.length; i++) {
                        let segment = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
                        if (segment > 0 && remaining <= segment) {
                            const f = remaining / segment;
                            pathA = Mathf.lerp(path[i - 1][0], path[i][0], f);
                            pathB = Mathf.lerp(path[i - 1][1], path[i][1], f);
                            break;
                        }
                        remaining -= segment;
                    }
                } else {
                    const f = Mathf.clamp((cycle - printShare) / (1 - printShare));
                    const eased = f * f * (3 - 2 * f);
                    const last = path[path.length - 1];
                    pathA = Mathf.lerp(last[0], path[0][0], eased);
                    pathB = Mathf.lerp(last[1], path[0][1], eased);
                }
                this.printingPass = printingPass;

                const along = Mathf.lerp(-maxAlong, pathB - nozzleOffset, warm);
                const across = pathA * warm;
                const beam = Core.atlas.find("ironworld-unit-fabricator-beam");
                const head = Core.atlas.find("ironworld-unit-fabricator-head");
                const bx = this.x + sweepX * along;
                const by = this.y + sweepY * along;
                const hx = bx + beamX * across;
                const hy = by + beamYDir * across;
                this.nozzleX = hx + sweepX * nozzleOffset;
                this.nozzleY = hy + sweepY * nozzleOffset;

                Draw.z(Layer.blockOver + 0.2);
                Draw.rect(beam, bx, by, beamWidth, 2.5, rot);
                Draw.rect(head, hx, hy, headSize, headSize, rot);
                if (warm > 0.05 && this.printingPass) {
                    Draw.color(laserColor);
                    Draw.alpha(warm * (0.6 + Mathf.absin(Time.time, 4, 0.4)));
                    Fill.circle(this.nozzleX, this.nozzleY, 0.6);
                }
                Draw.reset();
            }
        });
        };
    }
    configurePrinter(unitFabricator, false);
    if (upgrader != null) configurePrinter(upgrader, true);
    const abominationPrinter = Vars.content.getByName(ContentType.block, "ironworld-abomination-printer");
    if (abominationPrinter == null) {
        Log.err("[IronWorld] Could not find the Abomination Printer to add its print-head animation.");
    } else {
        configurePrinter(abominationPrinter, false);
    }
});
})();
