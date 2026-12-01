(function () {
const Core = Packages.arc.Core;
const Angles = Packages.arc.math.Angles;
const Draw = Packages.arc.graphics.g2d.Draw;
const Log = Packages.arc.util.Log;
const UnitType = Packages.mindustry.type.UnitType;
const LegsUnit = Packages.mindustry.gen.LegsUnit;

function createInsect(name, legScale) {
    let legRegion;
    const type = extend(UnitType, name, {
        load: function () {
            this.super$load();
            legRegion = Core.atlas.find("ironworld-iron-centipede-legs");
            if (!legRegion.found()) Log.err("[IronWorld] Could not find the Iron Centipede leg sprite for " + this.name + ".");
        },
        drawLegs: function (unit) {
            if (!legRegion.found()) {
                this.super$drawLegs(unit);
                return;
            }
            this.applyColor(unit);
            Draw.color(Draw.getColor().mul(0.6, 0.6, 0.6, 1));
            try {
                const pairs = this.legCount / 2;
                const width = legRegion.width * legRegion.scl() * legScale;
                const height = legRegion.height * legRegion.scl() * legScale;
                for (let i = 0; i < pairs; i++) {
                    var offset = (i - (pairs - 1) / 2) * this.hitSize * 0.19;
                    var swing = Math.sin(unit.totalLength / 4 + i * 0.8) * 10;
                    Draw.rect(legRegion,
                        unit.x + Angles.trnsx(unit.rotation, offset),
                        unit.y + Angles.trnsy(unit.rotation, offset),
                        width, height, unit.rotation - 90 + swing);
                }
            } finally {
                Draw.reset();
            }
        }
    });
    type.constructor = prov(function () {
        return LegsUnit.create();
    });
}

createInsect("iron-mite", 0.6);
createInsect("iron-beetle", 0.8);
})();
