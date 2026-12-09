(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const Vars = Packages.mindustry.Vars;
const Core = Packages.arc.Core;
const Draw = Packages.arc.graphics.g2d.Draw;
const Layer = Packages.mindustry.graphics.Layer;
const GenericCrafter = Packages.mindustry.world.blocks.production.GenericCrafter;
const DrawBlock = Packages.mindustry.world.draw.DrawBlock;

Events.on(ContentInitEvent, function () {
    if (Vars.headless) return;

    Vars.content.blocks().each(cons(function (block) {
        if (!(block instanceof GenericCrafter) || block.minfo.mod == null ||
            String(block.minfo.mod.name) !== "ironworld" ||
            !Core.atlas.find(block.name + "-team").found()) return;

        const original = block.drawer;
        block.drawer = extend(DrawBlock, {
            draw: function (build) {
                original.draw(build);
                const previousZ = Draw.z();
                Draw.z(Layer.blockOver);
                build.drawTeamTop();
                Draw.z(previousZ);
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
    }));
});
})();
